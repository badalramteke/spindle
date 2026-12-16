-- ============================================================================
-- Hingna MIDC Spare-Parts Marketplace ("Spindle") — Phase 0 Initial Schema
-- Strictly aligned with Files/DATABASE_SCHEMA.md (§1-§11) and Files/PROJECT_SPEC.md
-- ============================================================================

-- 1. Extensions & search_path (Supabase + local Postgres safe)
CREATE SCHEMA IF NOT EXISTS extensions;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

SET search_path = public, extensions;

-- 2. Haversine distance helper (kilometers)
CREATE OR REPLACE FUNCTION public.calculate_distance_km(
  lat1 double precision,
  lng1 double precision,
  lat2 double precision,
  lng2 double precision
)
RETURNS double precision
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
  SELECT 6371.0 * 2.0 * asin(
    LEAST(
      1.0,
      sqrt(
        GREATEST(
          0.0,
          power(sin(radians(lat2 - lat1) / 2.0), 2)
          + cos(radians(lat1)) * cos(radians(lat2))
          * power(sin(radians(lng2 - lng1) / 2.0), 2)
        )
      )
    )
  );
$$;

-- ============================================================================
-- 3. Core Tables (11 tables matching Files/DATABASE_SCHEMA.md §1-§11)
-- ============================================================================

-- §1. users
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  phone text,
  role text NOT NULL CHECK (
    role IN ('factory_maintenance', 'factory_procurement', 'dealer', 'workshop', 'admin')
  ),
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- §2. factories
CREATE TABLE IF NOT EXISTS public.factories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  address text NOT NULL,
  latitude double precision,
  longitude double precision,
  contact_person text NOT NULL,
  phone text NOT NULL,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'verified', 'rejected')
  ),
  zone text CHECK (
    zone IN ('hingna_phase_1', 'hingna_phase_2', 'hingna_road', 'electronics_zone', 'lokmanya_nagar')
  ),
  gst_number text,
  verification_doc_url text,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- §3. dealers
CREATE TABLE IF NOT EXISTS public.dealers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  business_name text NOT NULL,
  address text NOT NULL,
  latitude double precision,
  longitude double precision,
  gst_number text,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'verified', 'rejected')
  ),
  rating numeric(3,2) NOT NULL DEFAULT 0.00 CHECK (rating >= 0.00 AND rating <= 5.00),
  supplier_type text NOT NULL DEFAULT 'dealer' CHECK (
    supplier_type IN ('dealer', 'workshop', 'factory_surplus')
  ),
  zone text CHECK (
    zone IN ('hingna_phase_1', 'hingna_phase_2', 'hingna_road', 'electronics_zone', 'lokmanya_nagar')
  ),
  phone text NOT NULL,
  rating_count integer NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  verification_doc_url text,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- §4. parts
CREATE TABLE IF NOT EXISTS public.parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  part_number text,
  name text NOT NULL,
  brand text,
  category text NOT NULL CHECK (
    category IN (
      'Bearings',
      'Belts',
      'Sensors',
      'Valves',
      'Hydraulics',
      'Motors',
      'Fasteners',
      'Electricals',
      'Other'
    )
  ),
  description text,
  compatible_machine text,
  compatible_codes text,
  weight_kg numeric(8,2) NOT NULL DEFAULT 1.0 CHECK (weight_kg >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- §5. inventory
CREATE TABLE IF NOT EXISTS public.inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dealer_id uuid NOT NULL REFERENCES public.dealers(id) ON DELETE CASCADE,
  part_id uuid NOT NULL REFERENCES public.parts(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity >= 0),
  minimum_quantity integer NOT NULL DEFAULT 1 CHECK (minimum_quantity >= 0),
  condition text NOT NULL CHECK (
    condition IN ('new_oem', 'new_aftermarket', 'surplus_unused', 'refurbished')
  ),
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  image_url text,
  stock_status text NOT NULL DEFAULT 'in_stock' CHECK (
    stock_status IN ('in_stock', 'low_stock', 'out_of_stock')
  ),
  last_verified_at timestamptz NOT NULL DEFAULT now(),
  reserved_quantity integer NOT NULL DEFAULT 0 CHECK (
    reserved_quantity >= 0 AND reserved_quantity <= quantity
  ),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- §6. requests
CREATE TABLE IF NOT EXISTS public.requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id uuid NOT NULL REFERENCES public.factories(id) ON DELETE CASCADE,
  part_id uuid REFERENCES public.parts(id) ON DELETE SET NULL,
  description text NOT NULL,
  requested_quantity integer NOT NULL CHECK (requested_quantity > 0),
  urgency text NOT NULL CHECK (urgency IN ('critical', 'high', 'normal')),
  required_by timestamptz,
  status text NOT NULL DEFAULT 'open' CHECK (
    status IN ('open', 'quotes_received', 'reserved', 'in_delivery', 'completed', 'cancelled')
  ),
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  search_query text,
  category text CHECK (
    category IS NULL OR category IN (
      'Bearings',
      'Belts',
      'Sensors',
      'Valves',
      'Hydraulics',
      'Motors',
      'Fasteners',
      'Electricals',
      'Other'
    )
  ),
  machine_name text
);

-- §7. quotes
CREATE TABLE IF NOT EXISTS public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  dealer_id uuid NOT NULL REFERENCES public.dealers(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK (quantity > 0),
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  condition text NOT NULL CHECK (
    condition IN ('new_oem', 'new_aftermarket', 'surplus_unused', 'refurbished')
  ),
  estimated_delivery_time integer NOT NULL CHECK (estimated_delivery_time > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'confirmed', 'declined', 'selected', 'expired')
  ),
  inventory_id uuid REFERENCES public.inventory(id) ON DELETE SET NULL,
  delivery_fee numeric(10,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  distance_km numeric(6,2) CHECK (distance_km IS NULL OR distance_km >= 0),
  notes text,
  photo_url text,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- §8. orders
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.requests(id) ON DELETE RESTRICT,
  quote_id uuid UNIQUE NOT NULL REFERENCES public.quotes(id) ON DELETE RESTRICT,
  factory_id uuid NOT NULL REFERENCES public.factories(id) ON DELETE RESTRICT,
  dealer_id uuid NOT NULL REFERENCES public.dealers(id) ON DELETE RESTRICT,
  total_amount numeric(10,2) NOT NULL CHECK (total_amount >= 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (
    status IN ('reserved', 'in_delivery', 'delivered', 'receipt_confirmed', 'cancelled', 'disputed')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  quantity integer NOT NULL CHECK (quantity > 0),
  payment_mode text NOT NULL DEFAULT 'upi_on_delivery' CHECK (
    payment_mode IN ('upi_on_delivery', 'cash_on_delivery', 'b2b_credit')
  ),
  handover_otp text,
  receipt_confirmed_at timestamptz
);

-- §9. deliveries
CREATE TABLE IF NOT EXISTS public.deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid UNIQUE NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'porter' CHECK (provider IN ('porter', 'self_pickup')),
  provider_order_id text,
  tracking_url text,
  status text NOT NULL DEFAULT 'requested' CHECK (
    status IN ('requested', 'driver_assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled')
  ),
  pickup_time timestamptz,
  delivery_time timestamptz,
  proof_image_url text,
  vehicle_type text NOT NULL DEFAULT 'two_wheeler' CHECK (
    vehicle_type IN ('two_wheeler', 'three_wheeler', 'mini_truck', 'self_pickup')
  ),
  driver_name text,
  driver_phone text,
  vehicle_number text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- §10. ratings
CREATE TABLE IF NOT EXISTS public.ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid UNIQUE NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  factory_id uuid NOT NULL REFERENCES public.factories(id) ON DELETE CASCADE,
  dealer_id uuid NOT NULL REFERENCES public.dealers(id) ON DELETE CASCADE,
  stars integer NOT NULL CHECK (stars >= 1 AND stars <= 5),
  tags text[],
  comment text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- §11. alerts
CREATE TABLE IF NOT EXISTS public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  request_id uuid REFERENCES public.requests(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN ('urgent_request', 'quote_confirmed', 'order_reserved', 'delivery_update', 'verification_status')
  ),
  title text NOT NULL,
  message text NOT NULL,
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email')),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. Search, Matching & Foreign-Key Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_parts_part_number_category
  ON public.parts (part_number, category);

CREATE INDEX IF NOT EXISTS idx_parts_name_compatible_trgm
  ON public.parts USING gin (name gin_trgm_ops, compatible_codes gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_inventory_dealer_status_verified
  ON public.inventory (dealer_id, stock_status, last_verified_at);

CREATE INDEX IF NOT EXISTS idx_inventory_part_id
  ON public.inventory (part_id);

CREATE INDEX IF NOT EXISTS idx_dealers_verification_lat_lng
  ON public.dealers (verification_status, latitude, longitude);

CREATE INDEX IF NOT EXISTS idx_dealers_owner_user_id
  ON public.dealers (owner_user_id);

CREATE INDEX IF NOT EXISTS idx_factories_owner_user_id
  ON public.factories (owner_user_id);

CREATE INDEX IF NOT EXISTS idx_requests_factory_status
  ON public.requests (factory_id, status);

CREATE INDEX IF NOT EXISTS idx_quotes_request_dealer
  ON public.quotes (request_id, dealer_id);

CREATE INDEX IF NOT EXISTS idx_orders_factory_dealer
  ON public.orders (factory_id, dealer_id);

CREATE INDEX IF NOT EXISTS idx_ratings_dealer_id
  ON public.ratings (dealer_id);

CREATE INDEX IF NOT EXISTS idx_alerts_user_read_created
  ON public.alerts (user_id, is_read, created_at DESC);

-- ============================================================================
-- 5. RLS Helper & Anti-Escalation / Anti-Tampering Security Triggers
-- ============================================================================

-- SECURITY DEFINER helper prevents 42P17 RLS recursion when policies check admin role
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Prevent authenticated non-admin users from mutating users.role or users.is_verified
CREATE OR REPLACE FUNCTION public.guard_users_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
       OR NEW.id IS DISTINCT FROM OLD.id
       OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Forbidden: cannot modify protected user fields'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_users_sensitive_columns ON public.users;
CREATE TRIGGER trg_guard_users_sensitive_columns
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_users_sensitive_columns();

-- Column-level restriction: authenticated users can only update full_name and phone
REVOKE UPDATE ON public.users FROM authenticated;
GRANT UPDATE (full_name, phone) ON public.users TO authenticated;

-- Prevent authenticated non-admin users from tampering with factory verification fields
CREATE OR REPLACE FUNCTION public.guard_factory_verification_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.verification_status IS DISTINCT FROM 'pending'
         OR NEW.rejection_reason IS NOT NULL THEN
        RAISE EXCEPTION 'Forbidden: factory verification_status must start as pending'
          USING ERRCODE = '42501';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
         OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
         OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
        RAISE EXCEPTION 'Forbidden: only admins can modify factory verification fields'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_factory_verification_fields ON public.factories;
CREATE TRIGGER trg_guard_factory_verification_fields
  BEFORE INSERT OR UPDATE ON public.factories
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_factory_verification_fields();

-- Prevent authenticated non-admin users from tampering with dealer verification or rating fields
CREATE OR REPLACE FUNCTION public.guard_dealer_verification_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.verification_status IS DISTINCT FROM 'pending'
         OR NEW.rejection_reason IS NOT NULL
         OR NEW.rating IS DISTINCT FROM 0.00
         OR NEW.rating_count IS DISTINCT FROM 0 THEN
        RAISE EXCEPTION 'Forbidden: dealer verification and rating fields are server-managed'
          USING ERRCODE = '42501';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
         OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
         OR NEW.rating IS DISTINCT FROM OLD.rating
         OR NEW.rating_count IS DISTINCT FROM OLD.rating_count
         OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
        RAISE EXCEPTION 'Forbidden: only admins can modify dealer verification or rating fields'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_dealer_verification_fields ON public.dealers;
CREATE TRIGGER trg_guard_dealer_verification_fields
  BEFORE INSERT OR UPDATE ON public.dealers
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_dealer_verification_fields();

-- ============================================================================
-- 6. Enable Row-Level Security (RLS) on All 11 Tables
-- ============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dealers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 7. Baseline RLS Policies
-- ============================================================================

-- 7.1 users
DROP POLICY IF EXISTS users_select_self_or_admin ON public.users;
CREATE POLICY users_select_self_or_admin
  ON public.users
  FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS users_insert_self ON public.users;
CREATE POLICY users_insert_self
  ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid() AND is_verified = false AND role <> 'admin');

DROP POLICY IF EXISTS users_update_self_or_admin ON public.users;
CREATE POLICY users_update_self_or_admin
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- 7.2 factories
DROP POLICY IF EXISTS factories_select_owner_or_admin ON public.factories;
CREATE POLICY factories_select_owner_or_admin
  ON public.factories
  FOR SELECT
  TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS factories_insert_owner ON public.factories;
CREATE POLICY factories_insert_owner
  ON public.factories
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_user_id = auth.uid() AND verification_status = 'pending');

DROP POLICY IF EXISTS factories_update_owner_or_admin ON public.factories;
CREATE POLICY factories_update_owner_or_admin
  ON public.factories
  FOR UPDATE
  TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS factories_delete_owner_or_admin ON public.factories;
CREATE POLICY factories_delete_owner_or_admin
  ON public.factories
  FOR DELETE
  TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin());

-- 7.3 dealers
DROP POLICY IF EXISTS dealers_select_public_verified_or_owner ON public.dealers;
CREATE POLICY dealers_select_public_verified_or_owner
  ON public.dealers
  FOR SELECT
  TO anon, authenticated
  USING (
    verification_status = 'verified'
    OR owner_user_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS dealers_insert_owner ON public.dealers;
CREATE POLICY dealers_insert_owner
  ON public.dealers
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_user_id = auth.uid() AND verification_status = 'pending');

DROP POLICY IF EXISTS dealers_update_owner_or_admin ON public.dealers;
CREATE POLICY dealers_update_owner_or_admin
  ON public.dealers
  FOR UPDATE
  TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS dealers_delete_owner_or_admin ON public.dealers;
CREATE POLICY dealers_delete_owner_or_admin
  ON public.dealers
  FOR DELETE
  TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin());

-- 7.4 parts
DROP POLICY IF EXISTS parts_select_public ON public.parts;
CREATE POLICY parts_select_public
  ON public.parts
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS parts_insert_admin ON public.parts;
CREATE POLICY parts_insert_admin
  ON public.parts
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS parts_update_admin ON public.parts;
CREATE POLICY parts_update_admin
  ON public.parts
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS parts_delete_admin ON public.parts;
CREATE POLICY parts_delete_admin
  ON public.parts
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 7.5 inventory (Business Rule 1 & Rule 3)
DROP POLICY IF EXISTS inventory_select_public_verified_or_owner ON public.inventory;
CREATE POLICY inventory_select_public_verified_or_owner
  ON public.inventory
  FOR SELECT
  TO anon, authenticated
  USING (
    (
      EXISTS (
        SELECT 1
        FROM public.dealers d
        WHERE d.id = inventory.dealer_id
          AND d.verification_status = 'verified'
      )
      AND (inventory.quantity - inventory.reserved_quantity) > 0
    )
    OR EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = inventory.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS inventory_insert_owner_or_admin ON public.inventory;
CREATE POLICY inventory_insert_owner_or_admin
  ON public.inventory
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = inventory.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS inventory_update_owner_or_admin ON public.inventory;
CREATE POLICY inventory_update_owner_or_admin
  ON public.inventory
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = inventory.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = inventory.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS inventory_delete_owner_or_admin ON public.inventory;
CREATE POLICY inventory_delete_owner_or_admin
  ON public.inventory
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = inventory.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

-- 7.6 requests (Business Rule 4)
DROP POLICY IF EXISTS requests_select_owner_verified_dealer_or_admin ON public.requests;
CREATE POLICY requests_select_owner_verified_dealer_or_admin
  ON public.requests
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.factories f
      WHERE f.id = requests.factory_id
        AND f.owner_user_id = auth.uid()
    )
    OR public.is_admin()
    OR (
      requests.status IN ('open', 'quotes_received')
      AND EXISTS (
        SELECT 1
        FROM public.dealers d
        WHERE d.owner_user_id = auth.uid()
          AND d.verification_status = 'verified'
      )
    )
  );

DROP POLICY IF EXISTS requests_insert_owner_or_admin ON public.requests;
CREATE POLICY requests_insert_owner_or_admin
  ON public.requests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.factories f
      WHERE f.id = requests.factory_id
        AND f.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS requests_update_owner_or_admin ON public.requests;
CREATE POLICY requests_update_owner_or_admin
  ON public.requests
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.factories f
      WHERE f.id = requests.factory_id
        AND f.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.factories f
      WHERE f.id = requests.factory_id
        AND f.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS requests_delete_owner_or_admin ON public.requests;
CREATE POLICY requests_delete_owner_or_admin
  ON public.requests
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.factories f
      WHERE f.id = requests.factory_id
        AND f.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

-- 7.7 quotes
DROP POLICY IF EXISTS quotes_select_dealer_factory_or_admin ON public.quotes;
CREATE POLICY quotes_select_dealer_factory_or_admin
  ON public.quotes
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = quotes.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.requests r
      JOIN public.factories f ON f.id = r.factory_id
      WHERE r.id = quotes.request_id
        AND f.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS quotes_insert_verified_dealer_or_admin ON public.quotes;
CREATE POLICY quotes_insert_verified_dealer_or_admin
  ON public.quotes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = quotes.dealer_id
        AND d.owner_user_id = auth.uid()
        AND d.verification_status = 'verified'
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS quotes_update_dealer_or_admin ON public.quotes;
CREATE POLICY quotes_update_dealer_or_admin
  ON public.quotes
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = quotes.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = quotes.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS quotes_delete_dealer_or_admin ON public.quotes;
CREATE POLICY quotes_delete_dealer_or_admin
  ON public.quotes
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = quotes.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

-- 7.8 orders (mutations restricted to admin / service role)
DROP POLICY IF EXISTS orders_select_participants_or_admin ON public.orders;
CREATE POLICY orders_select_participants_or_admin
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.factories f
      WHERE f.id = orders.factory_id
        AND f.owner_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.id = orders.dealer_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS orders_insert_admin ON public.orders;
CREATE POLICY orders_insert_admin
  ON public.orders
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS orders_update_admin ON public.orders;
CREATE POLICY orders_update_admin
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS orders_delete_admin ON public.orders;
CREATE POLICY orders_delete_admin
  ON public.orders
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 7.9 deliveries (mutations restricted to admin / service role)
DROP POLICY IF EXISTS deliveries_select_participants_or_admin ON public.deliveries;
CREATE POLICY deliveries_select_participants_or_admin
  ON public.deliveries
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.factories f ON f.id = o.factory_id
      WHERE o.id = deliveries.order_id
        AND f.owner_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.dealers d ON d.id = o.dealer_id
      WHERE o.id = deliveries.order_id
        AND d.owner_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS deliveries_insert_admin ON public.deliveries;
CREATE POLICY deliveries_insert_admin
  ON public.deliveries
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS deliveries_update_admin ON public.deliveries;
CREATE POLICY deliveries_update_admin
  ON public.deliveries
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS deliveries_delete_admin ON public.deliveries;
CREATE POLICY deliveries_delete_admin
  ON public.deliveries
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 7.10 ratings
DROP POLICY IF EXISTS ratings_select_public ON public.ratings;
CREATE POLICY ratings_select_public
  ON public.ratings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS ratings_insert_owning_factory ON public.ratings;
CREATE POLICY ratings_insert_owning_factory
  ON public.ratings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.factories f ON f.id = o.factory_id
      WHERE o.id = ratings.order_id
        AND f.owner_user_id = auth.uid()
        AND o.factory_id = ratings.factory_id
        AND o.dealer_id = ratings.dealer_id
        AND o.status = 'receipt_confirmed'
    )
  );

DROP POLICY IF EXISTS ratings_update_admin ON public.ratings;
CREATE POLICY ratings_update_admin
  ON public.ratings
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS ratings_delete_admin ON public.ratings;
CREATE POLICY ratings_delete_admin
  ON public.ratings
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 7.11 alerts (SELECT / UPDATE is_read strictly by user_id = auth.uid() or admin)
REVOKE UPDATE ON public.alerts FROM authenticated;
GRANT UPDATE (is_read) ON public.alerts TO authenticated;

DROP POLICY IF EXISTS alerts_select_own_or_admin ON public.alerts;
CREATE POLICY alerts_select_own_or_admin
  ON public.alerts
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS alerts_update_own_or_admin ON public.alerts;
CREATE POLICY alerts_update_own_or_admin
  ON public.alerts
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS alerts_insert_admin ON public.alerts;
CREATE POLICY alerts_insert_admin
  ON public.alerts
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS alerts_delete_admin ON public.alerts;
CREATE POLICY alerts_delete_admin
  ON public.alerts
  FOR DELETE
  TO authenticated
  USING (public.is_admin());
