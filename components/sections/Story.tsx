'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import Image from 'next/image';
import { SHOP, WHY_US } from '@/lib/config';
import { gsap, registerGsapPlugins } from '@/lib/gsap';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const fmt = (n: number) => n.toLocaleString('en-IN');

const HEADLINE: string = SHOP.tagline;
const WORDS = HEADLINE.split(' ');
const PULL_QUOTE = WHY_US[0].text;

// REPLACE with your real photo (portrait, ~1000px tall). The picsum URL is a placeholder.
const STORY_IMAGE = 'https://picsum.photos/seed/cake-story-craft/800/1000';

// Edit these to real numbers before launch. The JSX renders the final values, so nobody ever sees "0".
const STATS = [
  { value: 5000, suffix: '+', label: 'cakes delivered' },
  { value: 100, suffix: '%', label: 'fresh, never frozen' },
  { value: SHOP.minNoticeCustom, suffix: 'h', label: 'notice for custom cakes' },
] as const;

/* -------------------------------------------------------------------------- */
/*  Styles: entrance states are CSS (idle → armed → in).                       */
/*  Scroll-linked motion is GSAP ScrollTrigger (synced to Lenis).              */
/* -------------------------------------------------------------------------- */
const STYLES = `
.st-rise{transition:opacity .9s cubic-bezier(.2,.8,.2,1) var(--d,0s),transform .9s cubic-bezier(.2,.8,.2,1) var(--d,0s)}
[data-st="armed"] .st-rise{opacity:0;transform:translate3d(0,26px,0)}

.st-word{transition:transform 1.1s cubic-bezier(.16,1,.3,1) calc(var(--i,0) * 70ms)}
[data-st="armed"] .st-word{transform:translate3d(0,115%,0)}

/* arch photo rises in through a mask, image settles from a zoom */
.st-arch{clip-path:inset(0 0 0 0);transition:clip-path 1.5s cubic-bezier(.65,0,.35,1) .1s}
[data-st="armed"] .st-arch{clip-path:inset(100% 0 0 0)}
.st-zoom{transition:transform 2s cubic-bezier(.16,1,.3,1) .1s}
[data-st="armed"] .st-zoom{transform:scale(1.22)}

/* gold rules draw from the left */
.st-rule{transform-origin:left center;transition:transform 1.4s cubic-bezier(.65,0,.35,1) var(--d,.15s)}
[data-st="armed"] .st-rule{transform:scaleX(0)}

/* the gold arch outline (GSAP scrubs dashoffset; visible by default without JS) */
.st-arch-line path{stroke-dasharray:1;stroke-dashoffset:0}

.st-outline{color:transparent;-webkit-text-stroke:1px rgba(104,31,50,.16);font-style:italic}

.st-gold{background:linear-gradient(100deg,#9c7a3f 0%,#c4a46a 35%,#f3e2b8 50%,#c4a46a 65%,#9c7a3f 100%);background-size:250% 100%;
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;animation:stShine 8s ease-in-out infinite}
@keyframes stShine{0%,55%{background-position:100% 0}100%{background-position:0 0}}

.st-quote-mark{font-family:var(--font-display),Georgia,serif;line-height:.6;color:var(--mg-gold,#c4a46a)}

.st-cta .mg-arrow{transition:transform .45s cubic-bezier(.2,.8,.2,1)}

@media (prefers-reduced-motion:reduce){
  .st-rise,.st-word,.st-zoom,.st-arch,.st-rule{transition:none!important}
  [data-st="armed"] .st-rise,[data-st="armed"] .st-word,[data-st="armed"] .st-zoom{opacity:1;transform:none}
  [data-st="armed"] .st-arch{clip-path:none}
  [data-st="armed"] .st-rule{transform:none}
  .st-gold{animation:none;background-position:30% 0}
}
`;

/* -------------------------------------------------------------------------- */
/*  useReveal: idle (visible) → armed (hidden, below the fold) → in (revealed) */
/* -------------------------------------------------------------------------- */
type RevealState = 'idle' | 'armed' | 'in';

function useReveal<T extends HTMLElement>(threshold = 0.15) {
  const ref = useRef<T>(null);
  const [state, setState] = useState<RevealState>('idle');

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Already on screen (or above it): leave it visible, no hide/show flash
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;

    setState('armed');
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState('in');
          io.disconnect();
        }
      },
      { threshold, rootMargin: '0px 0px -6% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return [ref, state] as const;
}

/* -------------------------------------------------------------------------- */
/*  CountUp: React renders the final number; rAF animates it from 0            */
/* -------------------------------------------------------------------------- */
function CountUp({ value, start, delay = 0 }: { value: number; start: boolean; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!start) return;
    const el = ref.current;
    if (!el) return;

    let raf = 0;
    const t0 = performance.now() + delay;
    const dur = 2000;
    el.textContent = '0';
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / dur));
      const eased = 1 - Math.pow(1 - t, 4);
      el.textContent = fmt(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      el.textContent = fmt(value); // never leave a half-counted number behind
    };
  }, [start, value, delay]);

  return <span ref={ref}>{fmt(value)}</span>;
}

/* -------------------------------------------------------------------------- */
/*  Badge: rotation is scrubbed by scroll (see the GSAP effect)                 */
/* -------------------------------------------------------------------------- */
function SpinBadge({ pathId }: { pathId: string }) {
  return (
    <div
      aria-hidden="true"
      className="absolute -bottom-7 -right-1 z-10 h-[112px] w-[112px] md:-right-9 md:h-[132px] md:w-[132px]"
    >
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: 'var(--bg)',
          border: '1px solid var(--mg-gold-line, rgba(196,164,106,.5))',
          boxShadow: '0 14px 30px -14px rgba(64,8,19,0.4)',
        }}
      />
      <svg viewBox="0 0 120 120" className="st-badge-text absolute inset-0 h-full w-full" style={{ color: 'var(--mg-burgundy, #681f32)' }}>
        <defs>
          <path id={pathId} d="M60 60 m-46 0 a46 46 0 1 1 92 0 a46 46 0 1 1 -92 0" />
        </defs>
        <text fontSize="9.5" fontWeight="500" fill="currentColor" letterSpacing="1">
          <textPath href={`#${pathId}`} textLength="284" lengthAdjust="spacing">
            BAKED EACH MORNING · SMALL BATCHES ·
          </textPath>
        </text>
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2"
        style={{ color: 'var(--mg-gold, #c4a46a)' }}
      >
        <path d="M12 0c.7 6.9 5.1 11.3 12 12-6.9.7-11.3 5.1-12 12-.7-6.9-5.1-11.3-12-12C6.9 11.3 11.3 6.9 12 0z" fill="currentColor" />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
export function Story() {
  const rootRef = useRef<HTMLElement>(null);
  const craftRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const parallaxRef = useRef<HTMLDivElement>(null);
  const pathId = `st-${useId().replace(/:/g, '')}`;

  const [headRef, headState] = useReveal<HTMLDivElement>();
  const [imgRef, imgState] = useReveal<HTMLDivElement>();
  const [textRef, textState] = useReveal<HTMLDivElement>();
  const [statsRef, statsState] = useReveal<HTMLDivElement>(0.25);

  /*
   * Scroll-linked motion. ScrollTrigger is updated by Lenis (SmoothScrollProvider),
   * caches positions on refresh, and writes only transform / opacity / dashoffset.
   * No scroll listeners, no layout reads per frame.
   */
  useEffect(() => {
    const root = rootRef.current;
    const img = imgRef.current;
    if (!root || !img) return;
    registerGsapPlugins();

    const mm = gsap.matchMedia(root);
    mm.add(
      { motion: '(prefers-reduced-motion: no-preference)', desktop: '(min-width: 768px)' },
      (ctx) => {
        const { motion, desktop } = ctx.conditions as { motion: boolean; desktop: boolean };
        if (!motion) return;

        const across = { trigger: root, start: 'top bottom', end: 'bottom top', scrub: true };
        const throughImg = { trigger: img, start: 'top bottom', end: 'bottom top', scrub: true };

        // Editorial background word drifts across the section
        gsap.fromTo(craftRef.current, { xPercent: -6 }, { xPercent: desktop ? 16 : 8, ease: 'none', scrollTrigger: across });

        // Soft blush light builds as the story arrives, then fades
        gsap
          .timeline({ scrollTrigger: across })
          .fromTo('.st-glow', { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, ease: 'none', duration: 1 })
          .to('.st-glow', { opacity: 0.25, ease: 'none', duration: 1 });

        // Photo depth: image layer and frame move against each other
        gsap.fromTo(parallaxRef.current, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: throughImg });
        gsap.fromTo(frameRef.current, { y: desktop ? 14 : 8 }, { y: desktop ? -14 : -8, ease: 'none', scrollTrigger: throughImg });

        // Gold arch outline draws itself around the photo
        gsap.fromTo(
          '.st-arch-line path',
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: img, start: 'top 85%', end: 'center 45%', scrub: 0.6 } }
        );

        // Badge turns with the scroll
        gsap.to('.st-badge-text', {
          rotation: desktop ? 320 : 220,
          transformOrigin: '50% 50%',
          ease: 'none',
          scrollTrigger: { ...across, scrub: 0.8 },
        });

        // Desktop: headline and body move at different speeds from the photo
        if (desktop) {
          gsap.fromTo(headRef.current, { y: 40 }, { y: -40, ease: 'none', scrollTrigger: across });
          gsap.fromTo(textRef.current, { y: 24 }, { y: -24, ease: 'none', scrollTrigger: across });
        }
      }
    );
    return () => mm.revert();
  }, [imgRef, headRef, textRef]);

  return (
    <section
      id="story"
      ref={rootRef}
      className="relative isolate overflow-hidden px-4 py-20 md:px-8 md:py-32"
      style={{ background: 'var(--bg)' }}
    >
      <style>{STYLES}</style>

      {/* ambient blush light */}
      <div
        aria-hidden="true"
        className="st-glow pointer-events-none absolute -z-10 h-[70vw] w-[70vw] rounded-full md:h-[48vw] md:w-[48vw]"
        style={{
          left: '-12%',
          top: '8%',
          background: 'radial-gradient(circle, rgba(216,166,165,.32) 0%, rgba(196,164,106,.12) 40%, transparent 70%)',
        }}
      />

      <div
        ref={craftRef}
        className="pointer-events-none absolute left-0 top-[14%] z-0 select-none will-change-transform md:top-1/4"
        aria-hidden="true"
      >
        <span
          className="st-outline font-display font-light"
          style={{ fontSize: 'clamp(6rem, 24vw, 16rem)', letterSpacing: '-0.02em' }}
        >
          CRAFT
        </span>
      </div>

      <div className="relative z-10 mx-auto max-w-content">
        <div className="grid grid-cols-1 gap-y-12 md:grid-cols-2 md:items-center md:gap-x-16 md:gap-y-6">
          {/* ---------------- Headline ---------------- */}
          <div ref={headRef} data-st={headState} className="will-change-transform md:col-start-2 md:row-start-1 md:self-end">
            <div className="flex items-center gap-4">
              <span className="st-rule block h-px w-12" style={{ background: 'var(--mg-gold, #c4a46a)' }} />
              <span className="st-rise text-[10px] font-medium uppercase tracking-[0.32em]" style={{ color: 'var(--mg-burgundy, #681f32)' }}>
                Our story
              </span>
            </div>
            <h2
              aria-label={HEADLINE}
              className="mt-6 font-display font-light text-balance"
              style={{ fontSize: 'clamp(2.4rem, 9vw, 4rem)', lineHeight: 1.04, color: 'var(--mg-burgundy, #681f32)' }}
            >
              {WORDS.map((word, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="mr-[0.18em] inline-block overflow-hidden pb-[0.12em] pr-[0.06em] align-bottom"
                >
                  <span className="st-word inline-block" style={{ '--i': i } as CSSProperties}>
                    {word === 'patient' ? <em className="st-gold font-normal">{word}</em> : word}
                  </span>
                </span>
              ))}
            </h2>
          </div>

          {/* ---------------- Arch image ---------------- */}
          <div
            ref={imgRef}
            data-st={imgState}
            className="relative mx-auto w-full max-w-[420px] md:col-start-1 md:row-span-2 md:row-start-1 md:mx-0 md:max-w-[460px] md:justify-self-start"
          >
            <div className="st-rise relative">
              {/* frame: faint base border + gold line that draws itself */}
              <div ref={frameRef} className="pointer-events-none absolute -inset-3 will-change-transform">
                <div className="absolute inset-0 rounded-b-[36px] rounded-t-[999px] border border-[var(--border-strong)]" />
                <svg
                  className="st-arch-line absolute inset-0 h-full w-full overflow-visible"
                  viewBox="0 0 100 125"
                  preserveAspectRatio="none"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M50 124.6 H8 A7.5 7.5 0 0 1 0.4 117 V50 A49.6 49.6 0 0 1 99.6 50 V117 A7.5 7.5 0 0 1 92 124.6 Z"
                    stroke="var(--mg-gold, #c4a46a)"
                    strokeWidth="0.35"
                    pathLength={1}
                  />
                </svg>
              </div>

              <div
                className="st-arch relative aspect-[4/5] overflow-hidden rounded-b-[28px] rounded-t-[999px]"
                style={{ background: 'var(--surface-1)', isolation: 'isolate' }}
              >
                {/* 124% tall, offset -12%: parallax never exposes an edge */}
                <div ref={parallaxRef} className="absolute inset-x-0 -top-[12%] h-[124%] will-change-transform">
                  <div className="st-zoom absolute inset-0">
                    <Image
                      src={STORY_IMAGE}
                      alt="A cake being decorated in the Maison Gâteaux kitchen"
                      fill
                      sizes="(max-width: 768px) 92vw, 460px"
                      className="object-cover"
                    />
                  </div>
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3"
                  style={{ background: 'linear-gradient(to top, rgba(64,8,19,.22), transparent)' }}
                />
              </div>
              <SpinBadge pathId={pathId} />
            </div>
          </div>

          {/* ---------------- Text + CTA ---------------- */}
          <div ref={textRef} data-st={textState} className="space-y-6 will-change-transform md:col-start-2 md:row-start-2 md:self-start">
            <p className="st-rise text-[17px] leading-8 md:text-lg" style={{ '--d': '0s' } as CSSProperties}>
              Every cake at {SHOP.name} starts the same way: butter, eggs, sugar, and patience. We bake each morning
              in small batches, so what you get today was mixed today.
            </p>

            <blockquote
              className="st-rise relative pl-8 font-display text-xl font-light italic leading-snug md:text-2xl"
              style={{ '--d': '0.12s', color: 'var(--mg-burgundy, #681f32)' } as CSSProperties}
            >
              <span aria-hidden="true" className="st-quote-mark absolute left-0 top-1 text-5xl">
                &ldquo;
              </span>
              {PULL_QUOTE}
            </blockquote>

            <p
              className="st-rise text-[15px] leading-7 text-[var(--fg-muted)] md:text-base md:leading-8"
              style={{ '--d': '0.22s' } as CSSProperties}
            >
              Custom cakes take a little longer — {SHOP.minNoticeCustom} hours at least — because the design, the
              message, and the photo all need time to set. The result is a cake that looks like the occasion it was
              made for.
            </p>

            <div className="st-rise pt-2" style={{ '--d': '0.32s' } as CSSProperties}>
              <a href="#shop" className="st-cta mg-btn h-12 px-7 text-[15px]">
                Browse the shop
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
              </a>
            </div>
          </div>
        </div>

        {/* ---------------- Stats ---------------- */}
        <div ref={statsRef} data-st={statsState} className="mt-16 md:mt-24">
          <div
            className="st-rise relative grid grid-cols-3 divide-x divide-[var(--border)] rounded-[28px] border border-[var(--border)] py-7 md:py-11"
            style={{ background: 'var(--surface-1)' }}
          >
            <span
              aria-hidden="true"
              className="st-rule absolute inset-x-10 top-0 h-px"
              style={{ background: 'linear-gradient(90deg, transparent, var(--mg-gold, #c4a46a), transparent)', '--d': '.35s' } as CSSProperties}
            />
            {STATS.map((stat, i) => (
              <div key={stat.label} className="st-rise px-2 text-center md:px-6" style={{ '--d': `${0.15 + i * 0.12}s` } as CSSProperties}>
                <p className="font-display text-3xl font-light tabular-nums md:text-5xl" style={{ color: 'var(--mg-burgundy, #681f32)' }}>
                  <CountUp value={stat.value} start={statsState === 'in'} delay={i * 120} />
                  <span style={{ color: 'var(--mg-gold, #c4a46a)' }}>{stat.suffix}</span>
                </p>
                <p className="mt-2 text-[9px] uppercase leading-4 tracking-[0.18em] text-[var(--fg-muted)] md:mt-3 md:text-xs md:tracking-[0.32em]">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}