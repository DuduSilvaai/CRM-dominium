-- Fix: Restrict company_settings to authenticated users only
DROP POLICY IF EXISTS "Everyone can view company settings" ON company_settings;

CREATE POLICY "Authenticated users can view company settings"
ON company_settings FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);