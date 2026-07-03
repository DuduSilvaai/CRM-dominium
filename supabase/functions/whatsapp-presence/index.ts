import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { evolutionSendPresence, zapiSendPresence, onlyDigits, type WaProvider, type WaConfig, type WaPresence } from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await user.auth.getUser();
    if (!u?.user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { conversa_id, presence } = await req.json() as { conversa_id: string; presence: WaPresence };
    if (!conversa_id || !presence) return new Response(JSON.stringify({ error: "conversa_id e presence obrigatórios" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: conversa } = await admin.from("chat_conversas").select("*, whatsapp_conexoes(*)").eq("id", conversa_id).maybeSingle();
    if (!conversa) return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const conn: any = (conversa as any).whatsapp_conexoes;
    if (!conn) return new Response(JSON.stringify({ ok: true, skipped: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const cfg = conn.config as WaConfig;
    const instance = cfg?.instance?.trim() || conn.instance_name;
    const to = (conversa as any).wa_chat_id || onlyDigits((conversa as any).telefone || "");
    let ok = false;
    if ((conn.provider as WaProvider) === "evolution") {
      ok = await evolutionSendPresence(cfg, instance, to, presence);
    } else {
      ok = await zapiSendPresence(cfg, to, presence);
    }
    return new Response(JSON.stringify({ ok }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
