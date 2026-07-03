
-- ============================================
-- 1. AUTOMAÇÕES
-- ============================================

CREATE TYPE public.automacao_delay_unidade AS ENUM ('horas', 'dias');
CREATE TYPE public.automacao_on_reply AS ENUM ('nada', 'cancelar', 'mover_etapa');
CREATE TYPE public.automacao_on_no_reply AS ENUM ('nada', 'mover_etapa');
CREATE TYPE public.automacao_execucao_status AS ENUM ('ativa', 'cancelada', 'concluida');
CREATE TYPE public.automacao_agenda_status AS ENUM ('pendente', 'enviado', 'cancelado', 'erro');

CREATE TABLE public.automacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  nome text NOT NULL,
  gatilho text NOT NULL DEFAULT 'stage_enter',
  pipeline_id uuid REFERENCES public.pipelines(id) ON DELETE CASCADE,
  stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE CASCADE,
  ativo boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_automacoes_tenant ON public.automacoes(tenant_id);
CREATE INDEX idx_automacoes_stage ON public.automacoes(stage_id) WHERE ativo = true;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.automacoes TO authenticated;
GRANT ALL ON public.automacoes TO service_role;
ALTER TABLE public.automacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "automacoes_tenant_select" ON public.automacoes FOR SELECT TO authenticated
  USING (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY "automacoes_admin_manage" ON public.automacoes FOR ALL TO authenticated
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id))
  WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE TRIGGER update_automacoes_updated_at BEFORE UPDATE ON public.automacoes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.automacao_passos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  automacao_id uuid NOT NULL REFERENCES public.automacoes(id) ON DELETE CASCADE,
  ordem int NOT NULL,
  delay_valor int NOT NULL DEFAULT 24,
  delay_unidade public.automacao_delay_unidade NOT NULL DEFAULT 'horas',
  mensagem text NOT NULL,
  on_reply public.automacao_on_reply NOT NULL DEFAULT 'cancelar',
  on_reply_stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  on_no_reply public.automacao_on_no_reply NOT NULL DEFAULT 'nada',
  on_no_reply_stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (automacao_id, ordem)
);
CREATE INDEX idx_automacao_passos_automacao ON public.automacao_passos(automacao_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.automacao_passos TO authenticated;
GRANT ALL ON public.automacao_passos TO service_role;
ALTER TABLE public.automacao_passos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "passos_tenant_select" ON public.automacao_passos FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.automacoes a WHERE a.id = automacao_id AND user_belongs_to_tenant(auth.uid(), a.tenant_id)));
CREATE POLICY "passos_admin_manage" ON public.automacao_passos FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.automacoes a WHERE a.id = automacao_id AND is_tenant_admin_or_manager(auth.uid(), a.tenant_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.automacoes a WHERE a.id = automacao_id AND is_tenant_admin_or_manager(auth.uid(), a.tenant_id)));

CREATE TABLE public.automacao_execucoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  automacao_id uuid NOT NULL REFERENCES public.automacoes(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  passo_atual int NOT NULL DEFAULT 0,
  status public.automacao_execucao_status NOT NULL DEFAULT 'ativa',
  motivo_cancelamento text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX idx_execucoes_tenant ON public.automacao_execucoes(tenant_id);
CREATE INDEX idx_execucoes_lead ON public.automacao_execucoes(lead_id);
CREATE INDEX idx_execucoes_status ON public.automacao_execucoes(status) WHERE status = 'ativa';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.automacao_execucoes TO authenticated;
GRANT ALL ON public.automacao_execucoes TO service_role;
ALTER TABLE public.automacao_execucoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "execucoes_tenant_select" ON public.automacao_execucoes FOR SELECT TO authenticated
  USING (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY "execucoes_admin_manage" ON public.automacao_execucoes FOR ALL TO authenticated
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id))
  WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE TABLE public.automacao_agenda (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  execucao_id uuid NOT NULL REFERENCES public.automacao_execucoes(id) ON DELETE CASCADE,
  passo_id uuid NOT NULL REFERENCES public.automacao_passos(id) ON DELETE CASCADE,
  enviar_em timestamptz NOT NULL,
  status public.automacao_agenda_status NOT NULL DEFAULT 'pendente',
  mensagem_snapshot text,
  sent_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_agenda_due ON public.automacao_agenda(tenant_id, status, enviar_em);
CREATE INDEX idx_agenda_execucao ON public.automacao_agenda(execucao_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.automacao_agenda TO authenticated;
GRANT ALL ON public.automacao_agenda TO service_role;
ALTER TABLE public.automacao_agenda ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agenda_tenant_select" ON public.automacao_agenda FOR SELECT TO authenticated
  USING (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY "agenda_admin_manage" ON public.automacao_agenda FOR ALL TO authenticated
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id))
  WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));

-- Trigger no funil: ao mudar de etapa, dispara automação
CREATE OR REPLACE FUNCTION public.trigger_automacao_on_stage_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_automacao record;
  v_passo record;
  v_exec_id uuid;
  v_delay interval;
BEGIN
  IF NEW.stage_id IS NOT DISTINCT FROM OLD.stage_id THEN
    RETURN NEW;
  END IF;

  -- Cancela execuções ativas anteriores deste lead
  UPDATE public.automacao_execucoes
  SET status = 'cancelada', motivo_cancelamento = 'mudou_etapa', finished_at = now()
  WHERE lead_id = NEW.id AND status = 'ativa';

  UPDATE public.automacao_agenda a
  SET status = 'cancelado'
  FROM public.automacao_execucoes e
  WHERE a.execucao_id = e.id
    AND e.lead_id = NEW.id
    AND a.status = 'pendente';

  -- Procura automação ativa para a nova etapa
  FOR v_automacao IN
    SELECT * FROM public.automacoes
    WHERE tenant_id = NEW.tenant_id
      AND ativo = true
      AND stage_id = NEW.stage_id
      AND gatilho = 'stage_enter'
  LOOP
    -- Pega primeiro passo
    SELECT * INTO v_passo FROM public.automacao_passos
    WHERE automacao_id = v_automacao.id ORDER BY ordem ASC LIMIT 1;
    IF v_passo IS NULL THEN CONTINUE; END IF;

    INSERT INTO public.automacao_execucoes (tenant_id, automacao_id, lead_id, passo_atual, status)
    VALUES (NEW.tenant_id, v_automacao.id, NEW.id, 1, 'ativa')
    RETURNING id INTO v_exec_id;

    v_delay := CASE v_passo.delay_unidade
      WHEN 'horas' THEN (v_passo.delay_valor || ' hours')::interval
      WHEN 'dias' THEN (v_passo.delay_valor || ' days')::interval
    END;

    INSERT INTO public.automacao_agenda (tenant_id, execucao_id, passo_id, enviar_em, mensagem_snapshot)
    VALUES (NEW.tenant_id, v_exec_id, v_passo.id, now() + v_delay, v_passo.mensagem);
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE TRIGGER leads_stage_change_automacao
AFTER UPDATE OF stage_id ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.trigger_automacao_on_stage_change();

-- ============================================
-- 2. WHATSAPP CONEXÕES
-- ============================================

CREATE TYPE public.wa_provider AS ENUM ('evolution', 'zapi');
CREATE TYPE public.wa_status AS ENUM ('disconnected', 'qr', 'connected', 'error');

CREATE TABLE public.whatsapp_conexoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider public.wa_provider NOT NULL,
  display_name text NOT NULL,
  instance_name text,
  status public.wa_status NOT NULL DEFAULT 'disconnected',
  phone_number text,
  last_seen_at timestamptz,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  qr_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_wa_tenant ON public.whatsapp_conexoes(tenant_id);
CREATE INDEX idx_wa_user ON public.whatsapp_conexoes(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_conexoes TO authenticated;
GRANT ALL ON public.whatsapp_conexoes TO service_role;
ALTER TABLE public.whatsapp_conexoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wa_select" ON public.whatsapp_conexoes FOR SELECT TO authenticated
  USING (
    user_belongs_to_tenant(auth.uid(), tenant_id)
    AND (user_id = auth.uid() OR is_tenant_admin_or_manager(auth.uid(), tenant_id))
  );
CREATE POLICY "wa_insert" ON public.whatsapp_conexoes FOR INSERT TO authenticated
  WITH CHECK (
    user_belongs_to_tenant(auth.uid(), tenant_id)
    AND (user_id = auth.uid() OR is_tenant_admin_or_manager(auth.uid(), tenant_id))
  );
CREATE POLICY "wa_update" ON public.whatsapp_conexoes FOR UPDATE TO authenticated
  USING (
    user_belongs_to_tenant(auth.uid(), tenant_id)
    AND (user_id = auth.uid() OR is_tenant_admin_or_manager(auth.uid(), tenant_id))
  );
CREATE POLICY "wa_delete" ON public.whatsapp_conexoes FOR DELETE TO authenticated
  USING (
    user_belongs_to_tenant(auth.uid(), tenant_id)
    AND (user_id = auth.uid() OR is_tenant_admin_or_manager(auth.uid(), tenant_id))
  );

CREATE TRIGGER update_wa_updated_at BEFORE UPDATE ON public.whatsapp_conexoes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 3. CHAT
-- ============================================

CREATE TYPE public.chat_msg_direcao AS ENUM ('in', 'out');
CREATE TYPE public.chat_msg_tipo AS ENUM ('text', 'image', 'audio', 'video', 'document', 'sticker');
CREATE TYPE public.chat_msg_status AS ENUM ('pendente', 'enviado', 'entregue', 'lido', 'erro');

CREATE TABLE public.chat_conversas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  conexao_id uuid NOT NULL REFERENCES public.whatsapp_conexoes(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  wa_chat_id text NOT NULL,
  nome_contato text,
  telefone text,
  ultima_mensagem_em timestamptz,
  ultima_mensagem_preview text,
  nao_lidas int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conexao_id, wa_chat_id)
);
CREATE INDEX idx_conv_tenant ON public.chat_conversas(tenant_id);
CREATE INDEX idx_conv_lead ON public.chat_conversas(lead_id);
CREATE INDEX idx_conv_recent ON public.chat_conversas(tenant_id, ultima_mensagem_em DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_conversas TO authenticated;
GRANT ALL ON public.chat_conversas TO service_role;
ALTER TABLE public.chat_conversas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "conv_select" ON public.chat_conversas FOR SELECT TO authenticated
  USING (
    user_belongs_to_tenant(auth.uid(), tenant_id) AND (
      is_tenant_admin_or_manager(auth.uid(), tenant_id)
      OR EXISTS (SELECT 1 FROM public.whatsapp_conexoes c WHERE c.id = conexao_id AND c.user_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND l.assigned_to = auth.uid())
    )
  );
CREATE POLICY "conv_insert" ON public.chat_conversas FOR INSERT TO authenticated
  WITH CHECK (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY "conv_update" ON public.chat_conversas FOR UPDATE TO authenticated
  USING (user_belongs_to_tenant(auth.uid(), tenant_id));

CREATE TRIGGER update_conv_updated_at BEFORE UPDATE ON public.chat_conversas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.chat_mensagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  conversa_id uuid NOT NULL REFERENCES public.chat_conversas(id) ON DELETE CASCADE,
  direcao public.chat_msg_direcao NOT NULL,
  conteudo text,
  tipo public.chat_msg_tipo NOT NULL DEFAULT 'text',
  media_url text,
  wa_message_id text,
  status public.chat_msg_status NOT NULL DEFAULT 'enviado',
  enviado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_msg_conversa ON public.chat_mensagens(conversa_id, criado_em DESC);
CREATE INDEX idx_msg_tenant ON public.chat_mensagens(tenant_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_mensagens TO authenticated;
GRANT ALL ON public.chat_mensagens TO service_role;
ALTER TABLE public.chat_mensagens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "msg_select" ON public.chat_mensagens FOR SELECT TO authenticated
  USING (
    user_belongs_to_tenant(auth.uid(), tenant_id) AND EXISTS (
      SELECT 1 FROM public.chat_conversas c
      WHERE c.id = conversa_id AND (
        is_tenant_admin_or_manager(auth.uid(), tenant_id)
        OR EXISTS (SELECT 1 FROM public.whatsapp_conexoes wc WHERE wc.id = c.conexao_id AND wc.user_id = auth.uid())
        OR EXISTS (SELECT 1 FROM public.leads l WHERE l.id = c.lead_id AND l.assigned_to = auth.uid())
      )
    )
  );
CREATE POLICY "msg_insert" ON public.chat_mensagens FOR INSERT TO authenticated
  WITH CHECK (user_belongs_to_tenant(auth.uid(), tenant_id));

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_conversas;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_mensagens;
ALTER PUBLICATION supabase_realtime ADD TABLE public.whatsapp_conexoes;
