import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface LeadActionType {
  id: string;
  tenant_id: string;
  name: string;
  icon: string;
  color: string;
  order_index: number;
  is_active: boolean;
}

export interface LeadAction {
  id: string;
  tenant_id: string;
  lead_id: string;
  action_type_id: string | null;
  title: string;
  description: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  completed_at: string | null;
  assigned_to: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export function useActionTypes() {
  const { currentTenant } = useTenant();
  return useQuery({
    queryKey: ["lead_action_types", currentTenant?.id],
    enabled: !!currentTenant?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lead_action_types")
        .select("*")
        .eq("tenant_id", currentTenant!.id)
        .eq("is_active", true)
        .order("order_index", { ascending: true });
      if (error) throw error;
      return (data || []) as LeadActionType[];
    },
  });
}

export function useLeadActions(leadId?: string) {
  const { currentTenant } = useTenant();
  return useQuery({
    queryKey: ["lead_actions", "by_lead", leadId, currentTenant?.id],
    enabled: !!leadId && !!currentTenant?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lead_actions")
        .select("*")
        .eq("tenant_id", currentTenant!.id)
        .eq("lead_id", leadId!)
        .order("scheduled_at", { ascending: true });
      if (error) throw error;
      return (data || []) as LeadAction[];
    },
  });
}

export interface CalendarFilters {
  startDate: string;
  endDate: string;
  assignedTo?: string | null;
  typeIds?: string[];
  status?: "pendente" | "concluida" | "cancelada" | "all";
}

export type CalendarAction = LeadAction & { lead: { id: string; name: string; phone: string } | null };

export function useCalendarActions(filters: CalendarFilters) {
  const { currentTenant } = useTenant();
  return useQuery({
    queryKey: ["lead_actions", "calendar", currentTenant?.id, filters],
    enabled: !!currentTenant?.id,
    queryFn: async (): Promise<CalendarAction[]> => {
      let q = supabase
        .from("lead_actions")
        .select("*")
        .eq("tenant_id", currentTenant!.id)
        .gte("scheduled_at", filters.startDate)
        .lte("scheduled_at", filters.endDate)
        .order("scheduled_at", { ascending: true });

      if (filters.assignedTo) q = q.eq("assigned_to", filters.assignedTo);
      if (filters.typeIds && filters.typeIds.length > 0) q = q.in("action_type_id", filters.typeIds);
      if (filters.status && filters.status !== "all") q = q.eq("status", filters.status);

      const { data, error } = await q;
      if (error) throw error;
      const actions = (data || []) as LeadAction[];

      const leadIds = Array.from(new Set(actions.map((a) => a.lead_id)));
      const leadsMap: Record<string, { id: string; name: string; phone: string }> = {};
      if (leadIds.length > 0) {
        const { data: leads } = await supabase
          .from("leads")
          .select("id, name, phone")
          .in("id", leadIds);
        (leads || []).forEach((l: any) => {
          leadsMap[l.id] = l;
        });
      }
      return actions.map((a) => ({ ...a, lead: leadsMap[a.lead_id] || null }));
    },
  });
}

export function useUpsertLeadAction() {
  const qc = useQueryClient();
  const { currentTenant } = useTenant();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (input: Partial<LeadAction> & { lead_id: string; title: string; scheduled_at: string }) => {
      if (!currentTenant) throw new Error("Tenant required");
      const payload = {
        tenant_id: currentTenant.id,
        lead_id: input.lead_id,
        action_type_id: input.action_type_id ?? null,
        title: input.title,
        description: input.description ?? null,
        scheduled_at: input.scheduled_at,
        duration_minutes: input.duration_minutes ?? 30,
        status: input.status ?? "pendente",
        assigned_to: input.assigned_to ?? user?.id ?? null,
        completed_at: input.completed_at ?? null,
      };
      if (input.id) {
        const { error } = await supabase.from("lead_actions").update(payload).eq("id", input.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("lead_actions").insert({ ...payload, created_by: user?.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lead_actions"] });
      toast.success("Ação salva!");
    },
    onError: (err: any) => toast.error(err?.message || "Erro ao salvar ação"),
  });
}

export function useToggleActionStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "pendente" | "concluida" | "cancelada" }) => {
      const { error } = await supabase
        .from("lead_actions")
        .update({
          status,
          completed_at: status === "concluida" ? new Date().toISOString() : null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lead_actions"] });
    },
    onError: (err: any) => toast.error(err?.message || "Erro ao atualizar status"),
  });
}

export function useDeleteLeadAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("lead_actions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lead_actions"] });
      toast.success("Ação excluída");
    },
    onError: (err: any) => toast.error(err?.message || "Erro ao excluir ação"),
  });
}
