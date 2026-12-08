'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger, registerGsapPlugins } from '@/lib/gsap';

type ScrollTarget = string | number | HTMLElement;
type ScrollOptions = { offset?: number; immediate?: boolean };

type SmoothScrollContextType = {
  lenis: RefObject<Lenis | null>;
  scrollTo: (target: ScrollTarget, options?: ScrollOptions) => void;
  stop: () => void;
  start: () => void;
  getVelocity: () => number;
};

const SmoothScrollContext = createContext<SmoothScrollContextType | null>(null);

export function useSmoothScroll(): SmoothScrollContextType | null {
  return useContext(SmoothScrollContext);
}

/** Header height (from the --header-height CSS variable) + 16px breathing room, as a negative offset. */
function anchorOffset(): number {
  const raw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height'));
  return -((Number.isFinite(raw) ? raw : 64) + 16);
}

/*
 * Frame loop: the GSAP ticker is the ONLY driver (autoRaf: false).
 * Lenis advances first inside the ticker, ScrollTrigger updates on every Lenis scroll.
 * Reduced motion: Lenis keeps running but scrolls instantly (respectReducedMotion is on by default).
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    registerGsapPlugins();
    // Stops layout jumps when the mobile address bar collapses/expands
    ScrollTrigger.config({ ignoreMobileResize: true });

    const lenis = new Lenis({
      autoRaf: false,
      duration: 1.2,
      smoothWheel: true,
      syncTouch: false, // touch keeps native scrolling
      stopInertiaOnNavigate: true, // internal link clicks stop the glide before the router scrolls
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const tickerFn = (time: number) => lenis.raf(time * 1000); // GSAP gives seconds, Lenis wants ms
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    // Pause smooth scrolling while something (sheet, drawer) locks the page with overflow:hidden on <html>
    const html = document.documentElement;
    const syncLock = () => {
      if (html.style.overflow === 'hidden') lenis.stop();
      else lenis.start();
    };
    const observer = new MutationObserver(syncLock);
    observer.observe(html, { attributes: true, attributeFilter: ['style'] });
    syncLock();

    // Back / forward: keep the position the browser restores, don't let a running glide drag it away
    const onPopState = () => (lenis as Lenis & { reset?: () => void }).reset?.();
    window.addEventListener('popstate', onPopState);

    // In-page links (#shop, #story ...) glide with the live header offset instead of jumping
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      const hash = link.getAttribute('href');
      if (!hash || hash.length < 2) return;
      let el: HTMLElement | null = null;
      try {
        el = document.querySelector<HTMLElement>(hash);
      } catch {
        return; // not a valid selector
      }
      if (!el) return;
      e.preventDefault();
      lenis.scrollTo(el, { offset: anchorOffset() });
      history.pushState(null, '', hash);
    };
    document.addEventListener('click', onClick);

    // Re-measure pinned / scrubbed sections once fonts and images have settled
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh).catch(() => {});
    if (document.readyState === 'complete') refresh();
    else window.addEventListener('load', refresh, { once: true });

    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('load', refresh);
      observer.disconnect();
      gsap.ticker.remove(tickerFn);
      gsap.ticker.lagSmoothing(500, 33); // GSAP default
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollTo = useCallback((target: ScrollTarget, options?: ScrollOptions) => {
    const offset = options?.offset ?? 0;
    const lenis = lenisRef.current;
    if (lenis) {
      lenis.scrollTo(target, { offset, immediate: options?.immediate });
      return;
    }
    // Native fallback (before Lenis mounts)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduce || options?.immediate ? 'auto' : 'smooth';
    if (typeof target === 'number') {
      window.scrollTo({ top: target + offset, behavior });
      return;
    }
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo({ top, behavior });
    }
  }, []);

  const stop = useCallback(() => lenisRef.current?.stop(), []);
  const start = useCallback(() => lenisRef.current?.start(), []);
  const getVelocity = useCallback(() => lenisRef.current?.velocity ?? 0, []);

  const value = useMemo(
    () => ({ lenis: lenisRef, scrollTo, stop, start, getVelocity }),
    [scrollTo, stop, start, getVelocity]
  );

  return <SmoothScrollContext.Provider value={value}>{children}</SmoothScrollContext.Provider>;
}