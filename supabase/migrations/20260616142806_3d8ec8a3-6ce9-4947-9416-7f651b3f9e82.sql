
CREATE TABLE public.campos_personalizados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  chave text NOT NULL,
  rotulo text NOT NULL,
  tipo text NOT NULL DEFAULT 'texto' CHECK (tipo IN ('texto','textarea','numero','data','booleano','selecao')),
  opcoes jsonb,
  ordem int NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, chave)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.campos_personalizados TO authenticated;
GRANT ALL ON public.campos_personalizados TO service_role;

ALTER TABLE public.campos_personalizados ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant members manage campos_personalizados"
ON public.campos_personalizados
FOR ALL
TO authenticated
USING (tenant_id = ANY (public.get_user_tenant_ids(auth.uid())))
WITH CHECK (tenant_id = ANY (public.get_user_tenant_ids(auth.uid())));

CREATE TRIGGER update_campos_personalizados_updated_at
BEFORE UPDATE ON public.campos_personalizados
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


CREATE TABLE public.valores_campos_personalizados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  campo_chave text NOT NULL,
  valor text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lead_id, campo_chave)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.valores_campos_personalizados TO authenticated;
GRANT ALL ON public.valores_campos_personalizados TO service_role;

ALTER TABLE public.valores_campos_personalizados ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant members manage valores_campos_personalizados"
ON public.valores_campos_personalizados
FOR ALL
TO authenticated
USING (tenant_id = ANY (public.get_user_tenant_ids(auth.uid())))
WITH CHECK (tenant_id = ANY (public.get_user_tenant_ids(auth.uid())));

CREATE INDEX idx_valores_cp_lead ON public.valores_campos_personalizados(lead_id);
CREATE INDEX idx_valores_cp_tenant ON public.valores_campos_personalizados(tenant_id);
CREATE INDEX idx_campos_cp_tenant_ativo_ordem ON public.campos_personalizados(tenant_id, ativo, ordem);

CREATE TRIGGER update_valores_campos_personalizados_updated_at
BEFORE UPDATE ON public.valores_campos_personalizados
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
