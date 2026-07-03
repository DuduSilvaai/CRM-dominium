import { useEffect, useState } from "react";
import { useTenant } from "@/contexts/TenantContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Loader2, Pause, CheckCircle2, XCircle, Activity } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Batch {
  id: string;
  file_name: string | null;
  total_rows: number;
  processed_count: number;
  success_count: number;
  updated_count: number;
  duplicates_count: number;
  invalid_count: number;
  errors_count: number;
  status: string;
  created_at: string;
  pause_requested?: boolean;
  cancel_requested?: boolean;
}

interface PreviewRow {
  nome?: string;
  telefone?: string;
  email?: string;
  origem?: string;
}

interface Props {
  batchId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function LeadImportTracker({ batchId, open, onOpenChange }: Props) {
  const { currentTenant } = useTenant();
  const [batch, setBatch] = useState<Batch | null>(null);
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const load = async () => {
    if (!batchId) return;
    const { data } = await supabase
      .from("lead_import_batches")
      .select(
        "id,file_name,total_rows,processed_count,success_count,updated_count,duplicates_count,invalid_count,errors_count,status,created_at,pause_requested,cancel_requested",
      )
      .eq("id", batchId)
      .maybeSingle();
    if (data) setBatch(data as Batch);
  };

  // Load batch + poll while active
  useEffect(() => {
    if (!open || !batchId) return;
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [open, batchId]);

  // Load sample rows once from storage payload (if still available)
  useEffect(() => {
    if (!open || !batchId || !currentTenant) return;
    let cancelled = false;
    (async () => {
      setLoadingPreview(true);
      setPreview([]);
      try {
        const { data, error } = await supabase.storage
          .from("lead-imports")
          .download(`${currentTenant.id}/${batchId}.json`);
        if (cancelled) return;
        if (error || !data) return;
        const text = await data.text();
        const parsed = JSON.parse(text);
        const rows: PreviewRow[] = Array.isArray(parsed?.rows) ? parsed.rows.slice(0, 5) : [];
        if (!cancelled) setPreview(rows);
      } catch {
        // ignore — payload may have been removed after completion
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, batchId, currentTenant?.id]);

  if (!batch) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            Carregando...
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const percent = batch.total_rows > 0
    ? Math.round((batch.processed_count / batch.total_rows) * 100)
    : 0;

  const statusInfo = (() => {
    switch (batch.status) {
      case "processing":
        if (batch.cancel_requested)
          return { icon: Loader2, label: "Cancelando...", variant: "outline" as const, spin: true };
        if (batch.pause_requested)
          return { icon: Loader2, label: "Pausando...", variant: "outline" as const, spin: true };
        return { icon: Activity, label: "Em andamento", variant: "default" as const, spin: false };
      case "paused":
        return { icon: Pause, label: "Pausada", variant: "secondary" as const, spin: false };
      case "completed":
        return { icon: CheckCircle2, label: "Concluída", variant: "secondary" as const, spin: false };
      case "cancelled":
        return { icon: XCircle, label: "Cancelada", variant: "outline" as const, spin: false };
      case "failed":
        return { icon: XCircle, label: "Falhou", variant: "destructive" as const, spin: false };
      default:
        return { icon: Activity, label: batch.status, variant: "outline" as const, spin: false };
    }
  })();

  const Icon = statusInfo.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Acompanhamento da importação
            <Badge variant={statusInfo.variant} className="ml-1 gap-1">
              <Icon className={`h-3 w-3 ${statusInfo.spin ? "animate-spin" : ""}`} />
              {statusInfo.label}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            {batch.file_name || "Importação"} —{" "}
            {format(new Date(batch.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Preview rows */}
          {preview.length > 0 && (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-2 font-medium">Nome</th>
                    <th className="text-left p-2 font-medium">Telefone</th>
                    <th className="text-left p-2 font-medium">Email</th>
                    <th className="text-left p-2 font-medium">Origem</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((r, i) => (
                    <tr key={i} className="border-t">
                      <td className="p-2">{r.nome || "—"}</td>
                      <td className="p-2 text-muted-foreground">{r.telefone || "—"}</td>
                      <td className="p-2 text-muted-foreground">{r.email || "—"}</td>
                      <td className="p-2 text-muted-foreground">{r.origem || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {batch.total_rows > preview.length && (
                <div className="text-center text-xs text-muted-foreground py-2 bg-muted/30">
                  ... e mais {(batch.total_rows - preview.length).toLocaleString("pt-BR")} leads
                </div>
              )}
            </div>
          )}

          {loadingPreview && preview.length === 0 && (
            <div className="text-xs text-muted-foreground text-center">Carregando amostra...</div>
          )}

          {/* Progress */}
          <div>
            <div className="flex items-center justify-between mb-2 text-sm">
              <span className="font-medium">
                {batch.status === "processing" && (
                  <>
                    Processando {batch.processed_count.toLocaleString("pt-BR")} de{" "}
                    {batch.total_rows.toLocaleString("pt-BR")}...
                  </>
                )}
                {batch.status === "paused" && (
                  <>Pausada em {batch.processed_count.toLocaleString("pt-BR")} de {batch.total_rows.toLocaleString("pt-BR")}</>
                )}
                {batch.status === "completed" && <>Concluída — {batch.total_rows.toLocaleString("pt-BR")} processados</>}
                {batch.status === "cancelled" && <>Cancelada em {batch.processed_count.toLocaleString("pt-BR")} de {batch.total_rows.toLocaleString("pt-BR")}</>}
                {batch.status === "failed" && <>Falhou</>}
              </span>
              <span className="text-muted-foreground">{percent}%</span>
            </div>
            <Progress value={percent} className="h-2" />
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="rounded-lg border bg-green-50 dark:bg-green-950/30 p-4 text-center">
              <div className="text-2xl font-bold text-green-600">
                {batch.success_count.toLocaleString("pt-BR")}
              </div>
              <div className="text-xs text-muted-foreground mt-1">Importados</div>
            </div>
            <div className="rounded-lg border bg-blue-50 dark:bg-blue-950/30 p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">
                {(batch.updated_count ?? 0).toLocaleString("pt-BR")}
              </div>
              <div className="text-xs text-muted-foreground mt-1">Atualizados</div>
            </div>
            <div className="rounded-lg border bg-yellow-50 dark:bg-yellow-950/30 p-4 text-center">
              <div className="text-2xl font-bold text-yellow-600">
                {batch.duplicates_count.toLocaleString("pt-BR")}
              </div>
              <div className="text-xs text-muted-foreground mt-1">Duplicados</div>
            </div>
            <div className="rounded-lg border bg-orange-50 dark:bg-orange-950/30 p-4 text-center">
              <div className="text-2xl font-bold text-orange-600">
                {batch.invalid_count.toLocaleString("pt-BR")}
              </div>
              <div className="text-xs text-muted-foreground mt-1">Inválidos</div>
            </div>
            <div className="rounded-lg border bg-red-50 dark:bg-red-950/30 p-4 text-center">
              <div className="text-2xl font-bold text-red-600">
                {(batch.errors_count ?? 0).toLocaleString("pt-BR")}
              </div>
              <div className="text-xs text-muted-foreground mt-1">Erros</div>
            </div>
          </div>

          {batch.status === "processing" && (
            <p className="text-xs text-muted-foreground text-center italic">
              A importação continua rodando em segundo plano. Você pode fechar esta janela a qualquer momento.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
