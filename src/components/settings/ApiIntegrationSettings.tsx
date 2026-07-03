import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { 
  Loader2, 
  Plus, 
  Key, 
  Copy, 
  Trash2, 
  ExternalLink,
  Clock,
  CheckCircle2,
  XCircle,
  Shield
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Link } from "react-router-dom";

type ApiKey = {
  id: string;
  name: string;
  key_preview: string;
  permissions: string[];
  is_active: boolean;
  created_at: string;
  last_used_at: string | null;
};

const PERMISSIONS = [
  { id: "leads", label: "Leads", description: "Criar, ler, atualizar e deletar leads" },
  { id: "properties", label: "Imóveis", description: "Gerenciar imóveis/empreendimentos" },
  { id: "construtoras", label: "Construtoras", description: "Gerenciar construtoras" },
  { id: "webhooks", label: "Webhooks", description: "Receber notificações via webhook" },
];

export function ApiIntegrationSettings() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const queryClient = useQueryClient();
  
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedKeyId, setSelectedKeyId] = useState<string | null>(null);
  const [newKeyName, setNewKeyName] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(["leads"]);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);

  const { data: apiKeys, isLoading } = useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_keys")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as ApiKey[];
    },
  });

  const createKeyMutation = useMutation({
    mutationFn: async () => {
      const rawKey = `crm_${crypto.randomUUID().replace(/-/g, "")}`;
      const keyPreview = `****${rawKey.slice(-6)}`;
      
      const encoder = new TextEncoder();
      const data = encoder.encode(rawKey);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const keyHash = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

      const { error } = await supabase
        .from("api_keys")
        .insert({
          name: newKeyName,
          key_hash: keyHash,
          key_preview: keyPreview,
          permissions: selectedPermissions,
          created_by: user?.id,
          tenant_id: currentTenant!.id,
        });

      if (error) throw error;
      return rawKey;
    },
    onSuccess: (key) => {
      setGeneratedKey(key);
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success("Chave API criada com sucesso!");
    },
    onError: (error: any) => {
      toast.error("Erro ao criar chave: " + error.message);
    },
  });

  const toggleKeyMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from("api_keys")
        .update({ is_active: isActive })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success("Status da chave atualizado!");
    },
    onError: (error: any) => {
      toast.error("Erro ao atualizar chave: " + error.message);
    },
  });

  const deleteKeyMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("api_keys")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success("Chave deletada com sucesso!");
      setIsDeleteDialogOpen(false);
      setSelectedKeyId(null);
    },
    onError: (error: any) => {
      toast.error("Erro ao deletar chave: " + error.message);
    },
  });

  const handleCreateKey = () => {
    if (!newKeyName.trim()) {
      toast.error("Nome da chave é obrigatório");
      return;
    }
    if (selectedPermissions.length === 0) {
      toast.error("Selecione pelo menos uma permissão");
      return;
    }
    createKeyMutation.mutate();
  };

  const handleCopyKey = async (key: string) => {
    await navigator.clipboard.writeText(key);
    toast.success("Chave copiada para a área de transferência!");
  };

  const resetCreateDialog = () => {
    setNewKeyName("");
    setSelectedPermissions(["leads"]);
    setGeneratedKey(null);
    setIsCreateDialogOpen(false);
  };

  const togglePermission = (permission: string) => {
    setSelectedPermissions(prev => 
      prev.includes(permission) 
        ? prev.filter(p => p !== permission)
        : [...prev, permission]
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Chaves de API</h3>
          <p className="text-sm text-muted-foreground">
            Gerencie suas chaves de API para integrações externas
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild size="sm">
            <Link to="/api-docs" className="gap-2">
              <ExternalLink className="h-4 w-4" />
              Docs
            </Link>
          </Button>
          <Button onClick={() => setIsCreateDialogOpen(true)} className="gap-2" size="sm">
            <Plus className="h-4 w-4" />
            Nova Chave
          </Button>
        </div>
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <Shield className="h-10 w-10 text-primary shrink-0" />
            <div>
              <h3 className="font-semibold mb-1">Integração via API</h3>
              <p className="text-sm text-muted-foreground">
                Use as chaves para integrar com n8n, Zapier ou seus próprios sistemas.
              </p>
              <div className="flex gap-2 mt-3">
                <Badge variant="secondary">REST API</Badge>
                <Badge variant="secondary">Webhooks</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Suas Chaves de API
          </CardTitle>
          <CardDescription>
            Gerencie e monitore suas chaves de acesso
          </CardDescription>
        </CardHeader>
        <CardContent>
          {apiKeys && apiKeys.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Chave</TableHead>
                  <TableHead>Permissões</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Último Uso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {apiKeys.map((key) => (
                  <TableRow key={key.id}>
                    <TableCell className="font-medium">{key.name}</TableCell>
                    <TableCell>
                      <code className="text-sm bg-muted px-2 py-1 rounded">
                        {key.key_preview}
                      </code>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {key.permissions.map((perm) => (
                          <Badge key={perm} variant="outline" className="text-xs">
                            {perm}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={key.is_active ?? true}
                          onCheckedChange={(checked) => 
                            toggleKeyMutation.mutate({ id: key.id, isActive: checked })
                          }
                        />
                        {key.is_active ? (
                          <Badge variant="default" className="bg-green-500 hover:bg-green-600">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Ativa
                          </Badge>
                        ) : (
                          <Badge variant="secondary">
                            <XCircle className="h-3 w-3 mr-1" />
                            Inativa
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {key.last_used_at ? (
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {format(new Date(key.last_used_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">Nunca usada</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setSelectedKeyId(key.id);
                          setIsDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8">
              <Key className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Nenhuma chave criada</h3>
              <p className="text-muted-foreground mb-4">
                Crie sua primeira chave de API para começar a integrar
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)} className="gap-2">
                <Plus className="h-4 w-4" />
                Criar Primeira Chave
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Key Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={resetCreateDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {generatedKey ? "Chave Criada com Sucesso!" : "Criar Nova Chave de API"}
            </DialogTitle>
            <DialogDescription>
              {generatedKey 
                ? "Copie sua chave agora. Ela não será exibida novamente."
                : "Configure o nome e as permissões da nova chave."
              }
            </DialogDescription>
          </DialogHeader>

          {generatedKey ? (
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg">
                <Label className="text-xs text-muted-foreground mb-2 block">Sua Chave de API</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-sm font-mono break-all">{generatedKey}</code>
                  <Button size="icon" variant="outline" onClick={() => handleCopyKey(generatedKey)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                <p className="text-sm text-destructive">
                  ⚠️ Guarde esta chave em um local seguro.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={resetCreateDialog} className="w-full">
                  Entendi, fechar
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="keyName">Nome da Chave</Label>
                <Input
                  id="keyName"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="Ex: n8n Production, Zapier"
                />
              </div>

              <div className="space-y-3">
                <Label>Permissões</Label>
                {PERMISSIONS.map((perm) => (
                  <div key={perm.id} className="flex items-start gap-3">
                    <Checkbox
                      id={perm.id}
                      checked={selectedPermissions.includes(perm.id)}
                      onCheckedChange={() => togglePermission(perm.id)}
                    />
                    <div className="grid gap-1">
                      <Label htmlFor={perm.id} className="cursor-pointer font-medium">
                        {perm.label}
                      </Label>
                      <p className="text-xs text-muted-foreground">{perm.description}</p>
                    </div>
                  </div>
                ))}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={resetCreateDialog}>
                  Cancelar
                </Button>
                <Button 
                  onClick={handleCreateKey} 
                  disabled={createKeyMutation.isPending}
                  className="gap-2"
                >
                  {createKeyMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Criar Chave
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deletar Chave de API?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Todas as integrações que usam esta chave deixarão de funcionar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => selectedKeyId && deleteKeyMutation.mutate(selectedKeyId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteKeyMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Deletar"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
