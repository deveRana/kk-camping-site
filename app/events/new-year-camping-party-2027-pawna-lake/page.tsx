import Link from 'next/link';
import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Badge } from '@/components/ui/Badge';
import { EventBookingSection } from '@/components/sections/EventBookingSection';
import { getProperties } from '@/lib/sanity/data';
import { getEvent, getEventPrice } from '@/lib/events';

export const revalidate = 60;

const SLUG = 'new-year-camping-party-2027-pawna-lake';
const PHONE = '+917499757607';
const img = (id: string, w = 1400) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

const IMAGES = {
  hero: img('1504851149312-7a075b496cc7', 2000),
  campfire: img('1478131143081-80f7f84ca84d'),
  friends: img('1475483768296-6163e08872a1'),
  dj: img('1514525253161-7a46d19cd819'),
  sparklers: img('1467810563316-b5476525c0f9'),
  confetti: img('1492684223066-81342ee5ff30'),
  sunrise: img('1533873984035-25970ab07461'),
  tent: img('1496545672447-f699b503d270'),
};

const TITLE = 'New Year Camping Party & Celebrations 2027 at Pawna Lake';
const DESCRIPTION =
  'Welcome 2027 at Pawna Lake with a live DJ, personal barbecue, campfire, fire crackers and midnight cake cutting. 31 Dec 2026 – 1 Jan 2027, about 2.5 hrs from Mumbai and 1.5 hrs from Pune.';

export const metadata: Metadata = {
  title: `${TITLE} — Lakeora`,
  description: DESCRIPTION,
  alternates: { canonical: `/events/${SLUG}` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    images: [IMAGES.hero],
  },
};

const DAY_1 = [
  { time: '04:00 PM', title: 'Reporting at campsite', note: 'Check in and settle into your tent.' },
  { time: '05:00 PM', title: 'Tea, coffee & snacks', note: 'Welcome drink and evening snacks.' },
  { time: '07:00 PM', title: 'Sunset & live DJ', note: 'A cozy evening begins with live DJ music and crazy-beats lighting effects.' },
  { time: '08:00 PM', title: 'Personal barbecue', note: 'Veg / Non-veg.' },
  { time: '09:30 PM', title: 'Dinner buffet', note: 'Veg / Non-veg. Jain food also available.' },
  { time: '10:00 PM', title: 'Campfire', note: 'Gather around the fire after dinner.' },
  { time: '11:00 PM', title: 'Celebrations begin', note: 'Different activities to build up to midnight.' },
  { time: '12:00 AM', title: 'Welcome 2027', note: 'Cake cutting and celebration with fire crackers.' },
];

const DAY_2 = [
  { time: '07:00 AM', title: 'Good morning', note: 'Wake up to a beautiful sunrise over the lake.' },
  { time: '08:00 AM', title: 'Breakfast', note: 'Two options, with tea & coffee.' },
  { time: '11:00 AM', title: 'Checkout', note: 'Check out from the campsite.' },
];

const MEALS = [
  'Mineral water',
  'Welcome drink & snacks',
  'Personal barbecue (Veg / Non-veg)',
  'Dinner buffet (Veg / Non-veg)',
  'Late-night hot tea & coffee',
  'Morning breakfast (2 options with tea & coffee)',
];

const CAMPING = [
  'Tent with bedding, blanket and pillows',
  'Indoor and outdoor games',
  'First aid support',
  'Wonderful ambiance in a pollution-free environment',
  'Live DJ with crazy-beats lighting effects',
  'Fire crackers night',
  'High security for safety',
];

const EXCLUSIONS = ['Travel to the campsite', 'Any other personal expenses'];

const OTHER_INFO = [
  'Clean and well-maintained western and Indian toilets',
  'Free parking space available',
];

const HIGHLIGHTS = [
  { label: 'Date', value: '31 Dec 2026 – 1 Jan 2027' },
  { label: 'Location', value: 'Pawna Lake, Maharashtra' },
  { label: 'From Mumbai', value: '~2.5 hrs drive' },
  { label: 'From Pune', value: '~1.5 hrs drive' },
];

function Check({ className = 'text-forest' }: { className?: string }) {
  return (
    <svg className={`w-5 h-5 flex-shrink-0 mt-0.5 ${className}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 011.4-1.4l3.8 3.8 6.8-6.8a1 1 0 011.4 0z" clipRule="evenodd" />
    </svg>
  );
}

function Cross() {
  return (
    <svg className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M4.3 4.3a1 1 0 011.4 0L10 8.6l4.3-4.3a1 1 0 111.4 1.4L11.4 10l4.3 4.3a1 1 0 01-1.4 1.4L10 11.4l-4.3 4.3a1 1 0 01-1.4-1.4L8.6 10 4.3 5.7a1 1 0 010-1.4z" clipRule="evenodd" />
    </svg>
  );
}

function ItemList({ items, icon }: { items: string[]; icon?: React.ReactNode }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-sm text-forest-deep/85">
          {icon ?? <Check />}
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Timeline({ items }: { items: typeof DAY_1 }) {
  return (
    <ol className="relative border-l-2 border-sage/60 ml-2 space-y-6">
      {items.map((s) => (
        <li key={s.time + s.title} className="pl-6 relative">
          <span className="absolute -left-[9px] top-1.5 w-4 h-4 rounded-full bg-forest border-4 border-white" />
          <p className="text-xs font-semibold tracking-wide text-forest uppercase">{s.time}</p>
          <h4 className="font-semibold text-forest-deep">{s.title}</h4>
          <p className="text-sm text-forest-deep/70">{s.note}</p>
        </li>
      ))}
    </ol>
  );
}

export default async function NewYearCampingParty2027Page() {
  const event = getEvent(SLUG)!;
  const properties = await getProperties();
  const stays = properties.map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    image: p.coverImage,
    price: getEventPrice(event, p.slug, p.price),
    capacity: p.capacity,
    features: p.features.slice(0, 3),
  }));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: TITLE,
    description: DESCRIPTION,
    startDate: '2026-12-31T16:00:00+05:30',
    endDate: '2027-01-01T11:00:00+05:30',
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: 'Lakeora Campsite, Pawna Lake',
      address: { '@type': 'PostalAddress', addressRegion: 'Maharashtra', addressCountry: 'IN' },
    },
    image: [IMAGES.hero],
    organizer: { '@type': 'Organization', name: 'Lakeora', url: 'https://lakeorastay.com' },
    url: `https://lakeorastay.com/events/${SLUG}`,
  };

  return (
    <div className="pb-24 lg:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <section className="relative h-[70vh] min-h-[460px] w-full overflow-hidden">
        <img src={IMAGES.hero} alt="Tents and a campfire under a starry night sky" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/20" />
        <div className="relative h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-12 space-y-4">
          <Badge variant="forest">New Year Special · 31 Dec 2026</Badge>
          <h1 className="font-display text-4xl md:text-6xl font-semibold text-white leading-tight max-w-4xl">
            New Year Camping Party &amp; Celebrations 2027 at Pawna Lake
          </h1>
          <p className="text-white/90 max-w-2xl text-base md:text-lg">
            Welcome 2027 under a blanket of stars, around a cozy campfire, with live DJ music, barbecue and fire crackers.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a href="#book" className="inline-flex items-center justify-center font-semibold rounded-xl px-7 py-3.5 text-base bg-forest hover:bg-forest-dark text-white shadow-md transition">
              Book Your Spot
            </a>
            <a href="#itinerary" className="inline-flex items-center justify-center font-semibold rounded-xl px-7 py-3.5 text-base border-2 border-white text-white hover:bg-white hover:text-forest-deep transition">
              View Itinerary
            </a>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
        <Breadcrumbs items={[{ label: 'Events' }, { label: 'New Year Camping Party 2027' }]} />

        {/* Quick facts */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {HIGHLIGHTS.map((h) => (
            <div key={h.label} className="bg-white border border-mist rounded-2xl p-5">
              <p className="eyebrow text-forest">{h.label}</p>
              <p className="mt-1 font-semibold text-forest-deep">{h.value}</p>
            </div>
          ))}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-14">
            {/* Overview */}
            <section className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-forest-deep">Overview</h2>
              <p className="text-forest-deep/85 leading-relaxed">
                Our isolated campsite sits amidst nature near Pawna Lake, approximately 2.5 hours from Mumbai and 1.5 hours from Pune.
                There&apos;s nothing quite like spending a night under a blanket of stars, sitting around a cozy campfire with good company.
              </p>
              <p className="text-forest-deep/85 leading-relaxed">
                Let&apos;s welcome 2027 in a camping-party way with your close friends and loved ones. Are you ready for it?
              </p>
              <div className="grid grid-cols-2 gap-4 pt-2">
                <img src={IMAGES.campfire} alt="Friends sitting around a campfire" className="h-56 w-full object-cover rounded-2xl border border-mist" loading="lazy" />
                <img src={IMAGES.friends} alt="Group enjoying a night campfire" className="h-56 w-full object-cover rounded-2xl border border-mist" loading="lazy" />
              </div>
            </section>

            {/* Itinerary */}
            <section id="itinerary" className="space-y-8 scroll-mt-24">
              <h2 className="font-display text-3xl font-semibold text-forest-deep">Itinerary</h2>

              <div className="bg-white border border-mist rounded-2xl p-6 md:p-8 space-y-6">
                <div>
                  <p className="eyebrow text-forest">Day 1</p>
                  <h3 className="font-display text-2xl font-semibold text-forest-deep">31 December 2026</h3>
                </div>
                <Timeline items={DAY_1} />
              </div>

              <div className="relative h-64 rounded-2xl overflow-hidden border border-mist">
                <img src={IMAGES.dj} alt="Live DJ with lighting effects" className="w-full h-full object-cover" loading="lazy" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent flex items-end p-6">
                  <p className="text-white font-display text-xl">Live DJ · Crazy-beats lighting · Fire crackers at midnight</p>
                </div>
              </div>

              <div className="bg-white border border-mist rounded-2xl p-6 md:p-8 space-y-6">
                <div>
                  <p className="eyebrow text-forest">Day 2</p>
                  <h3 className="font-display text-2xl font-semibold text-forest-deep">1 January 2027</h3>
                </div>
                <Timeline items={DAY_2} />
              </div>
            </section>

            {/* Inclusions */}
            <section className="space-y-6">
              <h2 className="font-display text-3xl font-semibold text-forest-deep">Inclusions &amp; Exclusions</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-mist rounded-2xl p-6 space-y-4">
                  <h3 className="font-semibold text-forest-deep text-lg">Meal inclusions</h3>
                  <ItemList items={MEALS} />
                </div>
                <div className="bg-white border border-mist rounded-2xl p-6 space-y-4">
                  <h3 className="font-semibold text-forest-deep text-lg">Camping inclusions</h3>
                  <ItemList items={CAMPING} />
                </div>
                <div className="bg-white border border-mist rounded-2xl p-6 space-y-4">
                  <h3 className="font-semibold text-forest-deep text-lg">Exclusions</h3>
                  <ItemList items={EXCLUSIONS} icon={<Cross />} />
                </div>
                <div className="bg-white border border-mist rounded-2xl p-6 space-y-4">
                  <h3 className="font-semibold text-forest-deep text-lg">Other information</h3>
                  <ItemList items={OTHER_INFO} />
                </div>
              </div>
            </section>

            {/* Gallery strip */}
            <section className="grid grid-cols-3 gap-4">
              <img src={IMAGES.sparklers} alt="Sparklers on New Year's night" className="h-44 w-full object-cover rounded-2xl" loading="lazy" />
              <img src={IMAGES.sunrise} alt="Misty sunrise over the campsite" className="h-44 w-full object-cover rounded-2xl" loading="lazy" />
              <img src={IMAGES.tent} alt="Tent at sunrise" className="h-44 w-full object-cover rounded-2xl" loading="lazy" />
            </section>
          </div>

          {/* Sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-28 bg-white border border-mist rounded-2xl shadow-lg p-6 space-y-5">
              <p className="eyebrow text-forest">Reserve your spot</p>
              <h3 className="font-display text-2xl font-semibold text-forest-deep">New Year 2027 Camping</h3>
              <p className="text-sm text-forest-deep/70">31 Dec 2026 · 4:00 PM to 1 Jan 2027 · 11:00 AM</p>
              <a href="#book" className="flex w-full items-center justify-center font-semibold rounded-xl px-5 py-3 text-sm bg-forest hover:bg-forest-dark text-white shadow-md transition">
                Book Your Spot
              </a>
              <a href={`tel:${PHONE}`} className="flex w-full items-center justify-center font-semibold rounded-xl px-5 py-3 text-sm border-2 border-forest text-forest hover:bg-forest hover:text-white transition">
                Call {PHONE.replace('+91', '+91 ')}
              </a>
              <Link href="/contact" className="flex w-full items-center justify-center font-semibold rounded-xl px-5 py-3 text-sm text-forest-deep/70 hover:text-forest transition">
                Send an enquiry
              </Link>
              <p className="text-xs text-forest-deep/60">Travel to the campsite is not included.</p>
            </div>
          </aside>
        </div>

        <EventBookingSection
          eventSlug={event.slug}
          eventName={event.name}
          checkInDate={event.checkInDate}
          checkOutDate={event.checkOutDate}
          stays={stays}
        />
      </div>

      {/* Mobile sticky bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-mist p-3 flex gap-3">
        <a href="#book" className="flex-1 text-center font-semibold rounded-xl px-4 py-3 text-sm bg-forest text-white">
          Book Now
        </a>
        <Link href="/contact" className="flex-1 text-center font-semibold rounded-xl px-4 py-3 text-sm border-2 border-forest text-forest">
          Enquire
        </Link>
      </div>
    </div>
  );
}
