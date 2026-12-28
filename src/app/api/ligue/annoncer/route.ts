// Les annonces de la ligue par notification (lib/sfl/annonces-ligue.ts) :
//   · la convocation du dimanche, le lundi matin, à toute la ligue —
//     « J4 · Dimanche 1er novembre » · « 12h30 à l'Hippodrome de Marcq. Tu
//     viens ? » (motif « convocation ») ;
//   · les résultats d'une journée, une fois sa feuille remplie, chacun le
//     sien — « J3 · Tu es le MVP », « J3 · Victoire 4 – 2 »… (motif
//     « resultats ») ; dès la J5, à la révélation (revelation.ts), avec sa
//     division (« Tu montes en D2. »). Avant, la route répond fini: false et
//     `apres` : l'heure de la révélation, où le téléphone rappelle.
//   · les résultats finaux de la saison 1, à toute la ligue, à l'heure où ils
//     se dévoilent (Bola, 28/12 ; motif « resultats ») ; /api/ligue/devoilement
//     fait le même envoi pour le cron ;
//   · les points des votes de la saison, une demi-heure après, à ceux qui en
//     ont (Bola, 27/12 ; motif « resultats »).
//
// Qui l'appelle : n'importe quel joueur de la ligue, sans le savoir — l'app
// la sonne à l'ouverture (lib/sfl/ligue-annonce.ts), comme les divisions et
// l'outsider : la ligue ouvre l'app bien plus souvent qu'un cron ne passe.
// Rejouer l'appel ne renvoie rien : chaque joueur est « réservé » dans
// annonces_envois avant l'envoi (insert … on conflict do nothing), si bien
// que deux appels simultanés ne préviennent personne deux fois. Un envoi qui
// échoue partout libère la réservation : le prochain appel réessaie. Elles
// partent par prevenir (lib/server/push-envoi.ts) : Admin → Activité compte
// qui les a reçues, touchées, et qui a répondu à la convocation
// (push_effet_presence, supabase/schema.sql).
//
// La route agit avec la clé secrète : elle exige une session de membre.
//
// Depuis le 08/11/2026, l'appelant passe par estMembre
// (serveur-ligue.server.ts) : validé, et pas tant qu'il doit encore changer
// son mot de passe (mot_de_passe_a_changer), comme est_membre() en base. Un
// compte verrouillé reçoit le refus d'un compte non validé, avant tout envoi,
// écriture ou appel payant.

import { NextRequest, NextResponse } from "next/server";
import { abonnesDeLaLigue, annoncer, annoncerDevoilement } from "@/lib/server/annonce-ligue";
import { cleVapid } from "@/lib/server/web-push";
import { appelant, estMembre, serveur } from "@/lib/sfl/serveur-ligue.server";
import { lireSaisonServeur } from "@/lib/sfl/saison-serveur.server";
import {
  convocationAAnnoncer,
  devoilementAAnnoncer,
  heureDuDevoilement,
  repriseAAnnoncer,
  resultatsAAnnoncer,
  texteReprise,
  texteResultats,
  texteVotes,
  votesAAnnoncer,
  type ConvocationOuverte,
} from "@/lib/sfl/annonces-ligue";
import { suspenduPour } from "@/lib/sfl/cartons";
import { revelation, revelationAttendue } from "@/lib/sfl/revelation";
import { computeJournees } from "@/lib/sfl/saisie/engine";
import { numeroSaison } from "@/lib/sfl/saisie/types";
import { voixDeLaSaison } from "@/lib/sfl/votes";

export const maxDuration = 30;

const couper = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export async function POST(req: NextRequest) {
  const sb = serveur();
  if (!sb) return NextResponse.json({ error: "pas branché" }, { status: 503 });
  const moi = await appelant(sb, req);
  if (!moi) return NextResponse.json({ error: "Session requise." }, { status: 401 });
  // Membre au sens d'estMembre : validé, et pas tant qu'il doit encore changer son mot de passe (08/11/2026).
  if (!(await estMembre(sb, moi.id))) return NextResponse.json({ error: "Réservé aux joueurs de la ligue." }, { status: 403 });

  // La saison publiée (sans les journées en brouillon : aucun « J4 · Tu es
  // le MVP » ne part d'une feuille cachée), les arbitres et les membres qui
  // ne jouent pas masqués, comme sur les téléphones.
  let lue: Awaited<ReturnType<typeof lireSaisonServeur>>;
  try {
    lue = await lireSaisonServeur(sb);
  } catch {
    return NextResponse.json({ envoyes: 0, fini: false });
  }
  const saison = lue?.brute;
  if (!saison) return NextResponse.json({ envoyes: 0, fini: true });
  const ligne = { updated_at: lue?.updatedAt ?? undefined };
  const { data: convocations } = await sb
    .from("convocations")
    .select("id, date_label, created_at, heure, lieu")
    .eq("statut", "ouverte")
    .order("id", { ascending: false })
    .limit(1);
  const maintenant = new Date();
  const convocation = convocationAAnnoncer(saison, (convocations?.[0] as ConvocationOuverte | undefined) ?? null, maintenant);
  const publieLe = ligne?.updated_at ? new Date(ligne.updated_at).getTime() : maintenant.getTime();
  const resultats = resultatsAAnnoncer(saison, publieLe, maintenant);
  const reprise = repriseAAnnoncer(saison, maintenant);
  const devoilement = devoilementAAnnoncer(saison, maintenant);
  const votes = votesAAnnoncer(saison, maintenant);
  // Une révélation attendue aujourd'hui (revelation.ts) : rien n'est fini, rappeler à l'heure dite.
  const attendue = lue ? revelationAttendue(lue.direct, maintenant) : null;
  const metaAttendue = attendue != null ? lue!.direct.journees.find((m) => m.j === attendue) : undefined;
  const rev = metaAttendue ? revelation(metaAttendue, numeroSaison(lue!.direct), maintenant) : null;
  // Les résultats finaux : à leur heure, puis à celle du message des votes.
  const apres = heureDuDevoilement(saison, maintenant);
  const enAttente = rev && rev.getTime() > maintenant.getTime() ? { fini: false, apres: rev.toISOString() } : attendue != null || apres ? { fini: false, ...(apres && { apres }) } : null;
  if (!convocation && !resultats && !reprise && !devoilement && !votes) return NextResponse.json({ envoyes: 0, ...(enAttente ?? { fini: true }) });

  const cle = cleVapid();
  if (!cle) return NextResponse.json({ envoyes: 0, fini: true });

  // Les joueurs de la ligue qui ont un téléphone abonné.
  const { joueurs: idDe, tous } = await abonnesDeLaLigue(sb, saison);
  if (!tous.size) return NextResponse.json({ envoyes: 0, fini: true });

  let envoyes = 0;
  let fini = true;
  if (convocation) {
    // Un suspendu (carton rouge, lib/sfl/cartons.ts) n'est pas convoqué : « Tu viens ? » ne lui part pas.
    const convoques = new Map([...idDe].filter(([nom]) => !suspenduPour(saison, nom, convocation.j)));
    const r = await annoncer(sb, cle, convocation.cle, convoques, "convocation", `convocation:${convocations![0].id}`, () => ({
      titre: couper(convocation.titre, 60),
      texte: couper(convocation.texte, 180),
      url: "/",
      tag: convocation.cle,
    }));
    envoyes += r.envoyes;
    fini &&= r.fini;
  }
  if (resultats) {
    const r = await annoncer(sb, cle, resultats.cle, idDe, "resultats", resultats.cle, (joueur) => {
      // Les titres votés et la division : la vue figée votes posés (lue.saison), révélée.
      const { titre, texte } = texteResultats(lue?.saison ?? saison, resultats.j, joueur, lue?.divisions);
      return { titre: couper(titre, 60), texte: couper(texte, 180), url: "/ligue", tag: resultats.cle };
    });
    envoyes += r.envoyes;
    fini &&= r.fini;
  }
  if (reprise) {
    const r = await annoncer(sb, cle, reprise.cle, idDe, "resultats", reprise.cle, (joueur) => {
      const { titre, texte } = texteReprise(lue?.saison ?? saison, reprise.j, joueur);
      return { titre: couper(titre, 60), texte: couper(texte, 180), url: `/ligue#j${reprise.j}`, tag: reprise.cle };
    });
    envoyes += r.envoyes;
    fini &&= r.fini;
  }
  const final = await annoncerDevoilement(sb, cle, saison, tous, maintenant);
  if (final) {
    envoyes += final.envoyes;
    fini &&= final.fini;
  }
  if (votes) {
    // Seulement ceux qui en ont : les votes de la saison qui ne leur ont pas donné la carte.
    const voix = voixDeLaSaison(saison, computeJournees(saison), lue!.votes, maintenant);
    const concernes = new Map([...idDe].filter(([nom]) => texteVotes(voix, nom)));
    if (concernes.size) {
      const r = await annoncer(sb, cle, votes.cle, concernes, "resultats", votes.cle, (joueur) => {
        const { titre, texte } = texteVotes(voix, joueur)!;
        return { titre: couper(titre, 60), texte: couper(texte, 180), url: "/ligue", tag: votes.cle };
      });
      envoyes += r.envoyes;
      fini &&= r.fini;
    }
  }
  return NextResponse.json({ envoyes, ...(enAttente && fini ? enAttente : { fini }) });
}
