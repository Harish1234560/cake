import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getSupabaseServer, type OrderRow } from '@/lib/supabase';
import { OrderDetail } from '@/components/order/OrderDetail';
import { SHOP } from '@/lib/config';
import { cookies } from 'next/headers';
import { orderAccessCookieName, verifyOrderAccessToken } from '@/lib/order-access';
import { hydrateReferencePhotoLinks } from '@/lib/reference-photo';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(orderAccessCookieName(id))?.value;
  if (!verifyOrderAccessToken(id, accessToken)) notFound();
  return {
    title: `Order ${id.slice(0, 12)} — ${SHOP.name}`,
    robots: { index: false, follow: false },
  };
}

export default async function OrderPage({ params }: Props) {
  const { id } = await params;

  let order: OrderRow | null = null;
  try {
    const supabase = getSupabaseServer();
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) {
      notFound();
    }
    const [hydrated] = await hydrateReferencePhotoLinks([data as OrderRow], supabase);
    order = hydrated;
  } catch {
    notFound();
  }

  return <OrderDetail order={order!} />;
}
