# API Contract (`API_CONTRACT.md`)

> **Strict API Rule:** Do not invent new endpoints or change request/response payloads without updating this file first. Keep field mappings strictly aligned with [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md).

---

## Architecture & Auth Conventions

- **Runtime ([TECH_STACK.md](./TECH_STACK.md)):** All `/api/*` endpoints are implemented as **Supabase Edge Functions** (`${SUPABASE_URL}/functions/v1/<function-name>`), with no separate backend server.
- **Authentication:** Every endpoint (except `POST /api/webhooks/porter`, which uses a shared webhook secret header) requires `Authorization: Bearer <supabase_access_token>`.
- **Role Verification:** Server derives `user_id` and `role` from the verified JWT + `users` table—**never** from client request bodies.
- **Standard Error Format:**
  ```json
  {
    "error": {
      "code": "FORBIDDEN | VALIDATION_ERROR | NOT_FOUND | CONFLICT | UNAUTHORIZED",
      "message": "Human-readable explanation",
      "details": {}
    }
  }
  ```

---

## 1. Onboarding & Admin Verification APIs *(Added for MVP)*

### Register Factory Profile
`POST /api/factories` *(Role: `factory_maintenance` | `factory_procurement`)*
- **Input:** `{ "name", "address", "zone", "latitude", "longitude", "contact_person", "phone", "gst_number", "verification_doc_url" }`
- **Response (`201`):** Created `factories` row with `verification_status: "pending"`.

### Register Dealer / Workshop / Surplus Factory Profile
`POST /api/dealers` *(Role: `dealer` | `workshop` | `factory_procurement`)*
- **Input:** `{ "business_name", "supplier_type", "address", "zone", "latitude", "longitude", "phone", "gst_number", "verification_doc_url" }`
- **Response (`201`):** Created `dealers` row with `verification_status: "pending"`.

### List Pending Verifications
`GET /api/admin/verifications?status=pending` *(Role: `admin`)*
- **Response (`200`):** `{ "factories": [...], "dealers": [...] }`.

### Approve or Reject Registration
`PATCH /api/admin/verifications/{type}/{id}` *(Role: `admin`; `type = factory | dealer`)*
- **Input:** `{ "verification_status": "verified" | "rejected", "rejection_reason": "optional string" }`
- **Side Effects:** Updates `users.is_verified = true` when approved and creates an `alerts` row (`verification_status`).

---

## 2. Factory APIs

### Create spare-part request
`POST /api/requests` *(Role: `factory_maintenance` | `factory_procurement`)*

Input:
```json
{
  "part_id": "uuid-or-null",
  "search_query": "SKF 6204 bearing",
  "category": "Bearings",
  "description": "SKF 6204 bearing, 20mm bore, urgent line stop",
  "machine_name": "CNC Lathe #3",
  "quantity": 2,
  "urgency": "critical",
  "required_by": "2026-12-20T12:00:00Z",
  "image_url": "optional-storage-path"
}
```
*(Maps `quantity` → `requests.requested_quantity` in DB; `part_id` is nullable for free-text spec queries.)*
- **Side Effects:** Triggers nearby verified supplier search and inserts `urgent_request` rows into `alerts` (and dispatches MVP email for `critical`/`high`).
- **Response (`201`):** Created `requests` record.

### List factory requests
`GET /api/requests?status=open` *(Role: `factory_*` — returns only owning factory's requests)*
- **Response (`200`):** `{ "requests": [...] }`.

### Get request detail & ranked quotes
`GET /api/requests/{id}` *(Role: owning `factory_*` or `admin`)*
- **Response (`200`):** Request details + `quotes` list.
- **Ranking Rule:** When `urgency == "critical"`, confirmed quotes are sorted strictly by:
  1. Available/confirmed `quantity >= requested_quantity` first
  2. Shortest `estimated_delivery_time` (minutes) second
  3. Lowest `(price * quantity) + delivery_fee` third.

### Find nearby inventory
`GET /api/inventory/nearby?request_id={id}&radius_km=5` *(Role: `factory_*`)*
- **Server Behavior:** Queries only `dealers.verification_status = 'verified'` and `(inventory.quantity - inventory.reserved_quantity) > 0` within `radius_km` (Hingna MIDC default `5`–`15` km) using PostGIS/Haversine distance. Matches exact `part_id`, `parts.compatible_codes`, and `description`/`search_query`.
- **Response (`200`):** `{ "matches": [{ "inventory_id", "dealer_id", "business_name", "supplier_type", "rating", "distance_km", "estimated_eta_mins", "part", "available_quantity", "price", "condition", "last_verified_at" }] }`.

---

## 3. Dealer / Supplier APIs

### List own inventory
`GET /api/inventory` *(Role: `dealer` | `workshop` | `factory_procurement` with `dealers` profile)*
- **Response (`200`):** Owning dealer's `inventory` joined with `parts`.

### Create inventory item
`POST /api/inventory` *(Role: verified or pending supplier — note: only `verified` suppliers appear publicly)*
- **Input:**
  ```json
  {
    "part_id": "uuid-or-null",
    "part": { "part_number": "6204-2RS", "name": "Deep Groove Bearing 6204", "brand": "SKF", "category": "Bearings", "description": "20mm bore", "compatible_codes": "FAG 6204", "weight_kg": 0.11 },
    "quantity": 10,
    "minimum_quantity": 2,
    "condition": "new_oem",
    "price": 320.00,
    "image_url": "optional-storage-path"
  }
  ```
- **Response (`201`):** Created `inventory` row with `last_verified_at = now()`.

### Bulk import inventory (CSV / Spreadsheet)
`POST /api/inventory/import` *(Role: supplier)*
- **Input:** `{ "items": [{ "part_name", "part_number", "brand", "category", "quantity", "price", "condition" }] }` (parsed client-side from messy Excel/CSV).
- **Response (`200`):** `{ "imported_count": 25, "skipped": [...] }`.

### Edit / Delete own inventory
`PATCH /api/inventory/{id}` and `DELETE /api/inventory/{id}` *(Role: owning supplier only)*

### Confirm inventory (freshness stamp)
`PATCH /api/inventory/{id}/confirm` *(Role: owning supplier only)*
- **Input:** `{ "quantity": 8, "price": 320.00 }` *(optional updates)*
- **Server Behavior:** Updates `last_verified_at = now()` and recalculates `stock_status` (`in_stock` | `low_stock` | `out_of_stock`).

### List incoming matching requests for supplier
`GET /api/dealer/requests` *(Role: verified supplier)*
- **Response (`200`):** Nearby open requests matching the supplier's inventory/category.

### Respond to request (Confirm Stock & Quote)
`POST /api/requests/{id}/quotes` *(Role: verified supplier only)*
- **Input:**
  ```json
  {
    "inventory_id": "uuid-or-null",
    "quantity": 2,
    "price": 320.00,
    "condition": "new_oem",
    "estimated_delivery_time": 35,
    "delivery_fee": 60.00,
    "notes": "Ready at counter, Hingna Road shop",
    "photo_url": "optional-storage-path"
  }
  ```
- **Server Behavior:** Validates `dealers.verification_status == 'verified'`, sets `status = 'confirmed'`, `confirmed_at = now()`, calculates `distance_km` server-side, and creates a `quote_confirmed` alert for the factory.

---

## 4. Orders, Receipt & Ratings APIs *(Added for MVP Workflow)*

### Select quote & reserve order
`POST /api/orders` *(Role: owning `factory_*`)*
- **Input:** `{ "request_id": "uuid", "quote_id": "uuid", "payment_mode": "upi_on_delivery" | "cash_on_delivery" | "b2b_credit" }`
- **Server Behavior (Atomic Transaction):**
  - Verifies `quote.status == 'confirmed'` (Rule: cannot reserve unconfirmed urgent stock).
  - Computes `quantity` and `total_amount = (quote.price * quote.quantity) + quote.delivery_fee` **strictly on the server**.
  - Increments `inventory.reserved_quantity += quote.quantity` (returns `409 CONFLICT` if insufficient stock).
  - Marks `quote.status = 'selected'`, `request.status = 'reserved'`, generates 4-digit `handover_otp`, and notifies supplier.
- **Response (`201`):** Created `orders` row + gate-pass summary.

### List / Get orders
`GET /api/orders` and `GET /api/orders/{id}` *(Role: owning factory, assigned dealer, or admin)*

### Confirm receipt
`PATCH /api/orders/{id}/confirm-receipt` *(Role: owning `factory_*`)*
- **Input:** `{ "handover_otp": "4821" }`
- **Server Behavior:** Validates `handover_otp`, updates `orders.status = 'receipt_confirmed'`, `receipt_confirmed_at = now()`, `requests.status = 'completed'`, and permanently deducts `inventory.quantity` & releases `inventory.reserved_quantity`.

### Submit supplier rating
`POST /api/orders/{id}/rating` *(Role: owning `factory_*`, only after `receipt_confirmed`)*
- **Input:** `{ "stars": 5, "tags": ["Fast Response", "Exact Part"], "comment": "Delivered in 30 mins" }`
- **Server Behavior:** Inserts into `ratings` (1 per `order_id`) and recalculates `dealers.rating` and `dealers.rating_count`.

---

## 5. Delivery APIs

### Create Porter delivery
`POST /api/deliveries` *(Role: owning `factory_*` or assigned `dealer`)*
- **Input:** `{ "order_id": "uuid", "provider": "porter" | "self_pickup" }`
- **Server Behavior:**
  - Calculates total weight from `parts.weight_kg * orders.quantity` and selects Nagpur Porter tier (`two_wheeler` ≤ 20 kg, `three_wheeler` ≤ 500 kg, `mini_truck` ≤ 750 kg).
  - Calls Porter API if configured, or creates manual pilot booking (`provider_order_id = "PLT-..."`, `status = "requested"`).
  - Updates `orders.status = 'in_delivery'` and `requests.status = 'in_delivery'`.
- **Response (`201`):** Created `deliveries` record.

### Update delivery status (Manual Pilot Fallback)
`PATCH /api/deliveries/{id}/status` *(Role: assigned `dealer` or `admin`)*
- **Input:** `{ "status": "driver_assigned" | "picked_up" | "in_transit" | "delivered", "driver_name": "...", "driver_phone": "...", "vehicle_number": "...", "proof_image_url": "..." }`
- **Server Behavior:** Sets `pickup_time` / `delivery_time`, updates `orders.status = 'delivered'` on delivery, and emits `delivery_update` alert.

### Receive Porter update (Webhook)
`POST /api/webhooks/porter` *(Auth: `X-Porter-Signature` / shared secret header)*
- **Input:** `{ "provider_order_id": "...", "status": "...", "tracking_url": "...", "driver_name": "...", "driver_phone": "...", "vehicle_number": "..." }`
- **Server Behavior:** Verifies webhook signature, maps Porter status to `deliveries.status`, updates timestamps, and triggers `delivery_update` alert.

---

## 6. Alerts API *(Added for MVP Alerts)*

### List user alerts & mark read
- `GET /api/alerts?unread_only=true` *(Role: authenticated user — own alerts only)*
- `PATCH /api/alerts/{id}/read` *(Role: owning user only)*

---

## Security & Validation Rules

1. **Validate all input on the server** using shared `zod` schemas in every Supabase Edge Function.
2. **Never trust price, quantity, or user role from the client** — always compute `total_amount`, verify stock availability, and read `role` from the authenticated user record in the DB.
3. **Return consistent error responses** using the standard `{ error: { code, message, details } }` JSON envelope and proper HTTP status codes (`400`, `401`, `403`, `404`, `409`).
4. **Protect every endpoint with authentication and authorization** — verify JWT, enforce role checks, and pair with Supabase RLS policies.
