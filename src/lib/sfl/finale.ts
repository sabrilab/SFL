// La finale de la saison (Bola, 20/12, vocal : « il faut l'annoncer aux
// joueurs », « la finale, elle sera le match 3 »). La J12, dimanche 27/12, à
// Péronne-en-Mélantois, rue du Marais : fumigènes et public, trois matchs sur un
// seul terrain, chacun pour dix joueurs du Pépite d'Or :
//   · match 1, le Bronze : du 21e au 30e ;
//   · match 2, la petite finale : du 11e au 20e ;
//   · match 3, la finale : du 1er au 10e.
// Horaires (Bola, 21/12) : 12 h, 13 h 30, 15 h. Le classement donne le match,
// l'admin peut faire monter un joueur si un autre manque (jamais plus de 3 matchs).
// Pur (sans React) : l'annonce de l'ouverture (annonce-finale.tsx) et sa
// vérification (tools/finale-check.ts) le lisent.

import { rankByMetric, type Player } from "@/lib/sfl/engine";
import { isHidden } from "@/lib/sfl/hidden";
import { MATCHS_DE_LA_FINALE } from "@/lib/sfl/noms-des-matchs";

export const FINALE = {
  j: 12,
  date: "2026-12-27",
  jour: "Dimanche 27 décembre",
  lieu: "Péronne-en-Mélantois",
  adresse: "Rue du Marais, Péronne-en-Mélantois",
  /** Le terrain, au point donné par Bola (21/12) : la Map s'ouvre dessus sans attendre la convocation. */
  lat: 50.561726,
  lng: 3.173175,
  /** Les trois matchs, dans l'ordre où ils se jouent. */
  matchs: [
    { n: 1, nom: MATCHS_DE_LA_FINALE[0].nom, de: 21, a: 30, heure: "12 h" },
    { n: 2, nom: MATCHS_DE_LA_FINALE[1].nom, de: 11, a: 20, heure: "13 h 30" },
    { n: 3, nom: MATCHS_DE_LA_FINALE[2].nom, de: 1, a: 10, heure: "15 h" },
  ],
} as const;

export type MatchFinale = (typeof FINALE.matchs)[number];

/** L'annonce s'ouvre du lendemain de la J11 jusqu'au soir de la finale, heure de Paris. */
const DEBUT = Date.parse("2026-12-21T00:00:00+01:00");
const FIN = Date.parse("2026-12-27T23:59:59+01:00");

/** La fiche de la J12 sur la Map est dorée jusqu'au soir de la finale (Bola, 21/12). */
export function ficheEnOr(j: number | null | undefined, maintenant: number): boolean {
  return j === FINALE.j && maintenant <= FIN;
}

export function fenetreFinale(maintenant: Date): boolean {
  const t = maintenant.getTime();
  return t >= DEBUT && t <= FIN;
}

/** Ma place au Pépite d'Or (ex aequo à la même place) et le match qu'elle me donne ; null sans point ou masqué. */
export function maFinale(players: Player[], nom: string): { place: number; match: MatchFinale | null } | null {
  if (isHidden(nom)) return null;
  const moi = rankByMetric(
    players.filter((p) => !isHidden(p.name)),
    (p) => p.pp,
  ).find((p) => p.name === nom);
  if (!moi || moi.value <= 0) return null;
  return { place: moi.rank, match: FINALE.matchs.find((m) => moi.rank >= m.de && moi.rank <= m.a) ?? null };
}
