
ALTER TABLE public.lead_import_batches
  ADD COLUMN IF NOT EXISTS processed_count integer NOT NULL DEFAULT 0;

INSERT INTO storage.buckets (id, name, public)
VALUES ('lead-imports', 'lead-imports', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Tenant admins/managers can read lead-imports" ON storage.objects;
CREATE POLICY "Tenant admins/managers can read lead-imports"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'lead-imports'
  AND public.is_tenant_admin_or_manager(auth.uid(), ((storage.foldername(name))[1])::uuid)
);

DROP POLICY IF EXISTS "Tenant admins/managers can upload lead-imports" ON storage.objects;
CREATE POLICY "Tenant admins/managers can upload lead-imports"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'lead-imports'
  AND public.is_tenant_admin_or_manager(auth.uid(), ((storage.foldername(name))[1])::uuid)
);

DROP POLICY IF EXISTS "Tenant admins/managers can delete lead-imports" ON storage.objects;
CREATE POLICY "Tenant admins/managers can delete lead-imports"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'lead-imports'
  AND public.is_tenant_admin_or_manager(auth.uid(), ((storage.foldername(name))[1])::uuid)
);
