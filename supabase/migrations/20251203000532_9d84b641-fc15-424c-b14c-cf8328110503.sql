-- Add status and deal_value columns to leads table
ALTER TABLE public.leads 
ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
ADD COLUMN IF NOT EXISTS deal_value numeric DEFAULT NULL,
ADD COLUMN IF NOT EXISTS closed_at timestamp with time zone DEFAULT NULL;

-- Add check constraint for status values
ALTER TABLE public.leads 
ADD CONSTRAINT leads_status_check CHECK (status IN ('active', 'won', 'lost'));

-- Create index for status filtering
CREATE INDEX IF NOT EXISTS idx_leads_status ON public.leads(status);