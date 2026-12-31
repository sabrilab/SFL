"use client";

// Les cartes Coach et Arbitre d'un joueur (Bola, 31/12/2026 : « j'aimerais la
// possibilité, dans l'espace admin, côté joueur, de lui attribuer une nouvelle
// carte qui débloquera coach. Pareil pour arbitre »).
//
// Le joueur reste joueur : sa carte, ses points, son classement n'en savent
// rien. Ce n'est ni l'arbitre neutre de la ligue (profiles.arbitre,
// arbitres.ts), ni un compte Staff. La carte ouvre une place, celle de coach
// ou d'arbitre, et seulement là où rien ne compte : un match sans classement,
// un concept (concepts.ts, onze.ts). « Les conflits d'intérêts pour les
// classements […], ça ne doit pas intervenir » : un match de la ligue garde
// ses arbitres neutres, qui ne jouent pas.
//
// En base : public.cartes_role (supabase/schema.sql), que l'admin seul écrit.
// Relu au lancement et au retour sur l'app, gardé en cache, comme les
// arbitres. Un aperçu lit la même base sans la table : les cartes données y
// restent sur l'appareil.

import { supabase } from "@/lib/supabase";
import { idDe } from "./comptes";
import { isArbitre } from "./hidden";
import { aujourdhuiIso } from "./matchs";
import { ARBITRE, CAMPS, cleDe, lirePlaces, placeDe, placesPrises, type Places } from "./onze";

export const ROLES_DE_CARTE = ["coach", "arbitre"] as const;
export type RoleDeCarte = (typeof ROLES_DE_CARTE)[number];
export const NOM_DU_ROLE: Record<RoleDeCarte, string> = { coach: "Coach", arbitre: "Arbitre" };

export interface CarteRole {
  /** Son nom de saison. */
  nom: string;
  role: RoleDeCarte;
  /** Quand l'admin l'a donnée. */
  le: string;
}

export interface EtatCartesRole {
  cartes: CarteRole[];
  /** Les matchs tenus dans chaque rôle, par nom. */
  matchs: Record<RoleDeCarte, Record<string, number>>;
}

/* ─────────────────────────────── La règle ─────────────────────────────── */

/** Le rôle que demande une place du 11 contre 11 ; null pour un numéro. */
export const roleDeLaPlace = (cle: string | null): RoleDeCarte | null =>
  cle === ARBITRE ? "arbitre" : CAMPS.some((camp) => cle === cleDe(camp, "C")) ? "coach" : null;

/** Ceux qu'un geste assoit coach ou arbitre sans la carte. Qui l'était déjà avant le geste le reste. */
export function cartesManquantes(avant: Places, apres: Places, peutTenir: (nom: string, role: RoleDeCarte) => boolean): { nom: string; role: RoleDeCarte }[] {
  return placesPrises(apres).flatMap(([cle, nom]) => {
    const role = roleDeLaPlace(cle);
    return role && roleDeLaPlace(placeDe(avant, nom)) !== role && !peutTenir(nom, role) ? [{ nom, role }] : [];
  });
}

/** Les matchs tenus dans chaque rôle : une feuille par match. */
export function compterMatchs(feuilles: Places[]): EtatCartesRole["matchs"] {
  const matchs: EtatCartesRole["matchs"] = { coach: {}, arbitre: {} };
  for (const [cle, nom] of feuilles.flatMap(placesPrises)) {
    const role = roleDeLaPlace(cle);
    if (role) matchs[role][nom] = (matchs[role][nom] ?? 0) + 1;
  }
  return matchs;
}

/* ─────────────────────────────── L'état ─────────────────────────────── */

export const CARTES_ROLE_EVENT = "sfl-cartes-role";
const CACHE_KEY = "sfl-cartes-role";
export const AUCUNE_CARTE: EtatCartesRole = { cartes: [], matchs: compterMatchs([]) };

const PRODUCTION = process.env.NEXT_PUBLIC_BOLA_ENV === "production";
/** PostgREST : la table n'existe pas encore (un aperçu, avant la mise en ligne). */
const sansTable = (code?: string) => !PRODUCTION && (code === "PGRST205" || code === "42P01");

const hasWindow = () => typeof window !== "undefined" && !!window.localStorage;

let etat: EtatCartesRole | null = null;

/** L'état connu (le cache, tant que la base n'a pas répondu). */
export function etatCartesRole(): EtatCartesRole {
  if (etat || !hasWindow()) return etat ?? AUCUNE_CARTE;
  etat = AUCUNE_CARTE;
  try {
    const brut = window.localStorage.getItem(CACHE_KEY);
    if (brut) etat = { ...AUCUNE_CARTE, ...(JSON.parse(brut) as EtatCartesRole) };
  } catch {}
  return etat;
}

function ecrire(next: EtatCartesRole) {
  if (JSON.stringify(next) === JSON.stringify(etatCartesRole())) return;
  etat = next;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {}
  window.dispatchEvent(new Event(CARTES_ROLE_EVENT));
}

/** Sa carte de coach ou d'arbitre, s'il l'a. */
export const carteRoleDe = (nom: string, role: RoleDeCarte) => etatCartesRole().cartes.find((c) => c.nom === nom && c.role === role) ?? null;

/** Il peut tenir ce rôle : il en a la carte, c'est un arbitre de la ligue, ou il n'a pas de compte où la recevoir (un coach venu d'ailleurs). */
export const peutTenir = (nom: string, role: RoleDeCarte) => !!carteRoleDe(nom, role) || (role === "arbitre" && isArbitre(nom)) || !idDe(nom);

/* ─────────────────────────────── La base ─────────────────────────────── */

type Un<T> = T | T[] | null;
const seul = <T,>(x: Un<T>): T | null => (Array.isArray(x) ? (x[0] ?? null) : x);

/** Une lecture commencée avant une écriture, ou avant une autre lecture, ne dit plus rien. */
let demande = 0;

/** Relit les cartes données et les matchs tenus : ceux des concepts passés, équipes publiées. */
export async function rafraichirCartesRole(): Promise<void> {
  if (!hasWindow()) return;
  const n = ++demande;
  try {
    const sb = supabase();
    const [cartes, feuilles] = await Promise.all([
      sb.from("cartes_role").select("role, donnee_le, profiles ( name )").order("donnee_le"),
      sb.from("concept_feuilles").select("places, concepts!inner ( jour )").eq("publiee", true).lt("concepts.jour", aujourdhuiIso()),
    ]);
    if (n !== demande) return;
    const connu = etatCartesRole();
    ecrire({
      // Pas encore membre, hors ligne, ou un aperçu sans la table : on garde ce qu'on a.
      cartes: cartes.error
        ? connu.cartes
        : (cartes.data as unknown as { role: RoleDeCarte; donnee_le: string; profiles: Un<{ name: string }> }[]).flatMap((c) => {
            const nom = seul(c.profiles)?.name;
            return nom ? [{ nom, role: c.role, le: c.donnee_le }] : [];
          }),
      matchs: feuilles.error ? connu.matchs : compterMatchs((feuilles.data as { places: unknown }[]).map((f) => lirePlaces(f.places))),
    });
  } catch {
    // Hors ligne : le cache suffit.
  }
}

/**
 * L'admin donne une carte, ou la reprend : affiché tout de suite, écrit
 * derrière ; la base refuse, on revient en arrière. Renvoie un message
 * d'erreur, ou null.
 */
export async function poserCarteRole(nom: string, role: RoleDeCarte, donnee: boolean): Promise<string | null> {
  const id = idDe(nom);
  if (!id) return "Ce joueur n'a pas encore de compte accepté.";
  const avant = carteRoleDe(nom, role);
  if (!!avant === donnee) return null;
  const poser = (carte: CarteRole | null) => {
    demande++;
    const e = etatCartesRole();
    ecrire({ ...e, cartes: [...e.cartes.filter((c) => c.nom !== nom || c.role !== role), ...(carte ? [carte] : [])] });
  };
  poser(donnee ? { nom, role, le: new Date().toISOString() } : null);
  try {
    const table = supabase().from("cartes_role");
    const { error } = donnee
      ? await table.upsert({ player_id: id, role }, { onConflict: "player_id,role", ignoreDuplicates: true })
      : await table.delete().eq("player_id", id).eq("role", role);
    if (sansTable(error?.code)) return null;
    if (error) throw error;
    // Une règle RLS qui refuse un retrait ne lève rien : la relecture le dit.
    await rafraichirCartesRole();
    return !!carteRoleDe(nom, role) === donnee ? null : "Pas enregistré. Réessaie.";
  } catch {
    poser(avant);
    return "Pas enregistré. Réessaie.";
  }
}
