"use client";

// Les concepts de la SFL (lib/sfl/concepts.ts), à jour en temps réel. Rien
// sans session serveur : les règles RLS ont besoin de savoir qui demande.

import { useEffect, useState } from "react";
import { useSession } from "@/hooks/use-session";
import { CONCEPTS_EVENT, listerConcepts, type ConceptLu } from "@/lib/sfl/concepts";
import { supabase } from "@/lib/supabase";

let seq = 0;
const AUCUN: ConceptLu[] = [];

export function useConcepts(): ConceptLu[] {
  const actif = !!useSession()?.server;
  const [concepts, setConcepts] = useState<ConceptLu[]>(AUCUN);

  useEffect(() => {
    if (!actif) return;
    let fini = false;
    // Deux lectures peuvent se croiser : la plus récente gagne.
    let demandee = 0;
    let montree = 0;
    const charger = () => {
      const n = ++demandee;
      listerConcepts()
        .then((l) => {
          if (fini || n < montree) return;
          montree = n;
          setConcepts(l);
        })
        .catch(() => {
          /* base injoignable : la Map garde ce qu'elle a */
        });
    };
    // L'app rouverte : le temps réel ne rejoue pas ce qu'il a manqué.
    const auRetour = () => document.visibilityState === "visible" && charger();
    charger();
    window.addEventListener(CONCEPTS_EVENT, charger);
    window.addEventListener("online", charger);
    document.addEventListener("visibilitychange", auRetour);
    // Une carte dépubliée : la règle RLS la cache aux joueurs, le temps réel ne peut donc pas le leur dire.
    const minuteur = window.setInterval(auRetour, 60_000);
    const sb = supabase();
    let canal: ReturnType<typeof sb.channel> | null = null;
    try {
      canal = sb
        .channel(`sfl-concepts-${++seq}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "concepts" }, charger)
        .on("postgres_changes", { event: "*", schema: "public", table: "concept_joueurs" }, charger)
        .on("postgres_changes", { event: "*", schema: "public", table: "concept_feuilles" }, charger)
        .subscribe();
    } catch {
      // Sans temps réel, la liste se recharge à chaque action.
    }
    return () => {
      fini = true;
      window.removeEventListener(CONCEPTS_EVENT, charger);
      window.removeEventListener("online", charger);
      document.removeEventListener("visibilitychange", auRetour);
      window.clearInterval(minuteur);
      if (canal) sb.removeChannel(canal);
    };
  }, [actif]);

  return actif ? concepts : AUCUN;
}
