import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Não autorizado");

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: authError } =
      await supabaseAdmin.auth.getUser(token);
    if (authError || !callerUser) throw new Error("Não autorizado");

    const { webhookId, event } = await req.json();
    if (!webhookId) throw new Error("webhookId é obrigatório");

    const { data: webhook, error: whErr } = await supabaseAdmin
      .from("webhook_endpoints")
      .select("id, url, secret, events, headers, tenant_id, name")
      .eq("id", webhookId)
      .single();

    if (whErr || !webhook) throw new Error("Webhook não encontrado");

    // Authorize: platform admin OR tenant admin/manager
    const { data: isPlatform } = await supabaseAdmin.rpc("is_platform_admin", {
      _user_id: callerUser.id,
    });
    if (!isPlatform) {
      const { data: member } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", callerUser.id)
        .eq("tenant_id", webhook.tenant_id)
        .eq("is_active", true)
        .maybeSingle();
      if (!member || !["admin", "gerente"].includes(member.role)) {
        throw new Error("Sem permissão para testar este webhook");
      }
    }

    const eventName: string = event || webhook.events?.[0] || "test";

    const payload = {
      event: eventName,
      timestamp: new Date().toISOString(),
      tenant_id: webhook.tenant_id,
      test: true,
      data: {
        message: "Disparo de teste enviado pelo painel",
        webhook_name: webhook.name,
        user_uid: "00000000-0000-0000-0000-000000000000",
        email: "teste@example.com",
        full_name: "Usuário de Teste",
        phone: null,
        role: "corretor",
        tenant_id: webhook.tenant_id,
      },
    };
    const body = JSON.stringify(payload);
    const signature = await hmacSha256Hex(webhook.secret || "", body);
    const customHeaders =
      webhook.headers && typeof webhook.headers === "object" ? webhook.headers : {};

    let httpStatus = 0;
    let responseText = "";
    let networkError: string | null = null;

    try {
      const res = await fetch(webhook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Event": eventName,
          "X-Webhook-Signature": signature,
          "X-Tenant-Id": webhook.tenant_id,
          ...customHeaders,
        },
        body,
      });
      httpStatus = res.status;
      responseText = await res.text().catch(() => "");
    } catch (err: any) {
      networkError = err?.message || String(err);
    }

    const success = !networkError && httpStatus >= 200 && httpStatus < 300;

    await supabaseAdmin.from("webhook_logs").insert({
      tenant_id: webhook.tenant_id,
      event_type: `${eventName} (teste)`,
      payload,
      status: success ? "success" : "error",
      error_message: networkError
        ? `Erro de rede: ${networkError}`
        : success
          ? null
          : `HTTP ${httpStatus}: ${responseText.slice(0, 500)}`,
      response_data: { status_code: httpStatus, body: responseText.slice(0, 1000) },
    });

    if (success) {
      await supabaseAdmin
        .from("webhook_endpoints")
        .update({ last_triggered_at: new Date().toISOString() })
        .eq("id", webhook.id);
    }

    return new Response(
      JSON.stringify({
        success,
        status: httpStatus,
        event: eventName,
        response: responseText.slice(0, 2000),
        error: networkError,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error in test-webhook:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
