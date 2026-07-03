-- Migration: Métrica de tempo de primeiro contato
-- Pontos 3 e 4 do cliente

-- 1. Garante que a coluna assigned_at existe (criada na migration anterior)
-- Já criada em 20260527000001 - nada a fazer aqui.

-- 2. Função para calcular o tempo médio de primeiro contato por corretor
CREATE OR REPLACE FUNCTION get_tempo_primeiro_contato(
  p_tenant_id uuid,
  p_date_from  timestamptz DEFAULT now() - INTERVAL '30 days',
  p_date_to    timestamptz DEFAULT now()
)
RETURNS TABLE (
  user_id           uuid,
  full_name         text,
  total_atribuidos  bigint,
  respondidos       bigint,
  sem_resposta      bigint,
  media_minutos     numeric,
  min_minutos       numeric,
  max_minutos       numeric,
  dentro_sla_5min   bigint,
  dentro_sla_3min   bigint
)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT
    p.id                                                         AS user_id,
    p.full_name,
    COUNT(l.id)                                                  AS total_atribuidos,
    COUNT(l.id) FILTER (WHERE primeira_atividade IS NOT NULL)    AS respondidos,
    COUNT(l.id) FILTER (WHERE primeira_atividade IS NULL)        AS sem_resposta,
    ROUND(
      AVG(
        EXTRACT(EPOCH FROM (primeira_atividade - l.assigned_at)) / 60
      ) FILTER (WHERE primeira_atividade IS NOT NULL),
      1
    )                                                            AS media_minutos,
    ROUND(
      MIN(
        EXTRACT(EPOCH FROM (primeira_atividade - l.assigned_at)) / 60
      ) FILTER (WHERE primeira_atividade IS NOT NULL),
      1
    )                                                            AS min_minutos,
    ROUND(
      MAX(
        EXTRACT(EPOCH FROM (primeira_atividade - l.assigned_at)) / 60
      ) FILTER (WHERE primeira_atividade IS NOT NULL),
      1
    )                                                            AS max_minutos,
    COUNT(l.id) FILTER (
      WHERE primeira_atividade IS NOT NULL
        AND EXTRACT(EPOCH FROM (primeira_atividade - l.assigned_at)) / 60 <= 5
    )                                                            AS dentro_sla_5min,
    COUNT(l.id) FILTER (
      WHERE primeira_atividade IS NOT NULL
        AND EXTRACT(EPOCH FROM (primeira_atividade - l.assigned_at)) / 60 <= 3
    )                                                            AS dentro_sla_3min
  FROM profiles p
  INNER JOIN tenant_members tm ON tm.user_id = p.id
    AND tm.tenant_id = p_tenant_id
    AND tm.is_active = true
  LEFT JOIN (
    SELECT
      l.id,
      l.assigned_to,
      l.assigned_at,
      MIN(al.created_at) AS primeira_atividade
    FROM leads l
    LEFT JOIN activity_log al
      ON al.lead_id = l.id
     AND al.user_id = l.assigned_to
     AND al.created_at > l.assigned_at
    WHERE l.tenant_id = p_tenant_id
      AND l.assigned_to IS NOT NULL
      AND l.assigned_at IS NOT NULL
      AND l.assigned_at BETWEEN p_date_from AND p_date_to
    GROUP BY l.id, l.assigned_to, l.assigned_at
  ) l ON l.assigned_to = p.id
  GROUP BY p.id, p.full_name
  HAVING COUNT(l.id) > 0
  ORDER BY media_minutos ASC NULLS LAST;
$$;

-- 3. Índices para performance
CREATE INDEX IF NOT EXISTS idx_activity_log_lead_user
  ON activity_log(lead_id, user_id, created_at);

CREATE INDEX IF NOT EXISTS idx_leads_assigned_at
  ON leads(tenant_id, assigned_to, assigned_at)
  WHERE assigned_at IS NOT NULL;
