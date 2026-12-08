'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { gsap, registerGsapPlugins } from '@/lib/gsap';

type Direction = 'up' | 'left' | 'circle';

type MaskRevealProps = {
  children: ReactNode;
  direction?: Direction;
  className?: string;
  /** Subtle scroll parallax on the inner media while in view (desktop only) */
  parallax?: boolean;
};

const FROM: Record<Direction, string> = {
  up: 'inset(100% 0% 0% 0%)',
  left: 'inset(0% 100% 0% 0%)',
  circle: 'circle(0% at 50% 60%)',
};
const TO: Record<Direction, string> = {
  up: 'inset(0% 0% 0% 0%)',
  left: 'inset(0% 0% 0% 0%)',
  circle: 'circle(75% at 50% 60%)',
};

/** Wrap an image (or a Next <Image fill> container). The frame reveals once; the media settles from a slight zoom. */
export function MaskReveal({ children, direction = 'up', className, parallax = false }: MaskRevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    registerGsapPlugins();
    const media = el.firstElementChild as HTMLElement | null;
    const mm = gsap.matchMedia(el);
    mm.add(
      { motion: '(prefers-reduced-motion: no-preference)', desktop: '(min-width: 768px)' },
      (ctx) => {
        const { motion, desktop } = ctx.conditions as { motion: boolean; desktop: boolean };
        if (!motion) return;
        gsap
          .timeline({ scrollTrigger: { trigger: el, start: 'top 85%', once: true } })
          .fromTo(el, { clipPath: FROM[direction] }, { clipPath: TO[direction], duration: 1.4, ease: 'expo.inOut' }, 0)
          .from(media, { scale: 1.18, duration: 1.8, ease: 'expo.out' }, 0);

        if (parallax && desktop && media) {
          gsap.fromTo(
            media,
            { yPercent: -5 },
            {
              yPercent: 5,
              ease: 'none',
              scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
            }
          );
        }
      }
    );
    return () => mm.revert();
  }, [direction, parallax]);

  return (
    <div ref={ref} className={className} style={{ position: 'relative', overflow: 'hidden' }}>
      {children}
    </div>
  );
}