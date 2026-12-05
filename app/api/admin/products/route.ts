import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/auth';
import { productCreateSchema, productUpdateSchema } from '@/lib/schemas';

function authorized(request: NextRequest) {
  return isAdminRequest(request.headers.get('cookie'));
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const parsed = productCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid product details.' }, { status: 400 });
  try {
    const { data, error } = await getSupabaseServer().from('products').insert(parsed.data).select('*').single();
    if (error) return NextResponse.json({ error: 'Could not create product. Check that its category exists.' }, { status: 400 });
    return NextResponse.json({ product: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Database configuration is unavailable.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const parsed = productUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid product details.' }, { status: 400 });
  const { id, ...updates } = parsed.data;
  if (!Object.keys(updates).length) return NextResponse.json({ error: 'No changes supplied.' }, { status: 400 });
  if (updates.stock_quantity !== undefined && updates.stock_quantity !== null) {
    updates.in_stock = updates.stock_quantity > 0;
  }
  try {
    const { data, error } = await getSupabaseServer().from('products')
      .update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id).select('*').maybeSingle();
    if (error) return NextResponse.json({ error: 'Could not update product.' }, { status: 400 });
    if (!data) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    return NextResponse.json({ product: data });
  } catch {
    return NextResponse.json({ error: 'Database configuration is unavailable.' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const id = new URL(request.url).searchParams.get('id');
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  try {
    const { data, error } = await getSupabaseServer().from('products')
      .update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id).select('id').maybeSingle();
    if (error) return NextResponse.json({ error: 'Could not archive product.' }, { status: 400 });
    if (!data) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Database configuration is unavailable.' }, { status: 503 });
  }
}
