-- ETAPA 8 | Gestao regional, cancelamentos e reunioes mensais
-- Execute uma vez no SQL Editor do projeto Supabase V2.
-- Nenhuma evidencia, foto ou cadastro existente sera excluido.
BEGIN;

ALTER TABLE public.actions
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_by uuid REFERENCES public.profiles(user_id);

-- Cancelamento isolado por filial: nao cancela a campanha nas outras unidades.
CREATE TABLE IF NOT EXISTS public.action_unit_cancellations (
  action_id uuid NOT NULL REFERENCES public.actions(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (length(trim(reason)) > 0),
  cancelled_by uuid NOT NULL REFERENCES public.profiles(user_id),
  cancelled_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(action_id,unit_id)
);
ALTER TABLE public.action_unit_cancellations ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.action_unit_cancellations TO authenticated;
DROP POLICY IF EXISTS auc_read ON public.action_unit_cancellations;
CREATE POLICY auc_read ON public.action_unit_cancellations FOR SELECT TO authenticated
  USING (public.is_portal_admin() OR public.can_access_unit(unit_id));
DROP POLICY IF EXISTS auc_admin_insert ON public.action_unit_cancellations;
CREATE POLICY auc_admin_insert ON public.action_unit_cancellations FOR INSERT TO authenticated
  WITH CHECK (public.is_portal_admin() AND cancelled_by = (select auth.uid()));
DROP POLICY IF EXISTS auc_admin_update ON public.action_unit_cancellations;
CREATE POLICY auc_admin_update ON public.action_unit_cancellations FOR UPDATE TO authenticated
  USING (public.is_portal_admin()) WITH CHECK (public.is_portal_admin());
DROP POLICY IF EXISTS auc_admin_delete ON public.action_unit_cancellations;
CREATE POLICY auc_admin_delete ON public.action_unit_cancellations FOR DELETE TO authenticated
  USING (public.is_portal_admin());

CREATE TABLE IF NOT EXISTS public.team_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  meeting_date date NOT NULL,
  meeting_time time,
  notes text,
  created_by uuid NOT NULL REFERENCES public.profiles(user_id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.team_meetings ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.team_meetings TO authenticated;
DROP POLICY IF EXISTS meetings_admin ON public.team_meetings;
CREATE POLICY meetings_admin ON public.team_meetings FOR ALL TO authenticated
  USING (public.is_portal_admin()) WITH CHECK (public.is_portal_admin());

CREATE TABLE IF NOT EXISTS public.meeting_attendance (
  meeting_id uuid NOT NULL REFERENCES public.team_meetings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id),
  status text NOT NULL CHECK (status IN ('presente','ausente','justificada')),
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(meeting_id,user_id)
);
ALTER TABLE public.meeting_attendance ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.meeting_attendance TO authenticated;
DROP POLICY IF EXISTS attendance_admin ON public.meeting_attendance;
CREATE POLICY attendance_admin ON public.meeting_attendance FOR ALL TO authenticated
  USING (public.is_portal_admin()) WITH CHECK (public.is_portal_admin());

-- Bloquear novos envios caso a acao esteja cancelada de modo geral
-- ou especificamente para a filial. RLS valida isso mesmo sem a interface.
DROP POLICY IF EXISTS evidence_insert ON public.evidence;
CREATE POLICY evidence_insert ON public.evidence
FOR INSERT TO authenticated
WITH CHECK (
  public.can_access_unit(unit_id)
  AND author_id = (select auth.uid())
  AND status = 'pendente'
  AND reviewer_id IS NULL
  AND reviewed_at IS NULL
  AND (
    action_id IS NULL OR
    (
      EXISTS (SELECT 1 FROM public.actions a
        WHERE a.id = action_id AND a.cancelled_at IS NULL)
      AND NOT EXISTS (SELECT 1 FROM public.action_unit_cancellations c
        WHERE c.action_id = evidence.action_id AND c.unit_id = evidence.unit_id)
    )
  )
);

-- Apenas a administracao pode alterar os cancelamentos.
-- A policy actions_admin_write existente ja protege a tabela actions.
COMMIT;

SELECT 'A etapa 8 foi aplicada' AS resultado,
 (SELECT count(*) FROM public.team_meetings) AS reunioes,
 (SELECT count(*) FROM public.action_unit_cancellations) AS cancelamentos_por_filial;
