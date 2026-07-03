
-- V1 FIX: Add performance indices on tenant_id for all major tables
CREATE INDEX IF NOT EXISTS idx_leads_tenant_id ON public.leads (tenant_id);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_phone ON public.leads (tenant_id, phone_normalized);
CREATE INDEX IF NOT EXISTS idx_empreendimentos_tenant_id ON public.empreendimentos (tenant_id);
CREATE INDEX IF NOT EXISTS idx_construtoras_tenant_id ON public.construtoras (tenant_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_tenant_id ON public.activity_log (tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversations_tenant_id ON public.conversations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_funil_etapas_tenant_id ON public.funil_etapas (tenant_id);
CREATE INDEX IF NOT EXISTS idx_formularios_tenant_id ON public.formularios (tenant_id);
CREATE INDEX IF NOT EXISTS idx_formulario_documentos_tenant_id ON public.formulario_documentos (tenant_id);
CREATE INDEX IF NOT EXISTS idx_corretor_metas_tenant_id ON public.corretor_metas (tenant_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_tenant_id ON public.api_keys (tenant_id);
CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_tenant_id ON public.webhook_endpoints (tenant_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_tenant_id ON public.webhook_logs (tenant_id);

-- V2 FIX: Replace overly permissive empreendimentos anon SELECT with tenant-filtered one
-- Drop the dangerous "Anon can view empreendimentos" policy that exposes ALL properties
DROP POLICY IF EXISTS "Anon can view empreendimentos" ON public.empreendimentos;

-- Create a safer anon policy: only show properties with status 'disponivel' and only non-sensitive fields
-- Since we can't limit columns via RLS, we at least limit to available properties
CREATE POLICY "Anon can view available empreendimentos"
  ON public.empreendimentos
  FOR SELECT
  TO anon
  USING (status = 'disponivel');

-- V3 FIX: Replace overly permissive profiles anon SELECT
DROP POLICY IF EXISTS "Anon can view profiles" ON public.profiles;

-- Anon should only see profiles that are responsible agents on available properties
CREATE POLICY "Anon can view agent profiles"
  ON public.profiles
  FOR SELECT
  TO anon
  USING (
    id IN (
      SELECT responsible_agent FROM public.empreendimentos 
      WHERE responsible_agent IS NOT NULL AND status = 'disponivel'
    )
  );
