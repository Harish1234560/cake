'use client';

import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, registerGsapPlugins } from '@/lib/gsap';

const ITEMS = [
  'Baked each morning',
  'Eggless on request',
  'Delivered by us',
  'Custom designs',
  'Message on cake free',
  'Real ingredients',
];

// Second, quieter line: brand words only (no new claims)
const NOTES = ['Maison Gâteaux', 'Pâtisserie', 'Mumbai'];

const CREAM = 'rgba(255,253,248,0.94)';
const CREAM_SOFT = 'rgba(255,253,248,0.62)';

const STYLES = `
.mq-item{transition:color .4s cubic-bezier(.2,.8,.2,1)}
@media (hover:hover) and (pointer:fine){.mq-item:hover{color:#e6c27d!important}}
`;

/** Gold diamond between items */
function Divider() {
  return (
    <svg aria-hidden="true" width="8" height="8" viewBox="0 0 8 8" className="shrink-0 opacity-80">
      <path d="M4 0 8 4 4 8 0 4Z" fill="var(--mg-gold, #c4a46a)" />
    </svg>
  );
}

/** One full set, repeated twice so a single group is always wider than the screen */
function Group({ hidden }: { hidden?: boolean }) {
  return (
    <div aria-hidden={hidden || undefined} className="flex shrink-0 items-center motion-reduce:flex-wrap motion-reduce:justify-center">
      {[0, 1].map((rep) =>
        ITEMS.map((item, i) => (
          <span
            key={`${rep}-${i}`}
            className={`flex items-center gap-5 px-3.5 md:gap-8 md:px-5 ${rep === 1 ? 'motion-reduce:hidden' : ''}`}
          >
            <span
              className="mq-item font-display text-[16px] font-light italic tracking-wide md:text-[22px]"
              style={{ color: i % 2 === 1 ? CREAM_SOFT : CREAM }}
            >
              {item}
            </span>
            <Divider />
          </span>
        ))
      )}
    </div>
  );
}

function NoteGroup({ hidden }: { hidden?: boolean }) {
  return (
    <div aria-hidden="true" className={`flex shrink-0 items-center ${hidden ? '' : ''}`}>
      {Array.from({ length: 6 }).flatMap((_, rep) =>
        NOTES.map((note, i) => (
          <span key={`${rep}-${i}`} className="flex items-center gap-4 px-3 md:gap-6 md:px-4">
            <span className="text-[9px] font-medium uppercase tracking-[0.34em] md:text-[10px]" style={{ color: 'var(--mg-gold, #c4a46a)' }}>
              {note}
            </span>
            <span className="block h-px w-6 opacity-50" style={{ background: 'var(--mg-gold, #c4a46a)' }} />
          </span>
        ))
      )}
    </div>
  );
}

export function Marquee() {
  const rootRef = useRef<HTMLDivElement>(null);
  const rowARef = useRef<HTMLDivElement>(null);
  const rowBRef = useRef<HTMLDivElement>(null);
  const trackARef = useRef<HTMLDivElement>(null);
  const trackBRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Reduced motion: static wrapped list via motion-reduce classes; no JS animation at all
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    registerGsapPlugins();

    const root = rootRef.current;
    const trackA = trackARef.current;
    const trackB = trackBRef.current;
    const rowA = rowARef.current;
    const rowB = rowBRef.current;
    if (!root || !trackA || !trackB || !rowA || !rowB) return;

    // Each track = [group][group]; moving it 50% is exactly one group, so the loop is seamless at any width.
    const a = gsap.fromTo(trackA, { xPercent: 0 }, { xPercent: -50, duration: 48, ease: 'none', repeat: -1 });
    const b = gsap.fromTo(trackB, { xPercent: -50 }, { xPercent: 0, duration: 64, ease: 'none', repeat: -1 });
    // Start deep into the repeat so a negative timeScale (scrolling up) never hits time 0 and stops
    a.totalTime(a.duration() * 1000);
    b.totalTime(b.duration() * 1000);

    const setSkewA = gsap.quickSetter(rowA, 'skewX', 'deg');
    const setSkewB = gsap.quickSetter(rowB, 'skewX', 'deg');

    // Velocity comes from ScrollTrigger, which Lenis updates: smooth, same frame as the scroll
    let dir = 1;
    let boost = 0;
    let ts = 1;
    let skew = 0;
    let hover = 1;

    const velocity = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        const v = self.getVelocity();
        if (Math.abs(v) > 40) dir = v > 0 ? 1 : -1; // scrolling up reverses both ribbons
        boost = Math.min(Math.abs(v) / 450, 4);
      },
    });

    const tick = () => {
      boost *= 0.94;
      ts += (dir * (1 + boost) * hover - ts) * 0.1;
      a.timeScale(ts);
      b.timeScale(ts);
      const target = Math.max(-5, Math.min(5, dir * boost * 1.4));
      const next = skew + (target - skew) * 0.15;
      if (Math.abs(next - skew) > 0.01) {
        skew = next;
        setSkewA(-skew);
        setSkewB(skew * 0.6);
      }
    };

    // Run the animation and the ticker only while the marquee is on screen
    let ticking = false;
    const run = (on: boolean) => {
      if (on && !ticking) {
        gsap.ticker.add(tick);
        a.play();
        b.play();
        ticking = true;
      } else if (!on && ticking) {
        gsap.ticker.remove(tick);
        a.pause();
        b.pause();
        ticking = false;
      }
    };
    const visibility = ScrollTrigger.create({
      trigger: root,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => run(self.isActive),
    });
    run(visibility.isActive);

    // Desktop: hovering slows the ribbons so the words can be read
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const onEnter = () => (hover = 0.25);
    const onLeave = () => (hover = 1);
    if (fine) {
      root.addEventListener('mouseenter', onEnter);
      root.addEventListener('mouseleave', onLeave);
    }

    return () => {
      if (fine) {
        root.removeEventListener('mouseenter', onEnter);
        root.removeEventListener('mouseleave', onLeave);
      }
      run(false);
      velocity.kill();
      visibility.kill();
      a.kill();
      b.kill();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label="Why customers choose Maison Gâteaux"
      className="relative overflow-hidden"
      style={{
        background: 'var(--bg-deep, #400813)',
        borderBlock: '1px solid rgba(196,164,106,0.28)',
        WebkitMaskImage: 'linear-gradient(to right, transparent, #000 7%, #000 93%, transparent)',
        maskImage: 'linear-gradient(to right, transparent, #000 7%, #000 93%, transparent)',
      }}
    >
      <style>{STYLES}</style>

      {/* Main ribbon */}
      <div ref={rowARef} className="py-3.5 will-change-transform md:py-5">
        <div
          ref={trackARef}
          className="flex w-max items-center will-change-transform motion-reduce:w-auto motion-reduce:flex-wrap motion-reduce:justify-center"
        >
          <Group />
          <Group hidden />
        </div>
      </div>

      {/* Quiet counter-ribbon (decorative, hidden for reduced motion) */}
      <div
        ref={rowBRef}
        aria-hidden="true"
        className="border-t py-2 will-change-transform motion-reduce:hidden md:py-2.5"
        style={{ borderColor: 'rgba(196,164,106,0.18)' }}
      >
        <div ref={trackBRef} className="flex w-max items-center will-change-transform">
          <NoteGroup />
          <NoteGroup hidden />
        </div>
      </div>
    </div>
  );
}