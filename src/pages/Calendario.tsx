import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDays, addMonths, addWeeks, endOfDay, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfDay, startOfMonth, startOfWeek, subMonths, subWeeks } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import { useCalendarActions, useActionTypes, useToggleActionStatus, useDeleteLeadAction, CalendarAction } from "@/hooks/useLeadActions";
import { useTenant } from "@/contexts/TenantContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LeadActionDialog } from "@/components/leadActions/LeadActionDialog";
import { cn } from "@/lib/utils";

type ViewMode = "month" | "week" | "day";

export default function Calendario() {
  const navigate = useNavigate();
  const { currentTenant } = useTenant();
  const { isAdmin, isManager } = usePermissions();
  const { user } = useAuth();
  const canSeeAll = isAdmin || isManager;

  const [view, setView] = useState<ViewMode>("month");
  const [anchor, setAnchor] = useState<Date>(new Date());
  const [assignedTo, setAssignedTo] = useState<string>(canSeeAll ? "all" : user?.id || "all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pendente" | "concluida">("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarAction | null>(null);
  const [defaultDate, setDefaultDate] = useState<Date | undefined>();
  const [sheetDate, setSheetDate] = useState<Date | null>(null);

  const range = useMemo(() => {
    if (view === "month") {
      const start = startOfWeek(startOfMonth(anchor), { weekStartsOn: 0 });
      const end = endOfWeek(endOfMonth(anchor), { weekStartsOn: 0 });
      return { start, end };
    }
    if (view === "week") {
      return { start: startOfWeek(anchor, { weekStartsOn: 0 }), end: endOfWeek(anchor, { weekStartsOn: 0 }) };
    }
    return { start: startOfDay(anchor), end: endOfDay(anchor) };
  }, [view, anchor]);

  const { data: types = [] } = useActionTypes();
  const typeMap = Object.fromEntries(types.map((t) => [t.id, t]));

  const { data: actions = [], isLoading } = useCalendarActions({
    startDate: range.start.toISOString(),
    endDate: range.end.toISOString(),
    assignedTo: assignedTo === "all" ? null : assignedTo,
    status: statusFilter,
  });

  const { data: members = [] } = useQuery({
    queryKey: ["calendar-members", currentTenant?.id],
    enabled: !!currentTenant?.id && canSeeAll,
    queryFn: async () => {
      const { data: tm } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant!.id)
        .eq("is_active", true);
      const ids = (tm || []).map((x) => x.user_id);
      if (!ids.length) return [];
      const { data } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      return data || [];
    },
  });

  const toggle = useToggleActionStatus();
  const del = useDeleteLeadAction();

  const goPrev = () => setAnchor(view === "month" ? subMonths(anchor, 1) : view === "week" ? subWeeks(anchor, 1) : addDays(anchor, -1));
  const goNext = () => setAnchor(view === "month" ? addMonths(anchor, 1) : view === "week" ? addWeeks(anchor, 1) : addDays(anchor, 1));

  const actionsByDay = useMemo(() => {
    const map: Record<string, CalendarAction[]> = {};
    actions.forEach((a) => {
      const key = format(new Date(a.scheduled_at), "yyyy-MM-dd");
      (map[key] = map[key] || []).push(a);
    });
    return map;
  }, [actions]);

  const headerLabel =
    view === "month" ? format(anchor, "MMMM 'de' yyyy", { locale: ptBR })
    : view === "week" ? `${format(range.start, "dd/MM")} – ${format(range.end, "dd/MM/yyyy")}`
    : format(anchor, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });

  const openNew = (d?: Date) => { setEditing(null); setDefaultDate(d); setDialogOpen(true); };
  const openEdit = (a: CalendarAction) => { setEditing(a); setDefaultDate(undefined); setDialogOpen(true); };

  const sheetActions = sheetDate ? (actionsByDay[format(sheetDate, "yyyy-MM-dd")] || []) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <CalendarIcon className="h-7 w-7" /> Calendário
        </h1>
        <Button onClick={() => openNew()}>
          <Plus className="h-4 w-4 mr-1" /> Nova ação
        </Button>
      </div>

      <Card className="p-3 md:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={goPrev}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>Hoje</Button>
            <Button variant="outline" size="icon" onClick={goNext}><ChevronRight className="h-4 w-4" /></Button>
            <span className="font-semibold capitalize ml-2">{headerLabel}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={view} onValueChange={(v) => setView(v as ViewMode)}>
              <TabsList>
                <TabsTrigger value="month">Mês</TabsTrigger>
                <TabsTrigger value="week">Semana</TabsTrigger>
                <TabsTrigger value="day">Dia</TabsTrigger>
              </TabsList>
            </Tabs>
            {canSeeAll && (
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos corretores</SelectItem>
                  {members.map((m: any) => (
                    <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos status</SelectItem>
                <SelectItem value="pendente">Pendentes</SelectItem>
                <SelectItem value="concluida">Concluídas</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-muted-foreground">Carregando...</div>
        ) : view === "month" ? (
          <MonthView range={range} anchor={anchor} actionsByDay={actionsByDay} typeMap={typeMap} onDayClick={(d) => setSheetDate(d)} />
        ) : view === "week" ? (
          <WeekView range={range} actionsByDay={actionsByDay} typeMap={typeMap} onDayClick={(d) => setSheetDate(d)} />
        ) : (
          <DayView date={anchor} actions={actions} typeMap={typeMap} onEdit={openEdit} onToggle={(a) => toggle.mutate({ id: a.id, status: a.status === "concluida" ? "pendente" : "concluida" })} onDelete={(a) => del.mutate(a.id)} onOpenLead={(id) => navigate(`/leads/${id}`)} />
        )}
      </Card>

      <Sheet open={!!sheetDate} onOpenChange={(o) => !o && setSheetDate(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="capitalize">
              {sheetDate && format(sheetDate, "EEEE, dd 'de' MMMM", { locale: ptBR })}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-2">
            <Button size="sm" className="w-full" onClick={() => { setSheetDate(null); openNew(sheetDate || undefined); }}>
              <Plus className="h-4 w-4 mr-1" /> Nova ação neste dia
            </Button>
            {sheetActions.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Sem ações neste dia.</p>
            ) : (
              sheetActions.map((a) => {
                const t = a.action_type_id ? typeMap[a.action_type_id] : null;
                return (
                  <div key={a.id} className="rounded-lg border p-3 space-y-1">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        checked={a.status === "concluida"}
                        onCheckedChange={(v) => toggle.mutate({ id: a.id, status: v ? "concluida" : "pendente" })}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {t && <Badge variant="outline" style={{ borderColor: t.color, color: t.color }}>{t.name}</Badge>}
                          <span className={cn("font-medium", a.status === "concluida" && "line-through text-muted-foreground")}>{a.title}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{format(new Date(a.scheduled_at), "HH:mm")} · {a.lead?.name || "—"}</p>
                        {a.description && <p className="text-sm mt-1 text-muted-foreground">{a.description}</p>}
                      </div>
                    </div>
                    <div className="flex gap-1 justify-end">
                      {a.lead && (
                        <Button variant="ghost" size="sm" onClick={() => navigate(`/leads/${a.lead!.id}`)}>
                          <ExternalLink className="h-3 w-3 mr-1" /> Lead
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => { setSheetDate(null); openEdit(a); }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => del.mutate(a.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </SheetContent>
      </Sheet>

      <LeadActionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        action={editing}
        defaultDate={defaultDate}
      />
    </div>
  );
}

function MonthView({ range, anchor, actionsByDay, typeMap, onDayClick }: any) {
  const days: Date[] = [];
  let d = range.start;
  while (d <= range.end) {
    days.push(d);
    d = addDays(d, 1);
  }
  const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const today = new Date();

  return (
    <div className="grid grid-cols-7 gap-1">
      {weekdays.map((w) => (
        <div key={w} className="text-xs font-semibold text-muted-foreground text-center py-1">{w}</div>
      ))}
      {days.map((day) => {
        const key = format(day, "yyyy-MM-dd");
        const dayActions = actionsByDay[key] || [];
        const inMonth = isSameMonth(day, anchor);
        const isToday = isSameDay(day, today);
        return (
          <button
            key={key}
            onClick={() => onDayClick(day)}
            className={cn(
              "min-h-[88px] rounded-md border p-1.5 text-left transition-colors hover:bg-accent/40",
              !inMonth && "bg-muted/40 text-muted-foreground",
              isToday && "border-primary"
            )}
          >
            <div className={cn("text-xs font-semibold mb-1", isToday && "text-primary")}>{format(day, "d")}</div>
            <div className="space-y-0.5">
              {dayActions.slice(0, 3).map((a: CalendarAction) => {
                const t = a.action_type_id ? typeMap[a.action_type_id] : null;
                return (
                  <div
                    key={a.id}
                    className="text-[10px] truncate rounded px-1 py-0.5"
                    style={{ backgroundColor: (t?.color || "#3b82f6") + "20", color: t?.color || "#3b82f6" }}
                    title={a.title}
                  >
                    {format(new Date(a.scheduled_at), "HH:mm")} {a.title}
                  </div>
                );
              })}
              {dayActions.length > 3 && (
                <div className="text-[10px] text-muted-foreground">+{dayActions.length - 3} mais</div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function WeekView({ range, actionsByDay, typeMap, onDayClick }: any) {
  const days: Date[] = [];
  let d = range.start;
  while (d <= range.end) { days.push(d); d = addDays(d, 1); }
  const today = new Date();
  return (
    <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
      {days.map((day) => {
        const key = format(day, "yyyy-MM-dd");
        const dayActions = actionsByDay[key] || [];
        const isToday = isSameDay(day, today);
        return (
          <button key={key} onClick={() => onDayClick(day)} className={cn("rounded-md border p-2 text-left min-h-[160px] hover:bg-accent/40", isToday && "border-primary")}>
            <div className={cn("text-xs font-semibold mb-2", isToday && "text-primary")}>
              {format(day, "EEE dd/MM", { locale: ptBR })}
            </div>
            <div className="space-y-1">
              {dayActions.map((a: CalendarAction) => {
                const t = a.action_type_id ? typeMap[a.action_type_id] : null;
                return (
                  <div key={a.id} className="text-xs rounded px-1.5 py-1 truncate" style={{ backgroundColor: (t?.color || "#3b82f6") + "20", color: t?.color || "#3b82f6" }}>
                    {format(new Date(a.scheduled_at), "HH:mm")} {a.title}
                  </div>
                );
              })}
              {dayActions.length === 0 && <div className="text-xs text-muted-foreground">—</div>}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function DayView({ date, actions, typeMap, onEdit, onToggle, onDelete, onOpenLead }: any) {
  if (actions.length === 0) {
    return <div className="py-12 text-center text-muted-foreground">Sem ações em {format(date, "dd/MM/yyyy")}.</div>;
  }
  return (
    <div className="space-y-2">
      {actions.map((a: CalendarAction) => {
        const t = a.action_type_id ? typeMap[a.action_type_id] : null;
        return (
          <div key={a.id} className="flex items-start gap-3 rounded-lg border p-3">
            <Checkbox checked={a.status === "concluida"} onCheckedChange={() => onToggle(a)} className="mt-1" />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {t && <Badge variant="outline" style={{ borderColor: t.color, color: t.color }}>{t.name}</Badge>}
                <span className={cn("font-medium", a.status === "concluida" && "line-through text-muted-foreground")}>{a.title}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {format(new Date(a.scheduled_at), "HH:mm")} · {a.duration_minutes} min · {a.lead?.name || "—"}
              </p>
              {a.description && <p className="text-sm mt-1 text-muted-foreground">{a.description}</p>}
            </div>
            <div className="flex gap-1">
              {a.lead && (
                <Button variant="ghost" size="icon" onClick={() => onOpenLead(a.lead.id)}>
                  <ExternalLink className="h-4 w-4" />
                </Button>
              )}
              <Button variant="ghost" size="icon" onClick={() => onEdit(a)}><Pencil className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" onClick={() => onDelete(a)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
