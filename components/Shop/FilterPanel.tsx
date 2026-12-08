'use client';

import { useEffect, useId, useRef } from 'react';

export type PriceBand = 'all' | 'under-1500' | '1500-2500' | 'over-2500';
export type ShopFilters = { eggless: boolean; inStock: boolean; price: PriceBand };

export const DEFAULT_FILTERS: ShopFilters = { eggless: false, inStock: false, price: 'all' };

export const countActive = (f: ShopFilters) => (f.eggless ? 1 : 0) + (f.inStock ? 1 : 0) + (f.price !== 'all' ? 1 : 0);

export const PRICE_BANDS: { id: PriceBand; label: string }[] = [
  { id: 'all', label: 'Any price' },
  { id: 'under-1500', label: 'Under ₹1,500' },
  { id: '1500-2500', label: '₹1,500 – ₹2,500' },
  { id: 'over-2500', label: 'Above ₹2,500' },
];

export function inBand(price: number, band: PriceBand): boolean {
  if (band === 'all') return true;
  if (!Number.isFinite(price)) return false;
  if (band === 'under-1500') return price < 1500;
  if (band === '1500-2500') return price >= 1500 && price <= 2500;
  return price > 2500;
}

type FilterPanelProps = {
  open: boolean;
  onClose: () => void;
  filters: ShopFilters;
  onChange: (next: ShopFilters) => void;
  query: string;
  onQuery: (q: string) => void;
  resultCount: number;
};

const STYLES = `
.fp-root{position:fixed;inset:0;z-index:110;visibility:hidden;transition:visibility 0s linear .5s}
.fp-root[data-open="true"]{visibility:visible;transition-delay:0s}
.fp-backdrop{position:absolute;inset:0;background:rgba(53,36,31,.45);opacity:0;transition:opacity .4s ease}
.fp-root[data-open="true"] .fp-backdrop{opacity:1}
.fp-panel{position:absolute;inset:auto 0 0;max-height:86dvh;overflow:auto;padding:10px 20px calc(18px + env(safe-area-inset-bottom));
  background:var(--bg,#faf6ef);border-top:1px solid rgba(196,164,106,.6);border-radius:26px 26px 0 0;outline:none;
  box-shadow:0 -24px 60px -24px rgba(64,8,19,.4);transform:translate3d(0,100%,0);transition:transform .5s cubic-bezier(.32,.72,0,1)}
.fp-root[data-open="true"] .fp-panel{transform:none}
.fp-grab{width:40px;height:4px;margin:0 auto 10px;border-radius:999px;background:rgba(104,31,50,.2)}

@media (min-width:768px){
  .fp-root{position:absolute;inset:auto;top:calc(100% + 10px);right:0;width:340px}
  .fp-backdrop{position:fixed;background:transparent}
  .fp-panel{position:relative;inset:auto;max-height:none;padding:18px 20px 18px;border:1px solid rgba(196,164,106,.6);border-radius:20px;
    box-shadow:0 30px 60px -30px rgba(64,8,19,.45);opacity:0;transform:translate3d(0,-8px,0) scale(.98);transform-origin:top right;
    transition:opacity .3s ease,transform .45s cubic-bezier(.2,.8,.2,1)}
  .fp-root[data-open="true"] .fp-panel{opacity:1;transform:none}
  .fp-grab,.fp-search{display:none}
}

.fp-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-family:var(--font-display),Georgia,serif;font-size:20px;color:var(--mg-burgundy,#681f32)}
.fp-x{display:grid;place-items:center;width:40px;height:40px;border-radius:999px;border:1px solid rgba(196,164,106,.6);color:var(--mg-burgundy,#681f32);background:none}
.fp-sec{padding:12px 0;border-top:1px solid rgba(196,164,106,.3)}
.fp-cap{margin:0 0 10px;font:600 10px/1 var(--font-sans),system-ui,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--fg-muted,#6b5a52)}
.fp-sw{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;padding:0;border:0;background:none;text-align:left;
  font-family:var(--font-body-serif,Georgia,serif);font-size:15px;color:#35241f}
.fp-track{position:relative;flex:none;width:44px;height:26px;border-radius:999px;background:rgba(53,36,31,.18);transition:background-color .3s}
.fp-track::after{content:'';position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:999px;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25);
  transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.fp-sw[aria-checked="true"] .fp-track{background:var(--mg-burgundy,#681f32)}
.fp-sw[aria-checked="true"] .fp-track::after{transform:translateX(18px)}
.fp-chips{display:flex;flex-wrap:wrap;gap:8px}
.fp-chip{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(196,164,106,.7);background:#fffaf3;color:#35241f;
  font-family:var(--font-body-serif,Georgia,serif);font-size:14px;transition:background-color .3s,color .3s,border-color .3s}
.fp-chip[aria-checked="true"]{background:var(--mg-burgundy,#681f32);border-color:var(--mg-burgundy,#681f32);color:#fbf1e6}
.fp-foot{display:flex;gap:10px;padding-top:14px;border-top:1px solid rgba(196,164,106,.3)}
.fp-clear{flex:none;height:44px;padding:0 16px;border-radius:999px;border:1px solid rgba(196,164,106,.7);background:none;color:var(--mg-burgundy,#681f32);
  font-family:var(--font-body-serif,Georgia,serif);font-size:14px}
.fp-search input{width:100%;height:46px;padding:0 16px;border-radius:999px;border:1px solid rgba(196,164,106,.7);background:#fffaf3;font-size:16px;color:#35241f}
.fp-search input:focus{outline:none;border-color:#c4a46a;box-shadow:0 0 0 3px rgba(196,164,106,.22)}
@media (prefers-reduced-motion:reduce){.fp-root,.fp-backdrop,.fp-panel,.fp-track,.fp-track::after,.fp-chip{transition:none!important}}
`;

export function FilterPanel({ open, onClose, filters, onChange, query, onQuery, resultCount }: FilterPanelProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    rootRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => panelRef.current?.focus({ preventScroll: true }), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);

    // Phones: the sheet locks the page; the provider pauses Lenis while <html> is overflow:hidden
    const phone = window.matchMedia('(max-width: 767.98px)').matches;
    const html = document.documentElement;
    const prev = html.style.overflow;
    if (phone) html.style.overflow = 'hidden';

    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      if (phone) html.style.overflow = prev;
    };
  }, [open]);

  const set = (patch: Partial<ShopFilters>) => onChange({ ...filters, ...patch });

  return (
    <div ref={rootRef} className="fp-root" data-open={open}>
      <style>{STYLES}</style>
      <div className="fp-backdrop" onClick={onClose} aria-hidden="true" />
      <div ref={panelRef} role="dialog" aria-labelledby={titleId} tabIndex={-1} className="fp-panel" data-lenis-prevent>
        <div className="fp-grab" aria-hidden="true" />
        <div className="fp-h">
          <span id={titleId}>Filter</span>
          <button type="button" className="fp-x" onClick={onClose} aria-label="Close filters">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="fp-search pb-3">
          <label className="sr-only" htmlFor={`${titleId}-q`}>
            Search creations
          </label>
          <input
            id={`${titleId}-q`}
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search cakes, pastries…"
            enterKeyHint="search"
          />
        </div>

        <div className="fp-sec">
          <button type="button" role="switch" aria-checked={filters.eggless} className="fp-sw" onClick={() => set({ eggless: !filters.eggless })}>
            Eggless option available
            <span className="fp-track" aria-hidden="true" />
          </button>
          <button type="button" role="switch" aria-checked={filters.inStock} className="fp-sw" onClick={() => set({ inStock: !filters.inStock })}>
            In stock only
            <span className="fp-track" aria-hidden="true" />
          </button>
        </div>

        <div className="fp-sec">
          <p className="fp-cap">Price</p>
          <div role="radiogroup" aria-label="Price" className="fp-chips">
            {PRICE_BANDS.map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={filters.price === b.id}
                className="fp-chip"
                onClick={() => set({ price: b.id })}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div className="fp-foot">
          <button
            type="button"
            className="fp-clear"
            onClick={() => {
              onChange(DEFAULT_FILTERS);
              onQuery('');
            }}
          >
            Clear all
          </button>
          <button type="button" className="mg-btn h-11 flex-1 px-4 text-[15px]" onClick={onClose}>
            Show {resultCount} {resultCount === 1 ? 'creation' : 'creations'}
          </button>
        </div>
      </div>
    </div>
  );
}