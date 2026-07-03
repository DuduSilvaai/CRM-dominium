import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface StageTagRule {
  id: string;
  tenant_id: string;
  pipeline_id: string;
  stage_id: string;
  tag_id: string;
  action: "add" | "remove";
  created_at: string;
}

export function useStageTagRules(stageId: string | undefined, tenantId: string | undefined) {
  const [rules, setRules] = useState<StageTagRule[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!stageId || !tenantId) {
      setRules([]);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await (supabase as any)
        .from("stage_tag_rules")
        .select("*")
        .eq("stage_id", stageId)
        .eq("tenant_id", tenantId);
      if (error) throw error;
      setRules((data as StageTagRule[]) || []);
    } finally {
      setLoading(false);
    }
  }, [stageId, tenantId]);

  useEffect(() => {
    load();
  }, [load]);

  const addRule = async (params: {
    pipeline_id: string;
    tag_id: string;
    action: "add" | "remove";
  }) => {
    if (!stageId || !tenantId) return;
    const { error } = await (supabase as any).from("stage_tag_rules").insert({
      tenant_id: tenantId,
      pipeline_id: params.pipeline_id,
      stage_id: stageId,
      tag_id: params.tag_id,
      action: params.action,
    });
    if (error) throw error;
    await load();
  };

  const removeRule = async (ruleId: string) => {
    const { error } = await (supabase as any)
      .from("stage_tag_rules")
      .delete()
      .eq("id", ruleId);
    if (error) throw error;
    await load();
  };

  return { rules, loading, reload: load, addRule, removeRule };
}
