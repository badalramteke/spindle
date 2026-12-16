# Hingna MIDC Spare-Parts Platform — Product & Vibe-Coding Guide

> **Strict AI Rule:** When requirements are unclear, stop and ask for clarification. Do not invent features, database fields, APIs, user roles or business rules.

> **Purpose of this document:** A complete, plain-English blueprint for building the **Hingna MIDC Spare-Parts Platform**. It combines the original MVP scope, [Problem_Statement.md](./Problem_Statement.md), and real-world research on Hingna MIDC (Nagpur), MSME spare-part workflows, and Porter hyperlocal delivery so anyone (human or AI coding assistant) can build the app cleanly without guessing.

---

## 1. The Big Picture

### Problem We Are Solving
In **Hingna MIDC (Nagpur)**, factories run CNC machines, presses, conveyors, hydraulic systems, motors, and packaging lines. When one small part fails (a bearing, proximity sensor, V-belt, solenoid valve, or oil seal), the entire production line stops. Every hour of downtime costs money, delays deliveries, and leaves workers idle.

Meanwhile, the exact same part is often sitting **1–5 km away** in:
- A local spare-part dealer's shop
- A nearby repair workshop (new or refurbished)
- Another factory's storeroom as unused/surplus ("dead") stock

Small factories often track stock on **paper or messy Excel sheets**, so nobody knows what is available nearby. A part found tomorrow is already too late.

### Goal
Build a fast, trusted **web application** that helps factories in Hingna MIDC **find, confirm, reserve, and receive** critical spare parts from nearby verified suppliers within hours—and later scale to **MIHAN** and **Butibori MIDC**.

---

## 2. Target Users & Roles

| Role | Who They Are | What They Do on the Platform |
| :--- | :--- | :--- |
| **Factory Maintenance Team** | Plant engineers, maintenance supervisors, machine operators | Raise urgent part requests when a line stops; check specs/photos; track Porter delivery; confirm part receipt. |
| **Factory Procurement Team** | Store managers, purchase officers | Compare quotes/ETA; reserve & approve orders; list their own factory's **unused surplus spares** (optional seller mode); manage gate-pass/challan details. |
| **Spare-Part Dealers** | Local industrial hardware, bearing, electrical, pneumatic & hydraulic shops | Upload/maintain stock (manually or via CSV/Excel); receive instant alerts for nearby requests; confirm real-time stock & price; hand over parts to Porter. |
| **Repair Workshops** | Motor rewinders, hydraulic/pneumatic repairers, CNC tool rooms | List **repaired/refurbished parts** and emergency replacement units; confirm availability quickly. |
| **Platform Administrators** | Cluster coordinator / platform ops team | Verify businesses (GST/Udyam/location check) before letting them publish public stock; monitor urgent unfulfilled requests; handle disputes/quality flags. |

> **Research Note (Two-Way Factory Role):** Many factories have ₹10–50 lakh worth of slow-moving or leftover spares in their storeroom. Allowing an **Admin-Verified Factory** to also opt in as a **Surplus Supplier** directly fulfills *"Dealer or factory inventory is searched"* without forcing them to create a separate dealer account.

---

## 3. Core End-to-End Workflow

```text
[1. Factory creates spare-part request]
                 │
                 ▼
[2. System searches verified Dealer, Workshop & Factory inventory]
                 │
                 ▼
[3. Nearby matching suppliers ranked (Availability -> ETA -> Price)]
                 │
                 ▼
[4. Request broadcast / sent to matching suppliers -> Stock confirmation timer]
                 │
                 ▼
[5. Supplier confirms stock, condition, price & pickup readiness]
                 │
                 ▼
[6. Factory compares quotes & selects supplier (Order Reserved)]
                 │
                 ▼
[7. Porter delivery booked (2-Wheeler / 3-Wheeler / Mini-Truck)]
                 │
                 ▼
[8. Delivery status updated (Assigned -> Picked Up -> In Transit -> Delivered)]
                 │
                 ▼
[9. Factory confirms receipt (Gate pass / condition check) + Leaves rating]
```

### Detailed Step-by-Step Breakdown
1. **Factory creates a spare-part request:**
   - Enters Part Name / Part Number (e.g., `SKF 6205-2RS`) OR basic specs (`25mm bore bearing`, `24V PNP sensor`, `B52 V-belt`), quantity, urgency level (`Line Stopped - Critical`, `Same Day - High`, `Planned - Normal`), machine type (optional), and factory gate address.
2. **Inventory is searched:**
   - Matches exact part numbers, cross-compatible/equivalent part numbers (e.g., SKF ≈ FAG ≈ NBC), and keyword/spec tags across **verified** suppliers only.
3. **Nearby matching suppliers are shown:**
   - Displays distance in km + estimated travel time from Hingna MIDC zones, stock status, last inventory verification timestamp, and supplier rating.
4. **Supplier confirms stock (Mandatory Gate):**
   - Because factory/dealer spreadsheets can be outdated, the supplier gets an urgent alert and must click **"Confirm Stock"** (verifying quantity on shelf, exact unit price, condition, and optionally attaching a quick photo of the part/box).
5. **Factory selects the supplier:**
   - Compares confirmed quotes side-by-side. Clicking **"Select & Reserve"** locks the inventory quantity (`reserved_qty`) so nobody else takes it.
6. **Porter delivery is booked:**
   - System recommends the right Porter vehicle based on part weight/size (see Section 5) and creates a Porter booking/tracking record. *(Option: Factory can also toggle "Self-Pickup by our runner" if the supplier is 500m away, while Porter remains the default integrated delivery flow.)*
7. **Delivery status is updated:**
   - Status moves through clear stages: `Booking Requested` → `Driver Assigned` → `Picked Up from Supplier` → `In Transit` → `Delivered at Factory Gate`.
8. **Factory confirms receipt:**
   - Maintenance/Store confirms part arrived in good working condition, releases reservation into completed order, and submits a quick 1–5 star rating for the supplier (speed, part accuracy, communication).

---

## 4. MVP Scope (Strictly Defined)

### Included in MVP
| Feature | Simple Description for Building |
| :--- | :--- |
| **Factory registration** | Sign up with Factory Name, MIDC Plot/Phase address, GPS pin/zone, GSTIN/Udyam number, contact person & phone/WhatsApp number. |
| **Dealer registration** | Sign up for Dealers, Repair Workshops (and Factories opting in to sell surplus) with Shop Name, category focus (Bearings, Electrical, Hydraulics, etc.), address/zone, and verification docs. |
| **Admin verification** | Simple Admin queue to view pending factories/suppliers, verify GST/ID/location details, and click **Approve** or **Reject** (with reason). |
| **Spare-part listings** | Clean catalog items with: Part Name, Part Number / SKU, Brand/OEM, Category, Equivalent/Compatible Part Numbers, Condition (`New OEM`, `New Aftermarket`, `Surplus Unused`, `Refurbished`), Price (₹), Qty in Stock, Approx Weight (kg), and `Last Verified At` timestamp. |
| **Inventory management** | Add/edit/delete own items, quick `+ / -` stock adjustment, **"Mark Stock Verified Today"** one-click button, and **Bulk CSV/Excel Import** (handles messy spreadsheets with simple column mapping). |
| **Urgent requests** | Request form with 3 urgency tiers: **Critical (Line Stopped)**, **High (Same Day)**, **Normal (Planned)**, plus optional breakdown note & required-by time. |
| **Nearby matching** | Filter & rank suppliers within Hingna MIDC (e.g., 0–15 km) using location coordinates/zones. Exact + compatible matches shown clearly. |
| **Alerts** | In-app real-time notification banner/bell + sound/badge for urgent requests, stock confirmations, order reservation, and delivery updates (simulated SMS/WhatsApp preview log if external API keys aren't connected yet). |
| **Quote comparison** | Side-by-side table/cards of suppliers who confirmed stock, showing: Availability, Estimated Delivery Time, Distance, Last Verified Time, Supplier Rating, and Price. |
| **Order reservation** | Once factory picks a supplier, stock is reserved (`status = reserved`) with a printable/viewable **Order & Gate-Pass Slip** (Order ID, Supplier, Factory, Part, Qty, Agreed Offline Payment Mode: Cash / UPI on Delivery / Credit). |
| **Porter delivery status** | Vehicle type recommendation + Porter booking summary + live-updating status timeline (`Booked` → `Driver Assigned` → `Picked Up` → `In Transit` → `Delivered`) + driver name/phone/vehicle number fields. |
| **Ratings** | Post-delivery 1–5 star rating + short tags (`Fast Response`, `Exact Part`, `Good Packaging`) shown on supplier profile & quote cards. |

### Not Included in MVP (Do NOT Build Yet)
Keep the codebase clean and fast by **explicitly excluding**:
- ❌ **Online payment gateway** (Razorpay/Stripe/escrow) — *Factories settle offline via UPI/Cash on delivery or standard B2B invoice/credit.*
- ❌ **AI image recognition** — *Use text/part-number/spec search and optional manual photo upload.*
- ❌ **Automatic price prediction** — *Suppliers quote their own price manually.*
- ❌ **Multi-city support** — *Focus tightly on Hingna MIDC, Nagpur (with clean zone data so MIHAN/Butibori can be added later).*
- ❌ **Complex warehouse management (WMS)** — *No bin/aisle barcode scanners, ERP sync, or multi-warehouse transfers.*
- ❌ **Multiple delivery providers** — *Porter only (plus optional factory self-pickup flag).*
- ❌ **Native Android or iOS apps** — *Build a mobile-responsive web app (works great on shop-floor phones and desktop browsers).*

---

## 5. Hingna MIDC & Domain Research (What Makes This Practical)

Adding these domain details makes the platform feel authentic to Nagpur's industrial cluster rather than a generic e-commerce clone:

### A. Hingna MIDC Geography & Pilot Rollout
- **Zones to seed in dropdown / map:**
  - Hingna MIDC Phase I & II (Engineering, CNC, Foundries, Auto-ancillaries)
  - Hingna Road / Lokmanya Nagar Industrial Belt (Spare-part dealer cluster)
  - Electronics Zone & Wadi Border (Sensors, PLCs, electricals, motors)
  - *(Future Phase 2 expansion: MIHAN SEZ & Butibori MIDC)*
- **Start Small, Grow Fast (from Problem Statement):**
  - **Week 1–2 Pilot:** Onboard 5–10 anchor factories + 5 core dealers (bearings, belts, electricals) + 2 repair workshops in Hingna MIDC.
  - **Month 1–2 Growth:** Open surplus-stock sharing between factories; add automated daily "Is your stock still accurate?" WhatsApp/in-app prompt.
  - **Month 3+:** Expand radius to MIHAN and Butibori MIDC (15–30 km) for rare parts.

### B. Common Spare-Part Categories & Search Reality
In real factories, maintenance teams often **don't know the OEM part number** (the label rubbed off the machine) or **accept equivalent brands**:
- **Categories:** `Bearings`, `Belts & Pulleys`, `Sensors & Switches`, `Valves & Pneumatics`, `Hydraulics & Seals`, `Motors & Drives`, `Fasteners & Hardware`, `Electricals & Switchgear`.
- **Search must support 3 ways to find a part:**
  1. **Exact Part Code:** e.g., `6205-2RS`, `E2B-M12KS04`, `B52`
  2. **Equivalent / Cross-Reference Code:** e.g., searching `SKF 6205` also matches `FAG 6205` or `NBC 6205` if tagged in `compatible_codes`
  3. **Plain Specs / Description:** e.g., `25mm bearing`, `24V proximity sensor`, `2 inch gate valve`

### C. Imperfect Data & Stale Inventory Handling
From `Problem_Statement.md`: *"Many small factories keep stock records on paper or in basic spreadsheets."*
- **Easy CSV/Excel Upload:** Allow uploading a simple 4-column sheet (`Part Name`, `Part Code`, `Qty`, `Price`) without forcing 20 mandatory fields.
- **Inventory Freshness Badges:**
  - 🟢 **Fresh:** Verified within last 48 hours
  - 🟡 **Check Needed:** Verified 3–14 days ago
  - 🔴 **Stale:** Not verified in 15+ days (pushed down in search results; supplier prompted to verify)

### D. Porter Delivery Vehicle Matching (Nagpur Reality)
Porter operates in Nagpur with specific vehicle tiers. Mapping part weight to vehicle type prevents booking errors:
- **Porter 2-Wheeler (Bike/Scooter):** Up to **20 kg** — Best for bearings, sensors, V-belts, valves, seals (fastest through Hingna traffic, ~15–35 mins).
- **Porter 3-Wheeler / E-Loader:** Up to **350–500 kg** — Best for medium motors, gearboxes, hydraulic pumps, bulk boxes.
- **Porter Tata Ace / Mini-Truck:** Up to **750 kg** — Best for heavy machine assemblies or large dies.
- **MVP Implementation Note:** Since live Porter Partner API access requires commercial onboarding, build a **Porter Delivery Simulator / Manual-Bridge**: clicking "Book Porter" generates the pickup/drop payload, selects the vehicle tier automatically from weight, assigns a mock/manual tracking ID, and lets the supplier/admin/demo toggle status steps cleanly.

### E. Missing Edge Cases Covered (Important!)
1. **What if no dealer confirms within 15 minutes on a Critical request?**
   - Show an escalation banner: *"No confirmation yet — auto-notifying next 5 suppliers / repair workshops within 15 km"* and allow the admin/factory to view phone numbers of verified matches as a fallback.
2. **What if the supplier only has partial quantity (e.g., factory needs 4 bearings, dealer has 2)?**
   - When confirming stock, allow supplier to enter `confirmed_qty` (e.g., `2 of 4 available`) so the factory knows before reserving.
3. **Offline Payment & Gate Security (B2B Reality):**
   - Factories don't let strangers or delivery riders in/out without paperwork. Generate a simple printable/shareable **Order & Gate-Pass Slip** with: Order ID, Part Name, Qty, Total Price (₹), Payment Method (`UPI on Delivery` / `Cash` / `B2B Credit`), and a **4-digit Delivery OTP** for handover verification.

---

## 6. Business Rules (Strict Enforcement)

Every developer or AI agent working on this project must enforce these rules in both **UI** and **Backend/Database**:

1. **Verified Suppliers Only:** Only Admin-verified suppliers (Dealers, Repair Workshops, or Opted-in Surplus Factories) can publish public inventory. Pending/unverified users can draft stock privately, but it stays hidden from search results.
2. **Mandatory Verification Timestamp:** Every inventory item must store and display `last_verified_at` (e.g., `"Verified 3 hrs ago"`).
3. **Mandatory Stock Confirmation Before Acceptance:** A supplier **must** actively confirm stock (`status = confirmed`, with confirmed qty & price) for a request before the factory can select/reserve that order—especially for **Urgent/Critical** requests. *(No blind auto-checkout from potentially outdated spreadsheets!)*
4. **Factory Data Isolation:** Factories can only view and manage their **own** spare-part requests, quotes, and orders. (If a factory opts in as a surplus seller, it can also manage its own surplus listings and incoming requests for those listings.)
5. **Supplier Inventory Isolation:** Dealers/Workshops/Sellers can only create, edit, verify, or delete their **own** inventory items.
6. **Smart Ranking for Critical Requests:** When `urgency == "critical"`, matching suppliers and quotes **must** be ranked in this exact priority order:
   1. **Availability first** (Confirmed In-Stock / Full Qty > Partial Qty > Unconfirmed)
   2. **Delivery / Response Time second** (Shortest ETA / Closest distance in minutes)
   3. **Price third** (Lowest total price only as tie-breaker)
   *(For `normal` requests, factories can toggle sorting by Lowest Price or Highest Rating.)*
7. **Inventory Reservation Lock:** When an order is reserved, subtract `qty` from available stock (or hold in `reserved_qty`). If cancelled before pickup, release `reserved_qty` back to available stock.

---

## 7. Vibe-Coding Blueprint (Easy Architecture & Data Model)

If you are building this with an AI coding tool (Antigravity, Cursor, Bolt, Lovable, v0, etc.), follow this clean structure so everything works together without confusion.

### Recommended Simple Stack
- **Frontend:** Next.js (App Router) or React + Vite + Tailwind CSS + Lucide Icons (clean industrial UI: high contrast, mobile-friendly for factory floors).
- **Backend & Database:** Supabase (Postgres + Auth + Row-Level Security) **OR** Next.js API Routes + SQLite/Prisma.
  - *Hackathon Fast-Track Mode:* If you want a zero-setup demo in 1 hour, start with a shared local state/SQLite DB with pre-seeded Hingna MIDC accounts and a 1-click "Switch Role Demo Bar" (Factory / Dealer / Workshop / Admin) alongside normal login.

### Core Database Tables (7 Simple Tables)

1. **`users_profiles`**
   - `id`, `email/phone`, `role` (`factory` | `dealer` | `workshop` | `admin`)
   - `company_name`, `contact_name`, `phone`
   - `zone` (e.g. `Hingna Phase I`, `Hingna Phase II`, `Hingna Road`, `Electronics Zone`)
   - `address`, `lat`, `lng`
   - `gst_or_udyam_no`, `verification_status` (`pending` | `verified` | `rejected`)
   - `can_sell_surplus` (boolean — true for dealers/workshops, optional for factories)
   - `avg_rating`, `total_ratings`

2. **`spare_parts` (Inventory)**
   - `id`, `supplier_id` (FK -> `users_profiles`)
   - `name` (e.g. `"Deep Groove Ball Bearing 6205-2RS"`)
   - `part_number` (e.g. `"6205-2RS"`), `brand` (`"SKF"`), `compatible_codes` (e.g. `"FAG 6205, NBC 6205"`)
   - `category` (`Bearings`, `Sensors`, `Belts`, `Valves`, `Motors`, `Hydraulics`, `Electricals`, `Other`)
   - `specs_text` (e.g. `"25mm bore, 52mm OD, 15mm width, rubber sealed"`)
   - `condition` (`new_oem` | `new_aftermarket` | `surplus_unused` | `refurbished`)
   - `price_inr`, `stock_qty`, `reserved_qty`, `weight_kg`
   - `last_verified_at`, `is_active`

3. **`part_requests` (Factory Requests)**
   - `id`, `factory_id` (FK -> `users_profiles`)
   - `query_text` (part name/number), `category`, `specs_notes`, `qty_needed`
   - `urgency` (`critical` | `high` | `normal`)
   - `machine_down_name` (optional, e.g. `"CNC Lathe #3"`), `needed_by_hours`
   - `status` (`open` | `quotes_received` | `reserved` | `in_delivery` | `completed` | `cancelled`)
   - `created_at`

4. **`stock_confirmations` (Supplier Quotes)**
   - `id`, `request_id` (FK -> `part_requests`), `supplier_id`, `part_id`
   - `confirmed_qty`, `unit_price_inr`, `delivery_fee_inr`
   - `estimated_eta_mins` (calculated from distance + prep time)
   - `distance_km`, `notes`, `photo_url` (optional)
   - `status` (`pending_supplier` | `confirmed` | `declined` | `selected` | `expired`)
   - `confirmed_at`

5. **`orders` (Reservations & Receipts)**
   - `id`, `request_id`, `confirmation_id`, `factory_id`, `supplier_id`, `part_id`
   - `qty`, `total_amount_inr`, `payment_mode` (`upi_on_delivery` | `cash_on_delivery` | `b2b_credit`)
   - `handover_otp` (4-digit code), `status` (`reserved` | `in_delivery` | `delivered` | `receipt_confirmed` | `disputed`)
   - `created_at`, `completed_at`

6. **`porter_deliveries`**
   - `id`, `order_id` (FK -> `orders`)
   - `vehicle_type` (`two_wheeler` | `three_wheeler` | `mini_truck`)
   - `tracking_code`, `driver_name`, `driver_phone`, `vehicle_number`
   - `status` (`requested` | `driver_assigned` | `picked_up` | `in_transit` | `delivered`)
   - `eta_minutes`, `updated_at`

7. **`ratings` & `alerts`**
   - `ratings`: `id`, `order_id`, `from_factory_id`, `to_supplier_id`, `stars` (1–5), `tags`, `comment`
   - `alerts`: `id`, `user_id`, `title`, `message`, `type` (`urgent_request` | `quote_confirmed` | `order_reserved` | `delivery_update`), `is_read`, `link_url`, `created_at`

---

## 8. Screens / Pages to Build (8 Focused Pages)

1. **Landing & Quick Login / Register (`/`)**
   - Clear value proposition ("Stop Machine Downtime in Hingna MIDC"), role selector (`Factory` / `Dealer` / `Repair Workshop`), plus registration form with MIDC zone & GST/Udyam upload/entry.
2. **Factory Dashboard (`/factory`)**
   - Big **"🚨 Raise Urgent Spare-Part Request"** button, active requests list, incoming quote counter, active Porter deliveries tracker.
3. **Create Request & Live Nearby Matches (`/factory/request/new` & `/factory/requests/[id]`)**
   - Search & request form + instant preview of matching verified suppliers in Hingna MIDC (ranked by Availability → ETA → Price for critical requests).
   - **Quote Comparison View:** Side-by-side cards of confirmed quotes with `"Select & Reserve"` button.
4. **Order Reservation & Porter Tracker (`/orders/[id]`)**
   - Printable Gate-Pass / Order Slip, 4-digit Handover OTP, Porter vehicle card (`2-Wheeler / 3-Wheeler / Mini-Truck`), live 5-step delivery progress bar, **"Confirm Receipt & Rate Supplier"** modal.
5. **Supplier Dashboard (`/supplier` — for Dealers, Workshops & Surplus Factories)**
   - **"🔥 Urgent Requests Near You"** alert feed with countdown timer and one-click **"Confirm Stock & Quote"** modal.
   - Active reserved orders waiting for Porter pickup.
6. **Inventory Manager (`/supplier/inventory`)**
   - Searchable table of own stock, green/amber/red `Last Verified` freshness badges, one-click **"Verify Today"** button, quick stock edit, and **"Upload CSV / Excel"** importer.
7. **Admin Verification Panel (`/admin`)**
   - Pending registrations queue (check GST/Udyam, zone, contact) with **Approve / Reject** actions, plus live monitor of stuck critical requests and platform stats.
8. **Supplier Public Profile (`/suppliers/[id]`)**
   - Verified badge, zone/distance, average star rating, response speed badge, and public verified catalog.

---

## 9. Step-by-Step Vibe-Coding Build Order

Tell your AI coding tool to build this in **6 clean phases** so it never gets overwhelmed:

- **Phase 1 — Foundation & Auth + Admin Verification:**
  Set up database tables, role-based auth (`factory`, `dealer`, `workshop`, `admin`), registration with Hingna MIDC zones, and the Admin Verify/Reject screen. *Test Rule 1: Unverified suppliers cannot appear publicly.*
- **Phase 2 — Inventory & CSV Import:**
  Build Supplier Inventory CRUD, `last_verified_at` badges, one-click "Mark Verified", and simple CSV upload. Seed 25–30 realistic Hingna MIDC spare parts (SKF bearings, Fenner V-belts, Omron sensors, Crompton motors, hydraulic valves).
- **Phase 3 — Request Creation, Smart Search & Ranking:**
  Build Factory Request form (with Critical/High/Normal urgency), keyword + compatible-code search, distance/ETA calculation between Hingna zones, and strict Critical ranking (`Availability → ETA → Price`).
- **Phase 4 — Alerts & Stock Confirmation Loop:**
  When a request is created, notify matching verified suppliers. Build the Supplier "Confirm Stock" modal (confirmed qty, price, condition, ETA) and the Factory "Quote Comparison" view.
- **Phase 5 — Order Reservation & Porter Delivery Flow:**
  Build "Select & Reserve" (locks stock, generates Order Slip + OTP), auto-select Porter vehicle by weight, and build the 5-step Porter delivery status updater + simulator controls for easy demoing.
- **Phase 6 — Confirm Receipt, Ratings & Polish:**
  Build Factory "Confirm Receipt" button, 1–5 star rating system, role isolation checks (Factories only see own orders; Suppliers only edit own stock), and mobile-responsive shop-floor UI polish.

---

## 10. Realistic Seed Data Ideas (Hingna MIDC Context)

Use realistic Nagpur industrial examples when seeding your database for testing/demos:
- **Factories:** *Vidarbha Precision Gears (Hingna Phase I)*, *Nagpur Auto Ancillaries Pvt Ltd (Hingna Phase II)*, *Deccan Agro Implements (Hingna Road)*
- **Dealers:** *Mahalaxmi Bearing & Mill Store (Hingna Road)*, *Central India Hydraulics & Pneumatics (Lokmanya Nagar)*, *Om Sai Industrial Electricals (Electronics Zone)*
- **Repair Workshop:** *Shree Ganesh Motor Rewinding & Spares (Hingna Phase I)*
- **Sample Parts:**
  - `SKF 6205-2RS Ball Bearing` (25mm bore, 0.13 kg → Porter 2-Wheeler, ₹340)
  - `Omron E2B-M12KS04-WP-B1 Proximity Sensor 24V PNP` (0.08 kg → Porter 2-Wheeler, ₹1,450)
  - `Fenner B52 Classic V-Belt` (0.25 kg → Porter 2-Wheeler, ₹420)
  - `Yuken DSG-01-3C2 Solenoid Directional Valve` (1.8 kg → Porter 2-Wheeler, ₹4,800)
  - `Crompton 5HP 3-Phase Induction Motor (Refurbished)` (38 kg → Porter 3-Wheeler Tempo, ₹12,500)
