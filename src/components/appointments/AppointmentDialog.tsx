import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLeadAppointments, type LeadAppointment, type AppointmentStatus } from "@/hooks/useAppointments";
import { useTenant } from "@/contexts/TenantContext";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId: string;
  appointment?: LeadAppointment | null;
}

export function AppointmentDialog({ open, onOpenChange, leadId, appointment }: Props) {
  const { currentTenant } = useTenant();
  const { create, update } = useLeadAppointments(leadId);

  const [title, setTitle] = useState("Visita agendada");
  const [scheduledAt, setScheduledAt] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<AppointmentStatus>("scheduled");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (appointment) {
        setTitle(appointment.title || "Visita agendada");
        setScheduledAt(appointment.scheduled_at.slice(0, 16));
        setLocation(appointment.location || "");
        setNotes(appointment.notes || "");
        setStatus(appointment.status);
      } else {
        setTitle("Visita agendada");
        const d = new Date(Date.now() + 60 * 60 * 1000);
        d.setMinutes(0, 0, 0);
        setScheduledAt(d.toISOString().slice(0, 16));
        setLocation("");
        setNotes("");
        setStatus("scheduled");
      }
    }
  }, [open, appointment]);

  const handleSave = async () => {
    if (!scheduledAt) {
      toast.error("Informe a data e hora");
      return;
    }
    if (!currentTenant) return;
    setSaving(true);
    try {
      const iso = new Date(scheduledAt).toISOString();
      if (appointment) {
        await update.mutateAsync({
          id: appointment.id,
          patch: { title, scheduled_at: iso, location: location || null, notes: notes || null, status },
        });
        toast.success("Visita atualizada");
      } else {
        await create.mutateAsync({
          tenant_id: currentTenant.id,
          lead_id: leadId,
          title,
          scheduled_at: iso,
          location: location || null,
          notes: notes || null,
        });
        toast.success("Visita agendada");
      }
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{appointment ? "Editar visita" : "Agendar visita"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Título</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label>Data e hora</Label>
            <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </div>
          <div>
            <Label>Local</Label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Endereço ou link da visita" />
          </div>
          <div>
            <Label>Observações</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </div>
          {appointment && (
            <div>
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as AppointmentStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="scheduled">Agendada</SelectItem>
                  <SelectItem value="confirmed">Confirmada</SelectItem>
                  <SelectItem value="done">Realizada</SelectItem>
                  <SelectItem value="cancelled">Cancelada</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
