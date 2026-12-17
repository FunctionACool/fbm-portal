-- Migration 009 · Le coach peut modifier le courriel et le téléphone de tous ses clients
-- (À exécuter APRÈS la migration 008.) Sans danger si exécuté plusieurs fois.
-- Pour un compte actif, le courriel de connexion change aussi : le client garde son mot de passe.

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
  -- le courriel d'un compte actif ne change que par coach_set_email (qui change aussi la connexion)
  if not old.pending and new.id = old.id and coalesce(current_setting('fbm.allow_email', true), '') <> 'on' then
    new.email := old.email;
  end if;
  if new.email is not null then new.email := lower(trim(new.email)); end if;
  if new.email = '' then new.email := null; end if;
  return new;
end; $$;

create or replace function public.coach_set_email(client uuid, new_email text)
returns text language plpgsql security definer set search_path = public, auth as $$
declare
  e   text := lower(trim(coalesce(new_email, '')));
  old text;
  nm  text;
begin
  if not public.is_coach() then raise exception 'Réservé au coach'; end if;
  select lower(email), full_name into old, nm from public.profiles where id = client;
  if not found then raise exception 'Client introuvable'; end if;
  if e = coalesce(old, '') then return e; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Courriel invalide'; end if;
  if exists (select 1 from public.profiles where lower(email) = e and id <> client)
     or exists (select 1 from auth.users where lower(email) = e and id <> client) then
    raise exception 'Ce courriel est déjà utilisé par un autre compte';
  end if;
  -- compte de connexion (s'il existe)
  update auth.users set email = e, updated_at = now() where id = client;
  update auth.identities
     set identity_data = jsonb_set(coalesce(identity_data, '{}'::jsonb), '{email}', to_jsonb(e)), updated_at = now()
   where user_id = client and provider = 'email';
  -- invitation : suit le nouveau courriel
  if old is not null and exists (select 1 from public.invites where email = old) then
    insert into public.invites (email, full_name) values (e, coalesce(nm, '')) on conflict (email) do nothing;
    delete from public.invites where email = old;
  end if;
  perform set_config('fbm.allow_email', 'on', true);
  update public.profiles set email = e where id = client;
  return e;
end; $$;

revoke all on function public.coach_set_email(uuid, text) from public, anon;
grant execute on function public.coach_set_email(uuid, text) to authenticated;
