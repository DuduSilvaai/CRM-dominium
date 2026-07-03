
-- Add corretor_id column
ALTER TABLE public.formularios ADD COLUMN corretor_id uuid REFERENCES public.profiles(id);

-- Migrate existing status values to new names
UPDATE public.formularios SET status = 'formularios' WHERE status = 'pendente';
UPDATE public.formularios SET status = 'enviado' WHERE status = 'em_analise';
UPDATE public.formularios SET status = 'inconforme' WHERE status = 'aprovado';
UPDATE public.formularios SET status = 'assinados' WHERE status = 'rejeitado';

-- Drop old SELECT policy and recreate to include corretor_id
DROP POLICY IF EXISTS "Admin/Gerente/Correspondente can view all formularios" ON public.formularios;

CREATE POLICY "Admin/Gerente/Correspondente can view all formularios"
ON public.formularios
FOR SELECT
USING (
  is_admin_or_manager(auth.uid())
  OR is_correspondente(auth.uid())
  OR created_by = auth.uid()
  OR corretor_id = auth.uid()
);
