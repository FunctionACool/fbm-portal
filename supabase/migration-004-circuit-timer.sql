-- Migration 004 · Circuits en mode minuteur : couleur par ligne et lignes de repos
alter table public.workout_items add column if not exists color text not null default '';
alter table public.workout_items add column if not exists is_rest boolean not null default false;
