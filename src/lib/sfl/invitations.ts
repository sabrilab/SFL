// Les invitations de l'app (invitation-carte.tsx) : leur liste, le « Plus
// tard » de chacune et les joueurs à proposer. À part de l'écran qui les
// montre : l'accueil, la fiche d'un match et la ligue s'en servent sans
// charger tout invitation-carte.tsx (cartes, annonces, animations) au
// premier affichage d'une page.

import type { Player } from "@/lib/sfl/engine";
import { rankPlayers } from "@/lib/sfl/engine";
import { isHidden } from "@/lib/sfl/hidden";
import { partenaires } from "@/lib/sfl/partenaires";
import type { Saison } from "@/lib/sfl/saisie/types";
import { ranger } from "@/lib/sfl/rangements";

export type Invitation =
  | "carton"
  | "resultat"
  | "equipe"
  | "charte"
  | "nouveaute"
  | "arbitre"
  | "role"
  | "finale"
  | "divisions"
  | "ville"
  | "premier-match"
  | "carte"
  | "manga"
  | "notifs"
  | "suivre";

/** Ouvrir l'écran « Résultat du match » sur ce match, d'où qu'on soit (la fiche, Bola). */
export function ouvrirResultat(id: number) {
  window.dispatchEvent(new CustomEvent("bola:resultat", { detail: id }));
}

const PLUS_TARD = (quoi: Invitation, nom: string) => `sfl-invitation-${quoi}-${nom}`;
/** Combien de joueurs l'invitation propose de suivre. */
const PROPOSES = 6;
/** Silence après « Plus tard ». */
const PAUSE_MS = 2 * 24 * 3600 * 1000;
/**
 * Les chartes se taisent plus longtemps : une invitation à signer, pas une
 * relance. Celle de l'équipe (la Charte de déontologie de Bola Team) aussi,
 * depuis le 12/12 : elle revenait tous les deux jours, et sur chaque appareil.
 */
const PAUSES: Partial<Record<Invitation, number>> = { charte: 7 * 24 * 3600 * 1000, equipe: 7 * 24 * 3600 * 1000 };
/**
 * « Plus tard » : l'invitation se tait deux jours (l'accueil s'en sert aussi),
 * sur tous les appareils du joueur depuis le 12/12 (rangements.ts).
 */
export function mettreEnPause(quoi: Invitation, nom: string) {
  ranger(PLUS_TARD(quoi, nom), String(Date.now()));
}

/** Remise à plus tard il y a moins de deux jours, sur cet appareil ou un autre (rapatrierRangements). */
export function enPause(quoi: Invitation, nom: string): boolean {
  try {
    const t = Number(localStorage.getItem(PLUS_TARD(quoi, nom)) ?? 0);
    return Date.now() - t < (PAUSES[quoi] ?? PAUSE_MS);
  } catch {
    return false;
  }
}

/**
 * Les joueurs à suivre : ses partenaires les plus fidèles, puis le haut du
 * Pépite d'Or ; un compte accepté (`suivable`), ni lui, ni un joueur masqué.
 */
export function aSuivre(saison: Saison, players: Player[], nom: string, suivable: (n: string) => boolean): string[] {
  const ok = (n: string) => n !== nom && !isHidden(n) && suivable(n);
  const fideles = [...partenaires(saison, nom).keys()].filter(ok);
  const hauts = rankPlayers(players.filter((p) => p.matchs > 0))
    .map((p) => p.name)
    .filter((n) => ok(n) && !fideles.includes(n));
  return [...fideles, ...hauts].slice(0, PROPOSES);
}
