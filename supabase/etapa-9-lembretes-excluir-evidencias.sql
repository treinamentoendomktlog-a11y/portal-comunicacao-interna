-- ETAPA 9 | Lembretes de reuniões e exclusão de evidências
-- Executar uma vez no SQL Editor do Supabase V2 (após a Etapa 8).
-- Não apaga dados nesta execução: apenas habilita permissões restritas.
BEGIN;

-- Somente pessoas autenticadas visualizam o calendário de reuniões.
-- Criar/editar/excluir reuniões e presenças permanece exclusivo do admin.
DROP POLICY IF EXISTS meetings_read ON public.team_meetings;
CREATE POLICY meetings_read ON public.team_meetings
  FOR SELECT TO authenticated USING (true);

-- Exclusão de evidências SOMENTE pela administração.
-- As referências em evidence_photos são excluídas automaticamente
-- pela chave estrangeira ON DELETE CASCADE.
GRANT DELETE ON public.evidence TO authenticated;
DROP POLICY IF EXISTS evidence_admin_delete ON public.evidence;
CREATE POLICY evidence_admin_delete ON public.evidence
  FOR DELETE TO authenticated USING (public.is_portal_admin());

COMMIT;

SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname='public'
  AND ((tablename='team_meetings' AND policyname='meetings_read')
    OR (tablename='evidence' AND policyname='evidence_admin_delete'))
ORDER BY tablename;
