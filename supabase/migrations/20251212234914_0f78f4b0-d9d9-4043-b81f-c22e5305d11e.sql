-- 1. Create app_role enum type
CREATE TYPE public.app_role AS ENUM ('admin', 'gerente', 'corretor');

-- 2. Create user_roles table
CREATE TABLE public.user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- 3. Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 4. Create security definer function for role checks
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- 5. Create function to check if user is admin or gerente
CREATE OR REPLACE FUNCTION public.is_admin_or_manager(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin', 'gerente')
  )
$$;

-- 6. Migrate existing roles from profiles to user_roles
INSERT INTO public.user_roles (user_id, role)
SELECT id, role::app_role
FROM public.profiles
WHERE role IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;

-- 7. RLS policies for user_roles table
CREATE POLICY "Users can view own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can manage all roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 8. Fix profiles table - restrict to authenticated users only
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;
CREATE POLICY "Authenticated users can view profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

-- 9. Fix config_whatsapp table - restrict to admins only
DROP POLICY IF EXISTS "Users can view whatsapp config" ON public.config_whatsapp;
DROP POLICY IF EXISTS "Admins can manage whatsapp config" ON public.config_whatsapp;

CREATE POLICY "Admins can view whatsapp config"
ON public.config_whatsapp
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage whatsapp config"
ON public.config_whatsapp
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 10. Fix leads table - restrict based on assignment and role
DROP POLICY IF EXISTS "Users can view all leads" ON public.leads;
DROP POLICY IF EXISTS "Users can create leads" ON public.leads;
DROP POLICY IF EXISTS "Users can update all leads" ON public.leads;
DROP POLICY IF EXISTS "Users can delete leads" ON public.leads;

-- SELECT: Users see their assigned leads, admins/managers see all
CREATE POLICY "Users can view assigned leads"
ON public.leads
FOR SELECT
TO authenticated
USING (
  assigned_to = auth.uid()
  OR public.is_admin_or_manager(auth.uid())
  OR assigned_to IS NULL
);

-- INSERT: All authenticated users can create leads
CREATE POLICY "Authenticated users can create leads"
ON public.leads
FOR INSERT
TO authenticated
WITH CHECK (true);

-- UPDATE: Users can update their assigned leads, admins can update all
CREATE POLICY "Users can update assigned leads"
ON public.leads
FOR UPDATE
TO authenticated
USING (
  assigned_to = auth.uid()
  OR public.is_admin_or_manager(auth.uid())
);

-- DELETE: Only admins can delete leads
CREATE POLICY "Admins can delete leads"
ON public.leads
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));