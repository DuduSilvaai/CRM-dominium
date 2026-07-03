
-- Create trigger on auth.users to auto-create profiles
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for existing users that don't have one
INSERT INTO public.profiles (id, full_name, email, role, is_approved)
SELECT 
  u.id,
  COALESCE(u.raw_user_meta_data->>'full_name', 'Usuário'),
  u.email,
  COALESCE(tm.role::text, 'corretor'),
  true
FROM auth.users u
LEFT JOIN public.tenant_members tm ON tm.user_id = u.id
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
ON CONFLICT (id) DO NOTHING;

-- Backfill user_roles for existing users that don't have one
INSERT INTO public.user_roles (user_id, role)
SELECT 
  u.id,
  COALESCE(tm.role, 'corretor'::app_role)
FROM auth.users u
LEFT JOIN public.tenant_members tm ON tm.user_id = u.id
WHERE NOT EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = u.id)
ON CONFLICT (user_id, role) DO NOTHING;

-- Also add INSERT policy on profiles so the trigger can insert
CREATE POLICY "Trigger can insert profiles"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id OR is_platform_admin(auth.uid()));
