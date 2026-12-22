// L'atelier des matières du mode histoire (22/12/2026) : ce que toutes les pièces de la ville se partagent. Le hasard
// rejouable, les toiles où l'on peint, les textures calculées une fois (le bruit qui salit tout, le feuillage, l'herbe),
// et la soudure des petits maillages colorés par sommet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const BASE = '/jeu/aventure/';
export const respirer = () => new Promise((r) => setTimeout(r, 0));
export function alea(graine) { let s = graine >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
export function toile(l, h) { const c = document.createElement('canvas'); c.width = l; c.height = h; return [c, c.getContext('2d')]; }

const chargeur = new THREE.TextureLoader();
export function image(nom, { srgb = true, aniso = 4 } = {}) {
  return chargeur.loadAsync(BASE + nom).then((t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; });
}
export const unie = (r, g, b, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };

/**
 * Le bruit qui se répète, en quatre voies : r, le grain (un point, une valeur) ; v, les taches (du nuage au grumeau) ;
 * b, les fissures (1 : on est dedans) ; a, les cailloux (0 au cœur, 1 au bord). Il salit le bitume, l'herbe et les murs,
 * fait les nuages et les flaques.
 */
export function peindreBruit(n = 512, graine = 9) {
  const r = alea(graine), d = new Uint8Array(n * n * 4), taches = new Float32Array(n * n);
  let poids = 0; for (const [m, w] of [[6, 1], [12, 0.56], [24, 0.34], [48, 0.2], [96, 0.12]]) {
    const g = Float32Array.from({ length: m * m }, r); poids += w; const pas = m / n;
    for (let y = 0; y < n; y++) { const v = y * pas, Y = Math.floor(v), b = v - Y, sb = b * b * (3 - 2 * b), l0 = Y * m, l1 = ((Y + 1) % m) * m; for (let x = 0; x < n; x++) { const u = x * pas, X = Math.floor(u), a = u - X, sa = a * a * (3 - 2 * a), X1 = (X + 1) % m; const h = g[l0 + X] + (g[l0 + X1] - g[l0 + X]) * sa, k = g[l1 + X] + (g[l1 + X1] - g[l1 + X]) * sa; taches[y * n + x] += w * (h + (k - h) * sb); } }
  }
  const C = 20, px = Float32Array.from({ length: C * C }, r), pz = Float32Array.from({ length: C * C }, r), e = C / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x * e, v = y * e, X = Math.floor(u), Y = Math.floor(v); let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = ((Y + j + C) % C) * C + ((X + i + C) % C), dx = X + i + px[k] - u, dy = Y + j + pz[k] - v, q = dx * dx + dy * dy; if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q; }
    const o = (y * n + x) * 4, t = taches[y * n + x] / poids, bord = Math.sqrt(f2) - Math.sqrt(f1);
    d[o] = r() * 255; d[o + 1] = 255 * Math.max(0, Math.min(1, (t - 0.5) * 1.75 + 0.5)); d[o + 2] = 255 * Math.max(0, 1 - bord / 0.055) * (t > 0.46 ? 1 : 0.25); d[o + 3] = 255 * Math.min(1, Math.max(0, 1 - bord * 2.2));
  }
  return d;
}
let BRUIT = null;
export function texBruit() {
  if (BRUIT) return BRUIT; const n = 512, t = new THREE.DataTexture(peindreBruit(n), n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return (BRUIT = t);
}

// ── les petits maillages : une couleur par sommet, tout soudé en un ──
export const colorer = (geo, c) => { const k = new THREE.Color(c), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo.index ? geo.toNonIndexed() : geo; };
const nu = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
export const souder = (l) => mergeGeometries(l.map(nu));
export const boite = (l, h, p, x, y, z, c, ry = 0) => colorer(new THREE.BoxGeometry(l, h, p).rotateY(ry).translate(x, y, z), c);
export const tube = (r0, r1, h, x, y, z, c, n = 8) => colorer(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y, z), c);
