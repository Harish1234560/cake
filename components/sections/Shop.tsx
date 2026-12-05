'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';
import type { Category, Product } from '@/lib/supabase';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductSheet } from '@/components/product/ProductSheet';
import { Chip } from '@/components/ui/chip';
import { useSmoothScroll } from '@/components/providers/SmoothScroll';
import { CATEGORIES, SHOP, SORT_OPTIONS } from '@/lib/config';

type ShopProps = { products: Product[]; categories: Category[] };

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const LEAVE_MS = 180;

// Cake photo for the shop header. Replace with your own (landscape, ~1600px wide), e.g. '/images/shop-banner.jpg'.
const BANNER_IMAGE = CATEGORIES[0].image;
// Which part of the photo stays visible when it is cropped (x% y%).
const BANNER_FOCUS = '62% 45%';

function matchesFilter(p: Product, filter: string, categories: Category[]): boolean {
  if (filter === 'All') return true;
  if (filter === 'Eggless') return Boolean(p.eggless_available);
  const category = categories.find((item) => item.name === filter);
  return category ? p.category === category.slug : true;
}

const minPrice = (p: Product) =>
  p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : Number.POSITIVE_INFINITY;

/* -------------------------------------------------------------------------- */
/*  Filter icons (inline SVG, sized by the .chip CSS)                          */
/* -------------------------------------------------------------------------- */
function Ico({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const FILTER_ICON: Record<string, ReactNode> = {
  All: (
    <Ico>
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.8" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.8" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8" />
    </Ico>
  ),
  Birthday: (
    <Ico>
      <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
      <path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" />
      <path d="M2 21h20" />
      <path d="M7 7v4M12 7v4M17 7v4" />
    </Ico>
  ),
  Chocolate: (
    <Ico>
      <rect x="5" y="3" width="14" height="18" rx="2.2" />
      <path d="M5 9h14M5 15h14M12 3v18" />
    </Ico>
  ),
  'Fruit & Cream': (
    <Ico>
      <circle cx="7.5" cy="17" r="3.5" />
      <circle cx="16.5" cy="16" r="3.5" />
      <path d="M7.5 13.5C8 8 11 5 16 4M16.5 12.5C16 9 15.5 6.5 16 4" />
    </Ico>
  ),
  'Cupcakes & Jars': (
    <Ico>
      <path d="M5.5 12h13l-1.4 8.2a1 1 0 0 1-1 .8H7.9a1 1 0 0 1-1-.8L5.5 12z" />
      <path d="M6 12c-.4-3.4 2.4-6 6-6s6.4 2.6 6 6" />
      <path d="M12 6V3.5" />
    </Ico>
  ),
  Eggless: (
    <Ico>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </Ico>
  ),
};

const STYLES = `
.shop-grid{transition:opacity ${LEAVE_MS}ms ease,transform ${LEAVE_MS}ms ease}
.shop-grid[data-leaving="true"]{opacity:0;transform:translate3d(0,8px,0)}
.shop-card{transition:opacity .8s cubic-bezier(.2,.8,.2,1),transform .8s cubic-bezier(.2,.8,.2,1)}
.shop-grid.is-armed .shop-card:not(.is-in){opacity:0;transform:translate3d(0,22px,0) scale(.98)}

/* Sticky filter bar sits right under the header and glides up when the header hides (Header sets data-header on <html>) */
.shop-bar{top:var(--header-height);transition:top .5s cubic-bezier(.32,.72,0,1)}
html[data-header="hidden"] .shop-bar{top:0}

/* Hero card */
@keyframes shHero{from{opacity:0;transform:translate3d(0,16px,0)}to{opacity:1;transform:none}}
.shop-in{animation:shHero .9s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d,0s)}
.shop-zoom{animation:shKb 22s cubic-bezier(.2,.6,.2,1) both}
@keyframes shKb{from{transform:scale(1.08)}to{transform:scale(1.02)}}

/* Banner parallax: scroll-driven, pure CSS. Browsers without animation-timeline just show the plain banner. */
.shop-par{position:absolute;inset:-6% 0}
@keyframes shPar{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,6%,0)}}
@media (prefers-reduced-motion:no-preference){
  @supports (animation-timeline:view()){
    .shop-par{animation:shPar linear both;animation-timeline:view();animation-range:exit 0% exit 100%}
  }
}

/* Buttons: compact, 44px target on touch */
.shop-hero-btn{min-height:40px;transition:transform .3s cubic-bezier(.2,.8,.2,1),box-shadow .3s,filter .3s}
.shop-hero-btn:active{transform:scale(.98)}
.shop-hero-btn svg{transition:transform .4s cubic-bezier(.2,.8,.2,1)}
.shop-btn{transition:transform .3s cubic-bezier(.2,.8,.2,1),box-shadow .3s,filter .3s,border-color .3s}
.shop-btn:active{transform:scale(.98)}
@media (pointer:coarse){.shop-hero-btn,.shop-btn{min-height:44px}}
@media (hover:hover) and (pointer:fine){
  .shop-hero-btn:hover{transform:translateY(-1px);filter:brightness(1.1)}
  .shop-hero-btn:hover svg{transform:translate3d(3px,0,0)}
  .shop-btn:hover{transform:translateY(-1px);filter:brightness(1.1)}
}

@media (prefers-reduced-motion:reduce){
  .shop-grid,.shop-card,.shop-bar,.shop-hero-btn,.shop-btn{transition:none!important}
  .shop-in,.shop-zoom,.shop-par{animation:none}
  .shop-grid[data-leaving="true"]{opacity:1;transform:none}
  .shop-grid.is-armed .shop-card:not(.is-in){opacity:1;transform:none}
}
`;

export function Shop({ products, categories }: ShopProps) {
  // What the chips / select show (updates instantly)
  const [filter, setFilter] = useState<string>('All');
  const shopFilters = ['All', ...categories.map((category) => category.name), 'Eggless'];
  const [sort, setSort] = useState<string>('featured');
  // What the grid shows (updates after the short fade-out)
  const [view, setView] = useState({ filter: 'All', sort: 'featured' });
  const [leaving, setLeaving] = useState(false);

  const [selected, setSelected] = useState<Product | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const smooth = useSmoothScroll();
  const gridRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const didMount = useRef(false);

  /* ---- External filter control: URL ?filter= and the "set-filter" event ---- */
  useEffect(() => {
    const onSetFilter = (e: Event) => {
      const detail = (e as CustomEvent).detail as string | null;
      if (detail) setFilter(detail);
    };
    window.addEventListener('set-filter', onSetFilter);

    const urlFilter = new URLSearchParams(window.location.search).get('filter');
    if (urlFilter) {
      setFilter(urlFilter);
      setView((v) => ({ ...v, filter: urlFilter })); // no fade on first load
    }
    return () => window.removeEventListener('set-filter', onSetFilter);
  }, []);

  /* ---- Opens a product's sheet when the hero asks for it ("Discover This Cake") ---- */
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

  /* ---- Fade out → swap content. Last change wins, so rapid taps are safe. ---- */
  useEffect(() => {
    if (filter === view.filter && sort === view.sort) {
      setLeaving(false);
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setLeaving(!reduce);
    const t = window.setTimeout(
      () => {
        setView({ filter, sort });
        setLeaving(false);
      },
      reduce ? 0 : LEAVE_MS
    );
    return () => window.clearTimeout(t);
  }, [filter, sort, view]);

  /* ---- Keep the active chip centred (also when the filter came from the hero) ---- */
  useEffect(() => {
    const row = chipsRef.current;
    if (!row) return;
    const active = row.querySelector<HTMLElement>('[data-active="true"]');
    if (!active) return;
    const left = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [filter]);

  /* ---- Derived list ---- */
  const sorted = useMemo(() => {
    const list = products.filter((p) => matchesFilter(p, view.filter, categories));
    return list.sort((a, b) => {
      if (view.sort === 'price-asc' || view.sort === 'price-desc') {
        const pa = minPrice(a);
        const pb = minPrice(b);
        if (pa !== pb) return view.sort === 'price-asc' ? pa - pb : pb - pa;
      }
      return a.sort_order - b.sort_order;
    });
  }, [products, categories, view]);

  /* ---- Scroll back to the grid after a filter change if the user had scrolled past its top ---- */
  const scrollToGrid = (grid: HTMLElement) => {
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 64;
    const bar = barRef.current;
    const barH = bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0;
    const offset = headerH + barH + 16;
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
    const cards = Array.from(grid.querySelectorAll<HTMLElement>('.shop-card')).filter(
      (c) => !c.classList.contains('is-in')
    );

    const io = new IntersectionObserver(
      (entries) => {
        const hits = entries
          .filter((e) => e.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top ||
              a.boundingClientRect.left - b.boundingClientRect.left
          );
        hits.forEach((entry, k) => {
          const el = entry.target as HTMLElement;
          el.style.transitionDelay = `${Math.min(k, 8) * 70}ms`;
          el.classList.add('is-in');
          io.unobserve(el);
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
    );
    cards.forEach((c) => io.observe(c));

    return () => {
      io.disconnect();
      grid.classList.remove('is-armed'); // never leave cards hidden if this effect is torn down
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted]);

  const handleChoose = (product: Product) => {
    setSelected(product);
    setSheetOpen(true);
  };

  const jumpToGrid = () => {
    const el = gridRef.current ?? barRef.current;
    if (!el) return;
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 64;
    if (smooth) smooth.scrollTo(el, { offset: -(headerH + 70) });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - headerH - 70, behavior: 'smooth' });
  };

  return (
    <section id="shop" className="relative overflow-x-clip" style={{ background: 'var(--bg)' }}>
      <style>{STYLES}</style>

      {/* ================================ Hero card ================================ */}
      <div className="bg-blush relative">
        <div className="relative mx-auto max-w-content md:px-8">
          <div
            className="relative isolate overflow-hidden rounded-b-2xl md:rounded-2xl"
            style={{ background: 'var(--surface-1)' }}
          >
            <div className="absolute inset-0 -z-10 overflow-hidden">
              <div className="shop-par">
                <div className="shop-zoom absolute inset-0">
                  <Image
                    src={BANNER_IMAGE}
                    alt=""
                    fill
                    priority
                    sizes="(min-width: 1280px) 1200px, 100vw"
                    className="object-cover"
                    style={{ objectPosition: BANNER_FOCUS }}
                  />
                </div>
              </div>
            </div>
            {/* blush wash on the left so the title stays readable over any photo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10"
              style={{
                background:
                  'linear-gradient(90deg, rgba(251,244,236,.96) 0%, rgba(251,244,236,.82) 36%, rgba(251,244,236,.1) 66%, rgba(251,244,236,0) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-24"
              style={{ background: 'linear-gradient(to bottom, rgba(251,244,236,.9), rgba(251,244,236,0))' }}
            />

            <div className="px-5 pb-10 pt-[calc(var(--header-height)+1.25rem)] md:px-12 md:pb-14 md:pt-[calc(var(--header-height)+2rem)]">
              <div className="shop-in flex items-center gap-3" style={{ color: 'var(--accent-deep)' }}>
                <span className="block h-px w-7 md:w-10" style={{ background: 'var(--accent-bright)' }} />
                <span className="text-[10px] font-medium uppercase tracking-[0.26em] md:text-[10.5px]">
                  Our collection
                </span>
              </div>

              <h2
                className="shop-in mt-3 font-display font-normal"
                style={
                  {
                    '--d': '0.08s',
                    fontSize: 'clamp(2.3rem, 9vw, 4.2rem)',
                    lineHeight: 1.02,
                    letterSpacing: '-0.015em',
                    color: 'var(--accent-deep)',
                  } as CSSProperties
                }
              >
                The <em className="h2-italic pr-[0.06em]">Shop</em>
              </h2>

              <p
                className="shop-in mt-3 max-w-[16rem] font-display text-base italic leading-snug text-[var(--fg)] md:mt-4 md:max-w-sm md:text-lg"
                style={{ '--d': '0.16s' } as CSSProperties}
              >
                Choose your cake, your size, your message.
              </p>

              <button
                type="button"
                onClick={jumpToGrid}
                className="shop-hero-btn shop-in mt-6 inline-flex h-10 items-center gap-2.5 rounded-md px-5 text-[13px] font-medium tracking-wide text-[#fbf1e6]"
                style={
                  {
                    '--d': '0.24s',
                    background: 'linear-gradient(180deg,#7d1632,#560d22)',
                    boxShadow: '0 10px 20px -12px rgba(91,15,34,.8), inset 0 1px 0 rgba(255,255,255,.12)',
                  } as CSSProperties
                }
              >
                Explore Collection
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </button>
            </div>

            {/* curved bottom edge on phones: a gold line follows the swoop into the page background */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 56"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 -bottom-px h-7 w-full md:hidden"
            >
              <path d="M0 56 L0 34 C 260 8, 520 2, 760 18 C 1020 34, 1240 22, 1440 6 L1440 56 Z" fill="var(--bg)" />
              <path
                d="M0 34 C 260 8, 520 2, 760 18 C 1020 34, 1240 22, 1440 6"
                fill="none"
                stroke="#a8793a"
                strokeWidth="1.2"
                opacity=".6"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Quiet vertical signature, wide screens only */}
      <p
        aria-hidden="true"
        className="pointer-events-none absolute right-5 top-[52%] hidden select-none text-[10px] uppercase tracking-[0.3em] text-[var(--fg-faint)] xl:block"
        style={{ writingMode: 'vertical-rl' }}
      >
        {SHOP.name}
      </p>

      {/* ================================ Filters ================================ */}
      {/* Solid ivory (no transparency, no blur): products never show through the logo, and it never covers the header */}
      <div
        ref={barRef}
        className="shop-bar sticky z-30 border-b md:static md:border-0"
        style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        <div className="mx-auto max-w-content px-5 py-2.5 md:px-8 md:py-0 md:pt-4">
          <div
            ref={chipsRef}
            role="group"
            aria-label="Filter cakes"
            className="no-scrollbar relative -mx-5 flex gap-2 overflow-x-auto px-5 [-webkit-mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] [mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] md:mx-0 md:flex-wrap md:justify-center md:overflow-visible md:px-0 md:[-webkit-mask-image:none] md:[mask-image:none]"
          >
            {shopFilters.map((f) => (
              <Chip key={f} label={f} icon={FILTER_ICON[f]} active={filter === f} onClick={() => setFilter(f)} />
            ))}
          </div>
        </div>
      </div>

      {/* ================================ Grid ================================ */}
      <div className="mx-auto max-w-content px-4 pb-16 pt-5 md:px-8 md:pb-28 md:pt-8">
        {/* Count + sort (native select = real picker on phones) */}
        <div className="mb-4 flex items-center gap-4 px-1 md:mb-7 md:px-0">
          <p aria-live="polite" className="shrink-0 text-[10.5px] uppercase tracking-[0.2em] text-[var(--fg-muted)]">
            {sorted.length} {sorted.length === 1 ? 'item' : 'items'}
          </p>
          <span
            aria-hidden="true"
            className="h-px flex-1"
            style={{ background: 'linear-gradient(90deg, var(--border-strong), transparent)' }}
          />
          <label className="relative shrink-0">
            <span className="sr-only">Sort by</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="min-h-[40px] appearance-none rounded-md border py-2 pl-3.5 pr-9 text-[13px] font-medium text-[var(--fg)] outline-none transition-colors hover:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] pointer-coarse:min-h-[44px]"
              style={{ background: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              {SORT_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </label>
        </div>

        {sorted.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-[var(--fg-muted)]">No cakes match this filter.</p>
            <button
              type="button"
              onClick={() => setFilter('All')}
              className="shop-btn mt-4 inline-flex h-10 items-center justify-center rounded-md border border-[var(--border-strong)] px-5 text-[11.5px] font-medium uppercase tracking-[0.14em]"
            >
              View all
            </button>
          </div>
        ) : (
          <div
            key={`${view.filter}|${view.sort}`}
            ref={gridRef}
            data-leaving={leaving}
            className="shop-grid grid scroll-mt-[calc(var(--header-height)+5rem)] grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4"
          >
            {sorted.map((product) => (
              <div key={product.id} className="shop-card h-full">
                <ProductCard product={product} onChoose={handleChoose} />
              </div>
            ))}
          </div>
        )}

        <div className="reveal mt-12 text-center md:mt-16">
          <p className="font-display text-xl leading-tight md:text-[1.6rem]">
            Looking for something <em className="h2-italic">custom</em>?
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-6 text-[var(--fg-muted)]">
            Photo cakes, theme cakes and designs built to your brief.
          </p>
          <a
            href="#contact"
            className="shop-btn mt-4 inline-flex h-10 items-center justify-center rounded-md px-6 text-[13px] font-medium tracking-wide"
            style={{
              background: 'linear-gradient(180deg,#7d1632,#560d22)',
              color: '#fbf1e6',
              boxShadow: '0 10px 20px -12px rgba(91,15,34,.8)',
            }}
          >
            Tell us your idea
          </a>
        </div>
      </div>

      <ProductSheet product={selected} open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </section>
  );
}