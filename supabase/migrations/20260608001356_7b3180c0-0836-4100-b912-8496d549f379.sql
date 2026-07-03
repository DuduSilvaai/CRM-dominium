
-- ============= pipelines =============
CREATE TABLE public.pipelines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_main boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX pipelines_one_main_per_tenant
  ON public.pipelines (tenant_id) WHERE is_main;
CREATE INDEX pipelines_tenant_idx ON public.pipelines(tenant_id, sort_order);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pipelines TO authenticated;
GRANT ALL ON public.pipelines TO service_role;
ALTER TABLE public.pipelines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant members can view pipelines"
  ON public.pipelines FOR SELECT TO authenticated
  USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));
CREATE POLICY "Tenant admin/manager can insert pipelines"
  ON public.pipelines FOR INSERT TO authenticated
  WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can update pipelines"
  ON public.pipelines FOR UPDATE TO authenticated
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can delete pipelines"
  ON public.pipelines FOR DELETE TO authenticated
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Platform admin full access pipelines"
  ON public.pipelines FOR ALL TO authenticated
  USING (is_platform_admin(auth.uid()));

CREATE TRIGGER update_pipelines_updated_at
  BEFORE UPDATE ON public.pipelines
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============= pipeline_stages =============
CREATE TABLE public.pipeline_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_id uuid NOT NULL REFERENCES public.pipelines(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#99ccff',
  sort_order integer NOT NULL DEFAULT 0,
  is_won boolean NOT NULL DEFAULT false,
  is_lost boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX pipeline_stages_pipeline_idx ON public.pipeline_stages(pipeline_id, sort_order);
CREATE INDEX pipeline_stages_tenant_idx ON public.pipeline_stages(tenant_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pipeline_stages TO authenticated;
GRANT ALL ON public.pipeline_stages TO service_role;
ALTER TABLE public.pipeline_stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant members can view pipeline_stages"
  ON public.pipeline_stages FOR SELECT TO authenticated
  USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));
CREATE POLICY "Tenant admin/manager can insert pipeline_stages"
  ON public.pipeline_stages FOR INSERT TO authenticated
  WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can update pipeline_stages"
  ON public.pipeline_stages FOR UPDATE TO authenticated
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can delete pipeline_stages"
  ON public.pipeline_stages FOR DELETE TO authenticated
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Platform admin full access pipeline_stages"
  ON public.pipeline_stages FOR ALL TO authenticated
  USING (is_platform_admin(auth.uid()));

-- ============= leads: add columns =============
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS pipeline_id uuid,
  ADD COLUMN IF NOT EXISTS stage_id uuid;

CREATE INDEX IF NOT EXISTS leads_pipeline_idx ON public.leads(pipeline_id);
CREATE INDEX IF NOT EXISTS leads_stage_idx ON public.leads(stage_id);

-- ============= data migration =============
-- 1) one "Principal" pipeline per tenant
INSERT INTO public.pipelines (tenant_id, name, sort_order, is_main)
SELECT t.id, 'Principal', 0, true
FROM public.tenants t
WHERE NOT EXISTS (SELECT 1 FROM public.pipelines p WHERE p.tenant_id = t.id);

-- 2) copy funil_etapas -> pipeline_stages
INSERT INTO public.pipeline_stages (pipeline_id, tenant_id, name, color, sort_order, is_won, is_lost)
SELECT
  p.id,
  fe.tenant_id,
  fe.name,
  COALESCE(fe.color, '#99ccff'),
  fe.order_index,
  CASE WHEN lower(coalesce(fe.slug, fe.name)) IN ('ganho','won','fechado','closed_won','venda') THEN true ELSE false END,
  CASE WHEN lower(coalesce(fe.slug, fe.name)) IN ('perdido','lost','closed_lost','perda') THEN true ELSE false END
FROM public.funil_etapas fe
JOIN public.pipelines p ON p.tenant_id = fe.tenant_id AND p.is_main
WHERE NOT EXISTS (
  SELECT 1 FROM public.pipeline_stages ps
  WHERE ps.pipeline_id = p.id AND ps.name = fe.name
);

-- 3) assign leads to main pipeline + matching stage
UPDATE public.leads l
SET pipeline_id = sub.pipeline_id,
    stage_id    = sub.stage_id
FROM (
  SELECT
    p.tenant_id,
    p.id AS pipeline_id,
    ps.id AS stage_id,
    ps.name AS stage_name
  FROM public.pipelines p
  JOIN public.pipeline_stages ps ON ps.pipeline_id = p.id
  WHERE p.is_main
) sub
WHERE l.tenant_id = sub.tenant_id
  AND l.pipeline_id IS NULL
  AND lower(sub.stage_name) = lower(coalesce(l.stage, ''));

-- 3b) leads que não casaram pelo nome: pelo menos setar pipeline_id
UPDATE public.leads l
SET pipeline_id = p.id
FROM public.pipelines p
WHERE p.tenant_id = l.tenant_id
  AND p.is_main
  AND l.pipeline_id IS NULL;
