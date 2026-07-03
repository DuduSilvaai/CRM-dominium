-- Add bairro column to construtoras table
ALTER TABLE public.construtoras ADD COLUMN IF NOT EXISTS bairro text;