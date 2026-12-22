// Les bustes des affiches de match (matchs/affiches.tsx) : chaque joueur
// détouré, aux deux maillots, recalé sur son visage pour que toutes les têtes
// aient la même taille (Bola, 22/12/2026). Les images sont préparées d'avance
// depuis la photo de sa carte (tools/bustes/LISEZMOI.md) et livrées dans
// public/sfl/bustes. Un joueur sans buste, ou qui a retiré sa photo, est une
// silhouette à la même échelle : l'affiche tient quand même.

import type { Camp } from "./maillots";

const DETOURES: ReadonlySet<string> = new Set([
  "Abdel", "Adel", "Adil", "Adrien", "Ahmed", "Amine", "Amîn", "Anas", "Anis", "Ayman", "Azzedine", "Aïssa B", "Bilal", "Brahim", "Gaïl", "Gyro",
  "Hocine", "Ibrahim", "Ilyes", "Isma", "Jawad", "Joad", "Jouneid", "Kamil", "Kylian", "Massi Sidali", "Miken", "Moh Pims", "Moustapha", "Ryad",
  "Selim laouadi", "Sidali", "Souley", "Yacine", "Yamin", "Yanis Bouzenita", "Yassir", "Youss", "Zak yeazy", "Zakaria", "Zakary",
]);

const hex = (nom: string) => Array.from(new TextEncoder().encode(nom), (b) => b.toString(16).padStart(2, "0")).join("");

/** L'image d'un joueur au maillot de son camp (`grande` : le duel en pleine largeur) ; null s'il n'est pas détouré. */
export function buste(nom: string, camp: Camp, grande = false): string | null {
  return DETOURES.has(nom) ? `/sfl/bustes/${camp.toLowerCase()}/${hex(nom)}${grande ? "" : "-s"}.webp` : null;
}
