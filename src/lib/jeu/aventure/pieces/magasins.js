// Les deux boutiques de la ville (22/12/2026, Sabri : « il marche, comme dans GTA. Il marche et hop, il rentre dans la
// boutique »). Pur, comme plans.js : chaque plan rend un atelier rempli, sa lumière est cuite d'avance (cuire.mjs).
//
//   boutique   les maillots : un béton clair, des tasseaux de chêne, un mur noir où le logo est allumé ;
//   crampons   le sol est un petit terrain, avec ses lignes ; les paires sont aux murs, un but au fond.
//
// Au milieu de chacune, six socles : les marques produit0 à produit5 disent où poser ce qui se vend (boutique.js le pose,
// objets.js dit quoi). La baie sur la rue fait 4 m ; on passe par la porte du milieu, on voit par toute la baie.
import { creerAtelier } from './atelier.js';
import { murs } from './murs.js';
import { anneau, ballonDe, cadre, plante, suite } from './meubles.js';

const { PI, sin, cos, hypot } = Math, NOIR = '#17171a', CRAIE = '#efece5', CHAUD = '#fff0dc';
/** L'ouverture : ce que l'on voit (la baie), ce par quoi l'on passe (la porte du milieu), l'épaisseur du mur. */
export const BAIE = { l: 4, h: 2.8 }, PASSAGE = { l: 1.3, h: 2.5 }, EPAIS = 0.24;
const X0 = -4.4, X1 = 4.4, LONG = 8.2, HAUT = 3.4, Z1 = -EPAIS - LONG, LIGNES = 2.9;
/** Où sont les socles : trois devant, trois derrière, celui du milieu en retrait. */
const SOCLES = [[-2.35, -2.35], [0, -3.35], [2.35, -2.35], [-2.35, -4.95], [0, -5.8], [2.35, -4.95]];
/** Le spot d'un socle : sa force, sa couleur, et où il est au plafond, un peu devant lui (celui du milieu, à côté de la ligne). */
export const SPOT = { force: 5.6, couleur: CHAUD, de: (x, z) => [x * 0.93 + (x ? 0 : 0.42), HAUT - 0.2, z + 1.15] };

/** Une nappe tendue sur des points : pts[j][i] = [x, y, z] ; elle regarde vers (∂i × ∂j). Les pentes se fondent. */
function nappe(A, pts, o = {}) {
  const m = pts.length, n = pts[0].length, ferme = hypot(...[0, 1, 2].map((k) => pts[m >> 1][0][k] - pts[m >> 1][n - 1][k])) < 1e-6, V = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  let lu = 0, lv = 0; for (let i = 1; i < n; i++) lu += hypot(...V(pts[m >> 1][i - 1], pts[m >> 1][i])); for (let j = 1; j < m; j++) lv += hypot(...V(pts[j - 1][0], pts[j][0]));
  A.grille(Array.from({ length: n }, (_, i) => i / (n - 1)), Array.from({ length: m }, (_, j) => j / (m - 1)), (i, j) => {
    const a = pts[j][i > 0 ? i - 1 : ferme ? n - 2 : 0], b = pts[j][i < n - 1 ? i + 1 : ferme ? 1 : n - 1], c = pts[Math.max(0, j - 1)][i], d = pts[Math.min(m - 1, j + 1)][i], U = V(a, b), W = V(c, d);
    return [...pts[j][i], U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]];
  }, lu, Math.max(0.05, lv), o);
}

/** Un maillot pendu à son cintre : le crochet en (x, y, z), les épaules le long de x (avant ry). */
function pendu(A, x, y, z, ry, c, lisere, g = 0) {
  A.en(x, y, z, ry, () => {
    const L = [[-0.075, 0.055, 0.022], [-0.1, 0.13, 0.034], [-0.14, 0.205, 0.04], [-0.32, 0.215, 0.044], [-0.54, 0.222, 0.05], [-0.76, 0.232, 0.056]], n = 12, o = { d: 0.42 };
    nappe(A, L.map(([h, w, e], j) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 2 * PI; return [cos(a) * w, h, -sin(a) * e * (1 + 0.05 * j * sin(a * 5 + g * 2.1 + j * 0.6))]; })).reverse(), { ...o, c });
    for (const s of [-1, 1]) { A.tige([s * 0.15, -0.135, 0], [s * 0.292, -0.268, 0], 0.044, { ...o, c, n: 6, r1: 0.058 }); A.tige([s * 0.292, -0.268, 0], [s * 0.312, -0.287, 0], 0.0585, { ...o, c: lisere, n: 6, r1: 0.06, d: 0.3 }); }
    A.tige([0, -0.08, 0], [0, 0.012, 0], 0.004, { c: '#c8c8cc', b: 0.7, n: 4, d: 0.3 });
  });
}
/** Une pile de maillots pliés. */
function pile(A, x, y, z, ry, couleurs, g = 0) { couleurs.forEach((c, k) => A.boite(x + 0.006 * sin(k * 5 + g), y + k * 0.036, z + 0.006 * cos(k * 3 + g), 0.3, 0.036, 0.25, { c, r: 0.014, k: 1, ry: ry + 0.05 * sin(k * 7 + g), sans: 'b', d: 0.55 })); }

// ── la chaussure à crampons, du talon (0) à la pointe : [avancée, demi-largeur, bas, haut] ──
const PIED = [[0, 0.004, 0.036, 0.078], [0.01, 0.022, 0.028, 0.112], [0.05, 0.029, 0.024, 0.114], [0.09, 0.031, 0.024, 0.112], [0.128, 0.035, 0.025, 0.092], [0.18, 0.043, 0.024, 0.068], [0.225, 0.043, 0.024, 0.054], [0.262, 0.031, 0.027, 0.045], [0.284, 0.005, 0.034, 0.038]];
/** Une chaussure, la pointe vers z (avant ry) ; le milieu du pied en (x, y, z). */
function crampon(A, x, y, z, ry, c, o = {}) {
  A.en(x, y, z, ry, () => {
    const m = 7, L = 0.142, q = { c, b: 0.42, d: 0.8 }, s = o.semelle ?? '#efede7';
    nappe(A, PIED.map(([t, w, a, b]) => Array.from({ length: m + 1 }, (_, i) => { const f = PI - (i / m) * PI, k = sin(f) ** 0.62; return [cos(f) * w * (1 - 0.16 * k), a + (b - a) * k, t - L]; })).reverse(), q);
    // l'ouverture, plus sombre, et la semelle : un bandeau autour du pied, puis ses crampons
    A.grille([0, 0.25, 0.5, 0.75, 1], [0, 1], (i, j) => { const t = 0.016 + (i / 4) * 0.074, w = 0.0245 * sin(((i + 0.55) / 5.1) * PI); return [j ? -w : w, 0.1152 - 0.001 * (i / 4) ** 2, t - L, 0, 1, 0]; }, 0.08, 0.05, { c: '#0e0e10', d: 0.5 });
    A.grille([0, 0.33, 0.67, 1], [0, 1], (i, j) => { const [t, h] = [[0.098, 0.1105], [0.128, 0.0955], [0.156, 0.0815], [0.182, 0.0705]][i], w = 0.0115 - 0.001 * i; return [j ? -w : w, h, t - L, 0, 0.88, 0.47]; }, 0.1, 0.03, { c: s, d: 0.5 });
    const bord = [...PIED.map(([t, w]) => [w * 1.06 + 0.001, t]), ...[...PIED].reverse().map(([t, w]) => [-w * 1.06 - 0.001, t])]; bord.push(bord[0]); nappe(A, [0.014, 0.033].map((h) => bord.map(([a, t]) => [a, h, t - L])).reverse(), { c: s, b: 0.3, d: 0.5 });
    for (const [a, t] of [[0.02, 0.03], [-0.02, 0.03], [0.024, 0.075], [-0.024, 0.075], [0.032, 0.17], [-0.032, 0.17], [0.03, 0.222], [-0.03, 0.222]]) A.tour(a, 0, t - L, [[0.0055, 0], [0.008, 0.016]], { c: s, n: 5, d: 0.3 });
  });
}

/** Ce que les deux ont en commun : les murs, la baie, les lignes de lumière au plafond, les six socles et leurs spots. */
function coque(toiles, { sol, mur, fond, haut, ligne = 13 }) {
  const A = creerAtelier(toiles), z0 = -EPAIS;
  murs(A, { x0: X0, x1: X1, p: LONG, h: HAUT, sol, mur, fond, plafond: { c: '#343438' }, porte: { l: BAIE.l, h: BAIE.h, e: EPAIS, c2: NOIR }, plinthe: NOIR, corniche: null, seuil: { c: '#8b8a8c', t: 'enduit' } });
  Object.assign(A.cadre, { porte: { ...PASSAGE, e: EPAIS }, baie: BAIE });
  for (const x of [-LIGNES, 0, LIGNES]) { A.boite(x, HAUT - 0.035, (z0 + Z1) / 2, 0.13, 0.035, LONG - 0.7, { c: '#0f0f11', sans: 'h', d: 0.4 }); A.plat([x - 0.04, HAUT - 0.0365, Z1 + 0.4], [0.08, 0, 0], [0, 0, LONG - 0.8], { c: CHAUD, l: 4.6, d: 0.3 }); A.vitre([x - 0.04, HAUT - 0.05, Z1 + 0.4], [0.08, 0, 0], [0, 0, LONG - 0.8], ligne, CHAUD); }
  SOCLES.forEach(([x, z], k) => {
    A.boite(x, 0.05, z, 0.6, 0.79, 0.6, { c: CRAIE, r: 0.006, k: 1, b: 0.2, sans: 'b' }); A.boite(x, 0, z, 0.52, 0.05, 0.52, { c: '#101012', sans: 'hb', d: 0.5 });
    // le spot, au plafond, un peu devant : il éclaire ce qui est posé, de face pour celui qui entre
    const a = SPOT.de(x, z), b = [x, 0.86 + haut * 0.42, z], d = b.map((v, i) => v - a[i]), l = hypot(...d), u = d.map((v) => v / l); A.tige([a[0], HAUT, a[2]], [a[0], HAUT - 0.12, a[2]], 0.009, { c: '#101012', n: 5, d: 0.4 }); A.tige(a.map((v, i) => v - u[i] * 0.09), a.map((v, i) => v + u[i] * 0.07), 0.042, { c: '#101012', b: 0.3, n: 9, d: 0.4 }); A.boule(...a.map((v, i) => v + u[i] * 0.062), 0.034, { c: CHAUD, l: 7, passe: true, k: 4, n: 8, d: 0.3 });
    A.lampe(...a.map((v, i) => v + u[i] * 0.12), 0.05, SPOT.force, SPOT.couleur, [...u, 0.955]);
    A.gene(x, z, 0.62, 0.62, 0.84 + haut); A.marque(`produit${k}`, x, 0.842, z);
  });
  A.cadre.tubes = { ecart: LIGNES, h: HAUT, z0: Z1 + 0.4, z1: z0 - 0.4 }; return A;
}

/** La boutique Bola : les maillots de la collection. */
export function boutique(toiles) {
  const chene = { t: 'chene', b: 0.12 }, A = coque(toiles, { sol: { t: 'dalles', b: 0.5 }, mur: chene, fond: { c: NOIR, b: 0.3 }, haut: 0.98 }), r = suite(27);
  // [le maillot, son liseré] : Algérie, Maroc, Sénégal, Cameroun, Côte d'Ivoire, Mali (couleurs.js), les Noirs, les Blancs
  const K = [['#f3f3ef', '#0b7a43'], ['#a4161f', '#0d6a43'], ['#f3f3ef', '#e2b31c'], ['#0f6a43', '#d9242c'], ['#ee7a1b', '#f3f3ef'], ['#e8b21a', '#b8232a'], ['#1c1c1f', '#f3f3ef'], ['#f3f3ef', '#1c1c1f']];
  // le mur du fond : le logo allumé, l'affiche de la collection, le comptoir et ses sacs
  A.plat([-1.5, 2.08, Z1 + 0.014], [3, 0, 0], [0, 0.75, 0], { t: 'logo', l: 4.2, d: 0.6 }); A.vitre([-1.4, 2.2, Z1 + 0.05], [2.8, 0, 0], [0, 0.5, 0], 0.62, '#fff6ea');
  A.en(-3.1, 1.62, Z1, 0, () => cadre(A, 0, 0, 1.06, 1.59, 'affiche1', { c: '#0c0c0e', bord: 0.02 })); A.lampe(-3.1, 3.2, Z1 + 1.0, 0.05, 4.6, CHAUD, [0, -1.55, -0.95, 0.93]);
  A.en(0, 0, Z1 + 1.15, 0, () => {
    A.boite(0, 0.08, 0, 2.9, 0.88, 0.6, { ...chene, sans: 'bhf' }); A.boite(0, 0, 0, 2.76, 0.08, 0.5, { c: '#0d0d0f', sans: 'bh', d: 0.5 }); A.boite(0, 0.96, 0, 3.0, 0.045, 0.7, { c: '#111113', b: 0.7, r: 0.006 }); A.vitre([1.4, 0.95, 0.31], [-2.8, 0, 0], [0, 0, 0.03], 12, CHAUD);
    A.gene(0, 0, 3.0, 0.72, 1.02); for (const [x, z, ry] of [[-1.12, 0.05, 0.16], [-0.8, -0.04, -0.1], [-0.5, 0.06, 0.05]]) A.en(x, 1.005, z, ry, () => { A.boite(0, 0, 0, 0.27, 0.33, 0.1, { c: '#e9e6df', sans: 'bh', d: 0.8, f: { c: '#d9d5cc' } }); A.plat([-0.135, 0, 0.0505], [0.27, 0, 0], [0, 0.33, 0], { t: 'sac' }); for (const s of [-1, 1]) anneau(A, 0, 0.33, s * 0.042, 0.052, 0.003, { c: '#1a1a1c', k: 8, a: 0.5 }); });
    // la caisse : un écran sur son pied ; une plante
    A.boite(0.62, 1.005, 0.02, 0.16, 0.012, 0.13, { c: NOIR, b: 0.5 }); A.tige([0.62, 1.01, 0], [0.62, 1.16, -0.04], 0.01, { c: NOIR, d: 0.4 }); A.en(0.62, 1.13, 0.02, 0, () => { A.boite(0, 0, 0, 0.27, 0.19, 0.012, { c: '#121214', b: 0.6 }); A.plat([0.125, 0.012, -0.0065], [-0.25, 0, 0], [0, 0.165, 0], { c: '#cfe0ee', l: 0.9, d: 0.5 }); });
  });
  plante(A, 1.25, 1.005, Z1 + 1.12, 0.42, { cp: '#e9e6df' }); plante(A, X0 + 0.5, 0, -0.85, 1.35, { cp: NOIR, pot: 0.19, n: 22, w: 0.085 });
  // la cabine, au coin : sa cloison, son rideau ; le miroir, à côté
  A.boite(2.35, 0, Z1 + 0.62, 0.05, 2.45, 1.24, { c: CRAIE, t: 'enduit', sans: 'bf' }); A.tige([2.35, 2.36, Z1 + 1.2], [X1, 2.36, Z1 + 1.2], 0.014, { c: '#0f0f11', b: 0.6, n: 7 }); A.rideau(2.92, X1 - 0.03, 0.04, 2.35, Z1 + 1.2, { c: '#55555c', sens: 1, plis: 10, a: 0.045 }); A.gene((2.35 + X1) / 2, Z1 + 0.62, X1 - 2.3, 1.3, 2.4); A.lampe(3.4, 3.1, Z1 + 0.7, 0.06, 1.5, CHAUD);
  // les deux côtés : le portant et sa lumière, les maillots, dessous les piles
  for (const s of [-1, 1]) {
    const L = s < 0 ? [-1.55, Z1 + 1.9] : [-0.75, Z1 + 1.75], zc = (L[0] + L[1]) / 2, long = L[0] - L[1], X = s * 4.02, mur = s * 4.4, o = { c: '#0f0f11', b: 0.55 };
    A.boite(mur - s * 0.075, 2.62, zc, 0.15, 0.06, long, { ...o, sans: s < 0 ? 'g' : 'd' }); A.vitre([mur - s * 0.075 - 0.03, 2.61, L[1] + 0.05], [0.06, 0, 0], [0, 0, long - 0.1], 12, CHAUD);
    A.tige([X, 2.06, L[0]], [X, 2.06, L[1]], 0.013, { ...o, n: 8 }); for (let k = 0; k <= 3; k++) A.tige([mur, 2.06, L[0] - 0.25 - (k * (long - 0.5)) / 3], [X, 2.06, L[0] - 0.25 - (k * (long - 0.5)) / 3], 0.011, { ...o, n: 6, d: 0.4 });
    let z = L[0] - 0.12, k = s < 0 ? 0 : 3, g = 0; while (z > L[1] + 0.1) { const [c, l] = K[k % K.length], n = 3 + Math.floor(r() * 2); for (let i = 0; i < n && z > L[1] + 0.1; i++) { pendu(A, X, 2.05, z, 0.1 * sin(g * 7.3), c, l, g++); z -= 0.105 + 0.018 * r(); } z -= 0.13; k++; }
    A.boite(X - s * 0.02, 0.4, zc, 0.52, 0.035, long, { t: 'bois', c: '#9a734d', b: 0.2 }); A.boite(X - s * 0.02, 0, zc, 0.44, 0.4, long - 0.12, { c: '#19191c', sans: 'bh' }); for (let q = L[0] - 0.24, i = 0; q > L[1] + 0.2; q -= 0.43, i++) pile(A, X - s * 0.02, 0.435, q, PI / 2, Array.from({ length: 3 + (i % 3) }, () => K[(i + (s < 0 ? 1 : 4)) % K.length][0]), i); A.gene(s * 4.08, zc, 0.66, long, 2.1);
  }
  ballonDe(A, 1.98, 0, Z1 + 0.5, 0.11); return A;
}

/** La boutique de crampons : le sol est un petit terrain, le but est au fond. */
export function crampons(toiles) {
  const A = coque(toiles, { sol: { t: 'gazon' }, mur: { t: 'enduit', c: '#d6d2c8' }, fond: { c: NOIR, b: 0.15 }, haut: 0.42 }), LIGNE = { c: '#f4f3ee', d: 0.8 }, r = suite(9);
  const TEINTES = ['#1b1b1e', '#f4f3ee', '#8fd0e8', '#3f8a4a', '#c9a24a', '#ff7a3c', '#2b4fa8', '#d8d5cc', '#7a2432', '#1b1b1e'];
  // les lignes : la touche, la médiane, le rond central, la surface
  const y = 0.005, trait = (x, z, l, p) => A.plat([x - l / 2, y, z + p / 2], [l, 0, 0], [0, 0, -p], LIGNE); for (const s of [-1, 1]) trait(s * 3.55, (-0.55 + Z1) / 2, 0.07, -0.55 - Z1); trait(0, -0.55, 7.17, 0.07); trait(0, -3.35 - 0.0, 7.03, 0.07);
  A.tour(0, y, -3.35, [[1.36, 0], [1.29, 0.0001]], { ...LIGNE, n: 40 }); { const R = 2.05, zb = Z1 + 0.96, n = 26; nappe(A, [R + 0.07, R].map((q) => Array.from({ length: n + 1 }, (_, i) => { const a = PI - (i / n) * PI; return [cos(a) * q * 1.12, y, zb + sin(a) * q * 0.74]; })), LIGNE); trait(0, zb, 7.03, 0.07); }
  // le but : ses poteaux, son filet, trois ballons dedans ; l'enseigne au-dessus
  const l = 1.6, h = 2.0, za = Z1 + 0.96, zb = Z1 + 0.1, P = { c: '#f6f5f1', b: 0.45, n: 10 };
  for (const s of [-1, 1]) { A.tige([s * l, 0, za], [s * l, h, za], 0.04, P); A.tige([s * l, h, za], [s * l, h, zb + 0.35], 0.018, P); A.tige([s * l, h, zb + 0.35], [s * l, 0.02, zb], 0.018, P); } A.tige([-l - 0.04, h, za], [l + 0.04, h, za], 0.04, P);
  { const t = { t: 'filet', d: 0.6 }, y1 = h - 0.02, z2 = zb + 0.35; A.plat([-l, 0.01, zb], [2 * l, 0, 0], [0, y1, 0.35], t); A.plat([-l, y1, z2], [2 * l, 0, 0], [0, 0.0, za - z2], { ...t, c: '#8a8a8a' }); for (const s of [-1, 1]) A.plat([s * (l - 0.005), 0.01, s < 0 ? za : z2], [0, 0, s < 0 ? z2 - za : za - z2], [0, y1, 0], t); }
  for (const [x, z] of [[-0.9, Z1 + 0.42], [0.35, Z1 + 0.36], [0.62, Z1 + 0.55]]) ballonDe(A, x, 0, z, 0.11); A.gene(0, Z1 + 0.5, 2 * l + 0.1, 1.0, 1.2);
  A.plat([-1.45, 2.34, Z1 + 0.014], [2.9, 0, 0], [0, 0.725, 0], { t: 'titre', l: 4.2, d: 0.6 }); A.vitre([-1.35, 2.45, Z1 + 0.05], [2.7, 0, 0], [0, 0.5, 0], 0.7, '#fff6ea');
  A.en(-3.0, 1.62, Z1, 0, () => cadre(A, 0, 0, 1.06, 1.59, 'affiche2', { c: '#0c0c0e', bord: 0.02 })); A.lampe(-3.0, 3.2, Z1 + 1.0, 0.05, 4.6, CHAUD, [0, -1.55, -0.95, 0.93]);
  // le comptoir, au coin ; les boîtes derrière lui
  A.en(3.1, 0, Z1 + 1.5, 0, () => { A.boite(0, 0, 0, 1.5, 0.97, 0.56, { c: '#1a1a1d', b: 0.25, sans: 'bh' }); A.boite(0, 0.97, 0, 1.58, 0.045, 0.64, { t: 'bois', c: '#a87f56', b: 0.35, r: 0.005 }); A.gene(0, 0, 1.6, 0.66, 1.0); A.boite(0.32, 1.015, 0, 0.16, 0.012, 0.13, { c: NOIR, b: 0.5 }); A.tige([0.32, 1.02, -0.02], [0.32, 1.17, -0.05], 0.01, { c: NOIR, d: 0.4 }); A.boite(0.32, 1.14, 0, 0.27, 0.19, 0.012, { c: '#121214', b: 0.6 }); crampon(A, -0.36, 1.015, 0.02, 1.2, '#f4f3ee', { semelle: '#1b1b1e' }); crampon(A, -0.3, 1.015, -0.13, 1.3, '#f4f3ee', { semelle: '#1b1b1e' }); });
  A.boite(3.1, 0, Z1 + 0.2, 2.34, 2.24, 0.38, { t: 'boites', c: '#ffffff', sans: 'bf', h: { t: null, c: '#141416' } }); A.gene(3.1, Z1 + 0.6, 2.4, 1.3, 1.0);
  // les murs : trois rangs de paires sur du noir, chacun sa lumière ; dessous, les boîtes
  for (const s of [-1, 1]) {
    const a = -0.7, b = s < 0 ? Z1 + 1.3 : Z1 + 2.3, zc = (a + b) / 2, long = a - b, mur = s * 4.4, X = s * 4.23, o = { c: '#19191c', b: 0.3 }; A.boite(mur - s * 0.02, 0.6, zc, 0.04, 1.96, long, { c: '#8f8d8a', sans: s < 0 ? 'g' : 'd' }); A.boite(mur - s * 0.2, 0, zc, 0.4, 0.56, long, { t: 'boites', c: '#ffffff', sans: (s < 0 ? 'g' : 'd') + 'bh' }); A.boite(mur - s * 0.21, 0.56, zc, 0.42, 0.035, long + 0.02, { ...o, sans: s < 0 ? 'g' : 'd' });
    [0.98, 1.44, 1.9, 2.42].forEach((h2, k) => {
      A.boite(mur - s * 0.17, h2, zc, 0.34, 0.028, long, { ...o, sans: s < 0 ? 'g' : 'd' }); const xl = mur - s * 0.31; A.vitre([xl - 0.012, h2 - 0.01, b + 0.04], [0.024, 0, 0], [0, 0, long - 0.08], 17, CHAUD); if (k === 3) return;
      const n = Math.floor(long / 0.47); for (let i = 0; i < n; i++) { const z = a - 0.26 - (i * (long - 0.52)) / (n - 1), c = TEINTES[(i * 3 + k * 4 + (s < 0 ? 0 : 5)) % TEINTES.length], sombre = c === '#1b1b1e' || c === '#2b4fa8' || c === '#7a2432'; crampon(A, X, h2 + 0.028, z + 0.02 * (r() - 0.5), -s * (PI / 2 - 0.5 + 0.12 * (r() - 0.5)), c, { semelle: sombre || r() < 0.4 ? '#efede7' : '#1b1b1e' }); }
    });
    A.gene(s * 4.19, zc, 0.44, long, 2.4);
  }
  plante(A, X0 + 0.5, 0, Z1 + 0.62, 1.35, { cp: NOIR, pot: 0.19, n: 22, w: 0.085 }); return A;
}
