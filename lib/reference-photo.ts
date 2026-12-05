import type { SupabaseClient } from '@supabase/supabase-js';
import type { OrderRow } from '@/lib/supabase';

function getPrivatePhotoPath(value: string): string | null {
  if (!value.startsWith('http')) return value;
  try {
    const url = new URL(value);
    const base = new URL(process.env.SUPABASE_URL || 'https://invalid.local');
    if (url.origin !== base.origin) return null;
    for (const marker of ['/storage/v1/object/sign/reference-photos/', '/storage/v1/object/public/reference-photos/']) {
      const position = url.pathname.indexOf(marker);
      if (position >= 0) return decodeURIComponent(url.pathname.slice(position + marker.length));
    }
  } catch { return null; }
  return null;
}

export async function hydrateReferencePhotoLinks<T extends OrderRow>(orders: T[], supabase: SupabaseClient): Promise<T[]> {
  const paths = new Set<string>();
  for (const order of orders) for (const item of order.items || []) {
    if (item.referencePhotoUrl) {
      const path = getPrivatePhotoPath(item.referencePhotoUrl);
      if (path) paths.add(path);
    }
  }
  const signed = new Map<string, string>();
  if (paths.size) {
    const { data } = await supabase.storage.from('reference-photos').createSignedUrls([...paths], 60 * 60);
    for (const item of data || []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
  }
  return orders.map((order) => ({
    ...order,
    items: (order.items || []).map((item) => {
      if (!item.referencePhotoUrl) return item;
      const path = getPrivatePhotoPath(item.referencePhotoUrl);
      return { ...item, referencePhotoUrl: path ? signed.get(path) || null : null };
    }),
  }));
}
