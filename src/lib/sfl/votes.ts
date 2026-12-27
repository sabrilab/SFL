// Le vote des figures de match — Joueur Impact et meilleur défenseur.
//
// Module partagé, sans "use client" (28/10) : les routes du serveur
// (félicitations, divisions, équipes du vendredi, outsider, missions,
// annonces ; saison-serveur.server.ts) appellent appliquerVotes et
// titresFaibles. Marqué client, Next.js leur passait une référence client à
// la place de la fonction : « Attempted to call appliquerVotes() from the
// server », et la route tombait. Seuls chargerVotes et voter parlent à la
// base, et seulement depuis le téléphone.
//
// Le vote du jour dans les trois onglets (vote-du-jour.tsx, vote-figures.tsx)
// prend ici ses décisions, en fonctions pures : où en est le vote pour moi
// (etatDuVote, placeDuVotant), où il se pose (aPoser, votesOuvertsPour), ce
// que dit son bandeau (bandeauDuVote), si les votes sont là pour décider
// (votesPrets), mes deux voix à l'écran (voteFait, avec ce que ce téléphone en
// a retenu), l'encart de Ma carte (etatEncart, estPlie, voixQuiRange), la
// marque de l'étiquette de la Map (marqueDuVote) et « Voter » sous la feuille
// en direct d'un match (voteSousLeMatch). tools/vote-du-jour-check.ts les
// joue, et garde par des motifs de texte la façon dont les composants les
// appellent (contrôles du 16/11/2026 : le tri vivait dans le composant, et 9
// retouches sur 12 échappaient au banc).
//
// Remis le 17/10 à la demande de Sabri, partagé en base (supabase/schema.sql,
// table votes_figures) : avant, chaque vote restait sur le téléphone de son
// auteur et personne ne voyait celui des autres.
//
// Règles :
//   · seulement dans les journées dont le MVP sort des stats (mvpAuto) : le
//     MVP ne se vote pas, Impact et Défensive si ;
//   · on vote pour un adversaire de son match, jamais un coéquipier ;
//   · un vote par joueur, par journée et par titre ; on peut changer d'avis
//     tant que le vote est ouvert ;
//   · ouvert le jour du match, jusqu'à la fin du vote (revelation.ts,
//     voteOuvertA) : 18 h, une heure au moins après la dernière feuille,
//     minuit au plus tard (minuit jusqu'à la J4). La base refuse aussi toute
//     écriture hors de ce créneau (public.vote_ouvert) ;
//   · et seulement une fois la feuille de son match remplie (feuilleRemplie).
//     Sabri, 25/10 : « ces votes-là [doivent être] ouverts à partir du moment
//     où les feuilles de match ont été remplies […] tu peux le mettre en
//     grisé, et ça va jusqu'à minuit dimanche » (18 h depuis la J5, Sabri,
//     01/11). Avant, le vote s'affiche
//     grisé ; chaque match s'ouvre avec sa propre feuille (Match 1 et
//     Match 2 ne finissent pas à la même heure) ;
//   · à la révélation (19 h ; minuit jusqu'à la J4), CHAQUE ÉQUIPE de chaque
//     match a son Joueur Impact et sa Défensive : le plus voté de ses
//     joueurs, par l'équipe adverse ; à égalité, tous les ex æquo. Une
//     équipe à qui aucune voix valable ne va garde ce que l'admin a coché
//     à la main, compté en entier (Ilyes, 03/11/2026 : « Garder »). Un
//     même joueur peut avoir l'Impact et la Défensive. Ilyes, 02/11/2026 :
//     « Le principe c'est
//     qu'il y en ait un par équipe : un joueur Impact pour chaque équipe et
//     un joueur Défensive pour chaque équipe. Il n'y a que le MVP qui est
//     unique, sauf en cas d'égalité. » Puis : « oui, un joueur peut avoir la
//     Défensive et l'Impact le même jour », et la règle vaut pour les
//     journées passées aussi. Avant, le décompte mêlait les deux équipes et
//     n'élisait que le plus voté du match : à la J4, au Match 1, Noirs 1
//     n'avait pas de Défensive, ni Blancs 1 d'Impact ;
//   · ni un joueur venu en extra time ni une place « X1 », « X2 »… ne votent
//     ni ne sont candidats dans le match qu'ils complètent ; venu seulement en
//     extra time, le vote ne lui est proposé nulle part (placeDuVotant) ;
//   · entre la fin du vote et la révélation, personne ne voit les élus
//     (titresTombes).
//
// Les élus sont posés sur les lignes de la saison au moment de la dériver
// (appliquerVotes, appelé par le SeasonProvider) : rien n'est réécrit dans
// le document de saison, et l'admin n'a rien à saisir. La règle par équipe
// vaut donc d'un coup pour toutes les journées votées de la saison en
// cours ; une saison close garde les élus écrits dans son archive le jour de
// sa clôture (cloturerSaison).

import { jourIsoDeParis } from "@/lib/format-date";
import { findPlayerMatch, type Journee, type JourneeMatch, type MatchTeam } from "./engine";
import type { MatchEntry, Saison } from "./saisie/types";
import { FINALE_PEPITE } from "./saisie/engine";
import { jourMoisDuLibelle } from "./convocation-temps";
import { titresTombes, voteOuvertA } from "./revelation";
import { supabase } from "@/lib/supabase";
import { isPlaceExtraTime } from "./hidden";
import { cleTitre, VOIX_MIN } from "./saisie/evolution";

export type CategorieVote = "impact" | "def";
export const CATEGORIES_VOTE: CategorieVote[] = ["impact", "def"];
export const LIBELLES_VOTE: Record<CategorieVote, string> = {
  impact: "Joueur Impact",
  def: "Meilleur défenseur",
};

export interface VoteFigure {
  saison: number;
  j: number;
  categorie: CategorieVote;
  votant: string;
  candidat: string;
  match_id: string;
  /** Le jour d'envoi à Paris (« 2026-10-25 ») ; absent des votes posés par ce téléphone. */
  jour?: string;
}

/**
 * Les votes envoyés le jour du match. La base n'exige que « le jour même de
 * l'envoi » sans le comparer à la journée : un téléphone resté ouvert passé
 * minuit pouvait encore poser un premier vote et changer un titre fermé.
 *
 * `j` : la journée décomptée. Si AUCUN de ses votes datés n'est du jour de son
 * libellé, c'est la date de la journée qui a été corrigée après le vote (un
 * vote ne s'envoie que le jour affiché, revelation.voteOuvertA) : on les
 * garde tous, plutôt que d'effacer d'un coup les titres élus du dimanche.
 */
export function votesDuJour(votes: VoteFigure[], libelleJournee: string, j?: number): VoteFigure[] {
  const jm = jourMoisDuLibelle(libelleJournee);
  if (!jm) return votes;
  const bonJour = (v: VoteFigure) => {
    if (!v.jour) return true;
    const [, mois, jour] = v.jour.split("-").map(Number);
    return mois === jm.mois && jour === jm.jour;
  };
  if (j != null) {
    const dates = votes.filter((v) => v.j === j && v.jour);
    if (dates.length && !dates.some(bonJour)) return votes;
  }
  return votes.filter(bonJour);
}

/* ------------------------------ Le magasin ------------------------------ */
// Les votes de la saison en cours, en mémoire, rechargés en temps réel.
// Quelques dizaines de lignes par journée, lues page par page (chargerVotes).

export const VOTES_EVENT = "sfl-votes";
let cache: VoteFigure[] = [];
let charge = false;

function emit() {
  window.dispatchEvent(new Event(VOTES_EVENT));
}

export function votesEnMemoire(): VoteFigure[] {
  return cache;
}

/**
 * Tous les votes de la saison, page par page et dans un ordre fixe : la base
 * n'en rend que 1 000 d'un coup, et sans ordre la page coupée changeait d'un
 * téléphone à l'autre (vers la J14, les élus auraient différé).
 */
export async function chargerVotes(saison: number): Promise<void> {
  const tous: VoteFigure[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase()
      .from("votes_figures")
      .select("saison, j, categorie, votant, candidat, match_id, jour")
      .eq("saison", saison)
      .order("j")
      .order("categorie")
      .order("votant")
      .range(de, de + 999);
    if (error) throw error;
    const page = (data ?? []) as VoteFigure[];
    tous.push(...page);
    if (page.length < 1000) break;
  }
  cache = tous;
  charge = true;
  emit();
}

export function votesCharges(): boolean {
  return charge;
}

/** Aujourd'hui à Paris, « 2026-10-18 » — la base n'accepte que ce jour-là. */
function aujourdhuiParis(): string {
  return jourIsoDeParis(new Date());
}

/** Pose (ou remplace) mon vote. Lève une erreur lisible si la base refuse. */
export async function voter(v: VoteFigure): Promise<void> {
  const { error } = await supabase()
    .from("votes_figures")
    .upsert({ ...v, jour: aujourdhuiParis() }, { onConflict: "saison,j,categorie,votant" });
  if (error) throw new Error("Vote refusé : il est fermé.");
  // Mis à jour tout de suite, sans attendre le temps réel.
  cache = [
    ...cache.filter((x) => !(x.saison === v.saison && x.j === v.j && x.categorie === v.categorie && x.votant === v.votant)),
    v,
  ];
  // Mes deux voix données d'ici : retenu pour la prochaine ouverture de l'app.
  if (mesDeuxVoix(cache, v.saison, v.j, v.votant)) retenirVoix(cleDuVote(v.saison, v.j, v.votant), true);
  emit();
}

/**
 * Les votes sont-ils là pour décider (useVotesPrets, et le SeasonProvider
 * pour la révélation) ? Relus (chargerVotes), ou rien ne viendra : sans
 * session serveur, le vote dit « Reconnecte-toi pour voter ».
 */
export function votesPrets(o: { server: boolean; charges: boolean }): boolean {
  return !o.server || o.charges;
}

/* ------------------------- Ce que ce téléphone retient ------------------------- */
// Mes deux voix données ou non, journée par journée, telles que ce téléphone
// les a vues en dernier (relues, ou envoyées d'ici) : à l'ouverture de l'app,
// tant que les votes ne sont pas relus, l'encart de Ma carte et l'étiquette de
// la Map en partent (voteFait). Contrôles du 16/11/2026 : l'encart attendait
// sur une ligne seule, puis se dépliait d'un coup (ma carte descendait de
// 460 px), la place retrouvée au rechargement glissait de 434 px, et si la
// lecture échouait, la ligne restait sans bouton. Les dernières journées
// seulement (RETENUES_MAX).

const CLE_RETENUES = "sfl-vote-du-jour-v1";
export const RETENUES_MAX = 24;

/** La clé d'une journée pour un joueur : « saison:j:nom ». */
export function cleDuVote(saison: number, j: number, moi: string): string {
  return `${saison}:${j}:${moi}`;
}

function lireRetenues(): Record<string, boolean> {
  try {
    const lu: unknown = JSON.parse(localStorage.getItem(CLE_RETENUES) ?? "{}");
    return lu && typeof lu === "object" && !Array.isArray(lu) ? (lu as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

/** Ce que ce téléphone a vu en dernier de mes deux voix pour cette journée (vrai : données) ; null s'il n'en sait rien. */
export function voixRetenues(cle: string): boolean | null {
  const v = lireRetenues()[cle];
  return typeof v === "boolean" ? v : null;
}

/** Le retient, à la place de ce qu'il savait ; au-delà de RETENUES_MAX journées, les plus anciennes s'oublient. */
export function retenirVoix(cle: string, fait: boolean): void {
  try {
    const tout = lireRetenues();
    if (tout[cle] === fait) return;
    delete tout[cle];
    tout[cle] = fait;
    const cles = Object.keys(tout);
    for (const k of cles.slice(0, Math.max(0, cles.length - RETENUES_MAX))) delete tout[k];
    localStorage.setItem(CLE_RETENUES, JSON.stringify(tout));
  } catch {
    // Stockage plein ou coupé (navigation privée) : rien de retenu, l'encart part ouvert.
  }
}

/* ------------------------------ Le décompte ----------------------------- */
// Une élection par équipe et par titre : les joueurs d'une équipe sont les
// candidats, ceux de l'équipe adverse votent (on vote pour un adversaire).

/** L'élection d'une équipe pour un titre. */
export interface DecompteEquipe {
  /** L'équipe dont les joueurs sont candidats (MatchTeam.name, « Noirs 1 »). */
  equipe: string;
  /** Voix par candidat de l'équipe, du plus voté au moins voté (les candidats à 0 exclus). */
  voix: [nom: string, n: number][];
  /** Les joueurs de l'équipe adverse qui ont voté pour ce titre, et ceux qui le pouvaient. */
  votants: number;
  inscrits: number;
  /** Ses plus votés (ex æquo compris) ; vide si aucune voix ne lui va. */
  elus: string[];
}

export interface Decompte {
  /** teamA puis teamB : chaque équipe a son élection. */
  equipes: [DecompteEquipe, DecompteEquipe];
  /** Les joueurs du match qui ont voté pour ce titre, et ceux qui le pouvaient. */
  votants: number;
  inscrits: number;
  /** Les élus des deux équipes. */
  elus: string[];
}

/** Ceux qui votent et sont candidats pour une équipe : ni l'extra time, ni une place X. */
function electeursDe(t: MatchTeam): string[] {
  return t.players.filter((p) => !p.extraTime && !isPlaceExtraTime(p.name)).map((p) => p.name);
}

/**
 * Le décompte d'un match pour un titre, équipe par équipe : seules comptent
 * les voix d'un joueur du match pour un adversaire, et chaque équipe élit le
 * plus voté de ses joueurs.
 */
export function decompterMatch(votes: VoteFigure[], saison: number, j: number, match: JourneeMatch, cat: CategorieVote): Decompte {
  const joueurs = [electeursDe(match.teamA), electeursDe(match.teamB)] as const;
  const cote = new Map<string, 0 | 1>();
  joueurs[0].forEach((n) => cote.set(n, 0));
  joueurs[1].forEach((n) => cote.set(n, 1));
  const compte = [new Map<string, number>(), new Map<string, number>()] as const;
  const votants = [0, 0];
  for (const v of votes) {
    if (v.saison !== saison || v.j !== j || v.categorie !== cat) continue;
    const de = cote.get(v.votant);
    const pour = cote.get(v.candidat);
    if (de == null || pour == null || de === pour) continue;
    votants[pour]++;
    compte[pour].set(v.candidat, (compte[pour].get(v.candidat) ?? 0) + 1);
  }
  const election = (i: 0 | 1, equipe: string): DecompteEquipe => {
    const voix = [...compte[i].entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "fr"));
    const max = voix[0]?.[1] ?? 0;
    return {
      equipe,
      voix,
      votants: votants[i],
      // Les électeurs d'une équipe sont les joueurs de l'autre.
      inscrits: joueurs[1 - i].length,
      elus: max > 0 ? voix.filter(([, n]) => n === max).map(([nom]) => nom) : [],
    };
  };
  const equipes: [DecompteEquipe, DecompteEquipe] = [election(0, match.teamA.name), election(1, match.teamB.name)];
  return {
    equipes,
    votants: votants[0] + votants[1],
    inscrits: joueurs[0].length + joueurs[1].length,
    elus: [...equipes[0].elus, ...equipes[1].elus],
  };
}

/**
 * L'élection où vote un joueur du match : celle de l'équipe adverse, dont ses
 * coéquipiers et lui sont les électeurs. C'est elle que compte « n/N ont
 * voté » sur le vote du jour (vote-figures.tsx). `place` : findPlayerMatch.
 */
export function urneDuVotant(d: Decompte, place: { match: JourneeMatch; opponents: MatchTeam }): DecompteEquipe {
  return d.equipes[place.opponents === place.match.teamA ? 0 : 1];
}

/** Mon vote pour un titre dans une journée, s'il existe. */
export function monVote(votes: VoteFigure[], saison: number, j: number, cat: CategorieVote, moi: string): string | null {
  return votes.find((v) => v.saison === saison && v.j === j && v.categorie === cat && v.votant === moi)?.candidat ?? null;
}

/** Mes deux voix (Joueur Impact et meilleur défenseur) sont-elles données dans cette journée ? */
export function mesDeuxVoix(votes: VoteFigure[], saison: number, j: number, moi: string): boolean {
  return CATEGORIES_VOTE.every((cat) => !!monVote(votes, saison, j, cat, moi));
}

/**
 * Ma place dans le vote d'une journée : mon match et mes adversaires, si j'y
 * suis titulaire. Venu en extra time compléter un autre match EN PLUS du
 * mien, je vote dans le mien (findPlayerMatch le rend d'abord). Venu
 * SEULEMENT en extra time, je ne vote pas : ni l'extra time ni une place X ne
 * sont électeurs (electeursDe), ma voix ne compterait nulle part. null, comme
 * pour qui ne joue pas la journée (contrôle du 16/11/2026 : le vote lui était
 * proposé partout, ses deux voix enregistrées, « 0/5 ont voté »).
 */
export function placeDuVotant(journee: Journee, moi: string): ReturnType<typeof findPlayerMatch> {
  const place = findPlayerMatch(journee, moi);
  return place && place.team.players.some((p) => p.name === moi && !p.extraTime) ? place : null;
}

/** Une journée où l'on vote : MVP calculé, équipes connues. */
export function journeeAvecVote(j: Journee): boolean {
  return !!j.mvpAuto && (j.matches?.length ?? 0) > 0;
}

/**
 * La feuille d'un match est remplie quand l'admin y a saisi un résultat
 * (victoire, nul ou défaite) pour au moins un joueur de chacune des deux
 * équipes. Les buts seuls ne suffisent pas : on les note pendant le match.
 */
export function feuilleRemplie(saison: Pick<Saison, "entries">, j: number, match: JourneeMatch): boolean {
  const avecResultat = (nom: string) => saison.entries.some((e) => e.j === j && e.team === nom && !!e.result);
  return avecResultat(match.teamA.name) && avecResultat(match.teamB.name);
}

/**
 * Où en est, pour un joueur, une journée dont le vote est ouvert
 * (vote-du-jour.tsx : le vote dans les trois onglets) :
 *   · `a-moi` : il la joue et la feuille de son match est remplie : il a ses
 *     deux voix à donner ;
 *   · `aux-autres` : il ne la joue pas, et un match au moins a sa feuille : on
 *     y vote, sans lui ;
 *   · `en-attente` : personne n'y vote encore de là où il regarde (la feuille
 *     de son match, ou toutes s'il ne joue pas, pas encore remplie) : le bloc
 *     est grisé, ou n'a rien à proposer.
 * Un joueur venu en extra time compléter un autre match suit le sien ; venu
 * seulement en extra time, il ne vote pas et compte comme qui ne joue pas
 * (placeDuVotant).
 */
export type EtatDuVote = "a-moi" | "aux-autres" | "en-attente";

export function etatDuVote(saison: Pick<Saison, "entries">, journee: Journee, moi: string): EtatDuVote {
  const remplie = (m: JourneeMatch) => feuilleRemplie(saison, journee.j, m);
  const place = placeDuVotant(journee, moi);
  if (place) return remplie(place.match) ? "a-moi" : "en-attente";
  return (journee.matches ?? []).some(remplie) ? "aux-autres" : "en-attente";
}

/**
 * Où se pose le vote du jour (vote-du-jour.tsx), d'après où il en est pour
 * moi (etatDuVote) :
 *   · `tous` : la vue Classement des Actus, dans tous les cas ;
 *   · `a-moi` : Ma carte et la Map, seulement tant que je peux voter (la
 *     feuille de mon match remplie, le vote pas encore fermé) ;
 *   · `ouverts` : en tête du fil des Actus, dès qu'on y vote (moi, ou les
 *     autres si je ne joue pas) ;
 *   · `en-attente` : dans le fil, sous la feuille en direct, tant que
 *     personne n'y vote de là où je regarde.
 * `ouverts` et `en-attente` se partagent chaque état, un seul des deux : une
 * journée n'est jamais posée deux fois dans le fil, ni oubliée
 * (tools/vote-du-jour-check.ts).
 */
export type OuPoser = "tous" | "a-moi" | "ouverts" | "en-attente";

const A_POSER: Record<OuPoser, (etat: EtatDuVote) => boolean> = {
  tous: () => true,
  "a-moi": (etat) => etat === "a-moi",
  ouverts: (etat) => etat !== "en-attente",
  "en-attente": (etat) => etat === "en-attente",
};

export function aPoser(ou: OuPoser, etat: EtatDuVote): boolean {
  return A_POSER[ou](etat);
}

/**
 * Les journées dont le vote est ouvert à l'instant `t` et qui se posent là
 * (aPoser), pour ce joueur. Le vote fermé (passé son heure, un autre jour,
 * une journée en suspens : voteOuvertA) ou une journée sans vote
 * (journeeAvecVote) : rien, nulle part. `saison` et `journees` : le direct,
 * pas la vue figée (vote-du-jour.tsx les lit dans le SeasonProvider) : la
 * feuille remplie y ouvre le vote bien avant la révélation.
 */
export function votesOuvertsPour(saison: Saison, journees: Journee[], moi: string, t: Date, ou: OuPoser): Journee[] {
  return journees.filter((j) => journeeAvecVote(j) && voteOuvertA(saison, j.j, t) && aPoser(ou, etatDuVote(saison, j, moi)));
}

/**
 * Ce que dit le bandeau du bloc (vote-figures.tsx) : `ouvert` (« Vote ouvert
 * jusqu'à… ») dès qu'on y vote ; sinon il attend, gris : la fin de mon match
 * si je joue (« Vote à la fin du Match 1 »), la fin des matchs si je ne joue
 * pas et qu'aucune feuille n'est remplie. Avant, qui ne jouait pas lisait
 * « Vote ouvert » alors que personne ne pouvait encore voter (contrôle du
 * 16/11/2026). `joue` : placeDuVotant m'a trouvé une place.
 */
export type BandeauDuVote = "ouvert" | "fin-de-mon-match" | "fin-des-matchs";

export function bandeauDuVote(etat: EtatDuVote, joue: boolean): BandeauDuVote {
  if (etat !== "en-attente") return "ouvert";
  return joue ? "fin-de-mon-match" : "fin-des-matchs";
}

/**
 * Mes deux voix, à l'écran (l'encart de Ma carte, l'étiquette de la Map) :
 * données si ce téléphone les connaît (`vote` : mesDeuxVoix, relues ou
 * envoyées d'ici) ; tant que les votes ne sont pas relus (`prets` faux : à
 * l'ouverture de l'app, sur un réseau lent, ou la lecture a échoué), ce qu'il
 * en a retenu la dernière fois (`retenu` : voixRetenues ; null, il n'en sait
 * rien : pas données). Relus, les votes font foi.
 */
export function voteFait(o: { prets: boolean; vote: boolean; retenu: boolean | null }): boolean {
  if (o.vote) return true;
  return !o.prets && o.retenu === true;
}

/**
 * L'encart du vote sur Ma carte (vote-du-jour.tsx, `repliable`) :
 *   · `ouvert` : le bloc entier et ses deux rangées de cartes, tant qu'il me
 *     reste une voix à donner ; ailleurs que sur Ma carte, toujours ;
 *   · `range` : mes deux voix données (voteFait), la ligne (la coche, l'heure
 *     de la fin) ;
 *   · `rouvert` : rouverte à la main, elle le reste tant qu'on change d'avis.
 * À l'ouverture de l'app, il part de ce que ce téléphone a retenu : rangé si
 * mes deux voix y étaient données, ouvert sinon, comme avant le contrôle du
 * 16/11 (la ligne seule qui attendait mes voix faisait sauter la page, ou
 * restait sans bouton si la lecture échouait). Reste un cas : mes deux voix
 * données sur un autre téléphone, jamais vues ici ; l'encart s'ouvre, puis se
 * range quand elles arrivent.
 */
export type EtatEncart = "ouvert" | "range" | "rouvert";

export function etatEncart(o: { repliable: boolean; fait: boolean; rouvert: boolean }): EtatEncart {
  if (!o.repliable || !o.fait) return "ouvert";
  return o.rouvert ? "rouvert" : "range";
}

/** Rangé en une ligne : ses cartes ne sont plus là (et le focus qui y était passe à la ligne). */
export function estPlie(etat: EtatEncart): boolean {
  return etat === "range";
}

/** Ma voix pour `cat`, donnée ici, range-t-elle l'encart ? Oui si l'autre est déjà donnée. */
export function voixQuiRange(votes: VoteFigure[], saison: number, j: number, moi: string, cat: CategorieVote): boolean {
  return CATEGORIES_VOTE.every((c) => c === cat || !!monVote(votes, saison, j, c, moi));
}

/**
 * La marque de l'étiquette du vote sur la Map : la coche une fois mes deux
 * voix données (voteFait : connues de ce téléphone, ou retenues de la
 * dernière fois), le point rouge une fois les votes relus s'il m'en reste à
 * donner, et ni l'un ni l'autre avant. Avant, l'étiquette disait « à voter »
 * à l'ouverture de l'app, puis passait à la coche quand mes voix arrivaient
 * (contrôle du 16/11/2026).
 */
export function marqueDuVote(prets: boolean, fait: boolean): "coche" | "point" | null {
  if (fait) return "coche";
  return prets ? "point" : null;
}

/**
 * « Voter » sous la feuille en direct d'un match (direct/direct-du-match.tsx,
 * la page du lieu) : seulement pour qui y a ses voix à donner (etatDuVote
 * `a-moi`) et dont c'est le match (placeDuVotant). Venu seulement en extra
 * time compléter ce match, ou en plus du sien, on ne vote pas dans celui-ci
 * (contrôle du 16/11/2026 : « Voter » lui était proposé, puis le bloc lui
 * disait « Le vote est réservé aux joueurs de la journée » ou « Vote à la fin
 * du Match 2 »). `equipes` : les deux équipes du match.
 */
export function voteSousLeMatch(saison: Pick<Saison, "entries">, journee: Journee, moi: string, equipes: readonly [string, string]): boolean {
  if (etatDuVote(saison, journee, moi) !== "a-moi") return false;
  const m = placeDuVotant(journee, moi)?.match;
  return !!m && equipes.includes(m.teamA.name) && equipes.includes(m.teamB.name);
}

/* ------------------------------ Les élus -------------------------------- */

/**
 * Journée → titre → équipe → ses élus : seulement les votes tombés, et
 * seulement les équipes qui ont reçu au moins une voix valable pour ce titre.
 * C'est ce qu'appliquerVotes pose sur les lignes ; la grille de l'admin le lit
 * aussi pour cocher Impact et Défensive (Bola, 08/12 : la grille ne montrait
 * que les cases cochées à la main, et ses PP avec).
 */
export function titresDecides(
  saison: Saison,
  journees: Journee[],
  votes: VoteFigure[],
  maintenant: Date
): Map<number, Map<CategorieVote, Map<string, Set<string>>>> {
  const decidees = new Map<number, Map<CategorieVote, Map<string, Set<string>>>>();
  if (!votes.length) return decidees;
  const numero = saison.numero ?? 0;
  for (const jn of journees) {
    if (!journeeAvecVote(jn) || !titresTombes(saison, jn.j, maintenant)) continue;
    const valables = votesDuJour(votes, jn.date, jn.j);
    for (const cat of CATEGORIES_VOTE) {
      if (!valables.some((v) => v.saison === numero && v.j === jn.j && v.categorie === cat)) continue;
      const parEquipe = new Map<string, Set<string>>();
      for (const m of jn.matches ?? []) {
        for (const eq of decompterMatch(valables, numero, jn.j, m, cat).equipes) {
          if (eq.voix.length) parEquipe.set(eq.equipe, new Set(eq.elus));
        }
      }
      if (!parEquipe.size) continue;
      if (!decidees.has(jn.j)) decidees.set(jn.j, new Map());
      decidees.get(jn.j)!.set(cat, parEquipe);
    }
  }
  return decidees;
}

/**
 * Pose les élus des votes tombés (titresTombes) sur les lignes de la saison (Impact,
 * Défensive), journée par journée, match par match et équipe par équipe —
 * comme appliquerMvpAuto pour le MVP. Dès qu'une équipe a au moins une voix
 * valable pour un titre, les votes décident pour ses joueurs ; une équipe
 * sans AUCUNE voix valable pour ce titre garde ce que l'admin a coché à la
 * main sur leurs lignes, compté en entier comme aux J1 et J2 (ni faible, ni
 * effacé). Ilyes, 03/11/2026 : « Garder » (la J4, au Match 4, Noirs 4 contre
 * Blancs 5 : aucune voix, l'Impact de Yanis Bouzenita et la Défensive
 * d'Ayman cochés par l'admin). Le MVP ne change pas. Même référence
 * renvoyée si rien ne change. Les points des votes de la saison s'ajoutent
 * avec les titres de la J12 (avecPointsDesVotes).
 */
export function appliquerVotes(saison: Saison, journees: Journee[], votes: VoteFigure[], maintenant: Date): Saison {
  const decidees = titresDecides(saison, journees, votes, maintenant);
  if (!decidees.size) return saison;

  let change = false;
  const entries = saison.entries.map((e) => {
    const parCat = decidees.get(e.j);
    if (!parCat || e.extraTime) return e;
    let next = e;
    for (const [cat, parEquipe] of parCat) {
      // Une équipe s'appelle d'un seul nom dans sa journée (computeJournees) :
      // hors des équipes qui ont des voix, la case de l'admin reste.
      const elus = e.team ? parEquipe.get(e.team) : undefined;
      if (!elus) continue;
      const doit = elus.has(e.player);
      if (!!next[cat] !== doit) next = { ...next, [cat]: doit };
    }
    if (next !== e) change = true;
    return next;
  });
  return avecPointsDesVotes(change ? { ...saison, entries } : saison, journees, votes, maintenant);
}

/* ---------------------- Les votes sans la carte ------------------------- */
// Bola, 27/12/2026 : « le nombre de votes non comptabilisés qu'ils ont reçus
// toute la saison, divisé par 2, arrondi au point supérieur ». Carte par carte :
// « s'il a 2 votes perdants pour Impact, mais qu'il a été élu défenseur, tu lui
// mets ses 2 votes perdants de Impact. Et vice versa. » Un ex æquo est élu.

/** Les voix valables d'un joueur dans la saison, et celles qui ne lui ont pas donné la carte. */
export interface VoixDeLaSaison {
  recues: number;
  sansCarte: number;
}

/** Joueur → ses voix de la saison, sur les votes tombés (titresTombes) seulement. */
export function voixDeLaSaison(saison: Saison, journees: Journee[], votes: VoteFigure[], maintenant: Date): Map<string, VoixDeLaSaison> {
  const out = new Map<string, VoixDeLaSaison>();
  const numero = saison.numero ?? 0;
  for (const jn of journees) {
    if (!journeeAvecVote(jn) || !titresTombes(saison, jn.j, maintenant)) continue;
    const valables = votesDuJour(votes, jn.date, jn.j);
    for (const cat of CATEGORIES_VOTE) {
      for (const m of jn.matches ?? []) {
        for (const eq of decompterMatch(valables, numero, jn.j, m, cat).equipes) {
          for (const [nom, n] of eq.voix) {
            const v = out.get(nom) ?? { recues: 0, sansCarte: 0 };
            out.set(nom, { recues: v.recues + n, sansCarte: v.sansCarte + (eq.elus.includes(nom) ? 0 : n) });
          }
        }
      }
    }
  }
  return out;
}

/** Les points Pépite de ces voix : la moitié, arrondie au-dessus, sur le total de la saison. */
export const pointsDesVotes = (sansCarte: number): number => Math.ceil(sansCarte / 2);

/** Les points des votes de la saison comptent-ils à cet instant ? Avec les résultats finaux de la J12, pas avant (FINALE_DEVOILEE). */
export function pointsDesVotesTombes(saison: Saison, maintenant: Date): boolean {
  const { saison: numero, j } = FINALE_PEPITE;
  return saison.numero === numero && saison.journees.some((m) => m.j === j) && titresTombes(saison, j, maintenant);
}

/**
 * La saison avec les points des votes : une ligne de plus à la J12 par joueur
 * qui en a, ni présence ni match (`extraTime`, sans équipe, et pas « Présent »,
 * pour n'être comptée nulle part comme un dimanche joué). Reposées entières à
 * chaque appel, jamais additionnées : même référence si rien ne change.
 */
function avecPointsDesVotes(saison: Saison, journees: Journee[], votes: VoteFigure[], maintenant: Date): Saison {
  const { j } = FINALE_PEPITE;
  const deja = saison.entries.filter((e) => e.bonusVotes);
  const neuves: MatchEntry[] = pointsDesVotesTombes(saison, maintenant)
    ? [...voixDeLaSaison(saison, journees, votes, maintenant)]
        .filter(([, v]) => v.sansCarte > 0)
        .map(([player, v]) => ({
          j, player, team: null, statut: "Absent justifié", result: null, sflTime: false, buts: 0, passes: 0, cleanSheet: false,
          mvp: false, impact: false, def: false, retard: false, note: "Votes", extraTime: true, bonusVotes: pointsDesVotes(v.sansCarte),
        }))
    : [];
  if (deja.length === neuves.length && neuves.every((e, i) => e.player === deja[i].player && e.bonusVotes === deja[i].bonusVotes)) return saison;
  return { ...saison, entries: [...saison.entries.filter((e) => !e.bonusVotes), ...neuves] };
}

/**
 * Les titres élus avec moins de VOIX_MIN voix : ils restent des titres (la
 * carte du jour, les points Pépite), mais ne font pas monter la note
 * (saisie/evolution.ts). Sabri a validé le seuil le 26/10 avec la
 * proposition : à la J3, 13 votants sur 36, tous les élus l'étaient à une voix.
 * Jugés équipe par équipe : l'élu d'une équipe à une voix est faible, même
 * si l'autre équipe du match a le sien à trois.
 */
export function titresFaibles(saison: Saison, journees: Journee[], votes: VoteFigure[], maintenant: Date): Set<string> {
  const faibles = new Set<string>();
  const numero = saison.numero ?? 0;
  for (const jn of journees) {
    if (!journeeAvecVote(jn) || !titresTombes(saison, jn.j, maintenant)) continue;
    const valables = votesDuJour(votes, jn.date, jn.j);
    for (const cat of CATEGORIES_VOTE) {
      for (const m of jn.matches ?? []) {
        for (const eq of decompterMatch(valables, numero, jn.j, m, cat).equipes) {
          if ((eq.voix[0]?.[1] ?? 0) < VOIX_MIN) eq.elus.forEach((n) => faibles.add(cleTitre(jn.j, cat, n)));
        }
      }
    }
  }
  return faibles;
}

/* ------------------------------ Le bilan admin -------------------------- */
// Ce que l'admin voit des votes (Admin → Feuille → Votes), ouverts ou fermés :
// voix, élus, et qui a voté, match par match et équipe par équipe. Sabri,
// 25/10 : « montrer dans l'espace admin les résultats des votes ».

export interface BilanMatch {
  match: JourneeMatch;
  /** Par titre, l'élection de chaque équipe (Decompte.equipes). */
  parCategorie: Record<CategorieVote, Decompte>;
  /** Les joueurs du match (hors extra time) qui ont voté au moins une fois, ou pas. */
  ontVote: string[];
  nontPasVote: string[];
}

export interface VoixEcartee {
  votant: string;
  candidat: string;
  categorie: CategorieVote;
  raison: string;
}

export interface BilanJournee {
  matchs: BilanMatch[];
  /** Joueurs de la journée (hors extra time) et ceux d'entre eux qui ont voté. */
  inscrits: number;
  votants: number;
  /** Les bulletins qui ne comptent dans aucun match, avec la raison. */
  ecartees: VoixEcartee[];
}

export function bilanJournee(votes: VoteFigure[], saison: number, jn: Journee): BilanJournee {
  const duJour = votes.filter((v) => v.saison === saison && v.j === jn.j);
  // Le même décompte qu'appliquerVotes : un vote envoyé un autre jour que
  // celui du match ne compte pas, et l'admin le voit écarté.
  const valables = votesDuJour(duJour, jn.date, jn.j);
  const horsJour = new Set(duJour.filter((v) => !valables.includes(v)));
  // Les places « X1 », « X2 »… complètent une équipe sans être des joueurs, et
  // un joueur venu en extra time compte dans son propre match : ni les unes ni
  // l'autre ne votent ou ne sont candidats là (decompterMatch).
  const equipeDe = new Map<string, { m: string; t: "A" | "B" }>();
  const enExtraTime = new Set<string>();
  for (const m of jn.matches ?? []) {
    for (const [t, equipe] of [["A", m.teamA], ["B", m.teamB]] as const) {
      for (const p of equipe.players) {
        if (p.extraTime) enExtraTime.add(p.name);
        else if (!isPlaceExtraTime(p.name)) equipeDe.set(p.name, { m: m.id, t });
      }
    }
  }
  const aVote = new Set(valables.map((v) => v.votant));
  const matchs = (jn.matches ?? []).map((match) => {
    const joueurs = [...match.teamA.players, ...match.teamB.players]
      .filter((p) => !p.extraTime && !isPlaceExtraTime(p.name))
      .map((p) => p.name);
    const compter = (cat: CategorieVote) => decompterMatch(valables, saison, jn.j, match, cat);
    return {
      match,
      parCategorie: { impact: compter("impact"), def: compter("def") },
      ontVote: joueurs.filter((n) => aVote.has(n)),
      nontPasVote: joueurs.filter((n) => !aVote.has(n)),
    };
  });
  const horsFeuille = (nom: string, qui: "votant" | "candidat") =>
    isPlaceExtraTime(nom)
      ? `${qui} : une place X`
      : enExtraTime.has(nom)
        ? `${qui} venu en extra time`
        : `${qui} hors des feuilles du jour`;
  const ecartees: VoixEcartee[] = [];
  for (const v of duJour) {
    const a = equipeDe.get(v.votant);
    const b = equipeDe.get(v.candidat);
    const raison = horsJour.has(v)
      ? "envoyé après le jour du match"
      : !a
      ? horsFeuille(v.votant, "votant")
      : !b
        ? horsFeuille(v.candidat, "candidat")
        : a.m !== b.m
          ? "candidat d'un autre match"
          : a.t === b.t
            ? "vote pour un coéquipier"
            : null;
    if (raison) ecartees.push({ votant: v.votant, candidat: v.candidat, categorie: v.categorie, raison });
  }
  return {
    matchs,
    inscrits: equipeDe.size,
    votants: [...equipeDe.keys()].filter((n) => aVote.has(n)).length,
    ecartees,
  };
}
