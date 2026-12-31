-- Le banc SQL des cartes Coach et Arbitre (31/12/2026, src/lib/sfl/cartes-role.ts ;
-- supabase/schema.sql, public.cartes_role) : l'admin seul donne et reprend.
--
-- À jouer sur un Postgres 16 local, JAMAIS sur la base de la ligue : d'abord
-- tools/sql/supabase-reduit.sql sur un Postgres nu, puis supabase/schema.sql en
-- entier, deux fois de suite, puis ce fichier (depuis tools/sql) :
--
--   psql -v ON_ERROR_STOP=1 -f tools/sql/cartes-role-check.sql
--
-- Tout se passe dans une transaction annulée à la fin : rien ne reste.

\set ON_ERROR_STOP 1
begin;
\ir feuille-direct-donnees.sql

create function pg_temp.en(qui text, ordre text) returns text language plpgsql as $$
declare n bigint; uid uuid;
begin
  select id into uid from public.profiles where name = qui and id::text like 'd0000000-%';
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), true);
  execute 'set local role ' || case when uid is null then 'anon' else 'authenticated' end;
  execute ordre;
  get diagnostics n = row_count;
  reset role;
  return n::text;
exception when others then
  reset role;
  return sqlstate;
end; $$;

create function pg_temp.egal(nom text, eu text, voulu text) returns text language plpgsql as $$
begin
  if eu is distinct from voulu then raise exception 'ÉCHEC % : %, attendu %', nom, eu, voulu; end if;
  return nom || ' ok';
end; $$;

update public.profiles set valide = false where name = 'Sami' and id::text like 'd0000000-%';
create function pg_temp.donner(qui text, r text) returns text language sql as $$
  select format('insert into public.cartes_role (player_id, role) values (%L, %L) on conflict (player_id, role) do nothing',
    (select id from public.profiles where name = qui and id::text like 'd0000000-%'), r)
$$;

-- 1 · Donner : l'admin seul, une fois par rôle, et seulement ces deux rôles.
select pg_temp.egal('1 un joueur ne se donne rien', pg_temp.en('Théo', pg_temp.donner('Théo', 'coach')), '42501');
select pg_temp.egal('1 l''admin donne', pg_temp.en('Ilyes', pg_temp.donner('Théo', 'coach')), '1');
select pg_temp.egal('1 deux fois, rien de plus', pg_temp.en('Ilyes', pg_temp.donner('Théo', 'coach')), '0');
select pg_temp.egal('1 les deux cartes', pg_temp.en('Ilyes', pg_temp.donner('Théo', 'arbitre')), '1');
select pg_temp.egal('1 un autre rôle', pg_temp.en('Ilyes', pg_temp.donner('Théo', 'media')), '23514');
select pg_temp.egal('1 le joueur reste joueur', (select arbitre::text || ' ' || coalesce(compte, 'null') from public.profiles where name = 'Théo' and id::text like 'd0000000-%'), 'false null');

-- 2 · Lire : la ligue ; ni un compte pas validé, ni un visiteur.
select pg_temp.egal('2 un joueur', pg_temp.en('Théo', 'select 1 from public.cartes_role'), '2');
select pg_temp.egal('2 pas validé', pg_temp.en('Sami', 'select 1 from public.cartes_role'), '0');
select pg_temp.egal('2 visiteur', pg_temp.en('personne', 'select 1 from public.cartes_role'), '42501');

-- 3 · Reprendre : l'admin seul ; une carte ne se réécrit pas.
select pg_temp.egal('3 un joueur', pg_temp.en('Théo', 'delete from public.cartes_role'), '0');
select pg_temp.egal('3 réécrire', pg_temp.en('Ilyes', 'update public.cartes_role set role = ''coach'''), '42501');
select pg_temp.egal('3 l''admin', pg_temp.en('Ilyes', 'delete from public.cartes_role where role = ''coach'''), '1');

rollback;
\echo cartes-role-check.sql : ok
