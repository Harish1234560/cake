'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { gsap, registerGsapPlugins } from '@/lib/gsap';

export type TabItem = { key: string; label: string; icon: ReactNode };

type CategoryTabsProps = {
  items: TabItem[];
  active: string;
  onChange: (key: string) => void;
};

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/* Scalloped medallion (12 lobes), computed once. toFixed keeps server and client identical. */
const SCALLOP = (() => {
  const n = 12;
  const R = 42;
  const c = 50;
  const r = 13;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const x = (c + R * Math.cos(a)).toFixed(2);
    const y = (c + R * Math.sin(a)).toFixed(2);
    d += i === 0 ? `M${x} ${y}` : ` A${r} ${r} 0 0 1 ${x} ${y}`;
  }
  return `${d}Z`;
})();

const STYLES = `
/* ---------- Phones: scalloped medallions ---------- */
.ct-row{position:relative;display:flex;align-items:flex-start;gap:4px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:8px 16px 12px}
.ct-row::-webkit-scrollbar{display:none}
.ct-item{position:relative;flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:6px;width:72px;padding:0;border:0;background:none;
  color:var(--mg-burgundy,#681f32);font-family:var(--font-body-serif,Georgia,serif);font-size:12.5px;line-height:1.12;text-align:center;
  -webkit-tap-highlight-color:transparent;transition:width .5s cubic-bezier(.2,.8,.2,1)}
.ct-med{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;width:60px;height:60px;
  transition:width .5s cubic-bezier(.2,.8,.2,1),height .5s cubic-bezier(.2,.8,.2,1)}
.ct-scallop{position:absolute;inset:0;width:100%;height:100%;overflow:visible;transition:transform .9s cubic-bezier(.2,.8,.2,1),filter .5s}
.ct-scallop path{fill:#fffaf3;stroke:#c4a46a;stroke-width:1.2;vector-effect:non-scaling-stroke;transition:fill .45s ease}
.ct-ico{position:relative;display:grid;place-items:center;color:#a07a3c;transition:color .4s}
.ct-ico svg{width:26px;height:26px}
.ct-in{display:none}
.ct-item[data-active="true"]{width:88px}
.ct-item[data-active="true"] .ct-med{width:86px;height:86px}
.ct-item[data-active="true"] .ct-scallop{transform:rotate(15deg);filter:drop-shadow(0 10px 12px rgba(64,8,19,.35))}
.ct-item[data-active="true"] .ct-scallop path{fill:#681f32;stroke:#c4a46a}
.ct-item[data-active="true"] .ct-ico{color:#fbf1e6}
.ct-item[data-active="true"] .ct-ico svg{width:24px;height:24px}
.ct-item[data-active="true"] .ct-in{display:block;position:relative;max-width:64px;margin-top:3px;color:#fbf1e6;font-size:11px;line-height:1.1}
.ct-item[data-active="true"] .ct-label{display:none}
.ct-item:active .ct-med{transform:scale(.94)}
.ct-item:focus-visible{outline:2px solid #c4a46a;outline-offset:3px;border-radius:14px}
.ct-ind{display:none}

/* ---------- Desktop: text tabs, dividers, sliding brush underline ---------- */
@media (min-width:768px){
  .ct-row{justify-content:center;gap:0;overflow:visible;margin:0;padding:0 0 12px;border-bottom:1px solid rgba(196,164,106,.38)}
  .ct-item,.ct-item[data-active="true"]{flex-direction:row;width:auto;padding:12px clamp(16px,2.4vw,40px);
    font-family:var(--font-display),Georgia,serif;font-size:clamp(16px,1.3vw,20px);color:#35241f}
  .ct-item+.ct-item::before{content:'';position:absolute;left:0;top:50%;width:1px;height:22px;transform:translateY(-50%);background:rgba(104,31,50,.35)}
  .ct-med{display:none}
  .ct-item[data-active="true"]{color:var(--mg-burgundy,#681f32);font-weight:600}
  .ct-item[data-active="true"] .ct-label{display:block}
  .ct-label{position:relative;transition:color .35s}
  .ct-label::after{content:'';position:absolute;left:0;right:0;bottom:-4px;height:1px;background:#c4a46a;transform:scaleX(0);transform-origin:left;
    transition:transform .5s cubic-bezier(.2,.8,.2,1)}
  .ct-ind{display:block;position:absolute;left:0;bottom:4px;width:0;height:12px;color:var(--mg-burgundy,#681f32);pointer-events:none}
  .ct-ind[data-ready="true"]{transition:transform .7s cubic-bezier(.65,0,.35,1),width .7s cubic-bezier(.65,0,.35,1)}
}
@media (min-width:768px) and (hover:hover){
  .ct-item:not([data-active="true"]):hover{color:var(--mg-burgundy,#681f32)}
  .ct-item:not([data-active="true"]):hover .ct-label::after{transform:scaleX(1)}
}
@media (prefers-reduced-motion:reduce){
  .ct-item,.ct-med,.ct-scallop,.ct-scallop path,.ct-ind,.ct-label::after{transition:none!important}
  .ct-item[data-active="true"] .ct-scallop{transform:none}
}
`;

export function CategoryTabs({ items, active, onChange }: CategoryTabsProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const indRef = useRef<HTMLSpanElement>(null);

  /* Brush underline sits under ~70% of the active tab; measured on change/resize only */
  const place = useCallback(() => {
    const row = rowRef.current;
    const ind = indRef.current;
    if (!row || !ind) return;
    const btn = row.querySelector<HTMLElement>('[data-active="true"]');
    if (!btn) return;
    const w = btn.offsetWidth * 0.72;
    ind.style.width = `${w}px`;
    ind.style.transform = `translate3d(${btn.offsetLeft + (btn.offsetWidth - w) / 2}px,0,0)`;
  }, []);

  useIsoLayoutEffect(() => {
    place();
    const ind = indRef.current;
    if (ind && ind.dataset.ready !== 'true') requestAnimationFrame(() => (ind.dataset.ready = 'true'));
  }, [active, items, place]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const ro = new ResizeObserver(() => place());
    ro.observe(row);
    document.fonts?.ready.then(place).catch(() => {});
    return () => ro.disconnect();
  }, [place]);

  /* Phones: keep the active medallion centred */
  useEffect(() => {
    const row = rowRef.current;
    if (!row || row.scrollWidth <= row.clientWidth) return;
    const btn = row.querySelector<HTMLElement>('[data-active="true"]');
    if (!btn) return;
    row.scrollTo({ left: Math.max(0, btn.offsetLeft - (row.clientWidth - btn.offsetWidth) / 2), behavior: 'smooth' });
  }, [active]);

  /* Entrance: tabs rise in sequence the first time they scroll into view */
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    registerGsapPlugins();
    const mm = gsap.matchMedia(row);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(row.querySelectorAll('.ct-item'), {
        y: 16,
        opacity: 0,
        duration: 0.8,
        stagger: 0.06,
        ease: 'expo.out',
        scrollTrigger: { trigger: row, start: 'top 92%', once: true },
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <>
      <style>{STYLES}</style>
      <div ref={rowRef} role="group" aria-label="Filter by category" className="ct-row" data-lenis-prevent-horizontal>
        <span ref={indRef} aria-hidden="true" className="ct-ind">
          <svg viewBox="0 0 100 12" preserveAspectRatio="none" width="100%" height="100%">
            <path d="M1 9 Q50 -1 99 8 Q50 4.5 1 9Z" fill="currentColor" />
          </svg>
        </span>

        {items.map((item) => {
          const on = item.key === active;
          return (
            <button
              key={item.key}
              type="button"
              data-active={on}
              aria-pressed={on}
              onClick={() => onChange(item.key)}
              className="ct-item"
            >
              <span className="ct-med" aria-hidden="true">
                <svg className="ct-scallop" viewBox="0 0 100 100">
                  <path d={SCALLOP} />
                </svg>
                <span className="ct-ico">{item.icon}</span>
                <span className="ct-in">{item.label}</span>
              </span>
              <span className="ct-label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

export default CategoryTabs;