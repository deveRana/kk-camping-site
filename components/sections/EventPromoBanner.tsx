import Link from 'next/link';

/**
 * Homepage promo for the current event. To change or remove it, edit EVENT below
 * or delete <EventPromoBanner /> from app/page.tsx.
 */
const EVENT = {
  href: '/events/new-year-camping-party-2027-pawna-lake',
  eyebrow: 'New Year Special · 31 Dec 2026',
  title: 'New Year Camping Party 2027 at Pawna Lake',
  text: 'Live DJ, personal barbecue, campfire, fire crackers and midnight cake cutting.',
  image:
    'https://images.unsplash.com/photo-1504851149312-7a075b496cc7?auto=format&fit=crop&w=1800&q=75',
  chips: ['🎶 Live DJ', '🍢 BBQ & Dinner', '🔥 Campfire', '🎆 Fire crackers'],
};

export function EventPromoBanner() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <Link
        href={EVENT.href}
        className="group relative block overflow-hidden rounded-3xl shadow-2xl border border-mist"
      >
        <img
          src={EVENT.image}
          alt={EVENT.title}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-forest-deep/95 via-forest-deep/70 to-forest-deep/20" />
        <div className="relative p-8 md:p-12 lg:p-14 max-w-3xl space-y-4 text-white">
          <span className="inline-flex items-center gap-2 bg-sage text-forest-deep text-xs font-bold px-3.5 py-1.5 rounded-full">
            🎉 {EVENT.eyebrow}
          </span>
          <h2 className="font-display text-3xl md:text-5xl font-semibold leading-tight">{EVENT.title}</h2>
          <p className="text-white/85 md:text-lg max-w-xl">{EVENT.text}</p>
          <div className="flex flex-wrap gap-2">
            {EVENT.chips.map((c) => (
              <span key={c} className="bg-white/15 backdrop-blur border border-white/20 text-xs md:text-sm px-3 py-1.5 rounded-full">
                {c}
              </span>
            ))}
          </div>
          <span className="inline-flex items-center gap-2 bg-sage group-hover:bg-white text-forest-deep font-semibold px-8 py-3.5 rounded-full shadow-xl transition mt-2">
            Book Your Spot <span className="transition-transform group-hover:translate-x-1">→</span>
          </span>
        </div>
      </Link>
    </section>
  );
}
