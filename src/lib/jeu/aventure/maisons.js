// Les maisons où l'on entre (22/12/2026, Ilyes) : lesquelles, et ce qu'il y a derrière la porte. Pur : ni three, ni DOM.
//
// Pas de liste écrite à la main : on part des portes que facades.js a posées sur les vraies maisons de la carte, et l'on
// garde celles qu'un joueur va croiser, entre là où il se pose et là où il va. Le tirage est toujours le même : une maison
// garde son intérieur et ses couleurs d'une visite à l'autre.
import { atterrir } from './places.js';
import { tresorDe } from './collection.js';
import { PORTE } from './pieces/plans.js';

/** Combien de maisons s'ouvrent dans chaque ville, et leurs plans (pieces/plans.js). */
export const OUVERTES = { roubaix: 18, marcq: 5, peronne: 5, rio: 8, tokyo: 8 };
export const INTERIEURS = { nord: ['sejour', 'garage', 'cuisine'], rio: ['sala'], tokyo: ['washitsu', 'studio'] };
/**
 * Les couleurs d'une maison à l'autre, par zone (l'option z d'un lot, pieces/atelier.js) ; null : celle du plan. La lumière
 * est cuite avec les couleurs du plan : les autres restent donc du même ton, clair pour clair, foncé pour foncé.
 */
export const COULEURS = {
  sejour: [{ porte: '#23402f' }, { porte: '#7a2a24', mur: '#d9cfc4', bas: '#6b4a42', fond: '#f3dcc0' }, { porte: '#24405e', mur: '#d3d6d0', bas: '#43596e', fond: '#d6e2f0' }, { porte: '#c99a2e', mur: '#e2d6b8', bas: '#6a6440', fond: '#f6e6b4' }],
  cuisine: [{ porte: '#24405e' }, { porte: '#7a2a24', mur: '#dfc9bd' }, { porte: '#2f5a4a', mur: '#cbd8c4' }],
  garage: [{ porte: '#3a3f45' }, { porte: '#2f5a4a', mur: '#a9927c', bas: '#d9d4c8' }, { porte: '#8f3a26', mur: '#b7b0a6', bas: '#d2cabb' }],
  sala: [{ porte: '#e0a72e' }, { porte: '#c8452e', mur: '#e3a24a' }, { porte: '#2c6e8f', mur: '#dc8d80' }, { porte: '#3f8a4f', mur: '#86aed0' }],
  washitsu: [{ porte: '#4a3222' }, { porte: '#2f2a26', mur: '#b9bda0' }],
  studio: [{ porte: '#2c3440' }, { porte: '#7a2f45', mur: '#a58aa8', fond: '#57355a' }, { porte: '#1f5a5a', mur: '#7fa3a6', fond: '#2c4a55' }],
};
const BUREAUX = 4, VERRE = 7; // (facades.js, STYLE)
const { hypot, min, max, sin } = Math, tirage = (a, k) => { const v = sin(a * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };

/**
 * Y a-t-il la place d'une porte ouverte ici ? Un mur droit d'un mètre de chaque côté, la rue libre devant, et derrière, de quoi
 * loger la pièce (sinon, on entrerait dans un salon plus grand que sa maison). Rend 0 (non), 1 ou −1 (le côté où elle tient :
 * m, seuils.js), 2 (les deux).
 */
export function convient(p, solide) {
  const { x, z, nx, nz } = p, bati = (a, d) => solide.hauteur(x + a * nz - nx * d, z - a * nx - nz * d) >= 3.1; if (!bati(0, 0.5)) return 0;
  for (const t of [-1.05, 0, 1.05]) { if (!bati(t, 0.3)) return 0; for (const d of [0.3, 1.2, 2.4, 3.6]) if (solide.hauteur(x + t * nz + nx * d, z - t * nx + nz * d)) return 0; }
  const loge = (m) => [-1.4, 0.2, 1.6, 2.9].every((a) => [0.8, 2.6, 4.4].every((d) => bati(a * m, d))), a = loge(1), b = loge(-1); return a && b ? 2 : a ? 1 : b ? -1 : 0;
}
/** La distance de p au segment a → b. */
const ecart = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = max(0, min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)); return hypot(p.x - a.x - dx * t, p.z - a.z - dz * t); };

/**
 * Les maisons ouvertes d'une ville. portes : celles des façades ({ x, z, nx, nz }) ; vitrines : à défaut (à Rio, à Tokyo, les
 * maisons sont rares), un rez-de-chaussée de boutique, qui n'en est alors plus une (prise) ; places : celles des missions
 * (places.js). Rend des lieux (seuils.js) : { id, genre, x, z, nx, nz, m, plan, couleurs, mur (l'entrée de portes ou vitrines),
 * tresor (collection.js) }.
 */
export function ouvrir(ville, monde, { portes, vitrines = [], places, donnees, solide }) {
  const n = OUVERTES[ville] ?? 0, L = [], bonnes = new Map(), va = (p) => { let v = bonnes.get(p); if (v === undefined) bonnes.set(p, (v = convient(p, solide))); return v; };
  const libre = (p, e) => L.every((q) => hypot(q.x - p.x, q.z - p.z) > e) && Object.values(places).every((q) => !q.porte || hypot(q.porte.x - p.x, q.porte.z - p.z) > 9), trajets = Object.values(places).map((q) => ({ a: atterrir(q, { donnees, solide }), b: q }));
  const prendre = (p) => { const k = L.length, g = tirage(p.x + p.z * 0.37, 3), plans = INTERIEURS[monde], proche = L.reduce((a, q) => { const d = hypot(q.x - p.x, q.z - p.z); return d < a.d ? { d, q } : a; }, { d: Infinity, q: null }).q; let plan = plans[k % plans.length]; if (plans.length > 1 && proche?.plan === plan) plan = plans[(k + 1) % plans.length]; const l = COULEURS[plan], c = L.filter((q) => q.plan === plan).length; L.push({ id: `${ville}-${Math.round(p.x)}_${Math.round(p.z)}`, genre: 'maison', x: p.x, z: p.z, nx: p.nx, nz: p.nz, m: va(p) === 2 ? (g < 0.5 ? 1 : -1) : va(p), plan, couleurs: l[c % l.length], porte: PORTE, mur: p, tresor: tresorDe(ville, monde, k) }); };
  // (une vitrine compte pour plus loin qu'elle n'est ; une tour ou un mur de verre, pour bien plus loin : on y attend moins un salon)
  const gout = (p) => 12 + (p.style === VERRE ? 400 : p.style === BUREAUX ? 40 : 0) + max(0, (p.h ?? 0) - 12) * 3;
  /** La bonne porte la plus près du trajet t, à moins de loin, et à plus de e de celles qu'on a déjà. */
  const chercher = (t, loin, e) => { let m = null, s = loin; for (const l of [portes, vitrines]) for (const p of l) { const d = ecart(p, t.a, t.b) + (l === vitrines ? gout(p) : 0); if (d < s && libre(p, e) && va(p)) { s = d; m = p; } } if (m) { prendre(m); if (vitrines.includes(m)) m.prise = true; } };
  // une par mission d'abord, la plus près de son chemin ; puis d'autres, de plus en plus loin autour, jamais deux côte à côte
  for (const [loin, e] of [[260, 26], [16, 26], [30, 30], [60, 36], [140, 44], [260, 50]]) for (const t of trajets) { if (L.length >= n) return L; chercher(t, loin, e); }
  return L;
}
