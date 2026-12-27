// Le lundi matin : ferme la convocation du dimanche passé et, pendant la
// saison officielle seulement, ouvre celle du dimanche qui vient.
//
// Appelée par le cron Vercel (voir vercel.json) chaque lundi. Hors saison
// (tout janvier 2027 : des concepts et un amical), elle n'ouvre RIEN : un
// dimanche ne s'ouvre que par un admin (Admin → Journée,
// lib/sfl/convocation-ouverte.ts). Bola, 27/12/2026 : « À partir du 7
// février, on reprend la SFL en ligue […] chaque semaine, préparer les
// dimanches, sans que l'admin ait à ouvrir. » Le calendrier et la décision
// sont dans lib/sfl/saison-officielle.ts ; un dimanche ouvert d'avance ou
// retiré par un admin ne bouge pas.
//
// Au passage, elle vide le journal d'usage, le suivi des notifications et les
// liens de parrainage ouverts de ce qui a plus de 13 mois, comme le promet la
// politique de confidentialité, et numérote les nouveaux Fondateurs
// (fondateurs_attribuer, 10 recrues actives).
//
// L'expiration du vendredi minuit et la révélation des équipes du vendredi
// 19h n'ont PAS besoin du serveur : elles sont jugées à l'affichage par
// lib/sfl/convocation-temps.ts, à l'heure de Paris.
//
// Sécurité : si CRON_SECRET est posé dans Vercel, l'appel doit le porter
// (en-tête Authorization) — c'est ce que fait le cron Vercel de lui-même.
// Sans secret, la route ne travaille que le lundi matin, heure de Paris, là
// où passe le cron : elle n'y fait rien de plus que ce que le cron ferait.
//
// Une erreur ne sort jamais telle quelle (audit de sécurité du 03/11/2026,
// T13) : l'appelant, qui peut être anonyme, ne reçoit qu'un message
// générique ; le détail (message de la base, connexion refusée) reste dans
// le journal du serveur, sans le nom de la variable de connexion.

import { NextRequest, NextResponse } from "next/server";
import { Client } from "pg";
import { candidateUrls, normalizeDbUrl } from "@/lib/server/migrate";
import { dimanchePasse, instantParis } from "@/lib/sfl/convocation-temps";
import { dimancheAOuvrir, rendezVousDuDimanche, type LigneConvocation } from "@/lib/sfl/saison-officielle";
import type { Saison } from "@/lib/sfl/saisie/types";

export const dynamic = "force-dynamic";

/** Ce que reçoit l'appelant quand le ménage échoue : rien de la base ni de la connexion. */
const ECHEC = { status: "error", message: "Le ménage de la semaine n'a pas pu se faire." } as const;

/** Le lundi de 5 h à 14 h, heure de Paris : la fenêtre du cron (7 h UTC, à l'heure près). */
function fenetreDuCron(date: Date): boolean {
  const { jourIso, heure } = instantParis(date);
  return jourIso === 1 && heure >= 5 && heure < 14;
}

export async function GET(req: NextRequest) {
  // Le cron Vercel présente le secret ; un appel anonyme est refusé si le
  // secret existe. Sans secret configuré, seulement dans la fenêtre du cron.
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  if (!secret && !fenetreDuCron(new Date())) {
    return NextResponse.json({ error: "Seulement le lundi matin." }, { status: 403 });
  }

  const candidates = candidateUrls();
  if (candidates.length === 0) {
    return NextResponse.json({ status: "not-configured" });
  }

  let essais = 0;
  for (const c of candidates) {
    essais += 1;
    const client = new Client({
      connectionString: normalizeDbUrl(c.url),
      connectionTimeoutMillis: 8000,
    });
    try {
      await client.connect();
    } catch (e) {
      // La connexion par son rang seulement, jamais par le nom de sa variable.
      console.error(`[cron] connexion ${essais}/${candidates.length} :`, e instanceof Error ? e.message : String(e));
      await client.end().catch(() => {});
      continue;
    }

    try {
      // Le journal d'usage et le suivi des notifications : 13 mois au plus
      // (politique de confidentialité). L'arrivée d'un téléphone toujours
      // abonné reste : sans elle, la courbe des abonnés le perdrait.
      await client
        .query("delete from public.activity where created_at < now() - interval '13 months'")
        .catch((e) => console.error("[cron] journal d'usage :", e instanceof Error ? e.message : e));
      await client
        .query(
          `delete from public.push_envois where envoyee_le < now() - interval '13 months';
           delete from public.push_historique h
            where h.le < now() - interval '13 months'
              and not exists (select 1 from public.push_abonnements a where md5(a.endpoint) = h.appareil)`
        )
        .catch((e) => console.error("[cron] suivi des notifications :", e instanceof Error ? e.message : e));
      // Les liens de parrainage ouverts : 13 mois au plus, eux aussi.
      await client
        .query(
          `delete from public.parrainage_visites where created_at < now() - interval '13 months';
           delete from public.site_visites where created_at < now() - interval '13 months'`
        )
        .catch((e) => console.error("[cron] liens de parrainage ouverts :", e instanceof Error ? e.message : e));
      // Les Fondateurs : ceux qui ont passé 10 recrues actives cette semaine
      // reçoivent leur numéro sur 500 (l'app le fait aussi à l'ouverture).
      await client
        .query("select public.fondateurs_attribuer()")
        .catch((e) => console.error("[cron] fondateurs :", e instanceof Error ? e.message : e));
      // Les vidéos : qui les a vues, et les liens partagés ouverts (13 mois).
      await client
        .query(
          `delete from public.video_vues where derniere < now() - interval '13 months';
           delete from public.video_liens where created_at < now() - interval '13 months'`
        )
        .catch((e) => console.error("[cron] vidéos :", e instanceof Error ? e.message : e));

      // Les dimanches passés se ferment ; un dimanche à venir ne bouge pas.
      const maintenant = new Date();
      const { rows } = await client.query<{ id: string; date_label: string }>(
        "select id, date_label from public.convocations where statut = 'ouverte'"
      );
      const passees = rows.filter((c) => dimanchePasse(c.date_label, maintenant)).map((c) => c.id);
      if (passees.length) {
        await client.query("update public.convocations set statut = 'cloturee' where id = any($1::bigint[])", [passees]);
      }

      // Pendant la saison officielle, le dimanche qui vient s'ouvre à toute la ligue.
      const { rows: lignes } = await client.query<LigneConvocation>(
        "select date_label, statut, created_at from public.convocations order by id desc limit 20"
      );
      const label = dimancheAOuvrir(lignes, maintenant);
      if (label) {
        const { rows: doc } = await client.query<{ data: Saison }>("select data from public.saison where id = 1");
        const { heure, lieu } = rendezVousDuDimanche(doc[0]?.data ?? null, label);
        await client.query(
          `insert into public.convocations (journee, jour, date_label, heure, lieu, statut)
           select coalesce(max(journee), 0) + 1, 'Dimanche', $1, $2, $3, 'ouverte' from public.convocations`,
          [label, heure, lieu]
        );
      }
      return NextResponse.json({ status: "ok", fermees: passees.length, ouverte: label });
    } catch (e) {
      console.error("[cron] convocations :", e instanceof Error ? e.message : String(e));
      return NextResponse.json(ECHEC, { status: 500 });
    } finally {
      await client.end().catch(() => {});
    }
  }

  return NextResponse.json(ECHEC, { status: 500 });
}
