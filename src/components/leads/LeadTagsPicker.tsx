import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tag as TagIcon, Check, Plus } from "lucide-react";
import { useTenantTags, type LeadTag } from "@/hooks/useLeadTags";
import { useAuth } from "@/contexts/AuthContext";
import { LeadTagBadges } from "./LeadTagBadges";
import { toast } from "sonner";

interface LeadTagsPickerProps {
  leadId: string;
  tenantId: string;
  currentTags: LeadTag[];
  onChange?: (tags: LeadTag[]) => void;
  variant?: "inline" | "button";
}

export function LeadTagsPicker({
  leadId,
  tenantId,
  currentTags,
  onChange,
  variant = "inline",
}: LeadTagsPickerProps) {
  const { user } = useAuth();
  const { tags: catalog, loading } = useTenantTags(tenantId);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<LeadTag[]>(currentTags);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    setSelected(currentTags);
  }, [currentTags.map((t) => t.id).join(",")]);

  const isSelected = (tagId: string) => selected.some((t) => t.id === tagId);

  const toggleTag = async (tag: LeadTag) => {
    setSaving(tag.id);
    try {
      if (isSelected(tag.id)) {
        const { error } = await supabase
          .from("lead_tag_assignments")
          .delete()
          .eq("lead_id", leadId)
          .eq("tag_id", tag.id);
        if (error) throw error;
        const next = selected.filter((t) => t.id !== tag.id);
        setSelected(next);
        onChange?.(next);
      } else {
        const { error } = await supabase.from("lead_tag_assignments").insert({
          lead_id: leadId,
          tag_id: tag.id,
          tenant_id: tenantId,
          created_by: user?.id ?? null,
        });
        if (error) throw error;
        const next = [...selected, tag];
        setSelected(next);
        onChange?.(next);
      }
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Erro ao atualizar etiqueta");
    } finally {
      setSaving(null);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {variant === "button" ? (
          <Button variant="outline" size="sm">
            <TagIcon className="h-4 w-4 mr-2" />
            Etiquetas
            {selected.length > 0 && (
              <span className="ml-2 text-xs text-muted-foreground">({selected.length})</span>
            )}
          </Button>
        ) : (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <Plus className="h-3 w-3" />
            Etiqueta
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent
        className="w-64 p-2"
        align="start"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-xs font-medium text-muted-foreground px-2 py-1.5">
          Selecionar etiquetas
        </div>
        {loading ? (
          <div className="text-sm text-muted-foreground px-2 py-4 text-center">
            Carregando...
          </div>
        ) : catalog.length === 0 ? (
          <div className="text-sm text-muted-foreground px-2 py-4 text-center">
            Nenhuma etiqueta criada ainda.
            <br />
            <span className="text-xs">Vá em Configurações → Etiquetas.</span>
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto space-y-0.5">
            {catalog.map((tag) => {
              const active = isSelected(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  disabled={saving === tag.id}
                  onClick={() => toggleTag(tag)}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-accent text-sm transition-colors text-left"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: tag.color }}
                    />
                    <span className="truncate">{tag.name}</span>
                  </span>
                  {active && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
        {selected.length > 0 && (
          <div className="border-t mt-2 pt-2 px-1">
            <div className="text-[10px] uppercase text-muted-foreground mb-1">Aplicadas</div>
            <LeadTagBadges tags={selected} max={20} size="xs" />
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
