// Le corps du spectateur (23/12/2026), appelé par faire.mjs.
// Autour du city de Marcq, les spectateurs portaient encore le modèle d'avant : 26 000 triangles chacun, dessinés un par un, la moitié de
// tout ce que le téléphone avait à dessiner. Celui-ci est taillé dans nos propres pièces (joueur.bin et tete.bin, tools/bola27/modele/ et
// blender/) : le même corps, la même tête, à la taille où on les voit, et habillé pour l'hiver sans rien poser dessus :
//   · le maillot perd ses manches courtes et les plis de son ourlet : deux tubes descendent de l'épaule au poignet, le bas est droit ;
//   · son encolure se ferme et monte sur le cou, comme une veste de survêtement ;
//   · le short s'arrête en haut des cuisses, et deux tubes descendent jusqu'aux chaussures (CUISSE) : un pantalon droit ;
//   · les crampons deviennent des baskets : plus de crampons, une semelle à plat ;
//   · la tête garde son dessin ; l'œil est refait en vingt-cinq points, l'iris reste net ; les cheveux et les barbes sont des pièces à part,
//     chacun la sienne (src/lib/jeu/rendu/foule.js).
// La réduction garde des points d'origine (erreur quadrique, comme modele/alleger.mjs) : la normale, l'ombre et les os restent les leurs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..'), D = path.join(RAC, 'public/jeu/chars/sculpte/');
/** Les zones, dans l'ordre des couleurs de rendu/foule.js ; propre : la couleur du point, telle quelle (les yeux). */
const ZONE = { peau: 0, haut: 1, bas: 2, chaussure: 3, semelle: 4, poil: 5, propre: 6 };
const pas = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// (29/12) l'octet d'ombre du crampon porte son morceau (64 × morceau + reste, modele/reel/crampon.py) : la tige est au ciel, la semelle aussi hors de ses creux
const ombreCrampon = (v) => { const m = v >> 6, r = (v & 63) / 63; return m === 0 ? 1 : m === 1 ? (r < 0.39 ? 1 : r) : r; };
function lire(f, part) {
  const b = fs.readFileSync(f), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), l = new Uint32Array(buf, 0, 1)[0], E = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, l))), G = {}; let o = 4 + l;
  const bloc = (T, k) => { const a = new T(buf, o, k); o += Math.ceil((k * T.BYTES_PER_ELEMENT) / 4) * 4; return a; };
  for (const [nom, { n, t, a, b: e }] of Object.entries(E)) {
    const P = Array.from(bloc(Uint16Array, n * 3), (q, i) => a[i % 3] + (q / 65535) * e[i % 3]), N = Array.from(bloc(Int8Array, n * 3), (v) => v / 127), c = bloc(Uint8Array, n * (part ? 4 : 1)), si = Array.from(bloc(Uint8Array, n * 4)), sw = Array.from(bloc(Uint8Array, n * 4), (v) => v / 255), X = Array.from(bloc(Uint16Array, t * 3));
    // (T : la part de la couleur de base, au carré comme dans joueur-sculpte.js, et l'ombre)
    const T = []; for (let i = 0; i < n; i++) T.push(...(part ? [0, 1, 2].map((k) => (c[i * 4 + k] / 255) ** 2) : [0.625, 0.625, 0.625]), part ? c[i * 4 + 3] / 255 : nom === 'crampons' ? ombreCrampon(c[i]) : c[i] / 255);
    G[nom] = { n, P, N, T, si, sw, X };
  }
  return G;
}
/** Ne fait qu'un des points posés au même endroit (une couture les dédouble : la réduction viderait chaque morceau). */
function souder(g) {
  const ou = new Map(), de = []; const N = g.N.slice();
  for (let i = 0; i < g.n; i++) { const cle = [0, 1, 2].map((k) => Math.round(g.P[i * 3 + k] * 4000)).join(); if (ou.has(cle)) { const j = ou.get(cle); de.push(j); for (let k = 0; k < 3; k++) N[j * 3 + k] += g.N[i * 3 + k]; } else { ou.set(cle, i); de.push(i); } }
  for (let i = 0; i < g.n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] /= l; }
  return ranger({ ...g, N, X: g.X.map((i) => de[i]) });
}
// (24/12) Les coupes des joueurs sont faites de mèches séparées, qu'on ne peut pas réduire à 200 points sans les perdre : la foule garde ces
// sept-là en masses pleines (coupes-pleines.bin, les mêmes coupes avant les mèches). Une coupe qui se vide à la réduction arrête tout (plus bas).
const J = lire(D + 'joueur.bin', false), H = { ...lire(D + 'tete.bin', true), ...lire(new URL('./coupes-pleines.bin', import.meta.url), true) }; for (const G of [J, H]) for (const k of Object.keys(G)) G[k] = souder(G[k]);

/** Garde ce qui est du bon côté (f(x, y, z) ≥ 0) ; les triangles à cheval sont coupés net. */
function couper(g, f) {
  const v = Array.from({ length: g.n }, (_, i) => f(g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2])), R = { n: 0, P: [], N: [], T: [], si: [], sw: [], X: [] }, neuf = new Map(), milieux = new Map();
  const point = (i) => { if (!neuf.has(i)) { neuf.set(i, R.n++); for (const [k, m] of [['P', 3], ['N', 3], ['T', 4], ['si', 4], ['sw', 4]]) R[k].push(...g[k].slice(i * m, i * m + m)); } return neuf.get(i); };
  const milieu = (i, j) => {
    const cle = i < j ? i * g.n + j : j * g.n + i; if (milieux.has(cle)) return milieux.get(cle); const u = v[i] / (v[i] - v[j]), q = u < 0.5 ? i : j;
    for (const [k, m] of [['P', 3], ['N', 3], ['T', 4]]) for (let c = 0; c < m; c++) R[k].push(g[k][i * m + c] * (1 - u) + g[k][j * m + c] * u);
    R.si.push(...g.si.slice(q * 4, q * 4 + 4)); R.sw.push(...g.sw.slice(q * 4, q * 4 + 4)); milieux.set(cle, R.n); return R.n++;
  };
  for (let t = 0; t < g.X.length; t += 3) {
    const F = [g.X[t], g.X[t + 1], g.X[t + 2]], poly = [];
    for (let e = 0; e < 3; e++) { const i = F[e], j = F[(e + 1) % 3]; if (v[i] >= 0) poly.push(point(i)); if ((v[i] >= 0) !== (v[j] >= 0)) poly.push(milieu(i, j)); }
    for (let k = 2; k < poly.length; k++) R.X.push(poly[0], poly[k - 1], poly[k]);
  }
  return R;
}
/** Bouge chaque point : f(p, n, i) rend sa nouvelle place. */
function bouger(g, f) { const P = g.P.slice(); for (let i = 0; i < g.n; i++) { const q = f(g.P.slice(i * 3, i * 3 + 3), g.N.slice(i * 3, i * 3 + 3), i); for (let c = 0; c < 3; c++) P[i * 3 + c] = q[c]; } return { ...g, P }; }

/** Un tas binaire d'arêtes [coût, de, vers, version de, version vers]. */
class Tas {
  a = [];
  mettre(e) { const a = this.a; let i = a.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= e[0]) break; a[i] = a[p]; i = p; } a[i] = e; }
  prendre() { const a = this.a, r = a[0], e = a.pop(); if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= e[0]) break; a[i] = a[c]; i = c; } a[i] = e; } return r; }
}
/** Réduit à `cible` points : une arête se replie sur l'un de ses deux bouts. compte(x, y, z) : ce que vaut l'endroit (1 ; plus : gardé plus fin). */
function reduire(g, cible, compte = () => 1, bord = 6) {
  const { n, P, N, T: C, X } = g, Q = new Float64Array(n * 10), T = Array.from({ length: n }, () => new Set()), F = [], mort = new Uint8Array(n), version = new Uint32Array(n), W = Float64Array.from({ length: n }, (_, i) => compte(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
  const plan = (i, a, b, c, d, k) => { const q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (let j = 0; j < 10; j++) Q[i * 10 + j] += q[j] * k; };
  const normale = (a, b, c) => { const u = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), v = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  const bords = new Map(), libre = new Uint8Array(n);
  for (let t = 0; t < X.length; t += 3) {
    const f = [X[t], X[t + 1], X[t + 2]]; if (f[0] === f[1] || f[1] === f[2] || f[0] === f[2]) continue;
    const m = normale(...f), s = Math.hypot(...m); if (s < 1e-14) continue; const k = F.push(f) - 1, [a, b, c] = m.map((v) => v / s), d = -(a * P[f[0] * 3] + b * P[f[0] * 3 + 1] + c * P[f[0] * 3 + 2]);
    for (const i of f) { T[i].add(k); plan(i, a, b, c, d, s * W[i]); }
    for (let e = 0; e < 3; e++) { const i = f[e], j = f[(e + 1) % 3], q = i < j ? i * n + j : j * n + i; bords.set(q, bords.has(q) ? null : [i, j, a, b, c]); }
  }
  // un bord libre (ourlet, encolure, poignet) ne recule pas : un plan dressé le long de l'arête
  for (const v of bords.values()) if (v) {
    const [i, j, a, b, c] = v, e = [0, 1, 2].map((k) => P[j * 3 + k] - P[i * 3 + k]); let q = [e[1] * c - e[2] * b, e[2] * a - e[0] * c, e[0] * b - e[1] * a]; const s = Math.hypot(...q) || 1; q = q.map((x) => x / s);
    const d = -(q[0] * P[i * 3] + q[1] * P[i * 3 + 1] + q[2] * P[i * 3 + 2]), k = bord * (e[0] ** 2 + e[1] ** 2 + e[2] ** 2); plan(i, ...q, d, k); plan(j, ...q, d, k); libre[i] = libre[j] = 1;
  }
  const cout = (i, j) => {
    const q = (k) => Q[i * 10 + k] + Q[j * 10 + k], x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2], e = q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9);
    const dn = 1 - (N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2]), d2 = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2 + (P[i * 3 + 2] - z) ** 2, dc = Math.abs(C[i * 4] - C[j * 4]) + Math.abs(C[i * 4 + 1] - C[j * 4 + 1]);
    return Math.max(e, 0) + W[i] * (1e-3 * d2 * d2 + (2e-3 * dn + 4e-3 * dc) * d2) + (libre[i] && !libre[j] ? 1 : 0);
  };
  const tas = new Tas(), voisins = (i) => { const v = new Set(); for (const k of T[i]) for (const j of F[k]) if (j !== i) v.add(j); return v; };
  const pousser = (i, j) => { const a = cout(i, j), b = cout(j, i); tas.mettre(a <= b ? [a, i, j, version[i], version[j]] : [b, j, i, version[j], version[i]]); };
  let reste = 0; for (let i = 0; i < n; i++) { if (!T[i].size) { mort[i] = 1; continue; } reste++; for (const j of voisins(i)) if (i < j) pousser(i, j); }
  while (reste > cible && tas.a.length) {
    const [, i, j, vi, vj] = tas.prendre(); if (mort[i] || mort[j] || version[i] !== vi || version[j] !== vj) continue;
    const A = voisins(i), B = voisins(j); let communs = 0; for (const v of A) if (B.has(v)) communs++; if (communs > 2) continue; // (la surface resterait pincée)
    let bon = true; for (const k of T[i]) { const f = F[k]; if (f.includes(j)) continue; const a = normale(...f), c = normale(...f.map((v) => (v === i ? j : v))), s = Math.hypot(...a) * Math.hypot(...c); if (s < 1e-18 || (a[0] * c[0] + a[1] * c[1] + a[2] * c[2]) / s < 0.2) { bon = false; break; } }
    if (!bon) continue;
    for (const k of T[i]) { const f = F[k]; if (f.includes(j)) { for (const v of f) if (v !== i) { T[v].delete(k); if (!T[v].size && v !== j) { mort[v] = 1; reste--; } } F[k] = null; } else { F[k] = f.map((v) => (v === i ? j : v)); T[j].add(k); } }
    T[i].clear(); mort[i] = 1; reste--; for (let k = 0; k < 10; k++) Q[j * 10 + k] += Q[i * 10 + k]; version[j]++;
    for (const v of voisins(j)) pousser(j, v);
  }
  return ranger({ ...g, X: F.filter(Boolean).flat() });
}
/** Ne garde que les points dont un triangle se sert. */
function ranger(g) {
  const neuf = new Map(), R = { n: 0, P: [], N: [], T: [], si: [], sw: [], X: [] };
  for (const v of g.X) { if (!neuf.has(v)) { neuf.set(v, R.n++); for (const [k, m] of [['P', 3], ['N', 3], ['T', 4], ['si', 4], ['sw', 4]]) R[k].push(...g[k].slice(v * m, v * m + m)); } R.X.push(neuf.get(v)); }
  return R;
}
/** Des normales lisses, d'après les triangles (une surface refaite). */
function normales(g) {
  const S = new Float64Array(g.n * 3);
  for (let t = 0; t < g.X.length; t += 3) { const [a, b, c] = g.X.slice(t, t + 3), p = (i) => g.P.slice(i * 3, i * 3 + 3), A = p(a), u = p(b).map((v, k) => v - A[k]), v = p(c).map((w, k) => w - A[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) S[i * 3 + k] += n[k]; }
  for (let i = 0; i < g.n; i++) { const l = Math.hypot(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) g.N[i * 3 + k] = S[i * 3 + k] / l; } return g;
}
/** Les os et les poids du point le plus proche de ces pièces, du même côté du corps. */
function osProches(P, sources) {
  let m = Infinity, r = null; for (const g of sources) for (let i = 0; i < g.n; i++) { if (g.P[i * 3] * P[0] < 0) continue; const d = (g.P[i * 3] - P[0]) ** 2 + (g.P[i * 3 + 1] - P[1]) ** 2 * 3 + (g.P[i * 3 + 2] - P[2]) ** 2; if (d < m) { m = d; r = [g, i]; } }
  return [r[0].si.slice(r[1] * 4, r[1] * 4 + 4), r[0].sw.slice(r[1] * 4, r[1] * 4 + 4)];
}

/** Le point le plus loin d'une pièce, vu de l'axe (x0, z0), à la hauteur y, dans la direction (dx, dz). Rien par là : le corps a changé, on s'arrête (24/12 : −1, et la veste s'ouvrait en assiette d'un mètre). */
function rayon(g, x0, z0, y, dx, dz) {
  let m = -1;
  for (let t = 0; t < g.X.length; t += 3) {
    const [A, B, C] = g.X.slice(t, t + 3).map((i) => g.P.slice(i * 3, i * 3 + 3)), S = []; if (Math.min(A[1], B[1], C[1]) > y || Math.max(A[1], B[1], C[1]) < y) continue;
    for (const [p, q] of [[A, B], [B, C], [C, A]]) if ((p[1] > y) !== (q[1] > y)) { const u = (y - p[1]) / (q[1] - p[1]); S.push([p[0] + (q[0] - p[0]) * u - x0, p[2] + (q[2] - p[2]) * u - z0]); }
    if (S.length < 2) continue; const [p, q] = S, a = p[0] * dz - p[1] * dx, b = q[0] * dz - q[1] * dx; if ((a > 0) === (b > 0)) continue;
    const u = a / (a - b), d = (p[0] + (q[0] - p[0]) * u) * dx + (p[1] + (q[1] - p[1]) * u) * dz; if (d > m) m = d;
  }
  if (m < 0) throw new Error(`foule : le corps ne passe plus par y = ${y.toFixed(3)} (x0 ${x0.toFixed(3)}, z0 ${z0.toFixed(3)}, vers ${dx.toFixed(2)}, ${dz.toFixed(2)})`);
  return m;
}

/** Les bords libres d'une pièce, un tour après l'autre, chacun dans l'ordre de ses triangles. */
function boucles(g) {
  const A = new Map(), suite = new Map(), R = [];
  for (let t = 0; t < g.X.length; t += 3) for (let e = 0; e < 3; e++) { const i = g.X[t + e], j = g.X[t + ((e + 1) % 3)], q = i < j ? i + '_' + j : j + '_' + i; A.set(q, A.has(q) ? null : [i, j]); }
  for (const v of A.values()) if (v) suite.set(v[0], v[1]);
  while (suite.size) { const L = [], [de] = suite.keys(); let i = de; while (suite.has(i)) { L.push(i); const j = suite.get(i); suite.delete(i); i = j; } if (L.length > 7) R.push(L); }
  return R;
}
/**
 * Prolonge une pièce depuis l'un de ses bords, rang après rang : le premier rang est ce bord même, rien ne peut s'ouvrir entre les deux.
 * place(p, r) : où va le point p du bord au rang r ; ombre(r, p) ; peaux(r) : les pièces dont ce rang suit les os.
 */
function prolonger(g, bord, rangs, place, ombre, peaux) {
  let avant = bord; const base = bord.map((i) => g.P.slice(i * 3, i * 3 + 3)), neufs = [];
  for (let r = 0; r < rangs; r++) {
    const ici = base.map((b) => { const p = place(b, r), [i, w] = osProches(p, peaux(r)); g.P.push(...p); g.N.push(0, 0, 0); g.T.push(0.625, 0.625, 0.625, ombre(r, p)); g.si.push(...i); g.sw.push(...w); neufs.push(g.n); return g.n++; });
    for (let k = 0; k < bord.length; k++) { const q = (k + 1) % bord.length; g.X.push(avant[q], avant[k], ici[k], avant[q], ici[k], ici[q]); }
    avant = ici;
  }
  return neufs;
}

// ── les yeux : un globe vu par l'ouverture des paupières, l'iris d'aplomb ──
function yeux() {
  const g = { n: 0, P: [], N: [], T: [], si: [], sw: [], X: [] }, Y = H.yeux, C = [0.0338 * 1.075, 0.0985 * 1.075 + 1.548125, 0.08 * 1.075 + 0.003], os = Y.si.slice(0, 4), w = Y.sw.slice(0, 4);
  let R = 0; for (let i = 0; i < Y.n; i++) R += Math.hypot(Math.abs(Y.P[i * 3]) - C[0], Y.P[i * 3 + 1] - C[1], Y.P[i * 3 + 2] - C[2]) / Y.n;
  const blanc = [0.60, 0.565, 0.54], noir = [0.012, 0.009, 0.007];
  for (const c of [1, -1]) {
    const de = g.n, point = (x, y, t) => { const z = Math.sqrt(Math.max(0, R * R - x * x - y * y)); g.P.push(c * (C[0] + x), C[1] + y, C[2] + z + 0.0006); g.N.push((c * x) / R, y / R, z / R); g.T.push(...t, 0.9); g.si.push(...os); g.sw.push(...w); g.n++; };
    point(0, 0, noir); for (const [r, t] of [[0.0074, noir], [0.0078, blanc], [0.0162, blanc]]) for (let k = 0; k < 8; k++) { const u = (k / 8) * 2 * Math.PI; point(r * Math.cos(u), Math.min(r, 0.012) * Math.sin(u), t); }
    const tri = (a, b, d) => g.X.push(de + a, de + (c > 0 ? b : d), de + (c > 0 ? d : b));
    for (let k = 0; k < 8; k++) { const q = (k + 1) % 8; tri(0, 1 + k, 1 + q); for (const r of [1, 9]) { tri(r + k, r + 8 + k, r + q); tri(r + q, r + 8 + k, r + 8 + q); } }
  }
  return g;
}

// ── ce qu'on lui met : [où, le centre du tour] ; les rayons se lisent sur le corps ──
/** La manche : [|x|, centre y, centre z] ; le bras y tient avec près d'un centimètre d'aisance. Les deux derniers rangs rentrent : l'épaisseur, puis le dedans, fermé sur le poignet. */
const EPAULE = 0.300, POIGNET = 0.680, MANCHE = [[0.332, 1.418, -0.031], [0.366, 1.418, -0.034], [0.402, 1.418, -0.037], [0.436, 1.418, -0.040], [0.464, 1.418, -0.041], [0.492, 1.419, -0.040], [0.535, 1.419, -0.039], [0.585, 1.4195, -0.039], [0.640, 1.419, -0.037], [POIGNET, 1.417, -0.033], [POIGNET - 0.002, 1.417, -0.033], [POIGNET - 0.012, 1.417, -0.033]];
/** Le bas du maillot : la veste et la ceinture se calent dessus (le corps du 23/12 au soir a les jambes plus longues, il est monté de 4 cm). */
// (30/12 : l'ourlet descend maintenant sur les hanches et remonte devant ; la veste part de son point le plus haut, là où le maillot fait encore tout le tour)
const BAS = (() => { let bas = -9; for (let k = 0; k < 72; k++) { const a = (k / 72) * 2 * Math.PI, dx = Math.sin(a), dz = Math.cos(a); let m = 9; for (let i = 0; i < J.maillot.n; i++) { const [x, y, z] = J.maillot.P.slice(i * 3, i * 3 + 3); if (y < 1.05 && x * dx + z * dz > 0.985 * Math.hypot(x, z)) m = Math.min(m, y); } if (m < 9) bas = Math.max(bas, m); } return bas; })();
/** Le bas de la veste, droit ; puis le dedans, fermé sur la ceinture. */
const OURLET = BAS + 0.073, BASQUE = [0.038, 0.001, 0.004, 0.033].map((v) => BAS + v);
/** La jambe du pantalon : [y, centre x, centre z, demi-largeur, demi-profondeur], avec 1 à 2 cm d'aisance. */
const FOURCHE = 0.668, CUISSE = [
  [0.635, 0.112, 0.006, 0.088, 0.092], [0.59, 0.116, 0.002, 0.082, 0.086], [0.545, 0.121, -0.002, 0.0775, 0.0815], [0.505, 0.126, -0.004, 0.0725, 0.0775], [0.455, 0.129, -0.009, 0.0705, 0.0755],
  [0.38, 0.132, -0.015, 0.0705, 0.0765], [0.29, 0.135, -0.020, 0.0685, 0.0745], [0.20, 0.140, -0.027, 0.0645, 0.0685], [0.125, 0.144, -0.031, 0.0625, 0.0685], [0.088, 0.146, -0.030, 0.0655, 0.0765], [0.050, 0.147, -0.027, 0.0625, 0.0825],
];
const couche = (g) => ({ ...g, P: g.P.map((_, i) => g.P[i % 3 === 0 ? i + 1 : i % 3 === 1 ? i - 1 : i]) }); // (x et y échangés : une tranche du bras se lit comme une tranche du corps)

/** La veste : le maillot sans manches courtes ni ourlet, prolongé jusqu'aux poignets, jusqu'aux hanches, et fermé sur le cou. */
function veste(bras) {
  const x0 = 0, z0 = -0.022, entier = couper(J.maillot, (x, y, z) => Math.hypot(x, y - 1.49, z - 0.02) - 0.12); // (une encolure ronde, plus large que le V : le col et son envers partent avec)
  for (let i = 0; i < entier.n; i++) { const k = pas(Math.abs(entier.P[i * 3]), 0.25, 0.29); entier.T[i * 4 + 3] += (0.9 - entier.T[i * 4 + 3]) * k; } // (l'ombre peinte de la manche courte)
  const g = reduire(couper(couper(entier, (x) => EPAULE - Math.abs(x)), (x, y) => y - OURLET), 540, (x, y) => 1 + 7 * pas(Math.abs(x), 0.10, 0.15) * pas(y, 1.28, 1.36), 60), d0 = g.n, neufs = [];
  for (const bord of boucles(g)) {
    const m = [0, 1, 2].map((k) => bord.reduce((s, i) => s + g.P[i * 3 + k], 0) / bord.length);
    if (Math.abs(m[0]) > 0.2) { // une épaule
      const c = Math.sign(m[0]), seul = (q) => couche(couper(q, (x) => c * x - 0.2)), M = seul(entier), B = seul(bras);
      neufs.push(...prolonger(g, bord, MANCHE.length, ([, y, z], r) => {
        const [x, cy, cz] = MANCHE[r], [, oy, oz] = MANCHE[0], l = Math.hypot(y - oy, z - oz) || 1, dy = (y - oy) / l, dz = (z - oz) / l, t = pas(x, EPAULE, 0.395);
        const R = (t < 1 ? l * (1 - t) : 0) + (rayon(B, cy, cz, c * Math.max(0.325, Math.min(x, 0.676)), dy, dz) + 0.0095 + 0.003 * pas(x, 0.62, 0.68)) * t - Math.max(0, r - MANCHE.length + 3) * 0.007; return [c * x, cy + dy * R, cz + dz * R];
      }, (r, p) => (r > MANCHE.length - 3 ? 0.35 : 0.9 - 0.08 * pas(1.418 - p[1], 0.01, 0.05)), (r) => (r < 1 ? [M].map(couche) : [bras])));
    } else if (m[1] < 1.1) neufs.push(...prolonger(g, bord, BASQUE.length, ([x, , z], r) => { const l = Math.hypot(x, z) || 1, R = rayon(J.maillot, 0, 0, Math.max(BASQUE[r], BAS + 0.008), x / l, z / l) - [0, 0, 0.008, 0.034][r]; return [(x / l) * R, BASQUE[r], (z / l) * R]; }, (r) => (r > 1 ? 0.35 : 0.9), () => [J.maillot]));
    else neufs.push(...prolonger(g, bord, 4, ([x, y, z], r) => { // l'encolure en V se ferme, et monte sur le cou
      const l = Math.hypot(x - x0, z - z0) || 1, dx = (x - x0) / l, dz = (z - z0) / l, haut = 1.512 - 0.030 * pas(dz, -0.2, 0.95), peau = (v) => rayon(H.tete, x0, z0, v, dx, dz);
      const v = r === 0 ? y + (haut - y) * 0.45 : r === 1 ? haut : haut + 0.026 - 0.004 * (r === 3), R = r === 0 ? Math.max(l + (peau(haut) + 0.009 - l) * 0.45, peau(v) + 0.007) : peau(v) + [0, 0.0095, 0.0085, 0.0015][r]; return [x0 + dx * R, v, z0 + dz * R];
    }, (r) => [0.92, 0.72, 0.92, 0.35][r], (r) => (r < 1 ? [entier] : [H.tete])));
  }
  // le buste : droit de la poitrine aux hanches, plus rien des pectoraux ; les manches : un doigt d'aisance
  return ample(lisser(g, d0, neufs), 5, ([x, y]) => pas(Math.abs(x), 0.655, 0.60) * pas(y, BAS + 0.013, BAS + 0.053) * (1 - pas(y, 1.435, 1.475) * pas(Math.abs(x), 0.16, 0.12)),
    ([x, y]) => { const buste = pas(Math.abs(x), 0.235, 0.19); return 0.011 - buste * (0.001 + 0.007 * pas(y, 1.27, 1.12)); }); // (29/12) le maillot tombe déjà loin du corps : 2 cm d'aisance de plus lui faisaient un ventre
}
/** Le pantalon : le short jusqu'à la fourche, et deux jambes droites jusqu'à la chaussure. */
function pantalon() {
  // (la ceinture passe sous le bas de la veste : plus fine, et coupée juste au-dessus)
  const g = reduire(bouger(couper(J.short, (x, y) => Math.min(y - FOURCHE, BAS + 0.046 - y)), ([x, y, z]) => { const k = 1 - 0.13 * pas(y, BAS - 0.042, BAS); return [x * k, y, z * k]; }), 150, undefined, 60), d0 = g.n, S = [J.jambe, J.bas, couper(J.short, (x, y) => y - 0.6)], neufs = [];
  for (const bord of boucles(g)) {
    const m = [0, 1, 2].map((k) => bord.reduce((s, i) => s + g.P[i * 3 + k], 0) / bord.length); if (m[1] > 0.8 || Math.abs(m[0]) < 0.03) continue; const c = Math.sign(m[0]);
    neufs.push(...prolonger(g, bord, CUISSE.length, ([x, , z], r) => {
      const [y, cx, cz, a, b] = CUISSE[r], l = Math.hypot(x - m[0], z - m[2]) || 1, dx = (x - m[0]) / l, dz = (z - m[2]) / l, E = 1 / Math.hypot(dx / a, dz / b), t = pas(y, FOURCHE + 0.02, 0.60), R = l + (E - l) * t; return [m[0] + (c * cx - m[0]) * t + dx * R, y, m[2] + (cz - m[2]) * t + dz * R];
    }, (r, p) => 0.94 - 0.42 * pas(-(p[0] - m[0]) * c, 0.02, 0.07) * pas(p[1], 0.35, 0.7) - 0.12 * pas(p[1], 0.11, 0.05), () => S));
  }
  return ample(lisser(g, d0, neufs), 2, ([, y]) => pas(y, 0.05, 0.09) * pas(y, BAS - 0.007, BAS - 0.052), ([, y]) => 0.007 + 0.006 * pas(y, 0.62, 0.42));
}
/**
 * (23/12) Une veste et un pantalon ne sont pas un maillot : le muscle ne se voit plus dessous (les points se lissent entre voisins) et le tissu
 * s'écarte du corps. libre(p) : 0 où rien ne bouge (le col, les poignets, le dedans), 1 où il flotte ; marge(p) : de combien, en mètres.
 */
function ample(g, tours, libre, marge) {
  const V = Array.from({ length: g.n }, () => new Set()), p = (i) => g.P.slice(i * 3, i * 3 + 3); for (let t = 0; t < g.X.length; t += 3) for (let e = 0; e < 3; e++) { const a = g.X[t + e], b = g.X[t + ((e + 1) % 3)]; V[a].add(b); V[b].add(a); }
  const L = Array.from({ length: g.n }, (_, i) => libre(p(i)));
  for (let k = 0; k < tours; k++) { const P = g.P.slice(); for (let i = 0; i < g.n; i++) if (L[i] > 0 && V[i].size) for (let c = 0; c < 3; c++) { let m = 0; for (const j of V[i]) m += g.P[j * 3 + c]; P[i * 3 + c] += (m / V[i].size - P[i * 3 + c]) * 0.55 * L[i]; } g.P = P; }
  normales(g); g.P = g.P.map((v, i) => v + g.N[i] * marge(p(Math.floor(i / 3))) * L[Math.floor(i / 3)]); return normales(g);
}
/** Les points ajoutés prennent la normale de leurs triangles ; ceux du bord, la moitié. */
function lisser(g, d0, neufs) { const N = g.N.slice(), M = normales({ ...g, N: g.N.slice() }).N; for (const i of neufs) for (let k = 0; k < 3; k++) N[i * 3 + k] = M[i * 3 + k]; return { ...g, N }; }

/** Le visage garde plus de points, et le tour des yeux plus encore : c'est lui qu'on regarde. */
const visage = (x, y, z) => 1 + 6 * pas(z, 0.045, 0.08) * pas(y, 1.50, 1.53) * pas(y, 1.71, 1.68) + 30 * pas(Math.hypot((Math.abs(x) - 0.036) / 0.026, (y - 1.654) / 0.019), 1.25, 0.9) * pas(z, 0.03, 0.06);
const COUPES = { rase: 130, court: 230, degrade: 230, boucle: 300, frange: 260, plaque: 240, afro: 220, long: 300, courte: 110, bouc: 150 };

/**
 * Les pièces, d'un tenant : { nom: { n, P, N, T (la part de la couleur, l'ombre), Z (la zone), si, sw, X } } ; les os sont ceux de joueur.bin.
 * plier(g) : les doigts, détendus et collés à leur main (faire.mjs). Avant de réduire : un doigt droit réduit ne sait plus se plier.
 */
export function sculpter(plier) {
  const basket = bouger(J.crampons, ([x, y, z]) => [x, y < 0.0245 ? 0.002 : y, z]), main = plier(couper(J.bras, (x) => Math.abs(x) - (POIGNET - 0.034)));
  const PIECES = {
    corps: [
      [ZONE.haut, veste(J.bras)], [ZONE.peau, reduire(main, 420)], [ZONE.bas, pantalon()],
      [ZONE.chaussure, reduire(couper(basket, (x, y) => y - 0.021), 170)], [ZONE.semelle, reduire(couper(basket, (x, y) => 0.021 - y), 90)],
      [ZONE.peau, reduire(couper(H.tete, (x, y) => y - 1.478), 700, visage)], [ZONE.propre, yeux()], [ZONE.poil, reduire(H.sourcils, 40)],
    ],
  }, R = {};
  for (const [nom, n] of Object.entries(COUPES)) {
    const g = reduire(H[nom], n); if (g.n < 0.8 * n) throw new Error(`foule : la coupe ${nom} se vide à la réduction (${g.n} points sur ${n}) : en garder une masse pleine dans coupes-pleines.bin`);
    PIECES[nom] = [[ZONE.poil, g]];
  }
  for (const [nom, L] of Object.entries(PIECES)) {
    const g = { n: 0, P: [], N: [], T: [], Z: [], si: [], sw: [], X: [] }; R[nom] = g;
    for (const [z, q] of L) { g.X.push(...q.X.map((i) => i + g.n)); for (const c of ['P', 'N', 'T', 'si', 'sw']) for (const v of q[c]) g[c].push(v); for (let i = 0; i < q.n; i++) g.Z.push(z); g.n += q.n; }
  }
  return R;
}
