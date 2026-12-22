// Les arbres du mode histoire (22/12/2026, Ilyes : « une grosse passe […] sur les arbres »).
//
// Un arbre est un tronc qui fourche et des touffes de feuilles : de petites cartes découpées, tournées vers le dehors,
// éclairées comme une seule boule (leurs normales partent du cœur de l'arbre). Quelques centaines de triangles de près,
// une quarantaine de loin. Le vent les balance, et le soleil passe au travers quand on le regarde en face.
//
//   planche()        une seule image pour tout ce qui pousse, peinte ici : r, la clarté ; v, ce qui a jauni ; a, la découpe.
//                    Ses petites tailles gardent la même part de feuilles, sinon un arbre s'effeuillerait en s'éloignant.
//   essences(monde)  ce qui pousse là-bas : en décembre à Roubaix, un arbre sur quatre est nu ; à Tokyo, des ginkgos d'or.
import * as THREE from 'three';
import { alea, toile } from './matieres.js';

// ───────────────────────────────────────────────────────────────── la planche
const C = 256, CASES = { feuilles: 0, claires: 1, rameaux: 2, ecorce: 3, palme: 4, fines: 5, herbe: 6, ginkgo: 7 };
let PLANCHE = null;
export function planche() {
  if (PLANCHE) return PLANCHE; const L = C * 4, H = C * 2, [, x] = toile(L, H), r = alea(41);
  const encre = (clair, jaune) => `rgb(${Math.round(clair * 255)},${Math.round(jaune * 255)},0)`;
  const case_ = (k, f) => { x.save(); x.beginPath(); x.rect((k % 4) * C, (k >> 2) * C, C, C); x.clip(); x.translate((k % 4) * C + C / 2, (k >> 2) * C + C / 2); f(); x.restore(); };
  /** Une feuille : pointue, une nervure claire, une moitié plus sombre que l'autre. */
  const feuille = (X, Y, l, a, clair, jaune, gras = 0.42) => {
    x.save(); x.translate(X, Y); x.rotate(a); const w = l * gras, moitie = (s, k) => { x.fillStyle = encre(Math.min(1, clair * k), jaune); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * 0.42, s * w * 1.25, l, 0); x.lineTo(0, 0); x.fill(); };
    moitie(1, 0.84); moitie(-1, 1.08); x.strokeStyle = encre(Math.min(1, clair * 1.3), jaune); x.lineWidth = Math.max(1, l * 0.04); x.beginPath(); x.moveTo(0, 0); x.lineTo(l * 0.9, 0); x.stroke(); x.restore();
  };
  /** Une touffe : les feuilles du fond sombres, celles de devant claires, qui rayonnent du cœur. */
  const touffe = (n, l, R, gras, jaune, trous = 0) => { for (let k = 0; k < n; k++) { const u = k / n, a = r() * 6.283, d = Math.sqrt(trous + r() * (1 - trous)) * R, dir = a + (r() - 0.5) * 1.7; feuille(Math.cos(a) * d - Math.cos(dir) * l * 0.4, Math.sin(a) * d - Math.sin(dir) * l * 0.4, l * (0.7 + r() * 0.6), dir, 0.34 + 0.62 * u * (0.72 + r() * 0.28), r() < jaune ? 0.4 + r() * 0.6 : r() * 0.25, gras); } };
  case_(CASES.feuilles, () => touffe(190, 34, C * 0.39, 0.44, 0.16));
  case_(CASES.fines, () => touffe(330, 22, C * 0.41, 0.40, 0.14));
  /** Des rameaux : une tige qui se divise, trois fois. */
  const rameau = (X, Y, a, l, e, n, clair, feuillage) => {
    const X2 = X + Math.cos(a) * l, Y2 = Y + Math.sin(a) * l; x.strokeStyle = encre(clair, 0); x.lineWidth = e; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo((X + X2) / 2 + (r() - 0.5) * l * 0.25, (Y + Y2) / 2 + (r() - 0.5) * l * 0.25, X2, Y2); x.stroke();
    if (feuillage && n < 2) for (let k = 0; k < feuillage; k++) { const t = r(); feuille(X + (X2 - X) * t, Y + (Y2 - Y) * t, 24 + r() * 12, a + (r() - 0.5) * 2.4, 0.5 + r() * 0.5, 0.45 + r() * 0.55); }
    if (n > 0) for (let k = 0; k < (n > 1 ? 4 : 3); k++) { const t = 0.35 + (k / 3) * 0.65; rameau(X + (X2 - X) * t, Y + (Y2 - Y) * t, a + (k % 2 ? 1 : -1) * (0.35 + r() * 0.45), l * (0.5 + r() * 0.16), Math.max(1.6, e * 0.62), n - 1, clair, feuillage); }
  };
  case_(CASES.claires, () => { for (let k = 0; k < 6; k++) rameau(0, 0, (k / 6) * 6.283 + r() * 0.6, C * 0.24, 4.4, 2, 0.35, 3); });
  case_(CASES.rameaux, () => { for (const a of [-1.57, -1.2, -1.95]) rameau(a === -1.57 ? 0 : (a + 1.57) * 10, C * 0.49, a, C * 0.52, 5.4, 3, 0.55, 0); });
  // l'écorce : des sillons debout (elle occupe toute sa case, pleine)
  case_(CASES.ecorce, () => { x.fillStyle = encre(0.62, 0); x.fillRect(-C / 2, -C / 2, C, C); for (let k = 0; k < 240; k++) { const X = (r() - 0.5) * C, Y = (r() - 0.5) * C * 1.3, h = 20 + r() * 70; x.strokeStyle = encre(r() < 0.6 ? 0.28 + r() * 0.25 : 0.75 + r() * 0.25, 0); x.lineWidth = 1 + r() * 4; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + (r() - 0.5) * 14, Y + h / 2, X + (r() - 0.5) * 8, Y + h); x.stroke(); } });
  // une palme, debout dans sa case : la nervure, et ses folioles serrées
  case_(CASES.palme, () => { for (let k = 0; k < 46; k++) { const t = k / 45, Y = C * 0.49 - t * C * 0.9, l = C * 0.46 * Math.sin(Math.min(1, 0.16 + t * 1.02) * 2.72) + 8; for (const s of [-1, 1]) feuille(0, Y, l, s > 0 ? -0.62 - t * 0.55 : Math.PI + 0.62 + t * 0.55, 0.5 + r() * 0.42, r() < 0.1 ? 0.7 : 0.1, 0.075); } x.strokeStyle = encre(0.95, 0.6); x.lineWidth = 4; x.beginPath(); x.moveTo(0, C * 0.5); x.lineTo(0, -C * 0.42); x.stroke(); });
  // des brins d'herbe, qui partent du bas
  case_(CASES.herbe, () => { for (let k = 0; k < 74; k++) { const X = (r() - 0.5) * C * 0.72, h = C * (0.42 + r() * 0.5), p = (X / C) * 90 + (r() - 0.5) * 46, w = 3.4 + r() * 3, clair = 0.35 + 0.6 * (k / 74); x.fillStyle = encre(clair, r() < 0.2 ? 0.8 : r() * 0.3); x.beginPath(); x.moveTo(X - w, C * 0.5); x.quadraticCurveTo(X, C * 0.5 - h * 0.6, X + p, C * 0.5 - h); x.quadraticCurveTo(X + w * 0.6, C * 0.5 - h * 0.55, X + w, C * 0.5); x.fill(); } });
  // le ginkgo : de petits éventails
  case_(CASES.ginkgo, () => { const n = 170; for (let k = 0; k < n; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * C * 0.39, dir = r() * 6.283, l = 17 + r() * 9; x.fillStyle = encre(0.42 + 0.55 * (k / n) * (0.75 + r() * 0.25), 0.3 + r() * 0.5); x.beginPath(); x.moveTo(Math.cos(a) * d, Math.sin(a) * d); x.arc(Math.cos(a) * d, Math.sin(a) * d, l, dir - 0.95, dir + 0.95); x.fill(); } });
  // hors des feuilles, la couleur moyenne de la case (les petites tailles ne doivent pas noircir leurs bords)
  const d = x.getImageData(0, 0, L, H).data, moyenne = Array.from({ length: 8 }, () => [0, 0, 1e-6]), ou = (i, l) => ((i / l | 0) < l / 4 ? 0 : 4) + ((i % l) / (l / 4) | 0);
  for (let i = 0; i < L * H; i++) if (d[i * 4 + 3] > 200) { const m = moyenne[ou(i, L)]; m[0] += d[i * 4]; m[1] += d[i * 4 + 1]; m[2]++; }
  let A = new Uint8Array(L * H * 4); for (let i = 0; i < L * H; i++) { const m = moyenne[ou(i, L)], a = d[i * 4 + 3], k = a / 255; A[i * 4] = d[i * 4] * k + (m[0] / m[2]) * (1 - k); A[i * 4 + 1] = d[i * 4 + 1] * k + (m[1] / m[2]) * (1 - k); A[i * 4 + 3] = a; }
  const SEUIL = 128, part = (B, l, h, k, s) => { const w = l / 4, o = (k >> 2) * w * l + (k % 4) * w; let n = 0; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) if (B[(o + j * l + i) * 4 + 3] * s >= SEUIL) n++; return n / (w * w); }, voulu = Array.from({ length: 8 }, (_, k) => part(A, L, H, k, 1));
  const tailles = [{ data: A, width: L, height: H }]; let l = L, h = H;
  while (l > 1) {
    const l2 = Math.max(1, l >> 1), h2 = Math.max(1, h >> 1), B = new Uint8Array(l2 * h2 * 4);
    for (let j = 0; j < h2; j++) for (let i = 0; i < l2; i++) { const o = (j * l2 + i) * 4, j2 = Math.min(h - 1, j * 2 + 1), i2 = i * 2 + 1, P = [(j * 2 * l + i * 2) * 4, (j * 2 * l + i2) * 4, (j2 * l + i * 2) * 4, (j2 * l + i2) * 4]; for (let v = 0; v < 4; v++) B[o + v] = (A[P[0] + v] + A[P[1] + v] + A[P[2] + v] + A[P[3] + v]) / 4; }
    if (l2 >= 16) for (let k = 0; k < 8; k++) if (voulu[k] < 0.999) { let a = 0.6, b = 6; for (let n = 0; n < 9; n++) { const s = (a + b) / 2; if (part(B, l2, h2, k, s) < voulu[k]) a = s; else b = s; } const w = l2 / 4, o = (k >> 2) * w * l2 + (k % 4) * w; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const q = (o + j * l2 + i) * 4 + 3; B[q] = Math.min(255, B[q] * b); } }
    tailles.push({ data: B, width: l2, height: h2 }); A = B; l = l2; h = h2;
  }
  const t = new THREE.DataTexture(tailles[0].data, L, H); t.mipmaps = tailles; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = false; t.anisotropy = 4; t.needsUpdate = true; return (PLANCHE = t);
}

// ───────────────────────────────────────────────────────────────── la couture d'un arbre (un mètre de haut, mis à l'échelle)
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
class Plant {
  constructor() { this.P = []; this.N = []; this.U = []; this.K = []; this.I = []; }
  /** Un sommet ; k : [clarté (l'ombre du dedans), ce que le vent emporte, 1 si c'est du bois]. */
  v(p, n, u, v, k) { this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(u, v); this.K.push(...k); return this.P.length / 3 - 1; }
  /** Une carte : le centre, ses deux demi-axes, sa case ; normale(point) et clarté(point) la font appartenir à l'arbre. */
  carte(c, d, h, cas, normale, clarte, vent) {
    const u0 = (cas % 4) / 4, v0 = (cas >> 2) / 2, e = 0.004, l = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = c.clone().addScaledVector(d, a).addScaledVector(h, b); l.push(this.v(p, normale(p), u0 + (a > 0 ? 0.25 - e : e), v0 + (b > 0 ? e : 0.5 - e), [clarte(p), vent, 0])); } this.I.push(l[0], l[1], l[2], l[0], l[2], l[3]);
  }
  /** Un tube qui passe par des points, de rayons r : tronc, branches. */
  tube(pts, r, n = 6, vent = 0) {
    let avant = null, s = 0; const u0 = 0.75, L = pts.length, X = v3(1, 0, 0), T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
    for (let k = 0; k < L; k++) {
      T.subVectors(pts[Math.min(L - 1, k + 1)], pts[Math.max(0, k - 1)]).normalize(); A.crossVectors(T, Math.abs(T.x) > 0.9 ? v3(0, 0, 1) : X).normalize(); B.crossVectors(T, A); if (k) s += pts[k].distanceTo(pts[k - 1]); const rang = [];
      for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, d = A.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); rang.push(this.v(pts[k].clone().addScaledVector(d, r[k]), d, u0 + 0.01 + (i / n) * 0.23, 0.02 + ((s * 0.9) % 0.46), [0.55 + 0.45 * Math.min(1, pts[k].y * 2.2), vent * (k / (L - 1)), 1])); }
      if (avant) for (let i = 0; i < n; i++) this.I.push(avant[i], rang[i], rang[i + 1], avant[i], rang[i + 1], avant[i + 1]); avant = rang;
    }
  }
  geometrie() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.K, 3)); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
}
/** Les touffes de chaque silhouette : [x, y, z, rayon, étirement]. */
const SILHOUETTES = {
  rond: (r) => { const T = [[0, 0.69, 0, 0.235, 0.92]]; for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + r() * 0.6, d = 0.185 + r() * 0.05; T.push([Math.sin(a) * d, 0.52 + r() * 0.14, Math.cos(a) * d, 0.145 + r() * 0.045, 0.9]); } T.push([0.075, 0.855, -0.03, 0.14, 0.9], [-0.08, 0.82, 0.05, 0.13, 0.9]); return T; },
  haut: () => [[0.01, 0.3, 0, 0.115, 1.3], [-0.02, 0.45, 0.015, 0.14, 1.25], [0.02, 0.62, -0.01, 0.13, 1.3], [0, 0.78, 0.01, 0.1, 1.4], [0, 0.92, 0, 0.055, 1.6]],
  large: (r) => { const T = [[0, 0.74, 0, 0.23, 0.6], [0.06, 0.86, 0.03, 0.17, 0.6]]; for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283 + r() * 0.5, d = 0.32 + r() * 0.1; T.push([Math.sin(a) * d, 0.62 + r() * 0.12, Math.cos(a) * d, 0.17 + r() * 0.05, 0.62]); } return T; },
  evase: (r) => { const T = [[0, 0.62, 0, 0.17, 1.1], [0.02, 0.82, 0.01, 0.17, 1]]; for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + r() * 0.5, h = 0.5 + (k % 2) * 0.2; T.push([Math.sin(a) * (0.1 + h * 0.14), h, Math.cos(a) * (0.1 + h * 0.14), 0.125 + r() * 0.03, 1.1]); } T.push([0, 0.94, 0, 0.09, 1.1]); return T; },
};
/** Tronc, charpente, et les bouts des branches (pour y accrocher feuilles ou rameaux). */
function charpente(E, r, T, haut, n, epais = 1) {
  const pied = haut ? 0.2 : 0.33, tronc = [v3(0, -0.02, 0), v3(0.004, 0.05, 0), v3(0.012, pied * 0.6, 0.006), v3(0.014, pied, 0.008)]; if (haut) tronc.push(v3(0, 0.6, 0), v3(0, 0.88, 0)); E.tube(tronc, (haut ? [0.026, 0.016, 0.0135, 0.012, 0.008, 0.003] : [0.04, 0.0235, 0.019, 0.017]).map((q) => q * epais), n);
  if (!haut) for (const [x, y, z, t] of T) { const a = tronc[3].clone().lerp(v3(0, pied + 0.1, 0), r()), b = v3(x, y - t * 0.2, z), m = a.clone().lerp(b, 0.5).add(v3(x * 0.16, -0.03, z * 0.16)); E.tube([a, m, b], [0.0125 * epais, 0.008 * epais, 0.003], Math.max(3, n - 2), 0.35); }
}
/** Un arbre en feuilles. cartes : combien par touffe ; cas : ses feuilles. */
function feuillu(graine, forme, cas, { cartes = 13, bois = 6, taille = 1, epais = 1 } = {}) {
  const r = alea(graine), E = new Plant(), T = SILHOUETTES[forme](r), haut = forme === 'haut'; if (bois) charpente(E, r, bois > 4 ? T : T.slice(0, 3), haut, bois, epais);
  let y0 = 0, n0 = 0; for (const [, y, , t] of T) { y0 += y * t; n0 += t; } const coeur = v3(0, y0 / n0 - 0.06, 0), dem = haut ? 0.42 : 0.34, q = new THREE.Vector3();
  const normale = (p) => { q.subVectors(p, coeur); if (haut) q.y *= 0.3; return q.clone().normalize().multiplyScalar(0.86).add(v3(0, 0.24, 0)).normalize(); };
  const clarte = (p) => { q.subVectors(p, coeur); return Math.max(0.12, Math.min(1, 0.36 + 0.42 * Math.min(1, q.length() / dem) + 0.34 * (q.y / dem))); };
  const N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), O = v3(0, 1, 0);
  for (const [x, y, z, t, e] of T) for (let k = 0; k < cartes; k++) {
    // les cartes couvrent la touffe (une spirale), un peu penchées, tournées au hasard ; une sur quatre la traverse
    const u = (k + 0.5) / cartes, a = k * 2.39996 + r() * 0.7, h = 1 - 2 * u, s = Math.sqrt(1 - h * h); N.set(Math.sin(a) * s, h, Math.cos(a) * s); const c = v3(x + N.x * t * 0.72, y + N.y * t * 0.72 * e, z + N.z * t * 0.72); if (k % 4 === 3) N.set(r() - 0.5, r() * 0.3, r() - 0.5).normalize(); else N.addScaledVector(v3(r() - 0.5, r() - 0.5, r() - 0.5), 1.1).normalize();
    A.crossVectors(Math.abs(N.y) > 0.95 ? v3(1, 0, 0) : O, N).normalize(); B.crossVectors(N, A); const w = r() * 6.283, d = A.clone().multiplyScalar(Math.cos(w)).addScaledVector(B, Math.sin(w)), g = A.multiplyScalar(-Math.sin(w)).addScaledVector(B, Math.cos(w)), l = t * (0.72 + r() * 0.22) * taille; E.carte(c, d.multiplyScalar(l), g.clone().multiplyScalar(l), cas, normale, clarte, 1);
  }
  return E.geometrie();
}
/** Un arbre nu : les branches, et de fins rameaux au bout. */
function nu(graine, n = 6) {
  const r = alea(graine), E = new Plant(), T = SILHOUETTES.rond(r), clair = () => 1, bouts = []; charpente(E, r, T, false, n);
  const pousser = (a, dir, l, e, k) => { const b = a.clone().addScaledVector(dir, l), m = a.clone().lerp(b, 0.5).add(v3((r() - 0.5) * l * 0.3, (r() - 0.3) * l * 0.2, (r() - 0.5) * l * 0.3)); if (n > 4 || k) E.tube([a, m, b], [e, e * 0.75, e * 0.45], Math.max(3, n - 3), 0.7); bouts.push([a, b, dir]); if (k) for (let i = 0; i < 2; i++) pousser(a.clone().lerp(b, 0.55 + r() * 0.4), dir.clone().add(v3((r() - 0.5) * 1.5, (r() - 0.2) * 0.7, (r() - 0.5) * 1.5)).normalize(), l * 0.62, e * 0.6, k - 1); };
  for (const [x, y, z, t] of T) { const b = v3(x, y - t * 0.2, z); for (let i = 0; i < 2; i++) pousser(b, v3(x * 2.4 + (r() - 0.5) * 0.8, 0.75 + r() * 0.4, z * 2.4 + (r() - 0.5) * 0.8).normalize(), 0.13 + r() * 0.05, 0.0055, n > 4 ? 1 : 0); }
  const O = v3(0, 1, 0); for (const [a, b, dir] of bouts) for (const s of n > 4 ? [0, 1] : [0]) { const d = new THREE.Vector3().crossVectors(dir, O); if (d.lengthSq() < 1e-4) d.set(1, 0, 0); d.normalize().applyAxisAngle(dir, s * 1.57 + r()); const l = 0.105 + r() * 0.03, c = a.clone().lerp(b, 0.4).addScaledVector(dir, l * 0.86); E.carte(c, d.multiplyScalar(l * 0.92), dir.clone().multiplyScalar(l), CASES.rameaux, () => dir.clone().add(O).normalize(), clair, 1); }
  // (les rameaux sont du bois : la couleur des feuilles ne les regarde pas)
  for (let k = 2; k < E.K.length; k += 3) E.K[k] = 1; return E.geometrie();
}
/** Un cocotier (Rio) : un tronc penché, des palmes en arc qui retombent. */
function palmier(graine, n = 17, seg = 5) {
  const r = alea(graine), E = new Plant(), tronc = (s) => v3(0.11 * s * s, 0.8 * s, 0.03 * s * s), O = v3(0, 1, 0), haut = tronc(1); const pts = [], ra = []; for (let k = 0; k <= seg + 1; k++) { pts.push(tronc(k / (seg + 1))); ra.push(k ? 0.0165 - (k / (seg + 1)) * 0.006 : 0.027); } E.tube(pts, ra, seg > 3 ? 7 : 4, 0.4);
  for (let k = 0; k < n; k++) {
    const a = k * 2.39996 + r() * 0.3, monte = 0.95 - (k / n) * 1.25, L = 0.29 + r() * 0.06, d = v3(Math.sin(a), 0, Math.cos(a)), w = v3(d.z, 0, -d.x), at = (s) => haut.clone().addScaledVector(d, L * s * (1 - 0.12 * s)).add(v3(0, L * (monte * s - 1.02 * s * s), 0)); let avant = null; const u0 = 0, v0 = 0.5, torsion = (r() - 0.5) * 0.5;
    for (let i = 0; i <= seg; i++) { const s = i / seg, p = at(s), lg = 0.082, no = v3(d.x * 0.3 * (s + 0.4), 1, d.z * 0.3 * (s + 0.4)).normalize(), c = w.clone().addScaledVector(O, torsion * s - 0.32), e = w.clone().negate().addScaledVector(O, -torsion * s - 0.32), rang = [p.clone().addScaledVector(e, lg), p, p.clone().addScaledVector(c, lg)].map((q, j) => E.v(q, no.clone().addScaledVector(w, (j - 1) * 0.45).normalize(), u0 + 0.004 + (j / 2) * 0.242, v0 + 0.496 - s * 0.492, [0.52 + 0.48 * s, 0.4 + s, 0])); if (avant) for (const j of [0, 1]) E.I.push(avant[j], avant[j + 1], rang[j + 1], avant[j], rang[j + 1], rang[j]); avant = rang; }
  }
  return E.geometrie();
}

// ───────────────────────────────────────────────────────────────── ce qui pousse dans chaque monde
/**
 * Les essences d'un monde : { part (sur 1), haut (elle remplace les conifères et peupliers de la carte), pres, loin (les
 * deux maillages, à faire), teintes, e (la taille) }. fin : l'appareil dessine beaucoup.
 */
export function essences(monde, fin) {
  const c = fin ? 16 : 11, b = fin ? 7 : 5, k = CASES, f = (g, forme, cas, o = {}) => ({ pres: () => feuillu(g, forme, cas, { cartes: c, bois: b, ...o }), loin: () => feuillu(g, forme, cas, { cartes: 4, bois: 3, taille: 1.45, ...o, ...(o.loin ?? {}) }) });
  if (monde === 'rio') return [
    { part: 0.44, teintes: ['#3f6a28', '#4d7a2e', '#37602a', '#5b8332'], e: 1.1, ...f(5, 'large', k.feuilles, { epais: 1.35 }) }, { part: 0.18, teintes: ['#4d7a2e', '#6a8f38', '#3f6a28'], e: 1, ...f(3, 'rond', k.fines) },
    { part: 0.38, haut: true, teintes: ['#5f8a35', '#547d30', '#6f943d'], e: 1.12, pres: () => palmier(7, fin ? 19 : 15, 5), loin: () => palmier(7, 11, 2) }];
  if (monde === 'tokyo') return [
    { part: 0.46, haut: true, teintes: ['#e2ae1f', '#d99b17', '#edbf35', '#c9931c'], e: 1.05, ...f(9, 'evase', k.ginkgo) }, { part: 0.34, teintes: ['#4c6b2a', '#5a7830', '#3f5c28'], e: 1, ...f(3, 'rond', k.fines) }, { part: 0.2, teintes: ['#b0551f', '#c26a24', '#9a4320'], e: 0.9, ...f(6, 'evase', k.feuilles) }];
  return [
    { part: 0.4, teintes: ['#5f7a2c', '#6f8432', '#55702a', '#7d8a35'], e: 1.08, ...f(3, 'rond', k.feuilles) }, { part: 0.18, teintes: ['#c07a22', '#a9611f', '#cf9430', '#b58a2a'], e: 1, ...f(8, 'rond', k.claires, { taille: 1.12 }) },
    { part: 0.18, teintes: ['#c98f24', '#b9761f', '#8f8a30'], e: 1, ...f(6, 'evase', k.feuilles) }, { part: 0.24, teintes: ['#ffffff'], e: 1.05, pres: () => nu(4, fin ? 7 : 6), loin: () => nu(4, 4) }, { part: 0, haut: true, teintes: ['#5d6f2c', '#6d7a30', '#8a7f2c'], e: 1.1, ...f(5, 'haut', k.fines) }];
}
const ECORCES = { nord: [0.27, 0.225, 0.18], rio: [0.34, 0.29, 0.225], tokyo: [0.24, 0.205, 0.17] };
/** La matière de tout ce qui pousse. U : la lumière (lumiere.js, à poser ensuite par eclairer) ; decoupe : l'image finale lisse les bords (msaa). */
export function matiereArbres(U, monde, { decoupe = false } = {}) {
  const mat = new THREE.MeshLambertMaterial({ map: planche(), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true }); mat.alphaToCoverage = decoupe; const E = ECORCES[monde].map((q) => q.toFixed(3)).join(', ');
  mat.onBeforeCompile = (s) => {
    s.uniforms.uVent = U.uVent; s.uniforms.uT = U.uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFe, vTe; uniform float uVent; uniform float uT;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvFe = color; vTe = vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvTe = instanceColor.rgb;\n#endif')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { float ph = 0.;
        #ifdef USE_INSTANCING
        ph = instanceMatrix[3][0] * .13 + instanceMatrix[3][2] * .17;
        #endif
        float b = color.g * uVent; transformed.xz += (vec2(sin(uT * 1.1 + ph) + .5 * sin(uT * 2.3 + ph * 1.9), cos(uT * .9 + ph * 1.3)) * .011 * position.y + vec2(sin(uT * 4.6 + position.y * 60. + ph), cos(uT * 4. + position.x * 55. + ph)) * .0024) * b; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFe, vTe;')
      // (la découpe reste nette de près : on resserre le bord de la feuille à la largeur d'un pixel)
      .replace('#include <map_fragment>', `
      // tout contre l'œil, l'arbre s'efface en pointillé : il ne cache jamais le joueur
      { float dO = length(vMo - cameraPosition); if (dO < 3.) { vec2 g = floor(mod(gl_FragCoord.xy, 4.)); float s4 = mod(g.x * 5. + g.y * 7. + floor(g.x * .5) * 3. + floor(g.y * .5) * 6., 16.) / 16.; if (smoothstep(1.5, 3., dO) <= s4) discard; } }
      vec4 fe = texture2D(map, vMapUv); diffuseColor.a = ${decoupe ? 'fe.a' : 'clamp((fe.a - .5) / max(fwidth(fe.a), .001) + .5, 0., 1.)'};
      if (vFe.b > .5) { diffuseColor.a = vFe.r > .999 && vMapUv.x > .5 && vMapUv.x < .75 && vMapUv.y < .5 ? diffuseColor.a : 1.; diffuseColor.rgb = vec3(${E}) * (.45 + fe.r) * vFe.r; }
      else { vec3 f = vTe * mix(.42, 1.42, fe.r); f = mix(f, f * vec3(1.42, 1.02, .50), fe.g * .55); f = mix(vec3(dot(f, vec3(.3, .55, .15))), f, .84) * .93; diffuseColor.rgb = f * (.30 + .86 * vFe.r); }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      // la lumière passe au travers des feuilles, surtout quand on regarde vers le soleil
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (vFe.b < .5) { float tr = pow(max(dot(normalize(vMo - cameraPosition), uSoleil), 0.), 3.); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.18, 1., .52) * uCSoleil * (.05 + .30 * tr) * vFe.r * ombreV; }`);
  };
  mat.customProgramCacheKey = () => `bola-arbre-v4-${monde}-${decoupe}`; return mat;
}
