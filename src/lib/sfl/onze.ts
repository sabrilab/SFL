// La feuille d'un 11 contre 11 (Bola, 30/12/2026 : « un 11 contre 11 avec des
// remplaçants, un arbitre, des gardiens et deux coachs […] sur un grand
// terrain »). Les joueurs disent seulement « Je viens » ; l'admin compose
// (« dans l'espace admin […] permets-moi de faire un 11 contre 11 »,
// components/sfl/admin/journee/composer-onze.tsx).
//
// Une feuille, c'est un nom par place : « N9 » le neuf des Noirs, « B1 » le
// gardien des Blancs, 12 et la suite les remplaçants, « NC » et « BC » les
// coachs, « A » l'arbitre. Personne n'y est deux fois. Elle porte aussi les
// réglages de chaque équipe : sa formation (« FN » : « 4-4-2 », formations.ts),
// le nom de son capitaine (« KN ») et de ses tireurs (« TPN », « TFN »,
// « TCN »), les consignes de ses postes (« PN3 », « MN3 », consignes.ts), et ses
// rotations quand l'admin y a touché (« R3N9 », rotations-onze.ts).

import { accord, estFormation, FORMATION, ligneDe, roleDe, rolesDe, type Formation, type Ligne } from "@/lib/sfl/formations";
import type { Camp } from "@/lib/sfl/maillots";

export type Places = Record<string, string>;

export const ARBITRE = "A";
export const CAMPS: Camp[] = ["Noirs", "Blancs"];
const LETTRE: Record<Camp, string> = { Noirs: "N", Blancs: "B" };
export const cleDe = (camp: Camp, place: number | "C") => `${LETTRE[camp]}${place}`;
/** L'équipe d'une place ; null pour l'arbitre. */
export const campDe = (cle: string) => CAMPS.find((camp) => cle[0] === LETTRE[camp]) ?? null;
const cleFormation = (camp: Camp) => `F${LETTRE[camp]}`;
/** Les rôles d'une équipe : un joueur chacun, par son nom, qu'il joue ou qu'il soit au banc. */
const CLE_ROLE = { capitaine: "K", penaltys: "TP", francs: "TF", corners: "TC" } as const;
export type RoleEquipe = keyof typeof CLE_ROLE;
export const ROLES_EQUIPE = Object.keys(CLE_ROLE) as RoleEquipe[];
const cleRole = (role: RoleEquipe, camp: Camp) => `${CLE_ROLE[role]}${LETTRE[camp]}`;
/** Une place, et son joueur ; tout le reste de la feuille est un réglage. */
const PLACE = /^(A|[NB](C|[1-9]\d?))$/;
const estPlace = (cle: string) => PLACE.test(cle);
const FORMATION_DE = /^F[NB]$/;
const ROLE_DE = /^(K|T[PFC])[NB]$/;
/** La consigne d'un poste du champ (consignes.ts) : « PN3 », son pressing ; « MN3 », ce qu'il fait quand son équipe a le ballon. */
const CONSIGNE_DE = /^([PM])([NB])([2-9]|1[01])$/;
const DU_ONZE = /^[NB]([1-9]|1[01])$/;
export const PRESSINGS = ["haut", "zone"] as const;
export const PLACEMENTS = ["monte", "reste"] as const;
/** Un pressing individuel porte la place d'un adversaire du onze. */
function consigneValide(cle: string, valeur: string) {
  const c = CONSIGNE_DE.exec(cle);
  if (!c) return false;
  if (c[1] === "M") return (PLACEMENTS as readonly string[]).includes(valeur);
  return (PRESSINGS as readonly string[]).includes(valeur) || (DU_ONZE.test(valeur) && valeur[0] !== c[2]);
}
/** Un joueur du champ, sur le terrain : ni le but, ni le banc. */
export const recoitDesConsignes = (cle: string) => CONSIGNE_DE.test(`P${cle}`);
/** Les rotations (rotations-onze.ts) : le nombre de périodes, et qui tient une place du onze pendant l'une d'elles. */
const ROTATION_DE = /^R([2-8][NB]([1-9]|1[01]))?$/;
/** Un numéro d'une équipe : du champ, du but ou du banc ; ni le coach ni l'arbitre. */
const NUMERO = /^[NB]\d/;

/** L'étiquette d'une note, aux couleurs de l'équipe. */
export const ONGLET: Record<Camp, { fond: string; encre: string }> = { Noirs: { fond: "#0b0b0c", encre: "#fff" }, Blancs: { fond: "#fff", encre: "#0b0b0c" } };

/** Le banc montré par équipe ; il s'allonge s'il en vient plus. */
export const BANC = 5;

/** Les dix du champ, du premier au dernier pris : l'axe d'abord, les côtés ensuite. */
const CHAMP = [9, 10, 8, 6, 11, 7, 5, 4, 3, 2];

/** Ce que la base rend, sans rien qui ne soit une place et un nom, ou un réglage connu. */
export function lirePlaces(brut: unknown): Places {
  if (!brut || typeof brut !== "object") return {};
  const lues = Object.entries(brut).filter((x): x is [string, string] => typeof x[1] === "string" && !!x[1]);
  const connue = ([cle, valeur]: [string, string]) => estPlace(cle) || ROLE_DE.test(cle) || ROTATION_DE.test(cle) || (FORMATION_DE.test(cle) ? estFormation(valeur) : consigneValide(cle, valeur));
  return sansFauxRoles(Object.fromEntries(lues.filter(connue)));
}

/** Le geste, sur la feuille de la base ; un réglage que cette version de l'app ne connaît pas encore y reste. */
export function reecrire(brut: unknown, changer: (places: Places) => Places): Places {
  const lues = lirePlaces(brut);
  const inconnus = Object.entries((brut ?? {}) as Places).filter(([cle]) => !lues[cle] && !estPlace(cle) && !ROLE_DE.test(cle));
  return { ...Object.fromEntries(inconnus), ...changer(lues) };
}

export const memesPlaces = (a: Places, b: Places) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([cle, nom]) => b[cle] === nom);

/** Les places et leurs joueurs, sans les réglages. */
export const placesPrises = (places: Places) => Object.entries(places).filter(([cle]) => estPlace(cle));

export const placeDe = (places: Places, nom: string) => placesPrises(places).find(([, n]) => n === nom)?.[0] ?? null;

export function formationDe(places: Places, camp: Camp): Formation {
  const f = places[cleFormation(camp)];
  return estFormation(f) ? f : FORMATION;
}
export const choisirFormation = (places: Places, camp: Camp, f: Formation): Places => (formationDe(places, camp) === f ? places : { ...places, [cleFormation(camp)]: f });

/** Qui tient ce rôle dans cette équipe. */
export const tenantDe = (places: Places, role: RoleEquipe, camp: Camp) => places[cleRole(role, camp)] ?? null;
export const capitaineDe = (places: Places, camp: Camp) => tenantDe(places, "capitaine", camp);

/** Lui donne ce rôle dans son équipe, ou le lui reprend. */
export function basculerRole(places: Places, role: RoleEquipe, nom: string): Places {
  const camp = campDe(placeDe(places, nom) ?? "");
  if (!camp) return places;
  return sansFauxRoles({ ...places, [cleRole(role, camp)]: tenantDe(places, role, camp) === nom ? "" : nom });
}

/** Il a un numéro dans cette équipe : il peut y tenir un rôle. */
const joue = (places: Places, camp: Camp, nom: string) => {
  const place = placeDe(places, nom);
  return !!place && NUMERO.test(place) && campDe(place) === camp;
};

/** Un capitaine, un tireur jouent dans leur équipe : partis ailleurs, ils laissent leur rôle. */
function sansFauxRoles(places: Places): Places {
  const faux = CAMPS.flatMap((camp) =>
    ROLES_EQUIPE.flatMap((role) => {
      const nom = tenantDe(places, role, camp);
      return nom !== null && !joue(places, camp, nom) ? cleRole(role, camp) : [];
    }),
  );
  return faux.length ? Object.fromEntries(Object.entries(places).filter(([cle]) => !faux.includes(cle))) : places;
}

/** « Noirs · AT », « Blancs · Coach », « Arbitre ». */
export function direPlace(places: Places, cle: string): string {
  if (cle === ARBITRE) return "Arbitre";
  const camp = campDe(cle)!;
  const reste = cle.slice(1);
  const numero = Number(reste);
  return `${camp} · ${reste === "C" ? "Coach" : numero > 11 ? "Remplaçant" : numero === 1 ? "Gardien" : roleDe(formationDe(places, camp), numero)}`;
}

const sans = (places: Places, nom: string): Places => Object.fromEntries(Object.entries(places).filter(([cle, n]) => n !== nom || !estPlace(cle)));

export const retirer = (places: Places, nom: string): Places => sansFauxRoles(sans(places, nom));

/** Ce joueur à cette place. Si elle est prise, l'autre prend la sienne ; s'il n'en avait pas, l'autre sort. */
export const poser = (places: Places, nom: string, cle: string): Places => sansFauxRoles(deplacer(places, nom, cle));

function deplacer(places: Places, nom: string, cle: string): Places {
  const avant = placeDe(places, nom);
  if (avant === cle) return places;
  const suite = sans(places, nom);
  const autre = suite[cle];
  suite[cle] = nom;
  if (autre && avant) suite[avant] = autre;
  return suite;
}

/** Un geste de l'admin : la feuille qu'il avait sous les yeux, et celle qu'il a voulue. */
export interface Geste {
  avant: Places;
  apres: Places;
}

/**
 * Le même geste, sur une feuille qui a pu bouger entre-temps (un autre admin,
 * une relecture en retard) : seuls ses places et ses réglages changent, et ce
 * qu'un autre a mis entre-temps reste. Refait deux fois, il ne change rien de plus.
 */
export function rejouer(places: Places, { avant, apres }: Geste): Places {
  const restent = new Set(placesPrises(apres).map(([, nom]) => nom));
  // Il était là, ou plus loin sur le même banc : un autre admin y avait pris sa place.
  const yEtait = (cle: string, nom: string) => {
    const la = placeDe(avant, nom);
    return la === cle || (!!la && la[0] === cle[0] && Number(la.slice(1)) > 11 && Number(cle.slice(1)) > 11);
  };
  let suite = Object.fromEntries(Object.entries(places).filter(([cle, nom]) => !estPlace(cle) || !yEtait(cle, nom) || restent.has(nom)));
  for (const [cle, nom] of placesPrises(apres)) {
    const la = suite[cle];
    if (avant[cle] === nom) continue;
    // Un échange dont un autre admin a déjà sorti l'un des deux : celui qui reste garde sa place.
    if (la && la === avant[cle] && restent.has(la) && !placeDe(suite, nom)) continue;
    if (!la || la === nom || la === avant[cle]) suite = deplacer(suite, nom, cle);
    // Deux admins sur la même place du banc : le second s'assoit à côté.
    else if (Number(cle.slice(1)) > 11 && !placeDe(suite, nom)) suite = deplacer(suite, nom, assiseLibre(suite, campDe(cle)!));
  }
  for (const cle of new Set([...Object.keys(avant), ...Object.keys(apres)].filter((cle) => !estPlace(cle)))) {
    if (avant[cle] === apres[cle] || (suite[cle] && suite[cle] !== avant[cle])) continue;
    if (!apres[cle]) {
      // Un rôle tombé parce que son tenant sortait : il joue encore, chez un autre admin, il le garde.
      const sorti = ROLE_DE.test(cle) && !joue(apres, campDe(cle.slice(-1))!, avant[cle]);
      if (!sorti || !suite[cle] || !joue(suite, campDe(cle.slice(-1))!, suite[cle])) delete suite[cle];
    }
    // Le nouveau capitaine vient de partir : l'ancien garde le brassard.
    else if (!ROLE_DE.test(cle) || joue(suite, campDe(cle.slice(-1))!, apres[cle])) suite[cle] = apres[cle];
  }
  // Des rotations qu'un autre admin garde sur sa feuille : leur nombre de périodes reste le leur.
  if (places.R && Object.keys(suite).some((cle) => cle !== "R" && ROTATION_DE.test(cle) && suite[cle] === places[cle])) suite.R = places.R;
  return sansFauxRoles(suite);
}

const numeros = (places: Places, camp: Camp) =>
  Object.keys(places).filter((cle) => cle[0] === LETTRE[camp] && NUMERO.test(cle)).map((cle) => Number(cle.slice(1)));

/** Les joueurs d'une équipe, du but au bout du banc. */
export const joueursDe = (places: Places, camp: Camp) => numeros(places, camp).sort((a, b) => a - b).map((n) => places[cleDe(camp, n)]);

/** Le banc d'une équipe, à l'écran : cinq places, plus s'il le faut ; `libre` en garde toujours une. */
export function tailleDuBanc(places: Places, camp: Camp, libre = false): number {
  return Math.max(BANC, ...numeros(places, camp).map((n) => n - 11 + Number(libre)));
}

/** La première place libre du banc. */
export function assiseLibre(places: Places, camp: Camp): string {
  let n = 12;
  while (places[cleDe(camp, n)]) n += 1;
  return cleDe(camp, n);
}

/** La dernière place du banc, toujours libre quand on compose. */
export const auBoutDuBanc = (places: Places, cle: string) => {
  const camp = campDe(cle);
  return !!camp && cle === cleDe(camp, 11 + tailleDuBanc(places, camp, true));
};

/** Celui qu'on place tout seul : sa note équilibre les équipes, son poste choisit sa place. */
export interface AVenirSurLaFeuille {
  nom: string;
  note?: number;
  poste?: string | null;
}

const estGardien = (j: AVenirSurLaFeuille) => accord(j.poste, "G") === 2;

/** Ces joueurs à ces numéros, chacun au plus près de son poste : à la suite, puis on échange tant qu'on y gagne. */
function repartir(joueurs: AVenirSurLaFeuille[], libres: number[], f: Formation): Map<number, string> {
  // Son premier poste d'abord, puis le second, puis les voisins.
  const valeur = (j: AVenirSurLaFeuille, n: number) => (rolesDe(j.poste)[0] === roleDe(f, n) ? 3 : (accord(j.poste, roleDe(f, n)) ?? 0));
  const rang = libres.slice(0, joueurs.length);
  const suivants = libres.slice(joueurs.length);
  for (let mieux = true; mieux; ) {
    mieux = false;
    joueurs.forEach((a, i) => {
      joueurs.forEach((b, k) => {
        if (k > i && valeur(a, rang[k]) + valeur(b, rang[i]) > valeur(a, rang[i]) + valeur(b, rang[k])) {
          [rang[i], rang[k]] = [rang[k], rang[i]];
          mieux = true;
        }
      });
      suivants.forEach((n, k) => {
        if (valeur(a, n) > valeur(a, rang[i])) {
          [rang[i], suivants[k]] = [n, rang[i]];
          mieux = true;
        }
      });
    });
  }
  return new Map(joueurs.map((j, i) => [rang[i], j.nom]));
}

/**
 * La compo automatique : ceux qui n'ont pas de place en prennent une, sans
 * déplacer personne. Un gardien par but quand il y en a ; puis les meilleures
 * notes d'abord, chacun dans l'équipe la moins nombreuse, à égalité la moins
 * forte. Les premiers jouent, au plus près de leur poste dans la formation de
 * l'équipe ; sans gardien, le but se remplit en dernier ; après onze, le banc.
 * `noteDe` : la note de ceux qui sont déjà placés.
 */
export function completer(places: Places, venus: AVenirSurLaFeuille[], noteDe: (nom: string) => number | undefined = () => undefined): Places {
  const suite = { ...places };
  const venu = new Map(venus.map((j) => [j.nom, j.note]));
  const libres = new Map(CAMPS.map((camp) => [camp, [...CHAMP, 1].filter((n) => !places[cleDe(camp, n)])]));
  const arrives = new Map<Camp, AVenirSurLaFeuille[]>(CAMPS.map((camp) => [camp, []]));
  const noms = (camp: Camp) => [...numeros(suite, camp).map((n) => suite[cleDe(camp, n)]), ...arrives.get(camp)!.map((j) => j.nom)];
  const force = (camp: Camp) => noms(camp).reduce((s, nom) => s + (venu.get(nom) ?? noteDe(nom) ?? 0), 0);
  const reste = venus.filter((j) => !placeDe(places, j.nom)).sort((a, b) => Number(estGardien(b)) - Number(estGardien(a)) || (b.note ?? 0) - (a.note ?? 0));
  for (const j of reste) {
    const parBesoin = [...CAMPS].sort((a, b) => noms(a).length - noms(b).length || force(a) - force(b));
    const but = estGardien(j) ? parBesoin.find((camp) => !suite[cleDe(camp, 1)]) : undefined;
    if (but) {
      suite[cleDe(but, 1)] = j.nom;
      libres.set(but, libres.get(but)!.filter((n) => n !== 1));
    } else arrives.get(parBesoin[0])!.push(j);
  }
  for (const camp of CAMPS) {
    const places11 = libres.get(camp)!;
    const champ = places11.filter((n) => n !== 1);
    const onze = arrives.get(camp)!.slice(0, places11.length);
    for (const [n, nom] of repartir(onze.slice(0, champ.length), champ, formationDe(places, camp))) suite[cleDe(camp, n)] = nom;
    if (onze.length > champ.length) suite[cleDe(camp, 1)] = onze[champ.length].nom;
    for (const j of arrives.get(camp)!.slice(onze.length)) suite[assiseLibre(suite, camp)] = j.nom;
  }
  return suite;
}

/**
 * Quelqu'un qu'on ajoute à la main : s'il ne reste que le but dans son équipe,
 * une place du champ en face, sinon le banc ; dans le but, un gardien seulement.
 */
export function ajouter(places: Places, j: AVenirSurLaFeuille, noteDe?: (nom: string) => number | undefined): Places {
  const suite = completer(places, [j], noteDe);
  const cle = placeDe(suite, j.nom);
  const camp = campDe(cle ?? "");
  if (!cle || !camp || cle.slice(1) !== "1" || estGardien(j)) return suite;
  const autre = CAMPS.find((x) => x !== camp)!;
  const champ = CHAMP.filter((n) => !places[cleDe(autre, n)]);
  const n = champ.length ? [...repartir([j], champ, formationDe(places, autre)).keys()][0] : null;
  return poser(places, j.nom, n ? cleDe(autre, n) : assiseLibre(places, camp));
}

/** La force d'une équipe : la moyenne des notes de ceux qui jouent, et celle de chaque ligne ; null sans personne. */
export function forceDe(places: Places, camp: Camp, note: (nom: string) => number | undefined): Record<"note" | Ligne, number | null> {
  const f = formationDe(places, camp);
  const notes = Array.from({ length: 11 }, (_, i) => i + 1).flatMap((n) => {
    const nom = places[cleDe(camp, n)];
    const valeur = nom ? note(nom) : undefined;
    return valeur === undefined ? [] : [{ valeur, ligne: ligneDe(roleDe(f, n)) }];
  });
  const moyenne = (l: typeof notes) => (l.length ? Math.round(l.reduce((s, x) => s + x.valeur, 0) / l.length) : null);
  const deLaLigne = (ligne: Ligne) => moyenne(notes.filter((x) => x.ligne === ligne));
  return { note: moyenne(notes), ATT: deLaLigne("ATT"), MIL: deLaLigne("MIL"), DÉF: deLaLigne("DÉF") };
}

/** L'équipe en photo sur la carte : moi devant si j'en suis, puis l'axe, les côtés, le gardien. */
export function photoDuOnze(places: Places, camp: Camp, moi: string, detoure: (nom: string) => boolean): string[] {
  const noms = [...CHAMP, 1].flatMap((n) => places[cleDe(camp, n)] ?? []).filter(detoure);
  return noms.includes(moi) ? [moi, ...noms.filter((n) => n !== moi)] : noms;
}
