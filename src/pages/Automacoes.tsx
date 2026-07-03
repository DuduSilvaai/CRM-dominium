import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Zap, Plus, Pencil, Trash2 } from "lucide-react";
import { AutomacaoDialog } from "@/components/automacoes/AutomacaoDialog";
import { toast } from "@/components/ui/use-toast";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function Automacoes() {
  const { currentTenant } = useTenant();
  const tenantId = currentTenant?.id;
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [execFilter, setExecFilter] = useState<string>("ativa");

  const { data: automacoes = [] } = useQuery({
    queryKey: ["automacoes", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("automacoes")
        .select("*, automacao_passos(id), pipeline_stages(name), pipelines(name)")
        .eq("tenant_id", tenantId).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: execucoes = [] } = useQuery({
    queryKey: ["automacao_execucoes", tenantId, execFilter],
    enabled: !!tenantId,
    queryFn: async () => {
      let q = (supabase as any).from("automacao_execucoes")
        .select("*, leads(name, phone), automacoes(nome), automacao_agenda(enviar_em, status)")
        .eq("tenant_id", tenantId).order("started_at", { ascending: false }).limit(200);
      if (execFilter !== "todos") q = q.eq("status", execFilter);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const toggleAtivo = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await (supabase as any).from("automacoes").update({ ativo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["automacoes"] }),
  });

  const deleteAutomacao = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("automacoes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["automacoes"] });
      toast({ title: "Automação removida" });
    },
  });

  const cancelExec = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("automacao_execucoes").update({
        status: "cancelada", motivo_cancelamento: "manual", finished_at: new Date().toISOString(),
      }).eq("id", id);
      if (error) throw error;
      await (supabase as any).from("automacao_agenda").update({ status: "cancelado" })
        .eq("execucao_id", id).eq("status", "pendente");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["automacao_execucoes"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Zap className="h-8 w-8" /> Automações
          </h1>
          <p className="text-muted-foreground">Sequências de follow-up automáticas por etapa do funil</p>
        </div>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" /> Nova Automação
        </Button>
      </div>

      <Tabs defaultValue="lista">
        <TabsList>
          <TabsTrigger value="lista">Automações</TabsTrigger>
          <TabsTrigger value="execucoes">Execuções</TabsTrigger>
        </TabsList>

        <TabsContent value="lista" className="space-y-4">
          {automacoes.length === 0 ? (
            <Card><CardContent className="py-16 text-center space-y-3">
              <Zap className="h-12 w-12 mx-auto text-muted-foreground" />
              <p className="text-muted-foreground">
                Nenhuma automação criada. Crie sua primeira automação para automatizar o follow-up dos seus leads.
              </p>
            </CardContent></Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {automacoes.map((a: any) => (
                <Card key={a.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <h3 className="font-semibold truncate">{a.nome}</h3>
                        <p className="text-xs text-muted-foreground truncate">
                          {a.pipelines?.name} · {a.pipeline_stages?.name || "—"}
                        </p>
                      </div>
                      <Switch checked={a.ativo} onCheckedChange={(v) => toggleAtivo.mutate({ id: a.id, ativo: v })} />
                    </div>
                    <Badge variant="secondary">{a.automacao_passos?.length || 0} mensagens</Badge>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => { setEditing(a); setDialogOpen(true); }}>
                        <Pencil className="h-3 w-3 mr-1" /> Editar
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="outline"><Trash2 className="h-3 w-3" /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remover automação?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Esta ação removerá a automação e todas as suas execuções e mensagens agendadas.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteAutomacao.mutate(a.id)}>Remover</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="execucoes" className="space-y-4">
          <div className="flex gap-3">
            <Select value={execFilter} onValueChange={setExecFilter}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="ativa">Ativas</SelectItem>
                <SelectItem value="concluida">Concluídas</SelectItem>
                <SelectItem value="cancelada">Canceladas</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lead</TableHead>
                  <TableHead>Automação</TableHead>
                  <TableHead>Passo</TableHead>
                  <TableHead>Próximo envio</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {execucoes.map((e: any) => {
                  const next = (e.automacao_agenda || []).find((x: any) => x.status === "pendente");
                  return (
                    <TableRow key={e.id}>
                      <TableCell>
                        <div className="font-medium">{e.leads?.name}</div>
                        <div className="text-xs text-muted-foreground">{e.leads?.phone}</div>
                      </TableCell>
                      <TableCell>{e.automacoes?.nome}</TableCell>
                      <TableCell>Passo {e.passo_atual}</TableCell>
                      <TableCell>
                        {next ? formatDistanceToNow(new Date(next.enviar_em), { addSuffix: true, locale: ptBR }) : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={e.status === "ativa" ? "default" : e.status === "concluida" ? "secondary" : "outline"}>
                          {e.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {e.status === "ativa" && (
                          <Button size="sm" variant="outline" onClick={() => cancelExec.mutate(e.id)}>Cancelar</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {execucoes.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Nenhuma execução encontrada
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {dialogOpen && (
        <AutomacaoDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          automacao={editing}
          tenantId={tenantId!}
          onSaved={() => qc.invalidateQueries({ queryKey: ["automacoes"] })}
        />
      )}
    </div>
  );
}
