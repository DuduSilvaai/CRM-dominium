import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { waSend, onlyDigits, type WaProvider, type WaConfig } from "../_shared/whatsapp.ts";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function renderMessage(template: string, vars: Record<string, any>): string {
  return template.replace(/\{\{lead\.(\w+)\}\}/g, (_, k) => vars[k] ?? "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const now = new Date().toISOString();

    const { data: itens } = await admin.from("automacao_agenda")
      .select("*").eq("status", "pendente").lte("enviar_em", now).limit(50);

    let processed = 0;
    for (const item of itens || []) {
      try {
        const { data: exec } = await admin.from("automacao_execucoes").select("*").eq("id", item.execucao_id).maybeSingle();
        if (!exec || exec.status !== "ativa") {
          await admin.from("automacao_agenda").update({ status: "cancelado" }).eq("id", item.id);
          continue;
        }
        const { data: lead } = await admin.from("leads").select("*").eq("id", exec.lead_id).maybeSingle();
        if (!lead) {
          await admin.from("automacao_agenda").update({ status: "cancelado" }).eq("id", item.id);
          continue;
        }

        // Find a WhatsApp connection for the assigned realtor
        let conn: any = null;
        if (lead.assigned_to) {
          const { data } = await admin.from("whatsapp_conexoes")
            .select("*").eq("tenant_id", item.tenant_id).eq("user_id", lead.assigned_to).eq("status", "connected").limit(1).maybeSingle();
          conn = data;
        }
        if (!conn) {
          const { data } = await admin.from("whatsapp_conexoes")
            .select("*").eq("tenant_id", item.tenant_id).eq("status", "connected").limit(1).maybeSingle();
          conn = data;
        }

        const mensagem = renderMessage(item.mensagem_snapshot || "", {
          nome: lead.name, telefone: lead.phone, email: lead.email || "",
        });

        let sendOk = false;
        let sendErr: string | undefined;
        let waId: string | undefined;
        if (conn) {
          const instanceName = conn.instance_name || `dom_${conn.id.replace(/-/g, "").slice(0, 12)}`;
          const r = await waSend(conn.provider as WaProvider, conn.config as WaConfig, instanceName, onlyDigits(lead.phone), mensagem);
          sendOk = r.ok; sendErr = r.error; waId = r.wa_message_id;

          if (sendOk) {
            // log into chat
            let { data: conv } = await admin.from("chat_conversas")
              .select("id").eq("conexao_id", conn.id).eq("wa_chat_id", onlyDigits(lead.phone)).maybeSingle();
            if (!conv) {
              const { data: c } = await admin.from("chat_conversas").insert({
                tenant_id: conn.tenant_id, conexao_id: conn.id,
                wa_chat_id: onlyDigits(lead.phone), telefone: onlyDigits(lead.phone),
                lead_id: lead.id, nome_contato: lead.name,
              }).select().single();
              conv = c;
            }
            await admin.from("chat_mensagens").insert({
              tenant_id: conn.tenant_id, conversa_id: conv!.id,
              direcao: "out", conteudo: mensagem, tipo: "text",
              wa_message_id: waId, status: "enviado",
            });
            await admin.from("chat_conversas").update({
              ultima_mensagem_em: new Date().toISOString(),
              ultima_mensagem_preview: mensagem.slice(0, 120),
            }).eq("id", conv!.id);
          }
        } else {
          sendErr = "Nenhuma conexão WhatsApp disponível";
        }

        await admin.from("automacao_agenda").update({
          status: sendOk ? "enviado" : "erro",
          sent_at: sendOk ? new Date().toISOString() : null,
          error_message: sendErr,
        }).eq("id", item.id);

        // outgoing webhook
        await dispatchTenantWebhook(admin, item.tenant_id, "automacao.agendada", {
          execucao_id: exec.id, lead_id: lead.id, passo_id: item.passo_id,
          enviar_em: item.enviar_em, mensagem, sent: sendOk, error: sendErr,
        });

        // schedule next step or finalize
        const { data: nextPasso } = await admin.from("automacao_passos")
          .select("*").eq("automacao_id", exec.automacao_id).eq("ordem", exec.passo_atual + 1).maybeSingle();

        if (nextPasso) {
          const ms = nextPasso.delay_unidade === "dias" ? nextPasso.delay_valor * 86400000 : nextPasso.delay_valor * 3600000;
          await admin.from("automacao_agenda").insert({
            tenant_id: item.tenant_id, execucao_id: exec.id, passo_id: nextPasso.id,
            enviar_em: new Date(Date.now() + ms).toISOString(), mensagem_snapshot: nextPasso.mensagem,
          });
          await admin.from("automacao_execucoes").update({ passo_atual: exec.passo_atual + 1 }).eq("id", exec.id);
        } else {
          // Last step: apply on_no_reply
          const { data: lastPasso } = await admin.from("automacao_passos")
            .select("*").eq("id", item.passo_id).maybeSingle();
          if (lastPasso?.on_no_reply === "mover_etapa" && lastPasso.on_no_reply_stage_id) {
            await admin.from("leads").update({ stage_id: lastPasso.on_no_reply_stage_id }).eq("id", exec.lead_id);
          }
          await admin.from("automacao_execucoes").update({
            status: "concluida", finished_at: new Date().toISOString(),
          }).eq("id", exec.id);
        }

        processed++;
      } catch (e: any) {
        console.error("[processar-agenda] item", item.id, e);
        await admin.from("automacao_agenda").update({ status: "erro", error_message: e?.message || String(e) }).eq("id", item.id);
      }
    }

    return new Response(JSON.stringify({ ok: true, processed }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
