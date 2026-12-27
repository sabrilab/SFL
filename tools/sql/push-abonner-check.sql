-- Le banc SQL de push_abonner (27/12/2026) : les notifications suivent le
-- compte quand on en change sur le même téléphone. Même mise en place que
-- achats-xp-check.sql (supabase-reduit.sql, supabase-droits.sql, schema.sql) ;
-- transaction annulée, arrêt au premier ÉCHEC. JAMAIS sur la base de la ligue.
--   psql -v ON_ERROR_STOP=1 -f tools/sql/push-abonner-check.sql
--   1 la règle d'avant refuse le téléphone au nouveau compte (le bug) ;
--   2 push_abonner le lui donne, l'ancien compte ne l'a plus ;
--   3 l'historique : un retrait, un ajout ;
--   4 le même compte qui rouvre l'app ne change ni sa date, ni l'historique ;
--   5 l'adresse sans les bonnes clés ne prend pas le téléphone d'un autre ;
--   6 un mot de passe à changer, ou aucune session : rien ;
--   7 un service de push inconnu est refusé ; un téléphone neuf est abonné.

\set ON_ERROR_STOP 1
begin;
\ir achats-xp-donnees.sql

create function pg_temp.en(qui text, ordre text) returns text language plpgsql as $$
declare r text; uid uuid;
begin
  select id into uid from public.profiles where name = qui and id::text like 'e0000000-%';
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), true);
  set local role authenticated;
  execute ordre into r;
  reset role;
  return coalesce(r, 'null');
exception when others then
  reset role;
  return 'refus ' || sqlerrm;
end; $$;

create function pg_temp.vrai(nom text, cond boolean, detail text default '') returns text language plpgsql as $$
begin
  if cond is not true then raise exception 'ÉCHEC % %', nom, detail; end if;
  return nom || ' ok';
end; $$;

create function pg_temp.a_qui(tel text) returns text language sql as $$
  select p.name from public.push_abonnements a join public.profiles p on p.id = a.user_id where a.endpoint = 'https://fcm.googleapis.com/' || tel
$$;
-- En fonctions (volatiles) : une sous-requête de la même ligne verrait la table d'avant l'appel.
create function pg_temp.depuis(tel text) returns timestamptz language sql as $$
  select created_at from public.push_abonnements where endpoint = 'https://fcm.googleapis.com/' || tel
$$;
create function pg_temp.combien(tel text) returns bigint language sql as $$
  select count(*) from public.push_abonnements where endpoint = 'https://fcm.googleapis.com/' || tel
$$;
create function pg_temp.abonner(qui text, tel text, cles text) returns text language sql as $$
  select pg_temp.en(qui, format('select public.push_abonner(%L, %L, %L)::text', 'https://fcm.googleapis.com/' || tel, 'p-' || cles, 'a-' || cles))
$$;
create function pg_temp.traces(qui text, quoi text) returns bigint language sql as $$
  select count(*) from public.push_historique h join public.profiles p on p.id = h.user_id where p.name = qui and h.evenement = quoi
$$;

select pg_temp.vrai('0 Ilyes abonne son téléphone', pg_temp.abonner('IlyesXp', 't1', 'k1') = 'true' and pg_temp.a_qui('t1') = 'IlyesXp');
select pg_temp.vrai('1 le bug : la table refuse Kader', pg_temp.en('KaderXp', $q$insert into public.push_abonnements (endpoint, user_id, p256dh, auth) values ('https://fcm.googleapis.com/t1', auth.uid(), 'p-k1', 'a-k1') on conflict (endpoint) do update set user_id = excluded.user_id returning 'écrit'$q$) like 'refus%' and pg_temp.a_qui('t1') = 'IlyesXp');
select pg_temp.vrai('2 Kader se connecte sur ce téléphone', pg_temp.abonner('KaderXp', 't1', 'k1') = 'true' and pg_temp.a_qui('t1') = 'KaderXp' and pg_temp.combien('t1') = 1);
select pg_temp.vrai('3 l''historique suit', pg_temp.traces('IlyesXp', 'ajout') = 1 and pg_temp.traces('IlyesXp', 'retrait') = 1 and pg_temp.traces('KaderXp', 'ajout') = 1);

update public.push_abonnements set created_at = '2026-12-01' where endpoint like '%/t1';
select pg_temp.vrai('4 Kader rouvre l''app', pg_temp.abonner('KaderXp', 't1', 'k1') = 'true' and pg_temp.depuis('t1') = '2026-12-01' and pg_temp.traces('KaderXp', 'ajout') = 1);
select pg_temp.vrai('4 et Ilyes revient', pg_temp.abonner('IlyesXp', 't1', 'k1') = 'true' and pg_temp.a_qui('t1') = 'IlyesXp' and pg_temp.depuis('t1') = now());

select pg_temp.vrai('5 l''adresse seule ne prend rien', pg_temp.abonner('NaimXp', 't1', 'faux') = 'false' and pg_temp.a_qui('t1') = 'IlyesXp');
select pg_temp.vrai('5 une seule bonne clé non plus', pg_temp.en('NaimXp', $q$select public.push_abonner('https://fcm.googleapis.com/t1', 'p-k1', 'faux')::text$q$) = 'false' and pg_temp.en('NaimXp', $q$select public.push_abonner('https://fcm.googleapis.com/t1', 'faux', 'a-k1')::text$q$) = 'false' and pg_temp.a_qui('t1') = 'IlyesXp');

insert into public.mot_de_passe_a_changer (user_id) select id from public.profiles where name = 'NaimXp' on conflict do nothing;
select pg_temp.vrai('6 mot de passe à changer', pg_temp.abonner('NaimXp', 't1', 'k1') = 'false' and pg_temp.abonner('NaimXp', 't2', 'k2') = 'false' and pg_temp.a_qui('t2') is null and pg_temp.a_qui('t1') = 'IlyesXp');
delete from public.mot_de_passe_a_changer where user_id = (select id from public.profiles where name = 'NaimXp');
select pg_temp.vrai('6 personne', pg_temp.abonner('inconnu', 't1', 'k1') = 'false' and pg_temp.a_qui('t1') = 'IlyesXp');
select pg_temp.vrai('6 l''anonyme n''a pas la fonction', not has_function_privilege('anon', 'public.push_abonner(text, text, text)', 'execute'));

select pg_temp.vrai('7 service inconnu', pg_temp.en('NaimXp', $q$select public.push_abonner('https://exemple.invalid/x', 'p', 'a')::text$q$) like 'refus%');
select pg_temp.vrai('7 téléphone neuf', pg_temp.abonner('NaimXp', 't2', 'k2') = 'true' and pg_temp.a_qui('t2') = 'NaimXp');
rollback;
