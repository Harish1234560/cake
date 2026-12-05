'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import type { Product } from '@/lib/supabase';
import { useSmoothScroll } from '@/components/providers/SmoothScroll';
import { SHOP } from '@/lib/config';

/* -------------------------------------------------------------------------- */
/*  SCENES                                                                      */
/*  Each scene has a desktop (d) and a mobile (m) variant. Images are PNG      */
/*  plates in /public/images/hero. `match` finds the real product by name      */
/*  (for the CTA and the price); `filter` is the shop fallback.                */
/* -------------------------------------------------------------------------- */
type Variant = {
  image: string;
  eyebrow: string;
  name: readonly [string, string];
  text: readonly string[];
  blurb: string;
  notes: readonly string[];
  match: RegExp;
  filter: string;
};

type Scene = { id: string; tone: 'light' | 'dark'; d: Variant; m: Variant };

const IMG = '/images/hero';

/* Longer copy per cake (edit freely) */
const COPY = {
  pistachio: {
    blurb: 'Soft sponge folded with whipped pistachio cream and finished by hand, baked the morning it leaves our kitchen.',
    notes: ['Pistachio cream', 'Soft sponge', 'Hand finished'],
  },
  vanilla: {
    blurb: 'A light vanilla sponge layered with silky cream and dressed with delicate florals. Made for birthdays and quiet celebrations.',
    notes: ['Vanilla bean', 'Silky cream', 'Floral finish'],
  },
  hazelnut: {
    blurb: 'Dark chocolate sponge, roasted hazelnut praline and a glossy ganache. Rich without ever feeling heavy.',
    notes: ['Dark chocolate', 'Roasted hazelnut', 'Praline crunch'],
  },
  mango: {
    blurb: 'Airy sponge and silky mango mousse, brightened with fresh fruit. Light, tropical and made to order.',
    notes: ['Fresh mango', 'Silky mousse', 'Light sponge'],
  },
} as const;

const SCENES: Scene[] = [
  {
    id: 'pistachio-velvet',
    tone: 'light',
    d: {
      image: `${IMG}/pistachio-velvet-desktop.png`,
      eyebrow: 'Luxury artisan cakes',
      name: ['Pistachio', 'Velvet'],
      text: ['A rich blend of pistachio cream', 'and delicate layers.'],
      ...COPY.pistachio,
      match: /pistachio/i,
      filter: 'All',
    },
    m: {
      image: `${IMG}/pistachio-velvet-mobile.png`,
      eyebrow: 'Luxury artisan cakes',
      name: ['Pistachio', 'Velvet'],
      text: ['A rich blend of', 'pistachio cream', 'and delicate layers.'],
      ...COPY.pistachio,
      match: /pistachio/i,
      filter: 'All',
    },
  },
  {
    id: 'vanilla-blossom',
    tone: 'light',
    d: {
      image: `${IMG}/vanilla-blossom-desktop.png`,
      eyebrow: 'Signature collection',
      name: ['Vanilla', 'Blossom'],
      text: ['Classic vanilla sponge with', 'floral elegance.'],
      ...COPY.vanilla,
      match: /vanilla/i,
      filter: 'Birthday',
    },
    m: {
      image: `${IMG}/vanilla-blossom-mobile.png`,
      eyebrow: 'Luxury artisan cakes',
      name: ['Vanilla', 'Blossom'],
      text: ['Classic vanilla', 'sponge with', 'floral elegance.'],
      ...COPY.vanilla,
      match: /vanilla/i,
      filter: 'Birthday',
    },
  },
  {
    id: 'hazelnut-dream',
    tone: 'dark',
    d: {
      image: `${IMG}/hazelnut-dream-desktop.png`,
      eyebrow: 'Signature collection',
      name: ['Hazelnut', 'Dream'],
      text: ['Indulgent chocolate with', 'roasted hazelnut praline.'],
      ...COPY.hazelnut,
      match: /hazelnut|chocolate|truffle/i,
      filter: 'Chocolate',
    },
    m: {
      image: `${IMG}/hazelnut-dream-mobile.png`,
      eyebrow: 'Luxury artisan cakes',
      name: ['Hazelnut', 'Dream'],
      text: ['Indulgent chocolate', 'with roasted', 'hazelnut praline.'],
      ...COPY.hazelnut,
      match: /hazelnut|chocolate|truffle/i,
      filter: 'Chocolate',
    },
  },
  {
    // The two reference sheets disagree here: the desktop sheet shows a second vanilla cake,
    // the mobile sheet shows Mango Eclat. Each breakpoint follows its own reference.
    id: 'scene-four',
    tone: 'light',
    d: {
      image: `${IMG}/vanilla-bean-desktop.png`,
      eyebrow: 'Luxury artisan cakes',
      name: ['Vanilla', 'Blossom'],
      text: ['A timeless vanilla creation', 'with delicate floral notes.'],
      ...COPY.vanilla,
      match: /vanilla/i,
      filter: 'Birthday',
    },
    m: {
      image: `${IMG}/mango-eclat-mobile.png`,
      eyebrow: 'Luxury artisan cakes',
      name: ['Mango', 'Éclat'],
      text: ['A tropical delight', 'with silky', 'mango mousse.'],
      ...COPY.mango,
      match: /mango|pineapple|fruit/i,
      filter: 'Fruit & Cream',
    },
  },
];

const AUTOPLAY_MS = 7000;

const TRUST = ['Baked each morning', 'Eggless on request', 'Delivered by us'];

/* Colours per tone (set as CSS variables on the hero) */
const TONE: Record<Scene['tone'], Record<string, string>> = {
  light: {
    '--panel': '#f6efe2',
    '--card': '#fbf4ec',
    '--line': 'rgba(90,15,34,.16)',
    '--muted': 'rgba(42,15,22,.7)',
    '--ink': '#5a0f22',
    '--g1': '#7a4a10',
    '--g2': '#a97b36',
    '--desc': '#2a0f16',
    '--eyebrow': '#4a1522',
    '--rule': '#b08a4a',
    '--btn-bd': 'transparent',
    '--link': '#3b1119',
  },
  dark: {
    '--panel': '#3d0a17',
    '--card': '#4a1121',
    '--line': 'rgba(251,240,224,.2)',
    '--muted': 'rgba(251,240,224,.72)',
    '--ink': '#fbf0e0',
    '--g1': '#e8bf78',
    '--g2': '#f7e2b0',
    '--desc': '#fbf0e0',
    '--eyebrow': '#fbf0e0',
    '--rule': '#d9b270',
    '--btn-bd': 'rgba(251,240,224,.85)',
    '--link': '#fbf0e0',
  },
};

const css = (o: Record<string, string | number>) => o as unknown as CSSProperties;
const idx = (i: number) => css({ '--i': i });

/* -------------------------------------------------------------------------- */
/*  Styles. Mobile-first. --p (0 to 1) is the scroll progress of the hero,    */
/*  written from JS; the CSS turns it into parallax, fade and lift.           */
/*  --b delays the first entrance until the page loader has finished.         */
/* -------------------------------------------------------------------------- */
const STYLES = `
.hz{--b:1.2s;--p:0;position:relative;background:var(--panel);color:var(--ink);overflow:hidden;transition:background-color .9s ease}
.hz[data-seen="true"],html.pl-skip .hz{--b:.05s}
.hz :focus-visible{outline:2px solid currentColor;outline-offset:3px}

.hz-wrap{position:relative;max-width:1240px;margin:0 auto;padding:calc(var(--header-height,64px) + 18px) 20px 4px}
.hz-stage{display:grid;touch-action:pan-y;user-select:none;-webkit-user-select:none}

/* every scene sits in the same grid cell, so the stage is as tall as the tallest one */
.hz-scene{grid-area:1/1;display:grid;gap:26px;align-content:start;min-width:0;visibility:hidden;pointer-events:none;transition:visibility 0s linear .9s}
.hz-scene[data-state="prev"]{visibility:visible;transition:none}
.hz-scene[data-state="on"]{visibility:visible;pointer-events:auto;transition:none}

/* phone copy is the default, desktop copy takes over from 768px */
.hz-d{display:none}
.hz-m{display:block}

/* ---- staggered reveal: each line leaves quickly, then arrives one after another ---- */
.hz-rv{opacity:0;transform:translate3d(0,14px,0);transition:opacity .22s ease,transform .22s ease}
.hz-scene[data-state="on"] .hz-rv{opacity:1;transform:none;
  transition:opacity .7s ease calc(.3s + var(--i) * .08s),transform .85s cubic-bezier(.2,.8,.2,1) calc(.3s + var(--i) * .08s)}
@keyframes hzFirst{from{opacity:0;transform:translate3d(0,16px,0)}}
.hz[data-first="true"] .hz-scene[data-state="on"] .hz-rv{animation:hzFirst .9s cubic-bezier(.2,.8,.2,1) calc(var(--b) + var(--i) * .08s) backwards}

/* ---- copy column: lifts and fades as the page scrolls ---- */
.hz-col{display:flex;flex-direction:column;align-items:flex-start;transform:translate3d(0,calc(var(--p) * -40px),0);opacity:calc(1 - var(--p) * 1.4);will-change:transform,opacity}

.hz-eyebrow{display:flex;align-items:center;gap:.9em;margin:0;color:var(--eyebrow);font-family:var(--font-sans),system-ui,sans-serif;font-size:11px;font-weight:600;letter-spacing:.22em;text-transform:uppercase}
.hz-eyebrow::before{content:'';width:28px;height:1px;background:var(--rule)}
.hz-h{margin:14px 0 0;font-family:var(--font-display),Georgia,serif;font-weight:500;font-size:clamp(2.1rem,9vw,3.4rem);line-height:1.04;letter-spacing:-.012em;color:var(--ink)}
.hz-h span{display:block}
.hz-h em{font-style:italic;font-weight:500;padding-right:.08em;
  background:linear-gradient(135deg,var(--g1),var(--g2) 55%,var(--g1));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}
.hz-lead{margin:14px 0 0;max-width:30rem;font-family:var(--font-display),Georgia,serif;font-style:italic;font-size:clamp(1.05rem,4.4vw,1.3rem);line-height:1.35;color:var(--desc)}
.hz-blurb{margin:10px 0 0;max-width:32rem;font-family:var(--font-body-serif),Georgia,serif;font-size:14.5px;line-height:1.65;color:var(--muted)}

.hz-notes{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 0;padding:0;list-style:none}
.hz-notes li{padding:6px 11px;border:1px solid var(--line);border-radius:4px;font-family:var(--font-sans),system-ui,sans-serif;font-size:11px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);transition:border-color .3s,color .3s,transform .3s cubic-bezier(.2,.8,.2,1)}

.hz-ctas{display:flex;flex-wrap:wrap;align-items:center;gap:6px 22px;margin-top:22px}

/* primary button: compact, with a slow shine sweep on hover */
.hz-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:10px;height:44px;padding:0 22px;white-space:nowrap;border-radius:6px;color:#fbf1e6;border:1px solid var(--btn-bd);
  background:linear-gradient(180deg,#7d1632,#560d22);box-shadow:0 12px 22px -14px rgba(60,6,20,.8),inset 0 1px 0 rgba(255,255,255,.12);
  font-family:var(--font-body-serif),Georgia,serif;font-size:13.5px;font-weight:500;letter-spacing:.03em;-webkit-tap-highlight-color:transparent;
  transition:transform .3s cubic-bezier(.2,.8,.2,1),box-shadow .3s}
.hz-btn::before{content:'';position:absolute;top:0;left:0;width:55%;height:100%;pointer-events:none;
  background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.2) 50%,transparent 60%);transform:translateX(-160%);transition:transform .8s cubic-bezier(.2,.8,.2,1)}
.hz-btn:active{transform:scale(.98)}
.hz-arr{position:relative;display:inline-block;width:1em;height:1.5px;background:currentColor;flex:none;transition:transform .4s cubic-bezier(.2,.8,.2,1)}
.hz-arr::after{content:'';position:absolute;right:.02em;top:50%;width:.46em;height:.46em;border-top:1.5px solid currentColor;border-right:1.5px solid currentColor;transform:translateY(-50%) rotate(45deg)}
.hz-arr.ne{width:.95em;transform:rotate(-45deg)}

/* secondary link with an underline that grows */
.hz-ghost{position:relative;display:inline-flex;align-items:center;gap:8px;height:44px;color:var(--link);text-decoration:none;white-space:nowrap;font-family:var(--font-body-serif),Georgia,serif;font-size:13.5px;font-weight:500;letter-spacing:.03em;-webkit-tap-highlight-color:transparent}
.hz-ghost::after{content:'';position:absolute;left:0;right:0;bottom:9px;height:1px;background:currentColor;transform:scaleX(.3);transform-origin:left;transition:transform .45s cubic-bezier(.2,.8,.2,1)}
.hz-ghost:active{opacity:.7}

.hz-trust{display:flex;flex-wrap:wrap;gap:8px 20px;width:100%;margin:22px 0 0;padding:16px 0 0;list-style:none;border-top:1px solid var(--line)}
.hz-trust li{display:flex;align-items:center;gap:7px;font-family:var(--font-sans),system-ui,sans-serif;font-size:12px;font-weight:500;line-height:1.2;color:var(--muted)}
.hz-trust svg{width:14px;height:14px;flex:none;color:var(--rule)}

/* ---- image card: parallax inside, crossfade between scenes ---- */
.hz-figwrap{position:relative;min-width:0}
.hz-fig{position:relative;aspect-ratio:1/1.02;overflow:hidden;border-radius:12px;border:1px solid var(--line);background:var(--card);box-shadow:0 30px 50px -34px rgba(40,6,16,.55)}
.hz-fig::after{content:'';position:absolute;inset:0;z-index:4;pointer-events:none;background:#1a0509;opacity:calc(var(--p) * .3)}
.hz-par{position:absolute;inset:-5% 0;transform:translate3d(0,calc(var(--p) * 4%),0);will-change:transform}
.hz-plate{position:absolute;inset:0;display:block;opacity:0;z-index:0;visibility:hidden;transition:opacity .9s ease,visibility 0s linear .9s}
.hz-plate img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 76%;pointer-events:none;-webkit-user-drag:none;transition:transform 1.4s cubic-bezier(.2,.8,.2,1)}
.hz-scene[data-state="prev"] .hz-plate{opacity:1;z-index:1;visibility:visible;transition:none}
.hz-scene[data-state="on"] .hz-plate{opacity:1;z-index:2;visibility:visible;transition:opacity .9s ease,visibility 0s;animation:hzSettle 9s cubic-bezier(.2,.6,.2,1) both}
@keyframes hzSettle{from{transform:scale(1.05)}to{transform:scale(1)}}

/* floating info card */
.hz-cardw{position:absolute;left:12px;bottom:12px;z-index:5;display:none}
.hz-cardw.hz-m{display:block}
.hz-card{display:flex;flex-direction:column;gap:3px;min-width:170px;padding:12px 14px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);box-shadow:0 18px 30px -20px rgba(40,6,16,.6);transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s}
.hz-card small{font-family:var(--font-sans),system-ui,sans-serif;font-size:10px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)}
.hz-card strong{font-family:var(--font-display),Georgia,serif;font-size:17px;font-weight:500;line-height:1.2}
.hz-card span{font-family:var(--font-sans),system-ui,sans-serif;font-size:12px;color:var(--muted)}

/* ---- slide rail with autoplay progress ---- */
.hz-rail{display:grid;margin-top:26px;border-top:1px solid var(--line);opacity:calc(1 - var(--p) * 2)}
.hz-tab{position:relative;display:flex;align-items:baseline;gap:10px;min-height:48px;padding:14px 8px 14px 0;text-align:left;background:none;border:0;color:inherit;opacity:.55;transition:opacity .3s;-webkit-tap-highlight-color:transparent}
.hz-tab[aria-current="true"]{opacity:1}
.hz-tab b{font-family:var(--font-sans),system-ui,sans-serif;font-size:11px;font-weight:600;letter-spacing:.14em;font-variant-numeric:tabular-nums}
.hz-tab span{display:none;font-family:var(--font-display),Georgia,serif;font-style:italic;font-size:14px;line-height:1.2}
.hz-fill{position:absolute;left:0;right:8px;top:-1px;height:2px;background:var(--ink);transform:scaleX(0);transform-origin:left}
.hz-tab[aria-current="true"] .hz-fill{animation:hzFill ${AUTOPLAY_MS}ms linear forwards}
.hz[data-paused="true"] .hz-fill{animation-play-state:paused}
@keyframes hzFill{to{transform:scaleX(1)}}

/* ---- desktop ---- */
@media (min-width:640px){
  .hz-tab span{display:block}
}
@media (min-width:768px){
  .hz-wrap{padding:calc(var(--header-height,76px) + 28px) 40px 6px}
  .hz-scene{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:64px;align-items:center}
  .hz-d{display:block}
  .hz-m{display:none}
  .hz-h{font-size:clamp(2.6rem,4.6vw,4rem)}
  .hz-lead{font-size:clamp(1.15rem,1.7vw,1.4rem)}
  .hz-blurb{font-size:15px}
  .hz-fig{aspect-ratio:1/.96}
  .hz-plate img{object-position:84% 50%}
  .hz-cardw{left:-28px;bottom:36px}
  .hz-cardw.hz-d{display:block}
  .hz-cardw.hz-m{display:none}
  .hz-rail{margin-top:34px}
}

/* ---- hover effects only where hover really exists; touch gets press states only ---- */
@media (hover:hover) and (pointer:fine){
  .hz-btn:hover{transform:translateY(-1px);box-shadow:0 16px 26px -14px rgba(60,6,20,.85),inset 0 1px 0 rgba(255,255,255,.16)}
  .hz-btn:hover::before{transform:translateX(260%)}
  .hz-btn:hover .hz-arr{transform:translate3d(4px,0,0)}
  .hz-ghost:hover::after{transform:scaleX(1)}
  .hz-ghost:hover .hz-arr.ne{transform:translate3d(3px,-3px,0) rotate(-45deg)}
  .hz-notes li:hover{border-color:var(--rule);color:var(--ink);transform:translateY(-1px)}
  .hz-fig:hover .hz-plate img{transform:scale(1.04)}
  .hz-figwrap:hover .hz-card{transform:translate3d(0,-3px,0);box-shadow:0 24px 36px -20px rgba(40,6,16,.65)}
  .hz-tab:hover{opacity:.9}
}

@media (prefers-reduced-motion:reduce){
  .hz *,.hz *::before,.hz *::after{transition:none!important;animation:none!important}
  .hz-rv{transform:none}
  .hz-tab[aria-current="true"] .hz-fill{transform:none}
}
`;

/* -------------------------------------------------------------------------- */
function Tick() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function Copy({
  v,
  cls,
  onDiscover,
}: {
  v: Variant;
  cls: 'hz-d' | 'hz-m';
  onDiscover: (v: Variant) => void;
}) {
  return (
    <div className={cls}>
      <div className="hz-col">
        <p className="hz-eyebrow hz-rv" style={idx(0)}>
          {v.eyebrow}
        </p>
        <div className="hz-h hz-rv" role="heading" aria-level={2} style={idx(1)}>
          <span>{v.name[0]}</span>
          <span>
            <em>{v.name[1]}</em>
          </span>
        </div>
        <p className="hz-lead hz-rv" style={idx(2)}>
          {v.text.join(' ')}
        </p>
        <p className="hz-blurb hz-rv" style={idx(3)}>
          {v.blurb}
        </p>
        <ul className="hz-notes hz-rv" style={idx(4)} aria-label="Flavour notes">
          {v.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <div className="hz-ctas hz-rv" style={idx(5)}>
          <button type="button" className="hz-btn" onClick={() => onDiscover(v)} aria-label={`Discover ${v.name.join(' ')}`}>
            Discover This Cake
            <i className="hz-arr" aria-hidden="true" />
          </button>
          <a href="#contact" className="hz-ghost">
            Custom orders
            <i className="hz-arr ne" aria-hidden="true" />
          </a>
        </div>
        <ul className="hz-trust hz-rv" style={idx(6)}>
          {TRUST.map((t) => (
            <li key={t}>
              <Tick />
              {t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Card({ v, cls, price }: { v: Variant; cls: 'hz-d' | 'hz-m'; price: number | null }) {
  const priceLine = price != null ? `From ₹${price.toLocaleString('en-IN')}` : 'Made to order';
  return (
    <div className={`hz-cardw hz-rv ${cls}`} style={idx(7)}>
      <div className="hz-card">
        <small>{v.eyebrow}</small>
        <strong>{v.name.join(' ')}</strong>
        <span>
          {priceLine} · {SHOP.minNoticeNormal}h notice
        </span>
      </div>
    </div>
  );
}

type PauseKey = 'hover' | 'focus' | 'touch' | 'off' | 'hidden';

type Props = {
  products?: Product[];
  /** Optional: which scene to show first (also used for visual testing). */
  startAt?: number;
};

export function ScrollHero({ products, startAt = 0 }: Props) {
  const smooth = useSmoothScroll();
  const n = SCENES.length;

  const rootRef = useRef<HTMLElement>(null);
  const sceneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pauseRef = useRef<Record<PauseKey, boolean>>({ hover: false, focus: false, touch: false, off: false, hidden: false });
  const touchTimer = useRef<number | undefined>(undefined);
  const touch = useRef<{ x: number; y: number; id: number } | null>(null);

  const [active, setActive] = useState(Math.min(Math.max(startAt, 0), n - 1));
  const [prev, setPrev] = useState(-1);
  const [loadRest, setLoadRest] = useState(false);

  const go = useCallback(
    (i: number) => {
      const next = (i + n) % n;
      setActive((cur) => {
        if (cur !== next) setPrev(cur);
        return next;
      });
    },
    [n]
  );

  /* Autoplay is driven by the progress line's CSS animation; this flag pauses it */
  const setPause = useCallback((key: PauseKey, value: boolean) => {
    pauseRef.current[key] = value;
    const s = pauseRef.current;
    rootRef.current?.setAttribute('data-paused', String(s.hover || s.focus || s.touch || s.off || s.hidden));
  }, []);

  /* Real prices from the matching product (cheapest variant) */
  const prices = useMemo(() => {
    const find = (v: Variant): number | null => {
      const p = products?.find((x) => v.match.test(x.name));
      const list = p?.variants?.map((x) => x.price) ?? [];
      return list.length ? Math.min(...list) : null;
    };
    return SCENES.map((s) => ({ d: find(s.d), m: find(s.m) }));
  }, [products]);

  /* The loader has already played this session: start the first entrance immediately */
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    try {
      if (window.sessionStorage.getItem('mg:intro') === '1') el.setAttribute('data-seen', 'true');
    } catch {
      /* storage blocked: treat as first visit */
    }
    el.setAttribute('data-first', 'true');
    const t = window.setTimeout(() => el.removeAttribute('data-first'), 3200);
    return () => window.clearTimeout(t);
  }, []);

  /* Only the first plate loads up front; the others wait for an idle moment after it has loaded */
  useEffect(() => {
    const start = () => setLoadRest(true);
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const later = () => (w.requestIdleCallback ? w.requestIdleCallback(start, { timeout: 2500 }) : window.setTimeout(start, 1200));
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
    return () => window.removeEventListener('load', later);
  }, []);

  /* Pause autoplay while off-screen or in a hidden tab */
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPause('off', !e?.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    const onVis = () => setPause('hidden', document.hidden);
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [setPause]);

  /* Scroll-linked animation: writes --p (0 to 1) on the hero; CSS does the rest */
  useEffect(() => {
    const el = rootRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let last = -1;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = Math.min(Math.max(-r.top / (r.height || 1), 0), 1);
      if (p === last) return;
      last = p;
      el.style.setProperty('--p', p.toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  /* Inactive scenes are inert: not focusable, hidden from screen readers */
  useEffect(() => {
    sceneRefs.current.forEach((el, i) => el?.toggleAttribute('inert', i !== active));
  }, [active]);

  /* Header colour: light text over the dark Hazelnut scene (rules are in globals.css) */
  useEffect(() => {
    document.documentElement.dataset.heroTone = SCENES[active].tone;
    return () => {
      delete document.documentElement.dataset.heroTone;
    };
  }, [active]);

  /* Clear any pending touch timer on unmount */
  useEffect(() => () => window.clearTimeout(touchTimer.current), []);

  /* Scroll to #shop and set the filter (same behaviour as before) */
  const goShop = useCallback(
    (filter: string) => {
      const params = new URLSearchParams({ filter });
      const url = `/?${params.toString()}#shop`;
      if (window.location.pathname === '/') {
        if (smooth) smooth.scrollTo('#shop', { offset: -80 });
        else document.querySelector('#shop')?.scrollIntoView({ behavior: 'smooth' });
        window.dispatchEvent(new CustomEvent('set-filter', { detail: filter }));
      } else {
        window.location.href = url;
      }
    },
    [smooth]
  );

  /* "Discover This Cake": opens the real product if it exists, otherwise the matching shop filter */
  const discover = useCallback(
    (v: Variant) => {
      const product = products?.find((p) => v.match.test(p.name));
      if (product) window.dispatchEvent(new CustomEvent('open-product', { detail: String(product.id) }));
      else goShop(v.filter);
    },
    [products, goShop]
  );

  /* Swipe (touch and pen) and arrow keys */
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    window.clearTimeout(touchTimer.current);
    setPause('touch', true);
    touch.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const endTouch = () => {
    window.clearTimeout(touchTimer.current);
    touchTimer.current = window.setTimeout(() => setPause('touch', false), 6000);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const t = touch.current;
    touch.current = null;
    if (e.pointerType !== 'mouse') endTouch();
    if (!t || t.id !== e.pointerId) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) go(active + (dx < 0 ? 1 : -1));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') go(active + 1);
    else if (e.key === 'ArrowLeft') go(active - 1);
  };

  const state = (i: number) => (i === active ? 'on' : i === prev ? 'prev' : 'off');
  const names = useMemo(() => SCENES.map((s) => s.d.name.join(' ')), []);
  const pad = (v: number) => String(v).padStart(2, '0');

  return (
    <section
      ref={rootRef}
      aria-roledescription="carousel"
      aria-label={`${SHOP.name} signature cakes`}
      className="hz"
      style={css({ ...TONE[SCENES[active].tone] })}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setPause('hover', true)}
      onMouseLeave={() => setPause('hover', false)}
      onFocusCapture={(e) => {
        if ((e.target as HTMLElement).matches(':focus-visible')) setPause('focus', true);
      }}
      onBlurCapture={() => setPause('focus', false)}
    >
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />

      <h1 className="sr-only">
        {SHOP.name}: {SHOP.tagline}
      </h1>
      <p className="sr-only" aria-live="off">
        {`${active + 1} of ${n}: ${SCENES[active].m.name.join(' ')}`}
      </p>

      <div className="hz-wrap">
        <div className="hz-stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { touch.current = null; endTouch(); }}>
          {SCENES.map((s, i) => {
            const load = i === 0 || loadRest || i === active;
            return (
              <div
                key={s.id}
                ref={(el) => {
                  sceneRefs.current[i] = el;
                }}
                className="hz-scene"
                data-state={state(i)}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${n}`}
              >
                <Copy v={s.d} cls="hz-d" onDiscover={discover} />
                <Copy v={s.m} cls="hz-m" onDiscover={discover} />

                <div className="hz-figwrap">
                  <div className="hz-fig">
                    {load && (
                      <div className="hz-par">
                        <picture className="hz-plate">
                          <source media="(min-width: 768px)" srcSet={s.d.image} />
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={s.m.image}
                            alt={`${s.m.name.join(' ')} cake`}
                            width={1014}
                            height={1468}
                            decoding="async"
                            loading={i === 0 ? 'eager' : 'lazy'}
                            {...({ fetchpriority: i === 0 ? 'high' : 'low' } as object)}
                            draggable={false}
                          />
                        </picture>
                      </div>
                    )}
                  </div>
                  <Card v={s.d} cls="hz-d" price={prices[i].d} />
                  <Card v={s.m} cls="hz-m" price={prices[i].m} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Slide rail: number, name and an autoplay progress line (no dots) */}
        <div className="hz-rail" role="group" aria-label="Choose a cake" style={css({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` })}>
          {SCENES.map((s, i) => (
            <button key={s.id} type="button" className="hz-tab" aria-label={`Show ${names[i]}`} aria-current={i === active} onClick={() => go(i)}>
              <i
                className="hz-fill"
                aria-hidden="true"
                onAnimationEnd={() => {
                  if (i === active) go(active + 1);
                }}
              />
              <b aria-hidden="true">{pad(i + 1)}</b>
              <span>{names[i]}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}