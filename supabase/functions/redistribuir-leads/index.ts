// Edge Function: redistribuir-leads
// Roda diariamente para identificar leads parados e enfileirá-los na redistribution_queue.
// A atribuição efetiva ocorre na function `processar-fila-redistribuicao` respeitando cadência.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const specificTenantId: string | undefined = body.tenant_id;
    const specificRuleId: string | undefined = body.rule_id;

    let tenantsQuery = supabase.from("tenants").select("id, name").eq("is_active", true);
    if (specificTenantId) tenantsQuery = tenantsQuery.eq("id", specificTenantId);
    const { data: tenants, error: tenantsError } = await tenantsQuery;
    if (tenantsError) throw tenantsError;

    const results: any[] = [];
    for (const t of tenants ?? []) {
      const { data, error } = await supabase.rpc("run_redistribution", {
        p_tenant_id: t.id,
        p_rule_id: specificRuleId ?? null,
      });
      const totalEnqueued = (data ?? []).reduce((sum: number, r: any) => sum + (r.enqueued ?? 0), 0);
      results.push({
        tenant: t.name,
        tenant_id: t.id,
        per_rule: data,
        enqueued: totalEnqueued,
        // back-compat com UI antiga
        result: { redistributed: totalEnqueued },
        error: error?.message,
      });
    }

    return new Response(
      JSON.stringify({ success: true, timestamp: new Date().toISOString(), results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ success: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
