import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { TenantProvider, useTenant } from "@/contexts/TenantContext";
import { Layout } from "@/components/Layout";
import { usePermissions, Permission } from "@/hooks/usePermissions";
import { useSuperAdmin } from "@/hooks/useSuperAdmin";
import { useMustChangePassword } from "@/hooks/useMustChangePassword";
import { InstallBanner } from "@/components/pwa/InstallBanner";
import { LoadingPage } from "@/components/ui/loading";
import ForcePasswordChange from "./pages/ForcePasswordChange";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import SelectTenant from "./pages/SelectTenant";
import CreateTenant from "./pages/CreateTenant";
import Dashboard from "./pages/Dashboard";
import Leads from "./pages/Leads";
import LeadNew from "./pages/LeadNew";
import LeadDetail from "./pages/LeadDetail";
import Funil from "./pages/Funil";
import Imoveis from "./pages/Imoveis";

import Construtoras from "./pages/Construtoras";
import PropertyPublic from "./pages/PropertyPublic";
import Settings from "./pages/Settings";
import ApiDocs from "./pages/ApiDocs";
import Install from "./pages/Install";
import Formularios from "./pages/Formularios";
import Calendario from "./pages/Calendario";
import Agenda from "./pages/Agenda";
import SuperAdmin from "./pages/SuperAdmin";
import AwaitingApproval from "./pages/AwaitingApproval";
import Chat from "./pages/Chat";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function ProtectedRoute({ 
  children, 
  requiredPermission 
}: { 
  children: React.ReactNode;
  requiredPermission?: Permission;
}) {
  const { user, loading: authLoading } = useAuth();
  const { currentTenant, loading: tenantLoading, hasTenant, needsSelection, isPlatformAccess } = useTenant();
  const { hasPermission, isAdmin } = usePermissions();
  const { isSuperAdmin } = useSuperAdmin();
  const { mustChange, loading: mcpLoading } = useMustChangePassword();

  if (authLoading || tenantLoading || mcpLoading) {
    return <LoadingPage />;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (mustChange && !isSuperAdmin) {
    return <Navigate to="/force-password-change" replace />;
  }

  // Platform admin with platform access → skip all tenant checks
  if (isPlatformAccess && isSuperAdmin && currentTenant) {
    if (requiredPermission && !hasPermission(requiredPermission)) {
      return <Navigate to="/dashboard" replace />;
    }
    return <Layout>{children}</Layout>;
  }

  // Super admin without tenant → go to super admin panel
  if (!hasTenant && isSuperAdmin) {
    return <Navigate to="/super-admin" replace />;
  }

  // No tenant at all → create one
  if (!hasTenant) {
    return <Navigate to="/create-tenant" replace />;
  }

  // Multiple tenants but none selected → select
  if (needsSelection) {
    return <Navigate to="/select-tenant" replace />;
  }

  // Tenant selected but not active
  if (!currentTenant) {
    return <Navigate to="/select-tenant" replace />;
  }

  // Tenant inactive and user is not super admin → awaiting approval
  if (!currentTenant.is_active && !isSuperAdmin) {
    return <Navigate to="/awaiting-approval" replace />;
  }

  // Check permission
  if (requiredPermission && !isAdmin && !hasPermission(requiredPermission)) {
    const availableRoutes = [
      { path: "/dashboard", permission: "dashboard" as Permission },
      { path: "/leads", permission: "leads" as Permission },
      { path: "/funil", permission: "funil" as Permission },
      { path: "/imoveis", permission: "imoveis" as Permission },
      { path: "/corretores", permission: "corretores" as Permission },
      { path: "/construtoras", permission: "construtoras" as Permission },
    ];
    
    const firstAvailable = availableRoutes.find(r => hasPermission(r.permission));
    return <Navigate to={firstAvailable?.path || "/settings"} replace />;
  }

  return <Layout>{children}</Layout>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { isSuperAdmin } = useSuperAdmin();

  if (loading) {
    return <LoadingPage />;
  }

  if (user) {
    // Super admin goes to super admin panel
    if (isSuperAdmin) {
      return <Navigate to="/super-admin" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

// Routes that need auth but NOT a tenant selected
function AuthenticatedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingPage />;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <TenantProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <InstallBanner />
              <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/install" element={<Install />} />
                <Route path="/imovel/:id" element={<PropertyPublic />} />
                <Route path="/auth" element={<PublicRoute><Auth /></PublicRoute>} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/select-tenant" element={<AuthenticatedRoute><SelectTenant /></AuthenticatedRoute>} />
                <Route path="/create-tenant" element={<AuthenticatedRoute><CreateTenant /></AuthenticatedRoute>} />
                <Route path="/dashboard" element={<ProtectedRoute requiredPermission="dashboard"><Dashboard /></ProtectedRoute>} />
                <Route path="/leads" element={<ProtectedRoute requiredPermission="leads"><Leads /></ProtectedRoute>} />
                <Route path="/leads/new" element={<ProtectedRoute requiredPermission="leads"><LeadNew /></ProtectedRoute>} />
                <Route path="/leads/:id" element={<ProtectedRoute requiredPermission="leads"><LeadDetail /></ProtectedRoute>} />
                <Route path="/funil" element={<ProtectedRoute requiredPermission="funil"><Funil /></ProtectedRoute>} />
                <Route path="/formularios" element={<ProtectedRoute requiredPermission="formularios"><Formularios /></ProtectedRoute>} />
                <Route path="/calendario" element={<ProtectedRoute requiredPermission="calendario"><Calendario /></ProtectedRoute>} />
                <Route path="/agenda" element={<ProtectedRoute requiredPermission="leads"><Agenda /></ProtectedRoute>} />
                <Route path="/automacoes" element={<ProtectedRoute requiredPermission="automacoes"><Navigate to="/settings?tab=automacoes" replace /></ProtectedRoute>} />
                <Route path="/chat" element={<ProtectedRoute requiredPermission="chat"><Chat /></ProtectedRoute>} />
                <Route path="/imoveis" element={<ProtectedRoute requiredPermission="imoveis"><Imoveis /></ProtectedRoute>} />
                
                <Route path="/construtoras" element={<ProtectedRoute requiredPermission="construtoras"><Construtoras /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
                <Route path="/api-docs" element={<ProtectedRoute requiredPermission="api"><ApiDocs /></ProtectedRoute>} />
                <Route path="/super-admin" element={<AuthenticatedRoute><SuperAdmin /></AuthenticatedRoute>} />
                <Route path="/awaiting-approval" element={<AuthenticatedRoute><AwaitingApproval /></AuthenticatedRoute>} />
                <Route path="/force-password-change" element={<AuthenticatedRoute><ForcePasswordChange /></AuthenticatedRoute>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </TooltipProvider>
          </TenantProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
