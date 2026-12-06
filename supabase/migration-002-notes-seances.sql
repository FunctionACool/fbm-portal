-- =====================================================================
-- Migration 002 · Notes et registre des séances
-- À coller dans Supabase → SQL Editor → New query → Run (une seule fois).
-- =====================================================================

-- Notes d'Andrés : visibles par le client, ou privées (coach seulement).
create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null,
  visibility text not null default 'client' check (visibility in ('client', 'private')),
  created_at timestamptz not null default now()
);
create index if not exists notes_client_idx on public.notes (client_id, created_at desc);

-- Registre des séances avec Andrés.
create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.profiles (id) on delete cascade,
  session_date date not null default current_date,
  service      text not null default '',
  summary      text not null default '',   -- visible par le client
  created_at   timestamptz not null default now()
);
create index if not exists sessions_client_idx on public.sessions (client_id, session_date desc);

alter table public.notes    enable row level security;
alter table public.sessions enable row level security;

drop policy if exists notes_select on public.notes;
drop policy if exists notes_write on public.notes;
create policy notes_select on public.notes
  for select to authenticated
  using ((client_id = auth.uid() and visibility = 'client') or public.is_coach());
create policy notes_write on public.notes
  for all to authenticated using (public.is_coach()) with check (public.is_coach());

drop policy if exists sessions_select on public.sessions;
drop policy if exists sessions_write on public.sessions;
create policy sessions_select on public.sessions
  for select to authenticated using (client_id = auth.uid() or public.is_coach());
create policy sessions_write on public.sessions
  for all to authenticated using (public.is_coach()) with check (public.is_coach());

grant select, insert, update, delete on public.notes, public.sessions to authenticated;

-- L'ancienne « note pour le client » devient la première note visible.
insert into public.notes (client_id, body, visibility)
select id, coach_note, 'client' from public.profiles
where coach_note <> ''
  and not exists (select 1 from public.notes n where n.client_id = profiles.id);
