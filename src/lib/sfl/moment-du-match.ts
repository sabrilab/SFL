// Le moment de mon match du dimanche, et le geste qui va avec (Bola, 17/12/2026,
// sur le retour d'un joueur : « Snapchat m'ouvre mes discussions, Insta mon
// fil. Ici, ce qui m'intéresse le plus, c'est le match. Pourquoi moi, qui ai
// déjà mis “Je viens”, je dois recliquer dessus ? » ; piste A + B de
// l'artifact « Ouvrir l'app sur ton match »).
//
// Une seule fonction, pure, pour le bandeau épinglé en haut de la Map
// (components/sfl/map/bandeau-match.tsx) et le haut de la page du match : la
// semaine d'un joueur, dans l'ordre.
//   · « manque »  : la convocation attend sa réponse (lundi → vendredi
//     minuit) : « Il manque 1 », « Je viens » ;
//   · « inscrit » : il a dit « Je viens », les équipes ne sont pas encore
//     visibles : « Tu joues dimanche » ;
//   · « equipe »  : vendredi 19 h, les équipes sont visibles : « Tu es chez
//     les Noirs », contre qui ;
//   · « jour »    : le jour même, avant le coup d'envoi : « Tu joues à 10 h »,
//     « Y aller » ;
//   · « pendant » : du coup d'envoi à deux heures après : la feuille en direct ;
//   · « apres »   : ensuite, jusqu'à minuit : le récap (le vote a sa propre
//     étiquette, vote-du-jour.tsx).
// Rien (null) pour qui ne vient pas, ne peut plus répondre, ou un match passé :
// la Map reprend son lettrage.
//
// Vérifié par tools/moment-du-match-check.ts.

export type MomentDuMatch =
  | { genre: "manque"; manque: number }
  | { genre: "inscrit" }
  | { genre: "equipe" }
  | { genre: "jour" }
  | { genre: "pendant" }
  | { genre: "apres" };

/** La durée, après le coup d'envoi, pendant laquelle le match est « en cours ». */
export const DUREE_MATCH_MIN = 120;

export interface EtatDuMatch {
  /** Ma réponse à la convocation. */
  mine: "present" | "absent" | null;
  /** Les réponses sont ouvertes, et je peux répondre « Je viens » (pas suspendu, pas supporter). */
  peutRepondre: boolean;
  /** Jours jusqu'au match (0 = aujourd'hui, négatif = passé) ; null si inconnu. */
  dans: number | null;
  /** L'heure de Paris, en minutes depuis minuit. */
  maintenant: number;
  /** Mon coup d'envoi, en minutes depuis minuit ; null si inconnu. */
  coupDEnvoi: number | null;
  /** La journée est saisie comme jouée. */
  joue: boolean;
  /** Mon équipe est connue et visible des joueurs. */
  equipe: boolean;
  /** Les places qui restent (effectif − ceux qui viennent). */
  manque: number;
}

export function momentDuMatch(e: EtatDuMatch): MomentDuMatch | null {
  if (e.dans == null || e.dans < 0) return null;
  const present = e.mine === "present";
  if (e.dans === 0 && present) {
    if (e.joue) return { genre: "apres" };
    if (e.coupDEnvoi == null) return { genre: "jour" };
    if (e.maintenant >= e.coupDEnvoi + DUREE_MATCH_MIN) return { genre: "apres" };
    if (e.maintenant >= e.coupDEnvoi) return { genre: "pendant" };
    return { genre: "jour" };
  }
  if (e.joue) return null;
  if (!present) return e.mine == null && e.peutRepondre ? { genre: "manque", manque: Math.max(0, e.manque) } : null;
  return e.equipe ? { genre: "equipe" } : { genre: "inscrit" };
}

/** « 10h00 » → 600 ; « 13:30 » → 810 ; null si illisible. */
export function minutesDeLHeure(heure: string): number | null {
  const m = heure.match(/(\d{1,2})\s*[h:]\s*(\d{2})?/i);
  if (!m) return null;
  const h = Number(m[1]);
  const mn = Number(m[2] ?? 0);
  return h < 24 && mn < 60 ? h * 60 + mn : null;
}

/** « 10h00 » → « 10 h » ; « 13h30 » → « 13 h 30 ». */
export function heureLisible(heure: string): string {
  const t = minutesDeLHeure(heure);
  if (t == null) return heure;
  const mn = t % 60;
  return `${Math.floor(t / 60)} h${mn ? ` ${String(mn).padStart(2, "0")}` : ""}`;
}

/** « Noirs 1 » → « Noirs » ; « Blancs 2 » reste « Blancs 2 » (la journée en a plusieurs). */
export function nomDEquipe(nom: string): string {
  return nom.replace(/\s+1$/, "");
}

/** Le jour du match, dit comme on le dit : « aujourd'hui », « demain », sinon le nom du jour. */
export function quandDuMatch(dans: number, jour: string): string {
  if (dans === 0) return "aujourd'hui";
  if (dans === 1) return "demain";
  return jour.toLowerCase();
}

/**
 * Le samedi soir et le dimanche d'un joueur inscrit : rien ne s'ouvre de
 * soi-même par-dessus l'app (invitations, Bola Plus), le match passe avant.
 * `jourIso` : 1 = lundi … 7 = dimanche, heure de Paris.
 */
export function veilleOuJourDeMatch(inscrit: boolean, jourIso: number, heure: number): boolean {
  return inscrit && (jourIso === 7 || (jourIso === 6 && heure >= 18));
}
