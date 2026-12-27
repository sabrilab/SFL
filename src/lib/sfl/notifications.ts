"use client";

// Les notifications sur le téléphone, côté joueur : savoir si ce téléphone
// peut les recevoir, les activer (la permission du système, puis
// l'abonnement auprès du service de push), et laisser l'abonnement en base
// (table push_abonnements) pour que l'admin puisse envoyer.
//
// Sur iPhone, Safari ne les propose qu'à une app ouverte depuis l'écran
// d'accueil (iOS 16.4 et plus) : dans Safari même, PushManager n'existe pas.
//
// Ce que le joueur répond à la demande va au journal d'usage (kind
// 'notifs') : activées, refusées ou laissées, et d'où (l'invitation de
// l'ouverture, les Réglages, le Vestiaire), et l'état de son téléphone une
// fois par jour. La page Activité en tire combien les activent quand on le
// leur propose, et pourquoi les autres ne les ont pas.

import { logActivity } from "@/lib/sfl/activity";
import { lireEnvironnement } from "@/lib/pwa/environnement";
import { supabase } from "@/lib/supabase";

export type EtatNotifications =
  /** Ce navigateur ne sait pas faire. */
  | "indisponible"
  /** Le serveur n'a pas encore sa clé (VAPID_PRIVATE_KEY). */
  | "bientot"
  /** iPhone dans Safari : il faut d'abord ajouter Bola à l'écran d'accueil. */
  | "a-installer"
  /** Refusées dans les réglages du téléphone. */
  | "refusees"
  | "actives"
  | "inactives";

function pushPossible(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function etatNotifications(): Promise<EtatNotifications> {
  if (typeof window === "undefined") return "indisponible";
  if (!pushPossible()) {
    const env = lireEnvironnement();
    return env.systeme === "ios" && !env.installee ? "a-installer" : "indisponible";
  }
  if (Notification.permission === "denied") return "refusees";
  if (!(await notificationsBranchees())) return "bientot";
  if (Notification.permission !== "granted") return "inactives";
  const reg = await navigator.serviceWorker.getRegistration();
  const abo = await reg?.pushManager.getSubscription();
  return abo ? "actives" : "inactives";
}

/** Vrai si le serveur sait envoyer (sa clé VAPID est posée). */
export async function notificationsBranchees(): Promise<boolean> {
  try {
    return (await fetch("/api/push/cle")).ok;
  } catch {
    return false;
  }
}

/** La clé publique VAPID du serveur, en octets. */
async function cleServeur(): Promise<Uint8Array<ArrayBuffer>> {
  const r = await fetch("/api/push/cle");
  const { cle } = (await r.json().catch(() => ({}))) as { cle?: string };
  if (!r.ok || !cle) throw new Error("Notifications pas encore branchées.");
  const b64 = cle.replace(/-/g, "+").replace(/_/g, "/");
  const brut = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const octets = new Uint8Array(new ArrayBuffer(brut.length));
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i);
  return octets;
}

// PostgREST (PGRST202) ou Postgres (42883) : la fonction n'existe pas.
const FONCTION_ABSENTE = new Set(["PGRST202", "42883"]);

async function enregistrer(abo: PushSubscription): Promise<boolean> {
  const json = abo.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false;
  const { data } = await supabase().auth.getSession();
  if (!data.session) return false;
  const { endpoint } = json;
  const { p256dh, auth } = json.keys;
  // push_abonner reprend le téléphone à l'ancien compte, ce que la règle de la table refuse (27/12/2026).
  const r = await supabase().rpc("push_abonner", { adresse: endpoint, cle_p256dh: p256dh, cle_auth: auth });
  if (!r.error) return r.data === true;
  if (!FONCTION_ABSENTE.has(r.error.code)) return false;
  // Une base pas encore migrée (aperçu) : comme avant.
  const { error } = await supabase()
    .from("push_abonnements")
    .upsert({ endpoint, p256dh, auth, user_id: data.session.user.id }, { onConflict: "endpoint" });
  return !error;
}

/** Où le joueur a vu la demande : l'invitation de l'ouverture, les Réglages, le Vestiaire. */
export type OuNotifs = "ouverture" | "reglages" | "vestiaire";

/** Le journal de la demande : proposée, puis activées, refusées, laissées ou plus tard. */
export function noterNotifs(geste: "proposee" | EtatNotifications | "plus-tard", ou: OuNotifs) {
  logActivity("notifs", { meta: { geste, ou } });
}

/**
 * L'état des notifications sur ce téléphone, noté à l'ouverture une fois par
 * jour (et quand il change) : la page Activité en tire pourquoi un joueur
 * n'est pas joignable (Bola pas installée sur iPhone, refusées…).
 */
export function noterEtatNotifs(etat: EtatNotifications, nom: string) {
  try {
    const cle = `sfl-notifs-etat-${nom}-${new Date().toISOString().slice(0, 10)}`;
    if (localStorage.getItem(cle) === etat) return;
    localStorage.setItem(cle, etat);
  } catch {
    // Stockage refusé : noté à chaque ouverture, sans mal.
  }
  logActivity("notifs", { meta: { geste: "etat", etat } });
}

/**
 * Demande la permission puis abonne ce téléphone. À appeler sur un geste du
 * joueur (un toucher) : iOS refuse la demande autrement.
 */
export async function activerNotifications(ou: OuNotifs): Promise<EtatNotifications> {
  const etat = await demander().catch((e: unknown) => {
    noterNotifs("inactives", ou);
    throw e;
  });
  noterNotifs(etat, ou);
  return etat;
}

async function demander(): Promise<EtatNotifications> {
  if (!pushPossible()) return etatNotifications();
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "refusees" : "inactives";
  const reg = await navigator.serviceWorker.ready;
  const abo =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await cleServeur() }));
  return (await enregistrer(abo)) ? "actives" : "inactives";
}

/**
 * À l'ouverture : un téléphone déjà abonné redonne son abonnement (le
 * navigateur peut l'avoir renouvelé, ou un autre joueur s'est connecté sur
 * ce téléphone). Sans permission, ne demande rien.
 */
export async function rafraichirAbonnement(): Promise<void> {
  if (!pushPossible() || Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker.getRegistration();
  const abo = await reg?.pushManager.getSubscription();
  if (abo) await enregistrer(abo);
}
