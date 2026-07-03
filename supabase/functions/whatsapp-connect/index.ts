import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { waConnect, evolutionConnectionState, type WaProvider, type WaConfig } from "../_shared/whatsapp.ts";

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

    const { conexao_id } = await req.json();
    if (!conexao_id) return new Response(JSON.stringify({ error: "conexao_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: conn, error } = await admin.from("whatsapp_conexoes").select("*").eq("id", conexao_id).maybeSingle();
    if (error || !conn) return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const configuredInstanceName = (conn.config as WaConfig | null)?.instance?.trim();
    const fallbackInstanceName = conn.instance_name || `dom_${conn.id.replace(/-/g, "").slice(0, 12)}`;
    const instanceName = configuredInstanceName || fallbackInstanceName;

    // If already connected on the provider, short-circuit and report success.
    let result: any = null;
    if ((conn.provider as WaProvider) === "evolution") {
      const info = await evolutionConnectionState(conn.config as WaConfig, instanceName);
      if (info.state === "open") {
        result = { status: "connected", instance_name: instanceName, phone_number: info.phone };
      }
    }
    if (!result) {
      result = await waConnect(conn.provider as WaProvider, conn.config as WaConfig, instanceName);
    }
    const resolvedInstanceName = result.instance_name || instanceName;

    await admin.from("whatsapp_conexoes").update({
      status: result.status === "error" ? "error" : result.status,
      qr_code: result.qr_code || null,
      phone_number: result.phone_number || conn.phone_number,
      instance_name: resolvedInstanceName,
      last_seen_at: new Date().toISOString(),
    }).eq("id", conexao_id);

    // Configure webhook on provider so incoming messages reach us
    if (result.status !== "error") {
      const webhookUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/whatsapp-webhook/${conexao_id}`;
      try {
        if (conn.provider === "evolution") {
          const cfg = conn.config as WaConfig;
          const rawHost = (cfg.host || "").trim().replace(/\/$/, "");
          const hosts = new Set<string>();
          if (rawHost) {
            hosts.add(rawHost);
            try {
              const u = new URL(rawHost);
              hosts.add(u.origin);
              if (u.pathname.toLowerCase().endsWith("/manager")) {
                hosts.add(`${u.origin}${u.pathname.slice(0, -"/manager".length)}`.replace(/\/$/, ""));
              }
            } catch {}
          }
          for (const host of hosts) {
            const r = await fetch(`${host}/webhook/set/${encodeURIComponent(resolvedInstanceName)}`, {
              method: "POST",
              headers: { "Content-Type": "application/json", apikey: cfg.api_key || "" },
              body: JSON.stringify({
                webhook: {
                  enabled: true,
                  url: webhookUrl,
                  webhook_by_events: false,
                  webhookByEvents: false,
                  events: ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "CONNECTION_UPDATE", "PRESENCE_UPDATE", "GROUPS_UPSERT", "GROUPS_UPDATE", "CONTACTS_UPSERT"],
                },
                url: webhookUrl,
                enabled: true,
                events: ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "CONNECTION_UPDATE", "PRESENCE_UPDATE", "GROUPS_UPSERT", "GROUPS_UPDATE", "CONTACTS_UPSERT"],
              }),
            });
            const txt = await r.text();
            console.log(`[evolution] webhook/set (${host}) status=${r.status}:`, txt.slice(0, 300));
            if (r.ok) break;
          }
        } else if (conn.provider === "zapi") {
          const cfg = conn.config as WaConfig;
          if (cfg.instance_id && cfg.token) {
            const base = `https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}`;
            const headers: Record<string, string> = { "Content-Type": "application/json" };
            if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
            const endpoints = ["update-webhook-received", "update-webhook-message-status", "update-webhook-delivery"];
            for (const ep of endpoints) {
              const r = await fetch(`${base}/${ep}`, {
                method: "PUT",
                headers,
                body: JSON.stringify({ value: webhookUrl }),
              });
              const txt = await r.text();
              console.log(`[zapi] ${ep} status=${r.status}:`, txt.slice(0, 200));
            }
          }
        }
      } catch (e) {
        console.error("[whatsapp-connect] webhook setup failed:", e);
      }
    }

    return new Response(JSON.stringify(result), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
