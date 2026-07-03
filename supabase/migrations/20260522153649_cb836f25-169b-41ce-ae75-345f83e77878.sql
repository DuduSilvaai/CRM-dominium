
-- 1. Performance indexes on leads
CREATE INDEX IF NOT EXISTS idx_leads_tenant_created ON public.leads (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_status ON public.leads (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_stage ON public.leads (tenant_id, stage);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_assigned ON public.leads (tenant_id, assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_source ON public.leads (tenant_id, source);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_status_stage ON public.leads (tenant_id, status, stage);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_closed_at ON public.leads (tenant_id, closed_at) WHERE status = 'won';
CREATE INDEX IF NOT EXISTS idx_leads_phone_normalized ON public.leads (tenant_id, phone_normalized);

-- 2. Aggregated dashboard stats RPC
CREATE OR REPLACE FUNCTION public.get_dashboard_stats(
  p_tenant_id uuid,
  p_corretor_id uuid DEFAULT NULL,
  p_source text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_stage text DEFAULT NULL,
  p_start_date timestamptz DEFAULT NULL,
  p_end_date timestamptz DEFAULT NULL,
  p_include_unassigned boolean DEFAULT false
)
RETURNS TABLE(
  new_leads bigint,
  active_leads bigint,
  won_leads bigint,
  lost_leads bigint,
  total_vgv numeric
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_one_day_ago timestamptz := now() - interval '1 day';
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*) FILTER (
      WHERE l.created_at >= v_one_day_ago
      AND (p_status IS NULL OR l.status = p_status)
    )::bigint AS new_leads,
    COUNT(*) FILTER (WHERE l.status = 'active' AND (p_status IS NULL OR l.status = p_status))::bigint AS active_leads,
    COUNT(*) FILTER (WHERE l.status = 'won' AND (p_status IS NULL OR l.status = p_status))::bigint AS won_leads,
    COUNT(*) FILTER (WHERE l.status = 'lost' AND (p_status IS NULL OR l.status = p_status))::bigint AS lost_leads,
    COALESCE(SUM(l.deal_value) FILTER (
      WHERE l.status = 'won'
      AND l.deal_value IS NOT NULL
      AND (p_start_date IS NULL OR COALESCE(l.closed_at, l.updated_at) >= p_start_date)
      AND (p_end_date IS NULL OR COALESCE(l.closed_at, l.updated_at) <= p_end_date)
    ), 0)::numeric AS total_vgv
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND (p_source IS NULL OR l.source = p_source)
    AND (p_stage IS NULL OR l.stage = p_stage)
    AND (
      p_corretor_id IS NULL
      OR l.assigned_to = p_corretor_id
      OR (p_include_unassigned AND l.assigned_to IS NULL)
    )
    AND (p_start_date IS NULL OR l.created_at >= p_start_date)
    AND (p_end_date IS NULL OR l.created_at <= p_end_date);
END;
$$;

-- 3. Stage distribution (counts per stage)
CREATE OR REPLACE FUNCTION public.get_stage_distribution(
  p_tenant_id uuid,
  p_corretor_id uuid DEFAULT NULL,
  p_source text DEFAULT NULL,
  p_status text DEFAULT 'active',
  p_start_date timestamptz DEFAULT NULL,
  p_end_date timestamptz DEFAULT NULL,
  p_include_unassigned boolean DEFAULT false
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

-- 4. VGV ranking per realtor (aggregated, no row download)
CREATE OR REPLACE FUNCTION public.get_vgv_ranking(
  p_tenant_id uuid,
  p_start_date timestamptz DEFAULT NULL,
  p_end_date timestamptz DEFAULT NULL,
  p_corretor_id uuid DEFAULT NULL,
  p_include_unassigned boolean DEFAULT false
)
RETURNS TABLE(
  assigned_to uuid,
  total_vgv numeric,
  won_count bigint
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT l.assigned_to, COALESCE(SUM(l.deal_value), 0)::numeric AS total_vgv, COUNT(*)::bigint AS won_count
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND l.status = 'won'
    AND l.deal_value IS NOT NULL
    AND (p_start_date IS NULL OR COALESCE(l.closed_at, l.updated_at) >= p_start_date)
    AND (p_end_date IS NULL OR COALESCE(l.closed_at, l.updated_at) <= p_end_date)
    AND (
      p_corretor_id IS NULL
      OR l.assigned_to = p_corretor_id
      OR (p_include_unassigned AND l.assigned_to IS NULL)
    )
  GROUP BY l.assigned_to;
END;
$$;

-- 5. VGV detail leads for a specific realtor (or unassigned when p_assigned_to IS NULL)
CREATE OR REPLACE FUNCTION public.get_vgv_leads(
  p_tenant_id uuid,
  p_assigned_to uuid DEFAULT NULL,
  p_start_date timestamptz DEFAULT NULL,
  p_end_date timestamptz DEFAULT NULL,
  p_limit int DEFAULT 200
)
RETURNS TABLE(
  id uuid,
  name text,
  deal_value numeric,
  closed_at timestamptz
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT l.id, l.name, l.deal_value, COALESCE(l.closed_at, l.updated_at) AS closed_at
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND l.status = 'won'
    AND l.deal_value IS NOT NULL
    AND (
      (p_assigned_to IS NULL AND l.assigned_to IS NULL)
      OR l.assigned_to = p_assigned_to
    )
    AND (p_start_date IS NULL OR COALESCE(l.closed_at, l.updated_at) >= p_start_date)
    AND (p_end_date IS NULL OR COALESCE(l.closed_at, l.updated_at) <= p_end_date)
  ORDER BY COALESCE(l.closed_at, l.updated_at) DESC NULLS LAST
  LIMIT p_limit;
END;
$$;
