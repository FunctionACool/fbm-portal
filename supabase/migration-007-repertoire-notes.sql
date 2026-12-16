-- Migration 007 · Répertoire d'exercices (coach seulement) + notes par exercice dans les séances
-- À exécuter une fois dans Supabase → SQL Editor. Sans danger si exécuté plusieurs fois.

-- 1) Répertoire des exercices de musculation : visible et modifiable par le coach seulement
create table if not exists public.lifts (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) between 1 and 120),
  category   text not null default '',
  created_at timestamptz not null default now()
);
create unique index if not exists lifts_name_uq on public.lifts (lower(name));

alter table public.lifts enable row level security;
drop policy if exists lifts_coach on public.lifts;
create policy lifts_coach on public.lifts for all to authenticated
  using (public.is_coach()) with check (public.is_coach());
grant select, insert, update, delete on public.lifts to authenticated;

-- Remplissage de départ : exercices courants + ceux déjà notés dans les séances
insert into public.lifts (name, category)
select distinct on (lower(n)) n, c from (
  values ('Développé couché (press de banca)', 'Poussée'), ('Développé incliné haltères', 'Poussée'), ('Développé militaire', 'Poussée'),
         ('Extension triceps', 'Poussée'), ('Rowing barre', 'Tirage'), ('Rowing haltère', 'Tirage'), ('Tirage vertical', 'Tirage'),
         ('Tractions', 'Tirage'), ('Face pull', 'Tirage'), ('Curl biceps', 'Tirage'), ('Squat', 'Jambes'), ('Goblet squat', 'Jambes'),
         ('Soulevé de terre', 'Jambes'), ('Hip thrust', 'Jambes'), ('Fentes', 'Jambes'), ('Presse à cuisses', 'Jambes'),
         ('Leg curl', 'Jambes'), ('Leg extension', 'Jambes'), ('Mollets debout', 'Jambes'), ('Kettlebell swing', 'Jambes')
) as v(n, c)
on conflict do nothing;
insert into public.lifts (name)
select distinct on (lower(trim(exercise))) trim(exercise) from public.session_sets where trim(exercise) <> ''
on conflict do nothing;

-- 2) Notes courtes par exercice dans une séance (option « privée » = visible par le coach seulement)
create table if not exists public.session_exercise_notes (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  client_id  uuid not null references public.profiles (id) on delete cascade,
  exercise   text not null,
  note       text not null default '',
  private    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists sen_client_idx on public.session_exercise_notes (client_id, exercise);
create index if not exists sen_session_idx on public.session_exercise_notes (session_id);

alter table public.session_exercise_notes enable row level security;
drop policy if exists sen_select on public.session_exercise_notes;
drop policy if exists sen_write on public.session_exercise_notes;
create policy sen_select on public.session_exercise_notes for select to authenticated
  using ((client_id = auth.uid() and not private) or public.is_coach());
create policy sen_write on public.session_exercise_notes for all to authenticated
  using (public.is_coach()) with check (public.is_coach());
grant select, insert, update, delete on public.session_exercise_notes to authenticated;
