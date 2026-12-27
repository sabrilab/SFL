// Les concepts de la SFL (Bola, 27/12/2026 : « quand j'ai des concepts comme
// ça, j'aimerais bien créer des nouvelles cartes ») : le 1 contre 1 du 3
// janvier, sa finale, puis d'autres. Chacun a sa carte sur la Map
// (components/sfl/concepts/carte-concept.tsx) et son « Je viens ».
//
// Ce n'est jamais une journée de la ligue : ni numéro (J13), ni convocation,
// ni points. Tout vit dans public.concepts et public.concept_joueurs
// (supabase/schema.sql), que l'admin règle depuis la Map.
//
// Une réponse est scellée, comme pour un match : le joueur répond une fois,
// l'admin seul la retire.
//
// Un nouveau dessin de carte : une ligne dans FACES, et son image dans
// carte-concept.tsx. Sans dessin, la carte écrit le nom en grandes lettres.

import { supabase } from "@/lib/supabase";
import { conceptsDemo, ecrireDemo, FAUX_JOUEUR } from "@/lib/sfl/concepts-demo";
import { isHidden } from "@/lib/sfl/hidden";
import { heureLisible } from "@/lib/sfl/moment-du-match";

/** Les dessins de carte. */
export const FACES = { "1c1": "1 contre 1", mots: "Le nom en lettres" } as const;
export type Face = keyof typeof FACES;

export interface Concept {
  id: number;
  face: Face;
  /** « 1 contre 1 ». */
  nom: string;
  /** « La finale » : elle devient le titre de sa carte. */
  etape: string | null;
  /** « 2027-01-03 ». */
  jour: string;
  /** « 14h00 » ; null tant qu'elle n'est pas fixée. */
  heure: string | null;
  lieu: string | null;
  adresse: string | null;
  lat: number | null;
  lng: number | null;
  /** Publié : sur la Map pour tous. Sinon l'admin seul l'y voit, marqué « Caché ». */
  ouvert: boolean;
  /** « Je viens » est ouvert. */
  reponses: boolean;
}

export type ReponseConcept = "present" | "absent";

/** Un concept et ses réponses, par nom de saison, dans l'ordre d'arrivée. */
export interface ConceptLu extends Concept {
  joueurs: { id: string; name: string; reponse: ReponseConcept }[];
}

export type ReglagesConcept = Omit<Concept, "id">;

/* -------------------------------- Lire -------------------------------- */

export const titreDuConcept = (c: Pick<Concept, "nom" | "etape">) => c.etape ?? c.nom;

/** La finale a sa carte de nuit : tout noir, les chiffres en jaune. */
export const estFinale = (c: Pick<Concept, "etape">) => /finale/i.test(c.etape ?? "");

/** Ceux qui viennent, sans les joueurs masqués. */
export const venusDe = (c: ConceptLu) => c.joueurs.filter((j) => j.reponse === "present" && !isHidden(j.name)).map((j) => j.name);

/** Ce qu'il reste à voir : le jour même compris, dans l'ordre des dates. Un admin voit aussi ce qui est caché, pour le publier. */
export const aVenir = (concepts: ConceptLu[], aujourdhui: string, admin = false) =>
  concepts.filter((c) => (c.ouvert || admin) && !!aujourdhui && c.jour >= aujourdhui).sort((a, b) => a.jour.localeCompare(b.jour) || (a.heure ?? "").localeCompare(b.heure ?? ""));

const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MOIS = ["janv.", "févr.", "mars", "avril", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** Le dimanche qui vient, après « 2026-12-27 » : le jour proposé à un nouveau concept. */
export function dimancheSuivant(jour: string): string {
  const [a, m, j] = jour.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j + 7 - new Date(Date.UTC(a, m - 1, j)).getUTCDay())).toISOString().slice(0, 10);
}

/** « Dim. 3 janv. · 14 h », ou sans l'heure ; `court` : sans le jour de la semaine. Écrit à la main : aucun navigateur n'y met sa langue. */
export function quandDuConcept(c: Pick<Concept, "jour" | "heure">, court = false): string {
  const [a, m, j] = c.jour.split("-").map(Number);
  const nom = JOURS[new Date(Date.UTC(a, m - 1, j)).getUTCDay()];
  return [`${court ? "" : `${nom[0].toUpperCase()}${nom.slice(1)} `}${j} ${MOIS[m - 1]}`, c.heure && heureLisible(c.heure)].filter(Boolean).join(" · ");
}

/**
 * Qui se fait face sur la carte : moi à gauche si je viens, contre le dernier
 * arrivé ; sinon les deux derniers. Un côté sans joueur montre son « 1 ».
 */
export function faceAFace(venus: string[], moi: string, detoure: (nom: string) => boolean): [string | null, string | null] {
  const autres = venus.filter((n) => n !== moi && detoure(n));
  const dernier = autres.at(-1) ?? null;
  if (venus.includes(moi)) return [detoure(moi) ? moi : null, dernier];
  return autres.length > 1 ? [autres.at(-2)!, dernier] : [dernier, null];
}

/* -------------------------------- La base -------------------------------- */

const COLONNES = "id, face, nom, etape, jour, heure, lieu, adresse, lat, lng, ouvert, reponses, concept_joueurs ( player_id, reponse, created_at, profiles ( name ) )";

type Un<T> = T | T[] | null;
interface Ligne extends Omit<Concept, "face"> {
  face: string;
  concept_joueurs: { player_id: string; reponse: ReponseConcept; created_at: string; profiles: Un<{ name: string }> }[];
}

const PRODUCTION = process.env.NEXT_PUBLIC_BOLA_ENV === "production";
/** PostgREST ou Postgres : la table n'existe pas (un aperçu, avant la mise en ligne). */
const TABLE_ABSENTE = new Set(["PGRST205", "42P01"]);
/** Dans un aperçu sans la table, tout se passe sur le téléphone (concepts-demo.ts). */
let demo = false;

/** Tous les concepts que j'ai le droit de voir ; lève si la base ne répond pas. */
export async function listerConcepts(): Promise<ConceptLu[]> {
  const { data, error } = await supabase().from("concepts").select(COLONNES).order("jour");
  if (error) {
    if (!TABLE_ABSENTE.has(error.code)) throw new Error(error.message);
    demo = !PRODUCTION;
    // Caché, personne n'a encore pu répondre : les inscrits d'exemple arrivent avec la publication.
    return demo ? conceptsDemo().map((c) => (c.ouvert ? c : { ...c, joueurs: [] })).sort((a, b) => a.jour.localeCompare(b.jour)) : [];
  }
  demo = false;
  return (data as unknown as Ligne[]).map(({ concept_joueurs, ...c }) => ({
    ...c,
    face: c.face in FACES ? (c.face as Face) : "mots",
    joueurs: [...concept_joueurs]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .flatMap((r) => {
        const name = (Array.isArray(r.profiles) ? r.profiles[0] : r.profiles)?.name;
        return name ? [{ id: r.player_id, name, reponse: r.reponse }] : [];
      }),
  }));
}

/** Prévient les écrans de cet appareil, sans attendre le temps réel (use-concepts.ts). */
export const CONCEPTS_EVENT = "sfl-concepts";
const prevenir = () => window.dispatchEvent(new Event(CONCEPTS_EVENT));

/** Je réponds, une fois. « figee » : la base avait déjà ma réponse. */
export async function repondreConcept(id: number, nom: string, reponse: ReponseConcept): Promise<"ok" | "figee" | "erreur"> {
  if (demo) {
    ecrireDemo((l) => l.map((c) => (c.id === id ? { ...c, joueurs: [...c.joueurs.filter((j) => j.name !== nom), { id: FAUX_JOUEUR, name: nom, reponse }] } : c)));
    prevenir();
    return "ok";
  }
  try {
    const sb = supabase();
    const { data } = await sb.auth.getUser();
    if (!data.user) return "erreur";
    const { error } = await sb.from("concept_joueurs").insert({ concept_id: id, player_id: data.user.id, reponse });
    prevenir();
    return !error ? "ok" : error.code === "23505" ? "figee" : "erreur";
  } catch {
    return "erreur";
  }
}

/* ------------------------------ Les réglages ------------------------------ */

const REFUS = "La base a refusé. Réessaie dans un instant.";

/** Une écriture d'admin ; null si c'est fait, sinon le message à montrer. */
async function ecrire(enDemo: (l: ConceptLu[]) => ConceptLu[], enBase: () => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<string | null> {
  if (demo) {
    ecrireDemo(enDemo);
    prevenir();
    return null;
  }
  try {
    const { data, error } = await enBase();
    // Une règle RLS qui refuse ne lève rien : elle ne rend aucune ligne.
    if (error || !data?.length) return error?.message ?? REFUS;
    prevenir();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Base injoignable.";
  }
}

export const creerConcept = (c: ReglagesConcept) =>
  ecrire(
    (l) => [...l, { ...c, id: Math.max(0, ...l.map((x) => x.id)) + 1, joueurs: [] }],
    () => supabase().from("concepts").insert(c).select("id"),
  );

export const reglerConcept = (id: number, champs: Partial<ReglagesConcept>) =>
  ecrire(
    (l) => l.map((c) => (c.id === id ? { ...c, ...champs } : c)),
    () => supabase().from("concepts").update(champs).eq("id", id).select("id"),
  );

export const supprimerConcept = (id: number) =>
  ecrire(
    (l) => l.filter((c) => c.id !== id),
    () => supabase().from("concepts").delete().eq("id", id).select("id"),
  );

/** Efface la réponse d'un joueur : il peut répondre de nouveau. */
export const retirerJoueur = (id: number, joueur: { id: string; name: string }) =>
  ecrire(
    (l) => l.map((c) => (c.id === id ? { ...c, joueurs: c.joueurs.filter((j) => j.name !== joueur.name) } : c)),
    () => supabase().from("concept_joueurs").delete().eq("concept_id", id).eq("player_id", joueur.id).select("player_id"),
  );
