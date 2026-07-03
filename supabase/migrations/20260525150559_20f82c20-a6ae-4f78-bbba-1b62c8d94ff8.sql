
ALTER TABLE public.lead_import_batches
  ADD COLUMN IF NOT EXISTS cancel_requested boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pause_requested boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS resume_cursor integer NOT NULL DEFAULT 0;
