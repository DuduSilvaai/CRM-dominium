-- Create formularios table
CREATE TABLE public.formularios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
  empreendimento_id UUID REFERENCES public.empreendimentos(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  
  -- Snapshot do lead no momento da criação
  lead_name TEXT NOT NULL,
  lead_phone TEXT NOT NULL,
  lead_email TEXT,
  lead_property_type TEXT,
  lead_price_range TEXT,
  lead_interest TEXT,
  
  -- Status e controle
  status TEXT NOT NULL DEFAULT 'pendente',
  notes TEXT,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create formulario_documentos table
CREATE TABLE public.formulario_documentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  formulario_id UUID NOT NULL REFERENCES public.formularios(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT,
  file_size INTEGER,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create storage bucket for documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('formulario-docs', 'formulario-docs', true);

-- Enable RLS on tables
ALTER TABLE public.formularios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formulario_documentos ENABLE ROW LEVEL SECURITY;

-- Create helper function to check if user is correspondente
CREATE OR REPLACE FUNCTION public.is_correspondente(_user_id uuid)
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
      AND role = 'correspondente'
  )
$$;

-- RLS Policies for formularios table

-- SELECT: Admin/Gerente/Correspondente see all, Corretor sees only their own
CREATE POLICY "Admin/Gerente/Correspondente can view all formularios"
ON public.formularios
FOR SELECT
USING (
  is_admin_or_manager(auth.uid()) OR 
  is_correspondente(auth.uid()) OR
  created_by = auth.uid()
);

-- INSERT: Admin/Gerente/Corretor can create
CREATE POLICY "Admin/Gerente/Corretor can create formularios"
ON public.formularios
FOR INSERT
WITH CHECK (
  is_admin_or_manager(auth.uid()) OR
  (has_role(auth.uid(), 'corretor') AND created_by = auth.uid())
);

-- UPDATE: Admin/Gerente can update all, Corretor can update their own, Correspondente can update status
CREATE POLICY "Admin/Gerente can update all formularios"
ON public.formularios
FOR UPDATE
USING (is_admin_or_manager(auth.uid()));

CREATE POLICY "Corretor can update own formularios"
ON public.formularios
FOR UPDATE
USING (has_role(auth.uid(), 'corretor') AND created_by = auth.uid());

CREATE POLICY "Correspondente can update formularios status"
ON public.formularios
FOR UPDATE
USING (is_correspondente(auth.uid()));

-- DELETE: Admin/Gerente can delete all, Corretor can delete their own
CREATE POLICY "Admin/Gerente can delete all formularios"
ON public.formularios
FOR DELETE
USING (is_admin_or_manager(auth.uid()));

CREATE POLICY "Corretor can delete own formularios"
ON public.formularios
FOR DELETE
USING (has_role(auth.uid(), 'corretor') AND created_by = auth.uid());

-- RLS Policies for formulario_documentos table

-- SELECT: Anyone who can see the formulario can see its documents
CREATE POLICY "Users can view documents of accessible formularios"
ON public.formulario_documentos
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.formularios f
    WHERE f.id = formulario_id
    AND (
      is_admin_or_manager(auth.uid()) OR 
      is_correspondente(auth.uid()) OR
      f.created_by = auth.uid()
    )
  )
);

-- INSERT: Anyone who can see the formulario can upload documents
CREATE POLICY "Users can upload documents to accessible formularios"
ON public.formulario_documentos
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.formularios f
    WHERE f.id = formulario_id
    AND (
      is_admin_or_manager(auth.uid()) OR 
      is_correspondente(auth.uid()) OR
      f.created_by = auth.uid()
    )
  )
);

-- DELETE: Admin/Gerente can delete any, Corretor can delete from their own formularios
CREATE POLICY "Admin/Gerente can delete any documents"
ON public.formulario_documentos
FOR DELETE
USING (is_admin_or_manager(auth.uid()));

CREATE POLICY "Corretor can delete documents from own formularios"
ON public.formulario_documentos
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.formularios f
    WHERE f.id = formulario_id
    AND has_role(auth.uid(), 'corretor')
    AND f.created_by = auth.uid()
  )
);

-- Storage policies for formulario-docs bucket

-- Public can view files
CREATE POLICY "Public can view formulario docs"
ON storage.objects
FOR SELECT
USING (bucket_id = 'formulario-docs');

-- Authenticated users can upload files
CREATE POLICY "Authenticated users can upload formulario docs"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'formulario-docs' AND auth.uid() IS NOT NULL);

-- Admin or owner can delete files
CREATE POLICY "Admin or owner can delete formulario docs"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'formulario-docs' AND 
  (is_admin_or_manager(auth.uid()) OR auth.uid()::text = (storage.foldername(name))[1])
);

-- Create trigger for updated_at on formularios
CREATE TRIGGER update_formularios_updated_at
BEFORE UPDATE ON public.formularios
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_formularios_created_by ON public.formularios(created_by);
CREATE INDEX idx_formularios_empreendimento_id ON public.formularios(empreendimento_id);
CREATE INDEX idx_formularios_status ON public.formularios(status);
CREATE INDEX idx_formulario_documentos_formulario_id ON public.formulario_documentos(formulario_id);