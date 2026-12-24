-- Suuf v5 : partie éleveur (à exécuter après schema_v4_admin.sql). Relançable.
alter table annonces add column if not exists categorie text not null default 'culture';
alter table annonces add column if not exists unite text not null default 'kg';
alter table annonces drop constraint if exists annonces_elevage_ck;
alter table annonces add constraint annonces_elevage_ck check (
  categorie in ('culture','elevage') and unite in ('kg','tete','litre','plateau'));
