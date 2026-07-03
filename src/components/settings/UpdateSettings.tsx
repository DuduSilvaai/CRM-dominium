import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { RefreshCw, CheckCircle2, Sparkles, Wrench } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

const APP_VERSION = "2.6.0";

interface ChangelogEntry {
  version: string;
  date: string;
  type: "major" | "minor" | "patch";
  changes: string[];
}

const changelog: ChangelogEntry[] = [
  {
    version: "2.6.0",
    date: "2026-06-12",
    type: "minor",
    changes: [
      "Tela de Configurações reorganizada com navegação lateral por categorias (Conta, Empresa, CRM, Automações & Integrações, Sistema)",
      "No mobile, a navegação de Configurações virou um dropdown agrupado para facilitar o acesso",
      "Cabeçalho com ícone e descrição de cada seção para orientação visual",
      "Webhooks, Automações, Integrações e WhatsApp agora ficam reunidos no grupo Automações & Integrações",
    ],
  },
  {
    version: "2.5.0",
    date: "2026-06-11",
    type: "minor",
    changes: [
      "Novo módulo de Automações: sequências de follow-up por etapa do funil com múltiplos passos e delays configuráveis",
      "Gatilho automático ao mover lead de etapa cancela sequência anterior e inicia a nova",
      "Regras de resposta do lead: cancelar automação, mover de etapa ou continuar a sequência",
      "Conexões WhatsApp por corretor via Evolution API e Z-API com QR Code em tempo real",
      "Chat estilo WhatsApp Web integrado ao CRM (3 colunas: conversas, mensagens, dados do lead)",
      "Mensagens em tempo real via Realtime e histórico por conversa",
      "Botão do WhatsApp no card do lead agora abre o chat interno do CRM",
      "Admin/Gerente acompanham todos os chats; corretor vê apenas os próprios",
      "Redistribuição com cadência personalizada (X leads a cada Y minutos) e janela horária",
      "Webhook lead.assigned disparado a cada atribuição na redistribuição",
    ],
  },
  {
    version: "2.4.0",
    date: "2026-06-08",
    type: "minor",
    changes: [
      "Múltiplos funis por empresa (pipelines) com etapas independentes",
      "Gestão de etapas de funil pelo usuário em Configurações",
      "Seleção de funil no CRM com filtro por pipeline e etapa",
      "Sistema de tags de lead com atribuição visual em massa",
      "Agendamento de visitas nos leads com calendário de compromissos",
      "Lembretes automáticos de visita (24h e 2h antes) via webhook",
      "API REST: listar funis e mover leads entre pipelines",
      "Webhook aprimorado: eventos de mudança de etapa e agendamento",
      "Campo Origem do lead padronizado (tráfego pago, WhatsApp, site, etc.)",
      "Tela de Atualizações com histórico completo de versões",
    ],
  },
  {
    version: "2.3.0",
    date: "2026-06-05",
    type: "minor",
    changes: [
      "Calendário de ações: nova tela com visualização Mês, Semana e Dia",
      "Agendamento de ações nos leads (visita, ligação, mensagem, e-mail, reunião, outros)",
      "Tipos de ação customizáveis por empresa em Configurações",
      "Filtros por corretor, tipo e status no calendário",
      "Botão Voltar ao app na página pública do imóvel",
      "Cards de imóveis clicáveis para abrir a página pública",
      "Tela de Atualizações reativada em Configurações",
    ],
  },
  {
    version: "2.2.0",
    date: "2026-03-15",
    type: "minor",
    changes: [
      "Formulários como funil kanban customizável",
      "Coluna 'Sem Etapa' como fallback nos kanbans",
      "Navegação cruzada de Lead para Documento",
      "Cascata de exclusão de leads com avisos na UI",
    ],
  },
  {
    version: "2.1.0",
    date: "2026-02-10",
    type: "minor",
    changes: [
      "Dashboard com foco em métricas de vendas e novo layout",
      "Mini-dashboard de formulários por etapa",
      "Importação de leads em background com tracker e histórico",
      "Tags de lead com pintor visual e atribuição em massa",
    ],
  },
  {
    version: "2.0.0",
    date: "2026-01-09",
    type: "major",
    changes: [
      "Multi-tenancy completo (cada empresa com dados isolados via RLS)",
      "Papéis por empresa: Admin, Gerente, Corretor, Correspondente",
      "Permissões granulares por módulo",
      "Funil de vendas com drag-and-drop aprimorado (desktop e mobile)",
      "Cards de lead com botões dedicados (editar e WhatsApp)",
      "Dashboard com filtros de período nos rankings",
      "Badges visuais de período no ranking VGV e Captações",
      "Acesso de suporte da plataforma com banner visível",
    ],
  },
  {
    version: "1.5.0",
    date: "2026-01-05",
    type: "minor",
    changes: [
      "Sistema de webhooks para integrações externas",
      "API REST documentada (chaves por empresa)",
      "Página pública de imóveis com meta tags Open Graph",
      "Importação e exportação de leads via CSV",
      "Redistribuição automática de leads entre corretores",
      "Metas por corretor (semanal, mensal, anual)",
    ],
  },
  {
    version: "1.2.0",
    date: "2025-12-20",
    type: "minor",
    changes: [
      "Dashboard com métricas e gráficos",
      "Ranking de corretores por VGV e captações",
      "Filtros avançados de leads",
      "Sistema de notificações configuráveis",
      "Configurações de empresa (logo, dados, endereço)",
    ],
  },
  {
    version: "1.0.0",
    date: "2025-12-01",
    type: "major",
    changes: [
      "Lançamento inicial do sistema",
      "Gestão de leads com funil visual",
      "Cadastro de imóveis (empreendimentos) e parceiros (construtoras)",
      "Sistema de autenticação com aprovação",
      "Suporte a PWA para instalação no celular",
      "Temas claro, escuro e automático",
      "Integração com WhatsApp",
    ],
  },
];

const getTypeBadge = (type: ChangelogEntry["type"]) => {
  switch (type) {
    case "major": return <Badge variant="destructive">Major</Badge>;
    case "minor": return <Badge className="bg-blue-500 hover:bg-blue-600">Minor</Badge>;
    case "patch": return <Badge variant="secondary">Patch</Badge>;
  }
};

const getTypeIcon = (type: ChangelogEntry["type"]) => {
  switch (type) {
    case "major": return <Sparkles className="h-4 w-4 text-destructive" />;
    case "minor": return <CheckCircle2 className="h-4 w-4 text-blue-500" />;
    case "patch": return <Wrench className="h-4 w-4 text-muted-foreground" />;
  }
};

export function UpdateSettings() {
  const latest = changelog[0];
  const formattedDate = format(new Date(latest.date), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><RefreshCw className="h-5 w-5" /> Versão do Aplicativo</CardTitle>
          <CardDescription>Informações sobre a versão atual e atualizações do sistema</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 bg-muted/50 rounded-lg">
            <div className="flex-1">
              <h3 className="text-lg font-semibold">Dominium</h3>
              <p className="text-3xl font-bold text-primary">v{APP_VERSION}</p>
              <p className="text-sm text-muted-foreground mt-1">Última atualização: {formattedDate}</p>
            </div>
            <Badge variant="outline" className="text-sm px-3 py-1 self-start sm:self-center">Versão Atual</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5" /> Histórico de Atualizações</CardTitle>
          <CardDescription>Veja todas as mudanças e melhorias realizadas no sistema</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {changelog.map((entry, index) => (
            <div key={entry.version}>
              <div className="flex items-start gap-3">
                <div className="mt-1">{getTypeIcon(entry.type)}</div>
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-lg">v{entry.version}</span>
                    {getTypeBadge(entry.type)}
                    <span className="text-sm text-muted-foreground">{format(new Date(entry.date), "dd/MM/yyyy")}</span>
                    {index === 0 && <Badge variant="outline" className="text-xs">Atual</Badge>}
                  </div>
                  <ul className="space-y-1 text-sm text-muted-foreground">
                    {entry.changes.map((change, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-primary mt-1.5">•</span>
                        <span>{change}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              {index < changelog.length - 1 && <Separator className="mt-4" />}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
