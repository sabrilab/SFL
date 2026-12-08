// Stripe pour Bola Plus (Sabri, 16/11/2026 : « je vais devoir connecter mon
// compte Stripe »). Sans dépendance : l'API REST de Stripe par fetch, et la
// signature du webhook vérifiée à la main (HMAC SHA-256, comme le fait la
// bibliothèque officielle). Rien ne s'allume tant que les variables ne sont
// pas posées dans Vercel :
//
//   STRIPE_SECRET_KEY        sk_live_… (ou sk_test_… pour essayer)
//   STRIPE_PRICE_MENSUEL     price_… : le prix mensuel (abonnement, chaque mois)
//   STRIPE_PRICE_ANNUEL      price_… : le prix annuel (abonnement, chaque année)
//   STRIPE_WEBHOOK_SECRET    whsec_… : la clé du webhook /api/stripe/webhook
//   NEXT_PUBLIC_BOLA_PLUS_PAIEMENT=1 : le bouton « S'abonner » remplace « Je suis intéressé »
//
// Aucune table : l'abonnement d'un joueur se lit chez Stripe (recherche par
// metadata.joueur, l'id du compte), si bien qu'aucune migration n'est
// nécessaire pour encaisser. Une table viendra quand l'app devra débloquer
// Bola Plus sans appeler Stripe (avec le ok de Sabri).
//
// Les montants ne sont jamais écrits ici : ils sont dans les prix créés par
// Sabri dans Stripe. lib/sfl/bola-plus.ts reste la source de ce que l'écran
// affiche ; les deux doivent dire la même chose.

import { createHmac, timingSafeEqual } from "node:crypto";
import { STATUTS_COLLECTOR, type Formule } from "@/lib/sfl/bola-plus";

const API = "https://api.stripe.com/v1";

export function stripeBranche(): boolean {
  return !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_PRICE_MENSUEL && !!process.env.STRIPE_PRICE_ANNUEL;
}

export function prixStripe(formule: Formule): string | null {
  return (formule === "annuel" ? process.env.STRIPE_PRICE_ANNUEL : process.env.STRIPE_PRICE_MENSUEL) ?? null;
}

/** Un appel à l'API Stripe, en formulaire (le format de Stripe). */
async function appel<T>(chemin: string, options: { methode?: "GET" | "POST"; corps?: URLSearchParams } = {}): Promise<T> {
  const cle = process.env.STRIPE_SECRET_KEY;
  if (!cle) throw new Error("Stripe n'est pas branché.");
  const r = await fetch(`${API}${chemin}`, {
    method: options.methode ?? "GET",
    headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2025-01-27.acacia" },
    body: options.corps,
    cache: "no-store",
  });
  const json = (await r.json()) as T & { error?: { message?: string } };
  if (!r.ok) throw new Error(json.error?.message ?? `Stripe ${r.status}`);
  return json;
}

/** La page de paiement Stripe (Checkout) pour un abonnement. */
export async function sessionPaiement(o: { formule: Formule; joueur: string; email: string | null; nom: string; origine: string; parcours?: Record<string, string> }): Promise<string> {
  const prix = prixStripe(o.formule);
  if (!prix) throw new Error("Prix Stripe manquant.");
  const corps = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": prix,
    "line_items[0][quantity]": "1",
    client_reference_id: o.joueur,
    "metadata[joueur]": o.joueur,
    "metadata[nom]": o.nom,
    "metadata[formule]": o.formule,
    "subscription_data[metadata][joueur]": o.joueur,
    "subscription_data[metadata][nom]": o.nom,
    "subscription_data[metadata][formule]": o.formule,
    locale: "fr",
    allow_promotion_codes: "true",
    // Avec un code à 100 % (Bola, 07/12 : « ne rien débourser »), aucune carte n'est demandée.
    payment_method_collection: "if_required",
    billing_address_collection: "auto",
    success_url: `${o.origine}/profil/bola-plus?paiement=ok&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${o.origine}/profil/bola-plus?paiement=annule`,
  });
  if (o.email) corps.set("customer_email", o.email);
  // Le parcours avant l'achat (bola-plus-parcours.ts), sur la session et sur l'abonnement : l'admin le relit (ventes).
  for (const [k, v] of Object.entries(o.parcours ?? {})) {
    if (!/^bp_[a-z_]+$/.test(k) || !v) continue;
    corps.set(`metadata[${k}]`, v.slice(0, 480));
    corps.set(`subscription_data[metadata][${k}]`, v.slice(0, 480));
  }
  const s = await appel<{ url: string }>("/checkout/sessions", { methode: "POST", corps });
  return s.url;
}

export interface Abonnement {
  statut: string;
  formule: string | null;
  fin: number | null;
  /** L'id Stripe de l'abonnement (sub_…), pour le désabonnement. */
  id?: string;
  /** Désabonné : l'adhésion s'arrête à `fin`, plus rien n'est prélevé (cancel_at_period_end). */
  resilie?: boolean;
}

/** L'abonnement en cours d'un joueur, lu chez Stripe (le plus récent qui est actif ou en essai). */
export async function abonnementDe(joueur: string): Promise<Abonnement | null> {
  // L'id du compte est un uuid : il ne contient pas d'apostrophe, la requête reste sûre.
  if (!/^[0-9a-f-]{36}$/i.test(joueur)) return null;
  const q = new URLSearchParams({ query: `metadata['joueur']:'${joueur}'`, limit: "10" });
  const r = await appel<{ data: SubVivant[] }>(`/subscriptions/search?${q}`);
  const vivant = r.data.filter((s) => s.status === "active" || s.status === "trialing" || s.status === "past_due").sort((a, b) => b.created - a.created)[0];
  return vivant ? versAbonnement(vivant) : null;
}

type SubVivant = { id: string; status: string; metadata?: Record<string, string>; current_period_end?: number; cancel_at_period_end?: boolean; cancel_at?: number | null; created: number };

function versAbonnement(s: SubVivant): Abonnement {
  return { id: s.id, statut: s.status, formule: s.metadata?.formule ?? null, fin: s.cancel_at ?? s.current_period_end ?? null, resilie: !!s.cancel_at_period_end || !!s.cancel_at };
}

/**
 * Se désabonner, ou revenir sur sa décision (Bola, 08/12 : « c'est une souscription sans engagement ») :
 * l'abonnement du joueur s'arrête à la fin de la période déjà payée (cancel_at_period_end), il reste
 * membre jusque-là et rien n'est plus prélevé. `resilier` à false : l'adhésion continue comme avant.
 * Seul l'abonnement qui porte ce joueur (metadata.joueur) est touché.
 */
export async function changerResiliation(joueur: string, resilier: boolean): Promise<Abonnement | null> {
  const a = await abonnementDe(joueur);
  if (!a?.id) return null;
  const corps = new URLSearchParams({ cancel_at_period_end: resilier ? "true" : "false" });
  const s = await appel<SubVivant & { metadata?: Record<string, string> }>(`/subscriptions/${a.id}`, { methode: "POST", corps });
  if (s.metadata?.joueur !== joueur) throw new Error("Abonnement d'un autre joueur.");
  return versAbonnement(s);
}

/**
 * Au retour de Stripe (?session_id=…) : l'abonnement lu sur la session de paiement elle-même,
 * sans attendre que la recherche Stripe le retrouve (jusqu'à une minute). La session doit être
 * celle du joueur qui demande (client_reference_id), payée ou gratuite (status complete).
 */
export async function abonnementParSession(sessionId: string, joueur: string): Promise<Abonnement | null> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return null;
  const s = await appel<{ client_reference_id?: string | null; status?: string; subscription?: SubVivant | string | null }>(
    `/checkout/sessions/${sessionId}?expand[]=subscription`,
  );
  if (s.client_reference_id !== joueur || s.status !== "complete" || !s.subscription || typeof s.subscription === "string") return null;
  const sub = s.subscription;
  if (!["active", "trialing", "past_due"].includes(sub.status)) return null;
  return versAbonnement(sub);
}

/**
 * Les joueurs abonnés (actif, en essai ou en retard de paiement), pour ne relancer que les autres
 * (relance-bola-plus.ts). Lève une erreur si Stripe ne répond pas : dans le doute, on ne relance personne.
 */
export async function joueursAbonnes(): Promise<Set<string>> {
  type Sub = { id: string; status: string; metadata?: Record<string, string> };
  const ids = new Set<string>();
  let apres: string | null = null;
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({ status: "all", limit: "100" });
    if (apres) q.set("starting_after", apres);
    const r = await appel<{ data: Sub[]; has_more: boolean }>(`/subscriptions?${q}`);
    for (const s of r.data) if (s.metadata?.joueur && ["active", "trialing", "past_due"].includes(s.status)) ids.add(s.metadata.joueur);
    if (!r.has_more || r.data.length === 0) return ids;
    apres = r.data[r.data.length - 1].id;
  }
  throw new Error("Trop d'abonnements à lire.");
}

/** Le webhook vient bien de Stripe ? En-tête « Stripe-Signature: t=…,v1=… », tolérance de 5 minutes. */
export function signatureValide(corps: string, entete: string | null, secret: string, maintenant = Date.now()): boolean {
  if (!entete) return false;
  const parts = Object.fromEntries(entete.split(",").map((p) => p.split("=", 2) as [string, string]));
  const t = Number(parts.t);
  const v1 = entete
    .split(",")
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));
  if (!Number.isFinite(t) || v1.length === 0) return false;
  if (Math.abs(maintenant / 1000 - t) > 300) return false;
  const attendu = createHmac("sha256", secret).update(`${t}.${corps}`).digest();
  return v1.some((sig) => {
    const recu = Buffer.from(sig, "hex");
    return recu.length === attendu.length && timingSafeEqual(recu, attendu);
  });
}

/** Les ventes Bola Plus, pour l'admin : chaque abonnement Stripe qui porte un joueur, du plus récent au plus ancien. */
export async function ventesBolaPlus(): Promise<import("@/lib/sfl/bola-plus-parcours").Vente[]> {
  type Sub = { id: string; status: string; created: number; metadata?: Record<string, string>; items?: { data?: { price?: { unit_amount?: number | null } }[] } };
  const ventes: import("@/lib/sfl/bola-plus-parcours").Vente[] = [];
  let apres: string | null = null;
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ status: "all", limit: "100" });
    if (apres) q.set("starting_after", apres);
    const r = await appel<{ data: Sub[]; has_more: boolean }>(`/subscriptions?${q}`);
    for (const s of r.data) {
      const m = s.metadata ?? {};
      if (!m.joueur) continue;
      ventes.push({
        id: s.id,
        nom: m.nom || "?",
        formule: m.formule || "",
        statut: s.status,
        centimes: s.items?.data?.[0]?.price?.unit_amount ?? 0,
        le: s.created * 1000,
        meta: Object.fromEntries(Object.entries(m).filter(([k]) => k.startsWith("bp_"))),
      });
    }
    if (!r.has_more || r.data.length === 0) break;
    apres = r.data[r.data.length - 1].id;
  }
  return ventes.sort((a, b) => b.le - a.le);
}

/**
 * Les annuels payés, pour le compteur des 100 maillots collector (03/12) : les abonnements Stripe de la
 * formule annuelle qui portent un joueur et qui ont été payés (STATUTS_COLLECTOR : actifs, en retard ou
 * annulés depuis). Par la recherche de Stripe (quelques secondes de retard sur un paiement tout frais).
 */
export async function annuelsPayes(): Promise<number> {
  type Sub = { status: string; metadata?: Record<string, string> };
  const payes: readonly string[] = STATUTS_COLLECTOR;
  let n = 0;
  let suite: string | null = null;
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ query: "metadata['formule']:'annuel'", limit: "100" });
    if (suite) q.set("page", suite);
    const r = await appel<{ data: Sub[]; has_more: boolean; next_page?: string | null }>(`/subscriptions/search?${q}`);
    n += r.data.filter((s) => payes.includes(s.status) && !!s.metadata?.joueur).length;
    if (!r.has_more || !r.next_page) break;
    suite = r.next_page;
  }
  return n;
}

/**
 * Pour les stats du paywall (lib/sfl/bola-plus-stats.ts, 08/12) : les pages de paiement ouvertes par
 * « Rejoindre la SFL » (elles portent metadata.joueur), payées, abandonnées ou encore ouvertes, avec
 * ce qui a été réellement payé (0 avec le code à 100 %). Depuis `depuis` (secondes), 1 000 au plus.
 */
export async function passagesBolaPlus(depuis: number): Promise<import("@/lib/sfl/bola-plus-stats").Passage[]> {
  type S = { id: string; status: string | null; created: number; amount_total: number | null; metadata?: Record<string, string> };
  const passages: import("@/lib/sfl/bola-plus-stats").Passage[] = [];
  let apres: string | null = null;
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ limit: "100", "created[gte]": String(Math.floor(depuis)) });
    if (apres) q.set("starting_after", apres);
    const r = await appel<{ data: S[]; has_more: boolean }>(`/checkout/sessions?${q}`);
    for (const s of r.data) {
      const m = s.metadata ?? {};
      if (!m.joueur) continue;
      passages.push({ joueur: m.joueur, nom: m.nom || "?", formule: m.formule || "", statut: s.status ?? "", centimes: s.amount_total ?? 0, le: s.created * 1000 });
    }
    if (!r.has_more || r.data.length === 0) break;
    apres = r.data[r.data.length - 1].id;
  }
  return passages;
}

/** Pour les stats du paywall : chaque abonnement Stripe qui porte un joueur, avec d'où il est arrivé (bp_source). */
export async function abosBolaPlus(): Promise<import("@/lib/sfl/bola-plus-stats").Abo[]> {
  type Sub = { id: string; status: string; created: number; metadata?: Record<string, string>; items?: { data?: { price?: { unit_amount?: number | null } }[] } };
  const abos: import("@/lib/sfl/bola-plus-stats").Abo[] = [];
  let apres: string | null = null;
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ status: "all", limit: "100" });
    if (apres) q.set("starting_after", apres);
    const r = await appel<{ data: Sub[]; has_more: boolean }>(`/subscriptions?${q}`);
    for (const s of r.data) {
      const m = s.metadata ?? {};
      if (!m.joueur) continue;
      abos.push({ joueur: m.joueur, nom: m.nom || "?", formule: m.formule || "", statut: s.status, centimes: s.items?.data?.[0]?.price?.unit_amount ?? 0, source: m.bp_source || "direct", le: s.created * 1000 });
    }
    if (!r.has_more || r.data.length === 0) break;
    apres = r.data[r.data.length - 1].id;
  }
  return abos;
}
