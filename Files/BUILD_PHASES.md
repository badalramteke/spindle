# Build Phases (`BUILD_PHASES.md`)

> **Execution Rule:** Build strictly **one phase at a time** in order (`Phase 0` → `Phase 7`). Do not start the next phase until every **Exit Criteria** check passes.
>
> **Cross-Document Guardrails:**
> - Scope & UX rules → [PROJECT_SPEC.md](./PROJECT_SPEC.md) & [Problem_Statement.md](./Problem_Statement.md)
> - Stack & free-tier rules → [TECH_STACK.md](./TECH_STACK.md)
> - Tables, columns & enums → [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) *(do not add tables/columns without updating it first)*
> - Endpoints & payloads → [API_CONTRACT.md](./API_CONTRACT.md) *(do not invent undocumented endpoints)*

---

## Phase 0: Project Setup

**Goal:** Runnable Next.js + Tailwind skeleton connected to Supabase with schema migrations, storage buckets, RLS baseline, and realistic Hingna MIDC seed data.

### References
- Stack & hosting: [TECH_STACK.md §1](./TECH_STACK.md)
- Tables & indexes: [DATABASE_SCHEMA.md §1–§11](./DATABASE_SCHEMA.md)
- Seed data ideas: [PROJECT_SPEC.md §10](./PROJECT_SPEC.md)

### Step-by-Step Tasks
1. **Initialize Next.js App:**
   - Create Next.js (App Router) + TypeScript + Tailwind CSS project (`lucide-react`, `zod`, `@supabase/supabase-js`).
   - Configure `next.config.*` for **Cloudflare Pages** (`output: 'export'` for static SPA + Supabase Edge Functions, per [TECH_STACK.md](./TECH_STACK.md)).
2. **Configure Environment Variables:**
   - Frontend (`.env.local`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Supabase Edge Functions secrets: `SUPABASE_SERVICE_ROLE_KEY`, `PORTER_WEBHOOK_SECRET`, and optional `RESEND_API_KEY` (free tier) / `PORTER_API_KEY`.
3. **Create Supabase Database Migrations (`supabase/migrations/`):**
   - Enable `pg_trgm` (for fuzzy part/spec search) and `postgis` (or Haversine SQL distance helper on `latitude`/`longitude`).
   - Create all **11 tables** exactly as defined in [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md): `users`, `factories`, `dealers`, `parts`, `inventory`, `requests`, `quotes`, `orders`, `deliveries`, `ratings`, `alerts`.
   - Add search/matching indexes from [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md).
4. **Create Storage Buckets & Policies:**
   - `part-photos` (authenticated upload, verified read)
   - `delivery-proof` (authenticated upload by assigned supplier/driver, readable by order factory/dealer/admin)
   - `verification-docs` (**private** bucket — readable only by owner & `admin`)
5. **Add Base App Layout:**
   - Responsive industrial shell (top navbar with role badge, unread alerts bell icon, mobile-friendly navigation for shop-floor phones).
   - Shared `lib/supabaseClient.ts`, `lib/constants.ts` (Hingna MIDC zone presets with coordinates: `hingna_phase_1`, `hingna_phase_2`, `hingna_road`, `electronics_zone`, `lokmanya_nagar`), and `lib/validators.ts` (`zod` schemas).
6. **Create Seed Script (`supabase/seed.sql`):**
   - Seed 1 `admin`, 3 verified `factories`, 3 verified `dealers` (including `workshop` and `factory_surplus`), 1 pending `dealer` (for testing Rule 1), and 25+ Hingna MIDC `parts` + `inventory` rows (e.g., `SKF 6205-2RS`, `Omron E2B-M12KS04`, `Fenner B52`, `Yuken DSG-01-3C2`, `Crompton 5HP Motor`).

### Exit Criteria
- `npm run build` succeeds cleanly with zero TypeScript errors.
- All 11 tables, indexes, and 3 storage buckets exist in Supabase.
- App renders landing layout and successfully queries a health check from Supabase.

---

## Phase 1: Authentication, Roles & Onboarding Profiles

**Goal:** Users can sign up, sign in, choose their role, submit their Factory or Supplier verification profile, and stay isolated behind protected routes.

### References
- Roles & registration fields: [PROJECT_SPEC.md §2, §4](./PROJECT_SPEC.md)
- Tables: `users`, `factories`, `dealers` in [DATABASE_SCHEMA.md §1–§3](./DATABASE_SCHEMA.md)
- Endpoints: `POST /api/factories`, `POST /api/dealers` in [API_CONTRACT.md §1](./API_CONTRACT.md)

### Step-by-Step Tasks
1. **Supabase Auth & `users` Profile Sync:**
   - Build `/login` and `/register` pages using Supabase Auth (Email/Password or Magic Link).
   - On signup, create matching `public.users` row with `role` (`factory_maintenance | factory_procurement | dealer | workshop | admin`) and `is_verified = false`.
2. **Protected Routes & Role Guard:**
   - Client route guard + layout redirect:
     - `factory_maintenance` / `factory_procurement` → `/factory`
     - `dealer` / `workshop` → `/supplier`
     - `admin` → `/admin`
   - Never trust role from local state or query params; read from verified session + `users` table.
3. **Onboarding Profile Edge Functions & Forms:**
   - Implement Edge Functions for `POST /api/factories` and `POST /api/dealers` (supporting `supplier_type`: `'dealer' | 'workshop' | 'factory_surplus'`).
   - Build onboarding UI with Hingna MIDC `zone` dropdown (auto-fills default `latitude`/`longitude`) and an interactive **OpenStreetMap + Leaflet** pin-drop picker to fine-tune gate/shop coordinates, plus `gst_number`, `phone`, and `verification_doc_url` upload to private `verification-docs` bucket.
4. **Pending Verification Banner:**
   - Show a clear status banner when `verification_status === 'pending'` or `'rejected'` (displaying `rejection_reason`).
   - Enforce **Business Rule 1** in RLS: pending suppliers cannot have their inventory returned in public search.

### Exit Criteria
- Can register a new Factory and a new Dealer/Workshop, set coordinates on the OpenStreetMap/Leaflet pin picker, upload a verification doc, and see `verification_status = 'pending'`.
- Unauthenticated users cannot access `/factory`, `/supplier`, `/orders/*`, or `/admin`.
- A factory user is blocked from `/admin` and `/supplier` inventory mutation routes.

---

## Phase 2: Inventory & Supplier Storefront

**Goal:** Dealers, repair workshops, and opted-in surplus factories can manage, verify, and bulk-import spare-part inventory—even from messy spreadsheets.

### References
- Inventory & imperfect data requirements: [Problem_Statement.md](./Problem_Statement.md), [PROJECT_SPEC.md §4, §5C](./PROJECT_SPEC.md)
- Tables: `dealers`, `parts`, `inventory` in [DATABASE_SCHEMA.md §3–§5](./DATABASE_SCHEMA.md)
- Endpoints: `GET /api/inventory`, `POST /api/inventory`, `POST /api/inventory/import`, `PATCH /api/inventory/{id}`, `DELETE /api/inventory/{id}`, `PATCH /api/inventory/{id}/confirm` in [API_CONTRACT.md §3](./API_CONTRACT.md)

### Step-by-Step Tasks
1. **Supplier Public Profile (`/suppliers/[id]`):**
   - Display `business_name`, `supplier_type` badge, `zone`, verified badge, cached `rating` + `rating_count`, and public verified stock list.
2. **Inventory Manager Page (`/supplier/inventory`):**
   - Implement `GET /api/inventory` (owning supplier only via RLS + Edge Function).
   - Build **"Add Part / Stock"** modal (`POST /api/inventory`): allows picking an existing `parts` entry or creating a new part (`part_number`, `name`, `brand`, `category`, `description`, `compatible_codes`, `weight_kg`) + `quantity`, `minimum_quantity`, `condition` (`new_oem | new_aftermarket | surplus_unused | refurbished`), `price`.
   - Build **Edit / Delete Stock** (`PATCH /api/inventory/{id}`, `DELETE /api/inventory/{id}`) with quick `+ / -` quantity buttons and automatic `stock_status` (`in_stock`, `low_stock` when `<= minimum_quantity`, `out_of_stock` when `0`).
3. **Part Photo Upload (Storage Free-Tier Safe):**
   - Compress images client-side (`browser-image-compression`) before uploading to `part-photos` bucket and saving `image_url`.
4. **Last Verification Time & Freshness Badges (Business Rule 2):**
   - Display relative `last_verified_at` on every item (`🟢 Fresh ≤ 48h`, `🟡 Check Needed 3–14d`, `🔴 Stale 15d+`).
   - Add one-click **"Mark Stock Verified Today"** button calling `PATCH /api/inventory/{id}/confirm`.
5. **Bulk CSV / Excel Importer:**
   - Add client-side `papaparse` (or `xlsx`) parser with simple column mapper (`Part Name`, `Part Code`, `Brand`, `Category`, `Qty`, `Price`, `Condition`) posting batches to `POST /api/inventory/import`.
6. **Optional Surplus Factory Toggle:**
   - Allow `factory_procurement` users to create a linked `dealers` row with `supplier_type = 'factory_surplus'` so factories can share unused dead stock.

### Exit Criteria
- Dealer can add, edit, delete, upload a compressed photo, bulk-import a 10-row CSV, and click "Mark Verified" to update `last_verified_at`.
- RLS blocks Dealer A from editing or deleting Dealer B's inventory.
- Unverified dealer's inventory is visible in their own `/supplier/inventory` view, but hidden from public queries.

---

## Phase 3: Factory Spare-Part Requests

**Goal:** Factory maintenance and procurement teams can quickly raise urgent or planned requests (even without an exact part number) and manage their request history.

### References
- Request workflow & urgency tiers: [PROJECT_SPEC.md §3, §4, §5B](./PROJECT_SPEC.md)
- Table: `requests` in [DATABASE_SCHEMA.md §6](./DATABASE_SCHEMA.md)
- Endpoints: `POST /api/requests`, `GET /api/requests`, `GET /api/requests/{id}` in [API_CONTRACT.md §2](./API_CONTRACT.md)

### Step-by-Step Tasks
1. **Create Request Page (`/factory/request/new`):**
   - Part autocomplete from `parts` (sets `part_id` if chosen) **or** free-text `search_query` + `category` + `description` (supports imperfect/unknown part numbers).
   - Fields: `machine_name`, `quantity` (maps to `requests.requested_quantity`), `urgency` (`critical | high | normal`), `required_by`, and optional broken-part photo upload (`part-photos`).
   - Submit via `POST /api/requests` Edge Function (`zod` validated; `factory_id` derived from authenticated user).
2. **Factory Dashboard & Request History (`/factory`):**
   - Prominent **"Raise Urgent Spare-Part Request"** CTA.
   - Tabbed list (`Open`, `Reserved / In Delivery`, `Completed`, `Cancelled`) via `GET /api/requests`.
   - Enforce **Business Rule 4**: Factories see only their own requests.
3. **Cancel Request Flow:**
   - Allow factory owner to cancel requests in `open` or `quotes_received` status (`requests.status = 'cancelled'`; expire any pending quotes). *(Note: if exposed as a dedicated Edge Function route rather than guarded RLS update, add `PATCH /api/requests/{id}/cancel` to `API_CONTRACT.md` first.)*

### Exit Criteria
- Factory can submit both a catalog-linked request and a free-text spec request (`part_id = null`) with an uploaded photo.
- Factory A cannot view Factory B's requests in UI or via direct Supabase query.
- Open requests can be cancelled cleanly before reservation.

---

## Phase 4: Nearby Matching, Alerts & Stock Confirmation Loop

**Goal:** Requests immediately surface verified nearby suppliers in Hingna MIDC, notify them in real time + email, and track live stock confirmation status.

### References
- Ranking & matching rules: [PROJECT_SPEC.md §5B, §5E, §6](./PROJECT_SPEC.md)
- Tables: `parts`, `inventory`, `dealers`, `requests`, `alerts` in [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- Endpoints: `GET /api/inventory/nearby`, `GET /api/dealer/requests`, `GET /api/alerts`, `PATCH /api/alerts/{id}/read` in [API_CONTRACT.md §2, §3, §6](./API_CONTRACT.md)

### Step-by-Step Tasks
1. **Nearby Matching Edge Function (`GET /api/inventory/nearby`):**
   - Filter strictly to `dealers.verification_status = 'verified'` and `(inventory.quantity - inventory.reserved_quantity) > 0`.
   - Match on: exact `part_id`, `parts.part_number`, `parts.compatible_codes`, or trigram/keyword match on `parts.name` / `parts.description` / `requests.category`.
   - Compute `distance_km` via PostGIS / Haversine within `radius_km` (default `5` km, expandable to `15` km across Hingna MIDC) and compute `estimated_eta_mins`.
   - Apply **Business Rule 6** for `urgency === 'critical'`: rank by Availability (`>= requested_quantity`) → Shortest ETA → Lowest Price. Push `Stale (15d+)` inventory down in ranking.
2. **Real-Time Alerts & MVP Email Dispatch:**
   - Inside `POST /api/requests`, find top nearby verified suppliers and insert `urgent_request` rows into `alerts`.
   - For `critical` / `high` requests, call free-tier email sender (e.g., Resend free tier / SMTP) inside the Edge Function (fail gracefully if email key is unset in local dev).
   - Subscribe navbar notification bell + Supplier Dashboard to **Supabase Realtime** (`alerts` table) with unread count & `PATCH /api/alerts/{id}/read`.
3. **Supplier Incoming Requests Feed (`/supplier` & `GET /api/dealer/requests`):**
   - Show matching nearby requests sorted by urgency (`critical` highlighted with elapsed timer) and current confirmation status (`Needs Confirmation`, `Confirmed`, `Selected`).
4. **Factory Request Detail, Nearby Radar Map & 15-Minute Escalation (`/factory/requests/[id]`):**
   - Show matching nearby suppliers + live confirmation status (`Awaiting Stock Confirmation` vs `Stock Confirmed`), plus an **OpenStreetMap + Leaflet** radar view plotting the factory pin and matching verified suppliers within `radius_km`.
   - For `critical` requests with 0 confirmations after 15 minutes, show an escalation action to expand radius (`15 km`) and surface verified supplier phone numbers as fallback.

### Exit Criteria
- Creating a `critical` request for `6205` matches verified Hingna suppliers carrying `SKF 6205-2RS` or `compatible_codes` (`FAG 6205`) and excludes unverified dealers.
- Matching suppliers receive a live Realtime alert in their dashboard without refreshing the page.
- Nearby Match Radar map renders the factory and verified suppliers cleanly without paid map APIs.
- Critical matches appear strictly ranked by Availability → ETA → Price.

---

## Phase 5: Quotes & Order Reservation

**Goal:** Suppliers confirm real-time stock & quote; factories compare confirmed quotes side-by-side and atomically reserve stock with a Gate-Pass Order Slip.

### References
- Quote comparison, reservation & offline payment rules: [PROJECT_SPEC.md §3, §4, §5E, §6](./PROJECT_SPEC.md)
- Tables: `quotes`, `orders`, `inventory` in [DATABASE_SCHEMA.md §5, §7, §8](./DATABASE_SCHEMA.md)
- Endpoints: `POST /api/requests/{id}/quotes`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/{id}` in [API_CONTRACT.md §3, §4](./API_CONTRACT.md)

### Step-by-Step Tasks
1. **Supplier Stock Confirmation & Quote (`POST /api/requests/{id}/quotes`):**
   - Build **"Confirm Stock & Quote"** modal on `/supplier`: supplier verifies `quantity` available (supports partial qty), unit `price`, `condition`, `estimated_delivery_time` (mins), optional `delivery_fee`, `notes`, and optional live shelf `photo_url`.
   - Server verifies `dealers.verification_status === 'verified'`, sets `status = 'confirmed'`, `confirmed_at = now()`, calculates `distance_km`, and inserts a `quote_confirmed` alert for the factory.
2. **Factory Side-by-Side Quote Comparison (`/factory/requests/[id]`):**
   - Display confirmed quotes only for selection (**Business Rule 3**: unconfirmed inventory cannot be reserved on urgent requests).
   - Show: Supplier Name + Rating, Distance & ETA, Confirmed Qty (highlighting partial vs full), Freshness timestamp, Unit Price + Delivery Fee, and Condition tag.
   - Rank `critical` quotes strictly by Availability → ETA → Price; allow sorting by Price/Rating on `normal` requests.
3. **Atomic Order Reservation (`POST /api/orders`):**
   - Factory chooses `payment_mode` (`upi_on_delivery | cash_on_delivery | b2b_credit`) and clicks **"Select & Reserve"**.
   - Edge Function / Postgres RPC runs atomically:
     - Checks `quote.status === 'confirmed'`.
     - Computes `total_amount = (quote.price * quote.quantity) + quote.delivery_fee` **on the server** (never trusting client totals).
     - Locks stock: checks `(inventory.quantity - inventory.reserved_quantity) >= quote.quantity` (returns `409 CONFLICT` if insufficient) and increments `inventory.reserved_quantity`.
     - Updates `quotes.status = 'selected'` (and marks competing quotes `expired`), `requests.status = 'reserved'`, generates 4-digit `handover_otp`, and creates `order_reserved` alert for the supplier.
4. **Order & Gate-Pass View (`/orders/[id]`):**
   - Printable/mobile Gate-Pass Slip showing Order ID, Factory, Supplier, Part, Qty, Total (₹), Offline `payment_mode`, and 4-digit `handover_otp`.
   - Supplier sees reserved order on `/supplier` and prepares part for Porter handover.

### Exit Criteria
- Two simultaneous reservation attempts for the last unit of stock result in one `201` success and one `409 CONFLICT` (no negative available stock).
- Client-tampered `price` or `total_amount` in `POST /api/orders` is ignored/rejected; server DB price is always used.
- Confirmed quote reservation increases `inventory.reserved_quantity` accurately.

---

## Phase 6: Porter Delivery, Receipt Confirmation & Ratings

**Goal:** Book Porter delivery (with pilot manual fallback), track delivery live to the factory gate, confirm receipt with OTP, permanently deduct stock, and rate the supplier.

### References
- Porter Nagpur vehicle tiers & pilot fallback: [PROJECT_SPEC.md §5D](./PROJECT_SPEC.md), [TECH_STACK.md §1](./TECH_STACK.md)
- Tables: `deliveries`, `orders`, `ratings`, `inventory` in [DATABASE_SCHEMA.md §5, §8–§10](./DATABASE_SCHEMA.md)
- Endpoints: `POST /api/deliveries`, `PATCH /api/deliveries/{id}/status`, `POST /api/webhooks/porter`, `PATCH /api/orders/{id}/confirm-receipt`, `POST /api/orders/{id}/rating` in [API_CONTRACT.md §4, §5](./API_CONTRACT.md)

### Step-by-Step Tasks
1. **Create Porter Delivery (`POST /api/deliveries`):**
   - Compute weight (`parts.weight_kg * orders.quantity`) and auto-recommend Nagpur Porter tier:
     - `<= 20 kg` → `two_wheeler`
     - `<= 500 kg` → `three_wheeler`
     - `> 500 kg` → `mini_truck`
     - *(Or `self_pickup` if factory sends its own runner).*
   - Implement clean **Porter Adapter** inside the Edge Function:
     - If `PORTER_API_KEY` is configured, call Porter Partner API and save `provider_order_id` + `tracking_url`.
     - **Pilot Fallback (Default in MVP):** Generate `provider_order_id = "PLT-<short-id>"` with status `'requested'` and ready-to-copy Hingna pickup/drop instructions.
   - Update `orders.status = 'in_delivery'` and `requests.status = 'in_delivery'`.
2. **Delivery Status Stepper, Map View & Manual Pilot Updates (`PATCH /api/deliveries/{id}/status`):**
   - Build 5-step live progress bar and an **OpenStreetMap + Leaflet** pickup → drop pin map on `/orders/[id]` (`requested` → `driver_assigned` → `picked_up` → `in_transit` → `delivered`) synced via Supabase Realtime.
   - Allow assigned supplier/admin to enter `driver_name`, `driver_phone`, `vehicle_number`, upload `proof_image_url` (`delivery-proof` bucket), and advance status in pilot mode.
3. **Porter Webhook Receiver (`POST /api/webhooks/porter`):**
   - Verify `X-Porter-Signature` header against `PORTER_WEBHOOK_SECRET`, map external status to `deliveries.status`, set `pickup_time` / `delivery_time`, update `orders.status = 'delivered'`, and emit `delivery_update` alert.
4. **Confirm Receipt & Finalize Inventory (`PATCH /api/orders/{id}/confirm-receipt`):**
   - Factory enters `handover_otp` on `/orders/[id]` to confirm physical arrival.
   - Server validates OTP, sets `orders.status = 'receipt_confirmed'`, `receipt_confirmed_at = now()`, `requests.status = 'completed'`, and executes final stock deduction (`inventory.quantity -= orders.quantity`, `inventory.reserved_quantity -= orders.quantity`, recalculates `stock_status`).
5. **Post-Delivery Rating (`POST /api/orders/{id}/rating`):**
   - Unlock 1–5 star rating modal + quick tags (`Fast Response`, `Exact Part`, `Good Packaging`) after `receipt_confirmed`.
   - Enforce 1 rating per `order_id` and recalculate `dealers.rating` and `dealers.rating_count`.

### Exit Criteria
- Booking delivery auto-selects `two_wheeler` for a 0.2 kg bearing and `three_wheeler` for a 38 kg motor.
- Advancing delivery status triggers real-time UI updates on `/orders/[id]` and `alerts`.
- Confirming receipt with wrong OTP returns `400/403`; correct OTP finalizes order, deducts `inventory.quantity`, and enables 1-time rating submission.

---

## Phase 7: Admin Panel, Audit Trail, Security & Deployment Verification

**Goal:** Complete Admin verification/monitoring/dispute tools, verify every business rule & RLS policy end-to-end, and deploy cleanly to Cloudflare Pages + Supabase.

### References
- Admin & MVP rules: [PROJECT_SPEC.md §4, §6](./PROJECT_SPEC.md)
- Hosting & free-tier limits: [TECH_STACK.md §1, §2](./TECH_STACK.md)
- RLS & schema rules: [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- Security rules: [API_CONTRACT.md](./API_CONTRACT.md)

### Step-by-Step Tasks
1. **Admin Verification Queue (`/admin`):**
   - Implement `GET /api/admin/verifications` and `PATCH /api/admin/verifications/{type}/{id}`.
   - Allow Admin to inspect `gst_number` and signed URLs for `verification-docs`, then **Approve** (`verification_status = 'verified'`, `users.is_verified = true`) or **Reject** (with `rejection_reason`), creating a `verification_status` alert.
2. **Request Monitoring & Dispute Handling:**
   - Admin dashboard tab listing active `critical` requests (highlighting any unconfirmed > 15 mins) and `orders` marked `disputed`.
   - Allow Factory to flag an issue (setting `orders.status = 'disputed'`) and Admin to review & resolve (`receipt_confirmed` or `cancelled`, releasing `reserved_quantity` if cancelled).
3. **Audit Trail View (No Schema Drift):**
   - Build an Admin timeline/audit view per request/order combining immutable timestamps (`requests.created_at`, `quotes.confirmed_at`, `orders.created_at`, `deliveries.pickup_time`, `deliveries.delivery_time`, `orders.receipt_confirmed_at`) and `alerts` history.
   - *Strict Rule Reminder:* Do **not** invent a separate `audit_logs` table unless you update [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) first.
4. **Role-Permission & Business-Rule Testing Checklist:**
   - Test every rule explicitly with 2 Factories, 2 Dealers (1 verified, 1 pending), 1 Workshop, and 1 Admin:
     - Pending dealer stock does **not** appear in `GET /api/inventory/nearby`.
     - Factory A cannot read Factory B's `requests`, `quotes`, or `orders` (both via Edge Functions and direct Supabase client queries).
     - Dealer A cannot mutate Dealer B's `inventory` or `quotes`.
     - Urgent order cannot be created from an unconfirmed quote.
     - Critical quotes sort strictly `Availability → ETA → Price`.
     - Every Edge Function rejects missing/invalid JWTs (`401`) and wrong roles (`403`).
5. **Cloudflare Pages + Supabase Deployment Testing:**
   - Build static bundle (`npm run build`), verify locally with `npx wrangler pages dev out` (or `@opennextjs/cloudflare` preview if SSR is used), and deploy to **Cloudflare Pages**.
   - Run full end-to-end smoke test on the live URL: Register → Admin Verify → Inventory Import → Critical Request → Realtime Alert → Confirm Stock → Reserve Order → Porter Delivery → Confirm Receipt + Rating.
   - Verify free-tier health: DB size well under 500 MB, compressed photos well under 1 GB, and note Supabase 7-day inactivity pause policy for demo upkeep.

### Exit Criteria
- All 6 Business Rules ([PROJECT_SPEC.md §6](./PROJECT_SPEC.md)) and all 4 API Security Rules ([API_CONTRACT.md](./API_CONTRACT.md)) pass manual/automated test cases.
- Live Cloudflare Pages deployment completes the entire 8-step Hingna MIDC workflow end-to-end without console errors, CORS issues, or paid services.
