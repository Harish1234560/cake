import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseServer } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/auth';

const schema = z.object({
  fee: z.number().int().min(0).max(10000),
  free_above: z.number().int().min(1).max(1000000),
  pincodes: z.array(z.string().regex(/^\d{6}$/)).min(1).max(100).refine((values) => new Set(values).size === values.length),
  cod_enabled: z.boolean(),
});

function authorize(request: NextRequest) {
  return isAdminRequest(request.headers.get('cookie'));
}

export async function GET(request: NextRequest) {
  if (!authorize(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    const { data, error } = await getSupabaseServer().from('store_settings').select('key,value').in('key', ['delivery', 'checkout']);
    if (error) return NextResponse.json({ error: 'Could not load store settings.' }, { status: 503 });
    const settings = Object.fromEntries((data || []).map((row) => [row.key, row.value]));
    return NextResponse.json({ delivery: settings.delivery || null, checkout: settings.checkout || null });
  } catch {
    return NextResponse.json({ error: 'Store settings are unavailable.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!authorize(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Check delivery fees, COD setting, and six-digit pincodes.' }, { status: 400 });
  try {
    const { error } = await getSupabaseServer().rpc('admin_update_store_settings', {
      p_delivery: { fee: parsed.data.fee, free_above: parsed.data.free_above, pincodes: parsed.data.pincodes },
      p_checkout: { cod_enabled: parsed.data.cod_enabled },
    });
    if (error) return NextResponse.json({ error: 'Could not save store settings.' }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Store settings are unavailable.' }, { status: 503 });
  }
}
