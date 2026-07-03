import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Calendar } from "lucide-react";
import { useLeadActions, useToggleActionStatus, useDeleteLeadAction, useActionTypes, LeadAction } from "@/hooks/useLeadActions";
import { LeadActionDialog } from "./LeadActionDialog";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  leadId: string;
}

export function LeadActionsSection({ leadId }: Props) {
  const { data: actions = [], isLoading } = useLeadActions(leadId);
  const { data: types = [] } = useActionTypes();
  const toggle = useToggleActionStatus();
  const del = useDeleteLeadAction();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LeadAction | null>(null);

  const typeMap = Object.fromEntries(types.map((t) => [t.id, t]));

  const pendentes = actions.filter((a) => a.status === "pendente");
  const concluidas = actions.filter((a) => a.status === "concluida");

  const renderItem = (a: LeadAction) => {
    const t = a.action_type_id ? typeMap[a.action_type_id] : null;
    const date = new Date(a.scheduled_at);
    const isOverdue = a.status === "pendente" && date < new Date();
    return (
      <div key={a.id} className="flex items-start gap-3 rounded-lg border p-3">
        <Checkbox
          checked={a.status === "concluida"}
          onCheckedChange={(v) =>
            toggle.mutate({ id: a.id, status: v ? "concluida" : "pendente" })
          }
          className="mt-1"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {t && (
              <Badge variant="outline" style={{ borderColor: t.color, color: t.color }}>
                {t.name}
              </Badge>
            )}
            <span className={`font-medium ${a.status === "concluida" ? "line-through text-muted-foreground" : ""}`}>
              {a.title}
            </span>
            {isOverdue && <Badge variant="destructive">Atrasada</Badge>}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {format(date, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
            {a.duration_minutes ? ` · ${a.duration_minutes} min` : ""}
          </div>
          {a.description && <p className="text-sm mt-1 text-muted-foreground">{a.description}</p>}
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => { setEditing(a); setDialogOpen(true); }}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => del.mutate(a.id)}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5" /> Ações agendadas</CardTitle>
        <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Agendar ação
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : actions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma ação agendada.</p>
        ) : (
          <>
            {pendentes.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-muted-foreground">Pendentes ({pendentes.length})</h4>
                {pendentes.map(renderItem)}
              </div>
            )}
            {concluidas.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-muted-foreground">Concluídas ({concluidas.length})</h4>
                {concluidas.map(renderItem)}
              </div>
            )}
          </>
        )}
      </CardContent>

      <LeadActionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        leadId={leadId}
        action={editing}
      />
    </Card>
  );
}
