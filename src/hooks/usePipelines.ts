import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Pipeline {
  id: string;
  tenant_id: string;
  name: string;
  sort_order: number;
  is_main: boolean;
  created_at: string;
  updated_at: string;
}

export interface PipelineStage {
  id: string;
  pipeline_id: string;
  tenant_id: string;
  name: string;
  color: string;
  sort_order: number;
  is_won: boolean;
  is_lost: boolean;
  created_at: string;
}

export function usePipelines(tenantId?: string) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["pipelines", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pipelines")
        .select("*")
        .eq("tenant_id", tenantId!)
        .order("is_main", { ascending: false })
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []) as Pipeline[];
    },
  });

  const createPipeline = useMutation({
    mutationFn: async (input: { name: string; is_main?: boolean }) => {
      if (!tenantId) throw new Error("Sem tenant");
      const { data: existing } = await supabase
        .from("pipelines")
        .select("sort_order")
        .eq("tenant_id", tenantId)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();
      const nextOrder = (existing?.sort_order ?? -1) + 1;
      const { data, error } = await supabase
        .from("pipelines")
        .insert({
          tenant_id: tenantId,
          name: input.name,
          sort_order: nextOrder,
          is_main: !!input.is_main,
        })
        .select()
        .single();
      if (error) throw error;
      return data as Pipeline;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipelines", tenantId] }),
  });

  const updatePipeline = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Pipeline> }) => {
      const { error } = await supabase.from("pipelines").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipelines", tenantId] }),
  });

  const setMainPipeline = useMutation({
    mutationFn: async (id: string) => {
      if (!tenantId) throw new Error("Sem tenant");
      await supabase.from("pipelines").update({ is_main: false }).eq("tenant_id", tenantId);
      const { error } = await supabase.from("pipelines").update({ is_main: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipelines", tenantId] }),
  });

  const deletePipeline = useMutation({
    mutationFn: async (id: string) => {
      const { count } = await supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("pipeline_id", id);
      if ((count ?? 0) > 0) throw new Error("Existem leads neste funil. Mova-os antes de excluir.");
      const { error } = await supabase.from("pipelines").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipelines", tenantId] }),
  });

  return { ...query, createPipeline, updatePipeline, setMainPipeline, deletePipeline };
}

export function usePipelineStages(pipelineId?: string) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["pipeline_stages", pipelineId],
    enabled: !!pipelineId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pipeline_stages")
        .select("*")
        .eq("pipeline_id", pipelineId!)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data || []) as PipelineStage[];
    },
  });

  const createStage = useMutation({
    mutationFn: async (input: { name: string; color?: string; tenant_id: string; is_won?: boolean; is_lost?: boolean }) => {
      if (!pipelineId) throw new Error("Sem funil");
      const { data: last } = await supabase
        .from("pipeline_stages")
        .select("sort_order")
        .eq("pipeline_id", pipelineId)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();
      const nextOrder = (last?.sort_order ?? -1) + 1;
      const { data, error } = await supabase
        .from("pipeline_stages")
        .insert({
          pipeline_id: pipelineId,
          tenant_id: input.tenant_id,
          name: input.name,
          color: input.color || "#99ccff",
          sort_order: nextOrder,
          is_won: !!input.is_won,
          is_lost: !!input.is_lost,
        })
        .select()
        .single();
      if (error) throw error;
      return data as PipelineStage;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipeline_stages", pipelineId] }),
  });

  const updateStage = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<PipelineStage> }) => {
      const { error } = await supabase.from("pipeline_stages").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipeline_stages", pipelineId] }),
  });

  const reorderStages = useMutation({
    mutationFn: async (ordered: { id: string; sort_order: number }[]) => {
      await Promise.all(
        ordered.map((s) =>
          supabase.from("pipeline_stages").update({ sort_order: s.sort_order }).eq("id", s.id)
        )
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipeline_stages", pipelineId] }),
  });

  const deleteStage = useMutation({
    mutationFn: async (id: string) => {
      const { count } = await supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("stage_id", id);
      if ((count ?? 0) > 0) throw new Error("Existem leads nesta etapa. Mova-os antes de excluir.");
      const { error } = await supabase.from("pipeline_stages").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipeline_stages", pipelineId] }),
  });

  return { ...query, createStage, updateStage, reorderStages, deleteStage };
}
