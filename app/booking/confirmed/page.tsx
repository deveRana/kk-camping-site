import { notFound } from 'next/navigation';
import { getBookingByRef, getProperties } from '@/lib/sanity/data';
import { BookingConfirmedView } from './ConfirmedView';

export const dynamic = 'force-dynamic';

export default async function BookingConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ referenceId?: string; propertyId?: string; checkIn?: string; checkOut?: string }>;
}) {
  const { referenceId, propertyId, checkIn, checkOut } = await searchParams;
  const [properties, booking] = await Promise.all([
    getProperties(),
    referenceId ? getBookingByRef(referenceId) : Promise.resolve(null),
  ]);

  const property = properties.find((p) => p.id === propertyId) ?? properties[0];
  if (!property) notFound();

  return (
    <BookingConfirmedView
      property={property}
      refId={referenceId || 'LK-2026-8891'}
      checkInDate={booking?.checkInDate ?? checkIn}
      checkOutDate={booking?.checkOutDate ?? checkOut}
      bookingDate={booking?.bookingDate}
    />
  );
}
