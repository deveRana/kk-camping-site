import { writeClient } from '@/lib/sanity/client';
import { sendBookingEmails } from '@/lib/email/client';
import {
  generateGuestConfirmationEmail,
  generateAdminNotificationEmail,
} from '@/lib/email/templates';

/**
 * Shared "payment captured" logic, used by BOTH the browser verification
 * endpoint (/api/razorpay/verify-payment) and the Razorpay webhook
 * (/api/razorpay/webhook). Whichever arrives first does the work; the other
 * one finds the payment already recorded and does nothing.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

// Map Razorpay's payment.method ('card', 'upi', 'netbanking', 'wallet', ...)
// to the values allowed by the Sanity payment schema.
export function mapPaymentMethod(payment: any): string {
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
export function mapCardNetwork(network?: string): string | undefined {
  const n = (network || '').toLowerCase();
  if (n.includes('visa')) return 'Visa';
  if (n.includes('master')) return 'Mastercard';
  if (n.includes('rupay')) return 'RuPay';
  if (n.includes('american') || n.includes('amex')) return 'Amex';
  return undefined;
}

/** Checks that a Razorpay payment really belongs to this booking. Returns an error string or null. */
export function checkPaymentMatchesBooking(booking: any, payment: any): string | null {
  if (!booking.razorpayOrderId || booking.razorpayOrderId !== payment.order_id) {
    return 'order_mismatch';
  }
  const paidAmount = Number(payment.amount) / 100;
  if (Math.abs(paidAmount - Number(booking.advanceAmount)) > 0.01) {
    return 'amount_mismatch';
  }
  return null;
}

export interface FinalizeResult {
  /** 'recorded' = we did the work now; 'duplicate' = already recorded earlier */
  status: 'recorded' | 'duplicate';
  paymentDocId: string;
  transactionId?: string;
  amount: number;
}

export async function finalizeCapturedPayment(booking: any, payment: any): Promise<FinalizeResult> {
  const paidAmount = Number(payment.amount) / 100;
  const paymentDocId = `payment-${payment.id}`;

  // 1) Confirm the booking (safe to repeat)
  await writeClient
    .patch(booking._id)
    .set({ status: 'confirmed', paymentStatus: 'paid' })
    .commit();

  // 2) Create the payment record with a fixed ID derived from the Razorpay payment ID.
  //    If it already exists, Sanity rejects the create, so this is atomic even if the
  //    browser call and the webhook arrive at the same moment.
  const transactionId = `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;

  try {
    await writeClient.create({
      _id: paymentDocId,
      _type: 'payment',
      transactionId,
      bookingReference: { _type: 'reference', _ref: booking._id },
      bookingReferenceId: booking.referenceId,
      paymentDate: new Date().toISOString(),

      customerName: booking.guestName,
      customerEmail: booking.guestEmail,
      customerPhone: booking.guestPhone,

      amount: paidAmount,
      paymentType: booking.totalAmount && paidAmount < booking.totalAmount ? 'advance' : 'full',
      paymentMethod: mapPaymentMethod(payment),
      paymentStatus: 'success',
      currency: payment.currency || 'INR',

      paymentGateway: 'Razorpay',
      gatewayTransactionId: payment.id,
      gatewayOrderId: payment.order_id,

      ...(payment.card && {
        cardLast4: payment.card.last4,
        ...(mapCardNetwork(payment.card.network) && {
          cardType: mapCardNetwork(payment.card.network),
        }),
      }),
      ...(payment.vpa && { upiId: payment.vpa }),

      notes: `Payment verified successfully for booking ${booking.referenceId}`,
    });
  } catch (err: any) {
    const alreadyExists = err?.statusCode === 409 || /already exists/i.test(String(err?.message));
    if (alreadyExists) {
      const existing = await writeClient.fetch(
        `*[_id == $id][0]{ transactionId }`,
        { id: paymentDocId }
      );
      return {
        status: 'duplicate',
        paymentDocId,
        transactionId: existing?.transactionId,
        amount: paidAmount,
      };
    }
    throw err;
  }

  // 3) Send confirmation emails (only by whoever created the payment record)
  try {
    const bookingDetails = {
      referenceId: booking.referenceId,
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

    await sendBookingEmails(
      booking.guestEmail,
      generateGuestConfirmationEmail(bookingDetails),
      generateAdminNotificationEmail(bookingDetails),
      booking.referenceId
    );
  } catch (emailError) {
    // Never fail the payment because of an email problem
    console.error('Failed to send confirmation emails:', emailError);
  }

  return { status: 'recorded', paymentDocId, transactionId, amount: paidAmount };
}
