// Aller chercher ceux qui n'ont pas encore pris Bola Plus (Bola, 08/12 :
// « réfléchis à une stratégie […] pour aller chercher les utilisateurs qui
// n'ont pas encore réglé, dont leur afficher des chronos » ; son « Oui » à
// la proposition en deux temps).
//
//   1. Avant la fin du prix premiers joueurs (FIN_PREMIERS_JOUEURS), trois
//      notifications aux joueurs qui ne sont pas abonnés : à trois jours, la
//      veille, puis trois heures avant (palierDeRelance ; la route
//      /api/bola-plus/relance, deux passages du cron chaque soir, 18 h et
//      21 h à Paris l'hiver). Une seule fois par palier et par joueur
//      (push_envois, motif « bola-plus-relance »).
//   2. Après : la capsule et la carte de la convocation comptent jusqu'à la
//      clôture des réponses, vendredi minuit (clotureDesReponses), pour ceux
//      à qui « Je viens » demande l'adhésion.
//
// Aucun montant ni aucune promesse nouvelle dans les textes : seulement ce
// que la page Bola Plus dit déjà (le prix premiers joueurs jusqu'à dimanche
// minuit, le statut Fondateur et le maillot collector avec l'annuel).
//
// Pur : ni React ni horloge (tools/bola-plus-check.ts).

import { formatDeDate } from "../format-date";
import { FIN_PREMIERS_JOUEURS } from "./compte-a-rebours";
import { clotureDuDimanche } from "./convocation-temps";

export type PalierRelance = "j-3" | "j-1" | "h-3";

const HEURE = 3_600_000;

/**
 * Les fenêtres de chaque palier : le temps qui reste avant la fin, en heures, borne basse exclue. Assez
 * étroites pour qu'un seul passage du cron tombe dedans (jeu. 18 h, sam. 18 h, dim. 21 h) : même si la
 * trace d'un envoi n'a pas pu être posée, le passage suivant ne renvoie pas le même palier.
 */
const FENETRES: { palier: PalierRelance; de: number; a: number }[] = [
  { palier: "j-3", de: 76, a: 79 },
  { palier: "j-1", de: 28, a: 31 },
  { palier: "h-3", de: 1, a: 4 },
];

/** Le palier à envoyer maintenant ; null entre deux paliers et après la fin. */
export function palierDeRelance(maintenant: number, fin: number = FIN_PREMIERS_JOUEURS): PalierRelance | null {
  const reste = (fin - maintenant) / HEURE;
  return FENETRES.find((f) => reste > f.de && reste <= f.a)?.palier ?? null;
}

/**
 * Ce qui rattache l'envoi à son palier, dans push_envois (une fois par palier et par joueur). La date de fin y est
 * depuis qu'elle a été repoussée (10/12) : le « plus que 3 jours » parti le 10/12 pour le 13/12 ne retient pas
 * celui du 29/12 pour le 1er janvier.
 */
export const refDeRelance = (palier: PalierRelance, fin: number = FIN_PREMIERS_JOUEURS) =>
  fin === Date.parse("2026-12-13T23:59:59+01:00") ? `bola-plus:${palier}` : `bola-plus:${new Date(fin).toISOString().slice(0, 10)}:${palier}`;

/** Le jour de la fin, comme on le dit : « dimanche 17 janvier », à Paris. Repousser la fin change les textes avec elle. */
export const finDite = (fin: number = FIN_PREMIERS_JOUEURS) =>
  formatDeDate("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).format(fin).replace(" 1 ", " 1er ");

export const TEXTES_RELANCE: Record<PalierRelance, { titre: string; texte: string }> = {
  "j-3": {
    titre: "Bola Plus · plus que 3 jours",
    texte: `Le prix premiers joueurs s'arrête ${finDite()} à minuit. Avec l'annuel : le statut Fondateur et le maillot collector.`,
  },
  "j-1": {
    titre: "Bola Plus · dernier jour demain",
    texte: `Prix premiers joueurs et statut Fondateur jusqu'à demain, ${finDite()}, minuit.`,
  },
  "h-3": {
    titre: "Bola Plus · encore 3 h",
    texte: "Le prix premiers joueurs s'arrête ce soir à minuit.",
  },
};

/**
 * La clôture des réponses à la convocation de ce dimanche (« Dimanche 20 décembre ») : le vendredi minuit
 * d'avant (samedi 0 h, Paris), en ms. null quand elles sont déjà closes, ou sans dimanche.
 */
export function clotureDesReponses(jour: string, maintenant: number): number | null {
  const fin = clotureDuDimanche(jour, new Date(maintenant))?.getTime() ?? null;
  return fin != null && maintenant < fin ? fin : null;
}
