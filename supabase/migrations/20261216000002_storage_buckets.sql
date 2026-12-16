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
