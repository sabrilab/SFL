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
// Le Staff (Bola, 21/12) : coach, média ou organisation, donné par l'admin (poser_staff, Admin →
// Joueurs). Il a tout ce qu'a un supporter (useSupporter le compte avec), plus le Vestiaire ; sa
// carte dit « STAFF » et son rôle. Il ne se choisit ni ne se quitte dans Réglages.
//
// Deux mémoires, gardées sur le téléphone comme use-hors-sfl.ts :
//   · le mien (MOI) : ce que la base dit du compte connecté ;
//   · les supporters et le staff de la ligue (LIGUE), par nom : leur carte se montre sans note.

import { useEffect, useSyncExternalStore } from "react";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/lib/supabase";

export type Compte = "joueur" | "supporter" | "staff";
export type RoleStaff = "coach" | "media" | "orga";

export const LIBELLES_STAFF: Record<RoleStaff, string> = { coach: "coach", media: "média", orga: "organisation" };

/** Un membre de la ligue qui ne joue pas : supporter, ou staff avec son rôle. */
export interface NonJoueur {
  name: string;
  compte: "supporter" | "staff";
  role: RoleStaff | null;
}

const MOI = "bola-compte";
const LIGUE = "bola-supporters";

interface Mien {
  qui: string | null;
  /** undefined : la base n'a pas encore répondu ; null : pas encore choisi. */
  compte: Compte | null | undefined;
  role?: RoleStaff | null;
}

const VIDE: Mien = { qui: null, compte: undefined };
const AUCUN: readonly NonJoueur[] = [];

let mien: Mien | null = null;
let ligue: readonly NonJoueur[] | null = null;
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

function lireLigue(): readonly NonJoueur[] {
  if (ligue) return ligue;
  try {
    const brut = localStorage.getItem(LIGUE);
    const lu = brut ? (JSON.parse(brut) as unknown[]) : [];
    // Avant le 21/12, la liste gardait des noms seuls (des supporters).
    ligue = lu.map((x) => (typeof x === "string" ? { name: x, compte: "supporter" as const, role: null } : (x as NonJoueur)));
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

function poserLigue(liste: NonJoueur[]) {
  if (JSON.stringify(liste) === JSON.stringify(lireLigue())) return;
  ligue = liste;
  try {
    localStorage.setItem(LIGUE, JSON.stringify(liste));
  } catch {}
  signaler();
}

const valide = (c: unknown): Compte | null => (c === "joueur" || c === "supporter" || c === "staff" ? c : null);
const roleValide = (r: unknown): RoleStaff | null => (r === "coach" || r === "media" || r === "orga" ? r : null);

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
      const lire = (avecStaff: boolean) =>
        Promise.all([
          sb.from("profiles").select((avecStaff ? "compte, staff_role" : "compte") as string).eq("id", uid).maybeSingle(),
          avecStaff
            ? sb.from("profiles").select("name, compte, staff_role" as string).in("compte", ["supporter", "staff"])
            : sb.from("profiles").select("name, compte" as string).eq("compte", "supporter"),
        ]);
      let [moi, eux] = await lire(true);
      // Base sans le Staff (staff_role manque) : les supporters seuls, comme avant.
      if (moi.error && /staff_role/.test(moi.error.message ?? "")) [moi, eux] = await lire(false);
      // Base pas encore migrée (la colonne manque) : joueur, rien de gardé.
      if (moi.error) {
        if (/compte/.test(moi.error.message ?? "")) {
          mien = { qui, compte: "joueur" };
          signaler();
        }
        return;
      }
      const d = moi.data as unknown as { compte?: unknown; staff_role?: unknown } | null;
      poserMien({ qui, compte: valide(d?.compte), role: roleValide(d?.staff_role) });
      if (!eux.error && eux.data)
        poserLigue(
          (eux.data as unknown as { name: string; compte: string; staff_role?: unknown }[])
            .map((r) => ({ name: r.name, compte: r.compte === "staff" ? ("staff" as const) : ("supporter" as const), role: roleValide(r.staff_role) }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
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
    const autres = lireLigue().filter((n) => n.name !== nom);
    poserLigue(c === "supporter" ? [...autres, { name: nom, compte: "supporter" as const, role: null }].sort((a, b) => a.name.localeCompare(b.name)) : autres);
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

/**
 * Ne suis-je pas joueur (supporter ou staff) ? false tant qu'on ne sait pas : l'app reste celle
 * d'un joueur. Le staff a les mêmes écrans, plus le Vestiaire (useStaff).
 */
export function useSupporter(): boolean {
  const c = useMonCompte();
  return c === "supporter" || c === "staff";
}

/** Mon rôle de staff, ou null si je ne suis pas staff. */
export function useStaff(): RoleStaff | null {
  const c = useMonCompte();
  const lu = useSyncExternalStore(abonner, lireMien, () => VIDE);
  return c === "staff" ? (lu.role ?? "orga") : null;
}

/** Les supporters et le staff de la ligue (leur carte se montre sans note). */
export function useNonJoueurs(): readonly NonJoueur[] {
  return useSyncExternalStore(abonner, lireLigue, () => AUCUN);
}

/** Ce nom est-il celui d'un supporter (ou d'un staff) ? */
export function useEstSupporter(nom: string | null | undefined): boolean {
  const liste = useNonJoueurs();
  return !!nom && liste.some((n) => n.name === nom);
}

/** Le rôle de staff de ce nom, ou null. */
export function useStaffDe(nom: string | null | undefined): RoleStaff | null {
  const liste = useNonJoueurs();
  const n = nom ? liste.find((x) => x.name === nom) : undefined;
  return n?.compte === "staff" ? (n.role ?? "orga") : null;
}

/** L'admin donne (ou retire, `role` null) le compte Staff. */
export async function poserStaff(profil: string, role: RoleStaff | null): Promise<{ ok: boolean; raison?: string }> {
  const { error } = await supabase().rpc("poser_staff", { p_profil: profil, p_role: role });
  return error ? { ok: false, raison: error.message } : { ok: true };
}
