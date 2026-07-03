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

    const backup = await req.json();
    if (!backup?.version || !backup?.tenant) {
      return new Response(JSON.stringify({ error: "Invalid backup format" }), { status: 400, headers: corsHeaders });
    }

    const oldTenant = backup.tenant;
    const oldIdMap: Record<string, string> = {};

    // 1. Check if slug is available, if not append timestamp
    let newSlug = oldTenant.slug;
    const { data: existingSlug } = await adminClient.from("tenants").select("id").eq("slug", newSlug).maybeSingle();
    if (existingSlug) {
      newSlug = `${oldTenant.slug}-${Date.now()}`;
    }

    // 2. Create tenant
    const { data: newTenant, error: tenantErr } = await adminClient.from("tenants").insert({
      name: oldTenant.name,
      slug: newSlug,
      plan: oldTenant.plan,
      is_active: oldTenant.is_active,
      max_users: oldTenant.max_users,
      email: oldTenant.email,
      cnpj: oldTenant.cnpj,
      phone: oldTenant.phone,
      logo_url: oldTenant.logo_url,
      address: oldTenant.address,
      city: oldTenant.city,
      state: oldTenant.state,
      website: oldTenant.website,
    }).select().single();

    if (tenantErr || !newTenant) {
      return new Response(JSON.stringify({ error: "Failed to create tenant", details: tenantErr?.message }), {
        status: 500, headers: corsHeaders,
      });
    }

    const newTenantId = newTenant.id;
    oldIdMap[oldTenant.id] = newTenantId;

    // 3. Recreate users and profiles
    const profiles = backup.profiles || [];
    for (const profile of profiles) {
      // Try to create auth user
      const { data: authUser, error: authErr } = await adminClient.auth.admin.createUser({
        email: profile.email,
        email_confirm: true,
        password: crypto.randomUUID().slice(0, 16),
        user_metadata: { full_name: profile.full_name },
      });

      let newUserId: string;
      if (authErr) {
        // User might already exist
        const { data: existingUsers } = await adminClient.auth.admin.listUsers();
        const existing = existingUsers?.users?.find((u: any) => u.email === profile.email);
        if (existing) {
          newUserId = existing.id;
        } else {
          console.error(`Failed to create user ${profile.email}:`, authErr);
          continue;
        }
      } else {
        newUserId = authUser.user.id;
      }

      oldIdMap[profile.id] = newUserId;

      // Update profile if it was freshly created by trigger
      await adminClient.from("profiles").update({
        full_name: profile.full_name,
        phone: profile.phone,
        avatar_url: profile.avatar_url,
        role: profile.role,
        is_approved: profile.is_approved,
      }).eq("id", newUserId);
    }

    // 4. Create tenant_members
    const members = backup.tenant_members || [];
    for (const m of members) {
      const newUserId = oldIdMap[m.user_id];
      if (!newUserId) continue;
      await adminClient.from("tenant_members").insert({
        tenant_id: newTenantId,
        user_id: newUserId,
        role: m.role,
        is_active: m.is_active,
      });
    }

    // 5. Restore user_roles
    for (const r of (backup.user_roles || [])) {
      const newUserId = oldIdMap[r.user_id];
      if (!newUserId) continue;
      await adminClient.from("user_roles").upsert({
        user_id: newUserId,
        role: r.role,
      }, { onConflict: "user_id,role" });
    }

    // 6. Restore user_permissions
    for (const p of (backup.user_permissions || [])) {
      const newUserId = oldIdMap[p.user_id];
      if (!newUserId) continue;
      await adminClient.from("user_permissions").insert({
        user_id: newUserId,
        permission: p.permission,
      });
    }

    // Helper to insert records with tenant_id mapped
    const insertWithTenantId = async (table: string, records: any[], extraIdMaps?: Record<string, string>) => {
      for (const record of records) {
        const newRecord = { ...record };
        delete newRecord.id;
        newRecord.tenant_id = newTenantId;

        // Map known FK fields
        if (newRecord.assigned_to && oldIdMap[newRecord.assigned_to]) {
          newRecord.assigned_to = oldIdMap[newRecord.assigned_to];
        }
        if (newRecord.created_by && oldIdMap[newRecord.created_by]) {
          newRecord.created_by = oldIdMap[newRecord.created_by];
        }
        if (newRecord.uploaded_by && oldIdMap[newRecord.uploaded_by]) {
          newRecord.uploaded_by = oldIdMap[newRecord.uploaded_by];
        }
        if (newRecord.sent_by && oldIdMap[newRecord.sent_by]) {
          newRecord.sent_by = oldIdMap[newRecord.sent_by];
        }
        if (newRecord.responsible_agent && oldIdMap[newRecord.responsible_agent]) {
          newRecord.responsible_agent = oldIdMap[newRecord.responsible_agent];
        }
        if (newRecord.user_id && oldIdMap[newRecord.user_id]) {
          newRecord.user_id = oldIdMap[newRecord.user_id];
        }
        if (newRecord.corretor_id && oldIdMap[newRecord.corretor_id]) {
          newRecord.corretor_id = oldIdMap[newRecord.corretor_id];
        }

        // Map extra FKs
        if (extraIdMaps) {
          for (const [field, _] of Object.entries(extraIdMaps)) {
            if (newRecord[field] && oldIdMap[newRecord[field]]) {
              newRecord[field] = oldIdMap[newRecord[field]];
            }
          }
        }

        const { data, error } = await adminClient.from(table).insert(newRecord).select("id").maybeSingle();
        if (data && record.id) {
          oldIdMap[record.id] = data.id;
        }
        if (error) {
          console.error(`Error inserting into ${table}:`, error);
        }
      }
    };

    // 7. Restore data tables in order
    await insertWithTenantId("construtoras", backup.construtoras || []);
    await insertWithTenantId("empreendimentos", backup.empreendimentos || [], { construtora_id: "" });
    await insertWithTenantId("leads", backup.leads || [], { property_id: "" });
    await insertWithTenantId("funil_etapas", backup.funil_etapas || []);
    await insertWithTenantId("conversations", backup.conversations || [], { lead_id: "" });
    await insertWithTenantId("activity_log", backup.activity_log || [], { lead_id: "" });
    await insertWithTenantId("formularios", backup.formularios || [], { lead_id: "", empreendimento_id: "" });
    await insertWithTenantId("formulario_documentos", backup.formulario_documentos || [], { formulario_id: "" });
    await insertWithTenantId("corretor_metas", backup.corretor_metas || []);
    await insertWithTenantId("company_settings", backup.company_settings || []);
    await insertWithTenantId("config_whatsapp", backup.config_whatsapp || []);
    await insertWithTenantId("api_keys", backup.api_keys || []);
    await insertWithTenantId("webhook_endpoints", backup.webhook_endpoints || []);
    await insertWithTenantId("webhook_logs", backup.webhook_logs || [], { api_key_id: "" });

    return new Response(JSON.stringify({
      success: true,
      tenant_id: newTenantId,
      tenant_name: newTenant.name,
      slug: newSlug,
      users_restored: profiles.length,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    console.error("Restore error:", err);
    return new Response(JSON.stringify({ error: "Internal error", details: String(err) }), {
      status: 500, headers: corsHeaders,
    });
  }
});
