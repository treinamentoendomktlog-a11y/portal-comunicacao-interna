-- ETAPA 7: justificativa da devolucao de evidencias
-- Aplicar no Supabase V2 antes de utilizar a nova tela de revisao.
-- Mantem os registros, os usuarios e as fotografias existentes.
ALTER TABLE public.evidence
  ADD COLUMN IF NOT EXISTS review_reason text;
COMMENT ON COLUMN public.evidence.review_reason IS
  'Motivo informado pela administracao ao solicitar correcao da evidencia';
-- A politica de SELECT ja permite cada analista visualizar suas evidencias
-- e o feedback; UPDATE continua exclusivo da administracao.
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema='public' AND table_name='evidence'
  AND column_name='review_reason';