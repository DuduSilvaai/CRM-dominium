import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useActionTypes, useUpsertLeadAction, LeadAction } from "@/hooks/useLeadActions";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useQuery } from "@tanstack/react-query";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId?: string;
  action?: LeadAction | null;
  defaultDate?: Date;
}

function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function LeadActionDialog({ open, onOpenChange, leadId, action, defaultDate }: Props) {
  const { data: types = [] } = useActionTypes();
  const { currentTenant } = useTenant();
  const upsert = useUpsertLeadAction();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [typeId, setTypeId] = useState<string>("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [duration, setDuration] = useState(30);
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [selectedLeadId, setSelectedLeadId] = useState<string>(leadId || "");

  const { data: members = [] } = useQuery({
    queryKey: ["tenant-members-profiles", currentTenant?.id],
    enabled: !!currentTenant?.id && open,
    queryFn: async () => {
      const { data: m } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant!.id)
        .eq("is_active", true);
      const ids = (m || []).map((x) => x.user_id);
      if (ids.length === 0) return [];
      const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      return profiles || [];
    },
  });

  const { data: leadsList = [] } = useQuery({
    queryKey: ["leads-mini", currentTenant?.id],
    enabled: !!currentTenant?.id && open && !leadId,
    queryFn: async () => {
      const { data } = await supabase
        .from("leads")
        .select("id, name")
        .eq("tenant_id", currentTenant!.id)
        .order("name", { ascending: true })
        .limit(500);
      return data || [];
    },
  });

  useEffect(() => {
    if (!open) return;
    if (action) {
      setTitle(action.title);
      setDescription(action.description || "");
      setTypeId(action.action_type_id || "");
      setScheduledAt(toLocalInput(new Date(action.scheduled_at)));
      setDuration(action.duration_minutes);
      setAssignedTo(action.assigned_to || "");
      setSelectedLeadId(action.lead_id);
    } else {
      setTitle("");
      setDescription("");
      setTypeId(types[0]?.id || "");
      setScheduledAt(toLocalInput(defaultDate || new Date()));
      setDuration(30);
      setAssignedTo("");
      setSelectedLeadId(leadId || "");
    }
  }, [open, action, leadId, defaultDate, types]);

  const handleSave = async () => {
    if (!selectedLeadId || !title || !scheduledAt) return;
    await upsert.mutateAsync({
      id: action?.id,
      lead_id: selectedLeadId,
      action_type_id: typeId || null,
      title,
      description,
      scheduled_at: new Date(scheduledAt).toISOString(),
      duration_minutes: duration,
      assigned_to: assignedTo || null,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{action ? "Editar ação" : "Nova ação"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {!leadId && (
            <div className="space-y-1">
              <Label>Lead *</Label>
              <Select value={selectedLeadId} onValueChange={setSelectedLeadId}>
                <SelectTrigger><SelectValue placeholder="Selecione o lead" /></SelectTrigger>
                <SelectContent>
                  {leadsList.map((l: any) => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1">
            <Label>Tipo</Label>
            <Select value={typeId} onValueChange={setTypeId}>
              <SelectTrigger><SelectValue placeholder="Tipo" /></SelectTrigger>
              <SelectContent>
                {types.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Título *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Visita ao apartamento 102" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Data e hora *</Label>
              <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Duração (min)</Label>
              <Input type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(parseInt(e.target.value) || 30)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Responsável</Label>
            <Select value={assignedTo || "self"} onValueChange={(v) => setAssignedTo(v === "self" ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="self">Eu mesmo</SelectItem>
                {members.map((m: any) => (
                  <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Descrição</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={upsert.isPending || !title || !scheduledAt || !selectedLeadId}>
            {upsert.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
