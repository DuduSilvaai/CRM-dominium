
-- Add is_platform_admin bypass to all tenant-scoped RLS policies

-- LEADS
CREATE POLICY "Platform admin full access leads" ON public.leads FOR ALL USING (is_platform_admin(auth.uid()));

-- ACTIVITY_LOG
CREATE POLICY "Platform admin full access activity_log" ON public.activity_log FOR ALL USING (is_platform_admin(auth.uid()));

-- CONSTRUTORAS
CREATE POLICY "Platform admin full access construtoras" ON public.construtoras FOR ALL USING (is_platform_admin(auth.uid()));

-- CONVERSATIONS
CREATE POLICY "Platform admin full access conversations" ON public.conversations FOR ALL USING (is_platform_admin(auth.uid()));

-- EMPREENDIMENTOS
CREATE POLICY "Platform admin full access empreendimentos" ON public.empreendimentos FOR ALL USING (is_platform_admin(auth.uid()));

-- FORMULARIOS
CREATE POLICY "Platform admin full access formularios" ON public.formularios FOR ALL USING (is_platform_admin(auth.uid()));

-- FORMULARIO_DOCUMENTOS
CREATE POLICY "Platform admin full access formulario_documentos" ON public.formulario_documentos FOR ALL USING (is_platform_admin(auth.uid()));

-- FUNIL_ETAPAS
CREATE POLICY "Platform admin full access funil_etapas" ON public.funil_etapas FOR ALL USING (is_platform_admin(auth.uid()));

-- CORRETOR_METAS
CREATE POLICY "Platform admin full access corretor_metas" ON public.corretor_metas FOR ALL USING (is_platform_admin(auth.uid()));

-- COMPANY_SETTINGS
CREATE POLICY "Platform admin full access company_settings" ON public.company_settings FOR ALL USING (is_platform_admin(auth.uid()));

-- CONFIG_WHATSAPP
CREATE POLICY "Platform admin full access config_whatsapp" ON public.config_whatsapp FOR ALL USING (is_platform_admin(auth.uid()));

-- API_KEYS
CREATE POLICY "Platform admin full access api_keys" ON public.api_keys FOR ALL USING (is_platform_admin(auth.uid()));

-- WEBHOOK_ENDPOINTS
CREATE POLICY "Platform admin full access webhook_endpoints" ON public.webhook_endpoints FOR ALL USING (is_platform_admin(auth.uid()));

-- WEBHOOK_LOGS
CREATE POLICY "Platform admin full access webhook_logs" ON public.webhook_logs FOR ALL USING (is_platform_admin(auth.uid()));
