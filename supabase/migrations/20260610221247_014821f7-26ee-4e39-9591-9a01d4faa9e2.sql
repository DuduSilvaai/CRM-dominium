
-- =====================================================
-- REDISTRIBUIÇÃO DE LEADS (v2)
-- =====================================================

-- 1) RULES
CREATE TABLE public.redistribution_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  scope text NOT NULL CHECK (scope IN ('tenant','pipeline')),
  pipeline_id uuid REFERENCES public.pipelines(id) ON DELETE CASCADE,
  dias_inativo integer NOT NULL DEFAULT 15 CHECK (dias_inativo >= 1 AND dias_inativo <= 365),
  lote_tamanho integer NOT NULL DEFAULT 10 CHECK (lote_tamanho >= 1 AND lote_tamanho <= 500),
  lote_intervalo_min integer NOT NULL DEFAULT 5 CHECK (lote_intervalo_min >= 1 AND lote_intervalo_min <= 1440),
  janela_inicio time NOT NULL DEFAULT '09:00',
  janela_fim time NOT NULL DEFAULT '18:00',
  dias_semana smallint[] NOT NULL DEFAULT ARRAY[1,2,3,4,5]::smallint[],
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  max_por_corretor_por_dia integer,
  next_recipient_index integer NOT NULL DEFAULT 0,
  last_run_at timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (scope = 'tenant' AND pipeline_id IS NULL) OR
    (scope = 'pipeline' AND pipeline_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX redistribution_rules_one_tenant_scope
  ON public.redistribution_rules (tenant_id) WHERE scope = 'tenant';
CREATE UNIQUE INDEX redistribution_rules_one_per_pipeline
  ON public.redistribution_rules (tenant_id, pipeline_id) WHERE scope = 'pipeline';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.redistribution_rules TO authenticated;
GRANT ALL ON public.redistribution_rules TO service_role;
ALTER TABLE public.redistribution_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access" ON public.redistribution_rules
  USING (public.is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager view" ON public.redistribution_rules
  FOR SELECT TO authenticated
  USING (public.is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager manage" ON public.redistribution_rules
  FOR ALL TO authenticated
  USING (public.is_tenant_admin_or_manager(auth.uid(), tenant_id))
  WITH CHECK (public.is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE TRIGGER redistribution_rules_set_updated
  BEFORE UPDATE ON public.redistribution_rules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2) RECIPIENTS
CREATE TABLE public.redistribution_rule_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id uuid NOT NULL REFERENCES public.redistribution_rules(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (rule_id, user_id)
);

CREATE INDEX redistribution_recipients_rule ON public.redistribution_rule_recipients (rule_id, ordem);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.redistribution_rule_recipients TO authenticated;
GRANT ALL ON public.redistribution_rule_recipients TO service_role;
ALTER TABLE public.redistribution_rule_recipients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access" ON public.redistribution_rule_recipients
  USING (public.is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager manage recipients" ON public.redistribution_rule_recipients
  FOR ALL TO authenticated
  USING (public.is_tenant_admin_or_manager(auth.uid(), tenant_id))
  WITH CHECK (public.is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- 3) QUEUE
CREATE TABLE public.redistribution_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  rule_id uuid NOT NULL REFERENCES public.redistribution_rules(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  previous_assigned_to uuid,
  assigned_to uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','assigned','skipped','error')),
  error_message text,
  enqueued_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (rule_id, lead_id, status) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE INDEX redistribution_queue_rule_status ON public.redistribution_queue (rule_id, status, enqueued_at);
CREATE INDEX redistribution_queue_tenant ON public.redistribution_queue (tenant_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.redistribution_queue TO authenticated;
GRANT ALL ON public.redistribution_queue TO service_role;
ALTER TABLE public.redistribution_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access" ON public.redistribution_queue
  USING (public.is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager view queue" ON public.redistribution_queue
  FOR SELECT TO authenticated
  USING (public.is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- 4) LOG
CREATE TABLE public.redistribution_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  rule_id uuid REFERENCES public.redistribution_rules(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  de_corretor uuid,
  para_corretor uuid,
  motivo text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX redistribution_log_tenant_date ON public.redistribution_log (tenant_id, criado_em DESC);
CREATE INDEX redistribution_log_rule ON public.redistribution_log (rule_id, criado_em DESC);

GRANT SELECT, INSERT ON public.redistribution_log TO authenticated;
GRANT ALL ON public.redistribution_log TO service_role;
ALTER TABLE public.redistribution_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access" ON public.redistribution_log
  USING (public.is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager view log" ON public.redistribution_log
  FOR SELECT TO authenticated
  USING (public.is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- 5) RPC run_redistribution
CREATE OR REPLACE FUNCTION public.run_redistribution(p_tenant_id uuid, p_rule_id uuid DEFAULT NULL)
RETURNS TABLE(rule_id uuid, enqueued integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  v_count integer;
BEGIN
  FOR r IN
    SELECT * FROM public.redistribution_rules
    WHERE tenant_id = p_tenant_id
      AND ativo = true
      AND (p_rule_id IS NULL OR id = p_rule_id)
  LOOP
    WITH eligible AS (
      SELECT l.id, l.assigned_to
      FROM public.leads l
      WHERE l.tenant_id = p_tenant_id
        AND l.status = 'active'
        AND l.assigned_to IS NOT NULL
        AND l.updated_at < (now() - (r.dias_inativo || ' days')::interval)
        AND (r.scope = 'tenant' OR l.pipeline_id = r.pipeline_id)
        AND NOT EXISTS (
          SELECT 1 FROM public.redistribution_queue q
          WHERE q.rule_id = r.id AND q.lead_id = l.id AND q.status = 'pending'
        )
    ),
    ins AS (
      INSERT INTO public.redistribution_queue (tenant_id, rule_id, lead_id, previous_assigned_to, status)
      SELECT p_tenant_id, r.id, e.id, e.assigned_to, 'pending' FROM eligible e
      RETURNING 1
    )
    SELECT COUNT(*)::int INTO v_count FROM ins;

    rule_id := r.id;
    enqueued := COALESCE(v_count, 0);
    RETURN NEXT;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.run_redistribution(uuid, uuid) TO authenticated, service_role;
