-- Migration 011 · Vidéos des clients (filmées par le coach, envoyées depuis la galerie)
-- Bucket privé « client-videos » : le coach voit tout ; chaque client ne voit que SES vidéos
-- marquées « visibles ». À exécuter une fois dans Supabase → SQL Editor (sans danger si répété).

create table if not exists public.client_videos (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.profiles (id) on delete cascade on update cascade,
  video_date date not null default current_date,
  title      text not null default '',
  exercise   text not null default '',
  note       text not null default '',
  path       text not null unique,
  visible    boolean not null default true,
  size_bytes bigint,
  created_at timestamptz not null default now()
);
create index if not exists client_videos_c_idx on public.client_videos (client_id, video_date desc);

alter table public.client_videos enable row level security;
drop policy if exists cv_select on public.client_videos;
drop policy if exists cv_write on public.client_videos;
create policy cv_select on public.client_videos for select to authenticated
  using ((client_id = auth.uid() and visible) or public.is_coach());
create policy cv_write on public.client_videos for all to authenticated
  using (public.is_coach()) with check (public.is_coach());
grant select, insert, update, delete on public.client_videos to authenticated;

-- Bucket privé, 50 Mo max par fichier (limite du plan gratuit)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('client-videos', 'client-videos', false, 52428800, array['video/*'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists cvid_coach on storage.objects;
drop policy if exists cvid_client_read on storage.objects;
create policy cvid_coach on storage.objects for all to authenticated
  using (bucket_id = 'client-videos' and public.is_coach())
  with check (bucket_id = 'client-videos' and public.is_coach());
create policy cvid_client_read on storage.objects for select to authenticated
  using (bucket_id = 'client-videos' and exists (
    select 1 from public.client_videos v
    where v.path = storage.objects.name and v.client_id = auth.uid() and v.visible));
