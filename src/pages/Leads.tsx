import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Search, Phone, Mail, Trophy, XCircle, Trash2, UserRoundX, ArrowRightLeft } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loading } from "@/components/ui/loading";
import { LeadFilters, type LeadFiltersState } from "@/components/leads/LeadFilters";
import { LeadExport } from "@/components/leads/LeadExport";
import { LeadImport } from "@/components/leads/LeadImport";
import { LeadImportHistory } from "@/components/leads/LeadImportHistory";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import { fetchAllRows } from "@/lib/fetchAll";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  stage: string;
  source: string;
  status: string;
  property_type: string | null;
  price_range: string | null;
  assigned_to: string | null;
  last_interaction: string | null;
  created_at: string;
}

interface Stage {
  id: string;
  name: string;
  slug: string | null;
  color: string;
}

interface Profile {
  id: string;
  full_name: string;
}

const PAGE_SIZE = 50;

const DEFAULT_FILTERS: LeadFiltersState = {
  stage: "all",
  status: "all",
  source: "all",
  assignedTo: "all",
  propertyType: "all",
  priceRange: "all",
  dateFrom: undefined,
  dateTo: undefined,
  tagIds: [],
};

export default function Leads() {
  const { role, isAdmin, isManager } = usePermissions();
  const canBulkDelete = isAdmin || isManager;
  const { user } = useAuth();
  const navigate = useNavigate();
  const { currentTenant } = useTenant();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [stages, setStages] = useState<Stage[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [showNewLeadDialog, setShowNewLeadDialog] = useState(false);
  const [filters, setFilters] = useState<LeadFiltersState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingBulk, setDeletingBulk] = useState(false);

  // Bulk transfer
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState<string>("__roleta__");
  const [transferring, setTransferring] = useState(false);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // Reset to page 1 + clear selection when filters change
  useEffect(() => {
    setPage(1);
    setSelectedIds(new Set());
  }, [debouncedSearch, filters]);

  // Load stages + profiles once per tenant
  useEffect(() => {
    if (!currentTenant) return;
    (async () => {
      const { data: members } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true);
      const memberIds = members?.map((m) => m.user_id) || [];

      const [stagesRes, profilesRes] = await Promise.all([
        supabase
          .from("funil_etapas")
          .select("*")
          .eq("tenant_id", currentTenant.id)
          .order("order_index", { ascending: true }),
        memberIds.length > 0
          ? supabase.from("profiles").select("id, full_name").in("id", memberIds)
          : Promise.resolve({ data: [], error: null }),
      ]);
      setStages(stagesRes.data || []);
      setProfiles(profilesRes.data || []);
    })();
  }, [currentTenant?.id]);

  // Pre-fetch lead IDs that match selected tags (OR semantics)
  const [tagFilteredIds, setTagFilteredIds] = useState<string[] | null>(null);
  useEffect(() => {
    if (!currentTenant || !filters.tagIds || filters.tagIds.length === 0) {
      setTagFilteredIds(null);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("lead_tag_assignments")
        .select("lead_id")
        .eq("tenant_id", currentTenant.id)
        .in("tag_id", filters.tagIds);
      const ids = Array.from(new Set((data || []).map((r: any) => r.lead_id)));
      setTagFilteredIds(ids);
    })();
  }, [currentTenant?.id, filters.tagIds?.join(",")]);

  // Build the base query (used by both the paginated load and the export "all" fetch)
  const buildLeadsQuery = (options: { withCount?: boolean } = {}) => {
    let q = supabase
      .from("leads")
      .select("*", options.withCount ? { count: "exact" } : undefined)
      .eq("tenant_id", currentTenant!.id)
      .order("created_at", { ascending: false });

    if (role === "corretor" && user?.id) {
      q = q.eq("assigned_to", user.id);
    }

    if (filters.stage !== "all") q = q.eq("stage", filters.stage);
    if (filters.status !== "all") q = q.eq("status", filters.status);
    if (filters.source !== "all") q = q.eq("source", filters.source);
    if (filters.assignedTo !== "all") q = q.eq("assigned_to", filters.assignedTo);
    if (filters.propertyType !== "all") q = q.eq("property_type", filters.propertyType);
    if (filters.priceRange !== "all") q = q.eq("price_range", filters.priceRange);

    if (tagFilteredIds !== null) {
      if (tagFilteredIds.length === 0) {
        // No match — force empty result
        q = q.eq("id", "00000000-0000-0000-0000-000000000000");
      } else {
        q = q.in("id", tagFilteredIds);
      }
    }

    if (filters.dateFrom) q = q.gte("created_at", filters.dateFrom.toISOString());
    if (filters.dateTo) {
      const end = new Date(filters.dateTo);
      end.setHours(23, 59, 59, 999);
      q = q.lte("created_at", end.toISOString());
    }

    if (debouncedSearch) {
      const s = debouncedSearch.replace(/[%,]/g, " ");
      // Search on name OR email OR phone
      q = q.or(`name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`);
    }

    return q;
  };

  // Load current page
  useEffect(() => {
    if (!currentTenant || role === undefined) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const from = (page - 1) * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;
        const { data, count, error } = await buildLeadsQuery({ withCount: true }).range(
          from,
          to
        );
        if (error) throw error;
        if (cancelled) return;
        setLeads((data as Lead[]) || []);
        setTotal(count ?? 0);
      } catch (err) {
        console.error("Error loading leads:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    currentTenant?.id,
    role,
    user?.id,
    page,
    debouncedSearch,
    filters,
    tagFilteredIds,
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  // Lazy-load full result set only when the user clicks export
  const loadAllForExport = async (): Promise<Lead[]> => {
    return await fetchAllRows<Lead>(() => buildLeadsQuery());
  };

  const getStageInfo = (stageSlug: string) => {
    const stage = stages.find((s) => s.slug === stageSlug || s.name.toLowerCase() === stageSlug);
    return stage ? { name: stage.name, color: stage.color } : { name: stageSlug, color: "#6b7280" };
  };

  const getStatusBadge = (status: string) => {
    if (status === "won") {
      return (
        <Badge className="bg-green-500 text-white">
          <Trophy className="h-3 w-3 mr-1" />
          Ganho
        </Badge>
      );
    }
    if (status === "lost") {
      return (
        <Badge className="bg-red-500 text-white">
          <XCircle className="h-3 w-3 mr-1" />
          Perdido
        </Badge>
      );
    }
    return null;
  };

  const hasActiveFilters = useMemo(
    () =>
      debouncedSearch.length > 0 ||
      Object.entries(filters).some(([k, v]) => {
        if (k === "dateFrom" || k === "dateTo") return v !== undefined;
        return v !== "all";
      }),
    [debouncedSearch, filters]
  );

  // Selection helpers
  const pageIds = useMemo(() => leads.map((l) => l.id), [leads]);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => selectedIds.has(id)) && !allPageSelected;

  const togglePageSelection = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) pageIds.forEach((id) => next.add(id));
      else pageIds.forEach((id) => next.delete(id));
      return next;
    });
  };

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const selectAllResults = async () => {
    try {
      const allRows = await fetchAllRows<{ id: string }>(() =>
        buildLeadsQuery().select("id")
      );
      setSelectedIds(new Set(allRows.map((r) => r.id)));
      toast.success(`${allRows.length.toLocaleString("pt-BR")} contatos selecionados`);
    } catch (e) {
      console.error(e);
      toast.error("Erro ao selecionar todos os contatos");
    }
  };

  const handleBulkTransfer = async () => {
    if (selectedIds.size === 0) return;
    setTransferring(true);
    try {
      const ids = Array.from(selectedIds);
      const newAssignee = transferTargetId === "__roleta__" ? null : transferTargetId;
      const BATCH = 500;
      let transferred = 0;
      for (let i = 0; i < ids.length; i += BATCH) {
        const batch = ids.slice(i, i + BATCH);
        const { error } = await supabase
          .from("leads")
          .update({ assigned_to: newAssignee, updated_at: new Date().toISOString() })
          .in("id", batch);
        if (error) throw error;
        transferred += batch.length;
      }
      const destName = newAssignee
        ? profiles.find((p) => p.id === newAssignee)?.full_name ?? "corretor"
        : "roleta (sem corretor)";
      toast.success(`${transferred.toLocaleString("pt-BR")} lead${transferred > 1 ? "s" : ""} transferido${transferred > 1 ? "s" : ""} para ${destName}`);
      setSelectedIds(new Set());
      setTransferDialogOpen(false);
      setTransferTargetId("__roleta__");
      // Reload
      const from = (page - 1) * PAGE_SIZE;
      const { data, count } = await buildLeadsQuery({ withCount: true }).range(from, from + PAGE_SIZE - 1);
      setLeads((data as Lead[]) || []);
      setTotal(count ?? 0);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Erro ao transferir leads");
    } finally {
      setTransferring(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setDeletingBulk(true);
    try {
      const ids = Array.from(selectedIds);
      const BATCH = 500;
      let deleted = 0;
      for (let i = 0; i < ids.length; i += BATCH) {
        const batch = ids.slice(i, i + BATCH);
        const { error } = await supabase.from("leads").delete().in("id", batch);
        if (error) throw error;
        deleted += batch.length;
      }
      toast.success(`${deleted.toLocaleString("pt-BR")} contatos apagados`);
      setSelectedIds(new Set());
      setConfirmDeleteOpen(false);
      setPage(1);
      // trigger reload by toggling page state (page already 1, so just refresh)
      const from = 0;
      const to = PAGE_SIZE - 1;
      const { data, count } = await buildLeadsQuery({ withCount: true }).range(from, to);
      setLeads((data as Lead[]) || []);
      setTotal(count ?? 0);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Erro ao apagar contatos");
    } finally {
      setDeletingBulk(false);
    }
  };


  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Contatos</h1>
          <p className="text-muted-foreground">
            Gerencie todos os seus contatos imobiliários
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LeadImport onImportComplete={() => setPage(1)} />
          <LeadImportHistory onChanged={() => setPage(1)} />
          <LeadExport leadsLoader={loadAllForExport} profiles={profiles} />
          <Button onClick={() => setShowNewLeadDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Lead
          </Button>
        </div>
      </div>

      <LeadFormDialog
        open={showNewLeadDialog}
        onOpenChange={setShowNewLeadDialog}
        onSuccess={() => setPage(1)}
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, telefone ou email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <LeadFilters
              filters={filters}
              onFiltersChange={setFilters}
              stages={stages}
              profiles={profiles}
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading && leads.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loading text="Carregando leads..." />
            </div>
          ) : total === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">
                {hasActiveFilters
                  ? "Nenhum lead encontrado com os filtros aplicados"
                  : "Nenhum lead cadastrado ainda"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {canBulkDelete && selectedIds.size > 0 && (
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3 p-3 rounded-lg border bg-muted/40">
                  <p className="text-sm">
                    <strong>{selectedIds.size.toLocaleString("pt-BR")}</strong> selecionado
                    {selectedIds.size > 1 ? "s" : ""}
                    {selectedIds.size < total && (
                      <Button
                        variant="link"
                        size="sm"
                        className="px-2"
                        onClick={selectAllResults}
                      >
                        Selecionar todos os {total.toLocaleString("pt-BR")} resultados
                      </Button>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
                      Limpar seleção
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTransferTargetId("__roleta__");
                        setTransferDialogOpen(true);
                      }}
                    >
                      <ArrowRightLeft className="h-4 w-4 mr-2" />
                      Transferir para corretor
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setConfirmDeleteOpen(true)}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Apagar selecionados
                    </Button>
                  </div>
                </div>
              )}

              <Table>
                <TableHeader>
                  <TableRow>
                    {canBulkDelete && (
                      <TableHead className="w-10">
                        <Checkbox
                          checked={allPageSelected ? true : somePageSelected ? "indeterminate" : false}
                          onCheckedChange={(v) => togglePageSelection(!!v)}
                          aria-label="Selecionar página"
                        />
                      </TableHead>
                    )}
                    <TableHead>Nome</TableHead>
                    <TableHead>Contato</TableHead>
                    <TableHead>Etapa</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Origem</TableHead>
                    <TableHead>Criado em</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leads.map((lead) => {
                    const stageInfo = getStageInfo(lead.stage);
                    const isSelected = selectedIds.has(lead.id);
                    return (
                      <TableRow
                        key={lead.id}
                        className="cursor-pointer hover:bg-muted/50"
                        data-state={isSelected ? "selected" : undefined}
                        onClick={() => navigate(`/leads/${lead.id}`)}
                      >
                        {canBulkDelete && (
                          <TableCell
                            className="w-10"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={(v) => toggleRow(lead.id, !!v)}
                              aria-label={`Selecionar ${lead.name}`}
                            />
                          </TableCell>
                        )}
                        <TableCell className="font-medium">{lead.name}</TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2 text-sm">
                              <Phone className="h-3 w-3 text-muted-foreground" />
                              {lead.phone}
                            </div>
                            {lead.email && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Mail className="h-3 w-3" />
                                {lead.email}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            style={{ backgroundColor: stageInfo.color }}
                            className="text-white"
                          >
                            {stageInfo.name}
                          </Badge>
                        </TableCell>
                        <TableCell>{getStatusBadge(lead.status)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{lead.source}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {format(new Date(lead.created_at), "dd/MM/yyyy", {
                            locale: ptBR,
                          })}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>


              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
                <p className="text-sm text-muted-foreground">
                  Mostrando {(currentPage - 1) * PAGE_SIZE + 1}-
                  {Math.min(currentPage * PAGE_SIZE, total)} de {total.toLocaleString("pt-BR")} leads
                  {loading && " (atualizando...)"}
                </p>
                {totalPages > 1 && (
                  <Pagination className="mx-0 w-auto justify-end">
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            setPage((p) => Math.max(1, p - 1));
                          }}
                          className={currentPage === 1 ? "pointer-events-none opacity-50" : ""}
                        />
                      </PaginationItem>
                      <PaginationItem>
                        <PaginationLink href="#" isActive>
                          {currentPage} / {totalPages}
                        </PaginationLink>
                      </PaginationItem>
                      <PaginationItem>
                        <PaginationNext
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            setPage((p) => Math.min(totalPages, p + 1));
                          }}
                          className={
                            currentPage === totalPages ? "pointer-events-none opacity-50" : ""
                          }
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog de transferência em massa */}
      <Dialog open={transferDialogOpen} onOpenChange={setTransferDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowRightLeft className="h-5 w-5" />
              Transferir leads selecionados
            </DialogTitle>
            <DialogDescription>
              <strong>{selectedIds.size.toLocaleString("pt-BR")}</strong> lead{selectedIds.size > 1 ? "s" : ""} será{selectedIds.size > 1 ? "ão" : ""} atribuído{selectedIds.size > 1 ? "s" : ""} ao corretor escolhido.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="transfer-target">Corretor destino</Label>
              <Select value={transferTargetId} onValueChange={setTransferTargetId}>
                <SelectTrigger id="transfer-target">
                  <SelectValue placeholder="Selecione um corretor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__roleta__">
                    <span className="flex items-center gap-2">
                      <UserRoundX className="h-4 w-4 text-muted-foreground" />
                      Devolver para a roleta (sem corretor)
                    </span>
                  </SelectItem>
                  {profiles.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Escolha "Devolver para a roleta" para deixar os leads sem corretor atribuído, prontos para redistribuição.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTransferDialogOpen(false)} disabled={transferring}>
              Cancelar
            </Button>
            <Button onClick={handleBulkTransfer} disabled={transferring}>
              {transferring ? "Transferindo..." : "Confirmar transferência"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar contatos selecionados?</AlertDialogTitle>
            <AlertDialogDescription>
              Você está prestes a apagar <strong>{selectedIds.size.toLocaleString("pt-BR")}</strong>{" "}
              contato{selectedIds.size > 1 ? "s" : ""}. Esta ação não pode ser desfeita e todos os dados
              vinculados (conversas, atividades, formulários) também serão removidos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingBulk}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleBulkDelete();
              }}
              disabled={deletingBulk}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingBulk ? "Apagando..." : "Apagar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

