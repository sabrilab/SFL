// Les liens entre les joueurs d'un onze (Bola, 31/12/2026 : « des liens entre
// les joueurs en fonction du nombre de matchs qu'ils ont joué ensemble ou […]
// l'un contre l'autre. Même carrément des buts et passes D. […] une note de
// lien […] un peu comme dans FUT, rouge, orange ou vert »).
//
// Tout vient des feuilles de match, saisons closes comprises. Un match dans la
// même équipe pèse le plus, un match l'un contre l'autre un peu, et les
// passes D de l'un qui ont pu faire marquer l'autre s'y ajoutent.
//
// « Qui ont pu » : la feuille compte les buts et les passes D de chacun, pas
// qui passe à qui. La part des passes de A qui revient à B est donc celle de B
// dans les buts des coéquipiers de A ce jour-là ; elle nourrit la note et ne
// s'affiche jamais comme un chiffre vrai (l'écran montre les buts et passes D
// de chacun, qui le sont).

import { placesDe, type Formation } from "@/lib/sfl/formations";
import { isPlaceExtraTime } from "@/lib/sfl/hidden";
import type { Camp } from "@/lib/sfl/maillots";
import { cleDe, formationDe, type Places } from "@/lib/sfl/onze";
import { computeJournees } from "@/lib/sfl/saisie/engine";
import { saisonDepuisArchive } from "@/lib/sfl/saisie/mutations";
import type { Saison } from "@/lib/sfl/saisie/types";

export interface Lien {
  /** Les matchs dans la même équipe. */
  ensemble: number;
  /** Les matchs l'un contre l'autre. */
  contre: number;
  /** Les buts et passes D de l'un, puis de l'autre, dans les matchs joués ensemble. */
  buts: readonly [number, number];
  /** De 0 à 99. */
  note: number;
}
export type Ton = "vert" | "orange" | "rouge";
/** Le lien de deux joueurs. */
export type Lire = (a: string, b: string) => Lien;

const AUCUN: Lien = { ensemble: 0, contre: 0, buts: [0, 0], note: 0 };
/** Ce que pèsent un match ensemble, un match face à face, une passe de l'un pour l'autre. */
const POIDS = { ensemble: 1, contre: 0.35, passe: 0.45 };
/** Plus il est grand, plus la note monte lentement : trois matchs et quelques passes font un lien vert. */
const ELAN = 4;
const VERT = 60;
const ORANGE = 30;

export const tonDe = (note: number): Ton => (note >= VERT ? "vert" : note >= ORANGE ? "orange" : "rouge");

const paire = (a: string, b: string) => (a < b ? `${a}\n${b}` : `${b}\n${a}`);

/** Tous les liens de la ligue, lus une fois. */
export function liensDe(saison: Saison): Lire {
  /** `buts` : ceux du premier des deux par ordre de nom, puis de l'autre. */
  const lus = new Map<string, { ensemble: number; contre: number; buts: [number, number]; passes: number }>();
  const entre = (a: string, b: string) => {
    const cle = paire(a, b);
    let l = lus.get(cle);
    if (!l) lus.set(cle, (l = { ensemble: 0, contre: 0, buts: [0, 0], passes: 0 }));
    return l;
  };
  for (const s of [...(saison.archives ?? []).map(saisonDepuisArchive), saison]) {
    // Les matchs joués, par de vrais joueurs : ni une place d'Xtratime sans nom, ni une feuille sans résultat.
    const entries = s.entries.filter((e) => e.result && e.statut === "Présent" && !isPlaceExtraTime(e.player));
    for (const { matches = [] } of computeJournees({ ...s, entries })) {
      for (const { teamA, teamB } of matches) {
        for (const { players } of [teamA, teamB]) {
          const total = players.reduce((n, p) => n + p.buts, 0);
          /** Ce que A a pu donner à B. */
          const part = (a: (typeof players)[number], b: (typeof players)[number]) => (total > a.buts ? (a.passes * b.buts) / (total - a.buts) : 0);
          players.forEach((a, i) => {
            for (const b of players.slice(i + 1)) {
              const l = entre(a.name, b.name);
              l.ensemble += 1;
              const [un, deux] = a.name < b.name ? [a, b] : [b, a];
              l.buts[0] += un.buts + un.passes;
              l.buts[1] += deux.buts + deux.passes;
              l.passes += part(a, b) + part(b, a);
            }
          });
        }
        for (const a of teamA.players) for (const b of teamB.players) entre(a.name, b.name).contre += 1;
      }
    }
  }
  return (a, b) => {
    const l = lus.get(paire(a, b));
    if (!l) return AUCUN;
    const poids = l.ensemble * POIDS.ensemble + l.contre * POIDS.contre + l.passes * POIDS.passe;
    return { ensemble: l.ensemble, contre: l.contre, buts: a < b ? l.buts : [l.buts[1], l.buts[0]], note: Math.round(99 * (1 - Math.exp(-poids / ELAN))) };
  };
}

/** Le terrain, plus haut que large. */
const LONG = 1.45;

interface Point {
  numero: number;
  x: number;
  y: number;
}
const ecart = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
/** `c` est-il entre `a` et `b` : les voit-il sous un angle plus grand que celui-ci ? */
const entre = (a: Point, b: Point, c: Point, degres: number) => ecart(a, c) + ecart(b, c) - ecart(a, b) <= 2 * Math.cos((degres * Math.PI) / 180) * Math.sqrt(ecart(a, c) * ecart(b, c)) + 1e-9;
const cote = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const seCroisent = ([a, b]: [Point, Point], [c, d]: [Point, Point]) => new Set([a, b, c, d]).size === 4 && cote(a, b, c) * cote(a, b, d) < 0 && cote(c, d, a) * cote(c, d, b) < 0;

/**
 * Qui est relié à qui dans une formation : deux places sans personne entre
 * elles. Chaque formation a ainsi ses liens, sans liste à tenir. Un joueur un
 * peu à côté ne sépare pas un latéral de son ailier, tant que leur trait n'en
 * croise aucun autre.
 */
export function voisinsDe(f: Formation): [number, number][] {
  const points = placesDe(f).map(({ numero, u, v }): Point => ({ numero, x: u, y: v * LONG }));
  const paires = points.flatMap((a, i) => points.slice(i + 1).map((b): [Point, Point] => [a, b]));
  const libres = (degres: number) => paires.filter(([a, b]) => points.every((c) => c === a || c === b || !entre(a, b, c, degres)));
  const surs = libres(90);
  const larges = libres(105);
  return larges.filter((t) => surs.includes(t) || !larges.some((autre) => seCroisent(t, autre))).map(([a, b]) => [a.numero, b.numero]);
}

/** Un trait du terrain : ses deux places, et leur lien quand elles sont prises. */
export interface Trait {
  a: string;
  b: string;
  noms: [string, string];
  lien: Lien;
}

export const traitsDe = (places: Places, camp: Camp, lire: Lire): Trait[] =>
  voisinsDe(formationDe(places, camp)).flatMap(([n, m]) => {
    const [a, b] = [cleDe(camp, n), cleDe(camp, m)];
    return places[a] && places[b] ? [{ a, b, noms: [places[a], places[b]] as [string, string], lien: lire(places[a], places[b]) }] : [];
  });

/** La note de lien d'une équipe : la moyenne de ses traits ; null sans trait. */
export const noteDeLien = (traits: Trait[]): number | null => (traits.length ? Math.round(traits.reduce((n, t) => n + t.lien.note, 0) / traits.length) : null);
