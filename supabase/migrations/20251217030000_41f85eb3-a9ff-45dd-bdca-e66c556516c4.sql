-- Passo 1: Popular slugs nas etapas do funil
UPDATE funil_etapas SET slug = 'novo' WHERE name = 'Novo Lead' AND slug IS NULL;
UPDATE funil_etapas SET slug = 'contato' WHERE name = 'Contato Inicial' AND slug IS NULL;
UPDATE funil_etapas SET slug = 'qualificacao' WHERE name = 'Qualificação' AND slug IS NULL;
UPDATE funil_etapas SET slug = 'visita' WHERE name = 'Visita Agendada' AND slug IS NULL;
UPDATE funil_etapas SET slug = 'proposta' WHERE name = 'Proposta Enviada' AND slug IS NULL;
UPDATE funil_etapas SET slug = 'negociacao' WHERE name = 'Negociação' AND slug IS NULL;
UPDATE funil_etapas SET slug = 'fechamento' WHERE name = 'Fechamento' AND slug IS NULL;

-- Passo 2: Atualizar leads existentes para usar slugs ao invés de nomes
UPDATE leads SET stage = 'novo' WHERE stage IN ('Novo Lead', 'novo lead', 'NOVO LEAD');
UPDATE leads SET stage = 'contato' WHERE stage IN ('Contato Inicial', 'contato inicial', 'CONTATO INICIAL');
UPDATE leads SET stage = 'qualificacao' WHERE stage IN ('Qualificação', 'qualificação', 'qualificacao', 'QUALIFICACAO');
UPDATE leads SET stage = 'visita' WHERE stage IN ('Visita Agendada', 'visita agendada', 'VISITA AGENDADA');
UPDATE leads SET stage = 'proposta' WHERE stage IN ('Proposta Enviada', 'proposta enviada', 'PROPOSTA ENVIADA');
UPDATE leads SET stage = 'negociacao' WHERE stage IN ('Negociação', 'negociação', 'negociacao', 'NEGOCIACAO');
UPDATE leads SET stage = 'fechamento' WHERE stage IN ('Fechamento', 'fechamento', 'FECHAMENTO');