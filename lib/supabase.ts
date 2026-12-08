import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;
let publicClient: SupabaseClient | null = null;

export function getSupabaseServer(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Supabase server configuration is missing required environment variables.');
  }
  try {
    const parsed = new URL(url);
    if (!['https:', 'http:'].includes(parsed.protocol) || !parsed.hostname) throw new Error();
  } catch {
    throw new Error('Supabase server configuration is invalid.');
  }
  client = createClient(url, key, {
    auth: { persistSession: false },
  });
  return client;
}

export function getSupabasePublicServer(): SupabaseClient {
  if (publicClient) return publicClient;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('Supabase public catalog configuration is missing required environment variables.');
  }
  try {
    const parsed = new URL(url);
    if (!['https:', 'http:'].includes(parsed.protocol) || !parsed.hostname) throw new Error();
  } catch {
    throw new Error('Supabase public catalog configuration is invalid.');
  }
  publicClient = createClient(url, key, {
    auth: { persistSession: false },
  });
  return publicClient;
}

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  base_image_url: string;
  gallery: string[] | null;
  tag: string | null;
  featured: boolean;
  in_stock: boolean;
  eggless_available: boolean;
  eggless_extra_price: number;
  allows_message: boolean;
  allows_photo: boolean;
  lead_time_hours: number;
  variants: { label: string; price: number }[];
  flavours: string[] | null;
  sort_order: number;
  is_active: boolean;
  stock_quantity: number | null;
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
};

export type OrderStatus = 'received' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled';

export type OrderRow = {
  id: string;
  order_code: string;
  customer_name: string;
  phone: string;
  address: string;
  landmark: string | null;
  pincode: string;
  delivery_date: string;
  time_slot: string;
  payment_method: string;
  payment_status: 'pending' | 'paid' | 'refunded';
  cod_collected_at: string | null;
  items: CartLineDB[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  notes: string | null;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  status_history?: { old_status: OrderStatus | null; new_status: OrderStatus; actor_label: string; note: string | null; created_at: string }[];
};

export type CartLineDB = {
  productId: string;
  name: string;
  image: string;
  variantLabel: string;
  unitPrice: number;
  flavour: string | null;
  eggless: boolean;
  messageOnCake: string | null;
  referencePhotoUrl: string | null;
  qty: number;
  lineTotal: number;
};

export type EnquiryRow = {
  id: string;
  name: string;
  phone: string;
  occasion: string;
  message: string;
  created_at: string;
};
