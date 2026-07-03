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

interface StageEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stages: Stage[];
  onStagesUpdate: () => void;
}

const PRESET_COLORS = [
  "#10b981", // green
  "#3b82f6", // blue
  "#f59e0b", // orange
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#f97316", // orange-500
  "#22c55e", // green-500
  "#ef4444", // red
];

// Generate a slug from a name
const generateSlug = (name: string): string => {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // remove accents
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
};

export function StageEditor({ open, onOpenChange, stages, onStagesUpdate }: StageEditorProps) {
  const { currentTenant } = useTenant();
  const [editingStages, setEditingStages] = useState<Stage[]>([]);
  const [newStageName, setNewStageName] = useState("");
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);
  const [saving, setSaving] = useState(false);
  
  // State for delete confirmation with leads
  const [stageToDelete, setStageToDelete] = useState<Stage | null>(null);
  const [leadsInStage, setLeadsInStage] = useState<number>(0);
  const [targetStageId, setTargetStageId] = useState<string>("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Reset editing stages when dialog opens or stages prop changes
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
    
    // Check for duplicate slug
    if (editingStages.some(s => s.slug === slug)) {
      toast.error("Já existe uma etapa com nome similar");
      return;
    }

    const newStage: Stage = {
      id: `temp-${Date.now()}`,
      name: newStageName,
      order_index: editingStages.length + 1,
      color: selectedColor,
      slug: slug,
      isNew: true,
    };

    setEditingStages([...editingStages, newStage]);
    setNewStageName("");
  };

  const handleRemoveStage = async (stage: Stage) => {
    // Check if there are leads in this stage
    const stageSlug = stage.slug || stage.name.toLowerCase();
    
    const { count, error } = await supabase
      .from("leads")
      .select("*", { count: "exact", head: true })
      .eq("stage", stageSlug)
      .eq("tenant_id", currentTenant!.id);

    if (error) {
      console.error("Error checking leads:", error);
      // Continue with removal anyway for new stages
      if (stage.isNew) {
        setEditingStages(editingStages.filter((s) => s.id !== stage.id));
        return;
      }
    }

    if (count && count > 0) {
      // Stage has leads, show confirmation dialog
      setStageToDelete(stage);
      setLeadsInStage(count);
      setTargetStageId("");
      setDeleteDialogOpen(true);
    } else {
      // No leads, remove directly
      setEditingStages(editingStages.filter((s) => s.id !== stage.id));
    }
  };

  const handleConfirmDeleteWithLeads = async () => {
    if (!stageToDelete || !targetStageId) {
      toast.error("Selecione uma etapa de destino");
      return;
    }

    const targetStage = editingStages.find(s => s.id === targetStageId);
    if (!targetStage) return;

    const sourceSlug = stageToDelete.slug || stageToDelete.name.toLowerCase();
    const targetSlug = targetStage.slug || targetStage.name.toLowerCase();

    try {
      // Move all leads to target stage
      const { error } = await supabase
        .from("leads")
        .update({ stage: targetSlug })
        .eq("stage", sourceSlug)
        .eq("tenant_id", currentTenant!.id);

      if (error) throw error;

      // Remove the stage from editing list
      setEditingStages(editingStages.filter((s) => s.id !== stageToDelete.id));
      setDeleteDialogOpen(false);
      setStageToDelete(null);
      
      toast.success(`${leadsInStage} leads movidos para "${targetStage.name}"`);
    } catch (error) {
      console.error("Error moving leads:", error);
      toast.error("Erro ao mover leads");
    }
  };

  const handleUpdateStageName = (id: string, name: string) => {
    setEditingStages(
      editingStages.map((s) => {
        if (s.id === id) {
          // Update slug only for new stages
          const newSlug = s.isNew ? generateSlug(name) : s.slug;
          return { ...s, name, slug: newSlug };
        }
        return s;
      })
    );
  };

  const handleUpdateStageColor = (id: string, color: string) => {
    setEditingStages(
      editingStages.map((s) => (s.id === id ? { ...s, color } : s))
    );
  };

  const handleSave = async () => {
    setSaving(true);

    try {
      const existingStageIds = stages.map(s => s.id);
      const editingStageIds = editingStages.filter(s => !s.isNew).map(s => s.id);
      
      // Find stages to delete (exist in original but not in editing)
      const stagesToDelete = existingStageIds.filter(id => !editingStageIds.includes(id));
      
      // Find stages to update (exist in both)
      const stagesToUpdate = editingStages.filter(s => !s.isNew && existingStageIds.includes(s.id));
      
      // Find stages to insert (new ones)
      const stagesToInsert = editingStages.filter(s => s.isNew);

      // Delete removed stages
      if (stagesToDelete.length > 0) {
        const { error: deleteError } = await supabase
          .from("funil_etapas")
          .delete()
          .in("id", stagesToDelete);

        if (deleteError) throw deleteError;
      }

      // Update existing stages
      for (let i = 0; i < stagesToUpdate.length; i++) {
        const stage = stagesToUpdate[i];
        const newOrderIndex = editingStages.findIndex(s => s.id === stage.id) + 1;
        
        const { error: updateError } = await supabase
          .from("funil_etapas")
          .update({
            name: stage.name,
            color: stage.color,
            order_index: newOrderIndex,
            slug: stage.slug || generateSlug(stage.name),
          })
          .eq("id", stage.id);

        if (updateError) throw updateError;
      }

      // Insert new stages
      if (stagesToInsert.length > 0) {
        const newStages = stagesToInsert.map((stage) => ({
          name: stage.name,
          order_index: editingStages.findIndex(s => s.id === stage.id) + 1,
          color: stage.color,
          slug: stage.slug || generateSlug(stage.name),
          tenant_id: currentTenant!.id,
        }));

        const { error: insertError } = await supabase
          .from("funil_etapas")
          .insert(newStages);

        if (insertError) throw insertError;
      }

      toast.success("Etapas atualizadas com sucesso!");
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
            <DialogTitle>Editor de Etapas do Funil</DialogTitle>
            <DialogDescription>
              Crie, edite e organize as etapas do seu funil de vendas
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Add New Stage */}
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-stage">Nova Etapa</Label>
                  <Input
                    id="new-stage"
                    value={newStageName}
                    onChange={(e) => setNewStageName(e.target.value)}
                    placeholder="Nome da etapa..."
                    onKeyDown={(e) => e.key === "Enter" && handleAddStage()}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Cor da Etapa</Label>
                  <div className="flex gap-2">
                    {PRESET_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={`w-8 h-8 rounded-full border-2 transition-all ${
                          selectedColor === color
                            ? "border-foreground scale-110"
                            : "border-transparent"
                        }`}
                        style={{ backgroundColor: color }}
                        onClick={() => setSelectedColor(color)}
                      />
                    ))}
                  </div>
                </div>

                <Button onClick={handleAddStage} className="w-full">
                  <Plus className="mr-2 h-4 w-4" />
                  Adicionar Etapa
                </Button>
              </CardContent>
            </Card>

            {/* Existing Stages */}
            <div className="space-y-2">
              <Label>Etapas Atuais</Label>
              <div className="space-y-2">
                {editingStages.map((stage, index) => (
                  <Card key={stage.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            disabled={index === 0}
                            onClick={() => {
                              const newStages = [...editingStages];
                              [newStages[index - 1], newStages[index]] = [newStages[index], newStages[index - 1]];
                              setEditingStages(newStages);
                            }}
                          >
                            <ChevronUp className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            disabled={index === editingStages.length - 1}
                            onClick={() => {
                              const newStages = [...editingStages];
                              [newStages[index], newStages[index + 1]] = [newStages[index + 1], newStages[index]];
                              setEditingStages(newStages);
                            }}
                          >
                            <ChevronDown className="h-3 w-3" />
                          </Button>
                        </div>
                        
                        <div className="flex-1 flex items-center gap-3">
                          <Input
                            value={stage.name}
                            onChange={(e) =>
                              handleUpdateStageName(stage.id, e.target.value)
                            }
                            className="flex-1"
                          />

                          <div className="flex gap-1">
                            {PRESET_COLORS.map((color) => (
                              <button
                                key={color}
                                type="button"
                                className={`w-6 h-6 rounded-full border transition-all ${
                                  stage.color === color
                                    ? "border-foreground scale-110"
                                    : "border-transparent"
                                }`}
                                style={{ backgroundColor: color }}
                                onClick={() => handleUpdateStageColor(stage.id, color)}
                              />
                            ))}
                          </div>
                        </div>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveStage(stage)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {editingStages.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    Nenhuma etapa criada ainda
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Stage with Leads Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Etapa contém leads
            </AlertDialogTitle>
            <AlertDialogDescription>
              A etapa "{stageToDelete?.name}" possui <strong>{leadsInStage} lead(s)</strong>.
              Para excluir esta etapa, selecione para onde mover os leads:
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Select value={targetStageId} onValueChange={setTargetStageId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a etapa de destino" />
              </SelectTrigger>
              <SelectContent>
                {editingStages
                  .filter(s => s.id !== stageToDelete?.id)
                  .map((stage) => (
                    <SelectItem key={stage.id} value={stage.id}>
                      {stage.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setStageToDelete(null)}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDeleteWithLeads}
              disabled={!targetStageId}
            >
              Mover leads e excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
