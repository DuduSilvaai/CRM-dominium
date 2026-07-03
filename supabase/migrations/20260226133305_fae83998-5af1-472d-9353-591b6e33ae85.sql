
-- =============================================
-- Fix RLS: empreendimentos
-- =============================================
DROP POLICY IF EXISTS "Public can view empreendimentos" ON public.empreendimentos;

-- Authenticated users: only see their tenant's data
CREATE POLICY "Tenant members can view empreendimentos"
  ON public.empreendimentos
  FOR SELECT
  TO authenticated
  USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

-- Anonymous users: can view all (public property pages)
CREATE POLICY "Anon can view empreendimentos"
  ON public.empreendimentos
  FOR SELECT
  TO anon
  USING (true);

-- =============================================
-- Fix RLS: construtoras
-- =============================================
DROP POLICY IF EXISTS "Public can view construtoras" ON public.construtoras;

CREATE POLICY "Tenant members can view construtoras"
  ON public.construtoras
  FOR SELECT
  TO authenticated
  USING (tenant_id = ANY(get_user_tenant_ids(auth.uid())));

-- =============================================
-- Fix RLS: profiles - replace "Public can view agent profiles"
-- =============================================
DROP POLICY IF EXISTS "Public can view agent profiles" ON public.profiles;

-- Members of the same tenant can see each other's profiles
CREATE POLICY "Tenant members can view colleague profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT tm.user_id FROM public.tenant_members tm
      WHERE tm.tenant_id = ANY(get_user_tenant_ids(auth.uid()))
        AND tm.is_active = true
    )
  );

-- Anon can view profiles (needed for public property pages showing agent info)
CREATE POLICY "Anon can view profiles"
  ON public.profiles
  FOR SELECT
  TO anon
  USING (true);

-- =============================================
-- Fix get_leads_by_month: add p_tenant_id filter
-- =============================================

-- Drop both overloads and recreate with tenant filter
DROP FUNCTION IF EXISTS public.get_leads_by_month(uuid, text, integer);
DROP FUNCTION IF EXISTS public.get_leads_by_month(uuid, text, integer, integer);

CREATE OR REPLACE FUNCTION public.get_leads_by_month(
  p_corretor_id uuid DEFAULT NULL,
  p_source text DEFAULT NULL,
  p_months integer DEFAULT 6,
  p_year integer DEFAULT NULL,
  p_tenant_id uuid DEFAULT NULL
)
RETURNS TABLE(month text, total bigint, ganhos bigint, perdidos bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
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
    AND (p_tenant_id IS NULL OR l.tenant_id = p_tenant_id)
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
