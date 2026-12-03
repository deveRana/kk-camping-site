import crypto from 'crypto';

/**
 * Invoice links are protected by a token derived from the booking reference
 * with a server secret, so a reference ID alone can't be used to open someone
 * else's invoice. Set INVOICE_SECRET in production; otherwise a server-only
 * secret that already exists is used as a fallback.
 */
function secret(): string {
  const s =
    process.env.INVOICE_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.SANITY_API_WRITE_TOKEN;
  if (!s) throw new Error('No server secret configured for invoice tokens (set INVOICE_SECRET).');
  return s;
}

export function invoiceToken(referenceId: string): string {
  return crypto.createHmac('sha256', secret()).update(`invoice:${referenceId}`).digest('hex').slice(0, 32);
}

export function isValidInvoiceToken(referenceId: string, token: string | null | undefined): boolean {
  if (!token) return false;
  const expected = invoiceToken(referenceId);
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function invoiceUrl(referenceId: string): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://lakeorastay.com';
  return `${base}/api/invoice?ref=${encodeURIComponent(referenceId)}&token=${invoiceToken(referenceId)}`;
}
