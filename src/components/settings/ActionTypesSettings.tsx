import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

export function ActionTypesSettings() {
  const { currentTenant } = useTenant();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#3b82f6");

  const { data: types = [] } = useQuery({
    queryKey: ["action-types-settings", currentTenant?.id],
    enabled: !!currentTenant?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lead_action_types")
        .select("*")
        .eq("tenant_id", currentTenant!.id)
        .order("order_index", { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  const upsert = useMutation({
    mutationFn: async () => {
      if (!currentTenant) throw new Error("Sem tenant");
      if (editingId) {
        const { error } = await supabase.from("lead_action_types").update({ name, color }).eq("id", editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("lead_action_types").insert({
          tenant_id: currentTenant.id,
          name,
          color,
          icon: "Calendar",
          order_index: types.length,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["action-types-settings"] });
      qc.invalidateQueries({ queryKey: ["lead_action_types"] });
      toast.success("Tipo salvo");
      setOpen(false); setName(""); setColor("#3b82f6"); setEditingId(null);
    },
    onError: (e: any) => toast.error(e?.message || "Erro"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("lead_action_types").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["action-types-settings"] });
      qc.invalidateQueries({ queryKey: ["lead_action_types"] });
      toast.success("Tipo excluído");
    },
    onError: (e: any) => toast.error(e?.message || "Erro"),
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between">
        <div>
          <CardTitle>Tipos de Ação</CardTitle>
          <CardDescription>Personalize os tipos de ação usados no calendário e nos leads.</CardDescription>
        </div>
        <Button size="sm" onClick={() => { setEditingId(null); setName(""); setColor("#3b82f6"); setOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Novo tipo
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {types.length === 0 && <p className="text-sm text-muted-foreground">Nenhum tipo cadastrado.</p>}
        {types.map((t: any) => (
          <div key={t.id} className="flex items-center justify-between rounded-md border p-3">
            <div className="flex items-center gap-3">
              <Badge variant="outline" style={{ borderColor: t.color, color: t.color }}>{t.name}</Badge>
              <span className="text-xs text-muted-foreground">{t.color}</span>
            </div>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" onClick={() => { setEditingId(t.id); setName(t.name); setColor(t.color); setOpen(true); }}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => remove.mutate(t.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingId ? "Editar tipo" : "Novo tipo"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Visita técnica" />
            </div>
            <div className="space-y-1">
              <Label>Cor</Label>
              <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-20 p-1" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => upsert.mutate()} disabled={!name || upsert.isPending}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
