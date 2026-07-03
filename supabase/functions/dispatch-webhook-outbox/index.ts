import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  // Fetch up to 50 pending events that are ready to dispatch
  const { data: events, error } = await supabase
    .from("webhook_outbox")
    .select("*")
    .is("dispatched_at", null)
    .lte("next_attempt_at", new Date().toISOString())
    .lt("attempts", 6)
    .order("created_at", { ascending: true })
    .limit(50);

  if (error) {
    console.error("[outbox] fetch error", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const ev of events || []) {
    processed++;
    // Find active endpoints subscribed to this event
    const { data: endpoints } = await supabase
      .from("webhook_endpoints")
      .select("id, url, secret, headers, events")
      .eq("tenant_id", ev.tenant_id)
      .eq("is_active", true);

    const subscribed = (endpoints || []).filter((e: any) =>
      Array.isArray(e.events) && e.events.includes(ev.event)
    );

    if (subscribed.length === 0) {
      // Nothing to deliver — mark as dispatched
      await supabase
        .from("webhook_outbox")
        .update({ dispatched_at: new Date().toISOString(), last_error: "no_subscribers" })
        .eq("id", ev.id);
      continue;
    }

    const body = JSON.stringify({
      event: ev.event,
      tenant_id: ev.tenant_id,
      occurred_at: ev.created_at,
      data: ev.payload,
    });

    let anyFailure: string | null = null;
    for (const ep of subscribed) {
      try {
        const sig = ep.secret ? await hmacSha256Hex(ep.secret, body) : "";
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "X-Webhook-Event": ev.event,
          "X-Webhook-Id": ev.id,
          ...(ep.headers || {}),
        };
        if (sig) headers["X-Webhook-Signature"] = `sha256=${sig}`;
        const resp = await fetch(ep.url, { method: "POST", headers, body });
        if (!resp.ok) {
          anyFailure = `endpoint ${ep.id} HTTP ${resp.status}`;
          console.warn("[outbox] delivery failed", anyFailure);
        } else {
          await supabase
            .from("webhook_endpoints")
            .update({ last_triggered_at: new Date().toISOString() })
            .eq("id", ep.id);
        }
      } catch (e: any) {
        anyFailure = `endpoint ${ep.id} ${e.message}`;
        console.error("[outbox] delivery error", anyFailure);
      }
    }

    if (anyFailure) {
      failed++;
      const attempts = (ev.attempts || 0) + 1;
      // Exponential backoff: 1, 5, 15, 60, 240 minutes
      const backoffMin = [1, 5, 15, 60, 240, 1440][Math.min(attempts - 1, 5)];
      const next = new Date(Date.now() + backoffMin * 60 * 1000).toISOString();
      await supabase
        .from("webhook_outbox")
        .update({
          attempts,
          last_error: anyFailure,
          next_attempt_at: next,
          dispatched_at: attempts >= 6 ? new Date().toISOString() : null,
        })
        .eq("id", ev.id);
    } else {
      succeeded++;
      await supabase
        .from("webhook_outbox")
        .update({ dispatched_at: new Date().toISOString(), last_error: null })
        .eq("id", ev.id);
    }
  }

  return new Response(
    JSON.stringify({ processed, succeeded, failed }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
