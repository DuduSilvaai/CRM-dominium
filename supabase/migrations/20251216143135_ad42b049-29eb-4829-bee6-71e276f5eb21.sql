-- Phase 1: Duplicate Lead Prevention

-- Add phone_normalized column
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS phone_normalized text;

-- Create function to normalize phone numbers (digits only)
CREATE OR REPLACE FUNCTION public.normalize_phone(phone text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  RETURN regexp_replace(phone, '[^0-9]', '', 'g');
END;
$$;

-- Create trigger function to auto-normalize phone on insert/update
CREATE OR REPLACE FUNCTION public.normalize_lead_phone()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.phone_normalized := public.normalize_phone(NEW.phone);
  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS normalize_lead_phone_trigger ON public.leads;
CREATE TRIGGER normalize_lead_phone_trigger
  BEFORE INSERT OR UPDATE OF phone ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_lead_phone();

-- Update existing records
UPDATE public.leads SET phone_normalized = public.normalize_phone(phone) WHERE phone_normalized IS NULL;

-- Create unique index on normalized phone
CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_phone_normalized ON public.leads(phone_normalized);