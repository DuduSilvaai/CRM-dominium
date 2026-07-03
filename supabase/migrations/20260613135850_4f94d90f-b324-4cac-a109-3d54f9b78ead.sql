
-- 1. Add typing/presence + read-receipt tracking
ALTER TABLE public.chat_conversas
  ADD COLUMN IF NOT EXISTS digitando_ate timestamptz,
  ADD COLUMN IF NOT EXISTS digitando_tipo text;

ALTER TABLE public.chat_mensagens
  ADD COLUMN IF NOT EXISTS lido_no_provider boolean NOT NULL DEFAULT false;

-- 2. Fix existing unread counts: at most 1 per conversation
UPDATE public.chat_conversas SET nao_lidas = 1 WHERE nao_lidas > 1;

-- 3. Consolidate duplicated group conversations xxx:N@g.us -> xxx@g.us
WITH dupes AS (
  SELECT
    c.id AS dup_id,
    c.conexao_id,
    regexp_replace(c.wa_chat_id, ':\d+(?=@|$)', '') AS canonical_jid
  FROM public.chat_conversas c
  WHERE c.wa_chat_id ~ ':\d+@'
),
canon AS (
  SELECT d.dup_id, d.conexao_id, d.canonical_jid, c.id AS keep_id
  FROM dupes d
  JOIN public.chat_conversas c
    ON c.conexao_id = d.conexao_id AND c.wa_chat_id = d.canonical_jid
)
UPDATE public.chat_mensagens m
   SET conversa_id = canon.keep_id
  FROM canon
 WHERE m.conversa_id = canon.dup_id;

DELETE FROM public.chat_conversas
 WHERE wa_chat_id ~ ':\d+@'
   AND EXISTS (
     SELECT 1 FROM public.chat_conversas c2
     WHERE c2.conexao_id = public.chat_conversas.conexao_id
       AND c2.wa_chat_id = regexp_replace(public.chat_conversas.wa_chat_id, ':\d+(?=@|$)', '')
   );
