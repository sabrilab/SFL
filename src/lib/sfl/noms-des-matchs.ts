// Le nom et l'heure des matchs d'un dimanche à plusieurs matchs. D'habitude
// « Match 1 », « Match 2 » (Sabri, 23/10), à l'heure posée par l'admin. La
// finale de la saison 1 (J12, 27/12/2026) nomme les siens : jamais « Match 3 »
// (Bola, 21/12 : « la finale »), et sans heure posée ce sont celles qu'il a
// données (12 h, 13 h 20, 14 h 40). Quel match est la finale se lit à ses joueurs,
// comme ses points triples (saisie/engine.ts, rangsDeLaFinale), jamais à son
// numéro : l'admin l'a composée en premier. Pur, sans import du moteur.

import type { JourneeMatch } from "./engine";

/** Du premier joué au dernier. */
export const MATCHS_DE_LA_FINALE = [
  { nom: "Le Bronze", heure: "12h00" },
  { nom: "La petite finale", heure: "13h20" },
  { nom: "La finale", heure: "14h40" },
] as const;

/** Le nom du match n° `i` (0 = le premier) d'une journée qui en a plusieurs. */
export function nomDuMatch(match: Pick<JourneeMatch, "nom">, i: number): string {
  return match.nom ?? `Match ${i + 1}`;
}

/** Son heure quand l'admin n'en a pas posé, ou null : celle de la journée vaut alors. */
export function heureParDefaut(match: Pick<JourneeMatch, "nom">): string | null {
  return MATCHS_DE_LA_FINALE.find((x) => x.nom === match.nom)?.heure ?? null;
}
