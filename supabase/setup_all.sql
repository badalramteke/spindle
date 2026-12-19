-- >>> supabase\migrations\20261216000001_initial_schema.sql <<<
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

-- >>> supabase\migrations\20261216000002_storage_buckets.sql <<<
-- ============================================================================
-- Hingna MIDC Spare-Parts Marketplace ("Spindle") — Storage Buckets & Policies
-- Buckets: part-photos, delivery-proof, verification-docs (all private)
-- Note: storage.objects RLS is pre-enabled by Supabase Storage.
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'part-photos',
    'part-photos',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'delivery-proof',
    'delivery-proof',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'verification-docs',
    'verification-docs',
    false,
    10485760,
    ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 1. part-photos Policies
-- Path convention: ${auth.uid()}/<filename>
-- Readable by authenticated users & admin; writable only in own user folder or admin.
-- ============================================================================

DROP POLICY IF EXISTS part_photos_select_authenticated ON storage.objects;
CREATE POLICY part_photos_select_authenticated
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'part-photos');

DROP POLICY IF EXISTS part_photos_insert_own ON storage.objects;
CREATE POLICY part_photos_insert_own
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'part-photos'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS part_photos_update_own ON storage.objects;
CREATE POLICY part_photos_update_own
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'part-photos'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  )
  WITH CHECK (
    bucket_id = 'part-photos'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS part_photos_delete_own ON storage.objects;
CREATE POLICY part_photos_delete_own
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'part-photos'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- ============================================================================
-- 2. delivery-proof Policies
-- Path convention: ${order_id}/<filename>
-- Upload/Update/Delete: assigned order dealer or admin.
-- Select: owning order factory, assigned order dealer, or admin.
-- ============================================================================

DROP POLICY IF EXISTS delivery_proof_select_order_parties ON storage.objects;
CREATE POLICY delivery_proof_select_order_parties
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'delivery-proof'
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.orders o
        LEFT JOIN public.factories f ON f.id = o.factory_id
        LEFT JOIN public.dealers d ON d.id = o.dealer_id
        WHERE o.id::text = (storage.foldername(name))[1]
          AND (f.owner_user_id = auth.uid() OR d.owner_user_id = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS delivery_proof_insert_dealer_or_admin ON storage.objects;
CREATE POLICY delivery_proof_insert_dealer_or_admin
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'delivery-proof'
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.orders o
        JOIN public.dealers d ON d.id = o.dealer_id
        WHERE o.id::text = (storage.foldername(name))[1]
          AND d.owner_user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS delivery_proof_update_dealer_or_admin ON storage.objects;
CREATE POLICY delivery_proof_update_dealer_or_admin
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'delivery-proof'
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.orders o
        JOIN public.dealers d ON d.id = o.dealer_id
        WHERE o.id::text = (storage.foldername(name))[1]
          AND d.owner_user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    bucket_id = 'delivery-proof'
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.orders o
        JOIN public.dealers d ON d.id = o.dealer_id
        WHERE o.id::text = (storage.foldername(name))[1]
          AND d.owner_user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS delivery_proof_delete_dealer_or_admin ON storage.objects;
CREATE POLICY delivery_proof_delete_dealer_or_admin
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'delivery-proof'
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.orders o
        JOIN public.dealers d ON d.id = o.dealer_id
        WHERE o.id::text = (storage.foldername(name))[1]
          AND d.owner_user_id = auth.uid()
      )
    )
  );

-- ============================================================================
-- 3. verification-docs Policies (Strictly Private)
-- Path convention: ${auth.uid()}/<filename>
-- Upload/Read/Update/Delete: folder owner or admin only.
-- ============================================================================

DROP POLICY IF EXISTS verification_docs_select_owner_or_admin ON storage.objects;
CREATE POLICY verification_docs_select_owner_or_admin
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'verification-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS verification_docs_insert_owner_or_admin ON storage.objects;
CREATE POLICY verification_docs_insert_owner_or_admin
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'verification-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS verification_docs_update_owner_or_admin ON storage.objects;
CREATE POLICY verification_docs_update_owner_or_admin
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'verification-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  )
  WITH CHECK (
    bucket_id = 'verification-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS verification_docs_delete_owner_or_admin ON storage.objects;
CREATE POLICY verification_docs_delete_owner_or_admin
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'verification-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- >>> supabase\migrations\20261216000003_auth_user_sync.sql <<<
-- ============================================================================
-- Phase 1: Auth User Profile Sync Trigger
-- Automatically provisions public.users row when an auth.users record is created.
-- Strictly clamps signup roles to non-admin roles and forces is_verified = false.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_role text;
  v_safe_role text;
  v_full_name text;
  v_phone text;
BEGIN
  v_raw_role := COALESCE(NEW.raw_user_meta_data->>'role', '');

  IF v_raw_role IN ('factory_maintenance', 'factory_procurement', 'dealer', 'workshop') THEN
    v_safe_role := v_raw_role;
  ELSE
    v_safe_role := 'factory_maintenance';
  END IF;

  v_full_name := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), '');
  IF v_full_name IS NULL THEN
    v_full_name := COALESCE(split_part(COALESCE(NEW.email, ''), '@', 1), 'Spindle User');
  END IF;

  v_phone := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'phone', '')), '');

  INSERT INTO public.users (id, email, full_name, phone, role, is_verified)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    v_full_name,
    v_phone,
    v_safe_role,
    false
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- >>> supabase\migrations\20261216000004_phase2_parts_insert_policy.sql <<<
-- ============================================================================
-- Phase 2: Allow suppliers (users owning a dealers row) to insert new parts
-- Needed when a dealer/workshop/surplus factory adds a custom part listing
-- via POST /api/inventory or bulk CSV import.
-- UPDATE and DELETE on public.parts remain strictly admin-only so suppliers
-- cannot overwrite canonical catalog entries used by other suppliers.
-- ============================================================================

DROP POLICY IF EXISTS parts_insert_admin ON public.parts;
DROP POLICY IF EXISTS parts_insert_supplier_or_admin ON public.parts;
CREATE POLICY parts_insert_supplier_or_admin
  ON public.parts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.dealers d
      WHERE d.owner_user_id = auth.uid()
    )
  );

-- >>> supabase\migrations\20261216000005_table_grants.sql <<<
-- ============================================================================
-- Phase 2 Fix: Explicit Schema & Table Grants for Supabase anon / authenticated
-- RLS policies in 20261216000001_initial_schema.sql still enforce every row rule.
-- Column-level UPDATE locks on public.users (full_name, phone) and
-- public.alerts (is_read) are strictly preserved.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.calculate_distance_km(
  double precision,
  double precision,
  double precision,
  double precision
) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Public read grants (strictly filtered by RLS policies)
GRANT SELECT ON TABLE
  public.dealers,
  public.parts,
  public.inventory,
  public.ratings
TO anon;

-- Authenticated role grants (strictly filtered by RLS policies & triggers)
GRANT SELECT, INSERT ON TABLE public.users TO authenticated;
REVOKE UPDATE ON TABLE public.users FROM authenticated;
GRANT UPDATE (full_name, phone) ON TABLE public.users TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.factories,
  public.dealers,
  public.parts,
  public.inventory,
  public.requests,
  public.quotes,
  public.orders,
  public.deliveries,
  public.ratings
TO authenticated;

GRANT SELECT, INSERT, DELETE ON TABLE public.alerts TO authenticated;
REVOKE UPDATE ON TABLE public.alerts FROM authenticated;
GRANT UPDATE (is_read) ON TABLE public.alerts TO authenticated;

-- Ask PostgREST to reload schema/privilege cache immediately
NOTIFY pgrst, 'reload schema';

-- >>> supabase\migrations\20261216000006_phase4_realtime_and_matching.sql <<<
-- ============================================================================
-- Phase 4: Realtime Alerts Publication & Server-Side Nearby Matching RPCs
-- Strictly uses existing 11 tables (ZERO new tables or renamed columns).
-- Enforces Business Rule 1 (verified only), Rule 2 (freshness), Rule 4 (factory
-- isolation), and Rule 6 (Critical ranking: Availability -> ETA -> Price).
-- ============================================================================

-- 1. Enable Supabase Realtime on public.alerts (idempotent)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'alerts'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;
  END IF;
END;
$$;

-- 2. Nearby verified supplier matching RPC
CREATE OR REPLACE FUNCTION public.find_nearby_inventory(
  p_request_id uuid,
  p_radius_km double precision DEFAULT 5.0
)
RETURNS TABLE (
  inventory_id uuid,
  dealer_id uuid,
  business_name text,
  supplier_type text,
  zone text,
  phone text,
  rating numeric,
  rating_count integer,
  latitude double precision,
  longitude double precision,
  distance_km numeric,
  estimated_eta_mins integer,
  part_id uuid,
  part_name text,
  part_number text,
  brand text,
  category text,
  compatible_codes text,
  available_quantity integer,
  price numeric,
  condition text,
  last_verified_at timestamptz,
  is_stale boolean,
  full_quantity_available boolean,
  quote_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_req public.requests%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_query text;
  v_radius double precision;
BEGIN
  v_radius := GREATEST(1.0, LEAST(COALESCE(p_radius_km, 5.0), 50.0));

  SELECT * INTO v_req FROM public.requests WHERE id = p_request_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_req.factory_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Factory not found' USING ERRCODE = 'P0002';
  END IF;

  -- Enforce Business Rule 4: only owning factory or admin may query matches
  IF auth.role() = 'authenticated'
     AND v_fac.owner_user_id IS DISTINCT FROM auth.uid()
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: cannot view matches for another factory request'
      USING ERRCODE = '42501';
  END IF;

  v_query := lower(btrim(COALESCE(NULLIF(v_req.search_query, ''), v_req.description, '')));

  RETURN QUERY
  WITH scored AS (
    SELECT
      i.id AS inventory_id,
      d.id AS dealer_id,
      d.business_name,
      d.supplier_type,
      d.zone,
      d.phone,
      d.rating,
      d.rating_count,
      d.latitude,
      d.longitude,
      ROUND(
        (
          CASE
            WHEN v_fac.latitude IS NOT NULL AND v_fac.longitude IS NOT NULL
                 AND d.latitude IS NOT NULL AND d.longitude IS NOT NULL
            THEN public.calculate_distance_km(v_fac.latitude, v_fac.longitude, d.latitude, d.longitude)
            ELSE 999.0
          END
        )::numeric,
        2
      ) AS distance_km,
      (
        15 + GREATEST(
          0,
          ROUND(
            (
              CASE
                WHEN v_fac.latitude IS NOT NULL AND v_fac.longitude IS NOT NULL
                     AND d.latitude IS NOT NULL AND d.longitude IS NOT NULL
                THEN public.calculate_distance_km(v_fac.latitude, v_fac.longitude, d.latitude, d.longitude)
                ELSE 10.0
              END
            ) * 4.0
          )::integer
        )
      ) AS estimated_eta_mins,
      p.id AS part_id,
      p.name AS part_name,
      p.part_number,
      p.brand,
      p.category,
      p.compatible_codes,
      (i.quantity - i.reserved_quantity) AS available_quantity,
      i.price,
      i.condition,
      i.last_verified_at,
      (i.last_verified_at < (now() - interval '15 days')) AS is_stale,
      ((i.quantity - i.reserved_quantity) >= v_req.requested_quantity) AS full_quantity_available,
      (
        SELECT q.status
        FROM public.quotes q
        WHERE q.request_id = v_req.id AND q.dealer_id = d.id
        ORDER BY q.created_at DESC
        LIMIT 1
      ) AS quote_status
    FROM public.inventory i
    JOIN public.dealers d ON d.id = i.dealer_id
    JOIN public.parts p ON p.id = i.part_id
    WHERE d.verification_status = 'verified'
      AND (i.quantity - i.reserved_quantity) > 0
      AND i.stock_status <> 'out_of_stock'
      AND (
        (v_req.part_id IS NOT NULL AND p.id = v_req.part_id)
        OR (
          v_req.category IS NOT NULL
          AND p.category = v_req.category
        )
        OR (
          v_query <> '' AND (
            lower(COALESCE(p.part_number, '')) LIKE '%' || v_query || '%'
            OR lower(COALESCE(p.compatible_codes, '')) LIKE '%' || v_query || '%'
            OR lower(p.name) LIKE '%' || v_query || '%'
            OR lower(COALESCE(p.description, '')) LIKE '%' || v_query || '%'
            OR similarity(lower(p.name), v_query) > 0.2
            OR similarity(lower(COALESCE(p.compatible_codes, '')), v_query) > 0.2
          )
        )
      )
  )
  SELECT *
  FROM scored s
  WHERE s.distance_km <= v_radius
  ORDER BY
    CASE WHEN v_req.urgency = 'critical' THEN s.is_stale::integer ELSE 0 END ASC,
    CASE WHEN v_req.urgency = 'critical' THEN (NOT s.full_quantity_available)::integer ELSE 0 END ASC,
    CASE WHEN v_req.urgency = 'critical' THEN s.estimated_eta_mins ELSE 0 END ASC,
    CASE WHEN v_req.urgency = 'critical' THEN s.price ELSE 0 END ASC,
    s.is_stale ASC,
    s.distance_km ASC,
    s.price ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.find_nearby_inventory(uuid, double precision) TO authenticated;

-- 3. Dispatch urgent_request alerts to matched verified suppliers (idempotent)
CREATE OR REPLACE FUNCTION public.dispatch_request_alerts(
  p_request_id uuid,
  p_radius_km double precision DEFAULT 15.0
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_req public.requests%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_inserted integer := 0;
  v_supplier record;
BEGIN
  SELECT * INTO v_req FROM public.requests WHERE id = p_request_id;
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_req.factory_id;
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  IF auth.role() = 'authenticated'
     AND v_fac.owner_user_id IS DISTINCT FROM auth.uid()
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: cannot dispatch alerts for another factory request'
      USING ERRCODE = '42501';
  END IF;

  FOR v_supplier IN
    SELECT DISTINCT d.owner_user_id, m.distance_km
    FROM public.find_nearby_inventory(p_request_id, p_radius_km) m
    JOIN public.dealers d ON d.id = m.dealer_id
    WHERE d.owner_user_id <> v_fac.owner_user_id
    LIMIT 15
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM public.alerts a
      WHERE a.user_id = v_supplier.owner_user_id
        AND a.request_id = v_req.id
        AND a.type = 'urgent_request'
    ) THEN
      INSERT INTO public.alerts (user_id, request_id, type, title, message, channel, is_read)
      VALUES (
        v_supplier.owner_user_id,
        v_req.id,
        'urgent_request',
        CASE
          WHEN v_req.urgency = 'critical' THEN 'CRITICAL: Line-Down Part Needed'
          WHEN v_req.urgency = 'high' THEN 'High Priority Part Request Nearby'
          ELSE 'New Nearby Spare-Part Request'
        END,
        format(
          '%s needs %s unit(s): %s (%s km away).',
          v_fac.name,
          v_req.requested_quantity,
          left(COALESCE(NULLIF(v_req.search_query, ''), v_req.description), 80),
          COALESCE(v_supplier.distance_km::text, '?')
        ),
        'in_app',
        false
      );
      v_inserted := v_inserted + 1;
    END IF;
  END LOOP;

  RETURN v_inserted;
END;
$$;

GRANT EXECUTE ON FUNCTION public.dispatch_request_alerts(uuid, double precision) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- >>> supabase\migrations\20261216000007_phase5_quotes_and_orders.sql <<<
-- ============================================================================
-- Phase 5: Quotes (Stock Confirmation) & Atomic Order Reservation RPCs
-- Strictly uses existing 11 tables (ZERO new tables or renamed columns).
-- Enforces Business Rule 1 (verified supplier only), Rule 3 (supplier must
-- confirm stock before reservation), Rule 4 (factory isolation), and atomic
-- FOR UPDATE locking on quotes & inventory to prevent double-booking (409).
-- ============================================================================

-- 1. Supplier confirms stock and submits quote
CREATE OR REPLACE FUNCTION public.submit_supplier_quote(
  p_request_id uuid,
  p_quantity integer,
  p_price numeric,
  p_condition text,
  p_estimated_delivery_time integer,
  p_inventory_id uuid DEFAULT NULL,
  p_delivery_fee numeric DEFAULT 0,
  p_notes text DEFAULT NULL,
  p_photo_url text DEFAULT NULL
)
RETURNS public.quotes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_dealer public.dealers%ROWTYPE;
  v_req public.requests%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_inv public.inventory%ROWTYPE;
  v_distance_km numeric(6,2);
  v_quote public.quotes%ROWTYPE;
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Confirmed quantity must be greater than 0' USING ERRCODE = '22023';
  END IF;
  IF p_price IS NULL OR p_price < 0 THEN
    RAISE EXCEPTION 'Unit price cannot be negative' USING ERRCODE = '22023';
  END IF;
  IF p_delivery_fee IS NULL OR p_delivery_fee < 0 THEN
    RAISE EXCEPTION 'Delivery fee cannot be negative' USING ERRCODE = '22023';
  END IF;
  IF p_estimated_delivery_time IS NULL OR p_estimated_delivery_time <= 0 THEN
    RAISE EXCEPTION 'Estimated delivery time (minutes) must be positive' USING ERRCODE = '22023';
  END IF;
  IF p_condition NOT IN ('new_oem', 'new_aftermarket', 'surplus_unused', 'refurbished') THEN
    RAISE EXCEPTION 'Invalid part condition' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_dealer
  FROM public.dealers
  WHERE owner_user_id = auth.uid()
  LIMIT 1;

  IF NOT FOUND OR v_dealer.verification_status <> 'verified' THEN
    RAISE EXCEPTION 'Forbidden: only verified suppliers can confirm stock and submit quotes'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM public.requests WHERE id = p_request_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_req.status NOT IN ('open', 'quotes_received') THEN
    RAISE EXCEPTION 'Conflict: request is no longer accepting quotes' USING ERRCODE = '23514';
  END IF;

  IF p_inventory_id IS NOT NULL THEN
    SELECT * INTO v_inv
    FROM public.inventory
    WHERE id = p_inventory_id AND dealer_id = v_dealer.id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Forbidden: inventory item does not belong to this supplier'
        USING ERRCODE = '42501';
    END IF;
    IF (v_inv.quantity - v_inv.reserved_quantity) < p_quantity THEN
      RAISE EXCEPTION 'Conflict: confirmed quantity exceeds available stock'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_req.factory_id;

  IF v_fac.latitude IS NOT NULL AND v_fac.longitude IS NOT NULL
     AND v_dealer.latitude IS NOT NULL AND v_dealer.longitude IS NOT NULL THEN
    v_distance_km := ROUND(
      public.calculate_distance_km(
        v_fac.latitude,
        v_fac.longitude,
        v_dealer.latitude,
        v_dealer.longitude
      )::numeric,
      2
    );
  ELSE
    v_distance_km := NULL;
  END IF;

  INSERT INTO public.quotes (
    request_id,
    dealer_id,
    inventory_id,
    quantity,
    price,
    condition,
    estimated_delivery_time,
    delivery_fee,
    distance_km,
    notes,
    photo_url,
    status,
    confirmed_at
  )
  VALUES (
    v_req.id,
    v_dealer.id,
    p_inventory_id,
    p_quantity,
    p_price,
    p_condition,
    p_estimated_delivery_time,
    COALESCE(p_delivery_fee, 0),
    v_distance_km,
    NULLIF(btrim(COALESCE(p_notes, '')), ''),
    NULLIF(btrim(COALESCE(p_photo_url, '')), ''),
    'confirmed',
    now()
  )
  RETURNING * INTO v_quote;

  IF v_req.status = 'open' THEN
    UPDATE public.requests
    SET status = 'quotes_received'
    WHERE id = v_req.id;
  END IF;

  -- Notify factory owner in real time
  INSERT INTO public.alerts (user_id, request_id, type, title, message, channel, is_read)
  VALUES (
    v_fac.owner_user_id,
    v_req.id,
    'quote_confirmed',
    'Stock Confirmed by Supplier',
    format(
      '%s confirmed %s unit(s) at INR %s (~%s mins).',
      v_dealer.business_name,
      p_quantity,
      p_price,
      p_estimated_delivery_time
    ),
    'in_app',
    false
  );

  RETURN v_quote;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_supplier_quote(
  uuid, integer, numeric, text, integer, uuid, numeric, text, text
) TO authenticated;

-- 2. Atomic Order Reservation with FOR UPDATE lock (prevents race double-booking)
CREATE OR REPLACE FUNCTION public.reserve_order_atomic(
  p_request_id uuid,
  p_quote_id uuid,
  p_payment_mode text
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_req public.requests%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_quote public.quotes%ROWTYPE;
  v_dealer public.dealers%ROWTYPE;
  v_inv public.inventory%ROWTYPE;
  v_total numeric(10,2);
  v_otp text;
  v_order public.orders%ROWTYPE;
BEGIN
  IF p_payment_mode NOT IN ('upi_on_delivery', 'cash_on_delivery', 'b2b_credit') THEN
    RAISE EXCEPTION 'Invalid payment mode' USING ERRCODE = '22023';
  END IF;

  -- Lock request row
  SELECT * INTO v_req FROM public.requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_req.factory_id;
  IF NOT FOUND OR (v_fac.owner_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Forbidden: only the owning factory can reserve an order for this request'
      USING ERRCODE = '42501';
  END IF;

  IF v_req.status NOT IN ('open', 'quotes_received') THEN
    RAISE EXCEPTION 'Conflict: request is already reserved or closed' USING ERRCODE = '23514';
  END IF;

  -- Lock quote row and enforce Business Rule 3 (must be confirmed first)
  SELECT * INTO v_quote
  FROM public.quotes
  WHERE id = p_quote_id AND request_id = v_req.id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quote not found for this request' USING ERRCODE = 'P0002';
  END IF;
  IF v_quote.status <> 'confirmed' THEN
    RAISE EXCEPTION 'Conflict: supplier must confirm stock before an order can be reserved'
      USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_dealer FROM public.dealers WHERE id = v_quote.dealer_id;

  -- Lock inventory row if linked and atomically reserve quantity
  IF v_quote.inventory_id IS NOT NULL THEN
    SELECT * INTO v_inv
    FROM public.inventory
    WHERE id = v_quote.inventory_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Conflict: linked inventory item no longer exists' USING ERRCODE = '23514';
    END IF;

    IF (v_inv.quantity - v_inv.reserved_quantity) < v_quote.quantity THEN
      RAISE EXCEPTION 'Conflict: insufficient available stock to reserve this order'
        USING ERRCODE = '23514';
    END IF;

    UPDATE public.inventory
    SET
      reserved_quantity = reserved_quantity + v_quote.quantity,
      stock_status = CASE
        WHEN (quantity - (reserved_quantity + v_quote.quantity)) <= 0 THEN 'out_of_stock'
        WHEN (quantity - (reserved_quantity + v_quote.quantity)) <= minimum_quantity THEN 'low_stock'
        ELSE 'in_stock'
      END,
      updated_at = now()
    WHERE id = v_inv.id;
  END IF;

  -- Server-side total calculation (never trusts client amounts)
  v_total := ROUND((v_quote.price * v_quote.quantity) + COALESCE(v_quote.delivery_fee, 0), 2);

  -- 4-digit handover OTP for gate-pass verification
  v_otp := lpad((floor(random() * 9000) + 1000)::integer::text, 4, '0');

  INSERT INTO public.orders (
    request_id,
    quote_id,
    factory_id,
    dealer_id,
    total_amount,
    status,
    quantity,
    payment_mode,
    handover_otp
  )
  VALUES (
    v_req.id,
    v_quote.id,
    v_req.factory_id,
    v_quote.dealer_id,
    v_total,
    'reserved',
    v_quote.quantity,
    p_payment_mode,
    v_otp
  )
  RETURNING * INTO v_order;

  UPDATE public.quotes SET status = 'selected' WHERE id = v_quote.id;
  UPDATE public.quotes
  SET status = 'expired'
  WHERE request_id = v_req.id AND id <> v_quote.id AND status IN ('pending', 'confirmed');

  UPDATE public.requests SET status = 'reserved' WHERE id = v_req.id;

  -- Notify winning supplier in real time
  INSERT INTO public.alerts (user_id, request_id, order_id, type, title, message, channel, is_read)
  VALUES (
    v_dealer.owner_user_id,
    v_req.id,
    v_order.id,
    'order_reserved',
    'Order Reserved — Prepare Part',
    format(
      '%s reserved %s unit(s) (Total INR %s). Handover OTP is ready on Gate Pass.',
      v_fac.name,
      v_quote.quantity,
      v_total
    ),
    'in_app',
    false
  );

  RETURN v_order;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reserve_order_atomic(uuid, uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- >>> supabase\migrations\20261216000008_phase6_delivery_receipt_ratings.sql <<<
-- ============================================================================
-- Phase 6: Porter Delivery, Receipt Confirmation (OTP) & Ratings RPCs
-- Strictly uses existing 11 tables (ZERO new tables or renamed columns).
-- Enforces:
--   - Only reserved orders (backed by a confirmed/selected quote) book delivery.
--   - Nagpur Porter vehicle tiers auto-selected server-side from total weight.
--   - Real-time delivery updates streamed via supabase_realtime on public.deliveries.
--   - Factory OTP confirmation atomically deducts inventory.quantity and releases
--     inventory.reserved_quantity under FOR UPDATE row locks.
--   - One rating per receipt_confirmed order recalculates dealers.rating/count.
-- ============================================================================

-- 1. Enable Supabase Realtime on public.deliveries (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'deliveries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;
  END IF;
END;
$$;

-- 2. Create delivery (Porter or Self-Pickup) with server-side vehicle tier selection
CREATE OR REPLACE FUNCTION public.create_order_delivery(
  p_order_id uuid,
  p_provider text,
  p_provider_order_id text DEFAULT NULL,
  p_tracking_url text DEFAULT NULL
)
RETURNS public.deliveries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_dealer public.dealers%ROWTYPE;
  v_quote public.quotes%ROWTYPE;
  v_req public.requests%ROWTYPE;
  v_unit_weight numeric(8,2) := 1.00;
  v_total_weight numeric(10,2);
  v_vehicle_type text;
  v_provider_order_id text;
  v_delivery public.deliveries%ROWTYPE;
  v_recipient_user_id uuid;
BEGIN
  IF p_provider NOT IN ('porter', 'self_pickup') THEN
    RAISE EXCEPTION 'Invalid delivery provider' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_order.factory_id;
  SELECT * INTO v_dealer FROM public.dealers WHERE id = v_order.dealer_id;

  IF NOT public.is_admin()
     AND v_fac.owner_user_id IS DISTINCT FROM auth.uid()
     AND v_dealer.owner_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Forbidden: only order parties or admin can create a delivery'
      USING ERRCODE = '42501';
  END IF;

  IF v_order.status <> 'reserved' THEN
    RAISE EXCEPTION 'Conflict: only a reserved order can create a delivery'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (SELECT 1 FROM public.deliveries WHERE order_id = v_order.id) THEN
    RAISE EXCEPTION 'Conflict: delivery already exists for this order'
      USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_quote FROM public.quotes WHERE id = v_order.quote_id;
  IF NOT FOUND OR v_quote.status NOT IN ('confirmed', 'selected') THEN
    RAISE EXCEPTION 'Conflict: order quote is not confirmed' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_req FROM public.requests WHERE id = v_order.request_id;
  IF v_req.part_id IS NOT NULL THEN
    SELECT COALESCE(weight_kg, 1.00) INTO v_unit_weight
    FROM public.parts
    WHERE id = v_req.part_id;
  END IF;

  v_total_weight := GREATEST(0, COALESCE(v_unit_weight, 1.00)) * v_order.quantity;

  IF p_provider = 'self_pickup' THEN
    v_vehicle_type := 'self_pickup';
  ELSIF v_total_weight <= 20 THEN
    v_vehicle_type := 'two_wheeler';
  ELSIF v_total_weight <= 500 THEN
    v_vehicle_type := 'three_wheeler';
  ELSE
    v_vehicle_type := 'mini_truck';
  END IF;

  v_provider_order_id := NULLIF(btrim(COALESCE(p_provider_order_id, '')), '');
  IF v_provider_order_id IS NULL THEN
    v_provider_order_id := 'PLT-' || upper(substr(replace(v_order.id::text, '-', ''), 1, 8));
  END IF;

  INSERT INTO public.deliveries (
    order_id,
    provider,
    provider_order_id,
    tracking_url,
    status,
    vehicle_type,
    updated_at
  )
  VALUES (
    v_order.id,
    p_provider,
    v_provider_order_id,
    NULLIF(btrim(COALESCE(p_tracking_url, '')), ''),
    'requested',
    v_vehicle_type,
    now()
  )
  RETURNING * INTO v_delivery;

  UPDATE public.orders SET status = 'in_delivery' WHERE id = v_order.id;
  UPDATE public.requests SET status = 'in_delivery' WHERE id = v_order.request_id;

  -- Notify counterparty in real time
  IF auth.uid() = v_fac.owner_user_id THEN
    v_recipient_user_id := v_dealer.owner_user_id;
  ELSE
    v_recipient_user_id := v_fac.owner_user_id;
  END IF;

  IF v_recipient_user_id IS NOT NULL THEN
    INSERT INTO public.alerts (user_id, request_id, order_id, type, title, message, channel, is_read)
    VALUES (
      v_recipient_user_id,
      v_order.request_id,
      v_order.id,
      'delivery_update',
      'Delivery Requested',
      format(
        '%s booked (%s, Ref: %s). Ready for dispatch handover.',
        CASE WHEN p_provider = 'self_pickup' THEN 'Factory self-pickup' ELSE 'Porter delivery' END,
        v_vehicle_type,
        v_provider_order_id
      ),
      'in_app',
      false
    );
  END IF;

  RETURN v_delivery;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_order_delivery(uuid, text, text, text) TO authenticated;

-- 3. Update delivery status (Manual Pilot Fallback by assigned dealer or admin)
CREATE OR REPLACE FUNCTION public.update_delivery_status_pilot(
  p_delivery_id uuid,
  p_status text,
  p_driver_name text DEFAULT NULL,
  p_driver_phone text DEFAULT NULL,
  p_vehicle_number text DEFAULT NULL,
  p_proof_image_url text DEFAULT NULL
)
RETURNS public.deliveries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_delivery public.deliveries%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_dealer public.dealers%ROWTYPE;
  v_status_title text;
BEGIN
  IF p_status NOT IN ('driver_assigned', 'picked_up', 'in_transit', 'delivered') THEN
    RAISE EXCEPTION 'Invalid delivery status transition' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_delivery FROM public.deliveries WHERE id = p_delivery_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Delivery record not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_delivery.order_id FOR UPDATE;
  SELECT * INTO v_fac FROM public.factories WHERE id = v_order.factory_id;
  SELECT * INTO v_dealer FROM public.dealers WHERE id = v_order.dealer_id;

  IF NOT public.is_admin() AND v_dealer.owner_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Forbidden: only the assigned supplier or admin can update delivery status'
      USING ERRCODE = '42501';
  END IF;

  IF v_order.status IN ('receipt_confirmed', 'cancelled') THEN
    RAISE EXCEPTION 'Conflict: order is already finalized' USING ERRCODE = '23514';
  END IF;

  UPDATE public.deliveries
  SET
    status = p_status,
    driver_name = COALESCE(NULLIF(btrim(COALESCE(p_driver_name, '')), ''), driver_name),
    driver_phone = COALESCE(NULLIF(btrim(COALESCE(p_driver_phone, '')), ''), driver_phone),
    vehicle_number = COALESCE(NULLIF(btrim(COALESCE(p_vehicle_number, '')), ''), vehicle_number),
    proof_image_url = COALESCE(NULLIF(btrim(COALESCE(p_proof_image_url, '')), ''), proof_image_url),
    pickup_time = CASE
      WHEN p_status IN ('picked_up', 'in_transit', 'delivered') AND pickup_time IS NULL THEN now()
      ELSE pickup_time
    END,
    delivery_time = CASE
      WHEN p_status = 'delivered' AND delivery_time IS NULL THEN now()
      ELSE delivery_time
    END,
    updated_at = now()
  WHERE id = v_delivery.id
  RETURNING * INTO v_delivery;

  IF p_status = 'delivered' THEN
    UPDATE public.orders SET status = 'delivered' WHERE id = v_order.id;
  ELSIF v_order.status = 'reserved' THEN
    UPDATE public.orders SET status = 'in_delivery' WHERE id = v_order.id;
  END IF;

  v_status_title := CASE p_status
    WHEN 'driver_assigned' THEN 'Driver Assigned'
    WHEN 'picked_up' THEN 'Part Picked Up'
    WHEN 'in_transit' THEN 'Delivery In Transit'
    ELSE 'Delivered at Factory Gate'
  END;

  INSERT INTO public.alerts (user_id, request_id, order_id, type, title, message, channel, is_read)
  VALUES (
    v_fac.owner_user_id,
    v_order.request_id,
    v_order.id,
    'delivery_update',
    v_status_title,
    format(
      'Delivery %s is now %s%s.',
      COALESCE(v_delivery.provider_order_id, v_delivery.id::text),
      replace(p_status, '_', ' '),
      CASE WHEN v_delivery.vehicle_number IS NOT NULL THEN ' (' || v_delivery.vehicle_number || ')' ELSE '' END
    ),
    'in_app',
    false
  );

  RETURN v_delivery;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_delivery_status_pilot(
  uuid, text, text, text, text, text
) TO authenticated;

-- 4. Factory confirms physical receipt via 4-digit handover OTP & deducts inventory
CREATE OR REPLACE FUNCTION public.confirm_order_receipt(
  p_order_id uuid,
  p_handover_otp text
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_dealer public.dealers%ROWTYPE;
  v_quote public.quotes%ROWTYPE;
  v_inv public.inventory%ROWTYPE;
  v_new_qty integer;
  v_new_reserved integer;
BEGIN
  IF p_handover_otp IS NULL OR p_handover_otp !~ '^\d{4}$' THEN
    RAISE EXCEPTION 'Handover OTP must be a 4-digit code' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_order.factory_id;
  SELECT * INTO v_dealer FROM public.dealers WHERE id = v_order.dealer_id;

  IF NOT public.is_admin() AND v_fac.owner_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Forbidden: only the owning factory can confirm order receipt'
      USING ERRCODE = '42501';
  END IF;

  IF v_order.status = 'receipt_confirmed' THEN
    RAISE EXCEPTION 'Conflict: receipt has already been confirmed for this order'
      USING ERRCODE = '23514';
  END IF;

  IF v_order.status NOT IN ('in_delivery', 'delivered') THEN
    RAISE EXCEPTION 'Conflict: create a delivery before confirming receipt'
      USING ERRCODE = '23514';
  END IF;

  IF v_order.handover_otp IS NULL OR v_order.handover_otp <> btrim(p_handover_otp) THEN
    RAISE EXCEPTION 'Invalid handover OTP. Check the 4-digit code on the Gate-Pass Slip.'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_quote FROM public.quotes WHERE id = v_order.quote_id FOR UPDATE;

  IF v_quote.inventory_id IS NOT NULL THEN
    SELECT * INTO v_inv FROM public.inventory WHERE id = v_quote.inventory_id FOR UPDATE;
    IF FOUND THEN
      v_new_qty := GREATEST(0, v_inv.quantity - v_order.quantity);
      v_new_reserved := GREATEST(0, v_inv.reserved_quantity - v_order.quantity);

      UPDATE public.inventory
      SET
        quantity = v_new_qty,
        reserved_quantity = v_new_reserved,
        stock_status = CASE
          WHEN (v_new_qty - v_new_reserved) <= 0 THEN 'out_of_stock'
          WHEN (v_new_qty - v_new_reserved) <= minimum_quantity THEN 'low_stock'
          ELSE 'in_stock'
        END,
        updated_at = now()
      WHERE id = v_inv.id;
    END IF;
  END IF;

  UPDATE public.deliveries
  SET
    status = 'delivered',
    pickup_time = COALESCE(pickup_time, now()),
    delivery_time = COALESCE(delivery_time, now()),
    updated_at = now()
  WHERE order_id = v_order.id AND status <> 'delivered';

  UPDATE public.orders
  SET
    status = 'receipt_confirmed',
    receipt_confirmed_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  UPDATE public.requests
  SET status = 'completed'
  WHERE id = v_order.request_id;

  INSERT INTO public.alerts (user_id, request_id, order_id, type, title, message, channel, is_read)
  VALUES (
    v_dealer.owner_user_id,
    v_order.request_id,
    v_order.id,
    'delivery_update',
    'Receipt Confirmed by Factory',
    format(
      '%s confirmed receipt with handover OTP. Reserved stock finalized and deducted.',
      v_fac.name
    ),
    'in_app',
    false
  );

  RETURN v_order;
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_order_receipt(uuid, text) TO authenticated;

-- 5. Post-delivery 1-5 star supplier rating (1 per order) + dealer rating recalc
CREATE OR REPLACE FUNCTION public.submit_order_rating(
  p_order_id uuid,
  p_stars integer,
  p_tags text[] DEFAULT NULL,
  p_comment text DEFAULT NULL
)
RETURNS public.ratings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_rating public.ratings%ROWTYPE;
  v_avg numeric(3,2);
  v_cnt integer;
BEGIN
  IF p_stars IS NULL OR p_stars < 1 OR p_stars > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5 stars' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_order.factory_id;
  IF v_fac.owner_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Forbidden: only the owning factory can rate this order'
      USING ERRCODE = '42501';
  END IF;

  IF v_order.status <> 'receipt_confirmed' THEN
    RAISE EXCEPTION 'Conflict: confirm receipt before submitting a rating'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (SELECT 1 FROM public.ratings WHERE order_id = v_order.id) THEN
    RAISE EXCEPTION 'Conflict: this order has already been rated'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.ratings (order_id, factory_id, dealer_id, stars, tags, comment)
  VALUES (
    v_order.id,
    v_order.factory_id,
    v_order.dealer_id,
    p_stars,
    COALESCE(p_tags, ARRAY[]::text[]),
    NULLIF(btrim(COALESCE(p_comment, '')), '')
  )
  RETURNING * INTO v_rating;

  SELECT ROUND(AVG(stars)::numeric, 2), COUNT(*)::integer
  INTO v_avg, v_cnt
  FROM public.ratings
  WHERE dealer_id = v_order.dealer_id;

  UPDATE public.dealers
  SET
    rating = COALESCE(v_avg, 0.00),
    rating_count = COALESCE(v_cnt, 0)
  WHERE id = v_order.dealer_id;

  RETURN v_rating;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_order_rating(uuid, integer, text[], text) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- >>> supabase\migrations\20261216000009_phase7_admin_and_disputes.sql <<<
-- ============================================================================
-- Phase 7: Admin Verification Queue & Order Dispute Resolution RPCs
-- Strictly uses existing 11 tables (ZERO new tables — NO audit_logs table).
-- Enforces:
--   - Only admin (public.is_admin()) can approve/reject registrations or
--     resolve disputed orders.
--   - Approving updates users.is_verified = true safely under SECURITY DEFINER.
--   - Cancelling a disputed order atomically releases inventory.reserved_quantity.
--   - Emits real-time verification_status / delivery_update alerts.
-- ============================================================================

-- 1. Admin approve/reject factory or supplier registration
CREATE OR REPLACE FUNCTION public.admin_review_verification(
  p_entity_type text,
  p_entity_id uuid,
  p_verification_status text,
  p_rejection_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_fac public.factories%ROWTYPE;
  v_dealer public.dealers%ROWTYPE;
  v_reason text;
  v_owner_user_id uuid;
  v_label text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  IF p_entity_type NOT IN ('factory', 'dealer') THEN
    RAISE EXCEPTION 'Invalid entity type. Use factory or dealer.' USING ERRCODE = '22023';
  END IF;

  IF p_verification_status NOT IN ('verified', 'rejected') THEN
    RAISE EXCEPTION 'Invalid verification status. Use verified or rejected.' USING ERRCODE = '22023';
  END IF;

  v_reason := NULLIF(btrim(COALESCE(p_rejection_reason, '')), '');
  IF p_verification_status = 'rejected' AND v_reason IS NULL THEN
    RAISE EXCEPTION 'A rejection reason is required when rejecting a registration.'
      USING ERRCODE = '22023';
  END IF;

  IF p_entity_type = 'factory' THEN
    UPDATE public.factories
    SET
      verification_status = p_verification_status,
      rejection_reason = CASE WHEN p_verification_status = 'rejected' THEN v_reason ELSE NULL END
    WHERE id = p_entity_id
    RETURNING * INTO v_fac;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Factory not found' USING ERRCODE = 'P0002';
    END IF;

    v_owner_user_id := v_fac.owner_user_id;
    v_label := v_fac.name;
  ELSE
    UPDATE public.dealers
    SET
      verification_status = p_verification_status,
      rejection_reason = CASE WHEN p_verification_status = 'rejected' THEN v_reason ELSE NULL END
    WHERE id = p_entity_id
    RETURNING * INTO v_dealer;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Dealer not found' USING ERRCODE = 'P0002';
    END IF;

    v_owner_user_id := v_dealer.owner_user_id;
    v_label := v_dealer.business_name;
  END IF;

  IF p_verification_status = 'verified' THEN
    UPDATE public.users SET is_verified = true WHERE id = v_owner_user_id;
  ELSE
    UPDATE public.users SET is_verified = false WHERE id = v_owner_user_id;
  END IF;

  INSERT INTO public.alerts (user_id, type, title, message, channel, is_read)
  VALUES (
    v_owner_user_id,
    'verification_status',
    CASE
      WHEN p_verification_status = 'verified' THEN 'Account Verified'
      ELSE 'Verification Rejected'
    END,
    CASE
      WHEN p_verification_status = 'verified' THEN
        format('%s is now verified on Spindle Hingna MIDC.', v_label)
      ELSE
        format('%s verification rejected: %s', v_label, v_reason)
    END,
    'in_app',
    false
  );

  RETURN jsonb_build_object(
    'entity_type', p_entity_type,
    'entity_id', p_entity_id,
    'verification_status', p_verification_status,
    'rejection_reason', CASE WHEN p_verification_status = 'rejected' THEN v_reason ELSE NULL END
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_review_verification(text, uuid, text, text) TO authenticated;

-- 2. Factory/Supplier flags an active order as disputed
CREATE OR REPLACE FUNCTION public.flag_order_dispute(
  p_order_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_dealer public.dealers%ROWTYPE;
  v_reason text;
  v_admin record;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_order.factory_id;
  SELECT * INTO v_dealer FROM public.dealers WHERE id = v_order.dealer_id;

  IF NOT public.is_admin()
     AND v_fac.owner_user_id IS DISTINCT FROM auth.uid()
     AND v_dealer.owner_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Forbidden: only order parties or admin can flag a dispute'
      USING ERRCODE = '42501';
  END IF;

  IF v_order.status NOT IN ('reserved', 'in_delivery', 'delivered') THEN
    RAISE EXCEPTION 'Conflict: only active orders can be flagged as disputed'
      USING ERRCODE = '23514';
  END IF;

  v_reason := COALESCE(
    NULLIF(btrim(COALESCE(p_reason, '')), ''),
    'Issue raised by order participant'
  );

  UPDATE public.orders
  SET status = 'disputed'
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  -- Alert all platform admins
  FOR v_admin IN SELECT id FROM public.users WHERE role = 'admin' LOOP
    INSERT INTO public.alerts (user_id, request_id, order_id, type, title, message, channel, is_read)
    VALUES (
      v_admin.id,
      v_order.request_id,
      v_order.id,
      'delivery_update',
      'Order Dispute Raised',
      format('Order %s flagged as disputed: %s', upper(substr(v_order.id::text, 1, 8)), v_reason),
      'in_app',
      false
    );
  END LOOP;

  -- Alert counterparty
  IF auth.uid() = v_fac.owner_user_id THEN
    INSERT INTO public.alerts (user_id, request_id, order_id, type, title, message, channel, is_read)
    VALUES (
      v_dealer.owner_user_id,
      v_order.request_id,
      v_order.id,
      'delivery_update',
      'Order Disputed by Factory',
      format('Factory flagged an issue on order %s: %s', upper(substr(v_order.id::text, 1, 8)), v_reason),
      'in_app',
      false
    );
  ELSIF auth.uid() = v_dealer.owner_user_id THEN
    INSERT INTO public.alerts (user_id, request_id, order_id, type, title, message, channel, is_read)
    VALUES (
      v_fac.owner_user_id,
      v_order.request_id,
      v_order.id,
      'delivery_update',
      'Order Disputed by Supplier',
      format('Supplier flagged an issue on order %s: %s', upper(substr(v_order.id::text, 1, 8)), v_reason),
      'in_app',
      false
    );
  END IF;

  RETURN v_order;
END;
$$;

GRANT EXECUTE ON FUNCTION public.flag_order_dispute(uuid, text) TO authenticated;

-- 3. Admin resolves disputed order (receipt_confirmed or cancelled + release stock)
CREATE OR REPLACE FUNCTION public.resolve_order_dispute(
  p_order_id uuid,
  p_resolution text,
  p_note text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_dealer public.dealers%ROWTYPE;
  v_quote public.quotes%ROWTYPE;
  v_inv public.inventory%ROWTYPE;
  v_new_qty integer;
  v_new_reserved integer;
  v_note text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  IF p_resolution NOT IN ('receipt_confirmed', 'cancelled') THEN
    RAISE EXCEPTION 'Resolution must be receipt_confirmed or cancelled'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status <> 'disputed' THEN
    RAISE EXCEPTION 'Conflict: only disputed orders can be resolved here'
      USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_order.factory_id;
  SELECT * INTO v_dealer FROM public.dealers WHERE id = v_order.dealer_id;
  SELECT * INTO v_quote FROM public.quotes WHERE id = v_order.quote_id FOR UPDATE;

  IF v_quote.inventory_id IS NOT NULL THEN
    SELECT * INTO v_inv FROM public.inventory WHERE id = v_quote.inventory_id FOR UPDATE;
    IF FOUND THEN
      IF p_resolution = 'cancelled' THEN
        v_new_qty := v_inv.quantity;
        v_new_reserved := GREATEST(0, v_inv.reserved_quantity - v_order.quantity);
      ELSE
        v_new_qty := GREATEST(0, v_inv.quantity - v_order.quantity);
        v_new_reserved := GREATEST(0, v_inv.reserved_quantity - v_order.quantity);
      END IF;

      UPDATE public.inventory
      SET
        quantity = v_new_qty,
        reserved_quantity = v_new_reserved,
        stock_status = CASE
          WHEN (v_new_qty - v_new_reserved) <= 0 THEN 'out_of_stock'
          WHEN (v_new_qty - v_new_reserved) <= minimum_quantity THEN 'low_stock'
          ELSE 'in_stock'
        END,
        updated_at = now()
      WHERE id = v_inv.id;
    END IF;
  END IF;

  IF p_resolution = 'cancelled' THEN
    UPDATE public.orders SET status = 'cancelled' WHERE id = v_order.id RETURNING * INTO v_order;
    UPDATE public.requests SET status = 'cancelled' WHERE id = v_order.request_id;
    UPDATE public.deliveries SET status = 'cancelled', updated_at = now() WHERE order_id = v_order.id;
  ELSE
    UPDATE public.orders
    SET status = 'receipt_confirmed', receipt_confirmed_at = now()
    WHERE id = v_order.id
    RETURNING * INTO v_order;
    UPDATE public.requests SET status = 'completed' WHERE id = v_order.request_id;
    UPDATE public.deliveries
    SET
      status = 'delivered',
      delivery_time = COALESCE(delivery_time, now()),
      updated_at = now()
    WHERE order_id = v_order.id;
  END IF;

  v_note := COALESCE(NULLIF(btrim(COALESCE(p_note, '')), ''), 'Resolved by Platform Admin.');

  INSERT INTO public.alerts (user_id, request_id, order_id, type, title, message, channel, is_read)
  VALUES
    (
      v_fac.owner_user_id,
      v_order.request_id,
      v_order.id,
      'delivery_update',
      format('Dispute Resolved: %s', replace(p_resolution, '_', ' ')),
      v_note,
      'in_app',
      false
    ),
    (
      v_dealer.owner_user_id,
      v_order.request_id,
      v_order.id,
      'delivery_update',
      format('Dispute Resolved: %s', replace(p_resolution, '_', ' ')),
      v_note,
      'in_app',
      false
    );

  RETURN v_order;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_order_dispute(uuid, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- >>> supabase\migrations\20261216000010_fix_rating_trigger.sql <<<
-- ============================================================================
-- Hotfix (000010): Allow server-managed submit_order_rating() RPC to update
-- dealers.rating & dealers.rating_count without weakening verification guards.
-- Non-admins still CANNOT alter verification_status, rejection_reason,
-- owner_user_id, or directly tamper with rating/rating_count via REST API.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_dealer_verification_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allow_rating_recalc boolean := current_setting('spindle.allow_rating_recalc', true) = '1';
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
         OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
        RAISE EXCEPTION 'Forbidden: only admins can modify dealer verification or ownership fields'
          USING ERRCODE = '42501';
      END IF;

      IF NOT v_allow_rating_recalc AND (
           NEW.rating IS DISTINCT FROM OLD.rating
           OR NEW.rating_count IS DISTINCT FROM OLD.rating_count
         ) THEN
        RAISE EXCEPTION 'Forbidden: only admins can modify dealer verification or rating fields'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_order_rating(
  p_order_id uuid,
  p_stars integer,
  p_tags text[] DEFAULT NULL,
  p_comment text DEFAULT NULL
)
RETURNS public.ratings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_fac public.factories%ROWTYPE;
  v_rating public.ratings%ROWTYPE;
  v_avg numeric(3,2);
  v_cnt integer;
BEGIN
  IF p_stars IS NULL OR p_stars < 1 OR p_stars > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5 stars' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_fac FROM public.factories WHERE id = v_order.factory_id;
  IF v_fac.owner_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Forbidden: only the owning factory can rate this order'
      USING ERRCODE = '42501';
  END IF;

  IF v_order.status <> 'receipt_confirmed' THEN
    RAISE EXCEPTION 'Conflict: confirm receipt before submitting a rating'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (SELECT 1 FROM public.ratings WHERE order_id = v_order.id) THEN
    RAISE EXCEPTION 'Conflict: this order has already been rated'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.ratings (order_id, factory_id, dealer_id, stars, tags, comment)
  VALUES (
    v_order.id,
    v_order.factory_id,
    v_order.dealer_id,
    p_stars,
    COALESCE(p_tags, ARRAY[]::text[]),
    NULLIF(btrim(COALESCE(p_comment, '')), '')
  )
  RETURNING * INTO v_rating;

  SELECT ROUND(AVG(stars)::numeric, 2), COUNT(*)::integer
  INTO v_avg, v_cnt
  FROM public.ratings
  WHERE dealer_id = v_order.dealer_id;

  -- Scoped strictly to this transaction so guard_dealer_verification_fields allows
  -- ONLY rating & rating_count recalculation while keeping verification fields locked.
  PERFORM set_config('spindle.allow_rating_recalc', '1', true);
  UPDATE public.dealers
  SET
    rating = COALESCE(v_avg, 0.00),
    rating_count = COALESCE(v_cnt, 0)
  WHERE id = v_order.dealer_id;
  PERFORM set_config('spindle.allow_rating_recalc', '0', true);

  RETURN v_rating;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_order_rating(uuid, integer, text[], text) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- >>> supabase\seed.sql <<<
-- ============================================================================
-- Hingna MIDC Spare-Parts Marketplace ("Spindle") — Phase 0 Seed Data
-- Idempotent seed script (ON CONFLICT DO NOTHING) with deterministic UUIDs
-- Covers: 1 admin, 3 verified factories, 3 verified dealers (dealer, workshop,
-- factory_surplus), 1 pending dealer (Rule 1 test), 28 parts, 32 inventory rows
-- ============================================================================

SET search_path = public, extensions;

-- 1. Seed GoTrue auth.users (all required non-null GoTrue columns populated)
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
VALUES
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111101',
    'authenticated',
    'authenticated',
    'admin@spindle-midc.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Spindle Cluster Admin","role":"admin"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111102',
    'authenticated',
    'authenticated',
    'procurement@vidarbhagears.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Rajesh Deshmukh","role":"factory_procurement"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111103',
    'authenticated',
    'authenticated',
    'maintenance@nagpurauto.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Prashant Kulkarni","role":"factory_maintenance"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111104',
    'authenticated',
    'authenticated',
    'stores@deccanagro.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Vikram Joshi","role":"factory_maintenance"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111105',
    'authenticated',
    'authenticated',
    'sales@mahalaxmibearings.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Suresh Agrawal","role":"dealer"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111106',
    'authenticated',
    'authenticated',
    'service@shreeganeshmotors.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Ganesh Thakre","role":"workshop"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111107',
    'authenticated',
    'authenticated',
    'desk@centralindiahydraulics.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Nitin Patwardhan","role":"dealer"}'::jsonb,
    now(),
    now()
  )
ON CONFLICT (id) DO NOTHING;

-- 2. Seed auth.identities for email login
INSERT INTO auth.identities (
  id,
  user_id,
  provider_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    '11111111-1111-4111-8111-111111111101',
    '11111111-1111-4111-8111-111111111101',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111101', 'email', 'admin@spindle-midc.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    '11111111-1111-4111-8111-111111111102',
    '11111111-1111-4111-8111-111111111102',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111102', 'email', 'procurement@vidarbhagears.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    '11111111-1111-4111-8111-111111111103',
    '11111111-1111-4111-8111-111111111103',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111103', 'email', 'maintenance@nagpurauto.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    '11111111-1111-4111-8111-111111111104',
    '11111111-1111-4111-8111-111111111104',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111104', 'email', 'stores@deccanagro.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    '11111111-1111-4111-8111-111111111105',
    '11111111-1111-4111-8111-111111111105',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111105', 'email', 'sales@mahalaxmibearings.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    '11111111-1111-4111-8111-111111111106',
    '11111111-1111-4111-8111-111111111106',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111106', 'email', 'service@shreeganeshmotors.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    '11111111-1111-4111-8111-111111111107',
    '11111111-1111-4111-8111-111111111107',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111107', 'email', 'desk@centralindiahydraulics.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  )
ON CONFLICT DO NOTHING;

-- 3. Seed public.users
INSERT INTO public.users (id, email, full_name, phone, role, is_verified)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'admin@spindle-midc.in', 'Spindle Cluster Admin', '+91-98230-10001', 'admin', true),
  ('11111111-1111-4111-8111-111111111102', 'procurement@vidarbhagears.in', 'Rajesh Deshmukh', '+91-98230-20001', 'factory_procurement', true),
  ('11111111-1111-4111-8111-111111111103', 'maintenance@nagpurauto.in', 'Prashant Kulkarni', '+91-98230-20002', 'factory_maintenance', true),
  ('11111111-1111-4111-8111-111111111104', 'stores@deccanagro.in', 'Vikram Joshi', '+91-98230-20003', 'factory_maintenance', true),
  ('11111111-1111-4111-8111-111111111105', 'sales@mahalaxmibearings.in', 'Suresh Agrawal', '+91-98230-30001', 'dealer', true),
  ('11111111-1111-4111-8111-111111111106', 'service@shreeganeshmotors.in', 'Ganesh Thakre', '+91-98230-30002', 'workshop', true),
  ('11111111-1111-4111-8111-111111111107', 'desk@centralindiahydraulics.in', 'Nitin Patwardhan', '+91-98230-30003', 'dealer', false)
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  full_name = EXCLUDED.full_name,
  phone = EXCLUDED.phone,
  role = EXCLUDED.role,
  is_verified = EXCLUDED.is_verified;

-- 4. Seed 3 Verified Hingna MIDC Factories
INSERT INTO public.factories (
  id, owner_user_id, name, address, latitude, longitude, contact_person, phone, verification_status, zone, gst_number
)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111102',
    'Vidarbha Precision Gears',
    'Plot E-14, MIDC Hingna Phase I, Nagpur 440016',
    21.1128,
    78.9964,
    'Rajesh Deshmukh',
    '+91-98230-20001',
    'verified',
    'hingna_phase_1',
    '27AAACV4129K1Z4'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111103',
    'Nagpur Auto Ancillaries Pvt Ltd',
    'Plot J-42, MIDC Hingna Phase II, Nagpur 440016',
    21.1035,
    78.9832,
    'Prashant Kulkarni',
    '+91-98230-20002',
    'verified',
    'hingna_phase_2',
    '27AABCN8841M1Z9'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111104',
    'Deccan Agro Implements',
    'Plot C-08, Hingna Road Industrial Belt, Nagpur 440016',
    21.1214,
    79.0156,
    'Vikram Joshi',
    '+91-98230-20003',
    'verified',
    'hingna_road',
    '27AAACD6512P1Z2'
  )
ON CONFLICT (id) DO NOTHING;

-- 5. Seed 3 Verified Dealers (dealer, workshop, factory_surplus) + 1 Pending Dealer (Rule 1 test)
INSERT INTO public.dealers (
  id, owner_user_id, business_name, address, latitude, longitude, gst_number, verification_status, rating, supplier_type, zone, phone, rating_count
)
VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '11111111-1111-4111-8111-111111111105',
    'Mahalaxmi Bearing & Mill Store',
    'Shop 4, Hingna T-Point Market, Hingna Road, Nagpur 440016',
    21.1214,
    79.0156,
    '27AFAPM3321L1Z8',
    'verified',
    4.80,
    'dealer',
    'hingna_road',
    '+91-98230-30001',
    24
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '11111111-1111-4111-8111-111111111106',
    'Shree Ganesh Motor Rewinding & Spares',
    'Plot B-19, MIDC Hingna Phase I, Nagpur 440016',
    21.1135,
    78.9972,
    '27BGPGT7742Q1Z1',
    'verified',
    4.65,
    'workshop',
    'hingna_phase_1',
    '+91-98230-30002',
    18
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '11111111-1111-4111-8111-111111111102',
    'Vidarbha Precision Surplus Store',
    'Plot E-14 (Storeroom B), MIDC Hingna Phase I, Nagpur 440016',
    21.1128,
    78.9964,
    '27AAACV4129K1Z4',
    'verified',
    4.90,
    'factory_surplus',
    'hingna_phase_1',
    '+91-98230-20001',
    7
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '11111111-1111-4111-8111-111111111107',
    'Central India Hydraulics & Pneumatics',
    'Gala 11, Lokmanya Nagar Industrial Estate, Nagpur 440016',
    21.1162,
    79.0241,
    '27AAHCC9021R1Z6',
    'pending',
    0.00,
    'dealer',
    'lokmanya_nagar',
    '+91-98230-30003',
    0
  )
ON CONFLICT (id) DO NOTHING;

-- 6. Seed 28 Realistic Hingna MIDC Spare Parts
INSERT INTO public.parts (
  id, part_number, name, brand, category, description, compatible_machine, compatible_codes, weight_kg
)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    '6205-2RS',
    'SKF 6205-2RS Deep Groove Ball Bearing',
    'SKF',
    'Bearings',
    '25mm bore, 52mm OD, 15mm width, double rubber sealed high-speed ball bearing',
    'CNC Lathe, Conveyor Roller, Induction Motor',
    'FAG 6205-2RSR, NBC 6205-2RS, NTN 6205LLU',
    0.13
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    'E2B-M12KS04-WP-B1',
    'Omron E2B-M12KS04-WP-B1 Proximity Sensor',
    'Omron',
    'Sensors',
    'M12 shielded inductive proximity sensor, 4mm sensing, 24V DC PNP NO, 2m cable',
    'CNC Indexing Turret, Packaging Line, Press Feeder',
    'Autonics PR12-4DP, Pepperl+Fuchs NBB4-12GM50-E2',
    0.08
  ),
  (
    '44444444-4444-4444-8444-444444444403',
    'B52',
    'Fenner B52 Classic V-Belt',
    'Fenner',
    'Belts',
    'B-section classic wrapped V-belt, 17x11mm profile, 52 inch inside length',
    'Air Compressor, Pillar Drill, Line Conveyor Drive',
    'Pix B52, Dunlop B52, Gates B52 Hi-Power',
    0.25
  ),
  (
    '44444444-4444-4444-8444-444444444404',
    'DSG-01-3C2',
    'Yuken DSG-01-3C2 Solenoid Directional Valve',
    'Yuken',
    'Valves',
    'NG6 CETOP 3 hydraulic directional control valve, 24V DC double solenoid, 3-position',
    'Hydraulic Power Pack, Injection Moulding Press',
    'Rexroth 4WE6J6X, Polyhydron 4WSE6, Vickers DG4V-3',
    1.80
  ),
  (
    '44444444-4444-4444-8444-444444444405',
    'CG-5HP-1440-3P',
    'Crompton 5HP 3-Phase Induction Motor',
    'Crompton Greaves',
    'Motors',
    '5HP (3.7 kW), 1440 RPM, 415V 50Hz, TEFC foot-mounted B3 frame 112M motor',
    'Hydraulic Pump Unit, Lathe Main Drive, Blower',
    'ABB M2BAX 112M 4P, Siemens 1LE7 3.7kW, Kirloskar 5HP',
    38.00
  ),
  (
    '44444444-4444-4444-8444-444444444406',
    '6204-2RS',
    'SKF 6204-2RS Deep Groove Ball Bearing',
    'SKF',
    'Bearings',
    '20mm bore, 47mm OD, 14mm width, double lip sealed bearing',
    'Coolant Pump, Small Gear Reducer, Blower Shaft',
    'FAG 6204-2RSR, NBC 6204-2RS, NSK 6204DDU',
    0.11
  ),
  (
    '44444444-4444-4444-8444-444444444407',
    '6306-2Z',
    'FAG 6306-2Z Shielded Ball Bearing',
    'FAG',
    'Bearings',
    '30mm bore, 72mm OD, 19mm width, double metal shield heavy-duty bearing',
    '5HP Electric Motor DE Side, Worm Gearbox',
    'SKF 6306-2Z, NBC 6306ZZ, NTN 6306ZZ',
    0.35
  ),
  (
    '44444444-4444-4444-8444-444444444408',
    'UCP205',
    'NTN UCP205 Pillow Block Bearing Unit',
    'NTN',
    'Bearings',
    '25mm shaft diameter cast iron pillow block plummer bearing with grease nipple',
    'Belt Conveyor, Agro Thresher Shaft, Exhaust Fan',
    'SKF SY 25 TF, FYH UCP205, NBC UCP205',
    0.82
  ),
  (
    '44444444-4444-4444-8444-444444444409',
    '30206-J2',
    'NBC 30206 Tapered Roller Bearing',
    'NBC',
    'Bearings',
    '30mm bore, 62mm OD, 17.25mm width, single-row tapered roller bearing',
    'Gearbox Output Shaft, Milling Spindle, Axle Hub',
    'SKF 30206 J2/Q, FAG 30206-A, Timken 30206M',
    0.24
  ),
  (
    '44444444-4444-4444-8444-444444444410',
    'A48',
    'Pix A48 Industrial V-Belt',
    'Pix',
    'Belts',
    'A-section wrapped V-belt, 13x8mm profile, 48 inch inside length, oil & heat resistant',
    'Bench Grinder, Coolant Blower, Light Lathes',
    'Fenner A48, Gates A48, Dunlop A48',
    0.16
  ),
  (
    '44444444-4444-4444-8444-444444444411',
    'SPB1600',
    'Gates SPB1600 Narrow Wedge V-Belt',
    'Gates',
    'Belts',
    'SPB wedge profile 16.3x13mm, 1600mm pitch length for high-torque pulley drives',
    'Power Press Flywheel, Crusher Drive, Heavy Compressor',
    'Fenner SPB1600, Optibelt SPB1600, Pix SPB1600',
    0.42
  ),
  (
    '44444444-4444-4444-8444-444444444412',
    'HTD-800-8M-30',
    'Optibelt HTD 800-8M-30 Timing Belt',
    'Optibelt',
    'Belts',
    '800mm pitch length, 8mm pitch, 100 teeth, 30mm width neoprene synchronous timing belt',
    'CNC Spindle Drive, Servo Axis, Rotary Indexer',
    'Gates 800-8M-30, Fenner 800-8M-30, Megadyne 800-8M-30',
    0.28
  ),
  (
    '44444444-4444-4444-8444-444444444413',
    'E3Z-D61',
    'Omron E3Z-D61 Photoelectric Sensor',
    'Omron',
    'Sensors',
    'Diffuse-reflective compact photoelectric sensor, 100mm range, 12-24V DC NPN',
    'Carton Conveyor, Bottle Counter, Chute Jam Detector',
    'Autonics BJ100-DDT, Sick WT4-2N132',
    0.07
  ),
  (
    '44444444-4444-4444-8444-444444444414',
    'XS1M18PA370',
    'Telemecanique XS1M18PA370 M18 Sensor',
    'Schneider',
    'Sensors',
    'M18 cylindrical flush inductive sensor, 5mm range, 12-24V DC PNP',
    'Hydraulic Press Stroke Limit, Automated Welding Jig',
    'Omron E2E-X5ME1, IFM IG5554',
    0.12
  ),
  (
    '44444444-4444-4444-8444-444444444415',
    '4V210-08',
    'Janatics 4V210-08 Pneumatic Solenoid Valve',
    'Janatics',
    'Valves',
    '5/2-way single solenoid pneumatic valve, 1/4 inch BSP port, 24V DC coil',
    'Pneumatic Clamping Cylinder, Air Ejector, Spot Welder',
    'Festo MFH-5-1/4, Airtac 4V210-08, SMC SY5120',
    0.32
  ),
  (
    '44444444-4444-4444-8444-444444444416',
    'BV-25-SS316',
    'L&T 1-Inch SS316 2-Piece Ball Valve',
    'L&T Valves',
    'Valves',
    '25mm (1 inch) screwed BSP full-bore SS316 industrial ball valve with PTFE seat',
    'Coolant Manifold, Chemical Dosing Line, Process Piping',
    'Audco 1" Ball Valve, Leader 25mm SS Ball Valve',
    0.95
  ),
  (
    '44444444-4444-4444-8444-444444444417',
    'NRV-12-HYD',
    'Polyhydron 1/2" Inline Hydraulic Check Valve',
    'Polyhydron',
    'Valves',
    '1/2 inch BSP inline non-return valve, 315 bar max pressure, 0.5 bar cracking',
    'Hydraulic Power Pack Return Line, Press Manifold',
    'Yuken CIT-04, Rexroth S15A1',
    0.55
  ),
  (
    '44444444-4444-4444-8444-444444444418',
    'TC-35-55-10',
    'SKF CR 35x55x10 Double Lip Oil Seal',
    'SKF',
    'Hydraulics',
    '35mm shaft, 55mm OD, 10mm width NBR nitrile rotary shaft oil seal with garter spring',
    'Hydraulic Pump Shaft, Worm Gearbox Input Seal',
    'NOK TC 35-55-10, Corteco 35x55x10, Fenner OS355510',
    0.05
  ),
  (
    '44444444-4444-4444-8444-444444444419',
    'R2AT-08-1500',
    'Parker R2AT 1/2" Hydraulic Hose Assembly',
    'Parker',
    'Hydraulics',
    '1/2 inch double-wire braided SAE 100R2AT hydraulic hose, 1.5m length, 1/2 BSP female swivel ends',
    'Baling Press Cylinder, Excavator Boom, Mould Clamp',
    'Gates M2T 1/2", Polyhose R2AT-08 1500mm',
    1.45
  ),
  (
    '44444444-4444-4444-8444-444444444420',
    'UN-40-50-6',
    'Hallite UN 40x50x6 Hydraulic U-Cup Seal',
    'Hallite',
    'Hydraulics',
    '40mm ID, 50mm OD, 6mm height polyurethane hydraulic piston/rod U-cup seal',
    'Hydraulic Press Cylinder, Lift Table Ram',
    'NOK UN 40x50x6, Trelleborg U-Cup 40x50',
    0.04
  ),
  (
    '44444444-4444-4444-8444-444444444421',
    'ABB-2HP-1440',
    'ABB 2HP 3-Phase Foot-Mounted Motor',
    'ABB',
    'Motors',
    '2HP (1.5 kW), 1440 RPM, 415V IE2 efficiency 90L frame induction motor',
    'Conveyor Gearmotor, Coolant Recirculation Pump',
    'Crompton 2HP 4P, Siemens 1LE7 1.5kW',
    19.50
  ),
  (
    '44444444-4444-4444-8444-444444444422',
    'VFD-EL-2P2KW',
    'Delta VFD-EL 3HP Variable Frequency Drive',
    'Delta',
    'Motors',
    '2.2 kW (3HP) 415V 3-phase AC micro drive with built-in keypad and RS-485 Modbus',
    'Conveyor Speed Control, Lathe Spindle Inverter, Mixer',
    'Schneider ATV310HU22N4E, Yaskawa V1000 2.2kW',
    2.10
  ),
  (
    '44444444-4444-4444-8444-444444444423',
    'M12X50-SS304-25',
    'Unbrako M12x50 SS304 Hex Bolt & Nut Pack (25 pcs)',
    'Unbrako',
    'Fasteners',
    '25 pieces M12 x 50mm A2-70 stainless steel hex head bolts with matching nyloc nuts',
    'Motor Baseplate Mounting, Flange Joint, Machine Guard',
    'TVS M12x50 SS304, APL M12x50 Hex Set',
    1.65
  ),
  (
    '44444444-4444-4444-8444-444444444424',
    'M10X35-12.9-20',
    'Unbrako M10x35 Allen Socket Cap Screw Pack (20 pcs)',
    'Unbrako',
    'Fasteners',
    '20 pieces M10 x 35mm DIN 912 grade 12.9 high-tensile black alloy socket head cap screws',
    'Die Clamp, CNC Toolpost, Coupling Hub',
    'TVS M10x35 12.9 SHCS, Sundram Fasteners M10x35',
    0.70
  ),
  (
    '44444444-4444-4444-8444-444444444425',
    'LC1D18M7',
    'Schneider LC1D18M7 TeSys D Power Contactor',
    'Schneider',
    'Electricals',
    '18A AC-3 3-pole power contactor, 220V AC coil, 1NO+1NC auxiliary contacts',
    'DOL Motor Starter, Heater Panel, Compressor Starter',
    'L&T MNX-18 220V, Siemens 3RT2025-1AN20',
    0.34
  ),
  (
    '44444444-4444-4444-8444-444444444426',
    'MNX-R-12',
    'L&T MNX Thermal Overload Relay (9-15A)',
    'L&T Switchgear',
    'Electricals',
    '9 to 15A adjustable bimetallic thermal overload relay with phase-failure protection',
    '5HP Motor Starter Panel, Pump Control Box',
    'Schneider LRD16, Siemens 3RU2126-4AB0',
    0.19
  ),
  (
    '44444444-4444-4444-8444-444444444427',
    '5SL63327RC',
    'Siemens 32A 3-Pole C-Curve MCB',
    'Siemens',
    'Electricals',
    '32 Amp 3-pole 415V AC C-curve miniature circuit breaker, 7.5kA breaking capacity',
    'Machine Main Isolator, CNC Feeder Panel',
    'Schneider A9N18367, Havells DHMGCTPF032',
    0.36
  ),
  (
    '44444444-4444-4444-8444-444444444428',
    'PUN-8X1.25-BL',
    'Festo PUN-8x1.25 Pneumatic PU Tube (25m Roll)',
    'Festo',
    'Other',
    '8mm OD x 5.7mm ID blue polyurethane flexible pneumatic air tubing, 25 meter coil',
    'Pneumatic Actuator Line, Air Blow Gun, CNC Chuck Air',
    'Janatics PU08055, SMC TU0805B-20',
    0.85
  )
ON CONFLICT (id) DO NOTHING;

-- 7. Seed 32 Inventory Rows
-- 28 rows owned by the 3 verified dealers (visible publicly per Rule 1)
-- 4 rows owned by pending dealer 33333333-...04 (hidden publicly per Rule 1)
INSERT INTO public.inventory (
  id, dealer_id, part_id, quantity, minimum_quantity, condition, price, stock_status, last_verified_at, reserved_quantity
)
VALUES
  -- Mahalaxmi Bearing & Mill Store (dealer, verified)
  ('55555555-5555-4555-8555-555555555501', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444401', 24, 4, 'new_oem', 340.00, 'in_stock', now() - interval '2 hours', 0),
  ('55555555-5555-4555-8555-555555555502', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444402', 8, 2, 'new_oem', 1450.00, 'in_stock', now() - interval '4 hours', 0),
  ('55555555-5555-4555-8555-555555555503', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444403', 14, 3, 'new_oem', 420.00, 'in_stock', now() - interval '6 hours', 0),
  ('55555555-5555-4555-8555-555555555504', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444406', 18, 4, 'new_oem', 290.00, 'in_stock', now() - interval '1 day', 0),
  ('55555555-5555-4555-8555-555555555505', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444407', 10, 2, 'new_oem', 680.00, 'in_stock', now() - interval '12 hours', 0),
  ('55555555-5555-4555-8555-555555555506', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444408', 9, 2, 'new_oem', 840.00, 'in_stock', now() - interval '18 hours', 0),
  ('55555555-5555-4555-8555-555555555507', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444409', 12, 3, 'new_aftermarket', 510.00, 'in_stock', now() - interval '5 days', 0),
  ('55555555-5555-4555-8555-555555555508', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444410', 20, 4, 'new_oem', 210.00, 'in_stock', now() - interval '8 hours', 0),
  ('55555555-5555-4555-8555-555555555509', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444411', 6, 2, 'new_oem', 960.00, 'in_stock', now() - interval '3 days', 0),
  ('55555555-5555-4555-8555-555555555510', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444412', 3, 2, 'new_oem', 1180.00, 'in_stock', now() - interval '20 hours', 0),
  ('55555555-5555-4555-8555-555555555511', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444418', 16, 4, 'new_oem', 260.00, 'in_stock', now() - interval '10 hours', 0),
  ('55555555-5555-4555-8555-555555555512', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444423', 15, 3, 'new_oem', 640.00, 'in_stock', now() - interval '2 days', 0),
  ('55555555-5555-4555-8555-555555555513', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444424', 2, 2, 'new_oem', 490.00, 'low_stock', now() - interval '19 days', 0),

  -- Shree Ganesh Motor Rewinding & Spares (workshop, verified)
  ('55555555-5555-4555-8555-555555555514', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444405', 2, 1, 'refurbished', 12500.00, 'in_stock', now() - interval '3 hours', 0),
  ('55555555-5555-4555-8555-555555555515', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444401', 10, 2, 'new_aftermarket', 295.00, 'in_stock', now() - interval '5 hours', 0),
  ('55555555-5555-4555-8555-555555555516', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444404', 2, 1, 'refurbished', 4800.00, 'in_stock', now() - interval '7 hours', 0),
  ('55555555-5555-4555-8555-555555555517', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444413', 4, 1, 'new_oem', 1850.00, 'in_stock', now() - interval '1 day', 0),
  ('55555555-5555-4555-8555-555555555518', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444421', 3, 1, 'refurbished', 6900.00, 'in_stock', now() - interval '9 hours', 0),
  ('55555555-5555-4555-8555-555555555519', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444422', 2, 1, 'new_oem', 8950.00, 'in_stock', now() - interval '14 hours', 0),
  ('55555555-5555-4555-8555-555555555520', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444425', 11, 2, 'new_oem', 1320.00, 'in_stock', now() - interval '4 hours', 0),
  ('55555555-5555-4555-8555-555555555521', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444426', 7, 2, 'new_oem', 1150.00, 'in_stock', now() - interval '6 days', 0),
  ('55555555-5555-4555-8555-555555555522', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444427', 9, 2, 'new_oem', 980.00, 'in_stock', now() - interval '16 hours', 0),

  -- Vidarbha Precision Surplus Store (factory_surplus, verified)
  ('55555555-5555-4555-8555-555555555523', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444402', 5, 1, 'surplus_unused', 1290.00, 'in_stock', now() - interval '3 hours', 0),
  ('55555555-5555-4555-8555-555555555524', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444414', 4, 1, 'surplus_unused', 1620.00, 'in_stock', now() - interval '1 day', 0),
  ('55555555-5555-4555-8555-555555555525', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444415', 6, 1, 'surplus_unused', 890.00, 'in_stock', now() - interval '11 hours', 0),
  ('55555555-5555-4555-8555-555555555526', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444416', 3, 1, 'surplus_unused', 1480.00, 'in_stock', now() - interval '4 days', 0),
  ('55555555-5555-4555-8555-555555555527', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444417', 4, 1, 'surplus_unused', 1120.00, 'in_stock', now() - interval '17 days', 0),
  ('55555555-5555-4555-8555-555555555528', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444428', 5, 1, 'surplus_unused', 1350.00, 'in_stock', now() - interval '8 hours', 0),

  -- Central India Hydraulics & Pneumatics (dealer, PENDING — must be excluded by RLS Rule 1)
  ('55555555-5555-4555-8555-555555555529', '33333333-3333-4333-8333-333333333304', '44444444-4444-4444-8444-444444444404', 4, 1, 'new_oem', 4650.00, 'in_stock', now() - interval '1 hour', 0),
  ('55555555-5555-4555-8555-555555555530', '33333333-3333-4333-8333-333333333304', '44444444-4444-4444-8444-444444444415', 12, 2, 'new_oem', 860.00, 'in_stock', now() - interval '1 hour', 0),
  ('55555555-5555-4555-8555-555555555531', '33333333-3333-4333-8333-333333333304', '44444444-4444-4444-8444-444444444419', 7, 2, 'new_oem', 1240.00, 'in_stock', now() - interval '2 hours', 0),
  ('55555555-5555-4555-8555-555555555532', '33333333-3333-4333-8333-333333333304', '44444444-4444-4444-8444-444444444420', 25, 5, 'new_oem', 195.00, 'in_stock', now() - interval '2 hours', 0)
ON CONFLICT (id) DO NOTHING;
