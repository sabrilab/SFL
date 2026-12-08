"use client";

// Ce que l'app voit du paywall Bola Plus, pour les stats des admins
// (lib/sfl/bola-plus-stats.ts ; Bola, 08/12/2026). Un geste part en base par
// la fonction bola_plus_vu() (supabase/schema.sql), au nom du compte
// connecté, sans attendre ni jamais bloquer : une base sans la table, un
// réseau coupé, et rien n'est noté.
//
// Ce qui s'affiche tout seul (la feuille, la capsule, la carte « Bola Plus ·
// J ») n'est noté qu'une fois par jour et par téléphone : la capsule revient
// à chaque page, elle ne gonflerait que le compteur. Un geste du joueur (la
// page ouverte, un toucher) est noté chaque fois.

import { supabase } from "@/lib/supabase";
import type { Evenement } from "@/lib/sfl/bola-plus-stats";

const AFFICHAGES: readonly Evenement[] = ["feuille", "capsule", "requis"];

function jour(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Noter un geste du paywall. */
export function noterVue(evenement: Evenement, o: { source?: string; formule?: string | null } = {}): void {
  try {
    if (AFFICHAGES.includes(evenement)) {
      const cle = `bola-plus-vu-${evenement}`;
      if (localStorage.getItem(cle) === jour()) return;
      localStorage.setItem(cle, jour());
    }
  } catch {
    /* stockage interdit : noté quand même */
  }
  try {
    void supabase()
      .rpc("bola_plus_vu", { evenement, source: o.source ?? "", formule: o.formule ?? null })
      .then(
        () => {},
        () => {}
      );
  } catch {
    /* jamais bloquant */
  }
}
