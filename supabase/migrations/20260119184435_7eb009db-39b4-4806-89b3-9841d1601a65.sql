-- Create table for corretor metas (goals)
CREATE TABLE public.corretor_metas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  meta_semanal INTEGER DEFAULT 0,
  meta_mensal INTEGER DEFAULT 0,
  meta_anual INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE public.corretor_metas ENABLE ROW LEVEL SECURITY;

-- Admins can manage all metas
CREATE POLICY "Admins can manage metas"
  ON public.corretor_metas FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM user_roles 
      WHERE user_roles.user_id = auth.uid() 
      AND user_roles.role = 'admin'
    )
  );

-- Users can view their own metas
CREATE POLICY "Users can view own metas"
  ON public.corretor_metas FOR SELECT
  USING (user_id = auth.uid());

-- Trigger for updated_at
CREATE TRIGGER update_corretor_metas_updated_at
  BEFORE UPDATE ON public.corretor_metas
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();