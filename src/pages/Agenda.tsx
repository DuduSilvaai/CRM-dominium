import { useMemo, useState } from "react";
import { useTenant } from "@/contexts/TenantContext";
import { useTenantAppointments } from "@/hooks/useAppointments";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, MapPin, ChevronLeft, ChevronRight } from "lucide-react";
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useNavigate } from "react-router-dom";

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

export default function Agenda() {
  const { currentTenant } = useTenant();
  const navigate = useNavigate();
  const [cursor, setCursor] = useState(new Date());

  const range = useMemo(() => ({
    from: startOfMonth(cursor).toISOString(),
    to: endOfMonth(cursor).toISOString(),
  }), [cursor]);

  const { data: appts = [], isLoading } = useTenantAppointments(currentTenant?.id, range);

  const grouped = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const a of appts) {
      const day = format(new Date(a.scheduled_at), "yyyy-MM-dd");
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(a);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [appts]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <CalendarIcon className="h-7 w-7" /> Agenda de visitas
          </h1>
          <p className="text-muted-foreground">Todas as visitas agendadas aos seus leads.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setCursor((c) => subMonths(c, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-medium capitalize min-w-[140px] text-center">
            {format(cursor, "MMMM yyyy", { locale: ptBR })}
          </span>
          <Button variant="outline" size="icon" onClick={() => setCursor((c) => addMonths(c, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : grouped.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Nenhuma visita agendada neste mês.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {grouped.map(([day, items]) => (
            <Card key={day}>
              <CardHeader>
                <CardTitle className="text-base capitalize">
                  {format(new Date(day), "EEEE, dd 'de' MMMM", { locale: ptBR })}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {items.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => a.leads?.id && navigate(`/leads/${a.leads.id}`)}
                    className="w-full text-left flex items-center justify-between gap-3 rounded-md border p-3 hover:bg-accent"
                  >
                    <div>
                      <div className="font-medium">{a.title}</div>
                      <div className="text-sm text-muted-foreground">
                        {format(new Date(a.scheduled_at), "HH:mm")} • {a.leads?.name || "Lead"}
                      </div>
                      {a.location && (
                        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                          <MapPin className="h-3 w-3" /> {a.location}
                        </div>
                      )}
                    </div>
                    <Badge variant={STATUS_VARIANT[a.status] || "default"}>
                      {STATUS_LABEL[a.status] || a.status}
                    </Badge>
                  </button>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
