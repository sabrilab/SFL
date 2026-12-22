// La finale de la saison (Bola, 20/12, vocal : « il faut l'annoncer aux
// joueurs », « la finale, elle sera le match 3 »). La J12, dimanche 27/12, à
// Péronne-en-Mélantois, rue du Marais : fumigènes et public, trois matchs sur un
// seul terrain, chacun pour dix joueurs du Pépite d'Or :
//   · match 1, le Bronze : du 21e au 30e ;
//   · match 2, la petite finale : du 11e au 20e ;
//   · match 3, la finale : du 1er au 10e.
// Horaires : ceux que l'admin met à la J12, même en brouillon (Bola, 22/12 : « il
// faut toujours que ce soit corrélé »), lus par heuresFinale et servis par
// /api/finale/heures ; ceux de FINALE.matchs ne servent que sans réseau.
// Le classement donne le match,
// l'admin peut faire monter un joueur si un autre manque (jamais plus de 3 matchs).
// Pur (sans React) : l'annonce de l'ouverture (annonce-finale.tsx) et sa
// vérification (tools/finale-check.ts) le lisent.

import { rankByMetric, type Player } from "@/lib/sfl/engine";
import { isHidden } from "@/lib/sfl/hidden";
import { heureLisible, minutesDeLHeure } from "@/lib/sfl/moment-du-match";
import { MATCHS_DE_LA_FINALE } from "@/lib/sfl/noms-des-matchs";
import { coefsPepite, FINALE_PEPITE } from "@/lib/sfl/saisie/engine";
import type { Saison } from "@/lib/sfl/saisie/types";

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
    { n: 2, nom: MATCHS_DE_LA_FINALE[1].nom, de: 11, a: 20, heure: "13 h 20" },
    { n: 3, nom: MATCHS_DE_LA_FINALE[2].nom, de: 1, a: 10, heure: "14 h 40" },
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

/**
 * Les heures des trois matchs, dans l'ordre de FINALE.matchs, telles que la J12 les
 * porte. Chaque match se reconnaît à son coefficient (coefsPepite) ; tant que les
 * équipes ne le disent pas, le Bronze est le premier et la finale la dernière.
 * null s'il n'y a pas trois heures lisibles.
 */
export function heuresFinale(saison: Pick<Saison, "entries" | "journees" | "numero">): string[] | null {
  const matchs = saison.journees.find((m) => m.j === FINALE.j)?.matchsDuJour ?? [];
  const lus = matchs.flatMap((m) => {
    const minutes = m.heure ? minutesDeLHeure(m.heure) : null;
    return m.heure && minutes != null ? [{ equipes: m.equipes, heure: heureLisible(m.heure), minutes }] : [];
  });
  if (lus.length !== FINALE.matchs.length) return null;
  const coef = coefsPepite(saison);
  const parCoef = FINALE_PEPITE.coefs.map((c) =>
    lus.find((m) => saison.entries.some((e) => e.j === FINALE.j && !!e.team && m.equipes.includes(e.team) && coef(e) === c)),
  );
  const ordre = parCoef.every((m) => m) ? parCoef : [...lus].sort((a, b) => a.minutes - b.minutes);
  return ordre.map((m) => m!.heure);
}
