'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import Image from 'next/image';
import type { Product } from '@/lib/supabase';
import { formatINR } from '@/lib/format';
import { BagIcon, HeartIcon } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

type ProductCardProps = {
  product: Product;
  onChoose: (product: Product) => void;
  /** Category name (optional) */
  categoryLabel?: string;
  /** Wider card in the desktop 4 + 3 rhythm */
  wide?: boolean;
};

/* ---------------------- Favourites (this device only) ---------------------- */
const FAV_KEY = 'mg:favourites';

function readFavs(): string[] {
  try {
    const raw = window.localStorage.getItem(FAV_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function useFavourite(id: string) {
  const [fav, setFav] = useState(false);
  useEffect(() => {
    setFav(readFavs().includes(id));
  }, [id]);
  const toggle = useCallback(() => {
    const next = !fav;
    setFav(next);
    try {
      const set = new Set(readFavs());
      if (next) set.add(id);
      else set.delete(id);
      window.localStorage.setItem(FAV_KEY, JSON.stringify([...set]));
    } catch {
      /* storage blocked: the heart still toggles for this visit */
    }
    if (next && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(10);
  }, [fav, id]);
  return [fav, toggle] as const;
}

/* ------------- 3D pointer tilt (fine pointers only, rAF-batched) ------------- */
function useTilt<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const s = useRef<{ rect: DOMRect | null; raf: number }>({ rect: null, raf: 0 });

  const onPointerEnter = (e: ReactPointerEvent<T>) => {
    if (e.pointerType !== 'mouse') return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    s.current.rect = e.currentTarget.getBoundingClientRect();
  };
  const onPointerMove = (e: ReactPointerEvent<T>) => {
    const r = s.current.rect;
    const el = ref.current;
    if (!r || !el) return;
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) - 0.5;
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) - 0.5;
    cancelAnimationFrame(s.current.raf);
    s.current.raf = requestAnimationFrame(() => {
      el.style.setProperty('--rx', `${(-y * 5).toFixed(2)}deg`);
      el.style.setProperty('--ry', `${(x * 6).toFixed(2)}deg`);
      el.style.setProperty('--px', x.toFixed(3));
      el.style.setProperty('--py', y.toFixed(3));
      el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
    });
  };
  const onPointerLeave = () => {
    cancelAnimationFrame(s.current.raf);
    s.current.rect = null;
    const el = ref.current;
    if (!el) return;
    ['--rx', '--ry', '--px', '--py', '--mx', '--my'].forEach((p) => el.style.removeProperty(p));
  };
  useEffect(() => () => cancelAnimationFrame(s.current.raf), []);
  return { ref, onPointerEnter, onPointerMove, onPointerLeave };
}

/* ------------------------------- Ornaments ------------------------------- */
function Fleur({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 20" className={className} aria-hidden="true">
      <path d="M20 2c1.4 3.2 3.6 5 7 5.6-3.4.6-5.6 2.4-7 5.6-1.4-3.2-3.6-5-7-5.6 3.4-.6 5.6-2.4 7-5.6Z" fill="currentColor" />
      <path d="M3 8h8M29 8h8" stroke="currentColor" strokeWidth=".9" strokeLinecap="round" />
    </svg>
  );
}

function OrnDivider({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 10" preserveAspectRatio="xMidYMid meet" className={className} aria-hidden="true">
      <path d="M2 5H50M70 5H118" stroke="currentColor" strokeWidth=".8" strokeLinecap="round" />
      <path d="M60 .8c.9 2 2.2 3.3 4.4 4.2-2.2.9-3.5 2.2-4.4 4.2-.9-2-2.2-3.3-4.4-4.2 2.2-.9 3.5-2.2 4.4-4.2Z" fill="currentColor" />
    </svg>
  );
}

/* --------------------------------- Card --------------------------------- */
export function ProductCard({ product, onChoose, categoryLabel, wide = false }: ProductCardProps) {
  const [fav, toggleFav] = useFavourite(String(product.id));
  const tilt = useTilt<HTMLElement>();

  const prices = product.variants.map((v) => v.price);
  const minPrice = prices.length ? Math.min(...prices) : NaN;
  const hasRange = prices.length > 1;
  const inStock = Boolean(product.in_stock);

  return (
    <article
      ref={tilt.ref}
      onPointerEnter={tilt.onPointerEnter}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      data-soldout={!inStock}
      data-wide={wide}
      className="mgc"
    >
      {/* Whole card opens the product sheet (size, flavour, add to bag) */}
      <button
        type="button"
        className="mgc-hit"
        disabled={!inStock}
        onClick={() => onChoose(product)}
        aria-label={
          inStock
            ? `${product.name}${categoryLabel ? `, ${categoryLabel}` : ''}: choose options and add to bag`
            : `${product.name}: sold out`
        }
      />

      <Fleur className="mgc-crest" />

      {/* ------------------------------ Image ------------------------------ */}
      <div className="mgc-media">
        <div className="mgc-par">
          <Image
            src={product.base_image_url}
            alt={product.name}
            fill
            sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 34vw"
            className="mgc-img"
          />
        </div>

        {product.tag && <span className="mgc-tag">{product.tag}</span>}

        <button
          type="button"
          onClick={toggleFav}
          data-on={fav}
          aria-pressed={fav}
          aria-label={fav ? `Remove ${product.name} from favourites` : `Add ${product.name} to favourites`}
          className="mgc-fav"
        >
          <span>
            <HeartIcon className={cn('mgc-heart h-[17px] w-[17px]', fav && 'fill-current')} />
          </span>
        </button>

        {!inStock && (
          <div className="absolute inset-0 z-[2] flex items-center justify-center" style={{ background: 'rgba(250,246,239,.45)' }}>
            <span
              className="rounded-full border px-4 py-2 text-[10px] font-medium uppercase tracking-[0.24em]"
              style={{ borderColor: 'rgba(196,164,106,.6)', background: 'rgba(250,246,239,.96)', color: 'var(--mg-cocoa)' }}
            >
              Sold out
            </span>
          </div>
        )}
      </div>

      {/* ------------------------------ Details ------------------------------ */}
      <div className="mgc-body">
        <Fleur className="mgc-orn" />
        <h3 className="mgc-name">{product.name}</h3>
        <OrnDivider className="mgc-div" />
        {product.description && <p className="mgc-desc">{product.description}</p>}

        <p className="mgc-price">
          {hasRange && <span className="mgc-from">From</span>}
          {Number.isFinite(minPrice) ? formatINR(minPrice) : '—'}
        </p>

        {inStock ? (
          <div className="mgc-actions" aria-hidden="true">
            <span className="mg-btn mgc-add">
              Add to Bag
              <svg className="mg-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </span>
            <span className="mgc-bagicon">
              <BagIcon />
            </span>
          </div>
        ) : (
          <p className="mgc-soldout mt-3">Sold out</p>
        )}
      </div>
    </article>
  );
}