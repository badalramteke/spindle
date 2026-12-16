# Database Schema (`DATABASE_SCHEMA.md`)

> **Strict Schema Rule:** **Do not create new tables or rename existing fields without updating this file first.**
>
> All tables live in **Supabase PostgreSQL** (`public` schema) with **Row-Level Security (RLS)** enabled. Every original table and field is preserved; missing fields/tables required by [PROJECT_SPEC.md](./PROJECT_SPEC.md) and [TECH_STACK.md](./TECH_STACK.md) are clearly marked as `Added`.

---

## 1. `users`
Application profile linked 1:1 with `auth.users(id)`.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK, FK → `auth.users.id`) | Matches Supabase Auth user ID |
| `email` | `text` (unique, not null) | User login email |
| `full_name` | `text` (not null) | Contact person name |
| `phone` | `text` | Phone / WhatsApp number |
| `role` | `text` (not null) | `'factory_maintenance' \| 'factory_procurement' \| 'dealer' \| 'workshop' \| 'admin'` |
| `is_verified` | `boolean` (default `false`) | Set `true` after Admin approval |
| `created_at` | `timestamptz` (default `now()`) | Account creation timestamp |

---

## 2. `factories`
Manufacturing units in Hingna MIDC (and later MIHAN / Butibori).

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Factory ID |
| `owner_user_id` | `uuid` (FK → `users.id`) | Primary factory account |
| `name` | `text` (not null) | Factory / unit name |
| `address` | `text` (not null) | Plot / MIDC phase address |
| `latitude` | `double precision` | Used for distance / PostGIS point |
| `longitude` | `double precision` | Used for distance / PostGIS point |
| `contact_person` | `text` (not null) | Floor / store contact |
| `phone` | `text` (not null) | Direct contact number |
| `verification_status` | `text` (default `'pending'`) | `'pending' \| 'verified' \| 'rejected'` |
| `zone` *(Added)* | `text` | `'hingna_phase_1' \| 'hingna_phase_2' \| 'hingna_road' \| 'electronics_zone' \| 'lokmanya_nagar'` |
| `gst_number` *(Added)* | `text` | GSTIN or Udyam registration number |
| `verification_doc_url` *(Added)* | `text` | Path in private `verification-docs` bucket |
| `rejection_reason` *(Added)* | `text` | Shown if `verification_status = 'rejected'` |
| `created_at` *(Added)* | `timestamptz` (default `now()`) | Record creation time |

---

## 3. `dealers`
Verified suppliers: Spare-part dealers, repair workshops, and factories opted in to share surplus stock.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Supplier ID |
| `owner_user_id` | `uuid` (FK → `users.id`) | Supplier account owner |
| `business_name` | `text` (not null) | Shop / workshop / factory store name |
| `address` | `text` (not null) | Shop / unit address |
| `latitude` | `double precision` | Used for distance / PostGIS point |
| `longitude` | `double precision` | Used for distance / PostGIS point |
| `gst_number` | `text` | GSTIN / Shop Act / Udyam number |
| `verification_status` | `text` (default `'pending'`) | `'pending' \| 'verified' \| 'rejected'` (Rule: only `'verified'` can publish public stock) |
| `rating` | `numeric(3,2)` (default `0.00`) | Cached average star rating (0.00–5.00) |
| `supplier_type` *(Added)* | `text` (default `'dealer'`) | `'dealer' \| 'workshop' \| 'factory_surplus'` |
| `zone` *(Added)* | `text` | Hingna MIDC zone |
| `phone` *(Added)* | `text` (not null) | Pickup / confirmation phone |
| `rating_count` *(Added)* | `integer` (default `0`) | Total ratings received |
| `verification_doc_url` *(Added)* | `text` | Path in private `verification-docs` bucket |
| `rejection_reason` *(Added)* | `text` | Shown if `verification_status = 'rejected'` |
| `created_at` *(Added)* | `timestamptz` (default `now()`) | Record creation time |

---

## 4. `parts`
Canonical and supplier-contributed spare-part catalog.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Part ID |
| `part_number` | `text` | OEM / SKU code (e.g., `6205-2RS`) |
| `name` | `text` (not null) | Human-readable part name |
| `brand` | `text` | Brand / OEM (e.g., `SKF`, `Omron`, `Fenner`) |
| `category` | `text` (not null) | `Bearings \| Belts \| Sensors \| Valves \| Hydraulics \| Motors \| Fasteners \| Electricals \| Other` |
| `description` | `text` | Plain specs (e.g., `25mm bore, 52mm OD, 24V PNP`) |
| `compatible_machine` | `text` | Common machines (e.g., `CNC Lathe, Conveyor`) |
| `compatible_codes` *(Added)* | `text` | Equivalent cross-reference codes (e.g., `FAG 6205-2RSR, NBC 6205`) |
| `weight_kg` *(Added)* | `numeric(8,2)` (default `1.0`) | Used to choose Porter `two_wheeler` vs `three_wheeler` vs `mini_truck` |
| `created_at` *(Added)* | `timestamptz` (default `now()`) | Record creation time |

---

## 5. `inventory`
Live stock owned by each `dealer_id`.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Inventory row ID |
| `dealer_id` | `uuid` (FK → `dealers.id`, not null) | Only editable by owning dealer |
| `part_id` | `uuid` (FK → `parts.id`, not null) | Linked part |
| `quantity` | `integer` (not null, `>= 0`) | Total physical stock on shelf |
| `minimum_quantity` | `integer` (default `1`) | Low-stock alert threshold |
| `condition` | `text` (not null) | `'new_oem' \| 'new_aftermarket' \| 'surplus_unused' \| 'refurbished'` |
| `price` | `numeric(10,2)` (not null, `>= 0`) | Unit price in INR (₹) |
| `image_url` | `text` | Path/URL in `part-photos` bucket |
| `stock_status` | `text` (default `'in_stock'`) | `'in_stock' \| 'low_stock' \| 'out_of_stock'` |
| `last_verified_at` | `timestamptz` (not null, default `now()`) | Mandatory freshness timestamp shown in UI |
| `reserved_quantity` *(Added)* | `integer` (not null, default `0`) | Locked by active reserved orders (`available = quantity - reserved_quantity`) |
| `updated_at` *(Added)* | `timestamptz` (default `now()`) | Last edit timestamp |

---

## 6. `requests`
Spare-part requests raised by factories.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Request ID |
| `factory_id` | `uuid` (FK → `factories.id`, not null) | Only visible to owning factory (and matched suppliers) |
| `part_id` | `uuid` (nullable FK → `parts.id`) | Nullable when factory searches via free-text specs |
| `description` | `text` (not null) | Specs, breakdown context, or exact part details |
| `requested_quantity` | `integer` (not null, `> 0`) | Units needed |
| `urgency` | `text` (not null) | `'critical' \| 'high' \| 'normal'` |
| `required_by` | `timestamptz` | Target deadline |
| `status` | `text` (default `'open'`) | `'open' \| 'quotes_received' \| 'reserved' \| 'in_delivery' \| 'completed' \| 'cancelled'` |
| `image_url` | `text` | Optional photo of broken part/nameplate (`part-photos` bucket) |
| `created_at` | `timestamptz` (default `now()`) | Creation timestamp |
| `search_query` *(Added)* | `text` | Raw search text/part code entered by factory |
| `category` *(Added)* | `text` | Selected category filter when `part_id` is null |
| `machine_name` *(Added)* | `text` | Optional stopped machine identifier |

---

## 7. `quotes`
Supplier stock confirmations & quotes for a request. *(Rule: supplier must confirm stock here before factory can reserve an urgent order.)*

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Quote ID |
| `request_id` | `uuid` (FK → `requests.id`, not null) | Target factory request |
| `dealer_id` | `uuid` (FK → `dealers.id`, not null) | Confirming supplier |
| `quantity` | `integer` (not null, `> 0`) | Confirmed available quantity (supports partial qty) |
| `price` | `numeric(10,2)` (not null, `>= 0`) | Confirmed unit price in INR (₹) |
| `condition` | `text` (not null) | `'new_oem' \| 'new_aftermarket' \| 'surplus_unused' \| 'refurbished'` |
| `estimated_delivery_time` | `integer` (not null) | Estimated delivery time in **minutes** (used in Critical ranking) |
| `status` | `text` (default `'pending'`) | `'pending' \| 'confirmed' \| 'declined' \| 'selected' \| 'expired'` |
| `inventory_id` *(Added)* | `uuid` (nullable FK → `inventory.id`) | Links to stock item to lock `reserved_quantity` |
| `delivery_fee` *(Added)* | `numeric(10,2)` (default `0`) | Estimated Porter delivery charge in INR |
| `distance_km` *(Added)* | `numeric(6,2)` | Calculated distance from supplier to factory |
| `notes` *(Added)* | `text` | Shelf/brand/handover note from supplier |
| `photo_url` *(Added)* | `text` | Optional live photo of part taken during confirmation |
| `confirmed_at` *(Added)* | `timestamptz` | Timestamp when supplier confirmed stock |
| `created_at` *(Added)* | `timestamptz` (default `now()`) | Quote creation time |

---

## 8. `orders`
Reserved orders between a factory and a selected supplier.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Order ID |
| `request_id` | `uuid` (FK → `requests.id`, not null) | Source request |
| `quote_id` | `uuid` (FK → `quotes.id`, unique, not null) | Winning confirmed quote |
| `factory_id` | `uuid` (FK → `factories.id`, not null) | Buying factory |
| `dealer_id` | `uuid` (FK → `dealers.id`, not null) | Fulfilling supplier |
| `total_amount` | `numeric(10,2)` (not null) | `(quote.price * quantity) + delivery_fee` |
| `status` | `text` (default `'reserved'`) | `'reserved' \| 'in_delivery' \| 'delivered' \| 'receipt_confirmed' \| 'cancelled' \| 'disputed'` |
| `created_at` | `timestamptz` (default `now()`) | Reservation time |
| `quantity` *(Added)* | `integer` (not null) | Reserved units |
| `payment_mode` *(Added)* | `text` (default `'upi_on_delivery'`) | `'upi_on_delivery' \| 'cash_on_delivery' \| 'b2b_credit'` (no online payment in MVP) |
| `handover_otp` *(Added)* | `text` | 4-digit gate-pass OTP for delivery confirmation |
| `receipt_confirmed_at` *(Added)* | `timestamptz` | Timestamp when factory confirms receipt |

---

## 9. `deliveries`
Porter hyperlocal delivery (or manual pilot fallback) attached to an order.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Delivery ID |
| `order_id` | `uuid` (FK → `orders.id`, unique, not null) | Associated order |
| `provider` | `text` (default `'porter'`) | `'porter' \| 'self_pickup'` |
| `provider_order_id` | `text` | Porter booking / manual pilot reference ID |
| `tracking_url` | `text` | Porter tracking link (if available) |
| `status` | `text` (default `'requested'`) | `'requested' \| 'driver_assigned' \| 'picked_up' \| 'in_transit' \| 'delivered' \| 'cancelled'` |
| `pickup_time` | `timestamptz` | Actual pickup time |
| `delivery_time` | `timestamptz` | Actual delivery time |
| `proof_image_url` | `text` | Gate handover proof in `delivery-proof` bucket |
| `vehicle_type` *(Added)* | `text` (default `'two_wheeler'`) | `'two_wheeler' \| 'three_wheeler' \| 'mini_truck' \| 'self_pickup'` |
| `driver_name` *(Added)* | `text` | Driver name for factory gate entry |
| `driver_phone` *(Added)* | `text` | Driver phone number |
| `vehicle_number` *(Added)* | `text` | Registration plate for MIDC gate security |
| `updated_at` *(Added)* | `timestamptz` (default `now()`) | Last status update |

---

## 10. `ratings` *(Added — Required for MVP Ratings)*
Post-delivery supplier feedback tied to a completed order.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Rating ID |
| `order_id` | `uuid` (FK → `orders.id`, unique, not null) | One rating per completed order |
| `factory_id` | `uuid` (FK → `factories.id`, not null) | Reviewer |
| `dealer_id` | `uuid` (FK → `dealers.id`, not null) | Rated supplier |
| `stars` | `integer` (not null, `1..5`) | Star score |
| `tags` | `text[]` | e.g., `['Fast Response', 'Exact Part']` |
| `comment` | `text` | Optional short review |
| `created_at` | `timestamptz` (default `now()`) | Submitted timestamp |

---

## 11. `alerts` *(Added — Required for MVP Realtime & Email Alerts)*
Stores in-app notifications (streamed via Supabase Realtime) and email dispatch status.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Alert ID |
| `user_id` | `uuid` (FK → `users.id`, not null) | Recipient user |
| `request_id` | `uuid` (nullable FK → `requests.id`) | Related request |
| `order_id` | `uuid` (nullable FK → `orders.id`) | Related order |
| `type` | `text` (not null) | `'urgent_request' \| 'quote_confirmed' \| 'order_reserved' \| 'delivery_update' \| 'verification_status'` |
| `title` | `text` (not null) | Short notification heading |
| `message` | `text` (not null) | Alert body |
| `channel` | `text` (default `'in_app'`) | `'in_app' \| 'email'` |
| `is_read` | `boolean` (default `false`) | Unread badge state |
| `created_at` | `timestamptz` (default `now()`) | Alert timestamp |

---

## Key Indexes & RLS Enforcement Summary
- **Search & Matching Indexes:** `parts(part_number, category)`, `parts(name, compatible_codes)` (GIN trigram index for fuzzy search), `inventory(dealer_id, stock_status, last_verified_at)`, `dealers(verification_status, latitude, longitude)`.
- **RLS Rule 1 (Public Inventory):** `SELECT` on `inventory` is allowed publicly **only** when the owning `dealers.verification_status = 'verified'` and `(quantity - reserved_quantity) > 0` (plus the owning dealer can always read/write their own rows).
- **RLS Rule 2 (Factory Isolation):** `requests` and `orders` are readable/writable only by `factory_id` owner (or matched `dealer_id` on `orders` / notified `requests`) and `admin`.
- **RLS Rule 3 (Dealer Isolation):** `inventory` and `quotes` mutations (`INSERT`/`UPDATE`/`DELETE`) are restricted strictly to the owning `dealer_id`.

> **Reminder:** Do not create new tables or rename existing fields without updating this file first.
