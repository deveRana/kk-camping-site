'use client';

import React from 'react';
import Link from 'next/link';

/**
 * Temporary: the hero is currently the New Year event. To go back to the normal
 * hero, restore the previous version from git history (before "Convert hero to event").
 */
const EVENT_HREF = '/events/new-year-camping-party-2027-pawna-lake';
const EVENT_IMAGE =
  'https://images.unsplash.com/photo-1504851149312-7a075b496cc7?auto=format&fit=crop&w=2000&q=75';

const FACTS = [
  { icon: '📅', label: 'Date', value: '31 Dec 2026 – 1 Jan 2027' },
  { icon: '📍', label: 'Where', value: 'Pawna Lake' },
  { icon: '🚗', label: 'Drive', value: '2.5 hrs Mumbai · 1.5 hrs Pune' },
];

const HIGHLIGHTS = ['🎶 Live DJ & lights', '🍢 Personal BBQ', '🍛 Dinner buffet', '🔥 Campfire', '🎆 Fire crackers', '🎂 Midnight cake cutting'];

export const HeroSection: React.FC = () => {
  return (
    <section className="relative min-h-[680px] md:h-screen max-h-[940px] flex items-center justify-center pt-28 pb-24 overflow-visible z-20">
      <div className="absolute inset-0 overflow-hidden z-0">
        <img
          src={EVENT_IMAGE}
          alt="Tents and a campfire under a starry night sky at Pawna Lake"
          className="w-full h-full object-cover scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-forest-deep/60 via-forest-deep/55 to-forest-deep/95" />
      </div>

      <div className="relative z-10 text-center px-4 max-w-5xl mx-auto text-white">
        <p className="inline-flex items-center gap-2 mb-5 bg-sage text-forest-deep text-xs md:text-sm font-bold px-4 py-1.5 rounded-full reveal">
          <span className="w-2 h-2 rounded-full bg-forest-deep animate-pulse" />
          🎉 New Year Special · Limited tents
        </p>
        <h1 className="font-display text-4xl md:text-6xl lg:text-7xl font-medium leading-[1.05] mb-5 text-shadow-soft reveal-2">
          New Year Camping Party<br />
          <span className="italic text-sage">&amp; Celebrations 2027</span>
        </h1>
        <p className="text-base md:text-xl text-white/90 mb-7 max-w-2xl mx-auto font-light leading-relaxed reveal-3">
          Welcome 2027 under a blanket of stars, around a cozy campfire with the people you love — at Lakeora, Pawna Lake.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2 mb-8 reveal-3">
          {HIGHLIGHTS.map((h) => (
            <span key={h} className="bg-white/15 backdrop-blur border border-white/25 text-xs md:text-sm px-3.5 py-1.5 rounded-full">
              {h}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 reveal-3">
          <Link
            href={`${EVENT_HREF}#book`}
            className="bg-sage hover:bg-white text-forest-deep font-semibold px-9 py-4 rounded-full shadow-xl transition active:scale-95"
          >
            🎉 Book Your Spot
          </Link>
          <Link
            href={EVENT_HREF}
            className="border border-white/60 hover:bg-white/10 text-white font-medium px-9 py-4 rounded-full backdrop-blur transition"
          >
            View Itinerary &amp; Details
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto reveal-3">
          {FACTS.map((f) => (
            <div key={f.label} className="bg-white/10 backdrop-blur border border-white/20 rounded-2xl px-4 py-3 text-left">
              <p className="text-[11px] uppercase tracking-wider text-sage font-semibold">
                {f.icon} {f.label}
              </p>
              <p className="text-sm font-semibold mt-0.5">{f.value}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
