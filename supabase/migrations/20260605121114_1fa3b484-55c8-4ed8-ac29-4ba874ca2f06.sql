
-- Tipos de ação customizáveis por tenant
CREATE TABLE public.lead_action_types (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  icon text NOT NULL DEFAULT 'Calendar',
  color text NOT NULL DEFAULT '#3b82f6',
  order_index integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_action_types TO authenticated;
GRANT ALL ON public.lead_action_types TO service_role;

ALTER TABLE public.lead_action_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access lead_action_types"
  ON public.lead_action_types FOR ALL
  USING (is_platform_admin(auth.uid()));

CREATE POLICY "Tenant members can view lead_action_types"
  ON public.lead_action_types FOR SELECT
  USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admins can insert lead_action_types"
  ON public.lead_action_types FOR INSERT
  WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE POLICY "Tenant admins can update lead_action_types"
  ON public.lead_action_types FOR UPDATE
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE POLICY "Tenant admins can delete lead_action_types"
  ON public.lead_action_types FOR DELETE
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE INDEX idx_lead_action_types_tenant ON public.lead_action_types(tenant_id, order_index);

CREATE TRIGGER update_lead_action_types_updated_at
  BEFORE UPDATE ON public.lead_action_types
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed default types for existing tenants
INSERT INTO public.lead_action_types (tenant_id, name, icon, color, order_index)
SELECT t.id, x.name, x.icon, x.color, x.idx
FROM public.tenants t
CROSS JOIN (VALUES
  ('Visita',     'MapPin',         '#3b82f6', 0),
  ('Ligação',    'Phone',          '#10b981', 1),
  ('Mensagem',   'MessageSquare',  '#22c55e', 2),
  ('E-mail',     'Mail',           '#f59e0b', 3),
  ('Reunião',    'Users',          '#8b5cf6', 4),
  ('Outro',      'Calendar',       '#6b7280', 5)
) AS x(name, icon, color, idx);

-- Ações agendadas
CREATE TABLE public.lead_actions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id uuid NOT NULL,
  lead_id uuid NOT NULL,
  action_type_id uuid,
  title text NOT NULL,
  description text,
  scheduled_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 30,
  status text NOT NULL DEFAULT 'pendente',
  completed_at timestamptz,
  assigned_to uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_actions TO authenticated;
GRANT ALL ON public.lead_actions TO service_role;

ALTER TABLE public.lead_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access lead_actions"
  ON public.lead_actions FOR ALL
  USING (is_platform_admin(auth.uid()));

CREATE POLICY "Tenant members can view lead_actions"
  ON public.lead_actions FOR SELECT
  USING (
    tenant_id = ANY (get_user_tenant_ids(auth.uid()))
    AND (
      is_tenant_admin_or_manager(auth.uid(), tenant_id)
      OR assigned_to = auth.uid()
      OR assigned_to IS NULL
      OR EXISTS (
        SELECT 1 FROM public.leads l
        WHERE l.id = lead_actions.lead_id
          AND (l.assigned_to = auth.uid() OR l.assigned_to IS NULL)
      )
    )
  );

CREATE POLICY "Tenant members can create lead_actions"
  ON public.lead_actions FOR INSERT
  WITH CHECK (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can update lead_actions"
  ON public.lead_actions FOR UPDATE
  USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admin/manager can delete lead_actions"
  ON public.lead_actions FOR DELETE
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE INDEX idx_lead_actions_tenant_scheduled ON public.lead_actions(tenant_id, scheduled_at);
CREATE INDEX idx_lead_actions_lead ON public.lead_actions(lead_id);
CREATE INDEX idx_lead_actions_assigned ON public.lead_actions(assigned_to, scheduled_at);

CREATE TRIGGER update_lead_actions_updated_at
  BEFORE UPDATE ON public.lead_actions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
