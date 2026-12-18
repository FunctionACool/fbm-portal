-- Migration 012 · Rappels personnalisés (notifications push)
-- Fiche privée du client (ce que vous savez de lui), messages écrits par vous,
-- horaires par type (entraînements / rehab), appareils abonnés et historique.
-- À exécuter une fois dans Supabase → SQL Editor. Sans danger si exécuté plusieurs fois.

-- Ce que le coach sait du client : visible par le coach SEULEMENT
create table if not exists public.client_private (
  client_id  uuid primary key references public.profiles (id) on delete cascade on update cascade,
  nickname   text not null default '',     -- prénom ou surnom utilisé dans les messages
  interests  text not null default '',     -- goûts, sports, famille, objectifs…
  updated_at timestamptz not null default now()
);

-- Horaires des rappels de chaque client (heure de Montréal)
create table if not exists public.notif_settings (
  client_id        uuid primary key references public.profiles (id) on delete cascade on update cascade,
  workout_on       boolean not null default true,
  workout_times    text[]  not null default '{12:00}',
  rehab_on         boolean not null default true,
  rehab_times      text[]  not null default '{08:00}',
  only_if_not_done boolean not null default true,
  tz               text    not null default 'America/Toronto',
  updated_at       timestamptz not null default now()
);

-- Messages écrits par le coach (client_id vide = message pour tous les clients)
create table if not exists public.notif_messages (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid references public.profiles (id) on delete cascade on update cascade,
  kind         text not null default 'any' check (kind in ('workout', 'rehab', 'any')),
  title        text not null default '',
  body         text not null check (length(trim(body)) between 1 and 240),
  active       boolean not null default true,
  last_used_at timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists notif_messages_c_idx on public.notif_messages (client_id, kind);

-- Appareils où le client a activé les rappels
create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade on update cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index if not exists push_subscriptions_u_idx on public.push_subscriptions (user_id);

-- Historique des envois
create table if not exists public.notif_log (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.profiles (id) on delete cascade on update cascade,
  kind       text not null,                -- workout, rehab, manual
  slot       text not null default '',     -- heure prévue (évite les doublons)
  title      text not null default '',
  body       text not null default '',
  devices    int  not null default 0,
  delivered  int  not null default 0,
  sent_at    timestamptz not null default now()
);
create index if not exists notif_log_c_idx on public.notif_log (client_id, sent_at desc);

-- Réglages publics de l'app (ex. clé publique des notifications)
create table if not exists public.app_settings (
  key   text primary key,
  value text not null default ''
);

-- ---------- Sécurité ----------
alter table public.client_private     enable row level security;
alter table public.notif_settings     enable row level security;
alter table public.notif_messages     enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notif_log          enable row level security;
alter table public.app_settings       enable row level security;

drop policy if exists cp_coach on public.client_private;
create policy cp_coach on public.client_private for all to authenticated using (public.is_coach()) with check (public.is_coach());
drop policy if exists ns_coach on public.notif_settings;
create policy ns_coach on public.notif_settings for all to authenticated using (public.is_coach()) with check (public.is_coach());
drop policy if exists nm_coach on public.notif_messages;
create policy nm_coach on public.notif_messages for all to authenticated using (public.is_coach()) with check (public.is_coach());
drop policy if exists nl_coach on public.notif_log;
create policy nl_coach on public.notif_log for select to authenticated using (public.is_coach());

drop policy if exists ps_select on public.push_subscriptions;
drop policy if exists ps_insert on public.push_subscriptions;
drop policy if exists ps_update on public.push_subscriptions;
drop policy if exists ps_delete on public.push_subscriptions;
create policy ps_select on public.push_subscriptions for select to authenticated using (user_id = auth.uid() or public.is_coach());
create policy ps_insert on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy ps_update on public.push_subscriptions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ps_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid() or public.is_coach());

drop policy if exists as_read on public.app_settings;
drop policy if exists as_write on public.app_settings;
create policy as_read on public.app_settings for select to authenticated using (true);
create policy as_write on public.app_settings for all to authenticated using (public.is_coach()) with check (public.is_coach());

grant select, insert, update, delete on public.client_private, public.notif_settings, public.notif_messages,
  public.push_subscriptions, public.app_settings to authenticated;
grant select on public.notif_log to authenticated;
