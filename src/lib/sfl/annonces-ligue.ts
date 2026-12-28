// Les annonces de la ligue par notification : la convocation du dimanche,
// annoncée le lundi matin à toute la ligue, et les résultats d'une
// journée, une fois sa feuille remplie (Sabri, 24/10 : « Les convocations du
// dimanche s'ouvrent le lundi matin pour toute la ligue », « Les
// publications de MVP et des résultats, tu peux le faire »).
//
// Ce module dit QUAND et QUOI ; /api/ligue/annoncer envoie, une seule fois
// par joueur (annonces_envois), et l'app la sonne à l'ouverture
// (lib/sfl/ligue-annonce.ts), comme les divisions et l'outsider.
//
//   · La convocation : « J4 · Dimanche 1er novembre » — « 12h30 à
//     l'Hippodrome de Marcq. Tu viens ? ». Du lundi 9 h au vendredi 22 h, pour
//     la convocation ouverte du prochain dimanche (depuis le 27/12, ouverte
//     par un admin, convocation-ouverte.ts, ou par le cron du lundi pendant
//     la saison officielle : sinon rien ne part). Toucher ouvre la Map, sur
//     le prochain match, où l'on répond (Je viens, Pas dispo).
//   · Les résultats : quand la feuille de la journée a tous ses résultats,
//     que l'admin n'y a plus touché depuis CALME, et au plus tôt 90 minutes
//     après le coup d'envoi ; jusqu'au surlendemain. Dès la J5, au plus tôt
//     à la révélation (revelation.ts) : la saison lue est la vue figée, où la
//     journée n'est jouée qu'à 19 h. Chacun reçoit le sien : le MVP « J3 · Tu
//     es le MVP », un joueur du jour son score, les autres les MVP ; ses
//     autres titres du jour (« Impact et Le Mur de ton équipe. », un même
//     joueur peut avoir les trois) ; et sa division (« Tu montes en D2. »).
//     Toucher ouvre les Actus.
//   · La journée rattrapée (Bola, 22/12 : « la J5 a été rattrapée, les gens
//     peuvent voir les stats », « envoyer la notif à tous les joueurs qui ont
//     participé à la J5 et à toute la ligue ») : une demi-heure après sa
//     reprise, pendant deux jours. Un joueur de la journée reçoit ses points,
//     ses buts et ses passes ; les autres, que les stats sont là. Toucher
//     déplie la journée dans les Actus (/ligue#j5).
//   · Les résultats finaux de la saison 1 (Bola, 28/12 : « il faut que tu
//     préviennes toute la ligue ») : à l'heure où ils se dévoilent
//     (FINALE_DEVOILEE), à toute la ligue, sans dire qui gagne. Ils remplacent
//     les résultats de la J12, partis le 27/12 à 19 h. Toucher ouvre les Actus.
//   · Les points des votes (Bola, 27/12 : « tu leur expliques que c'est le
//     nombre de votes non comptabilisés qu'ils ont reçus toute la saison,
//     divisé par 2, arrondi au point supérieur ») : une demi-heure après le
//     dévoilement de la J12 (FINALE_DEVOILEE), pendant cinq jours, à ceux qui
//     en ont. Les Actus portent la même annonce (actus/une-votes.tsx).
// Jamais la nuit : de 22 h (22 h 30 pour les résultats) à 9 h, l'annonce
// attend le matin.
//
// Pur : aucune lecture de base, aucune horloge à lui.

import { CONVOCATION_VALABLE_MS, instantParis, jourMoisDuLibelle, labelDateFr, prochainDimanche, reponsesOuvertesPour } from "./convocation-temps";
import { aParis } from "./divisions";
import { findPlayerMatch } from "./engine";
import { isHidden } from "./hidden";
import { computeJournees, FINALE_PEPITE, pointsPepite } from "./saisie/engine";
import { appliquerMvpAuto } from "./saisie/mvp";
import { journeeJouee, terrainDeJournee, terrainDuMatch } from "./saisie/mutations";
import { journeeRattrapee } from "./saisie/suspens";
import { numeroSaison, type JourneeMeta, type Saison } from "./saisie/types";
import { dernierBilan, nomDivision, type EtatDivisions } from "./divisions";
import { nouveauRegime } from "./revelation";
import { titresEnMots } from "./fiche-joueur";
import { ORDRE_TITRES } from "./puces-titres";
import { pointsDesVotes, pointsDesVotesTombes, type VoixDeLaSaison } from "./votes";

/** La feuille ne bouge plus depuis ce temps-là : l'admin a fini de la remplir. */
export const CALME = 30 * 60_000;
/** Les résultats partent au plus tôt ce temps après le coup d'envoi (jusqu'à la J4 ; dès la J5, la révélation). */
const APRES_COUP_D_ENVOI = 90;
/** L'heure de la ligue quand la journée ne dit pas la sienne (Sabri, 24/10). */
const HEURE_LIGUE = "12h30";

const minutes = (heure: string) => {
  const m = heure.match(/(\d{1,2})\s*h\s*(\d{2})?/i);
  return m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : 13 * 60;
};

/** La convocation ouverte, telle que la table convocations la garde. */
export interface ConvocationOuverte {
  id: number;
  date_label: string;
  created_at: string;
  /** L'heure et le lieu posés par l'admin en l'ouvrant. */
  heure?: string;
  lieu?: string;
}

export interface AnnonceConvocation {
  /** La clé de l'envoi (annonces_envois, push_envois.ref). */
  cle: string;
  j: number;
  titre: string;
  texte: string;
}

/** « 1er novembre », « 8 novembre ». */
function leDimanche(d: Date): string {
  return labelDateFr(d).replace(/^1 /, "1er ");
}

/** « à l'Hippodrome de Marcq », « au Five de Lille », « à Croix ». */
function aLieu(nom: string): string {
  if (/^[aeiouyéèh]/i.test(nom)) return `à l'${nom}`;
  if (/^(Le )/.test(nom)) return `au ${nom.slice(3)}`;
  if (/^(Les )/.test(nom)) return `aux ${nom.slice(4)}`;
  if (/^(La )/.test(nom)) return `à la ${nom.slice(3)}`;
  return `à ${nom}`;
}

/** La journée de ce dimanche dans la saison, si l'admin l'a déjà créée. */
function journeeDuDimanche(saison: Saison, d: Date): JourneeMeta | undefined {
  const cible = labelDateFr(d);
  const jm = jourMoisDuLibelle(cible);
  return saison.journees.find((m) => {
    const x = jourMoisDuLibelle(m.date);
    return !!x && !!jm && x.jour === jm.jour && x.mois === jm.mois;
  });
}

/**
 * La convocation à annoncer à cet instant, ou null : celle du prochain
 * dimanche, du lundi 9 h au vendredi 22 h (Paris) : les réponses closes, on ne
 * demande plus « Tu viens ? ». Le numéro, l'heure et le lieu viennent de la
 * journée de ce dimanche si elle est publiée ; sinon le numéro qui suit, à
 * l'heure et au lieu de la convocation, ceux que l'app montre.
 */
export function convocationAAnnoncer(
  saison: Saison,
  convocation: ConvocationOuverte | null,
  maintenant: Date
): AnnonceConvocation | null {
  if (!convocation) return null;
  const ici = instantParis(maintenant);
  if (ici.jourIso === 7 || ici.heure < 9 || ici.heure >= 22) return null;
  const dimanche = prochainDimanche(maintenant);
  if (convocation.date_label !== labelDateFr(dimanche)) return null;
  if (!reponsesOuvertesPour(convocation.date_label, maintenant)) return null;
  // Un admin peut l'avoir ouverte des semaines à l'avance ; celle d'une autre année ne s'annonce plus.
  if (maintenant.getTime() - new Date(convocation.created_at).getTime() > CONVOCATION_VALABLE_MS) return null;

  const derniere = [...saison.journees].sort((a, b) => b.j - a.j)[0];
  const propre = journeeDuDimanche(saison, dimanche);
  const j = propre?.j ?? (derniere?.j ?? 0) + 1;
  const heure = propre?.heure ?? convocation.heure ?? derniere?.heure ?? HEURE_LIGUE;
  const terrain = propre || !convocation.lieu ? terrainDeJournee(saison, propre ?? derniere ?? {}, convocation.lieu) : terrainDuMatch(saison, convocation.lieu);
  return {
    cle: `convocation-s${numeroSaison(saison)}-c${convocation.id}`,
    j,
    titre: `J${j} · Dimanche ${leDimanche(dimanche)}`,
    texte: `${heure}${terrain ? ` ${aLieu(terrain.nom)}` : ""}. Tu viens ?`,
  };
}

export interface AnnonceResultats {
  cle: string;
  j: number;
}

/**
 * La journée dont les résultats sont à annoncer, ou null : la dernière jouée,
 * toutes ses lignes « Présent » d'une équipe avec leur résultat, la saison
 * immobile depuis CALME (`publieLe`, saison.updated_at), 90 minutes au moins
 * après son coup d'envoi, jusqu'au surlendemain, de 9 h à 22 h 30 (Paris).
 * Jamais la J12 de la saison 1 : ses résultats finaux ont leur annonce
 * (devoilementAAnnoncer).
 */
export function resultatsAAnnoncer(saison: Saison, publieLe: number, maintenant: Date): AnnonceResultats | null {
  if (maintenant.getTime() - publieLe < CALME) return null;
  const ici = aParis(maintenant);
  if (ici.minutes < 9 * 60 || ici.minutes >= 22 * 60 + 30) return null;
  const meta = [...saison.journees].sort((a, b) => b.j - a.j).find((m) => journeeJouee(saison, m.j));
  if (!meta || (numeroSaison(saison) === FINALE_PEPITE.saison && meta.j === FINALE_PEPITE.j)) return null;
  const lignes = saison.entries.filter((e) => e.j === meta.j && e.statut === "Présent" && e.team && !e.extraTime);
  if (lignes.length === 0 || lignes.some((e) => !e.result)) return null;

  const jm = jourMoisDuLibelle(meta.date);
  if (!jm) return null;
  const jour = Date.UTC(ici.annee, jm.mois - 1, jm.jour);
  const aujourdhui = Date.UTC(ici.annee, ici.mois - 1, ici.jour);
  const ecart = Math.round((aujourdhui - jour) / (24 * 3600_000));
  if (ecart < 0 || ecart > 2) return null;
  if (ecart === 0 && !nouveauRegime(numeroSaison(saison), meta.j) && ici.minutes < minutes(meta.heure ?? HEURE_LIGUE) + APRES_COUP_D_ENVOI) return null;
  return { cle: `resultats-s${numeroSaison(saison)}-j${meta.j}`, j: meta.j };
}

/** La notification d'une journée rattrapée part pendant ce temps-là après sa reprise. */
const NOTIF_REPRISE = 2 * 24 * 3600_000;

/** La journée rattrapée à annoncer par notification, ou null : reprise depuis CALME au moins, deux jours au plus, de 9 h à 22 h (Paris). */
export function repriseAAnnoncer(saison: Saison, maintenant: Date): AnnonceResultats | null {
  const ici = instantParis(maintenant);
  if (ici.heure < 9 || ici.heure >= 22) return null;
  const meta = journeeRattrapee(saison, maintenant);
  if (!meta?.reprise) return null;
  const depuis = maintenant.getTime() - Date.parse(meta.reprise.le);
  if (depuis < CALME || depuis > NOTIF_REPRISE) return null;
  return { cle: `reprise-s${numeroSaison(saison)}-j${meta.j}`, j: meta.j };
}

/** Ce qu'une journée a donné à un joueur : ses points, ses buts, ses passes ; null s'il n'y était pas. */
export function gainDeJournee(saison: Saison, j: number, joueur: string): { points: number; buts: number; passes: number } | null {
  if (isHidden(joueur)) return null;
  const jugee = appliquerMvpAuto(saison);
  const e = jugee.entries.find((x) => x.j === j && x.player === joueur && x.statut === "Présent" && !x.extraTime);
  return e ? { points: pointsPepite(jugee)(e), buts: e.buts, passes: e.passes } : null;
}

/** Le texte d'une journée rattrapée pour un joueur (son nom de saison). */
export function texteReprise(saison: Saison, j: number, joueur: string): { titre: string; texte: string } {
  const g = gainDeJournee(saison, j, joueur);
  if (!g) return { titre: `La J${j} est rattrapée`, texte: "Les stats et le classement sont à jour." };
  const stats = [g.buts && pluriel(g.buts, "but", "buts"), g.passes && pluriel(g.passes, "passe décisive", "passes décisives")].filter(Boolean).join(", ");
  return {
    titre: `La J${j} est rattrapée · +${pluriel(g.points, "point", "points")}`,
    texte: stats ? `${stats}. Tes stats sont dans l'app.` : "Ta présence et la victoire comptent au classement.",
  };
}

/** Les points des votes restent à la une des Actus, et leur notification part, ce temps-là après le dévoilement. */
const ANNONCE_VOTES = 5 * 24 * 3600_000;

/** L'annonce des points des votes est-elle à la une des Actus ? Dès le dévoilement de la J12, cinq jours. */
export function votesALaUne(saison: Saison, maintenant: Date): boolean {
  const depuis = maintenant.getTime() - Date.parse(FINALE_PEPITE.devoilee ?? "");
  return depuis >= 0 && depuis < ANNONCE_VOTES && pointsDesVotesTombes(saison, maintenant);
}

/** La notification des points des votes, ou null : à la une depuis CALME au moins, de 9 h à 22 h (Paris). */
export function votesAAnnoncer(saison: Saison, maintenant: Date): { cle: string } | null {
  const ici = instantParis(maintenant);
  if (ici.heure < 9 || ici.heure >= 22 || !votesALaUne(saison, maintenant)) return null;
  if (maintenant.getTime() - Date.parse(FINALE_PEPITE.devoilee!) < CALME) return null;
  return { cle: `votes-s${numeroSaison(saison)}` };
}

/** Ce que toute la ligue reçoit au dévoilement : jamais un nom, l'app les révèle. */
export const TEXTE_DEVOILEMENT = {
  titre: "Résultats finaux de la saison 1",
  texte: "Le classement final et les podiums sont dans les Actus.",
};

/** La notification des résultats finaux, ou null : du dévoilement au lendemain, de 9 h à 22 h (Paris). */
export function devoilementAAnnoncer(saison: Saison, maintenant: Date): { cle: string } | null {
  const ici = instantParis(maintenant);
  const depuis = maintenant.getTime() - Date.parse(FINALE_PEPITE.devoilee ?? "");
  if (numeroSaison(saison) !== FINALE_PEPITE.saison || !(depuis >= 0 && depuis < 24 * 3600_000) || ici.heure < 9 || ici.heure >= 22) return null;
  return { cle: `devoilement-s${FINALE_PEPITE.saison}` };
}

/** Sa prochaine heure à venir, puis celle du message des votes ; null ensuite. Les téléphones ouverts d'ici là resonnent à ce moment-là. */
export function heureDuDevoilement(saison: Saison, maintenant: Date): string | null {
  const heure = Date.parse(FINALE_PEPITE.devoilee ?? "");
  if (Number.isNaN(heure) || numeroSaison(saison) !== FINALE_PEPITE.saison) return null;
  const suivante = [heure, heure + CALME].find((h) => h > maintenant.getTime());
  return suivante ? new Date(suivante).toISOString() : null;
}

/** Le message des points des votes a-t-il encore à partir ? Un jour après le dévoilement, une plage de 9 h à 22 h est passée : la saison peut se clôturer. */
export const votesEnEnvoi = (saison: Saison, maintenant: Date): boolean =>
  votesALaUne(saison, maintenant) && maintenant.getTime() - Date.parse(FINALE_PEPITE.devoilee!) < 24 * 3600_000;

export interface ExempleDeVotes {
  noms: string[];
  recues: number;
}

/**
 * L'exemple de la règle (Bola : « tu peux très bien citer des exemples ») : des
 * joueurs au même nombre de votes, tous gagnants, donc sans point. Le plus
 * grand nombre partagé par deux joueurs au moins ; à défaut, le premier.
 */
export function exempleDeVotes(voix: ReadonlyMap<string, VoixDeLaSaison>): ExempleDeVotes | null {
  const parNombre = new Map<number, string[]>();
  for (const [nom, v] of voix) {
    if (v.recues > 0 && v.sansCarte === 0 && !isHidden(nom)) parNombre.set(v.recues, [...(parNombre.get(v.recues) ?? []), nom]);
  }
  const groupes = [...parNombre].sort(([a], [b]) => b - a);
  const g = groupes.find(([, noms]) => noms.length > 1) ?? groupes[0];
  return g ? { recues: g[0], noms: g[1].sort((a, b) => a.localeCompare(b, "fr")).slice(0, 3) } : null;
}

/** La notification des points des votes d'un joueur ; null s'il n'en a pas. */
export function texteVotes(voix: ReadonlyMap<string, VoixDeLaSaison>, joueur: string): { titre: string; texte: string } | null {
  const n = voix.get(joueur)?.sansCarte ?? 0;
  if (!n) return null;
  const points = pointsDesVotes(n);
  const regle = `${pluriel(n, "vote reçu", "votes reçus")} cette saison sans avoir la carte. Divisé par 2, arrondi au-dessus.`;
  const x = exempleDeVotes(voix);
  const exemple = x ? ` ${etListe(x.noms)} : ${pluriel(x.recues, "vote", "votes")}${x.noms.length > 1 ? " chacun" : ""}, tous gagnants, donc 0 point.` : "";
  return {
    titre: `+${pluriel(points, "point Pépite", "points Pépite")} pour tes votes`,
    texte: (regle + exemple).length <= 180 ? regle + exemple : regle,
  };
}

const pluriel = (n: number, un: string, des: string) => `${n} ${n > 1 ? des : un}`;

/** « Kader », « Kader et Léo », « Kader, Léo et Awa ». */
function etListe(noms: string[]): string {
  return noms.length <= 1 ? (noms[0] ?? "") : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
}

/** « Tu montes en D2. », « Tu descends en D3. », « Tu restes en D1. » : la division que la journée lui donne. */
function phraseDivision(divisions: EtatDivisions | null | undefined, j: number, joueur: string): string | null {
  const bilan = dernierBilan(divisions ?? null);
  const m = bilan?.j === j ? bilan.parNom.get(joueur) : undefined;
  if (!m || isHidden(joueur)) return null;
  const verbe = m.vers < m.de ? "montes" : m.vers > m.de ? "descends" : "restes";
  return `Tu ${verbe} en ${nomDivision(m.vers)}.`;
}

/** Le texte, et la phrase de division au bout s'il reste la place (180 signes, lib/sfl/push.ts). */
function avecDivision(r: { titre: string; texte: string }, division: string | null): { titre: string; texte: string } {
  if (!division) return r;
  const texte = [r.texte, division].filter(Boolean).join(" ");
  return texte.length <= 180 ? { ...r, texte } : r;
}

/**
 * Le texte des résultats d'une journée pour un joueur (son nom de saison).
 * `divisions` : celles de la même vue (lue.divisions) ; la phrase de
 * division s'ajoute au bout quand la journée vient de les recouper.
 */
export function texteResultats(saison: Saison, j: number, joueur: string, divisions?: EtatDivisions | null): { titre: string; texte: string } {
  return avecDivision(texteSansDivision(saison, j, joueur), phraseDivision(divisions, j, joueur));
}

function texteSansDivision(saison: Saison, j: number, joueur: string): { titre: string; texte: string } {
  const s = appliquerMvpAuto(saison);
  // Jamais un joueur masqué (Sabri, un arbitre, une place X) dans un texte envoyé à la ligue.
  const mvps = [...new Set(s.entries.filter((e) => e.j === j && e.mvp && !isHidden(e.player)).map((e) => e.player))];
  const ligne = s.entries.find((e) => e.j === j && e.player === joueur && e.statut === "Présent" && !e.extraTime);
  const prenom = (nom: string) => nom.split(" ")[0];
  // Tous ses titres du jour (votes posés), dans l'ordre des puces : un même
  // joueur peut être MVP, Impact et Mur. Le MVP se dit dans le titre ; l'Impact
  // et le Mur, ceux de son équipe, dans le texte.
  const titres = ligne ? ORDRE_TITRES.filter((t) => ligne[t]) : [];
  const dEquipe = titresEnMots(titres.filter((t) => t !== "mvp"), "ton");

  if (ligne?.mvp) {
    const cartes = titres.length > 1 ? `Tes ${titres.length} cartes sont dans les Actus.` : "Ta carte est dans les Actus.";
    return {
      titre: `J${j} · Tu es le MVP`,
      texte: [`${pluriel(ligne.buts, "but", "buts")}, ${pluriel(ligne.passes, "passe décisive", "passes décisives")}.`, dEquipe && `${dEquipe}.`, cartes]
        .filter(Boolean)
        .join(" "),
    };
  }
  const journee = computeJournees(s).find((x) => x.j === j);
  const place = journee ? findPlayerMatch(journee, joueur) : null;
  if (ligne && place) {
    const pour = place.team.score;
    const contre = place.opponents.score;
    const issue = pour > contre ? "Victoire" : pour < contre ? "Défaite" : "Nul";
    // Le MVP de SON match : chaque match a le sien.
    const duMatch = new Set([...place.team.players, ...place.opponents.players].map((p) => p.name));
    const siens = mvps.filter((n) => duMatch.has(n));
    return {
      titre: `J${j} · ${issue} ${pour} – ${contre}`,
      texte: [`Avec les ${place.team.name}.`, dEquipe ? `${dEquipe}.` : "", siens.length ? `MVP du match : ${etListe(siens.map(prenom))}.` : ""]
        .filter(Boolean)
        .join(" "),
    };
  }
  const duJour = mvps.length ? `MVP du jour : ${etListe(mvps.map(prenom))}.` : "";
  return { titre: `J${j} · Les résultats sont là`, texte: [duJour, "Scores et classement dans les Actus."].filter(Boolean).join(" ") };
}
