// Les concepts d'un aperçu, avant que la base ait leur table (concepts.ts) :
// les deux 1 contre 1 de janvier, cachés comme en base, des inscrits d'exemple
// une fois publiés, et tout ce qu'on y fait gardé sur ce téléphone. Jamais en production.

import type { ConceptLu } from "./concepts";

const CLE = "bola-concepts-demo-2";
/** L'identifiant d'un joueur d'exemple. */
export const FAUX_JOUEUR = "exemple";

const DEPART: ConceptLu[] = [
  { id: 1, face: "1c1", nom: "1 contre 1", etape: null, jour: "2027-01-03", heure: null, lieu: null, adresse: null, lat: null, lng: null, ouvert: false, reponses: true, joueurs: ["Kamil", "Yassir", "Souley", "Zakary"].map((name) => ({ id: FAUX_JOUEUR, name, reponse: "present" as const })) },
  { id: 2, face: "1c1", nom: "1 contre 1", etape: "La finale", jour: "2027-01-17", heure: null, lieu: null, adresse: null, lat: null, lng: null, ouvert: false, reponses: false, joueurs: [] },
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
