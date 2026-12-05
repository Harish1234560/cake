-- Extend the existing Maison Gateaux schema without discarding historical orders.
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO categories (slug, name)
SELECT DISTINCT category, initcap(replace(category, '-', ' ')) FROM products
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE products ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_quantity integer;
ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_category_fkey;
ALTER TABLE products ADD CONSTRAINT products_category_fkey
  FOREIGN KEY (category) REFERENCES categories(slug) ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_stock_quantity_nonnegative;
ALTER TABLE products ADD CONSTRAINT products_stock_quantity_nonnegative
  CHECK (stock_quantity IS NULL OR stock_quantity >= 0);
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_stock_state_consistent;
ALTER TABLE products ADD CONSTRAINT products_stock_state_consistent
  CHECK (stock_quantity IS NULL OR stock_quantity > 0 OR NOT in_stock);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key uuid UNIQUE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS request_fingerprint text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending'
  CHECK (payment_status IN ('pending', 'paid', 'refunded'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cod_collected_at timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cod_collected_by text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS inventory_restocked_at timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  image_url text,
  variant_label text NOT NULL,
  flavour text,
  eggless boolean NOT NULL DEFAULT false,
  message_on_cake text,
  reference_photo_url text,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  unit_price integer NOT NULL CHECK (unit_price >= 0),
  line_total integer NOT NULL CHECK (line_total >= 0),
  stock_tracked boolean NOT NULL DEFAULT false,
  import_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS import_key text;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS stock_tracked boolean NOT NULL DEFAULT false;

-- Backfill normalized snapshots while preserving the existing JSON order representation.
INSERT INTO order_items (order_id, product_id, product_name, image_url, variant_label, flavour,
                         eggless, message_on_cake, reference_photo_url, quantity, unit_price, line_total, import_key)
SELECT o.id,
       CASE WHEN item->>'productId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            THEN (SELECT p.id FROM products p WHERE p.id = (item->>'productId')::uuid LIMIT 1)
            ELSE NULL END,
       COALESCE(item->>'name', 'Legacy product'),
       item->>'image',
       COALESCE(item->>'variantLabel', 'Standard'),
       NULLIF(item->>'flavour', ''),
       COALESCE((item->>'eggless')::boolean, false),
       NULLIF(item->>'messageOnCake', ''),
       NULLIF(item->>'referencePhotoUrl', ''),
       GREATEST(1, COALESCE((item->>'qty')::integer, 1)),
       GREATEST(0, COALESCE((item->>'unitPrice')::integer, 0)),
       GREATEST(0, COALESCE((item->>'lineTotal')::integer, 0)),
       'bolt-export-' || expanded.ordinality::text
FROM orders o CROSS JOIN LATERAL jsonb_array_elements(COALESCE(o.items, '[]'::jsonb)) WITH ORDINALITY AS expanded(item, ordinality)
WHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.id);

CREATE TABLE IF NOT EXISTS order_status_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  old_status order_status,
  new_status order_status NOT NULL,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_label text NOT NULL DEFAULT 'system',
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payment_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
  amount integer NOT NULL CHECK (amount > 0),
  method text NOT NULL DEFAULT 'cash' CHECK (method IN ('cash', 'upi')),
  collected_by text NOT NULL,
  collected_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('customer', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS store_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO store_settings (key, value) VALUES
  ('delivery', '{"fee":60,"free_above":1500,"pincodes":["400050","400051","400052","400053","400054","400055"]}'::jsonb),
  ('checkout', '{"cod_enabled":true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_order_items_import_key ON order_items(order_id, import_key);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_idempotency ON orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_order_history_order_time ON order_status_history(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_active_category ON products(is_active, category, sort_order);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-images', 'product-images', true, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

-- Customer reference photos can contain personal images. Keep them private and issue short-lived signed URLs.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('reference-photos', 'reference-photos', false, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];
DROP POLICY IF EXISTS public_upload_reference_photos ON storage.objects;
DROP POLICY IF EXISTS public_read_reference_photos ON storage.objects;

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_settings ENABLE ROW LEVEL SECURITY;

-- The trusted service_role bypasses RLS. Do not retain broad USING(true) policies on private rows.
DROP POLICY IF EXISTS service_all_orders ON orders;
DROP POLICY IF EXISTS service_all_enquiries ON enquiries;

DROP POLICY IF EXISTS public_read_products ON products;
DROP POLICY IF EXISTS products_public_active ON products;
CREATE POLICY products_public_active ON products FOR SELECT TO anon, authenticated USING (is_active);
DROP POLICY IF EXISTS categories_public_active ON categories;
CREATE POLICY categories_public_active ON categories FOR SELECT TO anon, authenticated USING (is_active);

DROP POLICY IF EXISTS profiles_read_own ON profiles;
CREATE POLICY profiles_read_own ON profiles FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));
DROP POLICY IF EXISTS profiles_update_own ON profiles;
CREATE POLICY profiles_update_own ON profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));
DROP POLICY IF EXISTS roles_read_own ON user_roles;
CREATE POLICY roles_read_own ON user_roles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
-- No client role write policy: assignment is restricted to trusted server/database operators.
DROP POLICY IF EXISTS orders_read_own ON orders;
CREATE POLICY orders_read_own ON orders FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS order_items_read_own ON order_items;
CREATE POLICY order_items_read_own ON order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid())));
DROP POLICY IF EXISTS order_history_read_own ON order_status_history;
CREATE POLICY order_history_read_own ON order_status_history FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid())));

GRANT SELECT ON categories, products TO anon, authenticated;
GRANT SELECT, UPDATE ON profiles TO authenticated;
GRANT SELECT ON user_roles, orders, order_items, order_status_history TO authenticated;
GRANT ALL ON categories, products, orders, order_items, order_status_history, payment_collections,
  profiles, user_roles, store_settings TO service_role;
REVOKE ALL ON payment_collections, store_settings FROM anon, authenticated;

CREATE SEQUENCE IF NOT EXISTS maison_order_number_seq;
GRANT USAGE, SELECT ON SEQUENCE maison_order_number_seq TO service_role;
DO $$
DECLARE status_history_seq text;
BEGIN
  status_history_seq := pg_get_serial_sequence('public.order_status_history', 'id');
  IF status_history_seq IS NOT NULL THEN EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE %s TO service_role', status_history_seq); END IF;
END $$;
DROP FUNCTION IF EXISTS generate_order_code();
SELECT setval('maison_order_number_seq', GREATEST(1, COALESCE((
  SELECT max(NULLIF(regexp_replace(order_code, '^.*-', ''), '')::bigint) FROM orders
  WHERE order_code ~ '-[0-9]+$'
), 0)), true);

CREATE OR REPLACE FUNCTION create_cod_order(
  p_request_id uuid,
  p_customer jsonb,
  p_items jsonb,
  p_delivery_date date,
  p_time_slot text,
  p_notes text DEFAULT NULL
) RETURNS TABLE(order_id uuid, order_code text, subtotal integer, delivery_fee integer, total integer)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_fingerprint text;
  v_existing orders%ROWTYPE;
  v_setting jsonb;
  v_checkout jsonb;
  v_subtotal integer := 0;
  v_fee integer;
  v_order_id uuid;
  v_code text;
  v_item jsonb;
  v_product products%ROWTYPE;
  v_variant jsonb;
  v_qty integer;
  v_unit integer;
  v_line integer;
  v_max_lead integer := 6;
  v_verified jsonb := '[]'::jsonb;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  IF p_request_id IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 30 THEN
    RAISE EXCEPTION 'invalid checkout request' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(p_customer->>'payment_method', 'cod') <> 'cod' THEN
    RAISE EXCEPTION 'only cash on delivery is currently supported' USING ERRCODE = '22023';
  END IF;
  v_fingerprint := md5(p_customer::text || p_items::text || p_delivery_date::text || p_time_slot);
  PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  SELECT * INTO v_existing FROM orders WHERE idempotency_key = p_request_id;
  IF FOUND THEN
    IF v_existing.request_fingerprint IS DISTINCT FROM v_fingerprint THEN
      RAISE EXCEPTION 'idempotency key reused with different order data' USING ERRCODE = '22023';
    END IF;
    RETURN QUERY SELECT v_existing.id, v_existing.order_code, v_existing.subtotal, v_existing.delivery_fee, v_existing.total;
    RETURN;
  END IF;
  SELECT value INTO v_setting FROM store_settings WHERE key = 'delivery';
  SELECT value INTO v_checkout FROM store_settings WHERE key = 'checkout';
  IF COALESCE((v_checkout->>'cod_enabled')::boolean, false) IS NOT TRUE THEN RAISE EXCEPTION 'COD checkout unavailable' USING ERRCODE = '22023'; END IF;
  IF v_setting IS NULL OR NOT (v_setting->'pincodes' ? (p_customer->>'pincode')) THEN
    RAISE EXCEPTION 'delivery area unavailable' USING ERRCODE = '22023';
  END IF;
  IF p_time_slot NOT IN ('10:00 AM - 12:00 PM','12:00 PM - 2:00 PM','2:00 PM - 4:00 PM','4:00 PM - 6:00 PM','6:00 PM - 8:00 PM') THEN
    RAISE EXCEPTION 'invalid delivery slot' USING ERRCODE = '22023';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'qty')::integer;
    IF v_qty NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'invalid quantity' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_product FROM products WHERE id = (v_item->>'productId')::uuid FOR UPDATE;
    IF NOT FOUND OR NOT v_product.is_active OR NOT v_product.in_stock THEN RAISE EXCEPTION 'product unavailable' USING ERRCODE = '22023'; END IF;
    IF v_product.stock_quantity IS NOT NULL AND v_product.stock_quantity < v_qty THEN RAISE EXCEPTION 'insufficient stock for %', v_product.name USING ERRCODE = '22023'; END IF;
    v_max_lead := GREATEST(v_max_lead, v_product.lead_time_hours);
    SELECT value INTO v_variant FROM jsonb_array_elements(v_product.variants) WHERE value->>'label' = v_item->>'variantLabel' LIMIT 1;
    IF v_variant IS NULL THEN RAISE EXCEPTION 'invalid product variant' USING ERRCODE = '22023'; END IF;
    IF COALESCE((v_item->>'eggless')::boolean, false) AND NOT v_product.eggless_available THEN RAISE EXCEPTION 'eggless option unavailable' USING ERRCODE = '22023'; END IF;
    IF NULLIF(v_item->>'flavour', '') IS NOT NULL AND NOT (COALESCE(v_product.flavours, ARRAY[]::text[]) @> ARRAY[v_item->>'flavour']) THEN RAISE EXCEPTION 'invalid flavour' USING ERRCODE = '22023'; END IF;
    IF NULLIF(v_item->>'messageOnCake', '') IS NOT NULL AND NOT v_product.allows_message THEN RAISE EXCEPTION 'cake messages are unavailable' USING ERRCODE = '22023'; END IF;
    IF NULLIF(v_item->>'referencePhotoUrl', '') IS NOT NULL AND NOT v_product.allows_photo THEN RAISE EXCEPTION 'reference photos are unavailable' USING ERRCODE = '22023'; END IF;
    v_unit := (v_variant->>'price')::integer + CASE WHEN COALESCE((v_item->>'eggless')::boolean, false) THEN v_product.eggless_extra_price ELSE 0 END;
    v_line := v_unit * v_qty;
    v_subtotal := v_subtotal + v_line;
    v_verified := v_verified || jsonb_build_array(jsonb_build_object(
      'productId', v_product.id, 'name', v_product.name, 'image', v_product.base_image_url,
      'variantLabel', v_variant->>'label', 'unitPrice', v_unit, 'flavour', NULLIF(v_item->>'flavour',''),
      'eggless', COALESCE((v_item->>'eggless')::boolean,false), 'messageOnCake', NULLIF(v_item->>'messageOnCake',''),
      'referencePhotoUrl', NULLIF(v_item->>'referencePhotoUrl',''), 'qty', v_qty, 'lineTotal', v_line,
      'stockTracked', v_product.stock_quantity IS NOT NULL));
    IF v_product.stock_quantity IS NOT NULL THEN
      UPDATE products SET stock_quantity = stock_quantity - v_qty,
        in_stock = (stock_quantity - v_qty) > 0, updated_at = now() WHERE id = v_product.id;
    END IF;
  END LOOP;
  IF p_delivery_date < (current_date + GREATEST(1, CEIL(v_max_lead / 24.0)::integer)) THEN RAISE EXCEPTION 'delivery date too soon' USING ERRCODE = '22023'; END IF;
  v_fee := CASE WHEN v_subtotal >= (v_setting->>'free_above')::integer THEN 0 ELSE (v_setting->>'fee')::integer END;
  v_code := 'MG-' || to_char(current_date, 'YYYYMMDD') || '-' || lpad(nextval('maison_order_number_seq')::text, 5, '0');
  INSERT INTO orders (order_code, idempotency_key, request_fingerprint, customer_name, phone, address, landmark,
    pincode, delivery_date, time_slot, payment_method, payment_status, items, subtotal, delivery_fee, total, notes, status)
  VALUES (v_code, p_request_id, v_fingerprint, p_customer->>'customer_name', p_customer->>'phone',
    p_customer->>'address', NULLIF(p_customer->>'landmark',''), p_customer->>'pincode', p_delivery_date,
    p_time_slot, 'cod', 'pending', v_verified, v_subtotal, v_fee, v_subtotal + v_fee,
    NULLIF(p_notes,''), 'received') RETURNING id INTO v_order_id;
  INSERT INTO order_items (order_id, product_id, product_name, image_url, variant_label, flavour, eggless,
    message_on_cake, reference_photo_url, quantity, unit_price, line_total, stock_tracked)
  SELECT v_order_id, (item->>'productId')::uuid, item->>'name', item->>'image', item->>'variantLabel',
    NULLIF(item->>'flavour',''), (item->>'eggless')::boolean, NULLIF(item->>'messageOnCake',''),
    NULLIF(item->>'referencePhotoUrl',''), (item->>'qty')::integer, (item->>'unitPrice')::integer, (item->>'lineTotal')::integer,
    COALESCE((item->>'stockTracked')::boolean, false)
  FROM jsonb_array_elements(v_verified) item;
  INSERT INTO order_status_history (order_id, old_status, new_status, actor_label) VALUES (v_order_id, NULL, 'received', 'checkout');
  RETURN QUERY SELECT v_order_id, v_code, v_subtotal, v_fee, v_subtotal + v_fee;
END;
$$;

CREATE OR REPLACE FUNCTION admin_update_store_settings(p_delivery jsonb, p_checkout jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501'; END IF;
  IF COALESCE(jsonb_typeof(p_delivery), '') <> 'object' OR NOT (p_delivery ? 'fee') OR NOT (p_delivery ? 'free_above') OR NOT (p_delivery ? 'pincodes') THEN RAISE EXCEPTION 'invalid delivery settings' USING ERRCODE = '22023'; END IF;
  IF (p_delivery->>'fee')::integer NOT BETWEEN 0 AND 10000 OR (p_delivery->>'free_above')::integer NOT BETWEEN 1 AND 1000000 THEN RAISE EXCEPTION 'invalid delivery fees' USING ERRCODE = '22023'; END IF;
  IF jsonb_typeof(p_delivery->'pincodes') <> 'array' THEN RAISE EXCEPTION 'invalid delivery pincodes' USING ERRCODE = '22023'; END IF;
  IF jsonb_array_length(p_delivery->'pincodes') NOT BETWEEN 1 AND 100 OR EXISTS (
    SELECT 1 FROM jsonb_array_elements_text(p_delivery->'pincodes') AS pins(value) WHERE value !~ '^\d{6}$'
  ) THEN RAISE EXCEPTION 'invalid delivery pincodes' USING ERRCODE = '22023'; END IF;
  IF COALESCE(jsonb_typeof(p_checkout), '') <> 'object' OR COALESCE(jsonb_typeof(p_checkout->'cod_enabled'), '') <> 'boolean' THEN RAISE EXCEPTION 'invalid checkout settings' USING ERRCODE = '22023'; END IF;
  INSERT INTO store_settings(key, value, updated_at) VALUES ('delivery', p_delivery, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
  INSERT INTO store_settings(key, value, updated_at) VALUES ('checkout', p_checkout, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION admin_update_order(p_order_id uuid, p_status order_status, p_collect_cod boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_order orders%ROWTYPE; v_allowed boolean := false;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order not found' USING ERRCODE = 'P0002'; END IF;
  IF p_status = 'cancelled' AND v_order.payment_status = 'paid' THEN
    RAISE EXCEPTION 'collected payment must be refunded before cancellation' USING ERRCODE = '22023';
  END IF;
  v_allowed := (v_order.status = 'received' AND p_status IN ('preparing','cancelled')) OR
    (v_order.status = 'preparing' AND p_status IN ('out_for_delivery','cancelled')) OR
    (v_order.status = 'out_for_delivery' AND p_status IN ('delivered','cancelled')) OR v_order.status = p_status;
  IF NOT v_allowed THEN RAISE EXCEPTION 'invalid order status transition' USING ERRCODE = '22023'; END IF;
  IF p_collect_cod THEN
    IF v_order.payment_method <> 'cod' OR v_order.status NOT IN ('out_for_delivery','delivered') OR p_status NOT IN ('out_for_delivery','delivered') THEN
      RAISE EXCEPTION 'COD can be collected only during delivery' USING ERRCODE = '22023';
    END IF;
    INSERT INTO payment_collections(order_id, amount, method, collected_by) VALUES (v_order.id, v_order.total, 'cash', 'admin-session')
      ON CONFLICT (order_id) DO NOTHING;
    UPDATE orders SET payment_status = 'paid', cod_collected_at = COALESCE(cod_collected_at, now()),
      cod_collected_by = COALESCE(cod_collected_by, 'admin-session') WHERE id = v_order.id;
  END IF;
  IF p_status = 'cancelled' AND v_order.status <> 'cancelled' AND v_order.inventory_restocked_at IS NULL THEN
    UPDATE products p SET stock_quantity = p.stock_quantity + reserved.quantity, in_stock = true, updated_at = now()
    FROM (
      SELECT product_id, sum(quantity)::integer AS quantity FROM order_items
      WHERE order_id = v_order.id AND product_id IS NOT NULL AND stock_tracked GROUP BY product_id
    ) reserved
    WHERE p.id = reserved.product_id AND p.stock_quantity IS NOT NULL;
    UPDATE orders SET inventory_restocked_at = now() WHERE id = v_order.id;
  END IF;
  IF p_status <> v_order.status THEN
    UPDATE orders SET status = p_status, updated_at = now() WHERE id = v_order.id;
    INSERT INTO order_status_history(order_id, old_status, new_status, actor_label) VALUES (v_order.id, v_order.status, p_status, 'admin-session');
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION create_cod_order(uuid,jsonb,jsonb,date,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION create_cod_order(uuid,jsonb,jsonb,date,text,text) TO service_role;
REVOKE ALL ON FUNCTION admin_update_order(uuid,order_status,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_update_order(uuid,order_status,boolean) TO service_role;
REVOKE ALL ON FUNCTION admin_update_store_settings(jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_update_store_settings(jsonb,jsonb) TO service_role;
