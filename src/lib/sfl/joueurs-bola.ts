// Les joueurs Bola vus par l'admin (Bola, 25/12/2026 : « qu'on ait les joueurs
// de la SFL et les joueurs Bola simples, qu'on puisse les voir »), en logique
// pure (tools/joueurs-bola-check.ts).
//
// Un joueur Bola : inscrit seul, par un parrain ou par un lien d'équipe, et pas
// dans l'effectif de la SFL. /api/comptes/joueurs-bola rend leur liste à
// l'admin ; l'onglet Joueurs les montre, et « Créer un compte » les propose
// pendant la frappe, pour ne pas faire un second compte à quelqu'un qui en a
// déjà un.
//
// Pourquoi pas le nom exact : le 25/12, Ilhiane Zarouri (« Ilhiane » sur Bola,
// @abominable) a reçu un second compte, « Ilhiane Z ». La fenêtre ne comparait
// que le nom entier : « Ilian », « Ilhiane Z » dans le prénom, ou un « Ilhiane »
// tapé avant la réponse du serveur passaient sans un mot.

import { libelleJour } from "./admin-joueurs";
import { normaliser } from "./recherche-joueur";
import { distance, phonetique, rangTolerant } from "./recherche-tolerante";

export interface JoueurBola {
  id: string;
  /** Son nom de saison (profiles.name) : celui que prend l'effectif s'il entre dans la SFL. */
  name: string;
  /** Son pseudo, avec ou sans @. */
  username: string;
  /** Le nom que l'app montre (profiles.nom_affiche). */
  affiche?: string | null;
  prenom?: string | null;
  nom?: string | null;
  poste?: string | null;
  compte?: string | null;
  /** Son inscription (ISO). */
  inscritLe?: string | null;
  /** Le prénom de son parrain, s'il en a un. */
  parrain?: string | null;
}

export const pseudoDe = (j: JoueurBola): string => `@${j.username.replace(/^@/, "")}`;

/** Comment l'admin le reconnaît : prénom et nom de sa fiche, sinon le nom que l'app montre. */
export function nomComplet(j: JoueurBola): string {
  return [j.prenom, j.nom].map((x) => x?.trim()).filter(Boolean).join(" ") || j.affiche || j.name;
}

/** « @abominable · inscrit hier ». */
export function ligneJoueurBola(j: JoueurBola, maintenant: Date): string {
  return [pseudoDe(j), j.compte === "supporter" ? "supporter" : j.compte === "staff" ? "staff" : null, j.inscritLe ? libelleJour("inscrit", new Date(j.inscritLe), maintenant) : null]
    .filter(Boolean)
    .join(" · ");
}

export const clesJoueurBola = (j: JoueurBola): (string | null | undefined)[] => [j.name, j.affiche, nomComplet(j), j.username.replace(/^@/, "")];

const mots = (s: string | null | undefined) => normaliser(s ?? "").split(" ").filter(Boolean);

/** Le même prénom, à l'orthographe près : « Ilian » et « Ilhiane », pas « Moh » et « Mohamed ». */
function memeMot(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 3 || b.length < 3) return false;
  return phonetique(a) === phonetique(b) || (Math.min(a.length, b.length) >= 5 && distance(a, b, 1) <= 1);
}

export interface Rapproche {
  joueur: JoueurBola;
  /** Le même prénom, et rien dans le nom ne dit le contraire : l'admin doit trancher. */
  sur: boolean;
}

/** Un mot du nom : le même, ou l'un est l'initiale (ou le début) de l'autre. */
const memeNom = (a: string, b: string) => a.startsWith(b) || b.startsWith(a) || memeMot(a, b);

/**
 * Les joueurs Bola qui ressemblent à ce que l'admin tape, les plus sûrs
 * d'abord. Le nom peut manquer, tenir en une initiale, ou être tapé dans la
 * case du prénom (« Ilhiane Z »). Un prénom composé se reconnaît à son premier
 * mot (« Mohamed Ali » et « Mohamed »).
 */
export function rapprocher(joueurs: readonly JoueurBola[], prenom: string, nom = "", max = 4): Rapproche[] {
  const p = mots(prenom);
  if (p.join("").length < 2) return [];
  // Le nom : sa case, sinon ce qui suit le premier mot du prénom.
  const n = mots(nom).length ? mots(nom) : p.slice(1);
  const trouves: { r: Rapproche; rang: number; i: number }[] = [];
  joueurs.forEach((joueur, i) => {
    const cles = clesJoueurBola(joueur);
    // Le pseudo n'est pas un prénom : il aide à trouver, pas à être sûr.
    const siens = [...mots(joueur.name), ...mots(joueur.affiche), ...mots(joueur.prenom), ...mots(joueur.nom)];
    const prenoms = siens.filter((w) => memeMot(p[0], w));
    const autres = siens.filter((w) => !prenoms.includes(w));
    // Sûr : le même prénom, et son nom, s'il en a un de connu, ne dit pas le contraire.
    const sur = prenoms.length > 0 && (autres.length === 0 || n.every((t) => autres.some((w) => memeNom(t, w)) || prenoms.some((w) => memeMot(t, w))));
    // Tous les mots tapés, sinon le premier seul, après les autres.
    const seul = rangTolerant(cles, p[0]);
    const rang = rangTolerant(cles, p.join(" ")) ?? (p.length > 1 && seul != null ? seul + 10 : null);
    if (sur || rang != null) trouves.push({ r: { joueur, sur }, rang: sur ? -1 : (rang ?? 99), i });
  });
  return trouves
    .sort((a, b) => a.rang - b.rang || a.i - b.i)
    .slice(0, max)
    .map((x) => x.r);
}
