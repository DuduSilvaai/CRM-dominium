-- Add property_id field to leads table
ALTER TABLE public.leads 
ADD COLUMN property_id uuid REFERENCES public.empreendimentos(id);

-- Add index for better query performance
CREATE INDEX idx_leads_property_id ON public.leads(property_id);