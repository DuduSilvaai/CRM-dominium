DELETE FROM public.chat_mensagens WHERE conversa_id IN (
  SELECT id FROM public.chat_conversas
  WHERE is_group = true OR wa_chat_id LIKE '%@g.us' OR wa_chat_id ~ '^[0-9]+-[0-9]+'
);
DELETE FROM public.chat_conversas
WHERE is_group = true OR wa_chat_id LIKE '%@g.us' OR wa_chat_id ~ '^[0-9]+-[0-9]+';