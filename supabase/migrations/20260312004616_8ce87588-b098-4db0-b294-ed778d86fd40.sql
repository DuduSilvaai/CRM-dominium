
CREATE TABLE public.formulario_etapas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text,
  color text NOT NULL DEFAULT '#3b82f6',
  order_index integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.formulario_etapas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant members can view formulario_etapas" ON public.formulario_etapas FOR SELECT USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));
CREATE POLICY "Tenant admins can create formulario_etapas" ON public.formulario_etapas FOR INSERT WITH CHECK (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can update formulario_etapas" ON public.formulario_etapas FOR UPDATE USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can delete formulario_etapas" ON public.formulario_etapas FOR DELETE USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Platform admin full access formulario_etapas" ON public.formulario_etapas FOR ALL USING (is_platform_admin(auth.uid()));

INSERT INTO public.formulario_etapas (tenant_id, name, slug, color, order_index)
SELECT t.id, s.name, s.slug, s.color, s.order_index
FROM tenants t
CROSS JOIN (VALUES 
  ('Formulários', 'formularios', '#f59e0b', 1),
  ('Enviado', 'enviado', '#3b82f6', 2),
  ('Inconforme', 'inconforme', '#f97316', 3),
  ('Assinados', 'assinados', '#22c55e', 4)
) AS s(name, slug, color, order_index);
