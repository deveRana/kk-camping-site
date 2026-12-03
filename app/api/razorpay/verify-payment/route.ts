import { NextRequest, NextResponse } from 'next/server';
import { verifyRazorpaySignature, fetchPaymentDetails } from '@/lib/razorpay/server';
import { writeClient } from '@/lib/sanity/client';
import { checkPaymentMatchesBooking, finalizeCapturedPayment } from '@/lib/razorpay/finalize';
import { getClientIp, rateLimit } from '@/lib/rate-limit';

/**
 * POST /api/razorpay/verify-payment
 *
 * Called by the browser after checkout. Verifies the Razorpay signature, checks
 * the payment really belongs to the booking, then records it. The webhook
 * (/api/razorpay/webhook) does the same job as a safety net.
 */
export async function POST(request: NextRequest) {
  try {
    if (!rateLimit(`verify:${getClientIp(request)}`, 30, 10 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 });
    }

    const contentType = request.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      return NextResponse.json(
        { error: 'Invalid content-type. Expected application/json' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingReferenceId } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: 'Missing payment verification parameters' }, { status: 400 });
    }

    if (!bookingReferenceId) {
      return NextResponse.json({ error: 'Booking reference ID is required' }, { status: 400 });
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

    const booking = await writeClient.fetch(
      `*[_type == "booking" && referenceId == $bookingRef][0]`,
      { bookingRef: bookingReferenceId }
    );

    if (!booking) {
      console.error('Booking not found:', bookingReferenceId);
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    // The order and amount must match this booking
    const mismatch = checkPaymentMatchesBooking(booking, payment);
    if (mismatch || payment.order_id !== razorpay_order_id) {
      console.error('Payment/booking mismatch:', mismatch, bookingReferenceId);
      return NextResponse.json(
        { error: 'Payment does not match this booking. Please contact support.' },
        { status: 400 }
      );
    }

    const result = await finalizeCapturedPayment(booking, payment);

    return NextResponse.json({
      success: true,
      verified: true,
      bookingId: booking._id,
      paymentId: result.paymentDocId,
      transactionId: result.transactionId,
      amount: result.amount,
      message:
        result.status === 'duplicate' ? 'Payment already verified' : 'Payment verified successfully',
    });
  } catch (error) {
    console.error('Error in verify-payment API:', error);
    return NextResponse.json(
      { error: 'Internal server error. Please contact support.' },
      { status: 500 }
    );
  }
}
