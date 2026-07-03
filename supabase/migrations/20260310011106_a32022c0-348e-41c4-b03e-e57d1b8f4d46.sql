
-- Add platform admin policies to user_permissions table
CREATE POLICY "Platform admin full access user_permissions"
ON public.user_permissions FOR ALL
TO authenticated
USING (is_platform_admin(auth.uid()));

-- Add platform admin policies to user_roles table
CREATE POLICY "Platform admin full access user_roles"
ON public.user_roles FOR ALL
TO authenticated
USING (is_platform_admin(auth.uid()));
