-- ETAPA 10 | Editar, cancelar e excluir reuniões
-- Execute no SQL Editor do mesmo projeto Supabase V2, após a Etapa 8.
-- Esta etapa não modifica nem remove reuniões existentes.
BEGIN;
ALTER TABLE public.team_meetings
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancellation_reason text;
COMMIT;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema='public'
AND table_name='team_meetings'
AND column_name IN ('cancelled_at','cancellation_reason')
ORDER BY column_name;
