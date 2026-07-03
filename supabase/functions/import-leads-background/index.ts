// Background processor for large lead CSV imports.
// Client uploads a JSON payload to storage `lead-imports/<tenant_id>/<batch_id>.json`,
// then calls this function which kicks off processing via EdgeRuntime.waitUntil
// and returns immediately. Progress is tracked on `lead_import_batches`.

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface LeadCSVRow {
  nome: string;
  telefone: string;
  email?: string;
  origem?: string;
  tipo_imovel?: string;
  faixa_preco?: string;
  interesse?: string;
  corretor?: string;
  status?: string;
  funil?: string;
  etapa?: string;
}

interface Payload {
  rows: LeadCSVRow[];
  resolutions: Record<string, string>;
  fallback_user_id: string | null;
  default_pipeline_id?: string | null;
  default_stage_id?: string | null;
}

const ADMIN_FALLBACK = "__admin__";
const CHUNK = 2000;

const normName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

function standardizeBrazilianPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = String(phone).replace(/\D/g, "");
  if (!d) return null;
  d = d.replace(/^0+/, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) {
    const ddd = parseInt(d.slice(2, 4), 10);
    if (ddd < 11 || ddd > 99) return null;
    if (d.length === 13 && d[4] !== "9") return null;
    return d;
  }
  if (d.length === 10 || d.length === 11) {
    const ddd = parseInt(d.slice(0, 2), 10);
    if (ddd < 11 || ddd > 99) return null;
    if (d.length === 11 && d[2] !== "9") return null;
    return "55" + d;
  }
  return null;
}

function normalizeStatus(raw?: string): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (["ativo", "active", "1", "yes", "sim", "true"].includes(v)) return "active";
  if (["inativo", "inactive", "0", "no", "nao", "não", "false"].includes(v)) return "lost";
  if (["ganho", "won", "ganha", "ganhou", "vendido"].includes(v)) return "won";
  if (["perdido", "lost", "perdeu", "perda"].includes(v)) return "lost";
  return undefined;
}

async function checkControl(
  admin: ReturnType<typeof createClient>,
  batchId: string,
): Promise<"cancel" | "pause" | null> {
  const { data } = await admin
    .from("lead_import_batches")
    .select("cancel_requested, pause_requested")
    .eq("id", batchId)
    .maybeSingle();
  if (!data) return "cancel";
  if ((data as any).cancel_requested) return "cancel";
  if ((data as any).pause_requested) return "pause";
  return null;
}

async function bulkUpsertWithFallback(
  admin: ReturnType<typeof createClient>,
  tenantId: string,
  batchId: string,
  payloadRows: any[],
): Promise<{ inserted: number; updated: number; errors: number }> {
  if (payloadRows.length === 0) return { inserted: 0, updated: 0, errors: 0 };

  const { data, error } = await admin.rpc("bulk_upsert_leads_import", {
    p_tenant_id: tenantId,
    p_batch_id: batchId,
    p_rows: payloadRows,
  });

  if (!error && data) {
    const row = Array.isArray(data) ? data[0] : data;
    return {
      inserted: Number(row?.inserted ?? 0),
      updated: Number(row?.updated ?? 0),
      errors: 0,
    };
  }

  if (payloadRows.length === 1) {
    console.error(
      "bulk_upsert row failed:",
      error?.message,
      "row:",
      JSON.stringify(payloadRows[0]).slice(0, 400),
    );
    return { inserted: 0, updated: 0, errors: 1 };
  }

  console.warn("bulk_upsert chunk failed, halving:", error?.message, "size:", payloadRows.length);
  const mid = Math.floor(payloadRows.length / 2);
  const a = await bulkUpsertWithFallback(admin, tenantId, batchId, payloadRows.slice(0, mid));
  const b = await bulkUpsertWithFallback(admin, tenantId, batchId, payloadRows.slice(mid));
  return {
    inserted: a.inserted + b.inserted,
    updated: a.updated + b.updated,
    errors: a.errors + b.errors,
  };
}

async function processBatch(
  admin: ReturnType<typeof createClient>,
  batchId: string,
  tenantId: string,
  payload: Payload,
  startIndex: number,
) {
  const { rows, resolutions, fallback_user_id, default_pipeline_id, default_stage_id } = payload;
  const total = rows.length;

  // Load tenant member profile mapping (small)
  const corretorMap = new Map<string, string>();
  {
    const { data: members } = await admin
      .from("tenant_members")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .eq("is_active", true);
    const ids = (members ?? []).map((m: any) => m.user_id);
    if (ids.length > 0) {
      const { data: profs } = await admin
        .from("profiles")
        .select("id, full_name, email")
        .in("id", ids);
      (profs ?? []).forEach((p: any) => {
        if (p.full_name) corretorMap.set(normName(p.full_name), p.id);
        if (p.email) corretorMap.set(normName(p.email), p.id);
      });
    }
  }

  // Load pipelines + stages for this tenant to resolve csv columns by name
  const pipelineMap = new Map<string, string>(); // normName(pipeline.name) -> pipeline.id
  const pipelineNameById = new Map<string, string>(); // pipeline.id -> pipeline.name
  // stage resolution: key `${pipelineId}::${normName(stageName)}` -> { id, name }
  const stageByPipelineKey = new Map<string, { id: string; name: string }>();
  // first stage per pipeline (lowest sort_order)
  const firstStageByPipeline = new Map<string, { id: string; name: string }>();
  {
    const { data: pipes } = await admin
      .from("pipelines")
      .select("id, name")
      .eq("tenant_id", tenantId);
    (pipes ?? []).forEach((p: any) => {
      pipelineMap.set(normName(p.name), p.id);
      pipelineNameById.set(p.id, p.name);
    });
    const { data: sts } = await admin
      .from("pipeline_stages")
      .select("id, name, pipeline_id, sort_order")
      .eq("tenant_id", tenantId)
      .order("sort_order", { ascending: true });
    (sts ?? []).forEach((s: any) => {
      stageByPipelineKey.set(`${s.pipeline_id}::${normName(s.name)}`, { id: s.id, name: s.name });
      if (!firstStageByPipeline.has(s.pipeline_id)) {
        firstStageByPipeline.set(s.pipeline_id, { id: s.id, name: s.name });
      }
    });
  }

  const defaultStageName = default_stage_id
    ? Array.from(stageByPipelineKey.values()).find((s) => s.id === default_stage_id)?.name ?? null
    : (default_pipeline_id ? firstStageByPipeline.get(default_pipeline_id)?.name ?? null : null);


  // Load current counters so resume continues totals correctly
  const { data: cur } = await admin
    .from("lead_import_batches")
    .select("success_count, updated_count, duplicates_count, invalid_count, errors_count")
    .eq("id", batchId)
    .maybeSingle();
  let success = (cur as any)?.success_count ?? 0;
  let updated = (cur as any)?.updated_count ?? 0;
  let duplicates = (cur as any)?.duplicates_count ?? 0;
  let invalid = (cur as any)?.invalid_count ?? 0;
  let errors = (cur as any)?.errors_count ?? 0;

  const seenInFile = new Set<string>();

  for (let chunkStart = startIndex; chunkStart < total; chunkStart += CHUNK) {
    const control = await checkControl(admin, batchId);
    if (control === "cancel") {
      await admin
        .from("lead_import_batches")
        .update({
          status: "cancelled",
          processed_count: chunkStart,
          resume_cursor: chunkStart,
        })
        .eq("id", batchId);
      await admin.storage.from("lead-imports").remove([`${tenantId}/${batchId}.json`]);
      return;
    }
    if (control === "pause") {
      await admin
        .from("lead_import_batches")
        .update({
          status: "paused",
          processed_count: chunkStart,
          resume_cursor: chunkStart,
          pause_requested: false,
        })
        .eq("id", batchId);
      return;
    }

    const slice = rows.slice(chunkStart, chunkStart + CHUNK);
    const rpcRows: any[] = [];

    for (const row of slice) {
      const standardized = standardizeBrazilianPhone(row.telefone);
      if (!row.nome?.trim() || !standardized) {
        invalid++;
        continue;
      }
      if (seenInFile.has(standardized)) {
        duplicates++;
        continue;
      }
      seenInFile.add(standardized);

      const corretorKey = row.corretor?.trim() ? normName(row.corretor) : "";
      let matched: string | undefined = corretorKey
        ? corretorMap.get(corretorKey)
        : undefined;
      if (!matched && corretorKey) {
        const resolved = resolutions[corretorKey];
        if (resolved && resolved !== ADMIN_FALLBACK) matched = resolved;
      }
      const assignedTo = matched ?? fallback_user_id ?? null;
      const statusNorm = normalizeStatus(row.status);

      // Pipeline is always the one selected in the upload modal.
      // Stage comes from the CSV `etapa` column (matched by name within that pipeline);
      // falls back to the first stage of the pipeline if missing/unmatched.
      const rowPipelineId: string | null = default_pipeline_id ?? null;
      let rowStageId: string | null = null;
      let rowStageName: string | null = null;
      const etapaRaw = row.etapa?.trim();
      if (rowPipelineId && etapaRaw) {
        const found = stageByPipelineKey.get(`${rowPipelineId}::${normName(etapaRaw)}`);
        if (found) {
          rowStageId = found.id;
          rowStageName = found.name;
        }
      }
      if (!rowStageId && rowPipelineId) {
        const first = firstStageByPipeline.get(rowPipelineId);
        if (first) {
          rowStageId = first.id;
          rowStageName = first.name;
        }
      }

      rpcRows.push({
        name: row.nome.trim(),
        phone: standardized,
        email: row.email || null,
        source: row.origem || "planilha",
        property_type: row.tipo_imovel || null,
        price_range: row.faixa_preco || null,
        interest: row.interesse || null,
        status: statusNorm || "active",
        assigned_to: assignedTo,
        pipeline_id: rowPipelineId,
        stage_id: rowStageId,
        stage: rowStageName,
      });
    }

    const result = await bulkUpsertWithFallback(admin, tenantId, batchId, rpcRows);
    success += result.inserted;
    updated += result.updated;
    errors += result.errors;

    const processed = Math.min(chunkStart + slice.length, total);
    await admin
      .from("lead_import_batches")
      .update({
        processed_count: processed,
        success_count: success,
        updated_count: updated,
        duplicates_count: duplicates,
        invalid_count: invalid,
        errors_count: errors,
        resume_cursor: processed,
      })
      .eq("id", batchId);
  }

  await admin
    .from("lead_import_batches")
    .update({
      processed_count: total,
      success_count: success,
      updated_count: updated,
      duplicates_count: duplicates,
      invalid_count: invalid,
      errors_count: errors,
      status: "completed",
    })
    .eq("id", batchId);

  await admin.storage.from("lead-imports").remove([`${tenantId}/${batchId}.json`]);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { batch_id, tenant_id, action } = body as {
      batch_id: string;
      tenant_id: string;
      action?: "start" | "resume";
    };
    if (!batch_id || !tenant_id) {
      return new Response(JSON.stringify({ error: "missing batch_id or tenant_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Validate caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userRes } = await userClient.auth.getUser();
    if (!userRes?.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: isPlatformAdmin } = await admin.rpc("is_platform_admin", {
      _user_id: userRes.user.id,
    });
    if (!isPlatformAdmin) {
      const { data: membership } = await admin
        .from("tenant_members")
        .select("role")
        .eq("user_id", userRes.user.id)
        .eq("tenant_id", tenant_id)
        .eq("is_active", true)
        .maybeSingle();
      if (!membership) {
        return new Response(JSON.stringify({ error: "forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    let startIndex = 0;
    if (action === "resume") {
      const { data: row } = await admin
        .from("lead_import_batches")
        .select("resume_cursor, status")
        .eq("id", batch_id)
        .maybeSingle();
      if (!row) {
        return new Response(JSON.stringify({ error: "batch not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      startIndex = (row as any).resume_cursor ?? 0;
      await admin
        .from("lead_import_batches")
        .update({ status: "processing", pause_requested: false, cancel_requested: false })
        .eq("id", batch_id);
    }

    const { data: file, error: dlErr } = await admin.storage
      .from("lead-imports")
      .download(`${tenant_id}/${batch_id}.json`);
    if (dlErr || !file) {
      return new Response(JSON.stringify({ error: "payload not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const payload: Payload = JSON.parse(await file.text());

    // @ts-ignore
    EdgeRuntime.waitUntil(
      processBatch(admin, batch_id, tenant_id, payload, startIndex).catch(async (err) => {
        console.error("background import failed:", err);
        await admin
          .from("lead_import_batches")
          .update({ status: "failed" })
          .eq("id", batch_id);
      }),
    );

    return new Response(JSON.stringify({ ok: true, batch_id }), {
      status: 202,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
