import { getSupabaseServer } from '@/lib/supabase';
import { AdminSettingsClient } from '@/components/admin/AdminSettingsClient';

type Settings = { delivery: { fee: number; free_above: number; pincodes: string[] } | null; checkout: { cod_enabled: boolean } | null };

export default async function AdminSettingsPage() {
  let settings: Settings = { delivery: null, checkout: null };
  try {
    const { data } = await getSupabaseServer().from('store_settings').select('key,value').in('key', ['delivery', 'checkout']);
    for (const row of data || []) {
      if (row.key === 'delivery') settings.delivery = row.value;
      if (row.key === 'checkout') settings.checkout = row.value;
    }
  } catch { /* The client form reports missing configuration on save. */ }
  return <AdminSettingsClient initial={settings} />;
}
