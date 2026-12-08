'use client';

import { useEffect, useRef, useState } from 'react';
import { SHOP, OCCASIONS, isPincodeServed } from '@/lib/config';
import { Field } from '@/components/ui/field';
import { WhatsAppIcon, MapPinIcon, ClockIcon, CheckIcon } from '@/components/ui/icons';
import { buildWhatsAppUrl } from '@/lib/order-text';
import { useSmoothScroll } from '@/components/providers/SmoothScroll';
import { Reveal } from '@/components/ui/reveal';
import { gsap, registerGsapPlugins } from '@/lib/gsap';

const STYLES = `
@keyframes ctDraw{to{stroke-dashoffset:0}}
@keyframes ctPop{from{opacity:0;transform:scale(.7)}to{opacity:1;transform:none}}
.ct-ring{stroke-dasharray:1;stroke-dashoffset:1;animation:ctDraw .7s ease-out forwards}
.ct-tick{stroke-dasharray:1;stroke-dashoffset:1;animation:ctDraw .5s ease-out .55s forwards}
.ct-pop{animation:ctPop .6s cubic-bezier(.2,.8,.2,1) both}

/* scroll-drawn ornaments (visible by default; GSAP draws them when motion is allowed) */
.ct-wave path,.ct-flourish path{stroke-dasharray:1;stroke-dashoffset:0}

.ct-btn{min-height:40px;transition:transform .3s cubic-bezier(.2,.8,.2,1),box-shadow .3s,filter .3s,border-color .3s}
.ct-btn:active{transform:scale(.98)}
.ct-btn svg{transition:transform .45s cubic-bezier(.2,.8,.2,1)}
@media (pointer:coarse){.ct-btn{min-height:44px}}

.ct-card{transition:border-color .4s cubic-bezier(.2,.8,.2,1),box-shadow .4s cubic-bezier(.2,.8,.2,1)}
.ct-card:focus-within{border-color:rgba(196,164,106,.85)!important;box-shadow:0 0 0 4px rgba(196,164,106,.12),0 22px 36px -26px rgba(64,8,19,.35)}

@media (hover:hover) and (pointer:fine){
  .ct-btn:hover{transform:translateY(-1px);filter:brightness(1.06)}
  .ct-btn:hover svg{transform:translate3d(0,-1px,0) rotate(-6deg)}
  .ct-tile:hover{border-color:var(--mg-gold,#c4a46a)}
  .ct-card:hover{border-color:var(--border-strong);box-shadow:0 18px 32px -24px rgba(64,8,19,.3)}
}

@media (prefers-reduced-motion:reduce){
  .ct-ring,.ct-tick{animation:none;stroke-dashoffset:0}
  .ct-pop{animation:none}
  .ct-btn,.ct-card,.ct-btn svg{transition:none}
}
`;

const prettyPhone = (p: string) =>
  p.length === 12 ? `+${p.slice(0, 2)} ${p.slice(2, 7)} ${p.slice(7)}` : `+${p}`;

/** Live header height as a negative Lenis offset, plus extra breathing room */
function headerOffset(extra = 40): number {
  const raw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height'));
  return -((Number.isFinite(raw) ? raw : 64) + extra);
}

type InfoItem = {
  icon: typeof MapPinIcon;
  title: string;
  lines: string[];
  chips?: readonly string[];
};

const INFO: InfoItem[] = [
  {
    icon: MapPinIcon,
    title: 'Delivery area',
    lines: [SHOP.area, `Fee ₹${SHOP.deliveryFee} · Free above ₹${SHOP.freeDeliveryAbove}`],
    chips: SHOP.pincodes,
  },
  {
    icon: ClockIcon,
    title: 'Notice & hours',
    lines: [
      `Ready cakes: ${SHOP.minNoticeNormal}h notice`,
      `Custom cakes: ${SHOP.minNoticeCustom}h notice`,
      `Same-day cutoff: ${SHOP.sameDayCutoff}`,
      `Open ${SHOP.hours}`,
    ],
  },
];

/* ------------------------------- Pincode check ------------------------------- */
function PincodeCheck() {
  const [pin, setPin] = useState('');
  const complete = pin.length === 6;
  const served = complete && isPincodeServed(pin);

  return (
    <div className="ct-card rounded-xl border p-4 md:p-5" style={{ borderColor: 'var(--border)', background: 'var(--surface-1)' }}>
      <label htmlFor="pincode-check" className="caption mb-3 block">
        Do we deliver to you?
      </label>
      <input
        id="pincode-check"
        type="text"
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={6}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        placeholder="Enter your 6-digit pincode"
        className="input-field w-full"
      />
      <div aria-live="polite" className="min-h-[1.5rem] pt-3">
        {complete && (
          <p key={pin} className="ct-pop flex items-start gap-2 text-[13.5px]" style={{ color: served ? '#2f7d4a' : 'var(--fg-muted)' }}>
            {served ? (
              <>
                <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
                Yes, we deliver to {pin}.
              </>
            ) : (
              <>We don&apos;t deliver to {pin} yet. Message us on WhatsApp and we&apos;ll see what we can do.</>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------- Contact ---------------------------------- */
export function Contact() {
  const smoothScroll = useSmoothScroll();
  const sectionRef = useRef<HTMLElement>(null);
  const flourishRef = useRef<SVGSVGElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [occasion, setOccasion] = useState('');
  const [message, setMessage] = useState('');
  const [trap, setTrap] = useState(''); // honeypot: real people never fill this
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [waLink, setWaLink] = useState('');

  /* Scroll-drawn ornaments and chip cascade (ScrollTrigger, synced to Lenis) */
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    registerGsapPlugins();
    const mm = gsap.matchMedia(section);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // Gold curve at the top draws as the section arrives: a bridge from the previous section
      gsap.fromTo(
        '.ct-wave path',
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'top 30%', scrub: 0.6 } }
      );

      if (flourishRef.current) {
        gsap.fromTo(
          flourishRef.current.querySelectorAll('path'),
          { strokeDashoffset: 1 },
          {
            strokeDashoffset: 0,
            duration: 1.6,
            ease: 'power2.inOut',
            stagger: 0.15,
            scrollTrigger: { trigger: flourishRef.current, start: 'top 88%', once: true },
          }
        );
      }

      if (chipsRef.current) {
        gsap.from(chipsRef.current.children, {
          opacity: 0,
          y: 8,
          scale: 0.94,
          duration: 0.55,
          stagger: 0.045,
          ease: 'power3.out',
          scrollTrigger: { trigger: chipsRef.current, start: 'top 92%', once: true },
        });
      }
    });
    return () => mm.revert();
  }, []);

  useEffect(() => {
    if (status !== 'sent') return;
    const el = sentRef.current;
    if (!el) return;
    const t = window.setTimeout(() => {
      if (smoothScroll) smoothScroll.scrollTo(el, { offset: headerOffset() });
      else el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [status, smoothScroll]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;
    if (trap) {
      setStatus('sent'); // bot: look successful, send nothing
      return;
    }
    setStatus('sending');
    setErrorMsg('');
    try {
      const res = await fetch('/api/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, occasion, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong');
      setStatus('sent');
      const waText = `New enquiry from ${name}\nOccasion: ${occasion}\nMessage: ${message}`;
      setWaLink(buildWhatsAppUrl(SHOP.whatsapp, waText));
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send');
    }
  };

  return (
    <section
      id="contact"
      ref={sectionRef}
      className="relative px-4 pb-16 pt-20 md:px-8 md:pb-28 md:pt-32"
      style={{ background: 'var(--bg)' }}
    >
      <style>{STYLES}</style>

      {/* Gold curve connecting from the section above */}
      <svg
        className="ct-wave pointer-events-none absolute inset-x-0 top-0 h-12 w-full md:h-20"
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M0 40 C 240 8, 480 8, 720 40 S 1200 72, 1440 40"
          stroke="var(--mg-gold, #c4a46a)"
          strokeWidth="1.2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          pathLength={1}
          opacity=".7"
        />
      </svg>

      <div className="mx-auto max-w-content">
        <Reveal>
          <div className="accent-line" />
          <h2 className="section-heading mb-2">
            Delivery &amp; <em className="h2-italic">Enquiry</em>
          </h2>
          <svg
            ref={flourishRef}
            className="ct-flourish mx-auto mb-3 block h-4 w-40"
            viewBox="0 0 160 16"
            fill="none"
            aria-hidden="true"
          >
            <path d="M4 8 H64" stroke="var(--mg-gold, #c4a46a)" strokeWidth="1" strokeLinecap="round" pathLength={1} />
            <path
              d="M80 2 C 82.5 6, 85 7.5, 90 8 C 85 8.5, 82.5 10, 80 14 C 77.5 10, 75 8.5, 70 8 C 75 7.5, 77.5 6, 80 2 Z"
              stroke="var(--mg-gold, #c4a46a)"
              strokeWidth="1"
              strokeLinejoin="round"
              pathLength={1}
            />
            <path d="M96 8 H156" stroke="var(--mg-gold, #c4a46a)" strokeWidth="1" strokeLinecap="round" pathLength={1} />
          </svg>
          <p className="mb-8 text-center text-[13.5px] text-[var(--fg-muted)] md:mb-12">We deliver across {SHOP.area}.</p>
        </Reveal>

        <div className="grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-12">
          {/* ------------------------------ Left: reach + info ------------------------------ */}
          <div className="space-y-4">
            <Reveal>
              <div className="grid grid-cols-2 gap-3">
                <a
                  href={`https://wa.me/${SHOP.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ct-btn flex h-14 items-center justify-center gap-2.5 rounded-full px-3 text-white"
                  style={{ background: '#1f9d55', boxShadow: '0 12px 22px -14px rgba(31,157,85,.8)' }}
                >
                  <WhatsAppIcon className="h-5 w-5 shrink-0" />
                  <span className="text-left leading-tight">
                    <span className="block text-[13px] font-medium">WhatsApp</span>
                    <span className="block text-[10.5px] tabular-nums opacity-85">{prettyPhone(SHOP.whatsapp)}</span>
                  </span>
                </a>
                <a
                  href={`tel:+${SHOP.phone}`}
                  className="ct-btn ct-tile flex h-14 items-center justify-center gap-2.5 rounded-full border px-3"
                  style={{ borderColor: 'var(--border-strong)', background: 'var(--surface-2)' }}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="shrink-0"
                    style={{ color: 'var(--mg-burgundy, #681f32)' }}
                  >
                    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
                  </svg>
                  <span className="text-left leading-tight">
                    <span className="block text-[13px] font-medium">Call us</span>
                    <span className="block text-[10.5px] tabular-nums text-[var(--fg-muted)]">{prettyPhone(SHOP.phone)}</span>
                  </span>
                </a>
              </div>
            </Reveal>

            <Reveal delay={0.08}>
              <PincodeCheck />
            </Reveal>

            <Reveal delay={0.16}>
              <div
                className="ct-card divide-y divide-[var(--border)] overflow-hidden rounded-xl border"
                style={{ borderColor: 'var(--border)', background: 'var(--surface-1)' }}
              >
                {INFO.map(({ icon: Icon, title, lines, chips }) => (
                  <div key={title} className="flex gap-3.5 p-4 md:p-5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
                      style={{ background: 'var(--surface-2)', borderColor: 'var(--mg-gold-line, rgba(196,164,106,.5))' }}
                    >
                      <Icon className="h-[18px] w-[18px]" style={{ color: 'var(--mg-burgundy, #681f32)' }} />
                    </span>
                    <div className="min-w-0">
                      <p className="caption">{title}</p>
                      {lines.map((line) => (
                        <p key={line} className="mt-1 text-[13.5px] leading-6 text-[var(--fg-muted)]">
                          {line}
                        </p>
                      ))}
                      {chips && (
                        <div ref={chipsRef} className="mt-3 flex flex-wrap gap-1.5">
                          {chips.map((c) => (
                            <span
                              key={c}
                              className="rounded-full border px-2.5 py-0.5 text-[11px] tabular-nums text-[var(--fg-muted)]"
                              style={{ borderColor: 'var(--border-strong)' }}
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>

          {/* ------------------------------ Right: form ------------------------------ */}
          <Reveal delay={0.1}>
            {status === 'sent' ? (
              <div
                ref={sentRef}
                className="space-y-3 rounded-2xl border p-7 text-center"
                style={{ background: 'var(--surface-1)', borderColor: 'var(--mg-gold-line, rgba(196,164,106,.5))' }}
              >
                <svg
                  width="52"
                  height="52"
                  viewBox="0 0 56 56"
                  fill="none"
                  stroke="var(--mg-burgundy, #681f32)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="ct-pop mx-auto"
                  aria-hidden="true"
                >
                  <rect className="ct-ring" x="4" y="4" width="48" height="48" rx="24" pathLength={1} />
                  <path className="ct-tick" d="M17 29l8 8 14-16" pathLength={1} />
                </svg>
                <p className="font-display text-xl md:text-2xl">Thank you for your enquiry</p>
                <p className="text-[13.5px] text-[var(--fg-muted)]">We will get back to you on WhatsApp shortly.</p>
                {waLink && (
                  <a href={waLink} target="_blank" rel="noopener noreferrer" className="mg-btn h-11 px-6 text-[14px]">
                    <WhatsAppIcon className="h-4 w-4" /> Send on WhatsApp too
                  </a>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="ct-card relative space-y-4 rounded-2xl border p-5 md:p-7"
                style={{ background: 'var(--surface-1)', borderColor: 'var(--border)' }}
              >
                {/* honeypot */}
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={trap}
                  onChange={(e) => setTrap(e.target.value)}
                  className="pointer-events-none absolute -left-[9999px] h-0 w-0 opacity-0"
                />

                <Field label="Name" required htmlFor="enquiry-name">
                  <input
                    id="enquiry-name"
                    type="text"
                    required
                    maxLength={100}
                    autoComplete="name"
                    autoCapitalize="words"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-field"
                    placeholder="Your name"
                  />
                </Field>
                <Field label="Phone" required htmlFor="enquiry-phone">
                  <input
                    id="enquiry-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    required
                    pattern="[6-9][0-9]{9}"
                    title="Enter a 10-digit Indian mobile number"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    className="input-field"
                    placeholder="10-digit mobile number"
                  />
                </Field>
                <Field label="Occasion" required htmlFor="enquiry-occasion">
                  <select id="enquiry-occasion" required value={occasion} onChange={(e) => setOccasion(e.target.value)} className="input-field">
                    <option value="">Select occasion</option>
                    {OCCASIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Message" required htmlFor="enquiry-message">
                  <textarea
                    id="enquiry-message"
                    required
                    maxLength={1000}
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="input-field resize-none !rounded-2xl py-3"
                    placeholder="Tell us what you need — cake type, size, date, any design ideas..."
                  />
                </Field>

                {status === 'error' && (
                  <p role="alert" className="text-[13.5px]" style={{ color: 'var(--error, #b3261e)' }}>
                    {errorMsg}
                  </p>
                )}

                <button type="submit" disabled={status === 'sending'} className="mg-btn h-12 w-full text-[15px] disabled:opacity-70">
                  {status === 'sending' ? (
                    <>
                      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                      Sending…
                    </>
                  ) : (
                    <>
                      Send Enquiry
                      <svg
                        className="mg-arrow"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                      </svg>
                    </>
                  )}
                </button>
              </form>
            )}
          </Reveal>
        </div>
      </div>
    </section>
  );
}