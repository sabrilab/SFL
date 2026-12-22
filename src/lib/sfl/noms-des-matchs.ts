// Le nom et l'heure des matchs d'un dimanche à plusieurs matchs. D'habitude
// « Match 1 », « Match 2 » (Sabri, 23/10), à l'heure posée par l'admin. La
// finale de la saison 1 (J12, 27/12/2026) nomme les siens : jamais « Match 3 »
// (Bola, 21/12 : « la finale »), et sans heure posée ce sont celles qu'il a
// données (12 h, 13 h 30, 15 h). La date départage la J12 des saisons
// suivantes. Pur, sans import du moteur : les récaps, la feuille de match et
// l'annonce (lib/sfl/finale.ts) le lisent.

import type { Journee } from "./engine";

type JourneeDatee = Partial<Pick<Journee, "j" | "date">>;

export const MATCHS_DE_LA_FINALE = [
  { nom: "Le Bronze", heure: "12h00" },
  { nom: "La petite finale", heure: "13h30" },
  { nom: "La finale", heure: "15h00" },
] as const;

const estLaFinale = (journee: JourneeDatee | undefined) => journee?.j === 12 && /^27 d[ée]c/i.test(journee.date ?? "");

/** Le nom du match n° `i` (0 = le premier) d'une journée qui en a plusieurs. */
export function nomDuMatch(journee: JourneeDatee | undefined, i: number): string {
  return (estLaFinale(journee) && MATCHS_DE_LA_FINALE[i]?.nom) || `Match ${i + 1}`;
}

/** Son heure quand l'admin n'en a pas posé, ou null : celle de la journée vaut alors. */
export function heureParDefaut(journee: JourneeDatee | undefined, i: number): string | null {
  return estLaFinale(journee) ? (MATCHS_DE_LA_FINALE[i]?.heure ?? null) : null;
}
