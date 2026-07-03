import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useTenant } from "@/contexts/TenantContext";
import {
  DndContext,
  closestCorners,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverEvent,
} from "@dnd-kit/core";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, RefreshCw, FileText, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { FormularioStageColumn } from "@/components/formularios/FormularioStageColumn";
import { FormularioStageEditor } from "@/components/formularios/FormularioStageEditor";
import { FormularioDialog } from "@/components/formularios/FormularioDialog";
import { Loading } from "@/components/ui/loading";

interface Formulario {
  id: string;
  lead_id: string | null;
  lead_name: string;
  lead_phone: string;
  lead_email: string | null;
  lead_property_type: string | null;
  lead_price_range: string | null;
  lead_interest: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  created_by: string;
  corretor_id: string | null;
  empreendimento_id: string | null;
  empreendimento_nome?: string | null;
  empreendimento?: { id: string; name: string } | null;
  created_by_profile?: { full_name: string } | null;
  document_count?: number;
}

interface Stage {
  id: string;
  name: string;
  order_index: number;
  color: string;
  slug: string | null;
}

interface Profile {
  id: string;
  full_name: string;
}

interface Property {
  id: string;
  name: string;
}

export default function Formularios() {
  const { user } = useAuth();
  const { isAdmin, isManager, role } = usePermissions();
  const { currentTenant } = useTenant();

  const [formularios, setFormularios] = useState<Formulario[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [corretorFilter, setCorretorFilter] = useState("all");
  const [propertyFilter, setPropertyFilter] = useState("all");

  const [selectedFormulario, setSelectedFormulario] = useState<Formulario | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [stageEditorOpen, setStageEditorOpen] = useState(false);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);

  const isCorrespondente = role === "correspondente";
  const canSeeAll = isAdmin || isManager || isCorrespondente;
  const canDelete = isAdmin || isManager;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } })
  );

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      if (!currentTenant) { setLoading(false); return; }

      const { data: members } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true);
      const memberIds = members?.map(m => m.user_id) || [];

      const [profilesRes, propertiesRes, stagesRes] = await Promise.all([
        memberIds.length > 0
          ? supabase.from("profiles").select("id, full_name").in("id", memberIds)
          : Promise.resolve({ data: [] }),
        supabase.from("empreendimentos").select("id, name").eq("tenant_id", currentTenant.id).order("name"),
        supabase.from("formulario_etapas").select("*").eq("tenant_id", currentTenant.id).order("order_index"),
      ]);

      setProfiles(profilesRes.data || []);
      setProperties(propertiesRes.data || []);
      setStages((stagesRes as any).data || []);
      await loadFormularios();
    } catch (error) {
      console.error("Error loading data:", error);
      toast.error("Erro ao carregar dados");
    }
  };

  const loadFormularios = async () => {
    try {
      const query = supabase
        .from("formularios")
        .select(`*, empreendimento:empreendimentos(id, name), created_by_profile:profiles!formularios_created_by_fkey(full_name)`)
        .order("created_at", { ascending: false });
      if (currentTenant) query.eq("tenant_id", currentTenant.id);
      const { data, error } = await query;
      if (error) throw error;

      const withCounts = await Promise.all(
        (data || []).map(async (f) => {
          const { count } = await supabase
            .from("formulario_documentos")
            .select("*", { count: "exact", head: true })
            .eq("formulario_id", f.id);
          return { ...f, document_count: count || 0 };
        })
      );
      setFormularios(withCounts);
    } catch (error) {
      console.error("Error loading formularios:", error);
      toast.error("Erro ao carregar formulários");
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
    toast.success("Lista atualizada!");
  };

  const resolveFormColumnId = (overId: string | null): string | null => {
    if (!overId) return null;
    if (overId === "__unmapped__") return overId;
    if (stages.some(s => s.id === overId)) return overId;
    const overForm = formularios.find(f => f.id === overId);
    if (overForm) {
      const stage = stages.find(
        s => (s.slug ?? s.name.toLowerCase()) === overForm.status
      );
      if (stage) return stage.id;
      return "__unmapped__";
    }
    return null;
  };

  const handleDragOver = (event: DragOverEvent) => {
    setOverColumnId(resolveFormColumnId((event.over?.id as string) ?? null));
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setOverColumnId(null);
    if (!over || !currentTenant) return;

    const formularioId = active.id as string;
    const overId = over.id as string;

    const formulario = formularios.find(f => f.id === formularioId);
    if (!formulario) return;

    // overId may be a stage id (empty column) or a formulario id (column with cards)
    let targetStage = stages.find(s => s.id === overId);
    if (!targetStage) {
      const overForm = formularios.find(f => f.id === overId);
      if (overForm) {
        targetStage = stages.find(
          s => (s.slug ?? s.name.toLowerCase()) === overForm.status
        );
      }
    }
    if (!targetStage) return;

    const currentStage = stages.find(s => s.slug === formulario.status);
    if (currentStage?.id === targetStage.id) return;

    const newStatus = targetStage.slug || targetStage.name.toLowerCase();

    // Optimistic update
    setFormularios(prev => prev.map(f => f.id === formularioId ? { ...f, status: newStatus } : f));

    try {
      const { error } = await supabase
        .from("formularios")
        .update({ status: newStatus })
        .eq("id", formularioId);
      if (error) throw error;
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error("Erro ao mover formulário");
      setFormularios(prev => prev.map(f => f.id === formularioId ? { ...f, status: formulario.status } : f));
    }
  };

  const handleDeleteFormulario = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await supabase.from("formulario_documentos").delete().eq("formulario_id", deleteId);
      const { error } = await supabase.from("formularios").delete().eq("id", deleteId);
      if (error) throw error;
      toast.success("Formulário excluído!");
      setDeleteId(null);
      await loadFormularios();
    } catch (error) {
      console.error("Error deleting:", error);
      toast.error("Erro ao excluir formulário");
    } finally {
      setDeleting(false);
    }
  };

  const applyFilters = useCallback((f: Formulario) => {
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      if (!f.lead_name.toLowerCase().includes(s) && !f.lead_phone.includes(s) && !f.lead_email?.toLowerCase().includes(s)) return false;
    }
    if (corretorFilter !== "all" && f.corretor_id !== corretorFilter && f.created_by !== corretorFilter) return false;
    if (propertyFilter !== "all" && f.empreendimento_id !== propertyFilter) return false;
    return true;
  }, [searchTerm, corretorFilter, propertyFilter]);

  const getFormulariosByStage = useCallback((stage: Stage) => {
    const slug = stage.slug || stage.name.toLowerCase();
    return formularios.filter(f => f.status === slug && applyFilters(f));
  }, [formularios, applyFilters]);

  const unmappedFormularios = useCallback(() => {
    const stageSlugs = stages.map(s => s.slug || s.name.toLowerCase());
    return formularios.filter(f => !stageSlugs.includes(f.status) && applyFilters(f));
  }, [formularios, stages, applyFilters]);

  if (loading) return <Loading />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6" />
            Documentos
          </h1>
          <p className="text-muted-foreground">Gerencie documentos e formulários dos contatos</p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <Button variant="outline" onClick={() => setStageEditorOpen(true)}>
              <Settings2 className="h-4 w-4 mr-2" />
              Editar Etapas
            </Button>
          )}
          <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por nome, telefone ou email..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
        </div>
        {canSeeAll && (
          <Select value={corretorFilter} onValueChange={setCorretorFilter}>
            <SelectTrigger className="w-full sm:w-[180px]"><SelectValue placeholder="Corretor" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os corretores</SelectItem>
              {profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Select value={propertyFilter} onValueChange={setPropertyFilter}>
          <SelectTrigger className="w-full sm:w-[180px]"><SelectValue placeholder="Empreendimento" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {properties.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Kanban Board */}
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4">
          {unmappedFormularios().length > 0 && (
            <FormularioStageColumn
              stage={{ id: "__unmapped__", name: "Sem Etapa", order_index: 0, color: "#6b7280" }}
              formularios={unmappedFormularios()}
              onFormularioClick={(f) => { setSelectedFormulario(f as Formulario); setDialogOpen(true); }}
              onFormularioDelete={(f) => { setDeleteId(f.id); }}
              isActiveDropTarget={overColumnId === "__unmapped__"}
            />
          )}
          {stages.map(stage => (
            <FormularioStageColumn
              key={stage.id}
              stage={stage}
              formularios={getFormulariosByStage(stage)}
              onFormularioClick={(f) => { setSelectedFormulario(f as Formulario); setDialogOpen(true); }}
              onFormularioDelete={(f) => { setDeleteId(f.id); }}
              isActiveDropTarget={overColumnId === stage.id}
            />
          ))}
          {stages.length === 0 && unmappedFormularios().length === 0 && (
            <div className="text-center py-12 w-full">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium">Nenhuma etapa configurada</h3>
              <p className="text-muted-foreground mb-4">Configure as etapas do funil de documentos</p>
              {isAdmin && <Button onClick={() => setStageEditorOpen(true)}>Configurar Etapas</Button>}
            </div>
          )}
        </div>
      </DndContext>

      {/* Stage Editor */}
      <FormularioStageEditor
        open={stageEditorOpen}
        onOpenChange={setStageEditorOpen}
        stages={stages}
        onStagesUpdate={loadData}
      />

      {/* Detail Dialog */}
      <FormularioDialog
        formulario={selectedFormulario}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onUpdate={loadFormularios}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir formulário?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteFormulario} className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={deleting}>
              {deleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
