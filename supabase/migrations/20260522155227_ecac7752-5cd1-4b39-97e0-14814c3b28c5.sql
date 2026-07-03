
-- 1) Remove a versão antiga (8 parâmetros) que está causando ambiguidade no Painel
DROP FUNCTION IF EXISTS public.get_dashboard_stats(
  uuid, uuid, text, text, text, timestamptz, timestamptz, boolean
);

-- 2) Estende get_stage_distribution para aceitar property_type
CREATE OR REPLACE FUNCTION public.get_stage_distribution(
  p_tenant_id uuid,
  p_corretor_id uuid DEFAULT NULL,
  p_source text DEFAULT NULL,
  p_status text DEFAULT 'active',
  p_start_date timestamptz DEFAULT NULL,
  p_end_date timestamptz DEFAULT NULL,
  p_include_unassigned boolean DEFAULT false,
  p_property_type text DEFAULT NULL
)
RETURNS TABLE(stage text, total bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT l.stage, COUNT(*)::bigint AS total
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND (p_status IS NULL OR l.status = p_status)
    AND (p_source IS NULL OR l.source = p_source)
    AND (p_property_type IS NULL OR l.property_type = p_property_type)
    AND (
      p_corretor_id IS NULL
      OR l.assigned_to = p_corretor_id
      OR (p_include_unassigned AND l.assigned_to IS NULL)
    )
    AND (p_start_date IS NULL OR l.created_at >= p_start_date)
    AND (p_end_date IS NULL OR l.created_at <= p_end_date)
  GROUP BY l.stage;
END;
$$;
