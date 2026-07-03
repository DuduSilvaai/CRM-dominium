import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Loader2, Plus, Webhook, Trash2, Pencil, Play, RefreshCw, Copy, Check, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { toast } from "@/hooks/use-toast";

interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  secret: string;
  is_active: boolean;
  events: string[];
  headers: Record<string, string>;
  created_at: string;
  last_triggered_at: string | null;
}

const AVAILABLE_EVENTS = [
  { id: "lead.created", label: "Lead criado", description: "Quando um novo lead é cadastrado" },
  { id: "lead.updated", label: "Lead atualizado", description: "Quando dados de um lead são alterados" },
  { id: "lead.stage_changed", label: "Lead mudou de etapa", description: "Quando um lead muda de etapa no funil" },
  { id: "lead.won", label: "Lead ganho", description: "Quando um lead é marcado como ganho" },
  { id: "lead.lost", label: "Lead perdido", description: "Quando um lead é marcado como perdido" },
  { id: "lead.assigned", label: "Lead atribuído", description: "Quando um lead é atribuído a um corretor" },
  { id: "appointment.created", label: "Visita agendada", description: "Quando uma visita é agendada para um lead" },
  { id: "appointment.reminder_24h", label: "Lembrete 24h antes da visita", description: "Lembrete automático 24 horas antes da visita" },
  { id: "appointment.reminder_2h", label: "Lembrete 2h antes da visita", description: "Lembrete automático 2 horas antes da visita" },
  { id: "property.created", label: "Imóvel criado", description: "Quando um novo imóvel é cadastrado" },
  { id: "property.updated", label: "Imóvel atualizado", description: "Quando dados de um imóvel são alterados" },
  { id: "user.created", label: "Usuário criado", description: "Quando um novo usuário é cadastrado" },
  { id: "user.approved", label: "Usuário aprovado", description: "Quando um usuário é aprovado" },
  { id: "user.deactivated", label: "Usuário inativado", description: "Quando a aprovação de um usuário é revogada" },
  { id: "user.deleted", label: "Usuário excluído", description: "Quando um usuário é excluído da empresa" },
];

export function WebhookSettings() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookEndpoint | null>(null);
  const [copiedSecret, setCopiedSecret] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    url: "",
    secret: "",
    events: [] as string[],
  });

  useEffect(() => {
    fetchWebhooks();
  }, []);

  const fetchWebhooks = async () => {
    try {
      const { data, error } = await supabase
        .from("webhook_endpoints")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setWebhooks((data as WebhookEndpoint[]) || []);
    } catch (error) {
      console.error("Error fetching webhooks:", error);
      toast({
        title: "Erro ao carregar webhooks",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const generateSecret = () => {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return "whsec_" + Array.from(array, byte => byte.toString(16).padStart(2, "0")).join("");
  };

  const openCreateDialog = () => {
    setEditingWebhook(null);
    setFormData({
      name: "",
      url: "",
      secret: generateSecret(),
      events: [],
    });
    setDialogOpen(true);
  };

  const openEditDialog = (webhook: WebhookEndpoint) => {
    setEditingWebhook(webhook);
    setFormData({
      name: webhook.name,
      url: webhook.url,
      secret: webhook.secret,
      events: webhook.events,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.url || formData.events.length === 0) {
      toast({
        title: "Preencha todos os campos obrigatórios",
        description: "Nome, URL e pelo menos um evento são necessários",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      if (editingWebhook) {
        const { error } = await supabase
          .from("webhook_endpoints")
          .update({
            name: formData.name,
            url: formData.url,
            secret: formData.secret,
            events: formData.events,
          })
          .eq("id", editingWebhook.id);

        if (error) throw error;
        toast({ title: "Webhook atualizado com sucesso!" });
      } else {
        const { error } = await supabase
          .from("webhook_endpoints")
          .insert({
            name: formData.name,
            url: formData.url,
            secret: formData.secret,
            events: formData.events,
            created_by: user?.id,
            tenant_id: currentTenant!.id,
          });

        if (error) throw error;
        toast({ title: "Webhook criado com sucesso!" });
      }

      setDialogOpen(false);
      fetchWebhooks();
    } catch (error) {
      console.error("Error saving webhook:", error);
      toast({
        title: "Erro ao salvar webhook",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleWebhook = async (webhook: WebhookEndpoint) => {
    try {
      const { error } = await supabase
        .from("webhook_endpoints")
        .update({ is_active: !webhook.is_active })
        .eq("id", webhook.id);

      if (error) throw error;
      
      setWebhooks(prev => 
        prev.map(w => w.id === webhook.id ? { ...w, is_active: !w.is_active } : w)
      );
      
      toast({
        title: webhook.is_active ? "Webhook desativado" : "Webhook ativado",
      });
    } catch (error) {
      console.error("Error toggling webhook:", error);
      toast({
        title: "Erro ao alterar status",
        variant: "destructive",
      });
    }
  };

  const deleteWebhook = async (webhookId: string) => {
    try {
      const { error } = await supabase
        .from("webhook_endpoints")
        .delete()
        .eq("id", webhookId);

      if (error) throw error;
      
      setWebhooks(prev => prev.filter(w => w.id !== webhookId));
      toast({ title: "Webhook excluído com sucesso!" });
    } catch (error) {
      console.error("Error deleting webhook:", error);
      toast({
        title: "Erro ao excluir webhook",
        variant: "destructive",
      });
    }
  };

  const testWebhook = async (webhook: WebhookEndpoint) => {
    setTesting(webhook.id);
    try {
      const { data, error } = await supabase.functions.invoke("test-webhook", {
        body: { webhookId: webhook.id, event: webhook.events?.[0] },
      });

      if (error) throw error;

      if (data?.success) {
        toast({
          title: "Teste enviado com sucesso!",
          description: `Evento: ${data.event} • HTTP ${data.status}`,
        });
        setWebhooks((prev) =>
          prev.map((w) =>
            w.id === webhook.id
              ? { ...w, last_triggered_at: new Date().toISOString() }
              : w
          )
        );
      } else {
        const detail = data?.error
          ? `Erro de rede: ${data.error}`
          : `HTTP ${data?.status ?? "?"}${
              data?.response ? ` — ${String(data.response).slice(0, 200)}` : ""
            }`;
        toast({
          title: "Webhook respondeu com erro",
          description: detail,
          variant: "destructive",
        });
      }
    } catch (error: any) {
      console.error("Error testing webhook:", error);
      toast({
        title: "Erro ao testar webhook",
        description: error?.message || "Não foi possível executar o teste",
        variant: "destructive",
      });
    } finally {
      setTesting(null);
    }
  };


  const copySecret = (secret: string) => {
    navigator.clipboard.writeText(secret);
    setCopiedSecret(secret);
    setTimeout(() => setCopiedSecret(null), 2000);
    toast({ title: "Secret copiado!" });
  };

  const toggleEvent = (eventId: string) => {
    setFormData(prev => ({
      ...prev,
      events: prev.events.includes(eventId)
        ? prev.events.filter(e => e !== eventId)
        : [...prev.events, eventId],
    }));
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Nunca";
    return new Date(dateString).toLocaleString("pt-BR");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="h-5 w-5" />
              Webhooks de Saída
            </CardTitle>
            <CardDescription>
              Configure URLs que serão notificadas quando eventos ocorrerem no sistema
            </CardDescription>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreateDialog}>
                <Plus className="h-4 w-4 mr-2" />
                Adicionar Webhook
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingWebhook ? "Editar Webhook" : "Novo Webhook"}
                </DialogTitle>
                <DialogDescription>
                  Configure a URL e os eventos que dispararão este webhook
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Nome *</Label>
                  <Input
                    id="name"
                    placeholder="Ex: N8N - Notificação de Leads"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="url">URL de destino *</Label>
                  <Input
                    id="url"
                    type="url"
                    placeholder="https://n8n.meusite.com/webhook/abc"
                    value={formData.url}
                    onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="secret">Secret (para verificação)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="secret"
                      value={formData.secret}
                      onChange={(e) => setFormData(prev => ({ ...prev, secret: e.target.value }))}
                      className="font-mono text-sm"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setFormData(prev => ({ ...prev, secret: generateSecret() }))}
                      title="Gerar novo secret"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => copySecret(formData.secret)}
                      title="Copiar secret"
                    >
                      {copiedSecret === formData.secret ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Use este secret para verificar a autenticidade das requisições
                  </p>
                </div>

                <div className="space-y-3">
                  <Label>Eventos que disparam este webhook *</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 border rounded-lg bg-muted/30">
                    {AVAILABLE_EVENTS.map((event) => (
                      <div
                        key={event.id}
                        className="flex items-start space-x-3 p-2 rounded hover:bg-muted/50 transition-colors"
                      >
                        <Checkbox
                          id={event.id}
                          checked={formData.events.includes(event.id)}
                          onCheckedChange={() => toggleEvent(event.id)}
                        />
                        <div className="grid gap-0.5 leading-none">
                          <label
                            htmlFor={event.id}
                            className="text-sm font-medium cursor-pointer"
                          >
                            {event.label}
                          </label>
                          <p className="text-xs text-muted-foreground">
                            {event.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={handleSave} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {editingWebhook ? "Salvar Alterações" : "Criar Webhook"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {webhooks.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Webhook className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Nenhum webhook configurado</p>
            <p className="text-sm">Clique em "Adicionar Webhook" para começar</p>
          </div>
        ) : (
          <div className="space-y-4">
            {webhooks.map((webhook) => (
              <div
                key={webhook.id}
                className={`p-4 border rounded-lg transition-colors ${
                  webhook.is_active ? "bg-card" : "bg-muted/30 opacity-75"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <div
                        className={`h-2 w-2 rounded-full ${
                          webhook.is_active ? "bg-green-500" : "bg-muted-foreground"
                        }`}
                      />
                      <h4 className="font-medium truncate">{webhook.name}</h4>
                      {!webhook.is_active && (
                        <Badge variant="secondary" className="text-xs">
                          Inativo
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground truncate flex items-center gap-1">
                      <ExternalLink className="h-3 w-3" />
                      {webhook.url}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {webhook.events.map((event) => (
                        <Badge key={event} variant="outline" className="text-xs">
                          {event}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Último disparo: {formatDate(webhook.last_triggered_at)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Switch
                      checked={webhook.is_active}
                      onCheckedChange={() => toggleWebhook(webhook)}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => testWebhook(webhook)}
                      disabled={testing === webhook.id}
                      title="Testar webhook"
                    >
                      {testing === webhook.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => openEditDialog(webhook)}
                      title="Editar"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" size="icon" title="Excluir">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Excluir webhook?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Esta ação não pode ser desfeita. O webhook "{webhook.name}" será
                            permanentemente removido.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteWebhook(webhook.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Excluir
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 p-4 bg-muted/30 rounded-lg">
          <h4 className="font-medium mb-2">Como funciona?</h4>
          <p className="text-sm text-muted-foreground mb-3">
            Quando um evento ocorre no sistema, enviamos uma requisição POST para a URL configurada com o seguinte payload:
          </p>
          <pre className="text-xs bg-muted p-3 rounded overflow-x-auto">
{`{
  "event": "lead.created",
  "timestamp": "2024-01-15T10:30:00Z",
  "data": {
    "id": "uuid-do-lead",
    "name": "João Silva",
    "phone": "+5511999999999",
    ...
  }
}`}
          </pre>
          <p className="text-xs text-muted-foreground mt-2">
            O header <code className="bg-muted px-1 rounded">X-Webhook-Signature</code> contém a assinatura HMAC-SHA256 para verificação.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
