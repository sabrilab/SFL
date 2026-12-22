// Les artefacts des vrais terrains (22/12/2026, Ilyes et Sabri : « la personne qui, dans la réalité, va sur le terrain […]
// ouvre sa caméra avec le jeu […] et elle peut trouver des artefacts sur le terrain […] il faut un déplacement physique »).
// Pur : quels artefacts, où, quand ; le banc le vérifie. La caméra et la 3D sont dans chasse.js.
//
// Chaque terrain de l'application (public/terrains/c) cache trois artefacts par jour, les mêmes pour tout le monde, posés
// autour de son centre. Il faut être à moins de PORTEE mètres du terrain pour ouvrir la caméra, et marcher jusqu'à
// PRISE mètres d'un artefact pour le prendre. Rien n'est envoyé : la position reste sur l'appareil.
//
// Les deux terrains de la ligue ne sont pas dans les fichiers de l'app : ils sont ici. Le jour de la finale, à Péronne,
// chaque artefact compte triple, comme les points.
import { distanceGps } from './geo.js';

export const PORTEE = 130, PRISE = 9;
export const ARTEFACTS = [
  { id: 'crampon', nom: 'Le crampon', stat: 'vit', mot: '+1 VIT', pieces: 30 }, { id: 'ballon', nom: 'Le ballon', stat: 'tir', mot: '+1 TIR', pieces: 30 }, { id: 'sifflet', nom: 'Le sifflet', stat: 'pas', mot: '+1 PAS', pieces: 30 },
  { id: 'maillot', nom: 'Le maillot', stat: 'dri', mot: '+1 DRI', pieces: 30 }, { id: 'brassard', nom: 'Le brassard', stat: 'def', mot: '+1 DEF', pieces: 30 }, { id: 'coupe', nom: 'La coupe', stat: 'phy', mot: '+1 PHY', pieces: 30 },
];
/** L'hippodrome (le premier city, OSM way 1391976630) et la finale (le repère donné par la ligue le 21/12). */
export const TERRAINS_LIGUE = [
  { id: 'ligue-hippodrome', nom: 'L’hippodrome', commune: 'Marcq-en-Barœul', lat: 50.6651, lng: 3.0946 },
  { id: 'ligue-peronne', nom: 'Rue du Marais', commune: 'Péronne-en-Mélantois', lat: 50.561726, lng: 3.173175, triple: '2026-12-27' },
];
export const jourDe = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const graine = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** Les trois artefacts d'un terrain ce jour-là : { …, est, nord } en mètres depuis le centre du terrain ; n : ce que la stat gagne. */
export function artefactsDe(terrain, jour) {
  let s = graine(`${terrain.id}|${jour}`); const r = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; return s / 4294967296; };
  const l = [...ARTEFACTS], a0 = r() * Math.PI * 2, n = terrain.triple === jour ? 3 : 1;
  const compte = (a) => (n === 1 ? a : { ...a, n, mot: a.mot.replace('+1', `+${n}`), pieces: a.pieces * n });
  return [0, 1, 2].map((k) => { const a = compte(l.splice(Math.floor(r() * l.length), 1)[0]), t = a0 + (k / 3) * Math.PI * 2 + (r() - 0.5) * 0.9, d = 12 + r() * 14; return { ...a, est: Math.sin(t) * d, nord: Math.cos(t) * d }; });
}
/** Où est un artefact vu de moi : { d (m), cap (radians depuis le nord, vers l'est) }. */
export function vuDepuis(moi, terrain, a) {
  const nord = (terrain.lat - moi.lat) * 111240 + a.nord, est = (terrain.lng - moi.lon) * 111240 * Math.cos((moi.lat * Math.PI) / 180) + a.est;
  return { d: Math.hypot(nord, est), cap: Math.atan2(est, nord), est, nord };
}
/** Les cases d'un degré à lire autour de moi (la mienne, et la voisine quand je suis près du bord). */
export function casesAutour(lat, lon, marge = 0.12) {
  const l = new Set(); for (const a of [lat - marge, lat, lat + marge]) for (const b of [lon - marge, lon, lon + marge]) l.add(`${Math.floor(a)}_${Math.floor(b)}`); return [...l];
}
/** Les terrains les plus proches, du plus près au plus loin : { …terrain, d }. */
export const proches = (terrains, moi, n = 6) => terrains.map((t) => ({ ...t, d: distanceGps(moi, { lat: t.lat, lon: t.lng }) })).sort((a, b) => a.d - b.d).slice(0, n);
