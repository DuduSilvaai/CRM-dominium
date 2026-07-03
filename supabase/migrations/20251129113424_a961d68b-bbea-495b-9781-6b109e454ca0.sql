-- Add neighborhood field to empreendimentos table
ALTER TABLE public.empreendimentos 
ADD COLUMN IF NOT EXISTS neighborhood text;