"use client";

// Le type de compte : joueur ou supporter (Bola, 17/12/2026 : « il y a des gens qui veulent
// s'intéresser, qui jouent pas forcément au foot, mais dont on a besoin de faire un compte »).
//
// À l'inscription, une question : « Tu viens pour jouer ou pour suivre ? ». Le supporter :
//   · une carte sans note, « SUPPORTER » à la place (bola-card.tsx), partout où elle se montre ;
//   · les Actus de la SFL, la Map en lecture (ni « Je viens », ni « Ouvrir un match »), ses joueurs
//     suivis ; pas le Vestiaire (le salon des joueurs) ;
//   · un accueil court : ni fiche de foot, ni studio, ni révélation (accueil.tsx) ;
//   · « Je veux jouer » dans Réglages : il devient joueur, l'accueil lui demande sa fiche.
//
// La base garde le choix (profiles.compte, supabase/schema.sql) ; null : pas encore choisi, pour
// les comptes d'avant le 17/12 (la question leur est posée une fois, question-compte.tsx). Une base
// pas encore migrée (aperçus) : tout le monde est joueur, l'app reste telle qu'avant.
//
// Deux mémoires, gardées sur le téléphone comme use-hors-sfl.ts :
//   · le mien (MOI) : ce que la base dit du compte connecté ;
//   · les supporters de la ligue (LIGUE), par nom : leur carte se montre sans note.

import { useEffect, useSyncExternalStore } from "react";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/lib/supabase";

export type Compte = "joueur" | "supporter";

const MOI = "bola-compte";
const LIGUE = "bola-supporters";

interface Mien {
  qui: string | null;
  /** undefined : la base n'a pas encore répondu ; null : pas encore choisi. */
  compte: Compte | null | undefined;
}

const VIDE: Mien = { qui: null, compte: undefined };
const AUCUN: readonly string[] = [];

let mien: Mien | null = null;
let ligue: readonly string[] | null = null;
const abonnes = new Set<() => void>();

const signaler = () => {
  for (const f of abonnes) f();
};
function abonner(f: () => void) {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}

function lireMien(): Mien {
  if (mien) return mien;
  try {
    const brut = localStorage.getItem(MOI);
    mien = brut ? (JSON.parse(brut) as Mien) : VIDE;
  } catch {
    mien = VIDE;
  }
  return mien;
}

function lireLigue(): readonly string[] {
  if (ligue) return ligue;
  try {
    const brut = localStorage.getItem(LIGUE);
    ligue = brut ? (JSON.parse(brut) as string[]) : AUCUN;
  } catch {
    ligue = AUCUN;
  }
  return ligue;
}

function poserMien(m: Mien) {
  mien = m;
  try {
    localStorage.setItem(MOI, JSON.stringify(m));
  } catch {}
  signaler();
}

function poserLigue(noms: string[]) {
  if (JSON.stringify(noms) === JSON.stringify(lireLigue())) return;
  ligue = noms;
  try {
    localStorage.setItem(LIGUE, JSON.stringify(noms));
  } catch {}
  signaler();
}

const valide = (c: unknown): Compte | null => (c === "joueur" || c === "supporter" ? c : null);

const enVol = new Map<string, Promise<void>>();

/** Relit le compte connecté et les supporters de la ligue. */
export function rafraichirCompte(qui: string): Promise<void> {
  const deja = enVol.get(qui);
  if (deja) return deja;
  const p = (async () => {
    try {
      const sb = supabase();
      const { data: auth } = await sb.auth.getSession();
      const uid = auth.session?.user.id;
      if (!uid) return;
      const [moi, eux] = await Promise.all([
        sb.from("profiles").select("compte").eq("id", uid).maybeSingle(),
        sb.from("profiles").select("name").eq("compte", "supporter"),
      ]);
      // Base pas encore migrée (la colonne manque) : joueur, rien de gardé.
      if (moi.error) {
        if (/compte/.test(moi.error.message ?? "")) {
          mien = { qui, compte: "joueur" };
          signaler();
        }
        return;
      }
      poserMien({ qui, compte: valide((moi.data as { compte?: unknown } | null)?.compte) });
      if (!eux.error && eux.data) poserLigue((eux.data as { name: string }[]).map((r) => r.name).sort());
    } catch {
      // Hors ligne : ce que le téléphone a gardé.
    }
  })().finally(() => enVol.delete(qui));
  enVol.set(qui, p);
  return p;
}

/** Le compte du joueur connecté, relu dans la base (l'accueil en a besoin avant de décider). */
export async function compteDe(qui: string): Promise<Compte | null | undefined> {
  await rafraichirCompte(qui);
  const m = lireMien();
  return m.qui === qui ? m.compte : undefined;
}

/** Le joueur connecté choisit (ou change) son type de compte. */
export async function choisirCompte(qui: string, nom: string, c: Compte): Promise<boolean> {
  try {
    const sb = supabase();
    const { data: auth } = await sb.auth.getSession();
    const uid = auth.session?.user.id;
    if (!uid) return false;
    const { error } = await sb.from("profiles").update({ compte: c }).eq("id", uid);
    if (error) return false;
    poserMien({ qui, compte: c });
    const autres = lireLigue().filter((n) => n !== nom);
    poserLigue(c === "supporter" ? [...autres, nom].sort() : autres);
    return true;
  } catch {
    return false;
  }
}

/**
 * Mon compte : « joueur », « supporter », null (pas encore choisi) ou undefined (la base n'a pas
 * encore répondu). Un admin est toujours joueur.
 */
export function useMonCompte(): Compte | null | undefined {
  const session = useSession();
  const qui = session?.server && !session.enAttente ? session.user : null;
  const lu = useSyncExternalStore(abonner, lireMien, () => VIDE);
  useEffect(() => {
    if (qui) void rafraichirCompte(qui);
  }, [qui]);
  if (!qui) return undefined;
  if (session?.admin) return "joueur";
  return lu.qui === qui ? lu.compte : undefined;
}

/** Suis-je supporter ? (false tant qu'on ne sait pas : l'app reste celle d'un joueur.) */
export function useSupporter(): boolean {
  return useMonCompte() === "supporter";
}

/** Les supporters de la ligue, par nom (leur carte se montre sans note). */
export function useSupporters(): readonly string[] {
  return useSyncExternalStore(abonner, lireLigue, () => AUCUN);
}

/** Ce nom est-il celui d'un supporter ? */
export function useEstSupporter(nom: string | null | undefined): boolean {
  const noms = useSupporters();
  return !!nom && noms.includes(nom);
}
