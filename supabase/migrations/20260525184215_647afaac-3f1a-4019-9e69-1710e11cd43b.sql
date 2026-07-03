
-- 1. Cancel stuck batch
UPDATE public.lead_import_batches
SET status = 'cancelled', cancel_requested = true
WHERE id = '06193cca-4188-4b3a-b215-384ecf135cd2';

-- 2. Add updated_count column
ALTER TABLE public.lead_import_batches
  ADD COLUMN IF NOT EXISTS updated_count integer NOT NULL DEFAULT 0;

-- 3. Drop redundant indexes
DROP INDEX IF EXISTS public.idx_leads_tenant_phone;
DROP INDEX IF EXISTS public.idx_leads_phone_normalized;
DROP INDEX IF EXISTS public.idx_leads_tenant_created;
DROP INDEX IF EXISTS public.idx_leads_tenant_assigned;
DROP INDEX IF EXISTS public.idx_leads_tenant_id;

-- 4. Bulk upsert RPC
CREATE OR REPLACE FUNCTION public.bulk_upsert_leads_import(
  p_tenant_id uuid,
  p_batch_id uuid,
  p_rows jsonb
)
RETURNS TABLE(inserted integer, updated integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_inserted integer := 0;
  v_updated integer := 0;
BEGIN
  -- Authorization: tenant member or platform admin
  IF NOT (
    public.user_belongs_to_tenant(auth.uid(), p_tenant_id)
    OR public.is_platform_admin(auth.uid())
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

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
      -- Validate FK: only keep assigned_to if it exists in profiles
      (SELECT p.id FROM public.profiles p WHERE p.id = r.assigned_to) AS assigned_to
    FROM jsonb_to_recordset(p_rows) AS r(
      name           text,
      phone          text,
      email          text,
      source         text,
      property_type  text,
      price_range    text,
      interest       text,
      status         text,
      assigned_to    uuid
    )
    WHERE r.name IS NOT NULL AND r.phone IS NOT NULL
  ),
  ups AS (
    INSERT INTO public.leads (
      name, phone, email, source, property_type, price_range, interest,
      status, stage, assigned_to, tenant_id, import_batch_id
    )
    SELECT
      s.name, s.phone, s.email, s.source, s.property_type, s.price_range, s.interest,
      s.status, 'novo', s.assigned_to, p_tenant_id, p_batch_id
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
        assigned_to   = COALESCE(EXCLUDED.assigned_to, public.leads.assigned_to)
    RETURNING (xmax = 0) AS was_insert
  )
  SELECT
    COUNT(*) FILTER (WHERE was_insert)::int,
    COUNT(*) FILTER (WHERE NOT was_insert)::int
  INTO v_inserted, v_updated
  FROM ups;

  RETURN QUERY SELECT v_inserted, v_updated;
END;
$$;

GRANT EXECUTE ON FUNCTION public.bulk_upsert_leads_import(uuid, uuid, jsonb) TO authenticated, service_role;
