// Le mini-stade de BOLA, en SVG.
//
// Repris cote pour cote de l'app iOS (Vues/Plan/PlanStade.swift) : le stade de
// piliers du site en miniature, 20 piliers autour d'un terrain de five, en
// isométrie 2:1, dans une boîte de 64. Ordre de dessin : fond, socle, piliers
// du fond, pelouse, lignes, piliers de devant. Une chaîne SVG, pour servir à
// la fois aux composants React et aux repères Leaflet (qui veulent du HTML).
//
// Variantes (15/10, Sabri garde le mini-stade « en plus beau ») : la même
// construction, avec des finitions — ombre portée sous le socle, pelouse
// éclairée au centre, piliers à chapiteau et base, tranche du socle :
//   - origine : le dessin d'avant, à l'identique ;
//   - fini    : le dessin d'avant, fini (ombre, lumière, chapiteaux) ;
//   - proche  : fini, et resserré : le stade remplit la vignette ;
//   - nuit    : fini, quatre projecteurs et leurs faisceaux ;
//   - marbre  : fini sur fond clair, le blanc du site ;
//   - mono    : fini en noir et blanc, pelouse grise.
// 16/10, Sabri : « Tu mets les deux. » Noir et blanc sur le plan clair (et
// dans la fiche du match), marbre sur la vue satellite, sombre. `VARIANTE_STADE`
// est celle par défaut ; les autres restent pour comparer.

import type { Face } from "@/lib/sfl/concepts";
import { SATELLITE } from "./style-snap";

export type Moment = "jour" | "weekend" | "semaine";
export type VarianteStade = "origine" | "fini" | "proche" | "nuit" | "marbre" | "mono";
export const VARIANTES_STADE: VarianteStade[] = ["origine", "fini", "proche", "nuit", "marbre", "mono"];

/** La variante dessinée dans l'app. */
export const VARIANTE_STADE: VarianteStade = "mono";

/** Le fond de la vignette selon le moment du match (comme la tuile de match). */
export const FOND_MOMENT: Record<Moment, [string, string, string]> = {
  jour: ["#4A0E30", "#2D051B", "#12020A"],
  weekend: ["#3A513A", "#263526", "#141D14"],
  semaine: ["#3A3E44", "#24272B", "#14171B"],
};

/** La ligue d'un match, qui donne sa couleur au stade (Sabri, 22/10 : « même
 *  Team, ça doit donner lieu à des couleurs de stades différentes ») :
 *  la SFL au vert du dimanche, Bola au gris de la marque, Team au bleu nuit. */
export type LigueMatch = "sfl" | "bola" | "team";

export const COULEUR_LIGUE: Record<LigueMatch, { fond: [string, string, string]; herbe: [string, string] }> = {
  sfl: { fond: ["#3A5A3A", "#243A24", "#111C11"], herbe: ["#5E8C52", "#527D47"] },
  bola: { fond: ["#45474B", "#2A2C2F", "#151619"], herbe: ["#6E7073", "#626467"] },
  team: { fond: ["#2E3F66", "#1A2647", "#0A1226"], herbe: ["#4F7A86", "#456D79"] },
};

/** Le stade de la finale (Bola, 21/12 : « en doré, un truc qui attire l'œil ») : fond d'or bruni, pelouse claire. */
export const COULEUR_OR: { fond: [string, string, string]; herbe: [string, string] } = {
  fond: ["#C9973A", "#8A6420", "#3A2808"],
  herbe: ["#E9C86A", "#D6B04E"],
};

const ENCRE = "#0A0B0D";
const BLANC = "#F4F5F2";

const f = (n: number) => Number(n.toFixed(2));

export function stadeSvg(
  moment: Moment,
  opts: { fantome?: boolean; fond?: boolean; variante?: VarianteStade; ligue?: LigueMatch; or?: boolean } = {},
): string {
  const fantome = !!opts.fantome;
  const fond = opts.fond !== false;
  const v = opts.variante ?? VARIANTE_STADE;
  const fini = v !== "origine";
  const ligue = opts.or ? COULEUR_OR : opts.ligue ? COULEUR_LIGUE[opts.ligue] : null;
  const id = `bola-${moment}-${v}${opts.or ? "-or" : opts.ligue ? `-${opts.ligue}` : ""}`;
  const out: string[] = [];
  const push = (s: string) => out.push(s);

  // Les couleurs de la variante ; la ligue, quand elle est dite, peint le
  // fond (sauf le marbre, sur la photo satellite) et la pelouse.
  const [c0, c1, c2] =
    ligue && v !== "marbre"
      ? ligue.fond
      : v === "marbre"
        ? ["#FBFBF9", "#EEEEEA", "#DCDDD8"]
        : v === "mono"
          ? ["#45474B", "#2A2C2F", "#151619"]
          : v === "nuit"
            ? ["#1A1F27", "#0D1015", "#05070A"]
            : FOND_MOMENT[moment];
  const socle = v === "marbre" ? ["#E4E5E0", "#C9CAC4"] : ["#2B2F35", "#16191D"];
  const tranche = v === "marbre" ? "#AFB0AA" : "#050607";
  const herbe = ligue ? ligue.herbe : v === "mono" ? ["#6E7073", "#626467"] : v === "nuit" ? ["#5E8C52", "#527D47"] : ["#4F6F48", "#45633F"];
  const hPilier = v === "proche" ? 12 : 11;

  push(`<svg viewBox="0 0 64 64" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`);
  push(`<defs>
    <linearGradient id="${id}-fond" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset=".5" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <linearGradient id="${id}-socle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${socle[0]}"/><stop offset="1" stop-color="${socle[1]}"/></linearGradient>
    <radialGradient id="${id}-proj" cx="32" cy="37" r="17" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}-ombre" cx="32" cy="44" r="31" gradientTransform="matrix(1 0 0 .42 0 25.5)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000" stop-opacity="${v === "marbre" ? ".28" : ".55"}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}-faisceau" cx="32" cy="37" r="22" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFF6DC" stop-opacity=".42"/><stop offset="1" stop-color="#FFF6DC" stop-opacity="0"/></radialGradient>
  </defs>`);

  // 1. Fond
  if (!fantome && fond) push(`<rect width="64" height="64" fill="url(#${id}-fond)"/>`);

  // Resserré : tout le stade grandit autour de son centre.
  if (v === "proche") push(`<g transform="translate(32 38.6) scale(1.08) translate(-32 -38)">`);

  // 2. Socle : ovale (2 ; 23,5 ; 60 x 30), son ombre et sa tranche d'abord
  if (fantome) {
    push(`<ellipse cx="32" cy="38.5" rx="30" ry="15" fill="none" stroke="${ENCRE}" stroke-opacity=".32" stroke-width="1" stroke-dasharray="3 2.5"/>`);
  } else {
    if (fini) push(`<ellipse cx="32" cy="45" rx="31" ry="13" fill="url(#${id}-ombre)"/>`);
    push(`<ellipse cx="32" cy="42" rx="30" ry="15" fill="${tranche}"/>`);
    push(`<ellipse cx="32" cy="38.5" rx="30" ry="15" fill="url(#${id}-socle)" stroke="#fff" stroke-opacity="${v === "marbre" ? ".7" : ".1"}" stroke-width=".6"/>`);
  }

  // 3. Piliers : 20 sur l'ovale rx 26,5 ry 13,25 centre (32, 38)
  const piliers = Array.from({ length: 20 }, (_, i) => {
    const a = ((i + 0.5) / 20) * 2 * Math.PI;
    return { x: 32 + 26.5 * Math.cos(a), y: 38 + 13.25 * Math.sin(a), devant: Math.sin(a) > 0 };
  });
  const pilier = (c: { x: number; y: number; devant: boolean }) => {
    const h = hPilier;
    if (fantome) {
      push(`<rect x="${f(c.x - 1.3)}" y="${f(c.y - h)}" width="2.6" height="${h}" fill="none" stroke="${ENCRE}" stroke-opacity=".32" stroke-width=".7"/>`);
      push(`<rect x="${f(c.x - 1.9)}" y="${f(c.y - h - 1.3)}" width="3.8" height="1.4" fill="none" stroke="${ENCRE}" stroke-opacity=".32" stroke-width=".7"/>`);
      return;
    }
    const clair = c.devant ? BLANC : "#D9DAD5";
    const ombre = c.devant ? "#BFC0BA" : "#A9AAA4";
    push(`<rect x="${f(c.x - 1.3)}" y="${f(c.y - h)}" width="2.6" height="${h}" fill="${clair}"/>`);
    push(`<rect x="${f(c.x)}" y="${f(c.y - h)}" width="1.3" height="${h}" fill="${ombre}"/>`);
    if (fini) {
      // Une cannelure, et le chapiteau en deux plateaux.
      push(`<rect x="${f(c.x - 0.55)}" y="${f(c.y - h + 0.6)}" width=".35" height="${f(h - 1.6)}" fill="${ombre}" opacity=".7"/>`);
      push(`<rect x="${f(c.x - 1.6)}" y="${f(c.y - h - 0.6)}" width="3.2" height=".8" fill="${ombre}"/>`);
      push(`<rect x="${f(c.x - 2)}" y="${f(c.y - h - 1.5)}" width="4" height="1" fill="${clair}"/>`);
      push(`<rect x="${f(c.x - 2)}" y="${f(c.y - 0.9)}" width="4" height="1.2" fill="${ombre}"/>`);
      return;
    }
    push(`<rect x="${f(c.x - 1.9)}" y="${f(c.y - h - 1.3)}" width="3.8" height="1.4" fill="${clair}"/>`);
    push(`<rect x="${f(c.x - 1.9)}" y="${f(c.y - 0.9)}" width="3.8" height="1.2" fill="${ombre}"/>`);
  };
  piliers.filter((c) => !c.devant).sort((a, b) => a.y - b.y).forEach(pilier);

  // 4. Pelouse : centre (32 ; 37), demi-longueur A (14 ; 7), demi-largeur B (-7,6 ; 3,8)
  const q = (a: number, b: number) => `${f(32 + a * 14 + b * -7.6)},${f(37 + a * 7 + b * 3.8)}`;
  const quad = (a0: number, a1: number) => `${q(a0, -1)} ${q(a1, -1)} ${q(a1, 1)} ${q(a0, 1)}`;
  const pelouse = quad(-1, 1);
  if (!fantome) {
    // Fini : la tranche de la pelouse, posée sur le socle.
    if (fini) push(`<polygon points="${q(-1, 1)} ${q(1, 1)} ${q(1, -1)} ${f(32 + 14 + 7.6)},${f(37 + 7 - 3.8 + 1.2)} ${f(32 - 14 - 7.6)},${f(37 - 7 + 3.8 + 1.2)}" fill="#000" opacity=".28"/>`);
    push(`<polygon points="${pelouse}" fill="${herbe[0]}"/>`);
    for (const i of [1, 3, 5]) {
      const a0 = -1 + i / 3;
      push(`<polygon points="${quad(a0, a0 + 1 / 3)}" fill="${herbe[1]}"/>`);
    }
    if (moment === "jour" || fini) push(`<polygon points="${pelouse}" fill="url(#${id}-proj)"/>`);
    if (v === "nuit") push(`<ellipse cx="32" cy="37" rx="24" ry="12" fill="url(#${id}-faisceau)"/>`);
  }

  // 5. Lignes
  const trait = fantome ? `stroke="${ENCRE}" stroke-opacity=".4"` : `stroke="#fff" stroke-opacity="${fini ? ".92" : ".85"}"`;
  push(`<polygon points="${pelouse}" fill="none" ${trait} stroke-width=".8"/>`);
  push(`<polyline points="${q(0, -1)} ${q(0, 1)}" fill="none" ${trait} stroke-width=".7"/>`);
  push(`<ellipse cx="32" cy="37" rx="3.6" ry="1.8" fill="none" ${trait} stroke-width=".7"/>`);
  for (const s of [-1, 1]) {
    push(`<polyline points="${q(s * 1.04, -0.32)} ${q(s * 1.04, 0.32)}" fill="none" ${trait} stroke-width="1.4"/>`);
  }

  // 6. Piliers de devant, du plus loin au plus proche
  piliers.filter((c) => c.devant).sort((a, b) => a.y - b.y).forEach(pilier);

  // 7. Nuit : quatre mâts aux coins, leur tête allumée
  if (v === "nuit" && !fantome) {
    for (const [x, y] of [[9, 31], [55, 31], [12, 47], [52, 47]]) {
      push(`<line x1="${x}" y1="${y}" x2="${x}" y2="${y - 17}" stroke="#C9CAC4" stroke-width=".9"/>`);
      push(`<rect x="${x - 2.2}" y="${y - 19}" width="4.4" height="2.2" rx=".5" fill="#FFF6DC"/>`);
      push(`<circle cx="${x}" cy="${y - 18}" r="4.5" fill="#FFF6DC" opacity=".22"/>`);
    }
  }

  if (v === "proche") push(`</g>`);
  push(`</svg>`);
  return out.join("");
}

/** Le symbole BOLA (lune / ballon), recadré sur son encombrement réel. */
export function symboleSvg(couleur = BLANC): string {
  return `<svg viewBox="60 59.964 391.133 391.133" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="${couleur}" fill-rule="evenodd" d="M451.133,255.531c0-108.009-87.559-195.567-195.567-195.567S60,147.522,60,255.531s87.558,195.566,195.566,195.566c8.771,0,17.407-.577,25.872-1.696-57.091-9.652-100.572-59.334-100.572-119.17,0-66.753,54.113-120.867,120.866-120.867s120.867,54.114,120.867,120.867c0,12.206-1.81,23.99-5.175,35.098,21.275-31.301,33.707-69.097,33.707-109.797Z"/></svg>`;
}

/** Inclinaison déterministe d'un sticker, par identifiant (comme dans l'app). */
export function penche(id: string): number {
  let somme = 0;
  for (const ch of id) somme += ch.codePointAt(0) ?? 0;
  return [-5, 4, -3, 6, -6, 3][(somme + 5) % 6];
}

/** « 19h30 » → « 19H30 », « 13h00 » → « 13H ». */
export function heureCourte(heure: string): string {
  const h = heure.toUpperCase();
  return h.endsWith("H00") ? h.slice(0, -2) : h;
}

const echapper = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** L'état d'un match SFL vu du sticker : il manque N, N participants, tu y es, complet. */
export type EtatSticker =
  | { genre: "manque"; n: number }
  /** Une journée de ligue, sans plafond : qui vient déjà. */
  | { genre: "inscrits"; n: number }
  | { genre: "dedans" }
  | { genre: "complet" }
  /** Un match d'équipe (Team) : les deux sigles, « SF – LC ». */
  | { genre: "equipe"; texte: string }
  | { genre: "joue" }
  /** Une journée en suspens (saisie/suspens.ts) : éteinte, « ‖ à rattraper ». */
  | { genre: "a-rattraper" };

/**
 * Ce qu'il reste à remplir dans un match ouvert par un joueur (Sabri, 24/10 :
 * « rouges quand il manque vraiment beaucoup de joueurs, orange quand il
 * manque presque pas de joueurs, et qu'on nous indique combien, et vert
 * quand elles sont pleines. Parce que là, gris, on comprend pas : on dirait
 * que le match est mort »). Le bord du sticker en prend la couleur, son badge
 * dit combien il manque. Une journée de ligue n'a pas de plafond : elle n'en
 * a jamais (ni rouge, ni orange, ni « il manque N »).
 */
export type Remplissage = "rouge" | "orange" | "vert";

/** Le rouge des pastilles d'iOS assombri (le blanc s'y lit), la braise du manque, un vert de pelouse. */
export const COULEUR_REMPLISSAGE: Record<Remplissage, string> = {
  rouge: "#E5383B",
  orange: "#FF8A4C",
  vert: "#1FA055",
};

/** Presque plein : il manque au plus 30 % des places, 2 au moins (1 à 3 sur 10) ; au-delà, rouge. */
export function remplissageDe(manque: number, places: number): Remplissage {
  if (manque <= 0) return "vert";
  return manque <= Math.max(2, Math.round(places * 0.3)) ? "orange" : "rouge";
}

export interface StickerPlan {
  id: string;
  lat: number;
  lng: number;
  moment: Moment;
  jourCourt: string;
  heure: string;
  etat: EtatSticker;
  nom: string;
  ligue?: LigueMatch;
  /** Un match ouvert par un joueur, avec ses places : la couleur de son bord. */
  remplissage?: Remplissage;
  /** La finale (lib/sfl/finale.ts) : le sticker en or, qui brille. */
  or?: boolean;
  /** Un concept de la SFL (lib/sfl/concepts.ts) : son dessin à la place du stade. */
  concept?: { face: Face; nuit: boolean; /** Pas encore publié : l'admin seul le voit. */ cache: boolean };
  /** La discussion du match, quand j'en suis et qu'on y a écrit : ce que je n'y ai pas lu. */
  discussion?: { nonLus: number };
}

/** Joué, ou complet sans couleur (un match privé) : le stade passe au gris. */
const eteint = (s: StickerPlan) => s.etat.genre === "joue" || s.etat.genre === "a-rattraper" || (s.etat.genre === "complet" && !s.remplissage);

/** Ce que porte la vignette : le stade, ou le dessin du concept (concepts/concepts.css). */
const dessin = (s: StickerPlan, variante?: VarianteStade) =>
  s.concept
    ? `<span class="stk__concept${s.concept.face === "11c11" ? " stk__concept--onze" : ""}"${s.concept.nuit ? " data-nuit" : ""}>${s.concept.face === "1c1" ? "<b>1</b><b>1</b>" : s.concept.face === "11c11" ? "<b>11</b><b>11</b>" : symboleSvg("currentColor")}</span>`
    : stadeSvg(s.moment, { variante, ligue: s.ligue, or: s.or });

/** Le HTML d'un sticker de match pour MapLibre (le CSS est dans globals.css). */
export function stickerHtml(s: StickerPlan, choisi: boolean, variante?: VarianteStade): string {
  const badge =
    s.etat.genre === "manque"
      ? `<span class="stk__badge stk__badge--manque">${s.etat.n}</span>`
      : s.etat.genre === "inscrits" && s.etat.n > 0
        ? `<span class="stk__badge stk__badge--inscrits">${s.etat.n}</span>`
        : s.etat.genre === "dedans"
          ? `<span class="stk__badge stk__badge--dedans">${COCHE}</span>`
          : s.etat.genre === "complet" && s.remplissage === "vert"
            ? `<span class="stk__badge stk__badge--plein">${COCHE}</span>`
            : "";
  const etiquette =
    s.etat.genre === "manque"
      ? `<span class="stk__etiquette stk__etiquette--manque">il manque ${s.etat.n}</span>`
      : s.etat.genre === "inscrits"
        ? `<span class="stk__etiquette stk__etiquette--inscrits">${s.etat.n ? `${s.etat.n} participant${s.etat.n > 1 ? "s" : ""}` : "ouvert"}</span>`
        : s.etat.genre === "dedans"
          ? `<span class="stk__etiquette stk__etiquette--dedans">tu y es</span>`
          : s.etat.genre === "equipe"
            ? `<span class="stk__etiquette stk__etiquette--inscrits">${echapper(s.etat.texte)}</span>`
            : `<span class="stk__etiquette stk__etiquette--complet">${s.etat.genre === "joue" ? "joué" : s.etat.genre === "a-rattraper" ? "‖ à rattraper" : "complet"}</span>`;
  // La bulle de la discussion prend la place du badge : qui la voit est du match.
  const bulle = s.discussion ? bulleHtml(s.discussion.nonLus) : "";
  const classes = [s.ligue && `stk--${s.ligue}`, s.or && "stk--or", s.concept && "stk--concept", s.concept?.cache && "stk--cache", s.remplissage && `stk--${s.remplissage}`, choisi && "stk--choisi", eteint(s) && "stk--eteint"].filter(Boolean);
  return `<div class="stk ${classes.join(" ")}" style="--penche:${penche(s.id)}deg">
  <div class="stk__vignette">
    <div class="stk__stade">${dessin(s, variante)}</div>
    <span class="stk__cal"><span class="stk__cal-jour">${echapper(s.jourCourt)}</span><span class="stk__cal-heure">${echapper(heureCourte(s.heure))}</span></span>
    ${choisi ? etiquette : bulle ? "" : badge}
    ${bulle}
  </div>
  <span class="stk__queue"></span>
  <span class="stk__nom">${echapper(s.nom)}</span>
</div>`;
}

/**
 * Des matchs au même endroit à l'écran font un paquet (map/carte-map.tsx) :
 * le premier devant, les suivants derrière lui, penchés, qui dépassent de
 * chaque côté — leurs vraies vignettes, avec la couleur de leur ligue et de
 * leur bord : qu'on voie, même de loin, qu'il y en a plusieurs et lesquels
 * se remplissent. Deux au plus derrière ; le nombre, en noir, au coin.
 */
export function dosHtml(s: StickerPlan, rang: 1 | 2, variante?: VarianteStade): string {
  const classes = [`stk__dos--${rang}`, s.remplissage && `stk__dos--${s.remplissage}`, eteint(s) && "stk__dos--eteint"].filter(Boolean);
  return `<span class="stk__dos ${classes.join(" ")}" aria-hidden="true"><span class="stk__stade">${dessin(s, variante)}</span></span>`;
}

/** Le nombre de matchs d'un paquet, au coin : le noir des piles de joueurs. */
export function nombreHtml(n: number): string {
  return `<span class="stk__nombre" aria-hidden="true">${n}</span>`;
}

/**
 * Sous un paquet, ce qu'il range : au même endroit, le nom du terrain reste et
 * « 2 matchs ici » s'ajoute dessous ; à plusieurs endroits, « 6 matchs » prend
 * la place du nom (celui du premier ne dirait pas où sont les autres).
 */
export function paquetHtml(n: number, ici: boolean): string {
  return `<span class="stk__paquet${ici ? "" : " stk__paquet--nom"}">${n} matchs${ici ? " ici" : ""}</span>`;
}

/**
 * La discussion du match, au coin du sticker (Sabri, 22/10 : « comme une
 * notification dans la bulle du match ») : une bulle de BD, rouge avec le
 * nombre de messages que je n'ai pas lus, blanche avec trois points quand
 * tout est lu. La toucher ouvre la discussion (map/carte-map.tsx).
 */
function bulleHtml(nonLus: number): string {
  const nouveau = nonLus > 0;
  const dire = nouveau ? `${nonLus} message${nonLus > 1 ? "s" : ""} pas lu${nonLus > 1 ? "s" : ""}` : "La discussion du match";
  return `<span class="stk__bulle${nouveau ? " stk__bulle--nouveau" : ""}" role="button" aria-label="${dire}"><svg viewBox="0 0 30 25" aria-hidden="true"><path d="M10.5 1H19.5A9.5 9.5 0 0 1 19.5 20H10L4 24L5.05 18.28A9.5 9.5 0 0 1 10.5 1Z"/></svg><span class="stk__bulle-dedans">${nouveau ? (nonLus > 9 ? "9+" : nonLus) : "<i></i><i></i><i></i>"}</span></span>`;
}

const COCHE = `<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="#EFEFEC" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>`;

/** Le HTML de « toi » : ta carte en miniature, debout là où tu es. */
export function toiHtml(note: number, teinte: string): string {
  return `<div class="toi"><div class="toi__carte"><span class="toi__symbole">${symboleSvg()}</span><span class="toi__note">${note}</span><span class="toi__bande" style="background:${teinte}"></span></div><span class="toi__anneau"></span></div>`;
}

/**
 * Un terrain enregistré sans match ce jour : le mini-stade en plus petit,
 * désaturé, et son nom dans une étiquette blanche — qu'on le repère d'un
 * coup d'œil sur le plan comme sur le satellite.
 */
export function pointHtml(nom: string, variante?: VarianteStade): string {
  return `<div class="ter"><div class="ter__vignette"><div class="ter__stade">${stadeSvg("semaine", { variante })}</div></div><span class="ter__queue"></span><span class="ter__nom">${echapper(nom)}</span></div>`;
}

/** Le ton des terrains où l'on peut ouvrir un match : le gris du plan, ou le bleu du ciel. */
/** « vert » : un terrain hors des zones Bola, dont le premier match ouvre une zone (30/10). */
export type TeinteFantome = "gris" | "ciel" | "vert";

const TONS_FANTOME: Record<TeinteFantome, Record<"plan" | "satellite", { trait: string; op: number; fond: string }>> = {
  gris: {
    plan: { trait: "#0A0B0D", op: 0.5, fond: "rgba(244,245,242,0.66)" },
    satellite: { trait: "#F4F5F2", op: 0.9, fond: "rgba(10,11,13,0.42)" },
  },
  ciel: {
    plan: { trait: "#1E8FFF", op: 0.85, fond: "rgba(226,241,255,0.75)" },
    satellite: { trait: "#9AD4FF", op: 0.95, fond: "rgba(8,30,56,0.5)" },
  },
  vert: {
    plan: { trait: "#1F8A45", op: 0.95, fond: "rgba(226,247,230,0.85)" },
    satellite: { trait: "#84D68C", op: 0.95, fond: "rgba(8,40,18,0.5)" },
  },
};

/** Le trait d'un terrain possible : ses points, de loin, sont de la même encre. */
export function couleurFantome(teinte: TeinteFantome, fond: "plan" | "satellite"): string {
  return TONS_FANTOME[teinte][fond].trait;
}

/**
 * Un terrain où l'on peut ouvrir un match (Sabri, 23/10 : « en mode grisé,
 * comme s'il fallait ouvrir le match ») : le sticker d'un match, mais vide —
 * sa vignette en pointillé, translucide, sa queue, et dedans le stade au
 * trait, ses vingt piliers en tirets, comme les places libres d'un terrain
 * (matchs/terrain-places.tsx). Pour la Map (map/carte-map.tsx), qui en fait
 * une image du plan : `px` est sa largeur en pixels d'image, le double de
 * ses 44 px à l'écran.
 */
export function fantomeSvg(teinte: TeinteFantome, fond: "plan" | "satellite", px = 96): string {
  const t = TONS_FANTOME[teinte][fond];
  const trait = (op: number) => `stroke="${t.trait}" stroke-opacity="${f(op)}"`;
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 56" width="${px}" height="${f((px * 56) / 48)}">`);
  out.push(`<rect x="2" y="2" width="44" height="44" rx="10.5" fill="${t.fond}" ${trait(t.op)} stroke-width="1.4" stroke-dasharray="3.2 2.4"/>`);
  out.push(`<path d="M19.5 46.6 L24 52 L28.5 46.6" fill="none" ${trait(t.op)} stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/>`);
  // Le stade : le socle en pointillé, les piliers du fond, la pelouse et ses lignes, les piliers de devant.
  const [cx, cy, k] = [24, 26.5, 1.12];
  out.push(`<ellipse cx="${cx}" cy="${f(cy + 1.2 * k)}" rx="${f(17.5 * k)}" ry="${f(8.75 * k)}" fill="${t.trait}" fill-opacity="${f(t.op * 0.08)}" ${trait(t.op)} stroke-width="1" stroke-dasharray="2 1.6"/>`);
  const piliers = Array.from({ length: 20 }, (_, i) => {
    const a = ((i + 0.5) / 20) * 2 * Math.PI;
    return { x: cx + 15.5 * k * Math.cos(a), y: cy + 7.75 * k * Math.sin(a), devant: Math.sin(a) > 0 };
  });
  const pilier = (c: (typeof piliers)[number]) =>
    out.push(`<line x1="${f(c.x)}" y1="${f(c.y)}" x2="${f(c.x)}" y2="${f(c.y - 4.6 * k)}" ${trait(t.op * (c.devant ? 0.8 : 0.55))} stroke-width="1.2" stroke-linecap="round"/>`);
  piliers.filter((c) => !c.devant).forEach(pilier);
  const q = (a: number, b: number) => `${f(cx + a * 8.6 * k - b * 4.6 * k)},${f(cy - 0.5 * k + a * 4.3 * k + b * 2.3 * k)}`;
  out.push(`<polygon points="${q(-1, -1)} ${q(1, -1)} ${q(1, 1)} ${q(-1, 1)}" fill="${t.trait}" fill-opacity="${f(t.op * 0.16)}" ${trait(t.op)} stroke-width="1" stroke-linejoin="round"/>`);
  out.push(`<polyline points="${q(0, -1)} ${q(0, 1)}" fill="none" ${trait(t.op)} stroke-width=".85"/>`);
  out.push(`<ellipse cx="${cx}" cy="${f(cy - 0.5 * k)}" rx="${f(2.1 * k)}" ry="${f(1.05 * k)}" fill="none" ${trait(t.op)} stroke-width=".85"/>`);
  piliers.filter((c) => c.devant).forEach(pilier);
  out.push(`</svg>`);
  return out.join("");
}

const TUILE = 256;

/** Un point en pixels du monde de Mercator, au zoom `z` (tuiles de 256). */
function mercator(lat: number, lng: number, z: number): { x: number; y: number } {
  const n = TUILE * 2 ** z;
  const phi = (lat * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * n, y: ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n };
}

export interface MosaiqueSatellite {
  /** Ce qu'on montre, en pixels de tuiles depuis la première tuile : le viewBox d'un SVG. */
  boite: [number, number, number, number];
  /** Les tuiles à poser, à leur place dans ce repère. */
  tuiles: { x: number; y: number; url: string }[];
}

/**
 * La photo satellite centrée sur un point (Esri World Imagery, sans clé),
 * faite des tuiles de la vue satellite du plan : ~`demi` degrés de latitude
 * de part et d'autre, `rapport` = largeur / hauteur. C'est la « vue aérienne
 * du vrai terrain » de l'app iPhone. Le zoom est le premier qui donne au
 * moins 1,5 pixel de tuile par pixel affiché sur `hauteur` px : aussi net que
 * l'ancienne image calculée par Esri, en 4 à 9 tuiles.
 *
 * Avant le 22/10, c'était une seule image demandée au service « export »
 * d'Esri, qui la calculait à chaque fois (~2 s) et en interdisait le cache
 * (max-age=0) : le carrousel de la Map attendait ses photos à chaque
 * ouverture. Les tuiles sortent d'un CDN en ~150 ms et restent un jour dans
 * le cache du téléphone.
 */
export function mosaiqueSatellite(
  lat: number,
  lng: number,
  { demi, rapport, hauteur }: { demi: number; rapport: number; hauteur: number }
): MosaiqueSatellite {
  const haut = (z: number) => mercator(lat - demi, lng, z).y - mercator(lat + demi, lng, z).y;
  let z = 10;
  while (z < 18 && haut(z) < 1.5 * hauteur) z++;
  const c = mercator(lat, lng, z);
  const h = haut(z);
  const w = h * rapport;
  const [gauche, dessus] = [c.x - w / 2, c.y - h / 2];
  const [tx0, ty0] = [Math.floor(gauche / TUILE), Math.floor(dessus / TUILE)];
  const tuiles: MosaiqueSatellite["tuiles"] = [];
  for (let ty = ty0; ty <= Math.floor((dessus + h) / TUILE); ty++)
    for (let tx = tx0; tx <= Math.floor((gauche + w) / TUILE); tx++)
      tuiles.push({
        x: (tx - tx0) * TUILE,
        y: (ty - ty0) * TUILE,
        url: SATELLITE.replace("{z}", String(z)).replace("{y}", String(ty)).replace("{x}", String(tx)),
      });
  return { boite: [gauche - tx0 * TUILE, dessus - ty0 * TUILE, w, h], tuiles };
}

/** Les trois façons d'y aller : Plans (Apple), Google Maps, Waze. */
export function itineraires(lat: number, lng: number, nom: string) {
  return [
    { id: "plans", libelle: "Plans", url: `https://maps.apple.com/?daddr=${lat},${lng}&q=${encodeURIComponent(nom)}` },
    { id: "google", libelle: "Google Maps", url: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` },
    { id: "waze", libelle: "Waze", url: `https://waze.com/ul?ll=${lat},${lng}&navigate=yes` },
  ] as const;
}
