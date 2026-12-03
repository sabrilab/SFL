"use client";

// Les maillots collector qui restent (/api/bola-plus/collector, 03/12) : lu une fois par ouverture de l'app,
// partagé entre la tuile de Ma carte et « Ton prix ». null tant qu'on ne sait pas, ou si Stripe ne répond
// pas : rien ne s'affiche alors (jamais un chiffre inventé).

import { useEffect, useSyncExternalStore } from "react";

let restants: number | null = null;
let demande: Promise<void> | null = null;
const abonnes = new Set<() => void>();

function lire(): Promise<void> {
  demande ??= fetch("/api/bola-plus/collector")
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { restants?: unknown } | null) => {
      restants = typeof j?.restants === "number" && Number.isInteger(j.restants) && j.restants >= 0 ? j.restants : null;
      for (const f of abonnes) f();
    })
    .catch(() => {
      // Un réseau coupé : on réessaiera à la prochaine ouverture de la page.
      demande = null;
    });
  return demande;
}

function abonner(f: () => void) {
  abonnes.add(f);
  return () => abonnes.delete(f);
}

/** Les maillots collector qui restent, ou null. */
export function useCollector(actif = true): number | null {
  useEffect(() => {
    if (actif) void lire();
  }, [actif]);
  return useSyncExternalStore(
    abonner,
    () => restants,
    () => null
  );
}
