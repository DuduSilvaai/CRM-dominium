-- Função para agregar leads por mês diretamente no banco
-- Evita o limite de 1000 registros do Supabase
CREATE OR REPLACE FUNCTION get_leads_by_month(
  p_corretor_id UUID DEFAULT NULL,
  p_source TEXT DEFAULT NULL,
  p_months INT DEFAULT 6
)
RETURNS TABLE (
  month TEXT,
  total BIGINT,
  ganhos BIGINT,
  perdidos BIGINT
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') as month,
    COUNT(*)::BIGINT as total,
    COUNT(*) FILTER (WHERE status = 'won')::BIGINT as ganhos,
    COUNT(*) FILTER (WHERE status = 'lost')::BIGINT as perdidos
  FROM leads
  WHERE 
    (p_corretor_id IS NULL OR assigned_to = p_corretor_id)
    AND (p_source IS NULL OR source = p_source)
  GROUP BY DATE_TRUNC('month', created_at)
  ORDER BY month DESC
  LIMIT p_months;
$$;