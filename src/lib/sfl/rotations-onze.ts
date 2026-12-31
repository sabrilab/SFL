// Les rotations d'un 11 contre 11 (Bola, 31/12/2026 : « si j'ai 6 remplaçants
// par équipe, comment je fais pour les faire tourner régulièrement, pour pas
// qu'il y en ait un qui joue que 15 minutes » ; « que je puisse faire les
// rotations avec les noms » ; « un joueur sorti peut revenir »).
//
// Le match est coupé en périodes égales, quatre, six ou huit ; on change entre
// deux périodes, les deux équipes en même temps. Le premier onze est celui de
// la feuille ; les suivants se calculent, et suivent la feuille tant que
// l'admin n'y touche pas (planAuto) : le même temps de jeu pour tous à une
// période près, jamais deux périodes de suite sur le banc si c'est possible,
// chacun à son poste, et personne qui change de place sans raison. Le gardien
// garde le but, ou le partage s'il y en a un autre sur le banc.
//
// Dès qu'il change une période à la main, l'équipe garde son plan dans la
// feuille (onze.ts) : « R3N9 », qui est à la place N9 pendant la troisième
// période, et « R », le nombre de périodes. Changer la compo ne change alors
// que le départ. Un joueur qui a quitté l'équipe depuis laisse un trou : celui
// qui a le moins joué le comble.

import { accord, rolesDe, roleDe } from "@/lib/sfl/formations";
import { campDe, CAMPS, cleDe, formationDe, joueursDe, type Places } from "@/lib/sfl/onze";
import type { Camp } from "@/lib/sfl/maillots";

/** Le nombre de périodes : toujours deux mi-temps égales. */
export const DECOUPES = [4, 6, 8] as const;
export type Decoupe = (typeof DECOUPES)[number];

const CLE_DECOUPE = "R";
const cleDuTour = (tour: number, cle: string) => `R${tour + 1}${cle}`;
const DU_TOUR = /^R\d([NB])\d+$/;

/** Un onze : le joueur de chaque numéro, de 1 à 11 (la case 0 ne sert pas). */
export type Onze = (string | undefined)[];
export interface Plan {
  /** Un onze par période ; le premier est celui de la feuille. */
  tours: Onze[];
  /** L'admin y a touché : il ne se recalcule plus. */
  manuel: boolean;
}

const NUMEROS = Array.from({ length: 11 }, (_, i) => i + 1);
const CHAMP = NUMEROS.slice(1);
const onzeDe = (places: Places, camp: Camp): Onze => [undefined, ...NUMEROS.map((n) => places[cleDe(camp, n)])];
type PosteDe = (nom: string) => string | null | undefined;
const garde = (poste: PosteDe, nom: string) => accord(poste(nom), "G") === 2;

/** Ceux qui se partagent le but, le titulaire d'abord, et ceux qui se partagent le champ. */
function deuxGroupes(places: Places, camp: Camp, poste: PosteDe) {
  const depart = onzeDe(places, camp);
  const banc = joueursDe(places, camp).filter((nom) => !depart.includes(nom));
  const gardiens = [...(depart[1] ? [depart[1]] : []), ...banc.filter((nom) => garde(poste, nom))];
  return { depart, gardiens, champ: [...CHAMP.flatMap((n) => depart[n] ?? []), ...banc.filter((nom) => !garde(poste, nom))] };
}

/** Deux gardiens ou plus : ils se partagent le but, pas le temps de jeu des autres. */
export function partagentLeBut(places: Places, camp: Camp, poste: PosteDe): string[] {
  const { gardiens } = deuxGroupes(places, camp, poste);
  return gardiens.length > 1 ? gardiens : [];
}

/** La minute d'une fraction de match : 11,25 se dit 11, 33,75 se dit 34, 22,5 se dit 22. */
const minute = (part: number, miTemps: number) => Math.ceil(part * 2 * miTemps - 0.5);
/** « 0′ », « 15′ », « Mi-temps ». */
export const direTour = (tour: number, decoupe: number, miTemps: number) => (tour * 2 === decoupe ? "Mi-temps" : `${minute(tour / decoupe, miTemps)}′`);
/** Entre deux changements : « 15 » minutes. */
export const pasDe = (decoupe: number, miTemps: number) => minute(1 / decoupe, miTemps);

/** Le moins qu'un joueur de champ peut jouer, si tous tournent également. */
export function minimumDe(places: Places, decoupe: number, poste: PosteDe, miTemps: number): number {
  const parts = CAMPS.map((camp) => {
    const n = deuxGroupes(places, camp, poste).champ.length;
    return n <= CHAMP.length ? 1 : Math.floor((CHAMP.length * decoupe) / n) / decoupe;
  });
  return minute(Math.min(...parts), miTemps);
}

/** La meilleure découpe : celle où le moins servi joue le plus ; pour moins de cinq minutes, on change moins souvent. */
export function meilleureDecoupe(places: Places, poste: PosteDe, miTemps: number): Decoupe {
  return DECOUPES.reduce<Decoupe>((a, b) => (minimumDe(places, b, poste, miTemps) >= minimumDe(places, a, poste, miTemps) + 5 ? b : a), DECOUPES[0]);
}

export function decoupeDe(places: Places, poste: PosteDe, miTemps: number): Decoupe {
  return DECOUPES.find((d) => String(d) === places[CLE_DECOUPE]) ?? meilleureDecoupe(places, poste, miTemps);
}

/* ------------------------------- Le calcul ------------------------------- */

/** Ce que coûte une période de trop ou de moins, deux périodes de suite sur le banc, un changement de place, une autre place au retour. */
const COUT = { ecart: 400, encoreAssis: 90, bouge: 14, revient: 5 };
/** Et une place qui n'est pas son poste : le premier, le second, un voisin, un autre ; et sans poste connu. */
const POSTE = { premier: 0, second: 1, voisin: 8, autre: 40, inconnu: 4 };
const BANC = -1;
/** Autant de premiers jets, toujours les mêmes : on garde le meilleur. */
const JETS = 8;

/** Les derniers plans calculés : toucher une équipe ne recalcule pas l'autre, annuler non plus. */
const CONNUS = new Map<string, Onze[]>();

/** Les onze d'une équipe, période par période, sans rien de ce que l'admin a changé. */
export function planAuto(places: Places, camp: Camp, decoupe: number, poste: PosteDe): Onze[] {
  const groupes = deuxGroupes(places, camp, poste);
  const f = formationDe(places, camp);
  const cle = JSON.stringify([decoupe, NUMEROS.map((n) => roleDe(f, n)), groupes.depart, groupes.gardiens, groupes.champ.map((nom) => [nom, poste(nom)])]);
  const connu = CONNUS.get(cle);
  if (connu) return connu;
  const tours = calculer(groupes, f, decoupe, poste);
  if (CONNUS.size > 11) CONNUS.clear();
  CONNUS.set(cle, tours);
  return tours;
}

function calculer({ depart, gardiens, champ }: ReturnType<typeof deuxGroupes>, f: ReturnType<typeof formationDe>, decoupe: number, poste: PosteDe): Onze[] {
  // Moins de dix au champ : des places restent vides, tenues par personne.
  const noms: (string | undefined)[] = [...champ, ...Array.from({ length: Math.max(0, CHAMP.length - champ.length) }, () => undefined)];
  const ideal = Math.min(decoupe, (CHAMP.length * decoupe) / Math.max(1, champ.length));
  const gene = noms.map((nom) =>
    CHAMP.map((n) => {
      if (!nom || depart[n] === nom) return 0; // l'admin l'y a mis : il y est chez lui
      const role = roleDe(f, n);
      const a = accord(poste(nom), role);
      return a === null ? POSTE.inconnu : a === 2 ? (rolesDe(poste(nom))[0] === role ? POSTE.premier : POSTE.second) : a === 1 ? POSTE.voisin : POSTE.autre;
    }),
  );

  /** La place (0 à 9) de chacun au départ, ou le banc. */
  const premier = noms.map((nom) => (nom ? CHAMP.findIndex((n) => depart[n] === nom) : BANC));
  const libres = CHAMP.flatMap((n, k) => (depart[n] ? [] : [k]));
  noms.forEach((nom, i) => {
    if (!nom && libres.length) premier[i] = libres.shift()!;
  });
  /** rang[i][t] : celle du joueur i pendant la période t. */
  let rang: number[][] = [];

  /** Un premier jet : s'assoient ceux qui ont le plus joué, jamais ceux qui se lèvent ; chacun reprend sa place, les autres celles qui restent. À égalité, `tirage` décide. */
  const jeter = (tirage: number[]) => {
    rang = premier.map((p) => [p, ...Array<number>(decoupe - 1).fill(BANC)]);
    const joues = (i: number, t: number) => rang[i].slice(0, t).filter((p) => p !== BANC).length;
    for (let t = 1; t < decoupe; t++) {
      const ordre = noms.map((_, i) => i).sort((a, b) => Number(rang[a][t - 1] !== BANC) - Number(rang[b][t - 1] !== BANC) || joues(a, t) - joues(b, t) || tirage[a] - tirage[b]);
      const debout = ordre.slice(0, CHAMP.length);
      const prises = new Set(debout.map((i) => rang[i][t - 1]));
      const vides = CHAMP.map((_, k) => k).filter((k) => !prises.has(k));
      for (const i of debout) rang[i][t] = rang[i][t - 1] !== BANC ? rang[i][t - 1] : vides.shift()!;
    }
  };

  const cout = (i: number) => {
    if (!noms[i]) return 0;
    let total = 0;
    let n = 0;
    let derniere = BANC;
    for (let t = 0; t < decoupe; t++) {
      const p = rang[i][t];
      if (p === BANC) {
        if (t && rang[i][t - 1] === BANC) total += COUT.encoreAssis;
        continue;
      }
      n += 1;
      total += gene[i][p];
      if (derniere !== BANC && derniere !== p) total += rang[i][t - 1] === BANC ? COUT.revient : COUT.bouge;
      derniere = p;
    }
    return total + COUT.ecart * (n - ideal) ** 2;
  };
  /** Fait tourner les places de ces joueurs pendant ces périodes ; le défait si on n'y gagne rien. */
  const essayer = (qui: number[], quand: number[]) => {
    const tourner = (de: number[]) => {
      for (const t of quand) {
        const premiere = rang[de[0]][t];
        for (let k = 0; k < de.length - 1; k++) rang[de[k]][t] = rang[de[k + 1]][t];
        rang[de[de.length - 1]][t] = premiere;
      }
    };
    const avant = qui.reduce((s, i) => s + cout(i), 0);
    tourner(qui);
    if (qui.reduce((s, i) => s + cout(i), 0) < avant - 1e-6) return true;
    tourner([...qui].reverse());
    return false;
  };
  /** Tout le match sauf le départ, qui est celui de la feuille. */
  const ensuite = Array.from({ length: decoupe - 1 }, (_, i) => i + 1);
  const passe = () => {
    let mieux = false;
    for (let a = 0; a < noms.length; a++) {
      for (let b = a + 1; b < noms.length; b++) {
        if (essayer([a, b], ensuite)) mieux = true;
        for (let t = 1; t < decoupe; t++) {
          if (rang[a][t] === rang[b][t]) continue;
          if (essayer([a, b], [t])) mieux = true;
          for (let u = t + 1; u < decoupe; u++) if (rang[a][u] !== rang[b][u] && essayer([a, b], [t, u])) mieux = true;
        }
      }
    }
    return mieux;
  };
  /** À trois : l'un entre, un autre lui laisse sa place, le troisième sort. */
  const passeATrois = () => {
    let mieux = false;
    for (const quand of [ensuite, ...ensuite.map((t) => [t])])
      for (let a = 0; a < noms.length; a++)
        for (let b = a + 1; b < noms.length; b++) for (let c = a + 1; c < noms.length; c++) if (b !== c && essayer([a, b, c], quand)) mieux = true;
    return mieux;
  };
  // Chaque essai gardé fait baisser le coût : les boucles s'arrêtent d'elles-mêmes.
  let graine = 7;
  const hasard = () => (graine = (graine * 48271) % 2147483647);
  let mieux = { total: Infinity, rang };
  for (let k = 0; k < JETS; k++) {
    jeter(noms.map((_, i) => (k ? hasard() : i)));
    while (passe());
    const total = noms.reduce((s, _, i) => s + cout(i), 0);
    if (total < mieux.total - 1e-6) mieux = { total, rang };
  }
  rang = mieux.rang;
  while (passeATrois() || passe());

  return Array.from({ length: decoupe }, (_, t) => {
    const onze: Onze = Array(12).fill(undefined);
    // Au départ, celui de la feuille, même s'il n'y en a pas.
    onze[1] = t ? gardiens[Math.floor((t * gardiens.length) / decoupe)] : depart[1];
    noms.forEach((nom, i) => {
      if (nom && rang[i][t] !== BANC) onze[CHAMP[rang[i][t]]] = nom;
    });
    return onze;
  });
}

/* -------------------------------- Le plan -------------------------------- */

const estManuel = (places: Places, camp: Camp) => Object.keys(places).some((cle) => DU_TOUR.exec(cle)?.[1] === cleDe(camp, "C")[0]);

/** Le plan d'une équipe : calculé, ou celui que l'admin a gardé, ses trous comblés par ceux qui ont le moins joué. */
export function planDe(places: Places, camp: Camp, decoupe: number, poste: PosteDe): Plan {
  if (!estManuel(places, camp)) return { tours: planAuto(places, camp, decoupe, poste), manuel: false };
  const equipe = joueursDe(places, camp);
  const f = formationDe(places, camp);
  const tours: Onze[] = [onzeDe(places, camp)];
  for (let t = 1; t < decoupe; t++) {
    const onze: Onze = Array(12).fill(undefined);
    const libre = (nom: string | undefined) => !!nom && equipe.includes(nom) && !onze.includes(nom);
    const asseoir = (de: (n: number) => string | undefined) => {
      for (const n of NUMEROS) if (!onze[n] && libre(de(n))) onze[n] = de(n);
    };
    // Le gardien prévu est parti : le but est à celui de la compo, avant toute autre place.
    onze[1] = [places[cleDuTour(t, cleDe(camp, 1))], places[cleDe(camp, 1)]].find((nom) => nom && equipe.includes(nom));
    asseoir((n) => places[cleDuTour(t, cleDe(camp, n))]);
    // Au but, personne d'autre qu'un gardien : sans lui, la place reste vide.
    asseoir((n) => {
      const reste = equipe.filter((nom) => libre(nom) && garde(poste, nom) === (n === 1));
      // Ses périodes d'avant, et celles que le plan lui garde encore.
      const promis = (nom: string) => Array.from({ length: decoupe - 1 - t }, (_, i) => t + 1 + i).filter((u) => NUMEROS.some((k) => places[cleDuTour(u, cleDe(camp, k))] === nom)).length;
      const joues = (nom: string) => tours.filter((o) => o.includes(nom)).length + promis(nom);
      const va = (nom: string) => accord(poste(nom), roleDe(f, n)) ?? 1;
      return reste.sort((a, b) => joues(a) - joues(b) || va(b) - va(a))[0];
    });
    tours.push(onze);
  }
  return { tours, manuel: true };
}

/** La feuille pendant une période : le onze du moment, tous les autres au banc. C'est elle qu'on montre, et qu'on change. */
export function feuilleDuTour(places: Places, plans: Record<Camp, Plan>, tour: number): Places {
  const suite = Object.fromEntries(Object.entries(places).filter(([cle]) => !/^[NB]\d/.test(cle)));
  for (const camp of CAMPS) {
    const onze = plans[camp].tours[tour];
    for (const n of NUMEROS) if (onze[n]) suite[cleDe(camp, n)] = onze[n];
    joueursDe(places, camp).filter((nom) => !onze.includes(nom)).forEach((nom, i) => (suite[cleDe(camp, 12 + i)] = nom));
  }
  return suite;
}

const sansTours = (places: Places, camp: Camp): Places => Object.fromEntries(Object.entries(places).filter(([cle]) => DU_TOUR.exec(cle)?.[1] !== cleDe(camp, "C")[0]));

/** Garde ce que l'admin vient de changer dans une période, et avec elle tout le plan de cette équipe. */
export function garderTour(places: Places, camp: Camp, plan: Plan, tour: number, vue: Places): Places {
  const tours = plan.tours.map((onze, t) => (t === tour ? onzeDe(vue, camp) : onze));
  const suite: Places = { ...sansTours(places, camp), [CLE_DECOUPE]: String(tours.length) };
  tours.forEach((onze, t) => {
    for (const n of t ? NUMEROS : []) if (onze[n]) suite[cleDuTour(t, cleDe(camp, n))] = onze[n];
  });
  return suite;
}

/** Rend son plan calculé à cette équipe ; à la dernière, le nombre de périodes aussi. */
export function rendreAuto(places: Places, camp: Camp): Places {
  const suite = sansTours(places, camp);
  if (!CAMPS.some((x) => estManuel(suite, x))) delete suite[CLE_DECOUPE];
  return suite;
}

/** Un autre nombre de périodes : les plans repartent de zéro. */
export function choisirDecoupe(places: Places, decoupe: Decoupe): Places {
  return { ...CAMPS.reduce(sansTours, places), [CLE_DECOUPE]: String(decoupe) };
}

/** Un changement : qui entre, à quelle place, et pour qui ; ou un joueur resté sur le terrain, qui change de place. */
export interface Changement {
  entre?: string;
  sort?: string;
  numero: number;
}

/** Ce qui change au début d'une période. Celui qui entre a en face celui qui lui laisse sa place, à une ou deux places près. */
export function changementsDe({ tours }: Plan, tour: number): { changements: Changement[]; bougent: { nom: string; numero: number }[] } {
  if (!tour) return { changements: [], bougent: [] };
  const [avant, apres] = [tours[tour - 1], tours[tour]];
  const changements: Changement[] = [];
  const bougent: { nom: string; numero: number }[] = [];
  for (const n of NUMEROS) {
    const nom = apres[n];
    if (!nom || avant[n] === nom) continue;
    if (avant.includes(nom)) {
      bougent.push({ nom, numero: n });
      continue;
    }
    // Son prédécesseur est resté, ailleurs : on suit jusqu'à celui qui sort.
    let sort = avant[n];
    for (let k = 0; sort && apres.includes(sort) && k < 11; k++) sort = avant[apres.indexOf(sort)];
    changements.push({ entre: nom, sort: sort && !apres.includes(sort) ? sort : undefined, numero: n });
  }
  // Sorti sans remplaçant.
  for (const n of NUMEROS) if (avant[n] && !apres.includes(avant[n]) && !changements.some((c) => c.sort === avant[n])) changements.push({ sort: avant[n], numero: n });
  return { changements, bougent };
}

export interface TempsDeJeu {
  nom: string;
  /** Joue-t-il, période par période ? */
  tours: boolean[];
  minutes: number;
}

/** Le temps de jeu de chacun, dans l'ordre de la feuille. */
export const tempsDeJeu = (places: Places, camp: Camp, { tours }: Plan, miTemps: number): TempsDeJeu[] =>
  joueursDe(places, camp).map((nom) => {
    const joue = tours.map((onze) => onze.includes(nom));
    return { nom, tours: joue, minutes: minute(joue.filter(Boolean).length / tours.length, miTemps) };
  });

/** L'équipe d'une place, si ces deux places sont dans la même. */
export const memeEquipe = (a: string, b: string) => (campDe(a) === campDe(b) ? campDe(a) : null);
