# HANDOFF — Dominium CRM Imobiliário

> Documentação técnica completa de transferência do projeto.
> Data: 09/06/2026 · Stack: React 18 + Vite + TypeScript + Tailwind + shadcn-ui · Backend: Lovable Cloud (Supabase: Postgres + RLS + Edge Functions Deno + Storage + Auth).

---

## 1. Visão Geral do Sistema

**Nome interno:** Dominium (`dominiumapp.online`, `connect-prop-chat.lovable.app`).

**Objetivo:** SaaS multi-tenant de CRM para o mercado imobiliário. Cada imobiliária (tenant) possui seus próprios usuários, leads, funis, imóveis, construtoras parceiras, formulários de documentação, agenda, integrações por webhook e API pública.

**Problemas que resolve:**
- Centralizar captação e atendimento de leads (origem: site, manual, importação CSV, webhook/API).
- Distribuir leads para corretores (roleta + redistribuição automática de leads parados).
- Acompanhar o pipeline comercial em **múltiplos funis** (CRM kanban) com drag-and-drop.
- Gerenciar o **funil de documentação** (formulários de aprovação de crédito) como kanban.
- Catálogo de empreendimentos/imóveis com página pública e Open Graph.
- Agenda de compromissos com lembretes automáticos.
- Webhooks de saída (`lead.created`, `lead.stage_changed`, `lead.won`, `lead.lost`, `lead.updated`, `lead.assigned`, `user.*`) consumidos por automações externas (n8n).

**Personas / níveis de acesso:**
| Papel | Escopo | Visão |
| --- | --- | --- |
| **Platform Admin** (super admin) | Plataforma inteira | Allowlist por email em `is_platform_admin`. Acessa qualquer tenant em modo "suporte invisível". |
| **Admin** | Por tenant | Tudo dentro da imobiliária: usuários, planos, integrações, exclusões. |
| **Gerente** | Por tenant | Igual ao Admin exceto integrações/API e gestão de usuários. |
| **Corretor** | Por tenant | Vê apenas seus próprios leads ou leads sem responsável (regra de privacidade dura). |
| **Correspondente** | Por tenant | Acessa apenas Dashboard, Formulários (esteira de crédito), Calendário. |

**Módulos principais:** Auth/Tenants, Dashboard, Leads (lista/detalhe/importação/exportação), Funil CRM (multi-pipeline), Formulários (kanban de documentação), Imóveis/Empreendimentos, Construtoras, Calendário, Agenda, Lead Actions, Tags, Webhooks, API pública, Super Admin, PWA.

---

## 2. Arquitetura do Projeto

### 2.1 Stack
- **Frontend:** React 18.3, Vite 5, TypeScript 5.8, React Router 6, TanStack Query 5, Tailwind 3 + tailwindcss-animate + @tailwindcss/typography, shadcn-ui (Radix), lucide-react, react-hook-form + zod, date-fns, recharts, @dnd-kit (DnD funil), xlsx (CSV/Excel), sonner (toasts), vaul (drawer), vite-plugin-pwa.
- **Backend (Lovable Cloud / Supabase):** Postgres 15 com RLS, Auth (email/senha + Google), Storage (5 buckets), Edge Functions em Deno, pg_cron para jobs.
- **Integrações externas:** n8n (consumidor de webhooks), WhatsApp (configurável por tenant em `config_whatsapp` — base URL + API key), provedores de webhook custom.
- **Deploy:** Lovable.dev (preview + produção em domínio próprio).

### 2.2 Estrutura de pastas (raiz)

```
.
├── .env                         # VITE_SUPABASE_URL/KEY/PROJECT_ID (auto-gerado, NÃO EDITAR)
├── .lovable/plan.md             # Plano atual em execução
├── index.html
├── package.json
├── tailwind.config.ts
├── postcss.config.js
├── vite.config.ts
├── tsconfig*.json
├── public/                      # manifest.json, robots.txt, placeholder.svg
├── src/                         # Aplicação React
└── supabase/
    ├── config.toml              # Config auto-gerado de edge functions (NÃO EDITAR)
    ├── functions/               # 17 Edge Functions Deno
    └── migrations/              # Histórico de migrações SQL
```

### 2.3 `src/`

```
src/
├── main.tsx                     # Bootstrap React
├── App.tsx                      # Router + Providers + ProtectedRoute
├── index.css                    # Design tokens (HSL), fontes Sora/Inter, dark mode
├── App.css
├── vite-env.d.ts
│
├── integrations/
│   ├── supabase/
│   │   ├── client.ts            # singleton supabase (NÃO EDITAR)
│   │   └── types.ts             # tipos gerados (NÃO EDITAR)
│   └── lovable/index.ts         # helpers Lovable Cloud
│
├── contexts/
│   ├── AuthContext.tsx          # user, session, signIn/Up/Out, reset, must_change_password
│   ├── TenantContext.tsx        # currentTenant, tenants[], switchTenant, platform access
│   └── ThemeContext.tsx         # dark/light com persistência em config_tema
│
├── hooks/
│   ├── usePermissions.ts        # mapa role → permissions[]
│   ├── useSuperAdmin.ts         # rpc is_platform_admin
│   ├── useMustChangePassword.ts # força ForcePasswordChange
│   ├── usePipelines.ts          # CRUD pipelines + react-query
│   ├── useFunnelStages.ts       # pipeline_stages (CRM) + funil_etapas (legacy)
│   ├── useLeadActions.ts        # ações/tarefas em leads
│   ├── useLeadTags.ts           # tags + assignments
│   ├── useAppointments.ts       # lead_appointments
│   ├── useFormDraft.ts          # drafts em localStorage
│   ├── usePWAInstall.ts         # beforeinstallprompt
│   ├── usePlanLimits.ts         # limites do plano (users/leads/funis)
│   ├── use-mobile.tsx           # breakpoint hook
│   └── use-toast.ts             # wrapper shadcn
│
├── lib/
│   ├── utils.ts                 # cn() etc
│   ├── csvUtils.ts              # parse/gera template CSV de leads
│   ├── fetchAll.ts              # paginação Supabase em lote
│   ├── mediaUtils.ts            # upload/sanitização
│   ├── phoneUtils.ts            # normalização BR (E.164)
│   └── platformAdmins.ts        # allowlist emails super admin (client-side espelho)
│
├── components/
│   ├── Layout.tsx               # Sidebar + topbar + mobile bottom-nav
│   ├── NavLink.tsx
│   ├── ui/                      # shadcn primitives (button, dialog, ...)
│   ├── appointments/            # AppointmentDialog, LeadAppointmentsSection
│   ├── construtoras/            # ConstrutorCard, ConstrutorForm
│   ├── corretores/              # Corretor* (legacy do módulo removido)
│   ├── dashboard/               # VGVDetailDialog
│   ├── formularios/             # Kanban + Cards + Dialog + Upload
│   ├── funil/                   # LeadCard, StageColumn, StageEditor, UnmappedLeadsColumn
│   ├── imoveis/                 # PropertyCard, PropertyForm
│   ├── leadActions/             # LeadActionDialog + Section
│   ├── leads/                   # LeadFormDialog, LeadFilters, LeadImport(+History/Tracker), LeadExport, LeadTag*
│   ├── pwa/InstallBanner.tsx
│   └── settings/                # 14 painéis (Profile, Company, Users, ApiIntegration, Webhook, Pipelines, Tags, Notification, Update, Install, Metas, Redistribuicao, Appearance, ActionTypes, UserBulkImport)
│
└── pages/                       # Rotas (App.tsx)
    ├── Auth.tsx · ResetPassword · ForcePasswordChange
    ├── SelectTenant · CreateTenant · AwaitingApproval
    ├── Dashboard
    ├── Leads · LeadNew · LeadDetail
    ├── Funil
    ├── Formularios
    ├── Imoveis · PropertyPublic (rota pública /imovel/:id)
    ├── Construtoras · Corretores (legacy)
    ├── Calendario · Agenda
    ├── Settings · ApiDocs · Install
    ├── SuperAdmin
    └── NotFound · Index
```

### 2.4 `supabase/functions/`

| Função | Trigger | Responsabilidade |
| --- | --- | --- |
| `api/` | HTTP público (`/functions/v1/api/...`) com `Authorization: Bearer crm_xxx` | API REST pública de leads (validação via `api_keys.key_hash`) |
| `public-lead/` | HTTP público | Recebe leads de formulários do site sem auth (anti-spam por origem) |
| `webhook/` | HTTP | Receiver opcional (entrada) |
| `dispatch-webhook-outbox/` | pg_cron (a cada minuto) | Lê `webhook_outbox` pendente, dispara para `webhook_endpoints` inscritos no evento, grava em `webhook_logs` |
| `dispatch-appointment-reminders/` | pg_cron | Envia lembretes 24h/2h antes de `lead_appointments` (flags `reminder_*_sent`) |
| `import-leads-background/` | Chamada do client após upload em `lead-imports/` bucket | Processa CSV grande em background, atualiza `lead_import_batches`, RPC `bulk_upsert_leads_import` |
| `create-user/` · `update-user/` · `delete-user/` · `toggle-user-approval/` | HTTP autenticado | CRUD de usuários via service role + dispara `user.*` webhooks |
| `backup-tenant/` · `restore-tenant/` · `delete-tenant/` | HTTP (super admin) | Dump JSON em bucket `tenant-backups`, restore e exclusão lógica |
| `redistribuir-leads/` | pg_cron diário | Devolve leads parados há X dias para a roleta de distribuição |
| `test-webhook/` | HTTP autenticado | Envia payload de teste para `webhook_endpoints` (botão Settings) |
| `og-meta/` | HTTP público (proxy SSR) | Renderiza HTML com OG tags para preview de `/imovel/:id` em redes sociais |
| `_shared/dispatch-webhook.ts` | Lib | Helper compartilhado de envio + HMAC `secret` |

### 2.5 Buckets de Storage
| Bucket | Público | Uso |
| --- | --- | --- |
| `property-media` | sim | Fotos/vídeos de imóveis |
| `avatars` | sim | Foto de perfil de usuários |
| `formulario-docs` | sim | Documentos da esteira de crédito |
| `tenant-backups` | **não** | JSONs de backup gerados por `backup-tenant` |
| `lead-imports` | **não** | Payloads JSON para `import-leads-background` |

---

## 3. Funcionalidades

### 3.1 Auth & Tenants
- **Login** (email/senha + Google), **cadastro**, **reset por email**, **forçar troca de senha** (`profiles.must_change_password`).
- Após login: se sem tenant → `/create-tenant`; se múltiplos → `/select-tenant`; se único → entra direto. Super admin → `/super-admin`.
- **Platform access invisível:** super admin pode entrar em qualquer tenant via `setPlatformTenant` (chave `dominium_platform_access` em sessionStorage), sem aparecer em `tenant_members`.
- **Tenant inativo** → `/awaiting-approval`.
- Arquivos: `pages/Auth.tsx`, `pages/SelectTenant.tsx`, `pages/CreateTenant.tsx`, `contexts/AuthContext.tsx`, `contexts/TenantContext.tsx`.

### 3.2 Dashboard
- KPIs: novos leads (24h), ativos, ganhos, perdidos, VGV total.
- Gráficos: leads por mês, distribuição por etapa, ranking VGV por corretor.
- Filtros: corretor, source, status, stage, período, tipo de imóvel.
- RPCs principais: `get_dashboard_stats`, `get_stage_distribution`, `get_leads_by_month`, `get_vgv_ranking`, `get_vgv_leads`.
- Arquivo: `pages/Dashboard.tsx`, `components/dashboard/VGVDetailDialog.tsx`.

### 3.3 Leads
- **Lista** (`pages/Leads.tsx`): filtros (status, source, stage, corretor, tag, período), paginação, ações em massa.
- **Detalhe** (`pages/LeadDetail.tsx`): dados, conversas (WhatsApp), atividades (`activity_log`), ações (`lead_actions`), agendamentos (`lead_appointments`), tags, formulário vinculado.
- **Criação** (`pages/LeadNew.tsx` + `LeadFormDialog`): valida telefone único por tenant (índice em `phone_normalized`).
- **Exclusão**: cascade em `lead_actions`, `lead_appointments`, `lead_tag_assignments`, `activity_log`, `conversations`, `formularios`. UI alerta antes.
- **Privacidade do Corretor:** policies só retornam leads onde `assigned_to = auth.uid()` OR `assigned_to IS NULL`.
- **Exportação CSV** (`LeadExport.tsx`) — todos filtros aplicados.

### 3.4 Importação de Leads (multi-funil)
1. Usuário escolhe `Funil de destino` (obrigatório).
2. Baixa template CSV com colunas: `name, phone, email, source, property_type, price_range, interest, status, assigned_to, etapa`.
3. CSV é enviado para bucket `lead-imports/<tenant>/<batch>.json`.
4. Frontend cria `lead_import_batches` e chama `import-leads-background`.
5. Função processa em batches, resolve `stage_id` matching nome (`etapa`) dentro do pipeline selecionado (fallback: primeira etapa). Chama RPC `bulk_upsert_leads_import`.
6. UI mostra progresso em tempo real (`LeadImportTracker`), permite pausar/cancelar via `pause_requested` / `cancel_requested`.
7. Histórico em `LeadImportHistory` permite excluir batch inteiro.
- Arquivos: `components/leads/LeadImport.tsx`, `LeadImportTracker.tsx`, `LeadImportHistory.tsx`, `lib/csvUtils.ts`, `supabase/functions/import-leads-background/index.ts`.

### 3.5 Funil CRM (multi-pipeline)
- Kanban DnD via `@dnd-kit` com sensores touch para mobile.
- Múltiplos pipelines por tenant (`pipelines` + `pipeline_stages`); pipeline `is_main` é o default.
- Coluna especial `UnmappedLeadsColumn` ("Sem Etapa") para leads sem `stage_id`.
- Mudança de etapa: UPDATE em `leads.stage_id` + trigger `enqueue_lead_stage_change` grava `webhook_outbox`.
- Etapas com `is_won=true` ou `is_lost=true` mudam `leads.status` e disparam `lead.won` / `lead.lost`.
- Arquivos: `pages/Funil.tsx`, `components/funil/*`, `hooks/usePipelines.ts`, `useFunnelStages.ts`.

### 3.6 Formulários (esteira de crédito / kanban de documentação)
- Cada formulário (`formularios`) representa o processo de aprovação para 1 lead em 1 empreendimento.
- Kanban por `formulario_etapas` (configuráveis por tenant). Coluna "Sem Etapa" para registros sem mapeamento.
- Upload de docs por formulário em `formulario_documentos` (bucket `formulario-docs`).
- Navegação cruzada lead ↔ formulário (botão no LeadDetail).
- Arquivos: `pages/Formularios.tsx`, `components/formularios/*`.

### 3.7 Imóveis (Empreendimentos)
- CRUD em `empreendimentos` com mídia (fotos/vídeos), endereço, geolocalização, agente responsável, construtora.
- **Página pública** `/imovel/:id` (`PropertyPublic.tsx`) — disponível sem auth se `status='disponivel'`.
- SSR de OG via edge function `og-meta` para redes sociais.
- RPC `get_public_agent_info` expõe dados mínimos do corretor responsável (id, nome, avatar, telefone).
- Arquivos: `pages/Imoveis.tsx`, `pages/PropertyPublic.tsx`, `components/imoveis/*`, `supabase/functions/og-meta/`.

### 3.8 Construtoras
- CRUD simples em `construtoras` com tipo, responsável, contato.
- Vinculadas a `empreendimentos.construtora_id`.

### 3.9 Calendário & Agenda
- `pages/Calendario.tsx` — visão mensal/semanal/diária de `lead_actions` (ações agendadas).
- `pages/Agenda.tsx` — lista de `lead_appointments` (compromissos formais).
- Tipos de ação configuráveis em `lead_action_types` (Settings → ActionTypesSettings).
- Lembretes via cron (`dispatch-appointment-reminders`).

### 3.10 Tags
- `lead_tags` (definição) + `lead_tag_assignments` (N-N com leads).
- UI: `LeadTagBadges`, `LeadTagsPicker`.

### 3.11 Configurações (Settings — 14 abas)
ProfileSettings, CompanySettings, UsersSettings (+ UserBulkImportDialog), PipelinesSettings, TagsSettings, ActionTypesSettings, RedistribuicaoSettings (regras + cron), MetasSettings (`corretor_metas`), NotificationSettings, ApiIntegrationSettings (`api_keys`), WebhookSettings (`webhook_endpoints` com seleção de eventos), AppearanceSettings (`config_tema`), InstallAppSettings (PWA), UpdateSettings.

### 3.12 Webhooks
- **Saída:** trigger no Postgres grava em `webhook_outbox` → cron `dispatch-webhook-outbox` envia para todos os `webhook_endpoints` ativos cujo array `events` inclui o evento → registra resultado em `webhook_logs`.
- Eventos disponíveis: `lead.created`, `lead.updated`, `lead.stage_changed`, `lead.assigned`, `lead.won`, `lead.lost`, `user.created`, `user.updated`, `user.approved`, `user.deleted`.
- **⚠ Pegadinha conhecida:** se nenhum endpoint estiver inscrito no evento, o outbox marca `no_subscribers` e descarta. Verificar `webhook_endpoints.events` ao integrar com n8n.

### 3.13 API Pública
- Documentada em `pages/ApiDocs.tsx`.
- Auth via header `Authorization: Bearer crm_<32hex>` (chave criada em ApiIntegrationSettings, armazenada como `key_hash` SHA-256).
- Endpoints (em `functions/api/index.ts`): GET/POST/PUT `/leads`, listagem com filtros, criação que dispara o mesmo fluxo de webhooks.

### 3.14 Super Admin
- `pages/SuperAdmin.tsx` — lista todos os tenants, ativa/desativa, backup/restore/delete, entra em modo suporte.

### 3.15 PWA
- `vite-plugin-pwa` + `public/manifest.json` + `InstallBanner.tsx` + página `/install`.

---

## 4. Banco de Dados

### 4.1 Tabelas (31 — colunas e tipos)

> Todas as tabelas (exceto `config_tema`, `plans`) têm `tenant_id uuid` para isolamento. Todas têm `id uuid pk` e quase todas `created_at`/`updated_at`.

| Tabela | Colunas principais |
| --- | --- |
| `tenants` | name, slug, logo_url, cnpj, phone, email, website, address, city, state, plan, is_active, max_users |
| `tenant_members` | tenant_id, user_id, role (admin/gerente/corretor/correspondente), is_active |
| `plans` | name, slug, price_monthly, price_yearly, max_users, max_leads, max_properties, max_funnels, features(jsonb), is_active |
| `profiles` | id (=auth.users.id), full_name, email, role, avatar_url, phone, is_approved, approved_at, approved_by, must_change_password |
| `user_roles` | user_id, role (enum app_role) — usado por `has_role()` (anti-recursão) |
| `user_permissions` | user_id, permission(text) — granular além do role |
| `user_notification_settings` | flags email_*, push_* |
| `company_settings` | name, cnpj, phone, email, website, logo_url, address, city, state (1 por tenant) |
| `config_tema` | id=user_id, theme — preferência de tema |
| `config_whatsapp` | base_url, api_key, webhook_url, is_active |
| `pipelines` | name, sort_order, is_main |
| `pipeline_stages` | pipeline_id, name, color, sort_order, is_won, is_lost |
| `funil_etapas` | name, slug, color, order_index — **legacy** (CRM antigo single-pipeline) |
| `leads` | name, phone, phone_normalized, email, interest, property_type, price_range, source, **stage** (texto legado), **stage_id** (FK pipeline_stages), **pipeline_id**, assigned_to, status (active/won/lost), deal_value, closed_at, property_id, import_batch_id, last_interaction |
| `lead_tags` | name, color |
| `lead_tag_assignments` | lead_id, tag_id |
| `lead_action_types` | name, icon, color, order_index, is_active |
| `lead_actions` | lead_id, action_type_id, title, description, scheduled_at, duration_minutes, status, completed_at, assigned_to, created_by |
| `lead_appointments` | lead_id, scheduled_at, title, location, notes, status, reminder_24h_sent, reminder_2h_sent, created_by |
| `lead_import_batches` | file_name, total_rows, processed_count, success_count, duplicates_count, invalid_count, errors_count, updated_count, status, pause_requested, cancel_requested, resume_cursor |
| `activity_log` | lead_id, user_id, action, description |
| `conversations` | lead_id, message, sender_type, sent_by, media_url, media_type, is_read, whatsapp_message_id |
| `empreendimentos` | name, title, type, description, status, price, price_range, area, bedrooms, bathrooms, parking_spaces, construction_year, condo_fee, iptu, address, city, state, neighborhood, postal_code, latitude, longitude, photos[], media_urls[], responsible_agent, construction_company, construtora_id |
| `construtoras` | nome, cnpj, telefone, email, website, endereco, cidade, estado, bairro, logo_url, observacoes, responsavel_nome, responsavel_telefone, tipo |
| `formularios` | lead_id, empreendimento_id, lead_name, lead_phone, lead_email, lead_property_type, lead_price_range, lead_interest, empreendimento_nome, corretor_id, status, notes, pis, unidade, bloco, avaliacao, created_by |
| `formulario_etapas` | name, slug, color, order_index |
| `formulario_documentos` | formulario_id, file_name, file_url, file_type, file_size, uploaded_by |
| `corretor_metas` | user_id, meta_semanal, meta_mensal, meta_anual |
| `api_keys` | name, key_hash, key_preview, permissions[], is_active, last_used_at, created_by |
| `webhook_endpoints` | name, url, secret, is_active, **events[]**, headers(jsonb), last_triggered_at, created_by |
| `webhook_outbox` | event, payload(jsonb), attempts, last_error, dispatched_at, next_attempt_at |
| `webhook_logs` | api_key_id, event_type, payload(jsonb), status, error_message, response_data(jsonb) |

### 4.2 Relacionamentos (principais FKs)

```
auth.users 1───1 profiles
                  │
                  └──< tenant_members >── tenants
                              │
                              ├──< pipelines >── pipeline_stages
                              ├──< leads ──> pipeline_stages
                              │       │
                              │       ├──< lead_actions ──> lead_action_types
                              │       ├──< lead_appointments
                              │       ├──< lead_tag_assignments >── lead_tags
                              │       ├──< activity_log
                              │       ├──< conversations
                              │       └──< formularios ──> empreendimentos
                              │                   └──< formulario_documentos
                              │
                              ├──< empreendimentos ──> construtoras
                              ├──< company_settings (1:1)
                              ├──< config_whatsapp (1:1)
                              ├──< api_keys
                              ├──< webhook_endpoints
                              ├──< webhook_outbox  ──(dispatch)──> webhook_logs
                              ├──< lead_import_batches ──< leads.import_batch_id
                              ├──< corretor_metas
                              └──< lead_tags / lead_action_types / formulario_etapas / funil_etapas / pipelines
```

### 4.3 Funções (security definer) — todas com `set search_path=public`

| Função | Retorno | Uso |
| --- | --- | --- |
| `is_platform_admin(_user_id)` | bool | Allowlist por email |
| `has_role(_user_id,_role)` | bool | Checa `user_roles` |
| `has_permission(_user_id,_permission)` | bool | Checa `user_permissions` |
| `is_admin_or_manager(_user_id)` | bool | role admin/gerente |
| `is_correspondente(_user_id)` | bool | role correspondente |
| `is_tenant_admin(_user_id,_tenant_id)` | bool | RLS por tenant |
| `is_tenant_admin_or_manager(_user_id,_tenant_id)` | bool | RLS por tenant |
| `user_belongs_to_tenant(_user_id,_tenant_id)` | bool | RLS |
| `user_tenant_role(_user_id,_tenant_id)` | text | role no tenant |
| `get_user_tenant_ids(_user_id)` | uuid[] | array de tenants ativos |
| `handle_new_user()` | trigger | Após insert em `auth.users`, cria `profiles` com role corretor |
| `normalize_phone(text)` | text | Remove não-dígitos |
| `normalize_lead_phone()` | trigger | Mantém `phone_normalized` |
| `update_updated_at_column()` | trigger | Toca `updated_at` |
| `get_dashboard_stats(...)` | table | KPIs do dashboard |
| `get_stage_distribution(...)` | table | Por etapa |
| `get_leads_by_month(...)` | table | Série temporal |
| `get_vgv_ranking(...)` | table | Ranking por corretor |
| `get_vgv_leads(...)` | table | Drilldown VGV |
| `get_public_agent_info(_agent_id)` | table | Página pública /imovel |
| `get_legacy_import_groups(p_tenant)` | table | Agrupa imports antigos |
| `delete_legacy_import_day(...)` | bigint | Limpa um dia legado |
| `bulk_upsert_leads_import(p_tenant,p_batch,p_rows jsonb)` | (inserted,updated) | Coração do import |
| `enqueue_lead_created/updated/stage_change/assigned/won_lost` | trigger | Grava `webhook_outbox` |
| `enqueue_user_updated()` | trigger | idem para profiles |

### 4.4 Índices/constraints críticos
- `leads (tenant_id, phone_normalized)` UNIQUE → garante telefone único **por tenant** (e habilita ON CONFLICT no upsert do import).
- Triggers de webhook em `leads` (AFTER INSERT/UPDATE) e em `profiles`.

---

## 5. Autenticação e Permissões

### 5.1 Fluxo de login
1. `Auth.tsx` → `supabase.auth.signInWithPassword` ou `signInWithOAuth({provider:'google'})`.
2. `AuthContext.onAuthStateChange` atualiza `user/session`.
3. `useMustChangePassword` lê `profiles.must_change_password`; se true → `/force-password-change`.
4. `TenantContext.fetchTenants` busca `tenant_members` ativos com join em `tenants`.
5. `ProtectedRoute` decide o destino conforme nº de tenants, super admin, plataforma vs tenant.

### 5.2 Sistema de permissões
- **Roles globais** (legado): `profiles.role` — útil só para o trigger `handle_new_user`.
- **Roles por tenant:** `tenant_members.role` (enum `app_role`: admin/gerente/corretor/correspondente).
- **Permissions granulares:** `user_permissions` (string) + RPC `has_permission`.
- **Mapa código (`usePermissions.ts`):**
  ```
  admin:           todas
  gerente:         dashboard, leads, funil, imoveis, construtoras, formularios, calendario, delete_leads, corretores
  corretor:        dashboard, leads, funil, imoveis, formularios, calendario
  correspondente:  dashboard, formularios, calendario
  ```
- **Platform Admin:** `isSuperAdmin && isPlatformAccess` → tratado como admin universal sem aparecer no tenant.

### 5.3 Proteções implementadas
- RLS habilitado em todas as 31 tabelas.
- GRANTs explícitos para `authenticated` e `service_role` (e `anon` apenas em `empreendimentos` para `/imovel/:id`).
- Funções SECURITY DEFINER quebram recursão RLS (ex.: `has_role`, `user_belongs_to_tenant`).
- Allowlist de super admin **dentro do banco** (não dá para escalar via cliente).
- `must_change_password` força redirecionamento.
- API pública valida `key_hash` (SHA-256), nunca expõe o valor cru após criação.
- Webhooks assinam payload com `secret` (HMAC) em `_shared/dispatch-webhook.ts`.

---

## 6. Fluxos do Sistema

### 6.1 Cadastro
```
Auth.tsx → supabase.auth.signUp(email, password, {full_name})
        → handle_new_user() trigger cria profiles (role='corretor', is_approved=true)
        → user precisa ir para /create-tenant (cria tenant + tenant_members admin)
```

### 6.2 Login
Ver 5.1.

### 6.3 Recuperação de senha
```
Auth.tsx (Esqueci) → resetPassword(email) → email com link /reset-password
ResetPassword.tsx → updateUser({password})
```

### 6.4 Criação de lead (manual)
```
LeadFormDialog → INSERT leads
  → trigger normalize_lead_phone (preenche phone_normalized)
  → trigger enqueue_lead_created (webhook_outbox)
```

### 6.5 Edição
- `UPDATE leads` dispara `enqueue_lead_updated`, `enqueue_lead_stage_change`, `enqueue_lead_assigned`, `enqueue_lead_won_lost` conforme campos.

### 6.6 Exclusão
- DELETE em `leads` faz cascade nas tabelas filhas. UI confirma com aviso de quantos registros serão removidos.

### 6.7 Importação
Ver 3.4.

### 6.8 Notificações (lembretes)
- `dispatch-appointment-reminders` roda no cron, marca `reminder_24h_sent`/`reminder_2h_sent` para não duplicar.

### 6.9 Webhooks
```
[trigger DB] → webhook_outbox (next_attempt_at=now())
         ↓ (pg_cron a cada 1min)
[dispatch-webhook-outbox] → fetch webhook_endpoints WHERE event = ANY(events)
                          → POST com HMAC do secret
                          → grava webhook_logs
                          → outbox.dispatched_at = now() ou incrementa attempts/last_error
```

### 6.10 Redistribuição de leads
- `redistribuir-leads` (cron diário) lê regras (configuradas em `RedistribuicaoSettings`), encontra leads `active` sem `last_interaction` há X dias e zera `assigned_to` (volta para roleta) ou redistribui.

---

## 7. APIs e Integrações

### 7.1 Edge Functions — método/payload/resposta

| Função | Método | Auth | Payload | Resposta |
| --- | --- | --- | --- | --- |
| `api` | GET/POST/PUT | `Bearer crm_xxx` | leads JSON | `{data, error}` |
| `public-lead` | POST | — | `{name, phone, email, source, ...}` | `{ok:true, id}` |
| `webhook` | POST | header custom | qualquer | `{ok}` |
| `dispatch-webhook-outbox` | POST/cron | service role | — | `{processed, sent, failed}` |
| `dispatch-appointment-reminders` | POST/cron | service role | — | `{sent}` |
| `import-leads-background` | POST | usuário | `{batch_id, tenant_id, pipeline_id}` | `{started:true}` (assíncrono) |
| `create-user` | POST | admin | `{email, full_name, role, send_invite}` | `{user_id}` |
| `update-user` | POST | admin | `{user_id, ...fields}` | `{ok}` |
| `delete-user` | POST | admin | `{user_id}` | `{ok}` |
| `toggle-user-approval` | POST | admin | `{user_id, approve:bool}` | `{ok}` |
| `backup-tenant` | POST | super admin | `{tenant_id}` | `{url}` (signed URL bucket) |
| `restore-tenant` | POST | super admin | `{backup_url}` | `{ok}` |
| `delete-tenant` | POST | super admin | `{tenant_id, hard:bool}` | `{ok}` |
| `redistribuir-leads` | POST/cron | service role | `{tenant_id?}` | `{processed}` |
| `test-webhook` | POST | admin | `{endpoint_id, event}` | `{status, response}` |
| `og-meta` | GET | — | `?id=<empreendimento>` | HTML SSR com OG tags |

### 7.2 Secrets utilizados (já configurados na plataforma)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY(S)`, `SUPABASE_JWKS`, `SUPABASE_DB_URL`, `LOVABLE_API_KEY`.
- WhatsApp **não** usa secret global — credenciais ficam por tenant em `config_whatsapp`.

### 7.3 Variáveis de ambiente do frontend (`.env`)
```
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
VITE_SUPABASE_PROJECT_ID
```
> **Não editar manualmente** — gerado pela plataforma.

---

## 8. Componentes da Interface

### 8.1 Componentes de domínio (props essenciais)

| Componente | Props | Responsabilidade |
| --- | --- | --- |
| `Layout` | `{children}` | Sidebar + topbar + mobile bottom-nav, tenant switcher |
| `funil/LeadCard` | `{lead, onClick}` | Card draggável (DnD) |
| `funil/StageColumn` | `{stage, leads, onDrop}` | Coluna kanban |
| `funil/StageEditor` | `{pipelineId}` | CRUD de etapas |
| `funil/UnmappedLeadsColumn` | `{leads}` | Coluna "Sem Etapa" |
| `formularios/FormularioStageColumn` | `{stage, formularios}` | Kanban docs |
| `formularios/FormularioCard` / `DraggableFormularioCard` | `{formulario}` | Card de doc |
| `formularios/FormularioDialog` | `{open, formularioId}` | Edição |
| `formularios/DocumentList` / `DocumentUpload` | `{formularioId}` | Anexos |
| `formularios/CreateFormularioDialog` | `{open, leadId?}` | Novo formulário |
| `leads/LeadFormDialog` | `{open, lead?}` | CRUD lead |
| `leads/LeadFilters` | `{value, onChange}` | Filtros lista |
| `leads/LeadImport` | — | Modal de import (pipeline selector + upload + tracker) |
| `leads/LeadImportTracker` | `{batchId}` | Progresso realtime |
| `leads/LeadImportHistory` | — | Histórico/exclusão de batches |
| `leads/LeadExport` | `{filters}` | Exporta CSV |
| `leads/LeadTagBadges` / `LeadTagsPicker` | `{leadId}` | Tags |
| `imoveis/PropertyCard` / `PropertyForm` | `{property}` | CRUD imóveis |
| `construtoras/ConstrutorCard` / `Form` | `{construtora}` | CRUD construtoras |
| `appointments/AppointmentDialog` / `LeadAppointmentsSection` | `{leadId}` | Agendamentos |
| `leadActions/LeadActionDialog` / `Section` | `{leadId}` | Tarefas |
| `dashboard/VGVDetailDialog` | `{userId, period}` | Drilldown VGV |
| `pwa/InstallBanner` | — | Banner instalar PWA |
| `settings/*` | — | 14 painéis (ver 3.11) |

### 8.2 Primitives `ui/`
Todos shadcn padrão: button, dialog, drawer, sheet, popover, select, table, tabs, toast, sonner, sidebar, calendar, command, etc. **Sem alterações relevantes** — usar como vêm.

---

## 9. Segurança

- **RLS** em 100% das tabelas. Policies usam helpers SECURITY DEFINER para evitar recursão.
- **Isolamento por `tenant_id`** obrigatório em toda query (verificado nas policies).
- **Privacidade de corretor:** policies de `leads` retornam apenas `assigned_to = auth.uid()` OR `assigned_to IS NULL` para role corretor.
- **GRANTs explícitos** — sem default privileges na role `anon`.
- **Allowlist de platform admin** hardcoded em `is_platform_admin` (não escalável via cliente).
- **Hash de API keys** (SHA-256, valor cru só é mostrado uma vez).
- **HMAC de webhooks** com `secret` do endpoint.
- **Signed URLs** em `tenant-backups` e `lead-imports` (buckets privados).
- **Validação de telefone único** via unique index `(tenant_id, phone_normalized)`.
- **Sanitização HTML** em `og-meta` (escape de OG tags).
- **must_change_password** força troca em primeiro acesso (usuários criados por admin).
- **Tenant inativo** bloqueia acesso (`/awaiting-approval`).

---

## 10. Melhorias Identificadas

| # | Tipo | Problema | Sugestão |
| --- | --- | --- | --- |
| 1 | UX/Bug | WebhookSettings não deixa óbvio que sem inscrever o evento, o outbox descarta como `no_subscribers` (causou ticket recente). | Banner alertando quando `events=[]`; checkbox "all events"; validação no save. |
| 2 | Schema | Coexistência de `funil_etapas` (legacy) + `pipelines`/`pipeline_stages` (novo) + `leads.stage` (string) ao lado de `stage_id`. | Plano de migração: zerar `funil_etapas`, dropar coluna `stage` quando todos os leads tiverem `stage_id`. |
| 3 | Observabilidade | `webhook_outbox` não tem UI de retry/erro. | Tela em Settings para reprocessar pendentes. |
| 4 | Código | `LeadImport.tsx` está grande (>500 linhas). | Extrair hooks: `useLeadImportUpload`, `useLeadImportProgress`. |
| 5 | Tests | Sem nenhum teste automatizado. | Vitest + RTL para componentes críticos; pgTAP/SQL tests para policies. |
| 6 | Performance | Algumas queries de lista carregam todos leads (`fetchAll`) para filtrar no client. | Paginação real + filtros server-side em mais telas. |
| 7 | Acessibilidade | Falta foco visível em alguns cards do kanban. | Adicionar `focus-visible:ring`. |
| 8 | i18n | Strings em PT-BR hardcoded. | Caso planeje expansão, introduzir `i18next`. |
| 9 | Cron | Sem dead-letter para webhooks que falham > N tentativas. | Adicionar campo `failed_at` e UI de DLQ. |
| 10 | Plan limits | `usePlanLimits` checa, mas não bloqueia em todos os pontos de criação. | Centralizar em wrapper de mutation. |

---

## 11. Guia para Novo Desenvolvedor

### 11.1 Setup local
```bash
git clone <repo>
cd <repo>
npm install            # ou bun install
cp .env.example .env   # já vem pronto na Lovable
npm run dev
```

### 11.2 Para mexer no banco
- **Nunca** edite `src/integrations/supabase/{client,types}.ts` nem `.env` nem `supabase/config.toml`.
- Toda mudança de schema = nova migration em `supabase/migrations/`.
- Sempre que criar tabela em `public`: `CREATE TABLE` → `GRANT` → `ENABLE RLS` → `CREATE POLICY`.

### 11.3 Convenções obrigatórias
- **Multi-tenancy:** toda nova tabela precisa de `tenant_id uuid not null` + policies usando `user_belongs_to_tenant`.
- **Roles em tabela separada:** nunca colocar role em `profiles` ou tabela de negócio.
- **Design tokens:** sempre semânticos via `index.css` (HSL). Nunca usar `text-white`, `bg-black`, classes hex. Fonte: **Sora** (headings) + Inter (body). bg `hsl(220 14% 91%)`, radius 12px, grid 12 colunas.
- **Mobile nav:** máx 3 itens + "Mais".
- **Privacy:** corretor só vê seus leads (ou sem dono).

### 11.4 Como adicionar um módulo novo (ex.: "Contratos")
1. Migration: criar `contratos` com `tenant_id` + GRANTs + RLS (model `leads`).
2. Hook: `src/hooks/useContratos.ts` (TanStack Query + supabase client).
3. Página: `src/pages/Contratos.tsx`.
4. Route + permissão: adicionar em `App.tsx` e em `usePermissions`.
5. Sidebar: adicionar em `Layout.tsx`.
6. (Opcional) Webhook: trigger + entrada de evento + UI em WebhookSettings.

### 11.5 Cron jobs ativos (pg_cron no Supabase)
- `dispatch-webhook-outbox` — a cada minuto.
- `dispatch-appointment-reminders` — a cada 15 min (verificar config no banco).
- `redistribuir-leads` — diário 06:00 BRT.

### 11.6 Memórias de projeto (regras imutáveis)
Vê seção "Memory" na ferramenta. Destaques:
- Módulo "Corretores" **foi removido** intencionalmente. Não recriar.
- Telefone único por tenant em leads.
- Realtors só veem seus leads / sem dono.

---

## 12. Mapa Geral do Sistema

```
┌────────────────────────────────────────────────────────────────────────┐
│                            FRONTEND (Vite SPA)                         │
│  React 18 · TS · Tailwind · shadcn-ui · React Router · TanStack Query  │
│                                                                        │
│  Providers: Theme → Auth → Tenant → QueryClient → Tooltip              │
│                                                                        │
│  Pages   ──→  Hooks  ──→  supabase-js  ──→  PostgREST / Auth / Storage │
│  Components (kanban DnD, dialogs, settings)                            │
└──────────────────────────────┬─────────────────────────────────────────┘
                               │ HTTPS + JWT
                               ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      LOVABLE CLOUD (Supabase)                          │
│                                                                        │
│  ┌──────────────┐   ┌──────────────────┐   ┌──────────────────────┐    │
│  │   Auth       │   │   Postgres 15    │   │   Storage Buckets    │    │
│  │ email+OAuth  │──▶│  31 tables + RLS │◀──│  property-media,     │    │
│  │ Google       │   │  + funcs SECDEF  │   │  avatars,            │    │
│  └──────────────┘   │  + triggers      │   │  formulario-docs,    │    │
│                     │  + pg_cron       │   │  tenant-backups,     │    │
│                     └──┬───────────────┘   │  lead-imports        │    │
│                        │                   └──────────────────────┘    │
│                        │ outbox/triggers                               │
│                        ▼                                               │
│  ┌────────────────────────── Edge Functions (Deno) ──────────────────┐ │
│  │ api · public-lead · webhook · og-meta                             │ │
│  │ dispatch-webhook-outbox · dispatch-appointment-reminders          │ │
│  │ import-leads-background · redistribuir-leads                      │ │
│  │ create/update/delete-user · toggle-user-approval                  │ │
│  │ backup/restore/delete-tenant · test-webhook                       │ │
│  └────┬──────────────────────────────────────────────────────────────┘ │
└───────┼────────────────────────────────────────────────────────────────┘
        │ HTTPS (HMAC)
        ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   INTEGRAÇÕES EXTERNAS                                 │
│  n8n (consumidor de webhooks) · WhatsApp (config por tenant)           │
│  Sites das imobiliárias (POST /public-lead) · Redes sociais (og-meta)  │
└────────────────────────────────────────────────────────────────────────┘
```

### 12.1 Dependências entre módulos

| Módulo | Depende de | É consumido por |
| --- | --- | --- |
| Auth | Supabase Auth | Tudo |
| Tenants | Auth, profiles, tenant_members | Tudo |
| Permissions | Tenants, user_roles, user_permissions | Layout, ProtectedRoute, Pages |
| Pipelines | Tenants | Funil, Leads (stage_id), Webhooks |
| Leads | Pipelines, Profiles, Tags, ActionTypes | Funil, Dashboard, Formularios, Webhooks, API, Import |
| Formularios | Leads, Empreendimentos, formulario_etapas | Esteira (kanban) |
| Empreendimentos | Construtoras, Profiles | Imoveis, PropertyPublic, og-meta |
| Webhooks | Outbox (triggers de Leads/Profiles) | n8n externo |
| API pública | api_keys | Integrações externas |
| Cron jobs | Outbox, lead_appointments, leads | Webhooks externos, notificações |
| Super Admin | is_platform_admin | backup/restore/delete-tenant, suporte invisível |

### 12.2 Fluxos principais (TL;DR)

1. **Captação:** site → `public-lead` → `leads` → trigger `lead.created` → outbox → n8n.
2. **Atendimento:** corretor abre LeadDetail → conversa (WhatsApp) → cria action/appointment → muda etapa no Funil (DnD) → `lead.stage_changed` → n8n.
3. **Documentação:** lead avança → CreateFormularioDialog → kanban de Formulários → upload de docs → aprovação.
4. **Fechamento:** etapa marcada `is_won=true` → `leads.status='won'` → `lead.won` webhook → entra no Dashboard VGV.
5. **Operações batch:** Import CSV → bucket → background function → outbox dispara `lead.created` em massa.

---

**Fim do documento.** Para dúvidas: consulte `mem://index.md` para regras vivas do projeto, e `supabase/migrations/` para o histórico completo de schema.
