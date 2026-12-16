-- Migration 008 · Fiches clients créées par le coach avant l'inscription
-- Le coach crée la fiche (nom, courriel et téléphone facultatifs), écrit notes et séances,
-- puis envoie l'invitation. Quand le client crée son compte avec ce courriel,
-- tout son historique est rattaché automatiquement à son compte.
-- À exécuter une fois dans Supabase → SQL Editor. Sans danger si exécuté plusieurs fois.

-- 1) Une fiche peut exister sans compte de connexion
do $$ declare r record; begin
  for r in select conname from pg_constraint
           where conrelid = 'public.profiles'::regclass and contype = 'f' and confrelid = 'auth.users'::regclass loop
    execute format('alter table public.profiles drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.profiles alter column id set default gen_random_uuid();
alter table public.profiles alter column email drop not null;
alter table public.profiles add column if not exists phone      text not null default '';
alter table public.profiles add column if not exists pending    boolean not null default false;  -- fiche sans compte
alter table public.profiles add column if not exists invited_at timestamptz;

-- Si un compte de connexion est supprimé, sa fiche l'est aussi (comme avant)
create or replace function public.handle_deleted_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.profiles where id = old.id;
  return old;
end; $$;
drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted after delete on auth.users
  for each row execute function public.handle_deleted_user();

-- 2) Toutes les tables liées à un client suivent le changement d'identifiant
do $$ declare r record; begin
  for r in select c.conname, c.conrelid::regclass as tbl, pg_get_constraintdef(c.oid) as def
           from pg_constraint c
           where c.confrelid = 'public.profiles'::regclass and c.contype = 'f' and c.confupdtype <> 'c' loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format('alter table %s add constraint %I %s on update cascade', r.tbl, r.conname, r.def);
  end loop;
end $$;

-- 3) À l'inscription : rattacher la fiche existante (même courriel) au nouveau compte
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare inv public.invites;
begin
  select * into inv from public.invites where email = lower(new.email);
  if exists (select 1 from public.profiles where lower(email) = lower(new.email) and id <> new.id) then
    update public.profiles set id = new.id, pending = false, email = lower(new.email)
      where lower(email) = lower(new.email);
  else
    insert into public.profiles (id, email, full_name, is_coach)
    values (new.id, lower(new.email), coalesce(inv.full_name, ''), coalesce(inv.is_coach, false))
    on conflict (id) do nothing;
  end if;
  return new;
end; $$;

-- 4) Droits : le coach crée des fiches ; personne ne change le courriel d'un compte actif
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (public.is_coach() and pending and not is_coach);
grant insert (id, email, full_name, phone, lang, programme_title, next_appointment, coach_note, pending, invited_at)
  on public.profiles to authenticated;
grant update (email, phone, invited_at) on public.profiles to authenticated;

create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_coach() then
    new.full_name        := old.full_name;
    new.programme_title  := old.programme_title;
    new.next_appointment := old.next_appointment;
    new.coach_note       := old.coach_note;
    new.phone            := old.phone;
    new.invited_at       := old.invited_at;
    if new.id = old.id then new.email := old.email; new.pending := old.pending; end if;
  end if;
  -- le courriel d'un compte déjà actif reste celui de la connexion
  if not old.pending and new.id = old.id then new.email := old.email; end if;
  if new.email is not null then new.email := lower(trim(new.email)); end if;
  if new.email = '' then new.email := null; end if;
  return new;
end; $$;
