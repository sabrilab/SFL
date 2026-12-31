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
// s'affiche jamais comme un chiffre vrai (l'écran montre le total des buts et
// passes D des deux, qui l'est).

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
  /** Leurs buts et passes D à deux, dans les matchs joués ensemble. */
  buts: number;
  /** De 0 à 99. */
  note: number;
}
export type Ton = "vert" | "orange" | "rouge";
/** Le lien de deux joueurs. */
export type Lire = (a: string, b: string) => Lien;

const AUCUN: Lien = { ensemble: 0, contre: 0, buts: 0, note: 0 };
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
  const lus = new Map<string, { ensemble: number; contre: number; buts: number; passes: number }>();
  const entre = (a: string, b: string) => {
    const cle = paire(a, b);
    let l = lus.get(cle);
    if (!l) lus.set(cle, (l = { ensemble: 0, contre: 0, buts: 0, passes: 0 }));
    return l;
  };
  for (const s of [...(saison.archives ?? []).map(saisonDepuisArchive), saison]) {
    // Les matchs joués, par ceux qui y ont vraiment joué : ni une place d'Xtratime, ni une feuille sans résultat.
    const entries = s.entries.filter((e) => e.result && e.statut === "Présent" && !e.extraTime && !isPlaceExtraTime(e.player));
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
              l.buts += a.buts + a.passes + b.buts + b.passes;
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
    return { ensemble: l.ensemble, contre: l.contre, buts: l.buts, note: Math.round(99 * (1 - Math.exp(-poids / ELAN))) };
  };
}

/** Le terrain, plus haut que large. */
const LONG = 1.45;

/**
 * Qui est relié à qui dans une formation : deux places sans personne entre
 * elles (aucune autre dans le cercle dont elles sont le diamètre). Chaque
 * formation a ainsi ses liens, sans liste à tenir.
 */
export function voisinsDe(f: Formation): [number, number][] {
  const points = placesDe(f).map(({ numero, u, v }) => ({ numero, x: u, y: v * LONG }));
  const ecart = (a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  return points.flatMap((a, i) =>
    points
      .slice(i + 1)
      .filter((b) => points.every((c) => c === a || c === b || ecart(a, c) + ecart(b, c) > ecart(a, b)))
      .map((b): [number, number] => [a.numero, b.numero]),
  );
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
