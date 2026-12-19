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
