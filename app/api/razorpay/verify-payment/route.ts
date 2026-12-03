import { NextRequest, NextResponse } from 'next/server';
import { verifyRazorpaySignature, fetchPaymentDetails } from '@/lib/razorpay/server';
import { writeClient } from '@/lib/sanity/client';
import { sendBookingEmails } from '@/lib/email/client';
import { generateGuestConfirmationEmail, generateAdminNotificationEmail } from '@/lib/email/templates';

// Map Razorpay's payment.method ('card', 'upi', 'netbanking', 'wallet', ...)
// to the values allowed by the Sanity payment schema.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPaymentMethod(payment: any): string {
  switch (payment?.method) {
    case 'card':
      return payment.card?.type === 'debit' ? 'debit_card' : 'credit_card';
    case 'upi':
      return 'upi';
    case 'netbanking':
      return 'netbanking';
    case 'wallet':
      return 'wallet';
    default:
      return 'other';
  }
}

// Map Razorpay card network names to the Sanity cardType list.
function mapCardNetwork(network?: string): string | undefined {
  const n = (network || '').toLowerCase();
  if (n.includes('visa')) return 'Visa';
  if (n.includes('master')) return 'Mastercard';
  if (n.includes('rupay')) return 'RuPay';
  if (n.includes('american') || n.includes('amex')) return 'Amex';
  return undefined;
}

/**
 * POST /api/razorpay/verify-payment
 *
 * Verifies Razorpay payment signature and updates booking/payment records
 */
export async function POST(request: NextRequest) {
  try {
    // Validate content-type
    const contentType = request.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      return NextResponse.json(
        { error: 'Invalid content-type. Expected application/json' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      bookingReferenceId,
    } = body;

    // Validate required fields
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { error: 'Missing payment verification parameters' },
        { status: 400 }
      );
    }

    if (!bookingReferenceId) {
      return NextResponse.json(
        { error: 'Booking reference ID is required' },
        { status: 400 }
      );
    }

    // Verify signature
    const verification = verifyRazorpaySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!verification.isValid) {
      console.error('Payment signature verification failed:', verification.error);
      return NextResponse.json(
        {
          success: false,
          error: 'Payment verification failed. Please contact support.',
          verified: false,
        },
        { status: 400 }
      );
    }

    // Fetch payment details from Razorpay for additional verification
    const paymentResult = await fetchPaymentDetails(razorpay_payment_id);

    if (!paymentResult.success || !paymentResult.payment) {
      console.error('Failed to fetch payment details:', paymentResult.error);
      return NextResponse.json(
        { error: 'Failed to verify payment details. Please contact support.' },
        { status: 500 }
      );
    }

    const payment = paymentResult.payment;

    // Check if payment was captured (successful)
    if (payment.status !== 'captured') {
      return NextResponse.json(
        {
          success: false,
          error: `Payment status is ${payment.status}. Please try again or contact support.`,
          verified: false,
        },
        { status: 400 }
      );
    }

    // Find the booking
    const bookingQuery = `*[_type == "booking" && referenceId == $bookingRef][0]`;
    const booking = await writeClient.fetch(bookingQuery, {
      bookingRef: bookingReferenceId,
    });

    if (!booking) {
      console.error('Booking not found:', bookingReferenceId);
      return NextResponse.json(
        { error: 'Booking not found' },
        { status: 404 }
      );
    }

    // The order must be the one created for this booking
    if (!booking.razorpayOrderId || booking.razorpayOrderId !== razorpay_order_id || payment.order_id !== razorpay_order_id) {
      console.error('Order mismatch for booking:', bookingReferenceId);
      return NextResponse.json(
        { error: 'Payment does not match this booking. Please contact support.' },
        { status: 400 }
      );
    }

    // The amount paid must match the advance amount for this booking
    const paidAmount = Number(payment.amount) / 100;
    if (Math.abs(paidAmount - Number(booking.advanceAmount)) > 0.01) {
      console.error('Amount mismatch for booking:', bookingReferenceId, paidAmount, booking.advanceAmount);
      return NextResponse.json(
        { error: 'Payment amount does not match this booking. Please contact support.' },
        { status: 400 }
      );
    }

    // Idempotency: if this payment was already recorded, don't duplicate it or re-send emails
    const existingPayment = await writeClient.fetch(
      `*[_type == "payment" && gatewayTransactionId == $pid][0]{ _id, transactionId }`,
      { pid: razorpay_payment_id }
    );
    if (existingPayment) {
      return NextResponse.json({
        success: true,
        verified: true,
        bookingId: booking._id,
        paymentId: existingPayment._id,
        transactionId: existingPayment.transactionId,
        amount: paidAmount,
        message: 'Payment already verified',
      });
    }

    // Update booking status to confirmed
    await writeClient
      .patch(booking._id)
      .set({
        status: 'confirmed',
        paymentStatus: 'paid',
      })
      .commit();

    // Create/update payment record in Sanity
    const transactionId = `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const paymentRecord = await writeClient.create({
      _type: 'payment',
      transactionId,
      bookingReference: {
        _type: 'reference',
        _ref: booking._id,
      },
      bookingReferenceId: bookingReferenceId,
      paymentDate: new Date().toISOString(),

      // Customer details
      customerName: booking.guestName,
      customerEmail: booking.guestEmail,
      customerPhone: booking.guestPhone,

      // Payment details
      amount: paidAmount,
      paymentType:
        booking.totalAmount && paidAmount < booking.totalAmount
          ? 'advance'
          : 'full',
      paymentMethod: mapPaymentMethod(payment),
      paymentStatus: 'success',
      currency: payment.currency || 'INR',

      // Razorpay gateway details
      paymentGateway: 'Razorpay',
      gatewayTransactionId: razorpay_payment_id,
      gatewayOrderId: razorpay_order_id,

      // Card/UPI details if available
      ...(payment.card && {
        cardLast4: payment.card.last4,
        ...(mapCardNetwork(payment.card.network) && {
          cardType: mapCardNetwork(payment.card.network),
        }),
      }),
      ...(payment.vpa && {
        upiId: payment.vpa,
      }),

      notes: `Payment verified successfully for booking ${bookingReferenceId}`,
    });

    // Send confirmation emails after successful payment verification
    try {
      const bookingDetails = {
        referenceId: bookingReferenceId,
        guestName: booking.guestName,
        guestEmail: booking.guestEmail,
        guestPhone: booking.guestPhone,
        guestCity: booking.guestCity,
        propertyName: booking.propertyName,
        propertyCategory: booking.propertyCategory,
        numberOfGuests: booking.numberOfGuests,
        ...(booking.vegCount !== undefined && { vegCount: booking.vegCount }),
        ...(booking.nonVegCount !== undefined && { nonVegCount: booking.nonVegCount }),
        checkInDate: booking.checkInDate,
        checkOutDate: booking.checkOutDate,
        addons: booking.addons || [],
        basePrice: booking.basePrice,
        addonTotal: booking.addonTotal || 0,
        discount: booking.discount || 0,
        couponCode: booking.couponCode,
        totalAmount: booking.totalAmount,
        ...(booking.advanceAmount !== undefined && { advanceAmount: booking.advanceAmount }),
        ...(booking.remainingAmount !== undefined && { remainingAmount: booking.remainingAmount }),
        paymentMethod: 'razorpay',
        bookingDate: booking.bookingDate,
      };

      const guestEmailHtml = generateGuestConfirmationEmail(bookingDetails);
      const adminEmailHtml = generateAdminNotificationEmail(bookingDetails);

      await sendBookingEmails(
        booking.guestEmail,
        guestEmailHtml,
        adminEmailHtml,
        bookingReferenceId
      );
    } catch (emailError) {
      // Log email error but don't fail the payment verification
      console.error('Failed to send confirmation emails:', emailError);
    }

    return NextResponse.json({
      success: true,
      verified: true,
      bookingId: booking._id,
      paymentId: paymentRecord._id,
      transactionId: paymentRecord.transactionId,
      amount: paidAmount,
      message: 'Payment verified successfully',
    });
  } catch (error) {
    console.error('Error in verify-payment API:', error);
    return NextResponse.json(
      { error: 'Internal server error. Please contact support.' },
      { status: 500 }
    );
  }
}
