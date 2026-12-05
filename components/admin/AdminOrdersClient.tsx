'use client';

import { useState } from 'react';
import type { OrderRow, OrderStatus } from '@/lib/supabase';
import { formatINR, formatDate, formatDateTime } from '@/lib/format';
import { PhoneIcon, WhatsAppIcon, CloseIcon, PrintIcon } from '@/components/ui/icons';
import { cn } from '@/lib/utils';
import { SHOP } from '@/lib/config';

type StatusTab = { id: OrderStatus | 'all'; label: string };

const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  received: 'preparing',
  preparing: 'out_for_delivery',
  out_for_delivery: 'delivered',
  delivered: null,
  cancelled: null,
};

const STATUS_COLORS: Record<OrderStatus, string> = {
  received: 'bg-accent/20 text-accent',
  preparing: 'bg-warning/20 text-warning',
  out_for_delivery: 'bg-accent/20 text-accent',
  delivered: 'bg-success/20 text-success',
  cancelled: 'bg-error/20 text-error',
};

export function AdminOrdersClient({
  orders,
  todays,
  statusTabs,
}: {
  orders: OrderRow[];
  todays: OrderRow[];
  statusTabs: StatusTab[];
}) {
  const [tab, setTab] = useState<OrderStatus | 'all'>('all');
  const [selected, setSelected] = useState<OrderRow | null>(null);
  const [localOrders, setLocalOrders] = useState(orders);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'pending' | 'paid'>('all');

  const filtered = localOrders.filter((order) =>
    (tab === 'all' || order.status === tab) &&
    (!dateFilter || order.delivery_date === dateFilter) &&
    (paymentFilter === 'all' || order.payment_status === paymentFilter) &&
    (!search || `${order.order_code} ${order.customer_name} ${order.phone}`.toLowerCase().includes(search.toLowerCase()))
  );
  const pendingCount = localOrders.filter((o) => ['received', 'preparing'].includes(o.status)).length;
  const collectedSales = localOrders.filter((o) => o.payment_status === 'paid').reduce((sum, o) => sum + o.total, 0);
  const outstandingCod = localOrders.filter((o) => o.payment_method === 'cod' && o.payment_status === 'pending' && o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);

  const updateStatus = async (orderId: string, status: OrderStatus, collectCod = false) => {
    const response = await fetch('/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, status, collectCod }),
    });
    if (!response.ok) {
      alert('Could not update the order. Refresh and try again.');
      return;
    }
    const update = (o: OrderRow) => o.id === orderId ? {
      ...o,
      status,
      ...(collectCod ? { payment_status: 'paid' as const, cod_collected_at: new Date().toISOString() } : {}),
    } : o;
    setLocalOrders((prev) => prev.map(update));
    if (selected?.id === orderId) setSelected((prev) => prev ? update(prev) : null);
  };

  return (
    <div className="px-4 md:px-8 pb-12">
      <div className="mx-auto max-w-content">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <Stat label="All orders" value={String(localOrders.length)} />
          <Stat label="New / preparing" value={String(pendingCount)} />
          <Stat label="Collected sales" value={formatINR(collectedSales)} />
          <Stat label="Outstanding COD" value={formatINR(outstandingCod)} />
        </div>
        {todays.length > 0 && (
          <div className="mb-6 border border-accent/30 rounded-card p-4">
            <p className="caption mb-3">Today&apos;s Deliveries ({todays.length})</p>
            <div className="flex flex-wrap gap-2">
              {todays.map((o) => (
                <button
                  key={o.id}
                  onClick={() => setSelected(o)}
                  className="text-xs border border-border rounded-pill px-3 py-2 hover:border-accent transition-colors"
                >
                  {o.order_code} · {o.time_slot} · {formatINR(o.total)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
          <input className="input-field" placeholder="Search order, customer, phone" value={search} onChange={(e) => setSearch(e.target.value)} />
          <input className="input-field" type="date" aria-label="Filter by delivery date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
          <select className="input-field" aria-label="Filter by payment status" value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value as typeof paymentFilter)}>
            <option value="all">All payment statuses</option><option value="pending">Unpaid</option><option value="paid">Collected</option>
          </select>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar mb-6">
          {statusTabs.map((st) => (
            <button
              key={st.id}
              onClick={() => setTab(st.id)}
              className={cn(
                'rounded-pill border px-4 py-2 text-xs uppercase tracking-button transition-all whitespace-nowrap min-h-[40px]',
                tab === st.id
                  ? 'border-accent bg-accent text-background'
                  : 'border-foreground/20 text-muted hover:border-accent'
              )}
            >
              {st.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="text-center text-muted py-12">No orders found.</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((order) => (
              <button
                key={order.id}
                onClick={() => setSelected(order)}
                className="w-full text-left border border-border rounded-card p-4 hover:border-accent transition-colors"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-display text-sm tracking-wider">{order.order_code}</p>
                    <p className="text-xs text-muted truncate">{order.customer_name} · {order.phone}</p>
                    <p className="text-xs text-muted">{formatDate(order.delivery_date)} · {order.time_slot}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm tabular-nums">{formatINR(order.total)}</p>
                    <span className={cn('inline-block rounded-pill px-2 py-1 text-[10px] uppercase tracking-button mt-1', STATUS_COLORS[order.status])}>
                      {order.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {selected && (
          <OrderDetailDrawer
            order={selected}
            onClose={() => setSelected(null)}
            onUpdateStatus={updateStatus}
          />
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="border border-border rounded-card p-4">
    <p className="text-xs uppercase tracking-caption text-muted">{label}</p>
    <p className="font-display text-lg mt-2 tabular-nums">{value}</p>
  </div>;
}

function OrderDetailDrawer({
  order,
  onClose,
  onUpdateStatus,
}: {
  order: OrderRow;
  onClose: () => void;
  onUpdateStatus: (orderId: string, status: OrderStatus, collectCod?: boolean) => void;
}) {
  const nextStatus = NEXT_STATUS[order.status];
  const customerWaUrl = `https://wa.me/${order.phone}?text=${encodeURIComponent(`Hi ${order.customer_name}, regarding your order ${order.order_code}...`)}`;

  return (
    <>
      <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed right-0 top-0 z-[101] h-[100dvh] w-full md:w-[500px] border-l border-border bg-surface overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between border-b border-border px-5 py-4 sticky top-0 glass z-10 no-print">
          <h2 className="font-display text-lg tracking-wider">{order.order_code}</h2>
          <div className="flex gap-2">
            <button onClick={() => window.print()} aria-label="Print" className="icon-btn h-10 w-10">
              <PrintIcon />
            </button>
            <button onClick={onClose} aria-label="Close" className="icon-btn h-10 w-10">
              <CloseIcon />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-6">
          <div className="print-slip space-y-6">
            <div className="space-y-2">
              <p className="caption">Customer</p>
              <p className="text-sm">{order.customer_name}</p>
              <p className="text-sm text-muted">{order.phone}</p>
              <p className="text-sm text-muted">{order.address}</p>
              {order.landmark && <p className="text-sm text-muted">Landmark: {order.landmark}</p>}
              <p className="text-sm text-muted">Pincode: {order.pincode}</p>
            </div>

            <div className="space-y-2">
              <p className="caption">Delivery</p>
              <p className="text-sm">{formatDate(order.delivery_date)}</p>
              <p className="text-sm text-muted">{order.time_slot}</p>
              <p className="text-sm text-muted">
                Payment: {order.payment_method === 'cod' ? 'Cash on Delivery' : 'UPI on Delivery'}
              </p>
              <p className="text-sm text-muted">
                Payment status: {order.payment_status === 'paid' ? 'Collected' : 'Unpaid'}
                {order.payment_method === 'cod' && order.payment_status !== 'paid' ? ` · Outstanding ${formatINR(order.total)}` : ''}
              </p>
              {order.notes && <p className="text-sm text-muted">Notes: {order.notes}</p>}
            </div>

            <div className="space-y-2">
              <p className="caption">Items</p>
              <ul className="space-y-2">
                {order.items.map((item, i) => (
                  <li key={i} className="text-sm">
                    <p>{item.qty}x {item.name} ({item.variantLabel})</p>
                    {item.flavour && <p className="text-xs text-muted">{item.flavour}</p>}
                    {item.eggless && <p className="text-xs text-accent">Eggless</p>}
                    {item.messageOnCake && <p className="text-xs text-muted">&ldquo;{item.messageOnCake}&rdquo;</p>}
                    {item.referencePhotoUrl && (
                      <a href={item.referencePhotoUrl} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-accent hover:underline">Reference photo</a>
                    )}
                    <p className="tabular-nums text-muted">{formatINR(item.lineTotal)}</p>
                  </li>
                ))}
              </ul>
              <div className="border-t border-border pt-2 mt-2 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Subtotal</span>
                  <span className="tabular-nums">{formatINR(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Delivery</span>
                  <span className="tabular-nums">{order.delivery_fee === 0 ? 'Free' : formatINR(order.delivery_fee)}</span>
                </div>
                <div className="flex justify-between font-display text-lg pt-1">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(order.total)}</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-muted">Placed: {formatDateTime(order.created_at)}</p>
            {order.status_history && order.status_history.length > 0 && (
              <div className="space-y-2">
                <p className="caption">Status history</p>
                {order.status_history.map((entry, index) => (
                  <p key={`${entry.created_at}-${index}`} className="text-xs text-muted">
                    {entry.new_status.replace(/_/g, ' ')} · {formatDateTime(entry.created_at)} · {entry.actor_label}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="no-print space-y-4">
            <div className="flex gap-2">
              <a href={`tel:${order.phone}`} className="pill-btn flex-1 text-xs">
                <PhoneIcon className="h-4 w-4" /> Call
              </a>
              <a href={customerWaUrl} target="_blank" rel="noopener noreferrer" className="pill-btn flex-1 text-xs">
                <WhatsAppIcon className="h-4 w-4" /> WhatsApp
              </a>
            </div>

            <div className="space-y-2">
              <p className="caption">Status: {order.status.replace(/_/g, ' ')}</p>
              {nextStatus && (
                <button
                  onClick={() => onUpdateStatus(order.id, nextStatus)}
                  className="pill-btn pill-btn-primary w-full"
                >
                  Mark as {nextStatus.replace(/_/g, ' ')}
                </button>
              )}
              {order.status !== 'cancelled' && order.status !== 'delivered' && (
                <button
                  onClick={() => {
                    if (confirm('Cancel this order?')) onUpdateStatus(order.id, 'cancelled');
                  }}
                  className="pill-btn w-full text-error border-error/30"
                >
                  Cancel Order
                </button>
              )}
              {order.payment_method === 'cod' && order.payment_status !== 'paid' &&
                (order.status === 'out_for_delivery' || order.status === 'delivered') && (
                  <button
                    onClick={() => onUpdateStatus(order.id, order.status, true)}
                    className="pill-btn w-full"
                  >
                    Record COD collection · {formatINR(order.total)}
                  </button>
                )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
