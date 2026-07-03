
-- Drop existing FKs if they exist, then recreate with CASCADE
ALTER TABLE public.formularios DROP CONSTRAINT IF EXISTS formularios_lead_id_fkey;
ALTER TABLE public.formularios ADD CONSTRAINT formularios_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE CASCADE;

ALTER TABLE public.formulario_documentos DROP CONSTRAINT IF EXISTS formulario_documentos_formulario_id_fkey;
ALTER TABLE public.formulario_documentos ADD CONSTRAINT formulario_documentos_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES public.formularios(id) ON DELETE CASCADE;
