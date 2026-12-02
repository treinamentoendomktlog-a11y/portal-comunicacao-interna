-- Portal de Comunicação Interna — esquema inicial
-- Execute manualmente no SQL Editor do projeto Supabase após revisar.
-- Nunca grave chaves secretas ou dados pessoais neste repositório público.
create extension if not exists pgcrypto;
create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null default 'analyst' check (role in ('admin','analyst')),
  avatar_path text,
  created_at timestamptz not null default now()
);
create table if not exists public.profile_units (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  unit_id uuid not null references public.units(id) on delete cascade,
  primary key(user_id,unit_id)
);
create table if not exists public.actions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('mural','calendario','profissional','tempo_de_casa','outras')),
  begins_on date,
  ends_on date,
  deadline date,
  created_by uuid references public.profiles(user_id),
  created_at timestamptz not null default now(),
  check (ends_on is null or begins_on is null or ends_on >= begins_on)
);
create table if not exists public.evidence (
  id uuid primary key default gen_random_uuid(),
  action_id uuid references public.actions(id),
  unit_id uuid not null references public.units(id),
  author_id uuid not null default auth.uid() references public.profiles(user_id),
  performed_on date not null,
  reference_month date,
  fortnight smallint check (fortnight in (1,2)),
  professional_category text,
  recognized_years integer check (recognized_years is null or recognized_years=2 or (recognized_years>=5 and recognized_years%5=0)),
  participants integer check (participants is null or participants>=0),
  notes text,
  status text not null default 'pendente' check (status in ('pendente','aprovado','correcao')),
  reviewer_id uuid references public.profiles(user_id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.evidence_photos (
  id uuid primary key default gen_random_uuid(),
  evidence_id uuid not null references public.evidence(id) on delete cascade,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);
create or replace function public.is_portal_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles where user_id = (select auth.uid()) and role='admin') $$;
create or replace function public.can_access_unit(p_unit uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_portal_admin() or exists (select 1 from public.profile_units where user_id=(select auth.uid()) and unit_id=p_unit) $$;
revoke all on function public.is_portal_admin() from public;
revoke all on function public.can_access_unit(uuid) from public;
grant execute on function public.is_portal_admin() to authenticated;
grant execute on function public.can_access_unit(uuid) to authenticated;
alter table public.units enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_units enable row level security;
alter table public.actions enable row level security;
alter table public.evidence enable row level security;
alter table public.evidence_photos enable row level security;
create policy units_read on public.units for select to authenticated using (true);
create policy units_admin_write on public.units for all to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
create policy profiles_read on public.profiles for select to authenticated using (user_id=(select auth.uid()) or public.is_portal_admin());
create policy profiles_admin_write on public.profiles for all to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
create policy assignments_read on public.profile_units for select to authenticated using (user_id=(select auth.uid()) or public.is_portal_admin());
create policy assignments_admin_write on public.profile_units for all to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
create policy actions_read on public.actions for select to authenticated using (true);
create policy actions_admin_write on public.actions for all to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
create policy evidence_read on public.evidence for select to authenticated using (public.can_access_unit(unit_id));
create policy evidence_insert on public.evidence for insert to authenticated with check (public.can_access_unit(unit_id) and author_id=(select auth.uid()) and status='pendente' and reviewer_id is null and reviewed_at is null);
create policy evidence_update on public.evidence for update to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
create policy photos_read on public.evidence_photos for select to authenticated using (exists(select 1 from public.evidence e where e.id=evidence_id and public.can_access_unit(e.unit_id)));
create policy photos_insert on public.evidence_photos for insert to authenticated with check (exists(select 1 from public.evidence e where e.id=evidence_id and e.author_id=(select auth.uid()) and public.can_access_unit(e.unit_id)));
create policy photos_admin_delete on public.evidence_photos for delete to authenticated using (public.is_portal_admin());
-- ATENÇÃO: storage é privado e NÃO está habilitado neste script.
-- Configure políticas do storage com base na unidade antes de permitir upload.
-- Promover o primeiro administrador EXIGE ação manual segura via SQL Editor:
-- 1) cadastrar/convidar o usuário pelo Auth -> Users;
-- 2) identificar seu UUID em auth.users;
-- 3) inserir seu perfil com role='admin' pelo SQL Editor (service_role), não pelo navegador.
