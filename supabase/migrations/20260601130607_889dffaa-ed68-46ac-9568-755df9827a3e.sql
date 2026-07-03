-- Catalog of tags per tenant
CREATE TABLE public.lead_tags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#3b82f6',
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, name)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_tags TO authenticated;
GRANT ALL ON public.lead_tags TO service_role;

ALTER TABLE public.lead_tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access lead_tags"
ON public.lead_tags FOR ALL
USING (is_platform_admin(auth.uid()));

CREATE POLICY "Tenant members can view lead_tags"
ON public.lead_tags FOR SELECT
USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admin/manager can insert lead_tags"
ON public.lead_tags FOR INSERT
WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE POLICY "Tenant admin/manager can update lead_tags"
ON public.lead_tags FOR UPDATE
USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE POLICY "Tenant admin/manager can delete lead_tags"
ON public.lead_tags FOR DELETE
USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE TRIGGER update_lead_tags_updated_at
BEFORE UPDATE ON public.lead_tags
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Many-to-many assignments
CREATE TABLE public.lead_tag_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL,
  lead_id UUID NOT NULL,
  tag_id UUID NOT NULL REFERENCES public.lead_tags(id) ON DELETE CASCADE,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (lead_id, tag_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_tag_assignments TO authenticated;
GRANT ALL ON public.lead_tag_assignments TO service_role;

CREATE INDEX idx_lead_tag_assignments_lead_id ON public.lead_tag_assignments(lead_id);
CREATE INDEX idx_lead_tag_assignments_tag_id ON public.lead_tag_assignments(tag_id);
CREATE INDEX idx_lead_tag_assignments_tenant_id ON public.lead_tag_assignments(tenant_id);

ALTER TABLE public.lead_tag_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access lead_tag_assignments"
ON public.lead_tag_assignments FOR ALL
USING (is_platform_admin(auth.uid()));

CREATE POLICY "Tenant members can view lead_tag_assignments"
ON public.lead_tag_assignments FOR SELECT
USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can create lead_tag_assignments"
ON public.lead_tag_assignments FOR INSERT
WITH CHECK (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can delete lead_tag_assignments"
ON public.lead_tag_assignments FOR DELETE
USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));