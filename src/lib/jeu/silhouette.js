// Le nouveau corps des joueurs (23/12/2026, Bola : « un rendu un peu Fortnite, […] des formes harmonieuses, un physique
// athlétique, un peu physique Galactik Football » ; « avec des mensurations différentes »).
//
// Le squelette ne change pas : toutes les animations du jeu restent. Ce qui change, c'est la forme autour : chaque pièce est
// resculptée à la pose de liaison (bras écartés), à partir de tables de largeurs et d'épaisseurs, avec trois curseurs :
//   fin    0 → 1 : grand fin, petit fin ;
//   gras   0 → 1 : le ventre, les hanches, les joues ;
//   muscle 0 → 1 : les épaules, les bras, les mollets.
// Et la taille (1 : 1,80 m), qui met tout le joueur à l'échelle. Le maillot devient un vrai vêtement : la manche est coupée,
// évasée, et le bras (la peau) passe dedans.
import * as THREE from 'three';

const borne = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mele = (a, b, t) => a + (b - a) * t;
/** Une table lue avec des raccords ronds. */
const table = (X, Y) => (x) => { if (x <= X[0]) return Y[0]; const n = X.length - 1; if (x >= X[n]) return Y[n]; let i = 0; while (x > X[i + 1]) i++; return mele(Y[i], Y[i + 1], doux(X[i], X[i + 1], x)); };

/** Les curseurs d'un joueur, d'après sa taille (cm) et son poids (kg) ; hors du jeu seulement (tools/), les mesures n'y entrent pas. */
export function gabaritDe(cm, kg) {
  const i = kg / (cm / 100) ** 2, a = (v) => Math.round(v * 100) / 100;
  return { taille: a(borne(cm / 180, 0.92, 1.07)), fin: a(borne((22 - i) / 4)), gras: a(borne((i - 25) / 11)), muscle: a(borne(1 - Math.abs(i - 25) / 5)) };
}
export const GABARIT = { taille: 1, fin: 0, gras: 0, muscle: 0.5, trait: 0 }; // trait : de combien on pousse le dessin (0 : athlétique ; 1 : dessin animé)

const Y = [0.88, 0.98, 1.07, 1.17, 1.27, 1.37, 1.46];
const T = {
  large: table(Y, [0.84, 0.8, 0.79, 0.88, 1.0, 1.025, 1.0]), devant: table(Y, [0.93, 0.81, 0.77, 0.92, 1.08, 1.08, 1.0]), dos: table(Y, [1.04, 0.9, 0.82, 0.92, 1.05, 1.08, 1.02]),
  grasL: table(Y, [0.34, 0.4, 0.38, 0.3, 0.18, 0.07, 0.02]), grasDevant: table(Y, [0.62, 0.88, 0.92, 0.66, 0.34, 0.14, 0.02]), grasDos: table(Y, [0.25, 0.28, 0.26, 0.22, 0.16, 0.1, 0.05]),
  fin: table(Y, [0.93, 0.91, 0.9, 0.89, 0.88, 0.91, 0.94]),
  bras: table([0.19, 0.24, 0.33, 0.42, 0.468, 0.53, 0.6, 0.67, 0.71], [1.06, 1.14, 1.16, 1.08, 1.05, 1.18, 1.12, 1.08, 1.14]),
  muscleBras: table([0.19, 0.25, 0.34, 0.43, 0.53, 0.62], [0.05, 0.14, 0.15, 0.03, 0.09, 0]), grasBras: table([0.19, 0.3, 0.45, 0.55, 0.68], [0.12, 0.3, 0.2, 0.16, 0.03]),
  cuisse: table([0.5, 0.58, 0.7, 0.84], [1.0, 1.04, 0.98, 0.95]), jambe: table([0.1, 0.17, 0.26, 0.36, 0.45, 0.52], [1.0, 0.96, 1.04, 1.14, 1.04, 1.0]), mollet: table([0.16, 0.27, 0.37, 0.47], [0, 0.1, 0.2, 0]),
};
const SEG = (A, B, u, k) => A[k] + (B[k] - A[k]) * u;
const EP = [0.192, 1.426, -0.028], CD = [0.4686, 1.4146, -0.043], PO = [0.681, 1.423, -0.036]; // épaule, coude, poignet
const HA = [0.0914, 0.8755, 0.0176], GE = [0.1251, 0.5193, -0.002], CH = [0.1461, 0.1194, -0.038]; // hanche, genou, cheville

/** Un point du corps d'origine → sa place dans le nouveau, écrite dans o. genre : maillot, bras, short, jambe, pied, cou. */
export function modeler(x, y, z, genre, G, o) {
  const s = x < 0 ? -1 : 1, ax = Math.abs(x); let X = ax, Y1 = y, Z = z;
  if (genre === 'pied') { const k = 1.06 + 0.12 * G.trait; o[0] = s * (0.155 + (ax - 0.155) * k); o[1] = y; o[2] = -0.03 + (z + 0.03) * k; return o; }
  if (genre === 'maillot' || genre === 'bras' || genre === 'short') {
    // le buste
    const f = mele(1, T.fin(y), G.fin) * (1 + G.trait * (0.07 * doux(1.18, 1.32, y) - 0.09 * doux(1.24, 1.12, y) * doux(0.9, 1.0, y))), kx = T.large(y) * f * (1 + 0.035 * G.muscle * doux(1.15, 1.3, y)) + T.grasL(y) * G.gras;
    const kz = (z > 0.005 ? T.devant(y) + T.grasDevant(y) * G.gras : T.dos(y) + T.grasDos(y) * G.gras) * f, cache = genre === 'short' ? 0.95 - 0.15 * doux(0.76, 0.88, y) : 1; // (sous le maillot, le short se serre : il ne perce pas)
    X = ax * kx * cache; const pec = genre === 'maillot' && z > 0 ? (1 - 0.5 * G.gras) * (0.4 + 0.7 * G.muscle) * (0.013 * Math.exp(-(((ax - 0.08) / 0.05) ** 2) - ((y - 1.33) / 0.045) ** 2) - 0.004 * Math.exp(-((ax / 0.012) ** 2) - ((y - 1.32) / 0.06) ** 2) - 0.005 * Math.exp(-(((ax - 0.07) / 0.06) ** 2) - ((y - 1.255) / 0.025) ** 2)) : 0; Z = pec + 0.005 + (z - 0.005) * kz * cache;
    if (G.gras > 0 && z > 0) Y1 = y - 0.03 * G.gras * doux(0.88, 0.98, y) * doux(1.2, 1.02, y) * doux(0.05, 0.11, z); // le ventre tombe un peu
    if (genre === 'maillot') { Y1 -= 0.04 * doux(1.12, 0.93, y);  Z *= 1 + 0.05 * doux(1.0, 0.92, y); } // le maillot descend sur les hanches
    // le bras, autour de son os
    const a = genre === 'bras' ? 1 : genre === 'maillot' ? doux(0.15, 0.225, ax) * doux(1.24, 1.32, y) : 0;
    if (a > 0) {
      const [A, B, u] = ax < CD[0] ? [EP, CD, (ax - EP[0]) / (CD[0] - EP[0])] : [CD, PO, (ax - CD[0]) / (PO[0] - CD[0])], cy = SEG(A, B, u, 1), cz = SEG(A, B, u, 2);
      let k = T.bras(ax) * mele(1, 0.87, G.fin) * (genre === 'bras' ? 0.92 : 0.96) + T.muscleBras(ax) * G.muscle + T.grasBras(ax) * G.gras + 0.12 * G.trait * doux(0.48, 0.54, ax); if (genre === 'bras') { // les muscles : le biceps devant, le triceps derrière, le creux entre les deux, l'avant-bras et ses tendons
        const an = Math.atan2(y - cy, z - cz), F = 1.55 * (0.5 + 0.7 * G.muscle) * (1 - 0.7 * G.gras), lobe = (a0, e) => { const v = Math.cos(an - a0); return v > 0 ? Math.pow(v, e) : 0; }, b = (m, l) => Math.exp(-(((ax - m) / l) ** 2));
        k *= 1 + F * (0.13 * b(0.345, 0.045) * lobe(0.5, 2) + 0.1 * b(0.325, 0.05) * lobe(-2.5, 2) - 0.07 * b(0.35, 0.06) * (lobe(1.9, 8) + lobe(-1, 8)) + 0.12 * b(0.525, 0.04) * lobe(1.1, 2) + 0.08 * b(0.53, 0.045) * lobe(-1.7, 2) - 0.05 * b(0.55, 0.05) * lobe(2.6, 8) + 0.05 * b(0.655, 0.025) * (lobe(-0.9, 14) + lobe(-1.7, 14)));
        k *= 1 - 0.13 * doux(0.375, 0.345, ax); // (sous la manche, le bras se serre)
      } if (genre === 'maillot') k = Math.max(k, 1.04) + 0.17 * doux(0.26, 0.37, ax);
      // le poignet : l'avant-bras et la main se rejoignent sur la même ellipse
      const pg = genre === 'bras' ? 0.92 * doux(0.62, 0.675, ax) * doux(0.745, 0.7, ax) : 0; if (pg > 0) { const r = Math.hypot(y - cy, z - cz) || 1, c = (z - cz) / r, s1 = (y - cy) / r, R = (mele(1, 0.93, G.fin) + 0.1 * G.gras) / Math.hypot(c / 0.0325, s1 / 0.0245); k = mele(k, R / r, pg); }
      const by = cy + (y - cy) * k * (genre === 'maillot' && y < cy ? 1 + 0.12 * doux(0.28, 0.37, ax) : 1), bz = cz + (z - cz) * k;
      X = mele(X, ax, a); Y1 = mele(Y1, by, a); Z = mele(Z, bz, a);
    }
  }
  if (genre === 'short' || genre === 'jambe') {
    const [A, B, u] = y > GE[1] ? [HA, GE, (HA[1] - y) / (HA[1] - GE[1])] : [GE, CH, (GE[1] - y) / (GE[1] - CH[1])], cx = SEG(A, B, u, 0), cz = SEG(A, B, u, 2), l = genre === 'jambe' ? 1 : doux(0.86, 0.7, y);
    let k = (genre === 'short' ? T.cuisse(y) + 0.05 * doux(0.72, 0.58, y) : T.jambe(y)) * mele(1, 0.91, G.fin) + (genre === 'short' ? 0.2 * doux(0.5, 0.7, y) + 0.06 : 0.12) * G.gras + 0.05 * G.muscle + 0.1 * G.trait * doux(0.2, 0.34, y) * doux(0.5, 0.4, y);
    const kz = genre === 'jambe' && z < cz ? k + T.mollet(y) * (0.5 + 0.8 * G.muscle) : k;
    X = mele(X, cx + (ax - cx) * k, l); Z = mele(Z, cz + (z - cz) * kz, l);
    // l'intérieur des cuisses ne se croise pas
    if (genre === 'short') X = Math.max(X, Math.min(ax, 0.012));
  }
  if (genre === 'cou') {
    const c = doux(1.565, 1.525, y) * doux(0.085, 0.05, z), k = 1 + (0.02 + 0.05 * G.muscle + 0.16 * G.gras - 0.08 * G.fin) * c; X = ax * k; Z = -0.005 + (z + 0.005) * k;
    // la tête, un peu plus grande (un petit joueur n'a pas une petite tête)
    const e = doux(1.505, 1.56, y) * (0.035 + 0.12 * G.trait + 0.45 * (1 - G.taille)); X *= 1 + e; Z = -0.005 + (Z + 0.005) * (1 + e); Y1 = 1.53 + (y - 1.53) * (1 + e) + 0.014 * doux(1.47, 1.55, y); // le cou, un peu plus long
  } else if (genre === 'maillot' && y > 1.45 && ax < 0.13) { const k = 1 + (-0.02 + 0.05 * G.muscle + 0.14 * G.gras - 0.06 * G.fin) * doux(1.45, 1.5, y) * doux(0.13, 0.08, ax); X = mele(X, ax * k, 1); Z = mele(Z, -0.005 + (z + 0.005) * k, doux(1.45, 1.5, y)); }
  o[0] = s * X; o[1] = Y1; o[2] = Z; return o;
}

// ── les plis du maillot et du short : larges, francs, taillés comme dans un dessin ──
const crete = (v) => { const t = Math.abs((((v % 1) + 1) % 1) * 2 - 1); return 1 - t * t * (3 - 2 * t); }; // 0 → 1 → 0, sans pointe
/** Le relief du tissu en un point (m), le long de sa normale. */
export function plis(x, y, z, genre) {
  const ax = Math.abs(x);
  if (genre === 'maillot') {
    if (ax > 0.2) { const a = Math.atan2(z + 0.03, y - 1.42); return 0.0022 * crete(ax * 11 + a * 0.35 + 0.2) * doux(0.2, 0.26, ax) * doux(0.375, 0.34, ax); }
    return 0.0016 * crete(y * 7 - ax * 9 + 0.15) * doux(0.06, 0.13, ax) * doux(1.3, 1.15, y) * doux(0.94, 1.02, y);
  }
  if (genre === 'short') { const a = Math.atan2(z - 0.01, ax - 0.11); return 0.0038 * crete((a / (2 * Math.PI)) * 7 + y * 2.2) * doux(0.82, 0.62, y) + 0.0018 * crete(y * 14 + ax * 9) * doux(0.7, 0.8, y); }
  return 0;
}

// ── la géométrie ──
const soudures = new WeakMap();
/** Les sommets posés au même endroit (les coutures du dépliage) : une seule normale pour eux. */
function souder(geo) {
  if (soudures.has(geo)) return soudures.get(geo);
  const p = geo.attributes.position, M = new Map(), w = new Int32Array(p.count), C = [], tol = 2e-4; let n = 0; // (à deux dixièmes de millimètre près)
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], q = v.map((c) => Math.floor(c / tol)); let t = -1;
    for (let a = -1; a <= 1 && t < 0; a++) for (let b = -1; b <= 1 && t < 0; b++) for (let c = -1; c <= 1 && t < 0; c++) for (const k of M.get(`${q[0] + a},${q[1] + b},${q[2] + c}`) ?? []) if (Math.hypot(C[k][0] - v[0], C[k][1] - v[1], C[k][2] - v[2]) < tol) { t = k; break; }
    if (t < 0) { t = n++; C.push(v); const k = q.join(); if (!M.has(k)) M.set(k, []); M.get(k).push(t); } w[i] = t;
  }
  const r = { w, n }; soudures.set(geo, r); return r;
}
/** Les normales lisses d'une géométrie, à travers ses coutures ; `source` : celle dont on lit les coutures. */
export function normales(g, source = g) {
  const { w, n } = souder(source), P = g.attributes.position.array, x = g.index.array, N = new Float32Array(n * 3), out = new Float32Array(g.attributes.position.count * 3);
  for (let t = 0; t < x.length; t += 3) {
    const a = x[t] * 3, b = x[t + 1] * 3, c = x[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const i of [x[t], x[t + 1], x[t + 2]]) { const k = w[i] * 3; N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; }
  }
  for (let i = 0; i < w.length; i++) { const k = w[i] * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; out[i * 3] = N[k] / l; out[i * 3 + 1] = N[k + 1] / l; out[i * 3 + 2] = N[k + 2] / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
/** Coupe une géométrie : garde le côté où f(x, y, z) ≥ 0, le bord net (les triangles traversés sont recoupés). Attributs recopiés à plat. */
export function couper(geo, f) {
  const noms = Object.keys(geo.attributes), src = noms.map((k) => geo.attributes[k]), P = geo.attributes.position, x = geo.index, val = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) val[i] = f(P.getX(i), P.getY(i), P.getZ(i));
  const V = [], cle = new Map(), I = [], si = noms.indexOf('skinIndex'), sw = noms.indexOf('skinWeight');
  const garder = (i) => { if (!cle.has(i)) { cle.set(i, V.length); V.push(src.map((a) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)))); } return cle.get(i); };
  const milieu = (a, b) => { const k = a < b ? `${a}|${b}` : `${b}|${a}`; if (!cle.has(k)) { const t = val[a] / (val[a] - val[b]), A = src.map((q) => Array.from({ length: q.itemSize }, (_, c) => q.getComponent(a, c))), B = src.map((q) => Array.from({ length: q.itemSize }, (_, c) => q.getComponent(b, c)));
    const m = A.map((v, j) => (j === si || j === sw ? (t < 0.5 ? v : B[j]) : v.map((e, c) => e + (B[j][c] - e) * t))); cle.set(k, V.length); V.push(m); } return cle.get(k); };
  for (let t = 0; t < x.count; t += 3) {
    const T3 = [x.getX(t), x.getX(t + 1), x.getX(t + 2)], poly = [];
    for (let e = 0; e < 3; e++) { const a = T3[e], b = T3[(e + 1) % 3]; if (val[a] >= 0) poly.push(garder(a)); if (val[a] >= 0 !== val[b] >= 0) poly.push(milieu(a, b)); }
    for (let k = 2; k < poly.length; k++) I.push(poly[0], poly[k - 1], poly[k]);
  }
  const g = new THREE.BufferGeometry();
  noms.forEach((k, j) => { const n = src[j].itemSize, A = k === 'skinIndex' ? new Uint8Array(V.length * n) : new Float32Array(V.length * n); V.forEach((v, i) => A.set(v[j], i * n)); g.setAttribute(k, new THREE.BufferAttribute(A, n)); });
  g.setIndex(I); return g;
}
/** Le tissu d'origine sans ses plis : chaque point va vers la moyenne de ses voisins, le bord ne bouge pas. */
export function defroisser(geo, passes, ourlet) {
  const { w, n } = souder(geo), P = geo.attributes.position, x = geo.index, p = new Float64Array(n * 3), V = Array.from({ length: n }, () => new Set()), ar = new Map(), fixe = new Uint8Array(n);
  for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) p[w[i] * 3 + k] = P.getComponent(i, k);
  for (let t = 0; t < x.count; t += 3) for (let e = 0; e < 3; e++) { const a = w[x.getX(t + e)], b = w[x.getX(t + ((e + 1) % 3))]; V[a].add(b); V[b].add(a); const c = a < b ? a * n + b : b * n + a; ar.set(c, (ar.get(c) ?? 0) + 1); }
  for (const [c, m] of ar) if (m === 1) { fixe[Math.floor(c / n)] = 1; fixe[c % n] = 1; }
  for (let r = 0; r < passes * 2; r++) { const o = p.slice(); for (let i = 0; i < n; i++) { const k = (r % 2 ? -0.52 : 0.5) * doux(ourlet, ourlet + 0.05, o[i * 3 + 1]) * doux(1.45, 1.42, o[i * 3 + 1]); if (fixe[i] || !k) continue; for (let c = 0; c < 3; c++) { let s = 0; for (const j of V[i]) s += o[j * 3 + c]; p[i * 3 + c] = o[i * 3 + c] + k * (s / V[i].size - o[i * 3 + c]); } } } // (Taubin : lissé sans rétrécir ; l'ourlet et le col restent)
  const g = new THREE.BufferGeometry(), A = new Float32Array(P.count * 3); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]);
  for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) A[i * 3 + k] = p[w[i] * 3 + k]; g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setIndex(geo.index); return g;
}
/** Chaque triangle coupé en quatre, les milieux bombés selon les normales (tessellation de Phong) : le contour n'a plus d'angles. */
export function affiner(geo) {
  const { w } = souder(geo), P = geo.attributes.position, x = geo.index, src = Object.entries(geo.attributes).filter(([k]) => k !== 'normal'), n = P.count, V = src.map(([, a]) => Array.from({ length: n * a.itemSize }, (_, i) => a.array[i])), M = new Map(), I = [];
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => P.getComponent((i / 3) | 0, i % 3)), 3)); h.setIndex(geo.index); const N = normales(h, geo).attributes.normal.array;
  // (un bord libre reste droit : le tissu ne remonte pas sur la peau)
  const vus = new Map(); for (let t = 0; t < x.count; t += 3) for (let e = 0; e < 3; e++) { const a = w[x.getX(t + e)], b = w[x.getX(t + ((e + 1) % 3))], c = a < b ? `${a}|${b}` : `${b}|${a}`; vus.set(c, (vus.get(c) ?? 0) + 1); }
  let c = n; const iS = src.findIndex(([k]) => k === 'skinIndex'), iP = src.findIndex(([k]) => k === 'skinWeight');
  const milieu = (a, b) => {
    const k = a < b ? `${a}|${b}` : `${b}|${a}`; if (M.has(k)) return M.get(k);
    const libre = vus.get(w[a] < w[b] ? `${w[a]}|${w[b]}` : `${w[b]}|${w[a]}`) === 1;
    src.forEach(([nom, q], j) => {
      const t = q.itemSize, A = V[j]; if (j === iS || j === iP) return;
      for (let e = 0; e < t; e++) A.push((A[a * t + e] + A[b * t + e]) / 2);
      if (nom === 'position' && !libre) { const d = [0, 1, 2].map((e) => A[b * 3 + e] - A[a * 3 + e]), da = d[0] * N[a * 3] + d[1] * N[a * 3 + 1] + d[2] * N[a * 3 + 2], db = -(d[0] * N[b * 3] + d[1] * N[b * 3 + 1] + d[2] * N[b * 3 + 2]); for (let e = 0; e < 3; e++) A[c * 3 + e] -= 0.17 * (da * N[a * 3 + e] + db * N[b * 3 + e]) * 0.75; }
    });
    // les os : les quatre qui pèsent le plus, des deux bouts réunis
    if (iS >= 0) { const O = new Map(); for (const v of [a, b]) for (let e = 0; e < 4; e++) { const p = src[iP][1].normalized ? src[iP][1].getComponent(0, 0) * 0 + V[iP][v * 4 + e] : V[iP][v * 4 + e]; if (p) O.set(V[iS][v * 4 + e], (O.get(V[iS][v * 4 + e]) ?? 0) + p); } const L = [...O].sort((u, v) => v[1] - u[1]).slice(0, 4), s = L.reduce((u, v) => u + v[1], 0) || 1, un = [0, 1, 2, 3].reduce((u, e) => u + V[iP][a * 4 + e], 0); /* des poids entiers dont la somme reste pleine : sinon le point glisse vers l'origine */ const E = !(src[iP][1].array instanceof Float32Array), Q = [0, 1, 2, 3].map((e) => { const v = ((L[e]?.[1] ?? 0) / s) * un; return E ? Math.round(v) : v; }); Q[0] += un - Q[0] - Q[1] - Q[2] - Q[3]; for (let e = 0; e < 4; e++) { V[iS].push(L[e]?.[0] ?? 0); V[iP].push(Q[e]); } }
    M.set(k, c); return c++;
  };
  for (let t = 0; t < x.count; t += 3) { const a = x.getX(t), b = x.getX(t + 1), d = x.getX(t + 2), ab = milieu(a, b), bd = milieu(b, d), da = milieu(d, a); I.push(a, ab, da, ab, b, bd, da, bd, d, ab, bd, da); }
  const g = new THREE.BufferGeometry(); src.forEach(([k, q], j) => g.setAttribute(k, new THREE.BufferAttribute(new q.array.constructor(V[j]), q.itemSize, q.normalized))); g.setIndex(I); return normales(g, g);
}
const lissees = new WeakMap();
/** Les normales de la source, les mêmes de part et d'autre d'une couture : un pli ne l'ouvre pas. */
function lisses(geo) { if (!lissees.has(geo)) { const n = geo.attributes.position.count, p = new Float32Array(n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = geo.attributes.position.getComponent(i, k); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(geo.index); lissees.set(geo, normales(g, geo).attributes.normal); } return lissees.get(geo); }
/** Une pièce resculptée pour un gabarit (les autres attributs sont partagés avec la source). */
export function sculpter(geo, genre, G) {
  const g = new THREE.BufferGeometry(), P = geo.attributes.position, n = P.count, p = new Float32Array(n * 3), o = [0, 0, 0], S = lisses(geo);
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') g.setAttribute(k, geo.attributes[k]);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = plis(x, y, z, genre); modeler(x, y, z, typeof genre === 'function' ? genre(x, y, z) : genre, G, o);
    p[i * 3] = o[0] + S.getX(i) * d; p[i * 3 + 1] = o[1] + S.getY(i) * d; p[i * 3 + 2] = o[2] + S.getZ(i) * d;
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(geo.index); return normales(g, geo);
}
/** Les épaules : la clavicule plus longue écarte les bras, sans toucher aux gestes. */
export function carrer(os, G) { const k = 1.09 + 0.05 * G.muscle + 0.04 * G.gras - 0.05 * G.fin + 0.07 * G.trait; for (const c of ['left', 'right']) os[c + 'arm']?.position.multiplyScalar(k); }
