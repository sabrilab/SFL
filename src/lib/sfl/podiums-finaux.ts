// Les podiums de fin de saison, tels qu'on les annonce en tête des Actus après
// le dévoilement de la dernière journée (Bola, 28/12/2026 : « je veux un top 3
// de toutes ces catégories […] on mettra le trophée et à côté celui qui l'a
// gagné, avec ses statistiques »). Six trophées : le Pépite d'Or, puis, dans
// l'ordre où il les a dits, défenseur, Joueur Impact, MVP, buteur, passeur.
//
// Un trophée va à un seul joueur. À égalité, sa règle (Bola, 28/12) : le plus de matchs,
// puis le plus de buts et passes réunis (engine.ts, departagePodium). Le classement
// Pépite d'Or garde la sienne (departagePepite).
//
// Pur : rien n'est stocké, tout se relit dans la saison.

import { pepite, rankByMetric, type MetricRankedPlayer, type Player } from "./engine";
import { CLASSEMENTS, type ClassementId } from "./fin-de-saison";
import { classables } from "./rangs";
import type { Saison } from "./saisie/types";

export type PrixId = ClassementId | "impact";

export interface Prix {
  id: PrixId;
  /** « Meilleur défenseur » : ce qu'on annonce. */
  titre: string;
  /** Sa photo, celle du paywall (public/bola-plus-fiches), sans la taille. */
  image: string;
  valeur: (p: Player) => number;
  /** « 5 titres » : l'unité, au singulier et au pluriel. */
  unite: [string, string];
}

const photo = (id: PrixId) => `/bola-plus-fiches/trophee-${id}`;

const depuis = (id: ClassementId, titre: string): Prix => {
  const c = CLASSEMENTS.find((x) => x.id === id)!;
  return { id, titre, image: photo(id), valeur: c.valeur, unite: c.unite };
};

export const PEPITE_D_OR: Prix = depuis("pepite", "Pépite d'Or");

export const PRIX: readonly Prix[] = [
  depuis("defenseur", "Meilleur défenseur"),
  { id: "impact", titre: "Joueur Impact", image: photo("impact"), valeur: (p) => p.impact, unite: ["titre", "titres"] },
  { ...depuis("mvp", "MVP"), unite: ["titre", "titres"] },
  depuis("buteur", "Meilleur buteur"),
  { ...depuis("passeur", "Meilleur passeur"), unite: ["passe D", "passes D"] },
];

/** Les trois premiers d'un prix, chacun sur sa marche ; moins de trois si trop peu ont marqué, passé ou gagné un titre. */
export function podiumDe(players: readonly Player[], prix: Prix): { joueur: Player; valeur: number }[] {
  return rankByMetric(classables(players), prix.valeur)
    .filter((p) => p.value > 0)
    .slice(0, 3)
    .map((p) => ({ joueur: p, valeur: p.value }));
}

/** Le classement final au Pépite d'Or, avec ses rangs. */
export const classementFinal = (players: readonly Player[]): MetricRankedPlayer[] => rankByMetric(classables(players), pepite);

/** Un chiffre sous le nom du vainqueur : « 3 victoires », « 2 par match », « J1 J5 ». */
export interface Chiffre {
  n: string;
  mot: string;
}

const chiffre = (n: number, un: string, des: string): Chiffre => ({ n: `${n}`, mot: n > 1 ? des : un });

/**
 * Ce qu'il a fait pour l'avoir, trophée par trophée : au Pépite d'Or, sa saison ;
 * au but et à la passe, sa moyenne et son meilleur match ; aux titres, les
 * journées où il a été élu. Les extra time ne comptent pas (trophees.ts).
 */
export function chiffresDe(saison: Pick<Saison, "entries">, prix: Prix, p: Player): Chiffre[] {
  const lignes = saison.entries.filter((e) => e.player === p.name && !e.extraTime && e.statut === "Présent");
  const matchs = chiffre(p.matchs, "match", "matchs");
  const victoires = chiffre(lignes.filter((e) => e.result === "Victoire").length, "victoire", "victoires");
  if (prix.id === "pepite") return [matchs, victoires, chiffre(p.buts, "but", "buts"), chiffre(p.passes, "passe D", "passes D")];
  if (prix.id === "buteur" || prix.id === "passeur") {
    const cle = prix.id === "buteur" ? ("buts" as const) : ("passes" as const);
    const parMatch = p.matchs ? (Math.round((p[cle] / p.matchs) * 10) / 10).toString().replace(".", ",") : "0";
    const meilleur = lignes.reduce<(typeof lignes)[number] | null>((m, e) => (!m || e[cle] > m[cle] ? e : m), null);
    return [matchs, { n: parMatch, mot: "par match" }, ...(meilleur ? [{ n: `${meilleur[cle]}`, mot: `${prix.unite[1]} en J${meilleur.j}` }] : [])];
  }
  const titre = prix.id === "defenseur" ? "def" : prix.id;
  const js = [...new Set(saison.entries.filter((e) => e.player === p.name && e[titre]).map((e) => e.j))].sort((a, b) => a - b);
  return [matchs, victoires, ...(js.length ? [{ n: js.map((j) => `J${j}`).join(" "), mot: js.length > 1 ? "journées" : "journée" }] : [])];
}
