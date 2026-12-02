-- PORTAL DE COMUNICACAO INTERNA | CALENDARIO 2027 E PRAZOS
-- Execute no SQL Editor do Supabase V2, uma unica vez.
-- Dias especificos nao foram fornecidos: meses ficam registrados SEM datas inventadas.
BEGIN;

ALTER TABLE public.actions
  ADD COLUMN IF NOT EXISTS scheduled_year integer,
  ADD COLUMN IF NOT EXISTS scheduled_month smallint;
ALTER TABLE public.actions
  ADD CONSTRAINT actions_month_valid CHECK (scheduled_month BETWEEN 1 AND 12);
-- Nota: o comando acima eh para primeira execucao apenas.
CREATE UNIQUE INDEX IF NOT EXISTS actions_month_unique
  ON public.actions(scheduled_year,scheduled_month,lower(title))
  WHERE scheduled_year IS NOT NULL AND scheduled_month IS NOT NULL;

-- Inserir campanhas de 2027 sem criar datas ficticias.
INSERT INTO public.actions(title,category,scheduled_year,scheduled_month)
VALUES
 ('Retorno ao Trabalho','calendario',2027,1),
 ('Dia da Mulher','calendario',2027,3),
 ('Feira de Benefícios','calendario',2027,4),
 ('Páscoa','calendario',2027,4),
 ('Dia do Aprendiz','calendario',2027,5),
 ('Dia das Mães','calendario',2027,5),
 ('Dia do Trabalhador','calendario',2027,5),
 ('Dia da Indústria','calendario',2027,5),
 ('São João','calendario',2027,6),
 ('Dia da Logística','calendario',2027,6),
 ('Dia do Motorista','calendario',2027,7),
 ('Dia dos Pais','calendario',2027,8),
 ('Setembro Amarelo','calendario',2027,9),
 ('Mais Inclusão','calendario',2027,9),
 ('Outubro Rosa','calendario',2027,10),
 ('Novembro Azul','calendario',2027,11),
 ('Ave Natalina','calendario',2027,12)
ON CONFLICT DO NOTHING;

-- Um comunicado de mural por quinzena, com prazo calculado em tres dias corridos.
CREATE TABLE IF NOT EXISTS public.mural_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_month date NOT NULL,
  fortnight smallint NOT NULL CHECK (fortnight IN (1,2)),
  published_on date NOT NULL,
  deadline date GENERATED ALWAYS AS (published_on + 3) STORED,
  note text,
  created_by uuid REFERENCES public.profiles(user_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reference_month, fortnight),
  CHECK (reference_month = date_trunc('month',reference_month)::date)
);
ALTER TABLE public.mural_cycles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mural_cycles TO authenticated;
CREATE POLICY mural_cycles_read ON public.mural_cycles
 FOR SELECT TO authenticated USING (true);
CREATE POLICY mural_cycles_admin_insert ON public.mural_cycles
 FOR INSERT TO authenticated WITH CHECK (public.is_portal_admin());
CREATE POLICY mural_cycles_admin_update ON public.mural_cycles
 FOR UPDATE TO authenticated USING (public.is_portal_admin()) WITH CHECK (public.is_portal_admin());
CREATE POLICY mural_cycles_admin_delete ON public.mural_cycles
 FOR DELETE TO authenticated USING (public.is_portal_admin());

COMMIT;
-- Contagem de campanhas:
SELECT scheduled_month, count(*) AS acoes
FROM public.actions
WHERE scheduled_year=2027 AND category='calendario'
GROUP BY scheduled_month ORDER BY scheduled_month;
