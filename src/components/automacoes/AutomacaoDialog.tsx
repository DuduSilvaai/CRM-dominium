import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "@/components/ui/use-toast";

interface Passo {
  id?: string;
  delay_valor: number;
  delay_unidade: "horas" | "dias";
  mensagem: string;
  on_reply: "nada" | "cancelar" | "mover_etapa";
  on_reply_stage_id?: string | null;
  on_no_reply: "nada" | "mover_etapa";
  on_no_reply_stage_id?: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  automacao: any | null;
  tenantId: string;
  onSaved: () => void;
}

export function AutomacaoDialog({ open, onOpenChange, automacao, tenantId, onSaved }: Props) {
  const [nome, setNome] = useState("");
  const [pipelineId, setPipelineId] = useState<string>("");
  const [stageId, setStageId] = useState<string>("");
  const [passos, setPassos] = useState<Passo[]>([{
    delay_valor: 24, delay_unidade: "horas", mensagem: "Olá {{lead.nome}}!",
    on_reply: "cancelar", on_no_reply: "nada",
  }]);
  const [saving, setSaving] = useState(false);

  const { data: pipelines = [] } = useQuery({
    queryKey: ["pipelines-all", tenantId],
    queryFn: async () => {
      const { data } = await supabase.from("pipelines").select("id, name").eq("tenant_id", tenantId);
      return data || [];
    },
  });

  const { data: stages = [] } = useQuery({
    queryKey: ["pipeline-stages-all", tenantId, pipelineId],
    enabled: !!pipelineId,
    queryFn: async () => {
      const { data, error } = await supabase.from("pipeline_stages")
        .select("id, name, sort_order").eq("pipeline_id", pipelineId).order("sort_order", { ascending: true });
      if (error) console.error("Erro ao carregar etapas:", error);
      return data || [];
    },
  });

  const { data: allStages = [] } = useQuery({
    queryKey: ["all-pipeline-stages", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase.from("pipeline_stages")
        .select("id, name, sort_order, pipeline_id, pipelines!inner(id, name, tenant_id)")
        .eq("pipelines.tenant_id", tenantId)
        .order("sort_order", { ascending: true });
      if (error) console.error("Erro ao carregar todas as etapas:", error);
      return data || [];
    },
  });

  const groupedStages = (() => {
    const acc: Record<string, { name: string; stages: any[] }> = {};
    for (const s of allStages as any[]) {
      const pid = s.pipeline_id;
      if (!acc[pid]) acc[pid] = { name: s.pipelines?.name || "Funil", stages: [] };
      acc[pid].stages.push(s);
    }
    return Object.values(acc);
  })();

  useEffect(() => {
    if (automacao) {
      setNome(automacao.nome);
      setPipelineId(automacao.pipeline_id || "");
      setStageId(automacao.stage_id || "");
      (async () => {
        const { data } = await (supabase as any).from("automacao_passos")
          .select("*").eq("automacao_id", automacao.id).order("ordem");
        setPassos(data?.length ? data : passos);
      })();
    }
  }, [automacao?.id]);

  const updatePasso = (i: number, patch: Partial<Passo>) => {
    setPassos((p) => p.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  };

  const movePasso = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= passos.length) return;
    const next = [...passos];
    [next[i], next[j]] = [next[j], next[i]];
    setPassos(next);
  };

  const addPasso = () => {
    if (passos.length >= 20) return;
    setPassos([...passos, {
      delay_valor: 24, delay_unidade: "horas", mensagem: "",
      on_reply: "cancelar", on_no_reply: "nada",
    }]);
  };

  const removePasso = (i: number) => {
    if (passos.length <= 1) return;
    setPassos(passos.filter((_, idx) => idx !== i));
  };

  const handleSave = async () => {
    if (!nome.trim() || !pipelineId || !stageId) {
      toast({ title: "Preencha nome, funil e etapa", variant: "destructive" });
      return;
    }
    if (passos.some((p) => !p.mensagem.trim())) {
      toast({ title: "Todos os passos precisam de mensagem", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      let automacaoId = automacao?.id;
      if (automacaoId) {
        await (supabase as any).from("automacoes").update({
          nome, pipeline_id: pipelineId, stage_id: stageId,
        }).eq("id", automacaoId);
        await (supabase as any).from("automacao_passos").delete().eq("automacao_id", automacaoId);
      } else {
        const { data, error } = await (supabase as any).from("automacoes").insert({
          tenant_id: tenantId, nome, gatilho: "stage_enter",
          pipeline_id: pipelineId, stage_id: stageId, ativo: true,
        }).select().single();
        if (error) throw error;
        automacaoId = data.id;
      }

      const rows = passos.map((p, i) => ({
        automacao_id: automacaoId,
        ordem: i + 1,
        delay_valor: p.delay_valor,
        delay_unidade: p.delay_unidade,
        mensagem: p.mensagem,
        on_reply: p.on_reply,
        on_reply_stage_id: p.on_reply === "mover_etapa" ? p.on_reply_stage_id : null,
        on_no_reply: i === passos.length - 1 ? p.on_no_reply : "nada",
        on_no_reply_stage_id: i === passos.length - 1 && p.on_no_reply === "mover_etapa" ? p.on_no_reply_stage_id : null,
      }));
      const { error: e2 } = await (supabase as any).from("automacao_passos").insert(rows);
      if (e2) throw e2;

      toast({ title: "Automação salva" });
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Erro ao salvar", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{automacao ? "Editar" : "Nova"} Automação</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-2">
          <Card><CardContent className="p-4 space-y-3">
            <div>
              <Label>Nome</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Boas-vindas" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Funil</Label>
                <Select value={pipelineId} onValueChange={setPipelineId}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {pipelines.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Etapa gatilho</Label>
                <Select value={stageId} onValueChange={setStageId} disabled={!pipelineId}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {stages.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent></Card>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Mensagens ({passos.length}/20)</h3>
              <Button size="sm" variant="outline" onClick={addPasso} disabled={passos.length >= 20}>
                <Plus className="h-3 w-3 mr-1" /> Adicionar passo
              </Button>
            </div>

            {passos.map((p, i) => (
              <Card key={i}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Passo {i + 1}</span>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => movePasso(i, -1)} disabled={i === 0}>
                        <ArrowUp className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => movePasso(i, 1)} disabled={i === passos.length - 1}>
                        <ArrowDown className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => removePasso(i)} disabled={passos.length <= 1}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Esperar</Label>
                      <Input type="number" min={1} value={p.delay_valor}
                        onChange={(e) => updatePasso(i, { delay_valor: Number(e.target.value) || 1 })} />
                    </div>
                    <div>
                      <Label>Unidade</Label>
                      <Select value={p.delay_unidade} onValueChange={(v) => updatePasso(i, { delay_unidade: v as any })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="horas">Horas</SelectItem>
                          <SelectItem value="dias">Dias</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label>Mensagem</Label>
                    <Textarea rows={4} value={p.mensagem}
                      onChange={(e) => updatePasso(i, { mensagem: e.target.value })}
                      placeholder="Olá {{lead.nome}}, ..." />
                    <p className="text-xs text-muted-foreground mt-1">
                      Variáveis: {`{{lead.nome}}`}, {`{{lead.telefone}}`}, {`{{lead.email}}`}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Se o lead responder</Label>
                      <Select value={p.on_reply} onValueChange={(v) => updatePasso(i, { on_reply: v as any })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="nada">Não fazer nada</SelectItem>
                          <SelectItem value="cancelar">Cancelar sequência</SelectItem>
                          <SelectItem value="mover_etapa">Mover para etapa</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {p.on_reply === "mover_etapa" && (
                      <div>
                        <Label>Etapa destino</Label>
                        <Select value={p.on_reply_stage_id || ""} onValueChange={(v) => updatePasso(i, { on_reply_stage_id: v })}>
                          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent>
                            {groupedStages.map((g, gi) => (
                              <SelectGroup key={gi}>
                                <SelectLabel>{g.name}</SelectLabel>
                                {g.stages.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                              </SelectGroup>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>

                  {i === passos.length - 1 && (
                    <div className="grid grid-cols-2 gap-3 pt-2 border-t">
                      <div>
                        <Label>Se não responder após este passo</Label>
                        <Select value={p.on_no_reply} onValueChange={(v) => updatePasso(i, { on_no_reply: v as any })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="nada">Não fazer nada</SelectItem>
                            <SelectItem value="mover_etapa">Mover para etapa</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      {p.on_no_reply === "mover_etapa" && (
                        <div>
                          <Label>Etapa destino</Label>
                          <Select value={p.on_no_reply_stage_id || ""} onValueChange={(v) => updatePasso(i, { on_no_reply_stage_id: v })}>
                            <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                            <SelectContent>
                              {groupedStages.map((g, gi) => (
                                <SelectGroup key={gi}>
                                  <SelectLabel>{g.name}</SelectLabel>
                                  {g.stages.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                                </SelectGroup>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Salvando..." : "Salvar automação"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
