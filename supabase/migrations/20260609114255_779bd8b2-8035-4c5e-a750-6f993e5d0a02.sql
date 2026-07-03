CREATE OR REPLACE FUNCTION public.bulk_upsert_leads_import(p_tenant_id uuid, p_batch_id uuid, p_rows jsonb)
 RETURNS TABLE(inserted integer, updated integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_inserted integer := 0;
  v_updated integer := 0;
BEGIN
  WITH src AS (
    SELECT
      r.name,
      r.phone,
      NULLIF(r.email, '')         AS email,
      COALESCE(NULLIF(r.source, ''), 'planilha') AS source,
      NULLIF(r.property_type, '') AS property_type,
      NULLIF(r.price_range, '')   AS price_range,
      NULLIF(r.interest, '')      AS interest,
      COALESCE(NULLIF(r.status, ''), 'active') AS status,
      (SELECT p.id FROM public.profiles p WHERE p.id = r.assigned_to) AS assigned_to,
      r.pipeline_id,
      r.stage_id,
      COALESCE(NULLIF(r.stage, ''), 'novo') AS stage
    FROM jsonb_to_recordset(p_rows) AS r(
      name           text,
      phone          text,
      email          text,
      source         text,
      property_type  text,
      price_range    text,
      interest       text,
      status         text,
      assigned_to    uuid,
      pipeline_id    uuid,
      stage_id       uuid,
      stage          text
    )
    WHERE r.name IS NOT NULL AND r.phone IS NOT NULL
  ),
  ups AS (
    INSERT INTO public.leads (
      name, phone, email, source, property_type, price_range, interest,
      status, stage, stage_id, pipeline_id, assigned_to, tenant_id, import_batch_id
    )
    SELECT
      s.name, s.phone, s.email, s.source, s.property_type, s.price_range, s.interest,
      s.status, s.stage, s.stage_id, s.pipeline_id, s.assigned_to, p_tenant_id, p_batch_id
    FROM src s
    ON CONFLICT (tenant_id, phone_normalized) DO UPDATE
      SET
        name          = EXCLUDED.name,
        email         = COALESCE(EXCLUDED.email, public.leads.email),
        source        = EXCLUDED.source,
        property_type = COALESCE(EXCLUDED.property_type, public.leads.property_type),
        price_range   = COALESCE(EXCLUDED.price_range, public.leads.price_range),
        interest      = COALESCE(EXCLUDED.interest, public.leads.interest),
        status        = EXCLUDED.status,
        assigned_to   = COALESCE(EXCLUDED.assigned_to, public.leads.assigned_to),
        pipeline_id   = COALESCE(EXCLUDED.pipeline_id, public.leads.pipeline_id),
        stage_id      = COALESCE(EXCLUDED.stage_id, public.leads.stage_id),
        stage         = COALESCE(EXCLUDED.stage, public.leads.stage)
    RETURNING (xmax = 0) AS was_insert
  )
  SELECT
    COUNT(*) FILTER (WHERE was_insert)::int,
    COUNT(*) FILTER (WHERE NOT was_insert)::int
  INTO v_inserted, v_updated
  FROM ups;

  RETURN QUERY SELECT v_inserted, v_updated;
END;
$function$;