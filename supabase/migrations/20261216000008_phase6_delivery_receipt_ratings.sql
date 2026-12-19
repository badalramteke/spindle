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
