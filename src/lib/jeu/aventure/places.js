// Où l'on joue, au mètre près (22/12/2026) : à partir du point donné par missions.js, la vraie place dans la rue. Pur.
//   dans la rue (jongles, duel)  un rond dégagé, sans mur ni toit, le plus près possible du point ; dans une ville dont on
//                                connaît les bordures, hors de la chaussée : une place, un parvis, une pelouse ;
//   un terrain                   le terrain de sport de la carte, à son entrée ; s'il n'y en a pas à cet endroit (la finale
//                                de Péronne, la plage de Copacabana), on y pose un city de 32 × 20 m, le long de la rue ;
//   une boutique, une salle      la première façade qui donne sur la rue la plus proche : la porte est posée dessus.
import { rectangle, rueProche, dansVille, SURFACE, CLOTURE, OBJET } from './geo.js';
import { MISSIONS } from './missions.js';

const RAYON = { jongles: 4.6, duel: 10.5 };
/** Le rond dégagé de rayon r le plus près de (x, z) ; bord(x, z) : à combien l'on est de la bordure (positif sur la chaussée), et plein : ce qui est planté là, si on le sait. */
function degage(solide, x, z, r, max = 90, bord = null, plein = []) {
  const pris = (a, b) => solide.hauteur(a, b) > 0 || (bord && bord(a, b) > -0.3), n = bord ? 32 : 16, bon = (a, b) => { for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2; for (const q of bord ? [r, r * 0.8, r * 0.55, r * 0.3] : [r, r * 0.55]) if (pris(a + Math.cos(t) * q, b + Math.sin(t) * q)) return false; } return !pris(a, b) && !plein.some(([i, j]) => (i - a) ** 2 + (j - b) ** 2 < (r + 0.4) ** 2); };
  if (bon(x, z)) return { x, z }; if (bord) { for (let d = 2; d < 60; d += 1.5) for (let k = 0; k < d * 3; k++) { const t = (k / (d * 3)) * Math.PI * 2, a = x + Math.cos(t) * d, b = z + Math.sin(t) * d; if (bon(a, b)) return { x: a, z: b }; } return degage(solide, x, z, r, max); }
  for (let d = 2; d < max; d += 2) for (let k = 0; k < d * 3; k++) { const t = (k / (d * 3)) * Math.PI * 2, a = x + Math.cos(t) * d, b = z + Math.sin(t) * d; if (bon(a, b)) return { x: a, z: b }; }
  return { x, z };
}
/** Dans une ville relevée, ce qui est planté à moins de 80 m de (x, z) : les troncs, les murs, les grilles, les abribus, les mâts. */
function plante({ releve, arbres, clotures, objets }, x, z) {
  const l = [], pres = (a, b) => (a - x) ** 2 + (b - z) ** 2 < 6400; if (!releve) return l; for (const a of arbres) if (pres(a.x, a.z)) l.push([a.x, a.z]); for (const o of objets) if ([OBJET.ABRI, OBJET.POTEAU, OBJET.CATENAIRE, OBJET.MAT, OBJET.LAMPADAIRE].includes(o.t) && pres(o.x, o.z)) l.push([o.x, o.z]);
  for (const c of clotures) if (c.t !== CLOTURE.PORTAIL) for (let k = 2; k < c.p.length; k += 2) { const dx = c.p[k] - c.p[k - 2], dz = c.p[k + 1] - c.p[k - 1], n = Math.ceil(Math.hypot(dx, dz)); for (let i = 0; i <= n; i++) { const a = c.p[k - 2] + (dx * i) / n, b = c.p[k - 1] + (dz * i) / n; if (pres(a, b)) l.push([a, b]); } } return l;
}
/** La façade la plus proche de (x, z) qui donne sur une rue : le milieu de la porte et la normale vers la rue. */
function facade(routes, solide, x, z) {
  let best = null;
  for (const r of routes) for (let k = 2; r.l >= 4 && k < r.p.length; k += 2) {
    const ax = r.p[k - 2], az = r.p[k - 1], dx = r.p[k] - ax, dz = r.p[k + 1] - az, l = Math.hypot(dx, dz); if (l < 6) continue; const ux = dx / l, uz = dz / l;
    if (Math.abs(ax - x) > 160 || Math.abs(az - z) > 160) continue;
    for (let d = 3; d < l - 3; d += 2.5) for (const c of [-1, 1]) {
      const px = ax + ux * d, pz = az + uz * d, nx = -uz * c, nz = ux * c; let t = r.l / 2; while (t < 16 && !solide.hauteur(px + nx * t, pz + nz * t)) t += 0.25; if (t >= 16) continue;
      // un mur droit, parallèle à la rue, sur six mètres
      const mur = (e) => { let q = t - 1.2; while (q < t + 1.5 && !solide.hauteur(px + ux * e + nx * q, pz + uz * e + nz * q)) q += 0.1; return q; }, a = mur(-3), b = mur(3), h = solide.hauteur(px + nx * (t + 1), pz + nz * (t + 1));
      if (Math.abs(a - b) > 0.35 || h < 4.2) continue; const q = Math.min(a, b), X = px + nx * q, Z = pz + nz * q, s = Math.hypot(X - x, Z - z);
      if (!best || s < best.s) best = { s, x: X, z: Z, nx: -nx, nz: -nz };
    }
  }
  return best && caler(solide, best);
}
/** Cale une porte sur son mur, au demi-centimètre : parallèle à lui, et juste devant ce qui dépasse le plus sur sa largeur. */
function caler(solide, f) {
  const tx = f.nz, tz = -f.nx, mur = (e) => { const plein = (q) => solide.hauteur(f.x + tx * e - f.nx * q, f.z + tz * e - f.nz * q) > 0; let a = -0.6, b = a; while (b < 1 && !plein(b)) b += 0.05; a = b - 0.05; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (plein(m)) b = m; else a = m; } return -b; };
  const l = [-3, -2, -1, 0, 1, 2, 3].map((e) => [e, mur(e)]), [[e0, d0], [e1, d1]] = [l[0], l[6]], p = (d1 - d0) / (e1 - e0), k = Math.hypot(1, p), saillie = Math.max(...l.map(([e, d]) => (d - d0 - p * (e - e0)) / k)), nx = (f.nx - p * tx) / k, nz = (f.nz - p * tz) / k, m = d0 - p * e0, d = saillie + 0.05;
  return { ...f, x: f.x + f.nx * m + nx * d, z: f.z + f.nz * m + nz * d, nx, nz };
}
/** Le terrain d'une grosse mission, autour de (x, z) : { t (son rectangle), s (sa surface sur la carte, null : posé ici) }. */
export function terrainDe({ x, z }, { donnees, solide }) {
  let best = null, d0 = 70;
  for (const s of donnees.surfaces) if (s.genre === SURFACE.PETIT_TERRAIN || s.genre === SURFACE.GRAND_TERRAIN) { const t = rectangle(s.p); if (!t || solide.hauteur(t.x, t.z)) continue; const d = Math.hypot(t.x - x, t.z - z) + (s.genre === SURFACE.PETIT_TERRAIN ? 0 : 25); if (d < d0) { d0 = d; best = { t, s }; } }
  if (best) return best;
  const q = degage(solide, x, z, 20), v = rueProche(donnees.routes, q.x, q.z, 3); return { t: { x: q.x, z: q.z, ux: v?.ux ?? 1, uz: v?.uz ?? 0, a: 16, b: 10 }, s: null };
}
/** Les places des missions d'une ville : { id: { x, z, cap, r, porte? } } ; (x, z) : là où l'on se tient pour jouer. */
export function placer(ville, { donnees, solide, bord = null }) {
  const places = {};
  for (const m of MISSIONS.filter((q) => q.ville === ville)) {
    const p = dansVille(ville, m.lat, m.lon), r = RAYON[m.type];
    if (r) { const q = degage(solide, p.x, p.z, r, 90, bord, bord ? plante(donnees, p.x, p.z) : []), v = rueProche(donnees.routes, q.x, q.z, 3); places[m.id] = { ...q, r: m.type === 'duel' ? 11.6 : r, ux: v?.ux ?? 1, uz: v?.uz ?? 0, ...(m.type === 'duel' && { fond: FOND }) }; if (bord && m.type === 'duel') recul(places[m.id], solide); continue; }
    if (m.type === 'boutique' || m.salle) {
      const f = facade(donnees.routes, solide, p.x, p.z);
      if (f) { places[m.id] = { x: f.x + f.nx * 1.5, z: f.z + f.nz * 1.5, r: 5, porte: f, ux: f.nz, uz: -f.nx }; continue; }
    }
    const { t, s } = terrainDe(p, { donnees, solide }), C = (a, b) => [t.x + t.ux * a - t.uz * b, t.z + t.uz * a + t.ux * b];
    if (!s) donnees.surfaces.push({ genre: SURFACE.PETIT_TERRAIN, sable: m.id === 'rio-rua', p: Float32Array.from([C(-t.a, -t.b), C(t.a, -t.b), C(t.a, t.b), C(-t.a, t.b)].flat()) });
    // l'entrée : au bord, du côté où l'on arrive le mieux ; à défaut, au milieu
    const bords = [[0, t.b + 1.6], [0, -t.b - 1.6], [t.a + 1.6, 0], [-t.a - 1.6, 0], [0, 0]].map(([a, b]) => C(a, b)), l = bords.find(([a, b]) => !solide.hauteur(a, b) && !solide.glisser({ x: a, z: b }, 1.2)) ?? bords[4];
    places[m.id] = { x: l[0], z: l[1], r: s ? 4 : 21, ux: t.ux, uz: t.uz, terrain: t };
  }
  return places;
}
/** Au un contre un, la caméra recule derrière le but du joueur (duel-vue.js) : jusqu'à tant de mètres du milieu de la cage. */
const FOND = 18;
/** Hors de la rue, une cage se tourne comme elle peut : dans le sens où la caméra a de quoi reculer. */
function recul(p, solide) { let mieux = -1; const { ux, uz } = p; for (const [a, b] of [[ux, uz], [-ux, -uz], [-uz, ux], [uz, -ux]]) { const l = Math.min(...[-2, 0, 2].map((e) => solide.libre(p.x - b * e, p.z + a * e, p.x - b * e - a * FOND, p.z + a * e - b * FOND, 3))); if (l > mieux + 0.02) { mieux = l; p.ux = a; p.uz = b; } } }
/** Un tronc ou un mât en (x, z), large de e, passerait-il devant l'œil d'un un contre un ? places : les places à dégager. */
export const cacheLeJeu = (places) => { const l = places.filter((p) => p.fond); return (x, z, e = 0) => l.some((p) => { const a = (p.x - x) * p.ux + (p.z - z) * p.uz; return a > 8 && a < p.fond + e && Math.abs((x - p.x) * p.uz - (z - p.z) * p.ux) < 4.2 + e; }); };
/** Là où l'on se pose : dans la rue, à une vingtaine de mètres de la place, en la regardant. */
export function atterrir(place, { donnees, solide }) {
  for (const d of [20, 16, 24, 12, 30]) for (const c of [1, -1]) { const x = place.x + (place.porte ? place.porte.nx * 6 : 0) + place.ux * d * c, z = place.z + (place.porte ? place.porte.nz * 6 : 0) + place.uz * d * c; if (!solide.hauteur(x, z) && solide.libre(x, z, place.x, place.z, 1.5) > 0.9) return { x, z }; }
  const v = rueProche(donnees.routes, place.x, place.z, 3); return v ? { x: v.x, z: v.z } : { x: place.x + 6, z: place.z };
}
