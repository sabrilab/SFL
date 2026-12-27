"use client";

// Le samedi soir et le dimanche d'un joueur inscrit, le match passe avant
// tout (Bola, 17/12/2026, piste A + B de l'artifact « Ouvrir l'app sur ton
// match » ; le designer du jury : « ne pas empiler le bandeau sur ce qui le
// couvre »). Ce qui s'ouvre de soi-même par-dessus l'app (les invitations de
// l'ouverture, la feuille et la capsule Bola Plus) attend lundi : l'app
// s'ouvre sur la Map et le bandeau de son match. Les cartes et les badges
// gagnés au match, eux, arrivent comme avant.

import type { ReactNode } from "react";
import { usePresence } from "@/hooks/use-presence";
import { useMaintenant } from "@/hooks/use-missions";
import { instantParis } from "@/lib/sfl/convocation-temps";
import { veilleOuJourDeMatch } from "@/lib/sfl/moment-du-match";

export function SaufVeilleDeMatch({ children }: { children: ReactNode }) {
  const { mine, joursAvant } = usePresence();
  const { jourIso, heure } = instantParis(useMaintenant());
  // Le dimanche ouvert peut être dans des semaines : seulement la veille et le jour du sien.
  const inscrit = mine === "present" && joursAvant != null && joursAvant <= 1;
  if (veilleOuJourDeMatch(inscrit, jourIso, heure)) return null;
  return <>{children}</>;
}
