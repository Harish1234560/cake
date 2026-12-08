'use client';

import { useEffect, useRef } from 'react';
import type { CSSProperties, ElementType } from 'react';
import { gsap, registerGsapPlugins } from '@/lib/gsap';

type Variant = 'display' | 'title' | 'label';

type TextRevealProps = {
  text: string;
  /** Optional italic gold words appended after `text`, e.g. text="Our Signature" accent="Collections" */
  accent?: string;
  as?: ElementType;
  variant?: Variant;
  className?: string;
  style?: CSSProperties;
  /** ScrollTrigger start, default 'top 85%' */
  start?: string;
  delay?: number;
};

const MASK: CSSProperties = {
  display: 'inline-block',
  overflow: 'hidden',
  verticalAlign: 'top',
  padding: '0 .06em .16em 0',
  marginBottom: '-.16em',
};

export function TextReveal({
  text,
  accent,
  as: Tag = 'h2',
  variant = 'title',
  className,
  style,
  start = 'top 85%',
  delay = 0,
}: TextRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const full = accent ? `${text} ${accent}` : text;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    registerGsapPlugins();
    const mm = gsap.matchMedia(el);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const trigger = { trigger: el, start, once: true };
      if (variant === 'label') {
        gsap.from(el.querySelectorAll('[data-ch]'), {
          opacity: 0,
          duration: 0.6,
          stagger: 0.025,
          delay,
          ease: 'power2.out',
          scrollTrigger: trigger,
        });
        gsap.from(el.querySelector('[data-track]'), {
          letterSpacing: '0.5em',
          duration: 1.2,
          delay,
          ease: 'expo.out',
          scrollTrigger: trigger,
        });
        return;
      }
      const display = variant === 'display';
      gsap.from(el.querySelectorAll('[data-w]'), {
        yPercent: display ? 115 : 70,
        opacity: display ? 1 : 0,
        rotate: display ? 2 : 0,
        duration: display ? 1.25 : 0.9,
        stagger: display ? 0.08 : 0.045,
        delay,
        ease: 'expo.out',
        scrollTrigger: trigger,
      });
    });
    return () => mm.revert();
  }, [variant, start, delay]);

  if (variant === 'label') {
    return (
      <Tag ref={ref} className={className} style={style}>
        <span className="sr-only">{full}</span>
        <span aria-hidden="true" data-track style={{ display: 'inline-block' }}>
          {Array.from(full).map((ch, i) => (
            <span key={i} data-ch style={{ display: 'inline-block', whiteSpace: 'pre' }}>
              {ch}
            </span>
          ))}
        </span>
      </Tag>
    );
  }

  const words = (s: string, accentWords: boolean) =>
    s.split(' ').map((w, i) => (
      <span key={`${w}-${i}`}>
        <span style={MASK}>
          <span data-w className={accentWords ? 'tr-accent' : undefined} style={{ display: 'inline-block' }}>
            {w}
          </span>
        </span>{' '}
      </span>
    ));

  return (
    <Tag ref={ref} className={className} style={style}>
      <span className="sr-only">{full}</span>
      <span aria-hidden="true">
        {words(text, false)}
        {accent && words(accent, true)}
      </span>
    </Tag>
  );
}