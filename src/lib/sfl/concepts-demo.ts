// Les concepts d'un aperçu, avant que la base ait leurs tables (concepts.ts) :
// le 11 contre 11 du 3 janvier, des inscrits d'exemple, et tout ce qu'on y
// fait gardé sur ce téléphone. Jamais en production.

import type { ConceptLu } from "./concepts";

const CLE = "bola-concepts-demo-3";
/** L'identifiant d'un joueur d'exemple. */
export const FAUX_JOUEUR = "exemple";

const VENUS = ["Kamil", "Yassir", "Souley", "Zakary", "Brahim", "Gaïl", "Moustapha", "Sidali", "Yamin", "Abdel", "Youss", "Miken"];

const DEPART: ConceptLu[] = [
  {
    id: 1, face: "11c11", nom: "11 contre 11", etape: "Match amical", jour: "2027-01-03", heure: null,
    lieu: null, adresse: null, lat: null, lng: null, ouvert: true, reponses: true,
    joueurs: VENUS.map((name) => ({ id: FAUX_JOUEUR, name, reponse: "present" as const })),
    feuille: null,
  },
];

export function conceptsDemo(): ConceptLu[] {
  try {
    const brut = localStorage.getItem(CLE);
    return brut ? (JSON.parse(brut) as ConceptLu[]) : DEPART;
  } catch {
    return DEPART;
  }
}

export function ecrireDemo(suite: (l: ConceptLu[]) => ConceptLu[]): void {
  try {
    localStorage.setItem(CLE, JSON.stringify(suite(conceptsDemo())));
  } catch {
    // Stockage plein ou refusé : l'aperçu garde ce qu'il avait.
  }
}
