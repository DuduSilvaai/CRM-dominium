
-- Add max_users column to tenants
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS max_users integer NOT NULL DEFAULT 5;

-- Create is_platform_admin function
CREATE OR REPLACE FUNCTION public.is_platform_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = _user_id
    AND email IN ('joao.deus@itec.edu.br')
  )
$$;

-- Platform admin can view ALL tenants
CREATE POLICY "Platform admin can view all tenants"
ON public.tenants
FOR SELECT
TO authenticated
USING (public.is_platform_admin(auth.uid()));

-- Platform admin can update ALL tenants
CREATE POLICY "Platform admin can update all tenants"
ON public.tenants
FOR UPDATE
TO authenticated
USING (public.is_platform_admin(auth.uid()))
WITH CHECK (public.is_platform_admin(auth.uid()));

-- Platform admin can view all tenant_members
CREATE POLICY "Platform admin can view all tenant_members"
ON public.tenant_members
FOR SELECT
TO authenticated
USING (public.is_platform_admin(auth.uid()));

-- Platform admin can view all profiles
CREATE POLICY "Platform admin can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (public.is_platform_admin(auth.uid()));
