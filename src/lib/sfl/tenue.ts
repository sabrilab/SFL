// La tenue de match SFL d'un membre (Bola, 08/12/2026) : taille, nom au dos, numéro. Le maillot
// collector de l'annuel, lui, n'est jamais floqué (07/12). Règles des numéros : premier arrivé,
// premier servi, et un annuel passe devant un mensuel (supabase/schema.sql, poser_tenue).
// Pur, partagé par l'écran (components/sfl/ma-tenue.tsx) et le serveur (app/api/tenue).

import { MAILLOTS } from "@/lib/sfl/inscription";

export type Taille = (typeof MAILLOTS)[number];
export const TAILLES: readonly Taille[] = MAILLOTS;
export const NOM_DOS_MAX = 12;
export const NUMERO_MIN = 1;
export const NUMERO_MAX = 99;

export interface Tenue {
  taille: Taille;
  nom: string;
  numero: number | null;
  /** Le numéro qu'un annuel lui a pris : il en choisit un autre. */
  perdu: number | null;
}

export interface EtatTenue {
  tenue: Tenue | null;
  /** Ce qu'on sait déjà (sa fiche) : la taille donnée à l'accueil, son nom de famille. */
  proposition: { taille: Taille | null; nom: string };
  /** Les numéros déjà pris par d'autres ; `annuel` : pris par un annuel (intouchable). */
  pris: { numero: number; annuel: boolean }[];
  annuel: boolean;
}

export const estTaille = (t: unknown): t is Taille => typeof t === "string" && (TAILLES as readonly string[]).includes(t);

/** « Ben Salem » → « BEN SALEM » : capitales, espaces simples, 12 signes au plus. */
export function nomDos(brut: string): string {
  return brut.toLocaleUpperCase("fr-FR").replace(/\s+/g, " ").replace(/^ /, "").slice(0, NOM_DOS_MAX);
}

/** Lettres (accents compris), espace, trait d'union, apostrophe ; commence par une lettre. */
export function nomDosValide(nom: string): boolean {
  return nom.length >= 1 && nom.length <= NOM_DOS_MAX && /^[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ .'-]*$/.test(nom) && nom.trim() === nom;
}

export const numeroValide = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= NUMERO_MIN && n <= NUMERO_MAX;

/** Ce numéro m'est-il ouvert ? Libre, ou tenu par un mensuel alors que je suis annuel. */
export function numeroOuvert(n: number, pris: EtatTenue["pris"], annuel: boolean): boolean {
  const p = pris.find((x) => x.numero === n);
  return !p || (annuel && !p.annuel);
}
