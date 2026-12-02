-- ETAPA 2: ações, murais por quinzena e fotos privadas
-- Executar uma única vez no SQL Editor do mesmo projeto Supabase.
-- Executar após o schema.sql original já ter sido aplicado.
alter table public.evidence
  add column if not exists kind text not null default 'outras';
alter table public.evidence
  add constraint evidence_kind_allowed check (kind in ('mural','profissional','tempo_de_casa','outras'));
-- Só pode existir uma entrega ativa por filial, mês e quinzena.
-- Uma entrega em 'correcao' pode ser reenviada como novo registro.
create unique index if not exists evidence_mural_active_per_fortnight
  on public.evidence(unit_id, reference_month, fortnight)
  where kind='mural' and status in ('pendente','aprovado');

-- As imagens são privadas: não criar URLs públicas.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portal-evidencias', 'portal-evidencias', false, 10485760,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public=false,
      file_size_limit=10485760,
      allowed_mime_types=array['image/jpeg','image/png','image/webp'];

-- O caminho do arquivo deve ser ID_DA_EVIDENCIA/nome-da-foto.ext
create policy portal_images_select on storage.objects
for select to authenticated
using (bucket_id='portal-evidencias' and exists (
  select 1 from public.evidence e
  where e.id::text=(storage.foldername(name))[1]
  and public.can_access_unit(e.unit_id)
));

create policy portal_images_insert on storage.objects
for insert to authenticated
with check (bucket_id='portal-evidencias' and exists (
  select 1 from public.evidence e
  where e.id::text=(storage.foldername(name))[1]
  and e.author_id=(select auth.uid())
  and e.status='pendente'
  and public.can_access_unit(e.unit_id)
));

create policy portal_images_delete on storage.objects
for delete to authenticated
using (bucket_id='portal-evidencias' and public.is_portal_admin());

-- Analistas só podem registrar fotos de evidências das suas filiais.
-- A relação da foto deve apontar para o diretório correto.
drop policy if exists photos_insert on public.evidence_photos;
create policy photos_insert on public.evidence_photos
for insert to authenticated
with check (exists (
  select 1 from public.evidence e
  where e.id = evidence_id
  and e.author_id=(select auth.uid())
  and e.status='pendente'
  and public.can_access_unit(e.unit_id)
  and storage_path like e.id::text || '/%'
));

-- Ações do calendário: somente administradores podem criar e modificar.
-- Políticas actions_admin_write e actions_read já vêm do schema original.

-- Consultar situação da implantação:
select
  (select count(*) from public.units) as unidades,
  (select count(*) from public.profiles) as perfis,
  (select count(*) from public.profile_units) as vinculos;
