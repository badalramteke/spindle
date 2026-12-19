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
