// Les Actus le jour de la finale (Bola, 25/12/2026, vocal : « uniquement le
// classement, avec le match qui se joue au-dessus […] dès que je mets un point,
// tu mets un point. Et tu actualiseras le classement en direct »). Dimanche
// 27/12, l'onglet Actus n'est plus que ça : le match en cours, puis le Pépite d'Or
// qui bouge à chaque geste de la tablette (components/sfl/actus/jour-de-finale.tsx).
//
// Ce module, pur, en fait les chiffres :
//   · d'où ils viennent : la feuille de match tant qu'elle n'est pas scellée
//     (feuilles_direct : tenue, ou libérée en attendant l'autre admin), sinon les
//     lignes de la saison (la saisie de l'admin) ;
//   · le classement en direct = les points d'avant la J12, plus ce que chaque
//     match commencé rapporterait s'il finissait maintenant : l'équipe qui mène
//     a la victoire et son coefficient (FINALE_PEPITE), et les rend si elle est
//     rejointe. Fini, c'est le résultat enregistré qui compte, comme à la
//     révélation ;
//   · le MVP, l'Impact et la Défensive n'y entrent pas : ils tombent à la
//     révélation (revelation.ts). Dès qu'elle est passée, ce classement est le
//     classement de l'app, titres compris ;
//   · tant que la finale attend son dévoilement (finaleEnAttente), ni coefficient, ni titre, ni
//     bonus, ni extra time : la présence, la victoire, les buts et les passes D ;
//   · le match montré : celui qui se joue ; entre deux matchs, le dernier fini,
//     jusqu'à l'heure du suivant.
//
// Le reste de l'app garde sa vue figée jusqu'à la révélation : seul cet écran passe
// devant. Banc : tools/direct-finale-check.ts.

import { departagePepite, pepite, rankByMetric, type Player } from "./engine";
import { appliquerFeuille, joueursDuMatch, type Equipes, type FeuilleDirect } from "./feuille-direct";
import { FINALE } from "./finale";
import { isHidden } from "./hidden";
import { heureLisible, minutesDeLHeure } from "./moment-du-match";
import { MATCHS_DE_LA_FINALE } from "./noms-des-matchs";
import { apparierEquipes, COEF_EN_ATTENTE, entryPP, FINALE_PEPITE, finaleEnAttente, pointsPepite, rangsDeLaFinale } from "./saisie/engine";
import { estBrouillon } from "./saisie/brouillon";
import { estEnSuspens } from "./saisie/suspens";
import type { MatchEntry, Saison } from "./saisie/types";
import type { ChronoMatch, Phase } from "./chrono-match";

export interface JoueurDirect {
  nom: string;
  buts: number;
  passes: number;
  /** Ce que ce match lui rapporte, à cet instant. */
  points: number;
  extra: boolean;
}

export interface MatchDirect {
  /** Son rang dans FINALE_PEPITE.coefs et MATCHS_DE_LA_FINALE : 0 le Bronze, 2 la finale. */
  rang: number;
  nom: string;
  /** Ce que valent les buts et passes D des vainqueurs ; null tant que les coefficients attendent. */
  coef: number | null;
  equipes: Equipes;
  /** « 14 h 40 ». */
  heure: string;
  phase: "avant" | "en-cours" | "fini";
  score: [number, number];
  /** Le camp qui a la victoire en ce moment : 0 les Noirs, 1 les Blancs, null à égalité. */
  devant: 0 | 1 | null;
  /** Les Noirs, puis les Blancs, dans l'ordre de la feuille. */
  joueurs: [JoueurDirect[], JoueurDirect[]];
}

export interface PlaceDirecte {
  joueur: Player;
  rang: number;
  /** Sa place avant la J12. */
  avant: number;
  total: number;
  /** Ses points de la journée. */
  gagnes: number;
}

export interface DirectFinale {
  /** Dans l'ordre où ils se jouent. */
  matchs: MatchDirect[];
  /** Le match à montrer. */
  courant: number;
  classement: PlaceDirecte[];
  /** La journée compte : les titres sont dans les points. */
  revele: boolean;
}

const MINUIT = Date.parse(`${FINALE.date}T00:00:00+01:00`);

/** Un chrono lancé avant le jour de la finale (un essai de la tablette) ne compte pas. */
export const chronoDuJour = (c: ChronoMatch | null): ChronoMatch | null => (c?.lance_le && Date.parse(c.lance_le) < MINUIT ? null : c);

/** La journée de la finale : la J12 de sa saison. */
export function estLaFinale(saison: Pick<Saison, "numero">, j: number): boolean {
  return j === FINALE.j && (saison.numero ?? 1) === FINALE_PEPITE.saison;
}

/** L'heure de Paris, en minutes depuis minuit, le jour de la finale. */
const minutesDuJour = (maintenant: Date) => (maintenant.getTime() - MINUIT) / 60_000;

const cle = (e: Equipes) => `${e[0]}|${e[1]}`;
const compteQuelqueChose = (e: MatchEntry) => e.buts + e.passes + (e.arrets ?? 0) + (e.interceptions ?? 0) + (e.teamScoreBonus ?? 0) > 0;

export function directFinale({
  saisonLue,
  vue,
  players,
  revele,
  feuilleDe,
  phaseDe,
  maintenant,
}: {
  /** Le direct (useSeason().saisonLue) : les lignes de la J12 telles que la tablette les remplit. */
  saisonLue: Saison;
  /** La vue de la ligue (useSeason().saison), figée jusqu'à la révélation. */
  vue: Saison;
  /** Son classement public (useSeason().players). */
  players: readonly Player[];
  /** La J12 compte déjà dans `players`. */
  revele: boolean;
  feuilleDe: (e: Equipes) => FeuilleDirect | null;
  /** Où en est le chrono d'un match. */
  phaseDe: (e: Equipes) => Phase;
  maintenant: Date;
}): DirectFinale | null {
  const J = FINALE.j;
  const meta = saisonLue.journees.find((m) => m.j === J);
  if (!meta || estBrouillon(meta) || estEnSuspens(meta)) return null;
  const rangs = rangsDeLaFinale(vue);
  if (!rangs.size) return null;

  // Les feuilles ouvertes, posées sur leurs lignes : tant qu'elle n'est pas scellée, même
  // libérée, elle seule porte le score (la base refuse d'écrire ce match ailleurs). Scellée, la feuille est déjà dans la
  // saison ; pas encore relue ici (aucun résultat), elle se pose aussi.
  const paires = apparierEquipes([...rangs.keys()], meta.matchsDuJour).map((p): Equipes => [p.a, p.b]);
  let s = saisonLue;
  for (const e of paires) {
    const f = feuilleDe(e);
    if (!f) continue;
    const ouverte = !f.fin;
    const attendue = !!f.fin && !saisonLue.entries.some((x) => x.j === J && x.team === e[0] && x.result);
    if (ouverte || attendue) s = appliquerFeuille(s, J, e, f.compteurs);
  }
  const lignesDe = (equipe: string) =>
    s.entries.filter((x) => x.j === J && x.team === equipe && !x.vitrine && (x.statut === "Présent" || x.extraTime));

  const minutes = minutesDuJour(maintenant);
  const attend = finaleEnAttente(FINALE_PEPITE.saison, J, maintenant.getTime());
  const lus = paires
    .map((equipes) => {
      const rang = rangs.get(equipes[0]) ?? 0;
      const heure = meta.matchsDuJour?.find((m) => cle(m.equipes) === cle(equipes))?.heure || MATCHS_DE_LA_FINALE[rang].heure;
      const camps = [lignesDe(equipes[0]), lignesDe(equipes[1])] as const;
      const f = feuilleDe(equipes);
      const phase = phaseDe(equipes);
      const resultat = saisonLue.entries.some((x) => x.j === J && x.team === equipes[0] && !x.extraTime && x.result);
      const ouverte = !!f && !f.fin;
      const fini = !!f?.fin || (!ouverte && (resultat || phase === "fin"));
      return {
        rang,
        equipes,
        heure: heureLisible(heure),
        debut: minutesDeLHeure(heure) ?? 0,
        camps,
        commence: fini || phase !== "avant" || camps.some((c) => c.some(compteQuelqueChose)),
        fini,
        score: camps.map((c) => c.reduce((n, x) => n + x.buts + (x.teamScoreBonus ?? 0), 0)) as [number, number],
      };
    })
    .sort((a, b) => a.debut - b.debut || a.rang - b.rang);
  if (!lus.length) return null;

  // Un seul terrain : un match commencé finit celui d'avant.
  const phases = lus.map((m, i): MatchDirect["phase"] => (!m.commence ? "avant" : m.fini || lus.slice(i + 1).some((x) => x.commence) ? "fini" : "en-cours"));
  let courant = 0;
  lus.forEach((m, i) => {
    if (i && (m.commence || (minutes >= m.debut && phases[courant] !== "en-cours"))) courant = i;
  });

  // Les points de la journée, et ceux de chaque match (un renfort en joue deux) : après la
  // révélation, ceux de l'app ; avant, ceux du score.
  const points = new Map<string, number>();
  // Les points des votes de la saison, que la J12 porte : au total, pas aux points du jour.
  const desVotes = new Map<string, number>();
  const parMatch = new Map<string, number>();
  const joue = new Map<string, MatchEntry>();
  const ajouter = (nom: string, pp: number, rang?: number) => {
    points.set(nom, (points.get(nom) ?? 0) + pp);
    if (rang !== undefined) parMatch.set(`${rang}|${nom}`, pp);
  };
  if (revele) {
    const pp = pointsPepite(vue);
    for (const x of vue.entries) {
      if (x.j !== J) continue;
      ajouter(x.player, pp(x), x.team ? rangs.get(x.team) : undefined);
      if (x.bonusVotes) desVotes.set(x.player, pp(x));
      if (x.statut === "Présent" && !x.extraTime) joue.set(x.player, x);
    }
  } else if (lus.some((m) => m.commence)) {
    const auxMatchs = new Set(lus.flatMap((m) => m.camps.flat()));
    lus.forEach((m) => {
      if (!m.commence) return;
      const [n, b] = m.score;
      m.camps.forEach((camp, c) => {
        const ecart = c ? b - n : n - b;
        const result = ecart > 0 ? "Victoire" : ecart < 0 ? "Défaite" : "Nul";
        for (const x of camp) {
          const e: MatchEntry = { ...x, result: x.extraTime ? x.result : (m.fini && x.result) || result, mvp: false, impact: false, def: false };
          ajouter(x.player, entryPP(e, attend ? COEF_EN_ATTENTE : FINALE_PEPITE.coefs[m.rang]), m.rang);
          if (!x.extraTime) joue.set(x.player, e);
        }
      });
    });
    // Ceux qui ne sont d'aucun match : une absence injustifiée, un remplaçant venu sans jouer.
    for (const x of s.entries) {
      if (x.j !== J || auxMatchs.has(x)) continue;
      const e: MatchEntry = { ...x, mvp: false, impact: false, def: false };
      ajouter(x.player, entryPP(e, attend ? COEF_EN_ATTENTE : 1));
      if (x.statut === "Présent" && !x.extraTime) joue.set(x.player, e);
    }
  }

  // `signe` : la J12 s'ajoute au classement figé ; révélée, elle s'en retire pour la place d'avant.
  const avec = (p: Player, signe: 1 | -1): Player => {
    const e = joue.get(p.name);
    return {
      ...p,
      pp: p.pp + signe * (points.get(p.name) ?? 0),
      matchs: p.matchs + (e ? signe : 0),
      buts: p.buts + (e ? signe * e.buts : 0),
      passes: p.passes + (e ? signe * e.passes : 0),
    };
  };
  const convoques = new Set(lus.flatMap((m) => m.camps.flat().map((x) => x.player)));
  const publics = players.filter((p) => !isHidden(p.name) && (p.matchs > 0 || convoques.has(p.name)));
  const avant = new Map(rankByMetric(revele ? publics.map((p) => avec(p, -1)) : publics, pepite).map((p) => [p.name, p.rank]));
  const classement = rankByMetric(revele ? publics : publics.map((p) => avec(p, 1)), pepite)
    // Deux ex æquo ne s'échangent pas leur place à l'écran : l'ordre d'avant, puis le nom.
    .sort((a, b) => b.pp - a.pp || departagePepite(a, b) || avant.get(a.name)! - avant.get(b.name)! || a.name.localeCompare(b.name))
    .map((p) => ({ joueur: p, rang: p.rank, avant: avant.get(p.name)!, total: p.pp, gagnes: (points.get(p.name) ?? 0) - (desVotes.get(p.name) ?? 0) }));

  const matchs = lus.map((m, i): MatchDirect => {
    const ordre = joueursDuMatch(s, J, m.equipes);
    const camp = (c: 0 | 1) =>
      (c ? ordre.blancs : ordre.noirs).flatMap((nom): JoueurDirect[] => {
        const x = m.camps[c].find((y) => y.player === nom);
        return x ? [{ nom, buts: x.buts, passes: x.passes, points: parMatch.get(`${m.rang}|${nom}`) ?? 0, extra: !!x.extraTime }] : [];
      });
    const gagne = (c: 0 | 1) => m.camps[c].some((x) => !x.extraTime && x.result === "Victoire");
    const auScore = m.score[0] === m.score[1] ? null : m.score[0] > m.score[1] ? 0 : 1;
    return {
      rang: m.rang,
      nom: MATCHS_DE_LA_FINALE[m.rang].nom,
      coef: attend ? null : FINALE_PEPITE.coefs[m.rang],
      equipes: m.equipes,
      heure: m.heure,
      phase: phases[i],
      score: m.score,
      devant: !m.commence ? null : m.fini && m.camps[0].some((x) => !x.extraTime && x.result) ? (gagne(0) ? 0 : gagne(1) ? 1 : null) : auScore,
      joueurs: [camp(0), camp(1)],
    };
  });
  return { matchs, courant, classement, revele };
}
