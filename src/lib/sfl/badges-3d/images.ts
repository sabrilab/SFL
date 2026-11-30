// Les images des badges 3D, sans three.js au premier chargement.
//
// Objet3D (badge-3d.tsx) est partout : sur le bouton de chaque carte
// (insigne-carte.tsx), dans les vitrines, les Actus. Il ne montre qu'une
// image, faite par le moteur partagé (rendu.ts), qui tire three.js (~180 Ko
// compressés). Ce fichier fait le lien : il garde les demandes, charge le
// moteur au premier badge demandé, puis lui passe la main. Rien ne change à
// l'écran : l'image était déjà faite plus tard (rendu.ts la photographie
// après une image peinte, au repos), l'emblème tient sa place en attendant,
// et IMAGE_EVENT annonce qu'elle est prête, comme avant.
//
// Le nom de l'événement, les côtés des images et le type des matières vivent
// ici : card-3d.tsx et vitrine.tsx n'ont besoin que d'eux.

import type { Objet } from "./objets";
import type { Metal } from "@/lib/sfl/trophees";

export type Matiere = Metal | "fantome";

/** Une image de badge vient d'être peinte (rendu.ts le lance). */
export const IMAGE_EVENT = "sfl-badge-3d";

/**
 * Le côté des images, en pixels : net jusqu'à ~100 px à l'écran sur un
 * iPhone. Le trophée vedette de la vitrine en demande une plus grande
 * (COTE_GRAND), qui reste nette à ~260 px.
 */
export const COTE = 384;
export const COTE_GRAND = 768;

type Rendu = typeof import("./rendu");

let rendu: Rendu | null = null;
let chargement: Promise<void> | null = null;
let echec = false;
const attente = new Map<string, [Objet, Matiere, number]>();

function charger() {
  if (chargement) return;
  chargement = import("./rendu").then(
    (m) => {
      rendu = m;
      for (const [objet, matiere, cote] of attente.values()) m.imageBadge(objet, matiere, cote);
      attente.clear();
    },
    () => {
      // Moteur introuvable (hors ligne, sans le fichier en cache) : les
      // badges gardent leurs emblèmes, comme sur un appareil sans WebGL.
      echec = true;
      window.dispatchEvent(new Event(IMAGE_EVENT));
    }
  );
}

/**
 * L'image d'un objet dans une matière (`cote` : son côté en pixels) : une
 * URL data: (PNG transparent), ou null tant qu'elle n'est pas faite (elle
 * est alors demandée, et IMAGE_EVENT annoncera qu'elle est prête) ou si
 * l'appareil n'a pas WebGL.
 */
export function imageBadge(objet: Objet, m: Matiere, cote: number = COTE): string | null {
  if (rendu) return rendu.imageBadge(objet, m, cote);
  if (typeof window === "undefined" || echec) return null;
  attente.set(`${objet}:${m}:${cote}`, [objet, m, cote]);
  charger();
  return null;
}

/** Change à chaque lot d'images prêtes. */
export function imageRevision(): number {
  return rendu ? rendu.imageRevision() : 0;
}

/** Vrai si l'appareil ne sait pas faire de 3D : les badges reprennent leurs emblèmes. */
export function sansTroisD(): boolean {
  return rendu ? rendu.sansTroisD() : echec;
}
