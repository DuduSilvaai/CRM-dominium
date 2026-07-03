import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, ChevronUp, ChevronDown, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Stage {
  id: string;
  name: string;
  order_index: number;
  color: string;
  slug: string | null;
  isNew?: boolean;
}

interface FormularioStageEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stages: Stage[];
  onStagesUpdate: () => void;
}

const PRESET_COLORS = [
  "#10b981", "#3b82f6", "#f59e0b", "#8b5cf6",
  "#ec4899", "#f97316", "#22c55e", "#ef4444",
];

const generateSlug = (name: string): string => {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
};

export function FormularioStageEditor({ open, onOpenChange, stages, onStagesUpdate }: FormularioStageEditorProps) {
  const { currentTenant } = useTenant();
  const [editingStages, setEditingStages] = useState<Stage[]>([]);
  const [newStageName, setNewStageName] = useState("");
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [stageToDelete, setStageToDelete] = useState<Stage | null>(null);
  const [formsInStage, setFormsInStage] = useState<number>(0);
  const [targetStageId, setTargetStageId] = useState<string>("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setEditingStages(stages.map(s => ({ ...s, isNew: false })));
    }
  }, [open, stages]);

  const handleAddStage = () => {
    if (!newStageName.trim()) {
      toast.error("Digite um nome para a etapa");
      return;
    }
    const slug = generateSlug(newStageName);
    if (editingStages.some(s => s.slug === slug)) {
      toast.error("Já existe uma etapa com nome similar");
      return;
    }
    setEditingStages([...editingStages, {
      id: `temp-${Date.now()}`,
      name: newStageName,
      order_index: editingStages.length + 1,
      color: selectedColor,
      slug,
      isNew: true,
    }]);
    setNewStageName("");
  };

  const handleRemoveStage = async (stage: Stage) => {
    const stageSlug = stage.slug || stage.name.toLowerCase();
    const { count, error } = await supabase
      .from("formularios")
      .select("*", { count: "exact", head: true })
      .eq("status", stageSlug)
      .eq("tenant_id", currentTenant!.id);

    if (error && stage.isNew) {
      setEditingStages(editingStages.filter(s => s.id !== stage.id));
      return;
    }

    if (count && count > 0) {
      setStageToDelete(stage);
      setFormsInStage(count);
      setTargetStageId("");
      setDeleteDialogOpen(true);
    } else {
      setEditingStages(editingStages.filter(s => s.id !== stage.id));
    }
  };

  const handleConfirmDeleteWithForms = async () => {
    if (!stageToDelete || !targetStageId) {
      toast.error("Selecione uma etapa de destino");
      return;
    }
    const targetStage = editingStages.find(s => s.id === targetStageId);
    if (!targetStage) return;

    const sourceSlug = stageToDelete.slug || stageToDelete.name.toLowerCase();
    const targetSlug = targetStage.slug || targetStage.name.toLowerCase();

    try {
      const { error } = await supabase
        .from("formularios")
        .update({ status: targetSlug })
        .eq("status", sourceSlug)
        .eq("tenant_id", currentTenant!.id);
      if (error) throw error;

      setEditingStages(editingStages.filter(s => s.id !== stageToDelete.id));
      setDeleteDialogOpen(false);
      setStageToDelete(null);
      toast.success(`${formsInStage} formulário(s) movidos para "${targetStage.name}"`);
    } catch (error) {
      console.error("Error moving formularios:", error);
      toast.error("Erro ao mover formulários");
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const existingIds = stages.map(s => s.id);
      const editingIds = editingStages.filter(s => !s.isNew).map(s => s.id);
      const toDelete = existingIds.filter(id => !editingIds.includes(id));
      const toUpdate = editingStages.filter(s => !s.isNew && existingIds.includes(s.id));
      const toInsert = editingStages.filter(s => s.isNew);

      if (toDelete.length > 0) {
        const { error } = await supabase.from("formulario_etapas").delete().in("id", toDelete);
        if (error) throw error;
      }

      for (const stage of toUpdate) {
        const newOrder = editingStages.findIndex(s => s.id === stage.id) + 1;
        const { error } = await supabase
          .from("formulario_etapas")
          .update({ name: stage.name, color: stage.color, order_index: newOrder, slug: stage.slug || generateSlug(stage.name) })
          .eq("id", stage.id);
        if (error) throw error;
      }

      if (toInsert.length > 0) {
        const { error } = await supabase.from("formulario_etapas").insert(
          toInsert.map(stage => ({
            name: stage.name,
            order_index: editingStages.findIndex(s => s.id === stage.id) + 1,
            color: stage.color,
            slug: stage.slug || generateSlug(stage.name),
            tenant_id: currentTenant!.id,
          }))
        );
        if (error) throw error;
      }

      toast.success("Etapas atualizadas!");
      onStagesUpdate();
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving stages:", error);
      toast.error("Erro ao salvar etapas");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editor de Etapas de Documentos</DialogTitle>
            <DialogDescription>Crie, edite e organize as etapas do funil de documentos</DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="space-y-2">
                  <Label>Nova Etapa</Label>
                  <Input value={newStageName} onChange={(e) => setNewStageName(e.target.value)} placeholder="Nome da etapa..." onKeyDown={(e) => e.key === "Enter" && handleAddStage()} />
                </div>
                <div className="space-y-2">
                  <Label>Cor</Label>
                  <div className="flex gap-2">
                    {PRESET_COLORS.map(color => (
                      <button key={color} type="button" className={`w-8 h-8 rounded-full border-2 transition-all ${selectedColor === color ? "border-foreground scale-110" : "border-transparent"}`} style={{ backgroundColor: color }} onClick={() => setSelectedColor(color)} />
                    ))}
                  </div>
                </div>
                <Button onClick={handleAddStage} className="w-full"><Plus className="mr-2 h-4 w-4" />Adicionar Etapa</Button>
              </CardContent>
            </Card>

            <div className="space-y-2">
              <Label>Etapas Atuais</Label>
              <div className="space-y-2">
                {editingStages.map((stage, index) => (
                  <Card key={stage.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col gap-0.5">
                          <Button variant="ghost" size="icon" className="h-6 w-6" disabled={index === 0} onClick={() => { const n = [...editingStages]; [n[index - 1], n[index]] = [n[index], n[index - 1]]; setEditingStages(n); }}>
                            <ChevronUp className="h-3 w-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6" disabled={index === editingStages.length - 1} onClick={() => { const n = [...editingStages]; [n[index], n[index + 1]] = [n[index + 1], n[index]]; setEditingStages(n); }}>
                            <ChevronDown className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="flex-1 flex items-center gap-3">
                          <Input value={stage.name} onChange={(e) => setEditingStages(editingStages.map(s => s.id === stage.id ? { ...s, name: e.target.value, slug: s.isNew ? generateSlug(e.target.value) : s.slug } : s))} className="flex-1" />
                          <div className="flex gap-1">
                            {PRESET_COLORS.map(color => (
                              <button key={color} type="button" className={`w-6 h-6 rounded-full border transition-all ${stage.color === color ? "border-foreground scale-110" : "border-transparent"}`} style={{ backgroundColor: color }} onClick={() => setEditingStages(editingStages.map(s => s.id === stage.id ? { ...s, color } : s))} />
                            ))}
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => handleRemoveStage(stage)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {editingStages.length === 0 && <div className="text-center py-8 text-muted-foreground text-sm">Nenhuma etapa criada</div>}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button onClick={handleSave} disabled={saving}>{saving ? "Salvando..." : "Salvar Alterações"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-amber-500" />Etapa contém formulários</AlertDialogTitle>
            <AlertDialogDescription>A etapa "{stageToDelete?.name}" possui <strong>{formsInStage} formulário(s)</strong>. Selecione para onde movê-los:</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Select value={targetStageId} onValueChange={setTargetStageId}>
              <SelectTrigger><SelectValue placeholder="Selecione a etapa de destino" /></SelectTrigger>
              <SelectContent>
                {editingStages.filter(s => s.id !== stageToDelete?.id).map(stage => (
                  <SelectItem key={stage.id} value={stage.id}>{stage.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setStageToDelete(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDeleteWithForms} disabled={!targetStageId}>Mover e excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
