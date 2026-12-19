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
