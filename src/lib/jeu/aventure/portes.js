// Les portes où l'on entre (22/12/2026, Ilyes : « rends des maisons accessibles, qu'on puisse rentrer dedans »). Une façade est
// peinte par son shader (facades.js) ; ces maisons-là ont en plus une vraie porte, en relief : on les repère de loin, et l'on
// voit la pièce par l'ouverture. À Roubaix, la pierre de taille, l'imposte et la lanterne ; à Rio, l'encadrement peint, le
// petit toit de tuiles et les fanions ; à Tokyo, le bois sombre, l'auvent, le noren et la lanterne de papier.
//
// Le repère est celui du seuil (seuils.js) : x vers la droite de celui qui entre, z vers la rue ; tout est dehors, z ≥ 0. Une
// couleur par sommet : le blanc exact prend la couleur de la maison ; au-delà de 1, c'est du verre, et ce qui dépasse est sa
// lumière, qui s'allume avec la nuit.
import * as THREE from 'three';
import { alea, souder, toile } from './matieres.js';
import { bte, teindre, tuyau } from './mobilier.js';
import { eclairer } from './lumiere.js';

const PEINT = [1, 1, 1], PI = Math.PI, D = 0.62; // (la demi-largeur du percement : pieces/plans.js, PORTE)
const feu = (r, v, b) => [1 + r, 1 + v, 1 + b];
/** L'ouverture libre entre les montants (la vitre de profondeur de maisons-vue.js s'y pose). */
export const JOUR = { l: 2 * D - 0.1, h: 2.2 };

/** Une planche en pente : large de l (x), longue de p dans la pente, d'épaisseur e, du mur (y0, z0) vers la rue, plongeant de a radians. */
const pente = (l, e, p, x, y0, z0, a, c) => teindre(new THREE.BoxGeometry(l, e, p).translate(0, 0, p / 2).rotateX(a).translate(x, y0, z0), c);
/** Des tuiles rondes, d'un bord à l'autre de l'auvent : un rang de dessous, un rang de dessus. */
function tuiles(l, larg, p, y0, z0, a, r, teintes, R) {
  const n = Math.round(larg / (r * 2.05)); for (let k = 0; k < n; k++) for (const [d, long, dy] of [[0, p, 0], [p * 0.52, p * 0.5, r * 0.22]]) l.push(teindre(new THREE.CylinderGeometry(r * 1.04, r * 0.94, long, 7, 1, true, PI / 2, PI).rotateX(PI / 2).translate(0, dy, d + long / 2).rotateX(a).translate((k - (n - 1) / 2) * (larg / n), y0, z0), teintes[Math.floor(R() * teintes.length)]));
}
/** Une touffe de feuilles : une boule cabossée. */
export const touffe = (r, x, y, z, c, R) => { const g = new THREE.IcosahedronGeometry(r, 2), P = g.attributes.position, vu = new Map(); for (let k = 0; k < P.count; k++) { const cle = `${P.getX(k).toFixed(3)},${P.getY(k).toFixed(3)},${P.getZ(k).toFixed(3)}`; if (!vu.has(cle)) vu.set(cle, 0.84 + R() * 0.3); const e = vu.get(cle); P.setXYZ(k, P.getX(k) * e, P.getY(k) * e, P.getZ(k) * e); } g.attributes.normal.copyArray(P.array); g.normalizeNormals(); return teindre(g.translate(x, y, z), c); };
const pot = (r0, r1, h, x, z, c) => [teindre(new THREE.CylinderGeometry(r1, r0, h, 14).translate(x, h / 2, z), c), teindre(new THREE.CylinderGeometry(r1 * 0.86, r1 * 0.86, 0.01, 12).translate(x, h + 0.002, z), '#2a1e14')];
const lampe = (r, sy, x, y, z, c) => teindre(new THREE.SphereGeometry(r, 14, 10).scale(1, sy, 1).translate(x, y, z), c);

// ───────────────────────────────────────────────────────────────── les encadrements
/** Ce que les trois ont en commun : les montants et la traverse de bois autour du passage, l'imposte éclairée. */
function dormant(bois, verre, y1 = 2.62) {
  const l = [bte(2 * D, 0.06, 0.07, 0, 2.23, 0.022, bois), bte(2 * D, 0.05, 0.05, 0, y1 + 0.02, 0.014, bois), bte(2 * D - 0.08, y1 - 2.24, 0.012, 0, (2.24 + y1) / 2, 0.007, verre)];
  for (const s of [-1, 1]) l.push(bte(0.05, y1 + 0.04, 0.05, s * (D - 0.025), (y1 + 0.04) / 2, 0.012, bois)); return l;
}
const CADRES = {
  nord() {
    const R = alea(7), gres = ['#b3aa99', '#beb5a4', '#a69e8f', '#b8af9e'], g = () => gres[Math.floor(R() * 4)], bleue = '#646b71', l = dormant(PEINT, feu(1.05, 0.66, 0.32));
    for (const x of [-0.2, 0.2]) l.push(bte(0.024, 0.36, 0.03, x, 2.43, 0.022, PEINT));
    // les piédroits : une pierre longue, une courte, un joint creux entre elles ; le pied en pierre bleue
    for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) { const w = k % 2 ? 0.17 : 0.27, h = 0.445; l.push(bte(w, h - 0.014, 0.05 + 0.014 * (k % 2 ? 0 : 1), s * (D + w / 2), k * h + h / 2, 0.03, k ? g() : bleue)); } }
    l.push(bte(1.84, 0.24, 0.066, 0, 2.785, 0.033, g()), bte(1.9, 0.034, 0.1, 0, 2.922, 0.05, gres[0]), bte(1.98, 0.05, 0.16, 0, 2.964, 0.08, gres[1]));
    { const c = new THREE.BoxGeometry(0.26, 0.3, 0.11), P = c.attributes.position; for (let k = 0; k < P.count; k++) if (P.getY(k) < 0) P.setX(k, P.getX(k) * 0.68); c.computeVertexNormals(); l.push(teindre(c.translate(0, 2.775, 0.055), gres[1])); }
    // le seuil, le paillasson, la sonnette, la lanterne, le buis
    l.push(bte(1.7, 0.044, 0.4, 0, 0, 0.2, bleue), bte(0.76, 0.012, 0.3, 0, 0.026, 0.21, '#4d3b27'), bte(0.055, 0.1, 0.02, 0.76, 1.24, 0.07, '#8a6a30'), lampe(0.011, 1, 0.76, 1.25, 0.082, '#e9e2d2'));
    const x = 1.07; l.push(bte(0.09, 0.2, 0.018, x, 2.14, 0.012, '#141517'), tuyau([x, 2.2, 0.02], [x, 2.27, 0.15], 0.011, 0.011, '#141517'), tuyau([x, 2.27, 0.15], [x, 2.2, 0.15], 0.007, 0.007, '#141517'));
    l.push(teindre(new THREE.CylinderGeometry(0.018, 0.092, 0.07, 6).translate(x, 2.17, 0.15), '#141517'), teindre(new THREE.CylinderGeometry(0.07, 0.048, 0.17, 6).translate(x, 2.05, 0.15), feu(2.6, 1.7, 0.86)), teindre(new THREE.CylinderGeometry(0.056, 0.03, 0.03, 6).translate(x, 1.95, 0.15), '#141517')); for (let k = 0; k < 6; k++) { const a = (k / 6) * 2 * PI + PI / 6; l.push(tuyau([x + Math.sin(a) * 0.05, 1.96, 0.15 + Math.cos(a) * 0.05], [x + Math.sin(a) * 0.072, 2.14, 0.15 + Math.cos(a) * 0.072], 0.005, 0.005, '#141517', 4)); }
    l.push(...pot(0.11, 0.14, 0.27, -1.08, 0.2, '#7f4632'), touffe(0.19, -1.08, 0.43, 0.2, '#2c4a22', R)); return l;
  },
  rio() {
    const R = alea(11), blanc = '#efe8da', l = dormant(blanc, feu(1.0, 0.7, 0.36)), terre = ['#a04c2c', '#b35d38', '#8d4027', '#bd6c45'];
    // l'imposte : un claustra de ciment ; l'encadrement peint, cerné de blanc
    for (let k = 0; k < 8; k++) l.push(bte(0.02, 0.36, 0.035, -0.49 + k * 0.14, 2.43, 0.024, blanc)); for (const y of [2.34, 2.43, 2.52]) l.push(bte(1.14, 0.02, 0.034, 0, y, 0.024, blanc));
    for (const s of [-1, 1]) l.push(bte(0.17, 2.66, 0.034, s * (D + 0.085), 1.33, 0.018, PEINT), bte(0.04, 2.86, 0.044, s * (D + 0.19), 1.43, 0.022, blanc)); l.push(bte(1.58, 0.2, 0.034, 0, 2.74, 0.018, PEINT), bte(1.66, 0.04, 0.044, 0, 2.86, 0.022, blanc));
    // le petit toit : deux consoles, un plancher, des tuiles canal
    for (const s of [-1, 1]) l.push(bte(0.06, 0.5, 0.06, s * 0.84, 2.84, 0.03, '#5a3620'), bte(0.06, 0.06, 0.52, s * 0.84, 2.86, 0.27, '#5a3620'), tuyau([s * 0.84, 2.62, 0.05], [s * 0.84, 2.84, 0.4], 0.025, 0.025, '#5a3620', 5));
    l.push(pente(2.02, 0.026, 0.68, 0, 3.13, 0, 0.42, '#6f4528'), bte(2.04, 0.075, 0.024, 0, 2.86, 0.63, '#6f4528')); tuiles(l, 2.06, 0.74, 3.16, -0.01, 0.42, 0.068, terre, R);
    // les fanions, l'ampoule nue, la marche de ciment, la plante
    const pt = (u) => [-0.96 + u * 1.92, 2.8 - Math.sin(u * PI) * 0.1, 0.62]; for (let k = 0; k < 12; k++) l.push(tuyau(pt(k / 12), pt((k + 1) / 12), 0.003, 0.003, '#e9e2d2', 3));
    ['#e0a72e', '#2c6e8f', '#c8452e', '#3f8a4f', '#e9e2d2', '#d8518a', '#e0a72e', '#2c6e8f', '#c8452e', '#3f8a4f'].forEach((c, k) => { const [x, y, z] = pt((k + 0.7) / 10.4), g = new THREE.BufferGeometry(); const a = [x - 0.07, y, z], b = [x + 0.07, y, z], d = [x, y - 0.16, z + 0.012]; g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...d, ...b, ...b, ...d, ...a], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3)); l.push(teindre(g, c)); });
    l.push(tuyau([0.5, 2.98, 0.3], [0.5, 2.8, 0.3], 0.004, 0.004, '#17181a', 4), teindre(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 8).translate(0.5, 2.79, 0.3), '#17181a'), lampe(0.034, 1.2, 0.5, 2.74, 0.3, feu(3.4, 2.4, 1.3)));
    l.push(bte(1.62, 0.044, 0.46, 0, 0, 0.23, '#8f8a80'), ...pot(0.12, 0.17, 0.3, 1.1, 0.23, '#a85a36')); for (let k = 0; k < 13; k++) { const a = k * 2.4, e = 0.16 + R() * 0.16, h = 0.34 + R() * 0.34; l.push(teindre(new THREE.ConeGeometry(0.045, h, 4).scale(1, 1, 0.22).translate(0, h / 2, 0).rotateX(e * 2.6).rotateY(a).translate(1.1, 0.3, 0.23), ['#2f6a34', '#3d7d3c', '#28592e'][k % 3])); } return l;
  },
  tokyo() {
    const R = alea(17), bois = '#33261d', l = dormant(bois, feu(0.95, 0.72, 0.42)), ardoise = ['#3b4046', '#454a51', '#343940'];
    // le claustra de l'imposte, les poteaux, la poutre
    for (let k = 0; k < 15; k++) l.push(bte(0.018, 0.36, 0.03, -0.532 + k * 0.076, 2.43, 0.026, bois)); l.push(bte(1.14, 0.018, 0.034, 0, 2.5, 0.026, bois));
    for (const s of [-1, 1]) l.push(bte(0.13, 2.9, 0.11, s * (D + 0.065), 1.45, 0.055, bois), bte(0.17, 0.09, 0.15, s * (D + 0.065), 0.045, 0.075, '#7d7f7c')); l.push(bte(1.78, 0.17, 0.13, 0, 2.725, 0.065, bois));
    // l'auvent : ses chevrons, son plancher, ses tuiles grises
    for (let k = 0; k < 7; k++) l.push(pente(0.045, 0.05, 0.7, -0.93 + k * 0.31, 3.0, 0, 0.3, bois)); l.push(pente(2.04, 0.022, 0.74, 0, 3.04, 0, 0.3, '#5b4634'), bte(2.06, 0.06, 0.026, 0, 2.835, 0.7, bois)); tuiles(l, 2.1, 0.8, 3.07, -0.01, 0.3, 0.05, ardoise, R); l.push(teindre(new THREE.CylinderGeometry(0.05, 0.05, 2.12, 8).rotateZ(PI / 2).translate(0, 3.1, 0.04), ardoise[0]));
    // le noren : trois pans d'indigo sur leur tringle, un rond blanc
    l.push(teindre(new THREE.CylinderGeometry(0.012, 0.012, 1.18, 8).rotateZ(PI / 2).translate(0, 2.165, 0.062), '#8a6a44')); for (const k of [-1, 0, 1]) { const g = new THREE.PlaneGeometry(0.36, 0.36, 6, 4), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = 0.5 - P.getY(i) / 0.36; P.setZ(i, Math.sin(P.getX(i) * 15 + k * 2) * 0.012 * v + 0.01 * v); } g.computeVertexNormals(); const d = g.clone(); d.index.array.reverse(); d.attributes.normal.array.forEach((v, i, t) => { t[i] = -v; }); l.push(teindre(g.translate(k * 0.372, 1.975, 0.066), '#24365c'), teindre(d.translate(k * 0.372, 1.975, 0.064), '#1c2b4b')); }
    l.push(teindre(new THREE.RingGeometry(0.062, 0.092, 24).translate(0, 1.975, 0.082), '#e9e5da'), teindre(new THREE.CircleGeometry(0.024, 16).translate(0, 1.975, 0.082), '#e9e5da'));
    // la lanterne de papier, la marche de pierre, le bambou
    const x = 1.02; l.push(tuyau([x, 2.62, 0.02], [x, 2.6, 0.24], 0.013, 0.013, bois, 5), tuyau([x, 2.6, 0.24], [x, 2.5, 0.24], 0.004, 0.004, '#17181a', 4), lampe(0.135, 1.32, x, 2.28, 0.24, feu(1.9, 0.62, 0.3))); for (const y of [2.46, 2.1]) l.push(teindre(new THREE.CylinderGeometry(0.066, 0.066, 0.035, 14).translate(x, y, 0.24), '#17181a')); for (let k = 0; k < 7; k++) { const y = 2.13 + k * 0.05, r = 0.136 * Math.sqrt(Math.max(0, 1 - ((y - 2.28) / 0.179) ** 2)); l.push(teindre(new THREE.TorusGeometry(r, 0.0022, 3, 18).rotateX(PI / 2).translate(x, y, 0.24), '#7a2418')); }
    l.push(bte(1.56, 0.044, 0.44, 0, 0, 0.22, '#8a8c88'), ...pot(0.12, 0.13, 0.26, -1.06, 0.2, '#3c4a52')); for (let k = 0; k < 5; k++) { const a = -1.12 + R() * 0.14, b = 0.15 + R() * 0.1, h = 1.1 + R() * 0.6; l.push(tuyau([a, 0.2, b], [a + (R() - 0.5) * 0.12, h, b + (R() - 0.5) * 0.06], 0.009, 0.006, '#6f8a3e', 5)); for (let i = 0; i < 9; i++) l.push(teindre(new THREE.ConeGeometry(0.014, 0.19, 3).scale(1, 1, 0.3).translate(0, 0.095, 0).rotateZ(1.2 + R()).rotateY(R() * 6.28).translate(a, 0.6 + R() * (h - 0.55), b), ['#4d7a33', '#5f8f3d'][i % 2])); } return l;
  },
};
/** Le battant fermé, vu de la rue : celui qu'on aperçoit de loin ; il s'efface quand on approche. */
const BATTANTS = {
  nord() {
    const l = [bte(1.14, 2.19, 0.03, 0, 1.1, 0.02, PEINT)], z = 0.038; for (const s of [-1, 1]) l.push(bte(0.15, 2.19, 0.018, s * 0.495, 1.1, z, PEINT)); for (const [y, h] of [[0.09, 0.18], [1.03, 0.18], [2.095, 0.19]]) l.push(bte(0.84, h, 0.018, 0, y, z, PEINT));
    for (const s of [-1, 1]) l.push(bte(0.34, 0.62, 0.014, s * 0.2, 0.56, 0.04, PEINT)); l.push(bte(0.04, 0.78, 0.018, 0, 0.56, z, PEINT), bte(0.84, 0.88, 0.006, 0, 1.56, 0.037, feu(0.95, 0.58, 0.26))); for (const y of [1.4, 1.69]) l.push(bte(0.84, 0.024, 0.016, 0, y, z, PEINT)); l.push(bte(0.024, 0.88, 0.016, 0, 1.56, z, PEINT));
    l.push(bte(0.26, 0.05, 0.012, 0, 1.03, 0.05, '#8a6a30'), lampe(0.03, 1, 0.5, 1.02, 0.075, '#a37c36')); return l;
  },
  rio() {
    const l = [bte(1.14, 2.19, 0.03, 0, 1.1, 0.02, PEINT)]; for (const s of [-1, 1]) { const x = s * 0.285; for (const a of [-1, 1]) l.push(bte(0.09, 2.19, 0.018, x + a * 0.235, 1.1, 0.038, PEINT)); for (const [y, h] of [[0.08, 0.16], [1.0, 0.14], [2.12, 0.14]]) l.push(bte(0.4, h, 0.018, x, y, 0.038, PEINT)); for (let k = 0; k < 14; k++) l.push(bte(0.39, 0.05, 0.012, x, 1.12 + k * 0.066, 0.036, PEINT)); l.push(bte(0.3, 0.6, 0.014, x, 0.55, 0.036, PEINT)); }
    l.push(bte(0.012, 2.19, 0.022, 0, 1.1, 0.04, '#2a1e14'), lampe(0.026, 1, 0.07, 1.02, 0.07, '#a37c36')); return l;
  },
  tokyo() {
    const l = [bte(1.14, 2.19, 0.02, 0, 1.1, 0.014, PEINT), bte(1.0, 1.5, 0.006, 0, 1.34, 0.027, feu(0.85, 0.62, 0.34))]; for (const x of [-0.53, 0, 0.53]) l.push(bte(0.08, 2.19, 0.022, x, 1.1, 0.036, PEINT)); for (const [y, h] of [[0.05, 0.1], [0.56, 0.08], [2.14, 0.1]]) l.push(bte(1.14, h, 0.022, 0, y, 0.036, PEINT)); for (let k = 0; k < 16; k++) { const x = -0.45 + k * 0.06; if (Math.abs(x) > 0.03) l.push(bte(0.014, 1.5, 0.018, x, 1.34, 0.036, PEINT)); } l.push(bte(1.0, 0.012, 0.02, 0, 1.4, 0.037, PEINT)); return l;
  },
};
const cache = new Map(), garder = (cle, f) => { if (!cache.has(cle)) cache.set(cle, souder(f())); return cache.get(cle); };
export const cadreDe = (monde) => garder(`cadre-${monde}`, CADRES[monde]), battantDe = (monde) => garder(`battant-${monde}`, BATTANTS[monde]);

/** La matière des portes. fondu : chaque copie a son attribut aFondu (1 : elle est là ; 0 : partie), elle s'efface grain à grain. */
export function matierePortes(U, { fondu = false } = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vCo;${fondu ? '\nattribute float aFondu; varying float vFondu;' : ''}`)
      .replace('#include <color_vertex>', `#include <color_vertex>\nvCo = color;${fondu ? ' vFondu = aFondu;' : ''}\n#ifdef USE_INSTANCING_COLOR\nif (abs(color.r - 1.) + abs(color.g - 1.) + abs(color.b - 1.) < .003) vCo = instanceColor.rgb;\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCo;${fondu ? ' varying float vFondu;' : ''}`)
      .replace('#include <color_fragment>', `${fondu ? 'if (vFondu < .999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= vFondu) discard;' : ''}
      bool feuP = vCo.r > 1.001; vec3 brille = feuP ? vCo - 1. : vec3(0.); diffuseColor.rgb *= feuP ? vec3(.30, .33, .34) : vCo;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += brille * uAllume;');
  };
  mat.customProgramCacheKey = () => `bola-portes-v1:${fondu}`; return eclairer(mat, U, { ombrage: 0.35, vernis: '(vCo.r > 1.001 ? .55 : 0.)' });
}

/** Les plaques des numéros, toutes ensemble : l'émail bleu, le carreau peint, la planchette. lieux : { x, z, nx, nz, no } ; U : lumiere.js. */
export function plaques(monde, lieux, U) {
  const T = 128, n = Math.max(1, lieux.length), k = Math.ceil(Math.sqrt(n)), [c, g] = toile(k * T, k * T), P = [], N = [], V = [], I = [], [l, h, px, py] = { nord: [0.17, 0.125, -1.03, 1.86], rio: [0.17, 0.17, -0.98, 1.72], tokyo: [0.11, 0.2, 0.93, 1.55] }[monde], z = 0.022;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lieux.forEach((q, i) => {
    const X = (i % k) * T, Y = Math.floor(i / k) * T; g.save(); g.translate(X, Y); g.beginPath(); g.rect(0, 0, T, T); g.clip();
    if (monde === 'nord') { g.fillStyle = '#e9ebec'; g.fillRect(0, 0, T, T); g.fillStyle = '#1c3f8c'; g.fillRect(6, 8, T - 12, T - 16); g.fillStyle = '#ffffff'; g.font = '700 74px Inter, Arial, sans-serif'; g.fillText(q.no, T / 2, T / 2 + 5, T - 30); }
    else if (monde === 'rio') { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, T, T); g.strokeStyle = '#2a5aa8'; g.lineWidth = 5; g.strokeRect(9, 9, T - 18, T - 18); g.lineWidth = 2; for (const [a, b] of [[20, 20], [108, 20], [20, 108], [108, 108]]) { g.beginPath(); g.arc(a, b, 9, 0, 7); g.stroke(); } g.fillStyle = '#1f4a94'; g.font = '700 58px Inter, Arial, sans-serif'; g.fillText(q.no, T / 2, T / 2 + 4, T - 40); }
    else { g.fillStyle = '#c9a876'; g.fillRect(0, 0, T, T); for (let j = 0; j < 9; j++) { g.fillStyle = `rgba(90,58,28,${0.06 + (j % 3) * 0.04})`; g.fillRect(j * 14 + 3, 0, 5, T); } g.fillStyle = '#1b1512'; g.font = '700 50px Inter, Arial, sans-serif'; g.scale(1.6, 1); g.fillText(q.no, T / 3.2, T / 2 + 4, T / 1.9); }
    g.restore(); const o = P.length / 3; for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { const x = px + a * l, y = py + b * h; P.push(q.x + x * q.nz + z * q.nx, y, q.z - x * q.nx + z * q.nz); N.push(q.nx, 0, q.nz); V.push((X + (a + 0.5) * T) / (k * T), 1 - (Y + (0.5 - b) * T) / (k * T)); } I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); geo.setIndex(I);
  const m = new THREE.Mesh(geo, eclairer(new THREE.MeshLambertMaterial({ map: t }), U, { ombrage: 0.35 })); m.receiveShadow = true; m.name = 'plaques'; return m;
}
