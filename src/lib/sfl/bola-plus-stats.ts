// Les stats du paywall Bola Plus, pour les deux admins (Bola, 08/12/2026 :
// « combien de personnes le voient, combien de personnes ont cliqué sur le
// lien pour acheter, etc., qu'on puisse voir le taux de conversion. Un truc
// assez complet »). Règle pure, sans React ni réseau : l'écran
// (app/profil/bola-plus/stats) et le banc (tools/bola-plus-stats-check.ts)
// la partagent.
//
// Trois sources, rendues par /api/bola-plus/stats :
//   · les gestes vus par l'app (table bola_plus_vues : une ligne par compte,
//     geste, source et jour, avec le nombre de fois), posés par
//     lib/sfl/bola-plus-vues.ts ;
//   · les pages de paiement Stripe ouvertes (Checkout) : un clic sur
//     « Rejoindre la SFL » en laisse une, même avant que la table existe
//     (le paywall est ouvert à tous depuis le 08/12, 0 h 45) ; payée
//     (complete), abandonnée (expired) ou encore ouverte (open) ;
//   · les abonnements Stripe (ceux qu'aucune page de paiement n'explique).
//
// Le tunnel, en personnes distinctes sur la période : a vu le paywall (la
// feuille, la capsule, la carte « Bola Plus · J » ou la page) → a ouvert la
// page → a touché « Rejoindre la SFL » → a payé. Les admins (Sabri, Ilyes)
// ne comptent jamais. Un abonnement à 0 € (le code à 100 %) se compte à
// part : « offert », pas une vente.

export const EVENEMENTS = [
  "feuille",
  "feuille-ouverte",
  "feuille-plus-tard",
  "capsule",
  "capsule-touchee",
  "capsule-rangee",
  "requis",
  "requis-touche",
  "page",
  "prix",
  "clic",
  "retour-ok",
  "retour-annule",
] as const;
export type Evenement = (typeof EVENEMENTS)[number];
export const estEvenement = (v: unknown): v is Evenement => typeof v === "string" && (EVENEMENTS as readonly string[]).includes(v);

/** Ce qui montre le paywall (le haut du tunnel). */
const VUS: readonly Evenement[] = ["feuille", "capsule", "requis", "page"];

/** Le jour où le paywall s'est ouvert à tous (SFL#332, 08/12 0 h 45 Paris). */
export const OUVERTURE = "2026-12-08";

/** Une ligne de bola_plus_vues, avec le nom du compte. */
export interface Vue {
  joueur: string;
  nom: string;
  evenement: string;
  source: string;
  formule: string | null;
  jour: string;
  fois: number;
  dernier: string;
}

/** Une page de paiement Stripe ouverte par « Rejoindre la SFL ». */
export interface Passage {
  joueur: string;
  nom: string;
  formule: string;
  statut: string; // open | complete | expired
  centimes: number; // ce qui a été réellement payé (0 avec le code à 100 %)
  le: number; // ms
}

/** Un abonnement Stripe qui porte un joueur. */
export interface Abo {
  joueur: string;
  nom: string;
  formule: string;
  statut: string;
  centimes: number;
  source: string; // bp_source : d'où il est arrivé sur la page la dernière fois
  le: number; // ms
}

export interface Brut {
  vues: Vue[];
  passages: Passage[];
  abos: Abo[];
  admins: string[];
  stripe: boolean;
}

export type Periode = "jour" | "7j" | "ouverture" | "tout";
export const PERIODES: { id: Periode; nom: string }[] = [
  { id: "jour", nom: "Aujourd'hui" },
  { id: "7j", nom: "7 jours" },
  { id: "ouverture", nom: "Depuis le 8 déc." },
  { id: "tout", nom: "Tout" },
];

/** « 2026-12-08 », à Paris. */
export function jourParis(ms: number): string {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

const moinsJours = (jour: string, n: number) => {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

/** Le premier jour compté (inclus), ou null pour tout. */
export function debut(p: Periode, maintenant: number): string | null {
  const auj = jourParis(maintenant);
  if (p === "jour") return auj;
  if (p === "7j") return moinsJours(auj, 6);
  if (p === "ouverture") return OUVERTURE;
  return null;
}

/** Un abonnement payé à un moment (pas une page abandonnée). */
const PAYE = ["active", "trialing", "past_due", "canceled", "unpaid"];

export type Etape = "vu" | "page" | "clic" | "paye";
export const NOM_ETAPE: Record<Etape, string> = { vu: "A vu", page: "A ouvert la page", clic: "A cliqué", paye: "A payé" };

export interface Marche {
  etape: Etape;
  nom: string;
  personnes: number;
  /** Part de l'étape d'avant (null pour la première). */
  taux: number | null;
}

export interface Geste {
  vues: number; // personnes
  fois: number;
  touches: number; // personnes
  ranges: number; // personnes
}

export interface LigneSource {
  source: string;
  page: number;
  clic: number;
  paye: number;
}

export interface Personne {
  joueur: string;
  nom: string;
  etape: Etape;
  formule: string | null;
  pages: number; // pages ouvertes (fois)
  dernier: number; // ms
  offert: boolean;
}

export interface Jour {
  jour: string;
  vu: number;
  page: number;
  clic: number;
  paye: number;
}

export interface Stats {
  tunnel: Marche[];
  /** Payés ÷ ont vu. */
  conversion: number | null;
  /** Payés ÷ ont cliqué. */
  finalisation: number | null;
  feuille: Geste;
  capsule: Geste;
  requis: Geste;
  sources: LigneSource[];
  formules: { formule: string; clic: number; paye: number }[];
  ventes: { payees: number; offertes: number; centimes: number };
  abandons: { personnes: number; pagesExpirees: number; retoursAnnules: number };
  jours: Jour[];
  personnes: Personne[];
}

const taux = (a: number, b: number) => (b > 0 ? a / b : null);

/** Les stats d'une période. */
export function calculer(brut: Brut, periode: Periode, maintenant = Date.now()): Stats {
  const depuis = debut(periode, maintenant);
  const admins = new Set(brut.admins);
  const dedans = (jour: string) => (depuis === null || jour >= depuis) && !!jour;
  const vues = brut.vues.filter((v) => !admins.has(v.joueur) && dedans(v.jour));
  const passages = brut.passages.filter((p) => p.joueur && !admins.has(p.joueur) && dedans(jourParis(p.le)));
  const abos = brut.abos.filter((a) => a.joueur && !admins.has(a.joueur) && dedans(jourParis(a.le)));

  const noms = new Map<string, string>();
  for (const x of [...brut.vues, ...brut.passages, ...brut.abos]) if (x.nom && x.nom !== "?") noms.set(x.joueur, x.nom);

  const qui = (evts: readonly string[]) => new Set(vues.filter((v) => evts.includes(v.evenement)).map((v) => v.joueur));
  const fois = (evts: readonly string[]) => vues.filter((v) => evts.includes(v.evenement)).reduce((s, v) => s + v.fois, 0);

  // Payés : une page de paiement aboutie, sinon un abonnement payé (créé sans page connue).
  const payes = new Map<string, { formule: string; centimes: number; le: number }>();
  for (const p of passages) if (p.statut === "complete") payes.set(p.joueur, { formule: p.formule, centimes: p.centimes, le: p.le });
  for (const a of abos) if (PAYE.includes(a.statut) && !payes.has(a.joueur)) payes.set(a.joueur, { formule: a.formule, centimes: a.centimes, le: a.le });

  const page = qui(["page"]);
  const clic = qui(["clic"]);
  for (const p of passages) clic.add(p.joueur);
  for (const j of payes.keys()) clic.add(j);
  for (const j of clic) page.add(j); // on ne clique que depuis la page
  const vu = qui(VUS);
  for (const j of page) vu.add(j);
  const paye = new Set(payes.keys());

  const tunnel: Marche[] = [];
  const etapes: [Etape, Set<string>][] = [
    ["vu", vu],
    ["page", page],
    ["clic", clic],
    ["paye", paye],
  ];
  etapes.forEach(([etape, s], i) => tunnel.push({ etape, nom: NOM_ETAPE[etape], personnes: s.size, taux: i === 0 ? null : taux(s.size, etapes[i - 1][1].size) }));

  const geste = (vue: Evenement, touche: Evenement, range: Evenement | null): Geste => ({
    vues: qui([vue]).size,
    fois: fois([vue]),
    touches: qui([touche]).size,
    ranges: range ? qui([range]).size : 0,
  });

  // D'où l'on arrive sur la page : la source des pages ouvertes ; un payé sans page notée garde sa bp_source.
  const parSource = new Map<string, { page: Set<string>; clic: Set<string>; paye: Set<string> }>();
  const ligne = (s: string) => {
    const k = s || "direct";
    if (!parSource.has(k)) parSource.set(k, { page: new Set(), clic: new Set(), paye: new Set() });
    return parSource.get(k)!;
  };
  for (const v of vues) if (v.evenement === "page") ligne(v.source).page.add(v.joueur);
  for (const [, l] of parSource) {
    for (const j of l.page) {
      if (clic.has(j)) l.clic.add(j);
      if (paye.has(j)) l.paye.add(j);
    }
  }
  for (const a of abos) if (paye.has(a.joueur) && ![...parSource.values()].some((l) => l.page.has(a.joueur))) {
    const l = ligne(a.source);
    l.page.add(a.joueur);
    l.clic.add(a.joueur);
    l.paye.add(a.joueur);
  }
  const sources = [...parSource.entries()]
    .map(([source, l]) => ({ source, page: l.page.size, clic: l.clic.size, paye: l.paye.size }))
    .sort((a, b) => b.page - a.page || a.source.localeCompare(b.source));

  const formules = ["annuel", "mensuel"].map((f) => {
    const c = new Set(vues.filter((v) => v.evenement === "clic" && v.formule === f).map((v) => v.joueur));
    for (const p of passages) if (p.formule === f) c.add(p.joueur);
    return { formule: f, clic: c.size, paye: [...payes.values()].filter((p) => p.formule === f).length };
  });

  const ventes = { payees: 0, offertes: 0, centimes: 0 };
  for (const p of payes.values()) {
    if (p.centimes > 0) {
      ventes.payees++;
      ventes.centimes += p.centimes;
    } else ventes.offertes++;
  }

  const abandon = [...clic].filter((j) => !paye.has(j));
  const abandons = {
    personnes: abandon.length,
    pagesExpirees: passages.filter((p) => p.statut === "expired").length,
    retoursAnnules: qui(["retour-annule"]).size,
  };

  // Jour par jour (personnes distinctes ce jour-là).
  const parJour = new Map<string, { vu: Set<string>; page: Set<string>; clic: Set<string>; paye: Set<string> }>();
  const j = (jour: string) => {
    if (!parJour.has(jour)) parJour.set(jour, { vu: new Set(), page: new Set(), clic: new Set(), paye: new Set() });
    return parJour.get(jour)!;
  };
  for (const v of vues) {
    if ((VUS as readonly string[]).includes(v.evenement)) j(v.jour).vu.add(v.joueur);
    if (v.evenement === "page") j(v.jour).page.add(v.joueur);
    if (v.evenement === "clic") j(v.jour).clic.add(v.joueur);
  }
  for (const p of passages) j(jourParis(p.le)).clic.add(p.joueur);
  for (const [joueur, p] of payes) j(jourParis(p.le)).paye.add(joueur);
  for (const [, x] of parJour) {
    for (const s of [x.clic, x.paye])
      for (const q of s) {
        x.page.add(q);
        x.vu.add(q);
      }
  }
  const jours = [...parJour.entries()]
    .map(([jour, x]) => ({ jour, vu: x.vu.size, page: x.page.size, clic: x.clic.size, paye: x.paye.size }))
    .sort((a, b) => a.jour.localeCompare(b.jour));

  // Les joueurs, du plus avancé au moins avancé, puis du plus récent.
  const rang: Record<Etape, number> = { paye: 3, clic: 2, page: 1, vu: 0 };
  const personnes: Personne[] = [...vu].map((joueur) => {
    const etape: Etape = paye.has(joueur) ? "paye" : clic.has(joueur) ? "clic" : page.has(joueur) ? "page" : "vu";
    const siens = vues.filter((v) => v.joueur === joueur);
    const dates = [...siens.map((v) => Date.parse(v.dernier)), ...passages.filter((p) => p.joueur === joueur).map((p) => p.le)].filter(Number.isFinite);
    const p = payes.get(joueur);
    const formule = p?.formule || [...passages].filter((x) => x.joueur === joueur).sort((a, b) => b.le - a.le)[0]?.formule || siens.find((v) => v.evenement === "clic")?.formule || null;
    return {
      joueur,
      nom: noms.get(joueur) ?? "?",
      etape,
      formule,
      pages: siens.filter((v) => v.evenement === "page").reduce((s, v) => s + v.fois, 0),
      dernier: dates.length ? Math.max(...dates) : 0,
      offert: !!p && p.centimes === 0,
    };
  });
  personnes.sort((a, b) => rang[b.etape] - rang[a.etape] || b.dernier - a.dernier);

  return {
    tunnel,
    conversion: taux(paye.size, vu.size),
    finalisation: taux(paye.size, clic.size),
    feuille: geste("feuille", "feuille-ouverte", "feuille-plus-tard"),
    capsule: geste("capsule", "capsule-touchee", "capsule-rangee"),
    requis: geste("requis", "requis-touche", null),
    sources,
    formules,
    ventes,
    abandons,
    jours,
    personnes,
  };
}

/** « 12,5 % », « — » sans base. */
export function pourCent(x: number | null): string {
  if (x === null) return "—";
  const v = Math.round(x * 1000) / 10;
  return `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
}

export const NOM_SOURCE_STATS: Record<string, string> = {
  "ecran-du-jour": "Feuille du jour",
  bandeau: "Capsule",
  convocation: "Convocation (Je viens)",
  tuile: "Ma carte",
  direct: "Direct",
};
