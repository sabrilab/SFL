"use client";

// Faut-il un abonnement Bola Plus pour répondre à la convocation ?
// (lib/sfl/sfl-payant.ts). L'abonnement se lit chez Stripe (use-abonne.ts),
// seulement quand la réponse peut changer quelque chose : après la journée gratuite, ou en aperçu admin. Un nouveau
// joueur, sans aucune journée jouée, a sa première journée offerte (Bola, 07/12).
//
// useEtatAdhesion sert aussi la vue Bola des non-adhérents (use-vue-bola.ts), dès maintenant.

import { useMemo, useSyncExternalStore } from "react";
import { membreGarde, nonGarde, useAbonne } from "@/hooks/use-abonne";
import { useSession } from "@/hooks/use-session";
import { PAIEMENT_ACTIF } from "@/components/sfl/bola-plus-paiement";
import { isAdmin } from "@/lib/sfl/admin";
import { voitBolaPlus } from "@/lib/sfl/bola-plus";
import { abonnementRequis, apresJourneeGratuite, CLE_APERCU_PAYANT, journeesJoueesPar } from "@/lib/sfl/sfl-payant";
import { useSeason } from "@/components/sfl/season-provider";

function lireApercu(): boolean {
  try {
    return localStorage.getItem(CLE_APERCU_PAYANT) === "1";
  } catch {
    return false;
  }
}

const rien = () => () => {};

// L'heure, à la minute : la même valeur pendant une minute (useSyncExternalStore), rien avant l'hydratation.
const minute = () => Math.floor(Date.now() / 60_000) * 60_000;
function chaqueMinute(f: () => void) {
  const id = window.setInterval(f, 60_000);
  return () => window.clearInterval(id);
}

/**
 * L'adhésion est-elle requise ? Tant que Stripe n'a pas répondu : ce que le téléphone a gardé (membre : non ;
 * « non » : oui, pour la vue Bola seulement, et seulement avec `avecIndice`), sinon non : un membre ne voit
 * jamais la vue Bola faute de réponse.
 * `desMaintenant` : sans attendre la fin du prix premiers joueurs (la vue Bola des non-adhérents, Bola 08/12 :
 * « tout de suite ») ; le verrou de « Je viens », lui, l'attend.
 */
export function useEtatAdhesion(desMaintenant = false, avecIndice = true): boolean {
  const session = useSession();
  const nom = session?.name ?? null;
  const { saison } = useSeason();
  // Toutes saisons comprises : la journée offerte est pour qui n'a jamais joué.
  const jouees = useMemo(
    () => journeesJoueesPar(saison.entries, nom) + (saison.archives ?? []).reduce((n, a) => n + journeesJoueesPar(a.entries, nom), 0),
    [saison.entries, saison.archives, nom],
  );
  const apercu = useSyncExternalStore(rien, lireApercu, () => false);
  const maintenant = useSyncExternalStore(chaqueMinute, minute, () => null);

  const utile =
    maintenant != null &&
    jouees > 0 &&
    ((apercu && isAdmin(nom)) || (PAIEMENT_ACTIF && voitBolaPlus(nom) && !isAdmin(nom) && (desMaintenant || apresJourneeGratuite(maintenant))));

  const lu = useAbonne(utile);

  if (!utile || maintenant == null) return false;
  // Stripe pas encore là : ce que le téléphone a gardé, sinon « on ne sait pas ».
  const abonne = lu === "chargement" ? (membreGarde(nom) ? true : desMaintenant && avecIndice && nonGarde(nom) ? false : null) : lu === null ? null : lu.abonne;
  // Dès maintenant : comme si le prix premiers joueurs était fini (le reste de la règle ne change pas).
  return abonnementRequis({ nom, maintenant: desMaintenant ? Infinity : maintenant, paiementActif: PAIEMENT_ACTIF, abonne, apercu, journeesJouees: jouees });
}

/**
 * Le verrou de « Je viens », dès maintenant (Bola, 08/12 19 h 36 : « le dimanche qui vient doit être payant ») :
 * plus d'attente de la fin du prix premiers joueurs ; la journée offerte au nouveau joueur reste. Sur la seule
 * réponse de Stripe (pas le « non » gardé sur le téléphone) : un joueur qui vient de payer n'est jamais bloqué.
 */
export function useAbonnementRequis(): boolean {
  return useEtatAdhesion(true, false);
}
