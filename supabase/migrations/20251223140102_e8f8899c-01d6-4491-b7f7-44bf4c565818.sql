-- Update slugs for all funnel stages
UPDATE funil_etapas SET slug = 'novo' WHERE name = 'Novo Lead';
UPDATE funil_etapas SET slug = 'qualificacao' WHERE name = 'Qualificação';
UPDATE funil_etapas SET slug = 'aprovados' WHERE name = 'Aprovados';
UPDATE funil_etapas SET slug = 'condicional' WHERE name = 'Condicional';
UPDATE funil_etapas SET slug = 'reprovados' WHERE name = 'Reprovados';
UPDATE funil_etapas SET slug = 'nome_sujo' WHERE name = 'Nome Sujo';
UPDATE funil_etapas SET slug = 'fechados' WHERE name = 'Fechados';

-- Fix existing leads with inconsistent stage values
UPDATE leads SET stage = 'novo' WHERE stage IN ('Novo Lead', 'Novo', 'novo lead');
UPDATE leads SET stage = 'qualificacao' WHERE stage IN ('Qualificação', 'qualificação', 'Qualificacao');
UPDATE leads SET stage = 'aprovados' WHERE stage IN ('Aprovados', 'Aprovado');
UPDATE leads SET stage = 'condicional' WHERE stage IN ('Condicional');
UPDATE leads SET stage = 'reprovados' WHERE stage IN ('Reprovados', 'Reprovado');
UPDATE leads SET stage = 'nome_sujo' WHERE stage IN ('Nome Sujo', 'nome sujo');
UPDATE leads SET stage = 'fechados' WHERE stage IN ('Fechados', 'Fechado');