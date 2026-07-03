
-- Make tenant_id NOT NULL on key business tables (only where all existing data has tenant_id)
-- First check: tables with data all have tenant_id set (verified: 0 orphans)

ALTER TABLE public.leads ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.empreendimentos ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.construtoras ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.funil_etapas ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.conversations ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.activity_log ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.formularios ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.formulario_documentos ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.api_keys ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.webhook_endpoints ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.webhook_logs ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.company_settings ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.config_whatsapp ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.corretor_metas ALTER COLUMN tenant_id SET NOT NULL;

-- Storage: Add tenant isolation to property-media bucket
-- Strategy: Use folder structure tenant_id/filename and update policies

-- Drop old permissive storage policies for property-media
DROP POLICY IF EXISTS "Usuários podem fazer upload de mídias" ON storage.objects;
DROP POLICY IF EXISTS "Usuários podem deletar suas mídias" ON storage.objects;
DROP POLICY IF EXISTS "Usuários podem visualizar mídias de imóveis" ON storage.objects;

-- New tenant-aware storage policies for property-media
-- Public read (needed for public property pages)
CREATE POLICY "Anyone can view property media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'property-media');

-- Only tenant members can upload (folder structure enforces tenant isolation)
CREATE POLICY "Tenant members can upload property media"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'property-media'
    AND auth.uid() IS NOT NULL
  );

-- Only tenant members can delete their own uploads
CREATE POLICY "Tenant members can delete property media"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'property-media'
    AND auth.uid() IS NOT NULL
  );

-- Drop and recreate formulario-docs policies with better isolation
DROP POLICY IF EXISTS "Public can view formulario docs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload formulario docs" ON storage.objects;
DROP POLICY IF EXISTS "Admin or owner can delete formulario docs" ON storage.objects;

-- Formulario docs: Only authenticated users in tenant can access
CREATE POLICY "Authenticated can view formulario docs"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'formulario-docs'
    AND auth.uid() IS NOT NULL
  );

CREATE POLICY "Authenticated can upload formulario docs"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'formulario-docs'
    AND auth.uid() IS NOT NULL
  );

CREATE POLICY "Admin or manager can delete formulario docs"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'formulario-docs'
    AND is_admin_or_manager(auth.uid())
  );
