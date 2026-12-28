// Les points figés, la fin du vote et la révélation du dimanche.
//
// Sabri, 01/11/2026 au soir (J4) : « Il faut voter avant 18h. Comme ça, à
// 19h, on a tous les points de la journée qui sont entrés. » Puis, le
// 02/11 : une heure de vote au moins après la dernière feuille, jamais après
// minuit ; et tout à 19 h, montées et descentes comprises.
//
// La règle, dès la J5 de la saison 1 (REGLES_REVELATION.depuis) :
//   · pendant la journée, le direct (la feuille, le score, les gestes, les
//     cartons) se voit en direct, mais les points, le classement, les
//     divisions, Ma carte, la note, l'XP et les titres restent ceux d'avant
//     la journée ;
//   · le vote d'un match s'ouvre avec sa feuille (votes.ts, feuilleRemplie)
//     et ferme pour toute la journée à
//       finDuVote = min(minuit, max(18 h, F + 1 h)),
//     F étant la fin des matchs (JourneeMeta.finDesMatchs, l'instant où la
//     dernière feuille a été remplie, posé par la base) ;
//   · la révélation tombe à min(minuit, finDuVote + 1 h) : 19 h dans le cas
//     normal. Tout entre d'un coup : points des matchs et des votes,
//     classement, divisions recoupées, montées et descentes, cartes de titres.
// La J4 et les journées d'avant gardent l'ancien régime : leurs points
// comptent dès qu'elles sont jouées, le vote ferme à minuit.
//
// La journée en suspens (12/11/2026, saisie/suspens.ts) ne compte jamais,
// quel que soit son régime : `journeeComptee` la refuse en premier, si bien
// que `figer` la remet en feuille posée (elle est listée dans
// `figee.enSuspens`, pas dans `caches` : elle n'attend aucune révélation).
// Pas de vote (`finDuVote` null), pas de révélation attendue, pas de
// transition, pas de fin des matchs tenue (`tenirFinDesMatchs` la laisse
// telle quelle, comme public.saison_fin_des_matchs) ; son état est
// « a-rattraper », ses libellés « à rattraper ». À la reprise, la règle
// normale s'applique à sa date.
//
// Exemples (dernière feuille → fin du vote · révélation) : 15 h 10 → 18 h ·
// 19 h ; 17 h 40 → 18 h 40 · 19 h 40 ; 22 h 30 → 23 h 30 · minuit ; 23 h 15 →
// minuit · minuit ; jamais → minuit · aucune (la journée est « bloquée », et
// l'admin le voit, passé la nuit : 1 h du matin, NUIT_MS).
//
// F suit la DERNIÈRE feuille (relecture du 02/11) : une journée rouverte
// avant sa révélation — un match ajouté, un résultat effacé — perd sa fin
// des matchs, et la retrouve quand sa dernière feuille est de nouveau
// remplie ; une feuille rouverte puis scellée de nouveau (feuille_admin,
// sceller_feuille) la déplace à ce sceau. Le vote rouvre alors jusqu'à une
// heure au moins après elle, et la révélation recule d'autant : rien ne
// bouge avant, tout entre en une fois.
// Après la révélation, F ne bouge plus : une correction (un résultat changé,
// un match ajouté) se voit tout de suite, la journée reste comptée. C'est la
// base qui tient F (public.saison_fin_des_matchs, gardé dans
// public.fins_des_matchs) ; l'app fait de même sur l'appareil de l'admin
// (tenirFinDesMatchs) et adopte les heures que la base lui rend.
//
// La main de l'admin (15/11/2026, J6 : les feuilles corrigées à 18 h 15, le
// vote fermait à 19 h 12) : sur la page de la journée, le jour même et avant
// la révélation, « Garder les votes ouverts » (JourneeMeta.votesOuvertsLe)
// tient le vote jusqu'à minuit, et « Fermer les votes » (votesFermesLe) le
// ferme à l'instant. La révélation suit toujours d'une heure, minuit au plus
// tard. Sans geste, la règle ci-dessus ne change pas. Un geste ne vaut que le
// jour de la journée ; passé la révélation, plus rien ne se règle (une
// journée comptée ne se décompte pas), et aucun changement de main ne révèle
// une journée sur-le-champ (tenirMainSurLeVote, et la base de même).
//
// L'heure de fin choisie (Sabri, 22/11/2026, J7 : « j'aimerais que les votes
// se terminent à 19 h, pas à minuit […] un bouton déterminer l'heure de fin
// de vote ») : « Garder les votes ouverts » et « Rouvrir les votes » tiennent
// le vote jusqu'à 19 h (VOTE_TENU) quand 19 h est encore devant et plus tard
// que la règle, jusqu'à minuit sinon ; « Heure de fin » pose l'heure que
// l'admin veut, le jour même, minuit au plus tard (fixerFinDuVote). Une fin
// choisie s'écrit avec les deux champs ensemble : votesOuvertsLe (l'instant
// du geste) et votesFermesLe (l'heure choisie, après lui). La fermeture
// l'emporte déjà sur l'ouverture, ici comme dans la base : rien à changer
// côté SQL, et un téléphone pas encore à jour lit la bonne heure.
//
// L'heure, côté téléphone, est celle du serveur (horloge.ts) : un téléphone
// à l'heure fausse ne révèle ni avant, ni après les autres.
//
// La vue figée (figer) est la saison que lit toute la ligue : les deux
// portes de lecture, le SeasonProvider et lireSaisonServeur, la rendent. Ses
// points et son découpage en divisions viennent du même objet et des mêmes
// journées : un joueur de D2 n'y a jamais plus de points qu'un joueur de D1.
// Le direct, lui, se lit à part (useSeason().saisonLue, lue.direct).
//
// LA COPIE SQL : public.fin_du_vote (supabase/schema.sql) recopie
// REGLES_REVELATION (depuis, FIN_DU_VOTE, VOTE_APRES_FEUILLE_MS) et la main
// de l'admin (public.fin_du_vote_meta, public.revelation_meta). Changer les
// deux ensemble.
//
// Pur et isomorphe : l'instant est toujours donné par l'appelant. Heure de
// Paris partout, changement d'heure compris.

import { formatDeDate } from "@/lib/format-date";
import { estLeJour, estLeJourOuSaNuit, heureDuJour, minuitDuSoir, NUIT_MS } from "./convocation-temps";
import { FINALE_PEPITE, finaleEnAttente, journeeJouee, journeeTerminee } from "./saisie/engine";
import { estBrouillon } from "./saisie/brouillon";
import { A_RATTRAPER, estEnSuspens } from "./saisie/suspens";
import { numeroSaison, type JourneeMeta, type MatchEntry, type Saison } from "./saisie/types";

export const REGLES_REVELATION = {
  /** Première journée du nouveau régime : la J5 de la saison 1 (8/11/2026). Avant, l'ancien (minuit, points en direct). */
  depuis: { saison: 1, j: 5 },
  /** Fin du vote, heure de Paris. Sabri : « Il faut voter avant 18h. » */
  FIN_DU_VOTE: { h: 18, min: 0 },
  /** La révélation, heure de Paris. Sabri : « à 19h, on a tous les points de la journée qui sont entrés ». */
  REVELATION: { h: 19, min: 0 },
  /** Au moins ce temps de vote après la dernière feuille remplie (Sabri, 02/11 : « une heure de vote minimum, jamais après minuit »). */
  VOTE_APRES_FEUILLE_MS: 60 * 60_000,
  /** « Garder les votes ouverts » et « Rouvrir les votes » : jusqu'à cette heure (Sabri, 22/11 : « à 19 h, pas à minuit »), minuit si elle est passée. */
  VOTE_TENU: { h: 19, min: 0 },
} as const;

const MINUTE = 60_000;
/** L'écart entre la fin du vote et la révélation, déduit des deux heures (1 h). */
const ECART_REVELATION_MS =
  (REGLES_REVELATION.REVELATION.h * 60 + REGLES_REVELATION.REVELATION.min - (REGLES_REVELATION.FIN_DU_VOTE.h * 60 + REGLES_REVELATION.FIN_DU_VOTE.min)) *
  MINUTE;

type SaisonHeures = Pick<Saison, "numero" | "journees">;
type SaisonLignes = Pick<Saison, "numero" | "journees" | "entries">;

/** La journée j de la saison numéro relève-t-elle de la révélation (dès la J5 de la saison 1) ? */
export function nouveauRegime(numero: number, j: number): boolean {
  const { saison, j: depuis } = REGLES_REVELATION.depuis;
  return numero > saison || (numero === saison && j >= depuis);
}

/** Un instant ISO lisible, sinon null. */
function instant(iso: string | undefined): Date | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : new Date(t);
}

/** La fin des matchs d'une journée (JourneeMeta.finDesMatchs), si la base l'a posée. */
export function finDesMatchs(meta: Pick<JourneeMeta, "finDesMatchs">): Date | null {
  return instant(meta.finDesMatchs);
}

const metaDe = (s: Pick<Saison, "journees">, j: number) => s.journees.find((m) => m.j === j);

/** L'instant d'un geste de l'admin sur le vote, s'il date bien du jour de la journée (une journée déplacée repart de la règle). */
function gesteDuJour(meta: Pick<JourneeMeta, "date">, iso: string | undefined): Date | null {
  const d = instant(iso);
  return d && estLeJour(meta.date, d) ? d : null;
}

/**
 * L'instant où le vote ferme de la main de l'admin (JourneeMeta.votesFermesLe),
 * le jour de la journée ; null sinon. Passé : il l'a fermé à la main. À
 * venir : c'est l'heure de fin qu'il a choisie (finChoisie).
 */
export function voteFermeALaMain(meta: Pick<JourneeMeta, "date" | "votesFermesLe">): Date | null {
  return gesteDuJour(meta, meta.votesFermesLe);
}

/**
 * L'heure de fin que l'admin a choisie (fixerFinDuVote) : les deux champs
 * posés ensemble, la fermeture après l'instant du geste ; null sinon (une
 * fermeture à la main n'a pas d'ouverture avec elle).
 */
export function finChoisie(meta: Pick<JourneeMeta, "date" | "votesOuvertsLe" | "votesFermesLe">): Date | null {
  const ferme = voteFermeALaMain(meta);
  const pose = gesteDuJour(meta, meta.votesOuvertsLe);
  return ferme && pose && ferme.getTime() > pose.getTime() ? ferme : null;
}

/** L'admin a-t-il fermé le vote, vu de l'instant t ? À la main : oui, quelle que soit la minute de l'écran ; une heure choisie : quand elle est passée. */
function fermeDeSaMain(meta: Pick<JourneeMeta, "date" | "votesOuvertsLe" | "votesFermesLe">, t: Date): boolean {
  if (!voteFermeALaMain(meta)) return false;
  const choisie = finChoisie(meta);
  return !choisie || t.getTime() >= choisie.getTime();
}

/** L'admin garde-t-il le vote ouvert jusqu'à minuit (JourneeMeta.votesOuvertsLe) ? Une fermeture à la main l'emporte. */
export function voteGardeOuvert(meta: Pick<JourneeMeta, "date" | "votesOuvertsLe" | "votesFermesLe">): boolean {
  return !voteFermeALaMain(meta) && !!gesteDuJour(meta, meta.votesOuvertsLe);
}

/**
 * La fin du vote d'une journée. Ancien régime : minuit. Nouveau régime :
 * min(minuit, max(18 h, F + 1 h)), et minuit tant que F est inconnu (la
 * butée). La main de l'admin passe avant : fermé à l'instant de son geste,
 * ou gardé ouvert jusqu'à minuit. null pour une journée en brouillon, en
 * suspens (pas de vote) ou sans date lisible.
 */
export function finDuVote(meta: JourneeMeta, numero: number, ref: Date): Date | null {
  if (estBrouillon(meta) || estEnSuspens(meta)) return null;
  const minuit = minuitDuSoir(meta.date, ref);
  if (!minuit) return null;
  if (!nouveauRegime(numero, meta.j)) return minuit;
  const aLaMain = voteFermeALaMain(meta);
  if (aLaMain) return new Date(Math.min(minuit.getTime(), aLaMain.getTime()));
  if (voteGardeOuvert(meta)) return minuit;
  const f = finDesMatchs(meta);
  if (!f) return minuit;
  const { h, min } = REGLES_REVELATION.FIN_DU_VOTE;
  const ferme = heureDuJour(meta.date, ref, h, min)!;
  return new Date(Math.min(minuit.getTime(), Math.max(ferme.getTime(), f.getTime() + REGLES_REVELATION.VOTE_APRES_FEUILLE_MS)));
}

/**
 * La révélation d'une journée. Ancien régime : minuit. Nouveau régime :
 * min(minuit, finDuVote + 1 h), et null tant que F est inconnu. La main de
 * l'admin la déplace avec la fin du vote (gardé ouvert : minuit ; fermé à
 * la main : une heure après). null pour une journée en brouillon, en
 * suspens ou sans date lisible.
 */
export function revelation(meta: JourneeMeta, numero: number, ref: Date): Date | null {
  const fin = finDuVote(meta, numero, ref);
  if (!fin) return null;
  if (!nouveauRegime(numero, meta.j)) return fin;
  if (!finDesMatchs(meta)) return null;
  const minuit = minuitDuSoir(meta.date, ref)!;
  return new Date(Math.min(minuit.getTime(), fin.getTime() + ECART_REVELATION_MS));
}

/** Une journée où l'on vote : MVP calculé, équipes posées (comme votes.journeeAvecVote). */
function avecVote(s: Pick<Saison, "entries">, meta: JourneeMeta): boolean {
  return !!meta.mvpAuto && s.entries.some((e) => e.j === meta.j && !!e.team);
}

/**
 * Une journée compte-t-elle à l'instant t ? Se calcule sur la saison PUBLIÉE
 * (le direct), jamais sur une vue figée. Ancien régime : dès qu'elle est
 * jouée. Nouveau régime : à la révélation (F connu : la base l'a retiré si la
 * journée a été rouverte avant, si bien qu'une révélation passée vaut pour
 * une journée finie ; une correction faite après se voit tout de suite) ;
 * sans F (feuille finie après minuit, journée rouverte, ou base sans le
 * déclencheur), la feuille finie et minuit passé.
 * `votesPrets: false` (un téléphone qui n'a pas encore ses votes) retient
 * une journée avec vote : sans eux, elle serait coupée sans ses Impact et
 * Défensive, puis recoupée une seconde plus tard.
 * Une journée en suspens ne compte jamais, ancien régime compris
 * (saisie/suspens.ts) : c'est le point d'entrée unique de la règle.
 */
export function journeeComptee(s: SaisonLignes, j: number, t: Date, o: { votesPrets?: boolean } = {}): boolean {
  if (!journeeJouee(s, j)) return false;
  const meta = metaDe(s, j);
  if (meta && estEnSuspens(meta)) return false;
  const numero = numeroSaison(s);
  if (!meta || !nouveauRegime(numero, j)) return true;
  if (o.votesPrets === false && avecVote(s, meta)) return false;
  // Déjà révélée une fois, son vote rouvert depuis : elle ne se décompte pas.
  const deja = gesteDuJour(meta, meta.revelee);
  if (deja && finDesMatchs(meta) && t.getTime() >= deja.getTime()) return true;
  const rev = revelation(meta, numero, t);
  if (rev) return t.getTime() >= rev.getTime();
  const minuit = minuitDuSoir(meta.date, t);
  return journeeTerminee(s, j) && (!minuit || t.getTime() >= minuit.getTime());
}

/**
 * Une journée de plus compte-t-elle ? Les listes « 1,2,3,4 » (journées
 * comptées, triées) d'avant et d'après. « » est zéro journée : la J1 d'une
 * saison qui se révèle, l'app ouverte, a sa cérémonie (use-moment-annonce).
 */
export function uneJourneeDePlus(avant: string, apres: string): boolean {
  const nombre = (x: string) => (x ? x.split(",").length : 0);
  return nombre(apres) > nombre(avant);
}

/** Les journées qui comptent à l'instant t. */
export function journeesComptees(s: SaisonLignes, t: Date, o: { votesPrets?: boolean } = {}): Set<number> {
  return new Set(s.journees.map((m) => m.j).filter((j) => journeeComptee(s, j, t, o)));
}

/**
 * La première journée jouée qui attend encore sa révélation (le direct ne
 * compte pas encore) ; null sinon. La clôture de saison l'attend : sans
 * elle, l'archive perdrait les Impact et Défensive de la dernière journée.
 * Une finale en attente (finaleEnAttente) compte déjà, mais attend toujours.
 * Une journée en suspens n'attend rien (elle attend sa reprise : la clôture
 * la refuse à part, resteUneJourneeEnSuspens).
 */
export function revelationAttendue(s: SaisonLignes, t: Date): number | null {
  const j = s.journees
    .filter((m) => !estEnSuspens(m))
    .map((m) => m.j)
    .sort((a, b) => a - b)
    .find((x) => journeeJouee(s, x) && (!journeeComptee(s, x, t) || finaleEnAttente(numeroSaison(s), x, t.getTime())));
  return j ?? null;
}

/** Le vote de la journée j est-il ouvert à l'instant t ? Le jour même, jusqu'à la fin du vote. */
export function voteOuvertA(s: SaisonHeures, j: number, t: Date): boolean {
  const meta = metaDe(s, j);
  if (!meta || !estLeJour(meta.date, t)) return false;
  const fin = finDuVote(meta, numeroSaison(s), t);
  return !!fin && t.getTime() < fin.getTime();
}

/**
 * Les élus des votes (Impact, Défensive) sont-ils connus à l'instant t ?
 * Ancien régime : passé le jour du match, comme avant. Nouveau : à la
 * révélation — entre 18 h et 19 h, personne ne voit les élus. Une journée
 * déjà comptée dont le vote a été rouvert (JourneeMeta.revelee) les attend
 * aussi : la nouvelle révélation. La finale, elle, attend l'heure que Bola a
 * donnée (finaleEnAttente).
 */
export function titresTombes(s: SaisonLignes, j: number, t: Date): boolean {
  const meta = metaDe(s, j);
  if (!meta) return true;
  if (!nouveauRegime(numeroSaison(s), j)) return !estLeJour(meta.date, t);
  if (finaleEnAttente(numeroSaison(s), j, t.getTime())) return false;
  if (!journeeComptee(s, j, t)) return false;
  const rev = revelation(meta, numeroSaison(s), t);
  return !rev || t.getTime() >= rev.getTime();
}

export type EtatRevelation = "a-venir" | "en-direct" | "vote" | "attente" | "revelee" | "bloquee" | "a-rattraper";

/**
 * Où en est une journée, pour l'admin et la frise de la Map :
 *   · a-venir : rien de saisi ;
 *   · en-direct : des chiffres entrent, une feuille au moins n'est pas finie
 *     (jusqu'à 1 h du matin : un match tardif déborde encore) ;
 *   · vote : les feuilles finies, le vote ouvert ;
 *   · attente : le vote fermé, la révélation pas encore là ;
 *   · revelee : la journée compte, titres compris ;
 *   · bloquee : la nuit est passée et une feuille n'a jamais été finie ;
 *   · a-rattraper : la journée est en suspens (saisie/suspens.ts), jouée ou non.
 */
export function etatRevelation(s: SaisonLignes, j: number, t: Date): EtatRevelation {
  const meta = metaDe(s, j);
  if (meta && estEnSuspens(meta)) return "a-rattraper";
  if (!journeeJouee(s, j)) return "a-venir";
  if (!meta) return "revelee";
  const numero = numeroSaison(s);
  const leJour = estLeJour(meta.date, t);
  if (!nouveauRegime(numero, j)) {
    if (!leJour) return "revelee";
    return journeeTerminee(s, j) ? "vote" : "en-direct";
  }
  if (titresTombes(s, j, t)) return "revelee";
  const fin = finDuVote(meta, numero, t);
  if (finDesMatchs(meta)) return fin && t.getTime() < fin.getTime() ? "vote" : "attente";
  // Sans F, le vote tient jusqu'à minuit, sauf si l'admin l'a fermé à la main.
  if (journeeTerminee(s, j)) return leJour && !fermeDeSaMain(meta, t) ? "vote" : "attente";
  return estLeJourOuSaNuit(meta.date, t) ? "en-direct" : "bloquee";
}

/**
 * La prochaine heure après t où ce que la ligue voit peut changer : une fin
 * de vote, une révélation, le dévoilement de la finale (FINALE_DEVOILEE), un
 * minuit, la fin de la nuit (une journée qui devient « bloquée »), ou 17 h (le
 * libellé de la fin du vote, tant que F est inconnu). null s'il n'y en a plus.
 * Le minuteur du SeasonProvider s'y règle. Les brouillons et les journées en
 * suspens n'en ont aucune.
 */
export function prochaineTransition(s: SaisonHeures, t: Date): Date | null {
  const numero = numeroSaison(s);
  let prochaine: number | null = null;
  const garder = (d: Date | null) => {
    if (d && d.getTime() > t.getTime() && (prochaine == null || d.getTime() < prochaine)) prochaine = d.getTime();
  };
  for (const meta of s.journees) {
    if (estBrouillon(meta) || estEnSuspens(meta)) continue;
    garder(finDuVote(meta, numero, t));
    garder(revelation(meta, numero, t));
    const minuit = minuitDuSoir(meta.date, t);
    garder(minuit);
    if (nouveauRegime(numero, meta.j)) {
      garder(heureDuJour(meta.date, t, 17));
      garder(minuit && new Date(minuit.getTime() + NUIT_MS));
    }
    if (numero === FINALE_PEPITE.saison && meta.j === FINALE_PEPITE.j) garder(instant(FINALE_PEPITE.devoilee ?? undefined));
  }
  return prochaine == null ? null : new Date(prochaine);
}

/** Une ligne remise dans la forme d'une feuille posée (poserEquipes) : qui, où, quand ; rien de joué. */
function posee(e: MatchEntry): MatchEntry {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { arrets, interceptions, teamScoreBonus, pepiteBonus, bonusVotes, ...reste } = e;
  return {
    ...reste,
    result: null,
    buts: 0,
    passes: 0,
    cleanSheet: false,
    mvp: false,
    impact: false,
    def: false,
    retard: false,
  };
}

/** La saison sans les Impact et Défensive d'une finale en attente ; la même référence s'il n'y en a pas. */
function sansTitresEnAttente(s: Saison, t: Date): Saison {
  const cache = (e: MatchEntry) => (e.impact || e.def) && finaleEnAttente(numeroSaison(s), e.j, t.getTime());
  if (!s.entries.some(cache)) return s;
  return { ...s, entries: s.entries.map((e) => (cache(e) ? { ...e, impact: false, def: false } : e)) };
}

/**
 * La vue figée : chaque journée jouée qui ne compte pas encore est remise en
 * feuille posée (ses équipes, statuts et heures gardés ; résultats, buts,
 * passes, titres, retards et bonus remis à zéro ; ses buts minutés retirés),
 * et la saison porte la marque `figee`. Rien à figer : la même référence.
 * Idempotente : une journée figée n'est plus jouée. À appliquer après les
 * votes : figer(appliquerVotes(publiée, …), t).
 * Une journée en suspens jouée est figée de même, mais listée dans
 * `figee.enSuspens` et non dans `caches` (« attend sa révélation », que
 * lisent le récap et les badges) ; non jouée, elle n'a rien à figer.
 * La finale en attente (finaleEnAttente) garde ses chiffres, sans les Impact et
 * Défensive cochés à la main dans l'admin.
 */
export function figer(saison: Saison, t: Date, o: { votesPrets?: boolean } = {}): Saison {
  const s = sansTitresEnAttente(saison, t);
  const figees = [...new Set(s.entries.map((e) => e.j))].filter((j) => journeeJouee(s, j) && !journeeComptee(s, j, t, o)).sort((a, b) => a - b);
  if (!figees.length) return s;
  const set = new Set(figees);
  const suspendues = new Set(s.journees.filter(estEnSuspens).map((m) => m.j));
  const caches = figees.filter((j) => !suspendues.has(j));
  const enSuspens = figees.filter((j) => suspendues.has(j));
  return {
    ...s,
    entries: s.entries.map((e) => (set.has(e.j) ? posee(e) : e)),
    ...(s.events ? { events: s.events.filter((ev) => !set.has(ev.j)) } : {}),
    figee: { a: t.toISOString(), caches, ...(enSuspens.length ? { enSuspens } : {}) },
  };
}

/**
 * La fin des matchs tenue par l'app (saisieStore.save, sur l'appareil de
 * l'admin), comme la base la tient (public.saison_fin_des_matchs) :
 *   · une journée du nouveau régime qui devient terminée le jour même, sans
 *     fin des matchs : l'heure du téléphone (la base la garde à 5 min près,
 *     sinon pose la sienne, et publier_saison la rend : sync.ts l'adopte) ;
 *   · une journée rouverte AVANT sa révélation (un match ajouté, un résultat
 *     effacé) : sa fin des matchs est retirée — sa dernière feuille n'est
 *     plus remplie. Elle revient avec elle ; après la révélation, plus rien
 *     ne la déplace.
 * Seulement les journées du nouveau régime : la J4 et avant ne changent
 * jamais. Une journée en suspens non plus : ni posée, ni retirée (la base
 * fait de même). Même référence si rien ne change.
 */
export function tenirFinDesMatchs(s: Saison, t: Date): Saison {
  const numero = numeroSaison(s);
  let change = false;
  const journees = s.journees.map((m) => {
    if (estBrouillon(m) || estEnSuspens(m) || !nouveauRegime(numero, m.j)) return m;
    if (m.finDesMatchs) {
      const rev = finDesMatchs(m) ? revelation(m, numero, t) : null;
      if (rev && t.getTime() >= rev.getTime()) return m;
      if (rev && journeeTerminee(s, m.j)) return m;
      // Rouverte avant sa révélation (ou une valeur illisible) : retirée.
      change = true;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { finDesMatchs: _retiree, ...reste } = m;
      return reste;
    }
    if (!estLeJour(m.date, t) || !journeeTerminee(s, m.j)) return m;
    change = true;
    return { ...m, finDesMatchs: t.toISOString() };
  });
  return change ? { ...s, journees } : s;
}

/**
 * La fin des matchs que la base a gardée, reprise par l'appareil de l'admin
 * (publier_saison rend `fins` : « 5 » → l'instant, ou null). Seules les
 * journées que la réponse nomme changent ; même référence si tout est déjà
 * d'accord.
 */
export function avecFinsDeLaBase(s: Saison, fins: Record<string, string | null | undefined>): Saison {
  let change = false;
  const journees = s.journees.map((m) => {
    const k = String(m.j);
    if (!(k in fins)) return m;
    const f = fins[k] ?? null;
    if ((m.finDesMatchs ?? null) === f) return m;
    change = true;
    if (f) return { ...m, finDesMatchs: f };
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { finDesMatchs: _retiree, ...reste } = m;
    return reste;
  });
  return change ? { ...s, journees } : s;
}

/* --------------------- La main de l'admin sur le vote --------------------- */

/**
 * Ce que l'admin peut faire du vote de la journée j à l'instant t (page de
 * la journée) ; null s'il n'y a rien à régler. Une journée du nouveau
 * régime, publiée, pas en suspens, avec vote, le jour même, ses feuilles
 * finies, et pas encore comptée : passé la révélation, plus rien ne bouge
 * (une journée comptée ne se décompte pas).
 *   · garder : le vote est ouvert et fermera avant l'heure où « Garder » le tiendrait (finTenue) ;
 *   · fermer : le vote est ouvert ;
 *   · rouvrir : le vote est fermé (d'office, à la main, ou l'heure choisie passée) ;
 *     il rouvre jusqu'à 19 h, ou minuit (finTenue).
 * « Heure de fin » (fixerFinDuVote) se propose dès qu'il y a quelque chose à régler.
 * Un vote fermé à la main se rouvre aussi pendant qu'une feuille est reprise
 * (la journée rouverte, sans fin des matchs) : sinon la fermeture resterait
 * collée jusqu'à la fin de la feuille. Et il est fermé quelle que soit la
 * minute de l'écran (`t` peut dater du dernier tic, juste avant le geste).
 */
export function reglageDuVote(s: SaisonLignes, j: number, t: Date): { garder: boolean; fermer: boolean; rouvrir: boolean } | null {
  const meta = metaDe(s, j);
  const numero = numeroSaison(s);
  if (!meta || !nouveauRegime(numero, j) || estBrouillon(meta) || estEnSuspens(meta)) return null;
  if (!avecVote(s, meta) || !estLeJour(meta.date, t)) return null;
  const aLaMain = voteFermeALaMain(meta);
  if (!finDesMatchs(meta) && !journeeTerminee(s, j) && !aLaMain) return null;
  if (titresTombes(s, j, t)) return null;
  const fin = finDuVote(meta, numero, t);
  const minuit = minuitDuSoir(meta.date, t);
  if (!fin || !minuit) return null;
  const ouvert = !fermeDeSaMain(meta, t) && t.getTime() < fin.getTime();
  const tenue = finTenue(s, j, t) ?? minuit;
  return { garder: ouvert && fin.getTime() < tenue.getTime(), fermer: ouvert, rouvrir: !ouvert };
}

/** Une journée sans les gestes de l'admin sur son vote. */
function sansMainSurLeVote(m: JourneeMeta): JourneeMeta {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { votesOuvertsLe: _ouverts, votesFermesLe: _fermes, ...reste } = m;
  return reste;
}

/**
 * Jusqu'où « Garder les votes ouverts » et « Rouvrir les votes » tiennent le
 * vote de la journée j, à l'instant t : 19 h (VOTE_TENU) si 19 h est encore
 * devant et plus tard que la fin de la règle (sans la main de l'admin),
 * minuit sinon (la règle ferme déjà après 19 h, ou 19 h est passé). null
 * sans date lisible.
 */
export function finTenue(s: SaisonHeures, j: number, t: Date): Date | null {
  const meta = metaDe(s, j);
  const minuit = meta ? minuitDuSoir(meta.date, t) : null;
  if (!meta || !minuit) return null;
  const { h, min } = REGLES_REVELATION.VOTE_TENU;
  const tenu = heureDuJour(meta.date, t, h, min)!;
  if (t.getTime() >= tenu.getTime()) return minuit;
  // Tant que la fin des matchs est inconnue, la règle n'a pas d'heure : 19 h.
  const regle = finDesMatchs(meta) ? finDuVote(sansMainSurLeVote(meta), numeroSaison(s), t) : null;
  return regle && regle.getTime() >= tenu.getTime() ? minuit : tenu;
}

/**
 * Une heure de Paris le jour de la journée j (« Heure de fin », l'heure que
 * l'admin saisit) ; 0 h 00 est minuit, le soir même. null sans date lisible.
 */
export function heureDeLaJournee(s: SaisonHeures, j: number, t: Date, heure: number, minute = 0): Date | null {
  const meta = metaDe(s, j);
  if (!meta) return null;
  return heure === 0 && minute === 0 ? minuitDuSoir(meta.date, t) : heureDuJour(meta.date, t, heure, minute);
}

/**
 * « Heure de fin » : le vote de la journée j ferme à `fin`, la révélation
 * une heure après (minuit au plus tard). `fin` est après t, le jour même,
 * minuit au plus tard ; fermé, le vote rouvre jusque-là. Minuit s'écrit
 * comme « gardé ouvert » (votesOuvertsLe seul), une autre heure avec les
 * deux champs (finChoisie). Sans effet (même référence) si rien n'est à
 * régler (reglageDuVote), si l'heure est passée ou après minuit, ou si
 * c'est déjà la fin du vote ouvert.
 */
export function fixerFinDuVote(s: Saison, j: number, t: Date, fin: Date): Saison {
  const r = reglageDuVote(s, j, t);
  const meta = metaDe(s, j);
  const minuit = meta ? minuitDuSoir(meta.date, t) : null;
  if (!r || !meta || !minuit) return s;
  if (fin.getTime() <= t.getTime() || fin.getTime() > minuit.getTime()) return s;
  if (!r.rouvrir && finDuVote(meta, numeroSaison(s), t)?.getTime() === fin.getTime()) return s;
  const main =
    fin.getTime() === minuit.getTime() ? { votesOuvertsLe: t.toISOString() } : { votesOuvertsLe: t.toISOString(), votesFermesLe: fin.toISOString() };
  return { ...s, journees: s.journees.map((m) => (m.j === j ? { ...sansMainSurLeVote(m), ...main } : m)) };
}

/**
 * « Garder les votes ouverts » et « Rouvrir les votes » : le vote de la
 * journée j tient jusqu'à 19 h, ou minuit (finTenue), la révélation une
 * heure après, minuit au plus tard. Sans effet (même référence) si rien
 * n'est à régler (reglageDuVote) ou si c'est déjà le cas.
 */
export function garderLeVoteOuvert(s: Saison, j: number, t: Date): Saison {
  const r = reglageDuVote(s, j, t);
  const fin = finTenue(s, j, t);
  if (!r || (!r.garder && !r.rouvrir) || !fin) return s;
  return fixerFinDuVote(s, j, t, fin);
}

/**
 * « Fermer les votes » : le vote de la journée j ferme à l'instant t, la
 * révélation tombe une heure après (minuit au plus tard). Sans effet (même
 * référence) si le vote n'est pas ouvert ou si rien n'est à régler.
 */
export function fermerLeVote(s: Saison, j: number, t: Date): Saison {
  const r = reglageDuVote(s, j, t);
  if (!r || !r.fermer) return s;
  return { ...s, journees: s.journees.map((m) => (m.j === j ? { ...sansMainSurLeVote(m), votesFermesLe: t.toISOString() } : m)) };
}

/**
 * La main de l'admin sur le vote ne bouge plus une fois la journée comptée :
 * `apres` garde les gestes d'`avant` pour toute journée du nouveau régime
 * déjà comptée dans `avant` à l'instant t (un « Annuler » tardif ne décompte
 * pas une journée révélée). Elle ne bouge pas non plus quand le changement
 * ferait compter la journée à l'instant : annuler à 21 h 30 un « Garder les
 * votes ouverts » de 19 h rendrait la règle, dont la révélation (20 h 12)
 * est déjà passée — tout tomberait d'un coup, sans retour. L'admin passe par
 * « Fermer les votes » : la révélation une heure après. La base fait de même
 * (public.saison_fin_des_matchs). Même référence si rien ne change.
 */
export function tenirMainSurLeVote(avant: Saison, apres: Saison, t: Date): Saison {
  const numero = numeroSaison(apres);
  if (numeroSaison(avant) !== numero) return apres;
  let change = false;
  const journees = apres.journees.map((m) => {
    const a = metaDe(avant, m.j);
    if (!a || !nouveauRegime(numero, m.j)) return m;
    if ((a.votesOuvertsLe ?? null) === (m.votesOuvertsLe ?? null) && (a.votesFermesLe ?? null) === (m.votesFermesLe ?? null)) return m;
    if (!titresTombes(avant, m.j, t) && !titresTombes(apres, m.j, t)) return m;
    change = true;
    return {
      ...sansMainSurLeVote(m),
      ...(a.votesOuvertsLe ? { votesOuvertsLe: a.votesOuvertsLe } : {}),
      ...(a.votesFermesLe ? { votesFermesLe: a.votesFermesLe } : {}),
    };
  });
  return change ? { ...apres, journees } : apres;
}

/** La main de l'admin sur le vote d'une journée, telle que la base la rend (publier_saison, `mains`). */
export type MainSurLeVote = { votesOuvertsLe?: string | null; votesFermesLe?: string | null };

/**
 * La main de l'admin sur le vote que la base a gardée, reprise par son
 * appareil (publier_saison rend `mains` : « 6 » → les deux instants, ou
 * null). La base remet la main d'avant sur une journée déjà révélée : sans
 * cette reprise, l'appareil de l'admin afficherait un vote rouvert que la
 * base refuse. Seules les journées que la réponse nomme changent ; même
 * référence si tout est déjà d'accord.
 */
export function avecMainsDeLaBase(s: Saison, mains: Record<string, MainSurLeVote | null | undefined>): Saison {
  let change = false;
  const journees = s.journees.map((m) => {
    const k = String(m.j);
    if (!(k in mains)) return m;
    const ouverts = mains[k]?.votesOuvertsLe || null;
    const fermes = mains[k]?.votesFermesLe || null;
    if ((m.votesOuvertsLe ?? null) === ouverts && (m.votesFermesLe ?? null) === fermes) return m;
    change = true;
    return { ...sansMainSurLeVote(m), ...(ouverts ? { votesOuvertsLe: ouverts } : {}), ...(fermes ? { votesFermesLe: fermes } : {}) };
  });
  return change ? { ...s, journees } : s;
}

/* ------------------------------ Les libellés ------------------------------ */

/** « 19:00 », « 00:00 », à Paris : la valeur d'un champ d'heure. */
export function heureDeChamp(d: Date): string {
  const parts = formatDeDate("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const de = (type: string) => (parts.find((p) => p.type === type)?.value ?? "00").padStart(2, "0");
  return `${de("hour")}:${de("minute")}`;
}

/** « 18 h », « 18 h 40 », « minuit », à Paris. */
export function heureLisible(d: Date): string {
  const parts = formatDeDate("fr-FR", { timeZone: "Europe/Paris", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(d);
  const h = Number(parts.find((p) => p.type === "hour")?.value);
  const m = Number(parts.find((p) => p.type === "minute")?.value);
  if (h === 0 && m === 0) return "minuit";
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

/** Ce que disent les libellés tant que la fin des matchs est inconnue. */
export const APRES_LE_DERNIER_MATCH = {
  vote: "une heure après le dernier match",
  revelation: "deux heures après le dernier match",
} as const;

/** Un match qui commence à 16 h ou plus tard ne finit pas avant 17 h : le vote ne fermera pas à 18 h. */
const COUP_D_ENVOI_TARDIF = 16 * 60;

/** Le coup d'envoi le plus tardif prévu (matchsDuJour, sinon l'heure de la journée), en minutes ; null sans heure lisible. */
function dernierCoupDEnvoi(meta: JourneeMeta): number | null {
  const heures = meta.matchsDuJour?.length ? meta.matchsDuJour.map((m) => m.heure ?? meta.heure) : [meta.heure];
  let tard: number | null = null;
  for (const h of heures) {
    const lu = h ? /(\d{1,2})\s*[h:]\s*(\d{2})?/i.exec(h) : null;
    if (!lu) continue;
    const v = Number(lu[1]) * 60 + Number(lu[2] ?? 0);
    if (tard == null || v > tard) tard = v;
  }
  return tard;
}

/**
 * La fin des matchs encore inconnue, l'heure fixe (18 h, 19 h) se promet-elle
 * encore ? Avant 17 h le jour même (ou avant le jour), et seulement si aucun
 * match n'est prévu à 16 h ou plus tard.
 */
function heureFixeEncore(meta: JourneeMeta, t: Date): boolean {
  const dixSept = heureDuJour(meta.date, t, 17);
  if (!dixSept || t.getTime() >= dixSept.getTime()) return false;
  const tard = dernierCoupDEnvoi(meta);
  return tard == null || tard < COUP_D_ENVOI_TARDIF;
}

/**
 * L'heure de la fin du vote, à l'écran : « 18 h », « 18 h 40 », « minuit ».
 * Tant que la fin des matchs est inconnue : « 18 h » avant 17 h (sauf un
 * match prévu à 16 h ou plus tard), puis « une heure après le dernier
 * match » ; le lendemain, « minuit » (la butée : le vote a fermé à minuit).
 * La J4 et avant : « minuit ». Une journée en suspens : « à rattraper ».
 */
export function libelleFinDuVote(s: SaisonHeures, j: number, t: Date): string {
  const meta = metaDe(s, j);
  if (meta && estEnSuspens(meta)) return A_RATTRAPER;
  const numero = numeroSaison(s);
  if (!meta || !nouveauRegime(numero, j)) return "minuit";
  const fin = finDuVote(meta, numero, t);
  if (!fin) return "minuit";
  if (finDesMatchs(meta) || t.getTime() >= fin.getTime()) return heureLisible(fin);
  // La main de l'admin fixe l'heure, la fin des matchs connue ou non.
  if (voteFermeALaMain(meta) || voteGardeOuvert(meta)) return heureLisible(fin);
  if (!heureFixeEncore(meta, t)) return APRES_LE_DERNIER_MATCH.vote;
  const { h, min } = REGLES_REVELATION.FIN_DU_VOTE;
  return heureLisible(heureDuJour(meta.date, t, h, min)!);
}

/**
 * L'heure de la révélation, à l'écran : « 19 h », « 19 h 40 », « minuit ».
 * Tant que la fin des matchs est inconnue : « 19 h » avant 17 h (sauf un
 * match prévu à 16 h ou plus tard), puis « deux heures après le dernier
 * match » ; le lendemain, « minuit ». La J4 et avant : « minuit ». Une
 * journée bloquée n'a pas d'heure : l'écran ne la dit pas (etatRevelation).
 * Une journée en suspens : « à rattraper », sans heure promise. La finale qui
 * attend son feu vert : « en attente ».
 */
export function libelleRevelation(s: SaisonHeures, j: number, t: Date): string {
  const meta = metaDe(s, j);
  if (meta && estEnSuspens(meta)) return A_RATTRAPER;
  const numero = numeroSaison(s);
  if (finaleEnAttente(numero, j, t.getTime())) return EN_ATTENTE;
  if (!meta || !nouveauRegime(numero, j)) return "minuit";
  const rev = revelation(meta, numero, t);
  if (rev) return heureLisible(rev);
  const minuit = minuitDuSoir(meta.date, t);
  if (!minuit || t.getTime() >= minuit.getTime()) return "minuit";
  // La main de l'admin, la fin des matchs encore inconnue : une heure après
  // la fin du vote qu'il a fixée, minuit au plus tard.
  const ferme = voteFermeALaMain(meta);
  if (ferme) return heureLisible(new Date(Math.min(minuit.getTime(), ferme.getTime() + ECART_REVELATION_MS)));
  if (voteGardeOuvert(meta)) return "minuit";
  if (!heureFixeEncore(meta, t)) return APRES_LE_DERNIER_MATCH.revelation;
  const { h, min } = REGLES_REVELATION.REVELATION;
  return heureLisible(heureDuJour(meta.date, t, h, min)!);
}

/** La révélation d'une finale que Bola n'a pas encore dévoilée. */
const EN_ATTENTE = "en attente";

/** Un libellé d'heure (« 19 h », « minuit ») ou une durée (« deux heures après le dernier match ») ? */
export function estUneHeure(libelle: string): boolean {
  return libelle === "minuit" || /^\d/.test(libelle);
}

/** « à 19 h », « à minuit », « deux heures après le dernier match ». */
export function aLHeure(libelle: string): string {
  return estUneHeure(libelle) ? `à ${libelle}` : libelle;
}

/**
 * « jusqu'à 18 h » d'un seul tenant (espaces insécables) : à l'étroit, la
 * ligne se coupe avant, jamais entre « 18 » et « h » (contrôle du 16/11/2026,
 * le bandeau du vote à 320 px laissait « h » seul à la ligne). Une durée
 * (« une heure après le dernier match ») se coupe normalement.
 */
export function jusquaInsecable(libelle: string): string {
  return estUneHeure(libelle) ? `jusqu'à\u00a0${libelle.replace(/ /g, "\u00a0")}` : `jusqu'à ${libelle}`;
}

/** Le verdict des missions et du Flair, en court : « à 19 h », « à minuit », sinon « ce soir » ; « à rattraper » pour une journée en suspens. */
export function verdictDeJournee(s: SaisonHeures, j: number, t: Date): string {
  const l = libelleRevelation(s, j, t);
  if (l === A_RATTRAPER || l === EN_ATTENTE) return l;
  return estUneHeure(l) ? `à ${l}` : "ce soir";
}
