
REVOKE EXECUTE ON FUNCTION public.get_dashboard_stats(uuid, uuid, text, text, text, timestamptz, timestamptz, boolean) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_stage_distribution(uuid, uuid, text, text, timestamptz, timestamptz, boolean) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_vgv_ranking(uuid, timestamptz, timestamptz, uuid, boolean) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_vgv_leads(uuid, uuid, timestamptz, timestamptz, int) FROM anon, public;

GRANT EXECUTE ON FUNCTION public.get_dashboard_stats(uuid, uuid, text, text, text, timestamptz, timestamptz, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_stage_distribution(uuid, uuid, text, text, timestamptz, timestamptz, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_vgv_ranking(uuid, timestamptz, timestamptz, uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_vgv_leads(uuid, uuid, timestamptz, timestamptz, int) TO authenticated;
