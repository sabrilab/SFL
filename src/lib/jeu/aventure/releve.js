// Une ville relevée par ses géomètres (22/12/2026, Bola : « Je veux vraiment que tu me la cartographies »).
//
// Le fichier de Roubaix (geo.js, lireVille ; tools/bola27/aventure/releve.mjs) dit où est chaque bordure, chaque lampadaire,
// chaque potelet, chaque grille, au décimètre. Ici, on les dessine :
//   relever()   range tout par genre, et gare les voitures le long des vraies bordures : ni sur un passage piéton, ni devant
//               un garage, ni là où la rue est trop étroite pour qu'on y passe encore ;
//   Fusion      les petits objets (panneaux, feux, armoires, bornes…) sont trop divers pour des copies d'un même maillage :
//               ceux qui entourent le joueur sont recopiés dans un seul, refait quand il avance ;
//   Ruban       les grilles, les clôtures et les barrières : de même, un seul maillage, à claire-voie.
import * as THREE from 'three';
import { OBJET, CLOTURE } from './geo.js';
import { souder } from './matieres.js';
import { bte, teindre, tub, tuyau } from './mobilier.js';

const hz = (x, z, k = 0) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };

// ───────────────────────────────────────────────────────────────── les objets (l'avant vers +z : la rue ; x : le long d'elle)
const FER = '#3d4347', ZINC = '#8b9094', BLANC = '#eceae4', ROUGE = '#a81318', BLEU = '#12408c';
const disque = (r, y, x, c, n = 18, s = 1) => teindre(new THREE.CircleGeometry(r, n).rotateY((s * Math.PI) / 2).translate(x * s, y, 0), c);
const mat = (h, c = ZINC, r = 0.03) => tub(r, r, h, 0, 0, 0, c, 7);
/** Un panneau de la route sur son mât, tourné vers +x ; l'envers est en zinc. */
const panneau = (h, l) => souder([mat(h), ...l]);
const triangle = (r, y, x, c, bas = false) => teindre(new THREE.CircleGeometry(r, 3).rotateZ(bas ? -Math.PI / 2 : Math.PI / 2).rotateY(Math.PI / 2).translate(x, y, 0), c);
const OBJETS = {
  stationnement: () => panneau(2.62, [disque(0.325, 2.3, 0.035, ROUGE), disque(0.26, 2.3, 0.037, BLEU), teindre(new THREE.PlaneGeometry(0.055, 0.54).rotateZ(0.785).rotateY(Math.PI / 2).translate(0.039, 2.3, 0), ROUGE), disque(0.325, 2.3, 0.034, ZINC, 18, -1)]),
  interdit: () => panneau(2.62, [disque(0.325, 2.3, 0.035, ROUGE), teindre(new THREE.PlaneGeometry(0.46, 0.1).rotateY(Math.PI / 2).translate(0.038, 2.3, 0), BLANC), disque(0.325, 2.3, 0.034, ZINC, 18, -1)]),
  pieton: () => panneau(2.7, [teindre(new THREE.PlaneGeometry(0.56, 0.56).rotateY(Math.PI / 2).translate(0.035, 2.36, 0), BLEU), triangle(0.25, 2.3, 0.037, BLANC), teindre(new THREE.PlaneGeometry(0.06, 0.2).rotateZ(0.2).rotateY(Math.PI / 2).translate(0.039, 2.29, 0), '#15161a'), teindre(new THREE.PlaneGeometry(0.56, 0.56).rotateY(-Math.PI / 2).translate(0.03, 2.36, 0), ZINC)]),
  ceder: () => panneau(2.6, [triangle(0.42, 2.34, 0.035, ROUGE, true), triangle(0.29, 2.34, 0.037, BLANC, true), teindre(new THREE.CircleGeometry(0.42, 3).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0.03, 2.34, 0), ZINC)]),
  trente: () => panneau(2.62, [disque(0.325, 2.3, 0.035, ROUGE), disque(0.25, 2.3, 0.037, BLANC), bte(0.004, 0.2, 0.05, 0.038, 2.3, 0.075, '#15161a'), bte(0.004, 0.2, 0.05, 0.038, 2.3, -0.075, '#15161a'), disque(0.325, 2.3, 0.034, ZINC, 18, -1)]),
  feu: () => souder([mat(3.25, FER, 0.052), bte(0.2, 0.82, 0.24, 0.03, 2.78, 0, '#101214'), bte(0.02, 0.96, 0.4, -0.08, 2.78, 0, '#101214'), disque(0.085, 3.04, 0.134, [2.8, 0.09, 0.05], 14), disque(0.085, 2.78, 0.134, [0.10, 0.062, 0.01], 14), disque(0.085, 2.52, 0.134, [0.012, 0.09, 0.05], 14), bte(0.14, 0.4, 0.2, 0.02, 1.75, 0.0, '#101214'), disque(0.055, 1.84, 0.092, [1.6, 0.05, 0.03], 10), bte(0.09, 0.16, 0.09, 0, 1.12, 0.07, '#d3a512')]),
  hydrant: () => souder([tub(0.13, 0.11, 0.62, 0, 0, 0, ROUGE, 10), tub(0.14, 0.09, 0.11, 0, 0.62, 0, ROUGE, 10), tub(0.17, 0.17, 0.05, 0, 0, 0, '#2a2b2d', 10), ...[-1, 1].map((s) => teindre(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 8).rotateZ(Math.PI / 2).translate(s * 0.15, 0.42, 0), '#c9ccce'))]),
  abri: () => { const l = [bte(4.1, 0.09, 1.5, 0, 2.42, 0, '#23272b'), bte(4.0, 0.02, 1.36, 0, 2.365, 0, [1.7, 1.62, 1.45]), bte(2.4, 0.05, 0.34, -0.35, 0.47, -0.42, '#8a5f38'), bte(0.05, 0.45, 0.3, -1.3, 0.225, -0.42, FER), bte(0.05, 0.45, 0.3, 0.6, 0.225, -0.42, FER)]; for (const x of [-1.98, -0.66, 0.66, 1.98]) l.push(bte(0.06, 2.4, 0.06, x, 1.2, -0.68, '#23272b')); l.push(bte(0.06, 2.4, 0.06, -1.98, 1.2, 0.3, '#23272b')); for (const y of [0.32, 2.2]) l.push(bte(3.96, 0.045, 0.03, 0, y, -0.68, '#23272b')); for (const y of [0.32, 2.2]) l.push(bte(0.03, 0.045, 0.98, -1.98, y, -0.19, '#23272b')); return souder(l); },
  armoire: () => souder([bte(1, 1.12, 0.32, 0, 0.62, 0, '#7d8375'), bte(1.05, 0.05, 0.37, 0, 1.2, 0, '#666b60'), bte(0.98, 0.1, 0.3, 0, 0.05, 0, '#55575a'), bte(0.012, 1.0, 0.004, 0, 0.62, 0.163, '#3f443a'), bte(0.05, 0.12, 0.012, 0.08, 0.66, 0.165, '#2b2e28')]),
  lettres: () => souder([bte(0.1, 0.6, 0.1, 0, 0.3, 0, FER), bte(0.52, 0.76, 0.36, 0, 0.98, 0, '#e0a80c'), bte(0.56, 0.05, 0.4, 0, 1.38, 0, '#c48f08'), bte(0.36, 0.035, 0.01, 0, 1.2, 0.184, '#1b2a55'), bte(0.24, 0.2, 0.01, 0, 0.92, 0.184, '#1b2a55')]),
  arceau: () => souder([tuyau([0, 0, -0.36], [0, 0.72, -0.36], 0.024, 0.024, ZINC), tuyau([0, 0, 0.36], [0, 0.72, 0.36], 0.024, 0.024, ZINC), tuyau([0, 0.72, -0.36], [0, 0.82, -0.24], 0.024, 0.024, ZINC), tuyau([0, 0.72, 0.36], [0, 0.82, 0.24], 0.024, 0.024, ZINC), tuyau([0, 0.82, -0.24], [0, 0.82, 0.24], 0.024, 0.024, ZINC)]),
  poteau: () => { const b = '#8d8a82', l = [bte(0.24, 8.4, 0.17, 0, 4.2, 0, b), bte(0.1, 0.1, 1.0, 0, 8.0, 0, FER)]; for (const z of [-0.42, -0.14, 0.14, 0.42]) l.push(tub(0.03, 0.022, 0.12, 0, 8.05, z, '#d8d6cf', 5)); return souder(l); },
  catenaire: () => souder([tub(0.13, 0.09, 7.6, 0, 0, 0, '#6d7377', 9), tuyau([0, 6.3, 0], [0, 6.75, 3.1], 0.034, 0.03, '#6d7377'), tuyau([0, 7.4, 0], [0, 6.75, 2.6], 0.012, 0.012, FER, 4), bte(0.04, 0.3, 0.04, 0, 6.5, 2.9, '#4a2b20')]),
  fleches: () => souder([mat(3.05, ZINC, 0.045), ...[[2.86, BLEU], [2.55, BLANC], [2.24, BLANC]].flatMap(([y, c], k) => [bte(0.035, 0.26, 1.22, 0.06, y, k % 2 ? -0.5 : 0.5, c), bte(0.037, 0.05, 0.76, 0.0605, y, k % 2 ? -0.42 : 0.42, c === BLANC ? '#26282c' : BLANC)])]),
  avaloir: () => { const l = [bte(0.78, 0.008, 0.5, 0, 0.012, 0, '#202224')]; for (let k = 0; k < 9; k++) l.push(bte(0.045, 0.006, 0.42, -0.32 + k * 0.08, 0.02, 0, '#4b4e50')); return souder(l); },
  plaque: () => { const l = [teindre(new THREE.CircleGeometry(0.36, 18).rotateX(-Math.PI / 2).translate(0, 0.011, 0), '#26282a'), teindre(new THREE.CircleGeometry(0.315, 18).rotateX(-Math.PI / 2).translate(0, 0.015, 0), '#4d4b47')]; for (let k = -2; k < 3; k++) l.push(bte(0.5 - Math.abs(k) * 0.09, 0.004, 0.035, 0, 0.017, k * 0.1, '#33322f')); return souder(l); },
  regard: () => souder([teindre(new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2).translate(0, 0.011, 0), '#26282a'), teindre(new THREE.PlaneGeometry(0.54, 0.54).rotateX(-Math.PI / 2).translate(0, 0.015, 0), '#54524d')]),
  plot: () => souder([tub(0.2, 0.17, 0.42, 0, 0, 0, '#8f8b82', 10), tub(0.17, 0.09, 0.08, 0, 0.42, 0, '#a09c93', 10)]),
  projecteur: () => { const l = [tub(0.14, 0.08, 11.4, 0, 0, 0, '#5b6165', 9), tub(0.22, 0.22, 0.08, 0, 0, 0, '#44494c', 9), bte(1.5, 0.09, 0.09, 0, 11.2, 0, '#5b6165')]; for (const x of [-0.6, 0, 0.6]) l.push(bte(0.42, 0.3, 0.16, x, 11.36, 0.12, '#2b2f32'), bte(0.36, 0.24, 0.02, x, 11.34, 0.21, [7.5, 7.2, 6.4])); return souder(l); },
};
/** Une lanterne sur sa façade : la potence, la tête ; la lampe éclaire la rue étroite. */
export const lanterne = () => ({ geo: souder([bte(0.14, 0.3, 0.05, 0, 5.3, 0.025, FER), tuyau([0, 5.36, 0.03], [0, 5.62, 0.7], 0.026, 0.022, FER), tuyau([0, 5.62, 0.7], [0, 5.62, 0.95], 0.022, 0.022, FER), bte(0.24, 0.09, 0.56, 0, 5.6, 1.14, '#5a6064'), bte(0.17, 0.02, 0.42, 0, 5.55, 1.15, [10.5, 6.9, 3.4])]), tete: 1.15, haut: 5.55 });
/** Un candélabre bas, comme dans le centre : un mât rond, une tête plate. */
export const candelabre = () => ({ geo: souder([tub(0.085, 0.085, 0.5, 0, 0, 0, '#2e3336', 9), tub(0.052, 0.045, 4.1, 0, 0.45, 0, '#2e3336', 8), tub(0.3, 0.33, 0.07, 0, 4.62, 0, '#2e3336', 14), tub(0.11, 0.24, 0.1, 0, 4.5, 0, [9.5, 7.0, 4.2], 12)]), tete: 0, haut: 4.55 });

// ───────────────────────────────────────────────────────────────── un seul maillage pour tout ce qui entoure le joueur
/** objets : [{ g : le nom d'un modèle, x, z, r, ex, ey }] ; il en porte max sommets, dans un rayon de rayon mètres. Le même contrat qu'un Semis (ville.js). */
export class Fusion {
  constructor(objets, matiere, max, rayon, ombre = true) {
    this.modeles = new Map(); this.cases = new Map(); this.x = this.z = 1e9; this.max = max; this.rayon = rayon; this.pas = Math.max(5, rayon * 0.1);
    for (const o of objets) { const k = this.cle(Math.floor(o.x / 40), Math.floor(o.z / 40)); if (!this.cases.has(k)) this.cases.set(k, []); this.cases.get(k).push(o); }
    const g = new THREE.BufferGeometry(), a = (n) => { const b = new THREE.BufferAttribute(new Float32Array(max * n), n); b.setUsage(THREE.DynamicDrawUsage); return b; }; g.setAttribute('position', a(3)); g.setAttribute('normal', a(3)); g.setAttribute('color', a(3)); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, matiere); this.mesh.frustumCulled = false; this.mesh.castShadow = ombre; this.mesh.receiveShadow = true;
  }
  cle(a, b) { return (a + 512) * 1024 + b + 512; }
  modele(nom) { let m = this.modeles.get(nom); if (!m) { const g = OBJETS[nom](), q = g.index ? g.toNonIndexed() : g; m = { p: q.attributes.position.array, n: q.attributes.normal.array, c: q.attributes.color.array, k: q.attributes.position.count }; this.modeles.set(nom, m); } return m; }
  maj(x, z, force = false) {
    if (!force && Math.hypot(x - this.x, z - this.z) < this.pas) return; this.x = x; this.z = z; const l = [], R = this.rayon;
    for (let a = Math.floor((x - R) / 40); a <= Math.floor((x + R) / 40); a++) for (let b = Math.floor((z - R) / 40); b <= Math.floor((z + R) / 40); b++) for (const o of this.cases.get(this.cle(a, b)) ?? []) { const d = (o.x - x) ** 2 + (o.z - z) ** 2; if (d < R * R) l.push([d, o]); }
    l.sort((p, q) => p[0] - q[0]); const { position: P, normal: N, color: C } = this.mesh.geometry.attributes; let n = 0;
    for (const [, o] of l) {
      const m = this.modele(o.g); if (n + m.k > this.max) break; const c = Math.cos(o.r ?? 0), s = Math.sin(o.r ?? 0), ex = o.ex ?? 1, ey = o.ey ?? 1; C.array.set(m.c, n * 3);
      for (let k = 0, i = n * 3; k < m.k * 3; k += 3, i += 3) { const u = m.p[k] * ex, w = m.p[k + 2]; P.array[i] = o.x + u * c + w * s; P.array[i + 1] = m.p[k + 1] * ey; P.array[i + 2] = o.z - u * s + w * c; const a = m.n[k], b = m.n[k + 2]; N.array[i] = a * c + b * s; N.array[i + 1] = m.n[k + 1]; N.array[i + 2] = -a * s + b * c; } n += m.k;
    }
    this.mesh.geometry.setDrawRange(0, n); for (const a of [P, N, C]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 3); a.needsUpdate = true; }
  }
}

// ───────────────────────────────────────────────────────────────── les grilles
/** Les clôtures à claire-voie : des barreaux, un treillis soudé, des garde-corps ; de loin, un voile. */
export class Ruban {
  constructor(clotures, max, rayon) {
    this.cases = new Map(); this.x = this.z = 1e9; this.max = max; this.rayon = rayon; this.pas = rayon * 0.08; let n = 0;
    for (const c of clotures) { let u = 0; const g = hz(c.p[0], c.p[1]), genre = c.t === CLOTURE.GARDE ? 2 : g < 0.5 ? 1 : 0; for (let k = 2; k < c.p.length; k += 2) { const [ax, az, bx, bz] = c.p.subarray(k - 2, k + 2), l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue; const s = { ax, az, bx, bz, u, l, h: c.h, genre: genre + Math.floor(g * 97) / 100 }; u += l; const q = this.cle(Math.floor((ax + bx) / 100), Math.floor((az + bz) / 100)); if (!this.cases.has(q)) this.cases.set(q, []); this.cases.get(q).push(s); n++; } } this.n = n;
    const g = new THREE.BufferGeometry(), a = (t) => { const b = new THREE.BufferAttribute(new Float32Array(max * 4 * t), t); b.setUsage(THREE.DynamicDrawUsage); return b; }; g.setAttribute('position', a(3)); g.setAttribute('normal', a(3)); g.setAttribute('aU', a(4)); const I = new Uint16Array(max * 6); for (let k = 0; k < max; k++) I.set([0, 1, 2, 0, 2, 3].map((q) => k * 4 + q), k * 6); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, matiereGrilles()); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 2; this.mesh.name = 'grilles';
  }
  cle(a, b) { return (a + 512) * 1024 + b + 512; }
  maj(x, z, force = false) {
    if (!force && Math.hypot(x - this.x, z - this.z) < this.pas) return; this.x = x; this.z = z; const l = [], R = this.rayon, { position: P, normal: N, aU: A } = this.mesh.geometry.attributes;
    for (let a = Math.floor((x - R) / 50); a <= Math.floor((x + R) / 50); a++) for (let b = Math.floor((z - R) / 50); b <= Math.floor((z + R) / 50); b++) for (const s of this.cases.get(this.cle(a, b)) ?? []) l.push([((s.ax + s.bx) / 2 - x) ** 2 + ((s.az + s.bz) / 2 - z) ** 2, s]);
    if (l.length > this.max) l.sort((p, q) => p[0] - q[0]); const n = Math.min(this.max, l.length);
    for (let k = 0; k < n; k++) { const s = l[k][1], nx = (s.bz - s.az) / s.l, nz = -(s.bx - s.ax) / s.l; [[s.ax, 0, s.az, s.u], [s.ax, s.h, s.az, s.u], [s.bx, s.h, s.bz, s.u + s.l], [s.bx, 0, s.bz, s.u + s.l]].forEach(([X, Y, Z, u], i) => { const o = (k * 4 + i) * 3; P.array[o] = X; P.array[o + 1] = Y; P.array[o + 2] = Z; N.array[o] = nx; N.array[o + 1] = 0; N.array[o + 2] = nz; A.array.set([u, Y, s.h, s.genre], (k * 4 + i) * 4); }); }
    this.mesh.geometry.setDrawRange(0, n * 6); for (const [a, t] of [[P, 3], [N, 3], [A, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4 * t); a.needsUpdate = true; }
  }
}
function matiereGrilles() {
  const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aU; varying vec4 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = aU;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vU;
      float barre(float x, float pas, float e, float f) { float d = abs(fract(x / pas) - .5) * pas; return 1. - smoothstep(e - f * .5, e + f * .5, .5 * pas - d); }`)
      .replace('#include <color_fragment>', `
      float g = floor(vU.w), al = fract(vU.w), fx = max(fwidth(vU.x), .001), fy = max(fwidth(vU.y), .001), h = vU.z, t, moyen; vec2 p = vU.xy; vec3 c;
      if (g < .5) { t = max(barre(p.x, .115, .010, fx), max(1. - smoothstep(.02, .02 + fy, abs(p.y - h + .10)), 1. - smoothstep(.02, .02 + fy, abs(p.y - .16)))); t = max(t, barre(p.x, 2.5, .036, fx)); moyen = .26; c = al < .34 ? vec3(.016, .040, .026) : al < .62 ? vec3(.018, .019, .021) : al < .8 ? vec3(.55, .54, .51) : vec3(.085, .032, .022); }
      else if (g < 1.5) { t = max(barre(p.x, .05, .0032, fx) * (1. - smoothstep(.012, .03, fx)) + .13 * smoothstep(.012, .03, fx), barre(p.y, .2, .004, fy) * (1. - smoothstep(.05, .12, fy)) + .05 * smoothstep(.05, .12, fy)); t = max(t, barre(p.x, 2.5, .032, fx)); moyen = .20; c = al < .62 ? vec3(.014, .062, .036) : vec3(.040, .044, .048); }
      else { t = max(max(1. - smoothstep(.026, .026 + fy, abs(p.y - h + .03)), 1. - smoothstep(.018, .018 + fy, abs(p.y - h * .55))), barre(p.x, 1.6, .028, fx)); t = max(t, 1. - smoothstep(.014, .014 + fy, abs(p.y - .14))); moyen = .17; c = al < .5 ? vec3(.030, .036, .048) : vec3(.23, .24, .25); }
      diffuseColor.rgb = c; diffuseColor.a = mix(t, moyen, smoothstep(.06, .24, fx)); if (diffuseColor.a < .02) discard;`);
  };
  m.customProgramCacheKey = () => 'bola-grilles-v1'; return m;
}

// ───────────────────────────────────────────────────────────────── ranger, garer
/** Les clôtures qui restent quand libre(x, z) refuse un endroit : une place où l'on joue, un terrain qui a déjà les siennes. */
export function degager(clotures, libre) {
  const L = []; for (const c of clotures) {
    let q = []; const p = c.p, fin = () => { if (q.length > 2) L.push({ ...c, p: Float32Array.from(q) }); q = []; }; if (libre(p[0], p[1])) q.push(p[0], p[1]);
    for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 2)); for (let i = 1; i <= n; i++) { const x = p[k - 2] + (dx * i) / n, z = p[k - 1] + (dz * i) / n; if (!libre(x, z)) fin(); else if (i === n || !q.length) q.push(x, z); else if (!libre(p[k - 2] + (dx * (i + 1)) / n, p[k - 1] + (dz * (i + 1)) / n)) q.push(x, z); } } fin();
  } return L;
}
/**
 * d : la ville ; bord(x, z) : à combien l'on est de la bordure (m, positif sur la chaussée) ; hors, cache, solide : ceux de
 * mobilier.js ; terrain(x, z) : sur un terrain de sport, ou tout contre. Rend { autos, mats, bas, lanternes, bancs, poubelles, bornes, panneaux, menus, hautes, grilles, fils }.
 */
export function relever({ d, solide, hors, cache, terrain, bord }) {
  const R = { autos: [], mats: [], bas: [], lanternes: [], bancs: [], poubelles: [], bornes: [], panneaux: [], menus: [], hautes: [], grilles: d.clotures.filter((c) => c.t === CLOTURE.GRILLE || c.t === CLOTURE.GARDE), fils: null }, poteaux = [];
  const G = new Map(), C = 8, cle = (x, z) => (Math.floor(x / C) + 512) * 1024 + Math.floor(z / C) + 512, noter = (x, z, q) => { const k = cle(x, z); if (!G.has(k)) G.set(k, []); G.get(k).push({ x, z, ...q }); };
  function* autour(x, z, r) { for (let a = Math.floor((x - r) / C); a <= Math.floor((x + r) / C); a++) for (let b = Math.floor((z - r) / C); b <= Math.floor((z + r) / C); b++) yield* G.get((a + 512) * 1024 + b + 512) ?? []; }
  for (const p of d.passages) noter(p.x, p.z, { passage: true, l: p.l, a: p.a });
  for (const o of d.objets) {
    const { x, z, t, a } = o; if (!hors(x, z) || terrain(x, z)) continue; const nx = Math.sin(a), nz = Math.cos(a), q = { x, z, r: a };
    if (t === OBJET.LAMPADAIRE) { if (cache(x, z, 1.5)) continue; const h = o.p / 16, petit = h > 3.2 && h < 6.3, m = { x, z, r: a - Math.PI / 2, u: [-nz, nx] }; if (petit) R.bas.push({ ...m, ey: Math.max(0.82, h / 4.7) }); else R.mats.push({ ...m, ey: h > 6.3 && h < 11 ? h / 7.9 : 1 }); }
    else if (t === OBJET.LANTERNE) R.lanternes.push(q);
    else if (t === OBJET.POTELET) R.bornes.push(q); else if (t === OBJET.BANC) R.bancs.push(q); else if (t === OBJET.CORBEILLE) R.poubelles.push(q);
    else if (t === OBJET.AFFICHE) { if (o.p > 18) R.panneaux.push({ x, z, r: a + Math.PI / 2 }); }
    else if (t === OBJET.PANNEAU) { let pieton = false; for (const p of autour(x, z, 7)) if (p.passage && Math.hypot(p.x - x, p.z - z) < 7) pieton = true; const v = hz(x, z), g = pieton && v < 0.6 ? 'pieton' : v < 0.42 ? 'stationnement' : v < 0.62 ? 'interdit' : v < 0.8 ? 'trente' : 'ceder'; R.menus.push({ ...q, g, r: a + (v * 7 % 1 < 0.5 ? 0 : Math.PI) }); }
    else if (t === OBJET.FEU) R.menus.push({ ...q, g: 'feu', r: a + (hz(x, z) < 0.5 ? 0 : Math.PI) }); else if (t === OBJET.BORNE_INCENDIE) { R.menus.push({ ...q, g: 'hydrant' }); noter(x, z, { vide: 3 }); }
    else if (t === OBJET.ABRI) { R.menus.push({ ...q, g: 'abri' }); R.panneaux.push({ x: x + Math.cos(a) * 1.95 - nx * 0.2, z: z - Math.sin(a) * 1.95 - nz * 0.2, r: a + Math.PI / 2 }); noter(x, z, { vide: 12 }); }
    else if (t === OBJET.ARMOIRE) R.menus.push({ ...q, g: 'armoire', ex: Math.max(0.36, Math.min(1.7, (o.p || 14) / 20)), ey: 0.75 + hz(x, z) * 0.4 }); else if (t === OBJET.BOITE_LETTRES) R.menus.push({ ...q, g: 'lettres' });
    else if (t === OBJET.ARCEAUX) { const n = Math.max(1, Math.min(8, Math.round(o.p / 20 / 0.85))); for (let k = 0; k < n; k++) { const e = (k - (n - 1) / 2) * 0.85; R.menus.push({ x: x + Math.cos(a) * e, z: z - Math.sin(a) * e, r: a, g: 'arceau' }); } }
    else if (t === OBJET.POTEAU) { R.hautes.push({ ...q, g: 'poteau', r: a + Math.PI / 2 }); poteaux.push({ x, z, u: [-nz, nx] }); } else if (t === OBJET.CATENAIRE) R.hautes.push({ ...q, g: 'catenaire' }); else if (t === OBJET.MAT) R.hautes.push({ ...q, g: 'projecteur', ey: o.p > 90 && o.p < 220 ? o.p / 16 / 11.4 : 0.9 });
    else if (t === OBJET.FLECHES) R.menus.push({ ...q, g: 'fleches' }); else if (t === OBJET.AVALOIR) R.menus.push({ ...q, g: 'avaloir', x: x + nx * 0.02, z: z + nz * 0.02 }); else if (t === OBJET.PLAQUE) R.menus.push({ ...q, g: hz(x, z) < 0.55 ? 'plaque' : 'regard' }); else if (t === OBJET.PLOT) R.menus.push({ ...q, g: 'plot' });
  }
  // les garages et les portails restent libres
  for (const b of d.bats) for (const p of b.portes ?? []) if (p.l > 1.9) { const n = b.p.length / 2, A = [b.p[p.k * 2], b.p[p.k * 2 + 1]], j = (p.k + 1) % n, dx = b.p[j * 2] - A[0], dz = b.p[j * 2 + 1] - A[1], l = Math.hypot(dx, dz) || 1; noter(A[0] + (dx / l) * p.u, A[1] + (dz / l) * p.u, { sortie: p.l }); }
  for (const c of d.clotures) if (c.t === CLOTURE.PORTAIL) { const n = c.p.length, l = Math.hypot(c.p[n - 2] - c.p[0], c.p[n - 1] - c.p[1]); if (l > 1.9) noter((c.p[0] + c.p[n - 2]) / 2, (c.p[1] + c.p[n - 1]) / 2, { sortie: l }); }
  // une place tous les 5,4 m de bordure droite
  for (const p of d.chaussee) {
    const n = p.length / 2, S = new Float32Array(n + 1); for (let k = 0; k < n; k++) { const j = (k + 1) % n; S[k + 1] = S[k] + Math.hypot(p[j * 2] - p[k * 2], p[j * 2 + 1] - p[k * 2 + 1]); } const T = S[n]; if (T < 14) continue; let i = 0;
    const a = (s) => { s = Math.max(0, Math.min(T - 1e-3, s)); while (i > 0 && S[i] > s) i--; while (S[i + 1] <= s) i++; const j = (i + 1) % n, t = (s - S[i]) / (S[i + 1] - S[i] || 1); return [p[i * 2] + (p[j * 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[j * 2 + 1] - p[i * 2 + 1]) * t]; };
    for (let s = 3.2; s < T - 3; s += 5.4) {
      const [ax, az] = a(s - 2.6), [cx, cz] = a(s), [bx, bz] = a(s + 2.6), l = Math.hypot(bx - ax, bz - az); if (l < 5.12) continue; const ux = (bx - ax) / l, uz = (bz - az) / l, nx = -uz, nz = ux; if (Math.abs((cx - ax) * nx + (cz - az) * nz) > 0.16) continue;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2; let w = 0; while (w < 16 && bord(mx + nx * (w + 0.4), mz + nz * (w + 0.4)) > 0) w += 0.4; if (w < 4.9 || (w < 7.2 && nx * 0.83 + nz * 0.56 < 0)) continue; const v = hz(mx, mz); if (v > (w > 9 ? 0.46 : 0.70)) continue;
      let libre = true; for (const q of autour(mx, mz, 14)) { const e = (q.x - mx) * ux + (q.z - mz) * uz, t = (q.x - mx) * nx + (q.z - mz) * nz; if (q.passage) { if (Math.abs(e) < 5.6 && Math.abs(t) < q.l + 3) libre = false; } else if (q.vide) { if (Math.abs(e) < q.vide && Math.abs(t) < 5) libre = false; } else if (Math.abs(e) < q.sortie / 2 + 2.3 && t < 0.5 && t > -8) libre = false; if (!libre) break; } if (!libre) continue;
      const e = 1.0 + (hz(mx, mz, 1) - 0.5) * 0.16, f = (hz(mx, mz, 2) - 0.5) * 0.7, x = mx + nx * e + ux * f, z = mz + nz * e + uz * f; if (solide.hauteur(x, z) || !hors(x, z) || terrain(x, z)) continue; R.autos.push({ x, z, r: -Math.atan2(uz, ux) + (hz(mx, mz, 3) - 0.5) * 0.05 });
    }
  }
  // les fils, d'un poteau au suivant
  const W = []; for (const a of poteaux) { let b = null, m = 52; for (const c of poteaux) { if (c === a) continue; const dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz); if (l > 14 && l < m && Math.abs(dx * a.u[0] + dz * a.u[1]) / l > 0.9 && dx * a.u[0] + dz * a.u[1] > 0) { b = c; m = l; } } if (!b) continue; for (const e of [-0.42, -0.14, 0.14, 0.42]) { let av = null; for (let k = 0; k <= 7; k++) { const t = k / 7, q = [a.x + (b.x - a.x) * t - a.u[1] * e, 8.16 - Math.sin(t * Math.PI) * (0.35 + m * 0.012), a.z + (b.z - a.z) * t + a.u[0] * e]; if (av) W.push(...av, ...q); av = q; } } }
  if (W.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); R.fils = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#17181b', transparent: true, opacity: 0.6 })); R.fils.name = 'fils'; }
  return R;
}
