import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { isPlatformAdminEmail } from "@/lib/platformAdmins";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Users,
  CheckCircle2,
  Clock,
  Shield,
  UserCog,
  Trash2,
  Settings,
  Plus,
  Mail,
  Loader2,
  AlertTriangle,
  Home,
  UserCheck,
  UserX,
  Upload,
  Download,
  Pencil,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { UserBulkImportDialog } from "./UserBulkImportDialog";

type AppRole = "admin" | "gerente" | "corretor" | "correspondente";
type Permission = "dashboard" | "leads" | "funil" | "imoveis" | "corretores" | "construtoras" | "api" | "usuarios" | "delete_leads" | "formularios";
type DeleteAction = "transfer" | "redistribute" | "delete";

const ALL_PERMISSIONS: { value: Permission; label: string }[] = [
  { value: "dashboard", label: "Dashboard" },
  { value: "leads", label: "Leads" },
  { value: "funil", label: "Funil de Vendas" },
  { value: "formularios", label: "Formulários" },
  { value: "imoveis", label: "Imóveis" },
  { value: "corretores", label: "Corretores" },
  { value: "construtoras", label: "Construtoras" },
  { value: "api", label: "Integrações API" },
  { value: "usuarios", label: "Gerenciar Usuários" },
  { value: "delete_leads", label: "Excluir Leads" },
];

const DEFAULT_PERMISSIONS_BY_ROLE: Record<AppRole, Permission[]> = {
  admin: ALL_PERMISSIONS.map(p => p.value),
  gerente: ["dashboard", "leads", "funil", "formularios", "imoveis", "corretores", "construtoras", "delete_leads"],
  corretor: ["dashboard", "leads", "funil", "formularios", "imoveis"],
  correspondente: ["formularios"],
};

interface UserWithRole {
  id: string;
  full_name: string;
  email: string;
  is_approved: boolean;
  created_at: string;
  role: AppRole | null;
  permissions: Permission[];
}

interface UserAssets {
  leads: number;
  properties: number;
}

export function UsersSettings() {
  const { user: currentUser } = useAuth();
  const { currentTenant } = useTenant();
  const queryClient = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<UserWithRole | null>(null);
  const [isPermissionsOpen, setIsPermissionsOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPermissions, setEditingPermissions] = useState<Permission[]>([]);
  const [editingRole, setEditingRole] = useState<AppRole>("corretor");
  
  const [deleteAction, setDeleteAction] = useState<DeleteAction>("delete");
  const [transferToUserId, setTransferToUserId] = useState<string>("");
  const [userAssets, setUserAssets] = useState<UserAssets>({ leads: 0, properties: 0 });
  const [isLoadingAssets, setIsLoadingAssets] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPhone, setNewUserPhone] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<AppRole>("corretor");
  const [newUserPermissions, setNewUserPermissions] = useState<Permission[]>(DEFAULT_PERMISSIONS_BY_ROLE.corretor);
  const [isCreating, setIsCreating] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [tenantMaxUsers, setTenantMaxUsers] = useState<number>(5);

  // Edit user (name/phone/email)
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");

  useEffect(() => {
    if (!currentTenant) return;
    supabase.from("tenants").select("max_users").eq("id", currentTenant.id).single()
      .then(({ data }) => setTenantMaxUsers(data?.max_users ?? 5));
  }, [currentTenant]);

  const { data: users, isLoading } = useQuery({
    queryKey: ["users-management", currentTenant?.id],
    queryFn: async () => {
      if (!currentTenant) return [];

      // 1. Fetch tenant members
      const { data: members, error: membersError } = await supabase
        .from("tenant_members")
        .select("user_id, role, is_active")
        .eq("tenant_id", currentTenant.id);

      if (membersError) throw membersError;
      if (!members || members.length === 0) return [];

      const userIds = members.map((m) => m.user_id);

      // 2. Fetch profiles and permissions in parallel
      const [profilesResult, permissionsResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, email, is_approved, created_at")
          .in("id", userIds),
        supabase
          .from("user_permissions")
          .select("user_id, permission")
          .in("user_id", userIds),
      ]);

      if (profilesResult.error) throw profilesResult.error;

      const profiles = profilesResult.data || [];
      const permissions = permissionsResult.data || [];

      // 3. Merge data and filter out platform admins
      const usersWithRoles: UserWithRole[] = members
        .map((m) => {
          const profile = profiles.find((p) => p.id === m.user_id);
          if (!profile) return null;
          // Hide platform admins from user list
          if (isPlatformAdminEmail(profile.email)) return null;
          const userPermissions = permissions
            .filter((p) => p.user_id === m.user_id)
            .map((p) => p.permission as Permission);
          return {
            id: profile.id,
            full_name: profile.full_name,
            email: profile.email,
            is_approved: profile.is_approved ?? false,
            created_at: profile.created_at,
            role: (m.role as AppRole) || null,
            permissions: userPermissions,
          };
        })
        .filter(Boolean) as UserWithRole[];

      return usersWithRoles;
    },
    enabled: !!currentTenant,
  });

  useEffect(() => {
    if (isDeleteOpen && selectedUser) {
      fetchUserAssets(selectedUser.id);
    }
  }, [isDeleteOpen, selectedUser]);

  const fetchUserAssets = async (userId: string) => {
    setIsLoadingAssets(true);
    try {
      const [leadsResult, propertiesResult] = await Promise.all([
        supabase.from("leads").select("id", { count: "exact", head: true }).eq("assigned_to", userId),
        supabase.from("empreendimentos").select("id", { count: "exact", head: true }).eq("responsible_agent", userId),
      ]);

      setUserAssets({
        leads: leadsResult.count || 0,
        properties: propertiesResult.count || 0,
      });
    } catch (error) {
      console.error("Error fetching user assets:", error);
    } finally {
      setIsLoadingAssets(false);
    }
  };

  const createUserMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("create-user", {
        body: {
          email: newUserEmail,
          fullName: newUserName,
          phone: newUserPhone || undefined,
          role: newUserRole,
          permissions: newUserPermissions,
          password: newUserPassword || undefined,
          tenantId: currentTenant!.id,
        },
      });

      if (error) {
        // Extract the actual error message from the edge function response body
        let message = error.message;
        try {
          const errorBody = await (error as any).context?.json?.();
          if (errorBody?.error) message = errorBody.error;
        } catch {
          if (data?.error) message = data.error;
        }
        throw new Error(message);
      }
      if (data?.error) throw new Error(data.error);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-management", currentTenant?.id] });
      toast.success(newUserPassword 
        ? "Usuário criado com a senha definida!" 
        : "Usuário criado! Um email foi enviado para definir a senha."
      );
      resetCreateForm();
      setIsCreateOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao criar usuário");
    },
  });

  const approveMutation = useMutation({
    mutationFn: async ({ userId, approve }: { userId: string; approve: boolean }) => {
      const { data, error } = await supabase.functions.invoke("toggle-user-approval", {
        body: { userId, approve, tenantId: currentTenant!.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, { approve }) => {
      queryClient.invalidateQueries({ queryKey: ["users-management", currentTenant?.id] });
      toast.success(approve ? "Usuário aprovado!" : "Aprovação removida");
    },
    onError: (error: any) => {
      console.error("Approve error:", error);
      toast.error("Erro ao atualizar aprovação");
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      if (!currentTenant) throw new Error("Tenant não selecionado");

      // Update tenant-scoped role (this is what the UI reads)
      const { data: tmData, error: tmError } = await supabase
        .from("tenant_members")
        .update({ role })
        .eq("tenant_id", currentTenant.id)
        .eq("user_id", userId)
        .select("id, role");
      if (tmError) throw tmError;
      if (!tmData || tmData.length === 0) {
        throw new Error(
          "Nenhum vínculo encontrado para este usuário neste workspace (ou você não tem permissão de admin para alterá-lo)."
        );
      }

      // Keep global user_roles in sync as well
      await supabase.from("user_roles").delete().eq("user_id", userId);
      const { error } = await supabase
        .from("user_roles")
        .insert({ user_id: userId, role });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-management", currentTenant?.id] });
      toast.success("Função atualizada!");
    },
    onError: (err: any) => {
      toast.error("Erro ao atualizar função", { description: err?.message });
    },
  });

  const updatePermissionsMutation = useMutation({
    mutationFn: async ({ userId, permissions }: { userId: string; permissions: Permission[] }) => {
      await supabase.from("user_permissions").delete().eq("user_id", userId);
      
      if (permissions.length > 0) {
        const { error } = await supabase
          .from("user_permissions")
          .insert(permissions.map((p) => ({ user_id: userId, permission: p })));
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-management", currentTenant?.id] });
      toast.success("Permissões atualizadas!");
      setIsPermissionsOpen(false);
    },
    onError: () => {
      toast.error("Erro ao atualizar permissões");
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth`,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Email de redefinição de senha enviado!");
    },
    onError: () => {
      toast.error("Erro ao enviar email de redefinição");
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: async (payload: { userId: string; fullName: string; phone: string; email: string }) => {
      const { data, error } = await supabase.functions.invoke("update-user", {
        body: {
          userId: payload.userId,
          tenantId: currentTenant!.id,
          fullName: payload.fullName,
          phone: payload.phone || null,
          email: payload.email,
        },
      });
      if (error) {
        let message = error.message;
        try {
          const errorBody = await (error as any).context?.json?.();
          if (errorBody?.error) message = errorBody.error;
        } catch {
          if (data?.error) message = data.error;
        }
        throw new Error(message);
      }
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-management", currentTenant?.id] });
      toast.success("Usuário atualizado!");
      setIsEditOpen(false);
    },
    onError: (err: any) => {
      toast.error(err.message || "Erro ao atualizar usuário");
    },
  });

  const openEditDialog = async (user: UserWithRole) => {
    setSelectedUser(user);
    setEditName(user.full_name);
    setEditEmail(user.email);
    // fetch phone from profile
    const { data } = await supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle();
    setEditPhone(data?.phone || "");
    setIsEditOpen(true);
  };

  const handleSaveEdit = () => {
    if (!selectedUser) return;
    if (!editName.trim() || !editEmail.trim()) {
      toast.error("Nome e email são obrigatórios");
      return;
    }
    updateUserMutation.mutate({
      userId: selectedUser.id,
      fullName: editName.trim(),
      phone: editPhone.trim(),
      email: editEmail.trim(),
    });
  };

  const deleteUserMutation = useMutation({
    mutationFn: async ({ userId, action, transferToUserId }: { 
      userId: string; 
      action: DeleteAction; 
      transferToUserId?: string;
    }) => {
      const { data, error } = await supabase.functions.invoke("delete-user", {
        body: { userId, action, transferToUserId, tenantId: currentTenant!.id },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-management", currentTenant?.id] });
      toast.success("Usuário removido com sucesso!");
      handleCloseDeleteModal();
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao remover usuário");
    },
  });

  const openPermissionsDialog = (user: UserWithRole) => {
    setSelectedUser(user);
    setEditingPermissions(user.permissions);
    setEditingRole(user.role || "corretor");
    setIsPermissionsOpen(true);
  };

  const handleSavePermissions = () => {
    if (!selectedUser) return;
    
    if (editingRole !== selectedUser.role) {
      updateRoleMutation.mutate({ userId: selectedUser.id, role: editingRole });
    }
    
    updatePermissionsMutation.mutate({ userId: selectedUser.id, permissions: editingPermissions });
  };

  const togglePermission = (permission: Permission) => {
    setEditingPermissions((prev) =>
      prev.includes(permission)
        ? prev.filter((p) => p !== permission)
        : [...prev, permission]
    );
  };

  const toggleNewUserPermission = (permission: Permission) => {
    setNewUserPermissions((prev) =>
      prev.includes(permission)
        ? prev.filter((p) => p !== permission)
        : [...prev, permission]
    );
  };

  const handleNewUserRoleChange = (role: AppRole) => {
    setNewUserRole(role);
    setNewUserPermissions(DEFAULT_PERMISSIONS_BY_ROLE[role]);
  };

  const resetCreateForm = () => {
    setNewUserName("");
    setNewUserEmail("");
    setNewUserPhone("");
    setNewUserPassword("");
    setNewUserRole("corretor");
    setNewUserPermissions(DEFAULT_PERMISSIONS_BY_ROLE.corretor);
  };

  const roleLabel = (r: AppRole | null) =>
    r === "admin" ? "Administrador" : r === "gerente" ? "Gerente" : r === "corretor" ? "Corretor" : r === "correspondente" ? "Correspondente" : "";

  const handleExportUsers = () => {
    if (!users || users.length === 0) {
      toast.error("Nenhum usuário para exportar");
      return;
    }
    const headers = ["Nome", "Email", "Função", "Status", "Permissões", "Criado em"];
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = users.map((u) => [
      u.full_name,
      u.email,
      roleLabel(u.role),
      u.is_approved ? "Ativo" : "Pendente",
      u.permissions.join(", "),
      new Date(u.created_at).toLocaleDateString("pt-BR"),
    ]);
    const csv = [headers.join(";"), ...rows.map((r) => r.map(escape).join(";"))].join("\n");
    const BOM = "\ufeff";
    const blob = new Blob([BOM + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `usuarios_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success(`${users.length} usuários exportados!`);
  };

  const handleCreateUser = async () => {
    if (!newUserName || !newUserEmail) {
      toast.error("Nome e email são obrigatórios");
      return;
    }

    const emailExists = users?.some(u => u.email.toLowerCase() === newUserEmail.toLowerCase().trim());
    if (emailExists) {
      toast.error("Este email já está cadastrado nesta empresa");
      return;
    }

    setIsCreating(true);
    try {
      await createUserMutation.mutateAsync();
    } finally {
      setIsCreating(false);
    }
  };

  const handleOpenDeleteModal = (user: UserWithRole) => {
    setSelectedUser(user);
    setDeleteAction("delete");
    setTransferToUserId("");
    setUserAssets({ leads: 0, properties: 0 });
    setIsDeleteOpen(true);
  };

  const handleCloseDeleteModal = () => {
    setIsDeleteOpen(false);
    setSelectedUser(null);
    setDeleteAction("delete");
    setTransferToUserId("");
    setUserAssets({ leads: 0, properties: 0 });
    setIsDeleting(false);
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;
    
    if (deleteAction === "transfer" && !transferToUserId) {
      toast.error("Selecione um corretor para transferir os itens");
      return;
    }

    setIsDeleting(true);
    try {
      await deleteUserMutation.mutateAsync({
        userId: selectedUser.id,
        action: deleteAction,
        transferToUserId: deleteAction === "transfer" ? transferToUserId : undefined,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const getRoleBadge = (role: AppRole | null) => {
    switch (role) {
      case "admin":
        return <Badge className="bg-red-500">Admin</Badge>;
      case "gerente":
        return <Badge className="bg-blue-500">Gerente</Badge>;
      case "corretor":
        return <Badge variant="secondary">Corretor</Badge>;
      case "correspondente":
        return <Badge className="bg-purple-500">Correspondente</Badge>;
      default:
        return <Badge variant="outline">Sem função</Badge>;
    }
  };

  const pendingUsers = users?.filter((u) => !u.is_approved) || [];
  const approvedUsers = users?.filter((u) => u.is_approved) || [];
  const availableUsersForTransfer = approvedUsers.filter(
    (u) => u.id !== selectedUser?.id && u.id !== currentUser?.id
  );
  const hasAssets = userAssets.leads > 0 || userAssets.properties > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Gerenciamento de Usuários</h3>
          <p className="text-sm text-muted-foreground">
            Crie usuários, aprove acessos e gerencie permissões
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportUsers} className="gap-2" disabled={!users || users.length === 0}>
            <Download className="h-4 w-4" />
            Exportar Planilha
          </Button>
          <Button variant="outline" onClick={() => setIsBulkImportOpen(true)} className="gap-2">
            <Upload className="h-4 w-4" />
            Importar Planilha
          </Button>
          <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Novo Usuário
          </Button>
        </div>
      </div>

      {currentTenant && (
        <UserBulkImportDialog
          open={isBulkImportOpen}
          onOpenChange={setIsBulkImportOpen}
          tenantId={currentTenant.id}
          maxUsers={tenantMaxUsers}
          currentUserCount={users?.length ?? 0}
          existingEmails={users?.map(u => u.email) ?? []}
        />
      )}

      {pendingUsers.length > 0 && (
        <Card className="border-amber-500/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <Clock className="h-5 w-5" />
              Aguardando Aprovação ({pendingUsers.length})
            </CardTitle>
            <CardDescription>
              Estes usuários precisam ser aprovados para acessar o sistema
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingUsers.map((user) => (
              <div
                key={user.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border bg-card gap-3"
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{user.full_name}</p>
                  <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Cadastrado em {new Date(user.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <div className="flex gap-2 flex-wrap sm:flex-nowrap">
                  <Button
                    size="sm"
                    onClick={() => approveMutation.mutate({ userId: user.id, approve: true })}
                    disabled={approveMutation.isPending}
                    className="flex-1 sm:flex-none"
                  >
                    <CheckCircle2 className="h-4 w-4 mr-1" />
                    Aprovar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openPermissionsDialog(user)}
                    className="flex-1 sm:flex-none"
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleOpenDeleteModal(user)}
                    title="Recusar e excluir usuário"
                    className="flex-1 sm:flex-none"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Usuários Ativos ({approvedUsers.length})
          </CardTitle>
          <CardDescription>
            Usuários com acesso aprovado ao sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : approvedUsers.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              Nenhum usuário aprovado ainda
            </p>
          ) : (
            <div className="space-y-3">
              {approvedUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border bg-card gap-3"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                      <span className="text-primary-foreground font-medium">
                        {user.full_name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium truncate">{user.full_name}</p>
                        {getRoleBadge(user.role)}
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {user.permissions.length} permissões
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap ml-14 sm:ml-0">
                    <div
                      className="flex items-center gap-2 px-3 py-1.5 rounded-md border bg-muted/30"
                      title="Ative ou inative o acesso do usuário. Inativar dispara o webhook user.deactivated."
                    >
                      <Switch
                        checked={user.is_approved}
                        onCheckedChange={(v) =>
                          approveMutation.mutate({ userId: user.id, approve: v })
                        }
                        disabled={user.id === currentUser?.id || approveMutation.isPending}
                      />
                      <span
                        className={`text-xs font-medium ${
                          user.is_approved ? "text-emerald-600" : "text-muted-foreground"
                        }`}
                      >
                        {user.is_approved ? "Ativo" : "Inativo"}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => resetPasswordMutation.mutate(user.email)}
                      disabled={resetPasswordMutation.isPending}
                      title="Enviar email de redefinição de senha"
                    >
                      <Mail className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditDialog(user)}
                      title="Editar dados do usuário"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openPermissionsDialog(user)}
                      disabled={user.id === currentUser?.id}
                      className="flex-1 sm:flex-none"
                    >
                      <UserCog className="h-4 w-4 sm:mr-1" />
                      <span className="hidden sm:inline">Permissões</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleOpenDeleteModal(user)}
                      disabled={user.id === currentUser?.id}
                      title="Excluir usuário"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create User Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo Usuário</DialogTitle>
            <DialogDescription>
              Crie um novo usuário. Defina uma senha ou deixe em branco para enviar email de ativação.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-name">Nome Completo *</Label>
              <Input
                id="new-name"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Ex: João Silva"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-email">Email *</Label>
              <Input
                id="new-email"
                type="email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="usuario@exemplo.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-phone">Telefone (WhatsApp)</Label>
              <Input
                id="new-phone"
                type="tel"
                value={newUserPhone}
                onChange={(e) => setNewUserPhone(e.target.value)}
                placeholder="(XX) XXXXX-XXXX"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-password">Senha (opcional)</Label>
              <Input
                id="new-password"
                type="password"
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                placeholder="Deixe vazio para enviar email de ativação"
              />
              <p className="text-xs text-muted-foreground">
                Se definir uma senha, o usuário poderá acessar imediatamente.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Função</Label>
              <Select value={newUserRole} onValueChange={(v) => handleNewUserRoleChange(v as AppRole)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="corretor">Corretor</SelectItem>
                  <SelectItem value="correspondente">Correspondente</SelectItem>
                  <SelectItem value="gerente">Gerente</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newUserRole !== "admin" && (
              <div className="space-y-2">
                <Label>Permissões</Label>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_PERMISSIONS.map((perm) => (
                    <div key={perm.value} className="flex items-center gap-2">
                      <Checkbox
                        id={`new-${perm.value}`}
                        checked={newUserPermissions.includes(perm.value)}
                        onCheckedChange={() => toggleNewUserPermission(perm.value)}
                      />
                      <label htmlFor={`new-${perm.value}`} className="text-sm cursor-pointer">
                        {perm.label}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 justify-end pt-4">
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleCreateUser} disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Criando...
                  </>
                ) : (
                  "Criar Usuário"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Usuário</DialogTitle>
            <DialogDescription>
              Atualize nome, telefone e e-mail de {selectedUser?.full_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nome Completo *</Label>
              <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">Email *</Label>
              <Input id="edit-email" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phone">Telefone (WhatsApp)</Label>
              <Input id="edit-phone" type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="(XX) XXXXX-XXXX" />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditOpen(false)}>Cancelar</Button>
              <Button onClick={handleSaveEdit} disabled={updateUserMutation.isPending}>
                {updateUserMutation.isPending ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Salvando...</>
                ) : "Salvar"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Permissions Dialog */}
      <Dialog open={isPermissionsOpen} onOpenChange={setIsPermissionsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Permissões</DialogTitle>
            <DialogDescription>
              Configure as permissões de acesso para {selectedUser?.full_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Função</label>
              <Select value={editingRole} onValueChange={(v) => setEditingRole(v as AppRole)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="corretor">Corretor</SelectItem>
                  <SelectItem value="correspondente">Correspondente</SelectItem>
                  <SelectItem value="gerente">Gerente</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {editingRole !== "admin" && (
              <div>
                <label className="text-sm font-medium mb-3 block">Permissões de Tela</label>
                <div className="space-y-2">
                  {ALL_PERMISSIONS.map((perm) => (
                    <div key={perm.value} className="flex items-center gap-2">
                      <Checkbox
                        id={perm.value}
                        checked={editingPermissions.includes(perm.value)}
                        onCheckedChange={() => togglePermission(perm.value)}
                      />
                      <label htmlFor={perm.value} className="text-sm cursor-pointer">
                        {perm.label}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {editingRole === "admin" && (
              <p className="text-sm text-muted-foreground bg-muted p-3 rounded-lg">
                Administradores têm acesso total a todas as funcionalidades.
              </p>
            )}

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setIsPermissionsOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSavePermissions} disabled={updatePermissionsMutation.isPending}>
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete User Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={handleCloseDeleteModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              Remover Usuário
            </DialogTitle>
            <DialogDescription>
              <strong>{selectedUser?.full_name}</strong> será removido permanentemente.
            </DialogDescription>
          </DialogHeader>

          {isLoadingAssets ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-4">
              {hasAssets && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5" />
                    <div>
                      <p className="font-medium text-amber-600 dark:text-amber-400">
                        Este usuário possui itens vinculados:
                      </p>
                      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                        {userAssets.leads > 0 && (
                          <li className="flex items-center gap-2">
                            <UserCheck className="h-4 w-4" />
                            {userAssets.leads} {userAssets.leads === 1 ? "lead atribuído" : "leads atribuídos"}
                          </li>
                        )}
                        {userAssets.properties > 0 && (
                          <li className="flex items-center gap-2">
                            <Home className="h-4 w-4" />
                            {userAssets.properties} {userAssets.properties === 1 ? "imóvel" : "imóveis"}
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {hasAssets && (
                <div className="space-y-3">
                  <Label className="text-sm font-medium">O que fazer com esses itens?</Label>
                  <RadioGroup
                    value={deleteAction}
                    onValueChange={(v) => setDeleteAction(v as DeleteAction)}
                    className="space-y-3"
                  >
                    <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer">
                      <RadioGroupItem value="transfer" id="transfer" className="mt-1" />
                      <div className="flex-1">
                        <Label htmlFor="transfer" className="cursor-pointer font-medium">
                          Transferir para outro corretor
                        </Label>
                        <p className="text-xs text-muted-foreground mt-1">
                          Leads e imóveis serão atribuídos a outro usuário
                        </p>
                        {deleteAction === "transfer" && (
                          <Select value={transferToUserId} onValueChange={setTransferToUserId}>
                            <SelectTrigger className="mt-2">
                              <SelectValue placeholder="Selecione um corretor" />
                            </SelectTrigger>
                            <SelectContent>
                              {availableUsersForTransfer.map((user) => (
                                <SelectItem key={user.id} value={user.id}>
                                  {user.full_name} ({user.role})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    </div>

                    <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer">
                      <RadioGroupItem value="redistribute" id="redistribute" className="mt-1" />
                      <div className="flex-1">
                        <Label htmlFor="redistribute" className="cursor-pointer font-medium">
                          Redistribuir (voltar para o pool)
                        </Label>
                        <p className="text-xs text-muted-foreground mt-1">
                          Leads ficam sem atribuição, imóveis sem responsável
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer">
                      <RadioGroupItem value="delete" id="delete" className="mt-1" />
                      <div className="flex-1">
                        <Label htmlFor="delete" className="cursor-pointer font-medium">
                          Apenas excluir
                        </Label>
                        <p className="text-xs text-muted-foreground mt-1">
                          Itens mantêm referência (ficam órfãos)
                        </p>
                      </div>
                    </div>
                  </RadioGroup>
                </div>
              )}

              {!hasAssets && (
                <p className="text-sm text-muted-foreground">
                  Este usuário não possui leads ou imóveis vinculados.
                </p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={handleCloseDeleteModal}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteUser}
              disabled={isDeleting || isLoadingAssets || (deleteAction === "transfer" && !transferToUserId)}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removendo...
                </>
              ) : (
                "Remover Usuário"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
