// Ce que le joueur a déjà rangé à l'ouverture, sur tous ses appareils
// (Bola, 12/12/2026 : « quand j'ouvre l'application sur n'importe quel
// support, ça peut être la tablette, le téléphone, l'ordinateur, je reçois
// tout le temps les mêmes notifications […] il faut que tu arrêtes ça »).
//
// Le « Plus tard » des invitations (invitations.ts), l'annonce des divisions
// vue (divisions-annonce.ts), l'annonce d'arbitre ou de coach (annonce-arbitre.tsx),
// « Ton premier match » du jour (activation.ts) et les rappels Bola Plus du
// jour (bola-plus-rappels.tsx) restent des clés du localStorage, lues comme
// avant ; mais chaque écriture part aussi dans la base (table rangements,
// fonction ranger(), supabase/schema.sql), et l'ouverture les rapatrie
// (rapatrierRangements, invitation-carte.tsx) avant de rien décider. Un
// écran rangé sur la tablette ne revient donc ni sur le téléphone, ni sur
// l'ordinateur, ni après une reconnexion qui a vidé le navigateur.
//
// Depuis le 14/12 (Bola : « des notifications que le joueur voit […] elles
// sont persistantes […] quand le joueur l'a vu, il faut les enlever », par
// exemple « quand on est en division 1 ») : la révélation des divisions du
// dimanche (« Tu restes en D1 ») et chaque nouvelle carte révélée
// (nouvelle-carte.tsx) se rangent ici aussi. Vues sur un appareil, elles ne
// reviennent plus sur les autres. Le paywall, lui, reste visible : il n'est
// pas une annonce et n'a pas de clé ici.
//
// Les valeurs sont des instants (Date.now()), des jours (« 2026-12-12 ») ou
// des dates ISO : la plus récente gagne. Sans base (aperçu, hors ligne), rien
// ne change : le téléphone se souvient seul, comme avant.

import { supabase } from "@/lib/supabase";

/** Les clés du téléphone qui se partagent entre appareils (elles finissent toutes par le nom du joueur). */
const PREFIXES = [
  "sfl-invitation-",
  "sfl-annonce-divisions-",
  "sfl-annonce-arbitre-",
  "sfl-annonce-carte-",
  "bola-premier-match-vu-",
  "bola-plus-bandeau-",
  "bola-plus-ouverture-",
  "sfl-bilan-divisions-",
  "sfl-carte-vue-",
  "sfl-badge-vu-",
];

const partagee = (cle: string) => PREFIXES.some((p) => cle.startsWith(p));

/** La plus récente des deux valeurs : nombres comparés en nombres, le reste (jours, ISO) en texte. */
export function plusRecente(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  const na = Number(a);
  const nb = Number(b);
  if (Number.isFinite(na) && Number.isFinite(nb) && a.trim() !== "" && b.trim() !== "") return nb > na ? b : a;
  return b > a ? b : a;
}

function lire(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}

async function envoyer(p: Record<string, string>): Promise<void> {
  const tout = Object.entries(p);
  if (!tout.length) return;
  try {
    const { data } = await supabase().auth.getSession();
    if (!data.session) return;
    // ranger() refuse un envoi de plus de 4 ko : par paquets.
    for (let i = 0; i < tout.length; i += PAQUET) await supabase().rpc("ranger", { p: Object.fromEntries(tout.slice(i, i + PAQUET)) });
  } catch {
    /* hors ligne, ou base pas encore migrée : le téléphone se souvient seul */
  }
}

const PAQUET = 30;

/** Écrit sur ce téléphone, et dans la base pour les autres appareils du joueur. */
export function ranger(cle: string, valeur: string): void {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    /* stockage interdit : la base s'en souviendra */
  }
  if (partagee(cle)) void envoyer({ [cle]: valeur });
}

/** Plusieurs d'un coup (les badges vus) : un seul envoi par paquet. */
export function rangerTout(p: Record<string, string>): void {
  const partagees: Record<string, string> = {};
  for (const [cle, valeur] of Object.entries(p)) {
    try {
      localStorage.setItem(cle, valeur);
    } catch {}
    if (partagee(cle)) partagees[cle] = valeur;
  }
  void envoyer(partagees);
}

/**
 * À l'ouverture : ce que les autres appareils ont rangé arrive sur celui-ci,
 * et ce que celui-ci avait rangé seul (avant le 12/12, ou hors ligne) part
 * dans la base. Ne lève jamais.
 */
export function rapatrierRangements(nom: string): Promise<void> {
  // Plusieurs écrans de l'ouverture le demandent au même instant (les
  // invitations, la cérémonie des cartes) : une seule lecture de la base.
  const t = Date.now();
  if (dernier && dernier.nom === nom && t - dernier.t < 10_000) return dernier.p;
  const p = rapatrier(nom);
  dernier = { nom, t, p };
  return p;
}

let dernier: { nom: string; t: number; p: Promise<void> } | null = null;

async function rapatrier(nom: string): Promise<void> {
  try {
    const { data: auth } = await supabase().auth.getSession();
    const uid = auth.session?.user.id;
    if (!uid) return;
    const { data, error } = await supabase().from("rangements").select("data").eq("user_id", uid).maybeSingle();
    if (error) return;
    const base = ((data as { data?: Record<string, unknown> } | null)?.data ?? {}) as Record<string, unknown>;
    for (const [cle, v] of Object.entries(base)) {
      if (!partagee(cle) || typeof v !== "string") continue;
      const ici = lire(cle);
      if (plusRecente(ici, v) !== ici) {
        try {
          localStorage.setItem(cle, v);
        } catch {}
      }
    }
    const aEnvoyer: Record<string, string> = {};
    const fin = `-${nom}`;
    for (let i = 0; i < localStorage.length; i++) {
      const cle = localStorage.key(i);
      if (!cle || !partagee(cle) || !cle.endsWith(fin)) continue;
      const ici = lire(cle);
      const la = typeof base[cle] === "string" ? (base[cle] as string) : null;
      if (ici !== null && plusRecente(la, ici) !== la) aEnvoyer[cle] = ici;
    }
    await envoyer(aEnvoyer);
    window.dispatchEvent(new Event("bola-plus-rappels"));
  } catch {
    /* rien à rapatrier */
  }
}
