import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface FunnelStage {
  id: string;
  name: string;
  slug: string | null;
  color: string;
  order_index: number;
}

export function useFunnelStages(tenantId?: string) {
  const [stages, setStages] = useState<FunnelStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (tenantId) {
      loadStages();
    } else {
      setStages([]);
      setLoading(false);
    }
  }, [tenantId]);

  const loadStages = async () => {
    try {
      setLoading(true);
      const query = supabase
        .from("funil_etapas")
        .select("*")
        .order("order_index", { ascending: true });

      if (tenantId) {
        query.eq("tenant_id", tenantId);
      }

      const { data, error } = await query;

      if (error) throw error;
      setStages(data || []);
    } catch (err) {
      console.error("Error loading funnel stages:", err);
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  };

  const getStageValue = (stage: FunnelStage) => stage.slug || stage.name;

  return { stages, loading, error, refetch: loadStages, getStageValue };
}
