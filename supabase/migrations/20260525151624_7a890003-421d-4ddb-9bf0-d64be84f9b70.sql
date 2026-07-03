
DROP POLICY IF EXISTS "Tenant admins/managers can upload lead-imports" ON storage.objects;
DROP POLICY IF EXISTS "Tenant admins/managers can read lead-imports" ON storage.objects;
DROP POLICY IF EXISTS "Tenant admins/managers can delete lead-imports" ON storage.objects;

CREATE POLICY "Tenant members can upload lead-imports"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'lead-imports'
    AND ((storage.foldername(name))[1])::uuid = ANY (public.get_user_tenant_ids(auth.uid()))
  );

CREATE POLICY "Tenant members can read lead-imports"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'lead-imports'
    AND ((storage.foldername(name))[1])::uuid = ANY (public.get_user_tenant_ids(auth.uid()))
  );

CREATE POLICY "Tenant members can delete lead-imports"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'lead-imports'
    AND ((storage.foldername(name))[1])::uuid = ANY (public.get_user_tenant_ids(auth.uid()))
  );
