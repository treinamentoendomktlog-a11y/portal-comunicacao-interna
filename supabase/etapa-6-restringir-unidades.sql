-- ETAPA 6 | REFORCO DE ACESSO POR FILIAL
-- Execute no Supabase V2 > SQL Editor. Nao altera cadastros nem fotos.
-- Perfil admin continua vendo todas as unidades; analistas, so as vinculadas.
BEGIN;
DROP POLICY IF EXISTS units_read ON public.units;
CREATE POLICY units_read ON public.units
FOR SELECT TO authenticated
USING (public.can_access_unit(id));
COMMIT;

-- Conferencia sem alterar dados:
SELECT schemaname, tablename, policyname, cmd, qual
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('units', 'evidence', 'profile_units')
AND cmd = 'SELECT'
ORDER BY tablename, policyname;

-- Confirmar que a lista de unidades esta cadastrada
SELECT COUNT(*) AS total_unidades FROM public.units;
