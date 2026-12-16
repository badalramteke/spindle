# Technology Decisions & Stack (`TECH_STACK.md`)

> Concise technical blueprint aligned with [PROJECT_SPEC.md](./PROJECT_SPEC.md) and [Problem_Statement.md](./Problem_Statement.md). Kept lean, free-tier deployable, and ready for vibe coding.

---

## 1. Core Stack

### Frontend
- **Next.js** (App Router) + **React** + **TypeScript** + **Tailwind CSS**
- **Missing Pieces Added (Required by Spec):**
  - `lucide-react` — Lightweight icons for industrial status badges and UI.
  - `zod` — Shared input validation (part requests, stock updates, registration).
  - `papaparse` (or `xlsx` client-side) — Parses messy factory/dealer CSV/Excel inventory sheets directly in the browser without a heavy backend.
  - Client-side image compression (e.g., `browser-image-compression`) before upload so part photos stay under Supabase's **1 GB** free storage limit.

### Backend
- **Supabase Edge Functions** (Deno / TypeScript)
- **No separate backend server in the MVP**
- **Use Edge Functions specifically for:**
  - Matching & ranking nearby suppliers (`Availability → ETA → Price` for Critical requests)
  - Atomic order reservation & inventory stock-lock (preventing double-booking)
  - Sending email alerts and handling the Porter booking/fallback webhook adapter

### Database & Security
- **Supabase PostgreSQL** (Free tier: 500 MB DB, unlimited API requests)
- **PostGIS** (free extension) **or** indexed `lat`/`lng` with Haversine distance function for Hingna MIDC radius matching (0–15 km) and zone-based ETA estimation.
- **Row-Level Security (RLS) — Essential Addition:**
  - Enforces Business Rules directly at the database level:
    - Only Admin-verified suppliers' active stock is publicly queryable.
    - Factories can read/write only their own requests and orders.
    - Suppliers (Dealers, Workshops, Surplus Factories) can edit only their own inventory.

### Authentication
- **Supabase Auth** (Email/Password or Magic Link + user role metadata: `factory`, `dealer`, `workshop`, `admin`)
- Free tier supports up to 50,000 Monthly Active Users.

### Storage
- **Supabase Storage** (Free tier: 1 GB storage, 5 GB egress/month)
- Buckets needed:
  - `part-photos` (optional part condition/nameplate photos during stock confirmation)
  - `delivery-proof` (gate handover / Porter delivery proof)
  - `verification-docs` (private bucket for GST/Udyam documents reviewed by Admin)

### Hosting
- **Cloudflare Pages** (Free tier: unlimited bandwidth)
- **Important Compatibility Note:** Since all backend logic lives in **Supabase + Supabase Edge Functions**, configure Next.js cleanly for Cloudflare Pages using either:
  1. **Static Export (`output: 'export'`)** calling Supabase Client + Edge Functions directly *(simplest, 100% Cloudflare Pages compatible, zero SSR adapter issues)*, **or**
  2. Cloudflare's Next.js adapter (`@opennextjs/cloudflare` if deploying SSR to Cloudflare Workers).
  - *Recommendation for MVP:* Use static/client-rendered Next.js pages on Cloudflare Pages + Supabase Edge Functions to avoid SSR runtime friction.

### Notifications
- **In-app notifications:** **Supabase Realtime** (Postgres Changes on `alerts`, `stock_confirmations`, and `porter_deliveries` tables — free tier includes 200 concurrent connections & 2M messages/month).
- **Email in the MVP:** Free-tier transactional email API called from a Supabase Edge Function (e.g., **Resend** free tier: 3,000 emails/month, or standard free SMTP) for urgent request alerts, verification approvals, and order slips.
- **WhatsApp and SMS later:** Post-MVP (requires paid business APIs like Meta/Twilio/MSG91); keep a stubbed notification log table in MVP so channels plug in later without schema changes.

### Delivery
- **Porter integration** via a clean Edge Function adapter (`bookPorterDelivery`, `syncPorterStatus`)
- **Manual Porter booking fallback during the pilot:** Auto-selects Nagpur Porter vehicle tier by part weight (`Two-Wheeler` ≤ 20 kg, `3-Wheeler/E-Loader` ≤ 500 kg, `Mini-Truck` ≤ 750 kg), generates a ready-to-book pickup/drop summary, and tracks status (`Requested` → `Driver Assigned` → `Picked Up` → `In Transit` → `Delivered`) manually/via simulator until commercial Porter Partner API credentials are enabled.

### Maps / Location Picking (Free-Tier Safe)
- **Do NOT use Google Maps API** (requires billing/credit card).
- **Required Free-Tier Maps:** Use **OpenStreetMap + Leaflet** (`leaflet` / `react-leaflet`, client-only dynamic import for static export compatibility) paired with **Hingna MIDC Zone presets** (`Phase I`, `Phase II`, `Hingna Road`, `Electronics Zone`, `Lokmanya Nagar`) for:
  - Phase 1: Onboarding pin-drop picker to fine-tune factory/supplier `latitude` & `longitude`
  - Phase 4: Nearby Match Radar map showing factory & verified suppliers within `radius_km`
  - Phase 6: Porter pickup → factory gate drop pin view alongside the delivery status stepper

---

## 2. Hard Rules & Guardrails

- **Do not introduce another framework without approval** (stick to Next.js + React + TypeScript + Tailwind CSS).
- **Do not replace Supabase** (use Supabase Auth, Postgres/PostGIS, RLS, Realtime, Storage, and Edge Functions).
- **Do not create microservices for the MVP** (all server logic stays inside Supabase Edge Functions + SQL/RLS).
- **Do not add paid services unless explicitly requested** (no Google Maps billing, no paid SMS/WhatsApp gateways, no paid hosting add-ons).
- **Keep the application deployable on free tiers** (watch Supabase 500 MB DB, 1 GB Storage, and 7-day inactivity pause on free projects).
