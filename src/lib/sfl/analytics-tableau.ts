// Le tableau d'Analytics (Bola, 09/12/2026 : « des informations claires,
// nettes, précises […] des graphiques […] des outils d'analyse performants,
// des matrices » ; piste A, « tout sur un tableau », choisie le 09/12). Règle
// pure, sans React ni réseau : la vue (app/admin/activite/tableau.tsx) et le
// banc (tools/analytics-tableau-check.ts) la partagent.
//
// Tout se calcule sur le journal `activity` déjà lu par la page, joueurs
// seuls (sans les admins) :
//   · les tuiles : actifs sur 7 jours (et les 7 d'avant), le dernier dimanche
//     de journée et le record d'avant, la part des nouveaux revenus la
//     semaine d'après ;
//   · les actifs jour par jour, la moyenne sur 7 jours glissants, les
//     dimanches de journée marqués ;
//   · la matrice de fidélité : dernière venue × jours de présence au total,
//     rangée en cinq zones (Piliers, Réguliers, Nouveaux, À relancer, Partis) ;
//   · les cohortes : semaine de première venue → part revenue N semaines après ;
//   · la carte de chaleur jour × heure ;
//   · l'entonnoir de getbola.app, les nouveaux comptes par semaine ;
//   · les rubriques × semaines (part des actifs de la semaine qui l'ouvrent).
// Les jours et les heures sont ceux de l'appareil (les admins sont à Paris).

import { DAY, debutJour, type Evenement, type Profil } from "./retention";

/* -------------------------------- les rubriques ---------------------------- */

/** Les rubriques, de la plus précise à la plus large : la première qui colle l'emporte. */
export const RUBRIQUES: { nom: string; colle: (chemin: string) => boolean }[] = [
  { nom: "Photos et vidéos d'Actus", colle: (c) => c.startsWith("/ligue/videos") },
  { nom: "Récap d'une journée", colle: (c) => c.startsWith("/ligue/journee") },
  { nom: "Actus", colle: (c) => c === "/ligue" || c.startsWith("/saisons") || c === "/palmares" },
  { nom: "Bola Plus", colle: (c) => c.startsWith("/profil/bola-plus") },
  { nom: "Badges", colle: (c) => c.startsWith("/profil/badges") },
  { nom: "Ma saison", colle: (c) => c.startsWith("/profil/saison") },
  { nom: "Ma carte", colle: (c) => c === "/profil" || c.startsWith("/profil/") },
  { nom: "Map", colle: (c) => c === "/" || c.startsWith("/map") },
  { nom: "Vestiaire", colle: (c) => c.startsWith("/vestiaire") },
  { nom: "Messages", colle: (c) => c.startsWith("/messages") },
  { nom: "Bola Team", colle: (c) => c.startsWith("/bola-team") },
  { nom: "Bola Agent", colle: (c) => c.startsWith("/agent") },
  { nom: "Recherche", colle: (c) => c.startsWith("/recherche") },
];

export function rubriqueDe(path: string | null): string | null {
  if (!path) return null;
  const c = path.split(/[?#]/)[0] || "/";
  return RUBRIQUES.find((r) => r.colle(c))?.nom ?? null;
}

/* --------------------------------- les outils ------------------------------ */

/** Le minuit d'il y a `i` jours, sûr aux changements d'heure. */
const ilYa = (minuit: number, i: number) => debutJour(minuit + DAY / 2 - i * DAY);
/** Le lundi (minuit) de la semaine d'un instant. */
export function lundi(t: number): number {
  const m = debutJour(t);
  const dow = (new Date(m).getDay() + 6) % 7; // lundi = 0
  return ilYa(m, dow);
}
/** Nombre de semaines entières entre deux lundis. */
const semainesEntre = (a: number, b: number) => Math.round((b - a) / (7 * DAY));

/* --------------------------------- le résultat ----------------------------- */

export interface JourActifs {
  t: number;
  n: number;
  /** Moyenne des 7 jours finissant ce jour-là (null s'il manque des jours avant). */
  moy7: number | null;
  /** « J9 » : un dimanche de journée. */
  journee: string | null;
}

export interface Case {
  n: number;
  noms: string[];
}

export type Zone = "Piliers" | "Réguliers" | "Nouveaux" | "À relancer" | "Partis";
export const ZONES: { nom: Zone; cases: [number, number][] }[] = [
  { nom: "Piliers", cases: [[0, 3], [1, 3]] },
  { nom: "Réguliers", cases: [[0, 2], [1, 2]] },
  { nom: "Nouveaux", cases: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { nom: "À relancer", cases: [[2, 1], [2, 2], [2, 3], [3, 2], [3, 3]] },
  { nom: "Partis", cases: [[2, 0], [3, 0], [3, 1]] },
];
export const RECENCE = ["≤ 1 j", "2–6 j", "7–20 j", "21 j +"];
export const FREQUENCE = ["1–2", "3–9", "10–29", "30 +"];
const ligneRecence = (jours: number) => (jours <= 1 ? 0 : jours <= 6 ? 1 : jours <= 20 ? 2 : 3);
const colonneFrequence = (jours: number) => (jours <= 2 ? 0 : jours <= 9 ? 1 : jours <= 29 ? 2 : 3);

export interface Cohorte {
  /** Le lundi de la semaine d'arrivée. */
  t: number;
  /** n[0] : arrivés ; n[k] : revenus en semaine k (semaines terminées ou en cours). */
  n: number[];
}

export interface Tableau {
  actifs7: number;
  actifs7Avant: number;
  /** Actifs sur 7 jours glissants, de semaine en semaine (9 points, le dernier = aujourd'hui). */
  actifs7Serie: number[];
  dimanche: { journee: string; t: number; n: number; recordAvant: number } | null;
  dimanches: number[];
  s1: { revenus: number; arrives: number; serie: number[] };
  parJour: JourActifs[];
  fidelite: Case[][];
  joueurs: number;
  cohortes: Cohorte[];
  /** 7 lignes (lun → dim) × 24 heures : joueurs présents dans l'heure, additionnés sur les jours. */
  chaleur: number[][];
  pic: { jour: number; heure: number } | null;
  site: { l: string; n: number }[] | null;
  nouveaux: { t: number; n: number }[];
  semaines: number[];
  rubriques: { nom: string; parts: number[] }[];
}

const SITE: { etape: string; l: string }[] = [
  { etape: "site", l: "Visite getbola.app" },
  { etape: "connexion", l: "Écran de connexion" },
  { etape: "inscription", l: "Commence l'inscription" },
  { etape: "cree", l: "Compte créé" },
];

export interface EntreesTableau {
  evenements: Evenement[];
  profiles: Profil[];
  /** Les dimanches de journée : instant et nom (« J9 »). */
  journees: { at: number; nom: string }[];
  site: { visiteur: string; etape: string; t: number }[] | null;
  now: number;
  /** La fenêtre des actifs par jour, de la chaleur et de l'entonnoir, en jours. */
  fenetre: number;
}

export function tableau({ evenements, profiles, journees, site, now, fenetre }: EntreesTableau): Tableau {
  const minuit = debutJour(now);
  const admins = new Set(profiles.filter((p) => p.admin).map((p) => p.name));
  const evts = evenements.filter((e) => !admins.has(e.name));

  // Les jours de présence de chaque joueur (minuits).
  const jours = new Map<string, Set<number>>();
  for (const e of evts) {
    const d = debutJour(e.at);
    let s = jours.get(e.name);
    if (!s) jours.set(e.name, (s = new Set()));
    s.add(d);
  }
  // Joueurs par jour.
  const parMinuit = new Map<number, number>();
  for (const s of jours.values()) for (const d of s) parMinuit.set(d, (parMinuit.get(d) ?? 0) + 1);
  const actifsEntre = (de: number, a: number) => {
    let n = 0;
    for (const s of jours.values()) for (const d of s) if (d >= de && d < a) { n++; break; }
    return n;
  };
  const finAuj = ilYa(minuit, -1);
  const actifs7 = actifsEntre(ilYa(minuit, 6), finAuj);
  const actifs7Avant = actifsEntre(ilYa(minuit, 13), ilYa(minuit, 6));
  const actifs7Serie = Array.from({ length: 9 }, (_, k) => {
    const fin = ilYa(minuit, (8 - k) * 7 - 1);
    return actifsEntre(ilYa(fin, 7), fin);
  });

  // Les dimanches de journée.
  const nomJournee = new Map<number, string>();
  for (const j of journees) if (j.at <= now) nomJournee.set(debutJour(j.at), j.nom);
  const joursJournee = [...nomJournee.keys()].sort((a, b) => a - b);
  const dimanches = joursJournee.map((d) => parMinuit.get(d) ?? 0);
  const dernierJ = joursJournee.at(-1);
  const dimanche =
    dernierJ !== undefined
      ? { journee: nomJournee.get(dernierJ)!, t: dernierJ, n: parMinuit.get(dernierJ) ?? 0, recordAvant: Math.max(0, ...dimanches.slice(0, -1)) }
      : null;

  // Actifs jour par jour, sur la fenêtre (et 6 jours d'avant pour la moyenne).
  const parJour: JourActifs[] = [];
  const premier = premierJour(jours);
  for (let i = fenetre - 1; i >= 0; i--) {
    const t = ilYa(minuit, i);
    let somme = 0;
    let complet = true;
    for (let k = 0; k < 7; k++) {
      const d = ilYa(t, k);
      if (premier === null || d < premier) complet = false;
      somme += parMinuit.get(d) ?? 0;
    }
    parJour.push({ t, n: parMinuit.get(t) ?? 0, moy7: complet ? somme / 7 : null, journee: nomJournee.get(t) ?? null });
  }

  // Fidélité.
  const fidelite: Case[][] = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => ({ n: 0, noms: [] as string[] })));
  for (const [nom, s] of jours) {
    const dernier = Math.max(...s);
    const recence = Math.round((minuit - dernier) / DAY);
    const c = fidelite[ligneRecence(recence)][colonneFrequence(s.size)];
    c.n++;
    c.noms.push(nom);
  }
  // Les plus fidèles d'abord, dans chaque case.
  for (const l of fidelite) for (const c of l) c.noms.sort((a, b) => (jours.get(b)?.size ?? 0) - (jours.get(a)?.size ?? 0));

  // Cohortes : les 10 dernières semaines d'arrivée.
  const lundiAuj = lundi(now);
  const parCohorte = new Map<number, Map<number, Set<string>>>();
  for (const [nom, s] of jours) {
    const c = lundi(Math.min(...s));
    if (semainesEntre(c, lundiAuj) > 9) continue;
    let m = parCohorte.get(c);
    if (!m) parCohorte.set(c, (m = new Map()));
    for (const d of s) {
      const w = semainesEntre(c, lundi(d));
      if (!m.has(w)) m.set(w, new Set());
      m.get(w)!.add(nom);
    }
  }
  const cohortes: Cohorte[] = [...parCohorte.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, m]) => ({ t, n: Array.from({ length: semainesEntre(t, lundiAuj) + 1 }, (_, w) => m.get(w)?.size ?? 0) }));
  // S+1 : les cohortes dont la semaine d'après est terminée.
  const finies = cohortes.filter((c) => semainesEntre(c.t, lundiAuj) >= 2);
  const s1 = {
    revenus: finies.reduce((s, c) => s + c.n[1], 0),
    arrives: finies.reduce((s, c) => s + c.n[0], 0),
    serie: finies.filter((c) => c.n[0] >= 3).map((c) => c.n[1] / c.n[0]),
  };

  // Chaleur, sur la fenêtre.
  const debut = ilYa(minuit, fenetre - 1);
  const vus = new Set<string>();
  const chaleur = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  for (const e of evts) {
    if (e.at < debut) continue;
    const d = new Date(e.at);
    const cle = `${e.name}|${debutJour(e.at)}|${d.getHours()}`;
    if (vus.has(cle)) continue;
    vus.add(cle);
    chaleur[(d.getDay() + 6) % 7][d.getHours()]++;
  }
  let pic: Tableau["pic"] = null;
  let max = 0;
  chaleur.forEach((l, j) => l.forEach((v, h) => { if (v > max) { max = v; pic = { jour: j, heure: h }; } }));

  // L'entonnoir de getbola.app.
  const siteF = site
    ? SITE.map(({ etape, l }) => ({ l, n: new Set(site.filter((v) => v.etape === etape && v.t >= debut).map((v) => v.visiteur)).size }))
    : null;

  // Les 8 dernières semaines (la dernière en cours).
  const semaines = Array.from({ length: 8 }, (_, k) => ilYa(lundiAuj, (7 - k) * 7));
  const semaineDe = (t: number) => semaines.indexOf(lundi(t));
  const nouveaux = semaines.map((t) => ({ t, n: 0 }));
  for (const p of profiles) {
    if (p.admin || p.created_at == null) continue;
    const k = semaineDe(p.created_at);
    if (k >= 0) nouveaux[k].n++;
  }
  const actifsSem = semaines.map(() => new Set<string>());
  const parRubrique = new Map<string, Set<string>[]>();
  for (const e of evts) {
    const k = semaineDe(e.at);
    if (k < 0) continue;
    actifsSem[k].add(e.name);
    if (e.kind !== "view") continue;
    const r = rubriqueDe(e.path);
    if (!r) continue;
    let l = parRubrique.get(r);
    if (!l) parRubrique.set(r, (l = semaines.map(() => new Set<string>())));
    l[k].add(e.name);
  }
  const rubriques = RUBRIQUES.flatMap(({ nom }) => {
    const l = parRubrique.get(nom);
    if (!l) return [];
    return [{ nom, parts: l.map((s, k) => (actifsSem[k].size ? s.size / actifsSem[k].size : 0)) }];
  }).sort((a, b) => b.parts.reduce((s, v) => s + v, 0) - a.parts.reduce((s, v) => s + v, 0));

  return {
    actifs7,
    actifs7Avant,
    actifs7Serie,
    dimanche,
    dimanches,
    s1,
    parJour,
    fidelite,
    joueurs: jours.size,
    cohortes,
    chaleur,
    pic,
    site: siteF,
    nouveaux,
    semaines,
    rubriques,
  };
}

function premierJour(jours: Map<string, Set<number>>): number | null {
  let m: number | null = null;
  for (const s of jours.values()) for (const d of s) if (m === null || d < m) m = d;
  return m;
}

/** Les joueurs d'une zone de la matrice, les plus fidèles d'abord. */
export function nomsDeZone(fidelite: Case[][], zone: Zone): string[] {
  const z = ZONES.find((x) => x.nom === zone);
  return z ? z.cases.flatMap(([r, c]) => fidelite[r][c].noms) : [];
}
export function totalZone(fidelite: Case[][], zone: Zone): number {
  const z = ZONES.find((x) => x.nom === zone);
  return z ? z.cases.reduce((s, [r, c]) => s + fidelite[r][c].n, 0) : 0;
}
