DROP POLICY "Tenant members can view leads" ON public.leads;

CREATE POLICY "Tenant members can view leads"
ON public.leads FOR SELECT TO authenticated
USING (
  tenant_id = ANY (get_user_tenant_ids(auth.uid()))
  AND (
    is_tenant_admin_or_manager(auth.uid(), tenant_id)
    OR assigned_to = auth.uid()
    OR assigned_to IS NULL
  )
);