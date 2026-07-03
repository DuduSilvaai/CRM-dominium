// Shared helper to dispatch tenant-scoped webhooks
// Multi-tenant safe: ALWAYS filters webhook_endpoints by tenant_id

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

export async function dispatchTenantWebhook(
  supabaseAdmin: any,
  tenantId: string,
  event: string,
  data: Record<string, any>
): Promise<void> {
  if (!tenantId) {
    console.warn("[dispatchTenantWebhook] missing tenantId, skipping");
    return;
  }

  try {
    const { data: endpoints, error } = await supabaseAdmin
      .from("webhook_endpoints")
      .select("id, url, secret, events, headers, is_active")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .contains("events", [event]);

    if (error) {
      console.error("[dispatchTenantWebhook] fetch error:", error);
      return;
    }

    if (!endpoints || endpoints.length === 0) {
      console.log(`[dispatchTenantWebhook] no endpoints for ${event} in tenant ${tenantId}`);
      return;
    }

    const payload = {
      event,
      timestamp: new Date().toISOString(),
      tenant_id: tenantId,
      data,
    };
    const body = JSON.stringify(payload);

    await Promise.all(
      endpoints.map(async (ep: any) => {
        try {
          const signature = await hmacSha256Hex(ep.secret || "", body);
          const customHeaders =
            ep.headers && typeof ep.headers === "object" ? ep.headers : {};

          const res = await fetch(ep.url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Webhook-Event": event,
              "X-Webhook-Signature": signature,
              "X-Tenant-Id": tenantId,
              ...customHeaders,
            },
            body,
          });

          const responseText = await res.text().catch(() => "");
          const status = res.ok ? "success" : "error";

          await supabaseAdmin
            .from("webhook_endpoints")
            .update({ last_triggered_at: new Date().toISOString() })
            .eq("id", ep.id);

          await supabaseAdmin.from("webhook_logs").insert({
            tenant_id: tenantId,
            event_type: event,
            payload,
            status,
            error_message: res.ok ? null : `HTTP ${res.status}: ${responseText.slice(0, 500)}`,
            response_data: { status_code: res.status, body: responseText.slice(0, 1000) },
          });
        } catch (err: any) {
          console.error(`[dispatchTenantWebhook] endpoint ${ep.id} failed:`, err);
          try {
            await supabaseAdmin.from("webhook_logs").insert({
              tenant_id: tenantId,
              event_type: event,
              payload,
              status: "error",
              error_message: err?.message || String(err),
            });
          } catch (_) {
            // ignore log errors
          }
        }
      })
    );
  } catch (err) {
    console.error("[dispatchTenantWebhook] unexpected error:", err);
  }
}
