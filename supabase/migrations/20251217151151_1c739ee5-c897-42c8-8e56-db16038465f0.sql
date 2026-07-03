-- 1. Remover políticas antigas que podem estar com problemas
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can view own roles" ON user_roles;
DROP POLICY IF EXISTS "Users can view own permissions" ON user_permissions;

-- 2. Recriar política para profiles - usuários autenticados verem próprio perfil
CREATE POLICY "Users can view own profile"
ON profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- 3. Recriar política para user_roles - usuários autenticados verem próprias roles
CREATE POLICY "Users can view own roles"
ON user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- 4. Recriar política para user_permissions - usuários autenticados verem próprias permissões
CREATE POLICY "Users can view own permissions"
ON user_permissions
FOR SELECT
TO authenticated
USING (user_id = auth.uid());