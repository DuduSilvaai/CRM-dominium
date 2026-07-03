
-- Read: authenticated users may read objects whose first path segment is "tenant"
-- and second segment is a tenant_id they belong to.
CREATE POLICY "chat_media_read_tenant_members"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'chat-media'
  AND (storage.foldername(name))[1] = 'tenant'
  AND (
    ((storage.foldername(name))[2])::uuid = ANY (public.get_user_tenant_ids(auth.uid()))
    OR public.is_platform_admin(auth.uid())
  )
);
