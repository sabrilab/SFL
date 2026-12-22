// Qui joue, vu de la page (22/12/2026, Bola : « mettre des vrais noms de joueurs qu'on a dans l'appli ») : les deux équipes
// (lib/jeu/equipes.js) selon la partie, et l'allure de chacun, demandée par le match au moment où son corps se fait.
//
//   contre l'IA   deux équipes de la ligue tirées de la graine ; ton nom et ton avatar à la pointe si tu en as
//   à deux        celles de l'hôte, reçues telles quelles (./en-ligne.tsx)
//   une mission   tes coéquipiers sont ceux de la ligue sous le maillot de la ligue ; en face, des noms inventés, sauf les
//                 Blancs de l'hippodrome et de la finale
//
// ?tetes=non retire les vraies têtes, ?tetes=tripo remet les anciennes (Tripo), pour comparer.

import * as equipesJs from "@/lib/jeu/equipes.js";
import type { Apparence } from "./avatar";
import type { FicheJoueur } from "./diffusion";
import type { MatchHistoire } from "./histoire";

type Joueur = { nom: string; poste: string; stats: FicheJoueur["stats"]; note: number; numero: number; tete: string | null; qui: "ligue" | "toi" | "pote" | "invente" };
export type Equipes = [Joueur[], Joueur[]];
/** Un humain : son nom dans la ligue s'il en a un, sa tête ; et sa carte, quand le mode histoire la connaît (stats : ce qu'on montre ; jeu : ce qu'il a sur le terrain). */
export type Humain = { nom?: string | null; avatar?: Apparence | null; stats?: FicheJoueur["stats"]; jeu?: FicheJoueur["stats"]; note?: number; poste?: string; numero?: number };
export type Partie = { graine: number; camp: number; toi: Humain; pote: Humain | null; recues: unknown; mission: MatchHistoire | null };

const { composer, composerMission, duReseau, versReseau, cleDe } = equipesJs as unknown as {
  composer: (graine: number, o: { camp: number; toi: object; pote: object | null }) => Equipes;
  composerMission: (graine: number, o: { toi: object; vrais: [boolean, boolean]; femmes: boolean; monde: string; force: number }) => Equipes;
  duReseau: (l: unknown, camp: number) => Equipes | null;
  versReseau: (eq: Equipes) => unknown;
  cleDe: (eq: Equipes | null) => string;
};
export { cleDe, versReseau };
/** Deux listes d'équipes (la forme du réseau) font-elles jouer le même match ? */
export const memeMatch = (a: unknown, b: unknown) => cleDe(duReseau(a, 0)) === cleDe(duReseau(b, 0));

const humain = (h: Humain) => ({ ...h, nom: h.nom || null, avatar: !!h.avatar });
/** Les missions dont l'adversaire est la ligue elle-même. */
const CONTRE_LA_LIGUE = ["hippodrome", "finale"];

export function equipesDe({ graine, camp, toi, pote, recues, mission }: Partie): Equipes {
  if (mission) {
    const ligue = mission.tenues[0] === "noirs" || mission.tenues[0] === "blancs";
    return composerMission(graine, { toi: humain({ ...toi, ...mission.toi }), vrais: [ligue, CONTRE_LA_LIGUE.includes(mission.mission.id)], femmes: mission.feminine, monde: mission.mission.monde, force: mission.force });
  }
  return duReseau(recues, camp) ?? composer(graine, { camp, toi: humain(toi), pote: pote && humain(pote) });
}

/** Une tête 3D gardée sur l'appareil : prête avant que le corps se fasse (sinon, la tête à composants). */
async function tetePrete(a: Apparence) {
  if (typeof a.tete3d !== "string") return;
  try {
    const T = await import("@/lib/jeu/tete-tripo.js");
    const octets = await T.lireGlb(a.tete3d);
    if (octets) await T.poserTete(a.tete3d, octets, a);
  } catch {
    /* illisible : la tête à composants */
  }
}
const TRIPO: Record<string, [string, number]> = { Sidali: ["sidali", 2], Jouneid: ["jouneid", 3], Ilyes: ["ilyes", 2], Zakary: ["zak", 2] };
async function teteTripo(cle: string) {
  const [n, peau] = TRIPO[cle];
  const r = await fetch(`/jeu/tetes/essai/${n}.glb`);
  if (!r.ok) return null;
  const T = await import("@/lib/jeu/tete-tripo.js");
  await T.poserTete(`essai-${n}`, await r.arrayBuffer(), { peau }, { propre: true });
  return { peau, tete3d: `essai-${n}` } as Apparence;
}

/** L'allure d'un joueur de cette partie ; null : lib/jeu/match.js s'en charge. */
export function allureDe({ toi, pote }: Partie) {
  const tetes = new URLSearchParams(window.location.search).get("tetes");
  return async (P: Joueur): Promise<Apparence | null> => {
    if (P.qui === "toi" && toi.avatar) {
      await tetePrete(toi.avatar);
      return toi.avatar;
    }
    if (P.qui === "pote" && pote?.avatar) return pote.avatar;
    if (P.qui === "invente" || (P.tete && tetes === "non")) return null;
    if (P.tete && TRIPO[P.tete] && tetes === "tripo") return teteTripo(P.tete);
    const { apparenceJoueur } = await import("@/lib/jeu/tetes-joueurs.js");
    return (await apparenceJoueur(P.tete ?? P.nom)) as unknown as Apparence | null;
  };
}
