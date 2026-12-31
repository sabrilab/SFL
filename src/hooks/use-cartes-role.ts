"use client";

import { useMemo, useSyncExternalStore } from "react";
import { AUCUNE_CARTE, CARTES_ROLE_EVENT, etatCartesRole, ROLES_DE_CARTE, type RoleDeCarte } from "@/lib/sfl/cartes-role";

function subscribe(onChange: () => void) {
  window.addEventListener(CARTES_ROLE_EVENT, onChange);
  return () => window.removeEventListener(CARTES_ROLE_EVENT, onChange);
}

/** Les cartes Coach et Arbitre données par l'admin (lib/sfl/cartes-role) ; rien au rendu serveur. */
export function useCartesRole() {
  const { cartes, matchs } = useSyncExternalStore(subscribe, etatCartesRole, () => AUCUNE_CARTE);
  return useMemo(() => {
    const a = (nom: string, role: RoleDeCarte) => cartes.some((c) => c.nom === nom && c.role === role);
    return {
      a,
      /** Les rôles qu'il a en carte, coach d'abord. */
      rolesDe: (nom: string) => ROLES_DE_CARTE.filter((role) => a(nom, role)),
      /** Les matchs qu'il a tenus dans ce rôle. */
      matchs: (nom: string, role: RoleDeCarte) => matchs[role][nom] ?? 0,
    };
  }, [cartes, matchs]);
}
