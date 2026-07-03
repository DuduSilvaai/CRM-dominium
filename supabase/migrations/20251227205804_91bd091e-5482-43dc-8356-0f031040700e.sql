-- Update funil_etapas to add proper slugs based on name
UPDATE funil_etapas SET slug = 'qualificacao' WHERE name = 'Qualificação' AND (slug IS NULL OR slug = '');
UPDATE funil_etapas SET slug = 'documentacao' WHERE name = 'Documentação' AND (slug IS NULL OR slug = '');
UPDATE funil_etapas SET slug = 'aprovados' WHERE name = 'Aprovados' AND (slug IS NULL OR slug = '');
UPDATE funil_etapas SET slug = 'condicionados' WHERE name = 'Condicionados' AND (slug IS NULL OR slug = '');
UPDATE funil_etapas SET slug = 'reprovados' WHERE name = 'Reprovados' AND (slug IS NULL OR slug = '');
UPDATE funil_etapas SET slug = 'nome_sujo' WHERE name = 'Nome sujo' AND (slug IS NULL OR slug = '');
UPDATE funil_etapas SET slug = 'fechados' WHERE name = 'Fechados' AND (slug IS NULL OR slug = '');

-- Fix leads.stage values to match the slugs
-- Convert "Qualificação" to "qualificacao"
UPDATE leads SET stage = 'qualificacao' WHERE stage = 'Qualificação';

-- For leads with stage "novo" that doesn't exist, move to first stage (qualificacao)
UPDATE leads SET stage = 'qualificacao' WHERE stage = 'novo';