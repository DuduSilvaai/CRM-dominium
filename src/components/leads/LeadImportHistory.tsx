import { useEffect, useState } from "react";
import { useTenant } from "@/contexts/TenantContext";
import { usePermissions } from "@/hooks/usePermissions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { History, Trash2, FileSpreadsheet, Loader2, Pause, Play, X, Eye } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { Loading } from "@/components/ui/loading";
import { LeadImportTracker } from "./LeadImportTracker";

interface ImportBatch {
  id: string;
  file_name: string | null;
  total_rows: number;
  processed_count: number;
  success_count: number;
  updated_count: number;
  duplicates_count: number;
  invalid_count: number;
  status: string;
  created_at: string;
  pause_requested?: boolean;
  cancel_requested?: boolean;
}

interface LegacyGroup {
  day: string;
  total: number;
}

interface Props {
  onChanged?: () => void;
}

export function LeadImportHistory({ onChanged }: Props) {
  const { currentTenant } = useTenant();
  const { role } = usePermissions();
  const canDelete = role === "admin" || role === "gerente";
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [legacy, setLegacy] = useState<LegacyGroup[]>([]);
  const [toDelete, setToDelete] = useState<ImportBatch | null>(null);
  const [toDeleteLegacy, setToDeleteLegacy] = useState<LegacyGroup | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [trackingBatchId, setTrackingBatchId] = useState<string | null>(null);

  const load = async (showSpinner = false) => {
    if (!currentTenant) return;
    if (showSpinner) setLoading(true);
    const [batchesRes, legacyRes] = await Promise.all([
      supabase
        .from("lead_import_batches")
        .select("id,file_name,total_rows,processed_count,success_count,updated_count,duplicates_count,invalid_count,status,created_at,pause_requested,cancel_requested")
        .eq("tenant_id", currentTenant.id)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.rpc("get_legacy_import_groups", { p_tenant_id: currentTenant.id }),
    ]);
    if (batchesRes.error) toast.error("Erro ao carregar histórico");
    else setBatches(batchesRes.data || []);
    if (legacyRes.error) console.error(legacyRes.error);
    else setLegacy((legacyRes.data as LegacyGroup[]) || []);
    if (showSpinner) setLoading(false);
  };

  useEffect(() => {
    if (open) load(true);
  }, [open, currentTenant?.id]);

  // Auto-poll every 2s while any batch is still processing
  useEffect(() => {
    if (!open) return;
    const hasProcessing = batches.some((b) => b.status === "processing");
    if (!hasProcessing) return;
    const t = setInterval(() => {
      load(false);
    }, 2000);
    return () => clearInterval(t);
  }, [open, batches]);

  useEffect(() => {
    if (open) load();
  }, [open, currentTenant?.id]);

  // Auto-poll every 2s while any batch is still processing
  useEffect(() => {
    if (!open) return;
    const hasProcessing = batches.some((b) => b.status === "processing");
    if (!hasProcessing) return;
    const t = setInterval(() => {
      load();
    }, 2000);
    return () => clearInterval(t);
  }, [open, batches]);

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    // Delete leads tied to this batch (cascade also covers it, but explicit for RLS clarity)
    const { error: leadsErr } = await supabase
      .from("leads")
      .delete()
      .eq("import_batch_id", toDelete.id);
    if (leadsErr) {
      toast.error(`Erro ao apagar leads: ${leadsErr.message}`);
      setDeleting(false);
      return;
    }
    const { error: batchErr } = await supabase
      .from("lead_import_batches")
      .delete()
      .eq("id", toDelete.id);
    if (batchErr) {
      toast.error(`Erro ao apagar lote: ${batchErr.message}`);
      setDeleting(false);
      return;
    }
    toast.success(`Importação revertida (${toDelete.success_count.toLocaleString("pt-BR")} leads apagados)`);
    setToDelete(null);
    setDeleting(false);
    await load();
    onChanged?.();
  };

  const handleDeleteLegacy = async () => {
    if (!toDeleteLegacy || !currentTenant) return;
    setDeleting(true);
    const { data, error } = await supabase.rpc("delete_legacy_import_day", {
      p_tenant_id: currentTenant.id,
      p_day: toDeleteLegacy.day,
    });
    if (error) {
      toast.error(`Erro ao apagar: ${error.message}`);
      setDeleting(false);
      return;
    }
    toast.success(`${Number(data ?? 0).toLocaleString("pt-BR")} leads apagados`);
    setToDeleteLegacy(null);
    setDeleting(false);
    await load();
    onChanged?.();
  };

  const handlePause = async (b: ImportBatch) => {
    const { error } = await supabase
      .from("lead_import_batches")
      .update({ pause_requested: true })
      .eq("id", b.id);
    if (error) toast.error("Erro ao pausar");
    else toast.success("Pausando importação...");
    await load();
  };

  const handleCancel = async (b: ImportBatch) => {
    const { error } = await supabase
      .from("lead_import_batches")
      .update({ cancel_requested: true })
      .eq("id", b.id);
    if (error) toast.error("Erro ao cancelar");
    else toast.success("Cancelando importação...");
    await load();
  };

  const handleResume = async (b: ImportBatch) => {
    if (!currentTenant) return;
    const { error } = await supabase.functions.invoke("import-leads-background", {
      body: { batch_id: b.id, tenant_id: currentTenant.id, action: "resume" },
    });
    if (error) {
      toast.error(`Erro ao retomar: ${error.message}`);
      return;
    }
    toast.success("Retomando importação...");
    await load();
  };

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <History className="mr-2 h-4 w-4" />
        Importações
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              Histórico de importações
            </DialogTitle>
            <DialogDescription>
              Veja todos os uploads de leads feitos. Você pode reverter uma importação para apagar todos os leads que vieram dela.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <Loading />
          ) : batches.length === 0 && legacy.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Nenhuma importação realizada ainda.
            </p>
          ) : (
            <div className="space-y-6">
              {batches.length > 0 && (
                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Arquivo</TableHead>
                        <TableHead className="text-right">Importados</TableHead>
                        <TableHead className="text-right">Atualizados</TableHead>
                        <TableHead className="text-right">Duplicados</TableHead>
                        <TableHead className="text-right">Inválidos</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {batches.map((b) => (
                        <TableRow key={b.id}>
                          <TableCell className="text-sm text-muted-foreground">
                            {format(new Date(b.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                          </TableCell>
                          <TableCell className="font-medium max-w-[200px] truncate">
                            {b.file_name || "—"}
                          </TableCell>
                          <TableCell className="text-right text-green-600 font-semibold">
                            {b.success_count.toLocaleString("pt-BR")}
                          </TableCell>
                          <TableCell className="text-right text-blue-600">
                            {(b.updated_count ?? 0).toLocaleString("pt-BR")}
                          </TableCell>
                          <TableCell className="text-right text-yellow-600">
                            {b.duplicates_count.toLocaleString("pt-BR")}
                          </TableCell>
                          <TableCell className="text-right text-orange-600">
                            {b.invalid_count.toLocaleString("pt-BR")}
                          </TableCell>
                          <TableCell className="min-w-[220px]">
                            {b.status === "processing" || b.status === "paused" ? (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  {b.status === "processing" ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Pause className="h-3 w-3" />
                                  )}
                                  <span>
                                    {b.processed_count.toLocaleString("pt-BR")} / {b.total_rows.toLocaleString("pt-BR")}
                                    {" "}({b.total_rows > 0 ? Math.round((b.processed_count / b.total_rows) * 100) : 0}%)
                                    {b.status === "paused" && " — Pausada"}
                                    {b.pause_requested && b.status === "processing" && " — pausando..."}
                                    {b.cancel_requested && b.status === "processing" && " — cancelando..."}
                                  </span>
                                </div>
                                <Progress value={b.total_rows > 0 ? (b.processed_count / b.total_rows) * 100 : 0} className="h-1.5" />
                              </div>
                            ) : (
                              <Badge variant={b.status === "completed" ? "secondary" : "outline"}>
                                {b.status === "completed"
                                  ? "Concluída"
                                  : b.status === "failed"
                                  ? "Falhou"
                                  : b.status === "cancelled"
                                  ? "Cancelada"
                                  : b.status}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1 flex-wrap">
                              <Button variant="ghost" size="sm" onClick={() => setTrackingBatchId(b.id)}>
                                <Eye className="h-4 w-4 mr-1" />
                                Acompanhar
                              </Button>
                              {canDelete && b.status === "processing" && !b.pause_requested && !b.cancel_requested && (
                                <>
                                  <Button variant="ghost" size="sm" onClick={() => handlePause(b)}>
                                    <Pause className="h-4 w-4 mr-1" />
                                    Pausar
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleCancel(b)}
                                    className="text-destructive hover:text-destructive"
                                  >
                                    <X className="h-4 w-4 mr-1" />
                                    Cancelar
                                  </Button>
                                </>
                              )}
                              {canDelete && b.status === "paused" && (
                                <>
                                  <Button variant="ghost" size="sm" onClick={() => handleResume(b)}>
                                    <Play className="h-4 w-4 mr-1" />
                                    Retomar
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleCancel(b)}
                                    className="text-destructive hover:text-destructive"
                                  >
                                    <X className="h-4 w-4 mr-1" />
                                    Cancelar
                                  </Button>
                                </>
                              )}
                              {canDelete && b.success_count > 0 && b.status !== "processing" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setToDelete(b)}
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4 mr-1" />
                                  Reverter
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {legacy.length > 0 && (
                <div>
                  <div className="mb-2">
                    <h3 className="text-sm font-semibold">Importações anteriores</h3>
                    <p className="text-xs text-muted-foreground">
                      Uploads feitos antes do rastreamento por lote. Agrupados por dia (origem "planilha").
                    </p>
                  </div>
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Dia</TableHead>
                          <TableHead className="text-right">Leads</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {legacy.map((g) => (
                          <TableRow key={g.day}>
                            <TableCell className="text-sm">
                              {format(new Date(g.day + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })}
                            </TableCell>
                            <TableCell className="text-right text-green-600 font-semibold">
                              {Number(g.total).toLocaleString("pt-BR")}
                            </TableCell>
                            <TableCell className="text-right">
                              {canDelete && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setToDeleteLegacy(g)}
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4 mr-1" />
                                  Reverter
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reverter importação?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação apagará permanentemente os{" "}
              <strong>{toDelete?.success_count.toLocaleString("pt-BR")}</strong> leads importados
              em <strong>{toDelete?.file_name}</strong>. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Apagando..." : "Sim, reverter"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDeleteLegacy} onOpenChange={(o) => !o && setToDeleteLegacy(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reverter importação deste dia?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação apagará permanentemente os{" "}
              <strong>{toDeleteLegacy?.total.toLocaleString("pt-BR")}</strong> leads de origem "planilha"
              criados em{" "}
              <strong>
                {toDeleteLegacy && format(new Date(toDeleteLegacy.day + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })}
              </strong>
              . Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeleteLegacy();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Apagando..." : "Sim, reverter"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <LeadImportTracker
        batchId={trackingBatchId}
        open={!!trackingBatchId}
        onOpenChange={(o) => !o && setTrackingBatchId(null)}
      />
    </>
  );
}
