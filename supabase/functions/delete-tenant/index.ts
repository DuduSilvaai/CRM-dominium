import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: isAdmin } = await adminClient.rpc("is_platform_admin", { _user_id: claimsData.claims.sub });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const { tenant_id, skip_backup } = await req.json();
    if (!tenant_id) {
      return new Response(JSON.stringify({ error: "tenant_id required" }), { status: 400, headers: corsHeaders });
    }

    const { data: tenant } = await adminClient.from("tenants").select("*").eq("id", tenant_id).single();
    if (!tenant) {
      return new Response(JSON.stringify({ error: "Tenant not found" }), { status: 404, headers: corsHeaders });
    }

    // Step 1: Generate backup (unless skipped)
    let backupUrl: string | null = null;
    if (!skip_backup) {
      // Call backup function internally
      const backupResp = await fetch(`${supabaseUrl}/functions/v1/backup-tenant`, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ tenant_id }),
      });
      const backupData = await backupResp.json();
      if (backupData.download_url) {
        backupUrl = backupData.download_url;
      }
    }

    // Step 2: Get member user_ids
    const { data: members } = await adminClient.from("tenant_members").select("user_id").eq("tenant_id", tenant_id);
    const memberUserIds = (members || []).map((m: any) => m.user_id);

    // Step 3: Delete in dependency order
    // 3a. formulario_documentos
    await adminClient.from("formulario_documentos").delete().eq("tenant_id", tenant_id);
    // 3b. webhook_logs
    await adminClient.from("webhook_logs").delete().eq("tenant_id", tenant_id);
    // 3c. conversations
    await adminClient.from("conversations").delete().eq("tenant_id", tenant_id);
    // 3d. activity_log
    await adminClient.from("activity_log").delete().eq("tenant_id", tenant_id);
    // 3e. formularios
    await adminClient.from("formularios").delete().eq("tenant_id", tenant_id);
    // 3f. leads
    await adminClient.from("leads").delete().eq("tenant_id", tenant_id);
    // 3g. empreendimentos
    await adminClient.from("empreendimentos").delete().eq("tenant_id", tenant_id);
    // 3h. construtoras
    await adminClient.from("construtoras").delete().eq("tenant_id", tenant_id);
    // 3i. funil_etapas
    await adminClient.from("funil_etapas").delete().eq("tenant_id", tenant_id);
    // 3j. corretor_metas
    await adminClient.from("corretor_metas").delete().eq("tenant_id", tenant_id);
    // 3k. company_settings
    await adminClient.from("company_settings").delete().eq("tenant_id", tenant_id);
    // 3l. config_whatsapp
    await adminClient.from("config_whatsapp").delete().eq("tenant_id", tenant_id);
    // 3m. api_keys
    await adminClient.from("api_keys").delete().eq("tenant_id", tenant_id);
    // 3n. webhook_endpoints
    await adminClient.from("webhook_endpoints").delete().eq("tenant_id", tenant_id);

    // 3o. user_permissions and user_roles for members
    if (memberUserIds.length > 0) {
      await adminClient.from("user_permissions").delete().in("user_id", memberUserIds);
      await adminClient.from("user_roles").delete().in("user_id", memberUserIds);
    }

    // 3p. Find users exclusive to this tenant
    const exclusiveUserIds: string[] = [];
    for (const uid of memberUserIds) {
      const { data: otherMemberships } = await adminClient
        .from("tenant_members")
        .select("id")
        .eq("user_id", uid)
        .neq("tenant_id", tenant_id);
      if (!otherMemberships || otherMemberships.length === 0) {
        exclusiveUserIds.push(uid);
      }
    }

    // 3q. Delete tenant_members
    await adminClient.from("tenant_members").delete().eq("tenant_id", tenant_id);

    // 3r. Delete profiles and auth.users for exclusive users
    if (exclusiveUserIds.length > 0) {
      await adminClient.from("profiles").delete().in("id", exclusiveUserIds);
      for (const uid of exclusiveUserIds) {
        await adminClient.auth.admin.deleteUser(uid);
      }
    }

    // 3s. Delete tenant
    await adminClient.from("tenants").delete().eq("id", tenant_id);

    return new Response(JSON.stringify({
      success: true,
      deleted_tenant: tenant.name,
      backup_url: backupUrl,
      deleted_users: exclusiveUserIds.length,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    console.error("Delete tenant error:", err);
    return new Response(JSON.stringify({ error: "Internal error", details: String(err) }), {
      status: 500, headers: corsHeaders,
    });
  }
});
