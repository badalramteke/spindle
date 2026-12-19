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
