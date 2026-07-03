
ALTER TABLE public.formularios ADD COLUMN empreendimento_nome text;

UPDATE public.formularios f
SET empreendimento_nome = e.name
FROM public.empreendimentos e
WHERE f.empreendimento_id = e.id
AND f.empreendimento_nome IS NULL;
