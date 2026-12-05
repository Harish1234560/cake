import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase';
import { checkoutSchema } from '@/lib/schemas';
import { rateLimit } from '@/lib/rate-limit';
import { createOrderAccessToken, orderAccessCookieName } from '@/lib/order-access';

function referencePhotoPath(urlValue: string | null): string | null {
  if (!urlValue) return null;
  const url = new URL(urlValue);
  const projectUrl = new URL(process.env.SUPABASE_URL!);
  if (url.origin !== projectUrl.origin) throw new Error('Invalid reference photo origin.');
  const markers = ['/storage/v1/object/sign/reference-photos/', '/storage/v1/object/public/reference-photos/'];
  const marker = markers.find((candidate) => url.pathname.includes(candidate));
  if (!marker) throw new Error('Invalid reference photo bucket.');
  const path = decodeURIComponent(url.pathname.slice(url.pathname.indexOf(marker) + marker.length));
  if (!path || path.split('/').some((part) => part === '..')) throw new Error('Invalid reference photo path.');
  return path;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const limited = rateLimit(`orders:${ip}`, 10, 60 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 });

  try {
    const parsed = checkoutSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
    }
    const data = parsed.data;
    let referencePaths: (string | null)[];
    try { referencePaths = data.items.map((item) => referencePhotoPath(item.referencePhotoUrl)); }
    catch { return NextResponse.json({ error: 'A reference photo link is invalid or expired. Please upload it again.' }, { status: 400 }); }

    // Validate capability configuration before the transactional database write.
    createOrderAccessToken('configuration-check');
    const supabase = getSupabaseServer();
    const { data: result, error } = await supabase.rpc('create_cod_order', {
      p_request_id: data.idempotencyKey,
      p_customer: {
        customer_name: data.customerName,
        phone: data.phone,
        address: data.address,
        landmark: data.landmark || null,
        pincode: data.pincode,
        payment_method: 'cod',
      },
      p_items: data.items.map((item, index) => ({
        productId: item.productId,
        variantLabel: item.variantLabel,
        qty: item.qty,
        eggless: item.eggless,
        flavour: item.flavour,
        messageOnCake: item.messageOnCake,
        referencePhotoUrl: referencePaths[index],
      })),
      p_delivery_date: data.deliveryDate,
      p_time_slot: data.timeSlot,
      p_notes: data.notes || null,
    });

    if (error) {
      if (error.code === '22023') return NextResponse.json({ error: 'Order details are invalid or a product is unavailable. Please refresh your bag and try again.' }, { status: 400 });
      return NextResponse.json({ error: 'Could not place order. Please retry.' }, { status: 500 });
    }
    const order = Array.isArray(result) ? result[0] : result;
    if (!order?.order_id || !order.order_code) return NextResponse.json({ error: 'Could not place order.' }, { status: 500 });

    const response = NextResponse.json({
      orderId: order.order_id,
      orderCode: order.order_code,
      subtotal: order.subtotal,
      deliveryFee: order.delivery_fee,
      total: order.total,
    });
    response.cookies.set(orderAccessCookieName(order.order_id), createOrderAccessToken(order.order_id), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: `/order/${order.order_id}`,
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.json({ error: 'Checkout is not configured or temporarily unavailable.' }, { status: 503 });
  }
}
