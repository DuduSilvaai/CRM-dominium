
ALTER TABLE public.chat_conversas
  ADD COLUMN IF NOT EXISTS is_group boolean NOT NULL DEFAULT false;

UPDATE public.chat_conversas
SET is_group = true
WHERE is_group = false
  AND (wa_chat_id ILIKE '%@g.us' OR wa_chat_id ~ '^[0-9]+-[0-9]+$');

-- Clean inherited owner names: for each connection, null out nome_contato that equals
-- the connection owner's profile.full_name, when the conversation is not linked to a lead.
UPDATE public.chat_conversas c
SET nome_contato = NULL
FROM public.whatsapp_conexoes wc
JOIN public.profiles p ON p.id = wc.user_id
WHERE c.conexao_id = wc.id
  AND c.lead_id IS NULL
  AND c.nome_contato IS NOT NULL
  AND lower(trim(c.nome_contato)) = lower(trim(p.full_name));
