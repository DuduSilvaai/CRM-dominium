import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { evolutionMarkRead, zapiMarkRead, type WaProvider, type WaConfig } from "../_shared/whatsapp.ts";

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

    const { conversa_id } = await req.json();
    if (!conversa_id) return new Response(JSON.stringify({ error: "conversa_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: conversa } = await admin.from("chat_conversas").select("*, whatsapp_conexoes(*)").eq("id", conversa_id).maybeSingle();
    if (!conversa) return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const conn: any = (conversa as any).whatsapp_conexoes;
    if (!conn) return new Response(JSON.stringify({ ok: true, skipped: "no connection" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: msgs } = await admin.from("chat_mensagens")
      .select("id, wa_message_id")
      .eq("conversa_id", conversa_id)
      .eq("direcao", "in")
      .eq("lido_no_provider", false)
      .not("wa_message_id", "is", null)
      .order("criado_em", { ascending: false })
      .limit(30);

    const ids = (msgs || []).filter((m: any) => m.wa_message_id);
    if (ids.length) {
      const cfg = conn.config as WaConfig;
      const instance = cfg?.instance?.trim() || conn.instance_name;
      let ok = false;
      if ((conn.provider as WaProvider) === "evolution") {
        ok = await evolutionMarkRead(cfg, instance, ids.map((m: any) => ({ remoteJid: (conversa as any).wa_chat_id, id: m.wa_message_id, fromMe: false })));
      } else {
        // Z-API: one call per message
        const results = await Promise.all(ids.map((m: any) => zapiMarkRead(cfg, (conversa as any).telefone || (conversa as any).wa_chat_id, m.wa_message_id)));
        ok = results.some(Boolean);
      }
      if (ok) {
        await admin.from("chat_mensagens").update({ lido_no_provider: true }).in("id", ids.map((m: any) => m.id));
      }
    }

    await admin.from("chat_conversas").update({ nao_lidas: 0 }).eq("id", conversa_id);
    return new Response(JSON.stringify({ ok: true, marked: ids.length }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
