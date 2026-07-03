import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface DeleteUserRequest {
  userId: string;
  action: "transfer" | "redistribute" | "delete";
  transferToUserId?: string;
  tenantId?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify the caller is authenticated and is an admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Não autorizado");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !callerUser) {
      throw new Error("Não autorizado");
    }

    // Parse body early so we know which tenant to check
    const body: DeleteUserRequest = await req.json();
    const { userId, action = "delete", transferToUserId, tenantId } = body;

    // Authorization: platform admin OR global admin OR tenant admin of the target tenant
    const { data: isPlatform } = await supabaseAdmin.rpc("is_platform_admin", {
      _user_id: callerUser.id,
    });

    let authorized = !!isPlatform;

    if (!authorized) {
      const { data: roleData } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", callerUser.id)
        .maybeSingle();
      if (roleData?.role === "admin") authorized = true;
    }

    if (!authorized) {
      // Resolve the tenant of the target user (or use provided one)
      let checkTenantId = tenantId;
      if (!checkTenantId) {
        const { data: tm } = await supabaseAdmin
          .from("tenant_members")
          .select("tenant_id")
          .eq("user_id", userId)
          .limit(1)
          .maybeSingle();
        checkTenantId = tm?.tenant_id;
      }
      if (checkTenantId) {
        const { data: callerTm } = await supabaseAdmin
          .from("tenant_members")
          .select("role, is_active")
          .eq("user_id", callerUser.id)
          .eq("tenant_id", checkTenantId)
          .eq("is_active", true)
          .maybeSingle();
        if (callerTm?.role === "admin") authorized = true;
      }
    }

    if (!authorized) {
      throw new Error("Apenas administradores podem excluir usuários");
    }

    if (!userId) {
      throw new Error("ID do usuário é obrigatório");
    }

    // Prevent self-deletion
    if (userId === callerUser.id) {
      throw new Error("Você não pode excluir seu próprio usuário");
    }

    // Capture user info BEFORE deletion for webhook payload
    const { data: profileSnapshot } = await supabaseAdmin
      .from("profiles")
      .select("full_name, email, phone, role")
      .eq("id", userId)
      .single();

    // Resolve tenant from body, otherwise infer from tenant_members
    let resolvedTenantId = tenantId;
    if (!resolvedTenantId) {
      const { data: tm } = await supabaseAdmin
        .from("tenant_members")
        .select("tenant_id")
        .eq("user_id", userId)
        .limit(1)
        .maybeSingle();
      resolvedTenantId = tm?.tenant_id;
    }
    console.log(`[delete-user] resolvedTenantId=${resolvedTenantId} action=${action}`);

    console.log(`Deleting user: ${userId} with action: ${action} (tenant: ${resolvedTenantId})`);

    // Handle leads and properties based on action
    if (action === "transfer" && transferToUserId) {
      console.log(`Transferring assets to user: ${transferToUserId}`);
      
      // Transfer leads
      const { error: leadsError } = await supabaseAdmin
        .from("leads")
        .update({ assigned_to: transferToUserId })
        .eq("assigned_to", userId);
      
      if (leadsError) {
        console.error("Error transferring leads:", leadsError);
        throw new Error("Erro ao transferir leads");
      }

      // Transfer properties
      const { error: propertiesError } = await supabaseAdmin
        .from("empreendimentos")
        .update({ responsible_agent: transferToUserId })
        .eq("responsible_agent", userId);
      
      if (propertiesError) {
        console.error("Error transferring properties:", propertiesError);
        throw new Error("Erro ao transferir imóveis");
      }

      console.log("Assets transferred successfully");
    } else if (action === "redistribute") {
      console.log("Redistributing assets (setting to null)");
      
      // Set leads assigned_to to null (back to pool)
      const { error: leadsError } = await supabaseAdmin
        .from("leads")
        .update({ assigned_to: null })
        .eq("assigned_to", userId);
      
      if (leadsError) {
        console.error("Error redistributing leads:", leadsError);
        throw new Error("Erro ao redistribuir leads");
      }

      // Set properties responsible_agent to null
      const { error: propertiesError } = await supabaseAdmin
        .from("empreendimentos")
        .update({ responsible_agent: null })
        .eq("responsible_agent", userId);
      
      if (propertiesError) {
        console.error("Error redistributing properties:", propertiesError);
        throw new Error("Erro ao redistribuir imóveis");
      }

      console.log("Assets redistributed successfully");
    }
    // For action === "delete", we just proceed without modifying leads/properties

    // Clear non-cascading FKs to profiles/auth.users that would block deletion
    await supabaseAdmin
      .from("webhook_endpoints")
      .update({ created_by: null })
      .eq("created_by", userId);

    await supabaseAdmin
      .from("profiles")
      .update({ approved_by: null })
      .eq("approved_by", userId);

    // activity_log has NO ACTION FK to profiles -> remove user history
    await supabaseAdmin
      .from("activity_log")
      .delete()
      .eq("user_id", userId);

    // conversations.sent_by NO ACTION -> nullify
    await supabaseAdmin
      .from("conversations")
      .update({ sent_by: null })
      .eq("sent_by", userId);

    // formularios.corretor_id NO ACTION -> nullify
    await supabaseAdmin
      .from("formularios")
      .update({ corretor_id: null })
      .eq("corretor_id", userId);

    // For action === "delete", also nullify direct refs (transfer/redistribute already handled)
    if (action === "delete") {
      await supabaseAdmin
        .from("leads")
        .update({ assigned_to: null })
        .eq("assigned_to", userId);

      await supabaseAdmin
        .from("empreendimentos")
        .update({ responsible_agent: null })
        .eq("responsible_agent", userId);
    }

    // Delete from user_permissions
    await supabaseAdmin
      .from("user_permissions")
      .delete()
      .eq("user_id", userId);

    // Delete from user_roles
    await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId);

    // Delete from profiles
    await supabaseAdmin
      .from("profiles")
      .delete()
      .eq("id", userId);

    // Delete from auth.users using Admin API
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (deleteError) {
      console.error("Error deleting from auth.users:", JSON.stringify(deleteError));
      throw new Error(
        "Erro ao excluir usuário do sistema de autenticação: " +
          (deleteError.message || "desconhecido")
      );
    }

    console.log(`User ${userId} deleted successfully`);

    // Dispatch webhook (multi-tenant scoped) — isolated try/catch
    if (resolvedTenantId) {
      try {
        console.log(`[delete-user] dispatching user.deleted for tenant=${resolvedTenantId}`);
        await dispatchTenantWebhook(supabaseAdmin, resolvedTenantId, "user.deleted", {
          user_uid: userId,
          email: profileSnapshot?.email || null,
          full_name: profileSnapshot?.full_name || null,
          phone: profileSnapshot?.phone || null,
          role: profileSnapshot?.role || null,
          tenant_id: resolvedTenantId,
          deleted_by: callerUser.id,
          action,
          transferred_to: transferToUserId ?? null,
          deleted_at: new Date().toISOString(),
        });
        console.log(`[delete-user] user.deleted dispatched`);
      } catch (whErr) {
        console.error(`[delete-user] webhook dispatch failed:`, whErr);
      }
    } else {
      console.warn(`[delete-user] no resolvedTenantId — skipping webhook`);
    }

    return new Response(
      JSON.stringify({ success: true, message: "Usuário excluído com sucesso" }),
      { 
        status: 200, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  } catch (error: any) {
    console.error("Error in delete-user function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 400, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
