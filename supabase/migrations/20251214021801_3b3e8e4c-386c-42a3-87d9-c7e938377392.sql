-- Add approval fields to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS is_approved boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES public.profiles(id);

-- Create user_permissions table for granular access control
CREATE TABLE IF NOT EXISTS public.user_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE (user_id, permission)
);

-- Enable RLS on user_permissions
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_permissions
CREATE POLICY "Admins can manage all permissions"
ON public.user_permissions
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view own permissions"
ON public.user_permissions
FOR SELECT
USING (user_id = auth.uid());

-- Update handle_new_user function to set is_approved = false and create corretor role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_count integer;
  is_first_user boolean;
BEGIN
  -- Check if this is the first user
  SELECT COUNT(*) INTO user_count FROM public.profiles;
  is_first_user := user_count = 0;

  -- Insert profile
  INSERT INTO public.profiles (id, full_name, email, role, is_approved)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'full_name', 'Usuário'),
    new.email,
    'corretor',
    is_first_user  -- First user is auto-approved
  );

  -- Insert user role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (
    new.id,
    CASE WHEN is_first_user THEN 'admin'::app_role ELSE 'corretor'::app_role END
  );

  -- If first user (admin), grant all permissions
  IF is_first_user THEN
    INSERT INTO public.user_permissions (user_id, permission)
    VALUES 
      (new.id, 'dashboard'),
      (new.id, 'leads'),
      (new.id, 'funil'),
      (new.id, 'imoveis'),
      (new.id, 'corretores'),
      (new.id, 'construtoras'),
      (new.id, 'api'),
      (new.id, 'usuarios');
  END IF;

  RETURN new;
END;
$$;