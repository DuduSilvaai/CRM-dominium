import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, QrCode, RefreshCw, Trash2, Smartphone, History, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/use-toast";

export function WhatsAppSettings() {
  const { currentTenant } = useTenant();
  const { user } = useAuth();
  const { isAdmin, isManager } = usePermissions();
  const tenantId = currentTenant?.id;
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState<string | null>(null);
  const [qrData, setQrData] = useState<{ qr?: string; status?: string }>({});
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [historyDays, setHistoryDays] = useState<string>("7");
  const [autoImport, setAutoImport] = useState(true);

  const canSeeAll = isAdmin || isManager;
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
  const webhookBase = `https://${projectId}.supabase.co/functions/v1/whatsapp-webhook`;

  const { data: conexoes = [] } = useQuery({
    queryKey: ["wa-conexoes-settings", tenantId, user?.id, canSeeAll],
    enabled: !!tenantId,
    queryFn: async () => {
      let q: any = (supabase as any).from("whatsapp_conexoes").select("*").eq("tenant_id", tenantId);
      if (!canSeeAll) q = q.eq("user_id", user!.id);
      const { data } = await q.order("created_at", { ascending: false });
      return data || [];
    },
  });

  const [form, setForm] = useState({
    display_name: "", provider: "evolution" as "evolution" | "zapi",
    host: "", api_key: "", instance: "", instance_id: "", token: "", client_token: "",
  });

  const handleCreate = async () => {
    if (!form.display_name.trim()) return toast({ title: "Nome obrigatório", variant: "destructive" });
    const config: any = {};
    if (form.provider === "evolution") {
      if (!form.host || !form.api_key) return toast({ title: "Host e API key obrigatórios", variant: "destructive" });
      config.host = form.host; config.api_key = form.api_key; config.instance = form.instance.trim() || undefined;
    } else {
      if (!form.instance_id || !form.token) return toast({ title: "Instance e token obrigatórios", variant: "destructive" });
      config.instance_id = form.instance_id; config.token = form.token; config.client_token = form.client_token;
    }
    const { data, error } = await (supabase as any).from("whatsapp_conexoes").insert({
      tenant_id: tenantId, user_id: user!.id, provider: form.provider,
      display_name: form.display_name, config, status: "disconnected",
    }).select().single();
    if (error) return toast({ title: "Erro", description: error.message, variant: "destructive" });
    setDialogOpen(false);
    setForm({ display_name: "", provider: "evolution", host: "", api_key: "", instance: "", instance_id: "", token: "", client_token: "" });
    qc.invalidateQueries({ queryKey: ["wa-conexoes-settings"] });
    handleConnect(data.id);
  };

  const handleConnect = async (id: string) => {
    setQrOpen(id);
    setQrData({});
    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-connect", { body: { conexao_id: id } });
      if (error) throw error;
      const status = (data as any).status;
      setQrData({ qr: (data as any).qr_code, status });
      if (status === "error") {
        toast({ title: "Erro do provedor", description: (data as any).error || "Falha ao gerar QR", variant: "destructive" });
      } else if (status === "connected") {
        toast({ title: "Conectado", description: "WhatsApp pronto para receber mensagens." });
        if (autoImport) {
          // dispara importação em background
          handleSyncHistory(id, Number(historyDays) || 7, true);
        }
      }
      qc.invalidateQueries({ queryKey: ["wa-conexoes-settings"] });
    } catch (e: any) {
      toast({ title: "Erro ao conectar", description: e.message, variant: "destructive" });
    }
  };

  const handleSyncHistory = async (id: string, days = 7, silent = false) => {
    setSyncingId(id);
    if (!silent) toast({ title: "Importando histórico...", description: `Últimos ${days} dias.` });
    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-sync-history", { body: { conexao_id: id, days } });
      if (error) throw error;
      const d: any = data || {};
      toast({
        title: "Histórico importado",
        description: `${d.conversas_novas || 0} conversa(s) e ${d.mensagens_importadas || 0} mensagem(ns).`,
      });
      qc.invalidateQueries({ queryKey: ["wa-conexoes-settings"] });
    } catch (e: any) {
      toast({ title: "Falha ao importar", description: e.message, variant: "destructive" });
    } finally {
      setSyncingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Remover esta conexão?")) return;
    await (supabase as any).from("whatsapp_conexoes").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["wa-conexoes-settings"] });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2"><Smartphone className="h-5 w-5" /> Conexões WhatsApp</span>
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Nova conexão
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          URL do webhook (configure no provedor): <code className="bg-muted px-1 rounded text-xs">{webhookBase}/{`{conexao_id}`}</code>
        </p>

        <div className="flex items-end gap-3 rounded-md border p-3 bg-muted/30">
          <div className="flex-1">
            <Label className="text-xs">Importar histórico ao conectar</Label>
            <p className="text-[11px] text-muted-foreground">
              Ao conectar uma conta, puxa automaticamente as conversas dos últimos N dias.
            </p>
          </div>
          <div className="w-32">
            <Label className="text-xs">Dias</Label>
            <Select value={historyDays} onValueChange={setHistoryDays}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 dia</SelectItem>
                <SelectItem value="3">3 dias</SelectItem>
                <SelectItem value="7">7 dias (padrão)</SelectItem>
                <SelectItem value="15">15 dias</SelectItem>
                <SelectItem value="30">30 dias</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" variant={autoImport ? "default" : "outline"} onClick={() => setAutoImport((v) => !v)}>
            {autoImport ? "Auto: ON" : "Auto: OFF"}
          </Button>
        </div>

        {conexoes.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhuma conexão configurada</p>
        )}
        {conexoes.map((c: any) => (
          <Card key={c.id}>
            <CardContent className="p-4 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="font-medium">{c.display_name}</div>
                <div className="text-xs text-muted-foreground">
                  {c.provider} {c.phone_number && `· ${c.phone_number}`}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1 break-all">
                  Webhook: {webhookBase}/{c.id}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={c.status === "connected" ? "default" : c.status === "qr" ? "secondary" : "outline"}>
                  {c.status}
                </Badge>
                <Button size="sm" variant="outline" onClick={() => handleConnect(c.id)}>
                  <QrCode className="h-3 w-3 mr-1" /> {c.status === "connected" ? "Reconectar" : "Conectar"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={syncingId === c.id || c.status !== "connected"}
                  onClick={() => handleSyncHistory(c.id, Number(historyDays) || 7)}
                  title="Importa as conversas do provedor para o sistema"
                >
                  {syncingId === c.id
                    ? <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    : <History className="h-3 w-3 mr-1" />}
                  Importar {historyDays}d
                </Button>
                <Button size="icon" variant="ghost" onClick={() => handleDelete(c.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}


        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nova conexão WhatsApp</DialogTitle>
              <DialogDescription>
                Para Evolution, informe a URL base da API. Se você colar a URL com <code>/manager</code>, o sistema tentará ajustar automaticamente.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div>
                <Label>Nome</Label>
                <Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} placeholder="Ex: Meu WhatsApp" />
              </div>
              <div>
                <Label>Provedor</Label>
                <Select value={form.provider} onValueChange={(v) => setForm({ ...form, provider: v as any })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="evolution">Evolution API</SelectItem>
                    <SelectItem value="zapi">Z-API</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.provider === "evolution" ? (
                <>
                  <div><Label>Host</Label><Input value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} placeholder="https://evolution.seu-dominio.com" /></div>
                  <div><Label>API Key</Label><Input type="password" value={form.api_key} onChange={(e) => setForm({ ...form, api_key: e.target.value })} /></div>
                  <div><Label>Nome da instância (opcional)</Label><Input value={form.instance} onChange={(e) => setForm({ ...form, instance: e.target.value })} placeholder="Ex: dominium-joao" /></div>
                </>
              ) : (
                <>
                  <div><Label>Instance ID</Label><Input value={form.instance_id} onChange={(e) => setForm({ ...form, instance_id: e.target.value })} /></div>
                  <div><Label>Token</Label><Input type="password" value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} /></div>
                  <div><Label>Client-Token (opcional)</Label><Input type="password" value={form.client_token} onChange={(e) => setForm({ ...form, client_token: e.target.value })} /></div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreate}>Criar e conectar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!qrOpen} onOpenChange={(v) => { if (!v) setQrOpen(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Escaneie o QR Code</DialogTitle>
              <DialogDescription>
                Se o QR não aparecer, atualize para solicitar um novo código ao provedor.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4 flex flex-col items-center gap-3">
              {!qrData.qr && qrData.status !== "connected" && (
                <div className="text-sm text-muted-foreground">Gerando QR code...</div>
              )}
              {qrData.qr && (
                <img src={qrData.qr.startsWith("data:") || qrData.qr.startsWith("http") ? qrData.qr : `data:image/png;base64,${qrData.qr}`} alt="QR" className="w-64 h-64" />
              )}
              {qrData.status === "connected" && (
                <p className="text-sm text-center text-green-600">Conectado!</p>
              )}
              <Button variant="outline" size="sm" onClick={() => qrOpen && handleConnect(qrOpen)}>
                <RefreshCw className="h-3 w-3 mr-1" /> Atualizar
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                Abra WhatsApp no celular → Aparelhos conectados → Conectar um aparelho
              </p>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
