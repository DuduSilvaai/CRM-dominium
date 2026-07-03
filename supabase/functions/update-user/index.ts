import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface UpdateUserBody {
  userId: string;
  tenantId: string;
  fullName?: string;
  phone?: string | null;
  email?: string;
}

function isEmailConflictMessage(message: string) {
  const lower = message.toLowerCase();
  return (
    lower.includes("already been registered") ||
    lower.includes("already registered") ||
    lower.includes("duplicate key") ||
    lower.includes("users_email_partial_key")
  );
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

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Não autorizado");
    const token = authHeader.replace("Bearer ", "");
    const { data: { user: caller }, error: authErr } =
      await supabaseAdmin.auth.getUser(token);
    if (authErr || !caller) throw new Error("Não autorizado");

    const body: UpdateUserBody = await req.json();
    const normalizedEmail = body.email?.trim().toLowerCase();
    const { userId, tenantId, fullName, phone } = body;
    const email = normalizedEmail;
    if (!userId || !tenantId) throw new Error("userId e tenantId são obrigatórios");

    // Authorize: platform admin or tenant admin
    const { data: isPlatform } = await supabaseAdmin.rpc("is_platform_admin", {
      _user_id: caller.id,
    });
    let authorized = !!isPlatform;
    if (!authorized) {
      const { data: tm } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", caller.id)
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .maybeSingle();
      if (tm?.role === "admin") authorized = true;
    }
    if (!authorized) throw new Error("Apenas administradores podem editar usuários");

    // Fetch current auth user to avoid no-op email updates that trigger
    // the users_email_partial_key unique constraint on Supabase.
    const { data: existing } = await supabaseAdmin.auth.admin.getUserById(userId);
    const currentEmail = existing?.user?.email?.toLowerCase() ?? null;

    const authPatch: any = {};
    if (email && email.toLowerCase() !== currentEmail) {
      const { data: matchingUsers, error: listUsersError } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

      if (listUsersError) {
        throw new Error("Erro ao validar email informado");
      }

      const conflictingUser = matchingUsers.users.find(
        (user) => user.id !== userId && user.email?.toLowerCase() === email
      );

      if (conflictingUser) {
        throw new Error("Este email já está em uso por outro usuário");
      }

      authPatch.email = email;
      authPatch.email_confirm = true;
    }
    if (fullName) {
      authPatch.user_metadata = { full_name: fullName };
    }
    if (Object.keys(authPatch).length > 0) {
      const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
        userId,
        authPatch
      );
      if (updErr) {
        const code = (updErr as any).code;
        const msg = (updErr as any).message || "";
        const lower = msg.toLowerCase();
        if (code === "email_exists" || isEmailConflictMessage(lower)) {
          throw new Error("Este email já está em uso por outro usuário");
        }
        throw new Error("Erro ao atualizar autenticação: " + msg);
      }
    }

    // Update profile
    const profilePatch: any = {};
    if (fullName !== undefined) profilePatch.full_name = fullName;
    if (phone !== undefined) profilePatch.phone = phone || null;
    if (email !== undefined) profilePatch.email = email;
    if (Object.keys(profilePatch).length > 0) {
      const { error: pErr } = await supabaseAdmin
        .from("profiles")
        .update(profilePatch)
        .eq("id", userId);
      if (pErr) throw new Error("Erro ao atualizar perfil: " + pErr.message);
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("update-user error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
