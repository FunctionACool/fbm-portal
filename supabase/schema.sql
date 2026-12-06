-- =====================================================================
-- Functional Body Method · Portail clients · schéma Supabase (v1)
-- À coller UNE fois dans Supabase → SQL Editor → New query → Run.
-- Compte coach déjà configuré : functionalbodymethod@gmail.com (en bas).
-- =====================================================================

-- ---------- Tables ----------------------------------------------------

-- Liste des courriels autorisés à créer un compte (invitations).
create table public.invites (
  email      text primary key check (email = lower(email)),
  full_name  text not null default '',
  is_coach   boolean not null default false,
  created_at timestamptz not null default now()
);

-- Un profil par compte (client ou coach).
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  email            text not null unique,
  full_name        text not null default '',
  lang             text not null default 'fr' check (lang in ('fr', 'en')),
  is_coach         boolean not null default false,
  programme_title  text not null default '',
  next_appointment text not null default '',
  coach_note       text not null default '',
  consent_at       timestamptz,
  created_at       timestamptz not null default now()
);

-- Bibliothèque d'exercices d'Andrés.
create table public.exercises (
  id           uuid primary key default gen_random_uuid(),
  name_fr      text not null,
  name_en      text not null default '',
  cue_fr       text not null default '',
  cue_en       text not null default '',
  default_dose text not null default '',
  video_path   text,            -- chemin dans le bucket privé « videos »
  created_at   timestamptz not null default now()
);

-- Exercices assignés à un client.
create table public.assignments (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.profiles (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  dose        text not null default '',
  sort        int  not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index on public.assignments (client_id);

-- Journal : exercice fait + douleur (0–10), une ligne par jour et par exercice.
create table public.logs (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  client_id     uuid not null references public.profiles (id) on delete cascade,
  done_on       date not null default current_date,
  pain          int check (pain between 0 and 10),
  created_at    timestamptz not null default now(),
  unique (assignment_id, done_on)
);
create index on public.logs (client_id, done_on);

-- ---------- Fonctions utilitaires -------------------------------------

create or replace function public.is_coach()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select is_coach from public.profiles where id = auth.uid()), false);
$$;

-- Bloque toute inscription d'un courriel non invité.
create or replace function public.check_invite()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.invites where email = lower(new.email)) then
    raise exception 'Ce courriel n''est pas invité / This email is not invited';
  end if;
  return new;
end;
$$;

-- Crée le profil à partir de l'invitation.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare inv public.invites;
begin
  select * into inv from public.invites where email = lower(new.email);
  insert into public.profiles (id, email, full_name, is_coach)
  values (new.id, lower(new.email), coalesce(inv.full_name, ''), coalesce(inv.is_coach, false));
  return new;
end;
$$;

create trigger before_auth_user_created
  before insert on auth.users
  for each row execute function public.check_invite();

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Sécurité (Row Level Security) -----------------------------

alter table public.invites     enable row level security;
alter table public.profiles    enable row level security;
alter table public.exercises   enable row level security;
alter table public.assignments enable row level security;
alter table public.logs        enable row level security;

-- invites : coach seulement
create policy invites_coach on public.invites
  for all to authenticated using (public.is_coach()) with check (public.is_coach());

-- profiles : chacun voit le sien, le coach voit tout
create policy profiles_select on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_coach());
create policy profiles_update on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_coach())
  with check (id = auth.uid() or public.is_coach());
create policy profiles_delete on public.profiles
  for delete to authenticated using (public.is_coach());

-- Un client ne peut changer que sa langue et son consentement.
-- (is_coach n'est modifiable par personne depuis l'application.)
revoke update on public.profiles from authenticated, anon;
grant update (lang, consent_at, full_name, programme_title, next_appointment, coach_note)
  on public.profiles to authenticated;

create or replace function public.protect_profile_fields()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_coach() then
    new.full_name        := old.full_name;
    new.programme_title  := old.programme_title;
    new.next_appointment := old.next_appointment;
    new.coach_note       := old.coach_note;
  end if;
  return new;
end;
$$;
create trigger protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- exercises : lecture pour tous les comptes, écriture coach
create policy exercises_select on public.exercises
  for select to authenticated using (true);
create policy exercises_write on public.exercises
  for all to authenticated using (public.is_coach()) with check (public.is_coach());

-- assignments : le client voit les siens, le coach gère tout
create policy assignments_select on public.assignments
  for select to authenticated using (client_id = auth.uid() or public.is_coach());
create policy assignments_write on public.assignments
  for all to authenticated using (public.is_coach()) with check (public.is_coach());

-- logs : le client écrit les siens (sur ses propres exercices), le coach lit tout
create policy logs_select on public.logs
  for select to authenticated using (client_id = auth.uid() or public.is_coach());
create policy logs_insert on public.logs
  for insert to authenticated with check (
    client_id = auth.uid()
    and exists (select 1 from public.assignments a
                where a.id = assignment_id and a.client_id = auth.uid())
  );
create policy logs_update on public.logs
  for update to authenticated using (client_id = auth.uid())
  with check (client_id = auth.uid());
create policy logs_delete on public.logs
  for delete to authenticated using (client_id = auth.uid() or public.is_coach());

-- ---------- Droits d'accès de l'application ---------------------------
-- (Les projets Supabase récents ne les donnent plus automatiquement.)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.invites, public.exercises, public.assignments, public.logs to authenticated;
grant select, delete on public.profiles to authenticated;
grant execute on function public.is_coach() to authenticated;

-- ---------- Vidéos : bucket privé --------------------------------------

insert into storage.buckets (id, name, public)
values ('videos', 'videos', false)
on conflict (id) do nothing;

create policy videos_read on storage.objects
  for select to authenticated using (bucket_id = 'videos');
create policy videos_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'videos' and public.is_coach());
create policy videos_update on storage.objects
  for update to authenticated using (bucket_id = 'videos' and public.is_coach());
create policy videos_delete on storage.objects
  for delete to authenticated using (bucket_id = 'videos' and public.is_coach());

-- ---------- Compte coach ----------------------------------------------
-- Remplacez par le courriel d'Andrés (en minuscules) AVANT d'exécuter.
insert into public.invites (email, full_name, is_coach)
values ('functionalbodymethod@gmail.com', 'Andrés Romero', true);
