-- Migration 010 · Entraînements « Posturo · Rehab »
-- Nouveau type d'entraînement, côté (gauche / droite / chaque côté / alterné), tempo,
-- et douleur AVANT la séance (en plus de la douleur après).
-- À exécuter une fois dans Supabase → SQL Editor. Sans danger si exécuté plusieurs fois.

do $$ declare r record; begin
  for r in select conname from pg_constraint
           where conrelid = 'public.workouts'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%format%' loop
    execute format('alter table public.workouts drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.workouts add constraint workouts_format_check check (format in ('series', 'circuit', 'rehab'));

alter table public.workout_items add column if not exists side  text not null default '';
alter table public.workout_items add column if not exists tempo text not null default '';
do $$ begin
  alter table public.workout_items add constraint workout_items_side_check check (side in ('', 'both', 'left', 'right', 'alt'));
exception when duplicate_object then null; end $$;

alter table public.workout_sessions add column if not exists pain_before int;
do $$ begin
  alter table public.workout_sessions add constraint workout_sessions_pain_before_check check (pain_before between 0 and 10);
exception when duplicate_object then null; end $$;
