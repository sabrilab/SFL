"use client";

// Le temps qui reste avant la fin du prix premiers joueurs
// (lib/sfl/compte-a-rebours.ts), relu chaque seconde. Avant l'hydratation, et
// côté serveur, rien (null) : l'heure du téléphone seule fait foi.

import { useEffect, useState } from "react";
import { FIN_PREMIERS_JOUEURS, resteAvant, type Reste } from "@/lib/sfl/compte-a-rebours";
import { clotureDesReponses } from "@/lib/sfl/relance-bola-plus";

export function useCompteARebours(fin: number = FIN_PREMIERS_JOUEURS): Reste | null {
  const [reste, setReste] = useState<Reste | null>(null);
  useEffect(() => {
    const lire = () => setReste(resteAvant(fin, Date.now()));
    lire();
    const id = window.setInterval(lire, 1000);
    return () => window.clearInterval(id);
  }, [fin]);
  return reste;
}

/**
 * Après le prix premiers joueurs : le temps qui reste avant la clôture des réponses à la convocation de ce
 * dimanche (vendredi minuit, lib/sfl/relance-bola-plus.ts), relu chaque seconde ; null quand elles sont
 * closes, sans dimanche ouvert (`jour` vide) ou avec `jour` null.
 */
export function useClotureDesReponses(jour: string | null): Reste | null {
  const [reste, setReste] = useState<Reste | null>(null);
  useEffect(() => {
    if (!jour) return;
    const lire = () => {
      const maintenant = Date.now();
      const fin = clotureDesReponses(jour, maintenant);
      setReste(fin == null ? null : resteAvant(fin, maintenant));
    };
    lire();
    const id = window.setInterval(lire, 1000);
    return () => {
      window.clearInterval(id);
      setReste(null);
    };
  }, [jour]);
  return jour ? reste : null;
}
