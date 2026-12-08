"use client";

// Suis-je abonné à Bola Plus (l'adhésion SFL) ? Lu chez Stripe
// (/api/bola-plus/statut), une fois par visite tant que la réponse est « oui ».
//
// Bola, 08/12 : « une fois que les joueurs ont payé, tu n'affiches plus le
// paywall ». Toutes les entrées (feuille du jour, capsule, tuile, bouton
// « Rejoindre », verrou de « Je viens ») lisent ce même hook.
//
// - « oui » se garde pour la visite, et sur le téléphone (CLE_MEMBRE) pour que
//   la feuille ne s'ouvre pas une seconde avant la réponse de Stripe ;
// - « non » se relit à chaque page : Stripe met parfois une minute à retrouver
//   un abonnement tout neuf, un joueur qui vient de payer ne reste pas bloqué ;
// - au retour de Stripe (?paiement=ok&session_id=…), on relit tout de suite,
//   sur la session de paiement elle-même (statut/route.ts) ;
// - Stripe pas branché ou injoignable : null (on ne sait pas, personne bloqué).

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/hooks/use-session";

export type Abonnement = { abonne: true; formule: string | null } | { abonne: false } | null;

let lu: Promise<Abonnement> | null = null;

async function lire(session: string | null): Promise<Abonnement> {
  try {
    const { data } = await supabase().auth.getSession();
    const jeton = data.session?.access_token;
    if (!jeton) return null;
    // Borné : une réponse qui ne vient pas vaut « on ne sait pas » (personne n'est privé de rien).
    const r = await fetch(`/api/bola-plus/statut${session ? `?session=${encodeURIComponent(session)}` : ""}`, { headers: { Authorization: `Bearer ${jeton}` }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const json = (await r.json()) as { abonne?: boolean; branche?: boolean; formule?: string | null };
    if (json.branche === false) return null;
    return json.abonne === true ? { abonne: true, formule: json.formule ?? null } : { abonne: false };
  } catch {
    return null;
  }
}

const cleMembre = (nom: string) => `bola-plus-membre-${nom}`;

export function membreGarde(nom: string | null): boolean {
  if (!nom) return false;
  try {
    return localStorage.getItem(cleMembre(nom)) === "1";
  } catch {
    return false;
  }
}

// « non » se garde aussi (Bola, 08/12 : un non-adhérent voit l'app comme un joueur Bola, use-vue-bola.ts) :
// seulement pour l'attente de Stripe, jamais pour bloquer. La réponse de Stripe passe toujours devant.
const cleNon = (nom: string) => `bola-plus-non-${nom}`;

/** Stripe a déjà dit « non » à ce téléphone (à défaut de mieux, le temps qu'il réponde). */
export function nonGarde(nom: string | null): boolean {
  if (!nom) return false;
  try {
    return localStorage.getItem(cleNon(nom)) === "1";
  } catch {
    return false;
  }
}

function garder(nom: string, oui: boolean) {
  try {
    if (oui) {
      localStorage.setItem(cleMembre(nom), "1");
      localStorage.removeItem(cleNon(nom));
    } else {
      localStorage.removeItem(cleMembre(nom));
      localStorage.setItem(cleNon(nom), "1");
    }
  } catch {}
}

/**
 * L'état de l'abonnement : "chargement" tant que Stripe n'a pas répondu (et
 * que le téléphone ne sait rien), puis l'abonnement ou null.
 * `actif` à false : ne rien lire (le joueur ne voit pas Bola Plus).
 */
export function useAbonne(actif = true): Abonnement | "chargement" {
  const session = useSession();
  const nom = session?.name ?? null;
  // Un membre gardé sur le téléphone l'est dès le premier rendu : jamais une image de la vue Bola (use-vue-bola.ts).
  const [etat, setEtat] = useState<Abonnement | "chargement">(() => (actif && membreGarde(nom) ? { abonne: true, formule: null } : "chargement"));

  useEffect(() => {
    if (!actif || !nom) return;
    let fini = false;
    if (membreGarde(nom)) Promise.resolve().then(() => !fini && setEtat((e) => (e === "chargement" ? { abonne: true, formule: null } : e)));
    let session: string | null = null;
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get("paiement") === "ok") {
        lu = null;
        session = q.get("session_id");
        // Il revient de payer : pas de « non » gardé pendant qu'on relit.
        try {
          localStorage.removeItem(cleNon(nom));
        } catch {}
      }
    } catch {}
    lu ??= lire(session);
    const ici = lu;
    ici.then((a) => {
      // « non » ou Stripe muet : relu au plus une fois par minute, pas à chaque composant qui le demande
      // (le retour de paiement, ?paiement=ok, relit tout de suite).
      if (a?.abonne !== true)
        setTimeout(() => {
          if (lu === ici) lu = null;
        }, 60_000);
      if (a) garder(nom, a.abonne);
      // Stripe muet : ce que le téléphone sait déjà vaut mieux que rien.
      if (!fini) setEtat(a ?? (membreGarde(nom) ? { abonne: true, formule: null } : null));
    });
    return () => {
      fini = true;
    };
  }, [actif, nom]);

  if (!actif || !nom) return null;
  return etat;
}

/** Abonné confirmé (ou gardé sur le téléphone). */
export const estMembre = (a: Abonnement | "chargement") => a !== "chargement" && a?.abonne === true;
