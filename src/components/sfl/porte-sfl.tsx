"use client";

// La porte de la SFL (Sabri, 26/10/2026) : un joueur Bola, venu par un
// parrain et hors de la saison (hooks/use-hors-sfl.ts), n'entre pas dans les
// pages de la ligue du dimanche. Un lien partagé, une notification ou un
// vieil onglet qui y mène l'emmène chez Bola : les Actus de Bola, la Map
// pour le Vestiaire et les Discussions (le salon et la convocation de la
// SFL), Ma carte pour la Collection et la Boutique (les cartes et le
// maillot de la SFL ; /duel mène à la Collection). Le reste (Map, Ma carte,
// Bola, Bola Team, ses messages) est à lui.
//
// Depuis le 08/12 (Bola), le joueur de la SFL qui n'a pas adhéré passe une porte plus étroite
// (PAGES_ADHERENTS, hooks/use-vue-bola.ts) : les pages de la ligue dans Ma carte.
//
// Les Actus de la SFL sont à tous les inscrits (Bola, 17/12 : « rendre ça visible de la même manière […]
// pour les joueurs de la SFL ») : /ligue, /saisons, /palmares et /stats ne sont plus derrière la porte, ni
// pour un joueur Bola, ni pour qui n'a pas adhéré. Ce qui reste aux adhérents : sa saison dans Ma carte,
// et « Je viens » (use-abonnement-requis.ts).
//
// Tant que la base n'a pas dit s'il est un joueur Bola (la toute première
// ouverture d'un compte), une page de la SFL reste couverte : on ne la lui
// montre pas un instant avant de le renvoyer (28/10/2026).

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useHorsSflEtat } from "@/hooks/use-hors-sfl";
import { useVueBolaConfirmee, useVueBolaEtat } from "@/hooks/use-vue-bola";
import { useStaff, useSupporter } from "@/lib/sfl/compte";

/** Les pages de la SFL, et où elles mènent un joueur Bola. */
const PAGES_SFL: [racine: string, vers: string][] = [
  ["/vestiaire", "/"],
  ["/discussions", "/"],
  ["/collection", "/profil"],
  ["/boutique", "/profil"],
  ["/duel", "/profil"],
];

/**
 * Celles que le joueur de la SFL qui n'a pas adhéré ne voit plus (Bola, 08/12 : ce qui, dans Ma carte, est la
 * ligue du dimanche ; les Actus lui sont rendues le 17/12). La convocation (Map, Discussions) et le Vestiaire lui restent : il doit
 * voir sa convocation et le verrou de « Je viens » qui l'invite à adhérer (use-abonnement-requis.ts).
 */
const PAGES_ADHERENTS: [racine: string, vers: string][] = [
  ["/profil/saison", "/profil"],
  ["/profil/flair", "/profil"],
  // Son Évolution au Pépite d'Or ; un joueur Bola garde la sienne (sa note, match après match).
  ["/profil/evolution", "/profil"],
];

const vers = (pages: [string, string][], pathname: string): string | null => {
  for (const [racine, v] of pages) if (pathname === racine || pathname.startsWith(`${racine}/`)) return v;
  return null;
};

/** Le salon des joueurs, que le supporter ne voit pas (lib/sfl/compte.ts, Bola, 17/12). */
const PAGES_JOUEURS: [racine: string, vers: string][] = [
  ["/vestiaire", "/ligue"],
  ["/discussions", "/ligue"],
];

export function destinationHorsSfl(pathname: string): string | null {
  return vers(PAGES_SFL, pathname);
}

export function destinationNonAdherent(pathname: string): string | null {
  return vers(PAGES_ADHERENTS, pathname);
}

export function PorteSfl() {
  const horsSfl = useHorsSflEtat();
  const vueBola = useVueBolaEtat();
  // Le renvoi attend la réponse de Stripe : un « non » gardé sur le téléphone ne fait que couvrir la page.
  const vueBolaSure = useVueBolaConfirmee();
  const pathname = usePathname();
  const router = useRouter();
  // Le Staff y entre (Bola, 21/12).
  const staff = useStaff();
  const supporter = useSupporter() && !staff;
  const joueurs = supporter && pathname ? vers(PAGES_JOUEURS, pathname) : null;
  const sfl = pathname ? destinationHorsSfl(pathname) : null;
  const adherents = pathname ? destinationNonAdherent(pathname) : null;
  // PAGES_ADHERENTS ne vaut que pour un joueur de la SFL (un joueur Bola a son Évolution).
  const cible = joueurs ?? (horsSfl === true ? sfl : horsSfl === false && vueBolaSure === true ? adherents : null);
  useEffect(() => {
    if (cible) router.replace(cible);
  }, [cible, router]);
  // En attendant la réponse (ou le renvoi), la page de la SFL reste couverte.
  if ((sfl && horsSfl !== false) || (adherents && horsSfl === false && (vueBola !== false || vueBolaSure !== false))) return <div aria-hidden className="fixed inset-0 z-30 bg-background" />;
  return null;
}
