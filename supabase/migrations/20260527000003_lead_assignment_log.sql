-- Migration: Log de atribuição de leads (aceite/rejeição)
-- Ponto 6 do cliente

-- 1. Tabela de log de atribuições
CREATE TABLE IF NOT EXISTS lead_assignment_log (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id     uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status      text NOT NULL DEFAULT 'recebido'
                CHECK (status IN ('recebido', 'aceito', 'recusado')),
  criado_em   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE lead_assignment_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant members can view assignment log"
  ON lead_assignment_log FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM tenant_members tm
      WHERE tm.tenant_id = lead_assignment_log.tenant_id
        AND tm.user_id = auth.uid()
        AND tm.is_active = true
    )
  );

CREATE POLICY "Tenant members can insert assignment log"
  ON lead_assignment_log FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM tenant_members tm
      WHERE tm.tenant_id = lead_assignment_log.tenant_id
        AND tm.user_id = auth.uid()
        AND tm.is_active = true
    )
  );

CREATE POLICY "Users can update their own assignment log"
  ON lead_assignment_log FOR UPDATE
  USING (user_id = auth.uid());

-- 2. Trigger: ao atribuir um lead a um corretor, registra "recebido" automaticamente
CREATE OR REPLACE FUNCTION log_lead_assignment()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Só age quando o corretor muda para um valor não-nulo
  IF NEW.assigned_to IS NOT NULL AND (OLD.assigned_to IS DISTINCT FROM NEW.assigned_to) THEN
    INSERT INTO lead_assignment_log (tenant_id, lead_id, user_id, status)
    VALUES (NEW.tenant_id, NEW.id, NEW.assigned_to, 'recebido')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_lead_assignment ON leads;
CREATE TRIGGER trg_log_lead_assignment
  AFTER UPDATE ON leads
  FOR EACH ROW
  EXECUTE FUNCTION log_lead_assignment();

-- 3. Função de relatório por corretor
CREATE OR REPLACE FUNCTION get_relatorio_aceite(
  p_tenant_id  uuid,
  p_date_from  timestamptz DEFAULT now() - INTERVAL '30 days',
  p_date_to    timestamptz DEFAULT now()
)
RETURNS TABLE (
  user_id    uuid,
  full_name  text,
  recebidos  bigint,
  aceitos    bigint,
  recusados  bigint,
  pendentes  bigint,
  taxa_aceite numeric
)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT
    p.id                                                              AS user_id,
    p.full_name,
    COUNT(*)                                                          AS recebidos,
    COUNT(*) FILTER (WHERE al.status = 'aceito')                     AS aceitos,
    COUNT(*) FILTER (WHERE al.status = 'recusado')                   AS recusados,
    COUNT(*) FILTER (WHERE al.status = 'recebido')                   AS pendentes,
    ROUND(
      100.0 * COUNT(*) FILTER (WHERE al.status = 'aceito')
      / NULLIF(COUNT(*) FILTER (WHERE al.status IN ('aceito','recusado')), 0),
      1
    )                                                                 AS taxa_aceite
  FROM lead_assignment_log al
  INNER JOIN profiles p ON p.id = al.user_id
  WHERE al.tenant_id = p_tenant_id
    AND al.criado_em BETWEEN p_date_from AND p_date_to
  GROUP BY p.id, p.full_name
  ORDER BY recebidos DESC;
$$;

-- 4. Índices
CREATE INDEX IF NOT EXISTS idx_lead_assignment_log_tenant_user
  ON lead_assignment_log(tenant_id, user_id, criado_em);

CREATE INDEX IF NOT EXISTS idx_lead_assignment_log_lead
  ON lead_assignment_log(lead_id, status);
