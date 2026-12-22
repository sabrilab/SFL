"use client";

// Les heures des trois matchs de la finale, dans l'ordre de FINALE.matchs : celles
// de la J12 (/api/finale/heures), ou celles de FINALE le temps de les lire.

import { useEffect, useState } from "react";
import { FINALE } from "@/lib/sfl/finale";

const DEPART: readonly string[] = FINALE.matchs.map((m) => m.heure);

export function useHeuresFinale(): readonly string[] {
  const [heures, setHeures] = useState(DEPART);
  useEffect(() => {
    let monte = true;
    fetch("/api/finale/heures")
      .then((r) => (r.ok ? r.json() : null))
      .then((x: { heures?: string[] | null } | null) => {
        if (monte && x?.heures?.length === DEPART.length) setHeures(x.heures);
      })
      .catch(() => {});
    return () => {
      monte = false;
    };
  }, []);
  return heures;
}
