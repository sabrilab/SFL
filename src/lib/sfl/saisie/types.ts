// Modèle de données « brut » de la saisie admin — l'équivalent des feuilles
// SAISIE MATCH et JOUEURS & RÈGLES de l'Excel. Tout le reste de l'app (classements,
// journées, cartes boost) est DÉRIVÉ de ces données par saisie/engine.ts.
//
// C'est volontairement plat et sérialisable : aujourd'hui stocké en localStorage
// (maquette), demain persisté tel quel dans Supabase — le moteur ne changera pas.

export type PlayerStatutSaisie =
  | "Présent"
  | "Absent justifié"
  | "Absence injustifiée"
  | "Blessure"
  | "Suspendu";

export type MatchResult = "Victoire" | "Défaite" | "Nul";

// Une ligne = un joueur pour un match d'une journée (comme une ligne SAISIE MATCH).
export interface MatchEntry {
  j: number; // numéro de journée
  player: string;
  team: string | null; // équipe du jour (couleur) ; null = journée « à plat »
  statut: PlayerStatutSaisie;
  result: MatchResult | null;
  sflTime: boolean;
  buts: number;
  passes: number;
  cleanSheet: boolean;
  mvp: boolean;
  /**
   * La main de l'admin sur le MVP d'une journée au MVP calculé (saisie/mvp.ts,
   * Bola 08/12) : true le pose, false l'ôte, absent = la note de match décide.
   */
  mvpMain?: boolean;
  impact: boolean;
  def: boolean;
  retard: boolean; // retard non prévenu
  // Feuille de match en direct. Barème : 2 arrêts = 1 point Pépite, et
  // 2 interceptions = 1 point Pépite (les deux comptent séparément).
  arrets?: number;
  interceptions?: number;
  note?: string; // mention affichée (ex. « Extra time »)
  teamScoreBonus?: number; // buts d'équipe non attribués à un joueur (ex. but d'extra time)
  pepiteBonus?: number; // points Pépite manuels (ex. +1 pour un extra time)
  extraTime?: boolean; // n'ouvre ni présence ni match : seuls note/bonus s'appliquent
  /** Ses points pour les votes de la saison qui ne lui ont pas donné la carte : une ligne à part, posée par appliquerVotes (votes.ts), jamais saisie. */
  bonusVotes?: number;
  /** Recopiée pour le compte vitrine, sur son seul téléphone (compte-vitrine.ts) : jamais écrite. */
  vitrine?: true;
}

// Fiche joueur (comme JOUEURS & RÈGLES) : base fixe de la carte + méta.
export interface RosterEntry {
  name: string;
  poste: string | null;
  profil: string; // "Actif" | "Blessure" | "En attente" | ...
  base: number[] | null; // [VIT, TIR, PAS, DRI, DEF, PHY] ; null = non évalué (→ 75)
  /** Posée par le compte vitrine (compte-vitrine.ts) : la base d'avant, ou une fiche ajoutée. Jamais écrite. */
  vitrine?: { base: number[] | null } | "ajout";
}

export interface JourneeMeta {
  j: number;
  date: string;
  sflTime: boolean;
  /** Coup d'envoi, « 13h00 ». Absent : celui de la convocation. */
  heure?: string;
  /** Le terrain où elle se joue (saison.terrains) ; absent : le terrain par défaut. */
  terrainId?: number;
  /**
   * MVP choisi par l'app d'après les stats du match, sans vote (saisie/mvp.ts).
   * Posé sur chaque journée créée depuis le 15/10 ; absent sur les anciennes,
   * qui gardent leurs MVP tels qu'ils ont été désignés.
   */
  mvpAuto?: boolean;
  /**
   * Les matchs de la journée, Match 1 d'abord : qui s'y affronte, et l'heure,
   * le lieu et le terrain de chacun quand ce ne sont pas ceux de la journée.
   * Absent : les équipes s'apparient d'elles-mêmes (saisie/engine.ts), à
   * l'heure et au lieu de la journée.
   */
  matchsDuJour?: MatchDuJour[];
  /**
   * La journée en brouillon (30/10/2026) : seule l'organisation la voit, le
   * temps de la préparer ; « Publier pour tout le monde » retire ce champ.
   * Absent (toutes les journées d'avant) : publiée. La même règle en base :
   * public.est_brouillon (supabase/schema.sql), saisie/brouillon.ts ici.
   */
  brouillon?: {
    depuis: string;
    par: string;
    /**
     * Sa mise en ligne d'office (20/11/2026, brouillon.ts, miseEnLigneDOffice) :
     * le vendredi 19 h, heure de Paris, avant son dimanche. Passé cet instant,
     * la base la publie (public.publier_brouillons_echus, le cron du vendredi).
     * Absent : seul « Publier pour tout le monde » la met en ligne.
     */
    jusqua?: string;
  };
  /**
   * Les « Je viens » déjà proposés à la compo automatique de ce brouillon
   * (20/11/2026, venus-sur-la-feuille.ts, entreesAuto) : chacun n'y entre
   * qu'une fois. Un joueur que l'admin en a sorti n'y revient pas tout seul.
   */
  venusVus?: string[];
  /** Sa dernière publication (« En ligne · 18:42 »), gardée si on la remet en brouillon. */
  // `par` vaut « Vendredi 19 h » quand la base l'a mise en ligne d'office.
  publiee?: { le: string; par: string };
  /**
   * La journée en suspens (12/11/2026, Ilyes : « que les joueurs puissent
   * voir que cette journée-là sera rattrapée ») : visible par tous, avec ses
   * équipes et ses matchs, elle ne compte nulle part et se lit « En suspens ·
   * à rattraper » jusqu'à « Reprendre ». `date` : sa date au moment de la
   * suspension (rattrapée à une autre date, la base fait le ménage de
   * l'ancienne) ; `motif` : une ligne lue par les joueurs. Absent, null ou
   * false : comme avant. La même règle en base : public.est_en_suspens
   * (supabase/schema.sql), saisie/suspens.ts ici.
   */
  suspens?: { depuis: string; par: string; date: string; motif?: string };
  /**
   * Sa dernière reprise, gardée comme `publiee`. `date` : la date de la
   * journée au moment de la suspension (`suspens.date`), gardée pour que la
   * base fasse le ménage de cette date si la journée change de date après
   * avoir été reprise (public.saison_reprise). Absente : une reprise d'avant.
   */
  reprise?: { le: string; par: string; date?: string };
  /**
   * La fin des matchs (ISO) : l'instant où la dernière feuille du jour a été
   * remplie (02/11/2026, revelation.ts). Posé par la base
   * (public.saison_fin_des_matchs), jamais déplacé ; l'app le propose, la
   * base le garde s'il est à 5 min de son heure. Il fixe la fin du vote et
   * la révélation des journées du nouveau régime (dès la J5 de la saison 1).
   */
  finDesMatchs?: string;
  /**
   * La main de l'admin sur le vote (15/11/2026, revelation.ts) : l'instant
   * (ISO) où il a choisi de garder le vote ouvert jusqu'à minuit, au lieu
   * de la fermeture d'office une heure après le dernier match. Ne vaut que
   * le jour de la journée (une journée déplacée repart de la règle).
   */
  votesOuvertsLe?: string;
  /**
   * L'instant (ISO) où l'admin a fermé le vote à la main : la révélation
   * tombe une heure après, minuit au plus tard. Ne vaut que le jour de la
   * journée. Si les deux champs y sont, la fermeture l'emporte : c'est
   * ainsi que s'écrit une heure de fin choisie (22/11/2026, fixerFinDuVote :
   * votesOuvertsLe l'instant du geste, votesFermesLe l'heure à venir).
   */
  votesFermesLe?: string;
  /**
   * L'instant (ISO) où la journée s'est révélée une première fois, quand son
   * vote a été rouvert APRÈS (27/12/2026, la J12 : Bola, « le classement et
   * tout qui a été fait, c'est très bien […] ouvre les votes »). La journée
   * continue de compter (journeeComptee) ; seuls les titres votés attendent
   * la nouvelle révélation (titresTombes). Le jour de la journée seulement.
   */
  revelee?: string;
}

/**
 * Un match d'une journée (« Match 2 »), Noirs contre Blancs. Sabri, 23/10 :
 * « Dans une journée, il faudrait que je puisse changer l'heure de chaque
 * terrain. Et également l'endroit. » Puis : « Noir contre blanc, juste
 * match 1 et match 2, c'est ça qui les diffère. Même le terrain qu'ils vont
 * occuper […], et l'heure à laquelle ils vont jouer, et même l'endroit. »
 *
 * Les deux équipes y sont écrites en toutes lettres : l'appariement ne
 * dépend plus de l'ordre des lignes, qu'un absent en tête de feuille ou un
 * changement d'équipe en direct suffisait à rebattre — et l'heure d'un
 * match serait partie avec.
 */
export interface MatchDuJour {
  /** Les deux équipes (noms des lignes de saisie) : les Noirs, puis les Blancs. */
  equipes: [string, string];
  /** Son coup d'envoi, « 14h30 » ; absent : celui de la journée. */
  heure?: string;
  /** Son lieu, l'adresse sur la Map (un id de saison.terrains) ; absent : celui de la journée. */
  lieuId?: number;
  /** Le terrain qu'il occupe sur place, « Terrain 3 » ou « 3 ». */
  terrain?: string;
  /** L'arbitre désigné pendant le brouillon ; écrit dans `arbitrages` à la publication. */
  arbitre?: string;
}

// Événement minuté d'un match — alimente la timeline et la détection du
// tournant. Optionnel : tant que le classeur ne porte pas les minutes, les
// modules concernés ne s'affichent pas, le reste du récap est inchangé.
export interface MatchEvent {
  j: number;
  matchId?: string; // id du match dans la journée (si plusieurs)
  minute: number;
  team: string; // couleur qui marque
  player: string;
  passeur?: string;
  type?: "but" | "csc"; // défaut : but
}

// Convocation d'un match à venir : date/heure/lieu + réponses des joueurs.
// La liste des confirmés pré-remplit ensuite l'assistant « Nouvelle journée ».
export type ConvocationReponse = "present" | "absent";

/** Une équipe composée pour dimanche — révélée aux joueurs vendredi 19h. */
export interface ConvocationTeam {
  name: string; // « Noirs 1 », « Blancs 1 »… (avant le 23/10, une couleur : « Orange »)
  players: string[];
}

export interface Convocation {
  id: number;
  jour: string; // "Dimanche"
  date: string; // "26 juillet"
  heure: string; // "13h00"
  lieu: string;
  statut: "ouverte" | "clôturée";
  reponses: Record<string, ConvocationReponse>;
  // Composées par l'admin depuis les confirmés ; l'app les révèle aux joueurs
  // à partir du vendredi 19h (voir lib/sfl/convocation-temps.ts).
  teams?: ConvocationTeam[];
}

/**
 * Une saison close, gardée telle quelle : ses journées, ses lignes, et l'effectif
 * tel qu'il était ce jour-là. On la relit, on ne la modifie plus. Le moteur la
 * dérive exactement comme une saison en cours.
 */
export interface SaisonArchivee {
  numero: number;
  nom: string; // « Saison 0 »
  /** Date de clôture, ISO. */
  cloturee: string;
  journees: JourneeMeta[];
  roster: RosterEntry[];
  entries: MatchEntry[];
  events?: MatchEvent[];
  /**
   * Les titres votés élus à une seule voix (votes.ts, titresFaibles), figés à
   * la clôture : ils restent des titres, sans faire monter la note. Les lignes
   * archivées portent déjà les élus des votes (cloturerSaison).
   */
  titresFaibles?: string[];
}

// État complet de la saison, unité de stockage (localStorage / Supabase).
//
// Les saisons closes voyagent DANS le même document que la saison en cours :
// une seule ligne en base, une seule synchro, aucune migration de schéma, et
// chaque appareil reçoit l'archive avec la saison nouvelle. Le document grossit
// d'une saison à chaque clôture — quelques dizaines de Ko, sans conséquence.
export interface Saison {
  /** Numéro de la saison en cours. Absent = 0, la toute première. */
  numero?: number;
  journees: JourneeMeta[];
  roster: RosterEntry[];
  entries: MatchEntry[];
  convocations: Convocation[];
  /** Buts minutés, quand le classeur les fournit. */
  events?: MatchEvent[];
  /** Les saisons closes, de la plus ancienne à la plus récente. */
  archives?: SaisonArchivee[];
  /**
   * Seulement sur une saison close relue (saisonDepuisArchive) : ses titres
   * faibles, que evolutionDe lit. Jamais écrit sur la saison en cours, dont
   * les votes se décomptent à la lecture (SeasonProvider).
   */
  titresFaibles?: string[];
  /** Les terrains de la ligue, posés sur la Map. */
  terrains?: Terrain[];
  /**
   * Seulement sur une vue figée (revelation.ts, figer) : les journées jouées
   * dont les points attendent la révélation, remises en feuille posée. Une
   * saison qui porte ce champ ne s'écrit jamais (saisieStore.save, et
   * public.feuille_saine en base). `enSuspens` : les journées en suspens
   * (saisie/suspens.ts), remises en feuille posée elles aussi, mais qui
   * n'attendent pas leur révélation : elles ne sont pas dans `caches`.
   */
  figee?: { a: string; caches: number[]; enSuspens?: number[] };
  /**
   * Les suspensions de carton rouge que l'admin a levées (01/11/2026,
   * lib/sfl/cartons.ts) : le joueur peut jouer la journée `j`. Les cartons
   * eux-mêmes ne sont pas écrits : ils se lisent dans les retards.
   */
  suspensionsLevees?: SuspensionLevee[];
  /**
   * Les cartons rouges donnés à la main par l'admin (Sabri, 13/11/2026 :
   * « Suspends le compte d'Anis Bouzenita et envoie-lui un message : […]
   * carton rouge »), hors de toute série de retards : le joueur est suspendu
   * pour la journée `pour` (lib/sfl/cartons.ts). Retirer la ligne retire le
   * carton ; « Lever » (suspensionsLevees) le laisse mais le laisse jouer.
   */
  cartonsRouges?: CartonRougeDonne[];
}

/** Un carton rouge donné par l'admin : `joueur` suspendu pour la J`pour`. */
export interface CartonRougeDonne {
  joueur: string;
  pour: number;
  /** Ce que le joueur lit sous le carton et dans sa notification. */
  message?: string;
  par: string;
  le: string;
}

/** Une suspension levée par l'admin : `joueur` peut jouer la J`j`. */
export interface SuspensionLevee {
  joueur: string;
  j: number;
  par: string;
  le: string;
}

/**
 * Un terrain où la ligue joue : un nom, une adresse, un point sur la Map.
 * La convocation garde son `lieu` en texte libre ; la Map retrouve le terrain
 * par ce nom, et à défaut prend celui marqué par défaut.
 */
export interface Terrain {
  id: number;
  nom: string;
  adresse: string;
  lat: number;
  lng: number;
  /** La commune, pour le lettrage de la Map (« LILLE »). */
  commune?: string;
  /** Le terrain habituel : celui des matchs dont le lieu ne nomme aucun autre. */
  defaut?: boolean;
}

/** Le numéro d'une saison, 0 quand il n'a jamais été posé. */
export function numeroSaison(s: Pick<Saison, "numero">): number {
  return s.numero ?? 0;
}

export type AlertLevel = "error" | "warning";

export interface SaisieAlert {
  level: AlertLevel;
  j: number;
  player: string;
  message: string;
}
