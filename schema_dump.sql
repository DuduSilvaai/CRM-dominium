-- Schema dump (public) generated Fri Jul  3 13:47:04 UTC 2026
-- ENUMS
CREATE TYPE public.app_role AS ENUM ('admin', 'gerente', 'corretor', 'correspondente');
CREATE TYPE public.automacao_agenda_status AS ENUM ('pendente', 'enviado', 'cancelado', 'erro');
CREATE TYPE public.automacao_delay_unidade AS ENUM ('horas', 'dias');
CREATE TYPE public.automacao_execucao_status AS ENUM ('ativa', 'cancelada', 'concluida');
CREATE TYPE public.automacao_on_no_reply AS ENUM ('nada', 'mover_etapa');
CREATE TYPE public.automacao_on_reply AS ENUM ('nada', 'cancelar', 'mover_etapa');
CREATE TYPE public.chat_msg_direcao AS ENUM ('in', 'out');
CREATE TYPE public.chat_msg_status AS ENUM ('pendente', 'enviado', 'entregue', 'lido', 'erro');
CREATE TYPE public.chat_msg_tipo AS ENUM ('text', 'image', 'audio', 'video', 'document', 'sticker');
CREATE TYPE public.wa_provider AS ENUM ('evolution', 'zapi');
CREATE TYPE public.wa_status AS ENUM ('disconnected', 'qr', 'connected', 'error');

-- TABLES + COLUMNS
-- ============ TABLE public.activity_log ============
CREATE TABLE public.activity_log (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL,
  user_id uuid,
  action text NOT NULL,
  description text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.api_keys ============
CREATE TABLE public.api_keys (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  key_hash text NOT NULL,
  key_preview text NOT NULL,
  permissions ARRAY NOT NULL DEFAULT ARRAY['leads'::text, 'properties'::text, 'construtoras'::text, 'webhooks'::text],
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  last_used_at timestamp with time zone,
  created_by uuid,
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.automacao_agenda ============
CREATE TABLE public.automacao_agenda (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  execucao_id uuid NOT NULL,
  passo_id uuid NOT NULL,
  enviar_em timestamp with time zone NOT NULL,
  status automacao_agenda_status NOT NULL DEFAULT 'pendente'::automacao_agenda_status,
  mensagem_snapshot text,
  sent_at timestamp with time zone,
  error_message text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.automacao_execucoes ============
CREATE TABLE public.automacao_execucoes (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  automacao_id uuid NOT NULL,
  lead_id uuid NOT NULL,
  passo_atual integer NOT NULL DEFAULT 0,
  status automacao_execucao_status NOT NULL DEFAULT 'ativa'::automacao_execucao_status,
  motivo_cancelamento text,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  finished_at timestamp with time zone
);
-- ============ TABLE public.automacao_passos ============
CREATE TABLE public.automacao_passos (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  automacao_id uuid NOT NULL,
  ordem integer NOT NULL,
  delay_valor integer NOT NULL DEFAULT 24,
  delay_unidade automacao_delay_unidade NOT NULL DEFAULT 'horas'::automacao_delay_unidade,
  mensagem text NOT NULL,
  on_reply automacao_on_reply NOT NULL DEFAULT 'cancelar'::automacao_on_reply,
  on_reply_stage_id uuid,
  on_no_reply automacao_on_no_reply NOT NULL DEFAULT 'nada'::automacao_on_no_reply,
  on_no_reply_stage_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.automacoes ============
CREATE TABLE public.automacoes (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  nome text NOT NULL,
  gatilho text NOT NULL DEFAULT 'stage_enter'::text,
  pipeline_id uuid,
  stage_id uuid,
  ativo boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.campos_personalizados ============
CREATE TABLE public.campos_personalizados (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  chave text NOT NULL,
  rotulo text NOT NULL,
  tipo text NOT NULL DEFAULT 'texto'::text,
  opcoes jsonb,
  ordem integer NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.chat_conversas ============
CREATE TABLE public.chat_conversas (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  conexao_id uuid NOT NULL,
  lead_id uuid,
  wa_chat_id text NOT NULL,
  nome_contato text,
  telefone text,
  ultima_mensagem_em timestamp with time zone,
  ultima_mensagem_preview text,
  nao_lidas integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  is_group boolean NOT NULL DEFAULT false,
  digitando_ate timestamp with time zone,
  digitando_tipo text
);
-- ============ TABLE public.chat_mensagens ============
CREATE TABLE public.chat_mensagens (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  conversa_id uuid NOT NULL,
  direcao chat_msg_direcao NOT NULL,
  conteudo text,
  tipo chat_msg_tipo NOT NULL DEFAULT 'text'::chat_msg_tipo,
  media_url text,
  wa_message_id text,
  status chat_msg_status NOT NULL DEFAULT 'enviado'::chat_msg_status,
  enviado_por uuid,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  lido_no_provider boolean NOT NULL DEFAULT false
);
-- ============ TABLE public.company_settings ============
CREATE TABLE public.company_settings (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text,
  cnpj text,
  phone text,
  email text,
  website text,
  logo_url text,
  address text,
  city text,
  state text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.config_tema ============
CREATE TABLE public.config_tema (  id uuid NOT NULL,
  theme text NOT NULL DEFAULT 'light'::text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.config_whatsapp ============
CREATE TABLE public.config_whatsapp (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  base_url text NOT NULL,
  api_key text NOT NULL,
  webhook_url text,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.construtoras ============
CREATE TABLE public.construtoras (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  cnpj text,
  telefone text,
  email text,
  website text,
  endereco text,
  cidade text,
  estado text,
  logo_url text,
  observacoes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  bairro text,
  responsavel_nome text,
  responsavel_telefone text,
  tenant_id uuid NOT NULL,
  tipo text NOT NULL DEFAULT 'construtora'::text
);
-- ============ TABLE public.conversations ============
CREATE TABLE public.conversations (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL,
  message text NOT NULL,
  sender_type text NOT NULL,
  sent_by uuid,
  media_url text,
  media_type text,
  is_read boolean DEFAULT false,
  whatsapp_message_id text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.corretor_metas ============
CREATE TABLE public.corretor_metas (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  meta_semanal integer DEFAULT 0,
  meta_mensal integer DEFAULT 0,
  meta_anual integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.empreendimentos ============
CREATE TABLE public.empreendimentos (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL,
  price_range text,
  location text,
  description text,
  photos ARRAY,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  title text,
  responsible_agent uuid,
  construction_company text,
  status text DEFAULT 'disponivel'::text,
  price numeric,
  area numeric,
  bedrooms integer,
  bathrooms integer,
  parking_spaces integer,
  construction_year integer,
  condo_fee numeric,
  iptu numeric,
  address text,
  city text,
  state text,
  postal_code text,
  latitude numeric,
  longitude numeric,
  media_urls ARRAY,
  neighborhood text,
  construtora_id uuid,
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.formulario_documentos ============
CREATE TABLE public.formulario_documentos (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  formulario_id uuid NOT NULL,
  file_name text NOT NULL,
  file_url text NOT NULL,
  file_type text,
  file_size integer,
  uploaded_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.formulario_etapas ============
CREATE TABLE public.formulario_etapas (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  slug text,
  color text NOT NULL DEFAULT '#3b82f6'::text,
  order_index integer NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.formularios ============
CREATE TABLE public.formularios (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  lead_id uuid,
  empreendimento_id uuid,
  created_by uuid NOT NULL,
  lead_name text NOT NULL,
  lead_phone text NOT NULL,
  lead_email text,
  lead_property_type text,
  lead_price_range text,
  lead_interest text,
  status text NOT NULL DEFAULT 'pendente'::text,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  corretor_id uuid,
  pis text,
  unidade text,
  bloco text,
  avaliacao text,
  empreendimento_nome text,
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.funil_etapas ============
CREATE TABLE public.funil_etapas (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  order_index integer NOT NULL,
  color text NOT NULL DEFAULT '#3b82f6'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  slug text,
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.lead_action_types ============
CREATE TABLE public.lead_action_types (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  icon text NOT NULL DEFAULT 'Calendar'::text,
  color text NOT NULL DEFAULT '#3b82f6'::text,
  order_index integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.lead_actions ============
CREATE TABLE public.lead_actions (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  lead_id uuid NOT NULL,
  action_type_id uuid,
  title text NOT NULL,
  description text,
  scheduled_at timestamp with time zone NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 30,
  status text NOT NULL DEFAULT 'pendente'::text,
  completed_at timestamp with time zone,
  assigned_to uuid,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.lead_appointments ============
CREATE TABLE public.lead_appointments (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  lead_id uuid NOT NULL,
  scheduled_at timestamp with time zone NOT NULL,
  title text NOT NULL DEFAULT 'Visita agendada'::text,
  location text,
  notes text,
  status text NOT NULL DEFAULT 'scheduled'::text,
  reminder_24h_sent boolean NOT NULL DEFAULT false,
  reminder_2h_sent boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.lead_import_batches ============
CREATE TABLE public.lead_import_batches (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  created_by uuid,
  file_name text,
  total_rows integer NOT NULL DEFAULT 0,
  success_count integer NOT NULL DEFAULT 0,
  duplicates_count integer NOT NULL DEFAULT 0,
  invalid_count integer NOT NULL DEFAULT 0,
  errors_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'processing'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  processed_count integer NOT NULL DEFAULT 0,
  cancel_requested boolean NOT NULL DEFAULT false,
  pause_requested boolean NOT NULL DEFAULT false,
  resume_cursor integer NOT NULL DEFAULT 0,
  updated_count integer NOT NULL DEFAULT 0
);
-- ============ TABLE public.lead_tag_assignments ============
CREATE TABLE public.lead_tag_assignments (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  lead_id uuid NOT NULL,
  tag_id uuid NOT NULL,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.lead_tags ============
CREATE TABLE public.lead_tags (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#3b82f6'::text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.leads ============
CREATE TABLE public.leads (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  email text,
  interest text,
  property_type text,
  price_range text,
  source text NOT NULL DEFAULT 'manual'::text,
  stage text NOT NULL DEFAULT 'novo'::text,
  assigned_to uuid,
  last_interaction timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  property_id uuid,
  status text NOT NULL DEFAULT 'active'::text,
  deal_value numeric,
  closed_at timestamp with time zone,
  phone_normalized text,
  tenant_id uuid NOT NULL,
  import_batch_id uuid,
  pipeline_id uuid,
  stage_id uuid
);
-- ============ TABLE public.pipeline_stages ============
CREATE TABLE public.pipeline_stages (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  pipeline_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#99ccff'::text,
  sort_order integer NOT NULL DEFAULT 0,
  is_won boolean NOT NULL DEFAULT false,
  is_lost boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.pipelines ============
CREATE TABLE public.pipelines (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_main boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.plans ============
CREATE TABLE public.plans (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text,
  price_monthly numeric DEFAULT 0,
  price_yearly numeric DEFAULT 0,
  max_users integer DEFAULT 5,
  max_leads integer DEFAULT 100,
  max_properties integer DEFAULT 50,
  max_funnels integer DEFAULT 5,
  features jsonb DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.profiles ============
CREATE TABLE public.profiles (  id uuid NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL,
  avatar_url text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  phone text,
  is_approved boolean DEFAULT false,
  approved_at timestamp with time zone,
  approved_by uuid,
  must_change_password boolean NOT NULL DEFAULT false
);
-- ============ TABLE public.redistribution_log ============
CREATE TABLE public.redistribution_log (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  rule_id uuid,
  lead_id uuid,
  de_corretor uuid,
  para_corretor uuid,
  motivo text NOT NULL,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.redistribution_queue ============
CREATE TABLE public.redistribution_queue (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  rule_id uuid NOT NULL,
  lead_id uuid NOT NULL,
  previous_assigned_to uuid,
  assigned_to uuid,
  status text NOT NULL DEFAULT 'pending'::text,
  error_message text,
  enqueued_at timestamp with time zone NOT NULL DEFAULT now(),
  processed_at timestamp with time zone
);
-- ============ TABLE public.redistribution_rule_recipients ============
CREATE TABLE public.redistribution_rule_recipients (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  rule_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.redistribution_rules ============
CREATE TABLE public.redistribution_rules (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  scope text NOT NULL,
  pipeline_id uuid,
  dias_inativo integer NOT NULL DEFAULT 15,
  lote_tamanho integer NOT NULL DEFAULT 10,
  lote_intervalo_min integer NOT NULL DEFAULT 5,
  janela_inicio time without time zone NOT NULL DEFAULT '09:00:00'::time without time zone,
  janela_fim time without time zone NOT NULL DEFAULT '18:00:00'::time without time zone,
  dias_semana ARRAY NOT NULL DEFAULT ARRAY[(1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint, (5)::smallint],
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo'::text,
  max_por_corretor_por_dia integer,
  next_recipient_index integer NOT NULL DEFAULT 0,
  last_run_at timestamp with time zone,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.stage_tag_rules ============
CREATE TABLE public.stage_tag_rules (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  pipeline_id uuid NOT NULL,
  stage_id uuid NOT NULL,
  tag_id uuid NOT NULL,
  action text NOT NULL DEFAULT 'add'::text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.tenant_members ============
CREATE TABLE public.tenant_members (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role app_role NOT NULL DEFAULT 'corretor'::app_role,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.tenants ============
CREATE TABLE public.tenants (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL,
  logo_url text,
  cnpj text,
  phone text,
  email text,
  website text,
  address text,
  city text,
  state text,
  plan text NOT NULL DEFAULT 'basic'::text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  max_users integer NOT NULL DEFAULT 5
);
-- ============ TABLE public.user_notification_settings ============
CREATE TABLE public.user_notification_settings (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  email_new_lead boolean DEFAULT true,
  email_lead_assigned boolean DEFAULT true,
  email_daily_report boolean DEFAULT false,
  push_new_lead boolean DEFAULT true,
  push_messages boolean DEFAULT true,
  push_reminders boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);
-- ============ TABLE public.user_permissions ============
CREATE TABLE public.user_permissions (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  permission text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);
-- ============ TABLE public.user_roles ============
CREATE TABLE public.user_roles (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role app_role NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.valores_campos_personalizados ============
CREATE TABLE public.valores_campos_personalizados (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  lead_id uuid NOT NULL,
  campo_chave text NOT NULL,
  valor text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.webhook_endpoints ============
CREATE TABLE public.webhook_endpoints (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL,
  secret text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  events ARRAY NOT NULL DEFAULT '{}'::text[],
  headers jsonb DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  last_triggered_at timestamp with time zone,
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.webhook_logs ============
CREATE TABLE public.webhook_logs (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  api_key_id uuid,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL,
  error_message text,
  response_data jsonb,
  created_at timestamp with time zone DEFAULT now(),
  tenant_id uuid NOT NULL
);
-- ============ TABLE public.webhook_outbox ============
CREATE TABLE public.webhook_outbox (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  event text NOT NULL,
  payload jsonb NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  dispatched_at timestamp with time zone,
  next_attempt_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ============ TABLE public.whatsapp_conexoes ============
CREATE TABLE public.whatsapp_conexoes (  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  provider wa_provider NOT NULL,
  display_name text NOT NULL,
  instance_name text,
  status wa_status NOT NULL DEFAULT 'disconnected'::wa_status,
  phone_number text,
  last_seen_at timestamp with time zone,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  qr_code text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- PRIMARY KEYS & UNIQUE & CHECK CONSTRAINTS
ALTER TABLE public.activity_log ADD CONSTRAINT activity_log_pkey PRIMARY KEY (id);
ALTER TABLE public.api_keys ADD CONSTRAINT api_keys_pkey PRIMARY KEY (id);
ALTER TABLE public.automacao_agenda ADD CONSTRAINT automacao_agenda_pkey PRIMARY KEY (id);
ALTER TABLE public.automacao_execucoes ADD CONSTRAINT automacao_execucoes_pkey PRIMARY KEY (id);
ALTER TABLE public.automacao_passos ADD CONSTRAINT automacao_passos_automacao_id_ordem_key UNIQUE (automacao_id, ordem);
ALTER TABLE public.automacao_passos ADD CONSTRAINT automacao_passos_pkey PRIMARY KEY (id);
ALTER TABLE public.automacoes ADD CONSTRAINT automacoes_pkey PRIMARY KEY (id);
ALTER TABLE public.campos_personalizados ADD CONSTRAINT campos_personalizados_pkey PRIMARY KEY (id);
ALTER TABLE public.campos_personalizados ADD CONSTRAINT campos_personalizados_tenant_id_chave_key UNIQUE (tenant_id, chave);
ALTER TABLE public.campos_personalizados ADD CONSTRAINT campos_personalizados_tipo_check CHECK ((tipo = ANY (ARRAY['texto'::text, 'textarea'::text, 'numero'::text, 'data'::text, 'booleano'::text, 'selecao'::text])));
ALTER TABLE public.chat_conversas ADD CONSTRAINT chat_conversas_conexao_id_wa_chat_id_key UNIQUE (conexao_id, wa_chat_id);
ALTER TABLE public.chat_conversas ADD CONSTRAINT chat_conversas_pkey PRIMARY KEY (id);
ALTER TABLE public.chat_mensagens ADD CONSTRAINT chat_mensagens_pkey PRIMARY KEY (id);
ALTER TABLE public.company_settings ADD CONSTRAINT company_settings_pkey PRIMARY KEY (id);
ALTER TABLE public.config_tema ADD CONSTRAINT config_tema_pkey PRIMARY KEY (id);
ALTER TABLE public.config_tema ADD CONSTRAINT config_tema_theme_check CHECK ((theme = ANY (ARRAY['light'::text, 'dark'::text, 'system'::text])));
ALTER TABLE public.config_whatsapp ADD CONSTRAINT config_whatsapp_pkey PRIMARY KEY (id);
ALTER TABLE public.construtoras ADD CONSTRAINT construtoras_pkey PRIMARY KEY (id);
ALTER TABLE public.construtoras ADD CONSTRAINT construtoras_tipo_check CHECK ((tipo = ANY (ARRAY['construtora'::text, 'proprietario'::text])));
ALTER TABLE public.conversations ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);
ALTER TABLE public.conversations ADD CONSTRAINT conversations_sender_type_check CHECK ((sender_type = ANY (ARRAY['lead'::text, 'agent'::text, 'system'::text])));
ALTER TABLE public.corretor_metas ADD CONSTRAINT corretor_metas_pkey PRIMARY KEY (id);
ALTER TABLE public.corretor_metas ADD CONSTRAINT corretor_metas_user_id_key UNIQUE (user_id);
ALTER TABLE public.empreendimentos ADD CONSTRAINT empreendimentos_pkey PRIMARY KEY (id);
ALTER TABLE public.formulario_documentos ADD CONSTRAINT formulario_documentos_pkey PRIMARY KEY (id);
ALTER TABLE public.formulario_etapas ADD CONSTRAINT formulario_etapas_pkey PRIMARY KEY (id);
ALTER TABLE public.formularios ADD CONSTRAINT formularios_pkey PRIMARY KEY (id);
ALTER TABLE public.funil_etapas ADD CONSTRAINT funil_etapas_pkey PRIMARY KEY (id);
ALTER TABLE public.lead_action_types ADD CONSTRAINT lead_action_types_pkey PRIMARY KEY (id);
ALTER TABLE public.lead_actions ADD CONSTRAINT lead_actions_pkey PRIMARY KEY (id);
ALTER TABLE public.lead_appointments ADD CONSTRAINT lead_appointments_pkey PRIMARY KEY (id);
ALTER TABLE public.lead_appointments ADD CONSTRAINT lead_appointments_status_check CHECK ((status = ANY (ARRAY['scheduled'::text, 'confirmed'::text, 'done'::text, 'cancelled'::text])));
ALTER TABLE public.lead_import_batches ADD CONSTRAINT lead_import_batches_pkey PRIMARY KEY (id);
ALTER TABLE public.lead_tag_assignments ADD CONSTRAINT lead_tag_assignments_lead_id_tag_id_key UNIQUE (lead_id, tag_id);
ALTER TABLE public.lead_tag_assignments ADD CONSTRAINT lead_tag_assignments_pkey PRIMARY KEY (id);
ALTER TABLE public.lead_tags ADD CONSTRAINT lead_tags_pkey PRIMARY KEY (id);
ALTER TABLE public.lead_tags ADD CONSTRAINT lead_tags_tenant_id_name_key UNIQUE (tenant_id, name);
ALTER TABLE public.leads ADD CONSTRAINT leads_pkey PRIMARY KEY (id);
ALTER TABLE public.leads ADD CONSTRAINT leads_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text, 'won'::text, 'lost'::text])));
ALTER TABLE public.pipeline_stages ADD CONSTRAINT pipeline_stages_pkey PRIMARY KEY (id);
ALTER TABLE public.pipelines ADD CONSTRAINT pipelines_pkey PRIMARY KEY (id);
ALTER TABLE public.plans ADD CONSTRAINT plans_pkey PRIMARY KEY (id);
ALTER TABLE public.plans ADD CONSTRAINT plans_slug_key UNIQUE (slug);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'gerente'::text, 'corretor'::text])));
ALTER TABLE public.redistribution_log ADD CONSTRAINT redistribution_log_pkey PRIMARY KEY (id);
ALTER TABLE public.redistribution_queue ADD CONSTRAINT redistribution_queue_pkey PRIMARY KEY (id);
ALTER TABLE public.redistribution_queue ADD CONSTRAINT redistribution_queue_rule_id_lead_id_status_key UNIQUE (rule_id, lead_id, status) DEFERRABLE;
ALTER TABLE public.redistribution_queue ADD CONSTRAINT redistribution_queue_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'assigned'::text, 'skipped'::text, 'error'::text])));
ALTER TABLE public.redistribution_rule_recipients ADD CONSTRAINT redistribution_rule_recipients_pkey PRIMARY KEY (id);
ALTER TABLE public.redistribution_rule_recipients ADD CONSTRAINT redistribution_rule_recipients_rule_id_user_id_key UNIQUE (rule_id, user_id);
ALTER TABLE public.redistribution_rules ADD CONSTRAINT redistribution_rules_check CHECK ((((scope = 'tenant'::text) AND (pipeline_id IS NULL)) OR ((scope = 'pipeline'::text) AND (pipeline_id IS NOT NULL))));
ALTER TABLE public.redistribution_rules ADD CONSTRAINT redistribution_rules_dias_inativo_check CHECK (((dias_inativo >= 1) AND (dias_inativo <= 365)));
ALTER TABLE public.redistribution_rules ADD CONSTRAINT redistribution_rules_lote_intervalo_min_check CHECK (((lote_intervalo_min >= 1) AND (lote_intervalo_min <= 1440)));
ALTER TABLE public.redistribution_rules ADD CONSTRAINT redistribution_rules_lote_tamanho_check CHECK (((lote_tamanho >= 1) AND (lote_tamanho <= 500)));
ALTER TABLE public.redistribution_rules ADD CONSTRAINT redistribution_rules_pkey PRIMARY KEY (id);
ALTER TABLE public.redistribution_rules ADD CONSTRAINT redistribution_rules_scope_check CHECK ((scope = ANY (ARRAY['tenant'::text, 'pipeline'::text])));
ALTER TABLE public.stage_tag_rules ADD CONSTRAINT stage_tag_rules_action_check CHECK ((action = ANY (ARRAY['add'::text, 'remove'::text])));
ALTER TABLE public.stage_tag_rules ADD CONSTRAINT stage_tag_rules_pkey PRIMARY KEY (id);
ALTER TABLE public.stage_tag_rules ADD CONSTRAINT stage_tag_rules_stage_id_tag_id_action_key UNIQUE (stage_id, tag_id, action);
ALTER TABLE public.tenant_members ADD CONSTRAINT tenant_members_pkey PRIMARY KEY (id);
ALTER TABLE public.tenant_members ADD CONSTRAINT tenant_members_tenant_id_user_id_key UNIQUE (tenant_id, user_id);
ALTER TABLE public.tenants ADD CONSTRAINT tenants_pkey PRIMARY KEY (id);
ALTER TABLE public.tenants ADD CONSTRAINT tenants_slug_key UNIQUE (slug);
ALTER TABLE public.user_notification_settings ADD CONSTRAINT user_notification_settings_pkey PRIMARY KEY (id);
ALTER TABLE public.user_notification_settings ADD CONSTRAINT user_notification_settings_user_id_key UNIQUE (user_id);
ALTER TABLE public.user_permissions ADD CONSTRAINT user_permissions_pkey PRIMARY KEY (id);
ALTER TABLE public.user_permissions ADD CONSTRAINT user_permissions_user_id_permission_key UNIQUE (user_id, permission);
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);
ALTER TABLE public.valores_campos_personalizados ADD CONSTRAINT valores_campos_personalizados_lead_id_campo_chave_key UNIQUE (lead_id, campo_chave);
ALTER TABLE public.valores_campos_personalizados ADD CONSTRAINT valores_campos_personalizados_pkey PRIMARY KEY (id);
ALTER TABLE public.webhook_endpoints ADD CONSTRAINT webhook_endpoints_pkey PRIMARY KEY (id);
ALTER TABLE public.webhook_logs ADD CONSTRAINT webhook_logs_pkey PRIMARY KEY (id);
ALTER TABLE public.webhook_outbox ADD CONSTRAINT webhook_outbox_pkey PRIMARY KEY (id);
ALTER TABLE public.whatsapp_conexoes ADD CONSTRAINT whatsapp_conexoes_pkey PRIMARY KEY (id);

-- FOREIGN KEYS
ALTER TABLE public.activity_log ADD CONSTRAINT activity_log_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
ALTER TABLE public.activity_log ADD CONSTRAINT activity_log_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.activity_log ADD CONSTRAINT activity_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id);
ALTER TABLE public.api_keys ADD CONSTRAINT api_keys_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.api_keys ADD CONSTRAINT api_keys_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.automacao_agenda ADD CONSTRAINT automacao_agenda_execucao_id_fkey FOREIGN KEY (execucao_id) REFERENCES automacao_execucoes(id) ON DELETE CASCADE;
ALTER TABLE public.automacao_agenda ADD CONSTRAINT automacao_agenda_passo_id_fkey FOREIGN KEY (passo_id) REFERENCES automacao_passos(id) ON DELETE CASCADE;
ALTER TABLE public.automacao_agenda ADD CONSTRAINT automacao_agenda_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.automacao_execucoes ADD CONSTRAINT automacao_execucoes_automacao_id_fkey FOREIGN KEY (automacao_id) REFERENCES automacoes(id) ON DELETE CASCADE;
ALTER TABLE public.automacao_execucoes ADD CONSTRAINT automacao_execucoes_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
ALTER TABLE public.automacao_execucoes ADD CONSTRAINT automacao_execucoes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.automacao_passos ADD CONSTRAINT automacao_passos_automacao_id_fkey FOREIGN KEY (automacao_id) REFERENCES automacoes(id) ON DELETE CASCADE;
ALTER TABLE public.automacao_passos ADD CONSTRAINT automacao_passos_on_no_reply_stage_id_fkey FOREIGN KEY (on_no_reply_stage_id) REFERENCES pipeline_stages(id) ON DELETE SET NULL;
ALTER TABLE public.automacao_passos ADD CONSTRAINT automacao_passos_on_reply_stage_id_fkey FOREIGN KEY (on_reply_stage_id) REFERENCES pipeline_stages(id) ON DELETE SET NULL;
ALTER TABLE public.automacoes ADD CONSTRAINT automacoes_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.automacoes ADD CONSTRAINT automacoes_pipeline_id_fkey FOREIGN KEY (pipeline_id) REFERENCES pipelines(id) ON DELETE CASCADE;
ALTER TABLE public.automacoes ADD CONSTRAINT automacoes_stage_id_fkey FOREIGN KEY (stage_id) REFERENCES pipeline_stages(id) ON DELETE CASCADE;
ALTER TABLE public.automacoes ADD CONSTRAINT automacoes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.campos_personalizados ADD CONSTRAINT campos_personalizados_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.chat_conversas ADD CONSTRAINT chat_conversas_conexao_id_fkey FOREIGN KEY (conexao_id) REFERENCES whatsapp_conexoes(id) ON DELETE CASCADE;
ALTER TABLE public.chat_conversas ADD CONSTRAINT chat_conversas_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL;
ALTER TABLE public.chat_conversas ADD CONSTRAINT chat_conversas_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.chat_mensagens ADD CONSTRAINT chat_mensagens_conversa_id_fkey FOREIGN KEY (conversa_id) REFERENCES chat_conversas(id) ON DELETE CASCADE;
ALTER TABLE public.chat_mensagens ADD CONSTRAINT chat_mensagens_enviado_por_fkey FOREIGN KEY (enviado_por) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.chat_mensagens ADD CONSTRAINT chat_mensagens_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.company_settings ADD CONSTRAINT company_settings_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.config_tema ADD CONSTRAINT config_tema_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.config_whatsapp ADD CONSTRAINT config_whatsapp_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.construtoras ADD CONSTRAINT construtoras_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.conversations ADD CONSTRAINT conversations_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_sent_by_fkey FOREIGN KEY (sent_by) REFERENCES profiles(id);
ALTER TABLE public.conversations ADD CONSTRAINT conversations_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.corretor_metas ADD CONSTRAINT corretor_metas_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.corretor_metas ADD CONSTRAINT corretor_metas_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.empreendimentos ADD CONSTRAINT empreendimentos_construtora_id_fkey FOREIGN KEY (construtora_id) REFERENCES construtoras(id) ON DELETE SET NULL;
ALTER TABLE public.empreendimentos ADD CONSTRAINT empreendimentos_responsible_agent_fkey FOREIGN KEY (responsible_agent) REFERENCES profiles(id);
ALTER TABLE public.empreendimentos ADD CONSTRAINT empreendimentos_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.formulario_documentos ADD CONSTRAINT formulario_documentos_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES formularios(id) ON DELETE CASCADE;
ALTER TABLE public.formulario_documentos ADD CONSTRAINT formulario_documentos_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.formulario_documentos ADD CONSTRAINT formulario_documentos_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.formulario_etapas ADD CONSTRAINT formulario_etapas_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.formularios ADD CONSTRAINT formularios_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES profiles(id);
ALTER TABLE public.formularios ADD CONSTRAINT formularios_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.formularios ADD CONSTRAINT formularios_empreendimento_id_fkey FOREIGN KEY (empreendimento_id) REFERENCES empreendimentos(id) ON DELETE SET NULL;
ALTER TABLE public.formularios ADD CONSTRAINT formularios_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
ALTER TABLE public.formularios ADD CONSTRAINT formularios_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.funil_etapas ADD CONSTRAINT funil_etapas_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.lead_tag_assignments ADD CONSTRAINT lead_tag_assignments_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES lead_tags(id) ON DELETE CASCADE;
ALTER TABLE public.leads ADD CONSTRAINT leads_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES profiles(id);
ALTER TABLE public.leads ADD CONSTRAINT leads_import_batch_id_fkey FOREIGN KEY (import_batch_id) REFERENCES lead_import_batches(id) ON DELETE CASCADE;
ALTER TABLE public.leads ADD CONSTRAINT leads_property_id_fkey FOREIGN KEY (property_id) REFERENCES empreendimentos(id);
ALTER TABLE public.leads ADD CONSTRAINT leads_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.pipeline_stages ADD CONSTRAINT pipeline_stages_pipeline_id_fkey FOREIGN KEY (pipeline_id) REFERENCES pipelines(id) ON DELETE CASCADE;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES profiles(id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.redistribution_log ADD CONSTRAINT redistribution_log_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL;
ALTER TABLE public.redistribution_log ADD CONSTRAINT redistribution_log_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES redistribution_rules(id) ON DELETE SET NULL;
ALTER TABLE public.redistribution_log ADD CONSTRAINT redistribution_log_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.redistribution_queue ADD CONSTRAINT redistribution_queue_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
ALTER TABLE public.redistribution_queue ADD CONSTRAINT redistribution_queue_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES redistribution_rules(id) ON DELETE CASCADE;
ALTER TABLE public.redistribution_queue ADD CONSTRAINT redistribution_queue_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.redistribution_rule_recipients ADD CONSTRAINT redistribution_rule_recipients_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES redistribution_rules(id) ON DELETE CASCADE;
ALTER TABLE public.redistribution_rule_recipients ADD CONSTRAINT redistribution_rule_recipients_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.redistribution_rules ADD CONSTRAINT redistribution_rules_pipeline_id_fkey FOREIGN KEY (pipeline_id) REFERENCES pipelines(id) ON DELETE CASCADE;
ALTER TABLE public.redistribution_rules ADD CONSTRAINT redistribution_rules_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.stage_tag_rules ADD CONSTRAINT stage_tag_rules_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.stage_tag_rules ADD CONSTRAINT stage_tag_rules_pipeline_id_fkey FOREIGN KEY (pipeline_id) REFERENCES pipelines(id) ON DELETE CASCADE;
ALTER TABLE public.stage_tag_rules ADD CONSTRAINT stage_tag_rules_stage_id_fkey FOREIGN KEY (stage_id) REFERENCES pipeline_stages(id) ON DELETE CASCADE;
ALTER TABLE public.stage_tag_rules ADD CONSTRAINT stage_tag_rules_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES lead_tags(id) ON DELETE CASCADE;
ALTER TABLE public.stage_tag_rules ADD CONSTRAINT stage_tag_rules_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.tenant_members ADD CONSTRAINT tenant_members_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.tenant_members ADD CONSTRAINT tenant_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.user_permissions ADD CONSTRAINT user_permissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.valores_campos_personalizados ADD CONSTRAINT valores_campos_personalizados_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
ALTER TABLE public.valores_campos_personalizados ADD CONSTRAINT valores_campos_personalizados_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.webhook_endpoints ADD CONSTRAINT webhook_endpoints_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.webhook_endpoints ADD CONSTRAINT webhook_endpoints_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.webhook_logs ADD CONSTRAINT webhook_logs_api_key_id_fkey FOREIGN KEY (api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL;
ALTER TABLE public.webhook_logs ADD CONSTRAINT webhook_logs_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id);
ALTER TABLE public.whatsapp_conexoes ADD CONSTRAINT whatsapp_conexoes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE public.whatsapp_conexoes ADD CONSTRAINT whatsapp_conexoes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- INDEXES (non pk/unique auto)
CREATE UNIQUE INDEX activity_log_pkey ON public.activity_log USING btree (id);
CREATE INDEX idx_activity_log_tenant_id ON public.activity_log USING btree (tenant_id);
CREATE UNIQUE INDEX api_keys_pkey ON public.api_keys USING btree (id);
CREATE INDEX idx_api_keys_key_hash ON public.api_keys USING btree (key_hash);
CREATE INDEX idx_api_keys_tenant_id ON public.api_keys USING btree (tenant_id);
CREATE UNIQUE INDEX automacao_agenda_pkey ON public.automacao_agenda USING btree (id);
CREATE INDEX idx_agenda_due ON public.automacao_agenda USING btree (tenant_id, status, enviar_em);
CREATE INDEX idx_agenda_execucao ON public.automacao_agenda USING btree (execucao_id);
CREATE UNIQUE INDEX automacao_execucoes_pkey ON public.automacao_execucoes USING btree (id);
CREATE INDEX idx_execucoes_lead ON public.automacao_execucoes USING btree (lead_id);
CREATE INDEX idx_execucoes_status ON public.automacao_execucoes USING btree (status) WHERE (status = 'ativa'::automacao_execucao_status);
CREATE INDEX idx_execucoes_tenant ON public.automacao_execucoes USING btree (tenant_id);
CREATE UNIQUE INDEX automacao_passos_automacao_id_ordem_key ON public.automacao_passos USING btree (automacao_id, ordem);
CREATE UNIQUE INDEX automacao_passos_pkey ON public.automacao_passos USING btree (id);
CREATE INDEX idx_automacao_passos_automacao ON public.automacao_passos USING btree (automacao_id);
CREATE UNIQUE INDEX automacoes_pkey ON public.automacoes USING btree (id);
CREATE INDEX idx_automacoes_stage ON public.automacoes USING btree (stage_id) WHERE (ativo = true);
CREATE INDEX idx_automacoes_tenant ON public.automacoes USING btree (tenant_id);
CREATE UNIQUE INDEX campos_personalizados_pkey ON public.campos_personalizados USING btree (id);
CREATE UNIQUE INDEX campos_personalizados_tenant_id_chave_key ON public.campos_personalizados USING btree (tenant_id, chave);
CREATE INDEX idx_campos_cp_tenant_ativo_ordem ON public.campos_personalizados USING btree (tenant_id, ativo, ordem);
CREATE UNIQUE INDEX chat_conversas_conexao_id_wa_chat_id_key ON public.chat_conversas USING btree (conexao_id, wa_chat_id);
CREATE UNIQUE INDEX chat_conversas_pkey ON public.chat_conversas USING btree (id);
CREATE INDEX idx_conv_lead ON public.chat_conversas USING btree (lead_id);
CREATE INDEX idx_conv_recent ON public.chat_conversas USING btree (tenant_id, ultima_mensagem_em DESC);
CREATE INDEX idx_conv_tenant ON public.chat_conversas USING btree (tenant_id);
CREATE UNIQUE INDEX chat_mensagens_pkey ON public.chat_mensagens USING btree (id);
CREATE INDEX idx_msg_conversa ON public.chat_mensagens USING btree (conversa_id, criado_em DESC);
CREATE INDEX idx_msg_tenant ON public.chat_mensagens USING btree (tenant_id);
CREATE UNIQUE INDEX company_settings_pkey ON public.company_settings USING btree (id);
CREATE UNIQUE INDEX config_tema_pkey ON public.config_tema USING btree (id);
CREATE UNIQUE INDEX config_whatsapp_pkey ON public.config_whatsapp USING btree (id);
CREATE UNIQUE INDEX construtoras_pkey ON public.construtoras USING btree (id);
CREATE INDEX idx_construtoras_tenant_id ON public.construtoras USING btree (tenant_id);
CREATE UNIQUE INDEX conversations_pkey ON public.conversations USING btree (id);
CREATE INDEX idx_conversations_tenant_id ON public.conversations USING btree (tenant_id);
CREATE UNIQUE INDEX corretor_metas_pkey ON public.corretor_metas USING btree (id);
CREATE UNIQUE INDEX corretor_metas_user_id_key ON public.corretor_metas USING btree (user_id);
CREATE INDEX idx_corretor_metas_tenant_id ON public.corretor_metas USING btree (tenant_id);
CREATE UNIQUE INDEX empreendimentos_pkey ON public.empreendimentos USING btree (id);
CREATE INDEX idx_empreendimentos_tenant_id ON public.empreendimentos USING btree (tenant_id);
CREATE UNIQUE INDEX formulario_documentos_pkey ON public.formulario_documentos USING btree (id);
CREATE INDEX idx_formulario_documentos_formulario_id ON public.formulario_documentos USING btree (formulario_id);
CREATE INDEX idx_formulario_documentos_tenant_id ON public.formulario_documentos USING btree (tenant_id);
CREATE UNIQUE INDEX formulario_etapas_pkey ON public.formulario_etapas USING btree (id);
CREATE UNIQUE INDEX formularios_pkey ON public.formularios USING btree (id);
CREATE INDEX idx_formularios_created_by ON public.formularios USING btree (created_by);
CREATE INDEX idx_formularios_empreendimento_id ON public.formularios USING btree (empreendimento_id);
CREATE INDEX idx_formularios_status ON public.formularios USING btree (status);
CREATE INDEX idx_formularios_tenant_id ON public.formularios USING btree (tenant_id);
CREATE UNIQUE INDEX funil_etapas_pkey ON public.funil_etapas USING btree (id);
CREATE INDEX idx_funil_etapas_tenant_id ON public.funil_etapas USING btree (tenant_id);
CREATE INDEX idx_lead_action_types_tenant ON public.lead_action_types USING btree (tenant_id, order_index);
CREATE UNIQUE INDEX lead_action_types_pkey ON public.lead_action_types USING btree (id);
CREATE INDEX idx_lead_actions_assigned ON public.lead_actions USING btree (assigned_to, scheduled_at);
CREATE INDEX idx_lead_actions_lead ON public.lead_actions USING btree (lead_id);
CREATE INDEX idx_lead_actions_tenant_scheduled ON public.lead_actions USING btree (tenant_id, scheduled_at);
CREATE UNIQUE INDEX lead_actions_pkey ON public.lead_actions USING btree (id);
CREATE INDEX lead_appointments_lead_idx ON public.lead_appointments USING btree (lead_id);
CREATE UNIQUE INDEX lead_appointments_pkey ON public.lead_appointments USING btree (id);
CREATE INDEX lead_appointments_reminders_idx ON public.lead_appointments USING btree (scheduled_at) WHERE ((status = 'scheduled'::text) AND ((reminder_24h_sent = false) OR (reminder_2h_sent = false)));
CREATE INDEX lead_appointments_tenant_sched_idx ON public.lead_appointments USING btree (tenant_id, scheduled_at);
CREATE INDEX idx_lead_import_batches_tenant_created ON public.lead_import_batches USING btree (tenant_id, created_at DESC);
CREATE UNIQUE INDEX lead_import_batches_pkey ON public.lead_import_batches USING btree (id);
CREATE INDEX idx_lead_tag_assignments_lead_id ON public.lead_tag_assignments USING btree (lead_id);
CREATE INDEX idx_lead_tag_assignments_tag_id ON public.lead_tag_assignments USING btree (tag_id);
CREATE INDEX idx_lead_tag_assignments_tenant_id ON public.lead_tag_assignments USING btree (tenant_id);
CREATE UNIQUE INDEX lead_tag_assignments_lead_id_tag_id_key ON public.lead_tag_assignments USING btree (lead_id, tag_id);
CREATE UNIQUE INDEX lead_tag_assignments_pkey ON public.lead_tag_assignments USING btree (id);
CREATE UNIQUE INDEX lead_tags_pkey ON public.lead_tags USING btree (id);
CREATE UNIQUE INDEX lead_tags_tenant_id_name_key ON public.lead_tags USING btree (tenant_id, name);
CREATE INDEX idx_leads_import_batch ON public.leads USING btree (import_batch_id) WHERE (import_batch_id IS NOT NULL);
CREATE UNIQUE INDEX idx_leads_phone_normalized_per_tenant ON public.leads USING btree (tenant_id, phone_normalized);
CREATE INDEX idx_leads_property_id ON public.leads USING btree (property_id);
CREATE INDEX idx_leads_status ON public.leads USING btree (status);
CREATE INDEX idx_leads_tenant_assigned_status ON public.leads USING btree (tenant_id, assigned_to, status);
CREATE INDEX idx_leads_tenant_assigned_to ON public.leads USING btree (tenant_id, assigned_to);
CREATE INDEX idx_leads_tenant_closed_at ON public.leads USING btree (tenant_id, closed_at) WHERE (status = 'won'::text);
CREATE INDEX idx_leads_tenant_created_at ON public.leads USING btree (tenant_id, created_at DESC);
CREATE INDEX idx_leads_tenant_source ON public.leads USING btree (tenant_id, source);
CREATE INDEX idx_leads_tenant_stage ON public.leads USING btree (tenant_id, stage);
CREATE INDEX idx_leads_tenant_stage_status ON public.leads USING btree (tenant_id, stage, status);
CREATE INDEX idx_leads_tenant_status ON public.leads USING btree (tenant_id, status);
CREATE INDEX idx_leads_tenant_status_stage ON public.leads USING btree (tenant_id, status, stage);
CREATE INDEX idx_leads_tenant_updated_at ON public.leads USING btree (tenant_id, updated_at DESC);
CREATE INDEX leads_pipeline_idx ON public.leads USING btree (pipeline_id);
CREATE UNIQUE INDEX leads_pkey ON public.leads USING btree (id);
CREATE INDEX leads_stage_idx ON public.leads USING btree (stage_id);
CREATE INDEX pipeline_stages_pipeline_idx ON public.pipeline_stages USING btree (pipeline_id, sort_order);
CREATE UNIQUE INDEX pipeline_stages_pkey ON public.pipeline_stages USING btree (id);
CREATE INDEX pipeline_stages_tenant_idx ON public.pipeline_stages USING btree (tenant_id);
CREATE UNIQUE INDEX pipelines_one_main_per_tenant ON public.pipelines USING btree (tenant_id) WHERE is_main;
CREATE UNIQUE INDEX pipelines_pkey ON public.pipelines USING btree (id);
CREATE INDEX pipelines_tenant_idx ON public.pipelines USING btree (tenant_id, sort_order);
CREATE UNIQUE INDEX plans_pkey ON public.plans USING btree (id);
CREATE UNIQUE INDEX plans_slug_key ON public.plans USING btree (slug);
CREATE UNIQUE INDEX profiles_pkey ON public.profiles USING btree (id);
CREATE UNIQUE INDEX redistribution_log_pkey ON public.redistribution_log USING btree (id);
CREATE INDEX redistribution_log_rule ON public.redistribution_log USING btree (rule_id, criado_em DESC);
CREATE INDEX redistribution_log_tenant_date ON public.redistribution_log USING btree (tenant_id, criado_em DESC);
CREATE UNIQUE INDEX redistribution_queue_pkey ON public.redistribution_queue USING btree (id);
CREATE UNIQUE INDEX redistribution_queue_rule_id_lead_id_status_key ON public.redistribution_queue USING btree (rule_id, lead_id, status);
CREATE INDEX redistribution_queue_rule_status ON public.redistribution_queue USING btree (rule_id, status, enqueued_at);
CREATE INDEX redistribution_queue_tenant ON public.redistribution_queue USING btree (tenant_id);
CREATE INDEX redistribution_recipients_rule ON public.redistribution_rule_recipients USING btree (rule_id, ordem);
CREATE UNIQUE INDEX redistribution_rule_recipients_pkey ON public.redistribution_rule_recipients USING btree (id);
CREATE UNIQUE INDEX redistribution_rule_recipients_rule_id_user_id_key ON public.redistribution_rule_recipients USING btree (rule_id, user_id);
CREATE UNIQUE INDEX redistribution_rules_one_per_pipeline ON public.redistribution_rules USING btree (tenant_id, pipeline_id) WHERE (scope = 'pipeline'::text);
CREATE UNIQUE INDEX redistribution_rules_one_tenant_scope ON public.redistribution_rules USING btree (tenant_id) WHERE (scope = 'tenant'::text);
CREATE UNIQUE INDEX redistribution_rules_pkey ON public.redistribution_rules USING btree (id);
CREATE INDEX idx_stage_tag_rules_stage ON public.stage_tag_rules USING btree (stage_id);
CREATE INDEX idx_stage_tag_rules_tenant ON public.stage_tag_rules USING btree (tenant_id);
CREATE UNIQUE INDEX stage_tag_rules_pkey ON public.stage_tag_rules USING btree (id);
CREATE UNIQUE INDEX stage_tag_rules_stage_id_tag_id_action_key ON public.stage_tag_rules USING btree (stage_id, tag_id, action);
CREATE INDEX idx_tenant_members_tenant_id ON public.tenant_members USING btree (tenant_id);
CREATE INDEX idx_tenant_members_user_id ON public.tenant_members USING btree (user_id);
CREATE UNIQUE INDEX tenant_members_pkey ON public.tenant_members USING btree (id);
CREATE UNIQUE INDEX tenant_members_tenant_id_user_id_key ON public.tenant_members USING btree (tenant_id, user_id);
CREATE UNIQUE INDEX tenants_pkey ON public.tenants USING btree (id);
CREATE UNIQUE INDEX tenants_slug_key ON public.tenants USING btree (slug);
CREATE UNIQUE INDEX user_notification_settings_pkey ON public.user_notification_settings USING btree (id);
CREATE UNIQUE INDEX user_notification_settings_user_id_key ON public.user_notification_settings USING btree (user_id);
CREATE UNIQUE INDEX user_permissions_pkey ON public.user_permissions USING btree (id);
CREATE UNIQUE INDEX user_permissions_user_id_permission_key ON public.user_permissions USING btree (user_id, permission);
CREATE UNIQUE INDEX user_roles_pkey ON public.user_roles USING btree (id);
CREATE UNIQUE INDEX user_roles_user_id_role_key ON public.user_roles USING btree (user_id, role);
CREATE INDEX idx_valores_cp_lead ON public.valores_campos_personalizados USING btree (lead_id);
CREATE INDEX idx_valores_cp_tenant ON public.valores_campos_personalizados USING btree (tenant_id);
CREATE UNIQUE INDEX valores_campos_personalizados_lead_id_campo_chave_key ON public.valores_campos_personalizados USING btree (lead_id, campo_chave);
CREATE UNIQUE INDEX valores_campos_personalizados_pkey ON public.valores_campos_personalizados USING btree (id);
CREATE INDEX idx_webhook_endpoints_tenant_id ON public.webhook_endpoints USING btree (tenant_id);
CREATE UNIQUE INDEX webhook_endpoints_pkey ON public.webhook_endpoints USING btree (id);
CREATE INDEX idx_webhook_logs_api_key_id ON public.webhook_logs USING btree (api_key_id);
CREATE INDEX idx_webhook_logs_created_at ON public.webhook_logs USING btree (created_at DESC);
CREATE INDEX idx_webhook_logs_tenant_id ON public.webhook_logs USING btree (tenant_id);
CREATE UNIQUE INDEX webhook_logs_pkey ON public.webhook_logs USING btree (id);
CREATE INDEX webhook_outbox_pending_idx ON public.webhook_outbox USING btree (next_attempt_at) WHERE (dispatched_at IS NULL);
CREATE UNIQUE INDEX webhook_outbox_pkey ON public.webhook_outbox USING btree (id);
CREATE INDEX idx_wa_tenant ON public.whatsapp_conexoes USING btree (tenant_id);
CREATE INDEX idx_wa_user ON public.whatsapp_conexoes USING btree (user_id);
CREATE UNIQUE INDEX whatsapp_conexoes_pkey ON public.whatsapp_conexoes USING btree (id);

-- RLS ENABLE
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automacao_agenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automacao_execucoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automacao_passos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campos_personalizados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_conversas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_mensagens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.config_tema ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.config_whatsapp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.construtoras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corretor_metas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.empreendimentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formulario_documentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formulario_etapas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formularios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.funil_etapas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_action_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_tag_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redistribution_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redistribution_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redistribution_rule_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redistribution_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_tag_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.valores_campos_personalizados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_conexoes ENABLE ROW LEVEL SECURITY;

-- POLICIES
CREATE POLICY "Platform admin full access activity_log" ON public.activity_log AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant members can create activity_log" ON public.activity_log AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view activity_log" ON public.activity_log AS PERMISSIVE FOR SELECT TO public USING (((tenant_id = ANY (get_user_tenant_ids(auth.uid()))) AND (is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid()) OR (EXISTS ( SELECT 1
   FROM leads l
  WHERE ((l.id = activity_log.lead_id) AND ((l.assigned_to = auth.uid()) OR (l.assigned_to IS NULL))))))));
CREATE POLICY "Platform admin full access api_keys" ON public.api_keys AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admins can manage api_keys" ON public.api_keys AS PERMISSIVE FOR ALL TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can view api_keys" ON public.api_keys AS PERMISSIVE FOR SELECT TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY agenda_admin_manage ON public.automacao_agenda AS PERMISSIVE FOR ALL TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id)) WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY agenda_tenant_select ON public.automacao_agenda AS PERMISSIVE FOR SELECT TO authenticated USING (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY execucoes_admin_manage ON public.automacao_execucoes AS PERMISSIVE FOR ALL TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id)) WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY execucoes_tenant_select ON public.automacao_execucoes AS PERMISSIVE FOR SELECT TO authenticated USING (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY passos_admin_manage ON public.automacao_passos AS PERMISSIVE FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
   FROM automacoes a
  WHERE ((a.id = automacao_passos.automacao_id) AND is_tenant_admin_or_manager(auth.uid(), a.tenant_id))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM automacoes a
  WHERE ((a.id = automacao_passos.automacao_id) AND is_tenant_admin_or_manager(auth.uid(), a.tenant_id)))));
CREATE POLICY passos_tenant_select ON public.automacao_passos AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM automacoes a
  WHERE ((a.id = automacao_passos.automacao_id) AND user_belongs_to_tenant(auth.uid(), a.tenant_id)))));
CREATE POLICY automacoes_admin_manage ON public.automacoes AS PERMISSIVE FOR ALL TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id)) WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY automacoes_tenant_select ON public.automacoes AS PERMISSIVE FOR SELECT TO authenticated USING (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY "tenant members manage campos_personalizados" ON public.campos_personalizados AS PERMISSIVE FOR ALL TO authenticated USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid())))) WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY conv_insert ON public.chat_conversas AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY conv_select ON public.chat_conversas AS PERMISSIVE FOR SELECT TO public USING (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY conv_update ON public.chat_conversas AS PERMISSIVE FOR UPDATE TO authenticated USING (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY msg_insert ON public.chat_mensagens AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY msg_select ON public.chat_mensagens AS PERMISSIVE FOR SELECT TO public USING (user_belongs_to_tenant(auth.uid(), tenant_id));
CREATE POLICY "Platform admin full access company_settings" ON public.company_settings AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admins can manage company_settings" ON public.company_settings AS PERMISSIVE FOR ALL TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can view company_settings" ON public.company_settings AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Users can manage own theme" ON public.config_tema AS PERMISSIVE FOR ALL TO authenticated USING ((auth.uid() = id));
CREATE POLICY "Users can view own theme" ON public.config_tema AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = id));
CREATE POLICY "Platform admin full access config_whatsapp" ON public.config_whatsapp AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admins can manage config_whatsapp" ON public.config_whatsapp AS PERMISSIVE FOR ALL TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can view config_whatsapp" ON public.config_whatsapp AS PERMISSIVE FOR SELECT TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Platform admin full access construtoras" ON public.construtoras AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete construtoras" ON public.construtoras AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can create construtoras" ON public.construtoras AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can update construtoras" ON public.construtoras AS PERMISSIVE FOR UPDATE TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view construtoras" ON public.construtoras AS PERMISSIVE FOR SELECT TO authenticated USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access conversations" ON public.conversations AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant members can create conversations" ON public.conversations AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view conversations" ON public.conversations AS PERMISSIVE FOR SELECT TO public USING (((tenant_id = ANY (get_user_tenant_ids(auth.uid()))) AND (is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid()) OR (EXISTS ( SELECT 1
   FROM leads l
  WHERE ((l.id = conversations.lead_id) AND ((l.assigned_to = auth.uid()) OR (l.assigned_to IS NULL))))))));
CREATE POLICY "Platform admin full access corretor_metas" ON public.corretor_metas AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admins can manage metas" ON public.corretor_metas AS PERMISSIVE FOR ALL TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can view own metas" ON public.corretor_metas AS PERMISSIVE FOR SELECT TO public USING (((tenant_id = ANY (get_user_tenant_ids(auth.uid()))) AND ((user_id = auth.uid()) OR is_tenant_admin_or_manager(auth.uid(), tenant_id))));
CREATE POLICY "Anon can view available empreendimentos" ON public.empreendimentos AS PERMISSIVE FOR SELECT TO anon USING ((status = 'disponivel'::text));
CREATE POLICY "Platform admin full access empreendimentos" ON public.empreendimentos AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete empreendimentos" ON public.empreendimentos AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can create empreendimentos" ON public.empreendimentos AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can update empreendimentos" ON public.empreendimentos AS PERMISSIVE FOR UPDATE TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view empreendimentos" ON public.empreendimentos AS PERMISSIVE FOR SELECT TO authenticated USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access formulario_documentos" ON public.formulario_documentos AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete formulario_documentos" ON public.formulario_documentos AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can create formulario_documentos" ON public.formulario_documentos AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view formulario_documentos" ON public.formulario_documentos AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access formulario_etapas" ON public.formulario_etapas AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admins can create formulario_etapas" ON public.formulario_etapas AS PERMISSIVE FOR INSERT TO public WITH CHECK (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can delete formulario_etapas" ON public.formulario_etapas AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can update formulario_etapas" ON public.formulario_etapas AS PERMISSIVE FOR UPDATE TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can view formulario_etapas" ON public.formulario_etapas AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access formularios" ON public.formularios AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete formularios" ON public.formularios AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can create formularios" ON public.formularios AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can update formularios" ON public.formularios AS PERMISSIVE FOR UPDATE TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view formularios" ON public.formularios AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access funil_etapas" ON public.funil_etapas AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admins can create funil_etapas" ON public.funil_etapas AS PERMISSIVE FOR INSERT TO public WITH CHECK (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can delete funil_etapas" ON public.funil_etapas AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can update funil_etapas" ON public.funil_etapas AS PERMISSIVE FOR UPDATE TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can view funil_etapas" ON public.funil_etapas AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access lead_action_types" ON public.lead_action_types AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admins can delete lead_action_types" ON public.lead_action_types AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can insert lead_action_types" ON public.lead_action_types AS PERMISSIVE FOR INSERT TO public WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can update lead_action_types" ON public.lead_action_types AS PERMISSIVE FOR UPDATE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can view lead_action_types" ON public.lead_action_types AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access lead_actions" ON public.lead_actions AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete lead_actions" ON public.lead_actions AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can create lead_actions" ON public.lead_actions AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can update lead_actions" ON public.lead_actions AS PERMISSIVE FOR UPDATE TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view lead_actions" ON public.lead_actions AS PERMISSIVE FOR SELECT TO public USING (((tenant_id = ANY (get_user_tenant_ids(auth.uid()))) AND (is_tenant_admin_or_manager(auth.uid(), tenant_id) OR (assigned_to = auth.uid()) OR (assigned_to IS NULL) OR (EXISTS ( SELECT 1
   FROM leads l
  WHERE ((l.id = lead_actions.lead_id) AND ((l.assigned_to = auth.uid()) OR (l.assigned_to IS NULL))))))));
CREATE POLICY "Platform admin full access lead_appointments" ON public.lead_appointments AS PERMISSIVE FOR ALL TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete lead_appointments" ON public.lead_appointments AS PERMISSIVE FOR DELETE TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can create lead_appointments" ON public.lead_appointments AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can update lead_appointments" ON public.lead_appointments AS PERMISSIVE FOR UPDATE TO authenticated USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view lead_appointments" ON public.lead_appointments AS PERMISSIVE FOR SELECT TO authenticated USING (((tenant_id = ANY (get_user_tenant_ids(auth.uid()))) AND (is_tenant_admin_or_manager(auth.uid(), tenant_id) OR (EXISTS ( SELECT 1
   FROM leads l
  WHERE ((l.id = lead_appointments.lead_id) AND ((l.assigned_to = auth.uid()) OR (l.assigned_to IS NULL))))))));
CREATE POLICY "Platform admin full access lead_import_batches" ON public.lead_import_batches AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete import batches" ON public.lead_import_batches AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can create import batches" ON public.lead_import_batches AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can update own import batches" ON public.lead_import_batches AS PERMISSIVE FOR UPDATE TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view import batches" ON public.lead_import_batches AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access lead_tag_assignments" ON public.lead_tag_assignments AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant members can create lead_tag_assignments" ON public.lead_tag_assignments AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can delete lead_tag_assignments" ON public.lead_tag_assignments AS PERMISSIVE FOR DELETE TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view lead_tag_assignments" ON public.lead_tag_assignments AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access lead_tags" ON public.lead_tags AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete lead_tags" ON public.lead_tags AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can insert lead_tags" ON public.lead_tags AS PERMISSIVE FOR INSERT TO public WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can update lead_tags" ON public.lead_tags AS PERMISSIVE FOR UPDATE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can view lead_tags" ON public.lead_tags AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access leads" ON public.leads AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete leads" ON public.leads AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can create leads" ON public.leads AS PERMISSIVE FOR INSERT TO public WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can update leads" ON public.leads AS PERMISSIVE FOR UPDATE TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Tenant members can view leads" ON public.leads AS PERMISSIVE FOR SELECT TO authenticated USING (((tenant_id = ANY (get_user_tenant_ids(auth.uid()))) AND (is_tenant_admin_or_manager(auth.uid(), tenant_id) OR (assigned_to = auth.uid()))));
CREATE POLICY "Platform admin full access pipeline_stages" ON public.pipeline_stages AS PERMISSIVE FOR ALL TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete pipeline_stages" ON public.pipeline_stages AS PERMISSIVE FOR DELETE TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can insert pipeline_stages" ON public.pipeline_stages AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can update pipeline_stages" ON public.pipeline_stages AS PERMISSIVE FOR UPDATE TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can view pipeline_stages" ON public.pipeline_stages AS PERMISSIVE FOR SELECT TO authenticated USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access pipelines" ON public.pipelines AS PERMISSIVE FOR ALL TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager can delete pipelines" ON public.pipelines AS PERMISSIVE FOR DELETE TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can insert pipelines" ON public.pipelines AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager can update pipelines" ON public.pipelines AS PERMISSIVE FOR UPDATE TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant members can view pipelines" ON public.pipelines AS PERMISSIVE FOR SELECT TO authenticated USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Anyone can view plans" ON public.plans AS PERMISSIVE FOR SELECT TO public USING (true);
CREATE POLICY "Admins can delete profiles" ON public.profiles AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update any profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING (is_admin_or_manager(auth.uid())) WITH CHECK (is_admin_or_manager(auth.uid()));
CREATE POLICY "Managers can view all profiles" ON public.profiles AS PERMISSIVE FOR SELECT TO public USING (is_admin_or_manager(auth.uid()));
CREATE POLICY "Platform admin can view all profiles" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant members can view colleague profiles" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING ((id IN ( SELECT tm.user_id
   FROM tenant_members tm
  WHERE ((tm.tenant_id = ANY (get_user_tenant_ids(auth.uid()))) AND (tm.is_active = true)))));
CREATE POLICY "Trigger can insert profiles" ON public.profiles AS PERMISSIVE FOR INSERT TO public WITH CHECK (((auth.uid() = id) OR is_platform_admin(auth.uid())));
CREATE POLICY "Users can update own profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = id));
CREATE POLICY "Users can view own profile" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = id));
CREATE POLICY "Platform admin full access" ON public.redistribution_log AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager view log" ON public.redistribution_log AS PERMISSIVE FOR SELECT TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Platform admin full access" ON public.redistribution_queue AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager view queue" ON public.redistribution_queue AS PERMISSIVE FOR SELECT TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Platform admin full access" ON public.redistribution_rule_recipients AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager manage recipients" ON public.redistribution_rule_recipients AS PERMISSIVE FOR ALL TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id)) WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Platform admin full access" ON public.redistribution_rules AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admin/manager manage" ON public.redistribution_rules AS PERMISSIVE FOR ALL TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id)) WITH CHECK (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Tenant admin/manager view" ON public.redistribution_rules AS PERMISSIVE FOR SELECT TO authenticated USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));
CREATE POLICY "Admins/managers can delete stage tag rules" ON public.stage_tag_rules AS PERMISSIVE FOR DELETE TO authenticated USING ((is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid())));
CREATE POLICY "Admins/managers can insert stage tag rules" ON public.stage_tag_rules AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid())));
CREATE POLICY "Admins/managers can update stage tag rules" ON public.stage_tag_rules AS PERMISSIVE FOR UPDATE TO authenticated USING ((is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid()))) WITH CHECK ((is_tenant_admin_or_manager(auth.uid(), tenant_id) OR is_platform_admin(auth.uid())));
CREATE POLICY "Members can view stage tag rules" ON public.stage_tag_rules AS PERMISSIVE FOR SELECT TO authenticated USING ((user_belongs_to_tenant(auth.uid(), tenant_id) OR is_platform_admin(auth.uid())));
CREATE POLICY "Members can view tenant members" ON public.tenant_members AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin can view all tenant_members" ON public.tenant_members AS PERMISSIVE FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Self-insert as first member" ON public.tenant_members AS PERMISSIVE FOR INSERT TO public WITH CHECK (((user_id = auth.uid()) AND (NOT (EXISTS ( SELECT 1
   FROM tenant_members tm
  WHERE (tm.tenant_id = tenant_members.tenant_id))))));
CREATE POLICY "Tenant admins can delete members" ON public.tenant_members AS PERMISSIVE FOR DELETE TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can insert members" ON public.tenant_members AS PERMISSIVE FOR INSERT TO public WITH CHECK (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can update members" ON public.tenant_members AS PERMISSIVE FOR UPDATE TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Authenticated can create tenants" ON public.tenants AS PERMISSIVE FOR INSERT TO public WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY "Members can view own tenants" ON public.tenants AS PERMISSIVE FOR SELECT TO public USING ((id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin can delete tenants" ON public.tenants AS PERMISSIVE FOR DELETE TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Platform admin can update all tenants" ON public.tenants AS PERMISSIVE FOR UPDATE TO authenticated USING (is_platform_admin(auth.uid())) WITH CHECK (is_platform_admin(auth.uid()));
CREATE POLICY "Platform admin can view all tenants" ON public.tenants AS PERMISSIVE FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admins can update tenant" ON public.tenants AS PERMISSIVE FOR UPDATE TO public USING (is_tenant_admin(auth.uid(), id));
CREATE POLICY "Users can insert own notification settings" ON public.user_notification_settings AS PERMISSIVE FOR INSERT TO public WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users can update own notification settings" ON public.user_notification_settings AS PERMISSIVE FOR UPDATE TO public USING ((auth.uid() = user_id));
CREATE POLICY "Users can view own notification settings" ON public.user_notification_settings AS PERMISSIVE FOR SELECT TO public USING ((auth.uid() = user_id));
CREATE POLICY "Admins can delete permissions" ON public.user_permissions AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can manage all permissions" ON public.user_permissions AS PERMISSIVE FOR ALL TO public USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can view all permissions" ON public.user_permissions AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Platform admin full access user_permissions" ON public.user_permissions AS PERMISSIVE FOR ALL TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Users can view own permissions" ON public.user_permissions AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = auth.uid()));
CREATE POLICY "Admins can delete roles" ON public.user_roles AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can insert roles" ON public.user_roles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update roles" ON public.user_roles AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can view all roles" ON public.user_roles AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Platform admin full access user_roles" ON public.user_roles AS PERMISSIVE FOR ALL TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Users can view own roles" ON public.user_roles AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = auth.uid()));
CREATE POLICY "tenant members manage valores_campos_personalizados" ON public.valores_campos_personalizados AS PERMISSIVE FOR ALL TO authenticated USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid())))) WITH CHECK ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access webhook_endpoints" ON public.webhook_endpoints AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant admins can manage webhook_endpoints" ON public.webhook_endpoints AS PERMISSIVE FOR ALL TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Tenant admins can view webhook_endpoints" ON public.webhook_endpoints AS PERMISSIVE FOR SELECT TO public USING (is_tenant_admin(auth.uid(), tenant_id));
CREATE POLICY "Platform admin full access webhook_logs" ON public.webhook_logs AS PERMISSIVE FOR ALL TO public USING (is_platform_admin(auth.uid()));
CREATE POLICY "Tenant members can view webhook_logs" ON public.webhook_logs AS PERMISSIVE FOR SELECT TO public USING ((tenant_id = ANY (get_user_tenant_ids(auth.uid()))));
CREATE POLICY "Platform admin full access webhook_outbox" ON public.webhook_outbox AS PERMISSIVE FOR ALL TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY wa_delete ON public.whatsapp_conexoes AS PERMISSIVE FOR DELETE TO authenticated USING ((user_belongs_to_tenant(auth.uid(), tenant_id) AND ((user_id = auth.uid()) OR is_tenant_admin_or_manager(auth.uid(), tenant_id))));
CREATE POLICY wa_insert ON public.whatsapp_conexoes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_belongs_to_tenant(auth.uid(), tenant_id) AND ((user_id = auth.uid()) OR is_tenant_admin_or_manager(auth.uid(), tenant_id))));
CREATE POLICY wa_select ON public.whatsapp_conexoes AS PERMISSIVE FOR SELECT TO authenticated USING ((user_belongs_to_tenant(auth.uid(), tenant_id) AND ((user_id = auth.uid()) OR is_tenant_admin_or_manager(auth.uid(), tenant_id))));
CREATE POLICY wa_update ON public.whatsapp_conexoes AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_belongs_to_tenant(auth.uid(), tenant_id) AND ((user_id = auth.uid()) OR is_tenant_admin_or_manager(auth.uid(), tenant_id))));

-- FUNCTIONS
CREATE OR REPLACE FUNCTION public.apply_stage_tag_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$

;
CREATE OR REPLACE FUNCTION public.bulk_upsert_leads_import(p_tenant_id uuid, p_batch_id uuid, p_rows jsonb)
 RETURNS TABLE(inserted integer, updated integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_inserted integer := 0;
  v_updated integer := 0;
BEGIN
  WITH src AS (
    SELECT
      r.name,
      r.phone,
      NULLIF(r.email, '')         AS email,
      COALESCE(NULLIF(r.source, ''), 'planilha') AS source,
      NULLIF(r.property_type, '') AS property_type,
      NULLIF(r.price_range, '')   AS price_range,
      NULLIF(r.interest, '')      AS interest,
      COALESCE(NULLIF(r.status, ''), 'active') AS status,
      (SELECT p.id FROM public.profiles p WHERE p.id = r.assigned_to) AS assigned_to,
      r.pipeline_id,
      r.stage_id,
      COALESCE(NULLIF(r.stage, ''), 'novo') AS stage
    FROM jsonb_to_recordset(p_rows) AS r(
      name           text,
      phone          text,
      email          text,
      source         text,
      property_type  text,
      price_range    text,
      interest       text,
      status         text,
      assigned_to    uuid,
      pipeline_id    uuid,
      stage_id       uuid,
      stage          text
    )
    WHERE r.name IS NOT NULL AND r.phone IS NOT NULL
  ),
  ups AS (
    INSERT INTO public.leads (
      name, phone, email, source, property_type, price_range, interest,
      status, stage, stage_id, pipeline_id, assigned_to, tenant_id, import_batch_id
    )
    SELECT
      s.name, s.phone, s.email, s.source, s.property_type, s.price_range, s.interest,
      s.status, s.stage, s.stage_id, s.pipeline_id, s.assigned_to, p_tenant_id, p_batch_id
    FROM src s
    ON CONFLICT (tenant_id, phone_normalized) DO UPDATE
      SET
        name          = EXCLUDED.name,
        email         = COALESCE(EXCLUDED.email, public.leads.email),
        source        = EXCLUDED.source,
        property_type = COALESCE(EXCLUDED.property_type, public.leads.property_type),
        price_range   = COALESCE(EXCLUDED.price_range, public.leads.price_range),
        interest      = COALESCE(EXCLUDED.interest, public.leads.interest),
        status        = EXCLUDED.status,
        assigned_to   = COALESCE(EXCLUDED.assigned_to, public.leads.assigned_to),
        pipeline_id   = COALESCE(EXCLUDED.pipeline_id, public.leads.pipeline_id),
        stage_id      = COALESCE(EXCLUDED.stage_id, public.leads.stage_id),
        stage         = COALESCE(EXCLUDED.stage, public.leads.stage)
    RETURNING (xmax = 0) AS was_insert
  )
  SELECT
    COUNT(*) FILTER (WHERE was_insert)::int,
    COUNT(*) FILTER (WHERE NOT was_insert)::int
  INTO v_inserted, v_updated
  FROM ups;

  RETURN QUERY SELECT v_inserted, v_updated;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.delete_legacy_import_day(p_tenant_id uuid, p_day date)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count bigint;
BEGIN
  IF NOT is_tenant_admin_or_manager(auth.uid(), p_tenant_id) AND NOT is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  WITH del AS (
    DELETE FROM public.leads
    WHERE tenant_id = p_tenant_id
      AND import_batch_id IS NULL
      AND source = 'planilha'
      AND (created_at AT TIME ZONE 'UTC')::date = p_day
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_count FROM del;
  RETURN v_count;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.enqueue_lead_assigned()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
    INSERT INTO public.webhook_outbox (tenant_id, event, payload)
    VALUES (
      NEW.tenant_id,
      'lead.assigned',
      jsonb_build_object(
        'id', NEW.id,
        'name', NEW.name,
        'phone', NEW.phone,
        'email', NEW.email,
        'previous_assigned_to', OLD.assigned_to,
        'assigned_to', NEW.assigned_to,
        'tenant_id', NEW.tenant_id,
        'changed_by', auth.uid(),
        'occurred_at', now()
      )
    );
  END IF;
  RETURN NEW;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.enqueue_lead_created()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.tenant_id IS NOT NULL THEN
    INSERT INTO public.webhook_outbox (tenant_id, event, payload, next_attempt_at)
    VALUES (
      NEW.tenant_id,
      'lead.created',
      jsonb_build_object(
        'id', NEW.id,
        'name', NEW.name,
        'phone', NEW.phone,
        'email', NEW.email,
        'source', NEW.source,
        'stage', NEW.stage,
        'pipeline_id', NEW.pipeline_id,
        'stage_id', NEW.stage_id,
        'assigned_to', NEW.assigned_to,
        'created_at', NEW.created_at
      ),
      now()
    );
  END IF;
  RETURN NEW;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.enqueue_lead_stage_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_pipeline_name text;
  v_new_stage_name text;
  v_prev_stage_name text;
BEGIN
  IF NEW.stage_id IS DISTINCT FROM OLD.stage_id
     OR NEW.pipeline_id IS DISTINCT FROM OLD.pipeline_id
     OR NEW.stage IS DISTINCT FROM OLD.stage
  THEN
    SELECT p.name INTO v_pipeline_name FROM public.pipelines p WHERE p.id = NEW.pipeline_id;
    SELECT ps.name INTO v_new_stage_name FROM public.pipeline_stages ps WHERE ps.id = NEW.stage_id;
    SELECT ps.name INTO v_prev_stage_name FROM public.pipeline_stages ps WHERE ps.id = OLD.stage_id;

    INSERT INTO public.webhook_outbox (tenant_id, event, payload)
    VALUES (
      NEW.tenant_id,
      'lead.stage_changed',
      jsonb_build_object(
        'tenant_id', NEW.tenant_id,
        'lead_id', NEW.id,
        'lead_name', NEW.name,
        'lead_phone', NEW.phone,
        'pipeline_id', NEW.pipeline_id,
        'pipeline_name', v_pipeline_name,
        'stage_id', NEW.stage_id,
        'stage_name', COALESCE(v_new_stage_name, NEW.stage),
        'previous_stage_id', OLD.stage_id,
        'previous_stage_name', COALESCE(v_prev_stage_name, OLD.stage),
        'changed_at', now(),
        'changed_by', auth.uid()
      )
    );
  END IF;
  RETURN NEW;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.enqueue_lead_updated()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_changed text[] := ARRAY[]::text[];
BEGIN
  IF NEW.name IS DISTINCT FROM OLD.name THEN v_changed := array_append(v_changed, 'name'); END IF;
  IF NEW.phone IS DISTINCT FROM OLD.phone THEN v_changed := array_append(v_changed, 'phone'); END IF;
  IF NEW.email IS DISTINCT FROM OLD.email THEN v_changed := array_append(v_changed, 'email'); END IF;
  IF NEW.source IS DISTINCT FROM OLD.source THEN v_changed := array_append(v_changed, 'source'); END IF;
  IF NEW.property_type IS DISTINCT FROM OLD.property_type THEN v_changed := array_append(v_changed, 'property_type'); END IF;
  IF NEW.price_range IS DISTINCT FROM OLD.price_range THEN v_changed := array_append(v_changed, 'price_range'); END IF;
  IF NEW.interest IS DISTINCT FROM OLD.interest THEN v_changed := array_append(v_changed, 'interest'); END IF;
  IF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN v_changed := array_append(v_changed, 'assigned_to'); END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN v_changed := array_append(v_changed, 'status'); END IF;
  IF NEW.deal_value IS DISTINCT FROM OLD.deal_value THEN v_changed := array_append(v_changed, 'deal_value'); END IF;

  IF array_length(v_changed, 1) IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.webhook_outbox (tenant_id, event, payload)
  VALUES (
    NEW.tenant_id,
    'lead.updated',
    jsonb_build_object(
      'id', NEW.id,
      'name', NEW.name,
      'phone', NEW.phone,
      'email', NEW.email,
      'source', NEW.source,
      'property_type', NEW.property_type,
      'price_range', NEW.price_range,
      'interest', NEW.interest,
      'status', NEW.status,
      'stage_id', NEW.stage_id,
      'pipeline_id', NEW.pipeline_id,
      'assigned_to', NEW.assigned_to,
      'tenant_id', NEW.tenant_id,
      'deal_value', NEW.deal_value,
      'changed_fields', to_jsonb(v_changed),
      'changed_by', auth.uid(),
      'occurred_at', now()
    )
  );
  RETURN NEW;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.enqueue_lead_won_lost()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('won','lost') THEN
    INSERT INTO public.webhook_outbox (tenant_id, event, payload)
    VALUES (
      NEW.tenant_id,
      CASE WHEN NEW.status = 'won' THEN 'lead.won' ELSE 'lead.lost' END,
      jsonb_build_object(
        'id', NEW.id,
        'name', NEW.name,
        'phone', NEW.phone,
        'email', NEW.email,
        'status', NEW.status,
        'previous_status', OLD.status,
        'deal_value', NEW.deal_value,
        'assigned_to', NEW.assigned_to,
        'tenant_id', NEW.tenant_id,
        'changed_by', auth.uid(),
        'occurred_at', now()
      )
    );
  END IF;
  RETURN NEW;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.enqueue_user_updated()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tenant uuid;
  v_changes jsonb := '{}'::jsonb;
BEGIN
  IF NEW.full_name IS DISTINCT FROM OLD.full_name THEN
    v_changes := v_changes || jsonb_build_object('full_name', jsonb_build_object('old', OLD.full_name, 'new', NEW.full_name));
  END IF;
  IF NEW.phone IS DISTINCT FROM OLD.phone THEN
    v_changes := v_changes || jsonb_build_object('phone', jsonb_build_object('old', OLD.phone, 'new', NEW.phone));
  END IF;
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    v_changes := v_changes || jsonb_build_object('email', jsonb_build_object('old', OLD.email, 'new', NEW.email));
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    v_changes := v_changes || jsonb_build_object('role', jsonb_build_object('old', OLD.role, 'new', NEW.role));
  END IF;
  IF NEW.is_approved IS DISTINCT FROM OLD.is_approved THEN
    v_changes := v_changes || jsonb_build_object('is_approved', jsonb_build_object('old', OLD.is_approved, 'new', NEW.is_approved));
  END IF;

  IF v_changes = '{}'::jsonb THEN
    RETURN NEW;
  END IF;

  FOR v_tenant IN
    SELECT tenant_id FROM public.tenant_members
    WHERE user_id = NEW.id AND is_active = true
  LOOP
    INSERT INTO public.webhook_outbox (tenant_id, event, payload, next_attempt_at)
    VALUES (
      v_tenant,
      'user.updated',
      jsonb_build_object(
        'user_uid', NEW.id,
        'full_name', NEW.full_name,
        'email', NEW.email,
        'phone', NEW.phone,
        'role', NEW.role,
        'is_approved', NEW.is_approved,
        'changes', v_changes,
        'updated_at', now()
      ),
      now()
    );
  END LOOP;

  RETURN NEW;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.get_dashboard_stats(p_tenant_id uuid, p_corretor_id uuid DEFAULT NULL::uuid, p_source text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_stage text DEFAULT NULL::text, p_start_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_end_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_include_unassigned boolean DEFAULT false, p_property_type text DEFAULT NULL::text)
 RETURNS TABLE(new_leads bigint, active_leads bigint, won_leads bigint, lost_leads bigint, total_vgv numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_one_day_ago timestamptz := now() - interval '1 day';
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*) FILTER (
      WHERE l.created_at >= v_one_day_ago
      AND (p_status IS NULL OR l.status = p_status)
    )::bigint AS new_leads,
    COUNT(*) FILTER (WHERE l.status = 'active' AND (p_status IS NULL OR l.status = p_status))::bigint AS active_leads,
    COUNT(*) FILTER (WHERE l.status = 'won' AND (p_status IS NULL OR l.status = p_status))::bigint AS won_leads,
    COUNT(*) FILTER (WHERE l.status = 'lost' AND (p_status IS NULL OR l.status = p_status))::bigint AS lost_leads,
    COALESCE(SUM(l.deal_value) FILTER (
      WHERE l.status = 'won'
      AND l.deal_value IS NOT NULL
      AND (p_start_date IS NULL OR COALESCE(l.closed_at, l.updated_at) >= p_start_date)
      AND (p_end_date IS NULL OR COALESCE(l.closed_at, l.updated_at) <= p_end_date)
    ), 0)::numeric AS total_vgv
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND (p_source IS NULL OR l.source = p_source)
    AND (p_stage IS NULL OR l.stage = p_stage)
    AND (p_property_type IS NULL OR l.property_type = p_property_type)
    AND (
      p_corretor_id IS NULL
      OR l.assigned_to = p_corretor_id
      OR (p_include_unassigned AND l.assigned_to IS NULL)
    )
    AND (p_start_date IS NULL OR l.created_at >= p_start_date)
    AND (p_end_date IS NULL OR l.created_at <= p_end_date);
END;
$function$

;
CREATE OR REPLACE FUNCTION public.get_leads_by_month(p_corretor_id uuid DEFAULT NULL::uuid, p_source text DEFAULT NULL::text, p_months integer DEFAULT 6, p_year integer DEFAULT NULL::integer, p_tenant_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(month text, total bigint, ganhos bigint, perdidos bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    to_char(date_trunc('month', l.created_at), 'YYYY-MM') as month,
    COUNT(*)::bigint as total,
    COUNT(*) FILTER (WHERE l.status = 'won')::bigint as ganhos,
    COUNT(*) FILTER (WHERE l.status = 'lost')::bigint as perdidos
  FROM leads l
  WHERE
    (p_corretor_id IS NULL OR l.assigned_to = p_corretor_id)
    AND (p_source IS NULL OR l.source = p_source)
    AND (p_tenant_id IS NULL OR l.tenant_id = p_tenant_id)
    AND (
      CASE
        WHEN p_year IS NOT NULL THEN 
          EXTRACT(YEAR FROM l.created_at) = p_year
        ELSE 
          l.created_at >= date_trunc('month', now()) - (p_months - 1) * interval '1 month'
      END
    )
  GROUP BY date_trunc('month', l.created_at)
  ORDER BY date_trunc('month', l.created_at) ASC
  LIMIT CASE WHEN p_year IS NOT NULL THEN 12 ELSE p_months END;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.get_legacy_import_groups(p_tenant_id uuid)
 RETURNS TABLE(day date, total bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (p_tenant_id = ANY (get_user_tenant_ids(auth.uid()))) AND NOT is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT (l.created_at AT TIME ZONE 'UTC')::date AS day, COUNT(*)::bigint
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND l.import_batch_id IS NULL
    AND l.source = 'planilha'
  GROUP BY (l.created_at AT TIME ZONE 'UTC')::date
  ORDER BY day DESC;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.get_public_agent_info(_agent_id uuid)
 RETURNS TABLE(id uuid, full_name text, avatar_url text, phone text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id, p.full_name, p.avatar_url, p.phone
  FROM public.profiles p
  WHERE p.id = _agent_id
    AND EXISTS (
      SELECT 1 FROM public.empreendimentos e
      WHERE e.responsible_agent = p.id
        AND e.status = 'disponivel'
    )
$function$

;
CREATE OR REPLACE FUNCTION public.get_stage_distribution(p_tenant_id uuid, p_corretor_id uuid DEFAULT NULL::uuid, p_source text DEFAULT NULL::text, p_status text DEFAULT 'active'::text, p_start_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_end_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_include_unassigned boolean DEFAULT false, p_property_type text DEFAULT NULL::text)
 RETURNS TABLE(stage text, total bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT l.stage, COUNT(*)::bigint AS total
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND (p_status IS NULL OR l.status = p_status)
    AND (p_source IS NULL OR l.source = p_source)
    AND (p_property_type IS NULL OR l.property_type = p_property_type)
    AND (
      p_corretor_id IS NULL
      OR l.assigned_to = p_corretor_id
      OR (p_include_unassigned AND l.assigned_to IS NULL)
    )
    AND (p_start_date IS NULL OR l.created_at >= p_start_date)
    AND (p_end_date IS NULL OR l.created_at <= p_end_date)
  GROUP BY l.stage;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.get_user_tenant_ids(_user_id uuid)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(array_agg(tenant_id), '{}')
  FROM public.tenant_members
  WHERE user_id = _user_id AND is_active = true
$function$

;
CREATE OR REPLACE FUNCTION public.get_vgv_leads(p_tenant_id uuid, p_assigned_to uuid DEFAULT NULL::uuid, p_start_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_end_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 200)
 RETURNS TABLE(id uuid, name text, deal_value numeric, closed_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT l.id, l.name, l.deal_value, COALESCE(l.closed_at, l.updated_at) AS closed_at
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND l.status = 'won'
    AND l.deal_value IS NOT NULL
    AND (
      (p_assigned_to IS NULL AND l.assigned_to IS NULL)
      OR l.assigned_to = p_assigned_to
    )
    AND (p_start_date IS NULL OR COALESCE(l.closed_at, l.updated_at) >= p_start_date)
    AND (p_end_date IS NULL OR COALESCE(l.closed_at, l.updated_at) <= p_end_date)
  ORDER BY COALESCE(l.closed_at, l.updated_at) DESC NULLS LAST
  LIMIT p_limit;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.get_vgv_ranking(p_tenant_id uuid, p_start_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_end_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_corretor_id uuid DEFAULT NULL::uuid, p_include_unassigned boolean DEFAULT false)
 RETURNS TABLE(assigned_to uuid, total_vgv numeric, won_count bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT l.assigned_to, COALESCE(SUM(l.deal_value), 0)::numeric AS total_vgv, COUNT(*)::bigint AS won_count
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND l.status = 'won'
    AND l.deal_value IS NOT NULL
    AND (p_start_date IS NULL OR COALESCE(l.closed_at, l.updated_at) >= p_start_date)
    AND (p_end_date IS NULL OR COALESCE(l.closed_at, l.updated_at) <= p_end_date)
    AND (
      p_corretor_id IS NULL
      OR l.assigned_to = p_corretor_id
      OR (p_include_unassigned AND l.assigned_to IS NULL)
    )
  GROUP BY l.assigned_to;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$

;
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_permissions
    WHERE user_id = _user_id
      AND permission = _permission
  )
$function$

;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$function$

;
CREATE OR REPLACE FUNCTION public.is_admin_or_manager(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin', 'gerente')
  )
$function$

;
CREATE OR REPLACE FUNCTION public.is_correspondente(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = 'correspondente'
  )
$function$

;
CREATE OR REPLACE FUNCTION public.is_platform_admin(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = _user_id
    AND email IN ('joao.deus@itec.edu.br', 'joao.aalves0407@gmail.com')
  )
$function$

;
CREATE OR REPLACE FUNCTION public.is_tenant_admin(_user_id uuid, _tenant_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.tenant_members
    WHERE user_id = _user_id AND tenant_id = _tenant_id AND role = 'admin' AND is_active = true
  )
$function$

;
CREATE OR REPLACE FUNCTION public.is_tenant_admin_or_manager(_user_id uuid, _tenant_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.tenant_members
    WHERE user_id = _user_id AND tenant_id = _tenant_id AND role IN ('admin', 'gerente') AND is_active = true
  )
$function$

;
CREATE OR REPLACE FUNCTION public.normalize_lead_phone()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.phone_normalized := public.normalize_phone(NEW.phone);
  RETURN NEW;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.normalize_phone(phone text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN regexp_replace(phone, '[^0-9]', '', 'g');
END;
$function$

;
CREATE OR REPLACE FUNCTION public.run_redistribution(p_tenant_id uuid, p_rule_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(rule_id uuid, enqueued integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$

;
CREATE OR REPLACE FUNCTION public.trigger_automacao_on_stage_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$

;
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.user_belongs_to_tenant(_user_id uuid, _tenant_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.tenant_members
    WHERE user_id = _user_id AND tenant_id = _tenant_id AND is_active = true
  )
$function$

;
CREATE OR REPLACE FUNCTION public.user_tenant_role(_user_id uuid, _tenant_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT role::text FROM public.tenant_members
  WHERE user_id = _user_id AND tenant_id = _tenant_id AND is_active = true
  LIMIT 1
$function$

;

-- TRIGGERS
CREATE TRIGGER update_automacoes_updated_at BEFORE UPDATE ON public.automacoes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_campos_personalizados_updated_at BEFORE UPDATE ON public.campos_personalizados FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_conv_updated_at BEFORE UPDATE ON public.chat_conversas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_company_settings_updated_at BEFORE UPDATE ON public.company_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_construtoras_updated_at BEFORE UPDATE ON public.construtoras FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_corretor_metas_updated_at BEFORE UPDATE ON public.corretor_metas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_empreendimentos_updated_at BEFORE UPDATE ON public.empreendimentos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_formularios_updated_at BEFORE UPDATE ON public.formularios FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_lead_action_types_updated_at BEFORE UPDATE ON public.lead_action_types FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_lead_actions_updated_at BEFORE UPDATE ON public.lead_actions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_lead_appointments_updated_at BEFORE UPDATE ON public.lead_appointments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_lead_tags_updated_at BEFORE UPDATE ON public.lead_tags FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER leads_stage_change_automacao AFTER UPDATE OF stage_id ON public.leads FOR EACH ROW EXECUTE FUNCTION trigger_automacao_on_stage_change();
CREATE TRIGGER leads_stage_change_outbox AFTER UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION enqueue_lead_stage_change();
CREATE TRIGGER normalize_lead_phone_trigger BEFORE INSERT OR UPDATE OF phone ON public.leads FOR EACH ROW EXECUTE FUNCTION normalize_lead_phone();
CREATE TRIGGER trg_apply_stage_tag_rules_insert AFTER INSERT ON public.leads FOR EACH ROW EXECUTE FUNCTION apply_stage_tag_rules();
CREATE TRIGGER trg_apply_stage_tag_rules_update AFTER UPDATE OF stage_id ON public.leads FOR EACH ROW EXECUTE FUNCTION apply_stage_tag_rules();
CREATE TRIGGER trg_enqueue_lead_assigned AFTER UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION enqueue_lead_assigned();
CREATE TRIGGER trg_enqueue_lead_created AFTER INSERT ON public.leads FOR EACH ROW EXECUTE FUNCTION enqueue_lead_created();
CREATE TRIGGER trg_enqueue_lead_updated AFTER UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION enqueue_lead_updated();
CREATE TRIGGER trg_enqueue_lead_won_lost AFTER UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION enqueue_lead_won_lost();
CREATE TRIGGER update_leads_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_pipelines_updated_at BEFORE UPDATE ON public.pipelines FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_enqueue_user_updated AFTER UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION enqueue_user_updated();
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER redistribution_rules_set_updated BEFORE UPDATE ON public.redistribution_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_stage_tag_rules_updated_at BEFORE UPDATE ON public.stage_tag_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON public.tenants FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_user_notification_settings_updated_at BEFORE UPDATE ON public.user_notification_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_valores_campos_personalizados_updated_at BEFORE UPDATE ON public.valores_campos_personalizados FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_webhook_endpoints_updated_at BEFORE UPDATE ON public.webhook_endpoints FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_wa_updated_at BEFORE UPDATE ON public.whatsapp_conexoes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
