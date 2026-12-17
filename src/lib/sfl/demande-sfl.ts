"use client";

// « Je veux jouer » (Bola, 17/12) : un joueur hors SFL, ou un supporter, le
// touche à la place de « Je viens » ; les admins reçoivent une notification
// (api/ligue/demande). Le téléphone garde la demande un jour, pour afficher
// « Demande envoyée » au lieu du bouton ; le serveur, lui, n'en laisse
// partir qu'une par 24 h.

import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/hooks/use-session";

const CLE = (nom: string) => `bola-demande-sfl-${nom}`;
const JOUR = 24 * 3600_000;
const abonnes = new Set<() => void>();

function lire(nom: string | null): boolean {
  if (!nom) return false;
  try {
    const t = Number(localStorage.getItem(CLE(nom)));
    return Number.isFinite(t) && t > 0 && Date.now() - t < JOUR;
  } catch {
    return false;
  }
}

function abonner(f: () => void) {
  abonnes.add(f);
  return () => void abonnes.delete(f);
}

/** La demande est-elle partie (depuis moins d'un jour) ? */
export function useDemandeSfl(): boolean {
  const nom = useSession()?.name ?? null;
  return useSyncExternalStore(abonner, () => lire(nom), () => false);
}

/** Envoie la demande aux admins. Vrai si elle est partie (ou l'était déjà). */
export async function demanderSfl(nom: string | null): Promise<boolean> {
  try {
    const { data } = await supabase().auth.getSession();
    const jeton = data.session?.access_token;
    if (!jeton) return false;
    const r = await fetch("/api/ligue/demande", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` },
      body: "{}",
    });
    if (!r.ok) return false;
    if (nom) localStorage.setItem(CLE(nom), String(Date.now()));
    abonnes.forEach((f) => f());
    return true;
  } catch {
    return false;
  }
}
