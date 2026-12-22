// Ce que le joueur a gagné dans le mode histoire (22/12/2026) : pièces, XP, missions faites, objets, artefacts trouvés sur
// les vrais terrains. Gardé sur l'appareil (localStorage) : le jeu seul n'a ni compte ni serveur. Les règles sont pures
// (le banc les vérifie) ; seuls lire et ecrire touchent au navigateur.
//
//   les pièces viennent de la rue et des matchs, et se dépensent dans les boutiques ;
//   l'XP ne vient que du cinq contre cinq, et fait monter la note de la carte (76 au départ, comme sur le site) ;
//   un artefact trouvé sur un vrai terrain donne un point à une statistique de la carte : il faut s'y être déplacé ;
//   dans les maisons de la ville, on trouve des pièces, un artefact de temps en temps, et l'album (collection.js).

const CLE = 'bola27.histoire';
export const NEUF = { v: 1, pieces: 100, xp: 0, faites: {}, objets: ['crampons-nuit', 'maillot-noirs'], porte: { crampons: 'crampons-nuit', maillot: 'maillot-noirs' }, stats: {}, artefacts: {}, tournoi: null, ici: null, fouilles: { jour: null, l: {} }, tresors: {}, maison: {} };
export const STATS = [['vit', 'VIT', 77], ['tir', 'TIR', 74], ['pas', 'PAS', 76], ['dri', 'DRI', 75], ['def', 'DEF', 71], ['phy', 'PHY', 73]];

/** Les points d'XP qu'il faut pour atteindre une note (76 : 0 ; puis 100, 220, 360…). */
export const xpPour = (note) => { const n = note - 76; return n <= 0 ? 0 : 90 * n + 10 * n * n; };
export function noteDe(p) { let n = 76; while (n < 99 && p.xp >= xpPour(n + 1)) n++; return n; }
export function avancee(p) { const n = noteDe(p), a = xpPour(n), b = xpPour(n + 1); return n >= 99 ? 1 : (p.xp - a) / (b - a); }
export const statsDe = (p) => STATS.map(([id, nom, base]) => ({ id, nom, v: Math.min(99, base + (noteDe(p) - 76) + (p.stats[id] ?? 0)), plus: p.stats[id] ?? 0 }));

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
