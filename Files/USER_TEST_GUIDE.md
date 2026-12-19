# Spindle — Hingna MIDC User Flow & Test Guide

Follow these steps in order to test the complete spare-part rescue workflow from start to finish.

---

## 0. One-Time Database Setup (If Not Already Done)
1. Open **Supabase SQL Editor** for your project (`badalramteke's Spindle`).
2. Paste and run **`supabase/setup_all.sql`** (fresh project) — or run pending migrations `00006`, `00007`, `00008`, `00009` if `00001`–`00005` + `seed.sql` are already live.
3. Start the app locally: `npm run dev` → open `http://localhost:3000`.

### Seeded Demo Accounts
*(Password for all demo accounts is defined in `supabase/seed.sql`.)*

| Role | Email | Business / Unit |
| :--- | :--- | :--- |
| **Factory Procurement** | `procurement@vidarbhagears.in` | Vidarbha Precision Gears (Phase I) |
| **Verified Dealer** | `sales@mahalaxmibearings.in` | Mahalaxmi Bearing & Mill Store (Hingna Road) |
| **Repair Workshop** | `ganeshmotors@hingna.in` | Shree Ganesh Motor Rewinding & Spares (Phase I) |
| **Pending Dealer** *(hidden publicly)* | `pending@example-spare.in` | Pending verification test account |
| **Platform Admin** | `admin@spindle-midc.in` | Hingna MIDC Cluster Admin |

> On `/login`, two instant buttons (**Verified Dealer** and **Verified Factory**) sign in directly without typing passwords.

---

## 1. Public Landing & Verified Directory
1. Visit **`/`**:
   - Confirm minimal hero screen with clean typography and zero clutter.
   - Click **Sign In** or **Get Started**.
2. Visit **`/suppliers`**:
   - Confirm **only Admin-verified** suppliers appear (`Pending Dealer` is excluded).
   - Click any supplier card → verify **`/suppliers/profile?id=...`** shows public stock and freshness timestamps.

---

## 2. Factory Raises an Urgent Request
1. Sign in as **Verified Factory** (`procurement@vidarbhagears.in`) via `/login`.
2. Verify header pill menu displays: **`Dashboard | New Request | Suppliers`**.
3. Check **`/factory`**:
   - Confirm crisp KPI row (`Open`, `Critical`, `Completed`) and clean wrapped tabs with zero horizontal scrollbars.
   - Switch to `Completed (0)` tab to inspect the empty-state bearing & caliper illustration.
4. Click **New Request** (`/factory/request/new`):
   - Pick a category or search `SKF 6205-2RS` (or enter custom specs without selecting a catalog item).
   - Choose **`Critical (Line Stopped)`**, set quantity `2`, enter machine name (e.g., `CNC Lathe #3`), optionally attach a photo, and submit.
5. Open the created request card (**`/factory/requests/detail?id=...`**):
   - Verify the **OpenStreetMap Radar Map** renders Hingna MIDC pins (`5 km` / `10 km` / `15 km`).
   - Confirm critical matches rank by **Availability → ETA → Price** (unverified dealers never appear).

---

## 3. Supplier Confirms Shelf Stock & Sends Quote
1. Sign out and sign in as **Verified Dealer** (`sales@mahalaxmibearings.in`).
2. Verify header pill menu displays: **`Dashboard | Inventory | Directory`**.
3. Open **Inventory** (`/supplier/inventory`):
   - Test adding a part, one-click freshness confirmation, stock status toggle, or bulk CSV import.
4. Go back to **Dashboard** (`/supplier`):
   - Check the **Alerts bell** (top right) for the live `urgent_request` notification.
   - Under **Incoming Factory Requests**, click **Confirm Stock & Quote**.
   - Link shelf inventory, verify quantity/price/condition/ETA/delivery fee, and click **Confirm Stock & Send Quote**.

---

## 4. Factory Compares Quotes & Reserves Order
1. Sign back in as **Verified Factory** (`procurement@vidarbhagears.in`).
2. Check the **Alerts bell** for `Stock Confirmed by Supplier`.
3. Open the request detail page (`/factory/requests/detail?id=...`):
   - Under **Confirmed Supplier Quotes**, verify critical quotes lock to **Availability → ETA → Price**.
   - Pick an offline payment mode (`UPI on Delivery`, `Cash on Delivery`, or `B2B Credit`).
   - Click **Select & Reserve**.
4. You are taken to the **Gate-Pass Slip** (`/orders/detail?id=...`):
   - Note the generated **4-digit Handover OTP** and pickup/drop addresses.
   - Click **Print Gate Pass** to preview print formatting.

---

## 5. Book Delivery, Track Live & Confirm Receipt (OTP)
1. On `/orders/detail?id=...`, inspect **Book Delivery**:
   - Confirm vehicle auto-matches shipment weight (`≤ 20 kg` → **2-Wheeler**, `≤ 500 kg` → **3-Wheeler**, `> 500 kg` → **Mini-Truck**).
   - Click **Book Porter Delivery** (or **Schedule Self-Pickup**).
2. Verify the **OpenStreetMap Pickup → Factory Gate Route Map** and **5-step Progress Bar** appear.
3. Sign in as **Verified Dealer** (`sales@mahalaxmibearings.in`) → open the reserved order on `/supplier`:
   - Click **Copy Dispatch Info**.
   - Use **Update Pilot Dispatch Status** to advance through `Driver Assigned` → `Picked Up` → `In Transit` → `Delivered at Gate`, adding driver name, phone, plate number, and an optional proof-of-delivery photo.
4. Sign back in as **Verified Factory** → open `/orders/detail?id=...`:
   - View the uploaded proof photo.
   - Try an **incorrect OTP** (confirm it is rejected).
   - Enter the **correct 4-digit Handover OTP** and click **Confirm Receipt & Deduct Stock**.
5. Submit a **1–5 star rating** with quick tags (`Fast Response`, `Exact Part`, etc.).

---

## 6. Admin Console, Disputes & Audit Trail
1. Sign in as **Platform Admin** (`admin@spindle-midc.in`) → **`/admin`**.
2. Check all 4 tabs:
   - **Verifications**: Inspect pending dealers/factories, open signed GST docs, **Approve** or **Reject** (with reason).
   - **Requests**: Confirm `Critical` requests appear first and unconfirmed requests `> 15 mins` show the escalation flag.
   - **Disputes & Orders**: Verify any flagged order sits first with **Mark Receipt Confirmed** / **Cancel & Release Stock**.
   - **Audit Trail**: Confirm immutable chronological timeline per order built from existing timestamps and alert history.

---

## 7. Quick Responsive Check
- Test on **`390×844` mobile width**:
  - Tap the top-right **Menu** icon → verify smooth floating dropdown drawer (`Dashboard`, `New Request`, `Suppliers`, role badge, `Sign Out`).
  - Confirm KPI cards align cleanly with zero horizontal page scrollbars.
  - Tap **Escape** or outside the menu to dismiss smoothly.
