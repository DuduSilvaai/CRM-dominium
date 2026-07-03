
-- Fix: Remove global unique index on phone_normalized
-- Replace with composite unique index (tenant_id, phone_normalized)
-- This allows the same phone number to exist in different companies
DROP INDEX IF EXISTS idx_leads_phone_normalized;
CREATE UNIQUE INDEX idx_leads_phone_normalized_per_tenant 
  ON public.leads(tenant_id, phone_normalized);
