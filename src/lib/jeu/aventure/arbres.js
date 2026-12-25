// Les arbres du mode histoire (22/12/2026, Ilyes : « une grosse passe […] sur les arbres », puis « refais une passe »).
//
// Un arbre est un tronc qui fourche, des branches qui portent chacune une touffe, et sur chaque touffe des gerbes de petites
// feuilles : des cartes découpées, tournées vers le dehors. La lumière les prend deux fois, comme une boule de feuillage et
// comme une touffe de cette boule : c'est ce qui creuse les ombres dans la couronne. Le vent les balance, le soleil passe
// au travers. Quelques centaines de triangles de près, une centaine de loin.
//
//   planche(monde)   une seule image pour tout ce qui pousse, peinte ici : r, la clarté ; v, ce qui a jauni ; a, la découpe.
//                    Ses petites tailles gardent la même part de feuilles, sinon un arbre s'effeuillerait en s'éloignant.
//   essences(monde)  ce qui pousse là-bas : en décembre à Roubaix, un arbre sur trois est nu ; à Tokyo, des ginkgos d'or.
import * as THREE from 'three';
import { alea, toile } from './matieres.js';

// ───────────────────────────────────────────────────────────────── la planche
const C = 512, CASES = { feuilles: 0, claires: 1, rameaux: 2, ecorce: 3, palme: 4, fines: 5, ginkgo: 6, aiguilles: 7 };
const AILLEURS = { nord: ['palme', 'ginkgo'], rio: ['ginkgo', 'aiguilles', 'claires', 'rameaux'], tokyo: ['palme', 'aiguilles', 'claires', 'rameaux'] }; // (ce qui ne pousse pas là-bas reste blanc)
const PLANCHES = new Map();
/**
 * saut (25/12) : les plus grandes tailles qu'on n'envoie pas à la carte graphique. À Marcq, l'arbre le plus proche de la caméra
 * est à une dizaine de mètres : la taille pleine (8 Mo) n'y était jamais lue.
 */
export function planche(monde = 'nord', saut = 0) {
  const cle = `${monde}-${saut}`; if (PLANCHES.has(cle)) return PLANCHES.get(cle);
  const t = new THREE.DataTexture(), tailles = (PLANCHES.get(`${monde}-0`)?.mipmaps ?? peindre(monde)).slice(saut); t.image = tailles[0]; t.mipmaps = tailles;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = false; t.anisotropy = 4; t.needsUpdate = true; PLANCHES.set(cle, t); return t;
}
function peindre(monde) {
  const L = C * 4, H = C * 2, [, x] = toile(L, H), r = alea(41);
  const encre = (clair, jaune) => `rgb(${Math.round(Math.max(0, Math.min(1, clair)) * 255)},${Math.round(jaune * 255)},0)`;
  const case_ = (nom, f) => { if (AILLEURS[monde].includes(nom)) return; const k = CASES[nom]; x.save(); x.beginPath(); x.rect((k % 4) * C, (k >> 2) * C, C, C); x.clip(); x.translate((k % 4) * C + C / 2, (k >> 2) * C + C / 2); f(); x.restore(); };
  /** Une feuille : pointue, une nervure claire, une moitié plus sombre que l'autre. */
  const feuille = (X, Y, l, a, clair, jaune, gras = 0.42) => {
    x.save(); x.translate(X, Y); x.rotate(a); const w = l * gras, moitie = (s, k) => { x.fillStyle = encre(clair * k, jaune); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * 0.42, s * w * 1.25, l, 0); x.lineTo(0, 0); x.fill(); };
    moitie(1, 0.80); moitie(-1, 1.10); x.restore();
  };
  /** Une gerbe : trois épaisseurs de rameaux, la plus sombre au fond ; les feuilles y poussent une à droite, une à gauche. Les bouts dépassent. */
  const gerbe = (n, m, l, gras, jaune, dense = 1) => {
    for (let c = 0; c < 3; c++) for (let k = 0; k < n; k++) {
      const a = r() * 6.283, d0 = Math.sqrt(r()) * C * 0.20 * dense, T = C * (0.17 + r() * 0.125), courbe = (r() - 0.5) * 1.1; let X = Math.cos(a + 2) * d0 * 0.6 + Math.cos(a) * d0 * 0.7, Y = Math.sin(a + 2) * d0 * 0.6 + Math.sin(a) * d0 * 0.7, dir = a;
      const ton = 0.24 + c * 0.24 + r() * 0.20, pas = T / m; x.strokeStyle = encre(ton * 0.7, 0.9); x.lineWidth = 2.2; x.beginPath(); x.moveTo(X, Y); const P = [];
      for (let j = 0; j < m; j++) { dir += courbe / m; X += Math.cos(dir) * pas; Y += Math.sin(dir) * pas; x.lineTo(X, Y); P.push([X, Y, dir, j / m]); } x.stroke();
      for (const [px, py, pd, t] of P) for (const s of [-1, 1]) if (r() < 0.93) { const q = l * (0.72 + r() * 0.5) * (1 - t * 0.28); feuille(px, py, q, pd + s * (0.55 + r() * 0.65), ton + r() * 0.20, r() < jaune ? 0.45 + r() * 0.55 : r() * 0.22, gras); }
    }
  };
  case_('feuilles', () => gerbe(34, 9, 33, 0.46, 0.16));
  case_('fines', () => gerbe(48, 12, 22, 0.40, 0.14));
  /** Des rameaux : une tige qui se divise, trois ou quatre fois. */
  const rameau = (X, Y, a, l, e, n, clair, feuillage) => {
    const X2 = X + Math.cos(a) * l, Y2 = Y + Math.sin(a) * l; x.strokeStyle = encre(clair * (0.8 + r() * 0.4), 0); x.lineWidth = e; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo((X + X2) / 2 + (r() - 0.5) * l * 0.25, (Y + Y2) / 2 + (r() - 0.5) * l * 0.25, X2, Y2); x.stroke();
    if (feuillage && n < 2) for (let k = 0; k < feuillage; k++) { const t = 0.2 + r() * 0.8; feuille(X + (X2 - X) * t, Y + (Y2 - Y) * t, 26 + r() * 14, a + (r() - 0.5) * 2.6, 0.45 + r() * 0.5, 0.35 + r() * 0.65, 0.48); }
    if (n > 0) for (let k = 0; k < (n > 1 ? 4 : 3); k++) { const t = 0.35 + (k / 3) * 0.65; rameau(X + (X2 - X) * t, Y + (Y2 - Y) * t, a + (k % 2 ? 1 : -1) * (0.35 + r() * 0.45), l * (0.5 + r() * 0.16), Math.max(2.1, e * 0.62), n - 1, clair, feuillage); }
  };
  case_('claires', () => { for (let k = 0; k < 7; k++) rameau(0, 0, (k / 7) * 6.283 + r() * 0.6, C * 0.24, 6, 2, 0.34, 4); });
  case_('rameaux', () => { for (const a of [-1.57, -1.2, -1.95]) rameau(a === -1.57 ? 0 : (a + 1.57) * 20, C * 0.49, a, C * 0.52, 8, 4, 0.50, 0); });
  // l'écorce : des sillons debout (elle occupe toute sa case, pleine)
  case_('ecorce', () => { x.fillStyle = encre(0.58, 0); x.fillRect(-C / 2, -C / 2, C, C); for (let k = 0; k < 420; k++) { const X = (r() - 0.5) * C, Y = (r() - 0.5) * C * 1.3, h = 30 + r() * 120; x.strokeStyle = encre(r() < 0.6 ? 0.22 + r() * 0.25 : 0.70 + r() * 0.25, 0); x.lineWidth = 1.5 + r() * 6; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + (r() - 0.5) * 26, Y + h / 2, X + (r() - 0.5) * 14, Y + h); x.stroke(); } });
  // une palme, debout dans sa case : la nervure, et ses folioles serrées
  case_('palme', () => { for (let k = 0; k < 60; k++) { const t = k / 59, Y = C * 0.49 - t * C * 0.9, l = C * 0.46 * Math.sin(Math.min(1, 0.16 + t * 1.02) * 2.72) + 14; for (const s of [-1, 1]) feuille(0, Y, l, s > 0 ? -0.62 - t * 0.55 : Math.PI + 0.62 + t * 0.55, 0.5 + r() * 0.42, r() < 0.1 ? 0.7 : 0.1, 0.06); } x.strokeStyle = encre(0.95, 0.6); x.lineWidth = 7; x.beginPath(); x.moveTo(0, C * 0.5); x.lineTo(0, -C * 0.42); x.stroke(); });
  // le ginkgo : de petits éventails
  case_('ginkgo', () => { const n = 560; for (let k = 0; k < n; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * C * (0.36 + 0.10 * r()), dir = r() * 6.283, l = 20 + r() * 12; x.fillStyle = encre(0.32 + 0.60 * (k / n) * (0.7 + r() * 0.3), 0.3 + r() * 0.5); x.beginPath(); x.moveTo(Math.cos(a) * d, Math.sin(a) * d); x.arc(Math.cos(a) * d, Math.sin(a) * d, l, dir - 0.95, dir + 0.95); x.fill(); } });
  // un conifère : une branche plate, ses rameaux en arête, leurs aiguilles
  case_('aiguilles', () => {
    const tige = (x0, y0, x1, y1, e, ton) => { x.strokeStyle = encre(ton, 0.3); x.lineWidth = e; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
    const rameau = (x0, y0, a, l, ton) => { // un rameau et ses aiguilles, plus courtes au bout
      const dx = Math.sin(a), dy = -Math.cos(a), n = Math.round(l / 3.1); tige(x0, y0, x0 + dx * l, y0 + dy * l, 4, ton * 0.5);
      for (let j = 0; j < n; j++) { const u = (j + r()) / n, X = x0 + dx * l * u, Y = y0 + dy * l * u, g = (17 - 7 * u) * (0.8 + r() * 0.4); for (const q of [-1, 1]) { const w = a + q * (0.55 + r() * 0.35); x.strokeStyle = encre(ton + r() * 0.30 - 0.10, r() * 0.25); x.lineWidth = 2.6; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.sin(w) * g, Y - Math.cos(w) * g); x.stroke(); } }
    };
    tige(0, C * 0.5, 0, -C * 0.30, 8, 0.24);
    for (let k = 0; k < 11; k++) { const t = k / 11, Y = C * 0.46 - t * C * 0.78, L = C * 0.40 * Math.pow(Math.sin(Math.PI * (0.24 + 0.70 * t)), 0.9) + 14; for (const s of [-1, 1]) { const a = s * (0.98 - t * 0.38 + (r() - 0.5) * 0.16), l = L * (0.84 + r() * 0.24), y0 = Y + s * C * 0.016; rameau(0, y0, a, l, 0.50 + r() * 0.16); for (const [u, q] of [[0.34, 0.62], [0.58, -0.55]]) rameau(Math.sin(a) * l * u, y0 - Math.cos(a) * l * u, a - s * q, l * 0.36, 0.56 + r() * 0.16); } }
    rameau(0, C * 0.30, 0, C * 0.74, 0.62);
  });
  // hors des feuilles, la couleur moyenne de la case (les petites tailles ne doivent pas noircir leurs bords)
  const d = x.getImageData(0, 0, L, H).data, moyenne = Array.from({ length: 8 }, () => [0, 0, 1e-6]), ou = (i, l) => ((i / l | 0) < l / 4 ? 0 : 4) + ((i % l) / (l / 4) | 0);
  for (let i = 0; i < L * H; i++) if (d[i * 4 + 3] > 200) { const m = moyenne[ou(i, L)]; m[0] += d[i * 4]; m[1] += d[i * 4 + 1]; m[2]++; }
  let A = new Uint8Array(L * H * 4); for (let i = 0; i < L * H; i++) { const m = moyenne[ou(i, L)], a = d[i * 4 + 3], k = a / 255; A[i * 4] = d[i * 4] * k + (m[0] / m[2]) * (1 - k); A[i * 4 + 1] = d[i * 4 + 1] * k + (m[1] / m[2]) * (1 - k); A[i * 4 + 3] = a; }
  const SEUIL = 128, part = (B, l, h, k, s) => { const w = l / 4, o = (k >> 2) * w * l + (k % 4) * w; let n = 0; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) if (B[(o + j * l + i) * 4 + 3] * s >= SEUIL) n++; return n / (w * w); }, voulu = Array.from({ length: 8 }, (_, k) => part(A, L, H, k, 1) * (k === CASES.rameaux ? 0.60 : 1)); // (de loin, des rameaux nus ne font pas un paquet : le ciel passe entre eux)
  const tailles = [{ data: A, width: L, height: H }]; let l = L, h = H;
  while (l > 1) {
    const l2 = Math.max(1, l >> 1), h2 = Math.max(1, h >> 1), B = new Uint8Array(l2 * h2 * 4);
    for (let j = 0; j < h2; j++) for (let i = 0; i < l2; i++) { const o = (j * l2 + i) * 4, j2 = Math.min(h - 1, j * 2 + 1), i2 = i * 2 + 1, P = [(j * 2 * l + i * 2) * 4, (j * 2 * l + i2) * 4, (j2 * l + i * 2) * 4, (j2 * l + i2) * 4]; for (let v = 0; v < 4; v++) B[o + v] = (A[P[0] + v] + A[P[1] + v] + A[P[2] + v] + A[P[3] + v]) / 4; }
    if (l2 >= 16) for (let k = 0; k < 8; k++) if (voulu[k] > 0.001 && voulu[k] < 0.999) { let a = 0.6, b = 6; for (let n = 0; n < 9; n++) { const s = (a + b) / 2; if (part(B, l2, h2, k, s) < voulu[k]) a = s; else b = s; } const w = l2 / 4, o = (k >> 2) * w * l2 + (k % 4) * w; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const q = (o + j * l2 + i) * 4 + 3; B[q] = Math.min(255, B[q] * b); } }
    tailles.push({ data: B, width: l2, height: h2 }); A = B; l = l2; h = h2;
  }
  return tailles;
}

// ───────────────────────────────────────────────────────────────── la couture d'un arbre (un mètre de haut, mis à l'échelle)
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
class Plant {
  constructor() { this.P = []; this.N = []; this.U = []; this.K = []; this.I = []; this.bois = 1; }
  /** Un sommet ; k : [clarté (l'ombre du dedans), ce que le vent emporte, 1 si c'est du bois (0,75 : l'écorce blanche d'un bouleau)]. */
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
      for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, d = A.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); rang.push(this.v(pts[k].clone().addScaledVector(d, r[k]), d, u0 + 0.01 + (i / n) * 0.23, 0.02 + ((s * 0.9) % 0.46), [0.55 + 0.45 * Math.min(1, pts[k].y * 2.2), vent * (k / (L - 1)), this.bois])); }
      if (avant) for (let i = 0; i < n; i++) this.I.push(avant[i], rang[i], rang[i + 1], avant[i], rang[i + 1], avant[i + 1]); avant = rang;
    }
  }
  geometrie() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.K, 3)); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
}
/**
 * Le port de chaque arbre : bas (où la couronne commence), haut (où elle finit), l (son rayon), profil(u) : sa largeur, du
 * bas (0) au sommet (1) ; n : le nombre de touffes ; t : leur grosseur ; e : leur étirement debout ; tombe : elles pendent.
 */
const PORTS = {
  rond: { bas: 0.27, haut: 0.98, l: 0.36, n: 17, t: 0.145, e: 0.92, profil: (u) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + u * 0.84)), 0.72) },
  ovale: { bas: 0.20, haut: 0.99, l: 0.29, n: 17, t: 0.125, e: 1.06, profil: (u) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.20 + Math.pow(u, 0.86) * 0.78)), 0.80) },
  haut: { bas: 0.10, haut: 1.0, l: 0.125, n: 15, t: 0.085, e: 1.55, profil: (u) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.75)), 0.70) },
  large: { bas: 0.40, haut: 0.96, l: 0.50, n: 17, t: 0.155, e: 0.62, profil: (u) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.24 + u * 0.70)), 0.55) },
  leger: { bas: 0.26, haut: 1.0, l: 0.215, n: 15, t: 0.098, e: 1.25, tombe: 0.5, profil: (u) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.80)), 0.80) },
  evase: { bas: 0.30, haut: 0.98, l: 0.31, n: 16, t: 0.128, e: 1.05, profil: (u) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.10 + u * 0.80)), 0.9) },
};
/** Les touffes d'un port : une spirale sur sa couronne, et trois au cœur. Rend [x, y, z, rayon, étirement]. */
function touffes(r, P, n = P.n, gros = 1) {
  const T = [], h = P.haut - P.bas; for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, a = k * 2.39996 + r() * 0.5, t = P.t * gros * (0.80 + r() * 0.42) * (1 - 0.22 * u), R = Math.max(0, P.l * P.profil(u) - t * 0.62) * (0.86 + r() * 0.20); T.push([Math.sin(a) * R, P.bas + t * P.e * 0.55 + u * (h - t * P.e * 1.1) + (r() - 0.5) * 0.03, Math.cos(a) * R, t, P.e]); }
  for (let k = 0; k < Math.round(n / 6); k++) T.push([(r() - 0.5) * P.l * 0.4, P.bas + h * (0.34 + k * 0.2), (r() - 0.5) * P.l * 0.4, P.t * gros * 1.12, P.e]); return T;
}
/** Le tronc, sa flèche, et une branche jusqu'au pied de chaque touffe. n : les côtés du tronc ; gros : son épaisseur ; blanc : l'écorce d'un bouleau. */
function charpente(E, r, P, T, n, { gros = 1, blanc = false, branches = T.length } = {}) {
  const fleche = P.bas + (P.haut - P.bas) * 0.78, p = (y) => v3(Math.sin(y * 7.3) * 0.012 * (y > 0.05 ? 1 : 0), y, Math.cos(y * 5.1) * 0.010 * (y > 0.05 ? 1 : 0)), at = [-0.02, 0.018, 0.09, P.bas * 0.75 + 0.03, P.bas + (P.haut - P.bas) * 0.34, fleche], e = [0.0290, 0.0205, 0.0165, 0.0135, 0.0080, 0.0022].map((q) => q * gros);
  E.bois = blanc ? 0.75 : 1; E.tube(at.map(p), e, n);
  for (const [x, y, z, t] of T.slice(0, branches)) {
    const R = Math.hypot(x, z), y0 = Math.max(P.bas * 0.72, Math.min(fleche * 0.94, y - 0.05 - R * (P === PORTS.haut ? 1.5 : 0.62))), a = p(y0), b = v3(x * 0.92, y - t * (P.tombe ? -0.15 : 0.12), z * 0.92), m = a.clone().lerp(b, 0.5).add(v3(x * 0.10, P.tombe ? 0.04 : -0.014, z * 0.10)), g = gros * (0.0052 + 0.010 * Math.max(0, 1 - y0 / fleche) + R * 0.006);
    E.tube([a, m, b], [g, g * 0.66, g * 0.30], Math.max(3, n - 3), 0.35);
  }
  E.bois = 1;
}
/** Un arbre en feuilles. cas : ses feuilles ; cartes : combien par touffe ; bois : les côtés du tronc ; loin : peu de touffes, plus grosses. */
function feuillu(graine, port, cas, { cartes = 9, bois = 7, taille = 1, gros = 1, blanc = false, loin = false } = {}) {
  const r = alea(graine), E = new Plant(), P = PORTS[port], T = loin ? touffes(r, P, 8, 1.36) : touffes(r, P); charpente(E, r, P, T, bois, { gros, blanc, branches: loin ? 4 : T.length });
  const h = P.haut - P.bas, cy = P.bas + h * 0.42, q = new THREE.Vector3(), N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), O = v3(0, 1, 0), g = v3(0, 0, 0);
  for (const [x, y, z, t, e] of T) {
    const ton = 0.90 + r() * 0.20; g.set(x, y, z); // (chaque touffe a son ton ; ses normales partent un peu de son cœur, un peu de celui de l'arbre)
    for (let k = 0; k < cartes; k++) {
      const u = (k + 0.5) / cartes, a = k * 2.39996 + r() * 0.9, ho = 1 - 2 * u, s = Math.sqrt(1 - ho * ho); N.set(Math.sin(a) * s, ho, Math.cos(a) * s); const c = v3(x + N.x * t * 0.60, y + N.y * t * 0.60 * e, z + N.z * t * 0.60); if (k % 3 === 2) N.set(r() - 0.5, r() * 0.4, r() - 0.5).normalize(); else N.addScaledVector(v3(r() - 0.5, r() - 0.5, r() - 0.5), 1.25).normalize();
      A.crossVectors(Math.abs(N.y) > 0.95 ? v3(1, 0, 0) : O, N).normalize(); B.crossVectors(N, A); const w = P.tombe ? (r() - 0.5) * 0.8 : r() * 6.283, d = A.clone().multiplyScalar(Math.cos(w)).addScaledVector(B, Math.sin(w)), f = A.clone().multiplyScalar(-Math.sin(w)).addScaledVector(B, Math.cos(w)), l = t * (0.90 + r() * 0.28) * taille, sens = N.dot(q.set(c.x, c.y - cy, c.z)) < 0 ? -1 : 1, face = N.clone().multiplyScalar(sens * 0.42);
      const normale = (p) => v3(p.x / P.l, (p.y - cy) / (h * 0.5), p.z / P.l).multiplyScalar(0.62).add(q.subVectors(p, g).multiplyScalar(0.62 / t)).add(face).add(v3(0, 0.22, 0)).normalize();
      const clarte = (p) => { const de = Math.min(1.15, Math.hypot(p.x / P.l, p.z / P.l)), v = (p.y - P.bas) / h; return Math.max(0.10, Math.min(1, (0.20 + 0.34 * de + 0.34 * v + 0.26 * ((p.y - y) / (t * e)) * 0.7) * ton)); };
      E.carte(c, d.multiplyScalar(l), f.multiplyScalar(l * (P.tombe ? 1.25 : 1)), cas, normale, clarte, 1);
    }
  }
  return E.geometrie();
}
/** Un conifère : des couronnes de branches qui tombent en bas et se redressent en haut, une flèche, un cœur sombre. */
function conifere(graine, { etages = 13, tour = 6, bois = 6, gros = 1 } = {}) {
  const r = alea(graine), E = new Plant(), O = v3(0, 1, 0); E.tube([v3(0, -0.02, 0), v3(0, 0.05, 0), v3(0, 0.5, 0), v3(0, 0.93, 0)], [0.021, 0.015, 0.009, 0.002], bois); for (let k = 0; k < E.K.length; k += 3) E.K[k] = 0.30; // (le tronc est dans l'ombre des branches)
  const normale = (p) => v3(p.x * 3, 0.5, p.z * 3).normalize();
  for (let k = 0; k < etages; k++) {
    const u = k / (etages - 1), y = 0.13 + 0.77 * Math.pow(u, 0.92), R = 0.225 * Math.pow(1 - u, 0.86) + 0.042, n = Math.max(3, Math.round(tour * (1 - u * 0.40)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + k * 2.4 + (r() - 0.5) * 0.5, d = v3(Math.sin(a), 0, Math.cos(a)), w = v3(d.z, 0, -d.x), l = R * (0.86 + r() * 0.30), f = d.clone().addScaledVector(O, -0.42 + 1.15 * u * u + (r() - 0.5) * 0.16).normalize(), c = v3(0, y, 0).addScaledVector(f, l * 0.52), ton = 0.74 + r() * 0.40;
      const clarte = (p) => Math.min(1, (0.10 + 0.72 * Math.pow(Math.hypot(p.x, p.z) / (R + 0.02), 1.3) + 0.20 * u) * ton), large = (l * 0.56 + 0.014) * gros;
      for (const pli of [0.62, -0.62]) E.carte(c, w.clone().applyAxisAngle(d, pli + (r() - 0.5) * 0.3).multiplyScalar(large), f.clone().multiplyScalar(-l * 0.56), CASES.aiguilles, normale, clarte, 0.5);
    }
  }
  for (const q of [0, 1.05, 2.09]) E.carte(v3(0, 0.93, 0), v3(Math.sin(q), 0, Math.cos(q)).multiplyScalar(0.036), v3(0, -0.082, 0), CASES.aiguilles, normale, () => 0.9, 0.5); // (la flèche)
  return E.geometrie();
}
/** Un arbre nu : la charpente, des branches qui se divisent, et de fins rameaux au bout. */
function nu(graine, n = 7, port = 'rond') {
  const r = alea(graine), E = new Plant(), P = PORTS[port], T = touffes(r, P, n > 5 ? 15 : 9, 1), bouts = [], O = v3(0, 1, 0), gros = n > 5 ? 1 : 1.9; charpente(E, r, P, T, n, { gros }); // (de loin, des branches plus grosses : fines comme de près, elles disparaîtraient et les rameaux flotteraient)
  const pousser = (a, dir, l, e, k) => { const b = a.clone().addScaledVector(dir, l), m = a.clone().lerp(b, 0.5).add(v3((r() - 0.5) * l * 0.3, (r() - 0.3) * l * 0.2, (r() - 0.5) * l * 0.3)); if (n > 5 || k) E.tube([a, m, b], [e, e * 0.72, e * 0.40], 3, 0.7); bouts.push([a, b, dir]); if (k) for (let i = 0; i < 2; i++) pousser(a.clone().lerp(b, 0.45 + r() * 0.4), dir.clone().add(v3((r() - 0.5) * 1.6, (r() - 0.25) * 0.8, (r() - 0.5) * 1.6)).normalize(), l * 0.66, e * 0.6, k - 1); };
  for (const [x, y, z, t] of T) { const b = v3(x * 0.92, y - t * 0.12, z * 0.92); pousser(b, v3(x * 2.6 + (r() - 0.5) * 0.7, 0.55 + r() * 0.5, z * 2.6 + (r() - 0.5) * 0.7).normalize(), 0.085 + r() * 0.04, 0.0036, n > 5 ? 1 : 0); }
  for (const [a, b, dir] of bouts) for (const s of n > 5 ? [0, 1] : [0]) { const d = new THREE.Vector3().crossVectors(dir, O); if (d.lengthSq() < 1e-4) d.set(1, 0, 0); d.normalize().applyAxisAngle(dir, s * 1.57 + r()); const l = (n > 5 ? 0.088 : 0.150) + r() * 0.03, c = a.clone().lerp(b, 0.4).addScaledVector(dir, l * 0.86); E.carte(c, d.multiplyScalar(l * 0.92), dir.clone().multiplyScalar(l), CASES.rameaux, () => dir.clone().add(O).normalize(), () => 1, 1); }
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
  const c = fin ? 9 : 7, b = fin ? 7 : 5, k = CASES, f = (g, port, cas, o = {}) => ({ pres: () => feuillu(g, port, cas, { cartes: c, bois: b, ...o }), loin: () => feuillu(g, port, cas, { ...o, cartes: fin ? 6 : 5, bois: 3, loin: true, taille: (o.taille ?? 1) * 1.06 }) });
  if (monde === 'rio') return [
    { part: 0.44, teintes: ['#3c5a26', '#465f28', '#334f22', '#52682b'], e: 1.1, ...f(5, 'large', k.feuilles, { gros: 1.35 }) }, { part: 0.18, teintes: ['#465f28', '#5b6f30', '#3c5a26'], e: 1, ...f(3, 'rond', k.fines) },
    { part: 0.38, haut: true, teintes: ['#557332', '#4c6a2d', '#637d38'], e: 1.12, pres: () => palmier(7, fin ? 19 : 15, 5), loin: () => palmier(7, 11, 2) }];
  if (monde === 'tokyo') return [
    { part: 0.46, haut: true, teintes: ['#c4942a', '#b98622', '#cda23a', '#a97c22'], e: 1.05, ...f(9, 'evase', k.ginkgo) }, { part: 0.34, teintes: ['#435729', '#4d612c', '#384c25'], e: 1, ...f(3, 'rond', k.fines) }, { part: 0.2, teintes: ['#8f4a22', '#9c5a26', '#7d3b20'], e: 0.9, ...f(6, 'evase', k.feuilles) }];
  // Roubaix, en décembre : des platanes et des érables roux, des tilleuls passés, des bouleaux, un arbre sur trois déjà nu ;
  // le lierre, les chênes verts et les conifères des parcs restent verts
  return [
    { part: 0.20, teintes: ['#86683a', '#775c36', '#8f7543', '#6c5a38'], e: 1.08, ...f(3, 'rond', k.feuilles) }, { part: 0.13, teintes: ['#94683a', '#85532f', '#a07c43'], e: 1, ...f(8, 'rond', k.claires, { taille: 1.08 }) },
    { part: 0.15, teintes: ['#8d8038', '#7c7a36', '#9c8a3e', '#6d7034'], e: 1, ...f(6, 'ovale', k.fines) }, { part: 0.10, teintes: ['#b08e3a', '#a58a40', '#9a8a3c'], e: 0.92, ...f(12, 'leger', k.fines, { blanc: true, gros: 0.72, taille: 0.96 }) },
    { part: 0.10, teintes: ['#47562a', '#3d4d27', '#525f2e'], e: 0.95, ...f(15, 'rond', k.fines) }, { part: 0.32, teintes: ['#ffffff'], e: 1.05, pres: () => nu(4, fin ? 8 : 7), loin: () => nu(4, 4) },
    { part: 0, haut: true, teintes: ['#56602f', '#646a34', '#76703a'], e: 1.1, ...f(5, 'haut', k.fines, { gros: 0.8 }) }, { part: 0, haut: true, teintes: ['#39492c', '#324329', '#435230'], e: 1.0, pres: () => conifere(21, fin ? { etages: 15, tour: 9 } : { etages: 14, tour: 7 }), loin: () => conifere(21, { etages: 9, tour: 5, bois: 3, gros: 1.25 }) }];
}
const ECORCES = { nord: [0.150, 0.126, 0.104], rio: [0.24, 0.205, 0.16], tokyo: [0.165, 0.140, 0.118] };
/** La matière de tout ce qui pousse. U : la lumière (lumiere.js, à poser ensuite par eclairer) ; decoupe : l'image finale lisse les bords (msaa) ; saut : voir planche. */
export function matiereArbres(U, monde, { decoupe = false, saut = 0 } = {}) {
  const mat = new THREE.MeshLambertMaterial({ map: planche(monde, saut), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true }); mat.alphaToCoverage = decoupe; const E = ECORCES[monde].map((q) => q.toFixed(3)).join(', ');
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
      vec4 fe = texture2D(map, vMapUv); if (vFe.b < .5) { vec3 nG = cross(dFdx(vMo), dFdy(vMo)); fe.a *= smoothstep(.10, .38, abs(dot(normalize(nG), normalize(vMo - cameraPosition)))); } /* (une gerbe vue par la tranche ne fait pas de traînée) */
      diffuseColor.a = ${decoupe ? 'fe.a' : 'clamp((fe.a - .5) / max(fwidth(fe.a), .001) + .5, 0., 1.)'};
      if (vFe.b > .5) { diffuseColor.a = vFe.r > .999 && vMapUv.x > .5 && vMapUv.x < .75 && vMapUv.y < .5 ? diffuseColor.a : 1.; vec4 br = texture2D(tBruit, vec2(vMapUv.x * 5., vMo.y * .9)); vec3 ec = vec3(${E}); if (vFe.b < .9) ec = mix(vec3(.46, .45, .42), vec3(.045, .042, .04), smoothstep(.60, .70, texture2D(tBruit, vec2(vMapUv.x * 1.3, vMo.y * .55)).g)); else ec = mix(ec, vec3(.085, .10, .055), smoothstep(.50, .75, br.g) * (1. - smoothstep(.5, 3.5, vMo.y)) * .6); diffuseColor.rgb = ec * (.42 + 1.05 * fe.r) * vFe.r * (vMapUv.x > .5 && vMapUv.x < .75 && vMapUv.y < .5 ? .70 : 1.) * (1. - .30 * uMouille); }
      else { // (deux tons par arbre, en nappes ; la feuille du fond est plus sombre et plus froide)
        float na = texture2D(tBruit, vMo.xz * .11 + vMo.y * .073).g; vec3 f = vTe * mix(.34, 1.40, fe.r) * mix(vec3(.80, .92, 1.04), vec3(1.20, 1.05, .82), na); f = mix(f, f * vec3(1.26, 1.0, .68), fe.g * .55); f = mix(vec3(dot(f, vec3(.32, .54, .14))), f, .78) * (.80 - .16 * uMouille); diffuseColor.rgb = f * mix(vec3(.16, .19, .22), vec3(1.12, 1.10, 1.06), vFe.r); }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      // la lumière passe au travers des feuilles, surtout quand on regarde vers le soleil
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (vFe.b < .5) { float tr = pow(max(dot(normalize(vMo - cameraPosition), uSoleil), 0.), 3.); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.10, 1., .62) * uCSoleil * (.03 + .22 * tr) * vFe.r * ombreV; }`);
  };
  mat.customProgramCacheKey = () => `bola-arbre-v5-${monde}-${decoupe}`; return mat;
}
