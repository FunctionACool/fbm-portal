-- =====================================================================
-- Migration 003 · Entraînements (séries ou circuits), plans et suivi
-- À coller dans Supabase → SQL Editor → New query → Run (une seule fois).
-- =====================================================================

-- Modèles d'entraînement créés par Andrés
create table if not exists public.workouts (
  id             uuid primary key default gen_random_uuid(),
  title          text not null,
  description    text not null default '',
  format         text not null default 'series' check (format in ('series', 'circuit')),
  rounds         int  not null default 1 check (rounds between 1 and 50),
  round_rest_sec int  not null default 0 check (round_rest_sec >= 0),
  created_at     timestamptz not null default now()
);

-- Exercices d'un entraînement (lié à la bibliothèque, ou nom libre)
create table if not exists public.workout_items (
  id           uuid primary key default gen_random_uuid(),
  workout_id   uuid not null references public.workouts (id) on delete cascade,
  sort         int  not null default 0,
  exercise_id  uuid references public.exercises (id) on delete set null,
  name         text not null default '',
  sets         int  not null default 1 check (sets between 1 and 50),
  reps         text not null default '',
  duration_sec int  not null default 0 check (duration_sec >= 0),
  weight       text not null default '',
  rest_sec     int  not null default 0 check (rest_sec >= 0),
  notes        text not null default ''
);
create index if not exists workout_items_w_idx on public.workout_items (workout_id, sort);

-- Plan : un entraînement assigné à un client, sur X semaines, certains jours
create table if not exists public.client_workouts (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.profiles (id) on delete cascade,
  workout_id uuid not null references public.workouts (id) on delete cascade,
  start_date date not null default current_date,
  weeks      int  not null default 4 check (weeks between 1 and 52),
  days       int[] not null default '{1,3,5}',   -- 1 = lundi … 7 = dimanche
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists client_workouts_c_idx on public.client_workouts (client_id);

-- Chaque entraînement terminé : durée, effort, douleur, charges utilisées
create table if not exists public.workout_sessions (
  id                uuid primary key default gen_random_uuid(),
  client_workout_id uuid not null references public.client_workouts (id) on delete cascade,
  client_id         uuid not null references public.profiles (id) on delete cascade,
  workout_id        uuid not null references public.workouts (id) on delete cascade,
  started_at        timestamptz not null,
  finished_at       timestamptz not null default now(),
  duration_sec      int  not null check (duration_sec >= 0),
  effort            int  check (effort between 1 and 10),
  pain              int  check (pain between 0 and 10),
  notes             text not null default '',
  results           jsonb not null default '[]'
);
create index if not exists workout_sessions_c_idx on public.workout_sessions (client_id, finished_at desc);

-- ---------- Sécurité ----------
alter table public.workouts         enable row level security;
alter table public.workout_items    enable row level security;
alter table public.client_workouts  enable row level security;
alter table public.workout_sessions enable row level security;

drop policy if exists workouts_select on public.workouts;
drop policy if exists workouts_write on public.workouts;
create policy workouts_select on public.workouts for select to authenticated using (
  public.is_coach() or exists (select 1 from public.client_workouts cw
                               where cw.workout_id = workouts.id and cw.client_id = auth.uid()));
create policy workouts_write on public.workouts for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

drop policy if exists workout_items_select on public.workout_items;
drop policy if exists workout_items_write on public.workout_items;
create policy workout_items_select on public.workout_items for select to authenticated using (
  public.is_coach() or exists (select 1 from public.client_workouts cw
                               where cw.workout_id = workout_items.workout_id and cw.client_id = auth.uid()));
create policy workout_items_write on public.workout_items for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

drop policy if exists client_workouts_select on public.client_workouts;
drop policy if exists client_workouts_write on public.client_workouts;
create policy client_workouts_select on public.client_workouts for select to authenticated
  using (client_id = auth.uid() or public.is_coach());
create policy client_workouts_write on public.client_workouts for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

drop policy if exists workout_sessions_select on public.workout_sessions;
drop policy if exists workout_sessions_insert on public.workout_sessions;
drop policy if exists workout_sessions_update on public.workout_sessions;
drop policy if exists workout_sessions_delete on public.workout_sessions;
create policy workout_sessions_select on public.workout_sessions for select to authenticated
  using (client_id = auth.uid() or public.is_coach());
create policy workout_sessions_insert on public.workout_sessions for insert to authenticated with check (
  client_id = auth.uid() and exists (select 1 from public.client_workouts cw
    where cw.id = client_workout_id and cw.client_id = auth.uid() and cw.workout_id = workout_sessions.workout_id));
create policy workout_sessions_update on public.workout_sessions for update to authenticated
  using (client_id = auth.uid()) with check (client_id = auth.uid());
create policy workout_sessions_delete on public.workout_sessions for delete to authenticated
  using (client_id = auth.uid() or public.is_coach());

grant select, insert, update, delete
  on public.workouts, public.workout_items, public.client_workouts, public.workout_sessions
  to authenticated;
