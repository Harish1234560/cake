# Maison Gateaux — Cake Shop Website

A mobile-first Next.js e-commerce website for a cake shop with scroll-video hero, 3D collection carousel, ordering flow, and admin dashboard.

## Tech Stack

- **Next.js 15** App Router, TypeScript strict mode
- **Tailwind CSS** with custom dark luxury theme tokens
- **GSAP + ScrollTrigger** for scroll animations (canvas frame sequence, pinned carousel, parallax)
- **Lenis** for smooth scrolling (desktop wheel/trackpad only, native touch on mobile)
- **Zustand** with localStorage persistence for cart
- **Zod** for shared client/server validation
- **Supabase** for products, orders, enquiries, private reference photo storage, and product image storage
- Bodoni Moda (display), Outfit (sans), and EB Garamond (body serif) via `next/font/google`

## Local Setup

```bash
npm install
```

### Environment Variables

Copy `.env.example` to `.env.local` and set values from the Supabase project and secret manager. `SUPABASE_SERVICE_ROLE_KEY` is used only by server modules and must never be prefixed with `NEXT_PUBLIC_` or `VITE_`. Required variables are SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_PASSWORD, ADMIN_SESSION_SECRET, and ORDER_ACCESS_SECRET. The signing secrets must differ and each contain at least 32 random characters. Keep the service-role key server-only. Missing configuration fails closed.

### Database Setup

Inspect the target project before applying SQL. For a new project without the original Maison Gateaux schema, apply `20261112023005_create_initial_schema.sql`, then `20261203090000_transactional_orders_and_admin.sql`. The intermediate `20261112023033_seed_products.sql` and product-image update migrations contain sample catalog data and should not be applied to production unless those demo rows and image changes are explicitly intended. For an existing project, apply only migrations that its schema does not already contain:

- `supabase/migrations/20261112023005_create_initial_schema.sql` — tables, enums, RLS policies, storage bucket, order code function
- `supabase/migrations/20261203090000_transactional_orders_and_admin.sql` — categories, normalized order items, payment collection, profile/role schema, RLS, product images bucket, transactional COD checkout, status transitions
- `supabase/migrations/20261205181000_add_bakery_cake_products.sql` — upserts the 15 requested 500 g cakes and their Pexels images
- `supabase/migrations/20261112023033_seed_products.sql` — 8 sample products

Database tables include products, categories, orders, normalized order_items, order_status_history, payment_collections, profiles, user_roles, store_settings, and enquiries. Historical `orders.items` snapshots remain and existing records are backfilled into order_items.

RLS is enabled on exposed tables. Public visitors can read active catalog rows. Authenticated users have own-row read policies for profiles, roles, and orders; clients have no role write policy. Guest order access uses a signed per-order HTTP-only cookie. Checkout and admin mutations use server routes and validated SQL functions. The service-role key is server-only.

Apply migrations in order before starting the app. Validate on a local Supabase stack or disposable project first and back up production before applying. Seed migrations contain sample products, not imported production data.

### Run the dev server

To run the development server locally:

```bash
npm run dev
```

Visit `http://localhost:3000`.

## Adding Your Frame Sequence (Scroll Hero)

The hero section plays a canvas frame sequence driven by scroll. You need two sets of frames:

### Folder structure

```
public/frames/mobile/0001.webp   ← portrait frames (mobile)
public/frames/desktop/0001.webp   ← landscape frames (desktop)
```

### Generate frames from video

Using ffmpeg:

```bash
# Mobile (portrait, 720px wide)
mkdir -p public/frames/mobile
ffmpeg -i mobile.mp4 -an -vf "fps=20,scale=720:-2" -c:v libwebp -quality 70 -compression_level 6 public/frames/mobile/%04d.webp

# Desktop (landscape, 1280px wide)
mkdir -p public/frames/desktop
ffmpeg -i desktop.mp4 -an -vf "fps=20,scale=1280:-2" -c:v libwebp -quality 70 -compression_level 6 public/frames/desktop/%04d.webp
```

### Set frame count

Edit `lib/config.ts`:

```typescript
export const FRAME_COUNT = {
  mobile: 120,    // number of frames in public/frames/mobile/
  desktop: 120,   // number of frames in public/frames/desktop/
} as const;
```

File naming: `0001.webp`, `0002.webp`, ... (zero-padded to 4 digits). The hero uses portrait frames on screens narrower than 768px and landscape frames on wider screens.

## Changing Shop Details

All shop configuration lives in `lib/config.ts`:

- `SHOP.name` — brand name
- `SHOP.city`, `SHOP.area` — delivery area
- `SHOP.pincodes` — array of served pincodes
- `SHOP.deliveryFee` — delivery fee in rupees
- `SHOP.freeDeliveryAbove` — free delivery threshold
- `SHOP.whatsapp` — owner WhatsApp number (country code, no +)
- `SHOP.phone` — owner phone for call button
- `SHOP.hours` — shop hours
- `SHOP.minNoticeNormal` / `SHOP.minNoticeCustom` — minimum notice hours
- `SHOP.sameDayCutoff` — same-day order cutoff time
- `SHOP.orderPrefix` — order ID prefix (e.g. "MG" produces MG-20261112-001)
- `DELIVERY_SLOTS` — delivery time slot options
- `REVIEWS` — customer reviews (replace with real ones)
- `GIFT_BOXES` — gift box/combo products

## Adding Products

Products live in Supabase. You can add them via the admin panel at `/admin` (Products tab) or by inserting rows directly:

```sql
INSERT INTO products (slug, name, category, description, base_image_url, tag, featured, in_stock, eggless_available, eggless_extra_price, allows_message, allows_photo, lead_time_hours, variants, flavours, sort_order)
VALUES (
  'new-cake-slug',
  'New Cake Name',
  'chocolate',  -- or: birthday, fruit-cream, cupcakes
  'Description text here',
  '/images/product-new.jpg',
  'New',  -- or NULL for no tag
  true,   -- featured
  true,   -- in_stock
  true,   -- eggless_available
  50,     -- eggless_extra_price
  true,   -- allows_message
  false,  -- allows_photo
  6,      -- lead_time_hours
  '[{"label":"500 g","price":890},{"label":"1 kg","price":1490}]'::jsonb,
  ARRAY['Dark Chocolate','Milk Chocolate'],
  9       -- sort_order
);
```

Use the admin panel's in-stock toggle to mark items sold out without redeploying.

## Admin Panel

Visit `/admin` to access:
- **Orders**: list, filter by status, view detail, change status, call/WhatsApp customer, print delivery slip
- **Products**: toggle in-stock, edit name/description/variant prices

Login requires `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET`. The session cookie is HMAC-signed and expires in 7 days. Login is rate-limited to 5 attempts per 10 minutes per IP. It remains a shared-password admin; customer Supabase Auth flows are not implemented.

## Deployment (Vercel)

1. Push the project to GitHub
2. Import the repo into Vercel
3. Add environment variables in Vercel project settings:
   - `ADMIN_PASSWORD`
   - `ADMIN_SESSION_SECRET`
   - `ORDER_ACCESS_SECRET`
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
4. Deploy

Run and verify every SQL migration in the Supabase SQL editor or with the Supabase CLI. Confirm `reference-photos` is private and `product-images` is public for catalog delivery. Protect the service role key as a server-only secret. Take and verify a database backup before importing any existing business data.

## Existing data export and import

No Bolt connection or export is present in this workspace. Before importing, export categories, products, orders (including each order's `items` JSON array), and enquiries to UTF-8 JSON. Map legacy column names to the existing Supabase columns without changing UUIDs, order codes, timestamps, amounts, or image URLs. The importer accepts this root shape: `{"categories":[],"products":[],"orders":[],"enquiries":[]}`. Products need `slug`, `name`, `category` (category slug), and `variants`; orders need their original UUID `id`, `order_code`, and `items`. Keep any source backup until counts and sample relationships have been checked.

For production, first confirm the existing schema and backup. Apply the initial schema only if the tables do not already exist, then apply the transactional migration. Apply the 15-cake catalog migration only if you want those sample products. Skip other sample seed and image-update migrations unless desired. Import only after confirming the target is otherwise empty or its upsert behavior is intended. Run `npm run import:bolt -- path/to/export.json` to perform category, product, order, item-snapshot, and enquiry upserts. The importer is repeatable and reports verified counts; it does not delete source records or copy image binaries. Existing image URLs must remain reachable or be copied to the product-images bucket and updated by an administrator.
## Current migration scope

No source Bolt credentials or export were supplied, so production data migration is unverified. Guest checkout uses a request UUID, advisory transaction lock, unique constraint, and one transaction for authoritative pricing, stock, order/item snapshots, and status history. COD begins pending and can be recorded collected only during delivery; cancellation restores tracked stock and collected orders cannot be cancelled until a refund workflow exists. Delivery fees, pincodes, and COD availability can be changed in the admin Settings page. Admin access remains the shared-password session; profiles and roles are schema groundwork, not customer account flows. Legacy orders retain their current status and JSON snapshots, but their historical transition times were not available in the source schema.

## Troubleshooting

### Hero jitter / flicker
- Ensure frames are evenly sized and all loaded before scrubbing starts
- The preloader shows progress until 30% of frames are ready
- If frames are missing, the canvas draws the nearest loaded frame
- Cap your frame count at 120-160 for smooth performance

### ScrollTrigger positions wrong after fonts load
- `ScrollTrigger.refresh()` is called after animations are set up
- If you still see issues, ensure images have explicit dimensions (next/image with fill + sizes)
- The `ignoreMobileResize: true` config prevents iOS address-bar-triggered refreshes

### Lenis and modal scroll lock
- The bag drawer calls `lenis.stop()` on open and `lenis.start()` on close
- `document.body.style.overflow` is also toggled as a fallback
- If scroll doesn't resume after closing a drawer, check that the cleanup runs

### Strict Mode double animations
- All GSAP animations use `gsap.context(() => {...}, ref)` and `ctx.revert()` in cleanup
- This ensures React Strict Mode's double-mount doesn't leave orphaned animations
- The `registerGsapPlugins()` function is guarded to run once

### Font loading
- Fonts are bundled by `next/font/google` during the build
- The configured fallback stacks apply if a font cannot be loaded

## Build Commands

```bash
npm install     # install dependencies
npm run dev     # start dev server
npm run build   # production build
npm run start   # start production server
npm run typecheck  # type check only
```

## 10-Point Test Checklist

1. **Mobile hero scrub** — Scroll the hero on a mobile viewport; the canvas frame sequence should scrub smoothly with the 9 chapter texts fading in/out
2. **Bag drawer** — Tap the bag icon; the drawer slides in from the right, scroll locks, Escape closes it
3. **Pincode block** — Enter an unserved pincode (e.g. 400001) on checkout; the error message and WhatsApp link appear, submit is blocked
4. **Order submit** — Fill the checkout form with a served pincode and submit; you should be redirected to the order page
5. **WhatsApp backup** — After placing an order, a WhatsApp link to the owner with the full order text appears
6. **Admin status change** — Login to /admin, open an order, tap "Mark as Preparing" — the status should update
7. **Sold-out toggle** — In admin Products, toggle a product's stock; it should show "Sold Out" on the shop page
8. **Reduced motion** — Enable prefers-reduced-motion in DevTools; the hero should show a static poster, no pinning or scrubbing
9. **Slow 3G load** — Throttle to Slow 3G; the hero preloader should show percentage progress until 30% of frames load
10. **iOS Safari address bar** — The hero and pinned sections use 100svh; the address bar collapse should not cause layout jumps
