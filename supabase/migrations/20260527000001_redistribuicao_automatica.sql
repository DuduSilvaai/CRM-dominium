-- Migration: Redistribuição automática de leads parados
-- Pontos 1 e 5 do cliente

-- 1. Adiciona coluna assigned_at para rastrear quando o lead foi atribuído ao corretor
ALTER TABLE leads
  ADD COLUMN IF NOT EXISTS assigned_at timestamptz,
  ADD COLUMN IF NOT EXISTS sla_deadline timestamptz;

-- Preenche assigned_at retroativamente para leads que já têm corretor
UPDATE leads
SET assigned_at = created_at
WHERE assigned_to IS NOT NULL AND assigned_at IS NULL;

-- 2. Tabela de regras de redistribuição por tenant
CREATE TABLE IF NOT EXISTS redistribution_rules (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name          text NOT NULL DEFAULT 'Regra padrão',
  dias_inativo  integer NOT NULL DEFAULT 15,    -- dias sem atualização
  ativo         boolean NOT NULL DEFAULT true,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE redistribution_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant members can manage redistribution rules"
  ON redistribution_rules
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM tenant_members tm
      WHERE tm.tenant_id = redistribution_rules.tenant_id
        AND tm.user_id = auth.uid()
        AND tm.is_active = true
    )
  );

-- 3. Log de redistribuições realizadas
CREATE TABLE IF NOT EXISTS redistribution_log (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id      uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  rule_id      uuid REFERENCES redistribution_rules(id) ON DELETE SET NULL,
  de_corretor  uuid REFERENCES profiles(id) ON DELETE SET NULL,
  para_corretor uuid REFERENCES profiles(id) ON DELETE SET NULL,
  motivo       text NOT NULL DEFAULT 'inatividade',
  criado_em    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE redistribution_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant members can view redistribution log"
  ON redistribution_log
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM tenant_members tm
      WHERE tm.tenant_id = redistribution_log.tenant_id
        AND tm.user_id = auth.uid()
        AND tm.is_active = true
    )
  );

-- 4. Trigger para atualizar assigned_at automaticamente ao mudar corretor
CREATE OR REPLACE FUNCTION update_lead_assigned_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Só atualiza se o corretor mudou
  IF (NEW.assigned_to IS DISTINCT FROM OLD.assigned_to) THEN
    IF NEW.assigned_to IS NOT NULL THEN
      NEW.assigned_at = now();
      NEW.sla_deadline = now() + INTERVAL '5 minutes'; -- SLA padrão de 5 min
    ELSE
      NEW.assigned_at = NULL;
      NEW.sla_deadline = NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lead_assigned_at ON leads;
CREATE TRIGGER trg_lead_assigned_at
  BEFORE UPDATE ON leads
  FOR EACH ROW
  EXECUTE FUNCTION update_lead_assigned_at();

-- 5. Função principal de redistribuição (chamada pelo Edge Function agendado)
CREATE OR REPLACE FUNCTION run_redistribution(p_tenant_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_rule        redistribution_rules%ROWTYPE;
  v_lead        leads%ROWTYPE;
  v_redistributed integer := 0;
  v_cutoff      timestamptz;
BEGIN
  -- Busca a regra ativa do tenant
  SELECT * INTO v_rule
  FROM redistribution_rules
  WHERE tenant_id = p_tenant_id AND ativo = true
  ORDER BY criado_em
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('redistributed', 0, 'message', 'Nenhuma regra ativa encontrada');
  END IF;

  v_cutoff := now() - (v_rule.dias_inativo || ' days')::interval;

  -- Redistribui leads parados (status ativo, com corretor, sem atualização recente)
  FOR v_lead IN
    SELECT *
    FROM leads
    WHERE tenant_id = p_tenant_id
      AND assigned_to IS NOT NULL
      AND status = 'active'
      AND updated_at < v_cutoff
  LOOP
    -- Registra no log
    INSERT INTO redistribution_log (tenant_id, lead_id, rule_id, de_corretor, motivo)
    VALUES (p_tenant_id, v_lead.id, v_rule.id, v_lead.assigned_to, 'inatividade_' || v_rule.dias_inativo || '_dias');

    -- Remove o corretor (volta para roleta)
    UPDATE leads
    SET assigned_to = NULL,
        assigned_at = NULL,
        sla_deadline = NULL,
        updated_at = now()
    WHERE id = v_lead.id;

    v_redistributed := v_redistributed + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'redistributed', v_redistributed,
    'rule', v_rule.name,
    'dias_inativo', v_rule.dias_inativo
  );
END;
$$;

-- Índice para performance na busca por leads inativos
CREATE INDEX IF NOT EXISTS idx_leads_redistribution
  ON leads(tenant_id, assigned_to, status, updated_at)
  WHERE assigned_to IS NOT NULL AND status = 'active';
