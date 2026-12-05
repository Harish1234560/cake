#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

const inputPath = process.argv[2];
if (!inputPath) {
  console.error('Usage: node scripts/import-bolt-export.mjs <canonical-export.json>');
  process.exit(2);
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.');
  process.exit(2);
}

const source = JSON.parse(await readFile(resolve(inputPath), 'utf8'));
const arrays = ['categories', 'products', 'orders', 'enquiries'];
for (const table of arrays) {
  if (source[table] !== undefined && !Array.isArray(source[table])) throw new Error(`Export field ${table} must be an array.`);
}
for (const category of source.categories || []) {
  if (!category.slug || !category.name) throw new Error('Every category needs a slug and name.');
}
const products = source.products || [];
if (products.some((row) => Boolean(row.id) !== Boolean(products[0]?.id))) {
  throw new Error('Either every product must include its existing id or none may include an id.');
}
const categoryBySlug = new Map((source.categories || []).map((row) => [row.slug, row]));
for (const product of products) {
  if (!product.slug || !product.name || !product.category || !product.base_image_url || !Array.isArray(product.variants)) {
    throw new Error('Every product needs slug, name, category slug, base_image_url, and variants. Export data was not changed.');
  }
  for (const variant of product.variants) if (!variant.label || !Number.isInteger(variant.price) || variant.price < 0) throw new Error(`Product ${product.slug} has an invalid variant.`);
  if (!categoryBySlug.has(product.category)) categoryBySlug.set(product.category, {
    slug: product.category,
    name: product.category.split('-').map((word) => word[0]?.toUpperCase() + word.slice(1)).join(' '),
    is_active: true,
  });
}
const categories = [...categoryBySlug.values()];
const orders = source.orders || [];
for (const order of orders) {
  const required = ['id', 'order_code', 'customer_name', 'phone', 'address', 'pincode', 'delivery_date', 'time_slot', 'payment_method'];
  if (required.some((field) => !order[field]) || !Array.isArray(order.items) ||
      !Number.isInteger(order.subtotal) || !Number.isInteger(order.delivery_fee) || !Number.isInteger(order.total)) {
    throw new Error('Every order needs its UUID, order_code, customer/address/delivery/payment fields, integer totals, and items array. Export data was not changed.');
  }
  for (const item of order.items) {
    if (!item.name || !item.variantLabel || !Number.isInteger(item.qty) || item.qty < 1 ||
        !Number.isInteger(item.unitPrice) || item.unitPrice < 0 || !Number.isInteger(item.lineTotal) || item.lineTotal !== item.unitPrice * item.qty) {
      throw new Error(`Order ${order.order_code} has an item with missing or inconsistent snapshot data.`);
    }
    if (item.productId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.productId)) {
      throw new Error(`Order ${order.order_code} has an invalid product reference.`);
    }
  }
}
for (const enquiry of source.enquiries || []) {
  if (!enquiry.id || !enquiry.name || !enquiry.phone || !enquiry.occasion || !enquiry.message) throw new Error('Every enquiry needs id, name, phone, occasion, and message for repeatable import.');
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
async function upsertBatch(table, rows, conflict) {
  for (let offset = 0; offset < rows.length; offset += 100) {
    const { error } = await supabase.from(table).upsert(rows.slice(offset, offset + 100), { onConflict: conflict });
    if (error) throw new Error(`Import stopped at ${table} batch ${Math.floor(offset / 100) + 1}: ${error.message}`);
  }
}
async function verify(table, column, values) {
  if (!values.length) return 0;
  let found = 0;
  for (let offset = 0; offset < values.length; offset += 100) {
    const { data, error } = await supabase.from(table).select(column).in(column, values.slice(offset, offset + 100));
    if (error) throw new Error(`Verification failed for ${table}: ${error.message}`);
    found += data.length;
  }
  if (found !== new Set(values).size) throw new Error(`Verification count mismatch for ${table}: expected ${new Set(values).size}, found ${found}`);
  return found;
}

// Ordered and repeatable. PostgreSQL foreign keys reject unresolved references; rerun after fixing
// the export because all natural-key upserts are idempotent and no source rows are deleted.
await upsertBatch('categories', categories, 'slug');
await upsertBatch('products', products, products.every((row) => row.id) ? 'id' : 'slug');
await upsertBatch('orders', orders, 'id');
await upsertBatch('enquiries', source.enquiries || [], 'id');

const referencedProductIds = [...new Set(orders.flatMap((order) => order.items.map((item) => item.productId).filter(Boolean)))];
const validProductIds = new Set();
if (referencedProductIds.length) {
  const { data, error } = await supabase.from('products').select('id').in('id', referencedProductIds);
  if (error) throw new Error(`Could not verify source product references: ${error.message}`);
  for (const product of data) validProductIds.add(product.id);
}
const importedItems = orders.flatMap((order) => order.items.map((item, index) => ({
  order_id: order.id,
  product_id: validProductIds.has(item.productId) ? item.productId : null,
  product_name: item.name,
  image_url: item.image || null,
  variant_label: item.variantLabel,
  flavour: item.flavour || null,
  eggless: Boolean(item.eggless),
  message_on_cake: item.messageOnCake || null,
  reference_photo_url: item.referencePhotoUrl || null,
  quantity: item.qty,
  unit_price: item.unitPrice,
  line_total: item.lineTotal,
  import_key: `bolt-export-${index + 1}`,
})));
await upsertBatch('order_items', importedItems, 'order_id,import_key');

const counts = {
  categories: await verify('categories', 'slug', categories.map((row) => row.slug)),
  products: await verify('products', products.length && products[0].id ? 'id' : 'slug', products.map((row) => products[0]?.id ? row.id : row.slug)),
  orders: await verify('orders', 'id', orders.map((row) => row.id)),
  order_items: importedItems.length,
  enquiries: await verify('enquiries', 'id', (source.enquiries || []).map((row) => row.id)),
};
if (orders.length) {
  const { data, error } = await supabase.from('order_items').select('order_id,import_key').in('order_id', orders.map((order) => order.id));
  if (error) throw new Error(`Order item relationship verification failed: ${error.message}`);
  const byOrder = new Map();
  for (const row of data) if (row.import_key?.startsWith('bolt-export-')) byOrder.set(row.order_id, (byOrder.get(row.order_id) || 0) + 1);
  for (const order of orders) {
    if ((byOrder.get(order.id) || 0) < order.items.length) throw new Error(`Order item relationship count mismatch for ${order.order_code}`);
  }
  counts.order_items = data.length;
}
console.log(JSON.stringify({ verified: true, counts }, null, 2));
