import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Loader2, RefreshCw, RotateCcw, Plus, Trash2, Play, Clock, Pencil, ArrowUp, ArrowDown } from "lucide-react";

type Scope = "tenant" | "pipeline";

interface Rule {
  id: string;
  tenant_id: string;
  name: string;
  ativo: boolean;
  scope: Scope;
  pipeline_id: string | null;
  dias_inativo: number;
  lote_tamanho: number;
  lote_intervalo_min: number;
  janela_inicio: string;
  janela_fim: string;
  dias_semana: number[];
  timezone: string;
  max_por_corretor_por_dia: number | null;
  last_run_at: string | null;
}

interface Pipeline { id: string; name: string }
interface Corretor { id: string; full_name: string; email: string }
interface Recipient { id?: string; user_id: string; ordem: number; ativo: boolean }
interface LogRow {
  id: string;
  motivo: string;
  criado_em: string;
  de_corretor: string | null;
  para_corretor: string | null;
  rule_id: string | null;
  lead_id: string | null;
}

const DIAS = [
  { v: 1, l: "Seg" }, { v: 2, l: "Ter" }, { v: 3, l: "Qua" }, { v: 4, l: "Qui" },
  { v: 5, l: "Sex" }, { v: 6, l: "Sáb" }, { v: 7, l: "Dom" },
];

export function RedistribuicaoSettings() {
  const { currentTenant } = useTenant();
  const [loading, setLoading] = useState(true);
  const [rules, setRules] = useState<Rule[]>([]);
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [corretores, setCorretores] = useState<Corretor[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [editing, setEditing] = useState<Rule | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [running, setRunning] = useState<string | null>(null);

  useEffect(() => {
    if (!currentTenant) return;
    void loadAll();
  }, [currentTenant?.id]);

  async function loadAll() {
    setLoading(true);
    try {
      const tenantId = currentTenant!.id;

      const [{ data: rulesData }, { data: pipesData }, { data: members }] = await Promise.all([
        (supabase as any).from("redistribution_rules").select("*").eq("tenant_id", tenantId).order("scope").order("name"),
        supabase.from("pipelines").select("id, name").eq("tenant_id", tenantId).order("sort_order"),
        supabase.from("tenant_members").select("user_id").eq("tenant_id", tenantId).eq("is_active", true),
      ]);

      setRules((rulesData as Rule[]) ?? []);
      setPipelines((pipesData as Pipeline[]) ?? []);

      const ids = (members ?? []).map((m: any) => m.user_id);
      if (ids.length > 0) {
        const { data: profs } = await supabase
          .from("profiles").select("id, full_name, email").in("id", ids).order("full_name");
        setCorretores((profs as Corretor[]) ?? []);
      } else {
        setCorretores([]);
      }

      await loadLogs();
    } finally {
      setLoading(false);
    }
  }

  async function loadLogs() {
    if (!currentTenant) return;
    const { data } = await (supabase as any)
      .from("redistribution_log")
      .select("id, motivo, criado_em, de_corretor, para_corretor, rule_id, lead_id")
      .eq("tenant_id", currentTenant.id)
      .order("criado_em", { ascending: false })
      .limit(30);
    setLogs(((data as unknown) as LogRow[]) || []);
  }

  function newRule(scope: Scope, pipelineId?: string): Rule {
    return {
      id: "",
      tenant_id: currentTenant!.id,
      name: scope === "tenant" ? "Regra global" : `Regra pipeline`,
      ativo: true,
      scope,
      pipeline_id: pipelineId ?? null,
      dias_inativo: 15,
      lote_tamanho: 10,
      lote_intervalo_min: 5,
      janela_inicio: "09:00",
      janela_fim: "18:00",
      dias_semana: [1, 2, 3, 4, 5],
      timezone: "America/Sao_Paulo",
      max_por_corretor_por_dia: null,
      last_run_at: null,
    };
  }

  async function handleRunNow(rule: Rule) {
    setRunning(rule.id);
    try {
      const { error: e1 } = await supabase.functions.invoke("redistribuir-leads", {
        body: { tenant_id: currentTenant!.id, rule_id: rule.id },
      });
      if (e1) throw e1;
      const { data, error } = await supabase.functions.invoke("processar-fila-redistribuicao", {
        body: { tenant_id: currentTenant!.id, rule_id: rule.id, force: true },
      });
      if (error) throw error;
      const processed = data?.results?.[0]?.processed ?? 0;
      toast.success(`Lote processado: ${processed} lead(s) redistribuído(s)`);
      await loadAll();
    } catch (e: any) {
      toast.error(e?.message || "Erro ao executar redistribuição");
    } finally {
      setRunning(null);
    }
  }

  async function deleteRule(rule: Rule) {
    if (!confirm(`Excluir a regra "${rule.name}"?`)) return;
    const { error } = await (supabase as any).from("redistribution_rules").delete().eq("id", rule.id);
    if (error) return toast.error(error.message);
    toast.success("Regra removida");
    await loadAll();
  }

  function openEditor(rule: Rule) { setEditing(rule); setEditorOpen(true); }

  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  const tenantRule = rules.find((r) => r.scope === "tenant") ?? null;
  const pipelineRules = rules.filter((r) => r.scope === "pipeline");

  return (
    <div className="space-y-6">
      <Tabs defaultValue="rules">
        <TabsList>
          <TabsTrigger value="rules">Regras</TabsTrigger>
          <TabsTrigger value="history">Histórico</TabsTrigger>
        </TabsList>

        <TabsContent value="rules" className="space-y-6">
          {/* Regra global */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2"><RotateCcw className="h-5 w-5" /> Regra global do tenant</CardTitle>
                  <CardDescription>Aplica-se a todos os pipelines, exceto onde houver regra específica.</CardDescription>
                </div>
                {!tenantRule && (
                  <Button onClick={() => openEditor(newRule("tenant"))}><Plus className="h-4 w-4 mr-2" /> Criar regra global</Button>
                )}
              </div>
            </CardHeader>
            {tenantRule && (
              <CardContent>
                <RuleSummary rule={tenantRule} pipelines={pipelines} running={running === tenantRule.id}
                  onEdit={() => openEditor(tenantRule)} onRun={() => handleRunNow(tenantRule)} onDelete={() => deleteRule(tenantRule)} />
              </CardContent>
            )}
          </Card>

          {/* Regras por pipeline */}
          <Card>
            <CardHeader>
              <CardTitle>Regras por pipeline</CardTitle>
              <CardDescription>Cada funil pode ter sua própria regra de redistribuição.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {pipelines.length === 0 && <p className="text-sm text-muted-foreground">Nenhum pipeline configurado.</p>}
              {pipelines.map((p) => {
                const r = pipelineRules.find((x) => x.pipeline_id === p.id);
                return (
                  <div key={p.id} className="rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium">{p.name}</div>
                        {r ? (
                          <div className="text-xs text-muted-foreground">
                            {r.ativo ? "Ativa" : "Inativa"} · {r.dias_inativo}d · {r.lote_tamanho}/{r.lote_intervalo_min}min · {r.janela_inicio}–{r.janela_fim}
                          </div>
                        ) : (
                          <div className="text-xs text-muted-foreground">Sem regra específica (usa a global, se houver)</div>
                        )}
                      </div>
                      {r ? (
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" onClick={() => handleRunNow(r)} disabled={running === r.id}>
                            {running === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => openEditor(r)}><Pencil className="h-4 w-4" /></Button>
                          <Button size="sm" variant="ghost" onClick={() => deleteRule(r)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </div>
                      ) : (
                        <Button size="sm" onClick={() => openEditor(newRule("pipeline", p.id))}><Plus className="h-4 w-4 mr-1" /> Criar</Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base"><Clock className="h-4 w-4" /> Histórico</CardTitle>
                <Button variant="ghost" size="sm" onClick={loadLogs}><RefreshCw className="h-4 w-4" /></Button>
              </div>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">Nenhuma redistribuição realizada ainda</p>
              ) : (
                <div className="space-y-2">
                  {logs.map((log) => {
                    const de = corretores.find((c) => c.id === log.de_corretor)?.full_name ?? "—";
                    const para = corretores.find((c) => c.id === log.para_corretor)?.full_name ?? "—";
                    return (
                      <div key={log.id} className="flex items-center justify-between text-sm p-2 rounded-lg bg-muted/40">
                        <div className="flex items-center gap-2">
                          <RotateCcw className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>{log.motivo.replace(/_/g, " ")}</span>
                          <span className="text-muted-foreground">· {de} → {para}</span>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {new Date(log.criado_em).toLocaleString("pt-BR")}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {editing && (
        <RuleEditorDialog
          open={editorOpen}
          onOpenChange={(o) => { setEditorOpen(o); if (!o) setEditing(null); }}
          rule={editing}
          corretores={corretores}
          pipelines={pipelines}
          onSaved={async () => { setEditorOpen(false); setEditing(null); await loadAll(); }}
        />
      )}
    </div>
  );
}

function RuleSummary({ rule, pipelines, running, onEdit, onRun, onDelete }: {
  rule: Rule; pipelines: Pipeline[]; running: boolean;
  onEdit: () => void; onRun: () => void; onDelete: () => void;
}) {
  const pipeName = rule.pipeline_id ? pipelines.find((p) => p.id === rule.pipeline_id)?.name : null;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1 text-sm">
        <div className="font-medium">{rule.name} {pipeName ? <span className="text-muted-foreground">· {pipeName}</span> : null}</div>
        <div className="text-muted-foreground text-xs">
          {rule.ativo ? <Badge variant="secondary">Ativa</Badge> : <Badge variant="outline">Inativa</Badge>}
          {" "}· Inatividade: {rule.dias_inativo}d · Lote: {rule.lote_tamanho} a cada {rule.lote_intervalo_min}min
          {" "}· Janela {rule.janela_inicio}–{rule.janela_fim} ({rule.dias_semana.map((d) => DIAS.find(x => x.v === d)?.l).join(",")})
          {rule.max_por_corretor_por_dia ? ` · Máx ${rule.max_por_corretor_por_dia}/corretor/dia` : ""}
        </div>
        {rule.last_run_at && (
          <div className="text-xs text-muted-foreground">Última execução: {new Date(rule.last_run_at).toLocaleString("pt-BR")}</div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={onRun} disabled={running}>
          {running ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Play className="h-4 w-4 mr-1" />} Executar agora
        </Button>
        <Button size="sm" variant="outline" onClick={onEdit}><Pencil className="h-4 w-4 mr-1" /> Editar</Button>
        <Button size="sm" variant="ghost" onClick={onDelete}><Trash2 className="h-4 w-4 text-destructive" /></Button>
      </div>
    </div>
  );
}

function RuleEditorDialog({ open, onOpenChange, rule, corretores, pipelines, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; rule: Rule;
  corretores: Corretor[]; pipelines: Pipeline[]; onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState<Rule>(rule);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingRec, setLoadingRec] = useState(true);

  useEffect(() => { setForm(rule); }, [rule]);

  useEffect(() => {
    (async () => {
      setLoadingRec(true);
      if (!rule.id) { setRecipients([]); setLoadingRec(false); return; }
      const { data } = await (supabase as any)
        .from("redistribution_rule_recipients")
        .select("id, user_id, ordem, ativo")
        .eq("rule_id", rule.id)
        .order("ordem");
      setRecipients((data as Recipient[]) ?? []);
      setLoadingRec(false);
    })();
  }, [rule.id]);

  function toggleDay(d: number) {
    setForm((f) => ({ ...f, dias_semana: f.dias_semana.includes(d) ? f.dias_semana.filter((x) => x !== d) : [...f.dias_semana, d].sort() }));
  }

  function toggleRecipient(userId: string) {
    setRecipients((rs) => {
      const exists = rs.find((r) => r.user_id === userId);
      if (exists) return rs.filter((r) => r.user_id !== userId);
      return [...rs, { user_id: userId, ordem: rs.length, ativo: true }];
    });
  }
  function moveRecipient(idx: number, dir: -1 | 1) {
    setRecipients((rs) => {
      const arr = [...rs];
      const j = idx + dir;
      if (j < 0 || j >= arr.length) return arr;
      [arr[idx], arr[j]] = [arr[j], arr[idx]];
      return arr.map((r, i) => ({ ...r, ordem: i }));
    });
  }

  async function save() {
    setSaving(true);
    try {
      if (form.dias_semana.length === 0) throw new Error("Selecione ao menos um dia da semana");
      if (recipients.length === 0) throw new Error("Selecione ao menos um corretor destinatário");

      const payload: any = {
        tenant_id: form.tenant_id,
        name: form.name,
        ativo: form.ativo,
        scope: form.scope,
        pipeline_id: form.scope === "pipeline" ? form.pipeline_id : null,
        dias_inativo: form.dias_inativo,
        lote_tamanho: form.lote_tamanho,
        lote_intervalo_min: form.lote_intervalo_min,
        janela_inicio: form.janela_inicio,
        janela_fim: form.janela_fim,
        dias_semana: form.dias_semana,
        timezone: form.timezone,
        max_por_corretor_por_dia: form.max_por_corretor_por_dia,
      };

      let ruleId = form.id;
      if (ruleId) {
        const { error } = await (supabase as any).from("redistribution_rules").update(payload).eq("id", ruleId);
        if (error) throw error;
      } else {
        const { data, error } = await (supabase as any).from("redistribution_rules").insert(payload).select().single();
        if (error) throw error;
        ruleId = data.id;
      }

      // Replace recipients (simple approach)
      await (supabase as any).from("redistribution_rule_recipients").delete().eq("rule_id", ruleId);
      if (recipients.length > 0) {
        const rows = recipients.map((r, i) => ({
          rule_id: ruleId, tenant_id: form.tenant_id, user_id: r.user_id, ordem: i, ativo: r.ativo,
        }));
        const { error } = await (supabase as any).from("redistribution_rule_recipients").insert(rows);
        if (error) throw error;
      }

      toast.success("Regra salva");
      await onSaved();
    } catch (e: any) {
      toast.error(e?.message || "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{form.id ? "Editar regra" : "Nova regra"} de redistribuição</DialogTitle>
          <DialogDescription>
            Configure quando e para quem leads inativos serão reatribuídos.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="flex items-end gap-3">
              <div className="space-y-0.5">
                <Label>Ativa</Label>
                <p className="text-xs text-muted-foreground">Pausa/retoma o processamento desta regra</p>
              </div>
              <Switch checked={form.ativo} onCheckedChange={(v) => setForm({ ...form, ativo: v })} />
            </div>
          </div>

          {form.scope === "pipeline" && (
            <div className="space-y-1.5">
              <Label>Pipeline</Label>
              <Select value={form.pipeline_id ?? ""} onValueChange={(v) => setForm({ ...form, pipeline_id: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {pipelines.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <Separator />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Dias sem atualização</Label>
              <Input type="number" min={1} max={365} value={form.dias_inativo}
                onChange={(e) => setForm({ ...form, dias_inativo: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>Leads por lote</Label>
              <Input type="number" min={1} max={500} value={form.lote_tamanho}
                onChange={(e) => setForm({ ...form, lote_tamanho: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>Intervalo (min)</Label>
              <Input type="number" min={1} max={1440} value={form.lote_intervalo_min}
                onChange={(e) => setForm({ ...form, lote_intervalo_min: Number(e.target.value) })} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground -mt-3">
            Ex.: {form.lote_tamanho} leads a cada {form.lote_intervalo_min} minutos.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Início da janela</Label>
              <Input type="time" value={form.janela_inicio.slice(0,5)}
                onChange={(e) => setForm({ ...form, janela_inicio: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Fim da janela</Label>
              <Input type="time" value={form.janela_fim.slice(0,5)}
                onChange={(e) => setForm({ ...form, janela_fim: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Máx. por corretor/dia (opcional)</Label>
              <Input type="number" min={0} value={form.max_por_corretor_por_dia ?? ""}
                onChange={(e) => setForm({ ...form, max_por_corretor_por_dia: e.target.value ? Number(e.target.value) : null })} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Dias da semana</Label>
            <div className="flex flex-wrap gap-2">
              {DIAS.map((d) => {
                const on = form.dias_semana.includes(d.v);
                return (
                  <button key={d.v} type="button" onClick={() => toggleDay(d.v)}
                    className={`px-3 py-1 rounded-md text-sm border ${on ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}>
                    {d.l}
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label>Destinatários (round-robin)</Label>
            <p className="text-xs text-muted-foreground">Leads serão atribuídos em rodízio na ordem abaixo.</p>

            {loadingRec ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <div className="space-y-1 max-h-60 overflow-y-auto rounded-md border p-2">
                  {recipients.length === 0 && <p className="text-sm text-muted-foreground p-2">Nenhum selecionado.</p>}
                  {recipients.map((r, idx) => {
                    const c = corretores.find((x) => x.id === r.user_id);
                    return (
                      <div key={r.user_id} className="flex items-center justify-between gap-2 p-2 rounded bg-muted/40">
                        <div className="text-sm">
                          <span className="font-medium">{idx + 1}.</span> {c?.full_name ?? r.user_id}
                          <span className="text-muted-foreground text-xs ml-2">{c?.email}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button size="icon" variant="ghost" onClick={() => moveRecipient(idx, -1)} disabled={idx === 0}><ArrowUp className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => moveRecipient(idx, 1)} disabled={idx === recipients.length - 1}><ArrowDown className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => toggleRecipient(r.user_id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2">
                  <Label className="text-xs text-muted-foreground">Adicionar corretor</Label>
                  <div className="space-y-1 max-h-48 overflow-y-auto rounded-md border p-2 mt-1">
                    {corretores.filter((c) => !recipients.find((r) => r.user_id === c.id)).map((c) => (
                      <label key={c.id} className="flex items-center gap-2 text-sm p-1 rounded hover:bg-muted/40 cursor-pointer">
                        <Checkbox checked={false} onCheckedChange={() => toggleRecipient(c.id)} />
                        {c.full_name} <span className="text-muted-foreground text-xs">{c.email}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
