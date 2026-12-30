// La feuille d'un 11 contre 11 (Bola, 30/12/2026 : « un 11 contre 11 avec des
// remplaçants, un arbitre, des gardiens et deux coachs […] sur un grand
// terrain »). Les joueurs disent seulement « Je viens » ; l'admin compose
// (« dans l'espace admin […] permets-moi de faire un 11 contre 11 »,
// components/sfl/admin/journee/composer-onze.tsx).
//
// Une feuille, c'est un nom par place : « N9 » le neuf des Noirs, « B1 » le
// gardien des Blancs, 12 et la suite les remplaçants, « NC » et « BC » les
// coachs, « A » l'arbitre. Personne n'y est deux fois.

import type { Camp } from "@/lib/sfl/maillots";

export type Places = Record<string, string>;

export const ARBITRE = "A";
const LETTRE: Record<Camp, string> = { Noirs: "N", Blancs: "B" };
const CAMPS: Camp[] = ["Noirs", "Blancs"];
export const cleDe = (camp: Camp, place: number | "C") => `${LETTRE[camp]}${place}`;
const FORME = /^(A|[NB](C|[1-9]\d?))$/;

/** Le banc montré par équipe ; il s'allonge s'il en vient plus. */
export const BANC = 5;

/** Les dix du champ, du premier au dernier pris : l'axe d'abord, les côtés ensuite. */
const CHAMP = [9, 10, 8, 6, 11, 7, 5, 4, 3, 2];
/** Les numéros d'un poste de l'effectif (« MC/AT » : ceux du premier, puis ceux du second). */
const NUMEROS: Record<string, number[]> = {
  DC: [4, 5], DD: [2], DG: [3], DÉF: [4, 5, 2, 3], MDC: [6], MC: [8, 10, 6], MIL: [8, 10, 6], MD: [7], AD: [7], AG: [11], AT: [9], ATT: [9], BU: [9],
};

/** Ce que la base rend, sans rien qui ne soit une place et un nom. */
export function lirePlaces(brut: unknown): Places {
  if (!brut || typeof brut !== "object") return {};
  return Object.fromEntries(Object.entries(brut).filter((x): x is [string, string] => FORME.test(x[0]) && typeof x[1] === "string" && !!x[1]));
}

export const memesPlaces = (a: Places, b: Places) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([cle, nom]) => b[cle] === nom);

export const placeDe = (places: Places, nom: string) => Object.keys(places).find((cle) => places[cle] === nom) ?? null;

/** « Noirs · 9 », « Blancs · Coach », « Arbitre ». */
export function direPlace(cle: string): string {
  if (cle === ARBITRE) return "Arbitre";
  const reste = cle.slice(1);
  const role = reste === "C" ? "Coach" : reste === "1" ? "Gardien" : Number(reste) > 11 ? "Remplaçant" : reste;
  return `${cle[0] === "N" ? "Noirs" : "Blancs"} · ${role}`;
}

export function retirer(places: Places, nom: string): Places {
  return Object.fromEntries(Object.entries(places).filter(([, n]) => n !== nom));
}

/** Ce joueur à cette place. Si elle est prise, l'autre prend la sienne ; s'il n'en avait pas, l'autre sort. */
export function poser(places: Places, nom: string, cle: string): Places {
  const avant = placeDe(places, nom);
  if (avant === cle) return places;
  const suite = retirer(places, nom);
  const autre = suite[cle];
  suite[cle] = nom;
  if (autre && avant) suite[avant] = autre;
  return suite;
}

/** Un geste de l'admin : la feuille qu'il avait sous les yeux, et celle qu'il a voulue. */
export interface Geste {
  avant: Places;
  apres: Places;
}

/**
 * Le même geste, sur une feuille qui a pu bouger entre-temps (un autre admin,
 * une relecture en retard) : seules ses places changent, et personne n'est
 * délogé sans avoir été vu. Refait deux fois, il ne change rien de plus.
 */
export function rejouer(places: Places, { avant, apres }: Geste): Places {
  const restent = new Set(Object.values(apres));
  let suite = Object.fromEntries(Object.entries(places).filter(([cle, nom]) => avant[cle] !== nom || restent.has(nom) || apres[cle] === nom));
  for (const [cle, nom] of Object.entries(apres)) {
    const la = suite[cle];
    if (avant[cle] !== nom && (!la || la === nom || la === avant[cle])) suite = poser(suite, nom, cle);
  }
  return suite;
}

const numeros = (places: Places, camp: Camp) =>
  Object.keys(places).filter((cle) => cle[0] === LETTRE[camp] && cle[1] !== "C").map((cle) => Number(cle.slice(1)));

/** Le banc d'une équipe, à l'écran : cinq places, plus s'il le faut ; `libre` en garde toujours une. */
export function tailleDuBanc(places: Places, camp: Camp, libre = false): number {
  const banc = numeros(places, camp).filter((n) => n > 11);
  return Math.max(BANC, ...banc.map((n) => n - 11), libre ? banc.length + 1 : 0);
}

/** Celui qu'on place tout seul : sa note équilibre les équipes, son poste choisit son numéro. */
export interface AVenirSurLaFeuille {
  nom: string;
  note?: number;
  poste?: string | null;
}

const estGardien = (j: AVenirSurLaFeuille) => /^G\b/.test(j.poste ?? "");

/**
 * La compo automatique : ceux qui n'ont pas de place en prennent une, sans
 * déplacer personne. Un gardien par but quand il y en a ; puis les meilleures
 * notes d'abord, chacun dans l'équipe la moins nombreuse, à égalité la moins
 * forte. Sans gardien, le but se remplit en dernier ; après onze, le banc.
 */
export function completer(places: Places, venus: AVenirSurLaFeuille[]): Places {
  const suite = { ...places };
  const note = new Map(venus.map((j) => [j.nom, j.note ?? 0]));
  const force = (camp: Camp) => numeros(suite, camp).reduce((s, n) => s + (note.get(suite[cleDe(camp, n)]) ?? 0), 0);
  const assis = new Set(Object.values(places));
  const reste = venus.filter((j) => !assis.has(j.nom)).sort((a, b) => Number(estGardien(b)) - Number(estGardien(a)) || (b.note ?? 0) - (a.note ?? 0));
  for (const j of reste) {
    const parBesoin = [...CAMPS].sort((a, b) => numeros(suite, a).length - numeros(suite, b).length || force(a) - force(b));
    const but = estGardien(j) ? parBesoin.find((camp) => !suite[cleDe(camp, 1)]) : undefined;
    const camp = but ?? parBesoin[0];
    const souhaits = [...(but ? [1] : []), ...(j.poste ?? "").split("/").flatMap((p) => NUMEROS[p] ?? []), ...CHAMP, 1];
    let numero = souhaits.find((n) => !suite[cleDe(camp, n)]) ?? 12;
    while (suite[cleDe(camp, numero)]) numero += 1;
    suite[cleDe(camp, numero)] = j.nom;
  }
  return suite;
}

/** L'équipe en photo sur la carte : moi devant si j'en suis, puis l'axe, les côtés, le gardien. */
export function photoDuOnze(places: Places, camp: Camp, moi: string, detoure: (nom: string) => boolean): string[] {
  const noms = [...CHAMP, 1].flatMap((n) => places[cleDe(camp, n)] ?? []).filter(detoure);
  return noms.includes(moi) ? [moi, ...noms.filter((n) => n !== moi)] : noms;
}
