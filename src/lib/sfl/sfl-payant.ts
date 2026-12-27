// La ligue devient payante après le prix premiers joueurs.
//
// Sabri, 16/11/2026 : « les joueurs vont jouer dimanche […] la journée où ils
// vont jouer le soir est encore gratuite. Mais […] pour la journée suivante,
// payer : ce sera payant. » Dimanche 22/11 se joue gratuitement ; dès la fin
// du compte à rebours (dimanche 23:59, compte-a-rebours.ts), la convocation
// suivante (elle rouvre le lundi) demande un abonnement Bola Plus actif pour
// dire « Je viens ». À la place du glissé : la carte « Bola Plus · J8 », qui
// mène à /profil/bola-plus.
//
// Trois verrous, pour que personne ne soit bloqué sans pouvoir payer :
//   - le paiement est ouvert (NEXT_PUBLIC_BOLA_PLUS_PAIEMENT=1, Stripe posé) ;
//   - le joueur voit Bola Plus (bola-plus.ts, voitBolaPlus : les admins
//     aujourd'hui, tout le monde le jour de l'annonce) ;
//   - les admins, qui organisent, ne sont jamais bloqués (sauf en aperçu).
// Un Stripe injoignable ne bloque personne : dans le doute, on joue.
//
// Bola, 07/12 : « pour un nouveau joueur n'ayant fait aucun match, il a une
// journée offerte de la SFL ». Tant qu'un joueur n'a aucune journée jouée,
// saisons archivées comprises (journeesJouees === 0), il peut dire « Je viens » sans
// abonnement ; dès sa première journée comptée, la suivante demande Bola Plus.
//
// Bola, 10/12 : la saison en cours s'arrête à la J12 (27/12) et le paiement ne
// change rien aux dimanches qui restent : il réserve la place pour la Saison
// officielle 1 (fin janvier, début février). « Je viens » reste gratuit
// jusqu'au 27/12 23:59 (apresJourneeGratuite, FIN_SAISON_EN_COURS).

import { isAdmin } from "./admin";
import { voitBolaPlus } from "./bola-plus";
import { FIN_SAISON_EN_COURS } from "./compte-a-rebours";

/** La règle de Bola du 07/12, dite là où l'on demande à jouer (Bola, 25/12) : bouton « Je veux jouer », Bola Plus. */
export const JOURNEE_OFFERTE = "Ta première journée est offerte." as const;

export interface EtatPayant {
  nom: string | null | undefined;
  /** L'heure du téléphone, en ms. */
  maintenant: number;
  /** NEXT_PUBLIC_BOLA_PLUS_PAIEMENT=1. */
  paiementActif: boolean;
  /** Abonné Bola Plus (lu chez Stripe) ; null tant qu'on ne sait pas, ou si Stripe ne répond pas. */
  abonne: boolean | null;
  /** Aperçu admin : faire comme si la journée gratuite était passée. */
  apercu?: boolean;
  /** Journées jouées dans la saison ; 0 = nouveau joueur, sa journée est offerte. Inconnu = undefined. */
  journeesJouees?: number;
}

/** Combien de journées le joueur a jouées (présent, extra time compris) dans la saison. */
export function journeesJoueesPar(entries: readonly { j: number; player: string; statut: string }[], nom: string | null | undefined): number {
  if (!nom) return 0;
  return new Set(entries.filter((e) => e.player === nom && e.statut === "Présent").map((e) => e.j)).size;
}

/**
 * Les journées gratuites sont passées : la fin de la saison en cours, dimanche 27/12 23:59 à Paris (Bola, 10/12 :
 * J10, J11 et J12 gratuites, compte-a-rebours.ts, FIN_SAISON_EN_COURS). Avant : le 13/12 (03/12), puis dès la J10
 * (08/12), puis jusqu'à la J12 (10/12).
 */
export const apresJourneeGratuite = (maintenant: number, fin: number = FIN_SAISON_EN_COURS) => maintenant > fin;

/** Le joueur doit-il s'abonner pour répondre à la convocation ? */
export function abonnementRequis(e: EtatPayant): boolean {
  if (e.abonne !== false) return false;
  if (e.journeesJouees === 0) return false;
  if (e.apercu && isAdmin(e.nom)) return true;
  if (!e.paiementActif || !voitBolaPlus(e.nom) || isAdmin(e.nom)) return false;
  return apresJourneeGratuite(e.maintenant);
}

/** La clé de l'aperçu admin, dans le stockage du téléphone. */
export const CLE_APERCU_PAYANT = "sfl-payant-apercu";
