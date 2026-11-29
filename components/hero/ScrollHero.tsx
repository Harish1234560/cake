'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CSSProperties } from 'react';
import Image from 'next/image';
import type { Product } from '@/lib/supabase';
import { formatINR } from '@/lib/format';
import { useSmoothScroll } from '@/components/providers/SmoothScroll';
import { CATEGORIES, SHOP } from '@/lib/config';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/* -------------------------------------------------------------------------- */
/*  CONFIG: edit these                                                          */
/* -------------------------------------------------------------------------- */

// The photo carries this design. Export it WITHOUT any text, header, badge or buttons baked in.
// DESKTOP (landscape, ~2000px wide): cake in the right half, light backdrop.
const HERO_IMAGE =
  'https://images.pexels.com/photos/2144112/pexels-photo-2144112.jpeg?auto=compress&cs=tinysrgb&w=1920';
// PHONES (portrait, ~1080x1400): cake in the right half, left side plain blush for the text. Leave '' to reuse HERO_IMAGE.
const HERO_IMAGE_MOBILE = '';
const HERO_ALT = 'A hand-finished cake from Maison Gateaux';
// x% y% of the photo kept visible when cropped. Raise x to move the cake left.
const HERO_FOCUS = '60% 45%'; // desktop
const HERO_FOCUS_MOBILE = '72% 50%'; // phones and tablets
// Optional short looping MP4 in /public (under ~3 MB). The photo shows first; the video fades in once playing.
const HERO_VIDEO = '';
// Optional transparent PNG of flowers for the bottom-right corner of the burgundy band (phones). Leave '' for none.
const VELVET_IMAGE = '';

// Badge on one collection card. It is a claim, so only keep a label that is true for you. Set to null for none.
const FEATURED: { slug: string; label: string } | null = { slug: 'chocolate', label: 'Signature' };

const EYEBROW = 'Luxury artisan bakery';
const HEAD = ['A', 'little', 'piece', 'of', 'extraordinary.'] as const;
const BREAK_BEFORE = 3; // line break before "of"
const EM_INDEX = 4; // brass italic word
const SUBLINE = ['Handcrafted cakes.', 'Unforgettable moments.'] as const;
const DELIVERY = `Delivered by us across Bandra & Santacruz · Free delivery above ₹${SHOP.freeDeliveryAbove.toLocaleString('en-IN')}`;

// Collection cards come from your real categories. Filter names match the Shop chips.
const CATEGORY_FILTER: Record<string, string> = {
  birthday: 'Birthday',
  chocolate: 'Chocolate',
  'fruit-cream': 'Fruit & Cream',
  cupcakes: 'Cupcakes & Jars',
};
const GRID_COLS = CATEGORIES.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4';

const PETALS = [
  { l: 58, t: 2, s: 16, dx: 70, dy: 46, rot: 300, sd: 0, u: 15 },
  { l: 76, t: 6, s: 12, dx: -50, dy: 50, rot: -260, sd: 3.5, u: 17 },
  { l: 42, t: 0, s: 14, dx: 40, dy: 44, rot: 340, sd: 7, u: 16 },
  { l: 88, t: 10, s: 10, dx: -60, dy: 52, rot: 240, sd: 10, u: 18 },
  { l: 66, t: 0, s: 13, dx: 30, dy: 48, rot: -300, sd: 5, u: 14 },
  { l: 30, t: 4, s: 11, dx: 55, dy: 46, rot: 280, sd: 12, u: 19 },
];

const css = (o: Record<string, string | number>) => o as unknown as CSSProperties;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/* -------------------------------------------------------------------------- */
/*  Styles. --b is the entrance delay: it waits for the page loader on the     */
/*  first visit and starts immediately on later visits.                        */
/* -------------------------------------------------------------------------- */
const STYLES = `
.hz{--b:1.2s;--blush:#f8e9dc;--wine:#5b0f22;--brass:#a8793a;--ink:#3b1119;--cw:min(40vw,190px);--hz-focus:${HERO_FOCUS_MOBILE}}
@media (min-width:1024px){.hz{--hz-focus:${HERO_FOCUS}}}
.hz[data-seen="true"],html.pl-skip .hz{--b:.05s}
.hz :focus-visible{outline:2px solid var(--wine);outline-offset:3px}

@keyframes hzUp{from{transform:translate3d(0,115%,0)}to{transform:none}}
@keyframes hzFade{from{opacity:0;transform:translate3d(0,18px,0)}to{opacity:1;transform:none}}
@keyframes hzKb{from{transform:scale(1.12)}to{transform:scale(1.02)}}
@keyframes hzLine{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes hzSpin{to{transform:rotate(360deg)}}
@keyframes hzPetal{
  0%{opacity:0;transform:translate3d(0,-6%,0) rotate(0deg)}
  10%{opacity:.92}
  88%{opacity:.8}
  100%{opacity:0;transform:translate3d(var(--dx,40px),var(--dy,46svh),0) rotate(var(--rot,300deg))}
}

/* Media: fills the whole hero on phones; on desktop the right 62%, fading into the blush on its left edge */
.hz .hz-media{position:absolute;inset:0;z-index:0;overflow:hidden}
.hz .hz-media-in{position:absolute;left:0;right:0;top:-8%;bottom:0}
@media (min-width:1024px){
  .hz .hz-media{left:auto;width:62%;
    -webkit-mask-image:linear-gradient(to right,transparent 0%,#000 30%);
    mask-image:linear-gradient(to right,transparent 0%,#000 30%)}
}
.hz .hz-kb{animation:hzKb 24s cubic-bezier(.2,.6,.2,1) both;will-change:transform}
.hz .hz-vid{opacity:0;transition:opacity 1.2s ease}
.hz[data-paused="true"] .hz-kb,
.hz[data-paused="true"] .hz-petal,
.hz[data-paused="true"] .hz-spin{animation-play-state:paused}

.hz .hz-petal{position:absolute;opacity:0;border-radius:70% 0 70% 0;background:linear-gradient(135deg,#e4788f,#9c2243);
  animation:hzPetal var(--u,16s) linear calc(var(--b) + var(--sd,0s)) infinite;will-change:transform,opacity}
.hz .hz-spin{animation:hzSpin 40s linear infinite}

/* Soft light rays on the wall (desktop) */
.hz .hz-rays{position:absolute;inset:0;z-index:0;pointer-events:none;display:none;
  background:linear-gradient(105deg,transparent 14%,rgba(255,255,255,.34) 24%,transparent 36%,rgba(255,255,255,.2) 47%,transparent 58%)}
@media (min-width:1024px){.hz .hz-rays{display:block}}

/* Headline */
.hz .hz-h1{font-size:clamp(1.75rem,7.3vw,3.4rem);line-height:1.04;letter-spacing:-.012em;color:var(--wine);white-space:nowrap}
@media (min-width:1024px){.hz .hz-h1{font-size:clamp(3.4rem,min(5.7vw,11.8svh),7.2rem);line-height:.98}}
.hz .hz-w{display:inline-block;overflow:hidden;padding:0 .06em .16em 0;margin-right:.2em;vertical-align:bottom}
.hz .hz-w>span{display:inline-block;transform:translate3d(0,115%,0);animation:hzUp 1.15s cubic-bezier(.16,1,.3,1) calc(var(--b) + var(--i,0) * 80ms) forwards}
.hz .hz-f{opacity:0;animation:hzFade 1s cubic-bezier(.2,.8,.2,1) calc(var(--b) + var(--d,0s)) forwards}
.hz .hz-rule{transform-origin:left;transform:scaleX(0);animation:hzLine 1s cubic-bezier(.65,0,.35,1) calc(var(--b) + .1s) forwards}
.hz .hz-em{font-style:italic;font-weight:400;padding-right:.06em;
  background:linear-gradient(135deg,#8f5f26 0%,#c49a55 50%,#8f5f26 100%);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}
.hz .hz-em-l{font-style:italic;font-weight:400;padding-right:.06em;
  background:linear-gradient(135deg,#d9b27a 0%,#f6e6bd 50%,#d9b27a 100%);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}

.hz .hz-sub{font-family:var(--font-display),serif;font-size:clamp(1.05rem,4.6vw,1.3rem);line-height:1.4;color:var(--ink)}
@media (min-width:1024px){.hz .hz-sub{font-size:clamp(1.2rem,1.55vw,1.5rem)}}

.hz .hz-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;height:52px;padding:0 22px;border-radius:999px;
  background:var(--wine);color:#fbf1e6;font-family:var(--font-display),serif;font-size:15px;white-space:nowrap;
  box-shadow:0 18px 34px -18px rgba(91,15,34,.85);
  transition:transform .3s cubic-bezier(.2,.8,.2,1),background-color .3s,box-shadow .3s}
@media (min-width:1024px){.hz .hz-btn{height:56px;padding:0 30px;font-size:17px;gap:12px}}
.hz .hz-btn:active{transform:scale(.97)}
.hz .hz-btn svg{transition:transform .4s cubic-bezier(.2,.8,.2,1)}
.hz .hz-link{display:inline-flex;align-items:center;min-height:44px;font-family:var(--font-display),serif;font-size:16px;color:var(--wine);
  text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:6px}

/* Collection rail: native swipe + snap. Phones centre the first card; desktop is a plain grid. */
.hz .hz-rail{padding-inline:calc((100vw - var(--cw)) / 2);overscroll-behavior-x:contain}
@media (min-width:1024px){.hz .hz-rail{padding-inline:0}}
.hz .hz-card{transition:transform .3s cubic-bezier(.2,.8,.2,1),background-color .3s,box-shadow .3s}
.hz .hz-card:active{transform:scale(.985)}
.hz .hz-card-img{transition:transform 1s cubic-bezier(.2,.8,.2,1)}
.hz .hz-arrow{transition:background-color .3s,color .3s,transform .4s cubic-bezier(.2,.8,.2,1)}
.hz .hz-nav{background:rgba(251,244,236,.95);border:1px solid var(--brass);color:var(--wine);box-shadow:0 10px 22px -12px rgba(91,15,34,.5);transition:transform .2s ease,opacity .3s ease}
.hz .hz-nav:active{transform:scale(.92)}
.hz .hz-nav:disabled{opacity:.3}
@media (max-width:1023px){
  /* --k = how close a card is to the centre (0..1), set from the scroll position by JS */
  .hz .hz-slide{transform:scale(calc(.9 + var(--k,1) * .1));transform-origin:50% 55%;will-change:transform}
  .hz .hz-slide .hz-card{opacity:calc(.72 + var(--k,1) * .28);
    box-shadow:0 0 0 calc(var(--k,1) * 3px) rgba(255,255,255,.95),0 22px 36px -22px rgba(91,15,34,calc(var(--k,1) * .55))}
}

@media (hover:hover) and (pointer:fine){
  .hz .hz-btn:hover{transform:translateY(-2px);background:#6e1428;box-shadow:0 24px 40px -18px rgba(91,15,34,.9)}
  .hz .hz-btn:hover svg{transform:translate3d(4px,0,0)}
  .hz .hz-link:hover{color:var(--brass)}
  .hz .hz-card:hover .hz-card-img{transform:scale(1.07)}
  .hz .hz-card:hover .hz-arrow{background:var(--wine);color:#fbf1e6;transform:translate3d(3px,0,0)}
}

@media (prefers-reduced-motion:reduce){
  .hz .hz-w>span{transform:none;animation:none}
  .hz .hz-f{opacity:1;animation:none}
  .hz .hz-rule{transform:none;animation:none}
  .hz .hz-kb{animation:none;transform:scale(1.04)}
  .hz .hz-petal,.hz .hz-vid{display:none}
  .hz .hz-spin{animation:none}
  .hz .hz-card,.hz .hz-card-img,.hz .hz-arrow,.hz .hz-nav,.hz .hz-btn{transition:none}
}
`;

/* -------------------------------------------------------------------------- */
function Ornament({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        d="M12 0c.7 6.9 5.1 11.3 12 12-6.9.7-11.3 5.1-12 12-.7-6.9-5.1-11.3-12-12C6.9 11.3 11.3 6.9 12 0z"
        fill="currentColor"
      />
    </svg>
  );
}

const Arrow = ({ size = 16 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </svg>
);

function Badge({ className }: { className: string }) {
  const pathId = `hzb-${useId().replace(/:/g, '')}`;
  return (
    <div aria-hidden="true" className={`relative ${className}`} style={{ color: 'var(--brass)' }}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full">
        <circle cx="60" cy="60" r="58" fill="rgba(251,244,236,.55)" stroke="currentColor" strokeWidth="1" opacity=".85" />
      </svg>
      <svg viewBox="0 0 120 120" className="hz-spin absolute inset-0 h-full w-full">
        <defs>
          <path id={pathId} d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
        </defs>
        <text fontSize="9.5" fontWeight="500" fill="currentColor">
          <textPath href={`#${pathId}`} textLength="268" lengthAdjust="spacing">
            HANDCRAFTED · WITH LOVE ·
          </textPath>
        </text>
      </svg>
      <Ornament className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 lg:h-6 lg:w-6" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
export function ScrollHero({ products }: { products?: Product[] }) {
  const smoothScroll = useSmoothScroll();
  const ref = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  // Lowest price per category, only when products are passed in (<ScrollHero products={products} />)
  const fromPrice = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products ?? []) {
      if (!p.variants?.length) continue;
      const min = Math.min(...p.variants.map((v) => v.price));
      if (!Number.isFinite(min)) continue;
      const key = String(p.category);
      map[key] = map[key] === undefined ? min : Math.min(map[key], min);
    }
    return map;
  }, [products]);

  // Loader already played this session: start the entrance immediately (runs before paint)
  useIsoLayoutEffect(() => {
    try {
      if (window.sessionStorage.getItem('mg:intro') === '1') ref.current?.setAttribute('data-seen', 'true');
    } catch {
      /* storage blocked: treat as first visit */
    }
  }, []);

  /* Scroll to #shop and set the filter (same behaviour as before) */
  const goShop = useCallback(
    (filter: string) => {
      const params = new URLSearchParams({ filter });
      const url = `/?${params.toString()}#shop`;
      if (window.location.pathname === '/') {
        if (smoothScroll) smoothScroll.scrollTo('#shop', { offset: -80 });
        else document.querySelector('#shop')?.scrollIntoView({ behavior: 'smooth' });
        window.dispatchEvent(new CustomEvent('set-filter', { detail: filter }));
      } else {
        window.location.href = url;
      }
    },
    [smoothScroll]
  );

  /* Collection rail: card scale follows the scroll position; the featured card starts centred */
  useIsoLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const mq = window.matchMedia('(max-width: 1023px)');
    let raf = 0;

    const geometry = () => {
      const first = rail.firstElementChild as HTMLElement | null;
      if (!first) return null;
      const gap = parseFloat(getComputedStyle(rail).columnGap) || 12;
      return { step: first.offsetWidth + gap, count: rail.children.length };
    };

    const update = () => {
      raf = 0;
      const slides = Array.from(rail.children) as HTMLElement[];
      if (!mq.matches) {
        slides.forEach((s) => s.style.removeProperty('--k'));
        return;
      }
      const g = geometry();
      if (!g) return;
      const pos = rail.scrollLeft / g.step;
      slides.forEach((s, i) => s.style.setProperty('--k', clamp(1 - Math.abs(i - pos), 0, 1).toFixed(3)));
      const start = pos < 0.4;
      const end = pos > g.count - 1.4;
      setEdge((e) => (e.start === start && e.end === end ? e : { start, end }));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    if (mq.matches && FEATURED) {
      const idx = CATEGORIES.findIndex((c) => c.slug === FEATURED.slug);
      const g = geometry();
      if (idx > 0 && g) rail.scrollLeft = idx * g.step;
    }
    update();

    rail.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    mq.addEventListener('change', schedule);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      rail.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      mq.removeEventListener('change', schedule);
    };
  }, []);

  const stepRail = (dir: -1 | 1) => {
    const rail = railRef.current;
    const first = rail?.firstElementChild as HTMLElement | null;
    if (!rail || !first) return;
    const gap = parseFloat(getComputedStyle(rail).columnGap) || 12;
    rail.scrollBy({ left: dir * (first.offsetWidth + gap), behavior: 'smooth' });
  };

  /* Background drift (scroll) + desktop mouse tilt. Listeners and video playback run only while the hero stage is visible. */
  useEffect(() => {
    const el = ref.current;
    const stage = stageRef.current;
    if (!el || !stage) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    let raf = 0;
    let live = false;
    let mx = 0;
    let my = 0;

    const flush = () => {
      raf = 0;
      const r = stage.getBoundingClientRect();
      el.style.setProperty('--sy', clamp(-r.top / Math.max(1, r.height), 0, 1).toFixed(3));
      if (fine) {
        el.style.setProperty('--mx', mx.toFixed(3));
        el.style.setProperty('--my', my.toFixed(3));
      }
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = stage.getBoundingClientRect();
      mx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
      my = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
      queue();
    };
    const onLeave = () => {
      mx = 0;
      my = 0;
      queue();
    };
    const attach = () => {
      live = true;
      window.addEventListener('scroll', queue, { passive: true });
      window.addEventListener('resize', queue);
      if (fine) {
        stage.addEventListener('pointermove', onMove, { passive: true });
        stage.addEventListener('pointerleave', onLeave);
      }
      queue();
    };
    const detach = () => {
      live = false;
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        el.dataset.paused = String(!entry.isIntersecting);
        const video = videoRef.current;
        if (video) {
          if (entry.isIntersecting) {
            video.muted = true;
            video.play().catch(() => {
              /* blocked: the photo underneath stays visible */
            });
          } else {
            video.pause();
          }
        }
        if (entry.isIntersecting && !live) attach();
        else if (!entry.isIntersecting && live) detach();
      },
      { rootMargin: '10% 0px' }
    );
    io.observe(stage);

    return () => {
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
      detach();
    };
  }, []);

  return (
    <section
      ref={ref}
      aria-label={SHOP.name}
      className="hz relative isolate flex flex-col overflow-hidden lg:min-h-[100svh]"
      style={{ background: 'var(--blush)' }}
    >
      <style>{STYLES}</style>

      {/* ============================ Stage ============================ */}
      <div
        ref={stageRef}
        className="relative min-h-[clamp(540px,76svh,680px)] lg:flex lg:min-h-0 lg:flex-1 lg:items-center"
      >
        <div className="hz-rays" />

        {/* ------------------------------ Media ------------------------------ */}
        <div className="hz-media">
          <div className="hz-media-in">
            <div className="absolute inset-0" style={{ transform: 'translate3d(0, calc(var(--sy, 0) * 40px), 0)' }}>
              <div
                className="absolute inset-0"
                style={{
                  transform: 'translate3d(calc(var(--mx, 0) * -12px), calc(var(--my, 0) * -8px), 0) scale(1.04)',
                  transition: 'transform 600ms cubic-bezier(0.2, 0.7, 0.2, 1)',
                }}
              >
                <div className="hz-kb absolute inset-0">
                  <picture>
                    <source media="(min-width: 1024px)" srcSet={HERO_IMAGE} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={HERO_IMAGE_MOBILE || HERO_IMAGE}
                      alt={HERO_ALT}
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover"
                      style={{ objectPosition: 'var(--hz-focus)' }}
                    />
                  </picture>
                  {HERO_VIDEO && (
                    <video
                      ref={videoRef}
                      src={HERO_VIDEO}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      aria-hidden="true"
                      tabIndex={-1}
                      disablePictureInPicture
                      onPlaying={(e) => {
                        e.currentTarget.style.opacity = '1';
                      }}
                      className="hz-vid absolute inset-0 h-full w-full object-cover"
                      style={{ objectPosition: 'var(--hz-focus)' }}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* falling rose petals (transform and opacity only; 3 on phones, 6 on desktop) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {PETALS.map((p, i) => (
              <span
                key={i}
                className={`hz-petal ${i >= 3 ? 'hidden md:block' : ''}`}
                style={css({
                  left: `${p.l}%`,
                  top: `${p.t}%`,
                  width: p.s,
                  height: p.s * 1.35,
                  '--dx': `${p.dx}px`,
                  '--dy': `${p.dy}svh`,
                  '--rot': `${p.rot}deg`,
                  '--sd': `${p.sd}s`,
                  '--u': `${p.u}s`,
                })}
              />
            ))}
          </div>
        </div>

        {/* phones: soft blush wash on the left so the text stays readable over any photo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] lg:hidden"
          style={{
            background:
              'linear-gradient(90deg, rgba(248,233,220,.9) 0%, rgba(248,233,220,.55) 30%, rgba(248,233,220,0) 52%)',
          }}
        />
        {/* keeps the header readable over any photo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-32"
          style={{ background: 'linear-gradient(to bottom, rgba(248,233,220,.88), rgba(248,233,220,0))' }}
        />

        {/* ------------------------------ Content ------------------------------ */}
        <div className="relative z-10 mx-auto w-full max-w-content px-6 pb-16 pt-[calc(var(--header-height)+1.5rem)] md:px-8 lg:pb-20 lg:pt-[calc(var(--header-height)+1rem)]">
          <div className="lg:max-w-[46rem]">
            <div className="hz-f mb-4 flex items-center gap-3 lg:mb-7" style={css({ '--d': '0s' })}>
              <span className="hz-rule block h-px w-7 lg:w-12" style={{ background: 'var(--brass)' }} />
              <span
                className="text-[10px] font-medium uppercase tracking-[0.28em] lg:text-[11px] lg:tracking-[0.34em]"
                style={{ color: 'var(--wine)' }}
              >
                {EYEBROW}
              </span>
              <span className="hz-rule hidden h-px w-12 lg:block" style={{ background: 'var(--brass)' }} />
            </div>

            <h1 aria-label={HEAD.join(' ')} className="hz-h1 font-display font-normal">
              {HEAD.map((w, i) => (
                <Fragment key={w}>
                  {i === BREAK_BEFORE && <br />}
                  <span aria-hidden="true" className="hz-w">
                    <span style={css({ '--i': i })}>{i === EM_INDEX ? <em className="hz-em">{w}</em> : w}</span>
                  </span>
                </Fragment>
              ))}
            </h1>

            <p className="hz-sub hz-f mt-4 lg:mt-7" style={css({ '--d': '0.45s' })}>
              <span className="block lg:inline">{SUBLINE[0]}</span>{' '}
              <span className="block lg:inline">{SUBLINE[1]}</span>
            </p>

            <div
              className="hz-f mt-5 flex flex-col items-start gap-1 lg:mt-8 lg:flex-row lg:items-center lg:gap-7"
              style={css({ '--d': '0.6s' })}
            >
              <a href="#shop" className="hz-btn">
                Discover our collection
                <Arrow />
              </a>
              <a href="#story" className="hz-link">
                Our story
              </a>
            </div>

            <p
              className="hz-f mt-5 hidden max-w-[26rem] text-[11px] uppercase leading-[1.8] tracking-[0.2em] lg:block lg:max-w-none"
              style={css({ '--d': '0.75s', color: 'var(--ink)', opacity: 0.7 })}
            >
              {DELIVERY}
            </p>

            {/* the animation owns the outer element's transform, so the tilt lives on the inner one */}
            <div aria-hidden="true" className="hz-f mt-3 select-none lg:mt-6" style={css({ '--d': '0.9s' })}>
              <span
                className="inline-block -rotate-3 text-[2rem] leading-none lg:text-[2.6rem]"
                style={{
                  fontFamily: 'var(--font-script), "Snell Roundhand", "Segoe Script", cursive',
                  color: 'var(--brass)',
                }}
              >
                {SHOP.name}
              </span>
            </div>
          </div>
        </div>

        {/* Badge: small on phones (top right over the photo), large on desktop. Outer positions, inner animates. */}
        <div className="pointer-events-none absolute right-3 top-[calc(var(--header-height)+0.75rem)] z-10 lg:right-[3vw] lg:top-[calc(var(--header-height)+4svh)]">
          <div className="hz-f" style={css({ '--d': '1s' })}>
            <Badge className="h-[88px] w-[88px] lg:h-[132px] lg:w-[132px] xl:h-[148px] xl:w-[148px]" />
          </div>
        </div>

        {/* Scroll hint: desktop only */}
        <div className="absolute right-5 top-[56%] z-10 hidden -translate-y-1/2 lg:block">
          <a
            href="#signature"
            aria-label="Scroll to the signature collection"
            className="hz-f flex flex-col items-center gap-3"
            style={css({ '--d': '1.1s', color: 'var(--wine)' })}
          >
            <span className="text-[10px] uppercase tracking-[0.34em]" style={{ writingMode: 'vertical-rl' }}>
              Scroll down
            </span>
            <span className="block h-10 w-px" style={{ background: 'var(--wine)' }} />
            <span className="flex h-9 w-9 items-center justify-center rounded-full border" style={{ borderColor: 'var(--wine)' }}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </a>
        </div>
      </div>

      {/* ====================== Signature collection ====================== */}
      <div id="signature" className="relative z-10" style={{ background: 'var(--bg)' }}>
        {/* curved top edge that overlaps the bottom of the photo */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 64"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 -top-[39px] h-10 w-full lg:-top-[63px] lg:h-16"
          style={{ fill: 'var(--bg)' }}
        >
          <path d="M0 64 L0 38 C 160 10, 330 4, 520 22 C 760 46, 980 6, 1200 14 C 1320 18, 1400 34, 1440 44 L1440 64 Z" />
        </svg>

        <div className="mx-auto max-w-content px-6 pb-12 pt-2 md:px-8">
          <div className="lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-end lg:gap-6">
            <span className="hidden lg:block" />
            <div className="text-center" style={{ color: 'var(--wine)' }}>
              <Ornament className="mx-auto mb-2 h-3 w-3 lg:hidden" />
              <div className="flex items-center justify-center gap-3">
                <span className="block h-px w-8 lg:w-14" style={{ background: 'var(--brass)' }} />
                <span className="text-[10px] font-medium uppercase tracking-[0.3em] lg:tracking-[0.34em]">
                  Our signature collection
                </span>
                <span className="block h-px w-8 lg:w-14" style={{ background: 'var(--brass)' }} />
              </div>
              <h2 className="mt-3 font-display text-[1.9rem] font-normal leading-tight md:text-[2.4rem]">
                A Symphony of <em className="h2-italic">Flavours</em>
              </h2>
            </div>
            <div className="hidden justify-end lg:flex">
              <button
                type="button"
                onClick={() => goShop('All')}
                className="group inline-flex min-h-[44px] items-center gap-3 font-display text-[16px] underline decoration-1 underline-offset-[6px]"
                style={{ color: 'var(--wine)' }}
              >
                View all cakes
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full border"
                  style={{ borderColor: 'var(--wine)' }}
                >
                  <Arrow size={14} />
                </span>
              </button>
            </div>
          </div>

          {/* Full-bleed on phones so cards can peek in from both sides */}
          <div className="relative -mx-6 mt-5 md:-mx-8 lg:mx-0 lg:mt-8">
            <div
              ref={railRef}
              className={`hz-rail no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-6 pt-5 lg:grid ${GRID_COLS} lg:snap-none lg:gap-5 lg:overflow-visible lg:pb-0 lg:pt-0`}
            >
              {CATEGORIES.map((cat) => {
                const price: number | undefined = fromPrice[cat.slug];
                const featured = FEATURED?.slug === cat.slug;
                return (
                  <div
                    key={cat.id}
                    className="hz-slide relative w-[var(--cw)] shrink-0 snap-center snap-always lg:w-auto"
                    style={css({ '--k': 1 })}
                  >
                    {featured && FEATURED && (
                      <span
                        className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full px-3.5 py-1 text-[11px] font-medium tracking-[0.04em] text-white lg:hidden"
                        style={{ background: 'var(--brass)' }}
                      >
                        {FEATURED.label}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => goShop(CATEGORY_FILTER[cat.slug] ?? 'All')}
                      aria-label={`Shop ${cat.name}`}
                      className="hz-card group flex h-full w-full flex-col items-stretch overflow-hidden rounded-[26px] border border-[rgba(168,121,58,0.28)] bg-[var(--surface-2)] text-center lg:flex-row lg:items-center lg:gap-4 lg:border-transparent lg:bg-transparent lg:p-2 lg:text-left"
                      style={{ color: 'var(--wine)' }}
                    >
                      <span className="relative block aspect-[1/0.92] w-full overflow-hidden lg:aspect-square lg:h-28 lg:w-28 lg:shrink-0 lg:rounded-[18px] lg:shadow-[0_14px_28px_-16px_rgba(91,15,34,0.5)]">
                        <Image
                          src={cat.image}
                          alt=""
                          fill
                          sizes="(min-width: 1024px) 112px, 190px"
                          className="hz-card-img object-cover"
                        />
                      </span>

                      <span className="flex min-w-0 flex-1 flex-col items-center gap-1.5 px-2 pb-4 pt-3 lg:items-start lg:gap-3 lg:p-0">
                        <span className="min-h-[2.4em] font-display text-[17px] leading-[1.2] md:text-[19px] lg:min-h-0 lg:text-[21px] lg:leading-[1.15]">
                          {cat.name}
                        </span>
                        {price !== undefined && (
                          <span className="font-display text-[15px] tabular-nums lg:hidden">From {formatINR(price)}</span>
                        )}
                        <span className="mt-auto flex items-center gap-2.5 pt-1 lg:mt-0 lg:pt-0">
                          <span
                            className="hz-arrow flex h-9 w-9 items-center justify-center rounded-full border"
                            style={{ borderColor: 'var(--wine)' }}
                          >
                            <Arrow size={14} />
                          </span>
                          <span
                            className="hidden text-[10px] font-medium uppercase tracking-[0.24em] lg:block"
                            style={{ color: 'var(--ink)', opacity: 0.75 }}
                          >
                            Shop now
                          </span>
                        </span>
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Previous collection"
              disabled={edge.start}
              onClick={() => stepRail(-1)}
              className="hz-nav absolute left-2 top-[calc(46%-20px)] z-20 flex h-10 w-10 items-center justify-center rounded-full lg:hidden"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19 12H5" />
                <path d="m12 19-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Next collection"
              disabled={edge.end}
              onClick={() => stepRail(1)}
              className="hz-nav absolute right-2 top-[calc(46%-20px)] z-20 flex h-10 w-10 items-center justify-center rounded-full lg:hidden"
            >
              <Arrow size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* ====================== Burgundy band (phones and tablets) ====================== */}
      <div className="relative z-10 lg:hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 64"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 -top-[39px] h-10 w-full"
          style={{ fill: '#5b0f22' }}
        >
          <path d="M0 64 L0 30 C 200 6, 360 2, 560 20 C 760 38, 960 50, 1180 26 C 1300 12, 1390 18, 1440 30 L1440 64 Z" />
        </svg>

        <div
          className="relative overflow-hidden px-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-4 md:px-8"
          style={{ background: 'linear-gradient(180deg, #5b0f22 0%, #4a0c1c 55%, #3d0a17 100%)' }}
        >
          {/* satin sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(70% 90% at 88% 0%, rgba(196,72,92,.38), transparent 60%), radial-gradient(60% 70% at 0% 100%, rgba(0,0,0,.35), transparent 65%)',
            }}
          />
          {VELVET_IMAGE && (
            <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 h-full w-1/2 max-w-[260px]">
              <Image src={VELVET_IMAGE} alt="" fill sizes="260px" className="object-contain object-right-bottom" />
            </div>
          )}

          <div className="relative mx-auto max-w-content">
            <div className="flex items-center gap-3" style={{ color: '#d9b27a' }}>
              <Ornament className="h-3 w-3" />
              <span className="block h-px w-24" style={{ background: 'rgba(217,178,122,.7)' }} />
            </div>
            <h2
              className="mt-4 font-display text-[1.95rem] font-normal leading-[1.14] md:text-[2.4rem]"
              style={{ color: '#fbf1e6' }}
            >
              More than cakes,
              <br />
              it&apos;s <em className="hz-em-l">a feeling.</em>
            </h2>
            <button
              type="button"
              onClick={() => goShop('All')}
              className="mt-6 inline-flex h-[52px] items-center gap-3 rounded-full border px-6 font-display text-[16px] transition active:scale-[0.97]"
              style={{ borderColor: 'rgba(251,241,230,.7)', color: '#fbf1e6' }}
            >
              Explore all cakes <Arrow size={15} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}