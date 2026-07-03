import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { waSend, waSendMedia, onlyDigits, type WaProvider, type WaConfig, type WaMedia } from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function extFromMime(mime?: string, fallback = "bin"): string {
  if (!mime) return fallback;
  const map: Record<string, string> = {
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
    "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/webm": "webm", "audio/wav": "wav",
    "video/mp4": "mp4", "video/webm": "webm",
    "application/pdf": "pdf",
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await user.auth.getUser();
    if (!u?.user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json();
    const { conversa_id, conexao_id, telefone, texto, media } = body as {
      conversa_id?: string; conexao_id?: string; telefone?: string; texto?: string;
      media?: { base64: string; mime: string; filename?: string; kind: "audio"|"image"|"video"|"document"; caption?: string };
    };
    if (!texto && !media) return new Response(JSON.stringify({ error: "texto or media required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    let conversa: any = null;
    let conn: any = null;
    if (conversa_id) {
      const { data } = await admin.from("chat_conversas").select("*, whatsapp_conexoes(*)").eq("id", conversa_id).maybeSingle();
      conversa = data;
      conn = data?.whatsapp_conexoes;
    } else if (conexao_id) {
      const { data } = await admin.from("whatsapp_conexoes").select("*").eq("id", conexao_id).maybeSingle();
      conn = data;
    }
    if (!conn) return new Response(JSON.stringify({ error: "connection not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const to = onlyDigits(conversa?.telefone || telefone || "");
    if (!to) return new Response(JSON.stringify({ error: "telefone required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const configuredInstanceName = (conn.config as WaConfig | null)?.instance?.trim();
    const fallbackInstanceName = conn.instance_name || `dom_${conn.id.replace(/-/g, "").slice(0, 12)}`;
    const instanceName = configuredInstanceName || fallbackInstanceName;

    let result;
    if (media) {
      result = await waSendMedia(conn.provider as WaProvider, conn.config as WaConfig, instanceName, to, media as WaMedia);
    } else {
      result = await waSend(conn.provider as WaProvider, conn.config as WaConfig, instanceName, to, texto!);
    }

    // Ensure conversation exists
    if (!conversa) {
      const { data: existing } = await admin.from("chat_conversas").select("*").eq("conexao_id", conn.id).eq("wa_chat_id", to).maybeSingle();
      if (existing) conversa = existing;
      else {
        const { data: created } = await admin.from("chat_conversas").insert({
          tenant_id: conn.tenant_id, conexao_id: conn.id, wa_chat_id: to, telefone: to,
        }).select().single();
        conversa = created;
      }
    }

    if (conversa && !conversa.lead_id) {
      const { data: lead } = await admin.from("leads").select("id").eq("tenant_id", conn.tenant_id).eq("phone_normalized", to).limit(1).maybeSingle();
      if (lead) {
        await admin.from("chat_conversas").update({ lead_id: lead.id }).eq("id", conversa.id);
        conversa.lead_id = lead.id;
      }
    }

    // Upload outgoing media to storage so the UI can replay
    let media_url: string | undefined;
    let tipo: string = "text";
    let conteudo: string = texto || "";
    if (media) {
      tipo = media.kind;
      const ext = extFromMime(media.mime, media.kind === "audio" ? "ogg" : "bin");
      const filename = media.filename || `${crypto.randomUUID()}.${ext}`;
      const path = `tenant/${conn.tenant_id}/out/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await admin.storage.from("chat-media").upload(path, base64ToBytes(media.base64), {
        contentType: media.mime, upsert: false,
      });
      if (!upErr) media_url = `storage://chat-media/${path}|${media.mime}|${filename}`;
      const labels: Record<string, string> = { audio: "🎵 Áudio", image: "📷 Imagem", video: "🎥 Vídeo", document: "📄 Documento" };
      conteudo = media.caption || labels[media.kind] || "Mídia";
    }

    await admin.from("chat_mensagens").insert({
      tenant_id: conn.tenant_id,
      conversa_id: conversa!.id,
      direcao: "out",
      conteudo,
      tipo,
      media_url,
      wa_message_id: result.wa_message_id,
      status: result.ok ? "enviado" : "erro",
      enviado_por: u.user.id,
    });

    await admin.from("chat_conversas").update({
      ultima_mensagem_em: new Date().toISOString(),
      ultima_mensagem_preview: conteudo.slice(0, 120),
    }).eq("id", conversa!.id);

    return new Response(JSON.stringify(result), { status: result.ok ? 200 : 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
