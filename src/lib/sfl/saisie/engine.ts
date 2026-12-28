// Moteur de dérivation de la saisie admin.
//
// Entrée : une `Saison` brute (roster + lignes de match, cf. types.ts).
// Sortie : exactement les structures consommées par l'app existante
// (Player[], Journee[], BoostCardData[]) + des alertes de cohérence.
//
// C'est le portage TypeScript de la logique qui servait à importer l'Excel :
// barème des Points Pépite, composition des équipes par couleur, formule des
// cartes boost par type, contrôles de saisie. Aucune dépendance au stockage.

import {
  ovr,
  rareStats,
  STAT_KEYS,
  type BoostCardData,
  type BoostType,
  type Journee,
  type JourneeMatch,
  type MatchTeam,
  type Player,
  type PlayerStatus,
  type Stats,
} from "../engine";
import { equipesDuMatch, lireEquipe } from "./equipes";
import { neJouePas } from "../hidden";
import { maintenantMs } from "../horloge";
import type { MatchDuJour, MatchEntry, RosterEntry, Saison, SaisieAlert } from "./types";
import { estGardien } from "../gardien";
import { MATCHS_DE_LA_FINALE } from "../noms-des-matchs";
import { evoluer, officiellesAu, type Evolution, type TitresFaibles } from "./evolution";

/* ------------------------------- Barème ------------------------------- */

const BAREME = {
  presence: 1,
  victoire: 2,
  victoireSflTime: 3,
  nul: 1,
  but: 1,
  passe: 1,
  mvp: 2,
  impact: 1,
  def: 1,
  cleanSheet: 3,
  retard: -1,
  absenceInjustifiee: -2,
  // Feuille de match : chaque PAIRE d'arrêts vaut 1 point Pépite, chaque
  // paire d'interceptions aussi. Les deux compteurs sont indépendants.
  parPaireDefensive: 1,
  paire: 2,
  // Extra time : un joueur qui a déjà joué vient compléter une équipe. S'il
  // marque ou fait une passe décisive, c'est +1, et rien d'autre : ni stats,
  // ni journée de plus (Sabri, 25/10).
  extraTime: 1,
} as const;

const STAT_CAP = 99;
const DEFAULT_BASE = [75, 75, 75, 75, 75, 75];

/** La carte de base d'une fiche : 75 partout sans évaluation. */
export function toStats(base: number[] | null | undefined): Stats {
  const b = base && base.length === 6 ? base : DEFAULT_BASE;
  return { VIT: b[0], TIR: b[1], PAS: b[2], DRI: b[3], DEF: b[4], PHY: b[5] };
}

function rosterMap(saison: Saison): Map<string, RosterEntry> {
  return new Map(saison.roster.map((r) => [r.name, r]));
}

/**
 * L'évolution des cartes de la saison (evolution.ts) : chacun part de la base
 * de sa fiche, 75 partout sans évaluation. Les saisons d'avant la Saison 1
 * n'évoluent pas : leurs cartes restent leur base.
 */
export function evolutionDe(saison: Saison, titresFaibles?: TitresFaibles): Evolution {
  const roster = rosterMap(saison);
  // Une saison close porte ses titres faibles, figés à la clôture (cloturerSaison).
  const faibles = titresFaibles ?? (saison.titresFaibles?.length ? new Set(saison.titresFaibles) : undefined);
  // Les buts encaissés, pour le barème des gardiens : le score d'en face.
  const encaisses = new Map<string, number>();
  for (const jr of computeJournees(saison))
    for (const m of jr.matches ?? [])
      for (const [moi, eux] of [
        [m.teamA, m.teamB],
        [m.teamB, m.teamA],
      ])
        for (const l of moi.players) encaisses.set(`${jr.j}:${l.name}`, eux.score);
  return evoluer(saison, (nom) => toStats(roster.get(nom)?.base), faibles, {
    gardien: (nom) => estGardien(roster.get(nom)?.poste),
    encaisses: (j, nom) => encaisses.get(`${j}:${nom}`) ?? null,
  });
}

/** Une journée est jouée quand ses actions sont saisies : un résultat, un but ou une passe. */
export function journeeJouee(saison: Pick<Saison, "entries">, j: number): boolean {
  return saison.entries.some((e) => e.j === j && (!!e.result || e.buts > 0 || e.passes > 0));
}

/**
 * Une journée est terminée quand chaque équipe de sa feuille a son résultat
 * (comme feuilleRemplie, équipe par équipe). C'est la fin des matchs que la
 * base tamponne (public.saison_fin_des_matchs) ; ce qui compte au classement
 * et aux divisions, c'est la vue figée qui le décide (revelation.ts).
 */
export function journeeTerminee(saison: Pick<Saison, "entries">, j: number): boolean {
  if (!journeeJouee(saison, j)) return false;
  const equipes = new Map<string, boolean>();
  for (const e of saison.entries) {
    if (e.j !== j || e.statut !== "Présent" || e.extraTime || !e.team) continue;
    equipes.set(e.team, (equipes.get(e.team) ?? false) || !!e.result);
  }
  return [...equipes.values()].every(Boolean);
}

/**
 * Les lignes qui comptent dans les classements : celles des journées jouées.
 * Une feuille posée avant le dimanche (poserEquipes, « Préparer la journée »)
 * donnerait sinon le point de présence et un match à chacun de ses joueurs
 * avant le coup d'envoi — ce que le découpage des divisions et la courbe de
 * Ma carte ne comptent pas (27/10 : deux places différentes pour le même
 * joueur selon l'écran). Même référence si rien n'est retiré.
 */
export function saisonJouee(saison: Saison): Saison {
  const jouees = new Set<number>();
  for (const e of saison.entries) if (e.result || e.buts > 0 || e.passes > 0) jouees.add(e.j);
  const entries = saison.entries.filter((e) => jouees.has(e.j));
  return entries.length === saison.entries.length ? saison : { ...saison, entries };
}

/* ---------------------------- Classements ---------------------------- */

interface Agg {
  pp: number;
  matchs: number;
  buts: number;
  passes: number;
  mvp: number;
  impact: number;
  def: number;
  absInj: number;
}

const emptyAgg = (): Agg => ({
  pp: 0,
  matchs: 0,
  buts: 0,
  passes: 0,
  mvp: 0,
  impact: 0,
  def: 0,
  absInj: 0,
});

/**
 * La dernière journée de la saison 1, « SFL Time plus » (Bola, 25/12 : « la
 * victoire, ce sera plus 4. La présence, plus 1. Et les buts passes D, pour ceux
 * qui gagnent, c'est x3 […] pour la demi-finale […] x2 […] pour la bronze, x 1,5 »).
 * À la J12, la victoire vaut `victoire`, et les buts et passes D des gagnants sont
 * multipliés par `coefs`, dans l'ordre des matchs de FINALE (lib/sfl/finale.ts) :
 * le Bronze, la petite finale, la finale. Le reste (présence, nul, titres, clean
 * sheet…) garde sa valeur, comme les buts et passes D de ceux qui ne gagnent pas.
 *
 * Elle attend son dévoilement (finaleEnAttente ; Bola, 27/12 au soir : « tu mets
 * juste le point de but, passe D, la victoire et la présence […] ce que tu vas
 * actualiser pour plus tard, ce sera le x3, x2 et le x1,5 et les bonus ») : jusque-là,
 * la J12 ne rapporte que ces quatre-là. « Tant que je t'ai pas dit de dévoiler les résultats finaux, tu le feras
 * pas » : ses Impact et Défensive attendent aussi, vote fermé ou non (revelation.ts),
 * et rien ne s'annonce. Les points des votes de la saison aussi (votes.ts,
 * appliquerVotes ; Bola, 27/12 : « tu ajoutes ces points-là au total des points
 * pépites qu'on dévoilera plus tard »). Rien n'est effacé des feuilles.
 *
 * FINALE_DEVOILEE est le seul interrupteur : null tant que Bola n'a pas donné l'heure ;
 * ensuite cette heure, en ISO (Bola, 28/12 : « à 18h […] que tu révèles les résultats
 * finaux », « c'est bien le 28 décembre »). Le cron de vercel.json qui prévient la ligue
 * (/api/ligue/devoilement) porte la même. Elle peut être à venir : elle se relit à l'heure de la ligue (horloge.ts),
 * jamais au chargement, et le SeasonProvider s'y règle (prochaineTransition). Chaque
 * téléphone bascule donc seul à cet instant, sans mise en ligne. Tout compte alors, et
 * le message des points des votes part une demi-heure après (annonces-ligue.ts).
 * Illisible, elle laisse tout caché.
 */
export const FINALE_DEVOILEE: string | null = "2026-12-28T17:00:00.000Z";

export const FINALE_PEPITE: { saison: number; j: number; coefs: readonly number[]; victoire: number; devoilee: string | null } = {
  saison: 1,
  j: 12,
  coefs: [1.5, 2, 3],
  victoire: 4,
  devoilee: FINALE_DEVOILEE,
};

/** Les résultats finaux de la journée j attendent-ils encore, à l'instant t (l'heure de la ligue par défaut) ? */
export const finaleEnAttente = (numero: number, j: number, t: number = maintenantMs()): boolean =>
  numero === FINALE_PEPITE.saison && j === FINALE_PEPITE.j && !(Date.parse(FINALE_PEPITE.devoilee ?? "") <= t);

/** Le « coefficient » d'une ligne de la J12 tant qu'elle attend (finaleEnAttente) : ses points se réduisent (pointsEnAttente). */
export const COEF_EN_ATTENTE = 0;

/**
 * Le match de chaque équipe de la J12, à son rang dans FINALE_PEPITE.coefs et
 * MATCHS_DE_LA_FINALE (0 = le Bronze) ; vide hors de la saison 1. Un match se
 * reconnaît à ses joueurs, pas à son numéro ni à son heure, qui bougent pendant la composition :
 * la finale est celui dont les joueurs ont le plus de points avant la J12 (en
 * moyenne), le Bronze celui qui en a le moins. À égalité, l'ordre des matchs.
 */
export function rangsDeLaFinale(saison: Pick<Saison, "entries" | "journees" | "numero">): Map<string, number> {
  const { j, coefs } = FINALE_PEPITE;
  const meta = saison.journees.find((m) => m.j === j);
  if (!meta || (saison.numero ?? FINALE_PEPITE.saison) !== FINALE_PEPITE.saison) return new Map();
  const joueurs = new Map<string, string[]>();
  const avant = new Map<string, number>();
  for (const e of saison.entries) {
    if (e.j < j) avant.set(e.player, (avant.get(e.player) ?? 0) + ppBrut(e));
    if (e.j !== j || !e.team || (e.statut !== "Présent" && !e.extraTime) || e.vitrine || neJouePas(e.player)) continue;
    const equipe = joueurs.get(e.team) ?? [];
    // Un renfort d'extra time ne dit rien du niveau de son match.
    if (!e.extraTime) equipe.push(e.player);
    joueurs.set(e.team, equipe);
  }
  const niveau = (noms: string[]) => noms.reduce((t, n) => t + (avant.get(n) ?? 0), 0) / (noms.length || 1);
  const matchs = apparierEquipes([...joueurs.keys()], meta.matchsDuJour)
    .map(({ a, b }, i) => ({ a, b, i, niveau: niveau([...(joueurs.get(a) ?? []), ...(joueurs.get(b) ?? [])]) }))
    .sort((x, y) => y.niveau - x.niveau || y.i - x.i);
  const parEquipe = new Map<string, number>();
  matchs.slice(0, coefs.length).forEach(({ a, b }, rang) => {
    const place = coefs.length - 1 - rang;
    parEquipe.set(a, place).set(b, place);
  });
  return parEquipe;
}

/** Le coefficient de chaque ligne ; 1 hors de la J12, COEF_EN_ATTENTE pour toute la J12 tant qu'elle attend. */
export function coefsPepite(saison: Pick<Saison, "entries" | "journees" | "numero">): (e: MatchEntry) => number {
  const numero = saison.numero ?? FINALE_PEPITE.saison;
  const rangs = rangsDeLaFinale(saison);
  // L'attente se relit à chaque ligne : une fonction gardée par un écran resté ouvert bascule aussi au dévoilement.
  return (e) => (finaleEnAttente(numero, e.j) ? COEF_EN_ATTENTE : e.j === FINALE_PEPITE.j && e.team ? (FINALE_PEPITE.coefs[rangs.get(e.team) ?? -1] ?? 1) : 1);
}

/**
 * Les points Pépite d'une ligne ; `coef` : celui de son match (coefsPepite), 1 par
 * défaut. Au-dessus de 1, c'est un match de la finale, gagné ou non : le gagnant a
 * la victoire de FINALE_PEPITE, et ses buts et passes D fois `coef`, ensemble. Un
 * demi-point (×1,5) monte au point entier : le classement n'en connaît pas d'autre.
 */
export function entryPP(e: MatchEntry, coef = 1): number {
  if (coef === COEF_EN_ATTENTE) return pointsEnAttente(e);
  const pp = ppBrut(e);
  if (coef <= 1 || e.extraTime || e.statut !== "Présent" || e.result !== "Victoire") return pp;
  const jeu = e.buts * BAREME.but + e.passes * BAREME.passe;
  return pp - victoireDe(e) + FINALE_PEPITE.victoire + Math.ceil(coef * jeu) - jeu;
}

/** La J12 en attente : la présence, la victoire (ou le nul), les buts et les passes D. Ni titre, ni bonus, ni extra time. */
function pointsEnAttente(e: MatchEntry): number {
  if (e.extraTime) return 0;
  if (e.statut !== "Présent") return e.statut === "Absence injustifiée" ? BAREME.absenceInjustifiee : 0;
  const resultat = e.result === "Victoire" ? FINALE_PEPITE.victoire : e.result === "Nul" ? BAREME.nul : 0;
  return BAREME.presence + resultat + e.buts * BAREME.but + e.passes * BAREME.passe;
}

/** Ce que rapporte une victoire hors de la finale : 2, ou 3 en SFL Time. */
const victoireDe = (e: MatchEntry) => (e.sflTime ? BAREME.victoireSflTime : BAREME.victoire);

/** Les points de chaque ligne tels que le classement les compte, coefficient de la J12 compris. */
export function pointsPepite(saison: Pick<Saison, "entries" | "journees" | "numero">): (e: MatchEntry) => number {
  const coef = coefsPepite(saison);
  return (e) => entryPP(e, coef(e));
}

function ppBrut(e: MatchEntry): number {
  if (e.extraTime) return (e.buts + e.passes > 0 ? BAREME.extraTime : 0) + (e.pepiteBonus ?? 0) + (e.bonusVotes ?? 0);
  // Une ligne qui n'est pas une présence ne rapporte pas le point de présence :
  // un blessé, un suspendu ou un absent justifié est à zéro, comme dans la
  // colonne « PP du match » du classeur. L'absence injustifiée, elle, coûte.
  // (Les classements passaient déjà par ce chemin ; c'est l'affichage ligne à
  // ligne de la grille qui exigeait de le dire ici.)
  if (e.statut !== "Présent") {
    const penalite = e.statut === "Absence injustifiée" ? BAREME.absenceInjustifiee : 0;
    return penalite + (e.pepiteBonus ?? 0);
  }
  let pp = BAREME.presence;
  if (e.result === "Victoire") pp += victoireDe(e);
  else if (e.result === "Nul") pp += BAREME.nul;
  pp += e.buts * BAREME.but + e.passes * BAREME.passe;
  if (e.cleanSheet) pp += BAREME.cleanSheet;
  if (e.mvp) pp += BAREME.mvp;
  if (e.impact) pp += BAREME.impact;
  if (e.def) pp += BAREME.def;
  if (e.retard) pp += BAREME.retard;
  pp +=
    (Math.floor((e.arrets ?? 0) / BAREME.paire) +
      Math.floor((e.interceptions ?? 0) / BAREME.paire)) *
    BAREME.parPaireDefensive;
  return pp + (e.pepiteBonus ?? 0);
}

function seasonStatut(profil: string, absInj: number): PlayerStatus {
  if (profil === "Blessure") return "Blessure";
  if (absInj >= 1) return "Suspendu";
  return "Actif";
}

export function computeStandings(saison: Saison, evolution: Evolution = evolutionDe(saison)): Player[] {
  const roster = rosterMap(saison);
  const coef = coefsPepite(saison);
  const agg = new Map<string, Agg>();
  const get = (n: string) => {
    let a = agg.get(n);
    if (!a) agg.set(n, (a = emptyAgg()));
    return a;
  };

  for (const e of saison.entries) {
    const a = get(e.player);
    if (e.extraTime) {
      a.pp += entryPP(e, coef(e)); // extra time : ni présence ni match, juste son +1 et le bonus
      continue;
    }
    // UNE SEULE formule de points, celle de `entryPP` — la même que la colonne
    // PP de la grille de saisie. Le classement recalculait auparavant les
    // absences de son côté et ignorait purement le bonus manuel posé sur une
    // ligne de blessure ou d'absence justifiée : la grille affichait un total,
    // le classement en affichait un autre.
    a.pp += entryPP(e, coef(e));
    if (e.statut === "Présent") {
      a.matchs += 1;
      a.buts += e.buts;
      a.passes += e.passes;
      if (e.mvp) a.mvp += 1;
      if (e.impact) a.impact += 1;
      if (e.def) a.def += 1;
    } else if (e.statut === "Absence injustifiée") {
      a.absInj += 1;
    }
  }

  // Joueurs du roster qui n'ont pas encore joué : présents à 0 dans les
  // classements « showAll » (OVR, présences, discipline), dans la recherche
  // et derrière leur carte sur la feuille de match. Une fiche non évaluée
  // (base null) compte comme 75 partout (toStats), elle n'exclut plus le
  // joueur : Yazid, inscrit sur la feuille de la J5 sans évaluation ni
  // journée comptée, était introuvable et sa carte ne s'ouvrait pas (12/11/2026).
  for (const r of saison.roster) {
    if (!agg.has(r.name) && r.profil !== "En attente") agg.set(r.name, emptyAgg());
  }

  const players: Player[] = [...agg.entries()].map(([name, a]) => {
    const r = roster.get(name);
    return {
      name,
      poste: r?.poste || "—",
      pp: a.pp,
      matchs: a.matchs,
      buts: a.buts,
      passes: a.passes,
      statut: seasonStatut(r?.profil ?? "Actif", a.absInj),
      // La carte officielle : la base de la fiche, puis ses mises à jour.
      stats: evolution.joueurs.get(name)?.officielles ?? toStats(r?.base),
      mvp: a.mvp,
      impact: a.impact,
      def: a.def,
      ...(a.absInj ? { absInj: a.absInj } : {}),
    };
  });

  return players.sort((x, y) => y.pp - x.pp || x.name.localeCompare(y.name));
}

/* ------------------------------ Journées ------------------------------ */

// Le pluriel est porté par l'appelant : coller un « s » à la fin de
// « passe D. » donnait « 4 passe D.s ».
function bestFait(
  entries: MatchEntry[],
  key: "buts" | "passes",
  singulier: string,
  pluriel: string
) {
  const max = Math.max(0, ...entries.map((e) => e[key]));
  if (max <= 0) return undefined;
  const who = entries.filter((e) => e[key] === max).map((e) => e.player);
  return `${who.join(" & ")} — ${max} ${max > 1 ? pluriel : singulier}`;
}

function buildTeam(j: number, mi: number, name: string, members: MatchEntry[]): MatchTeam {
  const score = members.reduce((s, e) => s + e.buts + (e.teamScoreBonus ?? 0), 0);
  const slug = name.toLowerCase().replace(/[^a-z]+/g, "") || "eq";
  return {
    id: `j${j}-m${mi}-${slug}`,
    name,
    score,
    players: members.map((e) => ({
      name: e.player,
      buts: e.buts,
      passes: e.passes,
      ...(e.note ? { note: e.note } : e.extraTime ? { note: "Extra time" } : {}),
      ...(e.extraTime ? { extraTime: true as const } : {}),
    })),
  };
}

/**
 * Les matchs d'une journée, en paires d'équipes, à partir de ses équipes dans
 * leur ordre d'apparition. Les matchs écrits par l'admin passent d'abord, dans
 * leur ordre, avec leur heure, leur lieu et leur terrain
 * (JourneeMeta.matchsDuJour) ; un match dont une équipe n'a plus personne
 * tombe. Puis les équipes d'avant le 23/10 (Orange, Bleu…), deux à deux dans
 * leur ordre d'apparition ; puis les Noirs et les Blancs d'un même match
 * (« Noirs 2 » contre « Blancs 2 », saisie/equipes.ts), par numéro.
 * Partagé par computeJournees et le MVP calculé (saisie/mvp.ts) : le 06/12,
 * le MVP appariait encore les équipes dans l'ordre des lignes, et le Match 1
 * de la J9 (Noirs 1 contre Blancs 1) n'avait pas de MVP.
 */
export function apparierEquipes(
  order: readonly string[],
  matchsDuJour: readonly MatchDuJour[] | undefined
): { a: string; b: string; reglage?: MatchDuJour }[] {
  const groups = new Set(order);
  const paires: { a: string; b: string; reglage?: MatchDuJour }[] = [];
  const prises = new Set<string>();
  const prendre = (a: string, b: string, reglage?: MatchDuJour) => {
    prises.add(a);
    prises.add(b);
    paires.push({ a, b, reglage });
  };
  for (const m of matchsDuJour ?? []) {
    const [a, b] = m.equipes;
    if (a === b || !groups.has(a) || !groups.has(b) || prises.has(a) || prises.has(b)) continue;
    prendre(a, b, m);
  }
  const numerotes: { noirs: string; blancs: string; n: number }[] = [];
  for (const t of order) {
    const lu = lireEquipe(t);
    if (lu?.camp !== "Noirs" || prises.has(t)) continue;
    const [, blancs] = equipesDuMatch(lu.n);
    if (groups.has(blancs) && !prises.has(blancs)) numerotes.push({ noirs: t, blancs, n: lu.n });
  }
  numerotes.sort((x, y) => x.n - y.n);
  const appariees = new Set(numerotes.flatMap((x) => [x.noirs, x.blancs]));
  // L'appariement par ordre d'arrivée ne sert qu'aux journées d'avant
  // les matchs écrits (23/10) : sinon une équipe hors des matchs déclarés
  // devenait un « Match 5 » inventé (la J3, 28/10). Elle reste à part,
  // et l'admin la voit comme un défaut (integrite.ts, I3).
  const reste = matchsDuJour?.length ? [] : order.filter((t) => !prises.has(t) && !appariees.has(t));
  for (let i = 0; i + 1 < reste.length; i += 2) prendre(reste[i], reste[i + 1]);
  for (const x of numerotes) prendre(x.noirs, x.blancs);
  return paires;
}

export function computeJournees(saison: Saison): Journee[] {
  const finale = rangsDeLaFinale(saison);
  const nomDeFinale = (j: number, equipe: string) => (j === FINALE_PEPITE.j ? MATCHS_DE_LA_FINALE[finale.get(equipe) ?? -1]?.nom : undefined);
  const byJ = new Map<number, MatchEntry[]>();
  for (const e of saison.entries) {
    const list = byJ.get(e.j) ?? [];
    list.push(e);
    byJ.set(e.j, list);
  }

  return [...saison.journees]
    .sort((a, b) => a.j - b.j)
    .map((meta): Journee => {
      const entries = byJ.get(meta.j) ?? [];
      const played = entries.filter((e) => e.statut === "Présent" && !e.extraTime);
      const faits = {
        buteur: bestFait(played, "buts", "but", "buts"),
        passeur: bestFait(played, "passes", "passe D.", "passes D."),
      };

      // Jamais dans une équipe : une ligne du compte vitrine (elle ne vit
      // que sur son écran) ni celle d'un membre qui ne joue pas (30/10 : le
      // compte de Sabri apparaissait sur le terrain de chaque match).
      const teamEntries = entries.filter(
        (e) => e.team && (e.statut === "Présent" || e.extraTime) && !e.vitrine && !neJouePas(e.player)
      );

      if (teamEntries.length > 0) {
        // Regroupe par équipe, dans l'ordre d'apparition, puis apparie 2 à 2.
        const order: string[] = [];
        const groups = new Map<string, MatchEntry[]>();
        for (const e of teamEntries) {
          const t = e.team as string;
          if (!groups.has(t)) {
            groups.set(t, []);
            order.push(t);
          }
          groups.get(t)!.push(e);
        }
        const paires = apparierEquipes(order, meta.matchsDuJour);

        const matches: JourneeMatch[] = [];
        // Plusieurs matchs le même jour : « Match 1 », « Match 2 »… C'est ce
        // qui les distingue, avec leur heure, leur lieu et leur terrain.
        paires.forEach(({ a, b, reglage }, i) => {
          const mi = i + 1;
          matches.push({
            id: `j${meta.j}-m${mi}`,
            label: `Match ${mi}`,
            ...(nomDeFinale(meta.j, a) ? { nom: nomDeFinale(meta.j, a) } : {}),
            teamA: buildTeam(meta.j, mi, a, groups.get(a)!),
            teamB: buildTeam(meta.j, mi, b, groups.get(b)!),
            ...(reglage?.heure ? { heure: reglage.heure } : {}),
            ...(reglage?.lieuId != null ? { lieuId: reglage.lieuId } : {}),
            ...(reglage?.terrain?.trim() ? { terrain: reglage.terrain } : {}),
          });
        });
        return { j: meta.j, date: meta.date, sflTime: meta.sflTime, matches, faits, ...(meta.mvpAuto ? { mvpAuto: true } : {}) };
      }

      // Pas d'équipes : repli plat.
      const lignes = played.map(
        (e): [string, "V" | "D" | "-", number, number] => [
          e.player,
          e.result === "Victoire" ? "V" : e.result === "Défaite" ? "D" : "-",
          e.buts,
          e.passes,
        ]
      );
      return { j: meta.j, date: meta.date, sflTime: meta.sflTime, lignes, faits, ...(meta.mvpAuto ? { mvpAuto: true } : {}) };
    });
}

/* ----------------------------- Cartes boost ---------------------------- */

const TYPE_ORDER: Record<BoostType, number> = { mvp: 0, impact: 1, def: 2 };

/**
 * Stats d'une carte Boost.
 *
 * Ordre de dérivation : base du roster → carte **Rare** → bonus du type →
 * performance du jour → plafond 99.
 *
 * Le passage par la Rare est essentiel : appliquer les bonus directement sur
 * la base produisait, pour le type « impact », exactement la formule de
 * `rareStats` — autrement dit une carte Impact rigoureusement identique à la
 * carte Rare du joueur.
 */
function boostStats(base: Stats, type: BoostType, buts: number, passes: number): Stats {
  // On part de la carte Rare, calculée par la même fonction que partout
  // ailleurs dans l'app pour éviter deux formules divergentes.
  const rare = rareStats(base);
  const s = STAT_KEYS.map((k) => rare[k]);

  if (type === "mvp" || type === "impact") {
    // +3 sur les deux meilleures stats de la Rare, le reste uniformément.
    const top2 = new Set(
      s
        .map((v, i) => [v, i] as const)
        .sort((a, b) => b[0] - a[0] || a[1] - b[1])
        .slice(0, 2)
        .map(([, i]) => i)
    );
    const other = type === "mvp" ? 2 : 1;
    for (let i = 0; i < 6; i++) s[i] += top2.has(i) ? 3 : other;
  } else {
    // Défensive : +2 DEF et +2 PHY, la vitesse suivant automatiquement
    // (chaque +1 DEF conjugué à un +1 PHY donne +1 VIT), +1 sur le reste.
    s[4] += 2; // DEF
    s[5] += 2; // PHY
    s[0] += 2; // VIT (auto)
    s[1] += 1; // TIR
    s[2] += 1; // PAS
    s[3] += 1; // DRI
  }

  // Performance du jour.
  s[1] += buts;
  s[2] += passes;

  const c = s.map((v) => Math.min(STAT_CAP, v));
  return { VIT: c[0], TIR: c[1], PAS: c[2], DRI: c[3], DEF: c[4], PHY: c[5] };
}

/**
 * Les stats d'une carte à titre, pour qui n'a pas de ligne de saison : la
 * carte MVP d'un match Bola (lib/sfl/carte-bola.ts). La même formule que les
 * cartes de la SFL (boostStats), rien de plus.
 */
export function statsCarteTitre(base: Stats, type: BoostType, buts: number, passes: number): Stats {
  return boostStats(base, type, buts, passes);
}

export function computeBoostCards(saison: Saison, evolution: Evolution = evolutionDe(saison)): BoostCardData[] {
  const roster = rosterMap(saison);
  const dateOf = new Map(saison.journees.map((m) => [m.j, m.date]));
  const cards: (BoostCardData & { _j: number })[] = [];

  for (const e of saison.entries) {
    if (e.statut !== "Présent" || e.extraTime) continue;
    // La carte officielle de ce dimanche-là : une carte du jour ne descend
    // pas sous la carte du joueur.
    const base = officiellesAu(evolution.joueurs.get(e.player), e.j) ?? toStats(roster.get(e.player)?.base);
    const honors: BoostType[] = [];
    if (e.mvp) honors.push("mvp");
    if (e.impact) honors.push("impact");
    if (e.def) honors.push("def");
    for (const type of honors) {
      const stats = boostStats(base, type, e.buts, e.passes);
      cards.push({
        _j: e.j,
        player: e.player,
        type,
        ovr: ovr(stats),
        poste: roster.get(e.player)?.poste || "—",
        date: `J${e.j} · ${dateOf.get(e.j) ?? ""}`,
        stats,
      });
    }
  }

  cards.sort(
    (a, b) => a._j - b._j || TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || a.player.localeCompare(b.player)
  );
  return cards.map(({ _j, ...c }) => {
    void _j;
    return c;
  });
}

/* ------------------------------- Alertes ------------------------------- */

export function computeAlerts(saison: Saison): SaisieAlert[] {
  const alerts: SaisieAlert[] = [];
  const names = new Set(saison.roster.map((r) => r.name));
  const seen = new Map<string, number>();

  for (const e of saison.entries) {
    if (e.extraTime) continue;
    const key = `${e.j}::${e.player}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
    if (seen.get(key) === 2)
      alerts.push({ level: "error", j: e.j, player: e.player, message: "Doublon joueur / journée" });

    if (!names.has(e.player))
      alerts.push({ level: "warning", j: e.j, player: e.player, message: "Joueur absent du roster" });

    if (e.statut === "Présent" && !e.result)
      alerts.push({ level: "warning", j: e.j, player: e.player, message: "Saisie incomplète (résultat manquant)" });

    const hasStats = e.buts > 0 || e.passes > 0 || e.mvp || e.impact || e.def || e.cleanSheet;
    if (e.statut !== "Présent" && hasStats)
      alerts.push({ level: "warning", j: e.j, player: e.player, message: "Stats saisies sans présence" });
  }
  return alerts;
}

/* ------------------------------ Aggrégat ------------------------------ */

export interface DerivedSeason {
  /** Les cartes qui évoluent : jauges, points en attente, mises à jour (evolution.ts). */
  evolution: Evolution;
  players: Player[];
  journees: Journee[];
  boostCards: BoostCardData[];
  alerts: SaisieAlert[];
}

export function deriveSeason(saison: Saison, titresFaibles?: TitresFaibles): DerivedSeason {
  const evolution = evolutionDe(saison, titresFaibles);
  return {
    evolution,
    // Les classements ne lisent que les journées jouées (saisonJouee) ; les
    // journées, elles, montrent aussi la feuille posée du prochain dimanche.
    players: computeStandings(saisonJouee(saison), evolution),
    journees: computeJournees(saison),
    boostCards: computeBoostCards(saison, evolution),
    alerts: computeAlerts(saison),
  };
}
