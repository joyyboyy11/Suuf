-- Suuf v7 : modération (après schema_v4_admin.sql et schema_v6_medias_demandes.sql). Relançable.
create or replace function admin_retirer_media(p_id text, p_type text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  if p_type = 'photo' then update annonces set photo_url = null where id::text = p_id;
  elsif p_type = 'audio' then update annonces set audio_url = null where id::text = p_id;
  else raise exception 'Type inconnu.'; end if;
  perform admin_journal('retirer_' || p_type, p_id);
end $$;

create or replace function admin_supprimer_demande(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  perform assert_admin();
  delete from demandes where id = p_id returning to_jsonb(demandes.*) into d;
  perform admin_journal('supprimer_demande', p_id::text, d);
end $$;
revoke all on function admin_retirer_media(text, text), admin_supprimer_demande(bigint) from public, anon;
grant execute on function admin_retirer_media(text, text), admin_supprimer_demande(bigint) to authenticated;

drop policy if exists "admin voit les medias" on storage.objects;
create policy "admin voit les medias" on storage.objects for select to authenticated
  using (bucket_id = 'medias' and public.is_admin());
drop policy if exists "admin supprime les medias" on storage.objects;
create policy "admin supprime les medias" on storage.objects for delete to authenticated
  using (bucket_id = 'medias' and public.is_admin());

-- Un compte suspendu ne peut plus envoyer de fichiers ni publier de demandes
create or replace function est_banni() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.bannis where user_id = auth.uid())
$$;
drop policy if exists "envoyer ses medias" on storage.objects;
create policy "envoyer ses medias" on storage.objects for insert to authenticated
  with check (bucket_id = 'medias' and (storage.foldername(name))[1] = auth.uid()::text and not public.est_banni());
drop policy if exists "creer demande" on demandes;
create policy "creer demande" on demandes for insert to authenticated
  with check (user_id = auth.uid() and not public.est_banni());
