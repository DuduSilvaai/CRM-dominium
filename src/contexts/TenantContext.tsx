import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  plan: string;
  is_active: boolean;
}

export interface TenantMember {
  id: string;
  tenant_id: string;
  role: string;
  is_active: boolean;
  tenant: Tenant;
}

interface TenantContextType {
  currentTenant: Tenant | null;
  currentRole: string | null;
  tenants: TenantMember[];
  loading: boolean;
  setCurrentTenant: (tenant: Tenant, role: string) => void;
  switchTenant: (tenantId: string) => void;
  refetchTenants: () => Promise<void>;
  hasTenant: boolean;
  needsSelection: boolean;
  isPlatformAccess: boolean;
  clearPlatformAccess: () => void;
  setPlatformTenant: (tenant: Tenant) => void;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

const TENANT_STORAGE_KEY = "dominium_current_tenant_id";
const PLATFORM_ACCESS_KEY = "dominium_platform_access";

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [currentTenant, setCurrentTenantState] = useState<Tenant | null>(null);
  const [currentRole, setCurrentRole] = useState<string | null>(null);
  const [tenants, setTenants] = useState<TenantMember[]>([]);
  const [internalLoading, setInternalLoading] = useState(true);
  const [fetchedForUserId, setFetchedForUserId] = useState<string | null | undefined>(undefined);
  const [isPlatformAccess, setIsPlatformAccess] = useState(false);

  const fetchTenants = useCallback(async () => {
    if (!userId) {
      setTenants([]);
      setCurrentTenantState(null);
      setCurrentRole(null);
      setInternalLoading(false);
      setFetchedForUserId(null);
      setIsPlatformAccess(false);
      return;
    }

    setInternalLoading(true);

    try {
      const { data, error } = await supabase
        .from("tenant_members")
        .select(`
          id,
          tenant_id,
          role,
          is_active,
          tenants:tenant_id (
            id, name, slug, logo_url, plan, is_active
          )
        `)
        .eq("user_id", userId)
        .eq("is_active", true);

      if (error) {
        console.error("Error fetching tenants:", error);
        setTenants([]);
        setInternalLoading(false);
        setFetchedForUserId(userId);
        return;
      }

      const mapped: TenantMember[] = (data || [])
        .filter((d: any) => d.tenants)
        .map((d: any) => ({
          id: d.id,
          tenant_id: d.tenant_id,
          role: d.role,
          is_active: d.is_active,
          tenant: d.tenants as Tenant,
        }));

      setTenants(mapped);

      // Check if there's a platform access session stored
      const platformAccessData = sessionStorage.getItem(PLATFORM_ACCESS_KEY);
      if (platformAccessData) {
        try {
          const tenant = JSON.parse(platformAccessData) as Tenant;
          setCurrentTenantState(tenant);
          setCurrentRole("admin");
          setIsPlatformAccess(true);
          return;
        } catch {
          sessionStorage.removeItem(PLATFORM_ACCESS_KEY);
        }
      }

      // Auto-select logic
      const savedTenantId = localStorage.getItem(TENANT_STORAGE_KEY);

      if (mapped.length === 1) {
        setCurrentTenantState(mapped[0].tenant);
        setCurrentRole(mapped[0].role);
        localStorage.setItem(TENANT_STORAGE_KEY, mapped[0].tenant.id);
      } else if (mapped.length > 1 && savedTenantId) {
        const saved = mapped.find((m) => m.tenant.id === savedTenantId);
        if (saved) {
          setCurrentTenantState(saved.tenant);
          setCurrentRole(saved.role);
        }
      }
    } catch (err) {
      console.error("Error in fetchTenants:", err);
    } finally {
      setInternalLoading(false);
      setFetchedForUserId(userId);
    }
  }, [userId]);

  useEffect(() => {
    fetchTenants();
  }, [fetchTenants]);

  const setCurrentTenant = (tenant: Tenant, role: string) => {
    setCurrentTenantState(tenant);
    setCurrentRole(role);
    setIsPlatformAccess(false);
    sessionStorage.removeItem(PLATFORM_ACCESS_KEY);
    localStorage.setItem(TENANT_STORAGE_KEY, tenant.id);
  };

  const setPlatformTenant = (tenant: Tenant) => {
    setCurrentTenantState(tenant);
    setCurrentRole("admin");
    setIsPlatformAccess(true);
    sessionStorage.setItem(PLATFORM_ACCESS_KEY, JSON.stringify(tenant));
  };

  const clearPlatformAccess = () => {
    setIsPlatformAccess(false);
    sessionStorage.removeItem(PLATFORM_ACCESS_KEY);
    // Restore user's own tenant if they have one
    if (tenants.length === 1) {
      setCurrentTenantState(tenants[0].tenant);
      setCurrentRole(tenants[0].role);
    } else {
      setCurrentTenantState(null);
      setCurrentRole(null);
    }
  };

  const switchTenant = (tenantId: string) => {
    const member = tenants.find((m) => m.tenant.id === tenantId);
    if (member) {
      setCurrentTenant(member.tenant, member.role);
    }
  };

  const loading = internalLoading || (user?.id != null && fetchedForUserId !== user.id);

  return (
    <TenantContext.Provider
      value={{
        currentTenant,
        currentRole,
        tenants,
        loading,
        setCurrentTenant,
        switchTenant,
        refetchTenants: fetchTenants,
        hasTenant: tenants.length > 0,
        needsSelection: tenants.length > 1 && !currentTenant,
        isPlatformAccess,
        clearPlatformAccess,
        setPlatformTenant,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (!context) {
    throw new Error("useTenant must be used within TenantProvider");
  }
  return context;
}
