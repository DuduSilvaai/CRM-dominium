-- Adicionar permissão "dashboard" a todos os corretores aprovados que não possuem essa permissão
INSERT INTO user_permissions (user_id, permission)
SELECT p.id, 'dashboard'
FROM profiles p
JOIN user_roles ur ON ur.user_id = p.id
WHERE ur.role = 'corretor' 
  AND p.is_approved = true
  AND NOT EXISTS (
    SELECT 1 FROM user_permissions up 
    WHERE up.user_id = p.id AND up.permission = 'dashboard'
  );

-- Também adicionar as outras permissões padrão para corretores que não as têm
INSERT INTO user_permissions (user_id, permission)
SELECT p.id, 'leads'
FROM profiles p
JOIN user_roles ur ON ur.user_id = p.id
WHERE ur.role = 'corretor' 
  AND p.is_approved = true
  AND NOT EXISTS (
    SELECT 1 FROM user_permissions up 
    WHERE up.user_id = p.id AND up.permission = 'leads'
  );

INSERT INTO user_permissions (user_id, permission)
SELECT p.id, 'funil'
FROM profiles p
JOIN user_roles ur ON ur.user_id = p.id
WHERE ur.role = 'corretor' 
  AND p.is_approved = true
  AND NOT EXISTS (
    SELECT 1 FROM user_permissions up 
    WHERE up.user_id = p.id AND up.permission = 'funil'
  );

INSERT INTO user_permissions (user_id, permission)
SELECT p.id, 'imoveis'
FROM profiles p
JOIN user_roles ur ON ur.user_id = p.id
WHERE ur.role = 'corretor' 
  AND p.is_approved = true
  AND NOT EXISTS (
    SELECT 1 FROM user_permissions up 
    WHERE up.user_id = p.id AND up.permission = 'imoveis'
  );