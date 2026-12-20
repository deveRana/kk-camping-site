/**
 * Event definitions used by the event pages and by /api/bookings.
 * Dates and prices for events are decided HERE (server side), never by the browser.
 */

export interface EventConfig {
  slug: string;
  name: string;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD
  /**
   * Per-person event price by property slug. Properties not listed here fall back
   * to their regular per-person price from Sanity.
   * TODO: set the real New Year prices here.
   */
  priceBySlug: Record<string, number>;
}

export const EVENTS: Record<string, EventConfig> = {
  'new-year-camping-party-2027-pawna-lake': {
    slug: 'new-year-camping-party-2027-pawna-lake',
    name: 'New Year Camping Party & Celebrations 2027',
    checkInDate: '2026-12-31',
    checkOutDate: '2027-01-01',
    priceBySlug: {},
  },
};

export function getEvent(slug: string): EventConfig | null {
  return EVENTS[slug] ?? null;
}

export function getEventPrice(event: EventConfig, propertySlug: string, regularPrice: number): number {
  return event.priceBySlug[propertySlug] ?? regularPrice;
}
