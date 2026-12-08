'use client';

import { useEffect, useRef } from 'react';
import { ScrollTrigger, registerGsapPlugins } from '@/lib/gsap';

/** Fine champagne-to-burgundy line at the very top. Driven by ScrollTrigger (synced to Lenis); writes one transform. */
export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    registerGsapPlugins();
    let last = -1;
    const st = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        const p = Math.round(self.progress * 1000) / 1000;
        if (p === last) return;
        last = p;
        bar.style.transform = `scaleX(${p})`;
      },
    });
    return () => st.kill();
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[120] h-[2px]">
      <div
        ref={barRef}
        className="h-full origin-left"
        style={{ transform: 'scaleX(0)', background: 'linear-gradient(90deg, #c4a46a, #681f32)' }}
      />
    </div>
  );
}