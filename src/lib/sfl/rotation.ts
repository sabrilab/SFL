// La rotation à trois équipes sur un seul terrain (13/12/2026, J10 à 15).
//
// Sabri, 13/12 : « on n'est que 15, on ne pourra pas jouer 2 matchs. On va
// jouer en faisant une rotation des 3 équipes sur le même terrain. Changement
// d'équipe tous les 5 minutes ou tous les 2 buts. » La règle :
//   · une manche dure 5 minutes, ou s'arrête dès qu'une équipe a marqué 2 buts
//     dans la manche (2 buts POUR elle, pas 2 buts dans le match) ;
//   · le perdant sort, l'équipe qui attendait entre, le gagnant reste ;
//   · à la fin des 5 minutes, 1-0 : le perdant sort ;
//   · à la fin des 5 minutes, match nul : sort l'équipe qui était DÉJÀ sur le
//     terrain (celle qui vient d'entrer reste). À la première manche, les deux
//     sont entrées ensemble : l'admin choisit.
//
// Tout est pur ici (l'état est un document JSON) : la page
// (components/sfl/admin/rotation) et le banc tools/rotation-check.ts le lisent.
// La journée compte comme une journée spéciale pour les points Pépite :
// comment les répartir reste à trancher (Sabri, 13/12), le document garde
// donc tout (manches, buts, buteurs, temps de jeu).

export const DUREE_MANCHE = 300; // secondes
export const BUTS_POUR_SORTIR = 2;

export type IdEquipe = "A" | "B" | "C";
export const IDS: IdEquipe[] = ["A", "B", "C"];

export interface EquipeRotation {
  id: IdEquipe;
  nom: string;
  couleur: string;
}

export interface JoueurRotation {
  nom: string;
  equipe: IdEquipe;
}

export interface ButRotation {
  id: string;
  manche: number;
  equipe: IdEquipe;
  /** Le buteur (son nom dans l'effectif) ; null : à noter plus tard. */
  joueur: string | null;
  /** La seconde de la manche. */
  t: number;
}

export interface MancheJouee {
  n: number;
  a: IdEquipe;
  b: IdEquipe;
  butsA: number;
  butsB: number;
  sort: IdEquipe;
  entre: IdEquipe;
  /** Null : match nul. */
  gagnant: IdEquipe | null;
  raison: string;
  /** Secondes jouées. */
  duree: number;
}

export interface Chrono {
  /** En cours : l'instant (ms) où les 5 minutes tombent. */
  finLe: number | null;
  /** À l'arrêt : les secondes qui restent. */
  reste: number;
}

export interface EtatRotation {
  v: 1;
  j: number;
  equipes: EquipeRotation[];
  joueurs: JoueurRotation[];
  terrain: [IdEquipe, IdEquipe];
  attente: IdEquipe;
  /** La manche où chaque équipe sur le terrain est entrée ; null : sur le banc. */
  depuis: Record<IdEquipe, number | null>;
  manche: number;
  buts: ButRotation[];
  manches: MancheJouee[];
  chrono: Chrono;
  /** Le sifflet de fin de cette manche a déjà sonné. */
  siffle?: boolean;
  majLe?: number;
}

export const COULEURS = ["#0a0a0a", "#ffffff", "#8a8a8a", "#FF8A4C"];

export function rotationNeuve(j: number, noms: string[]): EtatRotation {
  return {
    v: 1,
    j,
    equipes: [
      { id: "A", nom: "Noirs", couleur: COULEURS[0] },
      { id: "B", nom: "Blancs", couleur: COULEURS[1] },
      { id: "C", nom: "Gris", couleur: COULEURS[2] },
    ],
    joueurs: noms.map((nom, i) => ({ nom, equipe: IDS[i % 3] })),
    terrain: ["A", "B"],
    attente: "C",
    depuis: { A: 1, B: 1, C: null },
    manche: 1,
    buts: [],
    manches: [],
    chrono: { finLe: null, reste: DUREE_MANCHE },
  };
}

export const equipe = (s: EtatRotation, id: IdEquipe) => s.equipes.find((e) => e.id === id) as EquipeRotation;
export const joueursDe = (s: EtatRotation, id: IdEquipe) => s.joueurs.filter((p) => p.equipe === id);
export const butsDansLaManche = (s: EtatRotation, id: IdEquipe, m = s.manche) => s.buts.filter((b) => b.manche === m && b.equipe === id).length;

export function resteDuChrono(c: Chrono, maintenant: number): number {
  return c.finLe != null ? Math.max(0, Math.round((c.finLe - maintenant) / 1000)) : c.reste;
}
export const enCours = (c: Chrono) => c.finLe != null;

export function lancer(c: Chrono, maintenant: number): Chrono {
  if (c.finLe != null || c.reste <= 0) return c;
  return { finLe: maintenant + c.reste * 1000, reste: c.reste };
}
export function arreter(c: Chrono, maintenant: number): Chrono {
  return { finLe: null, reste: resteDuChrono(c, maintenant) };
}
export const chronoNeuf = (): Chrono => ({ finLe: null, reste: DUREE_MANCHE });

export const formatChrono = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export type Verdict =
  | { fini: false }
  | { fini: true; gagnant: IdEquipe | null; sort: IdEquipe | null; raison: string; parButs: boolean };

/** Qui sort, d'après la règle de Sabri. `sort` null : nul à la première manche, l'admin choisit. */
export function verdict(s: EtatRotation, maintenant: number): Verdict {
  const [a, b] = s.terrain;
  const ga = butsDansLaManche(s, a);
  const gb = butsDansLaManche(s, b);
  if (Math.max(ga, gb) >= BUTS_POUR_SORTIR && ga !== gb) {
    const g = ga > gb ? a : b;
    return { fini: true, gagnant: g, sort: g === a ? b : a, raison: "2 buts marqués", parButs: true };
  }
  if (resteDuChrono(s.chrono, maintenant) > 0) return { fini: false };
  if (ga !== gb) {
    const g = ga > gb ? a : b;
    return { fini: true, gagnant: g, sort: g === a ? b : a, raison: "Fin des 5 minutes", parButs: false };
  }
  const da = s.depuis[a] ?? 0;
  const db = s.depuis[b] ?? 0;
  if (da === db) return { fini: true, gagnant: null, sort: null, raison: "Fin des 5 minutes, match nul", parButs: false };
  return {
    fini: true,
    gagnant: null,
    sort: da < db ? a : b,
    raison: "Fin des 5 minutes, match nul : l'équipe déjà en place sort",
    parButs: false,
  };
}

export function ajouterBut(s: EtatRotation, eq: IdEquipe, joueur: string | null, maintenant: number, id: string): EtatRotation {
  const t = DUREE_MANCHE - resteDuChrono(s.chrono, maintenant);
  const n: EtatRotation = { ...s, buts: [...s.buts, { id, manche: s.manche, equipe: eq, joueur, t }] };
  const v = verdict(n, maintenant);
  // 2 buts : la manche s'arrête là, le chrono avec.
  if (v.fini && v.parButs && enCours(n.chrono)) n.chrono = arreter(n.chrono, maintenant);
  return n;
}

/** Le changement d'équipe : `sort` va sur le banc, l'équipe qui attendait entre à sa place. */
export function changer(s: EtatRotation, sort: IdEquipe, raison: string, maintenant: number): EtatRotation {
  const [a, b] = s.terrain;
  if (sort !== a && sort !== b) return s;
  const butsA = butsDansLaManche(s, a);
  const butsB = butsDansLaManche(s, b);
  const entre = s.attente;
  const m: MancheJouee = {
    n: s.manche,
    a,
    b,
    butsA,
    butsB,
    sort,
    entre,
    gagnant: butsA === butsB ? null : butsA > butsB ? a : b,
    raison,
    duree: DUREE_MANCHE - resteDuChrono(s.chrono, maintenant),
  };
  return {
    ...s,
    manches: [...s.manches, m],
    terrain: [a === sort ? entre : a, b === sort ? entre : b],
    attente: sort,
    depuis: { ...s.depuis, [entre]: s.manche + 1, [sort]: null },
    manche: s.manche + 1,
    chrono: chronoNeuf(),
    siffle: false,
  };
}

export interface BilanEquipe {
  joues: number;
  v: number;
  n: number;
  d: number;
  bp: number;
  bc: number;
  /** Secondes sur le terrain. */
  temps: number;
  points: number;
}

/** Le bilan des manches finies (victoire 3, nul 1 : provisoire, la répartition Pépite reste à trancher). */
export function bilan(s: EtatRotation): Record<IdEquipe, BilanEquipe> {
  const r = Object.fromEntries(IDS.map((id) => [id, { joues: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, temps: 0, points: 0 }])) as Record<IdEquipe, BilanEquipe>;
  for (const m of s.manches) {
    for (const [id, pour, contre] of [
      [m.a, m.butsA, m.butsB],
      [m.b, m.butsB, m.butsA],
    ] as const) {
      const x = r[id];
      x.joues++;
      x.bp += pour;
      x.bc += contre;
      x.temps += m.duree;
      if (pour > contre) x.v++;
      else if (pour < contre) x.d++;
      else x.n++;
    }
  }
  for (const id of IDS) r[id].points = r[id].v * 3 + r[id].n;
  return r;
}

export const butsDe = (s: EtatRotation, nom: string) => s.buts.filter((b) => b.joueur === nom).length;

const accord = (nom: string, sing: string, plur: string) => (/s$/i.test(nom.trim()) ? plur : sing);
export const sortent = (nom: string) => accord(nom, "sort", "sortent");
export const entrent = (nom: string) => accord(nom, "entre", "entrent");
export const gagnent = (nom: string) => accord(nom, "gagne", "gagnent");

/** La feuille en texte (à copier). */
export function feuilleEnTexte(s: EtatRotation): string {
  const r = bilan(s);
  const lignes = [`J${s.j} · rotation à 3 équipes`, ""];
  for (const e of s.equipes) {
    const x = r[e.id];
    lignes.push(`${e.nom} : ${x.points} pts (${x.v}V ${x.n}N ${x.d}D, ${x.bp}-${x.bc})`);
    for (const p of joueursDe(s, e.id)) {
      const b = butsDe(s, p.nom);
      lignes.push(`  ${p.nom}${b ? ` · ${b} but${b > 1 ? "s" : ""}` : ""}`);
    }
  }
  lignes.push("", "Manches");
  for (const m of s.manches) {
    const qui = s.buts.filter((b) => b.manche === m.n).map((b) => b.joueur ?? "?");
    const ea = equipe(s, m.a).nom;
    const eb = equipe(s, m.b).nom;
    const es = equipe(s, m.sort).nom;
    lignes.push(`${m.n}. ${ea} ${m.butsA}-${m.butsB} ${eb}${qui.length ? ` (${qui.join(", ")})` : ""} · ${es} ${sortent(es)}`);
  }
  return lignes.join("\n");
}

/** Un document lu (base ou appareil) : null s'il n'a pas la forme attendue. */
export function lireRotation(x: unknown): EtatRotation | null {
  if (!x || typeof x !== "object") return null;
  const s = x as EtatRotation;
  if (s.v !== 1 || !Array.isArray(s.equipes) || !Array.isArray(s.joueurs) || !Array.isArray(s.buts) || !Array.isArray(s.manches)) return null;
  return s;
}
