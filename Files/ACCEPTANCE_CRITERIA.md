# Acceptance Criteria (`ACCEPTANCE_CRITERIA.md`)

> **Completion Rule:** A feature or phase in [BUILD_PHASES.md](./BUILD_PHASES.md) is only **done** when every checkbox below passes against [PROJECT_SPEC.md](./PROJECT_SPEC.md), [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md), and [API_CONTRACT.md](./API_CONTRACT.md).

---

## 1. Authentication & Admin Verification

- [ ] Users can register and log in via Supabase Auth with one of the allowed roles (`factory_maintenance`, `factory_procurement`, `dealer`, `workshop`, `admin`).
- [ ] Factory onboarding (`POST /api/factories`) and Supplier onboarding (`POST /api/dealers` with `supplier_type`: `dealer | workshop | factory_surplus`) capture zone + OpenStreetMap/Leaflet pin coordinates (`latitude`, `longitude`) and default `verification_status` to `'pending'`.
- [ ] Verification documents upload to the private `verification-docs` bucket and are viewable only by the owner and `admin`.
- [ ] Admin can view pending registrations (`GET /api/admin/verifications`) and approve or reject them (`PATCH /api/admin/verifications/{type}/{id}`), updating `users.is_verified` and creating an `alerts` record.
- [ ] Unverified (`pending` / `rejected`) suppliers **never** appear in `GET /api/inventory/nearby` or public search results.

---

## 2. Add Inventory *(Core + MVP)*

- [ ] A verified dealer (or workshop / opted-in surplus factory) can add a part (`POST /api/inventory`). *(Pending dealers may draft private stock, which remains hidden publicly until verified.)*
- [ ] Part `name`, `quantity`, and `condition` (`new_oem | new_aftermarket | surplus_unused | refurbished`) are required.
- [ ] `quantity` cannot be negative (`>= 0`).
- [ ] An image (`image_url`) is optional; when provided, it is compressed client-side and stored in `part-photos`.
- [ ] The inventory appears in the dealer dashboard (`GET /api/inventory`).
- [ ] Other users cannot edit or delete the dealer's inventory (enforced by Supabase RLS and Edge Functions).
- [ ] The item can be marked as unavailable (`stock_status = 'out_of_stock'` or `quantity = 0`).
- [ ] Every inventory item displays `last_verified_at` and supports one-click verification (`PATCH /api/inventory/{id}/confirm`).
- [ ] Bulk CSV/Excel import (`POST /api/inventory/import`) imports valid rows and reports skipped rows without crashing on messy sheets.

---

## 3. Create Urgent Request *(Core + MVP)*

- [ ] A factory user (`factory_maintenance` or `factory_procurement`) can create a request (`POST /api/requests`).
- [ ] Part `description` and `requested_quantity` (`> 0`) are required (`part_id` is optional for free-text spec searches).
- [ ] `urgency` (`critical | high | normal`) is required.
- [ ] `critical` requests appear first in the Admin monitoring dashboard and supplier incoming request feed (`GET /api/dealer/requests`).
- [ ] The factory can view the request status (`GET /api/requests`, `GET /api/requests/{id}`) and cancel an `open` / `quotes_received` request before reservation.
- [ ] The request is stored in the `requests` table with server-derived `factory_id`, and Factories can view **only** their own requests and orders.
- [ ] An optional broken-part photo can be uploaded to `part-photos`.

---

## 4. Nearby Matching & Alerts

- [ ] `GET /api/inventory/nearby` returns only `dealers.verification_status = 'verified'` suppliers with `(quantity - reserved_quantity) > 0` within `radius_km`.
- [ ] Search matches exact `part_id` / `part_number`, `compatible_codes`, `category`, and `description` keywords.
- [ ] Matching verified suppliers receive an in-app `alerts` row via Supabase Realtime (and email for `critical`/`high` requests when email is configured).
- [ ] Factory request detail view displays live stock confirmation status (`pending` vs `confirmed`) and an OpenStreetMap/Leaflet nearby supplier map within `radius_km`.
- [ ] Unconfirmed `critical` requests older than 15 minutes surface an escalation prompt on Factory and Admin dashboards.

---

## 5. Quotes & Order Reservation

- [ ] Only a verified supplier can confirm stock and submit a quote (`POST /api/requests/{id}/quotes`), setting `status = 'confirmed'` and `confirmed_at`.
- [ ] For `critical` requests, confirmed quotes are ranked strictly by **Availability (full qty first) → Shortest `estimated_delivery_time` → Lowest total price**.
- [ ] An urgent order **cannot** be reserved unless a supplier has first confirmed stock (`quote.status === 'confirmed'`).
- [ ] Reserving an order (`POST /api/orders`) computes `total_amount` strictly on the server, generates a 4-digit `handover_otp`, stores offline `payment_mode` (`upi_on_delivery | cash_on_delivery | b2b_credit`), and atomically increments `inventory.reserved_quantity`.
- [ ] Concurrent reservations for the last available unit succeed once (`201`) and reject the second attempt (`409 CONFLICT`).

---

## 6. Create Delivery *(Core + MVP)*

- [ ] Only a confirmed/reserved order (`orders.status = 'reserved'`, backed by a `confirmed` quote) can create a delivery (`POST /api/deliveries`).
- [ ] Delivery `provider` (`porter` or `self_pickup`) and `vehicle_type` (`two_wheeler | three_wheeler | mini_truck | self_pickup`) are stored.
- [ ] Porter booking ID (`provider_order_id`, or `PLT-*` pilot reference in manual fallback mode) and `tracking_url` (when returned) are stored.
- [ ] Delivery `status` (`requested | driver_assigned | picked_up | in_transit | delivered`) and supplier pickup → factory gate drop pins (OpenStreetMap/Leaflet) are visible to both the factory and dealer (`/orders/[id]`).
- [ ] A proof-of-delivery image (`proof_image_url` in `delivery-proof` bucket) can be uploaded via manual pilot update (`PATCH /api/deliveries/{id}/status`) or Porter webhook (`POST /api/webhooks/porter`).

---

## 7. Receipt Confirmation, Ratings & Security

- [ ] Factory confirms physical receipt (`PATCH /api/orders/{id}/confirm-receipt`) only with the valid `handover_otp`, permanently deducting `inventory.quantity`, releasing `inventory.reserved_quantity`, and marking `requests.status = 'completed'`.
- [ ] Factory can submit one 1–5 star rating per completed order (`POST /api/orders/{id}/rating`), updating `dealers.rating` and `dealers.rating_count`.
- [ ] Factory can flag a disputed order (`orders.status = 'disputed'`), and Admin can review and resolve it.
- [ ] Every Edge Function validates inputs with `zod`, rejects unauthenticated requests (`401`) and unauthorized roles (`403`), and never trusts client-supplied price, quantity totals, or role claims.
- [ ] Application builds cleanly for **Cloudflare Pages** and passes end-to-end smoke testing on free tiers with no real secrets committed to Markdown or GitHub.
