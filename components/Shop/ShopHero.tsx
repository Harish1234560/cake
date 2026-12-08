'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, KeyboardEvent, PointerEvent } from 'react';
import type { Product } from '@/lib/supabase';
import { useSmoothScroll } from '@/components/providers/SmoothScroll';
import { SHOP } from '@/lib/config';

/* -------------------------------------------------------------------------- */
/*  SCENES: the four themes. Order matches the Header's TONE_BY_SCENE.         */
/*  Plates must be the TEXT-FREE artwork (no headline or navbar baked in).     */
/*  pd / pm: object-position per breakpoint, so the whole cake stays in frame. */
/* -------------------------------------------------------------------------- */
type Look = 'pistachio' | 'rose' | 'chocolate' | 'palais';

type Scene = {
  id: string;
  look: Look;
  theme: string; // used for labels
  tone: 'light' | 'dark'; // read by the Header
  name: string; // cake name for alt text and the product link
  desktop: string;
  mobile: string;
  fallbackDesktop?: string;
  fallbackMobile?: string;
  pd: string;
  pm: string;
  match: RegExp;
  filter: string;
  fx: 'dust' | 'petal' | 'flake';
};

const IMG = '/images/hero';

const SCENES: Scene[] = [
  {
    id: 'pistachio-velvet',
    look: 'pistachio',
    theme: 'Pistache Maison',
    tone: 'light',
    name: 'Pistachio Velvet',
    desktop: `${IMG}/pistachio-velvet-desktop.png`,
    mobile: `${IMG}/pistachio-velvet-mobile.png`,
    pd: 'center 62%',
    pm: 'center bottom',
    match: /pistachio/i,
    filter: 'All',
    fx: 'dust',
  },
  {
    id: 'vanilla-blossom',
    look: 'rose',
    theme: 'Rose Atelier',
    tone: 'light',
    name: 'Vanilla Blossom',
    desktop: `${IMG}/vanilla-blossom-desktop.png`,
    mobile: `${IMG}/vanilla-blossom-mobile.png`,
    pd: 'center 62%',
    pm: 'center bottom',
    match: /vanilla/i,
    filter: 'Birthday',
    fx: 'petal',
  },
  {
    id: 'hazelnut-dream',
    look: 'chocolate',
    theme: 'Noir Chocolat',
    tone: 'dark',
    name: 'Hazelnut Dream',
    desktop: `${IMG}/hazelnut-dream-desktop.png`,
    mobile: `${IMG}/hazelnut-dream-mobile.png`,
    pd: 'center 62%',
    pm: 'center bottom',
    match: /hazelnut|chocolate|truffle/i,
    filter: 'Chocolate',
    fx: 'flake',
  },
  {
    // NEW ASSET NEEDED: the Palais de Douceur plates. Until they exist, the old fourth-scene files are used.
    id: 'palais-de-douceur',
    look: 'palais',
    theme: 'Palais de Douceur',
    tone: 'light',
    name: 'Palais de Douceur',
    desktop: `${IMG}/palais-de-douceur-desktop.png`,
    mobile: `${IMG}/palais-de-douceur-mobile.png`,
    fallbackDesktop: `${IMG}/vanilla-bean-desktop.png`,
    fallbackMobile: `${IMG}/mango-eclat-mobile.png`,
    pd: 'center 62%',
    pm: 'center bottom',
    match: /vanilla|pastry|macaron|eclair|tart/i,
    filter: 'All',
    fx: 'dust',
  },
];

const AUTOPLAY_MS = 7000;

const LOOK: Record<Look, Record<string, string>> = {
  pistachio: {
    '--ink': '#5a0f22', '--g1': '#8a5a1a', '--g2': '#c49a45', '--desc': '#33231d', '--eyebrow': '#5a0f22',
    '--rule': '#b08a4a', '--ghost': 'rgba(90,15,34,.55)', '--ghost-bg': 'rgba(90,15,34,.07)',
    '--wash': 'rgba(246,244,222,.82)', '--badge': '#6b1a2c', '--dot': '#5a0f22', '--dot-on': '#650d24',
  },
  rose: {
    '--ink': '#5a0f22', '--g1': '#8a5a1a', '--g2': '#c49a45', '--desc': '#33231d', '--eyebrow': '#5a0f22',
    '--rule': '#b08a4a', '--ghost': 'rgba(90,15,34,.55)', '--ghost-bg': 'rgba(90,15,34,.07)',
    '--wash': 'rgba(255,243,237,.8)', '--badge': '#6b1a2c', '--dot': '#5a0f22', '--dot-on': '#650d24',
  },
  chocolate: {
    '--ink': '#fbf0e0', '--g1': '#d9a850', '--g2': '#f7e2b0', '--desc': '#fbf0e0', '--eyebrow': '#fbf0e0',
    '--rule': '#d9b270', '--ghost': 'rgba(251,240,224,.7)', '--ghost-bg': 'rgba(251,240,224,.1)',
    '--wash': 'rgba(58,8,22,.74)', '--badge': '#e6c27d', '--dot': '#f6e6d0', '--dot-on': '#e6c27d',
  },
  palais: {
    '--ink': '#5a0f22', '--g1': '#8a5a1a', '--g2': '#c49a45', '--desc': '#33231d', '--eyebrow': '#5a0f22',
    '--rule': '#b08a4a', '--ghost': 'rgba(90,15,34,.55)', '--ghost-bg': 'rgba(90,15,34,.07)',
    '--wash': 'rgba(255,249,238,.8)', '--badge': '#6b1a2c', '--dot': '#5a0f22', '--dot-on': '#650d24',
  },
};

const css = (o: Record<string, string | number>) => o as unknown as CSSProperties;

/* Deterministic particle set (no Math.random, so no hydration mismatch) */
const FX = Array.from({ length: 10 }, (_, i) => ({
  x: `${(i * 37 + 11) % 96}%`,
  s: `${8 + ((i * 5) % 9)}px`,
  t: `${11 + ((i * 3) % 7)}s`,
  dl: `-${(i * 1.7).toFixed(1)}s`,
  dx: `${(i % 2 ? 1 : -1) * (20 + ((i * 9) % 60))}px`,
}));

/* -------------------------------------------------------------------------- */
/*  Styles                                                                      */
/* -------------------------------------------------------------------------- */
const STYLES = `
.hz{--top:0px;position:relative;overflow:hidden;background:#f6efe2;min-height:clamp(640px,100svh,940px)}
@media (min-width:768px){
  .hz{--top:var(--header-height,112px);min-height:calc(var(--top) + clamp(540px,calc(100svh - var(--top)),56.2vw))}
}
.hz :focus-visible{outline:2px solid var(--ink);outline-offset:4px}

.hz-stage{position:absolute;inset:var(--top) 0 0 0;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none}
@media (max-width:767.98px){.hz-stage{inset:0}}

/* each scene is its own layer: on > prev > off */
.hz-scene{position:absolute;inset:0;z-index:0;visibility:hidden;--cx:50%;--cy:72%}
.hz-scene[data-state="pre"]{visibility:visible;z-index:2}
.hz-scene[data-state="prev"]{visibility:visible;z-index:1}
.hz-scene[data-state="on"]{visibility:visible;z-index:2}
@media (min-width:768px){.hz-scene{--cx:72%;--cy:58%}}

/* ---- plate: circular mask grows out of the cake ---- */
.hz-plate{position:absolute;inset:0;display:block;overflow:hidden;clip-path:circle(150% at var(--cx) var(--cy))}
.hz-scene[data-state="off"] .hz-plate{clip-path:circle(0% at var(--cx) var(--cy))}
.hz-scene[data-state="on"] .hz-plate{transition:clip-path 1.3s cubic-bezier(.65,0,.2,1)}
.hz-plate img{display:block;width:100%;height:100%;object-fit:cover;object-position:var(--pm,center bottom);pointer-events:none;-webkit-user-drag:none;
  transform:translate3d(0,calc(var(--sy,0)*50px),0) scale(calc(1.02 + var(--sy,0)*.08));will-change:transform}
@media (min-width:768px){
  .hz-plate img{object-position:var(--pd,center);
    transform:translate3d(calc(var(--px,0)*-16px),calc(var(--py,0)*-9px + var(--sy,0)*70px),0) scale(calc(1.04 + var(--sy,0)*.1))}
}
.hz-scene[data-state="on"] .hz-plate img{animation:hzDrift 8s cubic-bezier(.2,.6,.2,1) both}
@keyframes hzDrift{from{scale:1.07}to{scale:1}}

/* readability wash, revealed together with the plate */
.hz-plate::after{content:'';position:absolute;inset:0;background:var(--wash);pointer-events:none;
  -webkit-mask-image:linear-gradient(180deg,#000 0,rgba(0,0,0,.7) 34%,transparent 62%);mask-image:linear-gradient(180deg,#000 0,rgba(0,0,0,.7) 34%,transparent 62%)}
@media (min-width:768px){
  .hz-plate::after{-webkit-mask-image:linear-gradient(90deg,#000 0,rgba(0,0,0,.72) 32%,transparent 62%);mask-image:linear-gradient(90deg,#000 0,rgba(0,0,0,.72) 32%,transparent 62%)}
}

/* ---- floating particles ---- */
.hz-fx{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1}
.hz-fx i{position:absolute;top:-6%;left:var(--x);width:var(--s);height:var(--s);opacity:0;will-change:transform;
  animation:hzFall var(--t) linear var(--dl) infinite;animation-play-state:paused}
.hz-scene[data-state="on"] .hz-fx i{animation-play-state:running}
.hz-fx[data-fx="petal"] i{background:linear-gradient(135deg,#f6b8c6,#e58aa3);border-radius:80% 0 80% 0}
.hz-fx[data-fx="flake"] i{background:#5a3020;border-radius:2px;width:calc(var(--s)*.6);height:calc(var(--s)*.4)}
.hz-fx[data-fx="dust"] i{background:radial-gradient(circle,#fff0c8 0,#c9a45c 55%,transparent 72%);border-radius:50%;width:calc(var(--s)*.7);height:calc(var(--s)*.7)}
@keyframes hzFall{
  0%{transform:translate3d(0,0,0) rotate(0);opacity:0}
  10%{opacity:.85}
  90%{opacity:.6}
  100%{transform:translate3d(var(--dx),110svh,0) rotate(520deg);opacity:0}
}
@media (max-width:767.98px){.hz-fx i:nth-child(n+6){display:none}}

/* ---- copy ---- */
.hz-copy{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;align-items:center;text-align:center;
  padding:calc(var(--header-height,64px) + 22px) 22px 0;color:var(--ink);pointer-events:none;
  transform:translate3d(0,calc(var(--sy,0)*-36px),0)}
.hz-copy a,.hz-copy button{pointer-events:auto}
@media (min-width:768px){
  .hz-copy{width:min(54%,700px);align-items:flex-start;justify-content:center;text-align:left;
    padding:0 0 0 clamp(32px,8vw,128px)}
}

/* staggered entrance for every block (the headline has its own word masks) */
.hz-r{opacity:0;translate:0 18px;transition:opacity .25s ease,translate .25s ease}
.hz-scene[data-state="on"] .hz-r{opacity:1;translate:0 0;
  transition:opacity .8s ease var(--d,.4s),translate .9s cubic-bezier(.2,.8,.2,1) var(--d,.4s)}

.hz-eyebrow{display:inline-flex;flex-direction:column;align-items:center;gap:8px}
.hz-eyebrow .hz-orn{width:30px;height:auto}
.hz-eyebrow p{margin:0;display:flex;align-items:center;gap:14px;white-space:nowrap;color:var(--eyebrow);
  font-family:var(--font-sans),system-ui,sans-serif;font-weight:600;font-size:11px;letter-spacing:.26em;text-transform:uppercase}
.hz-eyebrow p::before,.hz-eyebrow p::after{content:'';display:block;width:clamp(26px,6vw,70px);height:1px;background:var(--rule);opacity:.9}
@media (min-width:768px){.hz-eyebrow p{font-size:clamp(12px,1.05vw,15px);letter-spacing:.3em}}

.hz-h{margin:16px 0 0;font-family:var(--font-display),Georgia,serif;font-weight:600;letter-spacing:-.012em;line-height:1.04;
  font-size:clamp(34px,9.6vw,56px);color:var(--ink)}
@media (min-width:768px){.hz-h{margin-top:22px;font-size:clamp(42px,4.9vw,80px)}}
.hz-line{display:block}
.hz-gold{font-style:italic}

/* word-by-word masked reveal */
.hz-w{display:inline-block;overflow:hidden;vertical-align:top;padding:0 .06em .22em 0;margin-bottom:-.22em}
.hz-w>span{display:inline-block;transform:translate3d(0,112%,0);transition:transform .25s ease}
.hz-scene[data-state="on"] .hz-w>span{transform:none;transition:transform 1s cubic-bezier(.2,.8,.2,1) calc(.4s + var(--i)*.09s)}
.hz-gold .hz-w>span{
  background:linear-gradient(100deg,var(--g1) 0%,var(--g2) 38%,#fff1c4 50%,var(--g2) 62%,var(--g1) 100%);background-size:260% 100%;
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;
  animation:hzShine 7s linear infinite;animation-play-state:paused}
.hz-scene[data-state="on"] .hz-gold .hz-w>span{animation-play-state:running}
@keyframes hzShine{from{background-position:130% 0}to{background-position:-130% 0}}

.hz-p{margin:18px 0 0;max-width:320px;color:var(--desc);font-family:var(--font-body-serif),Georgia,serif;font-size:15px;line-height:1.55}
@media (min-width:768px){.hz-p{margin-top:26px;max-width:30em;font-size:clamp(15px,1.3vw,20px);line-height:1.6}}

.hz-ctas{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:14px;margin-top:22px}
@media (min-width:768px){.hz-ctas{justify-content:flex-start;margin-top:30px}}
.hz-btn,.hz-ghost{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:14px;white-space:nowrap;border-radius:999px;
  font-family:var(--font-body-serif),Georgia,serif;font-weight:500;
  transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s ease,background-color .3s ease,border-color .3s ease}
.hz-btn{height:54px;min-width:min(86vw,300px);padding:0 30px;font-size:17px;color:#fbf1e6;border:1px solid rgba(201,164,92,.85);
  background:linear-gradient(180deg,#7d1632,#4a0a1c);box-shadow:0 14px 26px -14px rgba(60,6,20,.7),inset 0 1px 0 rgba(255,255,255,.16)}
.hz-btn::after{content:'';position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,240,200,.32) 50%,transparent 70%);
  transform:translateX(-120%);transition:transform .9s cubic-bezier(.2,.8,.2,1);pointer-events:none}
.hz-ghost{display:none;height:54px;padding:0 28px;font-size:17px;color:var(--ink);border:1.5px solid var(--ghost);background:transparent}
@media (min-width:768px){.hz-btn{min-width:0;height:56px;font-size:clamp(15px,1.25vw,18px)}.hz-ghost{display:inline-flex;height:56px;font-size:clamp(15px,1.25vw,18px)}}
.hz-btn:active,.hz-ghost:active{transform:scale(.97)}
.hz-arr{position:relative;display:inline-block;width:1em;height:1.5px;background:currentColor;flex:none;transition:transform .4s cubic-bezier(.2,.8,.2,1)}
.hz-arr::after{content:'';position:absolute;right:.02em;top:50%;width:.46em;height:.46em;border-top:1.5px solid currentColor;border-right:1.5px solid currentColor;transform:translateY(-50%) rotate(45deg)}

.hz-feature{display:none;margin-top:16px;color:var(--ink);font-family:var(--font-body-serif),Georgia,serif;font-size:15px;
  border-bottom:1px solid currentColor;padding-bottom:2px;opacity:.85;transition:opacity .3s}
@media (min-width:1024px){.hz-feature{display:inline-block}}

/* trust row (desktop) */
.hz-trust{display:none;margin-top:34px;align-items:center;gap:0;color:var(--desc)}
@media (min-width:1024px){.hz-trust{display:flex}}
.hz-trust div{display:flex;align-items:center;gap:12px;padding:0 22px;border-left:1px solid var(--rule);font-family:var(--font-body-serif),Georgia,serif;font-size:14px;line-height:1.25}
.hz-trust div:first-child{padding-left:0;border-left:0}
.hz-trust svg{flex:none;color:var(--ink)}

/* badge (desktop) */
.hz-badge{display:none;position:absolute;z-index:3;right:5.5%;top:12%;width:var(--bs,120px);height:var(--bs,120px);color:var(--badge);font-size:calc(var(--bs,120px)*.1)}
@media (min-width:1024px){.hz-badge{display:block}}
.hz-badge-ring{position:absolute;inset:0;border:1.2px solid currentColor;border-radius:999px}
.hz-badge-text{position:absolute;inset:0}
.hz-badge-text span{position:absolute;left:50%;top:0;height:50%;transform-origin:0 100%;font-family:var(--font-sans),system-ui,sans-serif;font-weight:600;line-height:1}
.hz-badge-text b{display:block;font-weight:500;transform:translateX(-50%);padding-top:.7em}
.hz-badge .hz-orn{position:absolute;left:50%;top:50%;width:34%;transform:translate(-50%,-50%)}

/* ---- arrows + dots ---- */
.hz-arrow{display:none;position:absolute;top:50%;z-index:6;width:48px;height:48px;margin-top:-24px;align-items:center;justify-content:center;border-radius:999px;
  background:rgba(255,250,244,.92);color:#5a0f22;box-shadow:0 10px 24px -10px rgba(59,17,25,.5);transition:transform .3s cubic-bezier(.2,.8,.2,1),background-color .3s}
@media (min-width:1024px){.hz-arrow{display:flex}}
.hz-arrow.l{left:24px}.hz-arrow.r{right:24px}
.hz-arrow:active{transform:scale(.92)}
.hz-arrow svg{display:block}
.hz-dots{position:absolute;z-index:6;left:50%;bottom:14px;display:flex;transform:translateX(-50%)}
@media (min-width:768px){.hz-dots{left:clamp(32px,8vw,128px);bottom:26px;transform:none}}
.hz-dot{display:flex;align-items:center;justify-content:center;width:26px;height:44px;color:var(--dot);background:none;border:0;padding:0}
.hz-dot i{display:block;width:10px;height:10px;border-radius:999px;border:1.5px solid currentColor;transition:width .45s cubic-bezier(.2,.8,.2,1),background-color .3s}
.hz-dot[aria-current="true"]{width:44px}
.hz-dot[aria-current="true"] i{width:34px;background:var(--dot-on);border-color:var(--dot-on)}

@media (hover:hover) and (pointer:fine){
  .hz-btn:hover{transform:translateY(-2px);box-shadow:0 18px 30px -14px rgba(60,6,20,.8),inset 0 1px 0 rgba(255,255,255,.16);border-color:#e6c27d}
  .hz-btn:hover::after{transform:translateX(120%)}
  .hz-btn:hover .hz-arr{transform:translate3d(5px,0,0)}
  .hz-ghost:hover{background:var(--ghost-bg);transform:translateY(-2px)}
  .hz-feature:hover{opacity:1}
  .hz-arrow:hover{background:#fff}
}

@media (prefers-reduced-motion:reduce){
  .hz *,.hz *::before,.hz *::after{transition:none!important;animation:none!important}
  .hz-plate,.hz-scene[data-state="off"] .hz-plate{clip-path:none!important}
  .hz-plate img{transform:none!important}
  .hz-copy{transform:none!important}
  .hz-r{opacity:1;translate:0 0}
  .hz-scene:not([data-state="on"]):not([data-state="pre"]) .hz-r{opacity:0}
  .hz-w>span{transform:none}
  .hz-fx{display:none}
}
`;

/* -------------------------------------------------------------------------- */
function Orn({ tone, className }: { tone: 'gold' | 'burgundy' | 'light'; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${IMG}/fleur-${tone}.png`} alt="" aria-hidden="true" draggable={false} className={`hz-orn ${className ?? ''}`} />;
}

function arc(text: string, centre: number, span: number, flip: boolean) {
  const chars = Array.from(text);
  return chars.map((ch, i) => {
    const t = chars.length === 1 ? 0 : i / (chars.length - 1) - 0.5;
    return { ch, deg: centre + (flip ? -t : t) * span, flip };
  });
}

const BADGE_CHARS = [...arc('HANDCRAFTED', 0, 152, false), ...arc('WITH LOVE', 180, 112, true)];

function Badge({ dark }: { dark: boolean }) {
  return (
    <div className="hz-badge" aria-hidden="true">
      <div className="hz-badge-ring" />
      <div className="hz-badge-text">
        {BADGE_CHARS.map((c, i) => (
          <span key={i} style={{ transform: `rotate(${c.deg}deg)` }}>
            <b style={{ transform: c.flip ? 'translateX(-50%) rotate(180deg)' : 'translateX(-50%)' }}>{c.ch === ' ' ? '\u00A0' : c.ch}</b>
          </span>
        ))}
      </div>
      <Orn tone={dark ? 'light' : 'burgundy'} />
    </div>
  );
}

function TrustIcon({ name }: { name: 'leaf' | 'wheat' | 'cake' }) {
  const p = { width: 30, height: 30, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (name === 'leaf')
    return (
      <svg {...p}>
        <path d="M5 19c0-8 5-13 14-14 0 9-5 14-14 14Z" />
        <path d="M5 19 13 11" />
      </svg>
    );
  if (name === 'wheat')
    return (
      <svg {...p}>
        <path d="M12 21V8" />
        <path d="M12 8c-3 0-4-2-4-4 3 0 4 2 4 4Zm0 0c3 0 4-2 4-4-3 0-4 2-4 4Zm0 5c-3 0-4-2-4-4 3 0 4 2 4 4Zm0 0c3 0 4-2 4-4-3 0-4 2-4 4Z" />
      </svg>
    );
  return (
    <svg {...p}>
      <path d="M4 20h16v-6H4zM6 14v-3h12v3M12 11V8" />
      <path d="M12 8c-1-1.2 0-2.3 0-2.3S13 6.8 12 8Z" />
    </svg>
  );
}

/* Splits a headline line into masked words; `start` keeps the stagger running across both lines */
function Words({ text, start }: { text: string; start: number }) {
  return (
    <>
      {text.split(' ').map((w, i) => (
        <span key={`${w}-${i}`}>
          <span className="hz-w" aria-hidden="true" style={css({ '--i': start + i })}>
            <span>{w}</span>
          </span>{' '}
        </span>
      ))}
    </>
  );
}

type Props = {
  products?: Product[];
  /** Optional: which scene to show first (also used for visual testing). */
  startAt?: number;
};

export function ScrollHero({ products, startAt = 0 }: Props) {
  const smooth = useSmoothScroll();
  const n = SCENES.length;

  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const paused = useRef(false);
  const visible = useRef(true);
  const reduce = useRef(false);
  const touch = useRef<{ x: number; y: number; id: number } | null>(null);
  const fx = useRef({ tx: 0, ty: 0, x: 0, y: 0, raf: 0 });

  const [active, setActive] = useState(Math.min(Math.max(startAt, 0), n - 1));
  const [prev, setPrev] = useState(-1);
  const [ready, setReady] = useState(false);
  const [loadRest, setLoadRest] = useState(false);
  const [announce, setAnnounce] = useState(false);
  const [bad, setBad] = useState<Record<string, boolean>>({});

  const go = useCallback(
    (i: number, byUser = false) => {
      const next = (i + n) % n;
      if (byUser) setAnnounce(true);
      setActive((cur) => {
        if (cur !== next) setPrev(cur);
        return next;
      });
    },
    [n]
  );

  /* First entrance: wait for the page loader on the first visit, start quickly afterwards */
  useEffect(() => {
    reduce.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem('mg:intro') === '1';
    } catch {
      /* storage blocked: treat as first visit */
    }

    const t = window.setTimeout(() => setReady(true), seen ? 80 : 1200);
    return () => window.clearTimeout(t);
  }, []);

  /* Only the first plate loads up front; the others wait for an idle moment */
  useEffect(() => {
    const start = () => setLoadRest(true);
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const later = () => (w.requestIdleCallback ? w.requestIdleCallback(start, { timeout: 2500 }) : window.setTimeout(start, 1200));
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
    return () => window.removeEventListener('load', later);
  }, []);

  /* Inactive scenes are inert: not focusable, hidden from screen readers */
  useEffect(() => {
    sceneRefs.current.forEach((el, i) => el?.toggleAttribute('inert', i !== active));
  }, [active]);

  /* Header reads this (light text over the dark chocolate scene) */
  useEffect(() => {
    document.documentElement.dataset.heroTone = SCENES[active].tone;
    return () => {
      delete document.documentElement.dataset.heroTone;
    };
  }, [active]);

  /* Autoplay: paused on hover, focus, touch, hidden tab, off-screen, and for reduced motion */
  useEffect(() => {
    const el = rootRef.current;
    if (!el || reduce.current) return;
    const io = new IntersectionObserver(([e]) => (visible.current = Boolean(e?.isIntersecting)), { threshold: 0.35 });
    io.observe(el);
    const id = window.setInterval(() => {
      if (!paused.current && visible.current && !document.hidden) go(active + 1);
    }, AUTOPLAY_MS);
    return () => {
      io.disconnect();
      window.clearInterval(id);
    };
  }, [active, go]);

  /* Scroll-linked depth: one passive, rAF-throttled listener writes --sy (0..1) on the stage */
  useEffect(() => {
    const el = stageRef.current;
    if (!el || reduce.current) return;
    let raf = 0;
    const upd = () => {
      raf = 0;
      if (!visible.current) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
      el.style.setProperty('--sy', p.toFixed(3));
    };
    const sch = () => {
      if (!raf) raf = requestAnimationFrame(upd);
    };
    upd();
    window.addEventListener('scroll', sch, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', sch);
    };
  }, []);

  /* Desktop pointer parallax, eased with rAF; runs only while the pointer is moving */
  const tick = useCallback(() => {
    const f = fx.current;
    const el = stageRef.current;
    f.x += (f.tx - f.x) * 0.08;
    f.y += (f.ty - f.y) * 0.08;
    if (el) {
      el.style.setProperty('--px', f.x.toFixed(3));
      el.style.setProperty('--py', f.y.toFixed(3));
    }
    f.raf = Math.abs(f.tx - f.x) > 0.002 || Math.abs(f.ty - f.y) > 0.002 ? requestAnimationFrame(tick) : 0;
  }, []);
  useEffect(() => () => cancelAnimationFrame(fx.current.raf), []);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || reduce.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    fx.current.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    fx.current.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (!fx.current.raf) fx.current.raf = requestAnimationFrame(tick);
  };
  const onLeave = () => {
    fx.current.tx = 0;
    fx.current.ty = 0;
    if (!fx.current.raf) fx.current.raf = requestAnimationFrame(tick);
  };

  /* Magnetic buttons (desktop) */
  const magnet = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || reduce.current) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.translate = `${((e.clientX - r.left) / r.width - 0.5) * 10}px ${((e.clientY - r.top) / r.height - 0.5) * 8}px`;
  };
  const unmagnet = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.translate = '0 0';
  };

  /* Scroll to a section and (optionally) set the shop filter */
  const goTo = useCallback(
    (selector: string, filter?: string) => {
      if (window.location.pathname === '/') {
        if (smooth) smooth.scrollTo(selector, { offset: -80 });
        else document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });
        if (filter) window.dispatchEvent(new CustomEvent('set-filter', { detail: filter }));
      } else {
        window.location.href = filter ? `/?${new URLSearchParams({ filter }).toString()}${selector}` : `/${selector}`;
      }
    },
    [smooth]
  );

  /* Opens the real product when one matches (kept from the previous hero) */
  const openProduct = useCallback(
    (s: Scene) => {
      const product = products?.find((p) => s.match.test(p.name));
      if (product) window.dispatchEvent(new CustomEvent('open-product', { detail: String(product.id) }));
    },
    [products]
  );
  const hasProduct = (s: Scene) => Boolean(products?.some((p) => s.match.test(p.name)));

  /* Swipe (touch and pen) and arrow keys */
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    paused.current = true;
    touch.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const t = touch.current;
    touch.current = null;
    window.setTimeout(() => (paused.current = false), 6000);
    if (!t || t.id !== e.pointerId) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) go(active + (dx < 0 ? 1 : -1), true);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') go(active + 1, true);
    else if (e.key === 'ArrowLeft') go(active - 1, true);
  };
  const onBlurCapture = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) paused.current = false;
  };

  const state = (i: number) => (i === active ? (ready ? 'on' : 'pre') : i === prev ? 'prev' : 'off');
  const labels = useMemo(() => SCENES.map((s) => s.theme), []);
  const stageTone = LOOK[SCENES[active].look];

  return (
    <section
      ref={rootRef}
      aria-roledescription="carousel"
      aria-label={`${SHOP.name} signature cakes`}
      className="hz"
      onKeyDown={onKeyDown}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onFocusCapture={() => (paused.current = true)}
      onBlurCapture={onBlurCapture}
    >
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />

      <h1 className="sr-only">
        {SHOP.name}: {SHOP.tagline}
      </h1>
      <p className="sr-only" aria-live={announce ? 'polite' : 'off'}>
        {`${active + 1} of ${n}: ${SCENES[active].theme}`}
      </p>

      <div
        ref={stageRef}
        className="hz-stage"
        style={css({ ...stageTone })}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (touch.current = null)}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        {SCENES.map((s, i) => {
          const load = i === 0 || loadRest || i === active;
          const useFallback = bad[s.id] && s.fallbackDesktop && s.fallbackMobile;
          const dSrc = useFallback ? (s.fallbackDesktop as string) : s.desktop;
          const mSrc = useFallback ? (s.fallbackMobile as string) : s.mobile;
          const dark = s.tone === 'dark';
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
              aria-label={`${i + 1} of ${n}: ${s.theme}`}
              style={css({ ...LOOK[s.look], '--pd': s.pd, '--pm': s.pm, '--bs': '120px' })}
            >
              {load && (
                <picture className="hz-plate">
                  <source media="(min-width: 768px)" srcSet={dSrc} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mSrc}
                    alt={`${s.name} cake`}
                    decoding="async"
                    loading={i === 0 ? 'eager' : 'lazy'}
                    {...({ fetchpriority: i === 0 ? 'high' : 'low' } as object)}
                    draggable={false}
                    onError={() => s.fallbackDesktop && setBad((b) => (b[s.id] ? b : { ...b, [s.id]: true }))}
                  />
                </picture>
              )}

              <div className="hz-fx" data-fx={s.fx} aria-hidden="true">
                {FX.map((f, k) => (
                  <i key={k} style={css({ '--x': f.x, '--s': f.s, '--t': f.t, '--dl': f.dl, '--dx': f.dx })} />
                ))}
              </div>

              <Badge dark={dark} />

              <div className="hz-copy">
                <div className="hz-r" style={css({ '--d': '.3s' })}>
                  <div className="hz-eyebrow">
                    <Orn tone={dark ? 'light' : 'gold'} />
                    <p>Signature Collection</p>
                  </div>
                </div>

                <div className="hz-h" role="heading" aria-level={2} aria-label="A Little Sweetness, A Lasting Impression.">
                  <span className="hz-line">
                    <Words text="A Little Sweetness," start={0} />
                  </span>
                  <span className="hz-line hz-gold">
                    <Words text="A Lasting Impression." start={3} />
                  </span>
                </div>

                <p className="hz-p hz-r" style={css({ '--d': '.95s' })}>
                  Discover thoughtfully crafted cakes and delicate patisserie creations for life’s sweetest moments.
                </p>

                <div className="hz-ctas hz-r" style={css({ '--d': '1.1s' })}>
                  <button
                    type="button"
                    className="hz-btn"
                    onClick={() => goTo('#shop', s.filter)}
                    onPointerMove={magnet}
                    onPointerLeave={unmagnet}
                  >
                    Explore the Collection
                    <i className="hz-arr" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="hz-ghost"
                    onClick={() => goTo('#story')}
                    onPointerMove={magnet}
                    onPointerLeave={unmagnet}
                  >
                    Discover Our Story
                  </button>
                </div>

                {hasProduct(s) && (
                  <button type="button" className="hz-feature hz-r" style={css({ '--d': '1.2s' })} onClick={() => openProduct(s)}>
                    View the {s.name}
                  </button>
                )}

                <div className="hz-trust hz-r" style={css({ '--d': '1.3s' })}>
                  <div>
                    <TrustIcon name="leaf" />
                    <span>
                      Handcrafted
                      <br />
                      with Love
                    </span>
                  </div>
                  <div>
                    <TrustIcon name="wheat" />
                    <span>
                      Premium
                      <br />
                      Ingredients
                    </span>
                  </div>
                  <div>
                    <TrustIcon name="cake" />
                    <span>
                      Made Fresh
                      <br />
                      to Order
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <button type="button" className="hz-arrow l" aria-label="Previous cake" onClick={() => go(active - 1, true)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </button>
        <button type="button" className="hz-arrow r" aria-label="Next cake" onClick={() => go(active + 1, true)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 5 7 7-7 7" />
          </svg>
        </button>

        <div className="hz-dots" role="group" aria-label="Choose a cake">
          {SCENES.map((s, i) => (
            <button key={s.id} type="button" className="hz-dot" aria-label={`Show ${labels[i]}`} aria-current={i === active} onClick={() => go(i, true)}>
              <i />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default ScrollHero;