// Les bâtiments du mode histoire (22/12/2026, Ilyes : « une grosse passe […] sur les bâtiments »).
//
// Deux moitiés. La couture (tisser) : un maillage par carré de ville, des murs en rectangles, des toits à deux pans, des
// cheminées, des lucarnes, des clochers. C'est elle qui décide de tout ce qui se compte (le style du mur, ses travées, ses
// étages, où est la porte, quelle boutique) : le reste du jeu peut donc savoir où sont les portes. Le dessin (matiere) : au
// pixel, sans une seule image de façade, le shader peint la brique et son relief, creuse les fenêtres (on voit leur tableau
// quand on passe de biais), met une pièce derrière chaque vitre, le ciel dessus, l'allume la nuit.
//
// Un sommet pèse 32 octets : position, normale (4 octets), aF (cm : le long du mur, longueur du mur — 0 pour un toit —,
// hauteur à l'égout, la porte), aG (matériau, style, hasard, boutique), aH (travées, étages, drapeaux, 0).
import * as THREE from 'three';
import { rectangle, GENRE } from './geo.js';
import { toile } from './matieres.js';

export const STYLE = { MAISON: 0, DOS: 1, USINE: 2, IMMEUBLE: 3, BUREAUX: 4, EGLISE: 5, AVEUGLE: 6, VERRE: 7, CLOCHER: 8, BARDAGE: 9, LUCARNE: 10 };
const GARAGE = 1, S = STYLE, hz = (a, k) => { const v = Math.sin(a * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Les boutiques d'un monde, dans l'ordre de l'atlas (texMots) : le mot, le fond, l'encre, la lumière qu'elle jette. Aucune marque. */
const MOTS = {
  nord: [['BOULANGERIE', '#7a4a1e', '#fff1d6'], ['FRITERIE', '#b3201d', '#ffe24a'], ['CAFÉ', '#1d3a2c', '#f6efe0'], ['COIFFEUR', '#1c1c1f', '#f4f4f2'], ['PHARMACIE', '#e9efe9', '#0d8a4a'], ['PRESSE', '#8c1d22', '#ffffff'], ['ÉPICERIE', '#2b5a2c', '#fff6dc'], ['BOUCHERIE', '#7d1518', '#ffffff'], ['FLEURS', '#e8dfd2', '#8a2f52'], ['PIZZERIA', '#20452f', '#ffffff'], ['LAVERIE', '#1c5a93', '#ffffff'], ['LIBRAIRIE', '#23262d', '#e9c98a'], ['BAR DES SPORTS', '#1a2f5c', '#ffffff'], ['CYCLES', '#d8a21c', '#17150f']],
  rio: [['PADARIA', '#8a4b16', '#fff1d6'], ['SUCOS', '#e8641c', '#ffffff'], ['LANCHONETE', '#c4201f', '#ffe24a'], ['FARMÁCIA', '#eef2ee', '#1060a8'], ['AÇAÍ', '#4b1a5e', '#ffffff'], ['MERCADINHO', '#157a3c', '#fff3a8'], ['SORVETERIA', '#f0e6ea', '#d23a6b'], ['BARBEARIA', '#1b1c20', '#f2f2f0'], ['PASTELARIA', '#d9a11b', '#5a1510'], ['LIVRARIA', '#24303c', '#f0d9a4'], ['FLORES', '#e9e1d4', '#2c7a46'], ['PAPELARIA', '#1559a6', '#ffffff'], ['BAR', '#143a26', '#ffe9b8'], ['CHAVEIRO', '#f1c419', '#1a1712']],
  tokyo: [['ラーメン', '#b81f1b', '#ffffff'], ['寿司', '#f2efe6', '#b5201b'], ['居酒屋', '#16161a', '#ffcf86'], ['喫茶店', '#5c3520', '#fbe6c4'], ['薬局', '#f3f6f3', '#0f7f45'], ['書店', '#1c2a55', '#ffffff'], ['焼肉', '#15110f', '#ff5a36'], ['カレー', '#e2a514', '#4a1d0c'], ['そば', '#24324a', '#f3ecda'], ['カラオケ', '#c91f6a', '#fff36b'], ['花屋', '#eee6da', '#2f7a48'], ['古着', '#26282d', '#8fe0d0'], ['美容室', '#e9e6ee', '#5a3d8a'], ['フットサル', '#1456a8', '#ffffff']],
};
const POLICE = 'Inter, "Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic", IPAGothic, Arial, sans-serif', ATLAS = {};
/** L'atlas des enseignes : quatorze bandeaux de 8 sur 1, l'un sous l'autre (deux colonnes). */
function texMots(monde) {
  if (ATLAS[monde]) return ATLAS[monde]; const [c, x] = toile(1024, 512); x.textAlign = 'center'; x.textBaseline = 'middle';
  MOTS[monde].forEach(([mot, fond, encre], k) => { const X = (k % 2) * 512, Y = (k >> 1) * 64; x.fillStyle = fond; x.fillRect(X, Y, 512, 64); x.fillStyle = encre; let t = 46; do { x.font = `800 ${t}px ${POLICE}`; t -= 2; } while (x.measureText(mot).width > 420); x.fillText(mot, X + 256, Y + 35); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (ATLAS[monde] = t);
}
export const couleurBoutique = (monde, k) => MOTS[monde][(k - 1) % 14];

// ───────────────────────────────────────────────────────────────── ce qu'on décide pour chaque mur
/**
 * Un mur de longueur L du bâtiment b. rue : il donne sur une rue ; passante : une grande. Rend { style, nT, nE, porte (m), boutique, drap }.
 * Les bâtiments hauts n'ont pas la même façade à Roubaix, à Rio et à Tokyo.
 */
export function decider(b, L, rue, passante, monde, aire) {
  const a = b.alea, h = b.h, d = { style: S.DOS, nT: 0, nE: Math.max(1, Math.round(h / 3)), porte: 0, boutique: 0, drap: 0 };
  if (b.genre === GENRE.EGLISE) return { ...d, style: S.EGLISE, nT: Math.floor(L / 4.4), nE: 1 };
  if (L < 1.3) return { ...d, style: S.AVEUGLE };
  const travees = (m) => Math.max(1, Math.round(L / m));
  if (monde === 'nord') {
    if (b.genre === GENRE.MAISON || (b.genre === GENRE.PLAT && h < 9 && aire < 260)) {
      if (h < 3.9 && aire < 90) { if (rue && L > 2.6 && L < 8) return { ...d, style: S.DOS, drap: GARAGE, porte: L / 2, nE: 1 }; return { ...d, nE: 1, nT: L > 3.4 ? 1 : 0 }; }
      if (!rue) return { ...d, nT: L > 2.6 ? travees(3.1 + hz(a, 2)) : 0 };
      d.style = S.MAISON; d.nE = Math.max(1, Math.round(h / 2.95)); d.nT = travees(1.95 + 0.55 * hz(a, 1));
      if (L > 3.2 && h > 4.6 && L < 16 && hz(a, 5) < (passante ? 0.42 : 0.1)) d.boutique = 1 + Math.floor(hz(a, 6) * 14);
      if (L > 2.2 && (!d.boutique || L > 6.5)) { const tr = L / d.nT; d.porte = (hz(a, 7) < 0.5 ? 0.5 : d.nT - 0.5) * tr; if (d.boutique) d.porte = Math.min(L - 0.75, Math.max(0.75, d.porte < L / 2 ? 0.75 : L - 0.75)); }
      return d;
    }
    if (b.mur === 0 && h >= 5 && aire > 700 && L > 7) return { ...d, style: S.USINE, nT: travees(3.6), nE: Math.max(1, Math.round(h / 4.6)) };
    if (b.mur >= 2 && aire > 1600 && h < 13) return { ...d, style: S.BARDAGE, nT: travees(6), nE: 1 };
    if (h < 5.2) return { ...d, style: rue ? S.BUREAUX : S.DOS, nE: 1, nT: L > 2.4 ? travees(2.6) : 0 };
    d.style = hz(a, 3) < 0.62 || h > 16 ? S.IMMEUBLE : S.BUREAUX; d.nT = L > 2.4 ? travees(d.style === S.IMMEUBLE ? 3.3 : 2.4) : 0; if (rue && L > 5 && hz(a, 5) < (passante ? 0.7 : 0.16)) d.boutique = 1 + Math.floor(hz(a, 6) * 14); return d;
  }
  if (monde === 'rio') {
    d.nE = Math.max(1, Math.round(h / 3.05)); if (h < 9.5) { d.style = rue ? S.MAISON : S.DOS; d.nT = L > 2.4 ? travees(2.7) : 0; if (rue && L > 2.4) d.porte = 0.5 * (L / d.nT); }
    else { d.style = hz(a, 3) < 0.82 ? S.IMMEUBLE : S.BUREAUX; d.nT = L > 2.6 ? travees(d.style === S.IMMEUBLE ? 3.7 : 2.6) : 0; }
    if (rue && L > 4 && hz(a, 5) < (passante ? 0.66 : 0.4)) d.boutique = 1 + Math.floor(hz(a + L * 0.1, 6) * 14); return d;
  }
  d.nE = Math.max(1, Math.round(h / 3.4)); if (h < 8.5 && aire < 160) { d.style = rue ? S.MAISON : S.DOS; d.nT = L > 2.2 ? travees(2.6) : 0; if (rue && L > 2.4) d.porte = 0.5 * (L / d.nT); }
  else if (h > 44) { d.style = hz(a, 3) < 0.6 ? S.VERRE : S.BUREAUX; d.nT = travees(1.6); } else { const q = hz(a, 3); d.style = q < 0.36 ? S.IMMEUBLE : q < 0.8 ? S.BUREAUX : S.VERRE; d.nT = L > 1.8 ? travees(d.style === S.IMMEUBLE ? 3 : 1.9) : 0; }
  if (rue && L > 2.8 && hz(a, 5) < 0.86) d.boutique = 1 + Math.floor(hz(a + L * 0.1, 6) * 14); return d;
}

// ───────────────────────────────────────────────────────────────── la couture
/** Une pile de tableaux qui grandissent : les sommets et les triangles d'un carré de ville. */
class Etoffe {
  constructor() { this.n = 0; this.m = 0; this.cap(4096); }
  cap(n) { const g = (A, T, k) => { const r = new T(n * k); if (A) r.set(A); return r; }; this.max = n; this.P = g(this.P, Float32Array, 3); this.N = g(this.N, Int8Array, 4); this.F = g(this.F, Uint16Array, 4); this.G = g(this.G, Uint8Array, 4); this.H = g(this.H, Uint8Array, 4); this.I = g(this.I, Uint32Array, 3); }
  /** Un sommet ; f : [le long, longueur, égout, porte] en mètres ; g, h : les octets. */
  v(x, y, z, nx, ny, nz, f, g, h) {
    if (this.n + 1 >= this.max) this.cap(this.max * 2); const k = this.n++, q = k * 4;
    this.P[k * 3] = x; this.P[k * 3 + 1] = y; this.P[k * 3 + 2] = z; this.N[q] = nx * 127; this.N[q + 1] = ny * 127; this.N[q + 2] = nz * 127;
    for (let i = 0; i < 4; i++) { this.F[q + i] = Math.min(65535, Math.max(0, Math.round(f[i] * 100))); this.G[q + i] = g[i]; this.H[q + i] = h[i]; } return k;
  }
  t(a, b, c) { if ((this.m + 1) * 3 > this.I.length) { const r = new Uint32Array(this.I.length * 2); r.set(this.I); this.I = r; } const o = this.m++ * 3; this.I[o] = a; this.I[o + 1] = b; this.I[o + 2] = c; }
  geometrie() {
    const g = new THREE.BufferGeometry(), n = this.n, c = (A, k, norme = false) => new THREE.BufferAttribute(A.slice(0, n * k), k, norme);
    g.setAttribute('position', c(this.P, 3)); g.setAttribute('normal', c(this.N, 4, true)); g.setAttribute('aF', c(this.F, 4)); g.setAttribute('aG', c(this.G, 4)); g.setAttribute('aH', c(this.H, 4));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(this.I.subarray(0, this.m * 3)) : this.I.slice(0, this.m * 3), 1)); return g;
  }
}
/** Coupe un polygone par la droite a·x + b·z = c ; rend le côté où a·x + b·z ≥ c. */
function couper(p, a, b, c) {
  const r = [];
  for (let i = 0; i < p.length; i++) {
    const P = p[i], Q = p[(i + 1) % p.length], dP = a * P[0] + b * P[1] - c, dQ = a * Q[0] + b * Q[1] - c;
    if (dP >= 0) r.push(P);
    if ((dP > 1e-4 && dQ < -1e-4) || (dP < -1e-4 && dQ > 1e-4)) { const t = dP / (dP - dQ); r.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  return r;
}
const RIEN = [0, 0, 0, 0], aireDe = (p) => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(s) / 2; };
/**
 * Coud les bâtiments d'un carré. rueA(x, z) : à combien l'on est du bord d'une rue (m, positif dessus ; −8 : loin) ;
 * passanteA : la même chose pour les grandes rues. vitrines reçoit { x, z, nx, nz, l, k, h } pour chaque boutique, portes
 * { x, z, nx, nz, b } pour chaque porte de maison.
 */
export function tisser(bats, { monde, rueA, passanteA, vitrines = [], portes = [] }) {
  const E = new Etoffe(), neufs = [];
  const plan = (poly, h, f, g) => {
    if (poly.length < 3) return; const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []); if (!tris.length) return;
    const Y = poly.map(h); let n = null; for (const [i, j, k] of tris) { const ux = poly[j][0] - poly[i][0], uy = Y[j] - Y[i], uz = poly[j][1] - poly[i][1], wx = poly[k][0] - poly[i][0], wy = Y[k] - Y[i], wz = poly[k][1] - poly[i][1], v = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx], l = Math.hypot(...v); if (l > 1e-3) { n = v.map((q) => q / l); break; } } if (!n) return;
    const s = n[1] < 0 ? -1 : 1, o = E.n; poly.forEach(([x, z], i) => E.v(x, Y[i], z, n[0] * s, n[1] * s, n[2] * s, f, g, RIEN)); for (const [i, j, k] of tris) if (s < 0) E.t(o + i, o + k, o + j); else E.t(o + i, o + j, o + k);
  };
  /** Un pan de mur de C à D (hauteurs hC et hD, depuis y0), u0 le long du mur entier. */
  const pan = (C, D, y0, hC, hD, n, u0, f, g, h) => { const l = Math.hypot(D[0] - C[0], D[1] - C[1]), a = [u0, f[1], f[2], f[3]], b = [u0 + l, f[1], f[2], f[3]], o = E.v(C[0], y0, C[1], n[0], 0, n[1], a, g, h); E.v(C[0], hC, C[1], n[0], 0, n[1], a, g, h); E.v(D[0], hD, D[1], n[0], 0, n[1], b, g, h); E.v(D[0], y0, D[1], n[0], 0, n[1], b, g, h); E.t(o, o + 1, o + 2); E.t(o, o + 2, o + 3); return l; };
  /** Une boîte debout (cheminée, tour) : centre, demi-côtés le long de (ux, uz) et en travers. */
  const tour = (x, z, ux, uz, a, b, y0, y1, g, h, f = null) => {
    const c = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([i, j]) => [x + ux * i - uz * j, z + uz * i + ux * j]);
    for (let k = 0; k < 4; k++) { const A = c[k], B = c[(k + 1) % 4], L = Math.hypot(B[0] - A[0], B[1] - A[1]); pan(A, B, y0, y1, y1, [(B[1] - A[1]) / L, -(B[0] - A[0]) / L], 0, f ?? [0, L, y1, 0], g, h); } return c;
  };
  for (const b of bats) {
    const n = b.p.length / 2, a = Math.round(b.alea * 255), poly = Array.from({ length: n }, (_, k) => [b.p[k * 2], b.p[k * 2 + 1]]), aire = aireDe(b.p), toit = [b.mur, 0, a, b.genre], fT = [0, 0, b.h, 0];
    let pans = null, dessus = () => b.h, faite = null;
    if (b.genre === GENRE.MAISON || b.genre === GENRE.EGLISE) {
      // le faîte : d'un mur mitoyen à l'autre (la rangée de maisons), sinon dans la longueur
      const r = rectangle(b.p);
      if (r) {
        let ux = r.ux, uz = r.uz, dem = r.b, long = r.a, mu = 0, mv = 0;
        for (let k = 0; k < n; k++) if (b.mitoyen & (1 << k)) { const [x0, z0] = poly[k], [x1, z1] = poly[(k + 1) % n], l = Math.hypot(x1 - x0, z1 - z0), d = Math.abs(((x1 - x0) * ux + (z1 - z0) * uz) / (l || 1)); if (d > 0.8) mu += l; else if (d < 0.6) mv += l; }
        if (mu > mv * 1.2) { [ux, uz] = [-uz, ux]; dem = r.a; long = r.b; }
        const eglise = b.genre === GENRE.EGLISE, monte = eglise ? Math.min(12, dem * 1.1) : Math.max(1.4, Math.min(b.faite || dem * 0.75, dem * 1.05, 4.6));
        const c = -r.x * uz + r.z * ux, h = ([x, z]) => b.h + monte * Math.max(0, 1 - Math.abs(-x * uz + z * ux - c) / dem);
        dessus = h; pans = [couper(poly, -uz, ux, c), couper(poly, uz, -ux, -c)]; faite = { x: r.x, z: r.z, ux, uz, dem, long, monte };
        // les pignons : un sommet là où le faîte coupe un mur
        for (let k = poly.length - 1; k >= 0; k--) { const A = poly[k], B = poly[(k + 1) % poly.length], dA = -A[0] * uz + A[1] * ux - c, dB = -B[0] * uz + B[1] * ux - c; if (dA * dB < -1e-3) { const t = dA / (dA - dB); A.coupe = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; } }
        if (eglise) clocher(E, tour, b, r, a);
        // les cheminées, au bout du faîte, sur le mur mitoyen
        else if (monde === 'nord' && b.h > 4.4 && long > 1.6) for (const s of hz(b.alea, 11) < 0.35 ? [-1, 1] : hz(b.alea, 11) < 0.8 ? [hz(b.alea, 12) < 0.5 ? -1 : 1] : []) { const x = r.x + ux * (long - 0.42) * s, z = r.z + uz * (long - 0.42) * s, y1 = b.h + monte + 0.75 + hz(b.alea, 13) * 0.5; plan(tour(x, z, ux, uz, 0.28, 0.5, b.h + monte - 1, y1, [0, S.AVEUGLE, a, 0], [0, 1, 2, 0]), () => y1, [0, 0, y1, 0], [2, 0, a, 9]); }
      }
    }
    for (let k = 0; k < n; k++) {
      const mitoyen = b.mitoyen & (1 << k); if (mitoyen && !poly[k].coupe) continue;
      const A = poly[k], B = poly[(k + 1) % n], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.05) continue;
      const nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
      // donne-t-il sur la rue ? on regarde à trois mètres devant, en trois points
      let rue = false, passante = false; if (!mitoyen && L > 1.8) for (const t of [0.5, 0.2, 0.8]) { const x = A[0] + (B[0] - A[0]) * t + nx * 3, z = A[1] + (B[1] - A[1]) * t + nz * 3; if (rueA(x, z) > -5.2) rue = true; if (passanteA(x, z) > -6) passante = true; }
      const d = mitoyen ? { style: S.AVEUGLE, nT: 0, nE: 1, porte: 0, boutique: 0, drap: 0 } : decider(b, L, rue, passante, monde, aire), g = [b.mur, d.style, a, d.boutique], h = [Math.min(255, d.nT), Math.min(255, d.nE), d.drap, 0], f = [0, L, b.h, d.porte], pts = A.coupe ? [A, A.coupe, B] : [A, B], i0 = E.n; let u = 0;
      for (let i = 0; i + 1 < pts.length; i++) u += pan(pts[i], pts[i + 1], 0, dessus(pts[i]), dessus(pts[i + 1]), [nx, nz], u, f, g, h);
      const seuil = { nx, nz, l: L, i0, i1: E.n, style: d.style, geo: null }; if (d.boutique || (d.porte && d.style === S.MAISON)) neufs.push(seuil);
      if (d.boutique) vitrines.push(Object.assign(seuil, { x: mx, z: mz, k: d.boutique, h: b.h }));
      else if (d.porte && d.style === S.MAISON) portes.push(Object.assign(seuil, { x: A[0] + ((B[0] - A[0]) / L) * d.porte, z: A[1] + ((B[1] - A[1]) / L) * d.porte, b }));
      // une lucarne, là où le toit descend vers la rue
      if (rue && faite && monde === 'nord' && L > 4 && L < 11 && hz(b.alea, 15) < 0.3 && Math.abs(nx * -faite.uz + nz * faite.ux) > 0.95) lucarne(E, pan, plan, { x: mx, z: mz, nx, nz, b, pente: faite.monte / faite.dem, dem: faite.dem, a });
    }
    if (pans) for (const q of pans) plan(q, dessus, fT, toit); else plan(poly, () => b.h, fT, toit);
  }
  const geo = E.geometrie(); for (const q of neufs) q.geo = geo; return geo;
}
const CHEZ = 255; // (à la place d'une boutique, dans aG : ici, une vraie porte est posée devant le mur)
/** Ce mur (une entrée de portes ou de vitrines) a une vraie porte, où l'on entre (maisons.js, portes.js) : il lui fait la place. Une vitrine n'en est plus une. */
export function percer({ geo, i0, i1, k, l }) { const { aF, aG } = geo.attributes; for (let i = i0; i < i1; i++) { aG.setW(i, CHEZ); if (k) aF.setW(i, Math.round(l * 50)); } aF.needsUpdate = aG.needsUpdate = true; }
/** Le clocher d'une église : une tour carrée à un bout de la nef, ses abat-sons, une flèche d'ardoise. */
function clocher(E, tour, b, r, a) {
  const s = Math.min(4.2, r.b * 0.55), x = r.x - r.ux * (r.a - s), z = r.z - r.uz * (r.a - s), H = b.h + 13, T = H + 15, c = tour(x, z, r.ux, r.uz, s, s, 0, H, [b.mur, S.CLOCHER, a, 0], [1, 1, 0, 0]);
  for (let k = 0; k < 4; k++) { const A = c[k], B = c[(k + 1) % 4], L = 2 * s, nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L, f = [0, 0, H, 0], g = [2, 0, a, GENRE.EGLISE], o = E.v(A[0], H, A[1], nx * 0.95, 0.3, nz * 0.95, f, g, RIEN); E.v(x, T, z, nx * 0.95, 0.3, nz * 0.95, f, g, RIEN); E.v(B[0], H, B[1], nx * 0.95, 0.3, nz * 0.95, f, g, RIEN); E.t(o, o + 1, o + 2); }
}
/** Une lucarne : sa façade, ses deux joues, son petit toit à deux pans, qui rentrent dans le grand. */
function lucarne(E, pan, plan, { x, z, nx, nz, b, pente, dem, a }) {
  const w = 0.66, rec = 0.3, y0 = b.h + pente * rec - 0.05, y1 = y0 + 1.25, y2 = y1 + 0.42, fond = Math.min(dem * 0.96, (y1 - b.h) / pente), fF = Math.min(dem * 0.96, (y2 - b.h) / pente); if (fond < rec + 0.4) return;
  const tx = -nz, tz = nx, q = (u, d) => [x + tx * u - nx * d, z + tz * u - nz * d], g = [1, S.LUCARNE, a, 0], h = [1, 1, 0, 0], F = [q(-w, rec), q(w, rec)], G = [q(-w, fond), q(w, fond)], M = q(0, rec), N = q(0, fF);
  pan(F[0], M, y0, y1, y2, [nx, nz], 0, [0, 2 * w, y1, 0], g, h); pan(M, F[1], y0, y2, y1, [nx, nz], w, [0, 2 * w, y1, 0], g, h);
  for (const s of [0, 1]) { const m = s ? 1 : -1, o = E.v(F[s][0], y0, F[s][1], tx * m, 0, tz * m, [0, 0.01, y1, 0], [2, S.AVEUGLE, a, 0], h); E.v(F[s][0], y1, F[s][1], tx * m, 0, tz * m, [0, 0.01, y1, 0], [2, S.AVEUGLE, a, 0], h); E.v(G[s][0], y1, G[s][1], tx * m, 0, tz * m, [0, 0.01, y1, 0], [2, S.AVEUGLE, a, 0], h); if (s) E.t(o, o + 1, o + 2); else E.t(o, o + 2, o + 1);
    const D = [q(m * (w + 0.12), rec - 0.14), q(0, rec - 0.14), N, q(m * (w + 0.12), fond)], Y = [y1 - 0.06, y2, y2, y1 - 0.06], P = new Map(D.map((p, i) => [p, Y[i]])); plan(D, (p) => P.get(p), [0, 0, y1, 0], [0, 0, a, GENRE.MAISON]); }
}
/** Les outils communs aux murs dessinés et aux monuments bâtis (GLSL) : la brique, l'enduit, l'épaisseur du mur, la pièce derrière la vitre et son reflet. */
export function outils(monde) {
  const tokyo = monde === 'tokyo';
  return `
      vec2 gBo; vec3 gEm; float gJour; // la pente du relief (le long, vers le haut), la lumière qui sort, la clarté du dehors
      float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float bt(vec2 p, vec2 d, float e) { vec2 q = abs(p) - d; return 1. - smoothstep(-e, e, max(q.x, q.y)); }
      float bande(float x, float a, float b, float e) { return smoothstep(a - e, a + e, x) * (1. - smoothstep(b - e, b + e, x)); }
      vec3 teinteMur(float a, float m) {
        float k = floor(a * 7.99); vec3 b;
        if (m > 2.5) b = mix(vec3(.46, .42, .355), vec3(.34, .315, .28), fract(a * 13.));
        else if (m > 1.5) b = mix(vec3(.40, .39, .37), vec3(.27, .27, .275), fract(a * 13.));
        else if (m > .5) b = k < 3. ? vec3(.50, .465, .395) : k < 5. ? vec3(.42, .395, .355) : k < 6. ? vec3(.37, .305, .225) : k < 7. ? vec3(.26, .295, .315) : vec3(.46, .345, .26);
        else b = k < 2. ? vec3(.235, .104, .073) : k < 4. ? vec3(.186, .086, .064) : k < 5. ? vec3(.262, .136, .090) : k < 6. ? vec3(.150, .078, .062) : k < 7. ? vec3(.315, .220, .150) : vec3(.250, .112, .074);
        ${BASES[monde]}
        return b; }
      /** La brique : ses rangs, ses joints creux, une plus cuite que les autres. */
      vec3 brique(vec3 b, vec2 p, float net, float a) {
        float r = floor(p.y / .075); vec2 q = vec2(p.x / .23 + mod(r, 2.) * .5, p.y / .075), i = floor(q), f = fract(q) - .5, e = (.5 - abs(f)) * vec2(.23, .075); float h = h2(i + a * 57.), j = 1. - smoothstep(.002, .009, min(e.x, e.y));
        gBo += sign(f) * (1. - smoothstep(0., .013, e)) * .60 * net; vec3 c = b * mix(1., .72 + .54 * h, net); c = mix(c, c * .48, step(.93, fract(h * 17.)) * net);
        // de plus loin, on ne compte plus les briques : le mur garde son moucheté (un grain du bruit par brique, puis par paquet de
        // deux rangs, que les petites tailles de la texture fondent d'elles-mêmes) et de longues reprises couchées sur les rangs
        float g1 = texture2D(tBruit, p / vec2(117.76, 38.4) + a).r, g2 = texture2D(tBruit, p / vec2(263., 77.) + a * 3.).r, g3 = texture2D(tBruit, p / vec2(9.7, 3.1) + a * 5.).g;
        c *= 1. + ((g1 - .5) * .62 + (g2 - .5) * .40) * (1. - net) + (g3 - .5) * .26;
        return mix(c, vec3(.27, .245, .21), j * .66 * net + (1. - net) * .10); }
      vec3 enduit(vec3 b, vec2 p, float net, float a) { vec4 n = texture2D(tBruit, p / 1.7 + a); gBo += (n.ra - .5) * vec2(.13, .10) * net; return b * (1. + (n.r - .5) * .13 * net); }
      vec3 carreaux(vec3 b, vec2 p, float net, float a) { vec2 t = vec2(.227, .06), g = p / t; g.x += mod(floor(g.y), 2.) * .5; vec2 e = (.5 - abs(fract(g) - .5)) * t; float h = h2(floor(g) + a * 31.); gBo += (vec2(h, fract(h * 7.)) - .5) * .05 * net; return mix(b * (.90 + .20 * h * net), b * .55, (1. - smoothstep(.002, .007, min(e.x, e.y))) * net); }
      /** Un trou de profondeur z dans le mur : ce que le regard touche. Rend le point (au fond ou sur un côté) et sa profondeur ; cote : 0 le fond, 1 un tableau, 2 le linteau (vu par-dessous), 3 l'appui. */
      vec3 creux(vec2 p, vec2 d, float z, vec2 pl, out float cote) { vec2 s = vec2(pl.x < 0. ? -1. : 1., pl.y < 0. ? -1. : 1.), t = max(d - s * p, 0.) / max(abs(pl), vec2(1e-3)); float k = min(t.x, t.y); cote = k >= z ? 0. : t.x < t.y ? 1. : s.y > 0. ? 2. : 3.; k = min(k, z); return vec3(p + pl * k, k); }
      /** La pièce derrière la vitre. q : le point de la vitre ; d : sa demi-taille ; v : le regard, z vers le dedans ; g : son hasard ; feu : la lampe allumée. */
      vec3 piece(vec2 q, vec2 d, vec3 v, float g, vec3 feu) {
        vec3 B = vec3(max(d.x + .8, 1.5), 1.45, 2.8 + g * 1.4); vec2 o = vec2(clamp(q.x + (fract(g * 7.) - .5) * .8, -B.x + .1, B.x - .1), clamp(q.y - .05, -B.y + .05, B.y - .05));
        vec3 s = vec3(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1., 1.), t = vec3((B.xy - s.xy * o) / max(abs(v.xy), vec2(.001)), B.z / max(v.z, .05)); float k = min(t.x, min(t.y, t.z)); vec3 w = vec3(o, 0.) + v * k, m = mix(vec3(.62, .55, .44), vec3(.46, .50, .52), step(.6, fract(g * 13.))); m = mix(m, vec3(.50, .27, .19), step(.84, fract(g * 29.)));
        vec3 c = m; if (k >= t.z) { float x = w.x + (fract(g * 41.) - .5) * 1.7; c = mix(c, vec3(.26, .17, .10), bt(vec2(x, w.y + .45), vec2(.42, 1.0), .03)); c = mix(c, mix(vec3(.10, .16, .20), vec3(.45, .30, .10), fract(g * 17.)), bt(vec2(x - 1.15, w.y - .12), vec2(.36, .26), .03)); c = mix(c, vec3(.13, .11, .10), bt(vec2(x + 1.3, w.y + 1.), vec2(.7, .5), .03)); } else if (k >= t.y) c = v.y > 0. ? vec3(.74, .72, .68) : vec3(.20, .125, .07); else c *= .8;
        vec3 l = w - vec3(0., B.y - .45, B.z * .45); return c * (gJour * .40 * exp(-w.z * .42) + feu * (1.7 / (.55 + dot(l, l) * .55))) + feu * 3. * smoothstep(.20, .12, length(cross(vec3(0., B.y - .45, B.z * .45) - vec3(o, 0.), v))) * step(B.z * .45, k * v.z); }
      /** La lumière d'une pièce : le plus souvent chaude, parfois une télé. */
      vec3 lampeDe(float g) { ${tokyo ? 'return g < .5 ? vec3(1.0, .93, .80) : g < .8 ? vec3(.80, .92, 1.0) : vec3(1., .62, .30);' : 'return g < .62 ? vec3(1., .60, .27) : g < .88 ? vec3(1., .76, .47) : vec3(.42, .60, 1.);'} }
      /** Ce que la vitre renvoie : le ciel, ou les maisons d'en face quand le regard rebondit trop bas. */
      vec3 reflete(vec3 V, vec3 n, float g) { vec3 r = reflect(V, normalize(n + vec3(g - .5, fract(g * 7.) - .5, fract(g * 13.) - .5) * .035)); float s = texture2D(tBruit, vec2(atan(r.x, r.z) * .9, .3)).g; return mix(vec3(.17, .145, .13) * gJour, cielVers(normalize(vec3(r.x, abs(r.y) + .02, r.z))), smoothstep(-.03, .05, r.y - .10 - s * .22)) + uCSoleil * .35 * pow(max(dot(r, uDisque), 0.), 900.) * (1. - uCouvert); }
      /** Une vitre : la pièce, ses rideaux, le reflet. */
      vec3 vitre(vec2 q, vec2 d, vec3 v, vec3 V, vec3 N, float g, float dist, float allumee, float bureau) {
        float fr = .10 + .90 * pow(1. - clamp(v.z, 0., 1.), 5.), on = step(fract(g * 91.7), allumee); vec3 feu = lampeDe(fract(g * 37.)) * on * (.26 + 1.15 * pow(fract(g * 23.), 2.2)), dedansV; float loin = smoothstep(55., 95., dist);
        dedansV = loin < 1. ? piece(q, d, v, g, feu) : vec3(0.); dedansV = mix(dedansV, vec3(.40, .36, .32) * gJour * .16 + feu * .62, loin);
        float r = fract(g * 57.), pli = .82 + .18 * sin(q.x * 62. + sin(q.x * 9.) * 2.); vec3 tissu = (r < .3 ? vec3(.62, .60, .56) : r < .5 ? vec3(.52, .40, .26) : vec3(.42, .43, .46)) * pli * (gJour * .34 + feu * .85);
        if (bureau > .5) { float bas = d.y - 2. * d.y * fract(g * 61.) * 1.3; if (r < .34 && q.y > bas) dedansV = mix(dedansV, vec3(.50, .50, .48) * (gJour * .36 + feu * .7), .80 * step(.22, fract(q.y / .06)) * (1. - loin) + .55 * loin); } else if (r < .30) dedansV = mix(dedansV, tissu, .62); else if (r < .68) dedansV = mix(dedansV, tissu, smoothstep(d.x * .46, d.x * .52, abs(q.x) + .02 * sin(q.y * 9.)));
        return mix(dedansV, reflete(V, N, g), fr) ; }
`;
}

// ───────────────────────────────────────────────────────────────── le dessin
const BASES = {
  nord: '',
  rio: 'if (m > .5) { float k = h1(a * 41.3); b = k < .34 ? vec3(.62, .60, .56) : k < .52 ? vec3(.60, .52, .40) : k < .64 ? vec3(.58, .38, .30) : k < .76 ? vec3(.34, .45, .50) : k < .86 ? vec3(.58, .48, .22) : k < .94 ? vec3(.38, .47, .36) : vec3(.44, .26, .20); }',
  tokyo: 'if (m > .5) { float k = h1(a * 41.3); b = k < .30 ? vec3(.50, .49, .47) : k < .50 ? vec3(.40, .39, .37) : k < .64 ? vec3(.30, .30, .31) : k < .76 ? vec3(.40, .33, .27) : k < .88 ? vec3(.24, .17, .135) : vec3(.56, .55, .53); }',
};
/** La matière des bâtiments. S : les uniformes du sol (tSol, la photo : la couleur des toits) ; demi : le demi-côté de la ville. */
export function matiereBatiments(Sol, monde, demi) {
  const mat = new THREE.MeshLambertMaterial(), u = { tSol: Sol.tSol, dVille: { value: demi }, tMots: { value: texMots(monde) } }, nord = monde === 'nord', tokyo = monde === 'tokyo';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aF, aG, aH; varying vec4 vF; flat varying vec4 vG, vH; varying vec3 vL, vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = vec4(aF.x * .01, position.y, aF.y * .01, aF.z * .01); vG = vec4(aG.xy, aG.z / 255., aG.w); vH = vec4(aH.xyz, aF.w * .01); vL = position; vNo = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vF; flat varying vec4 vG, vH; varying vec3 vL, vNo; uniform sampler2D tSol, tMots; uniform float dVille;
      ${outils(monde)}`)
      .replace('#include <color_fragment>', `
      gBo = vec2(0.); gEm = vec3(0.); gJour = dot(uHorizon + uZenith, vec3(.17, .17, .17)) * 1.35 + .02;
      vec3 V = vMo - cameraPosition; float dist = length(V); V /= dist; vec3 N0 = normalize(vNo), T0, B0; vec3 c; float a = vG.z, noirV = 1.; // (noirV : ce que la lumière du dehors éclaire ; 0 sur une vitre)
      vec2 su = texture2D(tBruit, vec2(vF.x + vL.x * .31 + vL.z * .17, vF.y) / 5.3).rg;
      if (vF.z <= 0.) {
        // ── un toit ──
        vec3 ph = texture2D(tSol, vec2(vL.x, -vL.z) / dVille * .5 + .5).rgb; float genre = vG.w, plat = step(.97, N0.y), k = 1. - smoothstep(16., 60., dist);
        vec2 dn = plat > .5 ? vec2(1., 0.) : normalize(N0.xz); T0 = vec3(-dn.y, 0., dn.x); B0 = normalize(cross(T0, N0)); vec2 q = vec2(dot(vMo.xz, T0.xz), dot(vMo.xz, dn) / max(N0.y, .2));
        if (plat > .5) { vec4 n = texture2D(tBruit, vL.xz / 2.7), m = texture2D(tBruit, vL.xz / 19.); c = mix(ph * 1.2, genre > 8.5 ? vec3(.10, .095, .09) : vec3(.215, .21, .205) * (.7 + m.g * .6), .45); c *= 1. + (n.r - .5) * .35 * k; gBo = (n.ra - .5) * .3 * k; c *= 1. - .35 * smoothstep(.62, .74, m.g); }
        else { bool tuile = genre < .5 && a < .62; vec3 t = tuile ? mix(vec3(.24, .092, .055), vec3(.17, .075, .052), fract(a * 9.)) : vec3(.082, .088, .102);
          float net = 1. - smoothstep(.02, .10, fwidth(q.x) + fwidth(q.y)); vec2 e = tuile ? vec2(.21, .30) : vec2(.24, .22), g = q / e; if (!tuile) g.x += mod(floor(g.y), 2.) * .5; vec2 i = floor(g), f = fract(g); float h = h2(i);
          c = mix(ph * 1.25, t, .55 + .25 * k); c *= mix(1., .76 + .48 * h, net); if (tuile) { gBo.x = cos(f.x * 6.283) * .62 * net; c *= 1. - .35 * net * smoothstep(.72, 1., sin(f.x * 6.283) * -.5 + .5); } else c *= 1. - .5 * net * (1. - smoothstep(.02, .07, min(f.x, 1. - f.x)));
          c *= 1. - .52 * net * smoothstep(.80, 1., f.y); gBo.y = -.22 * net; c = mix(c, vec3(.11, .125, .05), smoothstep(.60, .80, texture2D(tBruit, q / 6.1).g) * .55); // de la mousse
          c = mix(c, vec3(.30, .31, .32), bande(vF.y, vF.w - .04, vF.w + .09, .02) * k); }
        c *= (.84 + su.g * .32) * (1. - .34 * uMouille);
        if (uMouille > .01) { vec3 rT = reflect(V, N0); gEm += cielVers(vec3(rT.x, abs(rT.y), rT.z)) * (.03 + .55 * pow(1. - clamp(-dot(V, N0), 0., 1.), 4.)) * uMouille; } // (le toit mouillé renvoie le ciel)
      } else {
        // ── un mur ──
        float u = vF.x, y = vF.y, L = vF.z, H = vF.w, st = vG.y, chez = step(200., vG.w), bou = vG.w * (1. - chez), nT = vH.x, nE = vH.y, porte = vH.w; T0 = vec3(-N0.z, 0., N0.x); B0 = vec3(0., 1., 0.);
        vec3 v = vec3(dot(V, T0), V.y, max(-dot(V, N0), .02)); vec2 pl = v.xy / v.z; pl = clamp(pl, -7., 7.) * (1. - smoothstep(60., 120., dist)); float aa = clamp(dist * .0014, .005, .25), net = 1. - smoothstep(.014, .036, fwidth(y) + fwidth(u) * .25), moy = 1. - smoothstep(220., 520., dist), fin = 1. - smoothstep(24., 60., dist);
        float m = vG.x; bool peinte = ${nord ? 'm < .5 && st < 1.5 && h1(a * 5.9) > .84' : 'false'}; vec3 base = peinte ? mix(vec3(.52, .50, .46), vec3(.36, .40, .42), step(.5, h1(a * 7.7))) : teinteMur(a, m), pierre = vec3(.45, .42, .36), nu;
        ${tokyo ? 'if (m > .5 && h1(a * 23.) < .55) nu = carreaux(base, vec2(u, y), 1. - smoothstep(.008, .024, fwidth(y) + fwidth(u) * .3), a); else' : ''} nu = m < .5 ? brique(base, vec2(u, y), net, a) : enduit(base, vec2(u, y), fin, a);
        ${nord ? 'if (m < .5 && !peinte && st < .5 && h1(a * 3.7) < .24) nu = mix(nu, nu * vec3(1.55, 1.75, 1.8), step(mod(floor(y / .075), 9.), .5) * moy);' : ''}
        // l'eau qui a coulé, la rue qui a sali
        float coule = texture2D(tBruit, vec2(u / 2.3 + a * 7., y / 21.)).g; nu *= (.80 + su.g * .36) * (1. - .22 * smoothstep(.52, .78, coule)) * (1. - uMouille * (.14 + .30 * smoothstep(.34, .66, coule + .12 * smoothstep(3., 0., H - y)))); c = nu; // (la pluie fonce le mur par coulures)
        bool ouvert = y < H - .3; float gs = 0.; vec2 bo0 = gBo;
        float vit = 0.; // (1 : le pixel est pris par une ouverture)
        // le rez-de-chaussée d'une boutique
        if (bou > .5 && y < 3.35) {
          float k = bou - 1.; vec2 cel = vec2(mod(k, 2.), floor(k * .5)); float dv = min(L * .5 - .22, 6.5), x = u - L * .5; vec3 fond = texture2D(tMots, vec2((cel.x + .02) * .5, 1. - (cel.y + .5) / 8.)).rgb;
          vec3 cadreV = h1(a * 19.) < .5 ? fond * .8 : vec3(.045, .045, .05); c = mix(c, cadreV, step(abs(x), dv + .14)); if (abs(x) < dv + .14) gBo = vec2(0.);
          if (y > 2.62 && y < 3.2 && abs(x) < dv + .14) { float ux = clamp(x / 4.64, -.49, .49) + .5; vec3 e = texture2D(tMots, vec2((cel.x + ux) * .5, 1. - (cel.y + 1. - (y - 2.62) / .58) / 8.)).rgb; c = e; gEm += e * (uAllume * 1.35 + .05); c *= 1. - .4 * bande(y, 3.14, 3.3, .02); }
          else if (y < 2.52 && y > .32) { // la vitrine, ses montants, la boutique derrière
            float w = max(dv * 2. / max(1., floor(dv * 2. / 1.7 + .5)), .4), i = floor((x + dv) / w); vec2 p = vec2(x + dv - (i + .5) * w, y - 1.42), d = vec2(w * .5 - .045, 1.08); float dehors = bt(p, d, aa);
            if (dehors > .001) { float co; vec3 q = creux(p, d, .16, pl, co); vec3 o;
              if (co > .5) o = cadreV * (co > 1.5 && co < 2.5 ? .3 : .6);
              else { vec2 g = vec2(q.x + p.x * 0. + x - p.x, q.y); vec3 B = vec3(dv, 1.3, 3.6), s = vec3(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1., 1.), t = vec3((B.xy - s.xy * clamp(g, -B.xy + .05, B.xy - .05)) / max(abs(v.xy), vec2(.001)), B.z / v.z); float z = min(t.x, min(t.y, t.z)); vec3 f = vec3(g, 0.) + v * z;
                vec3 ton = lampeDe(.65 + .2 * h1(a * 3.)), cc = mix(vec3(.60, .54, .46), fond + .10, .16); vec2 et = z >= t.z ? f.xy : f.zy;
                if (z >= t.y) cc = v.y > 0. ? vec3(.9) : vec3(.34, .28, .22); else { vec2 r = et / vec2(.115, .34), ir = floor(r), fr2 = fract(r); float hh = h2(ir + a * 91.); vec3 obj = vec3(h2(ir + 1.3), h2(ir + 4.1), h2(ir + 7.7)); obj = mix(vec3(dot(obj, vec3(.33))), obj, .34) * vec3(.80, .70, .60) * (.45 + .75 * hh); cc = mix(cc * .5, obj, step(fr2.y, .30 + hh * .5) * step(abs(fr2.x - .5), .40) * step(.12, hh)); cc = mix(cc, vec3(.55, .44, .32), step(.90, fr2.y)); }
                float fr3 = .05 + .95 * pow(1. - v.z, 5.), force = .16 * gJour + .18 + uAllume * .62; vec3 dd = cc * ton * force * (1.15 - .14 * f.z); if (z >= t.y && v.y > 0.) dd += ton * (.5 + uAllume * 1.7) * step(.72, fract(f.x / 1.4)) * step(abs(fract(f.z / 1.8) - .5), .06);
                o = vec3(0.); gEm += mix(mix(dd, vec3(.55, .48, .38) * ton * force, smoothstep(50., 110., dist)), reflete(V, N0, h1(a + i)), fr3) * dehors; }
              c = mix(c, o, dehors); noirV = 1. - dehors * step(co, .5); vit = 1.; } }
          else if (y <= .32) c = mix(c, cadreV * .7, step(abs(x), dv + .14));
        }
        // les ouvertures
        else if (nT > .5 && st < 1.5 && ouvert) {
          // une maison : des fenêtres hautes, une porte, chaque maison son goût
          float tr = L / nT, et = H / nE, ge = h1(a * 9.1), arc = ${nord ? 'step(h1(a * 2.3), .42) * step(m, .5)' : '0.'}; vec2 id = vec2(floor(u / tr), min(floor(y / et), nE - 1.)), p = vec2(u - (id.x + .5) * tr, y - id.y * et); float rdc = step(id.y, .5);
          vec2 d = vec2(min(.50 + .10 * rdc * step(st, .5), tr * .31), et * (st > .5 ? .19 : .255)); float cy = et * (st > .5 ? .56 : .54); gs = h2(id + a * 71.);
          vec2 q = vec2(p.x, p.y - cy); q.y += step(0., q.y) * .15 * arc * (q.x * q.x) / (d.x * d.x);
          float la = step(st > .5 ? .34 : .0, gs) * (porte > 0. ? smoothstep(.0, .02, abs((id.x + .5) * tr - porte) - d.x * rdc - mix(.60, 1.06, chez) * rdc) : 1.); if (vH.z > .5) la = 0.;
          float e = bt(q, d, aa) * la;
          vec3 clair = m < .5 && !peinte ? pierre : min(base * 1.25, vec3(.62));
          // le tour : linteau, appui, encadrement
          float li = bt(vec2(q.x, q.y - d.y - .11), vec2(d.x + .13, .11), aa) * la, ap = bt(vec2(q.x, q.y + d.y + .05), vec2(d.x + .11, .05), aa) * la, so = bt(vec2(q.x, q.y + d.y + .16), vec2(d.x + .11, .055), .05) * la;
          vec3 lin = arc > .5 && h1(a * 6.1) < .6 ? base * mix(.62, .95, step(.28, fract((q.x + .5) / .085)) * net + (1. - net) * .7) : clair; c = mix(c, lin, li * moy * (st < .5 ? 1. : .5)); c *= 1. - .45 * so * moy; c = mix(c, clair * 1.12, ap * moy); gBo = mix(gBo, vec2(0., .5), ap * fin); if (li > .5) gBo = bo0 * .3;
          ${nord ? `if (st < .5 && ge > .80 && tr > 2. * (d.x + .60)) { float vo = bt(vec2(abs(q.x) - d.x - .30, q.y), vec2(.23, d.y), aa) * la; vec3 pe = ge < .87 ? vec3(.055, .10, .085) : ge < .93 ? vec3(.30, .29, .27) : vec3(.045, .075, .14); c = mix(c, pe * (1. - .45 * net * smoothstep(.6, 1., fract(q.y / .055))), vo * moy); }` : ''}
          if (e > .001) {
            float co; vec3 r = creux(q, d, .13, pl, co); vec3 o; float cad = 1.;
            if (co > .5) { o = (st < .5 ? mix(base, clair, .5) : base) * (co < 1.5 ? .60 : co < 2.5 ? .28 : 1.05) * (1. - r.z * 2.2); gBo = vec2(0.); }
            else { // la menuiserie : deux battants, une imposte ; sinon un volet roulant, à demi
              vec2 f = r.xy; float ab = abs(f.x), men = max(max(step(d.x - .055, ab), step(d.y - .055, abs(f.y))), max(step(ab, .035), step(abs(f.y - d.y * .42), .022) * step(.35, h1(a * 12.)))); men *= 1. - smoothstep(60., 140., dist) * .6;
              vec3 bois = ge < .62 ? vec3(.66, .65, .62) : ge < .78 ? vec3(.075, .08, .085) : ge < .9 ? vec3(.17, .085, .045) : vec3(.10, .16, .20);
              float ferme = ${nord ? 'step(fract(gs * 83.), .10 + .30 * uNuit) * (st < 1.5 ? 1. : 0.)' : '0.'}, bas = d.y - 2. * d.y * mix(.35, 1.02, step(.5, fract(gs * 47.) + uNuit * .4));
              if (ferme > .5 && f.y > bas) { float lam = fract(f.y / .052); o = (ge < .5 ? vec3(.52, .50, .46) : vec3(.27, .25, .23)) * (1. - .5 * smoothstep(.70, 1., lam) * net) * .82; gBo = vec2(0., (lam - .5) * .8 * net); }
              else { o = bois * .85; cad = men; if (men < .5) { o = vec3(0.); gEm += vitre(f, d, v, V, N0, gs, dist, uFenetres, 0.) * e; } }
              o *= .80 + .20 * smoothstep(-d.y, d.y * .2, -f.y); }
            c = mix(c, o, e); noirV = mix(1., co < .5 && cad < .5 ? 0. : 1., e); vit = e; }
          // la porte, son imposte, son seuil
          if (porte > 0. && y < 2.9 && st < 1.5) { vec2 z = vec2(u - porte, y); bool gar = vH.z > .5; vec2 D = gar ? vec2(min(1.25, L * .5 - .25), 1.08) : vec2(.47, 1.24); float po = bt(vec2(z.x, z.y - D.y - .12 * (gar ? 0. : 1.)), D, aa);
            c = mix(c, clair, bt(vec2(z.x, z.y - D.y - .12), D + vec2(.13, .14), aa) * (gar ? 0. : 1.)); if (!gar) c = mix(c, vec3(.33, .32, .30) * (.8 + .4 * step(.10, z.y)), bt(vec2(z.x, z.y - .06), vec2(.66, .07), aa));
            if (po > .001) { float co, hp = h1(a * 77.); vec3 r = creux(vec2(z.x, z.y - D.y - .12), D, gar ? .08 : .17, pl, co); vec3 pc = hp < .24 ? vec3(.030, .085, .060) : hp < .42 ? vec3(.17, .026, .024) : hp < .60 ? vec3(.030, .050, .11) : hp < .74 ? vec3(.40, .38, .34) : hp < .86 ? vec3(.15, .070, .030) : vec3(.035, .037, .042), o;
              if (co > .5) { o = clair * (co < 1.5 ? .55 : co < 2.5 ? .25 : .9); gBo = vec2(0.); }
              else if (gar) { o = mix(pc, vec3(.42, .41, .39), .6) * (1. - .4 * net * smoothstep(.86, 1., fract(r.y / .27))); gBo = vec2(0.); }
              else { float im = step(.80, r.y); vec2 b2 = vec2(abs(r.x) - .20, mod(r.y + 1.24, .68) - .34); float pan = bt(b2, vec2(.135, .25), .012) * (1. - im); o = pc * (.75 + .5 * pan); gBo = vec2(0.) + (step(.115, abs(b2.x)) * sign(b2.x) * vec2(1., 0.) + step(.23, abs(b2.y)) * sign(b2.y) * vec2(0., 1.)) * pan * .8 * fin; o = mix(o, vec3(.55, .42, .16), step(length(vec2(r.x - .36, r.y + .12)), .035));
                if (im > .5) { float cd = step(abs(r.x), .41) * step(abs(r.y - 1.0), .15); o = mix(pc, vec3(0.), cd); gEm += vitre(vec2(r.x, r.y - 1.), vec2(.41, .15), v, V, N0, fract(a * 7.3 + .2), dist, uFenetres * 1.4, 0.) * cd * po; noirV = 1. - cd * po; } }
              c = mix(c, o, po); vit = max(vit, po); }
            // le numéro, et parfois une lanterne
            if (!gar && chez < .5) { float nu2 = bt(z - vec2(.74, 1.78), vec2(.085, .06), aa); c = mix(c, vec3(.02, .06, .20), nu2 * fin); if (h1(a * 53.) > .62) { float g2 = length((z - vec2(.0, 2.78)) * vec2(1., .8)); gEm += vec3(1., .62, .28) * uAllume * (3.2 * smoothstep(.10, .05, g2) + .22 * exp(-g2 * 3.2)); } } }
        }
        ${nord ? `else if (st < 2.5 && st > 1.5 && nT > .5 && ouvert) {
          // une filature : des pilastres, de grandes baies cintrées à petits carreaux
          float tr = L / nT, et = H / nE; vec2 id = vec2(floor(u / tr), min(floor(y / et), nE - 1.)), p = vec2(u - (id.x + .5) * tr, y - id.y * et), d = vec2(tr * .5 - .62, et * .33), q = vec2(p.x, p.y - et * .52); q.y += step(0., q.y) * .34 * (q.x * q.x) / (d.x * d.x); gs = h2(id + a * 71.);
          float pil = smoothstep(tr * .5 - .30 - aa, tr * .5 - .30 + aa, abs(p.x)); c *= mix(.86, 1.06, pil); gBo.x += sign(p.x) * -1.2 * bande(abs(p.x), tr * .5 - .34, tr * .5 - .28, .01) * fin; c = mix(c, pierre * .9, bande(p.y, .0, .16, aa) * .85); c = mix(c, base * .6, bt(vec2(q.x, q.y - d.y - .12), vec2(d.x + .16, .12), aa)); c = mix(c, pierre, bt(vec2(q.x, q.y + d.y + .08), vec2(d.x + .12, .08), aa));
          float e = bt(q, d, aa); if (e > .001) { float co; vec3 r = creux(q, d, .24, pl, co); if (co > .5) c = mix(c, base * (co < 1.5 ? .55 : co < 2.5 ? .22 : .8), e); else { vec2 k = vec2(.42, .50), g = r.xy / k, i = floor(g), f = (.5 - abs(fract(g) - .5)) * k; float fer = 1. - smoothstep(.014, .014 + aa, min(f.x, f.y)), gg = h2(i + id * 13. + a); vec3 o = vec3(.10, .115, .11) * fer * .8; gEm += (1. - fer) * e * (mix(vitre(r.xy, d, v, V, N0, gs, dist, uFenetres * .7, 1.), vec3(.16, .19, .17) * gJour * (.4 + .6 * gg), .45 + .4 * step(.86, gg))); c = mix(c, o, e); noirV = 1. - e * (1. - fer); } vit = e; }
        } else if (st > 8.5 && st < 9.5) {
          // un hangar : du bardage nervuré, un bandeau de jour sous le toit, une porte à quais
          float tr = L / max(nT, 1.), x = u - (floor(u / tr) + .5) * tr, t = fract(u / .25) * 6.283; c = mix(base, vec3(dot(base, vec3(.33))) * vec3(.92, 1., 1.06), .6) * (.94 + .06 * su.g) * (1. - .18 * net * smoothstep(.6, 1., sin(t))); gBo = vec2(cos(t) * .55 * fin, 0.); c *= 1. - .35 * bande(fract(y / 3.1) * 3.1, 0., .03, aa);
          float jo = bande(y, H - 1.5, H - .7, aa) * step(abs(x), tr * .5 - .05); if (H > 5. && jo > .01) { gEm += mix(vec3(.30, .34, .33) * gJour * .5, vec3(.8, .92, 1.) * .7, step(h1(a * 31.), uFenetres)) * jo; c *= 1. - jo; }
          float qu = bt(vec2(x, y - 1.8), vec2(1.7, 1.8), aa) * step(.6, h2(vec2(floor(u / tr), a))) * step(5., tr); c = mix(c, vec3(.33, .34, .35) * (1. - .4 * net * smoothstep(.85, 1., fract(y / .45))), qu); gBo *= 1. - qu; vit = max(jo, qu);
        }` : ''}
        else if (st > 2.5 && st < 3.5 && nT > .5 && ouvert) {
          // un immeuble : des loggias profondes une travée sur ${nord ? 'trois' : 'deux'}, des fenêtres, un nez de dalle à chaque étage
          float tr = L / nT, et = H / nE; vec2 id = vec2(floor(u / tr), min(floor(y / et), nE - 1.)), p = vec2(u - (id.x + .5) * tr, y - (id.y + .5) * et); gs = h2(id + a * 71.); float b3 = h1(a * 27.), lo = step(mod(id.x + floor(a * 7.), ${nord ? '3.' : '2.'}), .5) * step(.5, id.y) * step(1.2, tr * .5) * step(${nord ? '.35' : '.12'}, b3);
          c = mix(c, min(base * 1.3, vec3(.68)), bande(p.y, et * .5 - .13, et * .5 + .1, aa) * step(b3, .7) * moy); c *= 1. - .25 * bande(p.y, et * .5 - .20, et * .5 - .13, .03) * moy;
          vec2 d = lo > .5 ? vec2(tr * .5 - .14, et * .5 - .14) : vec2(min(.78, tr * .33), et * .245), q = vec2(p.x, p.y + (lo > .5 ? .0 : -.10)); if (chez * step(id.y, .5) > .5 && abs((id.x + .5) * tr - porte) < d.x + 1.06) d = vec2(-9.); float e = bt(q, d, aa), garde = 0.;
          if (lo < .5) { c = mix(c, vec3(.58, .57, .54), (bt(q, d + .06, aa) - e) * moy); c *= 1. - .3 * bt(vec2(q.x, q.y + d.y + .13), vec2(d.x + .06, .06), .05) * moy; }
          if (e > .001) { float co, z = lo > .5 ? 1.15 : .10; vec3 r = creux(q, d, z, pl, co), o; float cl = 0.;
            if (co > .5) o = base * (co < 1.5 ? .62 : co < 2.5 ? .34 : .55) * (1. - .42 * r.z / z);
            else if (lo > .5) { vec2 f = vec2(r.x - d.x * .18, r.y + .1); vec2 dd = vec2(d.x * .66, d.y - .12); float bv = bt(f, dd, .02); o = base * .42; float me = max(step(dd.x - .06, abs(f.x)), max(step(dd.y - .06, abs(f.y)), step(abs(f.x), .035))); if (bv > .5) { if (me > .5) o = vec3(.36, .355, .34); else { cl = 1.; o = vec3(0.); gEm += vitre(f, dd, v, V, N0, gs, dist, uFenetres, 0.) * e * .9; } } }
            else { float me = max(max(step(d.x - .05, abs(r.x)), step(d.y - .05, abs(r.y))), step(abs(r.x + d.x * .2), .03)); if (me > .5) o = vec3(.60, .59, .56); else { cl = 1.; o = vec3(0.); gEm += vitre(r.xy, d, v, V, N0, gs, dist, uFenetres, 0.) * e; } }
            // le garde-corps, au bord : du verre dépoli, des barreaux ou du béton
            if (lo > .5 && q.y < -d.y + 1.02) { float t = q.y + d.y, ba = b3 < .55 ? max(1. - smoothstep(.012, .012 + aa, abs(fract(q.x / .115) - .5) * .115), step(.96, t)) : b3 < .8 ? 1. : .55; vec3 gc = b3 < .55 ? vec3(.08, .085, .09) : b3 < .8 ? min(base * 1.25, vec3(.6)) : vec3(.30, .36, .37); if (b3 < .55) ba = mix(ba, .30, smoothstep(12., 40., dist)); o = mix(o, gc, ba); gEm *= 1. - ba * e; cl *= 1. - ba; }
            c = mix(c, o, e); noirV = 1. - cl * e; vit = e; }
          // un climatiseur, une parabole
          ${nord ? 'else if (id.y > .5 && fract(gs * 31.) > .90) { float ro = length(p - vec2(tr * .5 - .35, .1)); c = mix(c, vec3(.5) * (.7 + ro), smoothstep(.27, .25, ro) * fin); }' : 'if (id.y > .5 && lo < .5 && fract(gs * 31.) > .62) { vec2 k = p - vec2(d.x + .02, -et * .5 + .42); float cm = bt(k, vec2(.36, .24), aa); c = mix(c, mix(vec3(.62, .61, .58), vec3(.12), smoothstep(.17, .15, length(k + vec2(.08, 0.)))), cm * moy); c *= 1. - .35 * bt(k + vec2(0., .32), vec2(.30, .08), .06) * moy; }'}
        } else if (((st > 3.5 && st < 4.5) || (st > 6.5 && st < 7.5)) && nT > .5 && ouvert) {
          // des bureaux : des bandeaux de verre ; ou un mur-rideau entier
          bool rideau = st > 6.; float tr = L / nT, et = H / nE; vec2 id = vec2(floor(u / tr), min(floor(y / et), nE - 1.)), p = vec2(u - (id.x + .5) * tr, y - (id.y + .5) * et), d = rideau ? vec2(tr * .5 - .035, et * .5 - .045) : vec2(tr * .5 - .05, et * .29), q = vec2(p.x, p.y - (rideau ? 0. : .12)); gs = h2(id + a * 71.);
          if (!rideau) { c *= 1. - .28 * bande(p.y, -.02 - d.y - .10, .12 - d.y, .04) * moy; c = mix(c, c * .75, step(abs(abs(p.x) - tr * .5), .012) * fin); } else c = vec3(.055, .06, .065);
          float e = bt(q, d, aa); if (e > .001) { float co; vec3 r = creux(q, d, rideau ? .04 : .12, pl, co), o = vec3(.06); float cl = 0.; if (co < .5) { cl = 1.; o = vec3(0.); float al = step(h2(vec2(floor(id.x / 4.), id.y) + a * 17.), uFenetres * .62) * (.55 + .449 * h1(id.y * 7. + a * 9.)); // (les bureaux s'allument par plateaux)
              if (rideau && r.y < -d.y + .85) { cl = .35; o = vec3(.075, .095, .105); gEm += reflete(V, N0, gs) * (.10 + .7 * pow(1. - v.z, 4.)) * e; } else { vec3 g3 = vitre(r.xy, d, v, V, N0, gs, dist, al, 1.); if (rideau) g3 = mix(g3, reflete(V, N0, gs) * vec3(.80, .95, 1.), .26); gEm += g3 * e; } } c = mix(c, o, e); noirV = 1. - cl * e; vit = e; }
        } else if (st > 4.5 && st < 5.5 && nT > .5) {
          // une église : des lancettes entre les contreforts, des vitraux
          float tr = L / nT, x = u - (floor(u / tr) + .5) * tr, hh = max(H * .5 - 1.6, .8), co; vec2 d = vec2(min(.80, tr * .22), hh), q = vec2(x, y - H * .5 - .2); q.y += smoothstep(hh - 1.5, hh, q.y) * 0. + step(hh - 1.2, q.y + .9 * pow(min(abs(x) / d.x, 1.), 1.5)) * .9 * pow(min(abs(x) / d.x, 1.), 1.5); gs = h2(vec2(floor(u / tr), a));
          float cf = smoothstep(tr * .5 - .52 - aa, tr * .5 - .52 + aa, abs(x)) * step(y, H - 1.1); c = mix(c, nu * 1.12, cf); gBo.x += sign(x) * -1.5 * bande(abs(x), tr * .5 - .58, tr * .5 - .48, .02); c *= 1. - .35 * bande(abs(x), tr * .5 - .85, tr * .5 - .52, .12) * (1. - cf); c = mix(c, pierre, bande(y, H - 1.2, H - .95, aa) * cf); c = mix(c, pierre * .95, bt(q, d + .16, aa));
          float e = bt(q, d, aa); if (e > .001) { vec3 r = creux(q, d, .32, pl, co); if (co > .5) c = mix(c, pierre * (co < 1.5 ? .6 : co < 2.5 ? .3 : .9), e); else { vec2 g = r.xy / vec2(.20, .24); g.x += mod(floor(g.y), 2.) * .5; vec2 i = floor(g), f = .5 - abs(fract(g) - .5); float h = h2(i + a), pb = max(1. - smoothstep(.05, .05 + aa * 4., min(f.x, f.y)), step(abs(r.x), .035)); vec3 ve = h < .3 ? vec3(.10, .18, .60) : h < .5 ? vec3(.62, .07, .06) : h < .68 ? vec3(.70, .42, .05) : h < .84 ? vec3(.07, .40, .16) : vec3(.55, .55, .50); gEm += (ve * (.10 * gJour + uAllume * 1.15) + reflete(V, N0, h) * .06) * (1. - pb) * e; c = mix(c, vec3(.03) * pb, e); noirV = 1. - e * (1. - pb); } vit = e; }
        } else if (st > 7.5 && st < 8.5) {
          // le clocher : une horloge, des abat-sons, des bandeaux de pierre
          float x = u - L * .5; c = mix(c, pierre, max(bande(mod(y, 7.), 0., .22, aa), smoothstep(L * .5 - .42, L * .5 - .38, abs(x)) * step(fract(y / .62), .52))); vec2 q = vec2(abs(x) - .85, y - H + 4.2); q.y += step(.9, q.y) * 1.1 * q.x * q.x; float e = bt(q, vec2(.52, 1.9), aa); c = mix(c, vec3(.05, .045, .04) + vec3(.13, .12, .11) * smoothstep(.35, .8, fract(y / .26)), e); vit = e;
          vec2 k = vec2(x, y - H + 8.3); float r = length(k); if (r < 1.28) { float an = atan(k.x, k.y), ch = step(.92, r) * step(r, 1.10) * step(abs(fract(an / .5236 + .5) - .5), .08), ai = max(step(abs(k.x * .5 - k.y * .866), .05) * step(0., k.x * .866 + k.y * .5) * step(r, .62), step(abs(k.x * .966 + k.y * .259), .035) * step(0., -k.x * .259 + k.y * .966) * step(r, .95)); vec3 o = mix(vec3(.62, .60, .54), vec3(.02), max(max(ch, ai), step(1.18, r))); c = o; gEm += o * uAllume * vec3(1.5, 1.2, .75); vit = 1.; }
        } else if (st > 9.5) { // une lucarne
          vec2 q = vec2(u - L * .5, y - H + .58); float co; vec3 bl = vec3(.60, .59, .55); c = bl; gBo = vec2(0.); float e = bt(q, vec2(.42, .50), aa); if (e > .001) { vec3 r = creux(q, vec2(.42, .50), .08, pl, co); float me = max(max(step(.37, abs(r.x)), step(.45, abs(r.y))), step(abs(r.x), .03)); if (co > .5) c = bl * .5; else if (me < .5) { gEm += vitre(r.xy, vec2(.42, .5), v, V, N0, h1(a * 3.), dist, uFenetres, 0.) * e; c = vec3(0.); noirV = 1. - e; } vit = e; }
        }
        // le haut et le bas du mur : la corniche et son ombre, la gouttière, la descente, le soubassement
        if (st < 1.5 || (st > 2.5 && st < 4.5)) {
          float t = H - y; if (t > -.02 && t < .8 && L > 1.5) { float co = bande(t, .0, .24, .015); vec3 cc = m < .5 && !peinte ? mix(base * 1.15, pierre, step(.5, h1(a * 4.3))) : min(base * 1.2, vec3(.6)); ${nord ? 'if (st < .5 && m < .5) { float de = step(.5, fract(u / .24)) * bande(t, .24, .40, .01); c = mix(c, base * 1.2, de * moy); c *= 1. - .35 * (1. - de) * bande(t, .24, .40, .01) * moy; }' : ''} c = mix(c, cc, co * moy); c *= 1. - .42 * bande(t, .24, .62, .10) * moy; noirV = max(noirV, co); }
          ${nord ? 'if (st < 1.5 && h1(a * 14.) > .35 && L > 3. && H > 4.) { float x = (u - .10) / .05; if (abs(x) < 1.) { c = vec3(.27, .28, .29) * (1. - .25 * step(abs(fract(y / 1.9) - .5), .03)); gBo = vec2(x * 1.3, 0.); noirV = 1.; } c *= 1. - .3 * bande(u, .15, .26, .05); }' : ''}
          if (vit < .5 && bou < .5) { float so = st < .5 ? .62 : .35; c = mix(c, (m < .5 && !peinte ? vec3(.21, .20, .185) : base * .6) * (.8 + su.g * .4), (1. - smoothstep(so - .01, so + .01, y)) * step(h1(a * 8.8), .8)); }
        }
        c *= mix(1., .60 + .40 * smoothstep(.0, .55, y), 1. - vit * .5) * (1. - .30 * (1. - smoothstep(.3, 1.9, y)) * smoothstep(.35, .7, su.g)); // la saleté, l'ombre du sol
        c = mix(c, nu * .80, (1. - moy) * .3);
      }
      diffuseColor.rgb = max(c, 0.) * noirV;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * (T0 * gBo.x + B0 * gBo.y));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEm;');
  };
  mat.customProgramCacheKey = () => `bola-facades-v3-${monde}`; return mat;
}
