import { getSupabaseServer, type OrderRow, type OrderStatus } from '@/lib/supabase';
import { AdminOrdersClient } from '@/components/admin/AdminOrdersClient';
import { hydrateReferencePhotoLinks } from '@/lib/reference-photo';

const STATUS_TABS: { id: OrderStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'received', label: 'Received' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'out_for_delivery', label: 'Out for Delivery' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default async function AdminOrdersPage() {
  let orders: OrderRow[] = [];
  try {
    const supabase = getSupabaseServer();
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) {
      const orderRows = data as OrderRow[];
      if (orderRows.length) {
        const { data: history } = await supabase.from('order_status_history').select('order_id,old_status,new_status,actor_label,note,created_at')
          .in('order_id', orderRows.map((order) => order.id)).order('created_at', { ascending: false });
        const grouped = new Map<string, NonNullable<OrderRow['status_history']>>();
        for (const item of history || []) grouped.set(item.order_id, [...(grouped.get(item.order_id) || []), item]);
        const withHistory = orderRows.map((order) => ({ ...order, status_history: grouped.get(order.id) || [] }));
        orders = await hydrateReferencePhotoLinks(withHistory, supabase);
      } else orders = orderRows;
    }
  } catch {
    // database not yet configured
  }

  const today = new Date().toISOString().split('T')[0];
  const todays = orders.filter((o) => o.delivery_date === today);

  return <AdminOrdersClient orders={orders} todays={todays} statusTabs={STATUS_TABS} />;
}
