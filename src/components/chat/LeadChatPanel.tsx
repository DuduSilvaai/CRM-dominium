import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/use-toast";
import { ExternalLink, Save, User, Phone, Mail, Trophy, XCircle, Loader2 } from "lucide-react";
import { formatPhone } from "@/lib/phoneUtils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId: string;
  tenantId?: string;
}

export function LeadChatPanel({ open, onOpenChange, leadId, tenantId }: Props) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<any>({});

  const { data: lead, isLoading, error: leadError } = useQuery({
    queryKey: ["chat-lead-panel", leadId],
    enabled: !!leadId && open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leads")
        .select("*, pipeline_stages:stage_id(id, name, color, pipeline_id, is_won, is_lost)")
        .eq("id", leadId)
        .maybeSingle();
      if (error) {
        console.error("[LeadChatPanel] erro ao carregar lead:", error);
        throw error;
      }
      return data;
    },
  });


  const { data: stages = [] } = useQuery({
    queryKey: ["chat-lead-all-stages", tenantId],
    enabled: !!tenantId && open,
    queryFn: async () => {
      const { data } = await supabase
        .from("pipeline_stages")
        .select("id, name, color, is_won, is_lost, sort_order, pipeline_id, pipelines!inner(id, name, tenant_id)")
        .eq("pipelines.tenant_id", tenantId!)
        .order("pipeline_id")
        .order("sort_order");
      return data || [];
    },
  });

  const groupedStages = (() => {
    const map = new Map<string, { name: string; stages: any[] }>();
    for (const s of stages as any[]) {
      const pid = s.pipeline_id;
      const pname = s.pipelines?.name || "Funil";
      if (!map.has(pid)) map.set(pid, { name: pname, stages: [] });
      map.get(pid)!.stages.push(s);
    }
    return Array.from(map.values());
  })();

  const { data: members = [] } = useQuery({
    queryKey: ["chat-panel-members", tenantId],
    enabled: !!tenantId && open,
    queryFn: async () => {
      const { data: tm } = await supabase
        .from("tenant_members").select("user_id").eq("tenant_id", tenantId!).eq("is_active", true);
      const ids = (tm || []).map((t) => t.user_id);
      if (!ids.length) return [];
      const { data } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      return data || [];
    },
  });

  useEffect(() => {
    if (lead) {
      setForm({
        name: lead.name || "",
        phone: lead.phone || "",
        email: lead.email || "",
        interest: lead.interest || "",
        property_type: lead.property_type || "",
        price_range: lead.price_range || "",
        deal_value: lead.deal_value ?? "",
        assigned_to: lead.assigned_to || "",
        stage_id: lead.stage_id || "",
        status: lead.status || "active",
      });
    }
  }, [lead?.id]);

  const handleStageChange = async (stage_id: string) => {
    const stage = (stages as any[]).find((s) => s.id === stage_id);
    if (!stage) return;
    setForm((f: any) => ({ ...f, stage_id }));
    const updates: any = { stage_id, stage: stage.name, pipeline_id: stage.pipeline_id };
    if (stage.is_won) updates.status = "won";
    else if (stage.is_lost) updates.status = "lost";
    else updates.status = "active";
    const { error } = await supabase.from("leads").update(updates).eq("id", leadId);
    if (error) {
      toast({ title: "Erro ao mover etapa", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Etapa atualizada" });
      qc.invalidateQueries({ queryKey: ["chat-lead-panel", leadId] });
      qc.invalidateQueries({ queryKey: ["chat-conversas"] });
      qc.invalidateQueries({ queryKey: ["leads"] });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase.from("leads").update({
        name: form.name,
        phone: form.phone,
        email: form.email || null,
        interest: form.interest || null,
        property_type: form.property_type || null,
        price_range: form.price_range || null,
        deal_value: form.deal_value === "" ? null : Number(form.deal_value),
        assigned_to: form.assigned_to || null,
      }).eq("id", leadId);
      if (error) throw error;
      toast({ title: "Lead atualizado" });
      qc.invalidateQueries({ queryKey: ["chat-lead-panel", leadId] });
      qc.invalidateQueries({ queryKey: ["chat-conversas"] });
      qc.invalidateQueries({ queryKey: ["leads"] });
    } catch (e: any) {
      toast({ title: "Erro ao salvar", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkStatus = async (status: "won" | "lost") => {
    const { error } = await supabase.from("leads").update({
      status,
      closed_at: new Date().toISOString(),
    }).eq("id", leadId);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: status === "won" ? "Marcado como ganho" : "Marcado como perdido" });
      qc.invalidateQueries({ queryKey: ["chat-lead-panel", leadId] });
      qc.invalidateQueries({ queryKey: ["chat-conversas"] });
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Cartão do lead</SheetTitle>
          <SheetDescription>Edite informações e gerencie a etapa diretamente do chat.</SheetDescription>
        </SheetHeader>

        {isLoading ? (
          <div className="py-12 flex items-center justify-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Carregando...
          </div>
        ) : leadError || !lead ? (
          <div className="py-12 text-center text-sm text-muted-foreground space-y-2">
            <p>Não foi possível carregar este lead.</p>
            {leadError && <p className="text-xs text-destructive">{(leadError as any).message}</p>}
          </div>
        ) : (

          <div className="space-y-5 py-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full border bg-muted flex items-center justify-center font-semibold">
                {(form.name || "?").slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-semibold truncate">{form.name}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                  <Phone className="h-3 w-3" /> {formatPhone(form.phone)}
                </div>
              </div>
              <Badge
                variant={lead.status === "won" ? "default" : lead.status === "lost" ? "destructive" : "secondary"}
                className="ml-auto"
              >
                {lead.status}
              </Badge>
            </div>

            <div className="space-y-2">
              <Label>Etapa atual</Label>
              <Select value={form.stage_id || ""} onValueChange={handleStageChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a etapa" />
                </SelectTrigger>
                <SelectContent>
                  {groupedStages.map((g, gi) => (
                    <SelectGroup key={gi}>
                      <SelectLabel>{g.name}</SelectLabel>
                      {g.stages.map((s: any) => (
                        <SelectItem key={s.id} value={s.id}>
                          <span className="inline-flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                            {s.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={() => handleMarkStatus("won")}>
                <Trophy className="h-4 w-4 mr-1" /> Ganho
              </Button>
              <Button variant="outline" size="sm" className="flex-1" onClick={() => handleMarkStatus("lost")}>
                <XCircle className="h-4 w-4 mr-1" /> Perdido
              </Button>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="space-y-2">
                <Label className="text-xs flex items-center gap-1"><User className="h-3 w-3" /> Nome</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <Label className="text-xs">Telefone</Label>
                  <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs flex items-center gap-1"><Mail className="h-3 w-3" /> Email</Label>
                  <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <Label className="text-xs">Tipo de imóvel</Label>
                  <Input value={form.property_type} onChange={(e) => setForm({ ...form, property_type: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Faixa de preço</Label>
                  <Input value={form.price_range} onChange={(e) => setForm({ ...form, price_range: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Valor do negócio (R$)</Label>
                <Input type="number" value={form.deal_value}
                  onChange={(e) => setForm({ ...form, deal_value: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Responsável</Label>
                <Select value={form.assigned_to || "none"} onValueChange={(v) => setForm({ ...form, assigned_to: v === "none" ? "" : v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhum</SelectItem>
                    {members.map((m: any) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Interesse / observação</Label>
                <Textarea rows={3} value={form.interest} onChange={(e) => setForm({ ...form, interest: e.target.value })} />
              </div>
            </div>

            <div className="flex gap-2 pt-2 sticky bottom-0 bg-background pb-2">
              <Button onClick={handleSave} disabled={saving} className="flex-1">
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                Salvar
              </Button>
              <Button variant="outline" onClick={() => navigate(`/funil?lead=${leadId}`)}>
                <ExternalLink className="h-4 w-4 mr-1" /> Funil
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
