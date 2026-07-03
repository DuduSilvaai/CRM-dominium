CREATE INDEX IF NOT EXISTS idx_leads_tenant_stage_status
  ON public.leads (tenant_id, stage, status);

CREATE INDEX IF NOT EXISTS idx_leads_tenant_assigned_status
  ON public.leads (tenant_id, assigned_to, status);

CREATE INDEX IF NOT EXISTS idx_leads_tenant_updated_at
  ON public.leads (tenant_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_leads_tenant_created_at
  ON public.leads (tenant_id, created_at DESC);