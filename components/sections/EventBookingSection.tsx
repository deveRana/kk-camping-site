'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/toast/useToast';
import { formatStayDate } from '@/lib/dates';
import {
  createRazorpayOrderAPI,
  openRazorpayCheckout,
  verifyRazorpayPaymentAPI,
} from '@/lib/razorpay/client';

export interface EventStayOption {
  id: string;
  title: string;
  category: string;
  image: string;
  /** Per-person price for this event (already resolved on the server). */
  price: number;
  capacity: string;
  features: string[];
}

interface Props {
  eventSlug: string;
  eventName: string;
  checkInDate: string;
  checkOutDate: string;
  stays: EventStayOption[];
}

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

function Stepper({ value, onChange, min, max }: { value: number; onChange: (n: number) => void; min: number; max: number }) {
  const btn =
    'w-9 h-9 rounded-full border border-mist bg-white text-forest-deep text-lg font-semibold hover:bg-forest hover:text-white hover:border-forest transition disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-forest-deep disabled:cursor-not-allowed';
  return (
    <div className="inline-flex items-center gap-3">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease">
        −
      </button>
      <span className="w-8 text-center text-lg font-semibold text-forest-deep tabular-nums">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase">
        +
      </button>
    </div>
  );
}

function StepHeading({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-8 h-8 rounded-full bg-forest text-white text-sm font-bold flex items-center justify-center">{n}</span>
      <h3 className="font-display text-xl md:text-2xl font-semibold text-forest-deep">{title}</h3>
    </div>
  );
}

export function EventBookingSection({ eventSlug, eventName, checkInDate, checkOutDate, stays }: Props) {
  const router = useRouter();
  const { showToast } = useToast();

  const [stayId, setStayId] = useState(stays[0]?.id ?? '');
  const [guests, setGuests] = useState(2);
  const [nonVeg, setNonVeg] = useState(0);
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', city: '', notes: '', consent: false });
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(1);

  const stay = useMemo(() => stays.find((s) => s.id === stayId), [stays, stayId]);
  const veg = guests - nonVeg;
  const total = (stay?.price ?? 0) * guests;
  const advance = Math.round(total * 0.5);
  const remaining = total - advance;

  const setGuestCount = (n: number) => {
    const g = Math.min(50, Math.max(1, n));
    setGuests(g);
    setNonVeg((v) => Math.min(v, g));
  };

  const fail = (message: string) => {
    showToast({ type: 'error', message });
    return false;
  };

  const validateStep = (n: number) => {
    if (n === 1 && !stay) return fail('Please choose a stay type.');
    return true;
  };

  const goNext = () => {
    if (validateStep(step)) setStep((x) => Math.min(3, x + 1));
  };
  const goBack = () => setStep((x) => Math.max(1, x - 1));

  const validate = () => {
    if (!stay) return fail('Please choose a stay type.');
    if (!form.fullName.trim()) return fail('Please enter your full name.');
    if (form.phone.replace(/\D/g, '').length < 10) return fail('Please enter a valid 10-digit phone number.');
    if (!form.email.trim() || !form.email.includes('@')) return fail('Please enter a valid email address.');
    if (!form.consent) return fail('Please accept the data collection consent to proceed.');
    return true;
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) {
      goNext();
      return;
    }
    if (!validate() || !stay) return;
    setBusy(true);

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventSlug,
          propertyId: stay.id,
          guestName: form.fullName,
          guestEmail: form.email,
          guestPhone: form.phone,
          guestCity: form.city,
          numberOfGuests: guests,
          vegCount: veg,
          nonVegCount: nonVeg,
          notes: form.notes || undefined,
          dataConsent: true,
          consentTimestamp: new Date().toISOString(),
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to create booking');

      const refId: string = data.booking.referenceId;
      const order = await createRazorpayOrderAPI({ bookingReferenceId: refId });
      if (!order.success || !order.orderId) throw new Error(order.error || 'Failed to create payment order');

      await openRazorpayCheckout({
        orderId: order.orderId,
        amount: order.amount || advance * 100,
        currency: order.currency || 'INR',
        customerName: form.fullName,
        customerEmail: form.email,
        customerPhone: form.phone,
        description: `50% Advance - ${eventName} (${stay.title}, ${guests} guests)`,
        onSuccess: async (response) => {
          showToast({ type: 'success', message: 'Payment successful! Verifying...' });
          try {
            const verified = await verifyRazorpayPaymentAPI({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              bookingReferenceId: refId,
            });
            if (!verified.success || !verified.verified) throw new Error(verified.error || 'Payment verification failed');
            router.push(
              `/booking/confirmed?referenceId=${encodeURIComponent(refId)}&propertyId=${encodeURIComponent(stay.id)}&checkIn=${encodeURIComponent(checkInDate)}&checkOut=${encodeURIComponent(checkOutDate)}`
            );
          } catch (err) {
            console.error('Payment verification error:', err);
            showToast({ type: 'error', message: `Payment verification failed. Please contact support with reference: ${refId}` });
            setBusy(false);
          }
        },
        onFailure: (error) => {
          showToast({ type: 'error', message: error.description || 'Payment failed. Please try again.' });
          setBusy(false);
        },
        onDismiss: () => {
          showToast({ type: 'error', message: 'Payment cancelled. You can try again when ready.' });
          setBusy(false);
        },
      });
    } catch (err) {
      console.error('Event booking error:', err);
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to process booking. Please try again.' });
      setBusy(false);
    }
  };

  if (stays.length === 0) return null;

  return (
    <section id="book" className="scroll-mt-24 relative overflow-hidden rounded-3xl bg-forest-deep text-white shadow-2xl">
      <div className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_20%_10%,#d4a24c55,transparent_45%),radial-gradient(circle_at_90%_80%,#4a7c5955,transparent_50%)]" />
      <div className="relative p-6 md:p-10 space-y-8">
        <div className="space-y-2 text-center max-w-2xl mx-auto">
          <p className="eyebrow text-sage">Limited tents · New Year&apos;s Eve</p>
          <h2 className="font-display text-3xl md:text-4xl font-semibold">Book Your New Year Camping Spot</h2>
          <p className="text-white/75 text-sm">
            {formatStayDate(checkInDate)} → {formatStayDate(checkOutDate)} · Pay just 50% now, rest on arrival.
          </p>
        </div>

        <form onSubmit={handleBook} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            {/* Progress */}
            <ol className="flex items-center gap-2 text-xs font-semibold">
              {["Stay", "Guests", "Details"].map((label, i) => {
                const n = i + 1;
                const done = step > n;
                const active = step === n;
                return (
                  <li key={label} className="flex-1">
                    <button
                      type="button"
                      disabled={n > step || busy}
                      onClick={() => setStep(n)}
                      className="w-full text-left space-y-1.5 disabled:cursor-default"
                    >
                      <span className={`block h-1.5 rounded-full transition-all ${done || active ? 'bg-sage' : 'bg-white/20'}`} />
                      <span className={active ? 'text-white' : done ? 'text-sage' : 'text-white/50'}>{n}. {label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* 1. Stay type */}
            {step === 1 && (
            <div className="bg-white rounded-2xl p-5 md:p-6 text-forest-deep space-y-5">
              <StepHeading n={1} title="Choose your stay type" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {stays.map((s) => {
                  const active = s.id === stayId;
                  return (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setStayId(s.id)}
                      aria-pressed={active}
                      className={`group text-left rounded-2xl overflow-hidden border-2 transition-all ${
                        active ? 'border-forest shadow-lg ring-4 ring-forest/15' : 'border-mist hover:border-forest/50'
                      }`}
                    >
                      <div className="relative h-36 overflow-hidden">
                        <img src={s.image} alt={s.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" loading="lazy" />
                        <span className="absolute top-3 left-3 bg-white/90 text-forest-deep text-[11px] font-semibold px-2.5 py-1 rounded-full">
                          {s.category}
                        </span>
                        {active && (
                          <span className="absolute top-3 right-3 w-7 h-7 rounded-full bg-forest text-white flex items-center justify-center">
                            <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                              <path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 011.4-1.4l3.8 3.8 6.8-6.8a1 1 0 011.4 0z" clipRule="evenodd" />
                            </svg>
                          </span>
                        )}
                      </div>
                      <div className="p-4 space-y-1.5">
                        <h4 className="font-semibold leading-tight">{s.title}</h4>
                        {s.capacity && <p className="text-xs text-forest-deep/60">{s.capacity}</p>}
                        <p className="text-forest font-bold">
                          {inr(s.price)} <span className="text-xs font-medium text-forest-deep/60">/ person</span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            )}

            {/* 2. Guests & food */}
            {step === 2 && (
            <div className="bg-white rounded-2xl p-5 md:p-6 text-forest-deep space-y-5">
              <StepHeading n={2} title="Guests & food preference" />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-semibold">Total guests</p>
                  <p className="text-xs text-forest-deep/60">Everyone staying overnight</p>
                </div>
                <Stepper value={guests} onChange={setGuestCount} min={1} max={50} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-mist">
                <div className="flex items-center justify-between gap-3 rounded-xl bg-green-50 border border-green-200 p-4">
                  <div>
                    <p className="font-semibold text-sm">🥗 Vegetarian</p>
                    <p className="text-xs text-green-700">Jain food available</p>
                  </div>
                  <Stepper value={veg} onChange={(n) => setNonVeg(guests - Math.min(guests, Math.max(0, n)))} min={0} max={guests} />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 border border-amber-200 p-4">
                  <div>
                    <p className="font-semibold text-sm">🍗 Non-vegetarian</p>
                    <p className="text-xs text-amber-700">Barbecue &amp; dinner</p>
                  </div>
                  <Stepper value={nonVeg} onChange={(n) => setNonVeg(Math.min(guests, Math.max(0, n)))} min={0} max={guests} />
                </div>
              </div>
            </div>
            )}

            {/* 3. Details */}
            {step === 3 && (
            <div className="bg-white rounded-2xl p-5 md:p-6 text-forest-deep space-y-5">
              <StepHeading n={3} title="Your details" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Full Name *" placeholder="e.g. Rahul Sharma" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
                <Input label="Phone / WhatsApp *" placeholder="+91 98765 43210" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                <Input label="Email Address *" type="email" placeholder="name@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                <Input label="City" placeholder="e.g. Mumbai / Pune" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="event-notes" className="text-xs font-semibold uppercase tracking-wider text-forest-deep">
                  Special requests (optional)
                </label>
                <textarea
                  id="event-notes"
                  rows={2}
                  maxLength={500}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Celebrating a birthday? Jain meals? Let us know."
                  className="w-full bg-white border border-mist rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:border-forest focus:ring-forest"
                />
              </div>
              <label className="flex items-start gap-3 cursor-pointer rounded-xl bg-sky-50 border border-sky-200 p-4">
                <input
                  type="checkbox"
                  checked={form.consent}
                  onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                  className="mt-0.5 w-5 h-5 accent-forest cursor-pointer"
                />
                <span className="text-xs text-forest-deep/80 leading-relaxed">
                  <strong className="text-forest-deep">Data consent *</strong> — I consent to Lakeora processing my name, email, phone and city to manage this booking, as per the DPDPA 2023. See our{' '}
                  <a href="/privacy" target="_blank" className="underline text-forest">Privacy Policy</a>.
                </span>
              </label>
            </div>
            )}

            {/* Step navigation */}
            <div className="flex items-center justify-between gap-3">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={goBack}
                  disabled={busy}
                  className="rounded-xl border border-white/30 text-white font-semibold px-5 py-3 text-sm hover:bg-white/10 transition disabled:opacity-50"
                >
                  ← Back
                </button>
              ) : (
                <span />
              )}
              {step < 3 && (
                <button
                  type="button"
                  onClick={goNext}
                  className="rounded-xl bg-sage text-forest-deep font-semibold px-7 py-3 text-sm hover:bg-white transition active:scale-[0.98]"
                >
                  Continue →
                </button>
              )}
            </div>
          </div>

          {/* Summary */}
          <aside className="lg:sticky lg:top-28 bg-white rounded-2xl p-6 text-forest-deep space-y-5 shadow-xl">
            <h3 className="font-display text-xl font-semibold border-b border-mist pb-3">Your booking</h3>
            {stay && (
              <div className="flex gap-3">
                <img src={stay.image} alt={stay.title} className="w-16 h-16 rounded-xl object-cover border border-mist" />
                <div className="min-w-0">
                  <p className="font-semibold text-sm leading-tight">{stay.title}</p>
                  <p className="text-xs text-forest-deep/60 mt-1">
                    {guests} {guests === 1 ? 'guest' : 'guests'} · {veg} veg · {nonVeg} non-veg
                  </p>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 text-xs pt-4 border-t border-mist">
              <div>
                <span className="text-forest-deep/60 block">Check-in · 4 PM</span>
                <span className="font-semibold">{formatStayDate(checkInDate)}</span>
              </div>
              <div>
                <span className="text-forest-deep/60 block">Check-out · 11 AM</span>
                <span className="font-semibold">{formatStayDate(checkOutDate)}</span>
              </div>
            </div>
            <div className="space-y-2 text-sm pt-4 border-t border-mist">
              <div className="flex justify-between text-forest-deep/80">
                <span>{guests} × {inr(stay?.price ?? 0)}</span>
                <span>{inr(total)}</span>
              </div>
              <div className="flex justify-between font-bold text-forest text-base pt-2 border-t border-mist">
                <span>Total</span>
                <span>{inr(total)}</span>
              </div>
              <div className="rounded-xl bg-green-50 border border-green-200 p-3 space-y-1.5 mt-2">
                <div className="flex justify-between font-bold text-green-700">
                  <span>Pay now (50%)</span>
                  <span>{inr(advance)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-amber-700">
                  <span>Pay on arrival</span>
                  <span>{inr(remaining)}</span>
                </div>
              </div>
            </div>
            {step === 3 && (
            <>
            <button
              type="submit"
              disabled={busy || !stay}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest hover:bg-forest-dark text-white font-semibold py-3.5 shadow-md transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy ? 'Processing… please wait' : `Pay ${inr(advance)} & Reserve`}
            </button>
            <p className="text-[11px] text-center text-forest-deep/60">
              🔒 Secure payment via Razorpay · UPI, cards, net banking
            </p>
            </>
            )}
          </aside>
        </form>
      </div>
    </section>
  );
}
