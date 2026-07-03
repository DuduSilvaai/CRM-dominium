CREATE INDEX IF NOT EXISTS idx_leads_tenant_created_at ON public.leads (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_stage ON public.leads (tenant_id, stage);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_assigned_to ON public.leads (tenant_id, assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_status ON public.leads (tenant_id, status);

UPDATE public.plans SET max_leads = -1, max_properties = -1, max_users = -1, max_funnels = -1;