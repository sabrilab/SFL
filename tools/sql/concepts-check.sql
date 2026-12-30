-- Le banc SQL des concepts de la SFL (27/12/2026, src/lib/sfl/concepts.ts ;
-- supabase/schema.sql, public.concepts et public.concept_joueurs).
--
-- À jouer sur un Postgres 16 local, JAMAIS sur la base de la ligue : d'abord
-- tools/sql/supabase-reduit.sql sur un Postgres nu, puis supabase/schema.sql en
-- entier, deux fois de suite, puis ce fichier (depuis tools/sql) :
--
--   psql -v ON_ERROR_STOP=1 -f tools/sql/concepts-check.sql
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

-- 1 · Les deux de janvier, cachés, nés une seule fois (le schéma a été joué deux fois).
select pg_temp.egal('1 le 1 contre 1 et sa finale', (select string_agg(jour || coalesce(' ' || etape, '') || ' ' || ouvert || ' ' || reponses, ', ' order by jour) from public.concepts),
  '2027-01-03 false true, 2027-01-17 La finale false false');

-- Les essais, à la date du jour.
delete from public.concepts;
insert into public.concepts (id, face, nom, jour, ouvert, reponses) overriding system value
select x.id, '1c1', '1 contre 1', (now() at time zone 'Europe/Paris')::date + x.ecart, x.ouvert, x.reponses
  from (values (901, 7, true, true), (902, 7, false, true), (903, 7, true, false), (904, -1, true, true), (905, 0, true, true)) x(id, ecart, ouvert, reponses);
-- Naim est un joueur Bola (venu par le site, hors de l'effectif) ; Badis a un compte de la ligue que
-- l'effectif a perdu, il répond comme au dimanche ; Sami n'est pas validé.
insert into public.parrainages (filleul, canal) select id, 'site' from public.profiles where name = 'Naim' and id::text like 'd0000000-%';
update public.saison set data = jsonb_set(data, '{roster}', '[{"name":"Ilyes"},{"name":"Théo"},{"name":"Sami"},{"name":"Kader"}]') where id = 1;
update public.profiles set valide = false where name = 'Sami' and id::text like 'd0000000-%';

create function pg_temp.reponse(concept int, qui text, r text default 'present') returns text language sql as $$
  select format('insert into public.concept_joueurs (concept_id, player_id, reponse) select %s, id, %L from (values (%L::uuid)) t(id)', concept, r,
    (select id from public.profiles where name = qui and id::text like 'd0000000-%'))
$$;

-- 2 · Lire : les ouverts pour la ligue et les joueurs Bola, tout pour l'admin, rien sans compte validé.
select pg_temp.egal('2 un joueur voit les ouverts', pg_temp.en('Théo', 'select 1 from public.concepts'), '4');
select pg_temp.egal('2 un joueur Bola aussi', pg_temp.en('Naim', 'select 1 from public.concepts'), '4');
select pg_temp.egal('2 l''admin voit tout', pg_temp.en('Ilyes', 'select 1 from public.concepts'), '5');
select pg_temp.egal('2 un compte en attente ne voit rien', pg_temp.en('Sami', 'select 1 from public.concepts'), '0');
select pg_temp.egal('2 sans compte, refus', pg_temp.en('personne', 'select 1 from public.concepts'), '42501');

-- 3 · Répondre : une fois, pour soi, à un concept ouvert et pas passé.
select pg_temp.egal('3 je viens', pg_temp.en('Théo', pg_temp.reponse(901, 'Théo')), '1');
select pg_temp.egal('3 une seule fois', pg_temp.en('Théo', pg_temp.reponse(901, 'Théo', 'absent')), '23505');
select pg_temp.egal('3 pas pour un autre', pg_temp.en('Théo', pg_temp.reponse(901, 'Badis')), '42501');
select pg_temp.egal('3 le jour même', pg_temp.en('Théo', pg_temp.reponse(905, 'Théo')), '1');
select pg_temp.egal('3 pas à un concept caché', pg_temp.en('Théo', pg_temp.reponse(902, 'Théo')), '42501');
select pg_temp.egal('3 pas quand c''est fermé', pg_temp.en('Théo', pg_temp.reponse(903, 'Théo')), '42501');
select pg_temp.egal('3 pas le lendemain', pg_temp.en('Théo', pg_temp.reponse(904, 'Théo')), '42501');
select pg_temp.egal('3 pas un joueur Bola', pg_temp.en('Naim', pg_temp.reponse(901, 'Naim')), '42501');
select pg_temp.egal('3 un membre que l''effectif a perdu', pg_temp.en('Badis', pg_temp.reponse(905, 'Badis')), '1');
select pg_temp.egal('3 la réponse est scellée', pg_temp.en('Théo', 'delete from public.concept_joueurs'), '0');
select pg_temp.egal('3 et ne se change pas', pg_temp.en('Théo', $$update public.concept_joueurs set reponse = 'absent'$$), '42501');
select pg_temp.egal('3 ni sa date', pg_temp.en('Badis', 'insert into public.concept_joueurs (concept_id, player_id, reponse, created_at) values (901, ''d0000000-0000-0000-0000-00000000000d'', ''present'', ''2020-01-01'')'), '42501');

-- 4 · Régler : l'admin seul.
select pg_temp.egal('4 un joueur ne crée pas', pg_temp.en('Théo', $$insert into public.concepts (face, nom, jour) values ('mots', 'Tir au but', '2027-01-10')$$), '42501');
select pg_temp.egal('4 ni ne règle', pg_temp.en('Théo', $$update public.concepts set heure = '14h00'$$), '0');
select pg_temp.egal('4 l''admin crée', pg_temp.en('Ilyes', $$insert into public.concepts (face, nom, jour) values ('mots', 'Tir au but', '2027-01-10')$$), '1');
select pg_temp.egal('4 l''admin donne l''heure', pg_temp.en('Ilyes', $$update public.concepts set heure = '14h00' where id = 901$$), '1');
select pg_temp.egal('4 une heure lisible', pg_temp.en('Ilyes', $$update public.concepts set heure = '14:00' where id = 901$$), '23514');
select pg_temp.egal('4 l''admin efface une réponse', pg_temp.en('Ilyes', 'delete from public.concept_joueurs where concept_id = 901'), '1');
select pg_temp.egal('4 et le joueur répond de nouveau', pg_temp.en('Théo', pg_temp.reponse(901, 'Théo', 'absent')), '1');
select pg_temp.egal('4 l''admin supprime', pg_temp.en('Ilyes', 'delete from public.concepts where id = 901'), '1');
select pg_temp.egal('4 et ses réponses partent', (select count(*)::text from public.concept_joueurs where concept_id = 901), '0');

-- L'admin publie un concept caché depuis la Map : le joueur le voit et y répond.
select pg_temp.egal('4 un joueur ne publie pas', pg_temp.en('Théo', $$update public.concepts set ouvert = true where id = 902$$), '0');
select pg_temp.egal('4 l''admin publie', pg_temp.en('Ilyes', $$update public.concepts set ouvert = true where id = 902$$), '1');
select pg_temp.egal('4 le joueur y répond', pg_temp.en('Théo', pg_temp.reponse(902, 'Théo')), '1');

-- 5 · Les équipes du 11 contre 11 : l'admin compose, la ligue les voit une fois publiées.
select pg_temp.egal('5 l''admin compose', pg_temp.en('Ilyes', $$insert into public.concept_feuilles (concept_id, places) values (903, '{"N9":"Théo","A":"Joad"}') on conflict (concept_id) do update set places = excluded.places$$), '1');
select pg_temp.egal('5 et recompose', pg_temp.en('Ilyes', $$insert into public.concept_feuilles (concept_id, places) values (903, '{"B9":"Théo"}') on conflict (concept_id) do update set places = excluded.places$$), '1');
select pg_temp.egal('5 un joueur ne voit pas le brouillon', pg_temp.en('Théo', 'select 1 from public.concept_feuilles'), '0');
select pg_temp.egal('5 ne compose pas', pg_temp.en('Théo', $$insert into public.concept_feuilles (concept_id, places) values (905, '{"N9":"Théo"}')$$), '42501');
select pg_temp.egal('5 ne publie pas', pg_temp.en('Théo', 'update public.concept_feuilles set publiee = true'), '0');
select pg_temp.egal('5 l''admin publie', pg_temp.en('Ilyes', $$insert into public.concept_feuilles (concept_id, publiee) values (903, true) on conflict (concept_id) do update set publiee = excluded.publiee$$), '1');
select pg_temp.egal('5 les places restent', (select places::text from public.concept_feuilles where concept_id = 903), '{"B9": "Théo"}');
select pg_temp.egal('5 la ligue les voit', pg_temp.en('Théo', 'select 1 from public.concept_feuilles'), '1');
select pg_temp.egal('5 un compte en attente, non', pg_temp.en('Sami', 'select 1 from public.concept_feuilles'), '0');
select pg_temp.egal('5 sans compte, refus', pg_temp.en('personne', 'select 1 from public.concept_feuilles'), '42501');
select pg_temp.egal('5 des places, rien d''autre', pg_temp.en('Ilyes', $$update public.concept_feuilles set places = '[]'$$), '23514');

-- 6 · Rien de la ligue n'a bougé.
select pg_temp.egal('6 aucune convocation', (select count(*)::text from public.convocations), '0');

select 'concepts-check : tout est ok' as bilan;
rollback;
