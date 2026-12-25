"use client";

// Faut-il un abonnement Bola Plus pour répondre à la convocation ?
// (lib/sfl/sfl-payant.ts). L'abonnement se lit chez Stripe (use-abonne.ts),
// seulement quand la réponse peut changer quelque chose : après la journée gratuite, ou en aperçu admin. Un nouveau
// joueur, sans aucune journée jouée, a sa première journée offerte (Bola, 07/12).
//
// useEtatAdhesion sert aussi la vue Bola des non-adhérents (use-vue-bola.ts). L'un et l'autre attendent la fin de
// la saison en cours, le soir de la J12 (Bola, 10/12 : J10, J11 et J12 gratuites ; sfl-payant.ts).

import { useMemo, useSyncExternalStore } from "react";
import { membreGarde, nonGarde, useAbonne } from "@/hooks/use-abonne";
import { useHorsSflEtat } from "@/hooks/use-hors-sfl";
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

/** Toutes saisons comprises : la journée offerte est pour qui n'a jamais joué. */
function useJourneesJouees(nom: string | null): number {
  const { saison } = useSeason();
  return useMemo(
    () => journeesJoueesPar(saison.entries, nom) + (saison.archives ?? []).reduce((n, a) => n + journeesJoueesPar(a.entries, nom), 0),
    [saison.entries, saison.archives, nom],
  );
}

/**
 * Sa première journée est-elle offerte (Bola, 07/12) ? À dire là où il demande à jouer et sur Bola Plus
 * (Bola, 25/12). Un joueur Bola, ou un joueur de la SFL sans aucune journée jouée, une fois la saison
 * arrivée : avant elle, le téléphone n'a que la saison livrée avec le code (sans numéro ni archives), et tout le
 * monde aurait l'air de n'avoir jamais joué. Pas les admins, jamais bloqués.
 */
export function useJourneeOfferte(): boolean {
  const nom = useSession()?.name ?? null;
  const hors = useHorsSflEtat();
  const { saison } = useSeason();
  const jouees = useJourneesJouees(nom);
  const arrivee = saison.numero != null || (saison.archives?.length ?? 0) > 0;
  return !!nom && !isAdmin(nom) && jouees === 0 && hors !== null && arrivee;
}

/**
 * L'adhésion est-elle requise ? Tant que Stripe n'a pas répondu : ce que le téléphone a gardé (membre : non ;
 * « non » : oui, pour la vue Bola seulement, et seulement avec `avecIndice`), sinon non : un membre ne voit
 * jamais la vue Bola faute de réponse.
 * Rien avant la fin de la saison en cours (dimanche 27/12, 23:59 : apresJourneeGratuite) : Bola, 10/12, le paiement
 * ne change rien aux J10, J11 et J12, il réserve la place pour la Saison officielle 1. Avant, le 08/12, la vue Bola
 * et le verrou venaient « tout de suite ».
 */
export function useEtatAdhesion(avecIndice = true): boolean {
  const session = useSession();
  const nom = session?.name ?? null;
  const jouees = useJourneesJouees(nom);
  const apercu = useSyncExternalStore(rien, lireApercu, () => false);
  const maintenant = useSyncExternalStore(chaqueMinute, minute, () => null);

  const utile =
    maintenant != null &&
    jouees > 0 &&
    ((apercu && isAdmin(nom)) || (PAIEMENT_ACTIF && voitBolaPlus(nom) && !isAdmin(nom) && apresJourneeGratuite(maintenant)));

  const lu = useAbonne(utile);

  if (!utile || maintenant == null) return false;
  // Stripe pas encore là : ce que le téléphone a gardé, sinon « on ne sait pas ».
  const abonne = lu === "chargement" ? (membreGarde(nom) ? true : avecIndice && nonGarde(nom) ? false : null) : lu === null ? null : lu.abonne;
  return abonnementRequis({ nom, maintenant, paiementActif: PAIEMENT_ACTIF, abonne, apercu, journeesJouees: jouees });
}

/**
 * Le verrou de « Je viens », après la saison en cours seulement (Bola, 10/12 : J10, J11 et J12 gratuites ; le
 * 08/12, il venait dès la J10). La journée offerte au nouveau joueur reste. Sur la seule réponse de Stripe (pas
 * le « non » gardé sur le téléphone) : un joueur qui vient de payer n'est jamais bloqué.
 */
export function useAbonnementRequis(): boolean {
  return useEtatAdhesion(false);
}
