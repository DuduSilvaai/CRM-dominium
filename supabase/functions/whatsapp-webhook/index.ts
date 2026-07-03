import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { waNormalize, evolutionFetchMediaBase64, evolutionFetchGroupName, normalizePresenceUpdate, type WaProvider, type WaConfig } from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function extFromMime(mime?: string, fallback = "bin"): string {
  if (!mime) return fallback;
  const map: Record<string, string> = {
    "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
    "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/webm": "webm", "audio/wav": "wav",
    "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov",
    "application/pdf": "pdf", "application/zip": "zip",
    "application/msword": "doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/vnd.ms-excel": "xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  };
  return map[mime.toLowerCase()] || fallback;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(",") ? b64.split(",")[1] : b64;
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Public endpoint — providers POST here. Path: /whatsapp-webhook/:conexao_id
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const conexao_id = parts[parts.length - 1];
    if (!conexao_id || conexao_id === "whatsapp-webhook") {
      return new Response(JSON.stringify({ error: "conexao_id missing in path" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: conn } = await admin.from("whatsapp_conexoes").select("*").eq("id", conexao_id).maybeSingle();
    if (!conn) return new Response(JSON.stringify({ error: "connection not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const payload = await req.json().catch(() => ({}));

    // Handle presence (typing/recording) updates separately — do not store as messages
    const presence = normalizePresenceUpdate(conn.provider as WaProvider, payload);
    if (presence) {
      let canonical = presence.wa_chat_id;
      if (/^[0-9]+-[0-9]+/.test(canonical) && !canonical.endsWith("@g.us")) canonical = `${canonical.split("@")[0]}@g.us`;
      const isActive = presence.presence === "composing" || presence.presence === "recording";
      await admin.from("chat_conversas").update({
        digitando_ate: isActive ? new Date(Date.now() + 8000).toISOString() : null,
        digitando_tipo: isActive ? (presence.presence === "recording" ? "audio" : "texto") : null,
      }).eq("conexao_id", conn.id).eq("wa_chat_id", canonical);
      return new Response(JSON.stringify({ ok: true, presence: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const msg = waNormalize(conn.provider as WaProvider, payload);
    if (!msg) return new Response(JSON.stringify({ ok: true, ignored: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Ignore group messages entirely — this CRM only handles individual conversations.
    if (msg.is_group) {
      return new Response(JSON.stringify({ ok: true, ignored: "group" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Canonicalize wa_chat_id: individuals -> "<digits>@s.whatsapp.net", groups -> "<id>@g.us"
    const canonicalWaChatId = (() => {
      if (msg.is_group) {
        return msg.wa_chat_id.endsWith("@g.us")
          ? msg.wa_chat_id
          : `${msg.wa_chat_id.split("@")[0]}@g.us`;
      }
      const digits = (msg.telefone || msg.wa_chat_id.split("@")[0]).replace(/\D/g, "");
      return `${digits}@s.whatsapp.net`;
    })();

    // Upsert conversation — match by canonical id OR by digits-only wa_chat_id
    // (some conversas were previously created by the CRM using only digits).
    const digitsOnly = (msg.telefone || msg.wa_chat_id.split("@")[0]).replace(/\D/g, "");
    let { data: conversa } = await admin.from("chat_conversas")
      .select("*").eq("conexao_id", conn.id)
      .in("wa_chat_id", [canonicalWaChatId, msg.wa_chat_id, digitsOnly])
      .maybeSingle();

    if (!conversa) {
      let lead_id: string | null = null;
      if (!msg.is_group) {
        const { data: lead } = await admin.from("leads")
          .select("id").eq("tenant_id", conn.tenant_id).eq("phone_normalized", msg.telefone).limit(1).maybeSingle();
        lead_id = lead?.id || null;
      }
      const { data: created, error: convErr } = await admin.from("chat_conversas").insert({
        tenant_id: conn.tenant_id,
        conexao_id: conn.id,
        wa_chat_id: canonicalWaChatId,
        telefone: msg.telefone,
        nome_contato: msg.nome_contato,
        lead_id,
        is_group: msg.is_group,
      }).select().single();
      if (convErr) {
        console.error("[whatsapp-webhook] insert chat_conversas error", convErr);
        return new Response(JSON.stringify({ error: "conversa insert failed", details: convErr }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      conversa = created;
    } else if (conversa.wa_chat_id !== canonicalWaChatId) {
      // Upgrade legacy digits-only wa_chat_id to canonical form
      await admin.from("chat_conversas").update({ wa_chat_id: canonicalWaChatId }).eq("id", conversa.id);
      conversa.wa_chat_id = canonicalWaChatId;
    }

    // Download media if applicable
    let media_url: string | undefined;
    if (msg.tipo !== "text" && (conn.provider as WaProvider) === "evolution" && msg.raw) {
      const cfg = conn.config as WaConfig;
      const instance = cfg?.instance?.trim() || conn.instance_name;
      const fetched = await evolutionFetchMediaBase64(cfg, instance, msg.raw);
      if (fetched.base64) {
        const mime = fetched.mime || msg.media_mime || "application/octet-stream";
        const ext = extFromMime(mime, msg.tipo === "audio" ? "ogg" : "bin");
        const filename = msg.media_filename || `${msg.wa_message_id || crypto.randomUUID()}.${ext}`;
        const path = `tenant/${conn.tenant_id}/in/${msg.wa_message_id || crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await admin.storage.from("chat-media").upload(path, base64ToBytes(fetched.base64), {
          contentType: mime, upsert: true,
        });
        if (!upErr) media_url = `storage://chat-media/${path}|${mime}|${filename}`;
        else console.error("[whatsapp-webhook] upload media error", upErr);
      }
    } else if (msg.media_url) {
      media_url = msg.media_url;
    }

    const { error: msgErr } = await admin.from("chat_mensagens").insert({
      tenant_id: conn.tenant_id,
      conversa_id: conversa!.id,
      direcao: msg.from_me ? "out" : "in",
      conteudo: msg.conteudo,
      tipo: msg.tipo,
      media_url,
      wa_message_id: msg.wa_message_id,
      status: msg.from_me ? "enviado" : "entregue",
    });
    if (msgErr) {
      console.error("[whatsapp-webhook] insert chat_mensagens error", msgErr, "conversa=", conversa!.id);
      return new Response(JSON.stringify({ error: "message insert failed", details: msgErr }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const safeName = msg.is_group ? msg.nome_contato : (msg.from_me ? null : msg.nome_contato);

    // For groups, if we still don't have a name, try to fetch the group subject from the provider
    let resolvedGroupName: string | undefined;
    if (msg.is_group && !conversa!.nome_contato && !safeName && (conn.provider as WaProvider) === "evolution") {
      const cfg = conn.config as WaConfig;
      const instance = cfg?.instance?.trim() || conn.instance_name;
      resolvedGroupName = await evolutionFetchGroupName(cfg, instance, msg.wa_chat_id);
    }

    await admin.from("chat_conversas").update({
      ultima_mensagem_em: new Date().toISOString(),
      ultima_mensagem_preview: msg.conteudo.slice(0, 120),
      // Unread is per-conversation (0 or 1), not a message counter
      nao_lidas: msg.from_me ? conversa!.nao_lidas : 1,
      nome_contato: conversa!.nome_contato || safeName || resolvedGroupName || null,
      is_group: conversa!.is_group || msg.is_group,
      digitando_ate: null,
      digitando_tipo: null,
    }).eq("id", conversa!.id);

    if (!msg.from_me && conversa!.lead_id) {
      const { data: execs } = await admin.from("automacao_execucoes")
        .select("id, automacao_id, passo_atual")
        .eq("lead_id", conversa!.lead_id).eq("status", "ativa");

      for (const exec of execs || []) {
        const { data: passo } = await admin.from("automacao_passos")
          .select("*").eq("automacao_id", exec.automacao_id).eq("ordem", exec.passo_atual).maybeSingle();
        if (!passo) continue;

        if (passo.on_reply === "cancelar") {
          await admin.from("automacao_execucoes").update({
            status: "cancelada", motivo_cancelamento: "lead_respondeu", finished_at: new Date().toISOString(),
          }).eq("id", exec.id);
          await admin.from("automacao_agenda").update({ status: "cancelado" })
            .eq("execucao_id", exec.id).eq("status", "pendente");
        } else if (passo.on_reply === "mover_etapa" && passo.on_reply_stage_id) {
          await admin.from("leads").update({ stage_id: passo.on_reply_stage_id }).eq("id", conversa!.lead_id);
        }
      }
    }

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    console.error("[whatsapp-webhook]", e);
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
