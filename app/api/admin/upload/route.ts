import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/auth';

const MAX_SIZE = 5 * 1024 * 1024;
const MIME_EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request.headers.get('cookie'))) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File) || !MIME_EXT[file.type] || file.size < 1 || file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'Choose a JPG, PNG, or WebP image up to 5 MB.' }, { status: 400 });
    }
    const path = `${crypto.randomUUID()}.${MIME_EXT[file.type]}`;
    const { data, error } = await getSupabaseServer().storage.from('product-images').upload(path, file, {
      contentType: file.type, upsert: false,
    });
    if (error || !data) return NextResponse.json({ error: 'Image upload failed.' }, { status: 502 });
    const { data: url } = getSupabaseServer().storage.from('product-images').getPublicUrl(data.path);
    return NextResponse.json({ url: url.publicUrl }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Storage configuration is unavailable.' }, { status: 503 });
  }
}
