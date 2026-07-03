import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { usePermissions } from "@/hooks/usePermissions";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { ProfileSettings } from "@/components/settings/ProfileSettings";
import { CompanySettings } from "@/components/settings/CompanySettings";
import { UsersSettings } from "@/components/settings/UsersSettings";
import { ApiIntegrationSettings } from "@/components/settings/ApiIntegrationSettings";
import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { AppearanceSettings } from "@/components/settings/AppearanceSettings";
import { WebhookSettings } from "@/components/settings/WebhookSettings";
import { InstallAppSettings } from "@/components/settings/InstallAppSettings";
import { MetasSettings } from "@/components/settings/MetasSettings";
import { RedistribuicaoSettings } from "@/components/settings/RedistribuicaoSettings";
import { ActionTypesSettings } from "@/components/settings/ActionTypesSettings";
import { UpdateSettings } from "@/components/settings/UpdateSettings";
import { PipelinesSettings } from "@/components/settings/PipelinesSettings";
import { WhatsAppSettings } from "@/components/settings/WhatsAppSettings";
import { CamposPersonalizadosSettings } from "@/components/settings/CamposPersonalizadosSettings";

import Automacoes from "@/pages/Automacoes";
import {
  Settings, User, Building2, Users, Plug, Bell, Palette, Webhook, Download,
  Target, RotateCcw, Calendar, RefreshCw, GitBranch, Smartphone, Zap, ChevronRight, ListPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

type TabItem = {
  value: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
  render: () => JSX.Element;
};

type TabGroup = {
  id: string;
  label: string;
  items: TabItem[];
};

export default function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAdmin, hasPermission } = usePermissions();
  const { isInstalled } = usePWAInstall();

  const canManageUsers = isAdmin || hasPermission("usuarios");
  const canManageApi = isAdmin || hasPermission("api");

  const groups = useMemo<TabGroup[]>(() => {
    const g: TabGroup[] = [
      {
        id: "conta",
        label: "Conta",
        items: [
          { value: "profile", label: "Meu Perfil", icon: User, description: "Dados pessoais e segurança", render: () => <ProfileSettings /> },
          { value: "notifications", label: "Notificações", icon: Bell, description: "Alertas e lembretes", render: () => <NotificationSettings /> },
          { value: "appearance", label: "Aparência", icon: Palette, description: "Tema claro e escuro", render: () => <AppearanceSettings /> },
        ],
      },
      {
        id: "empresa",
        label: "Empresa",
        items: [
          { value: "company", label: "Empresa", icon: Building2, description: "Dados da sua empresa", render: () => <CompanySettings /> },
          ...(canManageUsers ? [{ value: "users", label: "Usuários", icon: Users, description: "Equipe e permissões", render: () => <UsersSettings /> }] : []),
          ...(isAdmin ? [{ value: "metas", label: "Metas", icon: Target, description: "Objetivos de vendas", render: () => <MetasSettings /> }] : []),
        ],
      },
    ];

    const crmItems: TabItem[] = [];
    if (isAdmin) {
      crmItems.push({ value: "pipelines", label: "Funis e Etapas", icon: GitBranch, description: "Pipelines de venda", render: () => <PipelinesSettings /> });
      crmItems.push({ value: "action-types", label: "Tipos de Ação", icon: Calendar, description: "Categorias de atividades", render: () => <ActionTypesSettings /> });
      crmItems.push({ value: "campos-personalizados", label: "Campos Personalizados", icon: ListPlus, description: "Campos extras dos leads", render: () => <CamposPersonalizadosSettings /> });
      crmItems.push({ value: "redistribuicao", label: "Redistribuição", icon: RotateCcw, description: "Regras de leads", render: () => <RedistribuicaoSettings /> });
    }
    if (crmItems.length) g.push({ id: "crm", label: "CRM", items: crmItems });

    const autoItems: TabItem[] = [];
    if (isAdmin) {
      autoItems.push({ value: "automacoes", label: "Automações", icon: Zap, description: "Sequências de follow-up", render: () => <Automacoes /> });
    }
    if (canManageApi) {
      autoItems.push({ value: "webhooks", label: "Webhooks", icon: Webhook, description: "Eventos de saída", render: () => <WebhookSettings /> });
      autoItems.push({ value: "api", label: "Integrações", icon: Plug, description: "API e chaves", render: () => <ApiIntegrationSettings /> });
    }
    autoItems.push({ value: "whatsapp", label: "WhatsApp", icon: Smartphone, description: "Conexão Evolution/Z-API", render: () => <WhatsAppSettings /> });
    g.push({ id: "automacoes", label: "Automações & Integrações", items: autoItems });

    const sistemaItems: TabItem[] = [
      { value: "updates", label: "Atualizações", icon: RefreshCw, description: "Novidades do sistema", render: () => <UpdateSettings /> },
    ];
    if (!isInstalled) {
      sistemaItems.push({ value: "install", label: "Instalar App", icon: Download, description: "Adicionar à tela inicial", render: () => <InstallAppSettings /> });
    }
    g.push({ id: "sistema", label: "Sistema", items: sistemaItems });

    return g;
  }, [isAdmin, canManageUsers, canManageApi, isInstalled]);

  const allItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const initialTab = searchParams.get("tab") || "profile";
  const [activeTab, setActiveTab] = useState<string>(
    allItems.find((i) => i.value === initialTab)?.value || allItems[0]?.value || "profile"
  );

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t && t !== activeTab && allItems.some((i) => i.value === t)) {
      setActiveTab(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSelect = (value: string) => {
    setActiveTab(value);
    const next = new URLSearchParams(searchParams);
    next.set("tab", value);
    setSearchParams(next, { replace: true });
  };

  const active = allItems.find((i) => i.value === activeTab) || allItems[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Settings className="h-8 w-8" />
          Configurações
        </h1>
        <p className="text-muted-foreground">
          Gerencie suas preferências e configurações do sistema
        </p>
      </div>

      {/* Mobile: select dropdown */}
      <div className="lg:hidden">
        <Select value={activeTab} onValueChange={handleSelect}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {groups.map((group) => (
              <div key={group.id}>
                <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  {group.label}
                </div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <SelectItem key={item.value} value={item.value}>
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </div>
                    </SelectItem>
                  );
                })}
              </div>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        {/* Sidebar */}
        <aside className="hidden lg:block">
          <Card className="p-2 sticky top-4">
            <nav className="space-y-4">
              {groups.map((group) => (
                <div key={group.id}>
                  <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = item.value === activeTab;
                      return (
                        <button
                          key={item.value}
                          onClick={() => handleSelect(item.value)}
                          className={cn(
                            "w-full flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors text-left",
                            isActive
                              ? "bg-primary text-primary-foreground font-medium"
                              : "hover:bg-muted text-foreground"
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="flex-1 truncate">{item.label}</span>
                          {isActive && <ChevronRight className="h-4 w-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </Card>
        </aside>

        {/* Content */}
        <div className="min-w-0">
          {active && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <active.icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold leading-tight">{active.label}</h2>
                  {active.description && (
                    <p className="text-sm text-muted-foreground">{active.description}</p>
                  )}
                </div>
              </div>
              <div>{active.render()}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
