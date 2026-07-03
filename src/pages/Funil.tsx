import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
} from "@/components/ui/drawer";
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
import { Settings2, Filter, Trash2, Trophy, XCircle, Search, X, CalendarIcon, RotateCcw, FileText, UserPlus, ChevronDown } from "lucide-react";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  pointerWithin,
  rectIntersection,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { LeadCard, DraggableLeadCard } from "@/components/funil/LeadCard";
import { StageColumn } from "@/components/funil/StageColumn";
import { StageEditor } from "@/components/funil/StageEditor";
import { UnmappedLeadsColumn } from "@/components/funil/UnmappedLeadsColumn";
import { CreateFormularioDialog } from "@/components/formularios/CreateFormularioDialog";
import { LeadActionsSection } from "@/components/leadActions/LeadActionsSection";
import { toast } from "sonner";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/contexts/AuthContext";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Loading } from "@/components/ui/loading";
import { useIsMobile } from "@/hooks/use-mobile";
import { PropertyCombobox } from "@/components/ui/property-combobox";
import { useTenantTags, useLeadTagAssignments } from "@/hooks/useLeadTags";
import { LeadTagsPicker } from "@/components/leads/LeadTagsPicker";
import { TagsSettings } from "@/components/settings/TagsSettings";
import { Check, Tag as TagIcon } from "lucide-react";

interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  stage: string;
  assigned_to: string | null;
  property_type: string | null;
  price_range: string | null;
  last_interaction: string | null;
  property_id: string | null;
  interest: string | null;
  source: string;
  status: string;
  deal_value: number | null;
  closed_at: string | null;
  created_at: string;
  updated_at?: string;
  stage_id?: string | null;
  pipeline_id?: string | null;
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
  type: string;
  price: number | null;
}

interface Pipeline {
  id: string;
  name: string;
  is_main: boolean;
  sort_order: number;
}

const LEGACY_PIPELINE = "legacy";

const SOURCES = [
  { value: "all", label: "Todas as origens" },
  { value: "manual", label: "Manual" },
  { value: "trafego_pago", label: "Tráfego pago" },
  { value: "indicacao", label: "Indicação" },
  { value: "whatsapp_organico", label: "WhatsApp orgânico" },
  { value: "base_importada", label: "Base importada" },
  { value: "site", label: "Site" },
  { value: "api", label: "API" },
  { value: "planilha", label: "Planilha" },
  { value: "outro", label: "Outro" },
];

const PROPERTY_TYPES = [
  { value: "all", label: "Todos os tipos" },
  { value: "apartamento", label: "Apartamento" },
  { value: "casa", label: "Casa" },
  { value: "terreno", label: "Terreno" },
  { value: "comercial", label: "Comercial" },
  { value: "rural", label: "Rural" },
];

const DAYS_WITHOUT_UPDATE = [
  { value: "all", label: "Todos" },
  { value: "2", label: "2+ dias sem atualização" },
  { value: "4", label: "4+ dias sem atualização" },
  { value: "7", label: "7+ dias sem atualização" },
  { value: "14", label: "14+ dias sem atualização" },
  { value: "30", label: "30+ dias sem atualização" },
];

export const SORT_OPTIONS = [
  { value: "days_desc", label: "Mais tempo sem atualização" },
  { value: "days_asc", label: "Menos tempo sem atualização" },
  { value: "name_asc", label: "Nome (A-Z)" },
  { value: "name_desc", label: "Nome (Z-A)" },
  { value: "created_desc", label: "Mais recente" },
  { value: "created_asc", label: "Mais antigo" },
];

const getDaysWithoutUpdate = (updatedAt: string | undefined): number => {
  if (!updatedAt) return 0;
  const lastUpdate = new Date(updatedAt);
  const now = new Date();
  const diffTime = now.getTime() - lastUpdate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

export default function Funil() {
  const { isAdmin, hasPermission, role } = usePermissions();
  const canDelete = isAdmin || hasPermission("delete_leads");
  const isMobile = useIsMobile();
  const { currentTenant } = useTenant();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  // Configure sensors for both pointer and touch
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Kanban-friendly collision detection: prefer pointer-based hit, fallback to rect intersection.
  const collisionDetectionStrategy = (args: Parameters<typeof pointerWithin>[0]) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) return pointerCollisions;
    return rectIntersection(args);
  };
  
  const [stages, setStages] = useState<Stage[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);
  
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>(LEGACY_PIPELINE);
  const isPipelineMode = selectedPipelineId !== LEGACY_PIPELINE;

  // Filters
  const [selectedCorretor, setSelectedCorretor] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("active");
  const [selectedSource, setSelectedSource] = useState<string>("all");
  const [selectedPropertyType, setSelectedPropertyType] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [customDateFrom, setCustomDateFrom] = useState<Date | undefined>(undefined);
  const [customDateTo, setCustomDateTo] = useState<Date | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedDaysWithoutUpdate, setSelectedDaysWithoutUpdate] = useState<string>("all");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [columnSortOptions, setColumnSortOptions] = useState<Record<string, string>>({});
  
  const [showEditor, setShowEditor] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [linkedFormCount, setLinkedFormCount] = useState(0);
  const [linkedDocCount, setLinkedDocCount] = useState(0);
  const [winDialogOpen, setWinDialogOpen] = useState(false);
  const [lossDialogOpen, setLossDialogOpen] = useState(false);
  const [dealValue, setDealValue] = useState<string>("");
  const [closedAtDate, setClosedAtDate] = useState<string>("");
  const [processingStatus, setProcessingStatus] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [funilStats, setFunilStats] = useState({ won: 0, lost: 0, active: 0, totalWonValue: 0 });


  // Formulario dialog
  const [createFormularioDialogOpen, setCreateFormularioDialogOpen] = useState(false);
  const [leadHasFormulario, setLeadHasFormulario] = useState(false);
  const [leadFormularioId, setLeadFormularioId] = useState<string | null>(null);
  const [checkingFormulario, setCheckingFormulario] = useState(false);

  // Tags
  const { tags: tenantTags, reload: reloadTenantTags } = useTenantTags(currentTenant?.id);
  const leadIdsForTags = useMemo(() => leads.map((l) => l.id), [leads]);
  const { assignmentsByLead } = useLeadTagAssignments(leadIdsForTags, currentTenant?.id);
  const [tagsManagerOpen, setTagsManagerOpen] = useState(false);


  const handleOpenCreateFormulario = () => {
    setCreateFormularioDialogOpen(true);
  };

  const checkLeadFormulario = async (leadId: string) => {
    setCheckingFormulario(true);
    setLeadFormularioId(null);
    try {
      const { data, error } = await supabase
        .from("formularios")
        .select("id")
        .eq("lead_id", leadId)
        .limit(1);
      if (!error && data && data.length > 0) {
        setLeadHasFormulario(true);
        setLeadFormularioId(data[0].id);
      } else {
        setLeadHasFormulario(false);
      }
    } catch (e) {
      console.error("Error checking formulario:", e);
    } finally {
      setCheckingFormulario(false);
    }
  };

  // Reset transient pipeline-specific state immediately when switching pipelines
  // so we don't render the previous pipeline's stages/leads/counts while the new
  // ones are loading (which made columns look empty until the user hit "Recarregar").
  useEffect(() => {
    setLeads([]);
    setStages([]);
    setStageCounts({});
    setStageOffsets({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPipelineId]);

  // Reload stages, profiles, properties once per tenant or when pipeline changes
  useEffect(() => {
    if (currentTenant && role !== undefined) loadStaticData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTenant, role, user?.id, selectedPipelineId]);

  // Reload leads when filters that map to SQL change
  useEffect(() => {
    if (currentTenant && role !== undefined) loadLeads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentTenant?.id,
    role,
    user?.id,
    selectedStatus,
    selectedCorretor,
    selectedSource,
    selectedPropertyType,
    dateFilter,
    customDateFrom,
    customDateTo,
    selectedPipelineId,
  ]);

  const STAGE_PAGE_SIZE = 30;
  const [stageCounts, setStageCounts] = useState<Record<string, number>>({});
  const [stageOffsets, setStageOffsets] = useState<Record<string, number>>({});
  const [loadingMoreStage, setLoadingMoreStage] = useState<string | null>(null);

  const buildLeadsQuery = (extra?: (q: any) => any) => {
    let q = supabase
      .from("leads")
      .select("*")
      .eq("tenant_id", currentTenant!.id);

    if (role === "corretor" && user?.id) {
      q = q.eq("assigned_to", user.id);
    }

    if (selectedStatus !== "all") q = q.eq("status", selectedStatus);
    if (selectedCorretor !== "all") q = q.eq("assigned_to", selectedCorretor);
    if (selectedSource !== "all") q = q.eq("source", selectedSource);
    if (selectedPropertyType !== "all") q = q.eq("property_type", selectedPropertyType);
    if (isPipelineMode) q = q.eq("pipeline_id", selectedPipelineId);

    const { startDate, endDate } = getDateRange();
    if (startDate) q = q.gte("created_at", startDate.toISOString());
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      q = q.lte("created_at", end.toISOString());
    }

    return extra ? extra(q) : q;
  };

  const loadStaticData = async () => {
    try {
      const { data: members } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant!.id)
        .eq("is_active", true);
      const memberIds = members?.map((m) => m.user_id) || [];

      const stagesPromise = isPipelineMode
        ? supabase
            .from("pipeline_stages")
            .select("id, name, sort_order, color, pipeline_id")
            .eq("tenant_id", currentTenant!.id)
            .eq("pipeline_id", selectedPipelineId)
            .order("sort_order", { ascending: true })
        : supabase
            .from("funil_etapas")
            .select("*")
            .eq("tenant_id", currentTenant!.id)
            .order("order_index", { ascending: true });

      const [stagesRes, profilesRes, propertiesRes, pipelinesRes] = await Promise.all([
        stagesPromise,
        memberIds.length > 0
          ? supabase.from("profiles").select("id, full_name").in("id", memberIds)
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from("empreendimentos")
          .select("id, name, type, price")
          .eq("tenant_id", currentTenant!.id)
          .order("name", { ascending: true }),
        supabase
          .from("pipelines")
          .select("id, name, is_main, sort_order")
          .eq("tenant_id", currentTenant!.id)
          .order("sort_order", { ascending: true }),
      ]);

      if (stagesRes.error) throw stagesRes.error;
      const rawStages = (stagesRes.data as any[]) || [];
      const normalizedStages: Stage[] = isPipelineMode
        ? rawStages.map((s) => ({
            id: s.id,
            name: s.name,
            order_index: s.sort_order,
            color: s.color,
            slug: s.id,
          }))
        : rawStages;
      setStages(normalizedStages);
      setProfiles((profilesRes.data as Profile[]) || []);
      setProperties((propertiesRes.data as Property[]) || []);
      setPipelines(((pipelinesRes as any)?.data as Pipeline[]) || []);
    } catch (error) {
      console.error("Error loading static data:", error);
      toast.error("Erro ao carregar dados");
    }
  };

  const loadLeads = async () => {
    try {
      setLoading(true);
      // Always fetch the stages for the currently selected pipeline/legacy funnel,
      // so a pipeline switch never reads with the previous pipeline's stages.
      let currentStages: Stage[] = [];
      if (isPipelineMode) {
        const { data: stagesData } = await supabase
          .from("pipeline_stages")
          .select("id, name, sort_order, color")
          .eq("tenant_id", currentTenant!.id)
          .eq("pipeline_id", selectedPipelineId)
          .order("sort_order", { ascending: true });
        currentStages = ((stagesData as any[]) || []).map((s) => ({
          id: s.id,
          name: s.name,
          order_index: s.sort_order,
          color: s.color,
          slug: s.id,
        }));
      } else {
        const { data: stagesData } = await supabase
          .from("funil_etapas")
          .select("*")
          .eq("tenant_id", currentTenant!.id)
          .order("order_index", { ascending: true });
        currentStages = (stagesData as Stage[]) || [];
      }
      setStages(currentStages);

      // For each stage, fetch first STAGE_PAGE_SIZE leads (most recently updated)
      const results = await Promise.all(
        currentStages.map(async (stage) => {
          const slug = stage.slug || stage.name.toLowerCase();
          const { data, error } = await buildLeadsQuery((q) =>
            (isPipelineMode ? q.eq("stage_id", stage.id) : q.eq("stage", slug))
              .order("updated_at", { ascending: false })
              .range(0, STAGE_PAGE_SIZE - 1)
          );
          if (error) {
            console.error(`Error loading stage ${slug}:`, error);
            return { slug, leads: [] as Lead[] };
          }
          const rows = ((data as Lead[]) || []).map((l) =>
            isPipelineMode ? { ...l, stage: l.stage_id || slug } : l
          );
          return { slug, leads: rows };
        })
      );

      const allLeads: Lead[] = results.flatMap((r) => r.leads);
      const offsets: Record<string, number> = {};
      results.forEach((r) => {
        offsets[r.slug] = r.leads.length;
      });
      setLeads(allLeads);
      setStageOffsets(offsets);
    } catch (error) {
      console.error("Error loading leads:", error);
      toast.error("Erro ao carregar leads");
    } finally {
      setLoading(false);
    }
  };

  const loadStageCounts = async () => {
    if (!currentTenant) return;
    try {
      const { startDate, endDate } = getDateRange();
      const endIso = endDate
        ? (() => {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            return end.toISOString();
          })()
        : null;

      const isCorretor = role === "corretor" && !!user?.id;
      const corretorId =
        selectedCorretor !== "all"
          ? selectedCorretor
          : isCorretor
          ? user!.id
          : null;
      const includeUnassigned = false;

      if (isPipelineMode) {
        // Count leads per stage_id within the selected pipeline, applying same filters
        const counts: Record<string, number> = {};
        await Promise.all(
          stages.map(async (stage) => {
            let q = supabase
              .from("leads")
              .select("id", { count: "exact", head: true })
              .eq("tenant_id", currentTenant!.id)
              .eq("pipeline_id", selectedPipelineId)
              .eq("stage_id", stage.id);
            if (role === "corretor" && user?.id) q = q.eq("assigned_to", user.id);
            if (selectedStatus !== "all") q = q.eq("status", selectedStatus);
            if (selectedCorretor !== "all") q = q.eq("assigned_to", selectedCorretor);
            if (selectedSource !== "all") q = q.eq("source", selectedSource);
            if (selectedPropertyType !== "all") q = q.eq("property_type", selectedPropertyType);
            if (startDate) q = q.gte("created_at", startDate.toISOString());
            if (endIso) q = q.lte("created_at", endIso);
            const { count } = await q;
            counts[stage.id] = count ?? 0;
          })
        );
        setStageCounts(counts);
        return;
      }

      const { data, error } = await supabase.rpc("get_stage_distribution", {
        p_tenant_id: currentTenant.id,
        p_corretor_id: corretorId,
        p_source: selectedSource !== "all" ? selectedSource : null,
        p_status: selectedStatus !== "all" ? selectedStatus : null,
        p_start_date: startDate ? startDate.toISOString() : null,
        p_end_date: endIso,
        p_include_unassigned: includeUnassigned,
        p_property_type: selectedPropertyType !== "all" ? selectedPropertyType : null,
      });
      if (error) throw error;
      const counts: Record<string, number> = {};
      ((data as any[]) || []).forEach((row) => {
        counts[row.stage] = Number(row.total);
      });
      setStageCounts(counts);
    } catch (e) {
      console.error("Error loading stage counts:", e);
    }
  };

  const loadMoreForStage = async (stage: Stage) => {
    const slug = stage.slug || stage.name.toLowerCase();
    setLoadingMoreStage(slug);
    try {
      const offset = stageOffsets[slug] || 0;
      const { data, error } = await buildLeadsQuery((q) =>
        (isPipelineMode ? q.eq("stage_id", stage.id) : q.eq("stage", slug))
          .order("updated_at", { ascending: false })
          .range(offset, offset + STAGE_PAGE_SIZE - 1)
      );
      if (error) throw error;
      const more = ((data as Lead[]) || []).map((l) =>
        isPipelineMode ? { ...l, stage: l.stage_id || slug } : l
      );
      setLeads((prev) => {
        const existingIds = new Set(prev.map((l) => l.id));
        return [...prev, ...more.filter((l) => !existingIds.has(l.id))];
      });
      setStageOffsets((prev) => ({ ...prev, [slug]: offset + more.length }));
    } catch (e) {
      console.error("Error loading more for stage:", e);
      toast.error("Erro ao carregar mais leads");
    } finally {
      setLoadingMoreStage(null);
    }
  };


  const loadFunilStats = async () => {
    if (!currentTenant) return;
    try {
      const { startDate, endDate } = getDateRange();
      const endIso = endDate
        ? (() => {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            return end.toISOString();
          })()
        : null;

      const isCorretor = role === "corretor" && !!user?.id;
      const corretorId =
        selectedCorretor !== "all"
          ? selectedCorretor
          : isCorretor
          ? user!.id
          : null;
      const includeUnassigned = false;

      const { data, error } = await supabase.rpc("get_dashboard_stats", {
        p_tenant_id: currentTenant.id,
        p_corretor_id: corretorId,
        p_source: selectedSource !== "all" ? selectedSource : null,
        p_status: null,
        p_stage: null,
        p_start_date: startDate ? startDate.toISOString() : null,
        p_end_date: endIso,
        p_include_unassigned: includeUnassigned,
        p_property_type: selectedPropertyType !== "all" ? selectedPropertyType : null,
      });
      if (error) throw error;
      const row = (data as any[])?.[0];
      setFunilStats({
        won: Number(row?.won_leads || 0),
        lost: Number(row?.lost_leads || 0),
        active: Number(row?.active_leads || 0),
        totalWonValue: Number(row?.total_vgv || 0),
      });
    } catch (e) {
      console.error("Error loading funil stats:", e);
    }
  };


  useEffect(() => {
    if (currentTenant && role !== undefined) {
      loadFunilStats();
      loadStageCounts();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentTenant?.id,
    role,
    user?.id,
    selectedCorretor,
    selectedSource,
    selectedPropertyType,
    selectedStatus,
    dateFilter,
    customDateFrom,
    customDateTo,
    selectedPipelineId,
    stages,
  ]);

  const loadData = async () => {
    await Promise.all([loadStaticData(), loadLeads(), loadFunilStats(), loadStageCounts()]);
  };




  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    document.body.classList.add("is-dragging");
  };

  const resolveStageFromOverId = (overId: string | null): Stage | null => {
    if (!overId) return null;
    // Column droppable id === stage.id
    const direct = stages.find((s) => s.id === overId);
    if (direct) return direct;
    // Otherwise overId is a lead id — resolve via that lead's stage
    const overLead = leads.find((l) => l.id === overId);
    if (!overLead) return null;
    // Try by stage_id first (pipeline mode), then by slug, then by name
    return (
      stages.find((s) => s.id === overLead.stage_id) ||
      stages.find((s) => (s.slug ?? "") === overLead.stage) ||
      stages.find((s) => s.name.toLowerCase() === (overLead.stage || "").toLowerCase()) ||
      null
    );
  };

  const handleDragOver = (event: DragOverEvent) => {
    const stage = resolveStageFromOverId((event.over?.id as string) ?? null);
    setOverColumnId(stage?.id ?? null);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
    toast.success("Funil atualizado!");
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    setOverColumnId(null);
    document.body.classList.remove("is-dragging");

    if (!over) return;

    const leadId = active.id as string;
    const overId = over.id as string;

    const targetStage = resolveStageFromOverId(overId);
    console.debug("[funil] drop", { leadId, overId, targetStageId: targetStage?.id });
    if (!targetStage) return;

    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;

    const newStageSlug = targetStage.slug || targetStage.name.toLowerCase();
    const newStageId = targetStage.id;
    const previousStage = lead.stage;
    const previousStageId = lead.stage_id ?? null;

    // Nothing to do if already there
    if (lead.stage === newStageSlug && (lead.stage_id ?? null) === newStageId) return;

    // Optimistic: update both stage + stage_id so filters match in either mode
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId ? { ...l, stage: newStageSlug, stage_id: newStageId } : l
      )
    );
    setStageCounts((prev) => ({
      ...prev,
      [previousStage]: Math.max(0, (prev[previousStage] || 0) - 1),
      [newStageSlug]: (prev[newStageSlug] || 0) + 1,
    }));

    try {
      // Always write both fields so legacy and pipeline queries stay in sync.
      const updatePayload: Record<string, any> = {
        stage: newStageSlug,
        stage_id: newStageId,
      };
      if (isPipelineMode) {
        updatePayload.pipeline_id = selectedPipelineId;
      }

      const { error } = await supabase
        .from("leads")
        .update(updatePayload)
        .eq("id", leadId);

      if (error) throw error;

      await supabase.from("activity_log").insert({
        lead_id: leadId,
        action: "stage_change",
        description: `Movido para ${targetStage.name}`,
        tenant_id: currentTenant?.id,
        user_id: user?.id,
      });

      toast.success("Lead movido com sucesso!");
    } catch (error: any) {
      console.error("[funil] stage update failed", error);
      toast.error(`Erro ao mover lead: ${error?.message ?? "desconhecido"}`);
      // Revert only the affected lead, don't reload everything
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId ? { ...l, stage: previousStage, stage_id: previousStageId } : l
        )
      );
      setStageCounts((prev) => ({
        ...prev,
        [previousStage]: (prev[previousStage] || 0) + 1,
        [newStageSlug]: Math.max(0, (prev[newStageSlug] || 0) - 1),
      }));
    }
  };


  const getDateRange = () => {
    if (dateFilter === "custom") {
      return { startDate: customDateFrom, endDate: customDateTo };
    }

    const now = new Date();
    let startDate: Date | undefined = undefined;

    switch (dateFilter) {
      case "today":
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case "week":
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case "month":
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case "quarter":
        startDate = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
        break;
      case "year":
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
    }

    return { startDate, endDate: undefined };
  };

  const getLeadsByStage = (stage: Stage) => {
    // Use slug for matching (stable identifier)
    const stageSlug = stage.slug;
    
    let filtered = leads.filter((lead) => {
      // Match by slug first (preferred), then fallback to name comparison
      if (stageSlug) {
        return lead.stage === stageSlug;
      }
      // Fallback for stages without slug
      return lead.stage.toLowerCase() === stage.name.toLowerCase();
    });

    // Status filter
    if (selectedStatus !== "all") {
      filtered = filtered.filter((lead) => lead.status === selectedStatus);
    }

    // Corretor filter
    if (selectedCorretor !== "all") {
      filtered = filtered.filter((lead) => lead.assigned_to === selectedCorretor);
    }

    // Source filter
    if (selectedSource !== "all") {
      filtered = filtered.filter((lead) => lead.source === selectedSource);
    }

    // Property type filter
    if (selectedPropertyType !== "all") {
      filtered = filtered.filter((lead) => lead.property_type === selectedPropertyType);
    }

    // Date filter
    const { startDate, endDate } = getDateRange();
    if (startDate) {
      filtered = filtered.filter((lead) => new Date(lead.created_at) >= startDate);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filtered = filtered.filter((lead) => new Date(lead.created_at) <= end);
    }

    // Search filter
    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (lead) =>
          lead.name.toLowerCase().includes(search) ||
          lead.phone.includes(search) ||
          lead.email?.toLowerCase().includes(search)
      );
    }

    // Days without update filter
    if (selectedDaysWithoutUpdate !== "all") {
      const minDays = parseInt(selectedDaysWithoutUpdate);
      filtered = filtered.filter((lead) => {
        const days = getDaysWithoutUpdate(lead.updated_at);
        return days >= minDays;
      });
    }

    // Tags filter (OR semantics)
    if (selectedTagIds.length > 0) {
      filtered = filtered.filter((lead) => {
        const leadTags = assignmentsByLead[lead.id] || [];
        return leadTags.some((t) => selectedTagIds.includes(t.id));
      });
    }

    // Apply column-specific sorting
    const sortOption = columnSortOptions[stage.id] || "days_desc";
    filtered.sort((a, b) => {
      switch (sortOption) {
        case "days_desc":
          return getDaysWithoutUpdate(b.updated_at) - getDaysWithoutUpdate(a.updated_at);
        case "days_asc":
          return getDaysWithoutUpdate(a.updated_at) - getDaysWithoutUpdate(b.updated_at);
        case "name_asc":
          return a.name.localeCompare(b.name);
        case "name_desc":
          return b.name.localeCompare(a.name);
        case "created_desc":
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case "created_asc":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        default:
          return 0;
      }
    });

    return filtered;
  };

  const activeLead = activeId ? leads.find((l) => l.id === activeId) : null;

  const getStageColor = (color: string) => {
    return color;
  };

  const handleLeadClick = (lead: Lead) => {
    setSelectedLead(lead);
    setLeadHasFormulario(false);
    setDialogOpen(true);
    checkLeadFormulario(lead.id);
  };

  const handleSaveLead = async () => {
    if (!selectedLead) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("leads")
        .update({
          name: selectedLead.name,
          phone: selectedLead.phone,
          email: selectedLead.email,
          property_type: selectedLead.property_type,
          price_range: selectedLead.price_range,
          interest: selectedLead.interest,
          property_id: selectedLead.property_id,
          assigned_to: selectedLead.assigned_to,
        })
        .eq("id", selectedLead.id);

      if (error) throw error;

      toast.success("Lead atualizado com sucesso!");
      setDialogOpen(false);
      loadData();
    } catch (error) {
      console.error("Error saving lead:", error);
      toast.error("Erro ao salvar lead");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLead = async () => {
    if (!selectedLead) return;

    setDeleting(true);
    try {
      const { error } = await supabase
        .from("leads")
        .delete()
        .eq("id", selectedLead.id);

      if (error) throw error;

      toast.success("Lead excluído com sucesso!");
      setDeleteDialogOpen(false);
      setDialogOpen(false);
      loadData();
    } catch (error) {
      console.error("Error deleting lead:", error);
      toast.error("Erro ao excluir lead");
    } finally {
      setDeleting(false);
    }
  };

  const handleMarkAsWon = async () => {
    if (!selectedLead) return;

    const value = dealValue ? parseFloat(dealValue.replace(/[^\d.,]/g, "").replace(",", ".")) : null;

    setProcessingStatus(true);
    try {
      const { error } = await supabase
        .from("leads")
        .update({
          status: "won",
          deal_value: value,
          closed_at: closedAtDate
            ? new Date(closedAtDate + "T12:00:00").toISOString()
            : new Date().toISOString(),
        })
        .eq("id", selectedLead.id);

      if (error) throw error;

      await supabase.from("activity_log").insert({
        lead_id: selectedLead.id,
        action: "status_change",
        description: `Lead marcado como GANHO${value ? ` - Valor: R$ ${value.toLocaleString("pt-BR")}` : ""}`,
        tenant_id: currentTenant?.id,
        user_id: user?.id,
      });

      toast.success("Lead marcado como ganho!");
      setWinDialogOpen(false);
      setDialogOpen(false);
      setDealValue("");
      setClosedAtDate("");
      loadData();
    } catch (error) {
      console.error("Error marking lead as won:", error);
      toast.error("Erro ao marcar lead como ganho");
    } finally {
      setProcessingStatus(false);
    }
  };

  const handleMarkAsLost = async () => {
    if (!selectedLead) return;

    setProcessingStatus(true);
    try {
      const { error } = await supabase
        .from("leads")
        .update({
          status: "lost",
          closed_at: new Date().toISOString(),
        })
        .eq("id", selectedLead.id);

      if (error) throw error;

      await supabase.from("activity_log").insert({
        lead_id: selectedLead.id,
        action: "status_change",
        description: "Lead marcado como PERDIDO",
        tenant_id: currentTenant?.id,
        user_id: user?.id,
      });

      toast.success("Lead marcado como perdido!");
      setLossDialogOpen(false);
      setDialogOpen(false);
      loadData();
    } catch (error) {
      console.error("Error marking lead as lost:", error);
      toast.error("Erro ao marcar lead como perdido");
    } finally {
      setProcessingStatus(false);
    }
  };

  const clearFilters = () => {
    setSelectedCorretor("all");
    setSelectedStatus("active");
    setSelectedSource("all");
    setSelectedPropertyType("all");
    setDateFilter("all");
    setCustomDateFrom(undefined);
    setCustomDateTo(undefined);
    setSearchTerm("");
    setSelectedDaysWithoutUpdate("all");
    setSelectedTagIds([]);
  };

  const activeFiltersCount = [
    selectedCorretor !== "all",
    selectedStatus !== "active",
    selectedSource !== "all",
    selectedPropertyType !== "all",
    dateFilter !== "all",
    searchTerm !== "",
    selectedDaysWithoutUpdate !== "all",
    selectedTagIds.length > 0,
  ].filter(Boolean).length;

  // Calculate unmapped leads
  const validStageSlugs = stages.map(s => s.slug).filter(Boolean);
  const validStageNames = stages.map(s => s.name.toLowerCase());
  const unmappedLeads = leads.filter(lead => {
    // Lead is unmapped if its stage doesn't match any valid slug or name
    const matchesSlug = validStageSlugs.includes(lead.stage);
    const matchesName = validStageNames.includes(lead.stage.toLowerCase());
    return !matchesSlug && !matchesName;
  });

  // Calculate totals
  // Calculate totals (server-side counts, not derived from paginated leads array)
  const totalWonValue = funilStats.totalWonValue;


  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loading size="lg" text="Carregando funil..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Pipeline</h1>
          <p className="text-muted-foreground">
            Acompanhe seus contatos por etapa
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {pipelines.length > 0 && (
            <Select value={selectedPipelineId} onValueChange={setSelectedPipelineId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Selecionar funil" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={LEGACY_PIPELINE}>Funil Clássico</SelectItem>
                {pipelines.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}{p.is_main ? " (principal)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button onClick={() => setShowLeadForm(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Novo Lead
          </Button>
          <Button 
            variant="outline" 
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RotateCcw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Atualizando..." : "Recarregar"}
          </Button>
          <Button
            variant="outline"
            onClick={() => isPipelineMode ? navigate("/settings?tab=pipelines") : setShowEditor(true)}
          >
            <Settings2 className="mr-2 h-4 w-4" />
            Editar Etapas
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-full">
                <Trophy className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Ganhos</p>
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">{funilStats.won}</p>
                <p className="text-sm text-muted-foreground">
                  {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalWonValue)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-full">
                <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Perdidos</p>
                <p className="text-2xl font-bold text-red-600 dark:text-red-400">{funilStats.lost}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                <Filter className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Ativos no Funil</p>
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {funilStats.active}
                </p>

              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Collapsible>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center justify-between">
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2 -ml-2">
                  <Filter className="h-4 w-4" />
                  Filtros
                  {activeFiltersCount > 0 && (
                    <Badge variant="secondary">{activeFiltersCount} ativos</Badge>
                  )}
                  <ChevronDown className="h-4 w-4 transition-transform duration-200 [[data-state=open]_&]:rotate-180" />
                </Button>
              </CollapsibleTrigger>
              {activeFiltersCount > 0 && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X className="mr-1 h-4 w-4" />
                  Limpar
                </Button>
              )}
            </CardTitle>
          </CardHeader>
          <CollapsibleContent>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {/* Search */}
                <div className="space-y-2 xl:col-span-2">
                  <Label className="text-xs">Buscar</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por nome, telefone ou email..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                {/* Status */}
                <div className="space-y-2">
                  <Label className="text-xs">Status</Label>
                  <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                    <SelectTrigger>
                      <SelectValue placeholder="Filtrar por status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Ativos</SelectItem>
                      <SelectItem value="won">Ganhos</SelectItem>
                      <SelectItem value="lost">Perdidos</SelectItem>
                      <SelectItem value="all">Todos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Corretor */}
                <div className="space-y-2">
                  <Label className="text-xs">Corretor</Label>
                  <Select value={selectedCorretor} onValueChange={setSelectedCorretor}>
                    <SelectTrigger>
                      <SelectValue placeholder="Filtrar por corretor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos os corretores</SelectItem>
                      {profiles.map((profile) => (
                        <SelectItem key={profile.id} value={profile.id}>
                          {profile.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Source */}
                <div className="space-y-2">
                  <Label className="text-xs">Origem</Label>
                  <Select value={selectedSource} onValueChange={setSelectedSource}>
                    <SelectTrigger>
                      <SelectValue placeholder="Filtrar por origem" />
                    </SelectTrigger>
                    <SelectContent>
                      {SOURCES.map((source) => (
                        <SelectItem key={source.value} value={source.value}>
                          {source.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Property Type */}
                <div className="space-y-2">
                  <Label className="text-xs">Tipo de Imóvel</Label>
                  <Select value={selectedPropertyType} onValueChange={setSelectedPropertyType}>
                    <SelectTrigger>
                      <SelectValue placeholder="Filtrar por tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      {PROPERTY_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Days Without Update */}
                <div className="space-y-2">
                  <Label className="text-xs">Dias sem Atualização</Label>
                  <Select value={selectedDaysWithoutUpdate} onValueChange={setSelectedDaysWithoutUpdate}>
                    <SelectTrigger>
                      <SelectValue placeholder="Filtrar por inatividade" />
                    </SelectTrigger>
                    <SelectContent>
                      {DAYS_WITHOUT_UPDATE.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Tags */}
                <div className="space-y-2 sm:col-span-2 lg:col-span-3 xl:col-span-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Etiquetas</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() => setTagsManagerOpen(true)}
                    >
                      <Settings2 className="h-3 w-3 mr-1" />
                      Gerenciar
                    </Button>
                  </div>
                  {tenantTags.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-2">
                      Nenhuma etiqueta criada.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {tenantTags.map((tag) => {
                        const active = selectedTagIds.includes(tag.id);
                        return (
                          <button
                            key={tag.id}
                            type="button"
                            onClick={() =>
                              setSelectedTagIds((prev) =>
                                prev.includes(tag.id)
                                  ? prev.filter((id) => id !== tag.id)
                                  : [...prev, tag.id]
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium transition-all"
                            style={{
                              backgroundColor: active ? `${tag.color}33` : "transparent",
                              color: tag.color,
                              border: `1px solid ${active ? tag.color : `${tag.color}55`}`,
                            }}
                          >
                            {active && <Check className="h-3 w-3" />}
                            {tag.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>


                {/* Period */}
                <div className="space-y-2">
                  <Label className="text-xs">Período</Label>
                  <Select value={dateFilter} onValueChange={setDateFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="Todo período" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todo período</SelectItem>
                      <SelectItem value="today">Hoje</SelectItem>
                      <SelectItem value="week">Última semana</SelectItem>
                      <SelectItem value="month">Este mês</SelectItem>
                      <SelectItem value="quarter">Este trimestre</SelectItem>
                      <SelectItem value="year">Este ano</SelectItem>
                      <SelectItem value="custom">Personalizado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {dateFilter === "custom" && (
                  <>
                    <div className="space-y-2">
                      <Label className="text-xs">Data Inicial</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !customDateFrom && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {customDateFrom ? format(customDateFrom, "dd/MM/yyyy", { locale: ptBR }) : "Selecionar"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={customDateFrom}
                            onSelect={setCustomDateFrom}
                            initialFocus
                            className="pointer-events-auto"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Data Final</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !customDateTo && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {customDateTo ? format(customDateTo, "dd/MM/yyyy", { locale: ptBR }) : "Selecionar"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={customDateTo}
                            onSelect={setCustomDateTo}
                            initialFocus
                            className="pointer-events-auto"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Kanban Board */}
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetectionStrategy}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4" style={{ minHeight: 540 }}>
          {/* Unmapped leads column */}
          <UnmappedLeadsColumn
            leads={unmappedLeads}
            stages={stages}
            onLeadsUpdated={loadData}
          />
          
          {stages.map((stage) => {
            const stageLeads = getLeadsByStage(stage);
            const slug = stage.slug || stage.name.toLowerCase();
            return (
              <StageColumn
                key={stage.id}
                stage={stage}
                leads={stageLeads}
                color={getStageColor(stage.color)}
                onLeadClick={handleLeadClick}
                sortOption={columnSortOptions[stage.id] || "days_desc"}
                onSortChange={(value) => setColumnSortOptions(prev => ({ ...prev, [stage.id]: value }))}
                isActiveDropTarget={overColumnId === stage.id}
                totalCount={stageCounts[slug] ?? 0}
                onLoadMore={() => loadMoreForStage(stage)}
                loadingMore={loadingMoreStage === slug}
                tagsByLead={assignmentsByLead}
              />
            );
          })}
        </div>

        <DragOverlay dropAnimation={{
          duration: 200,
          easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)',
        }}>
          {activeLead && (
            <div className="rotate-2 scale-105">
              <LeadCard lead={activeLead} isDragging />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {/* Stage Editor Dialog */}
      <StageEditor
        open={showEditor}
        onOpenChange={setShowEditor}
        stages={stages}
        onStagesUpdate={loadData}
      />

      {/* Lead Details - Responsive Dialog/Drawer */}
      {isMobile ? (
        <Drawer open={dialogOpen} onOpenChange={setDialogOpen}>
          <DrawerContent className="max-h-[90vh]">
            <DrawerHeader>
              <DrawerTitle>Detalhes do Lead</DrawerTitle>
            </DrawerHeader>
            <div className="px-4 pb-4 overflow-y-auto flex-1">
              {selectedLead && (
                <div className="space-y-4">
                  {/* Status indicator */}
                  {selectedLead.status === "won" && (
                    <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                      <Trophy className="h-5 w-5 text-green-600" />
                      <span className="text-green-700 dark:text-green-400 font-medium">Lead Ganho</span>
                      {selectedLead.deal_value && (
                        <span className="ml-auto text-green-600 font-bold">
                          {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(selectedLead.deal_value)}
                        </span>
                      )}
                    </div>
                  )}
                  {selectedLead.status === "lost" && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                      <XCircle className="h-5 w-5 text-red-600" />
                      <span className="text-red-700 dark:text-red-400 font-medium">Lead Perdido</span>
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Nome</Label>
                      <Input
                        value={selectedLead.name}
                        onChange={(e) => setSelectedLead({ ...selectedLead, name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Telefone</Label>
                      <Input
                        value={selectedLead.phone}
                        onChange={(e) => setSelectedLead({ ...selectedLead, phone: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={selectedLead.email || ""}
                      onChange={(e) => setSelectedLead({ ...selectedLead, email: e.target.value })}
                    />
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Corretor</Label>
                      <Select
                        value={selectedLead.assigned_to || "none"}
                        onValueChange={(v) => setSelectedLead({ ...selectedLead, assigned_to: v === "none" ? null : v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Nenhum</SelectItem>
                          {profiles.map((p) => (
                            <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Imóvel de Interesse</Label>
                      <PropertyCombobox
                        properties={properties}
                        value={selectedLead.property_id}
                        onChange={(v) => setSelectedLead({ ...selectedLead, property_id: v })}
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Tipo de Imóvel</Label>
                      <Select
                        value={selectedLead.property_type || "none"}
                        onValueChange={(v) => setSelectedLead({ ...selectedLead, property_type: v === "none" ? null : v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Não informado</SelectItem>
                          <SelectItem value="apartamento">Apartamento</SelectItem>
                          <SelectItem value="casa">Casa</SelectItem>
                          <SelectItem value="terreno">Terreno</SelectItem>
                          <SelectItem value="comercial">Comercial</SelectItem>
                          <SelectItem value="rural">Rural</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Faixa de Preço</Label>
                      <Input
                        value={selectedLead.price_range || ""}
                        onChange={(e) => setSelectedLead({ ...selectedLead, price_range: e.target.value })}
                        placeholder="Ex: 500.000 - 800.000"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Interesse / Observações</Label>
                    <Textarea
                      value={selectedLead.interest || ""}
                      onChange={(e) => setSelectedLead({ ...selectedLead, interest: e.target.value })}
                      rows={3}
                    />
                  </div>

                  {/* Ações agendadas */}
                  <div className="pt-4 border-t">
                    <LeadActionsSection leadId={selectedLead.id} />
                  </div>

                  {/* Status Actions */}
                  {selectedLead.status === "active" && (
                    <div className="flex flex-col gap-2 pt-4 border-t">
                      <Button
                        variant="outline"
                        className="text-green-600 border-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                        onClick={() => {
                          const today = new Date();
                          const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
                          setClosedAtDate(todayStr);
                          setWinDialogOpen(true);
                        }}
                      >
                        <Trophy className="mr-2 h-4 w-4" />
                        Marcar como Ganho
                      </Button>
                      <Button
                        variant="outline"
                        className="text-red-600 border-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                        onClick={() => setLossDialogOpen(true)}
                      >
                        <XCircle className="mr-2 h-4 w-4" />
                        Marcar como Perdido
                      </Button>
                    </div>
                  )}

                  {/* Create Formulario Button */}
                  <div className="pt-4 border-t">
                    {checkingFormulario ? (
                      <p className="text-sm text-muted-foreground text-center">Verificando...</p>
                    ) : leadHasFormulario ? (
                      <div className="text-center p-3 bg-muted rounded-lg space-y-2">
                        <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
                          <FileText className="h-4 w-4" />
                          Formulário já criado para este lead
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => navigate("/formularios")}
                        >
                          <FileText className="mr-2 h-4 w-4" />
                          Ver Formulário
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        className="w-full text-blue-600 border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                        onClick={handleOpenCreateFormulario}
                      >
                        <FileText className="mr-2 h-4 w-4" />
                        Criar Formulário
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
            <DrawerFooter className="flex-col gap-2 border-t pt-4">
              {canDelete && (
                <Button
                  variant="destructive"
                  onClick={async () => {
                    if (selectedLead) {
                      const { count: formCount } = await supabase.from("formularios").select("*", { count: "exact", head: true }).eq("lead_id", selectedLead.id);
                      const { data: formIds } = await supabase.from("formularios").select("id").eq("lead_id", selectedLead.id);
                      let docCount = 0;
                      if (formIds && formIds.length > 0) {
                        const { count } = await supabase.from("formulario_documentos").select("*", { count: "exact", head: true }).in("formulario_id", formIds.map(f => f.id));
                        docCount = count || 0;
                      }
                      setLinkedFormCount(formCount || 0);
                      setLinkedDocCount(docCount);
                    }
                    setDeleteDialogOpen(true);
                  }}
                  className="w-full"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Excluir
                </Button>
              )}
              <div className="flex gap-2 w-full">
                <Button variant="outline" onClick={() => setDialogOpen(false)} className="flex-1">
                  Cancelar
                </Button>
                <Button onClick={handleSaveLead} disabled={saving} className="flex-1">
                  {saving ? "Salvando..." : "Salvar"}
                </Button>
              </div>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Detalhes do Lead</DialogTitle>
            </DialogHeader>
            {selectedLead && (
              <div className="space-y-4">
                {/* Status indicator */}
                {selectedLead.status === "won" && (
                  <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                    <Trophy className="h-5 w-5 text-green-600" />
                    <span className="text-green-700 dark:text-green-400 font-medium">Lead Ganho</span>
                    {selectedLead.deal_value && (
                      <span className="ml-auto text-green-600 font-bold">
                        {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(selectedLead.deal_value)}
                      </span>
                    )}
                  </div>
                )}
                {selectedLead.status === "lost" && (
                  <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                    <XCircle className="h-5 w-5 text-red-600" />
                    <span className="text-red-700 dark:text-red-400 font-medium">Lead Perdido</span>
                  </div>
                )}

                {currentTenant && (
                  <div className="flex items-center justify-between gap-2 p-3 rounded-lg border bg-muted/30">
                    <div className="flex-1 min-w-0">
                      <Label className="text-xs text-muted-foreground">Etiquetas</Label>
                      <div className="mt-1">
                        {(assignmentsByLead[selectedLead.id] || []).length === 0 ? (
                          <span className="text-xs text-muted-foreground">Nenhuma etiqueta aplicada</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {(assignmentsByLead[selectedLead.id] || []).map((t) => (
                              <span
                                key={t.id}
                                className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
                                style={{
                                  backgroundColor: `${t.color}22`,
                                  color: t.color,
                                  border: `1px solid ${t.color}55`,
                                }}
                              >
                                {t.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <LeadTagsPicker
                      leadId={selectedLead.id}
                      tenantId={currentTenant.id}
                      currentTags={assignmentsByLead[selectedLead.id] || []}
                      variant="button"
                    />
                  </div>
                )}


                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nome</Label>
                    <Input
                      value={selectedLead.name}
                      onChange={(e) => setSelectedLead({ ...selectedLead, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Telefone</Label>
                    <Input
                      value={selectedLead.phone}
                      onChange={(e) => setSelectedLead({ ...selectedLead, phone: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={selectedLead.email || ""}
                    onChange={(e) => setSelectedLead({ ...selectedLead, email: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Corretor</Label>
                    <Select
                      value={selectedLead.assigned_to || "none"}
                      onValueChange={(v) => setSelectedLead({ ...selectedLead, assigned_to: v === "none" ? null : v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecionar" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Nenhum</SelectItem>
                        {profiles.map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Imóvel de Interesse</Label>
                    <PropertyCombobox
                      properties={properties}
                      value={selectedLead.property_id}
                      onChange={(v) => setSelectedLead({ ...selectedLead, property_id: v })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Tipo de Imóvel</Label>
                    <Select
                      value={selectedLead.property_type || "none"}
                      onValueChange={(v) => setSelectedLead({ ...selectedLead, property_type: v === "none" ? null : v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecionar" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Não informado</SelectItem>
                        <SelectItem value="apartamento">Apartamento</SelectItem>
                        <SelectItem value="casa">Casa</SelectItem>
                        <SelectItem value="terreno">Terreno</SelectItem>
                        <SelectItem value="comercial">Comercial</SelectItem>
                        <SelectItem value="rural">Rural</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Faixa de Preço</Label>
                    <Input
                      value={selectedLead.price_range || ""}
                      onChange={(e) => setSelectedLead({ ...selectedLead, price_range: e.target.value })}
                      placeholder="Ex: 500.000 - 800.000"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Interesse / Observações</Label>
                  <Textarea
                    value={selectedLead.interest || ""}
                    onChange={(e) => setSelectedLead({ ...selectedLead, interest: e.target.value })}
                    rows={3}
                  />
                </div>

                {/* Ações agendadas */}
                <div className="pt-4 border-t">
                  <LeadActionsSection leadId={selectedLead.id} />
                </div>

                {/* Status Actions */}
                {selectedLead.status === "active" && (
                  <div className="flex gap-2 pt-4 border-t">
                    <Button
                      variant="outline"
                      className="flex-1 text-green-600 border-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                      onClick={() => {
                        const today = new Date();
                        const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
                        setClosedAtDate(todayStr);
                        setWinDialogOpen(true);
                      }}
                    >
                      <Trophy className="mr-2 h-4 w-4" />
                      Marcar como Ganho
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1 text-red-600 border-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                      onClick={() => setLossDialogOpen(true)}
                    >
                      <XCircle className="mr-2 h-4 w-4" />
                      Marcar como Perdido
                    </Button>
                  </div>
                )}

                {/* Create Formulario Button */}
                <div className="pt-4 border-t">
                  {checkingFormulario ? (
                    <p className="text-sm text-muted-foreground text-center">Verificando...</p>
                  ) : leadHasFormulario ? (
                    <div className="text-center p-3 bg-muted rounded-lg space-y-2">
                      <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
                        <FileText className="h-4 w-4" />
                        Formulário já criado para este lead
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => navigate("/formularios")}
                      >
                        <FileText className="mr-2 h-4 w-4" />
                        Ver Formulário
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      className="w-full text-blue-600 border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                      onClick={handleOpenCreateFormulario}
                    >
                      <FileText className="mr-2 h-4 w-4" />
                      Criar Formulário
                    </Button>
                  )}
                </div>
              </div>
            )}
            <DialogFooter className="flex-col sm:flex-row gap-2">
              {canDelete && (
                <Button
                  variant="destructive"
                  onClick={async () => {
                    if (selectedLead) {
                      const { count: formCount } = await supabase.from("formularios").select("*", { count: "exact", head: true }).eq("lead_id", selectedLead.id);
                      const { data: formIds } = await supabase.from("formularios").select("id").eq("lead_id", selectedLead.id);
                      let docCount = 0;
                      if (formIds && formIds.length > 0) {
                        const { count } = await supabase.from("formulario_documentos").select("*", { count: "exact", head: true }).in("formulario_id", formIds.map(f => f.id));
                        docCount = count || 0;
                      }
                      setLinkedFormCount(formCount || 0);
                      setLinkedDocCount(docCount);
                    }
                    setDeleteDialogOpen(true);
                  }}
                  className="sm:mr-auto"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Excluir
                </Button>
              )}
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSaveLead} disabled={saving}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lead?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>Esta ação não pode ser desfeita. O lead será removido permanentemente.</p>
                {linkedFormCount > 0 && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">
                    <p className="font-medium text-destructive">⚠️ Dados vinculados que serão perdidos:</p>
                    <ul className="mt-1 list-disc list-inside text-muted-foreground">
                      <li>{linkedFormCount} formulário(s)</li>
                      {linkedDocCount > 0 && <li>{linkedDocCount} documento(s)</li>}
                    </ul>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteLead}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
            >
              {deleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Win Dialog */}
      <AlertDialog open={winDialogOpen} onOpenChange={setWinDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-green-600" />
              Marcar como Ganho
            </AlertDialogTitle>
            <AlertDialogDescription>
              Informe o valor da venda (opcional):
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4 space-y-4">
            <div>
              <Label className="mb-2 block text-sm">Data do Fechamento</Label>
              <Input
                type="date"
                value={closedAtDate}
                onChange={(e) => setClosedAtDate(e.target.value)}
              />
            </div>
            <div>
              <Label className="mb-2 block text-sm">Valor do Negócio</Label>
              <CurrencyInput
                placeholder="0"
                value={dealValue}
                onChange={setDealValue}
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleMarkAsWon}
              className="bg-green-600 hover:bg-green-700"
              disabled={processingStatus}
            >
              {processingStatus ? "Processando..." : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Loss Dialog */}
      <AlertDialog open={lossDialogOpen} onOpenChange={setLossDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-red-600" />
              Marcar como Perdido
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja marcar este lead como perdido?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleMarkAsLost}
              className="bg-red-600 hover:bg-red-700"
              disabled={processingStatus}
            >
              {processingStatus ? "Processando..." : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create Formulario Dialog */}
      <CreateFormularioDialog
        lead={selectedLead}
        open={createFormularioDialogOpen}
        onOpenChange={setCreateFormularioDialogOpen}
        onSuccess={() => {
          toast.success("Formulário criado! Acesse a tela Formulários para gerenciá-lo.");
          if (selectedLead) checkLeadFormulario(selectedLead.id);
        }}
      />

      <LeadFormDialog
        open={showLeadForm}
        onOpenChange={setShowLeadForm}
        onSuccess={() => loadData()}
        defaultPipelineId={selectedPipelineId}
      />

      <Dialog
        open={tagsManagerOpen}
        onOpenChange={(open) => {
          setTagsManagerOpen(open);
          if (!open) reloadTenantTags();
        }}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TagIcon className="h-5 w-5" />
              Gerenciar etiquetas
            </DialogTitle>
          </DialogHeader>
          <TagsSettings />
        </DialogContent>
      </Dialog>
    </div>
  );
}
