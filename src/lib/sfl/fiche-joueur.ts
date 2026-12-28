// La fiche d'un joueur, en bref : ce qu'on voit en touchant sa carte sur la
// feuille de match. Une phrase qui le résume, ses trois points forts (chacun
// avec son chiffre et son rang dans la ligue) et ses faits marquants, datés
// par journée. Tout se calcule sur la saison en cours, rien n'est stocké.
//
// Les badges de la fiche viennent d'ailleurs (trophees.ts, fin-de-saison.ts) :
// ce sont ceux de Ma carte.
//
// Ma carte y lit aussi ses dimanches (dimanchesDe) : chaque dimanche de la
// saison où il a joué ou pris des points sans jouer (un bonus d'extra time,
// une absence injustifiée), ce qu'il y a fait et ce qu'il lui a rapporté.
// Mis bout à bout, ses dimanches font son total au Pépite d'Or.

import { departageDe, pepite, type Player } from "./engine";
import { ordinal } from "./fin-de-saison";
import { ORDRE_TITRES } from "./puces-titres";
import { pointsPepite } from "./saisie/engine";
import { classables, rangDans } from "./rangs";
import { journeeJouee } from "./saisie/mutations";
import type { MatchEntry, PlayerStatutSaisie, Saison } from "./saisie/types";

export interface PointFort {
  /** « 14 », « 9/9 ». */
  chiffre: string;
  /** « buts ». */
  quoi: string;
  /** « 1er buteur ». */
  rang: string;
  /** Le classement qui le dit (un id de rankings.ts) : Ma saison y mène. */
  classement: string;
  /** Sa place dans ce classement ; null pour la présence, qui se dit en part des dimanches. */
  place: number | null;
  /** Le rang sans sa place : « buteur » (« 1er buteur »), ou le rang entier pour la présence. */
  titre: string;
}

export interface FaitMarquant {
  /** « J6 ». */
  quand: string;
  /** « Triplé et 1 passe ». */
  quoi: string;
}

export interface FicheJoueur {
  synthese: string;
  forts: PointFort[];
  faits: FaitMarquant[];
}

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/**
 * Le rang d'un joueur dans la ligue, null s'il est à zéro : la règle des
 * classements (rangs.ts) — les joueurs masqués ne comptent pas, sauf lui —,
 * et le nombre de joueurs qui le partagent (lui compris).
 */
function rangDe(players: Player[], moi: Player, valeur: (p: Player) => number): { rang: number; egaux: number } | null {
  const liste = players.some((p) => p.name === moi.name) ? players : [...players, moi];
  const r = rangDans(liste, moi.name, valeur, false);
  if (!r) return null;
  // Au Pépite d'Or, le départage (moins de matchs, puis buts + passes) sépare les égaux de points.
  const departage = departageDe(valeur);
  const egal = (p: Player) => valeur(p) === r.valeur && (!departage || departage(p, moi) === 0);
  return { rang: r.rang, egaux: classables(liste, moi.name).filter(egal).length };
}

interface Mesure {
  id: "buts" | "passes" | "mvp" | "impact" | "def" | "pp";
  valeur: (p: Player) => number;
  quoi: (n: number) => string;
  /** « buteur » : le rang, après la place (« 1er buteur »). */
  titre: string;
  /** « Le buteur de la ligue. » au 1er rang ; « Sur le podium des buteurs. » ensuite. */
  premier: string;
  podium: string;
}

const MESURES: Mesure[] = [
  { id: "buts", valeur: (p) => p.buts, quoi: (n) => (n > 1 ? "buts" : "but"), titre: "buteur", premier: "Le buteur de la ligue.", podium: "Sur le podium des buteurs." },
  { id: "passes", valeur: (p) => p.passes, quoi: (n) => (n > 1 ? "passes" : "passe"), titre: "passeur", premier: "Le passeur de la ligue.", podium: "Sur le podium des passeurs." },
  { id: "mvp", valeur: (p) => p.mvp, quoi: () => "MVP", titre: "en MVP", premier: "Le MVP de la ligue.", podium: "Sur le podium des MVP." },
  // Le Joueur Impact de son équipe, élu à chaque match (Ilyes, 03/11 : « pour
  // les Impact dans les points forts de la fiche joueur, tu peux les ajouter »).
  // Entre le MVP et Le Mur, l'ordre des puces : à rang égal, il passe devant Le Mur.
  { id: "impact", valeur: (p) => p.impact, quoi: () => "fois Impact", titre: "en Impact", premier: "Le Joueur Impact de la ligue.", podium: "Sur le podium des Joueurs Impact." },
  { id: "def", valeur: (p) => p.def, quoi: () => "fois le Mur", titre: "défenseur", premier: "Le mur de la ligue.", podium: "Sur le podium des défenseurs." },
  { id: "pp", valeur: pepite, quoi: () => "pts Pépite", titre: "au Pépite d'Or", premier: "En tête du Pépite d'Or.", podium: "Sur le podium du Pépite d'Or." },
];

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Ses buts et ses passes d'un dimanche, en mots : « doublé et 1 passe », null s'il n'y en a pas. */
export function actionsDuJour(buts: number, passes: number): string | null {
  const b = buts >= 4 ? `${buts} buts` : buts === 3 ? "triplé" : buts === 2 ? "doublé" : buts === 1 ? "1 but" : null;
  const actions = [b, passes ? pluriel(passes, "passe", "passes") : null].filter(Boolean) as string[];
  return actions.length ? actions.join(" et ") : null;
}

/**
 * Ce que le joueur a fait un dimanche, en une ligne, et ce que ça pèse. Tous
 * ses titres du jour, dans l'ordre des puces (un même joueur peut être MVP,
 * Impact et Mur le même jour) : « MVP du match, Impact et Le Mur de son
 * équipe, doublé et 4 passes ». Chacun compte : 4 pour le MVP, 3 par titre
 * d'équipe.
 */
function faitDuJour(e: MatchEntry): { quoi: string; poids: number } | null {
  const parts: string[] = [];
  const titres = ORDRE_TITRES.filter((t) => e[t]);
  let poids = titres.reduce((n, t) => n + (t === "mvp" ? 4 : 3), 0);
  const enMots = titresEnMots(titres, "son");
  if (enMots) parts.push(enMots);
  if (e.buts >= 2) poids += e.buts >= 3 ? 5 : 3;
  if (e.passes >= 2) poids += 2;
  const texte = actionsDuJour(e.buts, e.passes);
  if (texte) parts.push(parts.length ? texte : majuscule(texte));
  if (!poids && e.result === "Victoire" && e.cleanSheet) {
    parts.push("Victoire sans encaisser");
    poids += 2;
  }
  if (!poids) return null;
  return { quoi: parts.join(", "), poids };
}

/** La fiche d'un joueur dans la saison en cours. */
export function ficheJoueur(saison: Saison, moi: Player, players: Player[]): FicheJoueur {
  const jouees = [...new Set(saison.entries.map((e) => e.j))].filter((j) => journeeJouee(saison, j)).sort((a, b) => a - b);
  const lignes = saison.entries.filter((e) => e.player === moi.name && !e.extraTime && e.statut === "Présent" && jouees.includes(e.j));
  const presentes = new Set(lignes.map((e) => e.j));
  const n = jouees.length;
  const p = presentes.size;

  if (!p) return { synthese: "Pas encore de match cette saison.", forts: [], faits: [] };

  // Les points forts : ses meilleurs rangs ; la présence compte quand elle est entière.
  // Une place partagée vaut la dernière du groupe (rang + ex æquo − 1) : un
  // seul titre Impact, que 17 joueurs ont aussi, fait d'eux des « 2e en
  // Impact », mais ne passe pas devant un vrai 3e buteur.
  const candidats: { score: number; fort: PointFort; mesure?: Mesure; rang?: number; egaux?: number }[] = [];
  for (const m of MESURES) {
    const r = rangDe(players, moi, m.valeur);
    if (r == null) continue;
    const v = m.valeur(moi);
    candidats.push({
      score: r.rang + r.egaux - 1,
      mesure: m,
      rang: r.rang,
      egaux: r.egaux,
      fort: { chiffre: String(v), quoi: m.quoi(v), rang: `${ordinal(r.rang)} ${m.titre}`, classement: m.id, place: r.rang, titre: m.titre },
    });
  }
  const toujours = p === n && n >= 3;
  const presence = toujours ? "toujours là" : `${Math.round((p / n) * 100)} % présent`;
  candidats.push({
    score: toujours ? 2.5 : 10 + (1 - p / n) * 10,
    fort: { chiffre: `${p}/${n}`, quoi: n > 1 ? "dimanches" : "dimanche", rang: presence, classement: "presences", place: null, titre: presence },
  });
  // À place égale, le meilleur rang affiché (« 1er » devant « 2e »), puis l'ordre des puces.
  candidats.sort((a, b) => a.score - b.score || (a.rang ?? a.score) - (b.rang ?? b.score));
  const forts = candidats.slice(0, 3).map((c) => c.fort);

  // La synthèse : son meilleur rang, puis ce qu'il fait d'un dimanche à l'autre.
  // « Le buteur de la ligue. » : seul en tête ; « Sur le podium » : dans les
  // trois premiers, à trois au plus (deux 3es buteurs y sont tous deux ; dix-sept
  // « 2es en Impact » pour un seul titre, non).
  const meilleur = candidats.find((c) => c.mesure && c.rang! <= 3 && c.egaux! <= 3);
  const debut = meilleur ? (meilleur.rang === 1 && meilleur.egaux === 1 ? meilleur.mesure!.premier : meilleur.mesure!.podium) : null;
  const rythme: string[] = [];
  const parMatch = (x: number) => x / p;
  if (parMatch(moi.buts) > 1) rythme.push("plus d'un but par match");
  else if (parMatch(moi.buts) === 1) rythme.push("un but par match");
  else if (parMatch(moi.buts) >= 0.5) rythme.push("un but tous les deux matchs");
  if (parMatch(moi.passes) >= 1) rythme.push("une passe décisive par match");
  else if (!rythme.length && parMatch(moi.passes) >= 0.5) rythme.push("une passe décisive tous les deux matchs");
  if (toujours) rythme.push("jamais absent un dimanche");
  const [r1, r2] = rythme;
  // « un but par match » et « une passe décisive par match » : une seule fois « par match ».
  const deux = r2 && r1.endsWith(" par match") && r2.endsWith(" par match") ? `${r1.slice(0, -10)} et ${r2}` : r2 ? `${r1}, et ${r2}` : r1;
  let suite = deux ?? `${pluriel(p, "dimanche joué", "dimanches joués")} cette saison`;
  suite = suite.charAt(0).toUpperCase() + suite.slice(1) + ".";
  const synthese = debut ? `${debut} ${suite}` : suite;

  // Les faits marquants : ses plus grands dimanches, puis sa série en cours.
  const faits: { j: number; quoi: string; poids: number }[] = [];
  for (const e of lignes) {
    const f = faitDuJour(e);
    if (f) faits.push({ j: e.j, ...f });
  }
  let serie = 0;
  for (let i = jouees.length - 1; i >= 0 && presentes.has(jouees[i]); i--) serie++;
  if (serie >= 3) faits.push({ j: jouees[jouees.length - 1], quoi: `${serie}e dimanche d'affilée`, poids: 2.5 });
  const retenus = faits
    .sort((a, b) => b.poids - a.poids || b.j - a.j)
    .slice(0, 3)
    .sort((a, b) => a.j - b.j)
    .map((f) => ({ quand: `J${f.j}`, quoi: f.quoi }));

  return { synthese, forts, faits: retenus };
}

/* ------------------------------ Ses dimanches ------------------------------ */
//
// Un dimanche peut compter plusieurs matchs (une ligne par match sur la
// feuille) : ses buts, ses passes et ses titres s'additionnent, ses résultats
// se suivent. Les points du jour comptent aussi le bonus d'extra time. Un
// dimanche sans match n'est là que s'il a changé ses points.

export type Resultat = "V" | "N" | "D";
export type TitreDuJour = "mvp" | "def" | "impact";

export interface Dimanche {
  j: number;
  /** « 19 oct. ». */
  date: string;
  /** null s'il a joué ; sinon ce qui lui a valu ses points sans jouer : « Bonus extra time », « Bonus des votes », « Absence injustifiée »… */
  horsMatch: string | null;
  /** Ses matchs du jour, dans l'ordre de la feuille (ceux dont le résultat est saisi). */
  resultats: Resultat[];
  buts: number;
  passes: number;
  /** Ses titres du jour, dans l'ordre des puces : MVP, Impact, Le Mur. */
  titres: TitreDuJour[];
  /** Ses points Pépite du jour, bonus compris (en moins pour une absence injustifiée). */
  points: number;
}

const LETTRE: Record<NonNullable<MatchEntry["result"]>, Resultat> = { Victoire: "V", Nul: "N", Défaite: "D" };

const HORS_MATCH: Record<Exclude<PlayerStatutSaisie, "Présent">, string> = {
  "Absent justifié": "Absence justifiée",
  "Absence injustifiée": "Absence injustifiée",
  Blessure: "Blessé",
  Suspendu: "Suspendu",
};

/** Ses dimanches de la saison en cours, le plus récent d'abord. */
export function dimanchesDe(saison: Saison, nom: string): Dimanche[] {
  const dates = new Map(saison.journees.map((m) => [m.j, m.date]));
  const parJour = new Map<number, MatchEntry[]>();
  for (const e of saison.entries) {
    if (e.player === nom) parJour.set(e.j, [...(parJour.get(e.j) ?? []), e]);
  }
  const out: Dimanche[] = [];
  const pp = pointsPepite(saison);
  for (const [j, lignes] of parJour) {
    const matchs = lignes.filter((e) => !e.extraTime && e.statut === "Présent");
    // Les points du moteur, extra time compris (son +1 quand il marque ou passe).
    const points = lignes.reduce((n, e) => n + pp(e), 0);
    if ((!matchs.length && !points) || !journeeJouee(saison, j)) continue;
    const absence = lignes.find((e) => !e.extraTime && e.statut !== "Présent");
    out.push({
      j,
      date: dates.get(j) ?? "",
      horsMatch: matchs.length ? null : absence ? HORS_MATCH[absence.statut as keyof typeof HORS_MATCH] : lignes.every((e) => e.bonusVotes) ? "Bonus des votes" : "Bonus extra time",
      resultats: matchs.flatMap((e) => (e.result ? [LETTRE[e.result]] : [])),
      buts: matchs.reduce((n, e) => n + e.buts, 0),
      passes: matchs.reduce((n, e) => n + e.passes, 0),
      titres: ORDRE_TITRES.filter((t) => matchs.some((e) => e[t])),
      points,
    });
  }
  return out.sort((a, b) => b.j - a.j);
}

const NOM_RESULTAT: Record<Resultat, [string, string]> = {
  V: ["victoire", "victoires"],
  N: ["nul", "nuls"],
  D: ["défaite", "défaites"],
};

/**
 * Ses titres du jour, comme on les dit : MVP, Impact, Le Mur. « Le Mur » ne se
 * coupe jamais en fin de ligne (espace insécable) : la bulle de Bola Agent,
 * la fiche, Ma saison et les notifications le gardent d'un bloc.
 */
export const NOM_TITRE: Record<TitreDuJour, string> = { mvp: "MVP", impact: "Impact", def: "Le\u00a0Mur" };

const listeEt = (mots: string[]) => (mots.length > 1 ? `${mots.slice(0, -1).join(", ")} et ${mots[mots.length - 1]}` : mots[0] ?? "");

/**
 * Ses titres d'un dimanche en mots, dans l'ordre des puces : le MVP est celui
 * du match, l'Impact et le Mur ceux de son équipe (Ilyes, 02/11/2026).
 * « MVP du match et Le Mur de son équipe », « MVP du match, Impact et Le Mur
 * de son équipe » ; null sans titre. `qui` : « son » sur la fiche d'un
 * joueur, « ton » sur sa propre saison.
 */
export function titresEnMots(titres: readonly TitreDuJour[], qui: "son" | "ton"): string | null {
  const ordre = ORDRE_TITRES.filter((t) => titres.includes(t));
  const dEquipe = ordre.filter((t) => t !== "mvp").map((t) => NOM_TITRE[t]);
  const equipe = dEquipe.length ? `${listeEt(dEquipe)} de ${qui} équipe` : null;
  if (!ordre.includes("mvp")) return equipe;
  if (!equipe) return "MVP du match";
  // Un seul titre d'équipe : « et » ; deux : la virgule, leur « et » suit.
  return `MVP du match${dEquipe.length > 1 ? "," : " et"} ${equipe}`;
}

/** Le résultat du jour : « victoire », ou « 2 victoires et 1 défaite » sur plusieurs matchs ; null sans résultat saisi. */
export function resultatDuJour(d: Dimanche): string | null {
  if (!d.resultats.length) return null;
  if (d.resultats.length === 1) return NOM_RESULTAT[d.resultats[0]][0];
  return listeEt(
    (["V", "N", "D"] as const).flatMap((r) => {
      const n = d.resultats.filter((x) => x === r).length;
      return n ? [pluriel(n, ...NOM_RESULTAT[r])] : [];
    })
  );
}

/**
 * Son dimanche en une phrase, sur sa propre saison : « Défaite, doublé et 3
 * passes. Impact et Le Mur de ton équipe. »
 */
export function phraseDuJour(d: Dimanche): string {
  if (d.horsMatch) return `${d.horsMatch}.`;
  const faits = [resultatDuJour(d), actionsDuJour(d.buts, d.passes)].filter(Boolean).join(", ");
  const titres = titresEnMots(d.titres, "ton");
  return [faits ? `${majuscule(faits)}.` : "", titres ? `${titres}.` : ""].filter(Boolean).join(" ") || "Présent.";
}
