-- Atualizar tabela empreendimentos com novos campos
ALTER TABLE empreendimentos 
ADD COLUMN IF NOT EXISTS title TEXT,
ADD COLUMN IF NOT EXISTS responsible_agent UUID REFERENCES profiles(id),
ADD COLUMN IF NOT EXISTS construction_company TEXT,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'disponivel',
ADD COLUMN IF NOT EXISTS price DECIMAL(12,2),
ADD COLUMN IF NOT EXISTS area DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS bedrooms INTEGER,
ADD COLUMN IF NOT EXISTS bathrooms INTEGER,
ADD COLUMN IF NOT EXISTS parking_spaces INTEGER,
ADD COLUMN IF NOT EXISTS construction_year INTEGER,
ADD COLUMN IF NOT EXISTS condo_fee DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS iptu DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS address TEXT,
ADD COLUMN IF NOT EXISTS city TEXT,
ADD COLUMN IF NOT EXISTS state TEXT,
ADD COLUMN IF NOT EXISTS postal_code TEXT,
ADD COLUMN IF NOT EXISTS latitude DECIMAL(10,8),
ADD COLUMN IF NOT EXISTS longitude DECIMAL(11,8),
ADD COLUMN IF NOT EXISTS media_urls TEXT[];

-- Criar bucket de storage para fotos e vídeos dos imóveis
INSERT INTO storage.buckets (id, name, public)
VALUES ('property-media', 'property-media', true)
ON CONFLICT (id) DO NOTHING;

-- Políticas de storage para property-media
CREATE POLICY "Usuários podem visualizar mídias de imóveis"
ON storage.objects FOR SELECT
USING (bucket_id = 'property-media');

CREATE POLICY "Usuários podem fazer upload de mídias"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'property-media' AND auth.uid() IS NOT NULL);

CREATE POLICY "Usuários podem deletar suas mídias"
ON storage.objects FOR DELETE
USING (bucket_id = 'property-media' AND auth.uid() IS NOT NULL);