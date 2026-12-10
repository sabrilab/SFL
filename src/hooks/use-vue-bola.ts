"use client";

// La vue Bola (Bola, 08/12 : « tant que les joueurs n'ont pas rejoint l'adhésion […] ils aient une vision de
// joueurs Bola classiques […] pour renforcer le côté privilégié d'être adhérent SFL. Même dans leur onglet Ma
// carte, […] les missions, les trucs comme ça, il faut le cacher »).
//
// Voit l'app comme un joueur Bola :
//   · le joueur Bola, hors de la SFL (use-hors-sfl.ts, la règle en base) ;
//   · le joueur de la SFL qui n'a pas adhéré, après la saison en cours (Bola, 10/12 : il garde les Actus et la
//     ligue jusqu'au soir de la J12, le 27/12 ; le 08/12, c'était « tout de suite ») : la règle du verrou de
//     « Je viens » (sfl-payant.ts, abonnementRequis) ;
//     pas le nouveau joueur et sa journée offerte, ni un admin, ni Stripe muet ou pas branché (personne n'est
//     privé de la SFL faute de réponse).
// Sa carte reste sa carte de la SFL ; ce qui change : les Actus (porte-sfl.tsx, PAGES_ADHERENTS) et, dans Ma
// carte, ce qui est la ligue du dimanche. La convocation lui reste : « Je viens » y montre le verrou de l'adhésion (use-abonnement-requis.ts).
//
// null : la base n'a pas encore dit s'il est un joueur Bola (use-hors-sfl.ts). Stripe pas encore là : le
// « non » gardé sur le téléphone, sinon la SFL (un membre ne voit jamais la vue Bola faute de réponse).

import { useEtatAdhesion } from "@/hooks/use-abonnement-requis";
import { useHorsSflEtat } from "@/hooks/use-hors-sfl";

export function useVueBolaEtat(): boolean | null {
  const hors = useHorsSflEtat();
  const requis = useEtatAdhesion();
  if (hors === true) return true;
  if (hors === null) return null;
  return requis;
}

/** La même, mais sur la seule réponse de Stripe (pas le « non » gardé) : ce qui renvoie ailleurs (porte-sfl.tsx). */
export function useVueBolaConfirmee(): boolean | null {
  const hors = useHorsSflEtat();
  const requis = useEtatAdhesion(false);
  if (hors === true) return true;
  if (hors === null) return null;
  return requis;
}

export function useVueBola(): boolean {
  return useVueBolaEtat() === true;
}

/** Joueur de la SFL qui n'a pas adhéré (la raison de la vue Bola) : ses portes mènent à Bola Plus. */
export function useNonAdherent(): boolean {
  const hors = useHorsSflEtat();
  const requis = useEtatAdhesion();
  return hors === false && requis;
}
