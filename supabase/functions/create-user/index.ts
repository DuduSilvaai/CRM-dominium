import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchTenantWebhook } from "../_shared/dispatch-webhook.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CreateUserRequest {
  email: string;
  fullName: string;
  phone?: string;
  role: "admin" | "gerente" | "corretor";
  permissions: string[];
  password?: string;
  mustChangePassword?: boolean;
  generatePassword?: boolean;
}

function generateStrongPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*?";
  const all = upper + lower + digits + symbols;
  const rand = (set: string) => set[Math.floor(Math.random() * set.length)];
  let pwd = rand(upper) + rand(lower) + rand(digits) + rand(symbols);
  for (let i = pwd.length; i < length; i++) pwd += rand(all);
  return pwd.split("").sort(() => Math.random() - 0.5).join("");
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

    const { email, fullName, phone, role, permissions, password, tenantId, mustChangePassword, generatePassword }: CreateUserRequest & { tenantId: string } = await req.json();

    if (!tenantId) {
      throw new Error("tenantId é obrigatório");
    }

    // Check if caller is admin in this tenant OR platform admin
    const { data: platformCheck } = await supabaseAdmin.rpc("is_platform_admin", { _user_id: callerUser.id });
    
    if (!platformCheck) {
      const { data: memberData } = await supabaseAdmin
        .from("tenant_members")
        .select("role")
        .eq("user_id", callerUser.id)
        .eq("tenant_id", tenantId)
        .single();

      if (memberData?.role !== "admin") {
        throw new Error("Apenas administradores podem criar usuários");
      }
    }

    if (!email || !fullName) {
      throw new Error("Email e nome são obrigatórios");
    }

    // Check user limit for this tenant
    const { data: tenantData } = await supabaseAdmin
      .from("tenants")
      .select("max_users")
      .eq("id", tenantId)
      .single();

    const maxUsers = tenantData?.max_users ?? 5;

    const { count: currentCount } = await supabaseAdmin
      .from("tenant_members")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("is_active", true);

    if ((currentCount || 0) >= maxUsers) {
      throw new Error(`Limite de ${maxUsers} usuários atingido para esta empresa. Entre em contato com o administrador da plataforma.`);
    }

    // Create user via Admin API (doesn't affect caller session)
    const createUserData: any = {
      email,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    };

    // If password provided, use it; if generatePassword, create strong one; otherwise random temp
    let generatedPassword: string | null = null;
    if (password) {
      createUserData.password = password;
    } else if (generatePassword) {
      generatedPassword = generateStrongPassword(12);
      createUserData.password = generatedPassword;
    } else {
      createUserData.password = crypto.randomUUID() + "A1!";
    }

    let { data: authData, error: createError } = await supabaseAdmin.auth.admin.createUser(createUserData);
    let reusedExisting = false;

    if (createError) {
      const isEmailExists =
        (createError as any).code === "email_exists" ||
        createError.message?.toLowerCase().includes("already been registered") ||
        createError.message?.toLowerCase().includes("already registered");

      if (isEmailExists) {
        // Try to reuse an orphan auth user (no active tenant_member link)
        console.log(`Email ${email} already exists in auth.users — checking for orphan...`);
        const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
        const existing = list?.users?.find(
          (u) => u.email?.toLowerCase() === email.toLowerCase()
        );

        if (!existing) {
          throw new Error("Este email já está cadastrado");
        }

        const { data: existingLinks } = await supabaseAdmin
          .from("tenant_members")
          .select("tenant_id, is_active")
          .eq("user_id", existing.id)
          .eq("is_active", true);

        if (existingLinks && existingLinks.length > 0) {
          throw new Error("Este email já pertence a outra empresa ativa.");
        }

        // Reuse the orphan: optionally reset password, then continue with profile/tenant_member setup
        if (createUserData.password) {
          await supabaseAdmin.auth.admin.updateUserById(existing.id, {
            password: createUserData.password,
            user_metadata: { full_name: fullName },
            email_confirm: true,
          });
        }
        authData = { user: existing } as any;
        reusedExisting = true;
        console.log(`Reusing orphan auth user ${existing.id}`);
      } else {
        console.error("Error creating user:", createError);
        throw createError;
      }
    }

    if (!authData?.user) {
      throw new Error("Erro ao criar usuário");
    }

    const userId = authData.user.id;
    console.log(`User ready with ID: ${userId} (reused=${reusedExisting})`);

    // Ensure profile exists (fallback if trigger didn't fire) and update fields
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .upsert({
        id: userId,
        full_name: fullName,
        email: email,
        role: role,
        is_approved: true,
        approved_at: new Date().toISOString(),
        approved_by: callerUser.id,
        phone: phone || null,
        must_change_password: !!mustChangePassword,
      }, { onConflict: "id" });

    if (profileError) {
      console.error("Error upserting profile:", profileError);
      throw new Error("Erro ao criar perfil do usuário: " + profileError.message);
    }

    // Add user as tenant member
    const { error: memberError } = await supabaseAdmin
      .from("tenant_members")
      .insert({
        tenant_id: tenantId,
        user_id: userId,
        role: role,
      });

    if (memberError) {
      console.error("Error inserting tenant member:", memberError);
      throw new Error("Erro ao adicionar membro ao tenant: " + memberError.message);
    }

    // Delete existing roles then insert correct one
    await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId);

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role });

    if (roleError) {
      console.error("Error inserting user role:", roleError);
    }

    // Set permissions (if not admin)
    if (role !== "admin" && permissions.length > 0) {
      // Delete any existing permissions
      await supabaseAdmin
        .from("user_permissions")
        .delete()
        .eq("user_id", userId);

      // Insert new permissions
      await supabaseAdmin
        .from("user_permissions")
        .insert(permissions.map(p => ({ user_id: userId, permission: p })));
    }

    // If no password was provided, send password reset email
    if (!password) {
      console.log(`Sending password reset email to: ${email}`);
      const { error: resetError } = await supabaseAdmin.auth.admin.generateLink({
        type: "recovery",
        email,
      });

      if (resetError) {
        console.error("Error sending reset email:", resetError);
      }
    }

    // Dispatch webhooks (user.created and user.approved since user is auto-approved)
    const userPayload = {
      user_uid: userId,
      email,
      full_name: fullName,
      phone: phone || null,
      role,
      permissions,
      tenant_id: tenantId,
      created_by: callerUser.id,
      created_at: new Date().toISOString(),
    };
    try {
      console.log(`[create-user] dispatching user.created for tenant=${tenantId} user=${userId}`);
      await dispatchTenantWebhook(supabaseAdmin, tenantId, "user.created", userPayload);
      console.log(`[create-user] user.created dispatched`);
    } catch (whErr) {
      console.error(`[create-user] user.created dispatch failed:`, whErr);
    }
    try {
      console.log(`[create-user] dispatching user.approved for tenant=${tenantId} user=${userId}`);
      await dispatchTenantWebhook(supabaseAdmin, tenantId, "user.approved", userPayload);
      console.log(`[create-user] user.approved dispatched`);
    } catch (whErr) {
      console.error(`[create-user] user.approved dispatch failed:`, whErr);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        userId,
        generatedPassword: generatedPassword && platformCheck ? generatedPassword : undefined,
        message: password ? "Usuário criado com senha definida" : "Usuário criado."
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  } catch (error: any) {
    console.error("Error in create-user function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 400, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
