
DROP POLICY IF EXISTS "Tenant members can upload lead-imports" ON storage.objects;
DROP POLICY IF EXISTS "Tenant members can read lead-imports" ON storage.objects;
DROP POLICY IF EXISTS "Tenant members can delete lead-imports" ON storage.objects;

CREATE POLICY "Lead-imports upload"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'lead-imports'
    AND (
      public.is_platform_admin(auth.uid())
      OR ((storage.foldername(name))[1])::uuid = ANY (public.get_user_tenant_ids(auth.uid()))
    )
  );

CREATE POLICY "Lead-imports read"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'lead-imports'
    AND (
      public.is_platform_admin(auth.uid())
      OR ((storage.foldername(name))[1])::uuid = ANY (public.get_user_tenant_ids(auth.uid()))
    )
  );

CREATE POLICY "Lead-imports delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'lead-imports'
    AND (
      public.is_platform_admin(auth.uid())
      OR ((storage.foldername(name))[1])::uuid = ANY (public.get_user_tenant_ids(auth.uid()))
    )
  );
