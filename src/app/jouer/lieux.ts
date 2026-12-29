// Les quatre maps de Bola 27 (29/12/2026, Bola : « tu rajoutes une map en salle de futsal, une map de beach soccer […] ça fera 4 pour le moment ») : ce
// que les écrans en disent. Ce que le jeu en fait : src/lib/jeu/sim/lieux.js (le ballon, les sorties, la foule) et les décors plateau*.js.
export type Terrain = "salle" | "hippodrome" | "futsal" | "plage";

export type Lieu = {
  cle: Terrain;
  /** Le nom, en grand ; le lieu, sous le nom. */
  nom: string;
  lieu: string;
  /** Ce qu'il y a sous les crampons, et ce que cela change : trois mots au plus chacun. */
  sol: string;
  traits: [string, string];
  /** L'arrivée au terrain (l'intro du match) : ce qui s'écrit pendant qu'on y va. */
  arrivee?: { mention: string; titre: string; sous?: string };
};

/** L'affiche d'une map (tools/bola27/essais/affiches.mjs) : en largeur, tenue droite (-p), et la vignette de sa carte (-v). */
export const afficheDuLieu = (cle: Terrain, forme: "" | "-p" | "-v" = "") => `/jeu/menu/${cle}${forme}.webp`;

export const LIEUX: Lieu[] = [
  { cle: "salle", nom: "Stade BOLA", lieu: "La nuit, sous les projecteurs", sol: "Pelouse", traits: ["Panneaux LED", "Ça ne sort pas"] },
  { cle: "hippodrome", nom: "Hippodrome", lieu: "Le city de Marcq-en-Barœul", sol: "Synthétique", traits: ["Dimanche SFL", "En plein air"], arrivee: { mention: "Dimanche · SFL", titre: "Hippodrome de Marcq", sous: "Terrain 1 · city" } },
  { cle: "futsal", nom: "Futsal", lieu: "Le palais des sports", sol: "Parquet", traits: ["Le ballon file", "En salle"], arrivee: { mention: "Le palais des sports", titre: "Futsal" } },
  { cle: "plage", nom: "Beach soccer", lieu: "Face à la mer", sol: "Sable", traits: ["Le ballon s'arrête", "Fin de journée"], arrivee: { mention: "Face à la mer", titre: "Beach soccer" } },
];

export const estTerrain = (v: unknown): v is Terrain => LIEUX.some((l) => l.cle === v);
export const lieuDe = (t: Terrain | null | undefined): Lieu => LIEUX.find((l) => l.cle === t) ?? LIEUX[0];
