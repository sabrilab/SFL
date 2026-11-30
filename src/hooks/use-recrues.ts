"use client";

// Les recrues de la ligue (lib/sfl/recrues-store.ts), chargées une fois pour
// toute l'app, relues au retour sur l'app et à l'ouverture d'Inviter
// (rechargerRecrues). À part de use-missions.ts, pour que le calcul de l'XP
// les lise sans boucle d'imports.

import { useEffect, useSyncExternalStore } from "react";
import { useSession } from "@/hooks/use-session";
import { chargerRecrues, recruesEnMemoire, RECRUES_EVENT, type EtatRecrues } from "@/lib/sfl/recrues-store";

const VIDE: EtatRecrues = { ligue: [], miennes: [], complet: false, charge: false };
let abonnes = 0;
let base = false;

function abonner(onChange: () => void) {
  window.addEventListener(RECRUES_EVENT, onChange);
  return () => window.removeEventListener(RECRUES_EVENT, onChange);
}

/**
 * Relit les recrues (au retour sur l'app ; Inviter avec `numeroter`, qui pose
 * d'abord les nouveaux Fondateurs). Jamais bloquant.
 */
export function rechargerRecrues(numeroter = false): Promise<void> {
  return chargerRecrues(base, numeroter).catch(() => {
    /* base injoignable, ou fonctions pas encore en place : on garde ce qu'on a */
  });
}

// Le calcul des recrues est le plus lourd de la base (~120 ms par appel) :
// chaque écran qui lit les missions le redemandait en s'ouvrant. Une lecture
// de moins de 30 s suffit (pour la même session) ; Inviter (numeroter)
// relit toujours.
const FRAIS_MS = 30_000;
let derniere: { base: boolean; le: number } | null = null;
let enCours: { base: boolean } | null = null;

function relireSiAncien(): void {
  if (enCours && enCours.base === base) return;
  if (derniere && derniere.base === base && Date.now() - derniere.le < FRAIS_MS) return;
  const lecture = { base };
  enCours = lecture;
  void rechargerRecrues().finally(() => {
    derniere = { base: lecture.base, le: Date.now() };
    if (enCours === lecture) enCours = null;
  });
}

function auRetour() {
  if (document.visibilityState === "visible") relireSiAncien();
}

function suivre(depuisLaBase: boolean): () => void {
  abonnes++;
  base = depuisLaBase;
  if (abonnes === 1) document.addEventListener("visibilitychange", auRetour);
  relireSiAncien();
  return () => {
    abonnes--;
    if (abonnes === 0) document.removeEventListener("visibilitychange", auRetour);
  };
}

/** Les recrues que l'app connaît : celles de la ligue, et les miennes. */
export function useRecrues(): EtatRecrues {
  const session = useSession();
  const depuisLaBase = !!session?.server;
  useEffect(() => suivre(depuisLaBase), [depuisLaBase]);
  return useSyncExternalStore(abonner, recruesEnMemoire, () => VIDE);
}
