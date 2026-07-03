
-- Create tenant-backups storage bucket (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('tenant-backups', 'tenant-backups', false)
ON CONFLICT (id) DO NOTHING;

-- RLS: Only platform admin can read
CREATE POLICY "Platform admin can read tenant-backups"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'tenant-backups' AND public.is_platform_admin(auth.uid()));

-- RLS: Only platform admin can insert
CREATE POLICY "Platform admin can insert tenant-backups"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'tenant-backups' AND public.is_platform_admin(auth.uid()));

-- RLS: Only platform admin can delete
CREATE POLICY "Platform admin can delete tenant-backups"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'tenant-backups' AND public.is_platform_admin(auth.uid()));

-- Allow platform admin to delete tenants
CREATE POLICY "Platform admin can delete tenants"
ON public.tenants FOR DELETE
TO authenticated
USING (public.is_platform_admin(auth.uid()));
