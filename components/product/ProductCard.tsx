'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import type { Product } from '@/lib/supabase';
import { formatINR } from '@/lib/format';
import { BagIcon, HeartIcon } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

type ProductCardProps = {
  product: Product;
  onChoose: (product: Product) => void;
};

/* -------------------------------------------------------------------------- */
/*  Favourites: stored on this device only (localStorage)                      */
/* -------------------------------------------------------------------------- */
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
      /* storage blocked (private mode): the heart still toggles for this visit */
    }
    if (next && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(10);
  }, [fav, id]);

  return [fav, toggle] as const;
}

/* -------------------------------------------------------------------------- */
/*  Card. All styles live in globals.css (.pc, .pc-img, .pc-quick, .pc-bag).   */
/* -------------------------------------------------------------------------- */
export function ProductCard({ product, onChoose }: ProductCardProps) {
  const [fav, toggleFav] = useFavourite(String(product.id));

  const prices = product.variants.map((v) => v.price);
  const minPrice = prices.length ? Math.min(...prices) : NaN;
  const hasRange = prices.length > 1;
  const inStock = Boolean(product.in_stock);

  return (
    <article
      data-soldout={!inStock}
      className="pc group relative flex h-full flex-col overflow-hidden rounded-[22px] border md:rounded-[26px]"
      style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
    >
      {/* ------------------------------ Image ------------------------------ */}
      <div className="relative aspect-square overflow-hidden md:aspect-[6/5]" style={{ background: 'var(--surface-1)' }}>
        <Image
          src={product.base_image_url}
          alt={product.name}
          fill
          sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className={cn('pc-img object-cover', !inStock && 'opacity-60')}
        />

        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3"
          style={{ background: 'linear-gradient(to top, rgba(59,17,25,0.18), transparent)' }}
        />

        {product.tag && (
          <span
            className="absolute left-2.5 top-2.5 inline-flex max-w-[62%] items-center gap-1.5 rounded-full py-1 pl-2 pr-2.5 text-[10.5px] font-medium uppercase tracking-[0.14em] md:left-3 md:top-3"
            style={{ background: 'rgba(251,244,236,0.95)', color: 'var(--accent-deep)' }}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0" style={{ color: 'var(--accent-bright)' }}>
              <path
                d="M12 0c.7 6.9 5.1 11.3 12 12-6.9.7-11.3 5.1-12 12-.7-6.9-5.1-11.3-12-12C6.9 11.3 11.3 6.9 12 0z"
                fill="currentColor"
              />
            </svg>
            <span className="truncate">{product.tag}</span>
          </span>
        )}

        {/* 44px touch target, 36px visual */}
        <button
          type="button"
          onClick={toggleFav}
          data-on={fav}
          aria-pressed={fav}
          aria-label={fav ? `Remove ${product.name} from favourites` : `Add ${product.name} to favourites`}
          className="pc-fav absolute right-0.5 top-0.5 z-10 flex h-11 w-11 items-center justify-center md:right-1 md:top-1"
        >
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-300"
            style={{
              background: 'rgba(251,244,236,0.95)',
              borderColor: 'var(--border)',
              color: fav ? 'var(--accent)' : 'var(--fg)',
            }}
          >
            <HeartIcon className={cn('pc-heart h-4 w-4', fav && 'fill-current')} />
          </span>
        </button>

        {!inStock && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(251,244,236,0.5)' }}>
            <span
              className="rounded-full border px-4 py-2 text-[10px] font-medium uppercase tracking-[0.24em] text-[var(--fg)]"
              style={{ borderColor: 'var(--border-strong)', background: 'rgba(251,244,236,0.96)' }}
            >
              Sold out
            </span>
          </div>
        )}

        {/* Desktop-only hover pill. Not interactive itself; the stretched button below handles the click. */}
        {inStock && (
          <span
            aria-hidden="true"
            className="pc-quick absolute bottom-3 left-1/2 rounded-full px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.2em] shadow-[0_10px_24px_-10px_rgba(59,17,25,0.5)]"
            style={{ background: 'var(--bg)', color: 'var(--accent-deep)' }}
          >
            Quick add
          </span>
        )}
      </div>

      {/* ------------------------------ Details ------------------------------ */}
      <div className="flex flex-1 flex-col gap-1.5 p-3.5 md:gap-2 md:p-5">
        <h3 className="line-clamp-2 min-h-[2.4em] font-display text-[18px] leading-[1.2] md:min-h-0 md:text-[22px]">
          {/* Stretched button: the whole card is the tap target, the heart sits above it (z-10). */}
          <button
            type="button"
            disabled={!inStock}
            onClick={() => onChoose(product)}
            className="pc-main text-left after:absolute after:inset-0 after:rounded-[22px] after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[var(--accent)] disabled:cursor-not-allowed md:after:rounded-[26px]"
          >
            {product.name}
          </button>
        </h3>

        {product.description && (
          <p className="line-clamp-3 text-[13px] leading-[1.5] text-[var(--fg-muted)] md:line-clamp-2 md:leading-6">
            {product.description}
          </p>
        )}

        {product.eggless_available && (
          <p className="hidden items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[var(--fg-muted)] md:flex">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: '#4f8a5b' }} />
            Eggless option
          </p>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="min-w-0">
            {hasRange && (
              <span className="block text-[10px] uppercase tracking-[0.22em] text-[var(--fg-muted)]">From</span>
            )}
            <span
              className="block font-display text-[19px] tabular-nums md:text-[22px]"
              style={{ color: 'var(--accent-deep)' }}
            >
              {Number.isFinite(minPrice) ? formatINR(minPrice) : '—'}
            </span>
          </div>

          {inStock ? (
            <span
              aria-hidden="true"
              className="pc-bag flex h-11 w-11 shrink-0 items-center justify-center rounded-full md:h-12 md:w-12"
            >
              <BagIcon className="h-[18px] w-[18px]" />
            </span>
          ) : (
            <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--fg-muted)]">Sold out</span>
          )}
        </div>
      </div>
    </article>
  );
}