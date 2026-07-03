import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  evolutionFetchChats,
  evolutionFetchMessages,
  waNormalize,
  type WaProvider,
  type WaConfig,
} from "../_shared/whatsapp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function looksLikeGroupJid(jid: string): boolean {
  const value = String(jid || "").trim();
  return value.includes("@g.us") || /^[0-9]+-[0-9]+/.test(value);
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

    const { conexao_id, days = 7 } = await req.json();
    if (!conexao_id) return new Response(JSON.stringify({ error: "conexao_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: conn } = await admin.from("whatsapp_conexoes").select("*").eq("id", conexao_id).maybeSingle();
    if (!conn) return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if ((conn.provider as WaProvider) !== "evolution") {
      return new Response(JSON.stringify({ ok: true, skipped: "provider sem suporte a importação", imported: 0 }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const cfg = conn.config as WaConfig;
    const instance = cfg?.instance?.trim() || conn.instance_name;
    const sinceTs = Math.floor((Date.now() - days * 24 * 60 * 60 * 1000) / 1000);

    const chats = await evolutionFetchChats(cfg, instance);
    console.log(`[sync-history] chats=${chats.length} since=${sinceTs}`);

    let convInserted = 0;
    let msgInserted = 0;
    let chatsProcessed = 0;
    let groupsSkipped = 0;
    const errors: string[] = [];

    // Cap direct conversations to avoid edge function timeout, but scan the full
    // list of chats so we still find individual contacts on group-heavy accounts.
    const MAX_DIRECT_CHATS = 60;
    // Reorder: put non-group JIDs first so we import individuals before hitting the cap.
    const scanList = [...chats].sort((a, b) => {
      const ja = String(a?.id || a?.remoteJid || a?.chatId || "");
      const jb = String(b?.id || b?.remoteJid || b?.chatId || "");
      return Number(looksLikeGroupJid(ja)) - Number(looksLikeGroupJid(jb));
    });

    for (const chat of scanList) {
      if (chatsProcessed >= MAX_DIRECT_CHATS) break;
      const remoteJid: string = chat?.id || chat?.remoteJid || chat?.chatId || "";
      if (!remoteJid) continue;

      // This CRM only handles direct WhatsApp conversations. Never import groups.
      if (looksLikeGroupJid(remoteJid)) {
        groupsSkipped++;
        continue;
      }

      chatsProcessed++;
      let messages: any[] = [];
      try {
        messages = await evolutionFetchMessages(cfg, instance, remoteJid, sinceTs);
      } catch (e: any) {
        console.error("[sync-history] fetchMessages error", remoteJid, e?.message);
        errors.push(`fetch:${remoteJid}`);
        continue;
      }
      if (!messages.length) continue;

      // Filter by timestamp and sort ascending
      const filtered = messages
        .filter((m: any) => {
          const ts = Number(m?.messageTimestamp || m?.message_timestamp || m?.timestamp || 0);
          return !ts || ts >= sinceTs;
        })
        .sort((a: any, b: any) => Number(a?.messageTimestamp || 0) - Number(b?.messageTimestamp || 0));
      if (!filtered.length) continue;

      // Normalize each as if it came from a webhook to find conversation metadata
      const normalized = filtered
        .map((m: any) => waNormalize("evolution", { event: "messages.upsert", data: m }))
        .filter((item: any) => item && !item.is_group && !looksLikeGroupJid(item.wa_chat_id)) as any[];
      if (!normalized.length) continue;

      const first = normalized[0];
      const last = normalized[normalized.length - 1];

      // Upsert conversation
      let { data: conversa } = await admin.from("chat_conversas")
        .select("*").eq("conexao_id", conn.id).eq("wa_chat_id", first.wa_chat_id).maybeSingle();

      if (!conversa) {
        let lead_id: string | null = null;
        if (!first.is_group) {
          const { data: lead } = await admin.from("leads")
            .select("id").eq("tenant_id", conn.tenant_id).eq("phone_normalized", first.telefone).limit(1).maybeSingle();
          lead_id = lead?.id || null;
        }
        const { data: created } = await admin.from("chat_conversas").insert({
          tenant_id: conn.tenant_id,
          conexao_id: conn.id,
          wa_chat_id: first.wa_chat_id,
          telefone: first.telefone,
          nome_contato: first.nome_contato,
          lead_id,
          is_group: false,
        }).select().single();
        conversa = created;
        if (conversa) convInserted++;
      }
      if (!conversa) continue;

      // Insert messages, skipping ones already present (by wa_message_id)
      const ids = normalized.map((n) => n.wa_message_id).filter(Boolean);
      const { data: existing } = await admin.from("chat_mensagens")
        .select("wa_message_id").eq("conversa_id", conversa.id).in("wa_message_id", ids.length ? ids : ["__none__"]);
      const existingSet = new Set((existing || []).map((r: any) => r.wa_message_id));

      const toInsert = normalized
        .filter((n) => n.wa_message_id && !existingSet.has(n.wa_message_id))
        .map((n) => {
          const ts = Number(n.raw?.messageTimestamp || n.raw?.message_timestamp || n.raw?.timestamp || 0);
          const criado_em = ts ? new Date(ts * 1000).toISOString() : undefined;
          return {
            tenant_id: conn.tenant_id,
            conversa_id: conversa!.id,
            direcao: n.from_me ? "out" : "in",
            conteudo: n.conteudo,
            tipo: n.tipo,
            wa_message_id: n.wa_message_id,
            status: n.from_me ? "enviado" : "entregue",
            ...(criado_em ? { criado_em } : {}),
          };
        });

      if (toInsert.length) {
        const { error: insErr } = await admin.from("chat_mensagens").insert(toInsert);
        if (insErr) {
          console.error("[sync-history] insert chat_mensagens error", insErr, "conversa=", conversa!.id, "count=", toInsert.length);
          errors.push(`insert:${insErr.message}`);
        } else {
          msgInserted += toInsert.length;
        }
      }

      await admin.from("chat_conversas").update({
        ultima_mensagem_em: new Date().toISOString(),
        ultima_mensagem_preview: last.conteudo.slice(0, 120),
      }).eq("id", conversa.id);
    }

    const truncated = chatsProcessed >= MAX_DIRECT_CHATS;
    console.log(`[sync-history] done chats=${chats.length} groups=${groupsSkipped} processed=${chatsProcessed} conv+${convInserted} msg+${msgInserted}`);
    return new Response(JSON.stringify({
      ok: true,
      chats: chats.length,
      chats_verificados: scanList.length,
      chats_processados: chatsProcessed,
      conversas_novas: convInserted,
      mensagens_importadas: msgInserted,
      grupos_ignorados: groupsSkipped,
      truncated,
      errors: errors.slice(0, 10),
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[whatsapp-sync-history]", e);
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
