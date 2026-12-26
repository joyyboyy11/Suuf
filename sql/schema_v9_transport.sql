-- Suuf v9 : espace Transporteur (après schema_v8_vendu_verifie.sql). Relançable.
create table if not exists transporteurs (
  id bigint generated always as identity primary key,
  vehicule text not null check (vehicule in ('charrette','moto','pickup','camion')),
  zone text not null check (char_length(zone) between 2 and 80),
  trajets text not null check (char_length(trajets) between 2 and 160),
  telephone text not null check (telephone ~ '^[0-9]{8,15}$'),
  photo_url text check (photo_url is null or photo_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/medias/[A-Za-z0-9/_.-]+$'),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table transporteurs enable row level security;
drop policy if exists "lire transporteurs" on transporteurs;
create policy "lire transporteurs" on transporteurs for select using (true);
drop policy if exists "creer transporteur" on transporteurs;
create policy "creer transporteur" on transporteurs for insert to authenticated
  with check (user_id = auth.uid() and not public.est_banni());
drop policy if exists "supprimer transporteur" on transporteurs;
create policy "supprimer transporteur" on transporteurs for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());
