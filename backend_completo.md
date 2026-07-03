# Backend Completo — Dominium
Gerado em 2026-07-03T13:49:51Z

## 1. Schema SQL (tabelas, RLS, políticas, funções)
```sql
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
```

## 2. Triggers
```sql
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
```

## 3. Storage buckets & policies
```sql
-- STORAGE BUCKETS --
INSERT INTO storage.buckets (id, name, public) VALUES ('property-media','property-media',true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars','avatars',true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('formulario-docs','formulario-docs',true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('tenant-backups','tenant-backups',false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('lead-imports','lead-imports',false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('chat-media','chat-media',false) ON CONFLICT (id) DO NOTHING;
CREATE POLICY "Platform admin can insert tenant-backups" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'tenant-backups'::text) AND is_platform_admin(auth.uid())));
CREATE POLICY "Platform admin can delete tenant-backups" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'tenant-backups'::text) AND is_platform_admin(auth.uid())));
CREATE POLICY "Users can upload own avatar" ON storage.objects AS PERMISSIVE FOR INSERT TO public WITH CHECK (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can update own avatar" ON storage.objects AS PERMISSIVE FOR UPDATE TO public USING (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can delete own avatar" ON storage.objects AS PERMISSIVE FOR DELETE TO public USING (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Avatars are publicly viewable" ON storage.objects AS PERMISSIVE FOR SELECT TO public USING ((bucket_id = 'avatars'::text));
CREATE POLICY "Admins can manage company logo" ON storage.objects AS PERMISSIVE FOR ALL TO public USING (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = 'company'::text) AND has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Platform admin can read tenant-backups" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'tenant-backups'::text) AND is_platform_admin(auth.uid())));
CREATE POLICY "Anyone can view property media" ON storage.objects AS PERMISSIVE FOR SELECT TO public USING ((bucket_id = 'property-media'::text));
CREATE POLICY "Tenant members can upload property media" ON storage.objects AS PERMISSIVE FOR INSERT TO public WITH CHECK (((bucket_id = 'property-media'::text) AND (auth.uid() IS NOT NULL)));
CREATE POLICY "Admin or manager can delete formulario docs" ON storage.objects AS PERMISSIVE FOR DELETE TO public USING (((bucket_id = 'formulario-docs'::text) AND is_admin_or_manager(auth.uid())));
CREATE POLICY "Lead-imports upload" ON storage.objects AS PERMISSIVE FOR INSERT TO public WITH CHECK (((bucket_id = 'lead-imports'::text) AND (is_platform_admin(auth.uid()) OR (((storage.foldername(name))[1])::uuid = ANY (get_user_tenant_ids(auth.uid()))))));
CREATE POLICY "Lead-imports read" ON storage.objects AS PERMISSIVE FOR SELECT TO public USING (((bucket_id = 'lead-imports'::text) AND (is_platform_admin(auth.uid()) OR (((storage.foldername(name))[1])::uuid = ANY (get_user_tenant_ids(auth.uid()))))));
CREATE POLICY "Lead-imports delete" ON storage.objects AS PERMISSIVE FOR DELETE TO public USING (((bucket_id = 'lead-imports'::text) AND (is_platform_admin(auth.uid()) OR (((storage.foldername(name))[1])::uuid = ANY (get_user_tenant_ids(auth.uid()))))));
CREATE POLICY "Tenant members can upload formulario docs" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'formulario-docs'::text) AND (EXISTS ( SELECT 1
   FROM formularios f
  WHERE (((f.id)::text = (storage.foldername(objects.name))[1]) AND (f.tenant_id = ANY (get_user_tenant_ids(auth.uid()))))))));
CREATE POLICY chat_media_read_tenant_members ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'chat-media'::text) AND ((storage.foldername(name))[1] = 'tenant'::text) AND ((((storage.foldername(name))[2])::uuid = ANY (get_user_tenant_ids(auth.uid()))) OR is_platform_admin(auth.uid()))));
CREATE POLICY "Tenant members can view formulario docs" ON storage.objects AS PERMISSIVE FOR SELECT TO public USING (((bucket_id = 'formulario-docs'::text) AND (auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM formularios f
  WHERE (((f.id)::text = split_part(objects.name, '/'::text, 1)) AND (f.tenant_id = ANY (get_user_tenant_ids(auth.uid()))))))));
CREATE POLICY "Tenant members can delete property media" ON storage.objects AS PERMISSIVE FOR DELETE TO public USING (((bucket_id = 'property-media'::text) AND (auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM empreendimentos e
  WHERE (((e.id)::text = split_part(e.name, '/'::text, 1)) AND (e.tenant_id = ANY (get_user_tenant_ids(auth.uid()))))))));
```

## 4. Edge Functions

### supabase/functions/api/index.ts
```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface ApiResponse {
  success: boolean;
  data?: any;
  error?: { code: string; message: string; details?: any };
  message?: string;
}

function createResponse(body: ApiResponse, status: number = 200): Response {
  return new Response(JSON.stringify({ ...body, timestamp: new Date().toISOString() }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function validateApiKey(authHeader: string | null, supabase: any, requiredPermission: string): Promise<{ valid: boolean; keyId?: string; tenantId?: string; error?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false, error: 'Missing or invalid Authorization header' };
  }

  const apiKey = authHeader.replace('Bearer ', '');
  
  // Create SHA-256 hash of the API key
  const encoder = new TextEncoder();
  const data = encoder.encode(apiKey);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const keyHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  const { data: keyData, error } = await supabase
    .from('api_keys')
    .select('id, permissions, is_active, tenant_id')
    .eq('key_hash', keyHash)
    .maybeSingle();

  if (error || !keyData) {
    return { valid: false, error: 'Invalid API key' };
  }

  if (!keyData.is_active) {
    return { valid: false, error: 'API key is inactive' };
  }

  if (!keyData.permissions.includes(requiredPermission)) {
    return { valid: false, error: `API key does not have '${requiredPermission}' permission` };
  }

  // Update last_used_at
  await supabase
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', keyData.id);

  return { valid: true, keyId: keyData.id, tenantId: keyData.tenant_id };
}

function parsePathAndMethod(url: URL, method: string): { resource: string; id?: string; subAction?: string; action: string; pathParts: string[] } {
  const pathParts = url.pathname.split('/').filter(Boolean);
  // Path format: /api/resource or /api/resource/:id or /api/resource/:id/:subAction
  const resource = pathParts[1] || '';
  const id = pathParts[2];
  const subAction = pathParts[3];

  let action = 'list';
  if (subAction) action = subAction;
  else if (method === 'POST') action = 'create';
  else if (method === 'PUT' || method === 'PATCH') action = 'update';
  else if (method === 'DELETE') action = 'delete';
  else if (method === 'GET' && id) action = 'get';

  return { resource, id, subAction, action, pathParts };
}


serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  const url = new URL(req.url);
  const { resource, id, action, pathParts } = parsePathAndMethod(url, req.method);

  console.log(`[API] ${req.method} ${url.pathname} - Resource: ${resource}, ID: ${id}, Action: ${action}`);

  // Determine required permission based on resource
  const permissionMap: Record<string, string> = {
    'leads': 'leads',
    'properties': 'properties',
    'construtoras': 'construtoras',
    'corretores': 'leads',
    'pipelines': 'leads',
    'tags': 'leads',
    'campos-personalizados': 'leads',
  };

  const requiredPermission = permissionMap[resource];
  if (!requiredPermission) {
    return createResponse({
      success: false,
      error: { code: 'INVALID_RESOURCE', message: `Unknown resource: ${resource}` },
    }, 404);
  }

  // Validate API key
  const authResult = await validateApiKey(req.headers.get('Authorization'), supabase, requiredPermission);
  if (!authResult.valid) {
    return createResponse({
      success: false,
      error: { code: 'UNAUTHORIZED', message: authResult.error! },
    }, 401);
  }

  try {
    let body: any = {};
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      try { body = await req.json(); } catch { body = {}; }
    }

    const tenantId = authResult.tenantId;

    if (!tenantId) {
      return createResponse({
        success: false,
        error: { code: 'TENANT_REQUIRED', message: 'API key is not associated with a tenant' },
      }, 403);
    }

    // Route to appropriate handler
    switch (resource) {
      case 'leads':
        return await handleLeads(supabase, action, id, body, url, tenantId, pathParts, req.method);
      case 'properties':
        return await handleProperties(supabase, action, id, body, url, tenantId);
      case 'construtoras':
        return await handleConstrutoras(supabase, action, id, body, url, tenantId);
      case 'corretores':
        return await handleCorretores(supabase, action, id, url, tenantId);
      case 'pipelines':
        return await handlePipelines(supabase, action, id, tenantId);
      case 'tags':
        return await handleTags(supabase, req.method, id, body, tenantId);
      case 'campos-personalizados':
        return await handleCamposPersonalizados(supabase, req.method, id, body, tenantId);
      default:
        return createResponse({
          success: false,
          error: { code: 'INVALID_RESOURCE', message: `Unknown resource: ${resource}` },
        }, 404);
    }

  } catch (error: any) {
    console.error('[API] Error:', error);
    return createResponse({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: error.message || 'Unknown error' },
    }, 500);
  }
});

// LEADS HANDLER
async function handleLeads(supabase: any, action: string, id: string | undefined, body: any, url: URL, tenantId: string, pathParts: string[], method: string): Promise<Response> {
  const tableName = 'leads';

  // Sub-route: /api/leads/by-telefone/{telefone}/campos
  if (id === 'by-telefone' && pathParts[4] === 'campos') {
    const telefone = decodeURIComponent(pathParts[3] || '');
    return await handleLeadCamposByPhone(supabase, method, telefone, body, tenantId);
  }

  // Sub-route: /api/leads/{lead_id}/campos
  if (id && pathParts[3] === 'campos') {
    return await handleLeadCampos(supabase, method, id, body, tenantId);
  }

  // Sub-route: /api/leads/{lead_id}/tags  or  /api/leads/{lead_id}/tags/{tag_id}
  if (id && pathParts[3] === 'tags') {
    return await handleLeadTags(supabase, method, id, pathParts[4], body, tenantId);
  }



  switch (action) {
    case 'list': {
      let query = supabase.from(tableName).select('*').eq('tenant_id', tenantId);
      
      // Apply filters from query params
      const status = url.searchParams.get('status');
      const stage = url.searchParams.get('stage');
      const source = url.searchParams.get('source');
      const assignedTo = url.searchParams.get('assigned_to');
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');
      
      if (status) query = query.eq('status', status);
      if (stage) query = query.eq('stage', stage);
      if (source) query = query.eq('source', source);
      if (assignedTo) query = query.eq('assigned_to', assignedTo);
      
      query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      
      const { data, error, count } = await query;
      if (error) throw error;
      
      return createResponse({ success: true, data, message: `Found ${data.length} leads` });
    }

    case 'get': {
      const { data, error } = await supabase.from(tableName).select('*').eq('id', id).eq('tenant_id', tenantId).maybeSingle();
      if (error) throw error;
      if (!data) {
        return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found' } }, 404);
      }
      return createResponse({ success: true, data });
    }

    case 'create': {
      // Validate required fields
      if (!body.name || !body.phone) {
        return createResponse({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Fields "name" and "phone" are required' },
        }, 400);
      }

      // Check for duplicate lead by normalized phone within tenant
      const normalizedPhone = body.phone.replace(/\D/g, '');
      const dupQuery = supabase
        .from(tableName)
        .select('id')
        .eq('phone_normalized', normalizedPhone)
        .eq('tenant_id', tenantId);
      const { data: existingLead } = await dupQuery.maybeSingle();

      if (existingLead) {
        return createResponse({
          success: false,
          error: { 
            code: 'DUPLICATE_LEAD', 
            message: 'A lead with this phone number already exists',
            details: { existing_lead_id: existingLead.id }
          },
        }, 409);
      }

      // Validate/normalize pipeline_id + stage_id if provided
      let createPipelineId: string | null = body.pipeline_id || null;
      let createStageId: string | null = body.stage_id || null;
      let createStageName: string | null = body.stage || null;
      if (createStageId) {
        const { data: stage } = await supabase
          .from('pipeline_stages')
          .select('id, pipeline_id, name')
          .eq('id', createStageId)
          .eq('tenant_id', tenantId)
          .maybeSingle();
        if (!stage) {
          return createResponse({ success: false, error: { code: 'INVALID_STAGE', message: 'stage_id not found in tenant' } }, 400);
        }
        if (createPipelineId && stage.pipeline_id !== createPipelineId) {
          return createResponse({ success: false, error: { code: 'STAGE_PIPELINE_MISMATCH', message: 'stage_id does not belong to pipeline_id' } }, 400);
        }
        createPipelineId = stage.pipeline_id;
        createStageName = stage.name;
      }

      const insertData = {
        name: body.name,
        phone: body.phone,
        email: body.email || null,
        source: body.source || 'api',
        stage: createStageName || 'novo',
        status: body.status || 'active',
        interest: body.interest || null,
        property_type: body.property_type || null,
        price_range: body.price_range || null,
        property_id: body.property_id || null,
        assigned_to: body.assigned_to || null,
        deal_value: body.deal_value || null,
        pipeline_id: createPipelineId,
        stage_id: createStageId,
        tenant_id: tenantId,
      };

      const { data, error } = await supabase.from(tableName).insert(insertData).select().maybeSingle();

      if (error) {
        // Handle unique constraint violation
        if (error.code === '23505') {
          return createResponse({
            success: false,
            error: { code: 'DUPLICATE_LEAD', message: 'A lead with this phone number already exists' },
          }, 409);
        }
        throw error;
      }

      // Log activity
      await supabase.from('activity_log').insert({
        lead_id: data.id,
        action: 'lead_created',
        description: `Lead criado via API: ${data.name}`,
        tenant_id: tenantId,
      });

      return createResponse({ success: true, data, message: 'Lead created successfully' }, 201);
    }

    case 'update': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Lead ID is required' } }, 400);
      }

      const updateData: any = {};
      const allowedFields = ['name', 'phone', 'email', 'source', 'stage', 'status', 'interest', 'property_type', 'price_range', 'property_id', 'assigned_to', 'deal_value', 'closed_at', 'pipeline_id', 'stage_id'];

      for (const field of allowedFields) {
        if (body[field] !== undefined) {
          updateData[field] = body[field];
        }
      }

      // If pipeline_id/stage_id provided, validate and sync stage name
      if (updateData.pipeline_id !== undefined || updateData.stage_id !== undefined) {
        const { data: existing, error: existingErr } = await supabase
          .from(tableName)
          .select('id, pipeline_id, stage_id')
          .eq('id', id)
          .eq('tenant_id', tenantId)
          .maybeSingle();
        if (existingErr) throw existingErr;
        if (!existing) {
          return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found' } }, 404);
        }

        if (updateData.stage_id) {
          const { data: stage } = await supabase
            .from('pipeline_stages')
            .select('id, pipeline_id, name')
            .eq('id', updateData.stage_id)
            .eq('tenant_id', tenantId)
            .maybeSingle();
          if (!stage) {
            return createResponse({ success: false, error: { code: 'INVALID_STAGE', message: 'stage_id not found in tenant' } }, 400);
          }
          const targetPipeline = updateData.pipeline_id ?? existing.pipeline_id;
          if (targetPipeline && stage.pipeline_id !== targetPipeline) {
            return createResponse({ success: false, error: { code: 'STAGE_PIPELINE_MISMATCH', message: 'stage_id does not belong to pipeline_id' } }, 400);
          }
          updateData.pipeline_id = stage.pipeline_id;
          updateData.stage = stage.name;
        }
        updateData.last_interaction = new Date().toISOString();
      }

      if (Object.keys(updateData).length === 0) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'No updatable fields provided' } }, 400);
      }

      const { data, error } = await supabase.from(tableName).update(updateData).eq('id', id).eq('tenant_id', tenantId).select().maybeSingle();
      if (error) throw error;
      if (!data) {
        return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found' } }, 404);
      }

      // Log activity
      await supabase.from('activity_log').insert({
        lead_id: id,
        action: 'lead_updated',
        description: `Lead atualizado via API`,
        tenant_id: tenantId,
      });

      return createResponse({ success: true, data, message: 'Lead updated successfully' });
    }


    case 'delete': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Lead ID is required' } }, 400);
      }

      const { error } = await supabase.from(tableName).delete().eq('id', id).eq('tenant_id', tenantId);
      if (error) throw error;

      return createResponse({ success: true, message: 'Lead deleted successfully' });
    }

    case 'pipeline': {
      if (req_methodGuard(action)) {/* noop */}
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Lead ID is required' } }, 400);
      }
      const { pipeline_id, stage_id } = body || {};
      if (!pipeline_id || !stage_id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'pipeline_id and stage_id are required' } }, 400);
      }
      // Validate stage belongs to pipeline and tenant
      const { data: stage, error: stageErr } = await supabase
        .from('pipeline_stages')
        .select('id, pipeline_id, tenant_id, name')
        .eq('id', stage_id)
        .eq('tenant_id', tenantId)
        .maybeSingle();
      if (stageErr || !stage) {
        return createResponse({ success: false, error: { code: 'INVALID_STAGE', message: 'Stage not found in tenant' } }, 400);
      }
      if (stage.pipeline_id !== pipeline_id) {
        return createResponse({ success: false, error: { code: 'STAGE_PIPELINE_MISMATCH', message: 'Stage does not belong to the given pipeline' } }, 400);
      }
      const { data, error } = await supabase
        .from(tableName)
        .update({ pipeline_id, stage_id, stage: stage.name, last_interaction: new Date().toISOString() })
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .select()
        .single();
      if (error) throw error;
      await supabase.from('activity_log').insert({
        lead_id: id,
        action: 'lead_pipeline_changed',
        description: `Lead movido para outro funil via API`,
        tenant_id: tenantId,
      });
      return createResponse({ success: true, data, message: 'Lead moved to new pipeline' });
    }

    default:
      return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid action' } }, 400);
  }
}

function req_methodGuard(_a: string) { return false; }

// PIPELINES HANDLER
async function handlePipelines(supabase: any, action: string, id: string | undefined, tenantId: string): Promise<Response> {
  switch (action) {
    case 'list': {
      const { data: pipelines, error } = await supabase
        .from('pipelines')
        .select('id, name, sort_order, is_main, created_at')
        .eq('tenant_id', tenantId)
        .order('is_main', { ascending: false })
        .order('sort_order', { ascending: true });
      if (error) throw error;

      const ids = (pipelines || []).map((p: any) => p.id);
      const { data: stages } = ids.length
        ? await supabase
            .from('pipeline_stages')
            .select('id, pipeline_id, name, color, sort_order, is_won, is_lost')
            .in('pipeline_id', ids)
            .order('sort_order', { ascending: true })
        : { data: [] as any[] };
      const byPipeline = new Map<string, any[]>();
      for (const s of stages || []) {
        if (!byPipeline.has(s.pipeline_id)) byPipeline.set(s.pipeline_id, []);
        byPipeline.get(s.pipeline_id)!.push(s);
      }
      const result = (pipelines || []).map((p: any) => ({ ...p, stages: byPipeline.get(p.id) || [] }));
      return createResponse({ success: true, data: result });
    }
    case 'get': {
      if (!id) return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Pipeline ID required' } }, 400);
      const { data: p, error } = await supabase
        .from('pipelines')
        .select('id, name, sort_order, is_main, created_at')
        .eq('id', id).eq('tenant_id', tenantId).maybeSingle();
      if (error) throw error;
      if (!p) return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Pipeline not found' } }, 404);
      const { data: stages } = await supabase
        .from('pipeline_stages')
        .select('id, pipeline_id, name, color, sort_order, is_won, is_lost')
        .eq('pipeline_id', id)
        .order('sort_order', { ascending: true });
      return createResponse({ success: true, data: { ...p, stages: stages || [] } });
    }
    default:
      return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid action' } }, 400);
  }
}

// PROPERTIES HANDLER
async function handleProperties(supabase: any, action: string, id: string | undefined, body: any, url: URL, tenantId: string): Promise<Response> {
  const tableName = 'empreendimentos';

  switch (action) {
    case 'list': {
      let query = supabase.from(tableName).select('*').eq('tenant_id', tenantId);
      
      const type = url.searchParams.get('type');
      const city = url.searchParams.get('city');
      const status = url.searchParams.get('status');
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');
      
      if (type) query = query.eq('type', type);
      if (city) query = query.ilike('city', `%${city}%`);
      if (status) query = query.eq('status', status);
      
      query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      
      const { data, error } = await query;
      if (error) throw error;
      
      return createResponse({ success: true, data, message: `Found ${data.length} properties` });
    }

    case 'get': {
      const { data, error } = await supabase.from(tableName).select('*').eq('id', id).eq('tenant_id', tenantId).maybeSingle();
      if (error) throw error;
      if (!data) {
        return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
      }
      return createResponse({ success: true, data });
    }

    case 'create': {
      if (!body.name || !body.type) {
        return createResponse({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Fields "name" and "type" are required' },
        }, 400);
      }

      const insertData = {
        name: body.name,
        type: body.type,
        title: body.title || body.name,
        description: body.description || null,
        price: body.price || null,
        area: body.area || null,
        bedrooms: body.bedrooms || null,
        bathrooms: body.bathrooms || null,
        parking_spaces: body.parking_spaces || null,
        construction_year: body.construction_year || null,
        condo_fee: body.condo_fee || null,
        iptu: body.iptu || null,
        address: body.address || null,
        neighborhood: body.neighborhood || null,
        city: body.city || null,
        state: body.state || null,
        postal_code: body.postal_code || null,
        latitude: body.latitude || null,
        longitude: body.longitude || null,
        status: body.status || 'disponivel',
        responsible_agent: body.responsible_agent || null,
        construtora_id: body.construtora_id || null,
        construction_company: body.construction_company || null,
        photos: body.photos || [],
        media_urls: body.media_urls || [],
        tenant_id: tenantId,
      };

      const { data, error } = await supabase.from(tableName).insert(insertData).select().single();
      if (error) throw error;

      return createResponse({ success: true, data, message: 'Property created successfully' }, 201);
    }

    case 'update': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Property ID is required' } }, 400);
      }

      const allowedFields = ['name', 'type', 'title', 'description', 'price', 'area', 'bedrooms', 'bathrooms', 'parking_spaces', 'construction_year', 'condo_fee', 'iptu', 'address', 'neighborhood', 'city', 'state', 'postal_code', 'latitude', 'longitude', 'status', 'responsible_agent', 'construtora_id', 'construction_company', 'photos', 'media_urls'];
      
      const updateData: any = {};
      for (const field of allowedFields) {
        if (body[field] !== undefined) {
          updateData[field] = body[field];
        }
      }

      const { data, error } = await supabase.from(tableName).update(updateData).eq('id', id).eq('tenant_id', tenantId).select().single();
      if (error) throw error;

      return createResponse({ success: true, data, message: 'Property updated successfully' });
    }

    case 'delete': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Property ID is required' } }, 400);
      }

      const { error } = await supabase.from(tableName).delete().eq('id', id).eq('tenant_id', tenantId);
      if (error) throw error;

      return createResponse({ success: true, message: 'Property deleted successfully' });
    }

    default:
      return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid action' } }, 400);
  }
}

// CONSTRUTORAS HANDLER
async function handleConstrutoras(supabase: any, action: string, id: string | undefined, body: any, url: URL, tenantId: string): Promise<Response> {
  const tableName = 'construtoras';

  switch (action) {
    case 'list': {
      let query = supabase.from(tableName).select('*').eq('tenant_id', tenantId);
      
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');
      
      query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      
      const { data, error } = await query;
      if (error) throw error;
      
      return createResponse({ success: true, data, message: `Found ${data.length} construtoras` });
    }

    case 'get': {
      const { data, error } = await supabase.from(tableName).select('*').eq('id', id).eq('tenant_id', tenantId).maybeSingle();
      if (error) throw error;
      if (!data) {
        return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Construtora not found' } }, 404);
      }
      return createResponse({ success: true, data });
    }

    case 'create': {
      if (!body.nome) {
        return createResponse({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Field "nome" is required' },
        }, 400);
      }

      const insertData = {
        nome: body.nome,
        cnpj: body.cnpj || null,
        telefone: body.telefone || null,
        email: body.email || null,
        website: body.website || null,
        endereco: body.endereco || null,
        bairro: body.bairro || null,
        cidade: body.cidade || null,
        estado: body.estado || null,
        logo_url: body.logo_url || null,
        observacoes: body.observacoes || null,
        responsavel_nome: body.responsavel_nome || null,
        responsavel_telefone: body.responsavel_telefone || null,
        tenant_id: tenantId,
      };

      const { data, error } = await supabase.from(tableName).insert(insertData).select().single();
      if (error) throw error;

      return createResponse({ success: true, data, message: 'Construtora created successfully' }, 201);
    }

    case 'update': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Construtora ID is required' } }, 400);
      }

      const allowedFields = ['nome', 'cnpj', 'telefone', 'email', 'website', 'endereco', 'bairro', 'cidade', 'estado', 'logo_url', 'observacoes', 'responsavel_nome', 'responsavel_telefone'];
      
      const updateData: any = {};
      for (const field of allowedFields) {
        if (body[field] !== undefined) {
          updateData[field] = body[field];
        }
      }

      const { data, error } = await supabase.from(tableName).update(updateData).eq('id', id).eq('tenant_id', tenantId).select().single();
      if (error) throw error;

      return createResponse({ success: true, data, message: 'Construtora updated successfully' });
    }

    case 'delete': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Construtora ID is required' } }, 400);
      }

      const { error } = await supabase.from(tableName).delete().eq('id', id).eq('tenant_id', tenantId);
      if (error) throw error;

      return createResponse({ success: true, message: 'Construtora deleted successfully' });
    }

    default:
      return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid action' } }, 400);
  }
}

// Platform admin emails to exclude from API results
const PLATFORM_ADMIN_EMAILS = ['joao.deus@itec.edu.br', 'joao.aalves0407@gmail.com'];

// CORRETORES HANDLER (read-only)
async function handleCorretores(supabase: any, action: string, id: string | undefined, url: URL, tenantId: string): Promise<Response> {
  switch (action) {
    case 'list': {
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');
      const role = url.searchParams.get('role');

      // Get tenant members with their roles
      const { data: members, error: membersError } = await supabase
        .from('tenant_members')
        .select('user_id, role')
        .eq('tenant_id', tenantId)
        .eq('is_active', true);

      if (membersError) throw membersError;
      if (!members || members.length === 0) {
        return createResponse({ success: true, data: [], message: 'Found 0 corretores' });
      }

      // Build a map of user_id -> tenant role
      const roleMap: Record<string, string> = {};
      for (const m of members) {
        roleMap[m.user_id] = m.role;
      }

      const memberIds = members.map((m: any) => m.user_id);

      // Fetch profiles for these members
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, avatar_url')
        .eq('is_approved', true)
        .in('id', memberIds)
        .order('full_name', { ascending: true })
        .range(offset, offset + limit - 1);

      if (error) throw error;

      // Map to response format, using tenant role, filtering platform admins
      let corretores = (data || [])
        .filter((c: any) => !PLATFORM_ADMIN_EMAILS.includes(c.email?.toLowerCase()))
        .map((c: any) => ({
          id: c.id,
          name: c.full_name,
          email: c.email,
          phone: c.phone,
          avatar_url: c.avatar_url,
          role: roleMap[c.id] || 'corretor',
        }));

      // Filter by role if specified
      if (role) {
        corretores = corretores.filter((c: any) => c.role === role);
      }

      return createResponse({ 
        success: true, 
        data: corretores, 
        message: `Found ${corretores.length} corretores` 
      });
    }

    case 'get': {
      if (!id) {
        return createResponse({ 
          success: false, 
          error: { code: 'VALIDATION_ERROR', message: 'Corretor ID is required' } 
        }, 400);
      }

      // Verify the user belongs to this tenant and get their role
      const { data: member } = await supabase
        .from('tenant_members')
        .select('user_id, role')
        .eq('tenant_id', tenantId)
        .eq('user_id', id)
        .eq('is_active', true)
        .maybeSingle();

      if (!member) {
        return createResponse({ 
          success: false, 
          error: { code: 'NOT_FOUND', message: 'Corretor not found' } 
        }, 404);
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, avatar_url')
        .eq('id', id)
        .eq('is_approved', true)
        .maybeSingle();

      if (error) throw error;
      if (!data || PLATFORM_ADMIN_EMAILS.includes(data.email?.toLowerCase())) {
        return createResponse({ 
          success: false, 
          error: { code: 'NOT_FOUND', message: 'Corretor not found' } 
        }, 404);
      }

      return createResponse({ 
        success: true, 
        data: {
          id: data.id,
          name: data.full_name,
          email: data.email,
          phone: data.phone,
          avatar_url: data.avatar_url,
          role: member.role || 'corretor',
        }
      });
    }

    default:
      return createResponse({ 
        success: false, 
        error: { code: 'METHOD_NOT_ALLOWED', message: 'Only GET method is allowed for corretores' } 
      }, 405);
  }
}

// ===================== CAMPOS PERSONALIZADOS =====================

function slugify(s: string): string {
  return String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

const VALID_TIPOS = ['texto','textarea','numero','data','booleano','selecao'];

async function handleCamposPersonalizados(supabase: any, method: string, chaveParam: string | undefined, body: any, tenantId: string): Promise<Response> {
  if (method === 'GET') {
    const { data, error } = await supabase
      .from('campos_personalizados')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('ordem', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;
    return createResponse({ success: true, data });
  }

  if (method === 'POST') {
    const chave = slugify(body.chave || body.rotulo || '');
    if (!chave || !body.rotulo) {
      return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: '"chave" (ou "rotulo") e "rotulo" são obrigatórios' } }, 400);
    }
    const tipo = body.tipo || 'texto';
    if (!VALID_TIPOS.includes(tipo)) {
      return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: `tipo inválido. Use: ${VALID_TIPOS.join(', ')}` } }, 400);
    }

    // idempotent: return existing if same chave
    const { data: existing } = await supabase
      .from('campos_personalizados')
      .select('*').eq('tenant_id', tenantId).eq('chave', chave).maybeSingle();
    if (existing) {
      return createResponse({ success: true, data: existing, message: 'Campo já existe' });
    }

    const insertData = {
      tenant_id: tenantId,
      chave,
      rotulo: body.rotulo,
      tipo,
      opcoes: body.opcoes ?? null,
      ordem: typeof body.ordem === 'number' ? body.ordem : 0,
      ativo: body.ativo === false ? false : true,
    };
    const { data, error } = await supabase.from('campos_personalizados').insert(insertData).select().single();
    if (error) throw error;
    return createResponse({ success: true, data }, 201);
  }

  if (method === 'PUT' || method === 'PATCH') {
    if (!chaveParam) return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'chave é obrigatória' } }, 400);
    const update: any = {};
    if (body.rotulo !== undefined) update.rotulo = body.rotulo;
    if (body.tipo !== undefined) {
      if (!VALID_TIPOS.includes(body.tipo)) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'tipo inválido' } }, 400);
      }
      update.tipo = body.tipo;
    }
    if (body.opcoes !== undefined) update.opcoes = body.opcoes;
    if (body.ordem !== undefined) update.ordem = body.ordem;
    if (body.ativo !== undefined) update.ativo = body.ativo;

    const { data, error } = await supabase
      .from('campos_personalizados')
      .update(update)
      .eq('tenant_id', tenantId)
      .eq('chave', chaveParam)
      .select().maybeSingle();
    if (error) throw error;
    if (!data) return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Campo não encontrado' } }, 404);
    return createResponse({ success: true, data });
  }

  if (method === 'DELETE') {
    if (!chaveParam) return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'chave é obrigatória' } }, 400);
    const { data, error } = await supabase
      .from('campos_personalizados')
      .update({ ativo: false })
      .eq('tenant_id', tenantId)
      .eq('chave', chaveParam)
      .select().maybeSingle();
    if (error) throw error;
    if (!data) return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Campo não encontrado' } }, 404);
    return createResponse({ success: true, data, message: 'Campo desativado' });
  }

  return createResponse({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: method } }, 405);
}

async function ensureCamposExist(supabase: any, tenantId: string, chaves: string[]): Promise<void> {
  if (!chaves.length) return;
  const { data: existing } = await supabase
    .from('campos_personalizados')
    .select('chave')
    .eq('tenant_id', tenantId)
    .in('chave', chaves);
  const existingSet = new Set((existing || []).map((r: any) => r.chave));
  const missing = chaves.filter(c => !existingSet.has(c));
  if (missing.length) {
    const rows = missing.map((c, i) => ({
      tenant_id: tenantId,
      chave: c,
      rotulo: c.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
      tipo: 'texto',
      ordem: 1000 + i,
      ativo: true,
    }));
    await supabase.from('campos_personalizados').insert(rows);
  }
}

async function upsertLeadCampos(supabase: any, tenantId: string, leadId: string, valores: Record<string, any>): Promise<Record<string, string | null>> {
  const entries = Object.entries(valores || {}).map(([k, v]) => [slugify(k), v] as [string, any]).filter(([k]) => !!k);
  if (!entries.length) return {};

  await ensureCamposExist(supabase, tenantId, entries.map(([k]) => k));

  const rows = entries.map(([chave, valor]) => ({
    tenant_id: tenantId,
    lead_id: leadId,
    campo_chave: chave,
    valor: valor === null || valor === undefined ? null : String(valor),
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase
    .from('valores_campos_personalizados')
    .upsert(rows, { onConflict: 'lead_id,campo_chave' });
  if (error) throw error;

  const { data: all } = await supabase
    .from('valores_campos_personalizados')
    .select('campo_chave, valor')
    .eq('lead_id', leadId)
    .eq('tenant_id', tenantId);
  const out: Record<string, string | null> = {};
  for (const r of all || []) out[r.campo_chave] = r.valor;
  return out;
}

async function handleLeadCampos(supabase: any, method: string, leadId: string, body: any, tenantId: string): Promise<Response> {
  // Validate lead belongs to tenant
  const { data: lead } = await supabase.from('leads').select('id').eq('id', leadId).eq('tenant_id', tenantId).maybeSingle();
  if (!lead) return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead não encontrado' } }, 404);

  if (method === 'GET') {
    const { data } = await supabase
      .from('valores_campos_personalizados')
      .select('campo_chave, valor')
      .eq('lead_id', leadId)
      .eq('tenant_id', tenantId);
    const out: Record<string, string | null> = {};
    for (const r of data || []) out[r.campo_chave] = r.valor;
    return createResponse({ success: true, data: out });
  }

  if (method === 'PUT' || method === 'PATCH') {
    const out = await upsertLeadCampos(supabase, tenantId, leadId, body || {});
    return createResponse({ success: true, data: out, message: 'Campos atualizados' });
  }

  return createResponse({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: method } }, 405);
}

async function handleLeadCamposByPhone(supabase: any, method: string, telefone: string, body: any, tenantId: string): Promise<Response> {
  if (method !== 'PUT' && method !== 'PATCH') {
    return createResponse({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use PUT' } }, 405);
  }
  const normalized = String(telefone || '').replace(/\D/g, '');
  if (!normalized) {
    return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Telefone inválido' } }, 400);
  }

  let { data: lead } = await supabase
    .from('leads')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('phone_normalized', normalized)
    .maybeSingle();

  let created = false;
  if (!lead) {
    const ins = await supabase.from('leads').insert({
      tenant_id: tenantId,
      name: telefone,
      phone: telefone,
      source: 'api',
      stage: 'novo',
      status: 'active',
    }).select('id').single();
    if (ins.error) throw ins.error;
    lead = ins.data;
    created = true;
    await supabase.from('activity_log').insert({
      lead_id: lead.id,
      action: 'lead_created',
      description: 'Lead criado via API (by-telefone)',
      tenant_id: tenantId,
    });
  }

  const campos = await upsertLeadCampos(supabase, tenantId, lead.id, body || {});
  return createResponse({ success: true, data: { lead_id: lead.id, created, campos } }, created ? 201 : 200);
}


// TAGS HANDLER  -  /api/tags
async function handleTags(supabase: any, method: string, id: string | undefined, body: any, tenantId: string): Promise<Response> {
  if (method === 'GET' && !id) {
    const { data, error } = await supabase
      .from('lead_tags')
      .select('id, name, color, created_at')
      .eq('tenant_id', tenantId)
      .order('name', { ascending: true });
    if (error) throw error;
    return createResponse({ success: true, data: data || [] });
  }

  if (method === 'POST' && !id) {
    const name = (body?.name || '').toString().trim();
    const color = (body?.color || '#3b82f6').toString();
    if (!name) {
      return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'name is required' } }, 400);
    }
    const { data, error } = await supabase
      .from('lead_tags')
      .insert({ tenant_id: tenantId, name, color })
      .select('id, name, color, created_at')
      .maybeSingle();
    if (error) {
      if (error.code === '23505') {
        return createResponse({ success: false, error: { code: 'DUPLICATE_TAG', message: 'Tag with this name already exists' } }, 409);
      }
      throw error;
    }
    return createResponse({ success: true, data, message: 'Tag created' }, 201);
  }

  if (method === 'DELETE' && id) {
    const { error } = await supabase.from('lead_tags').delete().eq('id', id).eq('tenant_id', tenantId);
    if (error) throw error;
    return createResponse({ success: true, message: 'Tag deleted' });
  }

  return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid method/path for tags' } }, 400);
}

// LEAD TAGS HANDLER  -  /api/leads/{lead_id}/tags
async function handleLeadTags(supabase: any, method: string, leadId: string, tagId: string | undefined, body: any, tenantId: string): Promise<Response> {
  // Validate lead belongs to tenant
  const { data: lead } = await supabase
    .from('leads').select('id').eq('id', leadId).eq('tenant_id', tenantId).maybeSingle();
  if (!lead) {
    return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found' } }, 404);
  }

  if (method === 'GET') {
    const { data, error } = await supabase
      .from('lead_tag_assignments')
      .select('tag:lead_tags!inner(id, name, color)')
      .eq('lead_id', leadId)
      .eq('tenant_id', tenantId);
    if (error) throw error;
    const tags = (data || []).map((r: any) => r.tag);
    return createResponse({ success: true, data: tags });
  }

  if (method === 'POST') {
    const tag_id = (body?.tag_id || '').toString();
    if (!tag_id) {
      return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'tag_id is required' } }, 400);
    }
    // Validate tag belongs to tenant
    const { data: tag } = await supabase
      .from('lead_tags').select('id').eq('id', tag_id).eq('tenant_id', tenantId).maybeSingle();
    if (!tag) {
      return createResponse({ success: false, error: { code: 'INVALID_TAG', message: 'tag_id not found in tenant' } }, 400);
    }
    const { error } = await supabase
      .from('lead_tag_assignments')
      .insert({ lead_id: leadId, tag_id, tenant_id: tenantId });
    if (error && error.code !== '23505') throw error;
    return createResponse({ success: true, message: 'Tag applied' }, 201);
  }

  if (method === 'DELETE' && tagId) {
    const { error } = await supabase
      .from('lead_tag_assignments')
      .delete()
      .eq('lead_id', leadId)
      .eq('tag_id', tagId)
      .eq('tenant_id', tenantId);
    if (error) throw error;
    return createResponse({ success: true, message: 'Tag removed from lead' });
  }

  return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid method/path for lead tags' } }, 400);
}
```

### supabase/functions/backup-tenant/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Verify caller
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Check platform admin
    const { data: isAdmin } = await adminClient.rpc("is_platform_admin", { _user_id: claimsData.claims.sub });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const { tenant_id } = await req.json();
    if (!tenant_id) {
      return new Response(JSON.stringify({ error: "tenant_id required" }), { status: 400, headers: corsHeaders });
    }

    // Fetch tenant
    const { data: tenant } = await adminClient.from("tenants").select("*").eq("id", tenant_id).single();
    if (!tenant) {
      return new Response(JSON.stringify({ error: "Tenant not found" }), { status: 404, headers: corsHeaders });
    }

    // Fetch all related data
    const tables = [
      "tenant_members", "leads", "empreendimentos", "construtoras",
      "conversations", "activity_log", "formularios", "formulario_documentos",
      "funil_etapas", "corretor_metas", "company_settings", "config_whatsapp",
      "api_keys", "webhook_endpoints", "webhook_logs",
    ];

    const backup: Record<string, any> = {
      version: "1.0",
      created_at: new Date().toISOString(),
      tenant,
    };

    for (const table of tables) {
      const { data } = await adminClient.from(table).select("*").eq("tenant_id", tenant_id);
      backup[table] = data || [];
    }

    // Fetch profiles of members
    const memberUserIds = (backup.tenant_members || []).map((m: any) => m.user_id);
    if (memberUserIds.length > 0) {
      const { data: profiles } = await adminClient.from("profiles").select("*").in("id", memberUserIds);
      backup.profiles = profiles || [];

      const { data: userRoles } = await adminClient.from("user_roles").select("*").in("user_id", memberUserIds);
      backup.user_roles = userRoles || [];

      const { data: userPerms } = await adminClient.from("user_permissions").select("*").in("user_id", memberUserIds);
      backup.user_permissions = userPerms || [];
    } else {
      backup.profiles = [];
      backup.user_roles = [];
      backup.user_permissions = [];
    }

    const jsonStr = JSON.stringify(backup, null, 2);
    const fileName = `${tenant.slug}_${Date.now()}.json`;

    // Upload to storage
    const { error: uploadError } = await adminClient.storage
      .from("tenant-backups")
      .upload(fileName, new Blob([jsonStr], { type: "application/json" }), {
        contentType: "application/json",
        upsert: false,
      });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      return new Response(JSON.stringify({ error: "Failed to upload backup", details: uploadError.message }), {
        status: 500, headers: corsHeaders,
      });
    }

    // Create signed URL (valid 1 hour)
    const { data: signedUrl } = await adminClient.storage
      .from("tenant-backups")
      .createSignedUrl(fileName, 3600);

    return new Response(JSON.stringify({
      success: true,
      file_name: fileName,
      download_url: signedUrl?.signedUrl || null,
      backup_json: jsonStr,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    console.error("Backup error:", err);
    return new Response(JSON.stringify({ error: "Internal error", details: String(err) }), {
      status: 500, headers: corsHeaders,
    });
  }
});
```

### supabase/functions/create-user/index.ts
```typescript
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CreateUserRequest {
  email: string;
  fullName: string;
  phone?: string;
  role: "admin" | "gerente" | "corretor";
  permissions: string[];
  password?: string;
  mustChangePassword?: boolean;
  generatePassword?: boolean;
}

function generateStrongPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*?";
  const all = upper + lower + digits + symbols;
  const rand = (set: string) => set[Math.floor(Math.random() * set.length)];
  let pwd = rand(upper) + rand(lower) + rand(digits) + rand(symbols);
  for (let i = pwd.length; i < length; i++) pwd += rand(all);
  return pwd.split("").sort(() => Math.random() - 0.5).join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify the caller is authenticated and is an admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Não autorizado");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !callerUser) {
      throw new Error("Não autorizado");
    }

    const { email, fullName, phone, role, permissions, password, tenantId, mustChangePassword, generatePassword }: CreateUserRequest & { tenantId: string } = await req.json();

    if (!tenantId) {
      throw new Error("tenantId é obrigatório");
    }

    // Check if caller is admin in this tenant OR platform admin
    const { data: platformCheck } = await supabaseAdmin.rpc("is_platform_admin", { _user_id: callerUser.id });
    
    if (!platformCheck) {
      const { data: memberData } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", callerUser.id)
        .eq("tenant_id", tenantId)
        .single();

      if (memberData?.role !== "admin") {
        throw new Error("Apenas administradores podem criar usuários");
      }
    }

    if (!email || !fullName) {
      throw new Error("Email e nome são obrigatórios");
    }

    // Check user limit for this tenant
    const { data: tenantData } = await supabaseAdmin
      .from("tenants")
      .select("max_users")
      .eq("id", tenantId)
      .single();

    const maxUsers = tenantData?.max_users ?? 5;

    const { count: currentCount } = await supabaseAdmin
      .from("tenant_members")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("is_active", true);

    if ((currentCount || 0) >= maxUsers) {
      throw new Error(`Limite de ${maxUsers} usuários atingido para esta empresa. Entre em contato com o administrador da plataforma.`);
    }

    // Create user via Admin API (doesn't affect caller session)
    const createUserData: any = {
      email,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    };

    // If password provided, use it; if generatePassword, create strong one; otherwise random temp
    let generatedPassword: string | null = null;
    if (password) {
      createUserData.password = password;
    } else if (generatePassword) {
      generatedPassword = generateStrongPassword(12);
      createUserData.password = generatedPassword;
    } else {
      createUserData.password = crypto.randomUUID() + "A1!";
    }

    let { data: authData, error: createError } = await supabaseAdmin.auth.admin.createUser(createUserData);
    let reusedExisting = false;

    if (createError) {
      const isEmailExists =
        (createError as any).code === "email_exists" ||
        createError.message?.toLowerCase().includes("already been registered") ||
        createError.message?.toLowerCase().includes("already registered");

      if (isEmailExists) {
        // Try to reuse an orphan auth user (no active tenant_member link)
        console.log(`Email ${email} already exists in auth.users — checking for orphan...`);
        const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
        const existing = list?.users?.find(
          (u) => u.email?.toLowerCase() === email.toLowerCase()
        );

        if (!existing) {
          throw new Error("Este email já está cadastrado");
        }

        const { data: existingLinks } = await supabaseAdmin
          .from("tenant_members")
          .select("tenant_id, is_active")
          .eq("user_id", existing.id)
          .eq("is_active", true);

        if (existingLinks && existingLinks.length > 0) {
          throw new Error("Este email já pertence a outra empresa ativa.");
        }

        // Reuse the orphan: optionally reset password, then continue with profile/tenant_member setup
        if (createUserData.password) {
          await supabaseAdmin.auth.admin.updateUserById(existing.id, {
            password: createUserData.password,
            user_metadata: { full_name: fullName },
            email_confirm: true,
          });
        }
        authData = { user: existing } as any;
        reusedExisting = true;
        console.log(`Reusing orphan auth user ${existing.id}`);
      } else {
        console.error("Error creating user:", createError);
        throw createError;
      }
    }

    if (!authData?.user) {
      throw new Error("Erro ao criar usuário");
    }

    const userId = authData.user.id;
    console.log(`User ready with ID: ${userId} (reused=${reusedExisting})`);

    // Ensure profile exists (fallback if trigger didn't fire) and update fields
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .upsert({
        id: userId,
        full_name: fullName,
        email: email,
        role: role,
        is_approved: true,
        approved_at: new Date().toISOString(),
        approved_by: callerUser.id,
        phone: phone || null,
        must_change_password: !!mustChangePassword,
      }, { onConflict: "id" });

    if (profileError) {
      console.error("Error upserting profile:", profileError);
      throw new Error("Erro ao criar perfil do usuário: " + profileError.message);
    }

    // Add user as tenant member
    const { error: memberError } = await supabaseAdmin
      .from("tenant_members")
      .insert({
        tenant_id: tenantId,
        user_id: userId,
        role: role,
      });

    if (memberError) {
      console.error("Error inserting tenant member:", memberError);
      throw new Error("Erro ao adicionar membro ao tenant: " + memberError.message);
    }

    // Delete existing roles then insert correct one
    await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId);

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role });

    if (roleError) {
      console.error("Error inserting user role:", roleError);
    }

    // Set permissions (if not admin)
    if (role !== "admin" && permissions.length > 0) {
      // Delete any existing permissions
      await supabaseAdmin
        .from("user_permissions")
        .delete()
        .eq("user_id", userId);

      // Insert new permissions
      await supabaseAdmin
        .from("user_permissions")
        .insert(permissions.map(p => ({ user_id: userId, permission: p })));
    }

    // If no password was provided, send password reset email
    if (!password) {
      console.log(`Sending password reset email to: ${email}`);
      const { error: resetError } = await supabaseAdmin.auth.admin.generateLink({
        type: "recovery",
        email,
      });

      if (resetError) {
        console.error("Error sending reset email:", resetError);
      }
    }

    // Dispatch webhooks (user.created and user.approved since user is auto-approved)
    const userPayload = {
      user_uid: userId,
      email,
      full_name: fullName,
      phone: phone || null,
      role,
      permissions,
      tenant_id: tenantId,
      created_by: callerUser.id,
      created_at: new Date().toISOString(),
    };
    try {
      console.log(`[create-user] dispatching user.created for tenant=${tenantId} user=${userId}`);
      await dispatchTenantWebhook(supabaseAdmin, tenantId, "user.created", userPayload);
      console.log(`[create-user] user.created dispatched`);
    } catch (whErr) {
      console.error(`[create-user] user.created dispatch failed:`, whErr);
    }
    try {
      console.log(`[create-user] dispatching user.approved for tenant=${tenantId} user=${userId}`);
      await dispatchTenantWebhook(supabaseAdmin, tenantId, "user.approved", userPayload);
      console.log(`[create-user] user.approved dispatched`);
    } catch (whErr) {
      console.error(`[create-user] user.approved dispatch failed:`, whErr);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        userId,
        generatedPassword: generatedPassword && platformCheck ? generatedPassword : undefined,
        message: password ? "Usuário criado com senha definida" : "Usuário criado."
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  } catch (error: any) {
    console.error("Error in create-user function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 400, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
```

### supabase/functions/delete-tenant/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: isAdmin } = await adminClient.rpc("is_platform_admin", { _user_id: claimsData.claims.sub });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const { tenant_id, skip_backup } = await req.json();
    if (!tenant_id) {
      return new Response(JSON.stringify({ error: "tenant_id required" }), { status: 400, headers: corsHeaders });
    }

    const { data: tenant } = await adminClient.from("tenants").select("*").eq("id", tenant_id).single();
    if (!tenant) {
      return new Response(JSON.stringify({ error: "Tenant not found" }), { status: 404, headers: corsHeaders });
    }

    // Step 1: Generate backup (unless skipped)
    let backupUrl: string | null = null;
    if (!skip_backup) {
      // Call backup function internally
      const backupResp = await fetch(`${supabaseUrl}/functions/v1/backup-tenant`, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ tenant_id }),
      });
      const backupData = await backupResp.json();
      if (backupData.download_url) {
        backupUrl = backupData.download_url;
      }
    }

    // Step 2: Get member user_ids
    const { data: members } = await adminClient.from("tenant_members").select("user_id").eq("tenant_id", tenant_id);
    const memberUserIds = (members || []).map((m: any) => m.user_id);

    // Step 3: Delete in dependency order
    // 3a. formulario_documentos
    await adminClient.from("formulario_documentos").delete().eq("tenant_id", tenant_id);
    // 3b. webhook_logs
    await adminClient.from("webhook_logs").delete().eq("tenant_id", tenant_id);
    // 3c. conversations
    await adminClient.from("conversations").delete().eq("tenant_id", tenant_id);
    // 3d. activity_log
    await adminClient.from("activity_log").delete().eq("tenant_id", tenant_id);
    // 3e. formularios
    await adminClient.from("formularios").delete().eq("tenant_id", tenant_id);
    // 3f. leads
    await adminClient.from("leads").delete().eq("tenant_id", tenant_id);
    // 3g. empreendimentos
    await adminClient.from("empreendimentos").delete().eq("tenant_id", tenant_id);
    // 3h. construtoras
    await adminClient.from("construtoras").delete().eq("tenant_id", tenant_id);
    // 3i. funil_etapas
    await adminClient.from("funil_etapas").delete().eq("tenant_id", tenant_id);
    // 3j. corretor_metas
    await adminClient.from("corretor_metas").delete().eq("tenant_id", tenant_id);
    // 3k. company_settings
    await adminClient.from("company_settings").delete().eq("tenant_id", tenant_id);
    // 3l. config_whatsapp
    await adminClient.from("config_whatsapp").delete().eq("tenant_id", tenant_id);
    // 3m. api_keys
    await adminClient.from("api_keys").delete().eq("tenant_id", tenant_id);
    // 3n. webhook_endpoints
    await adminClient.from("webhook_endpoints").delete().eq("tenant_id", tenant_id);

    // 3o. user_permissions and user_roles for members
    if (memberUserIds.length > 0) {
      await adminClient.from("user_permissions").delete().in("user_id", memberUserIds);
      await adminClient.from("user_roles").delete().in("user_id", memberUserIds);
    }

    // 3p. Find users exclusive to this tenant
    const exclusiveUserIds: string[] = [];
    for (const uid of memberUserIds) {
      const { data: otherMemberships } = await adminClient
        .from("tenant_members")
        .select("id")
        .eq("user_id", uid)
        .neq("tenant_id", tenant_id);
      if (!otherMemberships || otherMemberships.length === 0) {
        exclusiveUserIds.push(uid);
      }
    }

    // 3q. Delete tenant_members
    await adminClient.from("tenant_members").delete().eq("tenant_id", tenant_id);

    // 3r. Delete profiles and auth.users for exclusive users
    if (exclusiveUserIds.length > 0) {
      await adminClient.from("profiles").delete().in("id", exclusiveUserIds);
      for (const uid of exclusiveUserIds) {
        await adminClient.auth.admin.deleteUser(uid);
      }
    }

    // 3s. Delete tenant
    await adminClient.from("tenants").delete().eq("id", tenant_id);

    return new Response(JSON.stringify({
      success: true,
      deleted_tenant: tenant.name,
      backup_url: backupUrl,
      deleted_users: exclusiveUserIds.length,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    console.error("Delete tenant error:", err);
    return new Response(JSON.stringify({ error: "Internal error", details: String(err) }), {
      status: 500, headers: corsHeaders,
    });
  }
});
```

### supabase/functions/delete-user/index.ts
```typescript
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface DeleteUserRequest {
  userId: string;
  action: "transfer" | "redistribute" | "delete";
  transferToUserId?: string;
  tenantId?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify the caller is authenticated and is an admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Não autorizado");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !callerUser) {
      throw new Error("Não autorizado");
    }

    // Parse body early so we know which tenant to check
    const body: DeleteUserRequest = await req.json();
    const { userId, action = "delete", transferToUserId, tenantId } = body;

    // Authorization: platform admin OR global admin OR tenant admin of the target tenant
    const { data: isPlatform } = await supabaseAdmin.rpc("is_platform_admin", {
      _user_id: callerUser.id,
    });

    let authorized = !!isPlatform;

    if (!authorized) {
      const { data: roleData } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", callerUser.id)
        .maybeSingle();
      if (roleData?.role === "admin") authorized = true;
    }

    if (!authorized) {
      // Resolve the tenant of the target user (or use provided one)
      let checkTenantId = tenantId;
      if (!checkTenantId) {
        const { data: tm } = await supabaseAdmin
          .from("tenant_members")
          .select("tenant_id")
          .eq("user_id", userId)
          .limit(1)
          .maybeSingle();
        checkTenantId = tm?.tenant_id;
      }
      if (checkTenantId) {
        const { data: callerTm } = await supabaseAdmin
          .from("tenant_members")
          .select("role, is_active")
          .eq("user_id", callerUser.id)
          .eq("tenant_id", checkTenantId)
          .eq("is_active", true)
          .maybeSingle();
        if (callerTm?.role === "admin") authorized = true;
      }
    }

    if (!authorized) {
      throw new Error("Apenas administradores podem excluir usuários");
    }

    if (!userId) {
      throw new Error("ID do usuário é obrigatório");
    }

    // Prevent self-deletion
    if (userId === callerUser.id) {
      throw new Error("Você não pode excluir seu próprio usuário");
    }

    // Capture user info BEFORE deletion for webhook payload
    const { data: profileSnapshot } = await supabaseAdmin
      .from("profiles")
      .select("full_name, email, phone, role")
      .eq("id", userId)
      .single();

    // Resolve tenant from body, otherwise infer from tenant_members
    let resolvedTenantId = tenantId;
    if (!resolvedTenantId) {
      const { data: tm } = await supabaseAdmin
        .from("tenant_members")
        .select("tenant_id")
        .eq("user_id", userId)
        .limit(1)
        .maybeSingle();
      resolvedTenantId = tm?.tenant_id;
    }
    console.log(`[delete-user] resolvedTenantId=${resolvedTenantId} action=${action}`);

    console.log(`Deleting user: ${userId} with action: ${action} (tenant: ${resolvedTenantId})`);

    // Handle leads and properties based on action
    if (action === "transfer" && transferToUserId) {
      console.log(`Transferring assets to user: ${transferToUserId}`);
      
      // Transfer leads
      const { error: leadsError } = await supabaseAdmin
        .from("leads")
        .update({ assigned_to: transferToUserId })
        .eq("assigned_to", userId);
      
      if (leadsError) {
        console.error("Error transferring leads:", leadsError);
        throw new Error("Erro ao transferir leads");
      }

      // Transfer properties
      const { error: propertiesError } = await supabaseAdmin
        .from("empreendimentos")
        .update({ responsible_agent: transferToUserId })
        .eq("responsible_agent", userId);
      
      if (propertiesError) {
        console.error("Error transferring properties:", propertiesError);
        throw new Error("Erro ao transferir imóveis");
      }

      console.log("Assets transferred successfully");
    } else if (action === "redistribute") {
      console.log("Redistributing assets (setting to null)");
      
      // Set leads assigned_to to null (back to pool)
      const { error: leadsError } = await supabaseAdmin
        .from("leads")
        .update({ assigned_to: null })
        .eq("assigned_to", userId);
      
      if (leadsError) {
        console.error("Error redistributing leads:", leadsError);
        throw new Error("Erro ao redistribuir leads");
      }

      // Set properties responsible_agent to null
      const { error: propertiesError } = await supabaseAdmin
        .from("empreendimentos")
        .update({ responsible_agent: null })
        .eq("responsible_agent", userId);
      
      if (propertiesError) {
        console.error("Error redistributing properties:", propertiesError);
        throw new Error("Erro ao redistribuir imóveis");
      }

      console.log("Assets redistributed successfully");
    }
    // For action === "delete", we just proceed without modifying leads/properties

    // Clear non-cascading FKs to profiles/auth.users that would block deletion
    await supabaseAdmin
      .from("webhook_endpoints")
      .update({ created_by: null })
      .eq("created_by", userId);

    await supabaseAdmin
      .from("profiles")
      .update({ approved_by: null })
      .eq("approved_by", userId);

    // activity_log has NO ACTION FK to profiles -> remove user history
    await supabaseAdmin
      .from("activity_log")
      .delete()
      .eq("user_id", userId);

    // conversations.sent_by NO ACTION -> nullify
    await supabaseAdmin
      .from("conversations")
      .update({ sent_by: null })
      .eq("sent_by", userId);

    // formularios.corretor_id NO ACTION -> nullify
    await supabaseAdmin
      .from("formularios")
      .update({ corretor_id: null })
      .eq("corretor_id", userId);

    // For action === "delete", also nullify direct refs (transfer/redistribute already handled)
    if (action === "delete") {
      await supabaseAdmin
        .from("leads")
        .update({ assigned_to: null })
        .eq("assigned_to", userId);

      await supabaseAdmin
        .from("empreendimentos")
        .update({ responsible_agent: null })
        .eq("responsible_agent", userId);
    }

    // Delete from user_permissions
    await supabaseAdmin
      .from("user_permissions")
      .delete()
      .eq("user_id", userId);

    // Delete from user_roles
    await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId);

    // Delete from profiles
    await supabaseAdmin
      .from("profiles")
      .delete()
      .eq("id", userId);

    // Delete from auth.users using Admin API
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (deleteError) {
      console.error("Error deleting from auth.users:", JSON.stringify(deleteError));
      throw new Error(
        "Erro ao excluir usuário do sistema de autenticação: " +
          (deleteError.message || "desconhecido")
      );
    }

    console.log(`User ${userId} deleted successfully`);

    // Dispatch webhook (multi-tenant scoped) — isolated try/catch
    if (resolvedTenantId) {
      try {
        console.log(`[delete-user] dispatching user.deleted for tenant=${resolvedTenantId}`);
        await dispatchTenantWebhook(supabaseAdmin, resolvedTenantId, "user.deleted", {
          user_uid: userId,
          email: profileSnapshot?.email || null,
          full_name: profileSnapshot?.full_name || null,
          phone: profileSnapshot?.phone || null,
          role: profileSnapshot?.role || null,
          tenant_id: resolvedTenantId,
          deleted_by: callerUser.id,
          action,
          transferred_to: transferToUserId ?? null,
          deleted_at: new Date().toISOString(),
        });
        console.log(`[delete-user] user.deleted dispatched`);
      } catch (whErr) {
        console.error(`[delete-user] webhook dispatch failed:`, whErr);
      }
    } else {
      console.warn(`[delete-user] no resolvedTenantId — skipping webhook`);
    }

    return new Response(
      JSON.stringify({ success: true, message: "Usuário excluído com sucesso" }),
      { 
        status: 200, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  } catch (error: any) {
    console.error("Error in delete-user function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 400, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
```

### supabase/functions/dispatch-appointment-reminders/index.ts
```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const in2h = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  // Window: any appointment whose scheduled_at falls in (now, in24h] needing a 24h reminder
  // and (now, in2h] needing a 2h reminder
  const horizon = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  const { data: appts, error } = await supabase
    .from("lead_appointments")
    .select("id, tenant_id, lead_id, title, scheduled_at, location, status, reminder_24h_sent, reminder_2h_sent")
    .in("status", ["scheduled", "confirmed"])
    .gte("scheduled_at", now.toISOString())
    .lte("scheduled_at", horizon.toISOString());

  if (error) {
    console.error("[appt-reminders] fetch error", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let enqueued24 = 0;
  let enqueued2 = 0;

  for (const a of appts || []) {
    const sched = new Date(a.scheduled_at);
    const want24 = !a.reminder_24h_sent && sched <= in24h;
    const want2 = !a.reminder_2h_sent && sched <= in2h;
    if (!want24 && !want2) continue;

    const { data: lead } = await supabase
      .from("leads")
      .select("id, name, phone, assigned_to")
      .eq("id", a.lead_id)
      .maybeSingle();

    if (want24) {
      await supabase.from("webhook_outbox").insert({
        tenant_id: a.tenant_id,
        event: "appointment.reminder_24h",
        payload: {
          tenant_id: a.tenant_id,
          appointment_id: a.id,
          lead_id: a.lead_id,
          lead_name: lead?.name,
          lead_phone: lead?.phone,
          assigned_to: lead?.assigned_to,
          title: a.title,
          scheduled_at: a.scheduled_at,
          location: a.location,
        },
      });
      await supabase
        .from("lead_appointments")
        .update({ reminder_24h_sent: true })
        .eq("id", a.id);
      enqueued24++;
    }

    if (want2) {
      await supabase.from("webhook_outbox").insert({
        tenant_id: a.tenant_id,
        event: "appointment.reminder_2h",
        payload: {
          tenant_id: a.tenant_id,
          appointment_id: a.id,
          lead_id: a.lead_id,
          lead_name: lead?.name,
          lead_phone: lead?.phone,
          assigned_to: lead?.assigned_to,
          title: a.title,
          scheduled_at: a.scheduled_at,
          location: a.location,
        },
      });
      await supabase
        .from("lead_appointments")
        .update({ reminder_2h_sent: true })
        .eq("id", a.id);
      enqueued2++;
    }
  }

  return new Response(
    JSON.stringify({ enqueued_24h: enqueued24, enqueued_2h: enqueued2 }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
```

### supabase/functions/dispatch-webhook-outbox/index.ts
```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  // Fetch up to 50 pending events that are ready to dispatch
  const { data: events, error } = await supabase
    .from("webhook_outbox")
    .select("*")
    .is("dispatched_at", null)
    .lte("next_attempt_at", new Date().toISOString())
    .lt("attempts", 6)
    .order("created_at", { ascending: true })
    .limit(50);

  if (error) {
    console.error("[outbox] fetch error", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const ev of events || []) {
    processed++;
    // Find active endpoints subscribed to this event
    const { data: endpoints } = await supabase
      .from("webhook_endpoints")
      .select("id, url, secret, headers, events")
      .eq("tenant_id", ev.tenant_id)
      .eq("is_active", true);

    const subscribed = (endpoints || []).filter((e: any) =>
      Array.isArray(e.events) && e.events.includes(ev.event)
    );

    if (subscribed.length === 0) {
      // Nothing to deliver — mark as dispatched
      await supabase
        .from("webhook_outbox")
        .update({ dispatched_at: new Date().toISOString(), last_error: "no_subscribers" })
        .eq("id", ev.id);
      continue;
    }

    const body = JSON.stringify({
      event: ev.event,
      tenant_id: ev.tenant_id,
      occurred_at: ev.created_at,
      data: ev.payload,
    });

    let anyFailure: string | null = null;
    for (const ep of subscribed) {
      try {
        const sig = ep.secret ? await hmacSha256Hex(ep.secret, body) : "";
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "X-Webhook-Event": ev.event,
          "X-Webhook-Id": ev.id,
          ...(ep.headers || {}),
        };
        if (sig) headers["X-Webhook-Signature"] = `sha256=${sig}`;
        const resp = await fetch(ep.url, { method: "POST", headers, body });
        if (!resp.ok) {
          anyFailure = `endpoint ${ep.id} HTTP ${resp.status}`;
          console.warn("[outbox] delivery failed", anyFailure);
        } else {
          await supabase
            .from("webhook_endpoints")
            .update({ last_triggered_at: new Date().toISOString() })
            .eq("id", ep.id);
        }
      } catch (e: any) {
        anyFailure = `endpoint ${ep.id} ${e.message}`;
        console.error("[outbox] delivery error", anyFailure);
      }
    }

    if (anyFailure) {
      failed++;
      const attempts = (ev.attempts || 0) + 1;
      // Exponential backoff: 1, 5, 15, 60, 240 minutes
      const backoffMin = [1, 5, 15, 60, 240, 1440][Math.min(attempts - 1, 5)];
      const next = new Date(Date.now() + backoffMin * 60 * 1000).toISOString();
      await supabase
        .from("webhook_outbox")
        .update({
          attempts,
          last_error: anyFailure,
          next_attempt_at: next,
          dispatched_at: attempts >= 6 ? new Date().toISOString() : null,
        })
        .eq("id", ev.id);
    } else {
      succeeded++;
      await supabase
        .from("webhook_outbox")
        .update({ dispatched_at: new Date().toISOString(), last_error: null })
        .eq("id", ev.id);
    }
  }

  return new Response(
    JSON.stringify({ processed, succeeded, failed }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
```

### supabase/functions/import-leads-background/index.ts
```typescript
// Background processor for large lead CSV imports.
// Client uploads a JSON payload to storage `lead-imports/<tenant_id>/<batch_id>.json`,
// then calls this function which kicks off processing via EdgeRuntime.waitUntil
// and returns immediately. Progress is tracked on `lead_import_batches`.

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface LeadCSVRow {
  nome: string;
  telefone: string;
  email?: string;
  origem?: string;
  tipo_imovel?: string;
  faixa_preco?: string;
  interesse?: string;
  corretor?: string;
  status?: string;
  funil?: string;
  etapa?: string;
}

interface Payload {
  rows: LeadCSVRow[];
  resolutions: Record<string, string>;
  fallback_user_id: string | null;
  default_pipeline_id?: string | null;
  default_stage_id?: string | null;
}

const ADMIN_FALLBACK = "__admin__";
const CHUNK = 2000;

const normName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

function standardizeBrazilianPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = String(phone).replace(/\D/g, "");
  if (!d) return null;
  d = d.replace(/^0+/, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) {
    const ddd = parseInt(d.slice(2, 4), 10);
    if (ddd < 11 || ddd > 99) return null;
    if (d.length === 13 && d[4] !== "9") return null;
    return d;
  }
  if (d.length === 10 || d.length === 11) {
    const ddd = parseInt(d.slice(0, 2), 10);
    if (ddd < 11 || ddd > 99) return null;
    if (d.length === 11 && d[2] !== "9") return null;
    return "55" + d;
  }
  return null;
}

function normalizeStatus(raw?: string): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (["ativo", "active", "1", "yes", "sim", "true"].includes(v)) return "active";
  if (["inativo", "inactive", "0", "no", "nao", "não", "false"].includes(v)) return "lost";
  if (["ganho", "won", "ganha", "ganhou", "vendido"].includes(v)) return "won";
  if (["perdido", "lost", "perdeu", "perda"].includes(v)) return "lost";
  return undefined;
}

async function checkControl(
  admin: ReturnType<typeof createClient>,
  batchId: string,
): Promise<"cancel" | "pause" | null> {
  const { data } = await admin
    .from("lead_import_batches")
    .select("cancel_requested, pause_requested")
    .eq("id", batchId)
    .maybeSingle();
  if (!data) return "cancel";
  if ((data as any).cancel_requested) return "cancel";
  if ((data as any).pause_requested) return "pause";
  return null;
}

async function bulkUpsertWithFallback(
  admin: ReturnType<typeof createClient>,
  tenantId: string,
  batchId: string,
  payloadRows: any[],
): Promise<{ inserted: number; updated: number; errors: number }> {
  if (payloadRows.length === 0) return { inserted: 0, updated: 0, errors: 0 };

  const { data, error } = await admin.rpc("bulk_upsert_leads_import", {
    p_tenant_id: tenantId,
    p_batch_id: batchId,
    p_rows: payloadRows,
  });

  if (!error && data) {
    const row = Array.isArray(data) ? data[0] : data;
    return {
      inserted: Number(row?.inserted ?? 0),
      updated: Number(row?.updated ?? 0),
      errors: 0,
    };
  }

  if (payloadRows.length === 1) {
    console.error(
      "bulk_upsert row failed:",
      error?.message,
      "row:",
      JSON.stringify(payloadRows[0]).slice(0, 400),
    );
    return { inserted: 0, updated: 0, errors: 1 };
  }

  console.warn("bulk_upsert chunk failed, halving:", error?.message, "size:", payloadRows.length);
  const mid = Math.floor(payloadRows.length / 2);
  const a = await bulkUpsertWithFallback(admin, tenantId, batchId, payloadRows.slice(0, mid));
  const b = await bulkUpsertWithFallback(admin, tenantId, batchId, payloadRows.slice(mid));
  return {
    inserted: a.inserted + b.inserted,
    updated: a.updated + b.updated,
    errors: a.errors + b.errors,
  };
}

async function processBatch(
  admin: ReturnType<typeof createClient>,
  batchId: string,
  tenantId: string,
  payload: Payload,
  startIndex: number,
) {
  const { rows, resolutions, fallback_user_id, default_pipeline_id, default_stage_id } = payload;
  const total = rows.length;

  // Load tenant member profile mapping (small)
  const corretorMap = new Map<string, string>();
  {
    const { data: members } = await admin
      .from("tenant_members")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .eq("is_active", true);
    const ids = (members ?? []).map((m: any) => m.user_id);
    if (ids.length > 0) {
      const { data: profs } = await admin
        .from("profiles")
        .select("id, full_name, email")
        .in("id", ids);
      (profs ?? []).forEach((p: any) => {
        if (p.full_name) corretorMap.set(normName(p.full_name), p.id);
        if (p.email) corretorMap.set(normName(p.email), p.id);
      });
    }
  }

  // Load pipelines + stages for this tenant to resolve csv columns by name
  const pipelineMap = new Map<string, string>(); // normName(pipeline.name) -> pipeline.id
  const pipelineNameById = new Map<string, string>(); // pipeline.id -> pipeline.name
  // stage resolution: key `${pipelineId}::${normName(stageName)}` -> { id, name }
  const stageByPipelineKey = new Map<string, { id: string; name: string }>();
  // first stage per pipeline (lowest sort_order)
  const firstStageByPipeline = new Map<string, { id: string; name: string }>();
  {
    const { data: pipes } = await admin
      .from("pipelines")
      .select("id, name")
      .eq("tenant_id", tenantId);
    (pipes ?? []).forEach((p: any) => {
      pipelineMap.set(normName(p.name), p.id);
      pipelineNameById.set(p.id, p.name);
    });
    const { data: sts } = await admin
      .from("pipeline_stages")
      .select("id, name, pipeline_id, sort_order")
      .eq("tenant_id", tenantId)
      .order("sort_order", { ascending: true });
    (sts ?? []).forEach((s: any) => {
      stageByPipelineKey.set(`${s.pipeline_id}::${normName(s.name)}`, { id: s.id, name: s.name });
      if (!firstStageByPipeline.has(s.pipeline_id)) {
        firstStageByPipeline.set(s.pipeline_id, { id: s.id, name: s.name });
      }
    });
  }

  const defaultStageName = default_stage_id
    ? Array.from(stageByPipelineKey.values()).find((s) => s.id === default_stage_id)?.name ?? null
    : (default_pipeline_id ? firstStageByPipeline.get(default_pipeline_id)?.name ?? null : null);


  // Load current counters so resume continues totals correctly
  const { data: cur } = await admin
    .from("lead_import_batches")
    .select("success_count, updated_count, duplicates_count, invalid_count, errors_count")
    .eq("id", batchId)
    .maybeSingle();
  let success = (cur as any)?.success_count ?? 0;
  let updated = (cur as any)?.updated_count ?? 0;
  let duplicates = (cur as any)?.duplicates_count ?? 0;
  let invalid = (cur as any)?.invalid_count ?? 0;
  let errors = (cur as any)?.errors_count ?? 0;

  const seenInFile = new Set<string>();

  for (let chunkStart = startIndex; chunkStart < total; chunkStart += CHUNK) {
    const control = await checkControl(admin, batchId);
    if (control === "cancel") {
      await admin
        .from("lead_import_batches")
        .update({
          status: "cancelled",
          processed_count: chunkStart,
          resume_cursor: chunkStart,
        })
        .eq("id", batchId);
      await admin.storage.from("lead-imports").remove([`${tenantId}/${batchId}.json`]);
      return;
    }
    if (control === "pause") {
      await admin
        .from("lead_import_batches")
        .update({
          status: "paused",
          processed_count: chunkStart,
          resume_cursor: chunkStart,
          pause_requested: false,
        })
        .eq("id", batchId);
      return;
    }

    const slice = rows.slice(chunkStart, chunkStart + CHUNK);
    const rpcRows: any[] = [];

    for (const row of slice) {
      const standardized = standardizeBrazilianPhone(row.telefone);
      if (!row.nome?.trim() || !standardized) {
        invalid++;
        continue;
      }
      if (seenInFile.has(standardized)) {
        duplicates++;
        continue;
      }
      seenInFile.add(standardized);

      const corretorKey = row.corretor?.trim() ? normName(row.corretor) : "";
      let matched: string | undefined = corretorKey
        ? corretorMap.get(corretorKey)
        : undefined;
      if (!matched && corretorKey) {
        const resolved = resolutions[corretorKey];
        if (resolved && resolved !== ADMIN_FALLBACK) matched = resolved;
      }
      const assignedTo = matched ?? fallback_user_id ?? null;
      const statusNorm = normalizeStatus(row.status);

      // Pipeline is always the one selected in the upload modal.
      // Stage comes from the CSV `etapa` column (matched by name within that pipeline);
      // falls back to the first stage of the pipeline if missing/unmatched.
      const rowPipelineId: string | null = default_pipeline_id ?? null;
      let rowStageId: string | null = null;
      let rowStageName: string | null = null;
      const etapaRaw = row.etapa?.trim();
      if (rowPipelineId && etapaRaw) {
        const found = stageByPipelineKey.get(`${rowPipelineId}::${normName(etapaRaw)}`);
        if (found) {
          rowStageId = found.id;
          rowStageName = found.name;
        }
      }
      if (!rowStageId && rowPipelineId) {
        const first = firstStageByPipeline.get(rowPipelineId);
        if (first) {
          rowStageId = first.id;
          rowStageName = first.name;
        }
      }

      rpcRows.push({
        name: row.nome.trim(),
        phone: standardized,
        email: row.email || null,
        source: row.origem || "planilha",
        property_type: row.tipo_imovel || null,
        price_range: row.faixa_preco || null,
        interest: row.interesse || null,
        status: statusNorm || "active",
        assigned_to: assignedTo,
        pipeline_id: rowPipelineId,
        stage_id: rowStageId,
        stage: rowStageName,
      });
    }

    const result = await bulkUpsertWithFallback(admin, tenantId, batchId, rpcRows);
    success += result.inserted;
    updated += result.updated;
    errors += result.errors;

    const processed = Math.min(chunkStart + slice.length, total);
    await admin
      .from("lead_import_batches")
      .update({
        processed_count: processed,
        success_count: success,
        updated_count: updated,
        duplicates_count: duplicates,
        invalid_count: invalid,
        errors_count: errors,
        resume_cursor: processed,
      })
      .eq("id", batchId);
  }

  await admin
    .from("lead_import_batches")
    .update({
      processed_count: total,
      success_count: success,
      updated_count: updated,
      duplicates_count: duplicates,
      invalid_count: invalid,
      errors_count: errors,
      status: "completed",
    })
    .eq("id", batchId);

  await admin.storage.from("lead-imports").remove([`${tenantId}/${batchId}.json`]);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { batch_id, tenant_id, action } = body as {
      batch_id: string;
      tenant_id: string;
      action?: "start" | "resume";
    };
    if (!batch_id || !tenant_id) {
      return new Response(JSON.stringify({ error: "missing batch_id or tenant_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Validate caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userRes } = await userClient.auth.getUser();
    if (!userRes?.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: isPlatformAdmin } = await admin.rpc("is_platform_admin", {
      _user_id: userRes.user.id,
    });
    if (!isPlatformAdmin) {
      const { data: membership } = await admin
        .from("tenant_members")
        .select("role")
        .eq("user_id", userRes.user.id)
        .eq("tenant_id", tenant_id)
        .eq("is_active", true)
        .maybeSingle();
      if (!membership) {
        return new Response(JSON.stringify({ error: "forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    let startIndex = 0;
    if (action === "resume") {
      const { data: row } = await admin
        .from("lead_import_batches")
        .select("resume_cursor, status")
        .eq("id", batch_id)
        .maybeSingle();
      if (!row) {
        return new Response(JSON.stringify({ error: "batch not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      startIndex = (row as any).resume_cursor ?? 0;
      await admin
        .from("lead_import_batches")
        .update({ status: "processing", pause_requested: false, cancel_requested: false })
        .eq("id", batch_id);
    }

    const { data: file, error: dlErr } = await admin.storage
      .from("lead-imports")
      .download(`${tenant_id}/${batch_id}.json`);
    if (dlErr || !file) {
      return new Response(JSON.stringify({ error: "payload not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const payload: Payload = JSON.parse(await file.text());

    // @ts-ignore
    EdgeRuntime.waitUntil(
      processBatch(admin, batch_id, tenant_id, payload, startIndex).catch(async (err) => {
        console.error("background import failed:", err);
        await admin
          .from("lead_import_batches")
          .update({ status: "failed" })
          .eq("id", batch_id);
      }),
    );

    return new Response(JSON.stringify({ ok: true, batch_id }), {
      status: 202,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
```

### supabase/functions/og-meta/index.ts
```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Helper function to escape HTML special characters
function escapeHtml(text: string): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

serve(async (req) => {
  try {
    const url = new URL(req.url);
    const propertyId = url.searchParams.get('id');

    console.log('og-meta request for property:', propertyId);

    if (!propertyId) {
      console.log('No property ID provided');
      return new Response('Property ID is required', { 
        status: 400,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }

    // Create Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch property data
    const { data: property, error } = await supabase
      .from('empreendimentos')
      .select('title, description, media_urls, price, city, neighborhood, bedrooms, bathrooms, area')
      .eq('id', propertyId)
      .single();

    if (error || !property) {
      console.error('Error fetching property:', error);
      return new Response('Property not found', { 
        status: 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }

    console.log('Property found:', property.title);

    // Get the first image from media_urls - ensure it's a valid URL
    let imageUrl = 'https://gfprtphcdznlqqrkfltb.supabase.co/storage/v1/object/public/property-media/default-property.jpg';
    if (property.media_urls && Array.isArray(property.media_urls) && property.media_urls.length > 0) {
      const firstMedia = property.media_urls[0];
      // Only use if it looks like an image URL (not a video)
      if (firstMedia && typeof firstMedia === 'string' && !firstMedia.includes('.mp4') && !firstMedia.includes('.webm')) {
        imageUrl = firstMedia;
      } else if (property.media_urls.length > 1) {
        // Try to find an image in the array
        const imageMedia = property.media_urls.find((m: string) => 
          m && typeof m === 'string' && !m.includes('.mp4') && !m.includes('.webm')
        );
        if (imageMedia) {
          imageUrl = imageMedia;
        }
      }
    }

    console.log('Using image URL:', imageUrl);

    // Format price with "A partir de" prefix
    const formattedPrice = property.price 
      ? `A partir de ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(property.price)}`
      : '';

    // Build description
    const features: string[] = [];
    if (property.bedrooms) features.push(`${property.bedrooms} quartos`);
    if (property.bathrooms) features.push(`${property.bathrooms} banheiros`);
    if (property.area) features.push(`${property.area}m2`);
    
    const location = [property.neighborhood, property.city].filter(Boolean).join(', ');
    
    let ogDescription = '';
    if (features.length > 0) {
      ogDescription = features.join(' | ');
      if (location) ogDescription += ` | ${location}`;
      if (formattedPrice) ogDescription += ` | ${formattedPrice}`;
    } else if (property.description) {
      ogDescription = property.description;
    }

    // Truncate description to 160 characters
    if (ogDescription.length > 160) {
      ogDescription = ogDescription.substring(0, 157) + '...';
    }

    const ogTitle = property.title || 'Imovel disponivel';
    const siteUrl = 'https://gfprtphcdznlqqrkfltb.lovableproject.com';
    const propertyUrl = `${siteUrl}/imovel/${propertyId}`;

    // Escape values for safe HTML insertion
    const safeTitle = escapeHtml(ogTitle);
    const safeDescription = escapeHtml(ogDescription);

    // Generate HTML with Open Graph meta tags
    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safeTitle} | Dominium</title>
<meta property="og:type" content="website">
<meta property="og:url" content="${propertyUrl}">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:image" content="${imageUrl}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:site_name" content="Dominium">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:url" content="${propertyUrl}">
<meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">
<meta name="twitter:image" content="${imageUrl}">
<meta http-equiv="refresh" content="0;url=${propertyUrl}">
<link rel="canonical" href="${propertyUrl}">
</head>
<body>
<p>Redirecionando para <a href="${propertyUrl}">${safeTitle}</a>...</p>
</body>
</html>`;

    console.log('Returning HTML response');

    return new Response(html, {
      status: 200,
      headers: { 
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600'
      },
    });

  } catch (error) {
    console.error('Error in og-meta function:', error);
    return new Response('Internal server error', { 
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
});
```

### supabase/functions/processar-agenda-automacao/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { waSend, onlyDigits, type WaProvider, type WaConfig } from "../_shared/whatsapp.ts";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function renderMessage(template: string, vars: Record<string, any>): string {
  return template.replace(/\{\{lead\.(\w+)\}\}/g, (_, k) => vars[k] ?? "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const now = new Date().toISOString();

    const { data: itens } = await admin.from("automacao_agenda")
      .select("*").eq("status", "pendente").lte("enviar_em", now).limit(50);

    let processed = 0;
    for (const item of itens || []) {
      try {
        const { data: exec } = await admin.from("automacao_execucoes").select("*").eq("id", item.execucao_id).maybeSingle();
        if (!exec || exec.status !== "ativa") {
          await admin.from("automacao_agenda").update({ status: "cancelado" }).eq("id", item.id);
          continue;
        }
        const { data: lead } = await admin.from("leads").select("*").eq("id", exec.lead_id).maybeSingle();
        if (!lead) {
          await admin.from("automacao_agenda").update({ status: "cancelado" }).eq("id", item.id);
          continue;
        }

        // Find a WhatsApp connection for the assigned realtor
        let conn: any = null;
        if (lead.assigned_to) {
          const { data } = await admin.from("whatsapp_conexoes")
            .select("*").eq("tenant_id", item.tenant_id).eq("user_id", lead.assigned_to).eq("status", "connected").limit(1).maybeSingle();
          conn = data;
        }
        if (!conn) {
          const { data } = await admin.from("whatsapp_conexoes")
            .select("*").eq("tenant_id", item.tenant_id).eq("status", "connected").limit(1).maybeSingle();
          conn = data;
        }

        const mensagem = renderMessage(item.mensagem_snapshot || "", {
          nome: lead.name, telefone: lead.phone, email: lead.email || "",
        });

        let sendOk = false;
        let sendErr: string | undefined;
        let waId: string | undefined;
        if (conn) {
          const instanceName = conn.instance_name || `dom_${conn.id.replace(/-/g, "").slice(0, 12)}`;
          const r = await waSend(conn.provider as WaProvider, conn.config as WaConfig, instanceName, onlyDigits(lead.phone), mensagem);
          sendOk = r.ok; sendErr = r.error; waId = r.wa_message_id;

          if (sendOk) {
            // log into chat
            let { data: conv } = await admin.from("chat_conversas")
              .select("id").eq("conexao_id", conn.id).eq("wa_chat_id", onlyDigits(lead.phone)).maybeSingle();
            if (!conv) {
              const { data: c } = await admin.from("chat_conversas").insert({
                tenant_id: conn.tenant_id, conexao_id: conn.id,
                wa_chat_id: onlyDigits(lead.phone), telefone: onlyDigits(lead.phone),
                lead_id: lead.id, nome_contato: lead.name,
              }).select().single();
              conv = c;
            }
            await admin.from("chat_mensagens").insert({
              tenant_id: conn.tenant_id, conversa_id: conv!.id,
              direcao: "out", conteudo: mensagem, tipo: "text",
              wa_message_id: waId, status: "enviado",
            });
            await admin.from("chat_conversas").update({
              ultima_mensagem_em: new Date().toISOString(),
              ultima_mensagem_preview: mensagem.slice(0, 120),
            }).eq("id", conv!.id);
          }
        } else {
          sendErr = "Nenhuma conexão WhatsApp disponível";
        }

        await admin.from("automacao_agenda").update({
          status: sendOk ? "enviado" : "erro",
          sent_at: sendOk ? new Date().toISOString() : null,
          error_message: sendErr,
        }).eq("id", item.id);

        // outgoing webhook
        await dispatchTenantWebhook(admin, item.tenant_id, "automacao.agendada", {
          execucao_id: exec.id, lead_id: lead.id, passo_id: item.passo_id,
          enviar_em: item.enviar_em, mensagem, sent: sendOk, error: sendErr,
        });

        // schedule next step or finalize
        const { data: nextPasso } = await admin.from("automacao_passos")
          .select("*").eq("automacao_id", exec.automacao_id).eq("ordem", exec.passo_atual + 1).maybeSingle();

        if (nextPasso) {
          const ms = nextPasso.delay_unidade === "dias" ? nextPasso.delay_valor * 86400000 : nextPasso.delay_valor * 3600000;
          await admin.from("automacao_agenda").insert({
            tenant_id: item.tenant_id, execucao_id: exec.id, passo_id: nextPasso.id,
            enviar_em: new Date(Date.now() + ms).toISOString(), mensagem_snapshot: nextPasso.mensagem,
          });
          await admin.from("automacao_execucoes").update({ passo_atual: exec.passo_atual + 1 }).eq("id", exec.id);
        } else {
          // Last step: apply on_no_reply
          const { data: lastPasso } = await admin.from("automacao_passos")
            .select("*").eq("id", item.passo_id).maybeSingle();
          if (lastPasso?.on_no_reply === "mover_etapa" && lastPasso.on_no_reply_stage_id) {
            await admin.from("leads").update({ stage_id: lastPasso.on_no_reply_stage_id }).eq("id", exec.lead_id);
          }
          await admin.from("automacao_execucoes").update({
            status: "concluida", finished_at: new Date().toISOString(),
          }).eq("id", exec.id);
        }

        processed++;
      } catch (e: any) {
        console.error("[processar-agenda] item", item.id, e);
        await admin.from("automacao_agenda").update({ status: "erro", error_message: e?.message || String(e) }).eq("id", item.id);
      }
    }

    return new Response(JSON.stringify({ ok: true, processed }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
```

### supabase/functions/processar-fila-redistribuicao/index.ts
```typescript
// Processa a fila de redistribuição respeitando cadência, janela e round-robin.
// Pode ser invocada via cron (a cada minuto) ou manualmente.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Rule {
  id: string;
  tenant_id: string;
  pipeline_id: string | null;
  ativo: boolean;
  lote_tamanho: number;
  lote_intervalo_min: number;
  janela_inicio: string; // "HH:MM:SS"
  janela_fim: string;
  dias_semana: number[];
  timezone: string;
  max_por_corretor_por_dia: number | null;
  next_recipient_index: number;
  last_run_at: string | null;
}

function inWindow(rule: Rule): boolean {
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: rule.timezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = fmt.formatToParts(new Date());
    const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
    const hh = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10);
    const mm = parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
    const dowMap: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    const dow = dowMap[wd];
    if (!rule.dias_semana.includes(dow)) return false;
    const cur = hh * 60 + mm;
    const [sh, sm] = rule.janela_inicio.split(":").map(Number);
    const [eh, em] = rule.janela_fim.split(":").map(Number);
    return cur >= sh * 60 + sm && cur <= eh * 60 + em;
  } catch {
    return true;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const force: boolean = !!body.force;
  const ruleIdFilter: string | undefined = body.rule_id;
  const tenantFilter: string | undefined = body.tenant_id;

  let q = supabase.from("redistribution_rules").select("*").eq("ativo", true);
  if (ruleIdFilter) q = q.eq("id", ruleIdFilter);
  if (tenantFilter) q = q.eq("tenant_id", tenantFilter);
  const { data: rules, error } = await q;
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const results: any[] = [];

  for (const rule of (rules ?? []) as Rule[]) {
    if (!force && !inWindow(rule)) {
      results.push({ rule_id: rule.id, skipped: "fora_janela" });
      continue;
    }
    if (!force && rule.last_run_at) {
      const ms = Date.now() - new Date(rule.last_run_at).getTime();
      if (ms < rule.lote_intervalo_min * 60 * 1000) {
        results.push({ rule_id: rule.id, skipped: "cadencia_nao_atingida" });
        continue;
      }
    }

    // Recipients ativos, ordenados
    const { data: recipients } = await supabase
      .from("redistribution_rule_recipients")
      .select("user_id, ordem")
      .eq("rule_id", rule.id)
      .eq("ativo", true)
      .order("ordem", { ascending: true });

    if (!recipients || recipients.length === 0) {
      results.push({ rule_id: rule.id, skipped: "sem_destinatarios" });
      continue;
    }

    // Pega lote_tamanho pendentes
    const { data: pendings } = await supabase
      .from("redistribution_queue")
      .select("id, lead_id, previous_assigned_to")
      .eq("rule_id", rule.id)
      .eq("status", "pending")
      .order("enqueued_at", { ascending: true })
      .limit(rule.lote_tamanho);

    if (!pendings || pendings.length === 0) {
      // Atualiza last_run_at mesmo sem nada para fazer
      await supabase.from("redistribution_rules").update({ last_run_at: new Date().toISOString() }).eq("id", rule.id);
      results.push({ rule_id: rule.id, processed: 0 });
      continue;
    }

    let idx = rule.next_recipient_index % recipients.length;
    let processed = 0;
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    // Conta atribuições do dia por corretor (para max_por_corretor_por_dia)
    const dailyCount = new Map<string, number>();
    if (rule.max_por_corretor_por_dia) {
      const { data: today } = await supabase
        .from("redistribution_log")
        .select("para_corretor")
        .eq("rule_id", rule.id)
        .gte("criado_em", todayStart.toISOString());
      for (const t of today ?? []) {
        if (t.para_corretor) {
          dailyCount.set(t.para_corretor, (dailyCount.get(t.para_corretor) ?? 0) + 1);
        }
      }
    }

    for (const item of pendings) {
      // Escolhe próximo recipient respeitando limite diário
      let chosen: string | null = null;
      for (let tries = 0; tries < recipients.length; tries++) {
        const cand = recipients[idx % recipients.length].user_id;
        idx++;
        if (rule.max_por_corretor_por_dia) {
          const count = dailyCount.get(cand) ?? 0;
          if (count >= rule.max_por_corretor_por_dia) continue;
        }
        chosen = cand;
        break;
      }

      if (!chosen) {
        await supabase.from("redistribution_queue")
          .update({ status: "skipped", error_message: "limite_diario_atingido", processed_at: new Date().toISOString() })
          .eq("id", item.id);
        continue;
      }

      // Atualiza lead
      const { data: leadData, error: updErr } = await supabase
        .from("leads")
        .update({ assigned_to: chosen, updated_at: new Date().toISOString() })
        .eq("id", item.lead_id)
        .select("id, name, phone, pipeline_id")
        .maybeSingle();

      if (updErr || !leadData) {
        await supabase.from("redistribution_queue")
          .update({ status: "error", error_message: updErr?.message ?? "lead_nao_encontrado", processed_at: new Date().toISOString() })
          .eq("id", item.id);
        continue;
      }

      await supabase.from("redistribution_queue")
        .update({ status: "assigned", assigned_to: chosen, processed_at: new Date().toISOString() })
        .eq("id", item.id);

      await supabase.from("redistribution_log").insert({
        tenant_id: rule.tenant_id,
        rule_id: rule.id,
        lead_id: item.lead_id,
        de_corretor: item.previous_assigned_to,
        para_corretor: chosen,
        motivo: "redistribuido_lote",
      });

      dailyCount.set(chosen, (dailyCount.get(chosen) ?? 0) + 1);
      processed++;

      // Webhook
      await dispatchTenantWebhook(supabase, rule.tenant_id, "lead.redistribution.assigned", {
        lead_id: leadData.id,
        lead_name: leadData.name,
        lead_phone: leadData.phone,
        rule_id: rule.id,
        pipeline_id: leadData.pipeline_id,
        previous_assigned_to: item.previous_assigned_to,
        assigned_to: chosen,
        occurred_at: new Date().toISOString(),
      });
    }

    await supabase.from("redistribution_rules")
      .update({ last_run_at: new Date().toISOString(), next_recipient_index: idx % recipients.length })
      .eq("id", rule.id);

    results.push({ rule_id: rule.id, processed });
  }

  return new Response(JSON.stringify({ success: true, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200,
  });
});
```

### supabase/functions/public-lead/index.ts
```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Simple in-memory rate limiting (per IP)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 5;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  
  if (!record || now > record.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return false;
  }
  
  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return true;
  }
  
  record.count++;
  return false;
}

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of rateLimitMap.entries()) {
    if (now > record.resetAt) {
      rateLimitMap.delete(ip);
    }
  }
}, 60 * 1000);

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ success: false, error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Get client IP for rate limiting
    const clientIP = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                     req.headers.get('cf-connecting-ip') || 
                     'unknown';

    // Check rate limit
    if (isRateLimited(clientIP)) {
      console.log(`Rate limited: ${clientIP}`);
      return new Response(
        JSON.stringify({ success: false, error: 'Muitas solicitações. Tente novamente em 1 minuto.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const { name, phone, property_id, honeypot } = body;

    // Honeypot check - if filled, it's likely a bot
    if (honeypot) {
      console.log(`Honeypot triggered by IP: ${clientIP}`);
      // Return success to fool bots but don't create lead
      return new Response(
        JSON.stringify({ success: true, message: 'Lead criado com sucesso' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Server-side validation
    if (!name || typeof name !== 'string' || name.trim().length < 2 || name.length > 100) {
      return new Response(
        JSON.stringify({ success: false, error: 'Nome inválido' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!phone || typeof phone !== 'string') {
      return new Response(
        JSON.stringify({ success: false, error: 'Telefone inválido' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize phone for validation
    const normalizedPhone = phone.replace(/\D/g, '');
    if (normalizedPhone.length < 10 || normalizedPhone.length > 13) {
      return new Response(
        JSON.stringify({ success: false, error: 'Telefone inválido' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client with service role for database operations
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // CRITICAL FIX: Derive tenant_id from property_id
    let tenantId: string | null = null;
    let propertyData: any = null;

    if (property_id) {
      const { data } = await supabase
        .from('empreendimentos')
        .select('tenant_id, responsible_agent, type, price, title, name')
        .eq('id', property_id)
        .maybeSingle();
      propertyData = data;
      tenantId = data?.tenant_id || null;
    }

    // If no tenant could be derived, reject the request
    if (!tenantId) {
      console.error(`Cannot derive tenant_id for public lead. property_id: ${property_id}`);
      return new Response(
        JSON.stringify({ success: false, error: 'Imóvel não encontrado ou inválido.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check for existing lead by normalized phone WITHIN THE SAME TENANT
    const { data: existingLead } = await supabase
      .from('leads')
      .select('id')
      .eq('phone_normalized', normalizedPhone)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    let leadId: string;
    let isExisting = false;

    if (existingLead) {
      // Update last_interaction for existing lead
      await supabase
        .from('leads')
        .update({ last_interaction: new Date().toISOString() })
        .eq('id', existingLead.id);
      
      leadId = existingLead.id;
      isExisting = true;
      console.log(`Updated existing lead: ${leadId} from IP: ${clientIP}`);
    } else {
      // Create new lead WITH tenant_id
      const { data: newLead, error: insertError } = await supabase
        .from('leads')
        .insert({
          name: name.trim(),
          phone: phone,
          property_id: property_id || null,
          assigned_to: propertyData?.responsible_agent || null,
          source: 'site',
          stage: 'novo',
          status: 'active',
          property_type: propertyData?.type || null,
          price_range: propertyData?.price ? `R$ ${propertyData.price.toLocaleString('pt-BR')}` : null,
          interest: propertyData ? `Interesse no imóvel: ${propertyData.title || propertyData.name}` : null,
          tenant_id: tenantId,
        })
        .select('id')
        .single();

      if (insertError) {
        // Handle duplicate phone constraint
        if (insertError.code === '23505') {
          console.log(`Duplicate lead detected for phone: ${normalizedPhone}`);
          return new Response(
            JSON.stringify({ success: true, message: 'Lead já existe', isExisting: true }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        throw insertError;
      }

      leadId = newLead.id;
      console.log(`Created new lead: ${leadId} for tenant: ${tenantId} from IP: ${clientIP}`);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: isExisting ? 'Lead atualizado' : 'Lead criado com sucesso',
        leadId,
        isExisting
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in public-lead function:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Erro interno. Tente novamente.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

### supabase/functions/redistribuir-leads/index.ts
```typescript
// Edge Function: redistribuir-leads
// Roda diariamente para identificar leads parados e enfileirá-los na redistribution_queue.
// A atribuição efetiva ocorre na function `processar-fila-redistribuicao` respeitando cadência.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const specificTenantId: string | undefined = body.tenant_id;
    const specificRuleId: string | undefined = body.rule_id;

    let tenantsQuery = supabase.from("tenants").select("id, name").eq("is_active", true);
    if (specificTenantId) tenantsQuery = tenantsQuery.eq("id", specificTenantId);
    const { data: tenants, error: tenantsError } = await tenantsQuery;
    if (tenantsError) throw tenantsError;

    const results: any[] = [];
    for (const t of tenants ?? []) {
      const { data, error } = await supabase.rpc("run_redistribution", {
        p_tenant_id: t.id,
        p_rule_id: specificRuleId ?? null,
      });
      const totalEnqueued = (data ?? []).reduce((sum: number, r: any) => sum + (r.enqueued ?? 0), 0);
      results.push({
        tenant: t.name,
        tenant_id: t.id,
        per_rule: data,
        enqueued: totalEnqueued,
        // back-compat com UI antiga
        result: { redistributed: totalEnqueued },
        error: error?.message,
      });
    }

    return new Response(
      JSON.stringify({ success: true, timestamp: new Date().toISOString(), results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ success: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
```

### supabase/functions/restore-tenant/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: isAdmin } = await adminClient.rpc("is_platform_admin", { _user_id: claimsData.claims.sub });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const backup = await req.json();
    if (!backup?.version || !backup?.tenant) {
      return new Response(JSON.stringify({ error: "Invalid backup format" }), { status: 400, headers: corsHeaders });
    }

    const oldTenant = backup.tenant;
    const oldIdMap: Record<string, string> = {};

    // 1. Check if slug is available, if not append timestamp
    let newSlug = oldTenant.slug;
    const { data: existingSlug } = await adminClient.from("tenants").select("id").eq("slug", newSlug).maybeSingle();
    if (existingSlug) {
      newSlug = `${oldTenant.slug}-${Date.now()}`;
    }

    // 2. Create tenant
    const { data: newTenant, error: tenantErr } = await adminClient.from("tenants").insert({
      name: oldTenant.name,
      slug: newSlug,
      plan: oldTenant.plan,
      is_active: oldTenant.is_active,
      max_users: oldTenant.max_users,
      email: oldTenant.email,
      cnpj: oldTenant.cnpj,
      phone: oldTenant.phone,
      logo_url: oldTenant.logo_url,
      address: oldTenant.address,
      city: oldTenant.city,
      state: oldTenant.state,
      website: oldTenant.website,
    }).select().single();

    if (tenantErr || !newTenant) {
      return new Response(JSON.stringify({ error: "Failed to create tenant", details: tenantErr?.message }), {
        status: 500, headers: corsHeaders,
      });
    }

    const newTenantId = newTenant.id;
    oldIdMap[oldTenant.id] = newTenantId;

    // 3. Recreate users and profiles
    const profiles = backup.profiles || [];
    for (const profile of profiles) {
      // Try to create auth user
      const { data: authUser, error: authErr } = await adminClient.auth.admin.createUser({
        email: profile.email,
        email_confirm: true,
        password: crypto.randomUUID().slice(0, 16),
        user_metadata: { full_name: profile.full_name },
      });

      let newUserId: string;
      if (authErr) {
        // User might already exist
        const { data: existingUsers } = await adminClient.auth.admin.listUsers();
        const existing = existingUsers?.users?.find((u: any) => u.email === profile.email);
        if (existing) {
          newUserId = existing.id;
        } else {
          console.error(`Failed to create user ${profile.email}:`, authErr);
          continue;
        }
      } else {
        newUserId = authUser.user.id;
      }

      oldIdMap[profile.id] = newUserId;

      // Update profile if it was freshly created by trigger
      await adminClient.from("profiles").update({
        full_name: profile.full_name,
        phone: profile.phone,
        avatar_url: profile.avatar_url,
        role: profile.role,
        is_approved: profile.is_approved,
      }).eq("id", newUserId);
    }

    // 4. Create tenant_members
    const members = backup.tenant_members || [];
    for (const m of members) {
      const newUserId = oldIdMap[m.user_id];
      if (!newUserId) continue;
      await adminClient.from("tenant_members").insert({
        tenant_id: newTenantId,
        user_id: newUserId,
        role: m.role,
        is_active: m.is_active,
      });
    }

    // 5. Restore user_roles
    for (const r of (backup.user_roles || [])) {
      const newUserId = oldIdMap[r.user_id];
      if (!newUserId) continue;
      await adminClient.from("user_roles").upsert({
        user_id: newUserId,
        role: r.role,
      }, { onConflict: "user_id,role" });
    }

    // 6. Restore user_permissions
    for (const p of (backup.user_permissions || [])) {
      const newUserId = oldIdMap[p.user_id];
      if (!newUserId) continue;
      await adminClient.from("user_permissions").insert({
        user_id: newUserId,
        permission: p.permission,
      });
    }

    // Helper to insert records with tenant_id mapped
    const insertWithTenantId = async (table: string, records: any[], extraIdMaps?: Record<string, string>) => {
      for (const record of records) {
        const newRecord = { ...record };
        delete newRecord.id;
        newRecord.tenant_id = newTenantId;

        // Map known FK fields
        if (newRecord.assigned_to && oldIdMap[newRecord.assigned_to]) {
          newRecord.assigned_to = oldIdMap[newRecord.assigned_to];
        }
        if (newRecord.created_by && oldIdMap[newRecord.created_by]) {
          newRecord.created_by = oldIdMap[newRecord.created_by];
        }
        if (newRecord.uploaded_by && oldIdMap[newRecord.uploaded_by]) {
          newRecord.uploaded_by = oldIdMap[newRecord.uploaded_by];
        }
        if (newRecord.sent_by && oldIdMap[newRecord.sent_by]) {
          newRecord.sent_by = oldIdMap[newRecord.sent_by];
        }
        if (newRecord.responsible_agent && oldIdMap[newRecord.responsible_agent]) {
          newRecord.responsible_agent = oldIdMap[newRecord.responsible_agent];
        }
        if (newRecord.user_id && oldIdMap[newRecord.user_id]) {
          newRecord.user_id = oldIdMap[newRecord.user_id];
        }
        if (newRecord.corretor_id && oldIdMap[newRecord.corretor_id]) {
          newRecord.corretor_id = oldIdMap[newRecord.corretor_id];
        }

        // Map extra FKs
        if (extraIdMaps) {
          for (const [field, _] of Object.entries(extraIdMaps)) {
            if (newRecord[field] && oldIdMap[newRecord[field]]) {
              newRecord[field] = oldIdMap[newRecord[field]];
            }
          }
        }

        const { data, error } = await adminClient.from(table).insert(newRecord).select("id").maybeSingle();
        if (data && record.id) {
          oldIdMap[record.id] = data.id;
        }
        if (error) {
          console.error(`Error inserting into ${table}:`, error);
        }
      }
    };

    // 7. Restore data tables in order
    await insertWithTenantId("construtoras", backup.construtoras || []);
    await insertWithTenantId("empreendimentos", backup.empreendimentos || [], { construtora_id: "" });
    await insertWithTenantId("leads", backup.leads || [], { property_id: "" });
    await insertWithTenantId("funil_etapas", backup.funil_etapas || []);
    await insertWithTenantId("conversations", backup.conversations || [], { lead_id: "" });
    await insertWithTenantId("activity_log", backup.activity_log || [], { lead_id: "" });
    await insertWithTenantId("formularios", backup.formularios || [], { lead_id: "", empreendimento_id: "" });
    await insertWithTenantId("formulario_documentos", backup.formulario_documentos || [], { formulario_id: "" });
    await insertWithTenantId("corretor_metas", backup.corretor_metas || []);
    await insertWithTenantId("company_settings", backup.company_settings || []);
    await insertWithTenantId("config_whatsapp", backup.config_whatsapp || []);
    await insertWithTenantId("api_keys", backup.api_keys || []);
    await insertWithTenantId("webhook_endpoints", backup.webhook_endpoints || []);
    await insertWithTenantId("webhook_logs", backup.webhook_logs || [], { api_key_id: "" });

    return new Response(JSON.stringify({
      success: true,
      tenant_id: newTenantId,
      tenant_name: newTenant.name,
      slug: newSlug,
      users_restored: profiles.length,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    console.error("Restore error:", err);
    return new Response(JSON.stringify({ error: "Internal error", details: String(err) }), {
      status: 500, headers: corsHeaders,
    });
  }
});
```

### supabase/functions/test-webhook/index.ts
```typescript
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Não autorizado");

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: authError } =
      await supabaseAdmin.auth.getUser(token);
    if (authError || !callerUser) throw new Error("Não autorizado");

    const { webhookId, event } = await req.json();
    if (!webhookId) throw new Error("webhookId é obrigatório");

    const { data: webhook, error: whErr } = await supabaseAdmin
      .from("webhook_endpoints")
      .select("id, url, secret, events, headers, tenant_id, name")
      .eq("id", webhookId)
      .single();

    if (whErr || !webhook) throw new Error("Webhook não encontrado");

    // Authorize: platform admin OR tenant admin/manager
    const { data: isPlatform } = await supabaseAdmin.rpc("is_platform_admin", {
      _user_id: callerUser.id,
    });
    if (!isPlatform) {
      const { data: member } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", callerUser.id)
        .eq("tenant_id", webhook.tenant_id)
        .eq("is_active", true)
        .maybeSingle();
      if (!member || !["admin", "gerente"].includes(member.role)) {
        throw new Error("Sem permissão para testar este webhook");
      }
    }

    const eventName: string = event || webhook.events?.[0] || "test";

    const payload = {
      event: eventName,
      timestamp: new Date().toISOString(),
      tenant_id: webhook.tenant_id,
      test: true,
      data: {
        message: "Disparo de teste enviado pelo painel",
        webhook_name: webhook.name,
        user_uid: "00000000-0000-0000-0000-000000000000",
        email: "teste@example.com",
        full_name: "Usuário de Teste",
        phone: null,
        role: "corretor",
        tenant_id: webhook.tenant_id,
      },
    };
    const body = JSON.stringify(payload);
    const signature = await hmacSha256Hex(webhook.secret || "", body);
    const customHeaders =
      webhook.headers && typeof webhook.headers === "object" ? webhook.headers : {};

    let httpStatus = 0;
    let responseText = "";
    let networkError: string | null = null;

    try {
      const res = await fetch(webhook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Event": eventName,
          "X-Webhook-Signature": signature,
          "X-Tenant-Id": webhook.tenant_id,
          ...customHeaders,
        },
        body,
      });
      httpStatus = res.status;
      responseText = await res.text().catch(() => "");
    } catch (err: any) {
      networkError = err?.message || String(err);
    }

    const success = !networkError && httpStatus >= 200 && httpStatus < 300;

    await supabaseAdmin.from("webhook_logs").insert({
      tenant_id: webhook.tenant_id,
      event_type: `${eventName} (teste)`,
      payload,
      status: success ? "success" : "error",
      error_message: networkError
        ? `Erro de rede: ${networkError}`
        : success
          ? null
          : `HTTP ${httpStatus}: ${responseText.slice(0, 500)}`,
      response_data: { status_code: httpStatus, body: responseText.slice(0, 1000) },
    });

    if (success) {
      await supabaseAdmin
        .from("webhook_endpoints")
        .update({ last_triggered_at: new Date().toISOString() })
        .eq("id", webhook.id);
    }

    return new Response(
      JSON.stringify({
        success,
        status: httpStatus,
        event: eventName,
        response: responseText.slice(0, 2000),
        error: networkError,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error in test-webhook:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
```

### supabase/functions/toggle-user-approval/index.ts
```typescript
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Não autorizado");

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: authError } =
      await supabaseAdmin.auth.getUser(token);
    if (authError || !callerUser) throw new Error("Não autorizado");

    const { userId, approve, tenantId } = await req.json();
    if (!userId || typeof approve !== "boolean" || !tenantId) {
      throw new Error("userId, approve e tenantId são obrigatórios");
    }

    // Authorization: platform admin OR tenant admin
    const { data: isPlatform } = await supabaseAdmin.rpc("is_platform_admin", {
      _user_id: callerUser.id,
    });

    if (!isPlatform) {
      const { data: member } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", callerUser.id)
        .eq("tenant_id", tenantId)
        .single();

      if (member?.role !== "admin") {
        throw new Error("Apenas administradores podem alterar aprovação");
      }
    }

    // Get profile snapshot for webhook payload
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("full_name, email, phone, role")
      .eq("id", userId)
      .single();

    // Update profile approval
    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        is_approved: approve,
        approved_at: approve ? new Date().toISOString() : null,
        approved_by: approve ? callerUser.id : null,
      })
      .eq("id", userId);

    if (updateError) throw updateError;

    // If approving, set default permissions based on tenant role
    if (approve) {
      const { data: memberRole } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", userId)
        .eq("tenant_id", tenantId)
        .single();

      const role = memberRole?.role || "corretor";
      const DEFAULTS: Record<string, string[]> = {
        admin: ["dashboard", "leads", "funil", "formularios", "imoveis", "corretores", "construtoras", "api", "usuarios", "delete_leads"],
        gerente: ["dashboard", "leads", "funil", "formularios", "imoveis", "corretores", "construtoras", "delete_leads"],
        corretor: ["dashboard", "leads", "funil", "formularios", "imoveis"],
        correspondente: ["formularios"],
      };
      const perms = DEFAULTS[role] || DEFAULTS.corretor;

      await supabaseAdmin.from("user_permissions").delete().eq("user_id", userId);
      await supabaseAdmin
        .from("user_permissions")
        .insert(perms.map((p) => ({ user_id: userId, permission: p })));
    }

    // Dispatch webhook
    const event = approve ? "user.approved" : "user.deactivated";
    await dispatchTenantWebhook(supabaseAdmin, tenantId, event, {
      user_uid: userId,
      email: profile?.email || null,
      full_name: profile?.full_name || null,
      phone: profile?.phone || null,
      role: profile?.role || null,
      tenant_id: tenantId,
      changed_by: callerUser.id,
      changed_at: new Date().toISOString(),
    });

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error in toggle-user-approval:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
```

### supabase/functions/update-user/index.ts
```typescript
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface UpdateUserBody {
  userId: string;
  tenantId: string;
  fullName?: string;
  phone?: string | null;
  email?: string;
}

function isEmailConflictMessage(message: string) {
  const lower = message.toLowerCase();
  return (
    lower.includes("already been registered") ||
    lower.includes("already registered") ||
    lower.includes("duplicate key") ||
    lower.includes("users_email_partial_key")
  );
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Não autorizado");
    const token = authHeader.replace("Bearer ", "");
    const { data: { user: caller }, error: authErr } =
      await supabaseAdmin.auth.getUser(token);
    if (authErr || !caller) throw new Error("Não autorizado");

    const body: UpdateUserBody = await req.json();
    const normalizedEmail = body.email?.trim().toLowerCase();
    const { userId, tenantId, fullName, phone } = body;
    const email = normalizedEmail;
    if (!userId || !tenantId) throw new Error("userId e tenantId são obrigatórios");

    // Authorize: platform admin or tenant admin
    const { data: isPlatform } = await supabaseAdmin.rpc("is_platform_admin", {
      _user_id: caller.id,
    });
    let authorized = !!isPlatform;
    if (!authorized) {
      const { data: tm } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", caller.id)
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .maybeSingle();
      if (tm?.role === "admin") authorized = true;
    }
    if (!authorized) throw new Error("Apenas administradores podem editar usuários");

    // Fetch current auth user to avoid no-op email updates that trigger
    // the users_email_partial_key unique constraint on Supabase.
    const { data: existing } = await supabaseAdmin.auth.admin.getUserById(userId);
    const currentEmail = existing?.user?.email?.toLowerCase() ?? null;

    const authPatch: any = {};
    if (email && email.toLowerCase() !== currentEmail) {
      const { data: matchingUsers, error: listUsersError } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

      if (listUsersError) {
        throw new Error("Erro ao validar email informado");
      }

      const conflictingUser = matchingUsers.users.find(
        (user) => user.id !== userId && user.email?.toLowerCase() === email
      );

      if (conflictingUser) {
        throw new Error("Este email já está em uso por outro usuário");
      }

      authPatch.email = email;
      authPatch.email_confirm = true;
    }
    if (fullName) {
      authPatch.user_metadata = { full_name: fullName };
    }
    if (Object.keys(authPatch).length > 0) {
      const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
        userId,
        authPatch
      );
      if (updErr) {
        const code = (updErr as any).code;
        const msg = (updErr as any).message || "";
        const lower = msg.toLowerCase();
        if (code === "email_exists" || isEmailConflictMessage(lower)) {
          throw new Error("Este email já está em uso por outro usuário");
        }
        throw new Error("Erro ao atualizar autenticação: " + msg);
      }
    }

    // Update profile
    const profilePatch: any = {};
    if (fullName !== undefined) profilePatch.full_name = fullName;
    if (phone !== undefined) profilePatch.phone = phone || null;
    if (email !== undefined) profilePatch.email = email;
    if (Object.keys(profilePatch).length > 0) {
      const { error: pErr } = await supabaseAdmin
        .from("profiles")
        .update(profilePatch)
        .eq("id", userId);
      if (pErr) throw new Error("Erro ao atualizar perfil: " + pErr.message);
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("update-user error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
```

### supabase/functions/webhook/index.ts
```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface WebhookPayload {
  event: string;
  lead_id?: string;
  data: Record<string, any>;
}

interface ApiResponse {
  success: boolean;
  data?: any;
  error?: { code: string; message: string; details?: any };
  message?: string;
}

function createResponse(body: ApiResponse, status: number = 200): Response {
  return new Response(JSON.stringify({ ...body, timestamp: new Date().toISOString() }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function validateApiKey(authHeader: string | null, supabase: any): Promise<{ valid: boolean; keyId?: string; tenantId?: string; error?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false, error: 'Missing or invalid Authorization header' };
  }

  const apiKey = authHeader.replace('Bearer ', '');
  
  const encoder = new TextEncoder();
  const data = encoder.encode(apiKey);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const keyHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  const { data: keyData, error } = await supabase
    .from('api_keys')
    .select('id, permissions, is_active, tenant_id')
    .eq('key_hash', keyHash)
    .maybeSingle();

  if (error || !keyData) {
    return { valid: false, error: 'Invalid API key' };
  }

  if (!keyData.is_active) {
    return { valid: false, error: 'API key is inactive' };
  }

  if (!keyData.permissions.includes('webhooks')) {
    return { valid: false, error: 'API key does not have webhook permission' };
  }

  await supabase
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', keyData.id);

  return { valid: true, keyId: keyData.id, tenantId: keyData.tenant_id };
}

async function logWebhook(supabase: any, apiKeyId: string, tenantId: string | undefined, eventType: string, payload: any, status: string, errorMessage?: string, responseData?: any) {
  await supabase.from('webhook_logs').insert({
    api_key_id: apiKeyId,
    event_type: eventType,
    payload,
    status,
    error_message: errorMessage,
    response_data: responseData,
    tenant_id: tenantId || null,
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return createResponse({
      success: false,
      error: { code: 'METHOD_NOT_ALLOWED', message: 'Only POST method is allowed' },
    }, 405);
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  const url = new URL(req.url);
  const pathParts = url.pathname.split('/').filter(Boolean);
  const eventType = pathParts[1] || '';

  console.log(`[Webhook] Received event: ${eventType}`);

  // Validate API key
  const authResult = await validateApiKey(req.headers.get('Authorization'), supabase);
  if (!authResult.valid) {
    return createResponse({
      success: false,
      error: { code: 'UNAUTHORIZED', message: authResult.error! },
    }, 401);
  }

  try {
    const payload: WebhookPayload = await req.json();
    console.log(`[Webhook] Payload:`, JSON.stringify(payload));

    let result: any;
    const tenantId = authResult.tenantId;

    switch (eventType) {
      case 'lead-processed':
        result = await handleLeadProcessed(supabase, payload, tenantId);
        break;
      case 'lead-qualified':
        result = await handleLeadQualified(supabase, payload, tenantId);
        break;
      case 'lead-contacted':
        result = await handleLeadContacted(supabase, payload, tenantId);
        break;
      case 'lead-status':
        result = await handleLeadStatus(supabase, payload, tenantId);
        break;
      case 'conversation':
        result = await handleConversation(supabase, payload, tenantId);
        break;
      default:
        await logWebhook(supabase, authResult.keyId!, tenantId, eventType, payload, 'error', 'Unknown event type');
        return createResponse({
          success: false,
          error: { code: 'INVALID_EVENT', message: `Unknown event type: ${eventType}` },
        }, 400);
    }

    await logWebhook(supabase, authResult.keyId!, tenantId, eventType, payload, 'success', undefined, result);

    return createResponse({
      success: true,
      data: result,
      message: `Webhook ${eventType} processed successfully`,
    });

  } catch (error: any) {
    console.error('[Webhook] Error:', error);
    
    if (authResult.keyId) {
      await logWebhook(supabase, authResult.keyId, authResult.tenantId, eventType, {}, 'error', error.message || 'Unknown error');
    }

    return createResponse({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: error.message || 'Unknown error' },
    }, 500);
  }
});

// Handle lead-processed webhook
async function handleLeadProcessed(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  if (data.next_stage) {
    await supabase.from('leads').update({ stage: data.next_stage, last_interaction: new Date().toISOString() }).eq('id', lead_id);
  }
  await supabase.from('activity_log').insert({
    lead_id, action: 'lead_processed',
    description: data.notes || `Lead processado externamente: ${data.result || 'processed'}`,
    tenant_id: tenantId || null,
  });
  return { lead_id, processed: true };
}

// Handle lead-qualified webhook
async function handleLeadQualified(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  const updateData: any = { last_interaction: new Date().toISOString() };
  if (data.new_stage) updateData.stage = data.new_stage;
  await supabase.from('leads').update(updateData).eq('id', lead_id);
  await supabase.from('activity_log').insert({
    lead_id, action: 'lead_qualified',
    description: data.notes || `Lead qualificado via automação. Score: ${data.qualification_score || 'N/A'}`,
    tenant_id: tenantId || null,
  });
  return { lead_id, qualified: true, new_stage: data.new_stage };
}

async function handleLeadContacted(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  await supabase.from('leads').update({ last_interaction: new Date().toISOString() }).eq('id', lead_id);
  await supabase.from('activity_log').insert({
    lead_id, action: 'lead_contacted',
    description: data.notes || `Contato realizado via ${data.contact_type || 'automação'}: ${data.contact_result || 'success'}`,
    tenant_id: tenantId || null,
  });
  if (data.message_sent) {
    await supabase.from('conversations').insert({
      lead_id, message: data.message_sent, sender_type: 'agent',
      whatsapp_message_id: data.external_message_id || null,
      tenant_id: tenantId || null,
    });
  }
  return { lead_id, contacted: true };
}

async function handleLeadStatus(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  if (!data.status || !['active', 'won', 'lost'].includes(data.status)) throw new Error('Valid status (active, won, lost) is required');
  const updateData: any = { status: data.status, last_interaction: new Date().toISOString() };
  if (data.status === 'won' && data.deal_value) { updateData.deal_value = data.deal_value; updateData.closed_at = new Date().toISOString(); }
  if (data.status === 'lost') { updateData.closed_at = new Date().toISOString(); }
  await supabase.from('leads').update(updateData).eq('id', lead_id);
  const actionMap: Record<string, string> = { won: 'lead_won', lost: 'lead_lost', active: 'lead_reopened' };
  await supabase.from('activity_log').insert({
    lead_id, action: actionMap[data.status],
    description: data.notes || `Status atualizado para ${data.status}${data.deal_value ? `. Valor: R$ ${data.deal_value}` : ''}`,
    tenant_id: tenantId || null,
  });
  return { lead_id, status: data.status };
}

async function handleConversation(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  if (!data.message) throw new Error('message is required');
  const { data: inserted, error } = await supabase.from('conversations').insert({
    lead_id, message: data.message, sender_type: data.sender_type || 'lead',
    media_url: data.media_url || null, media_type: data.media_type || null,
    whatsapp_message_id: data.external_message_id || null,
    tenant_id: tenantId || null,
  }).select().single();
  if (error) throw error;
  await supabase.from('leads').update({ last_interaction: new Date().toISOString() }).eq('id', lead_id);
  return { lead_id, conversation_id: inserted.id };
}
```

### supabase/functions/whatsapp-connect/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { waConnect, evolutionConnectionState, type WaProvider, type WaConfig } from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await user.auth.getUser();
    if (!u?.user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { conexao_id } = await req.json();
    if (!conexao_id) return new Response(JSON.stringify({ error: "conexao_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: conn, error } = await admin.from("whatsapp_conexoes").select("*").eq("id", conexao_id).maybeSingle();
    if (error || !conn) return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const configuredInstanceName = (conn.config as WaConfig | null)?.instance?.trim();
    const fallbackInstanceName = conn.instance_name || `dom_${conn.id.replace(/-/g, "").slice(0, 12)}`;
    const instanceName = configuredInstanceName || fallbackInstanceName;

    // If already connected on the provider, short-circuit and report success.
    let result: any = null;
    if ((conn.provider as WaProvider) === "evolution") {
      const info = await evolutionConnectionState(conn.config as WaConfig, instanceName);
      if (info.state === "open") {
        result = { status: "connected", instance_name: instanceName, phone_number: info.phone };
      }
    }
    if (!result) {
      result = await waConnect(conn.provider as WaProvider, conn.config as WaConfig, instanceName);
    }
    const resolvedInstanceName = result.instance_name || instanceName;

    await admin.from("whatsapp_conexoes").update({
      status: result.status === "error" ? "error" : result.status,
      qr_code: result.qr_code || null,
      phone_number: result.phone_number || conn.phone_number,
      instance_name: resolvedInstanceName,
      last_seen_at: new Date().toISOString(),
    }).eq("id", conexao_id);

    // Configure webhook on provider so incoming messages reach us
    if (result.status !== "error") {
      const webhookUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/whatsapp-webhook/${conexao_id}`;
      try {
        if (conn.provider === "evolution") {
          const cfg = conn.config as WaConfig;
          const rawHost = (cfg.host || "").trim().replace(/\/$/, "");
          const hosts = new Set<string>();
          if (rawHost) {
            hosts.add(rawHost);
            try {
              const u = new URL(rawHost);
              hosts.add(u.origin);
              if (u.pathname.toLowerCase().endsWith("/manager")) {
                hosts.add(`${u.origin}${u.pathname.slice(0, -"/manager".length)}`.replace(/\/$/, ""));
              }
            } catch {}
          }
          for (const host of hosts) {
            const r = await fetch(`${host}/webhook/set/${encodeURIComponent(resolvedInstanceName)}`, {
              method: "POST",
              headers: { "Content-Type": "application/json", apikey: cfg.api_key || "" },
              body: JSON.stringify({
                webhook: {
                  enabled: true,
                  url: webhookUrl,
                  webhook_by_events: false,
                  webhookByEvents: false,
                  events: ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "CONNECTION_UPDATE", "PRESENCE_UPDATE", "GROUPS_UPSERT", "GROUPS_UPDATE", "CONTACTS_UPSERT"],
                },
                url: webhookUrl,
                enabled: true,
                events: ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "CONNECTION_UPDATE", "PRESENCE_UPDATE", "GROUPS_UPSERT", "GROUPS_UPDATE", "CONTACTS_UPSERT"],
              }),
            });
            const txt = await r.text();
            console.log(`[evolution] webhook/set (${host}) status=${r.status}:`, txt.slice(0, 300));
            if (r.ok) break;
          }
        } else if (conn.provider === "zapi") {
          const cfg = conn.config as WaConfig;
          if (cfg.instance_id && cfg.token) {
            const base = `https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}`;
            const headers: Record<string, string> = { "Content-Type": "application/json" };
            if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
            const endpoints = ["update-webhook-received", "update-webhook-message-status", "update-webhook-delivery"];
            for (const ep of endpoints) {
              const r = await fetch(`${base}/${ep}`, {
                method: "PUT",
                headers,
                body: JSON.stringify({ value: webhookUrl }),
              });
              const txt = await r.text();
              console.log(`[zapi] ${ep} status=${r.status}:`, txt.slice(0, 200));
            }
          }
        }
      } catch (e) {
        console.error("[whatsapp-connect] webhook setup failed:", e);
      }
    }

    return new Response(JSON.stringify(result), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
```

### supabase/functions/whatsapp-mark-read/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { evolutionMarkRead, zapiMarkRead, type WaProvider, type WaConfig } from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await user.auth.getUser();
    if (!u?.user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { conversa_id } = await req.json();
    if (!conversa_id) return new Response(JSON.stringify({ error: "conversa_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: conversa } = await admin.from("chat_conversas").select("*, whatsapp_conexoes(*)").eq("id", conversa_id).maybeSingle();
    if (!conversa) return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const conn: any = (conversa as any).whatsapp_conexoes;
    if (!conn) return new Response(JSON.stringify({ ok: true, skipped: "no connection" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: msgs } = await admin.from("chat_mensagens")
      .select("id, wa_message_id")
      .eq("conversa_id", conversa_id)
      .eq("direcao", "in")
      .eq("lido_no_provider", false)
      .not("wa_message_id", "is", null)
      .order("criado_em", { ascending: false })
      .limit(30);

    const ids = (msgs || []).filter((m: any) => m.wa_message_id);
    if (ids.length) {
      const cfg = conn.config as WaConfig;
      const instance = cfg?.instance?.trim() || conn.instance_name;
      let ok = false;
      if ((conn.provider as WaProvider) === "evolution") {
        ok = await evolutionMarkRead(cfg, instance, ids.map((m: any) => ({ remoteJid: (conversa as any).wa_chat_id, id: m.wa_message_id, fromMe: false })));
      } else {
        // Z-API: one call per message
        const results = await Promise.all(ids.map((m: any) => zapiMarkRead(cfg, (conversa as any).telefone || (conversa as any).wa_chat_id, m.wa_message_id)));
        ok = results.some(Boolean);
      }
      if (ok) {
        await admin.from("chat_mensagens").update({ lido_no_provider: true }).in("id", ids.map((m: any) => m.id));
      }
    }

    await admin.from("chat_conversas").update({ nao_lidas: 0 }).eq("id", conversa_id);
    return new Response(JSON.stringify({ ok: true, marked: ids.length }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
```

### supabase/functions/whatsapp-presence/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { evolutionSendPresence, zapiSendPresence, onlyDigits, type WaProvider, type WaConfig, type WaPresence } from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await user.auth.getUser();
    if (!u?.user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { conversa_id, presence } = await req.json() as { conversa_id: string; presence: WaPresence };
    if (!conversa_id || !presence) return new Response(JSON.stringify({ error: "conversa_id e presence obrigatórios" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: conversa } = await admin.from("chat_conversas").select("*, whatsapp_conexoes(*)").eq("id", conversa_id).maybeSingle();
    if (!conversa) return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const conn: any = (conversa as any).whatsapp_conexoes;
    if (!conn) return new Response(JSON.stringify({ ok: true, skipped: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const cfg = conn.config as WaConfig;
    const instance = cfg?.instance?.trim() || conn.instance_name;
    const to = (conversa as any).wa_chat_id || onlyDigits((conversa as any).telefone || "");
    let ok = false;
    if ((conn.provider as WaProvider) === "evolution") {
      ok = await evolutionSendPresence(cfg, instance, to, presence);
    } else {
      ok = await zapiSendPresence(cfg, to, presence);
    }
    return new Response(JSON.stringify({ ok }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
```

### supabase/functions/whatsapp-send/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { waSend, waSendMedia, onlyDigits, type WaProvider, type WaConfig, type WaMedia } from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function extFromMime(mime?: string, fallback = "bin"): string {
  if (!mime) return fallback;
  const map: Record<string, string> = {
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
    "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/webm": "webm", "audio/wav": "wav",
    "video/mp4": "mp4", "video/webm": "webm",
    "application/pdf": "pdf",
  };
  return map[mime.toLowerCase()] || fallback;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(",") ? b64.split(",")[1] : b64;
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await user.auth.getUser();
    if (!u?.user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json();
    const { conversa_id, conexao_id, telefone, texto, media } = body as {
      conversa_id?: string; conexao_id?: string; telefone?: string; texto?: string;
      media?: { base64: string; mime: string; filename?: string; kind: "audio"|"image"|"video"|"document"; caption?: string };
    };
    if (!texto && !media) return new Response(JSON.stringify({ error: "texto or media required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    let conversa: any = null;
    let conn: any = null;
    if (conversa_id) {
      const { data } = await admin.from("chat_conversas").select("*, whatsapp_conexoes(*)").eq("id", conversa_id).maybeSingle();
      conversa = data;
      conn = data?.whatsapp_conexoes;
    } else if (conexao_id) {
      const { data } = await admin.from("whatsapp_conexoes").select("*").eq("id", conexao_id).maybeSingle();
      conn = data;
    }
    if (!conn) return new Response(JSON.stringify({ error: "connection not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const to = onlyDigits(conversa?.telefone || telefone || "");
    if (!to) return new Response(JSON.stringify({ error: "telefone required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const configuredInstanceName = (conn.config as WaConfig | null)?.instance?.trim();
    const fallbackInstanceName = conn.instance_name || `dom_${conn.id.replace(/-/g, "").slice(0, 12)}`;
    const instanceName = configuredInstanceName || fallbackInstanceName;

    let result;
    if (media) {
      result = await waSendMedia(conn.provider as WaProvider, conn.config as WaConfig, instanceName, to, media as WaMedia);
    } else {
      result = await waSend(conn.provider as WaProvider, conn.config as WaConfig, instanceName, to, texto!);
    }

    // Ensure conversation exists
    if (!conversa) {
      const { data: existing } = await admin.from("chat_conversas").select("*").eq("conexao_id", conn.id).eq("wa_chat_id", to).maybeSingle();
      if (existing) conversa = existing;
      else {
        const { data: created } = await admin.from("chat_conversas").insert({
          tenant_id: conn.tenant_id, conexao_id: conn.id, wa_chat_id: to, telefone: to,
        }).select().single();
        conversa = created;
      }
    }

    if (conversa && !conversa.lead_id) {
      const { data: lead } = await admin.from("leads").select("id").eq("tenant_id", conn.tenant_id).eq("phone_normalized", to).limit(1).maybeSingle();
      if (lead) {
        await admin.from("chat_conversas").update({ lead_id: lead.id }).eq("id", conversa.id);
        conversa.lead_id = lead.id;
      }
    }

    // Upload outgoing media to storage so the UI can replay
    let media_url: string | undefined;
    let tipo: string = "text";
    let conteudo: string = texto || "";
    if (media) {
      tipo = media.kind;
      const ext = extFromMime(media.mime, media.kind === "audio" ? "ogg" : "bin");
      const filename = media.filename || `${crypto.randomUUID()}.${ext}`;
      const path = `tenant/${conn.tenant_id}/out/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await admin.storage.from("chat-media").upload(path, base64ToBytes(media.base64), {
        contentType: media.mime, upsert: false,
      });
      if (!upErr) media_url = `storage://chat-media/${path}|${media.mime}|${filename}`;
      const labels: Record<string, string> = { audio: "🎵 Áudio", image: "📷 Imagem", video: "🎥 Vídeo", document: "📄 Documento" };
      conteudo = media.caption || labels[media.kind] || "Mídia";
    }

    await admin.from("chat_mensagens").insert({
      tenant_id: conn.tenant_id,
      conversa_id: conversa!.id,
      direcao: "out",
      conteudo,
      tipo,
      media_url,
      wa_message_id: result.wa_message_id,
      status: result.ok ? "enviado" : "erro",
      enviado_por: u.user.id,
    });

    await admin.from("chat_conversas").update({
      ultima_mensagem_em: new Date().toISOString(),
      ultima_mensagem_preview: conteudo.slice(0, 120),
    }).eq("id", conversa!.id);

    return new Response(JSON.stringify(result), { status: result.ok ? 200 : 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
```

### supabase/functions/whatsapp-sync-history/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  evolutionFetchChats,
  evolutionFetchMessages,
  waNormalize,
  type WaProvider,
  type WaConfig,
} from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function looksLikeGroupJid(jid: string): boolean {
  const value = String(jid || "").trim();
  return value.includes("@g.us") || /^[0-9]+-[0-9]+/.test(value);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await user.auth.getUser();
    if (!u?.user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { conexao_id, days = 7 } = await req.json();
    if (!conexao_id) return new Response(JSON.stringify({ error: "conexao_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: conn } = await admin.from("whatsapp_conexoes").select("*").eq("id", conexao_id).maybeSingle();
    if (!conn) return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if ((conn.provider as WaProvider) !== "evolution") {
      return new Response(JSON.stringify({ ok: true, skipped: "provider sem suporte a importação", imported: 0 }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const cfg = conn.config as WaConfig;
    const instance = cfg?.instance?.trim() || conn.instance_name;
    const sinceTs = Math.floor((Date.now() - days * 24 * 60 * 60 * 1000) / 1000);

    const chats = await evolutionFetchChats(cfg, instance);
    console.log(`[sync-history] chats=${chats.length} since=${sinceTs}`);

    let convInserted = 0;
    let msgInserted = 0;
    let chatsProcessed = 0;
    let groupsSkipped = 0;
    const errors: string[] = [];

    // Cap direct conversations to avoid edge function timeout, but scan the full
    // list of chats so we still find individual contacts on group-heavy accounts.
    const MAX_DIRECT_CHATS = 60;
    // Reorder: put non-group JIDs first so we import individuals before hitting the cap.
    const scanList = [...chats].sort((a, b) => {
      const ja = String(a?.id || a?.remoteJid || a?.chatId || "");
      const jb = String(b?.id || b?.remoteJid || b?.chatId || "");
      return Number(looksLikeGroupJid(ja)) - Number(looksLikeGroupJid(jb));
    });

    for (const chat of scanList) {
      if (chatsProcessed >= MAX_DIRECT_CHATS) break;
      const remoteJid: string = chat?.id || chat?.remoteJid || chat?.chatId || "";
      if (!remoteJid) continue;

      // This CRM only handles direct WhatsApp conversations. Never import groups.
      if (looksLikeGroupJid(remoteJid)) {
        groupsSkipped++;
        continue;
      }

      chatsProcessed++;
      let messages: any[] = [];
      try {
        messages = await evolutionFetchMessages(cfg, instance, remoteJid, sinceTs);
      } catch (e: any) {
        console.error("[sync-history] fetchMessages error", remoteJid, e?.message);
        errors.push(`fetch:${remoteJid}`);
        continue;
      }
      if (!messages.length) continue;

      // Filter by timestamp and sort ascending
      const filtered = messages
        .filter((m: any) => {
          const ts = Number(m?.messageTimestamp || m?.message_timestamp || m?.timestamp || 0);
          return !ts || ts >= sinceTs;
        })
        .sort((a: any, b: any) => Number(a?.messageTimestamp || 0) - Number(b?.messageTimestamp || 0));
      if (!filtered.length) continue;

      // Normalize each as if it came from a webhook to find conversation metadata
      const normalized = filtered
        .map((m: any) => waNormalize("evolution", { event: "messages.upsert", data: m }))
        .filter((item: any) => item && !item.is_group && !looksLikeGroupJid(item.wa_chat_id)) as any[];
      if (!normalized.length) continue;

      const first = normalized[0];
      const last = normalized[normalized.length - 1];

      // Upsert conversation
      let { data: conversa } = await admin.from("chat_conversas")
        .select("*").eq("conexao_id", conn.id).eq("wa_chat_id", first.wa_chat_id).maybeSingle();

      if (!conversa) {
        let lead_id: string | null = null;
        if (!first.is_group) {
          const { data: lead } = await admin.from("leads")
            .select("id").eq("tenant_id", conn.tenant_id).eq("phone_normalized", first.telefone).limit(1).maybeSingle();
          lead_id = lead?.id || null;
        }
        const { data: created } = await admin.from("chat_conversas").insert({
          tenant_id: conn.tenant_id,
          conexao_id: conn.id,
          wa_chat_id: first.wa_chat_id,
          telefone: first.telefone,
          nome_contato: first.nome_contato,
          lead_id,
          is_group: false,
        }).select().single();
        conversa = created;
        if (conversa) convInserted++;
      }
      if (!conversa) continue;

      // Insert messages, skipping ones already present (by wa_message_id)
      const ids = normalized.map((n) => n.wa_message_id).filter(Boolean);
      const { data: existing } = await admin.from("chat_mensagens")
        .select("wa_message_id").eq("conversa_id", conversa.id).in("wa_message_id", ids.length ? ids : ["__none__"]);
      const existingSet = new Set((existing || []).map((r: any) => r.wa_message_id));

      const toInsert = normalized
        .filter((n) => n.wa_message_id && !existingSet.has(n.wa_message_id))
        .map((n) => {
          const ts = Number(n.raw?.messageTimestamp || n.raw?.message_timestamp || n.raw?.timestamp || 0);
          const criado_em = ts ? new Date(ts * 1000).toISOString() : undefined;
          return {
            tenant_id: conn.tenant_id,
            conversa_id: conversa!.id,
            direcao: n.from_me ? "out" : "in",
            conteudo: n.conteudo,
            tipo: n.tipo,
            wa_message_id: n.wa_message_id,
            status: n.from_me ? "enviado" : "entregue",
            ...(criado_em ? { criado_em } : {}),
          };
        });

      if (toInsert.length) {
        const { error: insErr } = await admin.from("chat_mensagens").insert(toInsert);
        if (insErr) {
          console.error("[sync-history] insert chat_mensagens error", insErr, "conversa=", conversa!.id, "count=", toInsert.length);
          errors.push(`insert:${insErr.message}`);
        } else {
          msgInserted += toInsert.length;
        }
      }

      await admin.from("chat_conversas").update({
        ultima_mensagem_em: new Date().toISOString(),
        ultima_mensagem_preview: last.conteudo.slice(0, 120),
      }).eq("id", conversa.id);
    }

    const truncated = chatsProcessed >= MAX_DIRECT_CHATS;
    console.log(`[sync-history] done chats=${chats.length} groups=${groupsSkipped} processed=${chatsProcessed} conv+${convInserted} msg+${msgInserted}`);
    return new Response(JSON.stringify({
      ok: true,
      chats: chats.length,
      chats_verificados: scanList.length,
      chats_processados: chatsProcessed,
      conversas_novas: convInserted,
      mensagens_importadas: msgInserted,
      grupos_ignorados: groupsSkipped,
      truncated,
      errors: errors.slice(0, 10),
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[whatsapp-sync-history]", e);
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
```

### supabase/functions/whatsapp-webhook/index.ts
```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { waNormalize, evolutionFetchMediaBase64, evolutionFetchGroupName, normalizePresenceUpdate, type WaProvider, type WaConfig } from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function extFromMime(mime?: string, fallback = "bin"): string {
  if (!mime) return fallback;
  const map: Record<string, string> = {
    "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
    "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/webm": "webm", "audio/wav": "wav",
    "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov",
    "application/pdf": "pdf", "application/zip": "zip",
    "application/msword": "doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/vnd.ms-excel": "xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  };
  return map[mime.toLowerCase()] || fallback;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(",") ? b64.split(",")[1] : b64;
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Public endpoint — providers POST here. Path: /whatsapp-webhook/:conexao_id
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const conexao_id = parts[parts.length - 1];
    if (!conexao_id || conexao_id === "whatsapp-webhook") {
      return new Response(JSON.stringify({ error: "conexao_id missing in path" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: conn } = await admin.from("whatsapp_conexoes").select("*").eq("id", conexao_id).maybeSingle();
    if (!conn) return new Response(JSON.stringify({ error: "connection not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const payload = await req.json().catch(() => ({}));

    // Handle presence (typing/recording) updates separately — do not store as messages
    const presence = normalizePresenceUpdate(conn.provider as WaProvider, payload);
    if (presence) {
      let canonical = presence.wa_chat_id;
      if (/^[0-9]+-[0-9]+/.test(canonical) && !canonical.endsWith("@g.us")) canonical = `${canonical.split("@")[0]}@g.us`;
      const isActive = presence.presence === "composing" || presence.presence === "recording";
      await admin.from("chat_conversas").update({
        digitando_ate: isActive ? new Date(Date.now() + 8000).toISOString() : null,
        digitando_tipo: isActive ? (presence.presence === "recording" ? "audio" : "texto") : null,
      }).eq("conexao_id", conn.id).eq("wa_chat_id", canonical);
      return new Response(JSON.stringify({ ok: true, presence: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const msg = waNormalize(conn.provider as WaProvider, payload);
    if (!msg) return new Response(JSON.stringify({ ok: true, ignored: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Ignore group messages entirely — this CRM only handles individual conversations.
    if (msg.is_group) {
      return new Response(JSON.stringify({ ok: true, ignored: "group" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Canonicalize wa_chat_id: individuals -> "<digits>@s.whatsapp.net", groups -> "<id>@g.us"
    const canonicalWaChatId = (() => {
      if (msg.is_group) {
        return msg.wa_chat_id.endsWith("@g.us")
          ? msg.wa_chat_id
          : `${msg.wa_chat_id.split("@")[0]}@g.us`;
      }
      const digits = (msg.telefone || msg.wa_chat_id.split("@")[0]).replace(/\D/g, "");
      return `${digits}@s.whatsapp.net`;
    })();

    // Upsert conversation — match by canonical id OR by digits-only wa_chat_id
    // (some conversas were previously created by the CRM using only digits).
    const digitsOnly = (msg.telefone || msg.wa_chat_id.split("@")[0]).replace(/\D/g, "");
    let { data: conversa } = await admin.from("chat_conversas")
      .select("*").eq("conexao_id", conn.id)
      .in("wa_chat_id", [canonicalWaChatId, msg.wa_chat_id, digitsOnly])
      .maybeSingle();

    if (!conversa) {
      let lead_id: string | null = null;
      if (!msg.is_group) {
        const { data: lead } = await admin.from("leads")
          .select("id").eq("tenant_id", conn.tenant_id).eq("phone_normalized", msg.telefone).limit(1).maybeSingle();
        lead_id = lead?.id || null;
      }
      const { data: created, error: convErr } = await admin.from("chat_conversas").insert({
        tenant_id: conn.tenant_id,
        conexao_id: conn.id,
        wa_chat_id: canonicalWaChatId,
        telefone: msg.telefone,
        nome_contato: msg.nome_contato,
        lead_id,
        is_group: msg.is_group,
      }).select().single();
      if (convErr) {
        console.error("[whatsapp-webhook] insert chat_conversas error", convErr);
        return new Response(JSON.stringify({ error: "conversa insert failed", details: convErr }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      conversa = created;
    } else if (conversa.wa_chat_id !== canonicalWaChatId) {
      // Upgrade legacy digits-only wa_chat_id to canonical form
      await admin.from("chat_conversas").update({ wa_chat_id: canonicalWaChatId }).eq("id", conversa.id);
      conversa.wa_chat_id = canonicalWaChatId;
    }

    // Download media if applicable
    let media_url: string | undefined;
    if (msg.tipo !== "text" && (conn.provider as WaProvider) === "evolution" && msg.raw) {
      const cfg = conn.config as WaConfig;
      const instance = cfg?.instance?.trim() || conn.instance_name;
      const fetched = await evolutionFetchMediaBase64(cfg, instance, msg.raw);
      if (fetched.base64) {
        const mime = fetched.mime || msg.media_mime || "application/octet-stream";
        const ext = extFromMime(mime, msg.tipo === "audio" ? "ogg" : "bin");
        const filename = msg.media_filename || `${msg.wa_message_id || crypto.randomUUID()}.${ext}`;
        const path = `tenant/${conn.tenant_id}/in/${msg.wa_message_id || crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await admin.storage.from("chat-media").upload(path, base64ToBytes(fetched.base64), {
          contentType: mime, upsert: true,
        });
        if (!upErr) media_url = `storage://chat-media/${path}|${mime}|${filename}`;
        else console.error("[whatsapp-webhook] upload media error", upErr);
      }
    } else if (msg.media_url) {
      media_url = msg.media_url;
    }

    const { error: msgErr } = await admin.from("chat_mensagens").insert({
      tenant_id: conn.tenant_id,
      conversa_id: conversa!.id,
      direcao: msg.from_me ? "out" : "in",
      conteudo: msg.conteudo,
      tipo: msg.tipo,
      media_url,
      wa_message_id: msg.wa_message_id,
      status: msg.from_me ? "enviado" : "entregue",
    });
    if (msgErr) {
      console.error("[whatsapp-webhook] insert chat_mensagens error", msgErr, "conversa=", conversa!.id);
      return new Response(JSON.stringify({ error: "message insert failed", details: msgErr }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const safeName = msg.is_group ? msg.nome_contato : (msg.from_me ? null : msg.nome_contato);

    // For groups, if we still don't have a name, try to fetch the group subject from the provider
    let resolvedGroupName: string | undefined;
    if (msg.is_group && !conversa!.nome_contato && !safeName && (conn.provider as WaProvider) === "evolution") {
      const cfg = conn.config as WaConfig;
      const instance = cfg?.instance?.trim() || conn.instance_name;
      resolvedGroupName = await evolutionFetchGroupName(cfg, instance, msg.wa_chat_id);
    }

    await admin.from("chat_conversas").update({
      ultima_mensagem_em: new Date().toISOString(),
      ultima_mensagem_preview: msg.conteudo.slice(0, 120),
      // Unread is per-conversation (0 or 1), not a message counter
      nao_lidas: msg.from_me ? conversa!.nao_lidas : 1,
      nome_contato: conversa!.nome_contato || safeName || resolvedGroupName || null,
      is_group: conversa!.is_group || msg.is_group,
      digitando_ate: null,
      digitando_tipo: null,
    }).eq("id", conversa!.id);

    if (!msg.from_me && conversa!.lead_id) {
      const { data: execs } = await admin.from("automacao_execucoes")
        .select("id, automacao_id, passo_atual")
        .eq("lead_id", conversa!.lead_id).eq("status", "ativa");

      for (const exec of execs || []) {
        const { data: passo } = await admin.from("automacao_passos")
          .select("*").eq("automacao_id", exec.automacao_id).eq("ordem", exec.passo_atual).maybeSingle();
        if (!passo) continue;

        if (passo.on_reply === "cancelar") {
          await admin.from("automacao_execucoes").update({
            status: "cancelada", motivo_cancelamento: "lead_respondeu", finished_at: new Date().toISOString(),
          }).eq("id", exec.id);
          await admin.from("automacao_agenda").update({ status: "cancelado" })
            .eq("execucao_id", exec.id).eq("status", "pendente");
        } else if (passo.on_reply === "mover_etapa" && passo.on_reply_stage_id) {
          await admin.from("leads").update({ stage_id: passo.on_reply_stage_id }).eq("id", conversa!.lead_id);
        }
      }
    }

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    console.error("[whatsapp-webhook]", e);
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
```

## 5. Shared helpers

### supabase/functions/_shared/dispatch-webhook.ts
```typescript
// Shared helper to dispatch tenant-scoped webhooks
// Multi-tenant safe: ALWAYS filters webhook_endpoints by tenant_id

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function dispatchTenantWebhook(
  supabaseAdmin: any,
  tenantId: string,
  event: string,
  data: Record<string, any>
): Promise<void> {
  if (!tenantId) {
    console.warn("[dispatchTenantWebhook] missing tenantId, skipping");
    return;
  }

  try {
    const { data: endpoints, error } = await supabaseAdmin
      .from("webhook_endpoints")
      .select("id, url, secret, events, headers, is_active")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .contains("events", [event]);

    if (error) {
      console.error("[dispatchTenantWebhook] fetch error:", error);
      return;
    }

    if (!endpoints || endpoints.length === 0) {
      console.log(`[dispatchTenantWebhook] no endpoints for ${event} in tenant ${tenantId}`);
      return;
    }

    const payload = {
      event,
      timestamp: new Date().toISOString(),
      tenant_id: tenantId,
      data,
    };
    const body = JSON.stringify(payload);

    await Promise.all(
      endpoints.map(async (ep: any) => {
        try {
          const signature = await hmacSha256Hex(ep.secret || "", body);
          const customHeaders =
            ep.headers && typeof ep.headers === "object" ? ep.headers : {};

          const res = await fetch(ep.url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Webhook-Event": event,
              "X-Webhook-Signature": signature,
              "X-Tenant-Id": tenantId,
              ...customHeaders,
            },
            body,
          });

          const responseText = await res.text().catch(() => "");
          const status = res.ok ? "success" : "error";

          await supabaseAdmin
            .from("webhook_endpoints")
            .update({ last_triggered_at: new Date().toISOString() })
            .eq("id", ep.id);

          await supabaseAdmin.from("webhook_logs").insert({
            tenant_id: tenantId,
            event_type: event,
            payload,
            status,
            error_message: res.ok ? null : `HTTP ${res.status}: ${responseText.slice(0, 500)}`,
            response_data: { status_code: res.status, body: responseText.slice(0, 1000) },
          });
        } catch (err: any) {
          console.error(`[dispatchTenantWebhook] endpoint ${ep.id} failed:`, err);
          try {
            await supabaseAdmin.from("webhook_logs").insert({
              tenant_id: tenantId,
              event_type: event,
              payload,
              status: "error",
              error_message: err?.message || String(err),
            });
          } catch (_) {
            // ignore log errors
          }
        }
      })
    );
  } catch (err) {
    console.error("[dispatchTenantWebhook] unexpected error:", err);
  }
}
```

### supabase/functions/_shared/whatsapp.ts
```typescript
// WhatsApp adapter for Evolution API and Z-API
// Unified interface for both providers

export type WaProvider = "evolution" | "zapi";

export interface WaConfig {
  // evolution
  host?: string;
  api_key?: string;
  instance?: string;
  // zapi
  instance_id?: string;
  token?: string;
  client_token?: string;
}

export interface WaConnectResult {
  status: "qr" | "connected" | "error";
  qr_code?: string;
  phone_number?: string;
  instance_name?: string;
  error?: string;
}

export interface WaSendResult {
  ok: boolean;
  wa_message_id?: string;
  error?: string;
}

export interface NormalizedIncoming {
  wa_chat_id: string;
  telefone: string;
  nome_contato?: string;
  conteudo: string;
  tipo: "text" | "image" | "audio" | "video" | "document" | "sticker";
  media_url?: string;
  media_mime?: string;
  media_filename?: string;
  wa_message_id?: string;
  from_me: boolean;
  is_group: boolean;
  raw?: any;
}

function onlyDigits(s: string): string {
  return (s || "").replace(/\D/g, "");
}

function jidToPhone(jid: string): string {
  return onlyDigits(jid.split("@")[0] || jid);
}

function readEvolutionMessages(data: any): string[] {
  const responseMessages = Array.isArray(data?.response?.message)
    ? data.response.message
    : data?.response?.message
      ? [data.response.message]
      : [];
  const rootMessages = Array.isArray(data?.message)
    ? data.message
    : data?.message
      ? [data.message]
      : [];
  const errorMessages = data?.error ? [data.error] : [];

  return [...responseMessages, ...rootMessages, ...errorMessages]
    .map((message) => {
      if (typeof message === "string") return message.trim();
      if (message == null) return "";
      try {
        return JSON.stringify(message).trim();
      } catch {
        return String(message).trim();
      }
    })
    .filter(Boolean);
}

function extractEvolutionError(data: any, status?: number): string | undefined {
  const message = readEvolutionMessages(data).join(" | ");
  if (message) return message;
  if (typeof data === "string" && data.trim()) return data.trim();
  if (data && Object.keys(data).length > 0) return JSON.stringify(data).slice(0, 240);
  if (status) return `HTTP ${status}`;
  return undefined;
}

function isEvolutionInstanceMissing(data: any, status?: number): boolean {
  const message = (extractEvolutionError(data, status) || "").toLowerCase();
  return status === 404 || message.includes("instance does not exist") || message.includes("does not exist");
}

function isEvolutionAlreadyExists(data: any): boolean {
  const message = (extractEvolutionError(data) || "").toLowerCase();
  return message.includes("already exists") || message.includes("already in use") || message.includes("duplicate");
}

function extractEvolutionQr(data: any): string | undefined {
  const qr = data?.base64 || data?.qrcode?.base64 || data?.qrCode?.base64;
  const code = data?.code || data?.qrcode?.code || data?.qrCode?.code || data?.pairingCode;

  if (qr) return qr;
  if (code) {
    return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(code)}`;
  }

  return undefined;
}

function extractEvolutionState(data: any): string | undefined {
  return data?.instance?.state || data?.instance?.status || data?.state || data?.status;
}

async function evolutionRequest(url: string, init: RequestInit) {
  const response = await fetch(url, init);
  const text = await response.text();

  if (!text.trim()) {
    return { ok: response.ok, status: response.status, data: {} };
  }

  try {
    return { ok: response.ok, status: response.status, data: JSON.parse(text) };
  } catch {
    return { ok: response.ok, status: response.status, data: text };
  }
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getEvolutionHostCandidates(rawHost?: string): string[] {
  if (!rawHost) return [];

  const normalized = rawHost.trim().replace(/\/$/, "");
  if (!normalized) return [];

  const candidates = new Set<string>([normalized]);

  try {
    const url = new URL(normalized);
    const path = url.pathname.replace(/\/$/, "");

    if (path.toLowerCase().endsWith("/manager")) {
      const withoutManager = `${url.origin}${path.slice(0, -"/manager".length)}`.replace(/\/$/, "");
      if (withoutManager) candidates.add(withoutManager);
    }

    candidates.add(url.origin);
  } catch {
    if (normalized.toLowerCase().endsWith("/manager")) {
      candidates.add(normalized.slice(0, -"/manager".length).replace(/\/$/, ""));
    }
  }

  return [...candidates].filter(Boolean);
}

function isHtmlResponse(data: any): boolean {
  return typeof data === "string" && /<html|<!doctype html/i.test(data);
}

// ============ Evolution ============
async function evolutionConnect(cfg: WaConfig, instanceName: string): Promise<WaConnectResult> {
  if (!cfg.host || !cfg.api_key) return { status: "error", error: "host e api_key obrigatórios" };
  const resolvedInstanceName = cfg.instance?.trim() || instanceName;
  try {
    let lastError = "Sem resposta válida do provedor.";

    for (const host of getEvolutionHostCandidates(cfg.host)) {
      const headers = { "Content-Type": "application/json", apikey: cfg.api_key };
      const createResult = await evolutionRequest(`${host}/instance/create`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          instanceName: resolvedInstanceName,
          qrcode: true,
          integration: "WHATSAPP-BAILEYS",
        }),
      });

      console.log(`[evolution] create response (${host}):`, JSON.stringify(createResult.data).slice(0, 500));

      const createQr = extractEvolutionQr(createResult.data);
      if (createQr) return { status: "qr", qr_code: createQr, instance_name: resolvedInstanceName };

      const createState = extractEvolutionState(createResult.data);
      if (createState === "open") return { status: "connected", instance_name: resolvedInstanceName };

      let lastConnectError = extractEvolutionError(createResult.data, createResult.status);

      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) await wait(900 * attempt);

        const connectResult = await evolutionRequest(`${host}/instance/connect/${encodeURIComponent(resolvedInstanceName)}`, {
          headers: { apikey: cfg.api_key },
        });

        console.log(`[evolution] connect response (${host}) attempt ${attempt + 1}:`, JSON.stringify(connectResult.data).slice(0, 500));

        const qr = extractEvolutionQr(connectResult.data);
        if (qr) return { status: "qr", qr_code: qr, instance_name: resolvedInstanceName };

        const state = extractEvolutionState(connectResult.data);
        if (state === "open") return { status: "connected", instance_name: resolvedInstanceName };

        lastConnectError = extractEvolutionError(connectResult.data, connectResult.status) || lastConnectError;

        if (isHtmlResponse(connectResult.data)) {
          lastConnectError = "A URL informada aponta para o painel web do Evolution, não para a API.";
          break;
        }

        if (!isEvolutionInstanceMissing(connectResult.data, connectResult.status) && state !== "connecting") {
          break;
        }
      }

      const stateResult = await evolutionRequest(`${host}/instance/connectionState/${encodeURIComponent(resolvedInstanceName)}`, {
        headers: { apikey: cfg.api_key },
      });
      console.log(`[evolution] state response (${host}):`, JSON.stringify(stateResult.data).slice(0, 500));

      const finalState = extractEvolutionState(stateResult.data);
      if (finalState === "open") return { status: "connected", instance_name: resolvedInstanceName };

      const finalQr = extractEvolutionQr(stateResult.data);
      if (finalQr) return { status: "qr", qr_code: finalQr, instance_name: resolvedInstanceName };

      const createError = extractEvolutionError(createResult.data, createResult.status);
      const stateError = extractEvolutionError(stateResult.data, stateResult.status);
      lastError = lastConnectError || createError || stateError || lastError;

      const shouldTryNextHost =
        isHtmlResponse(createResult.data) ||
        isHtmlResponse(stateResult.data) ||
        createError?.includes("Cannot POST") ||
        stateError?.includes("Cannot GET") ||
        lastError.includes("painel web");

      if (!shouldTryNextHost) {
        if (!createResult.ok && !isEvolutionAlreadyExists(createResult.data)) {
          return {
            status: "error",
            error: `Falha ao criar instância no Evolution: ${createError || `HTTP ${createResult.status}`}`,
          };
        }

        return {
          status: "error",
          error: `QR não retornado. Instância: ${resolvedInstanceName}. ${lastError}`,
        };
      }
    }

    return {
      status: "error",
      error: `QR não retornado. Instância: ${resolvedInstanceName}. ${lastError}`,
    };
  } catch (e: any) {
    return { status: "error", error: e?.message || String(e) };
  }
}

async function evolutionSend(cfg: WaConfig, instanceName: string, to: string, text: string): Promise<WaSendResult> {
  if (!cfg.host || !cfg.api_key) return { ok: false, error: "config incompleta" };
  try {
    let lastError = "Sem resposta válida do provedor.";

    for (const host of getEvolutionHostCandidates(cfg.host)) {
      const result = await evolutionRequest(`${host}/message/sendText/${encodeURIComponent(instanceName)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cfg.api_key },
        body: JSON.stringify({ number: onlyDigits(to), text }),
      });

      if (result.ok) return { ok: true, wa_message_id: result.data?.key?.id || result.data?.id };

      lastError = extractEvolutionError(result.data, result.status) || lastError;
      if (!isHtmlResponse(result.data) && !lastError.includes("Cannot POST")) {
        return { ok: false, error: lastError };
      }
    }

    return { ok: false, error: lastError };
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}

function unwrapEvolutionMessage(msg: any): any {
  if (!msg) return msg;
  if (msg.ephemeralMessage?.message) return unwrapEvolutionMessage(msg.ephemeralMessage.message);
  if (msg.viewOnceMessage?.message) return unwrapEvolutionMessage(msg.viewOnceMessage.message);
  if (msg.viewOnceMessageV2?.message) return unwrapEvolutionMessage(msg.viewOnceMessageV2.message);
  if (msg.viewOnceMessageV2Extension?.message) return unwrapEvolutionMessage(msg.viewOnceMessageV2Extension.message);
  if (msg.documentWithCaptionMessage?.message) return unwrapEvolutionMessage(msg.documentWithCaptionMessage.message);
  if (msg.editedMessage?.message?.protocolMessage?.editedMessage)
    return unwrapEvolutionMessage(msg.editedMessage.message.protocolMessage.editedMessage);
  return msg;
}

function extractEvolutionText(msg: any): string {
  if (!msg) return "";
  return (
    msg.conversation ||
    msg.extendedTextMessage?.text ||
    msg.extendedTextMessage?.caption ||
    msg.imageMessage?.caption ||
    msg.videoMessage?.caption ||
    msg.documentMessage?.caption ||
    msg.audioMessage?.caption ||
    msg.buttonsResponseMessage?.selectedDisplayText ||
    msg.listResponseMessage?.title ||
    msg.templateButtonReplyMessage?.selectedDisplayText ||
    msg.reactionMessage?.text ||
    ""
  );
}

function evolutionNormalize(payload: any): NormalizedIncoming | null {
  // Evolution sends messages.upsert event
  const ev = payload?.event || payload?.type;
  if (ev && !String(ev).includes("messages")) return null;
  const envelope = payload?.data || payload;
  const data = Array.isArray(envelope) ? envelope[0] : envelope;
  const key = data?.key || {};
  let remoteJid: string = key.remoteJid || data?.remoteJid || "";
  if (!remoteJid) return null;
  // Strip :N participant suffix (e.g. 12345:30@g.us -> 12345@g.us)
  remoteJid = remoteJid.replace(/:\d+(?=@|$)/, "");
  const fromMe = !!key?.fromMe;
  let participant: string | undefined = key?.participant || data?.participant;
  if (participant) participant = participant.replace(/:\d+(?=@|$)/, "");
  const messageType: string = data?.messageType || "";
  const isGroup =
    remoteJid.endsWith("@g.us") ||
    remoteJid.endsWith("@lid") ||
    /^[0-9]+-[0-9]+(?:@.*)?$/.test(remoteJid) ||
    (!!participant && participant !== remoteJid) ||
    messageType === "groupMessage";

  const msg = unwrapEvolutionMessage(data?.message || {});
  const text = extractEvolutionText(msg);

  let tipo: NormalizedIncoming["tipo"] = "text";
  let media_mime: string | undefined;
  let media_filename: string | undefined;
  if (msg?.imageMessage) { tipo = "image"; media_mime = msg.imageMessage.mimetype; }
  else if (msg?.audioMessage || msg?.pttMessage) { tipo = "audio"; media_mime = (msg.audioMessage || msg.pttMessage)?.mimetype; }
  else if (msg?.videoMessage) { tipo = "video"; media_mime = msg.videoMessage.mimetype; }
  else if (msg?.documentMessage) {
    tipo = "document";
    media_mime = msg.documentMessage.mimetype;
    media_filename = msg.documentMessage.fileName || msg.documentMessage.title;
  }
  else if (msg?.stickerMessage) { tipo = "sticker"; media_mime = msg.stickerMessage.mimetype; }

  const typeLabels: Record<string, string> = {
    text: "Mensagem",
    image: "📷 Imagem",
    audio: "🎵 Áudio",
    video: "🎥 Vídeo",
    document: "📄 Documento",
    sticker: "💟 Sticker",
  };

  // For groups, prefer group subject; never use participant pushName as contact name.
  // For from_me messages, never use pushName (it's the user's own name).
  let nome_contato: string | undefined;
  if (isGroup) {
    nome_contato = data?.subject || undefined;
  } else if (!fromMe) {
    nome_contato = data?.pushName || undefined;
  }

  // Telefone: for groups, prefer sender's participant phone for record purposes
  let telefone = jidToPhone(remoteJid);
  if (isGroup && participant) telefone = jidToPhone(participant);

  // Ensure wa_chat_id always has @g.us suffix for groups to keep detection consistent
  let wa_chat_id = remoteJid;
  if (isGroup && !wa_chat_id.endsWith("@g.us")) {
    wa_chat_id = `${wa_chat_id.split("@")[0]}@g.us`;
  }

  return {
    wa_chat_id,
    telefone,
    nome_contato,
    conteudo: text || typeLabels[tipo] || "Mensagem",
    tipo,
    media_mime,
    media_filename,
    wa_message_id: key?.id,
    from_me: fromMe,
    is_group: isGroup,
    raw: data,
  };
}

// ============ Z-API ============
async function zapiConnect(cfg: WaConfig): Promise<WaConnectResult> {
  if (!cfg.instance_id || !cfg.token) return { status: "error", error: "instance_id e token obrigatórios" };
  const base = `https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}`;
  const headers: Record<string, string> = {};
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  try {
    const stRes = await fetch(`${base}/status`, { headers });
    const st = await stRes.json().catch(() => ({}));
    if (st?.connected) return { status: "connected", phone_number: st?.phone || undefined };

    const qrRes = await fetch(`${base}/qr-code/image`, { headers });
    const qr = await qrRes.json().catch(() => ({}));
    if (qr?.value) return { status: "qr", qr_code: qr.value };
    return { status: "qr", qr_code: undefined };
  } catch (e: any) {
    return { status: "error", error: e?.message || String(e) };
  }
}

async function zapiSend(cfg: WaConfig, to: string, text: string): Promise<WaSendResult> {
  if (!cfg.instance_id || !cfg.token) return { ok: false, error: "config incompleta" };
  const base = `https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  try {
    const res = await fetch(`${base}/send-text`, {
      method: "POST",
      headers,
      body: JSON.stringify({ phone: onlyDigits(to), message: text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.error || `HTTP ${res.status}` };
    return { ok: true, wa_message_id: data?.messageId || data?.id };
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}

function zapiNormalize(payload: any): NormalizedIncoming | null {
  // Z-API webhook (ReceivedCallback / MessageStatusCallback)
  const phone: string = payload?.phone || payload?.from || "";
  if (!phone) return null;
  const fromMe = !!payload?.fromMe;
  const isGroup = !!payload?.isGroup || !!payload?.participantPhone || /-/.test(phone);
  const text =
    payload?.text?.message ||
    payload?.message ||
    payload?.image?.caption ||
    payload?.video?.caption ||
    "";
  let tipo: NormalizedIncoming["tipo"] = "text";
  let media_url: string | undefined;
  if (payload?.image) { tipo = "image"; media_url = payload.image.imageUrl; }
  else if (payload?.audio) { tipo = "audio"; media_url = payload.audio.audioUrl; }
  else if (payload?.video) { tipo = "video"; media_url = payload.video.videoUrl; }
  else if (payload?.document) { tipo = "document"; media_url = payload.document.documentUrl; }

  let wa_chat_id = onlyDigits(phone);
  if (isGroup && !String(phone).includes("@g.us")) {
    wa_chat_id = `${String(phone).split("@")[0]}@g.us`;
  } else if (isGroup && String(phone).includes("@g.us")) {
    wa_chat_id = String(phone);
  }

  return {
    wa_chat_id,
    telefone: onlyDigits(payload?.participantPhone || phone),
    nome_contato: isGroup ? (payload?.chatName || undefined) : (fromMe ? undefined : payload?.senderName || payload?.chatName),
    conteudo: text || `[${tipo}]`,
    tipo,
    media_url,
    wa_message_id: payload?.messageId,
    from_me: fromMe,
    is_group: isGroup,
  };
}

// ============ Media send ============
export interface WaMedia {
  base64: string;
  mime: string;
  filename?: string;
  kind: "audio" | "image" | "video" | "document";
  caption?: string;
}

async function evolutionSendMedia(cfg: WaConfig, instance: string, to: string, media: WaMedia): Promise<WaSendResult> {
  if (!cfg.host || !cfg.api_key) return { ok: false, error: "config incompleta" };
  let lastError = "Sem resposta válida do provedor.";
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    const headers = { "Content-Type": "application/json", apikey: cfg.api_key };
    let url: string;
    let body: any;
    if (media.kind === "audio") {
      url = `${host}/message/sendWhatsAppAudio/${encodeURIComponent(instance)}`;
      body = { number: onlyDigits(to), audio: media.base64 };
    } else {
      url = `${host}/message/sendMedia/${encodeURIComponent(instance)}`;
      const mediatype = media.kind === "image" ? "image" : media.kind === "video" ? "video" : "document";
      body = {
        number: onlyDigits(to),
        mediatype,
        mimetype: media.mime,
        media: media.base64,
        fileName: media.filename || `arquivo`,
        caption: media.caption || undefined,
      };
    }
    const result = await evolutionRequest(url, { method: "POST", headers, body: JSON.stringify(body) });
    if (result.ok) return { ok: true, wa_message_id: result.data?.key?.id || result.data?.id };
    lastError = extractEvolutionError(result.data, result.status) || lastError;
    if (!isHtmlResponse(result.data) && !lastError.includes("Cannot POST")) {
      return { ok: false, error: lastError };
    }
  }
  return { ok: false, error: lastError };
}

async function zapiSendMedia(cfg: WaConfig, to: string, media: WaMedia): Promise<WaSendResult> {
  if (!cfg.instance_id || !cfg.token) return { ok: false, error: "config incompleta" };
  const base = `https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  const dataUrl = `data:${media.mime};base64,${media.base64}`;
  let url = "", body: any = {};
  if (media.kind === "audio") {
    url = `${base}/send-audio`;
    body = { phone: onlyDigits(to), audio: dataUrl };
  } else if (media.kind === "image") {
    url = `${base}/send-image`;
    body = { phone: onlyDigits(to), image: dataUrl, caption: media.caption };
  } else if (media.kind === "video") {
    url = `${base}/send-video`;
    body = { phone: onlyDigits(to), video: dataUrl, caption: media.caption };
  } else {
    url = `${base}/send-document/${(media.filename?.split(".").pop() || "pdf").toLowerCase()}`;
    body = { phone: onlyDigits(to), document: dataUrl, fileName: media.filename };
  }
  try {
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: d?.error || `HTTP ${res.status}` };
    return { ok: true, wa_message_id: d?.messageId || d?.id };
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}

// Fetch base64 of an incoming media message via Evolution API
export async function evolutionFetchMediaBase64(cfg: WaConfig, instance: string, payloadData: any): Promise<{ base64?: string; mime?: string; error?: string }> {
  if (!cfg.host || !cfg.api_key) return { error: "config incompleta" };
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      // Evolution accepts either the raw message envelope or { message: { key, message } }
      const wrapped = payloadData?.key && payloadData?.message
        ? { key: payloadData.key, message: payloadData.message }
        : payloadData;
      const res = await fetch(`${host}/chat/getBase64FromMediaMessage/${encodeURIComponent(instance)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cfg.api_key },
        body: JSON.stringify({ message: wrapped, convertToMp4: false }),
      });
      const text = await res.text();
      let d: any = {};
      try { d = JSON.parse(text); } catch { /* html */ }
      if (res.ok && (d?.base64 || typeof d === "string")) {
        return { base64: d?.base64 || d, mime: d?.mimetype || d?.mediaType };
      }
    } catch { /* try next */ }
  }
  return { error: "não foi possível baixar a mídia" };
}

// ============ Group name lookup ============
export async function evolutionFetchGroupName(cfg: WaConfig, instance: string, groupJid: string): Promise<string | undefined> {
  if (!cfg.host || !cfg.api_key) return undefined;
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      const res = await fetch(`${host}/group/findGroupInfos/${encodeURIComponent(instance)}?groupJid=${encodeURIComponent(groupJid)}`, {
        headers: { apikey: cfg.api_key },
      });
      const d: any = await res.json().catch(() => ({}));
      const subject = d?.subject || d?.group?.subject || d?.data?.subject;
      if (subject) return String(subject);
    } catch { /* try next */ }
  }
  return undefined;
}

// ============ Read receipts ============
export async function evolutionMarkRead(cfg: WaConfig, instance: string, items: Array<{ remoteJid: string; id: string; fromMe?: boolean }>): Promise<boolean> {
  if (!cfg.host || !cfg.api_key || !items.length) return false;
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      const res = await fetch(`${host}/chat/markMessageAsRead/${encodeURIComponent(instance)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cfg.api_key },
        body: JSON.stringify({ readMessages: items.map((i) => ({ remoteJid: i.remoteJid, id: i.id, fromMe: !!i.fromMe })) }),
      });
      if (res.ok) return true;
    } catch { /* try next */ }
  }
  return false;
}

export async function zapiMarkRead(cfg: WaConfig, phone: string, messageId: string): Promise<boolean> {
  if (!cfg.instance_id || !cfg.token) return false;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  try {
    const res = await fetch(`https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}/read-message`, {
      method: "POST", headers, body: JSON.stringify({ phone: onlyDigits(phone), messageId }),
    });
    return res.ok;
  } catch { return false; }
}

// ============ Presence (typing/recording) ============
export type WaPresence = "composing" | "recording" | "paused" | "available";

export async function evolutionSendPresence(cfg: WaConfig, instance: string, to: string, presence: WaPresence, delayMs = 1500): Promise<boolean> {
  if (!cfg.host || !cfg.api_key) return false;
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      const res = await fetch(`${host}/chat/sendPresence/${encodeURIComponent(instance)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cfg.api_key },
        body: JSON.stringify({ number: onlyDigits(to), presence, delay: delayMs }),
      });
      if (res.ok) return true;
    } catch { /* try next */ }
  }
  return false;
}

export async function zapiSendPresence(cfg: WaConfig, to: string, presence: WaPresence): Promise<boolean> {
  if (!cfg.instance_id || !cfg.token) return false;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  const status = presence === "composing" ? "composing" : presence === "recording" ? "recording" : "paused";
  try {
    const res = await fetch(`https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}/send-chat-state`, {
      method: "POST", headers, body: JSON.stringify({ phone: onlyDigits(to), state: status }),
    });
    return res.ok;
  } catch { return false; }
}

// Normalize incoming presence webhook (Evolution presence.update)
export interface PresenceUpdate {
  wa_chat_id: string;
  presence: WaPresence;
}
export function normalizePresenceUpdate(provider: WaProvider, payload: any): PresenceUpdate | null {
  const ev = String(payload?.event || payload?.type || "").toLowerCase();
  if (provider === "evolution") {
    if (!ev.includes("presence")) return null;
    const data = payload?.data || payload;
    let jid: string = data?.id || data?.remoteJid || "";
    if (!jid) return null;
    jid = jid.replace(/:\d+(?=@|$)/, "");
    const presences = data?.presences || {};
    let state: string | undefined;
    for (const k of Object.keys(presences)) {
      state = presences[k]?.lastKnownPresence || presences[k]?.presence;
      if (state) break;
    }
    if (!state) state = data?.presence || data?.lastKnownPresence;
    const map: Record<string, WaPresence> = {
      composing: "composing", recording: "recording", paused: "paused", available: "available", unavailable: "available",
    };
    const presence = map[String(state || "").toLowerCase()];
    if (!presence) return null;
    // ensure @g.us for groups
    if (/^[0-9]+-[0-9]+/.test(jid) && !jid.includes("@")) jid = `${jid}@g.us`;
    return { wa_chat_id: jid, presence };
  }
  // Z-API: PresenceChatCallback
  const phone = payload?.phone || payload?.from;
  if (!phone) return null;
  const status = String(payload?.status || payload?.state || "").toLowerCase();
  if (!status) return null;
  const map: Record<string, WaPresence> = { composing: "composing", recording: "recording", paused: "paused", available: "available" };
  const presence = map[status];
  if (!presence) return null;
  return { wa_chat_id: onlyDigits(phone), presence };
}

// ============ Connection state ============
export interface WaConnectionInfo { state: "open" | "connecting" | "close" | "unknown"; phone?: string; profile_name?: string; }
export async function evolutionConnectionState(cfg: WaConfig, instance: string): Promise<WaConnectionInfo> {
  if (!cfg.host || !cfg.api_key) return { state: "unknown" };
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      const sres = await fetch(`${host}/instance/connectionState/${encodeURIComponent(instance)}`, { headers: { apikey: cfg.api_key } });
      const sd: any = await sres.json().catch(() => ({}));
      const raw = String(extractEvolutionState(sd) || "").toLowerCase();
      const state: WaConnectionInfo["state"] = raw === "open" ? "open" : raw === "connecting" ? "connecting" : raw === "close" ? "close" : "unknown";
      if (state === "open" || state === "connecting") {
        // Try to enrich with phone/name
        let phone: string | undefined; let profile_name: string | undefined;
        try {
          const fres = await fetch(`${host}/instance/fetchInstances?instanceName=${encodeURIComponent(instance)}`, { headers: { apikey: cfg.api_key } });
          const fd: any = await fres.json().catch(() => ([]));
          const inst = Array.isArray(fd) ? fd[0] : fd?.instance || fd;
          phone = inst?.ownerJid ? jidToPhone(inst.ownerJid) : inst?.number || inst?.profile?.number;
          profile_name = inst?.profileName || inst?.profile?.name;
        } catch { /* ignore */ }
        return { state, phone, profile_name };
      }
      return { state };
    } catch { /* try next */ }
  }
  return { state: "unknown" };
}

// ============ History sync ============
// Try several Evolution endpoints for chat/message history (varies by version)
export async function evolutionFetchChats(cfg: WaConfig, instance: string): Promise<any[]> {
  if (!cfg.host || !cfg.api_key) return [];
  const headers = { "Content-Type": "application/json", apikey: cfg.api_key };
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    for (const method of ["POST", "GET"] as const) {
      try {
        const url = `${host}/chat/findChats/${encodeURIComponent(instance)}`;
        const res = await fetch(url, method === "POST"
          ? { method, headers, body: JSON.stringify({}) }
          : { method, headers: { apikey: cfg.api_key } });
        if (!res.ok) continue;
        const d: any = await res.json().catch(() => null);
        if (Array.isArray(d)) return d;
        if (Array.isArray(d?.chats)) return d.chats;
        if (Array.isArray(d?.data)) return d.data;
      } catch { /* try next */ }
    }
  }
  return [];
}

export async function evolutionFetchMessages(cfg: WaConfig, instance: string, remoteJid: string, sinceTs: number): Promise<any[]> {
  if (!cfg.host || !cfg.api_key) return [];
  const headers = { "Content-Type": "application/json", apikey: cfg.api_key };
  const bodies: any[] = [
    { where: { key: { remoteJid } }, limit: 200 },
    { where: { key: { remoteJid }, messageTimestamp: { gte: sinceTs } }, limit: 200 },
    { remoteJid, limit: 200 },
  ];
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    for (const body of bodies) {
      try {
        const res = await fetch(`${host}/chat/findMessages/${encodeURIComponent(instance)}`, {
          method: "POST", headers, body: JSON.stringify(body),
        });
        if (!res.ok) continue;
        const d: any = await res.json().catch(() => null);
        const list = Array.isArray(d) ? d
          : Array.isArray(d?.messages?.records) ? d.messages.records
          : Array.isArray(d?.messages) ? d.messages
          : Array.isArray(d?.data) ? d.data
          : Array.isArray(d?.records) ? d.records : [];
        if (list.length) return list;
      } catch { /* try next */ }
    }
  }
  return [];
}

// ============ Public API ============
export async function waConnect(provider: WaProvider, cfg: WaConfig, instanceName: string): Promise<WaConnectResult> {
  if (provider === "evolution") return evolutionConnect(cfg, instanceName);
  return zapiConnect(cfg);
}

export async function waSend(provider: WaProvider, cfg: WaConfig, instanceName: string, to: string, text: string): Promise<WaSendResult> {
  if (provider === "evolution") return evolutionSend(cfg, instanceName, to, text);
  return zapiSend(cfg, to, text);
}

export async function waSendMedia(provider: WaProvider, cfg: WaConfig, instanceName: string, to: string, media: WaMedia): Promise<WaSendResult> {
  if (provider === "evolution") return evolutionSendMedia(cfg, instanceName, to, media);
  return zapiSendMedia(cfg, to, media);
}

export function waNormalize(provider: WaProvider, payload: any): NormalizedIncoming | null {
  if (provider === "evolution") return evolutionNormalize(payload);
  return zapiNormalize(payload);
}

export { onlyDigits };


```

## 6. supabase/config.toml
```toml
project_id = "aneinxpxwspgxdhwmtkc"

[functions.whatsapp-webhook]
verify_jwt = false

[functions.processar-agenda-automacao]
verify_jwt = false
```
