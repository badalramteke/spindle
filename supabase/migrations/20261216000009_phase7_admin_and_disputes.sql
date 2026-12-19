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
