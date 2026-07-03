import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface LeadTag {
  id: string;
  tenant_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface LeadTagAssignment {
  lead_id: string;
  tag_id: string;
}

/**
 * Loads the tag catalog for the current tenant.
 */
export function useTenantTags(tenantId: string | undefined) {
  const [tags, setTags] = useState<LeadTag[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("lead_tags")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("name", { ascending: true });
      if (error) throw error;
      setTags((data as LeadTag[]) || []);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    load();
  }, [load]);

  return { tags, loading, reload: load, setTags };
}

/**
 * Loads tag assignments for a set of lead IDs.
 * Returns a map: lead_id -> LeadTag[]
 */
export function useLeadTagAssignments(leadIds: string[], tenantId: string | undefined) {
  const [assignmentsByLead, setAssignmentsByLead] = useState<Record<string, LeadTag[]>>({});
  const [loading, setLoading] = useState(false);

  // Stable key for the lead set
  const key = leadIds.slice().sort().join(",");

  const load = useCallback(async () => {
    if (!tenantId || leadIds.length === 0) {
      setAssignmentsByLead({});
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("lead_tag_assignments")
        .select("lead_id, tag:lead_tags!inner(id, tenant_id, name, color, created_at)")
        .eq("tenant_id", tenantId)
        .in("lead_id", leadIds);
      if (error) throw error;
      const map: Record<string, LeadTag[]> = {};
      ((data as any[]) || []).forEach((row) => {
        const tag = row.tag as LeadTag;
        if (!map[row.lead_id]) map[row.lead_id] = [];
        map[row.lead_id].push(tag);
      });
      setAssignmentsByLead(map);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tenantId]);

  useEffect(() => {
    load();
  }, [load]);

  return { assignmentsByLead, loading, reload: load };
}
