
DROP VIEW IF EXISTS public.public_agent_profiles;

CREATE OR REPLACE FUNCTION public.get_public_agent_info(_agent_id uuid)
RETURNS TABLE(id uuid, full_name text, avatar_url text, phone text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.full_name, p.avatar_url, p.phone
  FROM public.profiles p
  WHERE p.id = _agent_id
    AND EXISTS (
      SELECT 1 FROM public.empreendimentos e
      WHERE e.responsible_agent = p.id
        AND e.status = 'disponivel'
    )
$$;

REVOKE ALL ON FUNCTION public.get_public_agent_info(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_agent_info(uuid) TO anon, authenticated;
