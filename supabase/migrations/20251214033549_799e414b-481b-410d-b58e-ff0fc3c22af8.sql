-- Create user notification settings table
CREATE TABLE public.user_notification_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL,
  email_new_lead BOOLEAN DEFAULT true,
  email_lead_assigned BOOLEAN DEFAULT true,
  email_daily_report BOOLEAN DEFAULT false,
  push_new_lead BOOLEAN DEFAULT true,
  push_messages BOOLEAN DEFAULT true,
  push_reminders BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_notification_settings ENABLE ROW LEVEL SECURITY;

-- Users can view their own settings
CREATE POLICY "Users can view own notification settings"
ON public.user_notification_settings
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own settings
CREATE POLICY "Users can insert own notification settings"
ON public.user_notification_settings
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own settings
CREATE POLICY "Users can update own notification settings"
ON public.user_notification_settings
FOR UPDATE
USING (auth.uid() = user_id);

-- Add slug column to funil_etapas for dynamic mapping
ALTER TABLE public.funil_etapas ADD COLUMN IF NOT EXISTS slug TEXT;

-- Update existing stages with slugs based on name
UPDATE public.funil_etapas SET slug = 
  CASE name
    WHEN 'Novo Lead' THEN 'novo'
    WHEN 'Contato Inicial' THEN 'contato'
    WHEN 'Qualificação' THEN 'qualificacao'
    WHEN 'Visita' THEN 'visita'
    WHEN 'Proposta' THEN 'proposta'
    WHEN 'Negociação' THEN 'negociacao'
    WHEN 'Fechamento' THEN 'fechamento'
    ELSE lower(regexp_replace(name, '[^a-zA-Z0-9]', '', 'g'))
  END
WHERE slug IS NULL;

-- Create trigger for updated_at
CREATE TRIGGER update_user_notification_settings_updated_at
BEFORE UPDATE ON public.user_notification_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();