import { NextRequest, NextResponse } from 'next/server';
import { createRazorpayOrder } from '@/lib/razorpay/server';
import { writeClient } from '@/lib/sanity/client';
import { getClientIp, rateLimit } from '@/lib/rate-limit';

/**
 * POST /api/razorpay/create-order
 *
 * Creates a Razorpay order for an existing pending booking. The amount is taken
 * from the booking stored in Sanity (never from the browser).
 */
export async function POST(request: NextRequest) {
  try {
    if (!rateLimit(`order:${getClientIp(request)}`, 20, 10 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 });
    }

    const contentType = request.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      return NextResponse.json(
        { error: 'Invalid content-type. Expected application/json' },
        { status: 400 }
      );
    }

    const { bookingReferenceId } = await request.json();

    if (!bookingReferenceId || typeof bookingReferenceId !== 'string') {
      return NextResponse.json(
        { error: 'Booking reference ID is required' },
        { status: 400 }
      );
    }

    const booking = await writeClient.fetch(
      `*[_type == "booking" && referenceId == $ref][0]{ _id, guestName, guestEmail, propertyName, numberOfGuests, advanceAmount, paymentStatus }`,
      { ref: bookingReferenceId }
    );

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (booking.paymentStatus === 'paid') {
      return NextResponse.json(
        { error: 'This booking is already paid.' },
        { status: 409 }
      );
    }

    const amount = Number(booking.advanceAmount);
    if (!amount || amount <= 0 || amount > 1000000) {
      return NextResponse.json({ error: 'Invalid booking amount' }, { status: 400 });
    }

    const result = await createRazorpayOrder({
      amount,
      currency: 'INR',
      receipt: bookingReferenceId.slice(0, 40),
      notes: {
        bookingReferenceId,
        guestName: booking.guestName || 'N/A',
        guestEmail: booking.guestEmail || 'N/A',
        propertyName: booking.propertyName || 'N/A',
      },
    });

    if (!result.success || !result.order) {
      console.error('Failed to create Razorpay order:', result.error);
      return NextResponse.json(
        { error: 'Failed to create payment order. Please try again or contact support.' },
        { status: 500 }
      );
    }

    // Remember which order belongs to this booking (checked on verification)
    await writeClient.patch(booking._id).set({ razorpayOrderId: result.order.id }).commit();

    return NextResponse.json({
      success: true,
      orderId: result.order.id,
      amount: result.order.amount, // in paise
      currency: result.order.currency,
      receipt: result.order.receipt,
    });
  } catch (error) {
    console.error('Error in create-order API:', error);
    return NextResponse.json(
      { error: 'Internal server error. Please try again later.' },
      { status: 500 }
    );
  }
}
