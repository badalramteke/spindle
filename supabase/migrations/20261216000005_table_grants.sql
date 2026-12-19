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
