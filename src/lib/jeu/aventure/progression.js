// Ce que le joueur a gagné dans le mode histoire (22/12/2026) : pièces, XP, missions faites, objets, artefacts trouvés sur
// les vrais terrains. Gardé sur l'appareil (localStorage). Les règles sont pures (le banc les vérifie) ; seuls lire et
// ecrire touchent au navigateur.
//
//   les pièces viennent de la rue et des matchs, et se dépensent dans les boutiques ;
//   l'XP ne vient que du cinq contre cinq, et fait monter la note de la carte (76 au départ, comme sur le site) ;
//   un artefact trouvé sur un vrai terrain donne un point à une statistique de la carte : il faut s'y être déplacé ;
//   dans les maisons de la ville, on trouve des pièces, un artefact de temps en temps, et l'album (collection.js) ;
//   reliée au compte Bola (compte.js), la carte part de SA vraie carte : sa note, ses six stats, celles de l'app, à jour après
//     chaque vrai match. Ce qu'il a gagné en jouant s'y ajoute. Et chaque vrai match rapporte, une seule fois : plus qu'une
//     mission, parce qu'il a fallu y aller.
import { MOYENNE } from '../sim/caractere.js';

const CLE = 'bola27.histoire';
export const NEUF = { v: 1, pieces: 100, xp: 0, faites: {}, objets: ['crampons-nuit', 'maillot-noirs'], porte: { crampons: 'crampons-nuit', maillot: 'maillot-noirs' }, stats: {}, artefacts: {}, tournoi: null, ici: null, fouilles: { jour: null, l: {} }, tresors: {}, maison: {}, carte: null, reels: {} };
export const STATS = [['vit', 'VIT', 77], ['tir', 'TIR', 74], ['pas', 'PAS', 76], ['dri', 'DRI', 75], ['def', 'DEF', 71], ['phy', 'PHY', 73]];

const DEPART = 76, MAX = 99;
/** Les points d'XP qu'il faut pour atteindre une note en partant de 76 (76 : 0 ; puis 100, 220, 360…). */
export const xpPour = (note) => { const n = note - DEPART; return n <= 0 ? 0 : 90 * n + 10 * n * n; };
/** Les points de note gagnés en jouant. */
export function gagnes(p) { let n = 0; while (n < MAX - DEPART && p.xp >= xpPour(DEPART + n + 1)) n++; return n; }
export const noteDe = (p) => Math.min(MAX, (p.carte?.note ?? DEPART) + gagnes(p));
export function avancee(p) { const n = DEPART + gagnes(p), a = xpPour(n), b = xpPour(n + 1); return noteDe(p) >= MAX ? 1 : (p.xp - a) / (b - a); }
export const statsDe = (p) => STATS.map(([id, nom, base]) => ({ id, nom, v: Math.min(MAX, (p.carte?.stats[nom] ?? base) + gagnes(p) + (p.stats[id] ?? 0)), plus: p.stats[id] ?? 0 }));
/**
 * Ce que sa carte change quand il joue (sim/caractere.js), { VIT … PHY } : au départ il joue comme la carte moyenne de la ligue ; ses
 * vrais points forts comptent, ses points faibles ne le freinent pas (relier son compte n'est jamais un malus), et tout ce
 * qu'il gagne dans le jeu s'ajoute.
 */
export const statsEnJeu = (p) => Object.fromEntries(STATS.map(([id, nom]) => [nom, Math.min(MAX, Math.max(MOYENNE[nom], p.carte?.stats[nom] ?? 0) + gagnes(p) + (p.stats[id] ?? 0))]));

// ── les vrais matchs ──
/** Ce que rapporte un vrai match : { cle, date, buts, passes, resultat V/N/D, mvp, titre }. */
export function gainReel(m) {
  const buts = Math.min(10, m.buts), passes = Math.min(10, m.passes);
  return {
    xp: 200 + (m.resultat === 'V' ? 80 : m.resultat === 'N' ? 40 : 0) + 40 * buts + 30 * passes + (m.mvp ? 120 : 0) + (m.titre ? 60 : 0),
    pieces: 100 + (m.resultat === 'V' ? 40 : 0) + 20 * buts + 15 * passes + (m.mvp ? 60 : 0),
  };
}
/**
 * Ce que l'app dit de lui (compte.js, lireReponse), posé dans sa partie. Rend { p, premiere, neufs, xp, pieces } : les vrais matchs
 * qui viennent d'arriver, le plus récent d'abord, et ce qu'ils rapportent. Chaque match n'est payé qu'une fois, par compte
 * (reels : les clés déjà vues, sous le repère du compte). La première fois, seul le dernier compte : toute une saison
 * d'un coup ferait sauter la partie.
 */
export function relier(p, compte) {
  const { matchs, ...carte } = compte, vus = p.reels[carte.repere], neufs = vus ? matchs.filter((m) => !vus.includes(m.cle)) : matchs.slice(0, 1);
  const [xp, pieces] = neufs.map(gainReel).reduce((s, g) => [s[0] + g.xp, s[1] + g.pieces], [0, 0]);
  const reels = { ...p.reels, [carte.repere]: [...new Set([...matchs.map((m) => m.cle), ...(vus ?? [])])].slice(0, 120) };
  return { p: { ...p, xp: p.xp + xp, pieces: p.pieces + pieces, carte: { ...carte, matchs: matchs.slice(0, 12) }, reels }, premiere: !vus, neufs, xp, pieces };
}
/** Il se déconnecte : sa carte redevient celle du jeu, ce qu'il a gagné reste. */
export const delier = (p) => ({ ...p, carte: null });

/** Une mission finie : gagnée ou non, avec son style (1 à 3) pour la rue. Rend { p, gain }. */
export function finir(p, m, { gagne, style = 1 } = {}) {
  if (!gagne) return { p, gain: { pieces: 0, xp: 0, premiere: false } };
  const premiere = !p.faites[m.id], part = premiere ? 1 : 0.35;
  const gain = { pieces: Math.round((m.pieces ?? 0) * part * style), xp: m.type === 'match' ? Math.round((m.xp ?? 0) * part) : 0, premiere };
  return { p: { ...p, pieces: p.pieces + gain.pieces, xp: p.xp + gain.xp, faites: { ...p.faites, [m.id]: (p.faites[m.id] ?? 0) + 1 } }, gain };
}
export function acheter(p, objet) {
  if (p.objets.includes(objet.id)) return porter(p, objet);
  if (objet.album || p.pieces < objet.prix) return null; // (un objet d'album se gagne, il ne se vend pas)
  return porter({ ...p, pieces: p.pieces - objet.prix, objets: [...p.objets, objet.id] }, objet);
}
export const porter = (p, objet) => (p.objets.includes(objet.id) ? { ...p, porte: { ...p.porte, [objet.rayon]: objet.id } } : p);
/** Un artefact ramassé sur un vrai terrain : une fois par terrain, par artefact et par jour. */
export function ramasser(p, terrain, artefact, jour) {
  const cle = `${terrain}:${artefact.id}`; if (p.artefacts[cle] === jour) return null;
  return { ...p, pieces: p.pieces + (artefact.pieces ?? 0), stats: artefact.stat ? { ...p.stats, [artefact.stat]: Math.min(12, (p.stats[artefact.stat] ?? 0) + (artefact.n ?? 1)) } : p.stats, artefacts: { ...p.artefacts, [cle]: jour } };
}

export function lire() { try { const d = JSON.parse(localStorage.getItem(CLE) ?? 'null'); return d?.v === 1 ? { ...NEUF, ...d } : { ...NEUF }; } catch { return { ...NEUF }; } }
export function ecrire(p) { try { localStorage.setItem(CLE, JSON.stringify(p)); } catch { /* navigation privée : la partie reste en mémoire */ } return p; }
