"use client";

// La vue Bola (Bola, 08/12 : « tant que les joueurs n'ont pas rejoint l'adhésion […] ils aient une vision de
// joueurs Bola classiques […] pour renforcer le côté privilégié d'être adhérent SFL. Même dans leur onglet Ma
// carte, […] les missions, les trucs comme ça, il faut le cacher »).
//
// Voit l'app comme un joueur Bola :
//   · le joueur Bola, hors de la SFL (use-hors-sfl.ts, la règle en base) ;
//   · le joueur de la SFL qui n'a pas adhéré, dès maintenant (Bola, 08/12 : « tout de suite ») : la règle du
//     verrou de « Je viens » (sfl-payant.ts, abonnementRequis) sans attendre la fin du prix premiers joueurs ;
//     pas le nouveau joueur et sa journée offerte, ni un admin, ni Stripe muet ou pas branché (personne n'est
//     privé de la SFL faute de réponse).
// Sa carte reste sa carte de la SFL ; ce qui change : les Actus (porte-sfl.tsx, PAGES_ADHERENTS) et, dans Ma
// carte, ce qui est la ligue du dimanche. La convocation lui reste (« Je viens » est gratuit jusqu'au 13/12).
//
// null : on ne sait pas encore (la base ou Stripe n'ont pas répondu, rien de gardé sur le téléphone) ; ce qui
// montre la SFL attend, comme pour un joueur Bola (porte-sfl.tsx).

import { useEtatAdhesion } from "@/hooks/use-abonnement-requis";
import { useHorsSflEtat } from "@/hooks/use-hors-sfl";

export function useVueBolaEtat(): boolean | null {
  const hors = useHorsSflEtat();
  const requis = useEtatAdhesion(true);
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
  const requis = useEtatAdhesion(true);
  return hors === false && requis === true;
}
