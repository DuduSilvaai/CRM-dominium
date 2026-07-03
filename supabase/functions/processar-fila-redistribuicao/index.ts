// Processa a fila de redistribuição respeitando cadência, janela e round-robin.
// Pode ser invocada via cron (a cada minuto) ou manualmente.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Rule {
  id: string;
  tenant_id: string;
  pipeline_id: string | null;
  ativo: boolean;
  lote_tamanho: number;
  lote_intervalo_min: number;
  janela_inicio: string; // "HH:MM:SS"
  janela_fim: string;
  dias_semana: number[];
  timezone: string;
  max_por_corretor_por_dia: number | null;
  next_recipient_index: number;
  last_run_at: string | null;
}

function inWindow(rule: Rule): boolean {
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: rule.timezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = fmt.formatToParts(new Date());
    const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
    const hh = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10);
    const mm = parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
    const dowMap: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    const dow = dowMap[wd];
    if (!rule.dias_semana.includes(dow)) return false;
    const cur = hh * 60 + mm;
    const [sh, sm] = rule.janela_inicio.split(":").map(Number);
    const [eh, em] = rule.janela_fim.split(":").map(Number);
    return cur >= sh * 60 + sm && cur <= eh * 60 + em;
  } catch {
    return true;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const force: boolean = !!body.force;
  const ruleIdFilter: string | undefined = body.rule_id;
  const tenantFilter: string | undefined = body.tenant_id;

  let q = supabase.from("redistribution_rules").select("*").eq("ativo", true);
  if (ruleIdFilter) q = q.eq("id", ruleIdFilter);
  if (tenantFilter) q = q.eq("tenant_id", tenantFilter);
  const { data: rules, error } = await q;
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const results: any[] = [];

  for (const rule of (rules ?? []) as Rule[]) {
    if (!force && !inWindow(rule)) {
      results.push({ rule_id: rule.id, skipped: "fora_janela" });
      continue;
    }
    if (!force && rule.last_run_at) {
      const ms = Date.now() - new Date(rule.last_run_at).getTime();
      if (ms < rule.lote_intervalo_min * 60 * 1000) {
        results.push({ rule_id: rule.id, skipped: "cadencia_nao_atingida" });
        continue;
      }
    }

    // Recipients ativos, ordenados
    const { data: recipients } = await supabase
      .from("redistribution_rule_recipients")
      .select("user_id, ordem")
      .eq("rule_id", rule.id)
      .eq("ativo", true)
      .order("ordem", { ascending: true });

    if (!recipients || recipients.length === 0) {
      results.push({ rule_id: rule.id, skipped: "sem_destinatarios" });
      continue;
    }

    // Pega lote_tamanho pendentes
    const { data: pendings } = await supabase
      .from("redistribution_queue")
      .select("id, lead_id, previous_assigned_to")
      .eq("rule_id", rule.id)
      .eq("status", "pending")
      .order("enqueued_at", { ascending: true })
      .limit(rule.lote_tamanho);

    if (!pendings || pendings.length === 0) {
      // Atualiza last_run_at mesmo sem nada para fazer
      await supabase.from("redistribution_rules").update({ last_run_at: new Date().toISOString() }).eq("id", rule.id);
      results.push({ rule_id: rule.id, processed: 0 });
      continue;
    }

    let idx = rule.next_recipient_index % recipients.length;
    let processed = 0;
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    // Conta atribuições do dia por corretor (para max_por_corretor_por_dia)
    const dailyCount = new Map<string, number>();
    if (rule.max_por_corretor_por_dia) {
      const { data: today } = await supabase
        .from("redistribution_log")
        .select("para_corretor")
        .eq("rule_id", rule.id)
        .gte("criado_em", todayStart.toISOString());
      for (const t of today ?? []) {
        if (t.para_corretor) {
          dailyCount.set(t.para_corretor, (dailyCount.get(t.para_corretor) ?? 0) + 1);
        }
      }
    }

    for (const item of pendings) {
      // Escolhe próximo recipient respeitando limite diário
      let chosen: string | null = null;
      for (let tries = 0; tries < recipients.length; tries++) {
        const cand = recipients[idx % recipients.length].user_id;
        idx++;
        if (rule.max_por_corretor_por_dia) {
          const count = dailyCount.get(cand) ?? 0;
          if (count >= rule.max_por_corretor_por_dia) continue;
        }
        chosen = cand;
        break;
      }

      if (!chosen) {
        await supabase.from("redistribution_queue")
          .update({ status: "skipped", error_message: "limite_diario_atingido", processed_at: new Date().toISOString() })
          .eq("id", item.id);
        continue;
      }

      // Atualiza lead
      const { data: leadData, error: updErr } = await supabase
        .from("leads")
        .update({ assigned_to: chosen, updated_at: new Date().toISOString() })
        .eq("id", item.lead_id)
        .select("id, name, phone, pipeline_id")
        .maybeSingle();

      if (updErr || !leadData) {
        await supabase.from("redistribution_queue")
          .update({ status: "error", error_message: updErr?.message ?? "lead_nao_encontrado", processed_at: new Date().toISOString() })
          .eq("id", item.id);
        continue;
      }

      await supabase.from("redistribution_queue")
        .update({ status: "assigned", assigned_to: chosen, processed_at: new Date().toISOString() })
        .eq("id", item.id);

      await supabase.from("redistribution_log").insert({
        tenant_id: rule.tenant_id,
        rule_id: rule.id,
        lead_id: item.lead_id,
        de_corretor: item.previous_assigned_to,
        para_corretor: chosen,
        motivo: "redistribuido_lote",
      });

      dailyCount.set(chosen, (dailyCount.get(chosen) ?? 0) + 1);
      processed++;

      // Webhook
      await dispatchTenantWebhook(supabase, rule.tenant_id, "lead.redistribution.assigned", {
        lead_id: leadData.id,
        lead_name: leadData.name,
        lead_phone: leadData.phone,
        rule_id: rule.id,
        pipeline_id: leadData.pipeline_id,
        previous_assigned_to: item.previous_assigned_to,
        assigned_to: chosen,
        occurred_at: new Date().toISOString(),
      });
    }

    await supabase.from("redistribution_rules")
      .update({ last_run_at: new Date().toISOString(), next_recipient_index: idx % recipients.length })
      .eq("id", rule.id);

    results.push({ rule_id: rule.id, processed });
  }

  return new Response(JSON.stringify({ success: true, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200,
  });
});
