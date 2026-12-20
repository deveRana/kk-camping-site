import { NextRequest, NextResponse } from 'next/server';
import { writeClient } from '@/lib/sanity/client';
import { sendBookingEmails } from '@/lib/email/client';
import { generateGuestConfirmationEmail, generateAdminNotificationEmail } from '@/lib/email/templates';
import { validateBookingData, sanitizeBookingData } from '@/lib/validation';
import { randomInt } from 'crypto';
import { getEvent, getEventPrice } from '@/lib/events';
import { getClientIp, rateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    // Rate limit: 10 booking attempts per IP per 10 minutes
    if (!rateLimit(`booking:${getClientIp(request)}`, 10, 10 * 60 * 1000)) {
      return NextResponse.json(
        { error: 'Too many booking attempts. Please try again in a few minutes.' },
        { status: 429 }
      );
    }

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
      propertyId,
      guestName,
      guestEmail,
      guestPhone,
      guestCity,
      numberOfGuests,
      vegCount,
      nonVegCount,
      notes: rawNotes,
      eventSlug,
      dataConsent,
      consentTimestamp,
    } = body;

    // Event bookings: dates are fixed by the event, never taken from the browser.
    const event = eventSlug ? getEvent(String(eventSlug)) : null;
    if (eventSlug && !event) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }
    const checkInDate: string = event ? event.checkInDate : body.checkInDate;
    const checkOutDate: string = event ? event.checkOutDate : body.checkOutDate;
    const notes: string | undefined = event
      ? `Event: ${event.name}${rawNotes ? ` | ${rawNotes}` : ''}`
      : rawNotes;

    // Validate required fields
    if (!propertyId || !guestName || !guestEmail || !guestPhone || !numberOfGuests || !checkInDate || !checkOutDate) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // DPDPA Compliance - Validate consent
    if (!dataConsent || dataConsent !== true) {
      return NextResponse.json(
        { error: 'Data collection consent is required as per DPDPA 2023' },
        { status: 400 }
      );
    }

    if (!consentTimestamp) {
      return NextResponse.json(
        { error: 'Consent timestamp is required' },
        { status: 400 }
      );
    }

    // Prices are NEVER trusted from the browser: look the property up in Sanity
    // and compute everything on the server.
    const property = await writeClient.fetch(
      `*[_type == "property" && _id == $id][0]{ title, category, price, "slug": slug.current }`,
      { id: String(propertyId) }
    );

    if (!property || typeof property.price !== 'number') {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }

    const guests = Number(numberOfGuests);
    const unitPrice = event ? getEventPrice(event, property.slug, property.price) : property.price;
    const basePrice = unitPrice * guests;
    const totalAmount = basePrice;
    const advanceAmount = Math.round(totalAmount * 0.5);
    const remainingAmount = totalAmount - advanceAmount;

    // Generate a unique reference ID on the server (LS-YYYY-NNNN)
    let referenceId = '';
    for (let attempt = 0; attempt < 10 && !referenceId; attempt++) {
      const candidate = `LS-${new Date().getFullYear()}-${randomInt(1000, 10000)}`;
      const taken = await writeClient.fetch(
        `count(*[_type == "booking" && referenceId == $ref])`,
        { ref: candidate }
      );
      if (taken === 0) referenceId = candidate;
    }
    if (!referenceId) {
      return NextResponse.json(
        { error: 'Could not generate a booking reference. Please try again.' },
        { status: 503 }
      );
    }

    // Validate and sanitize input data (using the server-computed amounts)
    const validation = validateBookingData({
      ...body,
      checkInDate,
      checkOutDate,
      referenceId,
      basePrice,
      totalAmount,
      paymentMethod: 'razorpay',
    });
    if (!validation.isValid) {
      return NextResponse.json(
        { error: 'Invalid input data', details: validation.errors },
        { status: 400 }
      );
    }

    // Sanitize data to prevent injection attacks
    // propertyName comes from Sanity, not from the browser
    const sanitizedData = sanitizeBookingData({ ...body, notes, propertyName: property.title });

    // Bookings are ALWAYS created as pending/unpaid. They are confirmed only by
    // /api/razorpay/verify-payment after the payment is verified with Razorpay.
    const booking = await writeClient.create({
      _type: 'booking',
      referenceId,
      bookingDate: new Date().toISOString(),
      status: 'pending',

      // Property details (from Sanity)
      propertyId: String(propertyId),
      propertyName: property.title,
      propertyCategory: property.category,

      // Guest details (sanitized)
      guestName: sanitizedData.guestName,
      guestEmail: sanitizedData.guestEmail,
      guestPhone: sanitizedData.guestPhone,
      guestCity: sanitizedData.guestCity,

      // Booking details
      numberOfGuests: guests,
      ...(vegCount !== undefined && { vegCount: Number(vegCount) }),
      ...(nonVegCount !== undefined && { nonVegCount: Number(nonVegCount) }),
      checkInDate,
      checkOutDate,
      addons: [],

      // Pricing (server-computed)
      basePrice,
      addonTotal: 0,
      discount: 0,
      totalAmount,
      advanceAmount,
      remainingAmount,

      // Payment
      paymentMethod: 'razorpay',
      paymentStatus: 'pending',

      // Notes (sanitized)
      notes: sanitizedData.notes,

      // DPDPA Compliance - Consent
      dataConsent: true,
      consentTimestamp,
      consentIpAddress: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
    });

    return NextResponse.json({
      success: true,
      booking: {
        _id: booking._id,
        referenceId: booking.referenceId,
        status: booking.status,
      },
    });
  } catch (error) {
    console.error('Error creating booking:', error);
    // Don't expose internal error details to client
    return NextResponse.json(
      { error: 'Failed to create booking. Please try again or contact support.' },
      { status: 500 }
    );
  }
}

// GET endpoint to fetch bookings (SECURED - requires authentication token)
export async function GET(request: NextRequest) {
  try {
    // Require admin authentication
    const authHeader = request.headers.get('authorization');
    const adminToken = process.env.ADMIN_API_TOKEN;

    if (!authHeader || !adminToken || authHeader !== `Bearer ${adminToken}`) {
      return NextResponse.json(
        { error: 'Unauthorized. Admin access required.' },
        { status: 401 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const email = searchParams.get('email');
    const phone = searchParams.get('phone');
    const referenceId = searchParams.get('referenceId');

    // Use parameterized queries to prevent GROQ injection
    let query = '*[_type == "booking"';
    const params: Record<string, string> = {};

    if (email) {
      query += ' && guestEmail == $email';
      params.email = email;
    }
    if (phone) {
      query += ' && guestPhone == $phone';
      params.phone = phone;
    }
    if (referenceId) {
      query += ' && referenceId == $referenceId';
      params.referenceId = referenceId;
    }

    query += '] | order(bookingDate desc)';

    // Use parameterized query to prevent injection
    const bookings = await writeClient.fetch(query, params);

    return NextResponse.json({
      success: true,
      bookings,
    });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch bookings' },
      { status: 500 }
    );
  }
}
