"use client";

// Supprimer une photo où l'on me voit (Bola, 29/11/2026 : « ils puissent
// supprimer une des photos. S'ils aiment pas ou qu'ils veulent pas que ça
// apparaisse […] Imaginons qu'ils veulent laisser leur compte en public,
// mais ils aiment pas une certaine photo, bah, ils peuvent la supprimer.
// Mais ils pourront pas en ajouter […] Ça sera géré uniquement par les
// services de com de Bola »).
//
// Un joueur qu'on voit sur une photo peut la supprimer : elle disparaît de
// Bola pour tout le monde (sa grille, celle des autres joueurs de la photo,
// les Actus, le carrousel, son lien public). Il ne peut pas en ajouter ni la
// remettre ; seul Bola (l'admin) le peut, en effaçant la ligne de
// photo_retraits (supabase/schema.sql).
//
// Comme pour le privé (photos-privees.ts), la liste est gardée en mémoire et
// sur l'appareil, relue à l'ouverture ; ma suppression s'applique tout de
// suite.

import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";
import { cleDePhoto, type PhotoJournee } from "@/lib/sfl/photos-journees";

const CLE = "bola-photos-retirees";

let retirees: ReadonlySet<string> = lireCache();
const abonnes = new Set<() => void>();

function lireCache(): ReadonlySet<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set(JSON.parse(window.localStorage.getItem(CLE) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

function poser(next: ReadonlySet<string>) {
  retirees = next;
  try {
    window.localStorage.setItem(CLE, JSON.stringify([...next]));
  } catch {
    // Stockage refusé : la mémoire suffit.
  }
  for (const f of abonnes) f();
}

let enCours: Promise<ReadonlySet<string>> | null = null;

/** Relit, une fois à la fois, les photos supprimées (leurs clés, « j7-365 »). */
export function rafraichirPhotosRetirees(): Promise<ReadonlySet<string>> {
  if (typeof window === "undefined") return Promise.resolve(retirees);
  enCours ??= (async () => {
    try {
      const { data, error } = await supabase().rpc("photos_retirees");
      // Fonction pas encore en base (aperçus) ou hors ligne : on garde le cache.
      if (error || !Array.isArray(data)) return retirees;
      const next = new Set((data as (string | { photos_retirees: string })[]).map((x) => (typeof x === "string" ? x : x.photos_retirees)));
      if (next.size !== retirees.size || [...next].some((c) => !retirees.has(c))) poser(next);
      return retirees;
    } catch {
      return retirees;
    } finally {
      enCours = null;
    }
  })();
  return enCours;
}

function abonner(f: () => void) {
  abonnes.add(f);
  return () => abonnes.delete(f);
}
const instantane = () => retirees;
const vide: ReadonlySet<string> = new Set();
const instantaneServeur = () => vide;

/** Les clés des photos supprimées. */
export function usePhotosRetirees(): ReadonlySet<string> {
  useEffect(() => {
    void rafraichirPhotosRetirees();
  }, []);
  return useSyncExternalStore(abonner, instantane, instantaneServeur);
}

/** Je supprime une photo où l'on me voit ; null si c'est fait, sinon le message à montrer. */
export async function retirerPhoto(p: PhotoJournee): Promise<string | null> {
  const cle = cleDePhoto(p);
  const avant = retirees;
  poser(new Set([...retirees, cle]));
  try {
    const { error } = await supabase().rpc("photo_retirer", { p: cle, noms: p.joueurs });
    if (error) throw error;
    return null;
  } catch {
    poser(avant);
    return "Ça n'a pas marché. Réessaie.";
  }
}
