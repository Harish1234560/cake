import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/auth';
import { z } from 'zod';

const categorySchema = z.object({
  slug: z.string().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional().default(''),
  image_url: z.string().url().optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request.headers.get('cookie'))) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const parsed = categorySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid category details.' }, { status: 400 });
  try {
    const { data, error } = await getSupabaseServer().from('categories').insert(parsed.data).select('*').single();
    if (error) return NextResponse.json({ error: 'Could not create category.' }, { status: 400 });
    return NextResponse.json({ category: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Database configuration is unavailable.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request.headers.get('cookie'))) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const body = await request.json().catch(() => null);
  const id = z.string().uuid().safeParse(body?.id);
  const parsed = categorySchema.partial().safeParse(body);
  if (!id.success || !parsed.success || !Object.keys(parsed.data).length) return NextResponse.json({ error: 'Invalid category details.' }, { status: 400 });
  try {
    const { data, error } = await getSupabaseServer().from('categories')
      .update({ ...parsed.data, updated_at: new Date().toISOString() }).eq('id', id.data).select('*').maybeSingle();
    if (error) return NextResponse.json({ error: 'Could not update category. Existing products retain their category.' }, { status: 400 });
    if (!data) return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
    return NextResponse.json({ category: data });
  } catch {
    return NextResponse.json({ error: 'Database configuration is unavailable.' }, { status: 503 });
  }
}
