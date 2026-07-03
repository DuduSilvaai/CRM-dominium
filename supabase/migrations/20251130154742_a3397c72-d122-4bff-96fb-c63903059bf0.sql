-- Criar tabela de construtoras
CREATE TABLE public.construtoras (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  cnpj TEXT,
  telefone TEXT,
  email TEXT,
  website TEXT,
  endereco TEXT,
  cidade TEXT,
  estado TEXT,
  logo_url TEXT,
  observacoes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Habilitar RLS
ALTER TABLE public.construtoras ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso
CREATE POLICY "Users can view construtoras"
ON public.construtoras
FOR SELECT
USING (true);

CREATE POLICY "Users can manage construtoras"
ON public.construtoras
FOR ALL
USING (true);

-- Trigger para updated_at
CREATE TRIGGER update_construtoras_updated_at
BEFORE UPDATE ON public.construtoras
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Adicionar coluna construtora_id na tabela empreendimentos
ALTER TABLE public.empreendimentos
ADD COLUMN construtora_id UUID REFERENCES public.construtoras(id) ON DELETE SET NULL;