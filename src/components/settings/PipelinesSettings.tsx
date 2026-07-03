import { useEffect, useState } from "react";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Plus, Trash2, Pencil, Star, GripVertical, Trophy, XCircle } from "lucide-react";
import { toast } from "sonner";
import { usePipelines, usePipelineStages, type Pipeline, type PipelineStage } from "@/hooks/usePipelines";
import { StageAutoTagRules } from "./StageAutoTagRules";

export function PipelinesSettings() {
  const { currentTenant } = useTenant();
  const tenantId = currentTenant?.id;
  const { data: pipelines = [], isLoading, createPipeline, updatePipeline, setMainPipeline, deletePipeline } =
    usePipelines(tenantId);

  const [selectedId, setSelectedId] = useState<string | undefined>();

  useEffect(() => {
    if (!selectedId && pipelines.length > 0) {
      setSelectedId(pipelines.find((p) => p.is_main)?.id || pipelines[0].id);
    }
  }, [pipelines, selectedId]);

  const [newPipelineName, setNewPipelineName] = useState("");
  const [editing, setEditing] = useState<Pipeline | null>(null);
  const [deleting, setDeleting] = useState<Pipeline | null>(null);

  const handleCreate = async () => {
    if (!newPipelineName.trim()) return;
    try {
      const created = await createPipeline.mutateAsync({ name: newPipelineName.trim() });
      setNewPipelineName("");
      setSelectedId(created.id);
      toast.success("Funil criado");
    } catch (e: any) {
      toast.error(e.message || "Erro ao criar funil");
    }
  };

  const handleRename = async () => {
    if (!editing) return;
    try {
      await updatePipeline.mutateAsync({ id: editing.id, patch: { name: editing.name } });
      setEditing(null);
      toast.success("Funil renomeado");
    } catch (e: any) {
      toast.error(e.message || "Erro");
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await deletePipeline.mutateAsync(deleting.id);
      if (selectedId === deleting.id) setSelectedId(pipelines.find((p) => p.id !== deleting.id)?.id);
      setDeleting(null);
      toast.success("Funil excluído");
    } catch (e: any) {
      toast.error(e.message || "Erro ao excluir");
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Funis</CardTitle>
          <CardDescription>
            Crie múltiplos funis para organizar seus leads em pipelines distintos.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Nome do novo funil"
              value={newPipelineName}
              onChange={(e) => setNewPipelineName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            />
            <Button onClick={handleCreate} disabled={createPipeline.isPending}>
              <Plus className="h-4 w-4 mr-2" /> Criar
            </Button>
          </div>

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : pipelines.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum funil criado ainda.</p>
          ) : (
            <div className="space-y-2">
              {pipelines.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 rounded-md border p-3 ${
                    selectedId === p.id ? "border-primary" : "border-border"
                  }`}
                >
                  <button
                    type="button"
                    className="flex-1 text-left flex items-center gap-2"
                    onClick={() => setSelectedId(p.id)}
                  >
                    <span className="font-medium">{p.name}</span>
                    {p.is_main && (
                      <Badge variant="secondary" className="gap-1">
                        <Star className="h-3 w-3" /> Principal
                      </Badge>
                    )}
                  </button>
                  <div className="flex items-center gap-1">
                    {!p.is_main && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setMainPipeline.mutate(p.id)}
                        title="Definir como principal"
                      >
                        <Star className="h-4 w-4" />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleting(p)}
                      disabled={p.is_main && pipelines.length === 1}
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

      {selectedId && tenantId && (
        <StagesEditor pipelineId={selectedId} tenantId={tenantId} />
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renomear funil</DialogTitle>
          </DialogHeader>
          {editing && (
            <Input
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button onClick={handleRename}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir funil "{deleting?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Funis com leads não podem ser excluídos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function StagesEditor({ pipelineId, tenantId }: { pipelineId: string; tenantId: string }) {
  const { data: stages = [], createStage, updateStage, deleteStage, reorderStages } =
    usePipelineStages(pipelineId);

  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<PipelineStage | null>(null);
  const [deleting, setDeleting] = useState<PipelineStage | null>(null);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      await createStage.mutateAsync({ name: newName.trim(), tenant_id: tenantId });
      setNewName("");
      toast.success("Etapa criada");
    } catch (e: any) {
      toast.error(e.message || "Erro");
    }
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    try {
      await updateStage.mutateAsync({
        id: editing.id,
        patch: {
          name: editing.name,
          color: editing.color,
          is_won: editing.is_won,
          is_lost: editing.is_lost,
        },
      });
      setEditing(null);
      toast.success("Etapa atualizada");
    } catch (e: any) {
      toast.error(e.message || "Erro");
    }
  };

  const move = (id: string, dir: -1 | 1) => {
    const idx = stages.findIndex((s) => s.id === id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= stages.length) return;
    const a = stages[idx];
    const b = stages[swapIdx];
    reorderStages.mutate([
      { id: a.id, sort_order: b.sort_order },
      { id: b.id, sort_order: a.sort_order },
    ]);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Etapas do funil</CardTitle>
        <CardDescription>
          Defina as etapas, cores e marque quais representam ganho ou perda.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input
            placeholder="Nova etapa"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
          />
          <Button onClick={handleCreate} disabled={createStage.isPending}>
            <Plus className="h-4 w-4 mr-2" /> Adicionar
          </Button>
        </div>

        {stages.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma etapa criada.</p>
        ) : (
          <div className="space-y-2">
            {stages.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2 rounded-md border p-3">
                <div className="flex flex-col">
                  <button onClick={() => move(s.id, -1)} disabled={i === 0} className="text-xs disabled:opacity-30">
                    ▲
                  </button>
                  <button
                    onClick={() => move(s.id, 1)}
                    disabled={i === stages.length - 1}
                    className="text-xs disabled:opacity-30"
                  >
                    ▼
                  </button>
                </div>
                <div className="h-6 w-6 rounded" style={{ background: s.color }} />
                <span className="flex-1 font-medium">{s.name}</span>
                {s.is_won && (
                  <Badge variant="secondary" className="gap-1">
                    <Trophy className="h-3 w-3" /> Ganho
                  </Badge>
                )}
                {s.is_lost && (
                  <Badge variant="secondary" className="gap-1">
                    <XCircle className="h-3 w-3" /> Perda
                  </Badge>
                )}
                <Button size="sm" variant="ghost" onClick={() => setEditing(s)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleting(s)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar etapa</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div>
                <Label>Nome</Label>
                <Input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </div>
              <div>
                <Label>Cor</Label>
                <Input
                  type="color"
                  value={editing.color}
                  onChange={(e) => setEditing({ ...editing, color: e.target.value })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Etapa de ganho</Label>
                <Switch
                  checked={editing.is_won}
                  onCheckedChange={(v) => setEditing({ ...editing, is_won: v, is_lost: v ? false : editing.is_lost })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Etapa de perda</Label>
                <Switch
                  checked={editing.is_lost}
                  onCheckedChange={(v) => setEditing({ ...editing, is_lost: v, is_won: v ? false : editing.is_won })}
                />
              </div>
              <StageAutoTagRules stageId={editing.id} pipelineId={pipelineId} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveEdit}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir etapa "{deleting?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Etapas com leads não podem ser excluídas. Mova os leads antes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!deleting) return;
                try {
                  await deleteStage.mutateAsync(deleting.id);
                  setDeleting(null);
                  toast.success("Etapa excluída");
                } catch (e: any) {
                  toast.error(e.message || "Erro");
                }
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
