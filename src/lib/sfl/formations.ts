// Les formations d'un onze (Bola, 31/12/2026 : « bien pouvoir confectionner les
// compositions, les joueurs, un peu comme un FIFA ») : pour chaque numéro, son
// poste et sa place. Un numéro garde son côté et sa ligne autant que possible
// (2 à droite, 3 à gauche, 9 devant) : changer de formation ne déplace le nom
// de personne, chacun suit son numéro.
//
// Le même jour : « plusieurs 4-4-2, […] plusieurs 4-3-3, un 4-3-3 faux 9, […]
// plusieurs 4-2-3-1 ». Une variante est une formation comme une autre ;
// FAMILLES les range et leur donne le nom qu'on lit.
//
// Une place : la largeur (0 la touche gauche, 1 la droite, l'équipe attaquant
// vers le haut), puis la hauteur depuis son but, en part du terrain dessiné.
// Deux places l'une au-dessus de l'autre sont à 0,228 au moins : en dessous, le
// nom de l'une cache le poste de l'autre (contrôlé dans tools/concepts-check.ts).

/** Les postes d'un terrain, écrits comme ceux de l'effectif (« MC/AT »). */
export type Role = "G" | "DD" | "DC" | "DG" | "MDC" | "MC" | "MOC" | "MD" | "MG" | "AD" | "AG" | "AT" | "F9";
export type Ligne = "DÉF" | "MIL" | "ATT";
type Place = readonly [Role, number, number];

const GARDIEN = { 1: ["G", 0.5, 0.11] } as const;
const A_QUATRE = { ...GARDIEN, 2: ["DD", 0.885, 0.335], 5: ["DC", 0.655, 0.305], 4: ["DC", 0.345, 0.305], 3: ["DG", 0.115, 0.335] } as const;
/** La même défense, les centraux un cran plus bas : la place d'un double pivot. */
const A_QUATRE_BAS = { ...A_QUATRE, 5: ["DC", 0.67, 0.265], 4: ["DC", 0.33, 0.265] } as const;
/** La même, les latéraux montés. */
const A_QUATRE_HAUT = { ...A_QUATRE, 2: ["DD", 0.885, 0.41], 3: ["DG", 0.115, 0.41] } as const;
const PIVOT = { 8: ["MDC", 0.33, 0.495], 6: ["MDC", 0.67, 0.495] } as const;
const TROIS_DEVANT = { 11: ["AG", 0.14, 0.81], 9: ["AT", 0.5, 0.865], 7: ["AD", 0.86, 0.81] } as const;
const A_TROIS = { ...GARDIEN, 5: ["DC", 0.77, 0.32], 6: ["DC", 0.5, 0.34], 4: ["DC", 0.23, 0.32] } as const;
const A_CINQ = { ...GARDIEN, 2: ["DD", 0.9, 0.375], 5: ["DC", 0.7, 0.33], 6: ["DC", 0.5, 0.34], 4: ["DC", 0.3, 0.33], 3: ["DG", 0.1, 0.375] } as const;

export const FORMATIONS = {
  "4-4-2": { ...A_QUATRE, 11: ["MG", 0.115, 0.605], 8: ["MC", 0.365, 0.565], 6: ["MC", 0.635, 0.565], 7: ["MD", 0.885, 0.605], 9: ["AT", 0.35, 0.855], 10: ["AT", 0.65, 0.855] },
  "4-4-2 double pivot": { ...A_QUATRE_BAS, ...PIVOT, 11: ["MG", 0.115, 0.64], 7: ["MD", 0.885, 0.64], 9: ["AT", 0.35, 0.86], 10: ["AT", 0.65, 0.86] },
  "4-1-2-1-2": { ...A_QUATRE, 6: ["MDC", 0.5, 0.46], 8: ["MC", 0.2, 0.575], 7: ["MC", 0.8, 0.575], 10: ["MOC", 0.5, 0.695], 11: ["AT", 0.27, 0.86], 9: ["AT", 0.73, 0.86] },
  "4-2-2-2": { ...A_QUATRE_BAS, ...PIVOT, 11: ["MOC", 0.17, 0.675], 7: ["MOC", 0.83, 0.675], 9: ["AT", 0.36, 0.87], 10: ["AT", 0.64, 0.87] },
  "4-4-1-1": { ...A_QUATRE, 11: ["MG", 0.115, 0.585], 8: ["MC", 0.365, 0.535], 6: ["MC", 0.635, 0.535], 7: ["MD", 0.885, 0.585], 10: ["MOC", 0.38, 0.765], 9: ["AT", 0.6, 0.88] },
  "4-2-4": { ...A_QUATRE, 8: ["MC", 0.345, 0.545], 6: ["MC", 0.655, 0.545], 11: ["AG", 0.115, 0.775], 9: ["AT", 0.36, 0.865], 10: ["AT", 0.64, 0.865], 7: ["AD", 0.885, 0.775] },
  "4-3-3": { ...A_QUATRE, ...TROIS_DEVANT, 6: ["MDC", 0.5, 0.49], 8: ["MC", 0.23, 0.575], 10: ["MC", 0.77, 0.575] },
  "4-3-3 à plat": { ...A_QUATRE, ...TROIS_DEVANT, 8: ["MC", 0.215, 0.565], 6: ["MC", 0.5, 0.55], 10: ["MC", 0.785, 0.565] },
  "4-3-3 défensif": { ...A_QUATRE_BAS, ...PIVOT, ...TROIS_DEVANT, 10: ["MC", 0.5, 0.635] },
  "4-3-3 offensif": { ...A_QUATRE, 8: ["MC", 0.27, 0.535], 6: ["MC", 0.73, 0.535], 10: ["MOC", 0.5, 0.645], 11: ["AG", 0.14, 0.8], 9: ["AT", 0.5, 0.875], 7: ["AD", 0.86, 0.8] },
  "4-3-3 faux 9": { ...A_QUATRE, 6: ["MDC", 0.5, 0.48], 8: ["MC", 0.23, 0.565], 10: ["MC", 0.77, 0.565], 11: ["AG", 0.18, 0.815], 9: ["F9", 0.5, 0.725], 7: ["AD", 0.82, 0.815] },
  "4-3-3 resserré": { ...A_QUATRE_HAUT, 6: ["MDC", 0.5, 0.505], 8: ["MC", 0.28, 0.6], 10: ["MC", 0.72, 0.6], 11: ["AG", 0.28, 0.835], 9: ["AT", 0.5, 0.875], 7: ["AD", 0.72, 0.835] },
  "4-2-3-1": { ...A_QUATRE, 5: ["DC", 0.67, 0.265], 4: ["DC", 0.33, 0.265], 8: ["MDC", 0.33, 0.495], 6: ["MDC", 0.67, 0.495], 11: ["AG", 0.125, 0.7], 10: ["MOC", 0.5, 0.655], 7: ["AD", 0.875, 0.7], 9: ["AT", 0.5, 0.885] },
  "4-2-3-1 resserré": { ...A_QUATRE_BAS, ...PIVOT, 11: ["MOC", 0.24, 0.725], 10: ["MOC", 0.5, 0.655], 7: ["MOC", 0.76, 0.725], 9: ["AT", 0.5, 0.885] },
  "4-2-3-1 pivot décalé": { ...A_QUATRE_BAS, 6: ["MDC", 0.68, 0.495], 8: ["MC", 0.32, 0.575], 11: ["AG", 0.125, 0.71], 10: ["MOC", 0.5, 0.655], 7: ["AD", 0.875, 0.71], 9: ["AT", 0.5, 0.885] },
  "4-2-3-1 asymétrique": { ...A_QUATRE_BAS, ...PIVOT, 11: ["AG", 0.15, 0.8], 10: ["MOC", 0.5, 0.655], 7: ["MD", 0.885, 0.6], 9: ["AT", 0.52, 0.885] },
  "4-2-3-1 rentrant": { ...A_QUATRE_BAS, 2: ["DD", 0.885, 0.41], 3: ["DG", 0.115, 0.41], ...PIVOT, 11: ["AG", 0.25, 0.755], 10: ["MOC", 0.5, 0.655], 7: ["AD", 0.75, 0.755], 9: ["AT", 0.5, 0.885] },
  "4-2-3-1 offensif": { ...A_QUATRE_HAUT, 8: ["MC", 0.3, 0.535], 6: ["MC", 0.7, 0.535], 11: ["AG", 0.14, 0.79], 10: ["MOC", 0.5, 0.655], 7: ["AD", 0.86, 0.79], 9: ["AT", 0.5, 0.885] },
  "4-1-4-1": { ...A_QUATRE, 6: ["MDC", 0.5, 0.475], 11: ["MG", 0.11, 0.68], 8: ["MC", 0.32, 0.65], 10: ["MC", 0.68, 0.65], 7: ["MD", 0.89, 0.68], 9: ["AT", 0.5, 0.875] },
  "4-3-2-1": { ...A_QUATRE, 8: ["MC", 0.17, 0.565], 6: ["MC", 0.5, 0.52], 7: ["MC", 0.83, 0.565], 11: ["MOC", 0.33, 0.73], 10: ["MOC", 0.67, 0.73], 9: ["AT", 0.5, 0.885] },
  "4-5-1": { ...A_QUATRE, 11: ["MG", 0.11, 0.6], 6: ["MC", 0.5, 0.5], 8: ["MOC", 0.32, 0.685], 10: ["MOC", 0.68, 0.685], 7: ["MD", 0.89, 0.6], 9: ["AT", 0.5, 0.885] },
  "3-5-2": { ...A_TROIS, 3: ["MG", 0.1, 0.57], 8: ["MC", 0.31, 0.56], 10: ["MOC", 0.5, 0.65], 7: ["MC", 0.69, 0.56], 2: ["MD", 0.9, 0.57], 11: ["AT", 0.33, 0.87], 9: ["AT", 0.67, 0.87] },
  "3-4-3": { ...A_TROIS, 3: ["MG", 0.11, 0.585], 8: ["MC", 0.365, 0.57], 10: ["MC", 0.635, 0.57], 2: ["MD", 0.89, 0.585], 11: ["AG", 0.16, 0.815], 9: ["AT", 0.5, 0.865], 7: ["AD", 0.84, 0.815] },
  "3-4-2-1": { ...A_TROIS, 3: ["MG", 0.11, 0.59], 8: ["MC", 0.365, 0.57], 10: ["MC", 0.635, 0.57], 2: ["MD", 0.89, 0.59], 11: ["MOC", 0.28, 0.8], 7: ["MOC", 0.72, 0.8], 9: ["AT", 0.5, 0.88] },
  "5-3-2": { ...A_CINQ, 8: ["MC", 0.23, 0.605], 10: ["MC", 0.5, 0.57], 7: ["MC", 0.77, 0.605], 11: ["AT", 0.35, 0.86], 9: ["AT", 0.65, 0.86] },
  "5-4-1": { ...A_CINQ, 11: ["MG", 0.115, 0.63], 8: ["MC", 0.365, 0.59], 10: ["MC", 0.635, 0.59], 7: ["MD", 0.885, 0.63], 9: ["AT", 0.5, 0.865] },
  "5-2-3": { ...A_CINQ, ...TROIS_DEVANT, 8: ["MC", 0.36, 0.585], 10: ["MC", 0.64, 0.585] },
} as const satisfies Record<string, Readonly<Record<number, Place>>>;

export type Formation = keyof typeof FORMATIONS;
export const FORMATION: Formation = "4-3-3";
export const estFormation = (x: string | undefined): x is Formation => !!x && Object.hasOwn(FORMATIONS, x);

/** Les formations comme on les cherche : leur famille, puis ce qui change. */
export const FAMILLES: { titre: string; formations: [Formation, string][] }[] = [
  { titre: "4-4-2", formations: [["4-4-2", "À plat"], ["4-4-2 double pivot", "Double pivot"], ["4-1-2-1-2", "Losange"], ["4-2-2-2", "En carré"], ["4-4-1-1", "Décalé"], ["4-2-4", "Offensif"]] },
  { titre: "4-3-3", formations: [["4-3-3", "Classique"], ["4-3-3 faux 9", "Faux 9"], ["4-3-3 à plat", "À plat"], ["4-3-3 défensif", "Défensif"], ["4-3-3 offensif", "Offensif"], ["4-3-3 resserré", "Resserré"]] },
  { titre: "4-2-3-1", formations: [["4-2-3-1", "Large"], ["4-2-3-1 resserré", "Resserré"], ["4-2-3-1 rentrant", "Ailiers rentrants"], ["4-2-3-1 asymétrique", "Asymétrique"], ["4-2-3-1 pivot décalé", "Pivot décalé"], ["4-2-3-1 offensif", "Offensif"]] },
  { titre: "Autres", formations: (["4-1-4-1", "4-3-2-1", "4-5-1", "3-5-2", "3-4-3", "3-4-2-1", "5-3-2", "5-4-1", "5-2-3"] as const).map((f) => [f, f]) },
];

/** Le nom qu'on lit : « 4-3-3 », et « Faux 9 » quand sa famille en a plusieurs. */
export function nomDe(f: Formation): { titre: string; variante?: string } {
  const famille = FAMILLES.find((x) => x.formations.some(([id]) => id === f))!;
  const variante = famille.formations.find(([id]) => id === f)![1];
  return variante === f ? { titre: f } : { titre: famille.titre, variante };
}

/** Les onze places d'une formation, du but vers l'avant. */
export const placesDe = (f: Formation): { numero: number; role: Role; u: number; v: number }[] =>
  Object.entries(FORMATIONS[f] as Record<number, Place>)
    .map(([n, [role, u, v]]) => ({ numero: Number(n), role, u, v }))
    .sort((a, b) => a.v - b.v);

export const roleDe = (f: Formation, numero: number): Role => (FORMATIONS[f] as Record<number, Place>)[numero][0];

const LIGNES: Record<Ligne, readonly Role[]> = { DÉF: ["G", "DD", "DC", "DG"], MIL: ["MDC", "MC", "MOC", "MD", "MG"], ATT: ["AD", "AG", "AT", "F9"] };
export const ligneDe = (role: Role) => (Object.keys(LIGNES) as Ligne[]).find((l) => LIGNES[l].includes(role))!;

/** Les postes voisins : on y dépanne. */
const VOISINS: Record<Role, readonly Role[]> = {
  G: [],
  DD: ["DC", "DG", "MD"],
  DG: ["DC", "DD", "MG"],
  DC: ["MDC", "DD", "DG"],
  MDC: ["MC", "DC"],
  MC: ["MDC", "MOC", "MD", "MG", "F9"],
  MOC: ["MC", "AT", "AD", "AG"],
  MD: ["AD", "MG", "MC", "DD"],
  MG: ["AG", "MD", "MC", "DG"],
  AD: ["AG", "MD", "AT", "F9"],
  AG: ["AD", "MG", "AT", "F9"],
  AT: ["AD", "AG", "MOC"],
  F9: ["AD", "AG", "MC"],
};
/** Un faux 9 est un avant ou un meneur de jeu : les deux y sont à leur poste. */
const FAUX_9: readonly Role[] = ["F9", "AT", "MOC"];

/** Les postes d'un joueur, tels que l'effectif les écrit : « MC/AT », « BU » ; aucun s'il n'en a pas. */
export const rolesDe = (poste: string | null | undefined): Role[] =>
  (poste ?? "").toUpperCase().split("/").map((p) => (p.trim() === "BU" ? "AT" : p.trim())).filter((p): p is Role => p in VOISINS);

/** À son poste (2), au poste voisin (1), ailleurs (0) ; null sans poste connu. */
export function accord(poste: string | null | undefined, role: Role): 0 | 1 | 2 | null {
  const roles = rolesDe(poste);
  if (!roles.length) return null;
  return roles.some((r) => (role === "F9" ? FAUX_9.includes(r) : r === role)) ? 2 : roles.some((r) => VOISINS[r].includes(role)) ? 1 : 0;
}
