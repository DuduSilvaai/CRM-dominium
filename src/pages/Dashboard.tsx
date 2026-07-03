import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, TrendingUp, Clock, Trophy, Building2, XCircle, Filter, DollarSign, CalendarIcon, Check, Settings, AlertTriangle, ExternalLink, FileText, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { VGVDetailDialog } from "@/components/dashboard/VGVDetailDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from "recharts";
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";

interface Stats {
  newLeads: number;
  wonLeads: number;
  lostLeads: number;
  activeLeads: number;
  totalVGV: number;
}

interface CorretorRanking {
  id: string;
  full_name: string;
  email: string;
  property_count: number;
  meta: number;
  percentage: number;
}

interface CorretorMeta {
  user_id: string;
  meta_semanal: number;
  meta_mensal: number;
  meta_anual: number;
}

interface VGVLead {
  id: string;
  name: string;
  deal_value: number;
  closed_at: string;
}

interface VGVRanking {
  id: string;
  full_name: string;
  email: string;
  total_vgv: number;
  won_count: number;
  leads: VGVLead[];
}

interface Profile {
  id: string;
  full_name: string;
}

interface Stage {
  id: string;
  name: string;
  slug: string | null;
}

interface StageData {
  name: string;
  leads: number;
}

interface LeadsByMonth {
  month: string;
  leads: number;
  ganhos: number;
  perdidos: number;
}

const SOURCES = [
  { value: "all", label: "Todas as origens" },
  { value: "manual", label: "Manual" },
  { value: "api", label: "API" },
  { value: "site", label: "Site" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "planilha", label: "Planilha" },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const { hasPermission, role } = usePermissions();
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const isCorretor = role === "corretor";
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [rankingCorretores, setRankingCorretores] = useState<CorretorRanking[]>([]);
  const [vgvRanking, setVgvRanking] = useState<VGVRanking[]>([]);
  const [unassignedVGV, setUnassignedVGV] = useState(0);
  const [unassignedLeads, setUnassignedLeads] = useState<VGVLead[]>([]);
  const [vgvTotalDialogOpen, setVgvTotalDialogOpen] = useState(false);
  const [loadingRanking, setLoadingRanking] = useState(true);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [stageData, setStageData] = useState<StageData[]>([]);
  const [statusData, setStatusData] = useState<{ name: string; value: number; color: string }[]>([]);
  const [leadsOverTime, setLeadsOverTime] = useState<LeadsByMonth[]>([]);
  const [metas, setMetas] = useState<CorretorMeta[]>([]);
  
  // Formularios stats
  const [formularioStats, setFormularioStats] = useState({ formularios: 0, enviado: 0, inconforme: 0, assinados: 0 });

  // VGV Dialog states
  const [selectedVGVCorretor, setSelectedVGVCorretor] = useState<VGVRanking | null>(null);
  const [vgvDialogOpen, setVgvDialogOpen] = useState(false);

  // Filters
  const [dateFilter, setDateFilter] = useState("all");
  const [corretorFilter, setCorretorFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [customDateFrom, setCustomDateFrom] = useState<Date | undefined>(undefined);
  const [customDateTo, setCustomDateTo] = useState<Date | undefined>(undefined);

  // Year filter for leads evolution chart
  const [yearFilter, setYearFilter] = useState<number>(new Date().getFullYear());
  const availableYears = [2024, 2025, 2026];

  // Independent filter for captação ranking
  const [captacaoFilter, setCaptacaoFilter] = useState<"all" | "week" | "month" | "year" | "custom">("month");
  const [captacaoDateFrom, setCaptacaoDateFrom] = useState<Date | undefined>(undefined);
  const [captacaoDateTo, setCaptacaoDateTo] = useState<Date | undefined>(undefined);

  // Independent filter for VGV ranking
  const [vgvFilter, setVgvFilter] = useState<"all" | "week" | "month" | "year" | "custom">("month");
  const [vgvDateFrom, setVgvDateFrom] = useState<Date | undefined>(undefined);
  const [vgvDateTo, setVgvDateTo] = useState<Date | undefined>(undefined);

  const getPeriodDateRange = (filter: "all" | "week" | "month" | "year" | "custom", customFrom?: Date, customTo?: Date): { startDate: Date | null; endDate: Date | null } => {
    if (filter === "all") {
      return { startDate: null, endDate: null };
    }
    if (filter === "custom") {
      return { startDate: customFrom || new Date(), endDate: customTo || new Date() };
    }
    const now = new Date();
    switch (filter) {
      case "week":
        return { startDate: startOfWeek(now, { weekStartsOn: 0 }), endDate: endOfWeek(now, { weekStartsOn: 0 }) };
      case "month":
        return { startDate: startOfMonth(now), endDate: endOfMonth(now) };
      case "year":
        return { startDate: startOfYear(now), endDate: endOfYear(now) };
    }
  };

  // Alias for backwards compatibility
  const getCaptacaoDateRange = (filter: "all" | "week" | "month" | "year" | "custom") => 
    getPeriodDateRange(filter, captacaoDateFrom, captacaoDateTo);

  useEffect(() => {
    loadProfiles();
    loadStages();
    loadMetas();
    loadFormularioStats();
  }, []);

  const loadFormularioStats = async () => {
    try {
      const { data, error } = await supabase
        .from("formularios")
        .select("status")
        .eq("tenant_id", currentTenant!.id);
      
      if (error) throw error;
      
      const stats = {
        formularios: (data || []).filter(f => f.status === "formularios").length,
        enviado: (data || []).filter(f => f.status === "enviado").length,
        inconforme: (data || []).filter(f => f.status === "inconforme").length,
        assinados: (data || []).filter(f => f.status === "assinados").length,
      };
      
      setFormularioStats(stats);
    } catch (error) {
      console.error("Error loading formulario stats:", error);
    }
  };

  useEffect(() => {
    loadStats();
    loadStageData();
  }, [dateFilter, corretorFilter, sourceFilter, statusFilter, stageFilter, customDateFrom, customDateTo]);

  useEffect(() => {
    loadVGVRanking();
  }, [vgvFilter, vgvDateFrom, vgvDateTo]);

  useEffect(() => {
    loadLeadsOverTime();
  }, [corretorFilter, sourceFilter, yearFilter]);

  useEffect(() => {
    loadRankingCorretores();
  }, [captacaoFilter, captacaoDateFrom, captacaoDateTo, metas]);

  const loadProfiles = async () => {
    if (!currentTenant) return;
    const { data: members } = await supabase
      .from("tenant_members")
      .select("user_id")
      .eq("tenant_id", currentTenant.id)
      .eq("is_active", true);
    const memberIds = members?.map(m => m.user_id) || [];
    if (memberIds.length === 0) { setProfiles([]); return; }
    const { data } = await supabase.from("profiles").select("id, full_name").in("id", memberIds);
    setProfiles(data || []);
  };

  const loadStages = async () => {
    const { data } = await supabase.from("funil_etapas").select("id, name, slug").eq("tenant_id", currentTenant!.id).order("order_index", { ascending: true });
    setStages(data || []);
  };

  const loadMetas = async () => {
    const { data } = await supabase.from("corretor_metas").select("*").eq("tenant_id", currentTenant!.id);
    setMetas((data || []) as CorretorMeta[]);
  };

  const getDateRange = () => {
    if (dateFilter === "custom") {
      return { startDate: customDateFrom, endDate: customDateTo };
    }

    const now = new Date();
    let startDate: Date | null = null;

    switch (dateFilter) {
      case "today":
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case "yesterday": {
        const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        return { startDate: yesterday, endDate: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999) };
      }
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
      default:
        startDate = null;
    }

    return { startDate, endDate: null };
  };

  const loadStats = async () => {
    try {
      setLoading(true);
      if (!currentTenant) return;
      const { startDate, endDate } = getDateRange();
      const effectiveCorretor =
        isCorretor && user?.id ? user.id : corretorFilter !== "all" ? corretorFilter : null;

      const { data, error } = await supabase.rpc("get_dashboard_stats", {
        p_tenant_id: currentTenant.id,
        p_corretor_id: effectiveCorretor,
        p_source: sourceFilter !== "all" ? sourceFilter : null,
        p_status: statusFilter !== "all" ? statusFilter : null,
        p_stage: stageFilter !== "all" ? stageFilter : null,
        p_start_date: startDate ? startDate.toISOString() : null,
        p_end_date: endDate ? new Date(endDate).toISOString() : null,
        p_include_unassigned: false,
      });

      if (error) throw error;
      const row = (data as any)?.[0];
      if (row) {
        const newLeads = Number(row.new_leads || 0);
        const activeLeads = Number(row.active_leads || 0);
        const wonLeads = Number(row.won_leads || 0);
        const lostLeads = Number(row.lost_leads || 0);
        const totalVGV = Number(row.total_vgv || 0);

        setStats({ newLeads, activeLeads, wonLeads, lostLeads, totalVGV });
        setStatusData([
          { name: "Ativos", value: activeLeads, color: "#3b82f6" },
          { name: "Ganhos", value: wonLeads, color: "#22c55e" },
          { name: "Perdidos", value: lostLeads, color: "#ef4444" },
        ]);
      }
    } catch (error) {
      console.error("Error loading stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadStageData = async () => {
    try {
      if (!currentTenant) return;
      const { data: stagesData } = await supabase
        .from("funil_etapas")
        .select("*")
        .eq("tenant_id", currentTenant.id)
        .order("order_index", { ascending: true });

      const { startDate, endDate } = getDateRange();
      const effectiveCorretor =
        isCorretor && user?.id ? user.id : corretorFilter !== "all" ? corretorFilter : null;

      const { data, error } = await supabase.rpc("get_stage_distribution", {
        p_tenant_id: currentTenant.id,
        p_corretor_id: effectiveCorretor,
        p_source: sourceFilter !== "all" ? sourceFilter : null,
        p_status: statusFilter === "all" ? "active" : statusFilter,
        p_start_date: startDate ? startDate.toISOString() : null,
        p_end_date: endDate ? new Date(endDate).toISOString() : null,
        p_include_unassigned: false,
      });
      if (error) throw error;

      const stageCounts: Record<string, number> = {};
      ((data as any[]) || []).forEach((row) => {
        stageCounts[row.stage] = Number(row.total);
      });

      const result: StageData[] = (stagesData || []).map((s) => ({
        name: s.name,
        leads: stageCounts[s.slug || s.name] || 0,
      }));
      setStageData(result);
    } catch (error) {
      console.error("Error loading stage data:", error);
    }
  };



  const loadLeadsOverTime = async () => {
    try {
      const effectiveCorretorFilter = isCorretor && user?.id ? user.id : (corretorFilter !== "all" ? corretorFilter : null);
      const { data, error } = await supabase.rpc("get_leads_by_month", {
        p_corretor_id: effectiveCorretorFilter,
        p_source: sourceFilter !== "all" ? sourceFilter : null,
        p_months: 12,
        p_year: yearFilter,
        p_tenant_id: currentTenant?.id || null,
      });

      if (error) {
        console.error("Error calling get_leads_by_month:", error);
        return;
      }

      if (data) {
        const formattedData: LeadsByMonth[] = (
          data as { month: string; total: number; ganhos: number; perdidos: number }[]
        ).map((item) => {
          const [year, month] = item.month.split("-").map(Number);
          const labelDate = new Date(year, (month || 1) - 1, 1);

          return {
            month: labelDate.toLocaleDateString("pt-BR", {
              month: "short",
            }),
            leads: Number(item.total),
            ganhos: Number(item.ganhos),
            perdidos: Number(item.perdidos),
          };
        });
        
        setLeadsOverTime(formattedData);
      }
    } catch (error) {
      console.error("Error loading leads over time:", error);
    }
  };

  const loadRankingCorretores = async () => {
    try {
      setLoadingRanking(true);
      if (!currentTenant) return;
      const { startDate, endDate } = getCaptacaoDateRange(captacaoFilter);
      
      // Get member IDs for current tenant
      const { data: members } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true);
      const memberIds = members?.map(m => m.user_id) || [];
      if (memberIds.length === 0) { setRankingCorretores([]); return; }

      const { data: corretores } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", memberIds)
        .eq("role", "corretor");

      const rankingData = await Promise.all(
        (corretores || []).map(async (corretor) => {
          let query = supabase
            .from("empreendimentos")
            .select("*", { count: "exact", head: true })
            .eq("responsible_agent", corretor.id);
          
          if (startDate) {
            query = query.gte("created_at", startDate.toISOString());
          }
          if (endDate) {
            query = query.lte("created_at", endDate.toISOString());
          }

          const { count } = await query;

          // Get meta for this corretor based on filter
          const corretorMeta = metas.find(m => m.user_id === corretor.id);
          const meta = captacaoFilter === "all" 
            ? corretorMeta?.meta_anual || 0
            : captacaoFilter === "week" 
              ? corretorMeta?.meta_semanal || 0
              : captacaoFilter === "month"
                ? corretorMeta?.meta_mensal || 0
                : corretorMeta?.meta_anual || 0;

          const propertyCount = count || 0;
          const percentage = meta > 0 ? (propertyCount / meta) * 100 : 0;

          return {
            id: corretor.id,
            full_name: corretor.full_name,
            email: corretor.email,
            property_count: propertyCount,
            meta,
            percentage,
          };
        })
      );

      // Sort by property count descending
      setRankingCorretores(rankingData.sort((a, b) => b.property_count - a.property_count));
    } catch (error) {
      console.error("Error loading ranking:", error);
    } finally {
      setLoadingRanking(false);
    }
  };

  const loadVGVRanking = async () => {
    try {
      if (!currentTenant) return;
      const { startDate, endDate } = getPeriodDateRange(vgvFilter, vgvDateFrom, vgvDateTo);

      // Get member IDs for current tenant
      const { data: members } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true);
      const memberIds = members?.map((m) => m.user_id) || [];
      if (memberIds.length === 0) {
        setVgvRanking([]);
        return;
      }

      const { data: corretores } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", memberIds)
        .eq("role", "corretor");

      // Aggregated RPC — no row download
      const { data: aggData, error: aggError } = await supabase.rpc("get_vgv_ranking", {
        p_tenant_id: currentTenant.id,
        p_start_date: startDate ? startDate.toISOString() : null,
        p_end_date: endDate ? new Date(endDate).toISOString() : null,
        p_corretor_id: isCorretor && user?.id ? user.id : null,
        p_include_unassigned: true,
      });
      if (aggError) throw aggError;

      const vgvMap: Record<string, { total: number; count: number }> = {};
      let unassignedTotal = 0;
      let unassignedCount = 0;
      ((aggData as any[]) || []).forEach((row) => {
        const assignee = row.assigned_to as string | null;
        const total = Number(row.total_vgv || 0);
        const count = Number(row.won_count || 0);
        if (assignee) {
          vgvMap[assignee] = { total, count };
        } else {
          unassignedTotal = total;
          unassignedCount = count;
        }
      });

      const ranking: VGVRanking[] = (corretores || [])
        .map((c) => ({
          id: c.id,
          full_name: c.full_name,
          email: c.email,
          total_vgv: vgvMap[c.id]?.total || 0,
          won_count: vgvMap[c.id]?.count || 0,
          leads: [], // lazy-loaded when the detail dialog is opened
        }))
        .sort((a, b) => b.total_vgv - a.total_vgv);

      setVgvRanking(ranking);
      setUnassignedVGV(unassignedTotal);
      // Keep a placeholder list with correct length for the consolidated dialog count
      setUnassignedLeads(
        Array.from({ length: unassignedCount }).map((_, i) => ({
          id: `placeholder-${i}`,
          name: "",
          deal_value: 0,
          closed_at: "",
        }))
      );
    } catch (error) {
      console.error("Error loading VGV ranking:", error);
    }
  };

  const loadVGVLeadsForCorretor = async (corretorId: string | null) => {
    if (!currentTenant) return [] as VGVLead[];
    const { startDate, endDate } = getPeriodDateRange(vgvFilter, vgvDateFrom, vgvDateTo);
    const { data } = await supabase.rpc("get_vgv_leads", {
      p_tenant_id: currentTenant.id,
      p_assigned_to: corretorId,
      p_start_date: startDate ? startDate.toISOString() : null,
      p_end_date: endDate ? new Date(endDate).toISOString() : null,
      p_limit: 500,
    });
    return ((data as any[]) || []).map((r) => ({
      id: r.id,
      name: r.name,
      deal_value: Number(r.deal_value || 0),
      closed_at: r.closed_at || "",
    })) as VGVLead[];
  };



  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const clearFilters = () => {
    setDateFilter("all");
    setCorretorFilter("all");
    setSourceFilter("all");
    setStatusFilter("all");
    setStageFilter("all");
    setCustomDateFrom(undefined);
    setCustomDateTo(undefined);
  };

  const activeFiltersCount = [
    dateFilter !== "all",
    corretorFilter !== "all",
    sourceFilter !== "all",
    statusFilter !== "all",
    stageFilter !== "all",
  ].filter(Boolean).length;

  const statCards = [
    {
      title: "Novos Leads (24h)",
      value: stats?.newLeads || 0,
      icon: Clock,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Leads Ativos",
      value: stats?.activeLeads || 0,
      icon: Users,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Ganhos",
      value: stats?.wonLeads || 0,
      icon: Trophy,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      title: "Perdidos",
      value: stats?.lostLeads || 0,
      icon: XCircle,
      color: "text-red-500",
      bgColor: "bg-red-500/10",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Painel</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Visão geral do seu negócio
          </p>
        </div>
      </div>

      {/* Filters */}
      <Collapsible>
        <div className="rounded-xl border bg-card p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="flex items-center gap-2 text-sm font-medium text-foreground px-2 -ml-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                Filtros
                {activeFiltersCount > 0 && (
                  <Badge variant="secondary" className="text-xs">{activeFiltersCount}</Badge>
                )}
                <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform [[data-state=open]_&]:rotate-180" />
              </Button>
            </CollapsibleTrigger>
            {activeFiltersCount > 0 && (
              <Button variant="ghost" size="sm" className="text-xs h-7" onClick={clearFilters}>
                Limpar
              </Button>
            )}
          </div>
          <CollapsibleContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mt-4">
          <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Período</Label>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todo período</SelectItem>
                  <SelectItem value="today">Hoje</SelectItem>
                  <SelectItem value="yesterday">Ontem</SelectItem>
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
                <div className="space-y-1.5">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Data Inicial</Label>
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
                <div className="space-y-1.5">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Data Final</Label>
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

          {!isCorretor && (
          <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Corretor</Label>
              <Select value={corretorFilter} onValueChange={setCorretorFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos" />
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
          )}

          <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Origem</Label>
              <Select value={sourceFilter} onValueChange={setSourceFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Todas" />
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

          <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="active">Ativos</SelectItem>
                  <SelectItem value="won">Ganhos</SelectItem>
                  <SelectItem value="lost">Perdidos</SelectItem>
                </SelectContent>
              </Select>
            </div>

          <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Etapa do Funil</Label>
              <Select value={stageFilter} onValueChange={setStageFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as etapas</SelectItem>
                  {stages.map((stage) => (
                    <SelectItem key={stage.id} value={stage.slug || stage.name}>
                      {stage.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            </div>
          </CollapsibleContent>
        </div>
      </Collapsible>

      {/* Stats Cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.title} className="rounded-xl border bg-card p-5 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-card-hover)]">
              <div className="flex items-center justify-between mb-3">
                <div className={`${stat.bgColor} w-10 h-10 rounded-xl flex items-center justify-center`}>
                  <Icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
              {loading ? (
                <Skeleton className="h-9 w-16 mb-1" />
              ) : (
                <p className="text-3xl font-bold tracking-tight">{stat.value}</p>
              )}
              <p className="text-sm text-muted-foreground mt-0.5">{stat.title}</p>
            </div>
          );
        })}
      </div>


      {/* Line Chart - Leads over time (full width) */}
      <div className="rounded-xl border bg-card p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold">Evolução de Leads</h3>
          <Select 
            value={yearFilter.toString()} 
            onValueChange={(val) => setYearFilter(Number(val))}
          >
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availableYears.map(year => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
          {leadsOverTime.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={leadsOverTime}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))', 
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px'
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="leads" name="Total" stroke="hsl(var(--primary))" strokeWidth={2} />
                <Line type="monotone" dataKey="ganhos" name="Ganhos" stroke="#22c55e" strokeWidth={2} />
                <Line type="monotone" dataKey="perdidos" name="Perdidos" stroke="#ef4444" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[300px] text-muted-foreground">
              Nenhum dado disponível
            </div>
          )}
      </div>

      {/* Charts Row - Funnel + Status side by side */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Leads by Stage */}
        <div className="rounded-xl border bg-card p-6 shadow-[var(--shadow-card)]">
          <h3 className="text-sm font-semibold mb-4">Leads por Etapa do Funil</h3>
            {stageData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={stageData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Bar dataKey="leads" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                Nenhum dado disponível
              </div>
            )}
        </div>

        {/* Status Pie Chart */}
        <div className="rounded-xl border bg-card p-6 shadow-[var(--shadow-card)]">
          <h3 className="text-sm font-semibold mb-4">Status dos Leads</h3>
            {statusData.some(d => d.value > 0) ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                Nenhum dado disponível
              </div>
            )}
        </div>
      </div>

      {/* VGV Total + Rankings */}
      <div 
        className="rounded-xl bg-emerald-500 dark:bg-emerald-600 text-white cursor-pointer hover:bg-emerald-600 dark:hover:bg-emerald-700 transition-colors px-5 py-4 shadow-sm"
        onClick={() => setVgvTotalDialogOpen(true)}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
            <DollarSign className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium opacity-80 uppercase tracking-wide">VGV Total</p>
            <p className="text-2xl font-bold">{formatCurrency(stats?.totalVGV || 0)}</p>
          </div>
        </div>
      </div>

      {/* Rankings */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* VGV Ranking */}
        <div className="rounded-xl border bg-card shadow-[var(--shadow-card)] overflow-hidden">
          <div className="p-5 pb-3 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <DollarSign className="h-4 w-4 text-green-500 flex-shrink-0" />
                Ranking VGV
              </h3>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={() => setVgvTotalDialogOpen(true)}
              >
                <ExternalLink className="h-3.5 w-3.5 mr-1" />
                <span className="hidden sm:inline">Ver Total</span>
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Select value={vgvFilter} onValueChange={(v) => setVgvFilter(v as "all" | "week" | "month" | "year" | "custom")}>
                <SelectTrigger className="w-[110px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todo período</SelectItem>
                  <SelectItem value="week">Semana</SelectItem>
                  <SelectItem value="month">Mês</SelectItem>
                  <SelectItem value="year">Ano</SelectItem>
                  <SelectItem value="custom">Período</SelectItem>
                </SelectContent>
              </Select>
              {vgvFilter === "custom" && (
                <>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className={cn(
                          "h-8 text-xs px-2 min-w-[85px]",
                          !vgvDateFrom && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-1 h-3 w-3 flex-shrink-0" />
                        {vgvDateFrom ? format(vgvDateFrom, "dd/MM/yy", { locale: ptBR }) : "De"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={vgvDateFrom}
                        onSelect={setVgvDateFrom}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className={cn(
                          "h-8 text-xs px-2 min-w-[85px]",
                          !vgvDateTo && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-1 h-3 w-3 flex-shrink-0" />
                        {vgvDateTo ? format(vgvDateTo, "dd/MM/yy", { locale: ptBR }) : "Até"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                      <Calendar
                        mode="single"
                        selected={vgvDateTo}
                        onSelect={setVgvDateTo}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </>
              )}
            </div>
          </div>
          <div className="px-5 pb-5">
            {/* Unassigned VGV Warning */}
            {unassignedVGV > 0 && (
              <div className="p-3 mb-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-400 flex-shrink-0" />
                <p className="text-xs text-yellow-600 dark:text-yellow-400">
                  {formatCurrency(unassignedVGV)} em vendas não atribuídas
                </p>
              </div>
            )}
            {vgvRanking.filter(c => c.total_vgv > 0).length > 0 ? (
              <div className="space-y-3">
                {vgvRanking.filter(c => c.total_vgv > 0).slice(0, 5).map((corretor, index) => (
                  <div 
                    key={corretor.id} 
                    className="flex items-center gap-2 sm:gap-4 cursor-pointer hover:bg-muted/50 p-2 -mx-2 rounded-lg transition-colors"
                    onClick={() => {
                      setSelectedVGVCorretor(corretor);
                      setVgvDialogOpen(true);
                    }}
                  >
                    <div className="flex items-center justify-center w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-muted flex-shrink-0">
                      {index === 0 && <Trophy className="h-3 w-3 sm:h-4 sm:w-4 text-yellow-500" />}
                      {index === 1 && <Trophy className="h-3 w-3 sm:h-4 sm:w-4 text-gray-400" />}
                      {index === 2 && <Trophy className="h-3 w-3 sm:h-4 sm:w-4 text-amber-600" />}
                      {index > 2 && <span className="text-xs sm:text-sm font-medium">{index + 1}</span>}
                    </div>
                    <Avatar className="h-8 w-8 sm:h-10 sm:w-10 flex-shrink-0">
                      <AvatarFallback className="text-xs sm:text-sm">
                        {corretor.full_name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0 overflow-hidden">
                      <p className="font-medium text-sm sm:text-base truncate">{corretor.full_name}</p>
                      <p className="text-xs sm:text-sm text-muted-foreground">
                        {corretor.won_count} vendas
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-bold text-green-500 text-xs sm:text-sm whitespace-nowrap">{formatCurrency(corretor.total_vgv)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                Nenhuma venda registrada
              </div>
            )}
          </div>
        </div>

        {/* Captação Ranking */}
        <div className="rounded-xl border bg-card shadow-[var(--shadow-card)] overflow-hidden">
          <div className="p-5 pb-3 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Building2 className="h-4 w-4 text-blue-500 flex-shrink-0" />
                Imóveis Captados
              </h3>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-7 w-7"
                onClick={() => navigate("/settings?tab=metas")}
                title="Configurar Metas"
              >
                <Settings className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Select value={captacaoFilter} onValueChange={(v) => setCaptacaoFilter(v as "all" | "week" | "month" | "year" | "custom")}>
                <SelectTrigger className="w-[110px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todo período</SelectItem>
                  <SelectItem value="week">Semana</SelectItem>
                  <SelectItem value="month">Mês</SelectItem>
                  <SelectItem value="year">Ano</SelectItem>
                  <SelectItem value="custom">Período</SelectItem>
                </SelectContent>
              </Select>
              {captacaoFilter === "custom" && (
                <>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className={cn(
                          "h-8 text-xs px-2 min-w-[85px]",
                          !captacaoDateFrom && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-1 h-3 w-3 flex-shrink-0" />
                        {captacaoDateFrom ? format(captacaoDateFrom, "dd/MM/yy", { locale: ptBR }) : "De"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={captacaoDateFrom}
                        onSelect={setCaptacaoDateFrom}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className={cn(
                          "h-8 text-xs px-2 min-w-[85px]",
                          !captacaoDateTo && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-1 h-3 w-3 flex-shrink-0" />
                        {captacaoDateTo ? format(captacaoDateTo, "dd/MM/yy", { locale: ptBR }) : "Até"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                      <Calendar
                        mode="single"
                        selected={captacaoDateTo}
                        onSelect={setCaptacaoDateTo}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </>
              )}
            </div>
          </div>
          <div className="px-5 pb-5">
            {loadingRanking ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-14 sm:h-16 w-full" />
                ))}
              </div>
            ) : rankingCorretores.length > 0 ? (
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                {rankingCorretores.map((corretor, index) => {
                  const progressColor = corretor.percentage >= 100 
                    ? "bg-green-500" 
                    : corretor.percentage >= 50 
                      ? "bg-orange-500" 
                      : "bg-red-500";
                  
                  return (
                    <div key={corretor.id} className="space-y-2">
                      <div className="flex items-center gap-2 sm:gap-3">
                        <div className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-muted flex-shrink-0">
                          {index === 0 && <Trophy className="h-3 w-3 sm:h-4 sm:w-4 text-yellow-500" />}
                          {index === 1 && <Trophy className="h-3 w-3 sm:h-4 sm:w-4 text-gray-400" />}
                          {index === 2 && <Trophy className="h-3 w-3 sm:h-4 sm:w-4 text-amber-600" />}
                          {index > 2 && <span className="text-xs font-medium">{index + 1}</span>}
                        </div>
                        <Avatar className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0">
                          <AvatarFallback className="text-xs">
                            {corretor.full_name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0 overflow-hidden">
                          <p className="font-medium text-sm truncate">{corretor.full_name}</p>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <span className={cn(
                            "font-bold text-xs sm:text-sm",
                            corretor.percentage >= 100 ? "text-green-500" : 
                            corretor.percentage >= 50 ? "text-orange-500" : "text-red-500"
                          )}>
                            {corretor.property_count}/{corretor.meta}
                          </span>
                          {corretor.percentage >= 100 && (
                            <Check className="h-4 w-4 text-green-500" />
                          )}
                        </div>
                      </div>
                      {corretor.meta > 0 && (
                        <div className="flex items-center gap-2 pl-8 sm:pl-10">
                          <div className="flex-1">
                            <Progress 
                              value={Math.min(corretor.percentage, 100)} 
                              className="h-2"
                            />
                          </div>
                          <span className={cn(
                            "text-xs font-medium w-10 text-right",
                            corretor.percentage >= 100 ? "text-green-500" : 
                            corretor.percentage >= 50 ? "text-orange-500" : "text-muted-foreground"
                          )}>
                            {corretor.percentage.toFixed(0)}%
                          </span>
                        </div>
                      )}
                      {corretor.meta === 0 && (
                        <p className="text-xs text-muted-foreground pl-8 sm:pl-10">
                          Meta não definida
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                Nenhum corretor cadastrado
              </div>
            )}
          </div>
        </div>
      </div>

      {/* VGV Detail Dialog - Single Corretor */}
      <VGVDetailDialog
        open={vgvDialogOpen}
        onOpenChange={setVgvDialogOpen}
        corretor={selectedVGVCorretor}
      />

      {/* VGV Total Dialog - Consolidated View */}
      <VGVDetailDialog
        open={vgvTotalDialogOpen}
        onOpenChange={setVgvTotalDialogOpen}
        corretor={null}
        showAllMode={true}
        allCorretores={vgvRanking}
        unassignedVGV={unassignedVGV}
        unassignedLeads={unassignedLeads}
      />
    </div>
  );
}
