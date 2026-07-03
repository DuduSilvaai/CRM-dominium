-- 1. Permitir leitura pública de empreendimentos
CREATE POLICY "Public can view empreendimentos"
ON empreendimentos
FOR SELECT
TO anon
USING (true);

-- 2. Permitir leitura pública de dados básicos do corretor (para contato WhatsApp)
CREATE POLICY "Public can view agent profiles"
ON profiles
FOR SELECT
TO anon
USING (true);

-- 3. Permitir leitura pública de construtoras
CREATE POLICY "Public can view construtoras"
ON construtoras
FOR SELECT
TO anon
USING (true);