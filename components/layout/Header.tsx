'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/store/cart';
import { SHOP } from '@/lib/config';
import { BagIcon, MenuIcon } from '@/components/ui/icons';
import { BagDrawer } from './BagDrawer';
import { MobileMenu } from './MobileMenu';
import { useAnchorNav } from '@/hooks/useAnchorNav';
import { useMounted } from '@/hooks/useMounted';

const NAV = [
  { href: '/#shop', label: 'Shop' },
  { href: '/#gifts', label: 'Gift Boxes' },
  { href: '/#story', label: 'Our Story' },
  { href: '/#contact', label: 'Enquire' },
] as const;

const INITIALS = SHOP.name
  .split(' ')
  .map((w) => w[0])
  .join('')
  .slice(0, 2)
  .toUpperCase();

const STYLES = `
.hd{border-bottom:1px solid transparent;will-change:transform;transition:transform .5s cubic-bezier(.32,.72,0,1),background-color .4s ease,box-shadow .4s ease,border-color .4s ease}
.hd[data-scrolled="true"]{background:rgba(251,244,236,.97);border-bottom-color:var(--border);box-shadow:0 10px 26px -20px rgba(59,17,25,.4)}
.hd[data-hidden="true"]{transform:translate3d(0,-100%,0)}
.hd-link{position:relative;padding:6px 0;font-size:12.5px;font-weight:500;letter-spacing:.16em;text-transform:uppercase}
.hd-link::after{content:'';position:absolute;left:0;right:0;bottom:0;height:1px;background:var(--accent);transform:scaleX(0);transform-origin:right;transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.hd-icon{transition:transform .2s ease,background-color .3s ease}
.hd-icon:active{transform:scale(.9)}
@media (hover:hover) and (pointer:fine){
  .hd-link:hover::after{transform:scaleX(1);transform-origin:left}
  .hd-icon:hover{background:rgba(110,20,40,.08)}
}
@keyframes hdPop{0%{transform:scale(1.55)}100%{transform:scale(1)}}
.hd-badge{animation:hdPop .5s cubic-bezier(.34,1.56,.64,1)}
@media (prefers-reduced-motion:reduce){.hd,.hd-link::after,.hd-icon{transition:none}.hd-badge{animation:none}}
`;

export function Header() {
  const pathname = usePathname();
  const { onNav, toTop } = useAnchorNav();
  const mounted = useMounted();
  const rawCount = useCart((s) => s.count());
  const count = mounted ? rawCount : 0;

  const [bagOpen, setBagOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  // Close overlays when the route changes (client-side navigation keeps the header mounted)
  useEffect(() => {
    setBagOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  // Lets the sticky bag bar open the drawer
  useEffect(() => {
    const open = () => setBagOpen(true);
    window.addEventListener('open-bag', open);
    return () => window.removeEventListener('open-bag', open);
  }, []);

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
      if (!reduce) {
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

  return (
    <>
      <style>{STYLES}</style>
      <header
        ref={headerRef}
        data-scrolled="false"
        data-hidden="false"
        className="hd fixed left-0 top-0 z-50 w-full"
        style={{ height: 'var(--header-height)', color: 'var(--fg)' }}
      >
        {/* Phones: menu | centred logo | bag.  md and up: logo | nav | bag. */}
        <div className="mx-auto grid h-full max-w-content grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 md:grid-cols-[auto_1fr_auto] md:gap-8 md:px-8">
          <button
            type="button"
            className="hd-icon flex h-11 w-11 items-center justify-center justify-self-start rounded-full md:hidden"
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon />
          </button>

          <Link
            href="/"
            aria-label={`${SHOP.name}, home`}
            onClick={(e) => {
              if (pathname === '/' && !e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                toTop();
              }
            }}
            className="flex items-center gap-2.5 justify-self-center md:justify-self-start lg:gap-3"
          >
            <span
              aria-hidden="true"
              className="font-display text-[26px] font-medium leading-none max-[359px]:hidden md:hidden lg:block lg:text-[32px]"
              style={{ color: 'var(--accent-bright)' }}
            >
              {INITIALS}
            </span>
            <span
              aria-hidden="true"
              className="h-8 w-px max-[359px]:hidden md:hidden lg:block lg:h-9"
              style={{ background: 'var(--border-strong)' }}
            />
            <span className="flex flex-col items-start leading-none">
              <span className="whitespace-nowrap font-display text-[15px] uppercase tracking-[0.08em] md:text-[17px] lg:text-xl lg:tracking-[0.1em]">
                {SHOP.name}
              </span>
              <span
                className="mt-1.5 whitespace-nowrap text-[7.5px] uppercase tracking-[0.3em] max-[359px]:hidden md:hidden lg:block lg:text-[9px]"
                style={{ color: 'var(--fg-muted)' }}
              >
                Patisserie · {SHOP.city}
              </span>
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center justify-center gap-6 md:flex lg:gap-9">
            {NAV.map((l) => (
              <Link key={l.href} href={l.href} onClick={(e) => onNav(e, l.href)} className="hd-link">
                {l.label}
              </Link>
            ))}
          </nav>

          {/* ProductSheet's fly-to-bag animation finds this button by aria-label starting with "Bag". Keep it. */}
          <button
            type="button"
            className="hd-icon relative flex h-11 w-11 items-center justify-center justify-self-end rounded-full"
            aria-label={`Bag with ${count} items`}
            aria-haspopup="dialog"
            aria-expanded={bagOpen}
            onClick={() => setBagOpen(true)}
          >
            <BagIcon />
            {count > 0 && (
              <span
                key={count}
                className="hd-badge absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-medium tabular-nums text-white"
                style={{ background: 'var(--accent-deep)' }}
              >
                {count}
              </span>
            )}
          </button>
          <span className="sr-only" aria-live="polite">
            {count > 0 ? `${count} ${count === 1 ? 'item' : 'items'} in bag` : ''}
          </span>
        </div>

        <div
          ref={progressRef}
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-px origin-left"
          style={{ background: 'var(--gold-gradient)', transform: 'scaleX(0)' }}
        />
      </header>

      <BagDrawer open={bagOpen} onClose={() => setBagOpen(false)} />
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}