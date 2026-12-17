// Les motifs des notifications : pourquoi un joueur est prévenu sur son
// téléphone. Chaque route qui prévient donne le sien à l'envoi
// (lib/server/push-envoi.ts, prevenir), et Admin → Activité & rétention →
// Notifications les range par famille, avec pour chacun le geste qu'on en
// attendait. Sabri, 23/10 : « combien ont activé la notification et ce à
// quoi ils ont répondu suite à un motif […] Range bien pour qu'on arrive
// encore bien à s'y retrouver dans l'analyse pour améliorer ».
//
// Le geste attendu, c'est la base qui le reconnaît, sans rien demander à
// l'app : les triggers push_effet_* de supabase/schema.sql le donnent à la
// notification qui l'attendait. Ajouter un motif : l'écrire ici, le donner à
// l'envoi et, s'il attend un geste, l'ajouter à la liste de son trigger.
//
// Module pur, partagé par le serveur et la page admin.

export type FamilleNotif = "vestiaire" | "prive" | "match" | "equipe" | "ligue" | "annonce";

/** Dans l'ordre de la page. */
export const FAMILLES_NOTIF: { id: FamilleNotif; label: string }[] = [
  { id: "vestiaire", label: "Vestiaire" },
  { id: "prive", label: "Messages privés" },
  { id: "match", label: "Matchs entre joueurs" },
  { id: "equipe", label: "Bola Team" },
  { id: "ligue", label: "Ligue" },
  { id: "annonce", label: "Annonces de l'admin" },
];

interface DefMotif {
  famille: FamilleNotif;
  label: string;
  /** Le geste attendu, en clair ; null quand la toucher suffit. */
  effet: string | null;
}

const AU_VESTIAIRE = "a écrit ou réagi au Vestiaire";
const AU_MATCH = "a écrit ou réagi dans la discussion du match";
const A_L_EQUIPE = "a écrit ou réagi dans la discussion de l'équipe";
const EN_PRIVE = "a répondu ou réagi dans la conversation";

/** Dans l'ordre de la page, famille par famille. */
export const MOTIFS_NOTIF = {
  "vestiaire-message": { famille: "vestiaire", label: "Un nouveau message", effet: AU_VESTIAIRE },
  "vestiaire-reponse": { famille: "vestiaire", label: "On lui répond", effet: AU_VESTIAIRE },
  "vestiaire-cite": { famille: "vestiaire", label: "On le cite (@pseudo)", effet: AU_VESTIAIRE },
  "vestiaire-en-avant": { famille: "vestiaire", label: "On le met en avant", effet: AU_VESTIAIRE },
  "vestiaire-reaction": { famille: "vestiaire", label: "Une réaction reçue", effet: AU_VESTIAIRE },

  // Messages privés (24/10) : seul le destinataire est prévenu, ou l'auteur du message qui reçoit une réaction.
  "prive-message": { famille: "prive", label: "Un message privé", effet: EN_PRIVE },
  "prive-reaction": { famille: "prive", label: "Une réaction à son message", effet: EN_PRIVE },

  "match-invitation": { famille: "match", label: "Invitation à un match", effet: "a répondu à l'invitation" },
  "match-arrivee": { famille: "match", label: "Un joueur le rejoint", effet: AU_MATCH },
  "match-message": { famille: "match", label: "Un nouveau message", effet: AU_MATCH },
  "match-reponse": { famille: "match", label: "On lui répond", effet: AU_MATCH },
  "match-cite": { famille: "match", label: "On le cite (@pseudo)", effet: AU_MATCH },
  "match-reaction": { famille: "match", label: "Une réaction reçue", effet: AU_MATCH },
  "match-veille": { famille: "match", label: "Le rappel de la veille", effet: AU_MATCH },
  "match-modifie": { famille: "match", label: "Nouveau rendez-vous", effet: AU_MATCH },
  "match-annule": { famille: "match", label: "Match annulé", effet: null },
  // Le résultat d'un match Bola, à confirmer ou infirmer (28/10) ; « accepte » ou « refuse » (push_effet_confirmation).
  "match-resultat": { famille: "match", label: "Un résultat à confirmer", effet: "a confirmé ou infirmé" },
  // Un joueur infirme : l'organisateur peut corriger la feuille (enregistrer_feuille_bola, « corrige »).
  "match-conteste": { famille: "match", label: "Résultat infirmé", effet: "a corrigé la feuille" },

  "equipe-invitation": { famille: "equipe", label: "Invitation à signer", effet: "a répondu à l'invitation" },
  "equipe-relance": { famille: "equipe", label: "Le capitaine relance", effet: "a répondu à l'invitation" },
  "equipe-signature": { famille: "equipe", label: "Un joueur a signé", effet: null },
  "equipe-active": { famille: "equipe", label: "L'équipe est active", effet: null },
  // La feuille d'un match remplie par l'autre équipe : confirmer, ou corriger (24/10).
  "equipe-resultat": { famille: "equipe", label: "Un score à confirmer", effet: "a rempli sa feuille" },
  // Mis sur la feuille d'avant-match par l'entraîneur (ou le capitaine), une fois tant qu'il y reste (03/11).
  "equipe-feuille": { famille: "equipe", label: "Sur la feuille du match", effet: null },
  "equipe-message": { famille: "equipe", label: "Un nouveau message", effet: A_L_EQUIPE },
  "equipe-reponse": { famille: "equipe", label: "On lui répond", effet: A_L_EQUIPE },
  "equipe-cite": { famille: "equipe", label: "On le cite (@pseudo)", effet: A_L_EQUIPE },
  "equipe-reaction": { famille: "equipe", label: "Une réaction reçue", effet: A_L_EQUIPE },

  missions: { famille: "ligue", label: "Missions Bola", effet: "a répondu à ses missions" },
  felicitation: { famille: "ligue", label: "On le félicite", effet: null },
  suivi: { famille: "ligue", label: "Un joueur le suit", effet: "l'a suivi en retour" },
  // Déjà suivi par lui : il n'y a rien à faire en retour.
  "suivi-retour": { famille: "ligue", label: "On le suit en retour", effet: null },
  // La veille de la J3 : où il tomberait si on coupait ce soir (lib/sfl/divisions.ts).
  divisions: { famille: "ligue", label: "L'annonce des divisions", effet: null },
  // La veille de chaque dimanche de l'arc 1 : « J4 · La journée de Miken » (lib/sfl/outsiders.ts).
  outsider: { famille: "ligue", label: "La journée de l'outsider", effet: null },
  // Une heure avant son match du dimanche, à chaque joueur de la feuille (28/11, lib/sfl/rappel-avant-match.ts).
  "rappel-match": { famille: "ligue", label: "Le rappel 1 h avant le match", effet: null },
  // La convocation du dimanche, le lundi matin, à toute la ligue (lib/sfl/annonces-ligue.ts).
  convocation: { famille: "ligue", label: "La convocation du dimanche", effet: "a répondu à la convocation" },
  // Les résultats, les MVP et les divisions d'une journée, à sa révélation (lib/sfl/annonces-ligue.ts, revelation.ts).
  resultats: { famille: "ligue", label: "Les résultats et les divisions de la journée", effet: null },
  // « J4 en ligne » : l'admin publie une journée préparée en brouillon (30/10, saisie/brouillon.ts).
  publication: { famille: "ligue", label: "La journée en ligne", effet: null },
  // Un carton jaune (un retard) ou rouge (le troisième), au seul joueur qui le reçoit (01/11, lib/sfl/cartons.ts).
  carton: { famille: "ligue", label: "Un carton reçu", effet: null },
  // Une nouvelle vidéo dans les Actus, lancée par l'admin (lib/sfl/videos.ts).
  video: { famille: "ligue", label: "Une nouvelle vidéo", effet: "a regardé la vidéo" },

  // Bola Plus avant la fin du prix premiers joueurs, aux joueurs pas encore abonnés (08/12, lib/sfl/relance-bola-plus.ts).
  "bola-plus-relance": { famille: "ligue", label: "La relance Bola Plus", effet: null },

  // Un joueur hors SFL (ou supporter) touche « Je veux jouer » : aux admins (Bola, 17/12 ; api/ligue/demande).
  "demande-sfl": { famille: "ligue", label: "Un joueur veut entrer dans la SFL", effet: null },

  annonce: { famille: "annonce", label: "Annonce à toute la ligue", effet: null },
} as const satisfies Record<string, DefMotif>;

export type MotifNotif = keyof typeof MOTIFS_NOTIF;

export const estMotif = (m: string): m is MotifNotif => Object.hasOwn(MOTIFS_NOTIF, m);

/** Le motif d'une ligne lue en base ; un motif inconnu de cette version reste lisible. */
export function defMotif(m: string): DefMotif {
  return estMotif(m) ? MOTIFS_NOTIF[m] : { famille: "annonce", label: m, effet: null };
}

function invitations(oui: number, non: number): string {
  return `${oui} ${oui > 1 ? "acceptées" : "acceptée"} · ${non} ${non > 1 ? "refusées" : "refusée"}`;
}

/**
 * Les motifs qui attendent un oui ou un non (push_envois.effet : accepte,
 * refuse), dits en clair. Une invitation d'équipe : signer fait un oui ;
 * la refuser, ou signer ailleurs, un non. Les missions : une seule acceptée
 * fait un oui ; passer sans rien accepter, un non.
 */
export const REPONSES_NOTIF: Partial<Record<MotifNotif, (oui: number, non: number) => string>> = {
  "match-invitation": invitations,
  "match-resultat": (oui, non) => `${oui} ${oui > 1 ? "confirmés" : "confirmé"} · ${non} ${non > 1 ? "infirmés" : "infirmé"}`,
  "equipe-invitation": invitations,
  "equipe-relance": invitations,
  missions: (oui, non) => `${oui} ${oui > 1 ? "ont accepté" : "a accepté"} · ${non} ${non > 1 ? "ont passé" : "a passé"}`,
};
