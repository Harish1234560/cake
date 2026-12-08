'use client';

import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Category, Product } from '@/lib/supabase';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductSheet } from '@/components/product/ProductSheet';
import { useSmoothScroll } from '@/components/providers/SmoothScroll';
import { SORT_OPTIONS } from '@/lib/config';
import { ShopBanner } from '@/components/Shop/ShopBanner';
import { CategoryTabs, type TabItem } from '@/components/Shop/CategoryTabs';
import { FilterPanel, DEFAULT_FILTERS, countActive, inBand, type ShopFilters } from '@/components/Shop/FilterPanel';

type ShopProps = {
  products: Product[];
  categories: Category[];
  catalogStatus: 'ready' | 'empty' | 'unavailable';
};

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
const LEAVE_MS = 200;
type SortId = (typeof SORT_OPTIONS)[number]['id'];
type ShopView = { tab: string; sort: SortId };
const INITIAL_SORT: SortId = SORT_OPTIONS[0]?.id ?? 'featured';

function isSortId(value: string): value is SortId {
  return SORT_OPTIONS.some((option) => option.id === value);
}

const minPrice = (p: Product) => (p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : Number.POSITIVE_INFINITY);

function headerOffset(extra = 16): number {
  const raw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height'));
  return -((Number.isFinite(raw) ? raw : 64) + extra);
}

function matchesCategory(p: Product, tab: string, categories: Category[]): boolean {
  if (tab === 'All') return true;
  const category = categories.find((c) => c.name === tab);
  return category ? p.category === category.slug : true;
}

function matchesQuery(p: Product, q: string): boolean {
  if (!q) return true;
  const hay = `${p.name} ${p.description ?? ''}`.toLowerCase();
  return q.split(/\s+/).every((t) => hay.includes(t));
}

/* ------------------------------ Category icons ------------------------------ */
function Ico({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const ICONS = {
  all: (
    <Ico>
      <path d="M4 20h16M5 20v-6h14v6M7 14v-3h10v3M12 11V8.5" />
      <path d="M5 17c1.2.8 2.3.8 3.5 0s2.3-.8 3.5 0 2.3.8 3.5 0 2.3-.8 3.5 0" />
      <path d="M12 8.5c-1-1.1 0-2.3 0-2.3s1 1.2 0 2.3Z" />
    </Ico>
  ),
  slice: (
    <Ico>
      <path d="M3 17.5 20 11v7.5H3Z" />
      <path d="M3 17.5 14 6.5c2.8.6 5 2.2 6 4.5" />
      <path d="M3 14.5h17" />
    </Ico>
  ),
  tier: (
    <Ico>
      <path d="M3 21h18M5 21v-6h14v6M7.5 15v-4h9v4M10 11V8h4v3M12 8V6" />
      <path d="M5 18c1.2.7 2.3.7 3.5 0s2.3-.7 3.5 0 2.3.7 3.5 0 2.3-.7 3.5 0" />
    </Ico>
  ),
  pastry: (
    <Ico>
      <path d="M2.5 15c0-4.3 4.3-7.5 9.5-7.5s9.5 3.2 9.5 7.5c-2.2 1.6-5.4 1.8-9.5 1.8S4.7 16.6 2.5 15Z" />
      <path d="M8 9.5 9.6 16.5M12 7.5v9.3M16 9.5l-1.6 7" />
    </Ico>
  ),
  macaron: (
    <Ico>
      <path d="M4 10.5c0-2.8 3.6-5 8-5s8 2.2 8 5Z" />
      <path d="M3.5 12.5h17" />
      <path d="M4 14.5h16c0 2.8-3.6 4-8 4s-8-1.2-8-4Z" />
    </Ico>
  ),
  gift: (
    <Ico>
      <rect x="3.5" y="9" width="17" height="12" rx="1" />
      <path d="M2.5 9h19M12 9v12M12 9S10 4 7.5 5 9 9 12 9Zm0 0s2-5 4.5-4S15 9 12 9Z" />
    </Ico>
  ),
  chocolate: (
    <Ico>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M5 9h14M5 15h14M12 3v18" />
    </Ico>
  ),
} as const;

function iconFor(name: string): ReactNode {
  const n = name.toLowerCase();
  if (n === 'all') return ICONS.all;
  if (/signature/.test(n)) return ICONS.slice;
  if (/celebrat|birthday|wedding|anniv/.test(n)) return ICONS.tier;
  if (/pastr|croissant|eclair|tart/.test(n)) return ICONS.pastry;
  if (/macaron/.test(n)) return ICONS.macaron;
  if (/gift|box|hamper/.test(n)) return ICONS.gift;
  if (/choc/.test(n)) return ICONS.chocolate;
  return ICONS.slice;
}

/* ---------------------------------- Styles ---------------------------------- */
const STYLES = `
.shop{position:relative;overflow-x:clip;background:var(--bg,#faf6ef)}
/* soft blush light at the page edges (replace with your rose cut-outs if you have them) */
.shop-glow{position:absolute;z-index:0;pointer-events:none;width:42vw;height:42vw;border-radius:999px;
  background:radial-gradient(circle,rgba(216,166,165,.22) 0%,rgba(196,164,106,.08) 45%,transparent 70%)}

/* grid: 3D entrance, filter fade */
.shop-grid{perspective:1400px;transition:opacity ${LEAVE_MS}ms ease,transform ${LEAVE_MS}ms ease}
.shop-grid[data-leaving="true"]{opacity:0;transform:translate3d(0,10px,0)}
.shop-card{transform-origin:50% 0;transition:opacity .9s cubic-bezier(.2,.8,.2,1),transform 1.1s cubic-bezier(.16,1,.3,1)}
.shop-grid.is-armed .shop-card:not(.is-in){opacity:0;transform:translate3d(0,44px,0) rotateX(9deg)}

/* toolbar: sticky on phones under the header */
.shop-bar{top:var(--header-height,64px);transition:top .5s cubic-bezier(.32,.72,0,1)}
html[data-header="hidden"] .shop-bar{top:0}

.shop-pill{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:42px;padding:0 18px;border-radius:999px;
  border:1px solid rgba(196,164,106,.75);background:rgba(255,250,243,.9);color:var(--mg-burgundy,#681f32);
  font-family:var(--font-body-serif,Georgia,serif);font-size:15px;transition:border-color .3s,box-shadow .3s,background-color .3s}
.shop-pill:hover{border-color:#c4a46a;background:#fffaf3}
.shop-pill:focus-visible,.shop-pill:focus-within{outline:none;border-color:#c4a46a;box-shadow:0 0 0 3px rgba(196,164,106,.22)}
.shop-pill select,.shop-pill input{border:0;background:transparent;color:inherit;font:inherit;outline:none}
.shop-badge{display:grid;place-items:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--mg-burgundy,#681f32);
  color:#fbf1e6;font:600 10.5px/1 var(--font-sans),system-ui,sans-serif}
@media (min-width:768px){.shop-pill{font-size:16px;padding:0 22px}}

@media (prefers-reduced-motion:reduce){
  .shop-grid,.shop-card,.shop-bar,.shop-pill{transition:none!important}
  .shop-grid[data-leaving="true"]{opacity:1;transform:none}
  .shop-grid.is-armed .shop-card:not(.is-in){opacity:1;transform:none}
}
`;

/* ----------------------------------- Shop ----------------------------------- */
export function Shop({ products, categories, catalogStatus }: ShopProps) {
  const [tab, setTab] = useState('All');
  const [sort, setSort] = useState<SortId>(INITIAL_SORT);
  const [view, setView] = useState<ShopView>({ tab: 'All', sort: INITIAL_SORT });
  const [leaving, setLeaving] = useState(false);

  const [query, setQuery] = useState('');
  const q = useDeferredValue(query.trim().toLowerCase());
  const [filters, setFilters] = useState<ShopFilters>(DEFAULT_FILTERS);
  const [panelOpen, setPanelOpen] = useState(false);

  const [selected, setSelected] = useState<Product | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const smooth = useSmoothScroll();
  const gridRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const didMount = useRef(false);

  const tabs: TabItem[] = useMemo(
    () => [
      { key: 'All', label: 'All Creations', icon: iconFor('all') },
      ...categories.map((c) => ({ key: c.name, label: c.name, icon: iconFor(c.name) })),
    ],
    [categories]
  );

  /* ---- External control: ?filter= in the URL and the "set-filter" event (home hero) ---- */
  useEffect(() => {
    const apply = (value: string, instant: boolean) => {
      if (value === 'Eggless') {
        setFilters((f) => ({ ...f, eggless: true }));
        return;
      }
      setTab(value);
      if (instant) setView((v) => ({ ...v, tab: value }));
    };
    const onSetFilter = (e: Event) => {
      const detail = (e as CustomEvent).detail as string | null;
      if (detail) apply(detail, false);
    };
    window.addEventListener('set-filter', onSetFilter);
    const urlFilter = new URLSearchParams(window.location.search).get('filter');
    if (urlFilter) apply(urlFilter, true);
    return () => window.removeEventListener('set-filter', onSetFilter);
  }, []);

  /* ---- "View the cake" from the home hero opens its sheet ---- */
  useEffect(() => {
    const onOpen = (e: Event) => {
      const id = String((e as CustomEvent).detail ?? '');
      const product = products.find((p) => String(p.id) === id);
      if (product) {
        setSelected(product);
        setSheetOpen(true);
      }
    };
    window.addEventListener('open-product', onOpen);
    return () => window.removeEventListener('open-product', onOpen);
  }, [products]);

  /* ---- Category / sort: fade out, swap, reveal. Last change wins. ---- */
  useEffect(() => {
    if (tab === view.tab && sort === view.sort) {
      setLeaving(false);
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setLeaving(!reduce);
    const t = window.setTimeout(
      () => {
        setView({ tab, sort });
        setLeaving(false);
      },
      reduce ? 0 : LEAVE_MS
    );
    return () => window.clearTimeout(t);
  }, [tab, sort, view]);

  /* ---- Derived list (real catalogue data only) ---- */
  const sorted = useMemo(() => {
    const list = products.filter(
      (p) =>
        matchesCategory(p, view.tab, categories) &&
        matchesQuery(p, q) &&
        (!filters.eggless || Boolean(p.eggless_available)) &&
        (!filters.inStock || Boolean(p.in_stock)) &&
        inBand(minPrice(p), filters.price)
    );
    return list.sort((a, b) => {
      if (view.sort === 'price-asc' || view.sort === 'price-desc') {
        const pa = minPrice(a);
        const pb = minPrice(b);
        if (pa !== pb) return view.sort === 'price-asc' ? pa - pb : pb - pa;
      }
      if (view.sort === 'newest') {
        const ca = (a as Product & { created_at?: string }).created_at ?? '';
        const cb = (b as Product & { created_at?: string }).created_at ?? '';
        if (ca !== cb) return cb.localeCompare(ca);
      }
      return a.sort_order - b.sort_order;
    });
  }, [products, categories, view, q, filters]);

  const categoryName = useMemo(() => {
    const map = new Map(categories.map((c) => [c.slug, c.name]));
    return (slug: string | null | undefined) => (slug ? map.get(slug) : undefined);
  }, [categories]);

  const scrollToGrid = (grid: HTMLElement) => {
    const bar = barRef.current;
    const barH = bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0;
    const offset = -headerOffset(barH + 16);
    if (grid.getBoundingClientRect().top >= offset - 8) return;
    if (smooth) smooth.scrollTo(grid, { offset: -offset });
    else window.scrollTo({ top: grid.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
  };

  /* ---- Card reveal: hidden before paint, revealed in batches as they enter view ---- */
  useIsoLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    if (didMount.current) scrollToGrid(grid);
    else didMount.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    grid.classList.add('is-armed');
    const cards = Array.from(grid.querySelectorAll<HTMLElement>('.shop-card')).filter((c) => !c.classList.contains('is-in'));
    const io = new IntersectionObserver(
      (entries) => {
        entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
          .forEach((entry, k) => {
            const el = entry.target as HTMLElement;
            el.style.transitionDelay = `${Math.min(k, 8) * 85}ms`;
            el.classList.add('is-in');
            io.unobserve(el);
          });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
    );
    cards.forEach((c) => io.observe(c));
    return () => {
      io.disconnect();
      grid.classList.remove('is-armed');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted]);

  const handleChoose = (product: Product) => {
    setSelected(product);
    setSheetOpen(true);
  };

  const jumpToGrid = () => {
    const el = barRef.current ?? gridRef.current;
    if (!el) return;
    if (smooth) smooth.scrollTo(el, { offset: headerOffset(8) });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + headerOffset(8), behavior: 'smooth' });
  };

  const count = sorted.length;
  const active = countActive(filters);

  return (
    <section id="shop" className="shop">
      <style>{STYLES}</style>

      <ShopBanner
        slides={products.slice(0, 1).map((product) => ({ src: product.base_image_url }))}
        onExplore={jumpToGrid}
      />

      <span aria-hidden="true" className="shop-glow" style={{ left: '-22vw', top: '520px' }} />
      <span aria-hidden="true" className="shop-glow" style={{ right: '-22vw', top: '1100px' }} />

      {/* ================================ Category tabs ================================ */}
      <div className="relative z-[1] mx-auto max-w-content px-4 pt-4 md:px-8 md:pt-6">
        <CategoryTabs items={tabs} active={tab} onChange={setTab} />
      </div>

      {/* ================================ Toolbar ================================ */}
      <div ref={barRef} className="shop-bar sticky z-30 md:static" style={{ background: 'var(--bg,#faf6ef)' }}>
        <div className="mx-auto max-w-content px-4 md:px-8">
          <div
            className="flex items-center gap-3 border-b py-2.5 md:gap-4 md:border-0 md:py-6"
            style={{ borderColor: 'rgba(196,164,106,.35)' }}
          >
            {/* Filter (mobile: first / desktop: after search) */}
            <div className="relative order-1 md:order-3">
              <button
                type="button"
                className="shop-pill"
                aria-expanded={panelOpen}
                aria-haspopup="dialog"
                onClick={() => setPanelOpen((o) => !o)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 4h18l-7 8.5V19l-4 2v-8.5L3 4Z" />
                </svg>
                Filter
                {active > 0 && <span className="shop-badge">{active}</span>}
              </button>
              <FilterPanel
                open={panelOpen}
                onClose={() => setPanelOpen(false)}
                filters={filters}
                onChange={setFilters}
                query={query}
                onQuery={setQuery}
                resultCount={count}
              />
            </div>

            <span aria-hidden="true" className="order-2 h-6 w-px md:hidden" style={{ background: 'rgba(104,31,50,.3)' }} />

            <p
              aria-live="polite"
              className="order-2 font-display text-[15px] md:order-1 md:mr-auto md:text-[17px]"
              style={{ color: 'var(--mg-cocoa,#35241f)' }}
            >
              {count} {count === 1 ? 'Creation' : 'Creations'}
            </p>

            {/* Search (desktop; on phones it lives in the filter sheet) */}
            <label className="shop-pill order-2 hidden w-[min(28vw,320px)] justify-start md:flex">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <span className="sr-only">Search creations</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cakes, pastries…"
                className="w-full placeholder:text-[#8a7a70]"
              />
            </label>

            {/* Sort */}
            <label className="shop-pill relative order-3 ml-auto pr-10 md:order-4 md:ml-0">
              <span className="sr-only">Sort creations</span>
              <select
                value={sort}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  if (isSortId(value)) setSort(value);
                }}
                className="appearance-none pr-1"
              >
                {SORT_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    Sort: {s.label}
                  </option>
                ))}
              </select>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </label>
          </div>
        </div>
      </div>

      {/* ================================ Grid ================================ */}
      <div className="relative z-[1] mx-auto max-w-content px-4 pb-16 pt-5 md:px-8 md:pb-28 md:pt-1">
        {count === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-[var(--fg-muted)]">
              {catalogStatus === 'unavailable'
                ? 'The cake catalog is unavailable. Check the Supabase configuration and migrations.'
                : catalogStatus === 'empty'
                  ? 'No cakes are available yet.'
                  : 'No creations match your filters.'}
            </p>
            {catalogStatus === 'ready' && (
              <button
                type="button"
                onClick={() => {
                  setTab('All');
                  setQuery('');
                  setFilters(DEFAULT_FILTERS);
                }}
                className="mg-btn mt-5 h-11 px-6 text-[15px]"
              >
                View all creations
              </button>
            )}
          </div>
        ) : (
          <div
            key={`${view.tab}|${view.sort}`}
            ref={gridRef}
            data-leaving={leaving}
            className="shop-grid grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-6 lg:grid-cols-12 lg:gap-7"
          >
            {sorted.map((product, i) => {
              const wide = i % 7 >= 4; // desktop rhythm: 4 cards, then 3 wider cards
              return (
                <div key={product.id} className={`shop-card h-full ${wide ? 'lg:col-span-4' : 'lg:col-span-3'}`}>
                  <ProductCard product={product} onChoose={handleChoose} categoryLabel={categoryName(product.category)} wide={wide} />
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-14 text-center md:mt-20">
          <p className="font-display text-xl leading-tight md:text-[1.7rem]" style={{ color: 'var(--mg-burgundy,#681f32)' }}>
            Looking for something <em className="h2-italic">custom</em>?
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-6 text-[var(--fg-muted)]">
            Photo cakes, theme cakes and designs built to your brief.
          </p>
          <a href="#contact" className="mg-btn mt-5 h-11 px-7 text-[15px]">
            Tell us your idea
          </a>
        </div>
      </div>

      <ProductSheet product={selected} open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </section>
  );
}