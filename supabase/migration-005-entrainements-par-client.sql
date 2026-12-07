-- Migration 005 · Entraînements personnels par client
-- client_id vide = modèle de la bibliothèque ; rempli = entraînement propre à ce client.
alter table public.workouts add column if not exists client_id uuid references public.profiles (id) on delete cascade;
create index if not exists workouts_client_idx on public.workouts (client_id);

-- Les entraînements déjà assignés à un seul client deviennent ses entraînements personnels.
update public.workouts w set client_id = x.client_id
from (select workout_id, min(client_id::text)::uuid as client_id
      from public.client_workouts group by workout_id having count(distinct client_id) = 1) x
where w.id = x.workout_id and w.client_id is null;
