import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Plus, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useLeadAppointments, type LeadAppointment } from "@/hooks/useAppointments";
import { AppointmentDialog } from "@/components/appointments/AppointmentDialog";
import { toast } from "sonner";

const STATUS_LABEL: Record<string, string> = {
  scheduled: "Agendada",
  confirmed: "Confirmada",
  done: "Realizada",
  cancelled: "Cancelada",
};

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  scheduled: "default",
  confirmed: "secondary",
  done: "outline",
  cancelled: "destructive",
};

export function LeadAppointmentsSection({ leadId }: { leadId: string }) {
  const { data: appts = [], isLoading, remove } = useLeadAppointments(leadId);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LeadAppointment | null>(null);

  const handleNew = () => {
    setEditing(null);
    setOpen(true);
  };

  const handleEdit = (a: LeadAppointment) => {
    setEditing(a);
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir esta visita?")) return;
    try {
      await remove.mutateAsync(id);
      toast.success("Visita removida");
    } catch (e: any) {
      toast.error(e.message || "Erro");
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Calendar className="h-5 w-5" /> Visitas agendadas
        </CardTitle>
        <Button size="sm" onClick={handleNew}>
          <Plus className="h-4 w-4 mr-1" /> Agendar visita
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : appts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma visita agendada.</p>
        ) : (
          appts.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">{a.title}</span>
                  <Badge variant={STATUS_VARIANT[a.status] || "default"}>{STATUS_LABEL[a.status]}</Badge>
                </div>
                <div className="text-sm text-muted-foreground">
                  {format(new Date(a.scheduled_at), "dd 'de' MMMM, HH:mm", { locale: ptBR })}
                </div>
                {a.location && (
                  <div className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                    <MapPin className="h-3 w-3" /> {a.location}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" onClick={() => handleEdit(a)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleDelete(a.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>

      <AppointmentDialog
        open={open}
        onOpenChange={setOpen}
        leadId={leadId}
        appointment={editing}
      />
    </Card>
  );
}
