import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { data, error } = await getSupabaseServer().from('store_settings').select('key,value').in('key', ['delivery', 'checkout']);
    if (error) return NextResponse.json({ error: 'Store configuration unavailable.' }, { status: 503 });
    const settings = Object.fromEntries((data || []).map((row) => [row.key, row.value]));
    if (!settings.delivery || !settings.checkout) return NextResponse.json({ error: 'Store configuration unavailable.' }, { status: 503 });
    return NextResponse.json({
      fee: settings.delivery.fee,
      freeAbove: settings.delivery.free_above,
      pincodes: settings.delivery.pincodes,
      codEnabled: settings.checkout.cod_enabled,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Store configuration unavailable.' }, { status: 503 });
  }
}
