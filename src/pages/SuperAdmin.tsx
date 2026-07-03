import { useState, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PLATFORM_ADMIN_EMAILS } from "@/lib/platformAdmins";
import { useSuperAdmin } from "@/hooks/useSuperAdmin";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate, useNavigate } from "react-router-dom";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Building2,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Shield,
  Settings,
  Loader2,
  LogOut,
  TrendingUp,
  BarChart3,
  PieChartIcon,
  Trash2,
  Download,
  Upload,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface TenantWithStats {
  id: string;
  name: string;
  slug: string;
  plan: string;
  is_active: boolean;
  max_users: number;
  created_at: string;
  email: string | null;
  cnpj: string | null;
  phone: string | null;
  memberCount: number;
}

const CHART_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--destructive))",
  "hsl(210, 70%, 55%)",
  "hsl(150, 60%, 45%)",
  "hsl(45, 80%, 55%)",
  "hsl(280, 60%, 55%)",
];

export default function SuperAdmin() {
  const { isSuperAdmin, loading: superAdminLoading } = useSuperAdmin();
  const { user, signOut } = useAuth();
  const { setCurrentTenant, tenants: userTenants, setPlatformTenant } = useTenant();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editingTenant, setEditingTenant] = useState<TenantWithStats | null>(null);
  const [maxUsersValue, setMaxUsersValue] = useState(5);

  // Delete state
  const [deletingTenant, setDeletingTenant] = useState<TenantWithStats | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const [createBackup, setCreateBackup] = useState(true);

  // Restore state
  const [restoreOpen, setRestoreOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: tenants, isLoading } = useQuery({
    queryKey: ["super-admin-tenants"],
    enabled: isSuperAdmin,
    queryFn: async () => {
      const { data: tenantsData, error } = await supabase
        .from("tenants")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Fetch members with user_id to filter out platform admins
      const { data: members } = await supabase
        .from("tenant_members")
        .select("tenant_id, user_id")
        .eq("is_active", true);

      // Get platform admin user IDs to exclude from counts
      const { data: allProfiles } = await supabase
        .from("profiles")
        .select("id, email")
        .in("email", PLATFORM_ADMIN_EMAILS);
      
      const platformAdminIds = new Set((allProfiles || []).map((p: any) => p.id));

      const countMap: Record<string, number> = {};
      (members || []).forEach((m: any) => {
        if (!platformAdminIds.has(m.user_id)) {
          countMap[m.tenant_id] = (countMap[m.tenant_id] || 0) + 1;
        }
      });

      return (tenantsData || []).map((t: any) => ({
        ...t,
        memberCount: countMap[t.id] || 0,
      })) as TenantWithStats[];
    },
  });

  const { data: totalProfiles } = useQuery({
    queryKey: ["super-admin-profiles-count"],
    enabled: isSuperAdmin,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("tenants")
        .update({ is_active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, { is_active }) => {
      queryClient.invalidateQueries({ queryKey: ["super-admin-tenants"] });
      toast.success(is_active ? "Empresa aprovada e ativada!" : "Empresa bloqueada!");
    },
    onError: () => toast.error("Erro ao atualizar empresa"),
  });

  const updateMaxUsersMutation = useMutation({
    mutationFn: async ({ id, max_users }: { id: string; max_users: number }) => {
      const { error } = await supabase
        .from("tenants")
        .update({ max_users } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["super-admin-tenants"] });
      toast.success("Limite de usuários atualizado!");
      setEditingTenant(null);
    },
    onError: () => toast.error("Erro ao atualizar limite"),
  });

  // Backup mutation
  const backupMutation = useMutation({
    mutationFn: async (tenantId: string) => {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error("Não autenticado");

      const { data, error } = await supabase.functions.invoke("backup-tenant", {
        body: { tenant_id: tenantId },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      // Download the JSON directly
      if (data.backup_json) {
        const blob = new Blob([data.backup_json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = data.file_name || "backup.json";
        a.click();
        URL.revokeObjectURL(url);
      }
      toast.success("Backup gerado e baixado com sucesso!");
    },
    onError: (err: any) => toast.error(`Erro ao gerar backup: ${err.message}`),
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async ({ tenantId, skipBackup }: { tenantId: string; skipBackup: boolean }) => {
      const { data, error } = await supabase.functions.invoke("delete-tenant", {
        body: { tenant_id: tenantId, skip_backup: skipBackup },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["super-admin-tenants"] });
      queryClient.invalidateQueries({ queryKey: ["super-admin-profiles-count"] });
      setDeletingTenant(null);
      setDeleteConfirmName("");
      toast.success(`Empresa "${data.deleted_tenant}" excluída. ${data.deleted_users} usuário(s) removido(s).`);
    },
    onError: (err: any) => toast.error(`Erro ao excluir: ${err.message}`),
  });

  // Restore mutation
  const restoreMutation = useMutation({
    mutationFn: async (backupJson: any) => {
      const { data, error } = await supabase.functions.invoke("restore-tenant", {
        body: backupJson,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["super-admin-tenants"] });
      queryClient.invalidateQueries({ queryKey: ["super-admin-profiles-count"] });
      setRestoreOpen(false);
      toast.success(`Empresa "${data.tenant_name}" restaurada com sucesso! ${data.users_restored} usuário(s).`);
    },
    onError: (err: any) => toast.error(`Erro ao restaurar: ${err.message}`),
  });

  const handleRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = JSON.parse(ev.target?.result as string);
        if (!json.version || !json.tenant) {
          toast.error("Arquivo de backup inválido");
          return;
        }
        restoreMutation.mutate(json);
      } catch {
        toast.error("Erro ao ler o arquivo JSON");
      }
    };
    reader.readAsText(file);
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Derived chart data
  const planDistribution = useMemo(() => {
    if (!tenants) return [];
    const map: Record<string, number> = {};
    tenants.forEach((t) => {
      map[t.plan] = (map[t.plan] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [tenants]);

  const monthlyCreation = useMemo(() => {
    if (!tenants) return [];
    const now = new Date();
    const months: { label: string; count: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
      const count = tenants.filter((t) => t.created_at.startsWith(key)).length;
      months.push({ label, count });
    }
    return months;
  }, [tenants]);

  const topTenants = useMemo(() => {
    if (!tenants) return [];
    return [...tenants]
      .sort((a, b) => b.memberCount - a.memberCount)
      .slice(0, 5)
      .map((t) => ({ name: t.name.length > 15 ? t.name.slice(0, 15) + "…" : t.name, usuarios: t.memberCount }));
  }, [tenants]);

  if (superAdminLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isSuperAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const activeCount = tenants?.filter((t) => t.is_active).length || 0;
  const pendingCount = tenants?.filter((t) => !t.is_active).length || 0;
  const total = tenants?.length || 0;
  const activePercent = total > 0 ? Math.round((activeCount / total) * 100) : 0;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 md:px-8 h-16">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-primary" />
            <h1 className="text-lg font-bold">Painel da Plataforma</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground hidden sm:inline">{user?.email}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (userTenants.length > 0) {
                  const myTenant = userTenants[0];
                  setCurrentTenant(
                    myTenant.tenant,
                    myTenant.role
                  );
                  navigate("/dashboard");
                } else {
                  toast.error("Você não possui uma empresa cadastrada");
                }
              }}
            >
              <Building2 className="h-4 w-4 mr-1" />
              Minha Empresa
            </Button>
            <Button variant="outline" size="sm" onClick={() => signOut()}>
              <LogOut className="h-4 w-4 mr-1" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 md:p-8">
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList>
            <TabsTrigger value="overview">
              <BarChart3 className="h-4 w-4 mr-1.5" />
              Visão Geral
            </TabsTrigger>
            <TabsTrigger value="companies">
              <Building2 className="h-4 w-4 mr-1.5" />
              Empresas
            </TabsTrigger>
            <TabsTrigger value="pending">
              <Clock className="h-4 w-4 mr-1.5" />
              Pendentes
              {pendingCount > 0 && (
                <Badge variant="destructive" className="ml-1.5 h-5 px-1.5 text-xs">
                  {pendingCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* ========== OVERVIEW TAB ========== */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Empresas</CardTitle>
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{total}</div>
                  <p className="text-xs text-muted-foreground mt-1">cadastradas na plataforma</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Ativas</CardTitle>
                  <CheckCircle className="h-4 w-4 text-primary" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-primary">{activeCount}</div>
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <TrendingUp className="h-3 w-3" />
                    {activePercent}% do total
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Pendentes</CardTitle>
                  <Clock className="h-4 w-4 text-destructive" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-destructive">{pendingCount}</div>
                  <p className="text-xs text-muted-foreground mt-1">aguardando aprovação</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Usuários</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{totalProfiles ?? 0}</div>
                  <p className="text-xs text-muted-foreground mt-1">registrados na plataforma</p>
                </CardContent>
              </Card>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <PieChartIcon className="h-4 w-4 text-muted-foreground" />
                    Distribuição por Plano
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {planDistribution.length > 0 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie
                          data={planDistribution}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={4}
                          dataKey="value"
                          label={({ name, value }) => `${name} (${value})`}
                        >
                          {planDistribution.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground">
                      Sem dados
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                    Empresas por Mês
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={monthlyCreation}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="label" className="text-xs" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Empresas" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    Top Empresas por Usuários
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {topTenants.length > 0 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={topTenants} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                        <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="usuarios" name="Usuários" fill="hsl(210, 70%, 55%)" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground">
                      Sem dados
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ========== COMPANIES TAB ========== */}
          <TabsContent value="companies">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Todas as Empresas</CardTitle>
                <div className="flex items-center gap-2">
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => navigate("/create-tenant")}
                  >
                    <Building2 className="h-4 w-4 mr-1" />
                    Criar Empresa
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRestoreOpen(true)}
                  >
                    <Upload className="h-4 w-4 mr-1" />
                    Restaurar Empresa
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tenants?.map((tenant) => (
                      <div
                        key={tenant.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border bg-card gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium">{tenant.name}</p>
                            {tenant.is_active ? (
                              <Badge variant="default">Ativa</Badge>
                            ) : (
                              <Badge variant="secondary">Pendente</Badge>
                            )}
                            <Badge variant="outline">{tenant.plan}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            {tenant.memberCount}/{tenant.max_users} usuários · {tenant.email || "Sem email"}
                          </p>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPlatformTenant({
                                id: tenant.id,
                                name: tenant.name,
                                slug: tenant.slug,
                                logo_url: null,
                                plan: tenant.plan,
                                is_active: tenant.is_active,
                              });
                              navigate("/dashboard");
                            }}
                          >
                            <Shield className="h-4 w-4 mr-1" />
                            Acessar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => backupMutation.mutate(tenant.id)}
                            disabled={backupMutation.isPending}
                          >
                            {backupMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                            ) : (
                              <Download className="h-4 w-4 mr-1" />
                            )}
                            Backup
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingTenant(tenant);
                              setMaxUsersValue(tenant.max_users);
                            }}
                          >
                            <Settings className="h-4 w-4 mr-1" />
                            Limites
                          </Button>
                          {tenant.is_active ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => toggleActiveMutation.mutate({ id: tenant.id, is_active: false })}
                              disabled={toggleActiveMutation.isPending}
                            >
                              <XCircle className="h-4 w-4 mr-1" />
                              Bloquear
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => toggleActiveMutation.mutate({ id: tenant.id, is_active: true })}
                              disabled={toggleActiveMutation.isPending}
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Aprovar
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setDeletingTenant(tenant);
                              setDeleteConfirmName("");
                              setCreateBackup(true);
                            }}
                          >
                            <Trash2 className="h-4 w-4 mr-1" />
                            Excluir
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ========== PENDING TAB ========== */}
          <TabsContent value="pending">
            {pendingCount === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <CheckCircle className="h-12 w-12 text-primary mx-auto mb-3" />
                  <p className="text-lg font-medium">Nenhuma empresa pendente</p>
                  <p className="text-sm text-muted-foreground">Todas as empresas foram aprovadas.</p>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-destructive/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-destructive">
                    <Clock className="h-5 w-5" />
                    Aguardando Aprovação ({pendingCount})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {tenants
                    ?.filter((t) => !t.is_active)
                    .map((tenant) => (
                      <div
                        key={tenant.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border bg-card gap-3"
                      >
                        <div>
                          <p className="font-medium">{tenant.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {tenant.email || "Sem email"} · {tenant.memberCount} usuário(s)
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Criada em {new Date(tenant.created_at).toLocaleDateString("pt-BR")}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => toggleActiveMutation.mutate({ id: tenant.id, is_active: true })}
                          disabled={toggleActiveMutation.isPending}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Aprovar
                        </Button>
                      </div>
                    ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Max Users Dialog */}
      <Dialog open={!!editingTenant} onOpenChange={(o) => !o && setEditingTenant(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Limites - {editingTenant?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Máximo de Usuários</Label>
              <Input
                type="number"
                min={1}
                value={maxUsersValue}
                onChange={(e) => setMaxUsersValue(Number(e.target.value))}
              />
              <p className="text-sm text-muted-foreground">
                Atualmente: {editingTenant?.memberCount} usuário(s) ativo(s)
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingTenant(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() =>
                editingTenant &&
                updateMaxUsersMutation.mutate({ id: editingTenant.id, max_users: maxUsersValue })
              }
              disabled={updateMaxUsersMutation.isPending}
            >
              {updateMaxUsersMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deletingTenant} onOpenChange={(o) => { if (!o) { setDeletingTenant(null); setDeleteConfirmName(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Empresa
            </DialogTitle>
            <DialogDescription>
              Esta ação é irreversível. Todos os dados da empresa serão permanentemente removidos, incluindo leads, imóveis, usuários exclusivos e configurações.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-2">
              <Checkbox
                id="create-backup"
                checked={createBackup}
                onCheckedChange={(v) => setCreateBackup(!!v)}
              />
              <Label htmlFor="create-backup" className="text-sm">
                Gerar backup antes de excluir (recomendado)
              </Label>
            </div>
            <div className="space-y-2">
              <Label>
                Digite <span className="font-bold text-destructive">{deletingTenant?.name}</span> para confirmar:
              </Label>
              <Input
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
                placeholder="Nome da empresa"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDeletingTenant(null); setDeleteConfirmName(""); }}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deleteConfirmName !== deletingTenant?.name || deleteMutation.isPending}
              onClick={() => {
                if (deletingTenant) {
                  deleteMutation.mutate({
                    tenantId: deletingTenant.id,
                    skipBackup: !createBackup,
                  });
                }
              }}
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Excluir Permanentemente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Restore Dialog */}
      <Dialog open={restoreOpen} onOpenChange={setRestoreOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Restaurar Empresa
            </DialogTitle>
            <DialogDescription>
              Selecione um arquivo de backup JSON para restaurar a empresa. Um novo tenant será criado com os dados do backup. Os usuários receberão senhas temporárias e precisarão redefinir via "Esqueci minha senha".
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleRestore}
              className="hidden"
            />
            <Button
              variant="outline"
              className="w-full h-24 border-dashed"
              onClick={() => fileInputRef.current?.click()}
              disabled={restoreMutation.isPending}
            >
              {restoreMutation.isPending ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Restaurando...
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="h-6 w-6 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Clique para selecionar o arquivo .json</span>
                </div>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
