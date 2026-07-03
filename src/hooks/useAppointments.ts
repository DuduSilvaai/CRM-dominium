import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AppointmentStatus = "scheduled" | "confirmed" | "done" | "cancelled";

export interface LeadAppointment {
  id: string;
  tenant_id: string;
  lead_id: string;
  scheduled_at: string;
  title: string;
  location: string | null;
  notes: string | null;
  status: AppointmentStatus;
  reminder_24h_sent: boolean;
  reminder_2h_sent: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export function useLeadAppointments(leadId?: string) {
  const qc = useQueryClient();
  const key = ["lead_appointments", leadId];

  const query = useQuery({
    queryKey: key,
    enabled: !!leadId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lead_appointments")
        .select("*")
        .eq("lead_id", leadId!)
        .order("scheduled_at", { ascending: true });
      if (error) throw error;
      return (data || []) as LeadAppointment[];
    },
  });

  const create = useMutation({
    mutationFn: async (input: Omit<LeadAppointment, "id" | "created_at" | "updated_at" | "reminder_24h_sent" | "reminder_2h_sent" | "status" | "created_by"> & { status?: AppointmentStatus }) => {
      const { data: { user } } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("lead_appointments")
        .insert({ ...input, status: input.status || "scheduled", created_by: user?.id })
        .select()
        .single();
      if (error) throw error;
      // Fire-and-forget webhook event via outbox
      try {
        const { data: lead } = await supabase
          .from("leads")
          .select("id, name, phone, assigned_to")
          .eq("id", input.lead_id)
          .maybeSingle();
        await supabase.from("webhook_outbox").insert({
          tenant_id: input.tenant_id,
          event: "appointment.created",
          payload: {
            tenant_id: input.tenant_id,
            appointment_id: data.id,
            lead_id: input.lead_id,
            lead_name: lead?.name,
            lead_phone: lead?.phone,
            assigned_to: lead?.assigned_to,
            title: data.title,
            scheduled_at: data.scheduled_at,
            location: data.location,
            created_by: user?.id,
          },
        });
      } catch (e) {
        console.warn("[appointment] failed to enqueue webhook", e);
      }
      return data as LeadAppointment;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<LeadAppointment> }) => {
      const { error } = await supabase.from("lead_appointments").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("lead_appointments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  return { ...query, create, update, remove };
}

export function useTenantAppointments(tenantId?: string, range?: { from: string; to: string }) {
  return useQuery({
    queryKey: ["tenant_appointments", tenantId, range?.from, range?.to],
    enabled: !!tenantId,
    queryFn: async () => {
      let q = supabase
        .from("lead_appointments")
        .select("*, leads:lead_id(id, name, phone)")
        .eq("tenant_id", tenantId!)
        .order("scheduled_at", { ascending: true });
      if (range) q = q.gte("scheduled_at", range.from).lte("scheduled_at", range.to);
      const { data, error } = await q;
      if (error) throw error;
      return data as any[];
    },
  });
}
