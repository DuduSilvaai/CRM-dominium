CREATE OR REPLACE FUNCTION public.get_leads_by_month(
  p_corretor_id uuid DEFAULT NULL,
  p_source text DEFAULT NULL,
  p_months integer DEFAULT 6,
  p_year integer DEFAULT NULL
)
RETURNS TABLE(month text, total bigint, ganhos bigint, perdidos bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT
    to_char(date_trunc('month', l.created_at), 'YYYY-MM') as month,
    COUNT(*)::bigint as total,
    COUNT(*) FILTER (WHERE l.status = 'won')::bigint as ganhos,
    COUNT(*) FILTER (WHERE l.status = 'lost')::bigint as perdidos
  FROM leads l
  WHERE
    (p_corretor_id IS NULL OR l.assigned_to = p_corretor_id)
    AND (p_source IS NULL OR l.source = p_source)
    AND (
      CASE
        WHEN p_year IS NOT NULL THEN 
          EXTRACT(YEAR FROM l.created_at) = p_year
        ELSE 
          l.created_at >= date_trunc('month', now()) - (p_months - 1) * interval '1 month'
      END
    )
  GROUP BY date_trunc('month', l.created_at)
  ORDER BY date_trunc('month', l.created_at) ASC
  LIMIT CASE WHEN p_year IS NOT NULL THEN 12 ELSE p_months END;
END;
$$;