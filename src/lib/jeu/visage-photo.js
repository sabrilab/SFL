/**
 * Le visage pris sur la photo (23/12/2026, Bola : « les traits sont pas reconnus »). Vingt et une mesures ne suffisaient pas : ici les 478
 * points lus par le lecteur de visage sont posés un à un sur ceux de notre tête (POINTS, relevés une fois sur elle). On en tire
 *   - une forme : de combien chaque endroit de la tête se déplace (une grille, lue par personnage-bola.js) ;
 *   - une peinture : la photo remise à plat sur notre tête, sa lumière retirée, ses détails simplifiés en aplats (joueur-sculpte.js la
 *     pose). La vraie barbe, les vrais sourcils, les vraies lèvres.
 * Tout se fait sur l'appareil. Les longueurs sont en mètres, dans le repère de la tête (kit).
 */
import { POINTS, BASE, MOYEN } from './visage-points.js';

const D = 0.0676;
export const GRILLE = { nx: 17, ny: 21, x0: -0.1, x1: 0.1, y0: -0.06, y1: 0.2, pas: 0.00025 };
export const TOILE = { l: 320, h: 400, x0: -0.08, x1: 0.08, y0: -0.045, y1: 0.155, milieu: 0.36 };
const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], sca = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unite = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const doux = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Les 478 points, tête remise de face, l'origine entre les pupilles, en mètres à l'échelle de notre tête. */
export function deFace(points, w, h) {
  const P = points.map((q) => { const [x, y, z] = Array.isArray(q) ? q : [q.x, q.y, q.z]; return [x * w, -y * h, -z * w]; });
  const X = unite(moins(P[263], P[33]).map((v, i) => v + moins(P[454], P[234])[i] * 0.5)), v = moins(P[10], P[152]), Y = unite(v.map((c, i) => c - sca(v, X) * X[i])), Z = vect(X, Y), O = P[468].map((c, i) => (c + P[473][i]) / 2), e = D / Math.abs(sca(moins(P[473], P[468]), X));
  return P.map((p) => { const d = moins(p, O); return [sca(d, X) * e, sca(d, Y) * e, sca(d, Z) * e]; });
}
/** Une surface lisse (plaque mince) qui passe par des valeurs posées en C ; rend (x, y) → valeurs. */
function plaque(C, V, souple = 2e-5) {
  const n = C.length, N = n + 3, m = V[0].length, A = Array.from({ length: N }, () => new Float64Array(N + m)), U = (d2) => (d2 > 0 ? d2 * Math.log(d2) : 0), e = 20; // (en unités de 5 cm : mieux posé)
  const c = C.map(([x, y]) => [x * e, y * e]);
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = U((c[i][0] - c[j][0]) ** 2 + (c[i][1] - c[j][1]) ** 2); A[i][i] += souple * n; A[i][n] = A[n][i] = 1; A[i][n + 1] = A[n + 1][i] = c[i][0]; A[i][n + 2] = A[n + 2][i] = c[i][1]; for (let k = 0; k < m; k++) A[i][N + k] = V[i][k]; }
  for (let i = 0; i < N; i++) {
    let p = i; for (let r = i + 1; r < N; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; const a = A[i], q = a[i];
    for (let r = i + 1; r < N; r++) { const b = A[r], f = b[i] / q; if (f) for (let k = i; k < N + m; k++) b[k] -= f * a[k]; }
  }
  const S = Array.from({ length: N }, () => new Float64Array(m)); for (let i = N - 1; i >= 0; i--) for (let k = 0; k < m; k++) { let s = A[i][N + k]; for (let j = i + 1; j < N; j++) s -= A[i][j] * S[j][k]; S[i][k] = s / A[i][i]; }
  return (x, y) => { x *= e; y *= e; const r = new Array(m).fill(0); for (let i = 0; i < n; i++) { const u = U((x - c[i][0]) ** 2 + (y - c[i][1]) ** 2); for (let k = 0; k < m; k++) r[k] += S[i][k] * u; } for (let k = 0; k < m; k++) r[k] += S[n][k] + S[n + 1][k] * x + S[n + 2][k] * y; return r; };
}
const VUS = POINTS.map((p, i) => (p && i < 468 ? i : -1)).filter((i) => i >= 0), CENTRES = VUS.map((i) => [POINTS[i][0] / 1e4, POINTS[i][1] / 1e4]);

/** De combien chaque endroit bouge pour prendre la forme de ce visage : la grille (dx, dy, dz), en quarts de millimètre. */
export function formeDe(points, w, h, { appui = 1.2, humain = 0.85 } = {}) {
  const F = deFace(points, w, h), V = VUS.map((i) => [0, 1, 2].map((c) => ((F[i][c] - MOYEN[i][c] / 1e4) * appui + ((MOYEN[i][c] - BASE[i][c]) / 1e4) * humain) * (c === 2 ? 0.6 : 1)));
  const f = plaque(CENTRES, V, 1e-3), { nx, ny, x0, x1, y0, y1, pas } = GRILLE, G = [];
  const borne = (x, y) => f(Math.max(-0.074, Math.min(0.074, x)), Math.max(-0.030, Math.min(0.150, y)));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + ((x1 - x0) * i) / (nx - 1), y = y0 + ((y1 - y0) * j) / (ny - 1), a = borne(x, y), b = borne(-x, y), k = doux(-0.060, -0.030, y); G.push(Math.round((k * (0.75 * a[0] - 0.25 * b[0])) / pas), Math.round((k * (0.75 * a[1] + 0.25 * b[1])) / pas), Math.round((k * (0.75 * a[2] + 0.25 * b[2])) / pas)); }
  return G;
}

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
/** Un flou en boîte, trois fois : presque une gaussienne. */
function flou(A, l, h, r) {
  let a = A; for (let t = 0; t < 3; t++) for (const [n, m, p, q] of [[h, l, l, 1], [l, h, 1, l]]) { const b = new Float32Array(a.length); for (let j = 0; j < n; j++) { let s = 0; const g = (i) => a[j * p + Math.max(0, Math.min(m - 1, i)) * q]; for (let i = -r; i <= r; i++) s += g(i); for (let i = 0; i < m; i++) { b[j * p + i * q] = s / (2 * r + 1); s += g(i + r + 1) - g(i - r); } } a = b; } return a;
}
/** Le filtre de Kuwahara : chaque point prend la couleur du quart de voisinage le plus uni. Les bords restent, les détails deviennent des aplats. */
function aplats(R, l, h, r) {
  const S = R.map((a) => { const s = new Float64Array((l + 1) * (h + 1)); for (let y = 0; y < h; y++) for (let x = 0, t = 0; x < l; x++) { t += a[y * l + x]; s[(y + 1) * (l + 1) + x + 1] = s[y * (l + 1) + x + 1] + t; } return s; });
  const L = R[0].map((_, i) => 0.3 * R[0][i] + 0.59 * R[1][i] + 0.11 * R[2][i]), Q = [L, L.map((v) => v * v)].map((a) => { const s = new Float64Array((l + 1) * (h + 1)); for (let y = 0; y < h; y++) for (let x = 0, t = 0; x < l; x++) { t += a[y * l + x]; s[(y + 1) * (l + 1) + x + 1] = s[y * (l + 1) + x + 1] + t; } return s; });
  const O = R.map((a) => new Float32Array(a.length)), som = (s, a, b, c, d) => s[d * (l + 1) + c] - s[b * (l + 1) + c] - s[d * (l + 1) + a] + s[b * (l + 1) + a];
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { let W = 0; const o = [0, 0, 0]; for (const [a, b] of [[x - r, y - r], [x, y - r], [x - r, y], [x, y]]) { const x0 = Math.max(0, a), y0 = Math.max(0, b), x1 = Math.min(l, a + r + 1), y1 = Math.min(h, b + r + 1), n = (x1 - x0) * (y1 - y0); if (n < 1) continue; const m = som(Q[0], x0, y0, x1, y1) / n, v = Math.max(0, som(Q[1], x0, y0, x1, y1) / n - m * m), w = 1 / (1e-5 + v) ** 2; W += w; for (let k = 0; k < 3; k++) o[k] += (w * som(S[k], x0, y0, x1, y1)) / n; } for (let k = 0; k < 3; k++) O[k][y * l + x] = o[k] / W; }
  return O;
}
/** La photo mise à plat sur notre tête. pixels : { data, width, height } (ImageData). Rend { data, width, height } et la peau moyenne (linéaire). */
export function peinture(pixels, points, { ombre = 0.85, rayon = 4, longue = false } = {}) {
  const { l, h, x0, x1, y0, y1, milieu } = TOILE, { data, width: w, height: H } = pixels, q = points.map((p) => (Array.isArray(p) ? p : [p.x, p.y])), f = plaque(CENTRES, VUS.map((i) => [q[i][0] * w, q[i][1] * H]), 1e-6), n = l * h;
  // où lire la photo : calculé tous les huit points, tendu entre
  const e = 8, cl = l / e + 1, ch = h / e + 1, M = []; for (let j = 0; j < ch; j++) for (let i = 0; i < cl; i++) M.push(f(x0 + ((x1 - x0) * i * e) / l, y1 - ((y1 - y0) * j * e) / h));
  const R = [0, 1, 2].map(() => new Float32Array(n)), lire = (x, y, k) => { x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(H - 1.001, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, g = (a, b) => lin(data[(b * w + a) * 4 + k] / 255); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = (x / e) | 0, j = (y / e) | 0, u = x / e - i, v = y / e - j, a = M[j * cl + i], b = M[j * cl + i + 1], c = M[(j + 1) * cl + i], d = M[(j + 1) * cl + i + 1], P = [0, 1].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v); for (let k = 0; k < 3; k++) R[k][y * l + x] = lire(P[0], P[1], k); }
  // la peau : la médiane des joues, du nez et du front
  const au = (kx, ky) => Math.round(((y1 - ky) / (y1 - y0)) * h) * l + Math.round(((kx - x0) / (x1 - x0)) * l), Z = []; for (const [kx, ky, r] of [[0.040, 0.068, 9], [-0.040, 0.068, 9], [0, 0.075, 5], [0.018, 0.133, 8], [-0.018, 0.133, 8]]) { const o = au(kx, ky); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) Z.push(o + b * l + a); }
  const med = (a) => { a.sort((u, v) => u - v); return a[a.length >> 1]; }, peau = R.map((a) => med(Z.map((i) => a[i]))), Lp = 0.3 * peau[0] + 0.59 * peau[1] + 0.11 * peau[2];
  // l'ombre d'un seul côté (le studio éclaire de biais) : ce qui diffère entre les deux moitiés, à moyenne échelle, s'en va
  { const G = new Float32Array(n); for (let i = 0; i < n; i++) G[i] = Math.log((0.3 * R[0][i] + 0.59 * R[1][i] + 0.11 * R[2][i] + 4e-3) / Lp); const dif = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) dif[y * l + x] = Math.max(-1.6, Math.min(1.6, (G[y * l + x] - G[y * l + l - 1 - x]) / 2)); const d = flou(dif, l, h, 4);
    for (let i = 0; i < n; i++) { const g = Math.exp(-0.92 * d[i]); for (let k = 0; k < 3; k++) R[k][i] *= g; } }
  // la lumière du studio : le flou large de la peau seule (ni barbe, ni sourcil, ni œil), retiré en grande partie
  const lum = new Float32Array(n), po = new Float32Array(n); for (let i = 0; i < n; i++) { const L = 0.3 * R[0][i] + 0.59 * R[1][i] + 0.11 * R[2][i], g = Math.log((L + 1e-3) / Lp), t = R[0][i] / (R[2][i] + 0.004) / (peau[0] / (peau[2] + 0.004)); po[i] = doux(-1.35, -0.75, g) * doux(0.45, 0.7, t) + 1e-3; lum[i] = g * po[i]; }
  const a = flou(lum, l, h, 15), b = flou(po, l, h, 15); for (let i = 0; i < n; i++) { const g = Math.exp(-ombre * Math.max(-1.1, Math.min(0.9, a[i] / (b[i] + 0.02)))); for (let k = 0; k < 3; k++) R[k][i] *= g; }
  for (let i = 0; i < n; i++) { const g = Math.log((0.3 * R[0][i] + 0.59 * R[1][i] + 0.11 * R[2][i] + 1e-3) / Lp); if (g > 0) { const m = Math.exp(-0.65 * g); for (let k = 0; k < 3; k++) R[k][i] *= m; } } // (les reflets : c'est la lumière du jeu qui les fera)
  // la peau redevient une peau : ses ombres s'adoucissent et reprennent sa teinte ; les cheveux qui passent sur le front et les tempes s'en vont
  const F = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const i = y * l + x, kx = Math.abs(x0 + ((x1 - x0) * (x + 0.5)) / l), ky = y1 - ((y1 - y0) * (y + 0.5)) / h, L = 0.3 * R[0][i] + 0.59 * R[1][i] + 0.11 * R[2][i], g = Math.log((L + 1e-3) / Lp), t = R[0][i] / (R[2][i] + 0.004) / (peau[0] / (peau[2] + 0.004));
    const p = doux(-1.25, -0.6, g) * doux(0.40, 0.7, t), bas = doux(0.052, 0.036, ky), m = Math.exp(-g * p * (0.55 - 0.30 * bas)), oeil = Math.exp(-(((kx - 0.034) / 0.017) ** 2 + ((ky - 0.098) / 0.009) ** 2)), bouche = Math.exp(-(((kx) / 0.026) ** 2 + ((ky - 0.0235) / 0.010) ** 2)), ch = 0.65 * p * (1 - 0.8 * Math.max(oeil, bouche));
    for (let k = 0; k < 3; k++) { const v = R[k][i] * m; R[k][i] = v + (peau[k] * ((L * m) / Lp) - v) * ch; }
    const front = Math.max(doux(0.124, 0.131, ky), doux(0.050, 0.058, kx) * doux(0.080, 0.095, ky)); F[i] = front * (1 - doux(-0.55, -0.15, g)); }
  for (let i = 0; i < n; i++) if (F[i] > 0) for (let k = 0; k < 3; k++) R[k][i] += (peau[k] - R[k][i]) * F[i];
  // là où il n'y a que de la peau (nez, joues, tempes, entre les sourcils), aucune ombre dure ; ailleurs, un côté n'est jamais bien plus sombre que l'autre
  { const G = new Float32Array(n); for (let i = 0; i < n; i++) G[i] = Math.log((0.3 * R[0][i] + 0.59 * R[1][i] + 0.11 * R[2][i] + 2e-3) / Lp); const D = flou(G, l, h, 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = y * l + x, kx = Math.abs(x0 + ((x1 - x0) * (x + 0.5)) / l), ky = y1 - ((y1 - y0) * (y + 0.5)) / h, g = G[i];
      const nez = doux(0.049, 0.057, ky) * doux(0.092, 0.084, ky) * doux(0.046, 0.036, kx), tempe = doux(0.049, 0.054, kx) * doux(0.082, 0.090, ky) * doux(0.112, 0.106, ky), haut = doux(0.012, 0.007, kx) * doux(0.080, 0.088, ky), orbite = doux(0.080, 0.086, ky) * doux(0.1075, 0.1035, ky) * doux(0.060, 0.054, kx), sure = Math.max(nez, tempe, haut, orbite);
      const regard = doux(0.082, 0.090, ky) * doux(0.128, 0.122, ky) * doux(0.058, 0.052, kx); let c = g; const mir = D[y * l + l - 1 - x] - 0.22; if (c < mir) c += (mir - c) * (1 - regard); if (c < 0) c += (-0.38 * (1 - Math.exp(c / 0.38)) - c) * sure;
      if (c > g) { const m = Math.exp(c - g), t = Math.min(1, (c - g) / 0.5) * doux(-1.2, -0.5, c); for (let k = 0; k < 3; k++) { const v = R[k][i] * m; R[k][i] = v + (peau[k] * Math.exp(c) - v) * t; } } } }
  // les joues et la mâchoire : la teinte de la peau, claire ou sombre, jamais celle du décor qui s'y reflète
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = y * l + x, kx = Math.abs(x0 + ((x1 - x0) * (x + 0.5)) / l), ky = y1 - ((y1 - y0) * (y + 0.5)) / h, t = doux(0.028, 0.036, kx) * doux(0.092, 0.084, ky); if (t > 0) { const L = Math.min(Lp * 1.04, 0.3 * R[0][i] + 0.59 * R[1][i] + 0.11 * R[2][i]); for (let k = 0; k < 3; k++) R[k][i] += ((peau[k] * L) / Lp - R[k][i]) * t; } }
  if (longue) { // une longue barbe est pleine : le menton prend la teinte de ses poils, sans les reflets du studio
    const Z2 = []; for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const kx = Math.abs(x0 + ((x1 - x0) * (x + 0.5)) / l), ky = y1 - ((y1 - y0) * (y + 0.5)) / h; if (kx < 0.040 && ky < 0.012 && ky > -0.028) Z2.push(y * l + x); }
    const Lz = (i) => 0.3 * R[0][i] + 0.59 * R[1][i] + 0.11 * R[2][i]; Z2.sort((a, b) => Lz(a) - Lz(b)); const o = Z2.slice((Z2.length * 0.15) | 0, (Z2.length * 0.35) | 0), poil = R.map((a) => o.reduce((s, i) => s + a[i], 0) / o.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = y * l + x, kx = Math.abs(x0 + ((x1 - x0) * (x + 0.5)) / l), ky = y1 - ((y1 - y0) * (y + 0.5)) / h, t = 0.88 * Math.max(doux(0.012, 0.004, ky), doux(0.040, 0.030, ky) * doux(0.030, 0.040, kx)); for (let k = 0; k < 3; k++) R[k][i] += (poil[k] - R[k][i]) * t; }
  }
  // les tempes : de la peau, rien d'autre (ni cheveux, ni contre-jour du studio)
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = y * l + x, kx = Math.abs(x0 + ((x1 - x0) * (x + 0.5)) / l), ky = y1 - ((y1 - y0) * (y + 0.5)) / h, t = Math.max(doux(0.053, 0.058, kx) * doux(0.070, 0.080, ky), doux(0.0485, 0.053, kx) * doux(0.074, 0.084, ky) * doux(0.109, 0.103, ky)); if (t > 0) for (let k = 0; k < 3; k++) R[k][i] += (peau[k] - R[k][i]) * t; }
  // au bord du visage, la photo montre le décor : on y prolonge la joue
  for (let y = 0; y < h; y++) { const ky = y1 - ((y1 - y0) * (y + 0.5)) / h, lim = 0.047 + 0.012 * doux(-0.010, 0.035, ky), a = Math.round(((lim - x0) / (x1 - x0)) * l), z = l - 1 - a; for (let k = 0; k < 3; k++) { let u = 0, v = 0; for (let j = 0; j < 5; j++) { u += R[k][y * l + a - j] / 5; v += R[k][y * l + z + j] / 5; } for (let x = a + 1; x < l; x++) { R[k][y * l + x] = u; R[k][y * l + l - 1 - x] = v; } } }
  let C = aplats(R, l, h, rayon); C = aplats(C, l, h, Math.max(2, rayon - 1)).map((a) => flou(a, l, h, 1));
  const out = new Uint8ClampedArray(n * 4); for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = y * l + x; for (let k = 0; k < 3; k++) out[i * 4 + k] = 255 * srgb(Math.min(1, (C[k][i] / peau[k]) * milieu)); out[i * 4 + 3] = 255; }
  return { data: out, width: l, height: h, peau };
}

/** Les sourcils de chacun, lus sur sa peinture en quatre endroits, du nez vers la tempe : l'épaisseur (% de l'ordinaire), puis la hauteur de la ligne (dixièmes de mm d'écart). */
const SOURCIL = [[0.12, 6.28, 110.18], [0.3, 9.8, 112.92], [0.5, 7.97, 114.87], [0.7, 7.71, 115.64]];
export function sourcilsDe({ data, width: l, height: h }) {
  const { x0, x1, y0, y1 } = TOILE, borner = (v, a, b) => Math.max(a, Math.min(b, v)), E = [], H = [];
  for (const [u, ep, ligne] of SOURCIL) {
    let e = 0, y = 0;
    for (const s of [-1, 1]) {
      const cx = Math.floor(((s * (0.010 + 0.052 * u) - x0) / (x1 - x0)) * l); let m = 0, my = 0;
      for (let j = 0; j < h; j++) { const ky = y1 - (j / h) * (y1 - y0); if (ky <= 0.101 || ky >= 0.128) continue; let v = 0; for (let i = cx - 3; i <= cx + 3; i++) { const o = (j * l + i) * 4; v += (data[o] + data[o + 1] + data[o + 2]) / 21; } v = borner((150 - v) / 110, 0, 1); m += v; my += v * ky; }
      e += (m * (y1 - y0) * 1000) / h / 2; y += m > 0.5 ? ((my / m) * 1000) / 2 : ligne / 2;
    }
    E.push(Math.round(borner((100 * e) / ep, 20, 200))); H.push(Math.round(borner((y - ligne) * 10, -30, 30)));
  }
  return [...E, ...H];
}

/** Le sommet des cheveux (m, repère de la tête) : on monte du front, tant que c'est sombre. null si on ne le trouve pas. */
export function hauteurCheveux({ data, width: w, height: h }, points) {
  const q = (i) => { const p = points[i]; return Array.isArray(p) ? [p[0] * w, p[1] * h] : [p.x * w, p.y * h]; }, a = q(468), b = q(473), e = D / Math.abs(b[0] - a[0]), ox = (a[0] + b[0]) / 2, oy = (a[1] + b[1]) / 2, T = [];
  for (let k = -5; k <= 5; k++) {
    const x = Math.round(ox + (k * 0.0064) / e); if (x < 0 || x >= w) continue; let vu = false, haut = 0, clair = 0;
    for (let y = Math.min(h - 1, Math.round(q(10)[1])); y > 0; y--) { const i = (y * w + x) * 4; if (Math.max(data[i], data[i + 1], data[i + 2]) < 112) { vu = true; haut = y; clair = 0; } else if (vu && ++clair * e > 0.007) break; }
    if (vu) T.push(0.0977 + (oy - haut) * e);
  }
  return T.length > 4 ? +T.sort((u, v) => u - v)[T.length >> 1].toFixed(3) : null;
}

/** Des cheveux noirs (0) ou châtains (2), lus sur le dessus de la tête, sans ses reflets ; null s'ils sont clairs : avatar-photo.js décide. */
export function brunOuNoir({ data, width: w, height: h }, points) {
  const q = (i) => { const p = points[i]; return Array.isArray(p) ? [p[0] * w, p[1] * h] : [p.x * w, p.y * h]; }, a = q(468), b = q(473), e = D / Math.abs(b[0] - a[0]), ox = (a[0] + b[0]) / 2, oy = (a[1] + b[1]) / 2, C = [];
  for (let y = Math.max(0, Math.round(oy - 0.107 / e)); y < oy - 0.082 / e; y += 2) for (let x = Math.max(0, Math.round(ox - 0.035 / e)); x < Math.min(w, ox + 0.035 / e); x += 2) { const i = (y * w + x) * 4; C.push([data[i], data[i + 1], data[i + 2]]); }
  if (C.length < 50) return null; C.sort((u, v) => u[0] + u[1] + u[2] - v[0] - v[1] - v[2]); C.length = Math.round(C.length * 0.7); const m = [0, 1, 2].map((k) => C.reduce((s, c) => s + c[k], 0) / C.length), L = (m[0] + m[1] + m[2]) / 3;
  return L > 40 ? null : (m[0] - m[2]) / (L + 4) > 0.36 ? 2 : 0;
}

/** Tout d'un coup, sur l'appareil : l'image, ses 478 points (lecteur-visage.js) et la barbe qu'on y a lue → le champ `photo` d'une apparence (tete-pate.js). */
export function photoDe(source, { points, w, h }, barbe) {
  const k = Math.min(1, 1100 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, c.width, c.height);
  const pixels = g.getImageData(0, 0, c.width, c.height), haut = hauteurCheveux(pixels, points), r = peinture(pixels, points), d = document.createElement('canvas'); d.width = r.width; d.height = r.height; d.getContext('2d').putImageData(new ImageData(r.data, r.width, r.height), 0, 0);
  return { image: d.toDataURL('image/webp', 0.9), peau: r.peau.map((v) => +v.toFixed(4)), forme: formeDe(points, w, h), sourcils: sourcilsDe(r), barbe, teinteCheveux: brunOuNoir(pixels, points), ...(haut && { haut: Math.min(0.262, haut) }) };
}
