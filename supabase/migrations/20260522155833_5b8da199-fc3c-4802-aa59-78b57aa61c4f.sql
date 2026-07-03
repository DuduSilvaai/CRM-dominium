
CREATE TABLE public.lead_import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  created_by uuid,
  file_name text,
  total_rows integer NOT NULL DEFAULT 0,
  success_count integer NOT NULL DEFAULT 0,
  duplicates_count integer NOT NULL DEFAULT 0,
  invalid_count integer NOT NULL DEFAULT 0,
  errors_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'processing',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lead_import_batches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access lead_import_batches"
  ON public.lead_import_batches FOR ALL
  USING (is_platform_admin(auth.uid()));

CREATE POLICY "Tenant members can view import batches"
  ON public.lead_import_batches FOR SELECT
  USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can create import batches"
  ON public.lead_import_batches FOR INSERT
  WITH CHECK (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can update own import batches"
  ON public.lead_import_batches FOR UPDATE
  USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admin/manager can delete import batches"
  ON public.lead_import_batches FOR DELETE
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE INDEX idx_lead_import_batches_tenant_created
  ON public.lead_import_batches(tenant_id, created_at DESC);

ALTER TABLE public.leads
  ADD COLUMN import_batch_id uuid REFERENCES public.lead_import_batches(id) ON DELETE CASCADE;

CREATE INDEX idx_leads_import_batch ON public.leads(import_batch_id) WHERE import_batch_id IS NOT NULL;
