-- Add responsible person fields to construtoras table
ALTER TABLE public.construtoras 
ADD COLUMN IF NOT EXISTS responsavel_nome text,
ADD COLUMN IF NOT EXISTS responsavel_telefone text;

-- Drop existing restrictive policies for construtoras
DROP POLICY IF EXISTS "Managers can manage construtoras" ON public.construtoras;
DROP POLICY IF EXISTS "Managers can update construtoras" ON public.construtoras;
DROP POLICY IF EXISTS "Managers can delete construtoras" ON public.construtoras;

-- Create new policies that also check for 'construtoras' permission
CREATE POLICY "Users with permission can insert construtoras"
ON public.construtoras
FOR INSERT
WITH CHECK (
  is_admin_or_manager(auth.uid()) 
  OR has_permission(auth.uid(), 'construtoras')
);

CREATE POLICY "Users with permission can update construtoras"
ON public.construtoras
FOR UPDATE
USING (
  is_admin_or_manager(auth.uid()) 
  OR has_permission(auth.uid(), 'construtoras')
);

CREATE POLICY "Users with permission can delete construtoras"
ON public.construtoras
FOR DELETE
USING (
  is_admin_or_manager(auth.uid()) 
  OR has_permission(auth.uid(), 'construtoras')
);