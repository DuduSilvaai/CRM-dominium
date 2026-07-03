
-- Tabela de regras de auto-tag por etapa
CREATE TABLE public.stage_tag_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  pipeline_id uuid NOT NULL REFERENCES public.pipelines(id) ON DELETE CASCADE,
  stage_id uuid NOT NULL REFERENCES public.pipeline_stages(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.lead_tags(id) ON DELETE CASCADE,
  action text NOT NULL DEFAULT 'add' CHECK (action IN ('add','remove')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (stage_id, tag_id, action)
);

CREATE INDEX idx_stage_tag_rules_tenant ON public.stage_tag_rules(tenant_id);
CREATE INDEX idx_stage_tag_rules_stage ON public.stage_tag_rules(stage_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.stage_tag_rules TO authenticated;
GRANT ALL ON public.stage_tag_rules TO service_role;

ALTER TABLE public.stage_tag_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view stage tag rules"
ON public.stage_tag_rules FOR SELECT TO authenticated
USING (user_belongs_to_tenant(auth.uid(), tenant_id) OR is_platform_admin(auth.uid()));

CREATE POLICY "Admins/managers can insert stage tag rules"
ON public.stage_tag_rules FOR INSERT TO authenticated
WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid()));

CREATE POLICY "Admins/managers can update stage tag rules"
ON public.stage_tag_rules FOR UPDATE TO authenticated
USING (is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid()))
WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid()));

CREATE POLICY "Admins/managers can delete stage tag rules"
ON public.stage_tag_rules FOR DELETE TO authenticated
USING (is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid()));

CREATE TRIGGER update_stage_tag_rules_updated_at
BEFORE UPDATE ON public.stage_tag_rules
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Função que aplica as regras
CREATE OR REPLACE FUNCTION public.apply_stage_tag_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  IF NEW.stage_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.stage_id IS NOT DISTINCT FROM OLD.stage_id THEN
    RETURN NEW;
  END IF;

  FOR r IN
    SELECT tag_id, action FROM public.stage_tag_rules
    WHERE stage_id = NEW.stage_id AND tenant_id = NEW.tenant_id
  LOOP
    IF r.action = 'add' THEN
      INSERT INTO public.lead_tag_assignments (lead_id, tag_id, tenant_id, created_by)
      VALUES (NEW.id, r.tag_id, NEW.tenant_id, NULL)
      ON CONFLICT DO NOTHING;
    ELSIF r.action = 'remove' THEN
      DELETE FROM public.lead_tag_assignments
      WHERE lead_id = NEW.id AND tag_id = r.tag_id;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_apply_stage_tag_rules_insert
AFTER INSERT ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.apply_stage_tag_rules();

CREATE TRIGGER trg_apply_stage_tag_rules_update
AFTER UPDATE OF stage_id ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.apply_stage_tag_rules();
