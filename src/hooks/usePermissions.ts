import { useTenant } from "@/contexts/TenantContext";
import { useSuperAdmin } from "@/hooks/useSuperAdmin";

export type Permission = 
  | "dashboard" 
  | "leads" 
  | "funil" 
  | "imoveis" 
  | "corretores" 
  | "construtoras" 
  | "api" 
  | "usuarios"
  | "delete_leads"
  | "formularios"
  | "calendario"
  | "automacoes"
  | "chat";

export type AppRole = "admin" | "gerente" | "corretor" | "correspondente";

const rolePermissions: Record<AppRole, Permission[]> = {
  admin: ["dashboard", "leads", "funil", "imoveis", "corretores", "construtoras", "api", "usuarios", "delete_leads", "formularios", "calendario", "automacoes", "chat"],
  gerente: ["dashboard", "leads", "funil", "imoveis", "corretores", "construtoras", "formularios", "delete_leads", "calendario", "automacoes", "chat"],
  corretor: ["dashboard", "leads", "funil", "imoveis", "formularios", "calendario", "chat"],
  correspondente: ["dashboard", "formularios", "calendario"],
};

export function usePermissions() {
  const { currentRole, currentTenant, loading: tenantLoading, isPlatformAccess } = useTenant();
  const { isSuperAdmin } = useSuperAdmin();

  // Platform admin accessing a tenant via support → full admin
  const isPlatformAdmin = isSuperAdmin && isPlatformAccess;
  
  const role = isPlatformAdmin ? "admin" : ((currentRole as AppRole) || null);
  const isAdmin = role === "admin";
  const isManager = role === "gerente";
  const isApproved = !!currentTenant;
  const permissions = role ? rolePermissions[role] || [] : [];

  const hasPermission = (permission: Permission): boolean => {
    if (isPlatformAdmin || isAdmin) return true;
    return permissions.includes(permission);
  };

  return {
    isAdmin,
    isManager,
    isApproved,
    role,
    permissions,
    loading: tenantLoading,
    hasPermission,
    refetch: async () => {},
  };
}
