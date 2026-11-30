// Le chargement des dessins des nations (registre-dessins.ts), à la demande.
//
// Les motifs et les totems du Pack Afrique pèsent ~900 Ko de tracés : ils
// étaient dans le premier chargement de toutes les pages, parce que la carte
// (bola-card.tsx, finitions-carte.ts) lit le registre. Les données restent
// lues tout de suite (donnees.ts) ; les dessins arrivent au premier motif de
// nation affiché, une seule fois pour toute l'app. En attendant, la place
// reste vide et marquée data-attente-3d : la carte 3D (card-3d.tsx) attend
// le dessin avant de se photographier, comme pour l'image d'un badge, et
// IMAGE_EVENT la prévient qu'il est là.

import { useEffect, useSyncExternalStore } from "react";
import { IMAGE_EVENT } from "@/lib/sfl/badges-3d/images";

type Dessins = typeof import("./registre-dessins");

let dessins: Dessins | null = null;
let promesse: Promise<Dessins> | null = null;
const abonnes = new Set<() => void>();

/** Charge les dessins (une fois) ; les écrans abonnés se redessinent. */
export function chargerDessinsAfrique(): Promise<Dessins> {
  if (!promesse) {
    promesse = import("./registre-dessins").then(
      (m) => {
        dessins = m;
        for (const f of abonnes) f();
        // Après le nouveau rendu : la carte 3D en attente regarde à nouveau.
        if (typeof window !== "undefined") requestAnimationFrame(() => window.dispatchEvent(new Event(IMAGE_EVENT)));
        return m;
      },
      (e) => {
        // Hors ligne sans le fichier en cache : on réessaiera au prochain motif.
        promesse = null;
        throw e;
      }
    );
  }
  return promesse;
}

/** Pose les dessins déjà importés (les contrôles de tools/, qui rendent sans attendre). */
export function poserDessinsAfrique(m: Dessins): void {
  dessins = m;
  promesse = Promise.resolve(m);
}

function abonner(f: () => void) {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}

const lire = () => dessins;

/** Les dessins des nations, ou null le temps de leur chargement (qu'il lance). */
export function useDessinsAfrique(): Dessins | null {
  const d = useSyncExternalStore(abonner, lire, lire);
  useEffect(() => {
    if (!dessins) chargerDessinsAfrique().catch(() => {});
  }, []);
  return d;
}
