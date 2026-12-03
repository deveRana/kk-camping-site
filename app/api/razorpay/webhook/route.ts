import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { writeClient } from '@/lib/sanity/client';
import { checkPaymentMatchesBooking, finalizeCapturedPayment } from '@/lib/razorpay/finalize';

/**
 * POST /api/razorpay/webhook
 *
 * Safety net for customers who pay but never return to the site (closed tab,
 * lost signal). Razorpay calls this when a payment is captured, and we confirm
 * the booking just like /api/razorpay/verify-payment does.
 *
 * Setup: Razorpay Dashboard → Settings → Webhooks → Add endpoint
 *   URL:    https://<your-domain>/api/razorpay/webhook
 *   Event:  payment.captured
 *   Secret: any strong string, also set as RAZORPAY_WEBHOOK_SECRET
 */
export async function POST(request: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    console.error('RAZORPAY_WEBHOOK_SECRET is not set; webhook ignored.');
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
  }

  // The signature is computed over the RAW body, so read it as text first.
  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') || '';

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody);

    // Only act on captured payments; acknowledge everything else.
    if (event.event !== 'payment.captured') {
      return NextResponse.json({ received: true, ignored: event.event });
    }

    const payment = event.payload?.payment?.entity;
    if (!payment?.id || !payment?.order_id || payment.status !== 'captured') {
      return NextResponse.json({ received: true, ignored: 'no payment entity' });
    }

    const booking = await writeClient.fetch(
      `*[_type == "booking" && razorpayOrderId == $oid][0]`,
      { oid: payment.order_id }
    );

    if (!booking) {
      // Not one of our bookings (or order not linked). Acknowledge so Razorpay stops retrying.
      console.error('Webhook: no booking for order', payment.order_id);
      return NextResponse.json({ received: true, ignored: 'booking not found' });
    }

    const mismatch = checkPaymentMatchesBooking(booking, payment);
    if (mismatch) {
      console.error('Webhook: payment/booking mismatch', mismatch, booking.referenceId, payment.id);
      return NextResponse.json({ received: true, ignored: mismatch });
    }

    const result = await finalizeCapturedPayment(booking, payment);
    return NextResponse.json({ received: true, status: result.status });
  } catch (error) {
    // 500 makes Razorpay retry later
    console.error('Webhook processing error:', error);
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }
}
