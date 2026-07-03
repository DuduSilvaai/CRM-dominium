-- =============================================
-- FASE 1: CORREÇÕES CRÍTICAS
-- =============================================

-- 1. PROFILES - Restringir visualização de dados pessoais
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON profiles;

-- Usuários podem ver seu próprio perfil
CREATE POLICY "Users can view own profile" ON profiles
FOR SELECT USING (auth.uid() = id);

-- Admins/Gerentes podem ver todos os perfis (necessário para gestão de usuários)
CREATE POLICY "Managers can view all profiles" ON profiles
FOR SELECT USING (is_admin_or_manager(auth.uid()));

-- 2. LEADS - Remover acesso a leads não atribuídos
DROP POLICY IF EXISTS "Users can view assigned leads" ON leads;

CREATE POLICY "Users can view assigned leads" ON leads
FOR SELECT USING (
  assigned_to = auth.uid() 
  OR is_admin_or_manager(auth.uid())
);

-- 3. CONSTRUTORAS - Restringir modificações
DROP POLICY IF EXISTS "Users can manage construtoras" ON construtoras;
DROP POLICY IF EXISTS "Users can view construtoras" ON construtoras;

-- Leitura para todos autenticados (necessário para formulários)
CREATE POLICY "Authenticated users can view construtoras" ON construtoras
FOR SELECT USING (auth.uid() IS NOT NULL);

-- Escrita apenas para admins/gerentes
CREATE POLICY "Managers can manage construtoras" ON construtoras
FOR INSERT WITH CHECK (is_admin_or_manager(auth.uid()));

CREATE POLICY "Managers can update construtoras" ON construtoras
FOR UPDATE USING (is_admin_or_manager(auth.uid()));

CREATE POLICY "Managers can delete construtoras" ON construtoras
FOR DELETE USING (is_admin_or_manager(auth.uid()));

-- 4. EMPREENDIMENTOS - Restringir modificações
DROP POLICY IF EXISTS "Users can manage empreendimentos" ON empreendimentos;
DROP POLICY IF EXISTS "Users can view empreendimentos" ON empreendimentos;

-- Leitura para todos autenticados
CREATE POLICY "Authenticated users can view empreendimentos" ON empreendimentos
FOR SELECT USING (auth.uid() IS NOT NULL);

-- Escrita para admins/gerentes ou agente responsável
CREATE POLICY "Authorized users can insert empreendimentos" ON empreendimentos
FOR INSERT WITH CHECK (
  is_admin_or_manager(auth.uid()) 
  OR responsible_agent = auth.uid()
);

CREATE POLICY "Authorized users can update empreendimentos" ON empreendimentos
FOR UPDATE USING (
  is_admin_or_manager(auth.uid()) 
  OR responsible_agent = auth.uid()
);

CREATE POLICY "Managers can delete empreendimentos" ON empreendimentos
FOR DELETE USING (is_admin_or_manager(auth.uid()));

-- =============================================
-- FASE 2: CORREÇÕES DE MÉDIA GRAVIDADE
-- =============================================

-- 5. CONVERSATIONS - Restringir para leads atribuídos
DROP POLICY IF EXISTS "Users can view all conversations" ON conversations;

CREATE POLICY "Users can view conversations for assigned leads" ON conversations
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM leads 
    WHERE leads.id = conversations.lead_id 
    AND (leads.assigned_to = auth.uid() OR is_admin_or_manager(auth.uid()))
  )
);

-- 6. ACTIVITY_LOG - Restringir para leads atribuídos
DROP POLICY IF EXISTS "Users can view activity log" ON activity_log;

CREATE POLICY "Users can view activity log for assigned leads" ON activity_log
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM leads 
    WHERE leads.id = activity_log.lead_id 
    AND (leads.assigned_to = auth.uid() OR is_admin_or_manager(auth.uid()))
  )
);

-- 7. FUNIL_ETAPAS - Restringir modificações
DROP POLICY IF EXISTS "Users can manage funil etapas" ON funil_etapas;
DROP POLICY IF EXISTS "Users can view funil etapas" ON funil_etapas;

-- Leitura para todos autenticados
CREATE POLICY "Authenticated users can view funil etapas" ON funil_etapas
FOR SELECT USING (auth.uid() IS NOT NULL);

-- Escrita apenas para admins
CREATE POLICY "Admins can manage funil etapas" ON funil_etapas
FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update funil etapas" ON funil_etapas
FOR UPDATE USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete funil etapas" ON funil_etapas
FOR DELETE USING (has_role(auth.uid(), 'admin'));