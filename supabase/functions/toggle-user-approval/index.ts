import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Não autorizado");

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: authError } =
      await supabaseAdmin.auth.getUser(token);
    if (authError || !callerUser) throw new Error("Não autorizado");

    const { userId, approve, tenantId } = await req.json();
    if (!userId || typeof approve !== "boolean" || !tenantId) {
      throw new Error("userId, approve e tenantId são obrigatórios");
    }

    // Authorization: platform admin OR tenant admin
    const { data: isPlatform } = await supabaseAdmin.rpc("is_platform_admin", {
      _user_id: callerUser.id,
    });

    if (!isPlatform) {
      const { data: member } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", callerUser.id)
        .eq("tenant_id", tenantId)
        .single();

      if (member?.role !== "admin") {
        throw new Error("Apenas administradores podem alterar aprovação");
      }
    }

    // Get profile snapshot for webhook payload
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("full_name, email, phone, role")
      .eq("id", userId)
      .single();

    // Update profile approval
    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        is_approved: approve,
        approved_at: approve ? new Date().toISOString() : null,
        approved_by: approve ? callerUser.id : null,
      })
      .eq("id", userId);

    if (updateError) throw updateError;

    // If approving, set default permissions based on tenant role
    if (approve) {
      const { data: memberRole } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", userId)
        .eq("tenant_id", tenantId)
        .single();

      const role = memberRole?.role || "corretor";
      const DEFAULTS: Record<string, string[]> = {
        admin: ["dashboard", "leads", "funil", "formularios", "imoveis", "corretores", "construtoras", "api", "usuarios", "delete_leads"],
        gerente: ["dashboard", "leads", "funil", "formularios", "imoveis", "corretores", "construtoras", "delete_leads"],
        corretor: ["dashboard", "leads", "funil", "formularios", "imoveis"],
        correspondente: ["formularios"],
      };
      const perms = DEFAULTS[role] || DEFAULTS.corretor;

      await supabaseAdmin.from("user_permissions").delete().eq("user_id", userId);
      await supabaseAdmin
        .from("user_permissions")
        .insert(perms.map((p) => ({ user_id: userId, permission: p })));
    }

    // Dispatch webhook
    const event = approve ? "user.approved" : "user.deactivated";
    await dispatchTenantWebhook(supabaseAdmin, tenantId, event, {
      user_uid: userId,
      email: profile?.email || null,
      full_name: profile?.full_name || null,
      phone: profile?.phone || null,
      role: profile?.role || null,
      tenant_id: tenantId,
      changed_by: callerUser.id,
      changed_at: new Date().toISOString(),
    });

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error in toggle-user-approval:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
