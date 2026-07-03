import { useState } from "react";
import { useTenant } from "@/contexts/TenantContext";
import { useTenantTags } from "@/hooks/useLeadTags";
import { useStageTagRules } from "@/hooks/useStageTagRules";
import { usePermissions } from "@/hooks/usePermissions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tag as TagIcon, Plus, X } from "lucide-react";
import { toast } from "sonner";

interface Props {
  stageId: string;
  pipelineId: string;
}

export function StageAutoTagRules({ stageId, pipelineId }: Props) {
  const { currentTenant } = useTenant();
  const tenantId = currentTenant?.id;
  const { isAdmin, isManager } = usePermissions();
  const canManage = isAdmin || isManager;

  const { tags } = useTenantTags(tenantId);
  const { rules, loading, addRule, removeRule } = useStageTagRules(stageId, tenantId);

  const [selectedTag, setSelectedTag] = useState("");
  const [action, setAction] = useState<"add" | "remove">("add");
  const [saving, setSaving] = useState(false);

  const handleAdd = async () => {
    if (!selectedTag) {
      toast.error("Selecione uma etiqueta");
      return;
    }
    setSaving(true);
    try {
      await addRule({ pipeline_id: pipelineId, tag_id: selectedTag, action });
      setSelectedTag("");
      toast.success("Regra adicionada");
    } catch (e: any) {
      toast.error(e?.message || "Erro ao adicionar regra");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await removeRule(id);
    } catch (e: any) {
      toast.error(e?.message || "Erro ao remover regra");
    }
  };

  const tagById = (id: string) => tags.find((t) => t.id === id);

  return (
    <div className="space-y-3 pt-2 border-t">
      <div className="flex items-center gap-2">
        <TagIcon className="h-4 w-4 text-muted-foreground" />
        <Label className="text-sm">Etiquetas automáticas ao entrar nesta etapa</Label>
      </div>
      <p className="text-xs text-muted-foreground">
        Aplicado quando o lead é movido para esta etapa (manual, drag-and-drop, API ou
        automação).
      </p>

      {loading ? (
        <p className="text-xs text-muted-foreground">Carregando regras…</p>
      ) : rules.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">Nenhuma regra configurada.</p>
      ) : (
        <div className="space-y-1.5">
          {rules.map((r) => {
            const tag = tagById(r.tag_id);
            return (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-md border bg-card px-2 py-1.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-3 w-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: tag?.color || "#999" }}
                  />
                  <span className="text-sm truncate">{tag?.name || "(removida)"}</span>
                  <span
                    className={`text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded ${
                      r.action === "add"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                        : "bg-destructive/15 text-destructive"
                    }`}
                  >
                    {r.action === "add" ? "Adicionar" : "Remover"}
                  </span>
                </div>
                {canManage && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => handleRemove(r.id)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {canManage && tags.length > 0 && (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Label className="text-xs">Etiqueta</Label>
            <Select value={selectedTag} onValueChange={setSelectedTag}>
              <SelectTrigger>
                <SelectValue placeholder="Selecionar..." />
              </SelectTrigger>
              <SelectContent>
                {tags.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: t.color }}
                      />
                      {t.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-32">
            <Label className="text-xs">Ação</Label>
            <Select value={action} onValueChange={(v) => setAction(v as "add" | "remove")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="add">Adicionar</SelectItem>
                <SelectItem value="remove">Remover</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleAdd} disabled={saving} size="icon">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      )}

      {canManage && tags.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Crie etiquetas em <strong>Configurações → Etiquetas</strong> primeiro.
        </p>
      )}
    </div>
  );
}
