// Ce que les routes de comptes partagent côté SERVEUR : le client Supabase à
// clé secrète, la liste des pseudos et des noms déjà pris, et les noms des
// joueurs Bola (que l'admin ne donne pas à un nouveau joueur de l'effectif).
//
// La clé secrète n'existe que dans les variables de Vercel (production) et ne
// part jamais au navigateur. Sans elle, les routes répondent « fermé ».
//
// Elle passe outre la RLS : chaque route qui l'utilise décide elle-même qui
// est admin, par estAdmin, et seulement par lui. Un admin qui doit encore
// changer son mot de passe n'y est pas admin (04/11/2026), comme en base.
// estMembre est le pendant d'est_membre() : matchs/notifier l'exige de
// l'organisateur, comme la base pour annuler, modifier ou inviter.
//
// Les deux sont fermés par défaut : une panne passagère de lecture répond
// non, et la route refuse (« Réservé à l'admin. », par exemple) le temps que
// la base revienne. Rien ne reste bloqué (aucun cron ne passe par eux) : il
// suffit de refaire le geste. Choix voulu : mieux vaut un faux refus qu'un
// compte verrouillé qui passe.

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { lireMotDePasseAChanger } from "@/lib/server/mot-de-passe-a-changer";
import { ACCOUNTS } from "@/lib/sfl/auth/accounts";
import type { JoueurBola } from "@/lib/sfl/joueurs-bola";
import { username } from "@/lib/sfl/usernames";
import { lireEffectifServeur } from "./saison-serveur.server";

const SUPABASE_URL =
  process.env.SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "https://tpfusliksgxcvfrodchk.supabase.co";
const SECRET = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

export function serveur(): SupabaseClient | null {
  if (!SECRET) return null;
  return createClient(SUPABASE_URL, SECRET, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** L'utilisateur qui appelle, d'après son jeton (« Authorization: Bearer … »). */
export async function appelant(sb: SupabaseClient, req: Request): Promise<User | null> {
  const jeton = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!jeton) return null;
  const { data, error } = await sb.auth.getUser(jeton);
  return error ? null : data.user;
}

/**
 * Admin de la ligue ? Lu dans profiles, jamais dans le jeton ni ses
 * métadonnées. Comme is_league_admin() en base : pas tant qu'il doit encore
 * changer son mot de passe (une ligne dans mot_de_passe_a_changer, d'origine
 * ou provisoire). Fermé par défaut : une erreur de lecture répond non (le
 * journal ne garde que le code) ; seule une base sans la table (aperçu pas
 * encore migré) s'en tient à profiles.is_admin, comme avant.
 */
export async function estAdmin(sb: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await sb.from("profiles").select("is_admin").eq("id", id).maybeSingle();
  if (error) {
    console.error("[admin] profiles", error.code);
    return false;
  }
  if (!(data as { is_admin?: boolean } | null)?.is_admin) return false;
  const aChanger = await lireMotDePasseAChanger(sb, [id], "[admin]");
  return !!aChanger && !aChanger.has(id);
}

/**
 * Membre de la ligue ? Le pendant serveur d'est_membre() : un compte validé
 * (profiles.valide), pas tant qu'il doit encore changer son mot de passe.
 * Fermé par défaut comme estAdmin ; seule une base sans la table s'en tient
 * à profiles.valide.
 */
export async function estMembre(sb: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await sb.from("profiles").select("valide").eq("id", id).maybeSingle();
  if (error) {
    console.error("[membre] profiles", error.code);
    return false;
  }
  if (!(data as { valide?: boolean } | null)?.valide) return false;
  const aChanger = await lireMotDePasseAChanger(sb, [id], "[membre]");
  return !!aChanger && !aChanger.has(id);
}

/**
 * A-t-il choisi son mot de passe ? Le pendant serveur de
 * mot_de_passe_choisi() : non tant qu'une ligne l'attend dans
 * mot_de_passe_a_changer (d'origine ou provisoire). Le verrou SEUL, sans
 * profiles.valide : pour les routes qui ne demandaient que la session
 * (joueurs Bola compris), et pour celles qui lisent déjà valide avec
 * d'autres colonnes (08/11/2026). Fermé par défaut comme estMembre ; une
 * base sans la table laisse passer, comme avant.
 */
export async function motDePasseChoisi(sb: SupabaseClient, id: string): Promise<boolean> {
  const aChanger = await lireMotDePasseAChanger(sb, [id], "[session]");
  return !!aChanger && !aChanger.has(id);
}

/** Pseudos qu'aucun joueur ne peut prendre : la ligue et ses services. */
const RESERVES = ["admin", "sfl", "bola", "ligue", "support"];

/**
 * Identifiants et noms déjà pris : comptes, effectif, et comptes prévus.
 * `sauf` : le joueur qui demande (son propre pseudo ne compte pas comme pris).
 */
export async function dejaPris(sb: SupabaseClient, sauf?: string) {
  // nom_affiche : le nom que l'app montre (voir /api/identite). Avant la
  // migration de la base (aperçus), la colonne n'existe pas encore.
  let { data: profils, error } = await sb.from("profiles").select("id, name, username, nom_affiche");
  if (error) ({ data: profils, error } = await sb.from("profiles").select("id, name, username"));
  if (error) throw error;
  const roster = ((await lireEffectifServeur(sb)) ?? []).map((r) => r.name);
  const liste = ((profils ?? []) as { id: string; name: string; username: string; nom_affiche?: string | null }[]).filter(
    (p) => p.id !== sauf
  );
  const moi = ((profils ?? []) as { id: string; name: string }[]).find((p) => p.id === sauf);

  const pseudos = new Set<string>();
  for (const p of liste) pseudos.add(p.username.replace(/^@/, "").toLowerCase());
  // Les comptes prévus par l'admin, même pas encore créés côté serveur : leur
  // identifiant leur est réservé. Un joueur garde le droit de revenir au sien.
  for (const a of ACCOUNTS) if (a.name !== moi?.name) pseudos.add(a.user);
  for (const n of roster) if (n !== moi?.name) pseudos.add(username(n).slice(1));
  for (const r of RESERVES) pseudos.add(r);

  const noms = new Set<string>();
  for (const p of liste) {
    noms.add(p.name.toLowerCase());
    if (p.nom_affiche) noms.add(p.nom_affiche.toLowerCase());
  }
  for (const n of roster) noms.add(n.toLowerCase());
  for (const a of ACCOUNTS) noms.add(a.name.toLowerCase());
  return { pseudos, noms };
}

const cleNom = (s: string) => s.trim().toLowerCase();

/**
 * Les joueurs Bola : venus seuls, par un parrain ou par un lien d'équipe
 * (parrainages), absents de l'effectif (sans tenir compte de la casse, comme
 * joueur_sfl en base). Un compte pas fini (Google, Apple) n'en est pas un.
 */
async function profilsBola(sb: SupabaseClient): Promise<{ profils: ProfilBola[]; parrains: Map<string, string>; noms: Map<string, string> }> {
  const { data: filleuls, error } = await sb.from("parrainages").select("filleul, parrain");
  if (error) throw error;
  const venus = (filleuls ?? []) as { filleul: string; parrain: string | null }[];
  const vide = { profils: [], parrains: new Map<string, string>(), noms: new Map<string, string>() };
  if (venus.length === 0) return vide;
  // Une base pas encore migrée (aperçus) n'a pas toutes ces colonnes.
  let lu = await sb.from("profiles").select("id, name, username, nom_affiche, created_at, pseudo_a_choisir, compte");
  if (lu.error) lu = (await sb.from("profiles").select("id, name, username, created_at")) as typeof lu;
  if (lu.error) throw lu.error;
  const profils = (lu.data ?? []) as unknown as ProfilBola[];
  const roster = new Set(((await lireEffectifServeur(sb)) ?? []).map((r) => cleNom(r.name)));
  const ids = new Set(venus.map((v) => v.filleul));
  return {
    profils: profils.filter((p) => ids.has(p.id) && !roster.has(cleNom(p.name))),
    parrains: new Map(venus.flatMap((v) => (v.parrain ? [[v.filleul, v.parrain] as const] : []))),
    noms: new Map(profils.map((p) => [p.id, p.nom_affiche || p.name])),
  };
}

interface ProfilBola {
  id: string;
  name: string;
  username: string;
  nom_affiche?: string | null;
  created_at?: string | null;
  pseudo_a_choisir?: boolean | null;
  compte?: string | null;
}

/**
 * Les noms (en minuscules : nom et nom affiché) des joueurs Bola. Un joueur
 * que l'admin ajoute à l'effectif sous l'un de ces noms prendrait le compte de
 * ce joueur Bola, et toute sa SFL avec (28/10/2026).
 */
export async function nomsJoueursBola(sb: SupabaseClient): Promise<Map<string, string>> {
  const noms = new Map<string, string>();
  for (const p of (await profilsBola(sb)).profils) {
    noms.set(p.name.toLowerCase(), p.id);
    if (p.nom_affiche) noms.set(p.nom_affiche.toLowerCase(), p.id);
  }
  return noms;
}

/** Les joueurs Bola avec de quoi les reconnaître (Admin → Joueurs), les derniers inscrits d'abord. */
export async function listeJoueursBola(sb: SupabaseClient): Promise<JoueurBola[]> {
  const { profils, parrains, noms } = await profilsBola(sb);
  const finis = profils.filter((p) => !p.pseudo_a_choisir);
  if (finis.length === 0) return [];
  // La fiche (prénom, nom, poste) aide à le reconnaître : illisible, la liste reste.
  const { data } = await sb.from("fiches").select("player_id, prenom, nom, poste").in("player_id", finis.map((p) => p.id));
  const fiches = new Map(((data ?? []) as { player_id: string; prenom: string | null; nom: string | null; poste: string | null }[]).map((f) => [f.player_id, f]));
  return finis
    .map((p) => {
      const f = fiches.get(p.id);
      const parrain = parrains.get(p.id);
      return {
        id: p.id,
        name: p.name,
        username: p.username,
        affiche: p.nom_affiche ?? null,
        prenom: f?.prenom ?? null,
        nom: f?.nom ?? null,
        poste: f?.poste ?? null,
        compte: p.compte ?? null,
        inscritLe: p.created_at ?? null,
        parrain: parrain ? (noms.get(parrain) ?? null) : null,
      };
    })
    .sort((a, b) => (b.inscritLe ?? "").localeCompare(a.inscritLe ?? ""));
}
