import { ReactNode, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useTenant } from "@/contexts/TenantContext";
import { usePermissions, Permission } from "@/hooks/usePermissions";
import { useSuperAdmin } from "@/hooks/useSuperAdmin";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  LayoutDashboard,
  Users,
  LogOut,
  Moon,
  Sun,
  Monitor,
  Building2,
  Kanban,
  UserCircle,
  Factory,
  Settings,
  MoreHorizontal,
  FileText,
  Shield,
  ArrowLeft,
  Calendar,
  MessageCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
interface LayoutProps {
  children: ReactNode;
}

interface NavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  adminOnly?: boolean;
}

export function Layout({ children }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { signOut, user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { currentTenant, tenants, isPlatformAccess, clearPlatformAccess } = useTenant();
  const { hasPermission, isAdmin } = usePermissions();
  const { isSuperAdmin } = useSuperAdmin();

  const { data: profile } = useQuery({
    queryKey: ["my-profile"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("avatar_url, full_name")
        .eq("id", user?.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  const allNavItems: NavItem[] = [
    { path: "/dashboard", label: "Painel", icon: LayoutDashboard, permission: "dashboard" },
    { path: "/leads", label: "Contatos", icon: Users, permission: "leads" },
    { path: "/funil", label: "Pipeline", icon: Kanban, permission: "funil" },
    { path: "/chat", label: "Chat", icon: MessageCircle, permission: "chat" },
    { path: "/calendario", label: "Calendário", icon: Calendar, permission: "calendario" },
    { path: "/formularios", label: "Documentos", icon: FileText, permission: "formularios" },
    { path: "/imoveis", label: "Empreendimentos", icon: Building2, permission: "imoveis" },
    { path: "/construtoras", label: "Parceiros", icon: Factory, permission: "construtoras" },
  ];

  // Filter nav items based on permissions
  const navItems = allNavItems.filter((item) => {
    if (isAdmin) return true;
    if (item.adminOnly) return false;
    if (item.permission) return hasPermission(item.permission);
    return true;
  });

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const themeIcons = {
    light: Sun,
    dark: Moon,
    system: Monitor,
  };

  const ThemeIcon = themeIcons[theme];

  // State for mobile "More" popover
  const [moreOpen, setMoreOpen] = useState(false);

  // Show 4 items directly, rest in "More" menu
  const visibleMobileItems = navItems.slice(0, 3);
  const hiddenMobileItems = navItems.slice(3);

  return (
    <div className="min-h-screen bg-background">
      {/* Platform Access Banner */}
      {isPlatformAccess && (
        <div className="bg-primary/10 border-b border-primary/20 px-4 py-2">
          <div className="container flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm">
              <Shield className="h-4 w-4 text-primary" />
              <span className="text-primary font-medium">Acesso de suporte:</span>
              <span className="text-foreground">{currentTenant?.name}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearPlatformAccess();
                navigate("/super-admin");
              }}
              className="text-primary hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Voltar ao Painel
            </Button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-50 bg-card header-clean-border">
        <div className="container flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2.5">
              <img src={currentTenant?.logo_url || "/favicon.png"} alt="Dominium" className="h-7 w-7 rounded-lg" />
              <span className="font-semibold text-base">{currentTenant?.name || "Dominium"}</span>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <button
                    key={item.path}
                    onClick={() => navigate(item.path)}
                    className={cn(
                      "px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
                      isActive
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <ThemeIcon className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Tema</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setTheme("light")}>
                  <Sun className="mr-2 h-4 w-4" />
                  Claro
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTheme("dark")}>
                  <Moon className="mr-2 h-4 w-4" />
                  Escuro
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTheme("system")}>
                  <Monitor className="mr-2 h-4 w-4" />
                  Sistema
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full">
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center overflow-hidden">
                    {profile?.avatar_url ? (
                      <img 
                        src={profile.avatar_url} 
                        alt="Avatar" 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-primary-foreground font-medium text-sm">
                        {profile?.full_name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || "U"}
                      </span>
                    )}
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>
                  {user?.email}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {isSuperAdmin && (
                  <DropdownMenuItem onClick={() => navigate("/super-admin")}>
                    <Shield className="mr-2 h-4 w-4" />
                    Plataforma
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => navigate("/settings")}>
                  <Settings className="mr-2 h-4 w-4" />
                  Configurações
                </DropdownMenuItem>
                {tenants.length > 1 && (
                  <DropdownMenuItem onClick={() => navigate("/select-tenant")}>
                    <Building2 className="mr-2 h-4 w-4" />
                    Trocar Empresa
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t bg-card">
        <div className="grid gap-1 p-2" style={{ gridTemplateColumns: `repeat(${visibleMobileItems.length + (hiddenMobileItems.length > 0 ? 1 : 0)}, 1fr)` }}>
          {visibleMobileItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Button
                key={item.path}
                variant={isActive ? "secondary" : "ghost"}
                size="sm"
                onClick={() => navigate(item.path)}
                className={cn(
                  "flex flex-col h-auto py-2 gap-1",
                  isActive && "bg-secondary"
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="text-xs truncate max-w-full">{item.label}</span>
              </Button>
            );
          })}
          
          {/* More button */}
          {hiddenMobileItems.length > 0 && (
            <Popover open={moreOpen} onOpenChange={setMoreOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant={hiddenMobileItems.some(item => location.pathname === item.path) ? "secondary" : "ghost"}
                  size="sm"
                  className="flex flex-col h-auto py-2 gap-1"
                >
                  <MoreHorizontal className="h-5 w-5" />
                  <span className="text-xs">Mais</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-2" align="end" side="top">
                <div className="space-y-1">
                  {hiddenMobileItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path;
                    return (
                      <Button
                        key={item.path}
                        variant={isActive ? "secondary" : "ghost"}
                        size="sm"
                        onClick={() => {
                          navigate(item.path);
                          setMoreOpen(false);
                        }}
                        className={cn(
                          "w-full justify-start gap-2",
                          isActive && "bg-secondary"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main className="container py-6 px-4 pb-20 md:pb-6">
        {children}
      </main>
    </div>
  );
}
