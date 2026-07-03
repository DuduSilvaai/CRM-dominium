
-- ============================================
-- MULTI-TENANT SAAS MIGRATION
-- ============================================

-- 1. TRUNCATE ALL BUSINESS DATA (starting fresh)
TRUNCATE TABLE 
  webhook_logs, webhook_endpoints, api_keys, config_whatsapp, company_settings,
  corretor_metas, funil_etapas, formulario_documentos, formularios,
  activity_log, conversations, construtoras, empreendimentos, leads
CASCADE;

-- 2. CREATE TENANTS TABLE
CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  logo_url text,
  cnpj text,
  phone text,
  email text,
  website text,
  address text,
  city text,
  state text,
  plan text NOT NULL DEFAULT 'basic',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

-- 3. CREATE TENANT_MEMBERS TABLE
CREATE TABLE public.tenant_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL DEFAULT 'corretor',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, user_id)
);
ALTER TABLE public.tenant_members ENABLE ROW LEVEL SECURITY;

-- 4. CREATE PLANS TABLE
CREATE TABLE public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE,
  price_monthly numeric DEFAULT 0,
  price_yearly numeric DEFAULT 0,
  max_users integer DEFAULT 5,
  max_leads integer DEFAULT 100,
  max_properties integer DEFAULT 50,
  max_funnels integer DEFAULT 5,
  features jsonb DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;

-- Insert default plans
INSERT INTO public.plans (name, slug, price_monthly, price_yearly, max_users, max_leads, max_properties, max_funnels, features) VALUES
  ('Básico', 'basic', 99, 990, 3, 500, 50, 3, '{"api": false, "webhooks": false, "whatsapp": false}'),
  ('Pro', 'pro', 199, 1990, 10, 5000, 200, 10, '{"api": true, "webhooks": true, "whatsapp": true}'),
  ('Enterprise', 'enterprise', 499, 4990, -1, -1, -1, -1, '{"api": true, "webhooks": true, "whatsapp": true, "custom_domain": true}');

-- 5. SECURITY DEFINER FUNCTIONS FOR TENANT ISOLATION
CREATE OR REPLACE FUNCTION public.get_user_tenant_ids(_user_id uuid)
RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(array_agg(tenant_id), '{}')
  FROM public.tenant_members
  WHERE user_id = _user_id AND is_active = true
$$;

CREATE OR REPLACE FUNCTION public.user_belongs_to_tenant(_user_id uuid, _tenant_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tenant_members
    WHERE user_id = _user_id AND tenant_id = _tenant_id AND is_active = true
  )
$$;

CREATE OR REPLACE FUNCTION public.user_tenant_role(_user_id uuid, _tenant_id uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT role::text FROM public.tenant_members
  WHERE user_id = _user_id AND tenant_id = _tenant_id AND is_active = true
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin(_user_id uuid, _tenant_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tenant_members
    WHERE user_id = _user_id AND tenant_id = _tenant_id AND role = 'admin' AND is_active = true
  )
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin_or_manager(_user_id uuid, _tenant_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tenant_members
    WHERE user_id = _user_id AND tenant_id = _tenant_id AND role IN ('admin', 'gerente') AND is_active = true
  )
$$;

-- 6. ADD tenant_id TO ALL DATA TABLES
ALTER TABLE public.leads ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.empreendimentos ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.construtoras ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.conversations ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.activity_log ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.formularios ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.formulario_documentos ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.funil_etapas ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.corretor_metas ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.company_settings ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.config_whatsapp ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.api_keys ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.webhook_endpoints ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);
ALTER TABLE public.webhook_logs ADD COLUMN tenant_id uuid REFERENCES public.tenants(id);

-- 7. INDEXES FOR PERFORMANCE
CREATE INDEX idx_leads_tenant_id ON public.leads(tenant_id);
CREATE INDEX idx_empreendimentos_tenant_id ON public.empreendimentos(tenant_id);
CREATE INDEX idx_construtoras_tenant_id ON public.construtoras(tenant_id);
CREATE INDEX idx_conversations_tenant_id ON public.conversations(tenant_id);
CREATE INDEX idx_activity_log_tenant_id ON public.activity_log(tenant_id);
CREATE INDEX idx_formularios_tenant_id ON public.formularios(tenant_id);
CREATE INDEX idx_funil_etapas_tenant_id ON public.funil_etapas(tenant_id);
CREATE INDEX idx_tenant_members_user_id ON public.tenant_members(user_id);
CREATE INDEX idx_tenant_members_tenant_id ON public.tenant_members(tenant_id);

-- 8. DROP ALL OLD RLS POLICIES
-- leads
DROP POLICY IF EXISTS "Authenticated users can create leads" ON public.leads;
DROP POLICY IF EXISTS "Users can update assigned leads" ON public.leads;
DROP POLICY IF EXISTS "Users can view assigned leads" ON public.leads;
DROP POLICY IF EXISTS "Users with permission can delete leads" ON public.leads;

-- empreendimentos
DROP POLICY IF EXISTS "Authenticated users can view empreendimentos" ON public.empreendimentos;
DROP POLICY IF EXISTS "Authorized users can insert empreendimentos" ON public.empreendimentos;
DROP POLICY IF EXISTS "Authorized users can update empreendimentos" ON public.empreendimentos;
DROP POLICY IF EXISTS "Managers can delete empreendimentos" ON public.empreendimentos;
DROP POLICY IF EXISTS "Public can view empreendimentos" ON public.empreendimentos;

-- construtoras
DROP POLICY IF EXISTS "Authenticated users can view construtoras" ON public.construtoras;
DROP POLICY IF EXISTS "Public can view construtoras" ON public.construtoras;
DROP POLICY IF EXISTS "Users with permission can delete construtoras" ON public.construtoras;
DROP POLICY IF EXISTS "Users with permission can insert construtoras" ON public.construtoras;
DROP POLICY IF EXISTS "Users with permission can update construtoras" ON public.construtoras;

-- conversations
DROP POLICY IF EXISTS "Users can create own messages" ON public.conversations;
DROP POLICY IF EXISTS "Users can view conversations for assigned leads" ON public.conversations;

-- activity_log
DROP POLICY IF EXISTS "Users can create activity log" ON public.activity_log;
DROP POLICY IF EXISTS "Users can view activity log for assigned leads" ON public.activity_log;

-- formularios
DROP POLICY IF EXISTS "Admin/Gerente can delete all formularios" ON public.formularios;
DROP POLICY IF EXISTS "Admin/Gerente can update all formularios" ON public.formularios;
DROP POLICY IF EXISTS "Admin/Gerente/Correspondente can view all formularios" ON public.formularios;
DROP POLICY IF EXISTS "Admin/Gerente/Corretor can create formularios" ON public.formularios;
DROP POLICY IF EXISTS "Correspondente can update formularios status" ON public.formularios;
DROP POLICY IF EXISTS "Corretor can delete own formularios" ON public.formularios;
DROP POLICY IF EXISTS "Corretor can update own formularios" ON public.formularios;

-- formulario_documentos
DROP POLICY IF EXISTS "Admin/Gerente can delete any documents" ON public.formulario_documentos;
DROP POLICY IF EXISTS "Corretor can delete documents from own formularios" ON public.formulario_documentos;
DROP POLICY IF EXISTS "Users can upload documents to accessible formularios" ON public.formulario_documentos;
DROP POLICY IF EXISTS "Users can view documents of accessible formularios" ON public.formulario_documentos;

-- funil_etapas
DROP POLICY IF EXISTS "Admins can delete funil etapas" ON public.funil_etapas;
DROP POLICY IF EXISTS "Admins can manage funil etapas" ON public.funil_etapas;
DROP POLICY IF EXISTS "Admins can update funil etapas" ON public.funil_etapas;
DROP POLICY IF EXISTS "Authenticated users can view funil etapas" ON public.funil_etapas;

-- corretor_metas
DROP POLICY IF EXISTS "Admins can manage metas" ON public.corretor_metas;
DROP POLICY IF EXISTS "Users can view own metas" ON public.corretor_metas;

-- company_settings
DROP POLICY IF EXISTS "Admins can manage company settings" ON public.company_settings;
DROP POLICY IF EXISTS "Authenticated users can view company settings" ON public.company_settings;

-- config_whatsapp
DROP POLICY IF EXISTS "Admins can manage whatsapp config" ON public.config_whatsapp;
DROP POLICY IF EXISTS "Admins can view whatsapp config" ON public.config_whatsapp;

-- api_keys
DROP POLICY IF EXISTS "Admins can manage api_keys" ON public.api_keys;
DROP POLICY IF EXISTS "Admins can view api_keys" ON public.api_keys;

-- webhook_endpoints
DROP POLICY IF EXISTS "Admins can manage webhook_endpoints" ON public.webhook_endpoints;
DROP POLICY IF EXISTS "Admins can view webhook_endpoints" ON public.webhook_endpoints;

-- webhook_logs
DROP POLICY IF EXISTS "Admins can view webhook_logs" ON public.webhook_logs;
DROP POLICY IF EXISTS "System can insert webhook_logs" ON public.webhook_logs;

-- 9. CREATE NEW TENANT-BASED RLS POLICIES

-- tenants
CREATE POLICY "Members can view own tenants" ON public.tenants
FOR SELECT USING (id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Authenticated can create tenants" ON public.tenants
FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Tenant admins can update tenant" ON public.tenants
FOR UPDATE USING (is_tenant_admin(auth.uid(), id));

-- tenant_members
CREATE POLICY "Members can view tenant members" ON public.tenant_members
FOR SELECT USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admins can insert members" ON public.tenant_members
FOR INSERT WITH CHECK (is_tenant_admin(auth.uid(), tenant_id));

CREATE POLICY "Self-insert as first member" ON public.tenant_members
FOR INSERT WITH CHECK (
  user_id = auth.uid() AND 
  NOT EXISTS (SELECT 1 FROM public.tenant_members tm WHERE tm.tenant_id = tenant_members.tenant_id)
);

CREATE POLICY "Tenant admins can update members" ON public.tenant_members
FOR UPDATE USING (is_tenant_admin(auth.uid(), tenant_id));

CREATE POLICY "Tenant admins can delete members" ON public.tenant_members
FOR DELETE USING (is_tenant_admin(auth.uid(), tenant_id));

-- plans
CREATE POLICY "Anyone can view plans" ON public.plans
FOR SELECT USING (true);

-- leads
CREATE POLICY "Tenant members can view leads" ON public.leads
FOR SELECT USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can create leads" ON public.leads
FOR INSERT WITH CHECK (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can update leads" ON public.leads
FOR UPDATE USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admin/manager can delete leads" ON public.leads
FOR DELETE USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- empreendimentos
CREATE POLICY "Public can view empreendimentos" ON public.empreendimentos
FOR SELECT USING (true);

CREATE POLICY "Tenant members can create empreendimentos" ON public.empreendimentos
FOR INSERT WITH CHECK (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can update empreendimentos" ON public.empreendimentos
FOR UPDATE USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admin/manager can delete empreendimentos" ON public.empreendimentos
FOR DELETE USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- construtoras
CREATE POLICY "Public can view construtoras" ON public.construtoras
FOR SELECT USING (true);

CREATE POLICY "Tenant members can create construtoras" ON public.construtoras
FOR INSERT WITH CHECK (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can update construtoras" ON public.construtoras
FOR UPDATE USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admin/manager can delete construtoras" ON public.construtoras
FOR DELETE USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- conversations
CREATE POLICY "Tenant members can view conversations" ON public.conversations
FOR SELECT USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can create conversations" ON public.conversations
FOR INSERT WITH CHECK (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

-- activity_log
CREATE POLICY "Tenant members can view activity_log" ON public.activity_log
FOR SELECT USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can create activity_log" ON public.activity_log
FOR INSERT WITH CHECK (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

-- formularios
CREATE POLICY "Tenant members can view formularios" ON public.formularios
FOR SELECT USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can create formularios" ON public.formularios
FOR INSERT WITH CHECK (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can update formularios" ON public.formularios
FOR UPDATE USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admin/manager can delete formularios" ON public.formularios
FOR DELETE USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- formulario_documentos
CREATE POLICY "Tenant members can view formulario_documentos" ON public.formulario_documentos
FOR SELECT USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can create formulario_documentos" ON public.formulario_documentos
FOR INSERT WITH CHECK (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admin/manager can delete formulario_documentos" ON public.formulario_documentos
FOR DELETE USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- funil_etapas
CREATE POLICY "Tenant members can view funil_etapas" ON public.funil_etapas
FOR SELECT USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admins can create funil_etapas" ON public.funil_etapas
FOR INSERT WITH CHECK (is_tenant_admin(auth.uid(), tenant_id));

CREATE POLICY "Tenant admins can update funil_etapas" ON public.funil_etapas
FOR UPDATE USING (is_tenant_admin(auth.uid(), tenant_id));

CREATE POLICY "Tenant admins can delete funil_etapas" ON public.funil_etapas
FOR DELETE USING (is_tenant_admin(auth.uid(), tenant_id));

-- corretor_metas
CREATE POLICY "Tenant members can view own metas" ON public.corretor_metas
FOR SELECT USING (
  tenant_id = ANY(get_user_tenant_ids(auth.uid())) 
  AND (user_id = auth.uid() OR is_tenant_admin_or_manager(auth.uid(), tenant_id))
);

CREATE POLICY "Tenant admins can manage metas" ON public.corretor_metas
FOR ALL USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- company_settings
CREATE POLICY "Tenant members can view company_settings" ON public.company_settings
FOR SELECT USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admins can manage company_settings" ON public.company_settings
FOR ALL USING (is_tenant_admin(auth.uid(), tenant_id));

-- config_whatsapp
CREATE POLICY "Tenant admins can view config_whatsapp" ON public.config_whatsapp
FOR SELECT USING (is_tenant_admin(auth.uid(), tenant_id));

CREATE POLICY "Tenant admins can manage config_whatsapp" ON public.config_whatsapp
FOR ALL USING (is_tenant_admin(auth.uid(), tenant_id));

-- api_keys
CREATE POLICY "Tenant admins can view api_keys" ON public.api_keys
FOR SELECT USING (is_tenant_admin(auth.uid(), tenant_id));

CREATE POLICY "Tenant admins can manage api_keys" ON public.api_keys
FOR ALL USING (is_tenant_admin(auth.uid(), tenant_id));

-- webhook_endpoints
CREATE POLICY "Tenant admins can view webhook_endpoints" ON public.webhook_endpoints
FOR SELECT USING (is_tenant_admin(auth.uid(), tenant_id));

CREATE POLICY "Tenant admins can manage webhook_endpoints" ON public.webhook_endpoints
FOR ALL USING (is_tenant_admin(auth.uid(), tenant_id));

-- webhook_logs
CREATE POLICY "Tenant members can view webhook_logs" ON public.webhook_logs
FOR SELECT USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

CREATE POLICY "System can insert webhook_logs" ON public.webhook_logs
FOR INSERT WITH CHECK (true);

-- 10. UPDATE handle_new_user TRIGGER (multi-tenant: just create profile, no role assignment)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, is_approved)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'full_name', 'Usuário'),
    new.email,
    'corretor',
    true
  );
  RETURN new;
END;
$$;

-- 11. TRIGGER FOR TENANTS updated_at
CREATE TRIGGER update_tenants_updated_at
BEFORE UPDATE ON public.tenants
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
