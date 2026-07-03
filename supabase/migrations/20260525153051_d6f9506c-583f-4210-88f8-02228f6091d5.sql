UPDATE public.lead_import_batches
SET status = 'cancelled', cancel_requested = true
WHERE id IN (
  '26f220f0-0c7e-43b7-af99-0852a5c09c71',
  'df6e0635-73d1-47a4-874b-40eaa0f63959',
  '2535230d-8daa-4beb-95a6-af700fbb3d3f',
  '32703959-0a7c-4f97-b8e9-5a7084636f36'
);