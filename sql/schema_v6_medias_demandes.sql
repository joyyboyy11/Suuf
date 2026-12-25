-- Suuf v6 : photos, messages vocaux, demandes d'achat (après schema_v5_elevage.sql). Relançable.
alter table annonces add column if not exists photo_url text;
alter table annonces add column if not exists audio_url text;
alter table annonces drop constraint if exists annonces_medias_ck;
alter table annonces add constraint annonces_medias_ck check (
  (photo_url is null or photo_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/medias/[A-Za-z0-9/_.-]+$') and
  (audio_url is null or audio_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/medias/[A-Za-z0-9/_.-]+$'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medias', 'medias', true, 2097152, array['image/jpeg','audio/webm','audio/mp4','audio/ogg'])
on conflict (id) do nothing;
drop policy if exists "envoyer ses medias" on storage.objects;
create policy "envoyer ses medias" on storage.objects for insert to authenticated
  with check (bucket_id = 'medias' and (storage.foldername(name))[1] = auth.uid()::text);

create table if not exists demandes (
  id bigint generated always as identity primary key,
  produit text not null check (char_length(produit) between 2 and 60),
  quantite text not null check (char_length(quantite) between 1 and 40),
  zone text not null check (char_length(zone) between 2 and 80),
  telephone text not null check (telephone ~ '^[0-9]{8,15}$'),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table demandes enable row level security;
drop policy if exists "lire demandes" on demandes;
create policy "lire demandes" on demandes for select using (true);
drop policy if exists "creer demande" on demandes;
create policy "creer demande" on demandes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "supprimer sa demande" on demandes;
create policy "supprimer sa demande" on demandes for delete to authenticated using (user_id = auth.uid());
