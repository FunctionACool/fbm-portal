-- Migration 006 · Calendrier des séances : heure + charges (séries, poids, répétitions)
alter table public.sessions add column if not exists start_time time;

create table if not exists public.session_sets (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  client_id  uuid not null references public.profiles (id) on delete cascade,
  sort       int  not null default 0,
  exercise   text not null,
  set_no     int  not null default 1 check (set_no between 1 and 50),
  weight     numeric(7, 2),
  unit       text not null default 'lb' check (unit in ('lb', 'kg')),
  reps       int  check (reps between 0 and 1000),
  notes      text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists session_sets_client_idx on public.session_sets (client_id, exercise);
create index if not exists session_sets_session_idx on public.session_sets (session_id, sort);

alter table public.session_sets enable row level security;
drop policy if exists session_sets_select on public.session_sets;
drop policy if exists session_sets_write on public.session_sets;
create policy session_sets_select on public.session_sets for select to authenticated
  using (client_id = auth.uid() or public.is_coach());
create policy session_sets_write on public.session_sets for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

grant select, insert, update, delete on public.session_sets to authenticated;
