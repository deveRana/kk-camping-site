import { NextRequest, NextResponse } from 'next/server';
import { writeClient } from '@/lib/sanity/client';
import { validateEmail, validatePhone, sanitizeString } from '@/lib/validation';

// GET endpoint to fetch payments (SECURED - requires authentication)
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
    const bookingRef = searchParams.get('bookingRef');
    const email = searchParams.get('email');
    const transactionId = searchParams.get('transactionId');

    // Use parameterized queries to prevent GROQ injection
    let query = '*[_type == "payment"';
    const params: Record<string, string> = {};

    if (bookingRef) {
      query += ' && bookingReferenceId == $bookingRef';
      params.bookingRef = bookingRef;
    }
    if (email) {
      query += ' && customerEmail == $email';
      params.email = email;
    }
    if (transactionId) {
      query += ' && transactionId == $transactionId';
      params.transactionId = transactionId;
    }

    query += '] | order(paymentDate desc)';

    // Use parameterized query to prevent injection
    const payments = await writeClient.fetch(query, params);

    return NextResponse.json({
      success: true,
      payments,
    });
  } catch (error) {
    console.error('Error fetching payments:', error);
    return NextResponse.json(
      { error: 'Failed to fetch payments' },
      { status: 500 }
    );
  }
}
