// Les formations d'un onze (Bola, 31/12/2026 : « bien pouvoir confectionner les
// compositions, les joueurs, un peu comme un FIFA ») : pour chaque numéro, son
// poste et sa place. Un numéro garde son côté et sa ligne autant que possible
// (2 à droite, 3 à gauche, 9 devant) : changer de formation ne déplace le nom
// de personne, chacun suit son numéro.
//
// Une place : la largeur (0 la touche gauche, 1 la droite, l'équipe attaquant
// vers le haut), puis la hauteur depuis son but, en part du terrain dessiné.

/** Les postes d'un terrain, écrits comme ceux de l'effectif (« MC/AT »). */
export type Role = "G" | "DD" | "DC" | "DG" | "MDC" | "MC" | "MOC" | "MD" | "MG" | "AD" | "AG" | "AT";
export type Ligne = "DÉF" | "MIL" | "ATT";
type Place = readonly [Role, number, number];

const GARDIEN = { 1: ["G", 0.5, 0.11] } as const;
const A_QUATRE = { ...GARDIEN, 2: ["DD", 0.885, 0.335], 5: ["DC", 0.655, 0.305], 4: ["DC", 0.345, 0.305], 3: ["DG", 0.115, 0.335] } as const;
const A_TROIS = { ...GARDIEN, 5: ["DC", 0.77, 0.32], 6: ["DC", 0.5, 0.34], 4: ["DC", 0.23, 0.32] } as const;
const A_CINQ = { ...GARDIEN, 2: ["DD", 0.9, 0.375], 5: ["DC", 0.7, 0.33], 6: ["DC", 0.5, 0.34], 4: ["DC", 0.3, 0.33], 3: ["DG", 0.1, 0.375] } as const;

export const FORMATIONS = {
  "4-3-3": { ...A_QUATRE, 6: ["MDC", 0.5, 0.49], 8: ["MC", 0.23, 0.575], 10: ["MC", 0.77, 0.575], 11: ["AG", 0.14, 0.81], 9: ["AT", 0.5, 0.865], 7: ["AD", 0.86, 0.81] },
  "4-4-2": { ...A_QUATRE, 11: ["MG", 0.115, 0.605], 8: ["MC", 0.365, 0.565], 6: ["MC", 0.635, 0.565], 7: ["MD", 0.885, 0.605], 9: ["AT", 0.35, 0.855], 10: ["AT", 0.65, 0.855] },
  "4-2-3-1": { ...A_QUATRE, 5: ["DC", 0.67, 0.265], 4: ["DC", 0.33, 0.265], 8: ["MDC", 0.33, 0.495], 6: ["MDC", 0.67, 0.495], 11: ["AG", 0.125, 0.7], 10: ["MOC", 0.5, 0.655], 7: ["AD", 0.875, 0.7], 9: ["AT", 0.5, 0.885] },
  "4-1-4-1": { ...A_QUATRE, 6: ["MDC", 0.5, 0.475], 11: ["MG", 0.11, 0.68], 8: ["MC", 0.32, 0.65], 10: ["MC", 0.68, 0.65], 7: ["MD", 0.89, 0.68], 9: ["AT", 0.5, 0.875] },
  "4-1-2-1-2": { ...A_QUATRE, 6: ["MDC", 0.5, 0.46], 8: ["MC", 0.2, 0.575], 7: ["MC", 0.8, 0.575], 10: ["MOC", 0.5, 0.695], 11: ["AT", 0.27, 0.86], 9: ["AT", 0.73, 0.86] },
  "3-5-2": { ...A_TROIS, 3: ["MG", 0.1, 0.57], 8: ["MC", 0.31, 0.56], 10: ["MOC", 0.5, 0.65], 7: ["MC", 0.69, 0.56], 2: ["MD", 0.9, 0.57], 11: ["AT", 0.33, 0.87], 9: ["AT", 0.67, 0.87] },
  "3-4-3": { ...A_TROIS, 3: ["MG", 0.11, 0.575], 8: ["MC", 0.365, 0.555], 10: ["MC", 0.635, 0.555], 2: ["MD", 0.89, 0.575], 11: ["AG", 0.16, 0.815], 9: ["AT", 0.5, 0.865], 7: ["AD", 0.84, 0.815] },
  "5-3-2": { ...A_CINQ, 8: ["MC", 0.23, 0.6], 10: ["MC", 0.5, 0.57], 7: ["MC", 0.77, 0.6], 11: ["AT", 0.35, 0.86], 9: ["AT", 0.65, 0.86] },
  "5-4-1": { ...A_CINQ, 11: ["MG", 0.115, 0.63], 8: ["MC", 0.365, 0.59], 10: ["MC", 0.635, 0.59], 7: ["MD", 0.885, 0.63], 9: ["AT", 0.5, 0.865] },
} as const satisfies Record<string, Readonly<Record<number, Place>>>;

export type Formation = keyof typeof FORMATIONS;
export const FORMATION: Formation = "4-3-3";
export const estFormation = (x: string | undefined): x is Formation => !!x && Object.hasOwn(FORMATIONS, x);

/** Les onze places d'une formation, du but vers l'avant. */
export const placesDe = (f: Formation): { numero: number; role: Role; u: number; v: number }[] =>
  Object.entries(FORMATIONS[f] as Record<number, Place>)
    .map(([n, [role, u, v]]) => ({ numero: Number(n), role, u, v }))
    .sort((a, b) => a.v - b.v);

export const roleDe = (f: Formation, numero: number): Role => (FORMATIONS[f] as Record<number, Place>)[numero][0];

const LIGNES: Record<Ligne, readonly Role[]> = { DÉF: ["G", "DD", "DC", "DG"], MIL: ["MDC", "MC", "MOC", "MD", "MG"], ATT: ["AD", "AG", "AT"] };
export const ligneDe = (role: Role) => (Object.keys(LIGNES) as Ligne[]).find((l) => LIGNES[l].includes(role))!;

/** Les postes voisins : on y dépanne. */
const VOISINS: Record<Role, readonly Role[]> = {
  G: [],
  DD: ["DC", "DG", "MD"],
  DG: ["DC", "DD", "MG"],
  DC: ["MDC", "DD", "DG"],
  MDC: ["MC", "DC"],
  MC: ["MDC", "MOC", "MD", "MG"],
  MOC: ["MC", "AT", "AD", "AG"],
  MD: ["AD", "MG", "MC", "DD"],
  MG: ["AG", "MD", "MC", "DG"],
  AD: ["AG", "MD", "AT"],
  AG: ["AD", "MG", "AT"],
  AT: ["AD", "AG", "MOC"],
};

/** Les postes d'un joueur, tels que l'effectif les écrit : « MC/AT », « BU » ; aucun s'il n'en a pas. */
export const rolesDe = (poste: string | null | undefined): Role[] =>
  (poste ?? "").toUpperCase().split("/").map((p) => (p.trim() === "BU" ? "AT" : p.trim())).filter((p): p is Role => p in VOISINS);

/** À son poste (2), au poste voisin (1), ailleurs (0) ; null sans poste connu. */
export function accord(poste: string | null | undefined, role: Role): 0 | 1 | 2 | null {
  const roles = rolesDe(poste);
  if (!roles.length) return null;
  return roles.includes(role) ? 2 : roles.some((r) => VOISINS[r].includes(role)) ? 1 : 0;
}
