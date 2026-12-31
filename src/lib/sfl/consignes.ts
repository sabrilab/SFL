// Les consignes d'un 11 contre 11 (Bola, 31/12/2026 : « donner des rôles, comme
// capitaine, des rôles pour le pressing. Si je dis par exemple à mon défenseur
// gauche dans une équipe de presser sur l'attaquant droit, de faire un pressing
// individuel, donc des consignes »).
//
// Une consigne va au poste, pas au joueur : « mon défenseur gauche presse
// l'attaquant droit » tient encore quand l'un des deux est remplacé. Un rôle
// (capitaine, tireurs), lui, suit le joueur (onze.ts, basculerRole). Tout est
// dans la feuille, chez onze.ts.

import { roleDe } from "@/lib/sfl/formations";
import { campDe, cleDe, formationDe, placesPrises, PRESSINGS, ROLES_EQUIPE, tenantDe, type PLACEMENTS, type Places, type RoleEquipe } from "@/lib/sfl/onze";
import type { Camp } from "@/lib/sfl/maillots";

export type Pressing = (typeof PRESSINGS)[number];
export type Placement = (typeof PLACEMENTS)[number];

export const DIRE_ROLE: Record<RoleEquipe, string> = { capitaine: "Capitaine", penaltys: "Penaltys", francs: "Coups francs", corners: "Corners" };
export const DIRE_PRESSING: Record<Pressing, string> = { haut: "Haut", zone: "En zone" };
export const DIRE_PLACEMENT: Record<Placement, string> = { monte: "Monte", reste: "Reste derrière" };

const cleDuPressing = (cle: string) => `P${cle}`;
const cleDuPlacement = (cle: string) => `M${cle}`;

/** La place de l'adversaire que ce poste presse, s'il en presse un. */
export function cibleDe(places: Places, cle: string): string | null {
  const p = places[cleDuPressing(cle)];
  return p && !(PRESSINGS as readonly string[]).includes(p) ? p : null;
}
export function pressingDe(places: Places, cle: string): Pressing | "individuel" | null {
  return cibleDe(places, cle) ? "individuel" : ((places[cleDuPressing(cle)] as Pressing | undefined) ?? null);
}
export const placementDe = (places: Places, cle: string) => (places[cleDuPlacement(cle)] as Placement | undefined) ?? null;

/** Écrit la consigne ; la même une seconde fois l'enlève. */
function basculer(places: Places, cle: string, valeur: string): Places {
  const suite = { ...places };
  if (suite[cle] === valeur) delete suite[cle];
  else suite[cle] = valeur;
  return suite;
}
/** Un pressing, ou l'adversaire à presser (sa place). */
export const donnerPressing = (places: Places, cle: string, valeur: Pressing | (string & {})) => basculer(places, cleDuPressing(cle), valeur);
export const donnerPlacement = (places: Places, cle: string, valeur: Placement) => basculer(places, cleDuPlacement(cle), valeur);

/** « Selim » ; son nom et son poste s'ils sont deux en face ; le poste seul tant que la place est libre : « l'AD ». */
export function direAdversaire(places: Places, cle: string): string {
  const role = roleDe(formationDe(places, campDe(cle)!), Number(cle.slice(1)));
  const nom = places[cle];
  if (!nom) return `${role[0] === "A" ? "l'" : "le "}${role}`;
  const prenom = nom.split(" ")[0];
  const homonyme = placesPrises(places).some(([la, n]) => la[0] === cle[0] && n !== nom && n.split(" ")[0] === prenom);
  return homonyme ? `${nom} (${role})` : prenom;
}

/** Les rôles de celui qui tient cette place. */
export function rolesDuPoste(places: Places, cle: string): RoleEquipe[] {
  const camp = campDe(cle);
  const nom = places[cle];
  return camp && nom ? ROLES_EQUIPE.filter((role) => tenantDe(places, role, camp) === nom) : [];
}

/** Combien il a de consignes et de rôles, brassard à part : il se voit déjà. */
export const nombreDeConsignes = (places: Places, cle: string) =>
  Number(!!pressingDe(places, cle)) + Number(!!placementDe(places, cle)) + rolesDuPoste(places, cle).filter((r) => r !== "capitaine").length;

/** Ce qu'un joueur doit savoir, en clair : ses consignes, puis ses rôles. */
export function direConsignes(places: Places, cle: string): string[] {
  const cible = cibleDe(places, cle);
  const pressing = pressingDe(places, cle);
  const placement = placementDe(places, cle);
  return [
    cible ? `Pressing individuel sur ${direAdversaire(places, cible)}` : pressing === "haut" ? "Pressing haut" : pressing === "zone" ? "Défense en zone" : null,
    placement && DIRE_PLACEMENT[placement],
    ...rolesDuPoste(places, cle).map((role) => DIRE_ROLE[role]),
  ].filter((mot): mot is string => !!mot);
}

/** Les consignes d'une équipe, joueur par joueur, du but vers l'avant puis le banc. */
export function consignesDe(places: Places, camp: Camp): { cle: string; nom: string; mots: string[] }[] {
  return Array.from({ length: 40 }, (_, i) => cleDe(camp, i + 1)).flatMap((cle) => {
    const nom = places[cle];
    const mots = nom ? direConsignes(places, cle) : [];
    return mots.length ? [{ cle, nom, mots }] : [];
  });
}
