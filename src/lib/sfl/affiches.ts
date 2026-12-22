// Ce que montre l'affiche d'un match (components/sfl/matchs/affiches.tsx) : qui
// passe devant dans chaque camp, l'heure ou le score, et le match à la une. Rien
// que des calculs.

import { buste } from "@/lib/sfl/bustes";
import { ovr, type Player } from "@/lib/sfl/engine";
import type { EquipeFeuille, TerrainFeuille } from "@/lib/sfl/feuille";
import { heureLisible } from "@/lib/sfl/moment-du-match";

export interface MatchAffiche {
  nom: string;
  /** « 15 h ». */
  heure: string;
  /** Du premier rôle au dernier : le n° i des Noirs joue contre le n° i des Blancs. */
  noirs: string[];
  blancs: string[];
  /** Les buts des Noirs, puis ceux des Blancs. */
  score?: [number, number];
  /** Le dimanche est joué : l'affiche passe en gris. */
  joue?: boolean;
}

/** Les affiches des matchs du jour ; vide tant qu'une équipe n'est pas faite. */
export function affichesDe(terrains: TerrainFeuille[], heure: string, joueur: (nom: string) => Player | undefined, joue = false): MatchAffiche[] {
  if (terrains.some((t) => !t.a.joueurs.length || !t.b.joueurs.length)) return [];
  const note = (nom: string) => {
    const p = joueur(nom);
    return p ? ovr(p.stats) : 0;
  };
  // Les meilleures notes devant (une fois joué, les buts et passes du jour
  // d'abord), les silhouettes derrière ; à égalité, l'ordre de la feuille.
  const roles = (e: EquipeFeuille) => {
    const apport = new Map(e.joueurs.map((nom, i) => [nom, joue ? (e.apports?.[i] ?? 0) : 0]));
    const detoure = (nom: string) => Number(!!buste(nom, e.camp));
    return [...e.joueurs].sort((a, b) => detoure(b) - detoure(a) || apport.get(b)! - apport.get(a)! || note(b) - note(a));
  };
  return terrains.map((t) => ({ nom: t.label, heure: heureLisible(t.heure ?? heure), noirs: roles(t.a), blancs: roles(t.b), score: t.score, joue }));
}

/** Le match à la une : le mien, sinon celui des deux meilleurs. */
export function laUne(matchs: MatchAffiche[], moi: string, joueur: (nom: string) => Player | undefined): number {
  const mien = matchs.findIndex((m) => m.noirs.includes(moi) || m.blancs.includes(moi));
  if (mien >= 0) return mien;
  const force = matchs.map((m) =>
    [m.noirs[0], m.blancs[0]].reduce((s, nom) => {
      const p = joueur(nom);
      return s + (p ? ovr(p.stats) : 0);
    }, 0)
  );
  return Math.max(0, force.lastIndexOf(Math.max(...force)));
}
