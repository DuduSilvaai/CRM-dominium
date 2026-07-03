
CREATE OR REPLACE FUNCTION public.get_legacy_import_groups(p_tenant_id uuid)
RETURNS TABLE(day date, total bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (p_tenant_id = ANY (get_user_tenant_ids(auth.uid()))) AND NOT is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT (l.created_at AT TIME ZONE 'UTC')::date AS day, COUNT(*)::bigint
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND l.import_batch_id IS NULL
    AND l.source = 'planilha'
  GROUP BY (l.created_at AT TIME ZONE 'UTC')::date
  ORDER BY day DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_legacy_import_day(p_tenant_id uuid, p_day date)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count bigint;
BEGIN
  IF NOT is_tenant_admin_or_manager(auth.uid(), p_tenant_id) AND NOT is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  WITH del AS (
    DELETE FROM public.leads
    WHERE tenant_id = p_tenant_id
      AND import_batch_id IS NULL
      AND source = 'planilha'
      AND (created_at AT TIME ZONE 'UTC')::date = p_day
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_count FROM del;
  RETURN v_count;
END;
$$;
