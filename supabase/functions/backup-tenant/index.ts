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

    // Verify caller
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Check platform admin
    const { data: isAdmin } = await adminClient.rpc("is_platform_admin", { _user_id: claimsData.claims.sub });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const { tenant_id } = await req.json();
    if (!tenant_id) {
      return new Response(JSON.stringify({ error: "tenant_id required" }), { status: 400, headers: corsHeaders });
    }

    // Fetch tenant
    const { data: tenant } = await adminClient.from("tenants").select("*").eq("id", tenant_id).single();
    if (!tenant) {
      return new Response(JSON.stringify({ error: "Tenant not found" }), { status: 404, headers: corsHeaders });
    }

    // Fetch all related data
    const tables = [
      "tenant_members", "leads", "empreendimentos", "construtoras",
      "conversations", "activity_log", "formularios", "formulario_documentos",
      "funil_etapas", "corretor_metas", "company_settings", "config_whatsapp",
      "api_keys", "webhook_endpoints", "webhook_logs",
    ];

    const backup: Record<string, any> = {
      version: "1.0",
      created_at: new Date().toISOString(),
      tenant,
    };

    for (const table of tables) {
      const { data } = await adminClient.from(table).select("*").eq("tenant_id", tenant_id);
      backup[table] = data || [];
    }

    // Fetch profiles of members
    const memberUserIds = (backup.tenant_members || []).map((m: any) => m.user_id);
    if (memberUserIds.length > 0) {
      const { data: profiles } = await adminClient.from("profiles").select("*").in("id", memberUserIds);
      backup.profiles = profiles || [];

      const { data: userRoles } = await adminClient.from("user_roles").select("*").in("user_id", memberUserIds);
      backup.user_roles = userRoles || [];

      const { data: userPerms } = await adminClient.from("user_permissions").select("*").in("user_id", memberUserIds);
      backup.user_permissions = userPerms || [];
    } else {
      backup.profiles = [];
      backup.user_roles = [];
      backup.user_permissions = [];
    }

    const jsonStr = JSON.stringify(backup, null, 2);
    const fileName = `${tenant.slug}_${Date.now()}.json`;

    // Upload to storage
    const { error: uploadError } = await adminClient.storage
      .from("tenant-backups")
      .upload(fileName, new Blob([jsonStr], { type: "application/json" }), {
        contentType: "application/json",
        upsert: false,
      });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      return new Response(JSON.stringify({ error: "Failed to upload backup", details: uploadError.message }), {
        status: 500, headers: corsHeaders,
      });
    }

    // Create signed URL (valid 1 hour)
    const { data: signedUrl } = await adminClient.storage
      .from("tenant-backups")
      .createSignedUrl(fileName, 3600);

    return new Response(JSON.stringify({
      success: true,
      file_name: fileName,
      download_url: signedUrl?.signedUrl || null,
      backup_json: jsonStr,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    console.error("Backup error:", err);
    return new Response(JSON.stringify({ error: "Internal error", details: String(err) }), {
      status: 500, headers: corsHeaders,
    });
  }
});
