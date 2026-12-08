'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/store/cart';
import { SHOP } from '@/lib/config';
import { BagIcon } from '@/components/ui/icons';
import { BagDrawer } from './BagDrawer';
import { useAnchorNav } from '@/hooks/useAnchorNav';
import { useMounted } from '@/hooks/useMounted';

/* -------------------------------------------------------------------------- */
/*  CONFIG                                                                      */
/* -------------------------------------------------------------------------- */
type Tone = 'rose' | 'pistachio' | 'burgundy' | 'ivory';
type IconName = 'home' | 'bag' | 'gift' | 'heart' | 'mail' | 'search' | 'user' | 'chevron' | 'arrow';
type NavItem = { id: string; href: string; label: string; icon: IconName; menu?: boolean };

/* Hero slide order -> navbar look. Same order as the hero's SCENES. */
const TONE_BY_SCENE: Tone[] = ['pistachio', 'rose', 'burgundy', 'ivory'];

const ANNOUNCE = 'New Seasonal Collection — Handcrafted Cakes & Patisserie Creations';

const NAV: NavItem[] = [
  { id: '', href: '/', label: 'Home', icon: 'home' },
  { id: 'shop', href: '/#shop', label: 'Shop', icon: 'bag', menu: true },
  { id: 'gifts', href: '/#gifts', label: 'Gift Boxes', icon: 'gift' },
  { id: 'story', href: '/#story', label: 'Our Story', icon: 'heart' },
  { id: 'contact', href: '/#contact', label: 'Enquire', icon: 'mail' },
];

/* Same filter values the hero uses with the 'set-filter' event. Edit to match your categories. */
const SHOP_FILTERS = [
  { value: 'All', label: 'All Cakes' },
  { value: 'Birthday', label: 'Birthday' },
  { value: 'Chocolate', label: 'Chocolate' },
  { value: 'Fruit & Cream', label: 'Fruit & Cream' },
];

/* Search and account have no feature in the project yet, so they stay off (no dead buttons).
   Turn on once something listens for 'open-search' / 'open-account'. */
const SHOW_SEARCH = false;
const SHOW_ACCOUNT = false;

const INITIALS = SHOP.name
  .split(' ')
  .map((w) => w[0])
  .join('')
  .slice(0, 2)
  .toUpperCase();

/* -------------------------------------------------------------------------- */
/*  STYLES                                                                      */
/* -------------------------------------------------------------------------- */
const STYLES = `
:root{--header-height:64px}
@media (min-width:768px){:root{--header-height:104px}}
@media (min-width:1024px){:root{--header-height:112px}}

.hd{
  --ink:#4b1121;--ink-soft:#7a5a4e;--gold:#b08a4a;--wm:#5a1522;--mono:#b8893a;--focus:#6a0f26;
  --solid:rgba(252,246,238,.97);--bd:rgba(176,138,74,.45);--panel:rgba(250,242,230,.97);--hover:rgba(110,20,40,.08);
  --cta-bg:linear-gradient(180deg,#7d1632,#4a0a1c);--cta-fg:#fbf1e6;--cta-bd:rgba(201,164,92,.75);
  --m-hl:linear-gradient(90deg,#7d1632,#a8465c);--m-hl-fg:#fff;
  --badge-bg:#6b1a2c;--badge-fg:#fff;--ab:#650d24;--ab-fg:#f6e3c4;
  color:var(--ink);will-change:transform;
  transition:transform .5s cubic-bezier(.32,.72,0,1);
}
.hd[data-tone="rose"]{--solid:rgba(255,247,242,.97);--panel:rgba(255,246,240,.97);--m-hl:linear-gradient(90deg,#6a1228,#b0546a)}
.hd[data-tone="pistachio"]{--solid:rgba(248,246,226,.97);--panel:rgba(246,246,226,.97);--m-hl:linear-gradient(90deg,#7d8a45,#5a6a2e)}
.hd[data-tone="burgundy"]{
  --ink:#f6e6d0;--ink-soft:#d9bfa0;--gold:#d9b270;--wm:#f3dca8;--mono:#e6c27d;--focus:#f3dca8;
  --solid:rgba(64,8,22,.97);--bd:rgba(230,194,125,.55);--panel:rgba(72,10,26,.97);
  --cta-bg:linear-gradient(180deg,#fbe8b8,#e8c985);--cta-fg:#5a0f22;--cta-bd:transparent;
  --m-hl:linear-gradient(90deg,rgba(150,30,50,.8),rgba(110,16,36,.65));--m-hl-fg:#fbe8b8;
  --badge-bg:#e6c27d;--badge-fg:#4a0a1c;--hover:rgba(246,230,208,.1);--ab:#3a0711;
}
.hd :focus-visible{outline:2px solid var(--focus);outline-offset:3px}

/* ---- announcement bar (tablet and up) ---- */
.hd-announce{display:none;align-items:center;justify-content:center;gap:12px;height:36px;overflow:hidden;
  background:var(--ab);color:var(--ab-fg);transition:height .45s ease,opacity .35s ease}
.hd-announce p{margin:0;white-space:nowrap;font-family:var(--font-body-serif),Georgia,serif;font-style:italic;font-size:14px;letter-spacing:.01em}
.hd-announce img{display:block;width:14px;height:14px;object-fit:contain;flex:none}
.hd-announce i{display:block;width:clamp(30px,6vw,90px);height:1px;background:linear-gradient(90deg,transparent,#d9b270)}
.hd-announce i.r{background:linear-gradient(270deg,transparent,#d9b270)}
.hd[data-scrolled="true"] .hd-announce{height:0;opacity:0}

/* ---- bar ---- */
.hd-bar{position:relative;display:grid;grid-template-columns:44px 1fr 44px;align-items:center;gap:8px;height:64px;padding:0 10px;
  background:transparent;transition:background-color .4s ease,box-shadow .4s ease,height .4s ease}
.hd[data-scrolled="true"] .hd-bar{background:var(--solid);box-shadow:0 14px 28px -22px rgba(59,17,25,.5)}

/* curved gold border that draws itself, with a light glint travelling along it */
.hd-curve{position:absolute;left:0;bottom:-7px;width:100%;height:9px;overflow:visible;pointer-events:none}
.hd-curve path{fill:none;stroke-linecap:round;vector-effect:non-scaling-stroke}
.hd-curve .base{stroke:var(--gold);stroke-width:1;stroke-dasharray:1;stroke-dashoffset:1;opacity:.85;animation:hdDraw 1.6s cubic-bezier(.4,0,.2,1) .25s forwards}
.hd-curve .glint{stroke:#fff3cf;stroke-width:1.6;stroke-dasharray:.06 1;stroke-dashoffset:.06;opacity:0;animation:hdGlint 8s ease-in-out 2.4s infinite}
@keyframes hdDraw{to{stroke-dashoffset:0}}
@keyframes hdGlint{0%{stroke-dashoffset:.06;opacity:0}6%{opacity:.9}40%{stroke-dashoffset:-1;opacity:.9}46%,100%{stroke-dashoffset:-1;opacity:0}}

/* ---- logo ---- */
.hd-logo{display:flex;align-items:center;gap:9px;justify-self:center;min-width:0}
.hd-mark{display:flex;flex-direction:column;align-items:center;gap:1px;flex:none}
.hd-mark b{font-family:var(--font-display),Georgia,serif;font-weight:500;font-size:26px;line-height:1;color:var(--mono);transition:color .4s ease}
.hd-crown{display:block;width:14px;height:auto;color:var(--gold)}
.hd-div{display:block;width:1px;height:34px;background:var(--gold);opacity:.7;flex:none}
.hd-word{display:flex;flex-direction:column;align-items:flex-start;line-height:1;min-width:0}
.hd-word strong{font-family:var(--font-display),Georgia,serif;font-weight:500;font-size:clamp(13px,3.9vw,16px);letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;color:var(--wm);transition:color .4s ease}
.hd-word small{display:block;margin-top:5px;font-size:7.5px;letter-spacing:.3em;text-transform:uppercase;white-space:nowrap;color:var(--ink-soft)}
@media (max-width:359px){.hd-mark,.hd-div{display:none}}

/* ---- nav (desktop) ---- */
.hd-nav{display:none;position:relative;align-items:center;justify-content:center;gap:4px}
.hd-item{position:relative;display:inline-flex;align-items:center}
.hd-link{display:inline-flex;align-items:center;padding:12px 14px;white-space:nowrap;
  font-family:var(--font-body-serif),Georgia,serif;font-size:15.5px;font-weight:500;color:var(--ink);transition:color .3s ease,opacity .2s ease}
.hd-link:active{opacity:.65}
.hd-item[data-active="true"] .hd-link{color:var(--wm)}
.hd-chev-btn{display:inline-flex;align-items:center;justify-content:center;margin-left:-12px;padding:12px 8px 12px 0;color:var(--ink)}
.hd-chev{display:block;width:14px;height:14px;transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.hd-item[data-open="true"] .hd-chev{transform:rotate(180deg)}

/* curved underline: one element that glides between items */
.hd-ind{position:absolute;left:0;bottom:4px;height:8px;width:var(--iw,0px);opacity:var(--io,0);color:var(--gold);
  transform:translate3d(var(--ix,0px),0,0);pointer-events:none}
.hd-nav[data-ready="true"] .hd-ind{transition:transform .6s cubic-bezier(.2,.8,.2,1),width .6s cubic-bezier(.2,.8,.2,1),opacity .3s ease}
.hd-ind svg{display:block;width:100%;height:100%;overflow:visible}
.hd-ind path{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;vector-effect:non-scaling-stroke}

/* subtle champagne glow that trails the cursor */
.hd-glow{position:absolute;top:50%;left:0;width:150px;height:46px;margin:-23px 0 0 -75px;border-radius:50%;pointer-events:none;
  background:radial-gradient(closest-side,rgba(201,164,92,.32),transparent);filter:blur(6px);opacity:0;
  transform:translate3d(var(--gx,0px),0,0);transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .4s ease}
.hd-nav[data-hover="true"] .hd-glow{opacity:1}

/* ---- shop dropdown ---- */
.hd-menu{position:absolute;top:calc(100% + 8px);left:50%;z-index:2;min-width:210px;padding:8px;border-radius:16px;
  background:var(--panel);border:1px solid var(--bd);box-shadow:0 22px 40px -22px rgba(59,17,25,.55);
  opacity:0;visibility:hidden;transform:translate(-50%,6px);
  transition:opacity .25s ease,transform .3s cubic-bezier(.2,.8,.2,1),visibility 0s linear .25s}
.hd-item[data-open="true"] .hd-menu{opacity:1;visibility:visible;transform:translate(-50%,0);transition-delay:0s}
.hd-menu a{display:block;padding:10px 14px;border-radius:10px;color:var(--ink);white-space:nowrap;
  font-family:var(--font-body-serif),Georgia,serif;font-size:15px;transition:background-color .25s ease}
.hd-menu a:hover{background:var(--hover)}

/* ---- actions ---- */
.hd-actions{display:flex;align-items:center;gap:2px;justify-self:end}
.hd-icon{position:relative;display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:999px;color:var(--ink);
  transition:transform .2s ease,background-color .3s ease,color .3s ease}
.hd-icon:active{transform:scale(.9)}
.hd-xl{display:none}
.hd-badge{position:absolute;top:2px;right:0;display:flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 4px;
  border-radius:999px;background:var(--badge-bg);color:var(--badge-fg);font-size:10px;font-weight:600;font-variant-numeric:tabular-nums;
  animation:hdPop .5s cubic-bezier(.34,1.56,.64,1)}
@keyframes hdPop{0%{transform:scale(1.55)}100%{transform:scale(1)}}
.hd-cta{position:relative;overflow:hidden;display:none;align-items:center;gap:12px;margin-left:12px;height:48px;padding:0 24px;border-radius:999px;white-space:nowrap;
  background:var(--cta-bg);color:var(--cta-fg);border:1px solid var(--cta-bd);
  font-family:var(--font-body-serif),Georgia,serif;font-size:16px;font-weight:500;
  box-shadow:0 14px 26px -16px rgba(40,6,16,.7),inset 0 1px 0 rgba(255,255,255,.14);
  transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s ease}
.hd-cta svg{transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.hd-cta:active{transform:scale(.98)}

/* ---- hamburger ---- */
.hd-burger{position:relative;justify-self:start;width:44px;height:44px;border-radius:999px;color:var(--ink);transition:transform .2s ease,background-color .3s ease}
.hd-burger:active{transform:scale(.92)}
.hd-burger i{position:absolute;left:11px;right:11px;height:1.5px;border-radius:2px;background:currentColor;
  transition:transform .4s cubic-bezier(.2,.8,.2,1),opacity .2s ease}
.hd-burger i:nth-child(1){top:15px}.hd-burger i:nth-child(2){top:21px}.hd-burger i:nth-child(3){top:27px}
.hd-burger[aria-expanded="true"] i:nth-child(1){transform:translateY(6px) rotate(45deg)}
.hd-burger[aria-expanded="true"] i:nth-child(2){opacity:0}
.hd-burger[aria-expanded="true"] i:nth-child(3){transform:translateY(-6px) rotate(-45deg)}

/* ---- mobile menu card: curved reveal from the hamburger ---- */
.hd-panel{position:absolute;top:calc(100% + 10px);left:12px;width:min(300px,calc(100% - 24px));padding:12px 10px 10px;border-radius:22px;
  background:var(--panel);border:1px solid var(--bd);box-shadow:0 26px 46px -22px rgba(59,17,25,.6);
  clip-path:circle(0px at 32px -8px);visibility:hidden;
  transition:clip-path .65s cubic-bezier(.2,.8,.2,1),visibility 0s linear .65s}
.hd-panel[data-open="true"]{clip-path:circle(150% at 32px -8px);visibility:visible;transition-delay:0s}
.hd-panel>a{opacity:0;transform:translate3d(0,6px,0);transition:opacity .3s ease,transform .4s cubic-bezier(.2,.8,.2,1),background-color .3s ease}
.hd-panel[data-open="true"]>a{opacity:1;transform:none}
.hd-panel[data-open="true"]>a:nth-child(1){transition-delay:.12s}
.hd-panel[data-open="true"]>a:nth-child(2){transition-delay:.17s}
.hd-panel[data-open="true"]>a:nth-child(3){transition-delay:.22s}
.hd-panel[data-open="true"]>a:nth-child(4){transition-delay:.27s}
.hd-panel[data-open="true"]>a:nth-child(5){transition-delay:.32s}
.hd-panel[data-open="true"]>a:nth-child(6){transition-delay:.38s}
.hd-plink{display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:999px;color:var(--ink);font-family:var(--font-body-serif),Georgia,serif;font-size:16px}
.hd-plink[aria-current]{background:var(--m-hl);color:var(--m-hl-fg)}
.hd-pcta{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:8px;height:48px;border-radius:999px;
  background:var(--cta-bg);color:var(--cta-fg);border:1px solid var(--cta-bd);font-family:var(--font-body-serif),Georgia,serif;font-size:16px;font-weight:500}

/* ---- scroll progress ---- */
.hd-progress{position:absolute;left:0;right:0;bottom:-1px;height:1px;transform-origin:left;transform:scaleX(0);opacity:0;
  background:linear-gradient(90deg,#b79a63,#e6c27d);transition:opacity .4s ease}
.hd[data-scrolled="true"] .hd-progress{opacity:1}

/* ---- tablet ---- */
@media (min-width:768px){
  .hd-announce{display:flex}
  .hd-bar{grid-template-columns:auto 1fr auto;gap:20px;height:68px;padding:0 clamp(20px,3vw,48px);background:var(--solid)}
  .hd-logo{justify-self:start}
  .hd-nav{display:flex}
  .hd-burger,.hd-panel{display:none}
  .hd-mark b{font-size:30px}
  .hd-word strong{font-size:17px}
}
@media (min-width:1024px){
  .hd-bar{height:76px}
  .hd[data-scrolled="true"] .hd-bar{height:64px}
  .hd-word strong{font-size:20px}
  .hd-word small{font-size:9px}
  .hd-mark b{font-size:34px}
  .hd-nav{gap:10px}
}
@media (min-width:1200px){.hd-xl{display:flex}.hd-cta{display:inline-flex}}

@media (hover:hover) and (pointer:fine){
  .hd-link:hover{color:var(--wm)}
  .hd-icon:hover,.hd-burger:hover{background:var(--hover)}
  .hd-cta:hover,.hd-pcta:hover{transform:translateY(-2px);box-shadow:0 18px 30px -16px rgba(40,6,16,.8),inset 0 1px 0 rgba(255,255,255,.14)}
  .hd-cta:hover svg{transform:translateX(4px)}
  .hd-plink:hover:not([aria-current]){background:var(--hover)}
}

@media (prefers-reduced-motion:reduce){
  .hd,.hd *,.hd *::before,.hd *::after{transition:none!important;animation:none!important}
  .hd-curve .base{stroke-dashoffset:0}
  .hd-glow{display:none}
  .hd-panel>a{opacity:1;transform:none}
}
`;

/* -------------------------------------------------------------------------- */
/*  Small inline icons                                                          */
/* -------------------------------------------------------------------------- */
function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    className,
  };
  switch (name) {
    case 'home':
      return (
        <svg {...common}>
          <path d="M3 11.5 12 4l9 7.5" />
          <path d="M5.5 10v9.5h13V10" />
          <path d="M10 19.5v-5h4v5" />
        </svg>
      );
    case 'bag':
      return (
        <svg {...common}>
          <path d="M5 8h14l-1 12H6L5 8Z" />
          <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
        </svg>
      );
    case 'gift':
      return (
        <svg {...common}>
          <rect x="3.5" y="8" width="17" height="4" rx=".8" />
          <path d="M5 12v8h14v-8M12 8v12" />
          <path d="M12 8c-1.5-3.5-5-3.5-5-1.5S10.5 8 12 8Zm0 0c1.5-3.5 5-3.5 5-1.5S13.5 8 12 8Z" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...common}>
          <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />
        </svg>
      );
    case 'mail':
      return (
        <svg {...common}>
          <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />
          <path d="m4 7 8 6 8-6" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
      );
    case 'user':
      return (
        <svg {...common}>
          <circle cx="12" cy="8.5" r="3.8" />
          <path d="M4.5 20c.8-4 4-6 7.5-6s6.7 2 7.5 6" />
        </svg>
      );
    case 'chevron':
      return (
        <svg {...common}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case 'arrow':
      return (
        <svg {...common}>
          <path d="M4 12h15M13 6l6 6-6 6" />
        </svg>
      );
  }
}

function Crown({ className }: { className?: string }) {
  return (
    <svg className={`hd-crown ${className ?? ''}`} viewBox="0 0 28 17" fill="currentColor" aria-hidden="true">
      <path d="M2.5 14 1 4.5l6 4.2L14 1.8l7 6.9 6-4.2L25.5 14Z" />
      <rect x="2.5" y="15" width="23" height="1.4" rx=".7" />
      <circle cx="1.4" cy="3.8" r="1.3" />
      <circle cx="14" cy="1.5" r="1.4" />
      <circle cx="26.6" cy="3.8" r="1.3" />
    </svg>
  );
}

/* Which look to use: read from the hero's active slide (falls back to the hero's light/dark tone). */
function readTone(): Tone {
  const root = document.querySelector('.hz');
  if (root) {
    const scenes = root.querySelectorAll('.hz-scene');
    for (let i = 0; i < scenes.length; i++) {
      if (scenes[i].getAttribute('data-state') === 'on') return TONE_BY_SCENE[i] ?? 'ivory';
    }
    if (scenes.length) return TONE_BY_SCENE[0];
  }
  return document.documentElement.dataset.heroTone === 'dark' ? 'burgundy' : 'ivory';
}

/* -------------------------------------------------------------------------- */
export function Header() {
  const pathname = usePathname();
  const { onNav, toTop } = useAnchorNav();
  const mounted = useMounted();
  const rawCount = useCart((s) => s.count());
  const count = mounted ? rawCount : 0;

  const [bagOpen, setBagOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [tone, setTone] = useState<Tone>('ivory');
  const [section, setSection] = useState('');

  const headerRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lockRef = useRef(false);
  const hoverTimer = useRef(0);

  lockRef.current = menuOpen || shopOpen;

  const activeId: string | null = pathname === '/' ? section : null;

  // Close overlays when the route changes (client-side navigation keeps the header mounted)
  useEffect(() => {
    setBagOpen(false);
    setMenuOpen(false);
    setShopOpen(false);
  }, [pathname]);

  // Lets the sticky bag bar open the drawer
  useEffect(() => {
    const open = () => setBagOpen(true);
    window.addEventListener('open-bag', open);
    return () => window.removeEventListener('open-bag', open);
  }, []);

  // Follow the hero's active slide so the navbar takes that slide's look
  useEffect(() => {
    let mo: MutationObserver | null = null;
    let raf = 0;
    let tries = 0;
    const apply = () => setTone(readTone());
    const attach = () => {
      const root = document.querySelector('.hz');
      if (!root) {
        if (tries++ < 30) raf = requestAnimationFrame(attach);
        else apply();
        return;
      }
      apply();
      mo = new MutationObserver(apply);
      mo.observe(root, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
    };
    attach();
    return () => {
      cancelAnimationFrame(raf);
      mo?.disconnect();
    };
  }, [pathname]);

  // Which section is on screen (Home when none)
  useEffect(() => {
    if (pathname !== '/') {
      setSection('');
      return;
    }
    const ids = NAV.map((l) => l.id).filter(Boolean);
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        setSection(ids.find((id) => seen.get(id)) ?? '');
      },
      { rootMargin: '-40% 0px -55% 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  /* The curved underline: positions one element under a nav item (set as CSS variables, no re-render) */
  const place = useCallback((id: string | null) => {
    const nav = navRef.current;
    if (!nav) return;
    const item = id === null ? null : itemRefs.current[id];
    const link = item?.querySelector<HTMLElement>('a');
    if (!item || !link || !link.offsetWidth) {
      nav.style.setProperty('--io', '0');
      return;
    }
    nav.style.setProperty('--ix', `${item.offsetLeft + link.offsetLeft + 14}px`);
    nav.style.setProperty('--iw', `${Math.max(0, link.offsetWidth - 28)}px`);
    nav.style.setProperty('--io', '1');
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    place(activeId);
    const ready = requestAnimationFrame(() => {
      nav.dataset.ready = 'true';
    });
    const ro = new ResizeObserver(() => place(activeId));
    ro.observe(nav);
    document.fonts?.ready.then(() => place(activeId));
    return () => {
      cancelAnimationFrame(ready);
      ro.disconnect();
    };
  }, [activeId, place]);

  const onNavMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const nav = navRef.current;
    if (!nav) return;
    nav.style.setProperty('--gx', `${e.clientX - nav.getBoundingClientRect().left}px`);
    nav.dataset.hover = 'true';
  };
  const onNavLeave = () => {
    if (navRef.current) navRef.current.dataset.hover = 'false';
    place(activeId);
  };

  // Outside click and Escape close the menu card and the shop dropdown
  useEffect(() => {
    if (!menuOpen && !shopOpen) return;
    const onDown = (e: Event) => {
      if (!headerRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
        setShopOpen(false);
      }
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (menuOpen) burgerRef.current?.focus();
      setMenuOpen(false);
      setShopOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, shopOpen]);

  // Move focus into the menu card when it opens
  useEffect(() => {
    if (!menuOpen) return;
    const id = requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>('a')?.focus());
    return () => cancelAnimationFrame(id);
  }, [menuOpen]);

  // Scrolled state, hide-on-scroll-down, progress line. One rAF-throttled passive listener.
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let lastY = Math.max(0, window.scrollY);
    let hidden = false;
    let scrolled = false;

    const show = () => {
      if (!hidden) return;
      hidden = false;
      header.dataset.hidden = 'false';
      document.documentElement.dataset.header = 'shown';
    };

    const update = () => {
      raf = 0;
      const y = Math.max(0, window.scrollY);

      const nextScrolled = y > 16;
      if (nextScrolled !== scrolled) {
        scrolled = nextScrolled;
        header.dataset.scrolled = String(scrolled);
      }

      const dy = y - lastY;
      if (!reduce && !lockRef.current) {
        if (dy > 6 && y > 240 && !hidden) {
          hidden = true;
          header.dataset.hidden = 'true';
          document.documentElement.dataset.header = 'hidden';
        } else if (dy < -6 || y < 240) {
          show();
        }
      }
      if (Math.abs(dy) > 6) lastY = y;

      const bar = progressRef.current;
      if (bar) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      }
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    header.addEventListener('focusin', show); // keyboard users never lose the header
    return () => {
      delete document.documentElement.dataset.header;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      header.removeEventListener('focusin', show);
    };
  }, []);

  const itemWord = count === 1 ? 'item' : 'items';
  const isActive = (id: string) => pathname === '/' && id === section;

  const onLink = (e: MouseEvent<HTMLAnchorElement>, l: NavItem) => {
    setMenuOpen(false);
    setShopOpen(false);
    if (l.id === '') {
      if (pathname === '/' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        toTop();
      }
      return;
    }
    onNav(e, l.href);
  };

  const pickFilter = (e: MouseEvent<HTMLAnchorElement>, value: string) => {
    setShopOpen(false);
    setMenuOpen(false);
    if (pathname === '/') {
      onNav(e, '/#shop');
      window.dispatchEvent(new CustomEvent('set-filter', { detail: value }));
    }
  };

  const orderNow = (e: MouseEvent<HTMLAnchorElement>) => {
    setMenuOpen(false);
    onNav(e, '/#shop');
  };

  return (
    <>
      <style>{STYLES}</style>
      <header
        ref={headerRef}
        data-tone={tone}
        data-scrolled="false"
        data-hidden="false"
        className="hd fixed inset-x-0 top-0 z-50"
      >
        <style>{`.hd[data-hidden="true"]{transform:translate3d(0,-100%,0)}`}</style>

        {/* Announcement bar (tablet and up) */}
        <div className="hd-announce">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <i aria-hidden="true" />
          <img src="/images/hero/fleur-gold.png" alt="" aria-hidden="true" draggable={false} />
          <p>{ANNOUNCE}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/hero/fleur-gold.png" alt="" aria-hidden="true" draggable={false} />
          <i className="r" aria-hidden="true" />
        </div>

        <div className="hd-bar">
          {/* Phones: menu | logo | bag.  md and up: logo | nav | actions. */}
          <button
            ref={burgerRef}
            type="button"
            className="hd-burger"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="hd-mobile-nav"
            onClick={() => {
              setShopOpen(false);
              setMenuOpen((v) => !v);
            }}
          >
            <i />
            <i />
            <i />
          </button>

          <Link
            href="/"
            aria-label={`${SHOP.name}, home`}
            onClick={(e) => {
              setMenuOpen(false);
              if (pathname === '/' && !e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                toTop();
              }
            }}
            className="hd-logo"
          >
            <span className="hd-mark" aria-hidden="true">
              <Crown />
              <b>{INITIALS}</b>
            </span>
            <span className="hd-div" aria-hidden="true" />
            <span className="hd-word">
              <strong>{SHOP.name}</strong>
              <small>Patisserie · {SHOP.city}</small>
            </span>
          </Link>

          <nav
            ref={navRef}
            aria-label="Primary"
            className="hd-nav"
            data-hover="false"
            onPointerMove={onNavMove}
            onPointerLeave={onNavLeave}
          >
            <span className="hd-glow" aria-hidden="true" />
            {NAV.map((l) => {
              const active = isActive(l.id);
              const setRef = (el: HTMLDivElement | null) => {
                itemRefs.current[l.id] = el;
              };
              const enter = (e: PointerEvent<HTMLElement>) => {
                if (e.pointerType === 'mouse') place(l.id);
              };
              if (!l.menu) {
                return (
                  <div key={l.href} ref={setRef} className="hd-item" data-active={active} onPointerEnter={enter}>
                    <Link
                      href={l.href}
                      onClick={(e) => onLink(e, l)}
                      className="hd-link"
                      aria-current={active ? (l.id === '' ? 'page' : 'location') : undefined}
                    >
                      {l.label}
                    </Link>
                  </div>
                );
              }
              return (
                <div
                  key={l.href}
                  ref={setRef}
                  className="hd-item"
                  data-active={active}
                  data-open={shopOpen}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== 'mouse') return;
                    window.clearTimeout(hoverTimer.current);
                    place(l.id);
                    setShopOpen(true);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== 'mouse') return;
                    hoverTimer.current = window.setTimeout(() => setShopOpen(false), 140);
                  }}
                >
                  <Link
                    href={l.href}
                    onClick={(e) => onLink(e, l)}
                    className="hd-link"
                    aria-current={active ? 'location' : undefined}
                  >
                    {l.label}
                  </Link>
                  <button
                    type="button"
                    className="hd-chev-btn"
                    aria-label="Shop categories"
                    aria-expanded={shopOpen}
                    aria-controls="hd-shop-menu"
                    onClick={() => setShopOpen((v) => !v)}
                  >
                    <Icon name="chevron" size={14} className="hd-chev" />
                  </button>
                  <div id="hd-shop-menu" className="hd-menu">
                    {SHOP_FILTERS.map((f) => (
                      <Link
                        key={f.value}
                        href={`/?filter=${encodeURIComponent(f.value)}#shop`}
                        onClick={(e) => pickFilter(e, f.value)}
                      >
                        {f.label}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
            <span className="hd-ind" aria-hidden="true">
              <svg viewBox="0 0 100 8" preserveAspectRatio="none">
                <path d="M1 6.5 Q50 -2.5 99 6.5" />
              </svg>
            </span>
          </nav>

          <div className="hd-actions">
            {SHOW_SEARCH && (
              <button
                type="button"
                className="hd-icon hd-xl"
                aria-label="Search"
                onClick={() => window.dispatchEvent(new CustomEvent('open-search'))}
              >
                <Icon name="search" size={21} />
              </button>
            )}
            {SHOW_ACCOUNT && (
              <button
                type="button"
                className="hd-icon hd-xl"
                aria-label="Account"
                onClick={() => window.dispatchEvent(new CustomEvent('open-account'))}
              >
                <Icon name="user" size={21} />
              </button>
            )}

            {/* ProductSheet's fly-to-bag animation finds this button by aria-label starting with "Bag". Keep it. */}
            <button
              type="button"
              className="hd-icon"
              aria-label={`Bag with ${count} ${itemWord}`}
              aria-haspopup="dialog"
              aria-expanded={bagOpen}
              onClick={() => setBagOpen(true)}
            >
              <BagIcon />
              <span key={count} className="hd-badge" aria-hidden="true">
                {count}
              </span>
            </button>
            <span className="sr-only" aria-live="polite">
              {count > 0 ? `${count} ${itemWord} in bag` : ''}
            </span>

            <Link href="/#shop" onClick={orderNow} className="hd-cta">
              Order Now
              <Icon name="arrow" size={20} />
            </Link>
          </div>

          {/* Gold curve under the bar: draws itself, with a glint travelling along it */}
          <svg className="hd-curve" viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true">
            <path className="base" pathLength={1} d="M0 2 C 22 8, 70 -4, 100 3" />
            <path className="glint" pathLength={1} d="M0 2 C 22 8, 70 -4, 100 3" />
          </svg>
          <div ref={progressRef} aria-hidden="true" className="hd-progress" />
        </div>

        {/* Phones: floating menu card */}
        <nav ref={panelRef} id="hd-mobile-nav" aria-label="Mobile" className="hd-panel" data-open={menuOpen}>
          {NAV.map((l) => {
            const active = isActive(l.id);
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={(e) => onLink(e, l)}
                className="hd-plink"
                aria-current={active ? (l.id === '' ? 'page' : 'location') : undefined}
              >
                <Icon name={l.icon} size={18} />
                {l.label}
              </Link>
            );
          })}
          <Link href="/#shop" onClick={orderNow} className="hd-pcta">
            Order Now
            <Icon name="arrow" size={18} />
          </Link>
        </nav>
      </header>

      <BagDrawer open={bagOpen} onClose={() => setBagOpen(false)} />
    </>
  );
}