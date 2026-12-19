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
