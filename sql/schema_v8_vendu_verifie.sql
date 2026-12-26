-- Suuf v8 : annonces vendues et vendeurs vérifiés (après schema_v7_moderation.sql). Relançable.
alter table annonces add column if not exists vendu boolean not null default false;
alter table annonces add column if not exists verifie boolean not null default false;
drop policy if exists "lecture annonces actives" on annonces;
create policy "lecture annonces actives" on annonces for select using (expire_le > now() and not masquee and not vendu);

create table if not exists vendeurs_verifies (user_id uuid primary key references auth.users(id) on delete cascade);
alter table vendeurs_verifies enable row level security;
drop policy if exists "admin lit les verifies" on vendeurs_verifies;
create policy "admin lit les verifies" on vendeurs_verifies for select to authenticated using (public.is_admin());

-- Le badge est calculé par la base : un vendeur ne peut pas se l'attribuer
create or replace function annonces_verifie() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.verifie := exists (select 1 from public.vendeurs_verifies where user_id = new.user_id);
  return new;
end $$;
drop trigger if exists annonces_verifie on annonces;
create trigger annonces_verifie before insert or update on annonces for each row execute function annonces_verifie();

create or replace function admin_verifier(p_user uuid, p_oui boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  if p_oui then insert into vendeurs_verifies values (p_user) on conflict do nothing;
  else delete from vendeurs_verifies where user_id = p_user; end if;
  update annonces set verifie = p_oui where user_id = p_user;
  perform admin_journal(case when p_oui then 'verifier_vendeur' else 'retirer_verification' end, p_user::text);
end $$;
revoke all on function admin_verifier(uuid, boolean) from public, anon;
grant execute on function admin_verifier(uuid, boolean) to authenticated;
