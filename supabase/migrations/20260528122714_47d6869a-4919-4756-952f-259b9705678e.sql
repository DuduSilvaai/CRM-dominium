
-- 1. user_roles: explicit INSERT/UPDATE/DELETE policies with WITH CHECK requiring admin
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;

CREATE POLICY "Admins can insert roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update roles"
ON public.user_roles FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete roles"
ON public.user_roles FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- 2. webhook_logs: remove always-true insert policy. Service role bypasses RLS.
DROP POLICY IF EXISTS "System can insert webhook_logs" ON public.webhook_logs;

-- 3. formulario-docs upload: scope to formularios of user's tenant
DROP POLICY IF EXISTS "Authenticated can upload formulario docs" ON storage.objects;

CREATE POLICY "Tenant members can upload formulario docs"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'formulario-docs'
  AND EXISTS (
    SELECT 1 FROM public.formularios f
    WHERE f.id::text = (storage.foldername(name))[1]
      AND f.tenant_id = ANY (get_user_tenant_ids(auth.uid()))
  )
);

-- 4. Profiles anon access: drop broad anon policy; expose only safe fields via a view
DROP POLICY IF EXISTS "Anon can view agent profiles" ON public.profiles;

CREATE OR REPLACE VIEW public.public_agent_profiles
WITH (security_invoker = off) AS
SELECT p.id, p.full_name, p.avatar_url, p.phone
FROM public.profiles p
WHERE p.id IN (
  SELECT e.responsible_agent
  FROM public.empreendimentos e
  WHERE e.responsible_agent IS NOT NULL
    AND e.status = 'disponivel'
);

GRANT SELECT ON public.public_agent_profiles TO anon, authenticated;
