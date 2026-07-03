-- Create api_keys table for managing API access
CREATE TABLE public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  key_hash text NOT NULL,
  key_preview text NOT NULL,
  permissions text[] NOT NULL DEFAULT ARRAY['leads', 'properties', 'construtoras', 'webhooks'],
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  last_used_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

-- Create webhook_logs table for auditing
CREATE TABLE public.webhook_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id uuid REFERENCES public.api_keys(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL,
  error_message text,
  response_data jsonb,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for api_keys (only admins can manage)
CREATE POLICY "Admins can manage api_keys"
ON public.api_keys
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view api_keys"
ON public.api_keys
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS Policies for webhook_logs (only admins can view)
CREATE POLICY "Admins can view webhook_logs"
ON public.webhook_logs
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System can insert webhook_logs"
ON public.webhook_logs
FOR INSERT
WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX idx_api_keys_key_hash ON public.api_keys(key_hash);
CREATE INDEX idx_webhook_logs_created_at ON public.webhook_logs(created_at DESC);
CREATE INDEX idx_webhook_logs_api_key_id ON public.webhook_logs(api_key_id);