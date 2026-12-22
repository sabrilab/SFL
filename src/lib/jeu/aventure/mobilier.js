// Ce qui meuble les rues du mode histoire (22/12/2026, Ilyes : « une grosse passe […] le glowing aussi »).
//
//   les voitures       des carrosseries galbées (des coupes le long de la voiture, lissées), vitres, montants, jantes ; le
//                      ciel se reflète dessus.
//   la lumière         lampadaires et leur cône de lumière, enseignes, distributeurs, écrans.
//   le mobilier        bancs, corbeilles, potelets, panneaux d'affichage (les places des marques, plus tard), stores des
//                      boutiques, terrasses ; à Roubaix, la baraque à frites ; à Rio, parasols, kiosques et filets ; à
//                      Tokyo, enseignes debout, poteaux et fils, distributeurs, grands écrans.
//
// Une couleur par sommet. Au-delà de 1, ce qui dépasse est de la lumière : elle s'allume avec la nuit. Le blanc exact
// (1, 1, 1) prend la couleur de l'objet (la peinture d'une voiture, la toile d'un parasol).
import * as THREE from 'three';
import { toile, souder } from './matieres.js';
import { candelabre, lanterne } from './releve.js';

const lin = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; }, enC = (c) => (typeof c === 'string' ? lin(c) : c), PEINT = [1, 1, 1];
export const teindre = (g, c) => { const k = enC(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
export const bte = (l, h, p, x, y, z, c, ry = 0, rz = 0) => teindre(new THREE.BoxGeometry(l, h, p).rotateZ(rz).rotateY(ry).translate(x, y, z), c);
export const tub = (r0, r1, h, x, y, z, c, n = 8) => teindre(new THREE.CylinderGeometry(r1, r0, h, n, 1, false).translate(x, y + h / 2, z), c);
/** Un tuyau de a à b. */
export const tuyau = (a, b, r0, r1, c, n = 6) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return teindre(new THREE.CylinderGeometry(r1, r0, l, n, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a), c); };

/** La matière des objets. vernis : la force du reflet du ciel (les pneus et les plastiques bruts n'en ont pas). */
export function matiereObjets() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCo;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvCo = color;\n#ifdef USE_INSTANCING_COLOR\nif (abs(color.r - 1.) + abs(color.g - 1.) + abs(color.b - 1.) < .003) vCo = instanceColor.rgb;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCo;')
      .replace('#include <color_fragment>', 'vec3 brille = max(vCo - 1., 0.); diffuseColor.rgb *= min(vCo, 1.);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += brille * uAllume;');
  };
  mat.customProgramCacheKey = () => 'bola-objets-v1'; return mat;
}
/** (l'option vernis d'eclairer pour ces objets : le verre, bleuté, et la peinture ; pas le caoutchouc) */
export const LAQUE = '(max(vCo.r, vCo.b) < .03 && vCo.b < vCo.r * 1.3 ? 0. : 1.15)';

// ───────────────────────────────────────────────────────────────── les voitures
/** Un drap tendu sur des rangs de points ([x, y, z] ; tous de même longueur), lissé ; couleur(i, j) : celle de la maille. */
function drap(rangs, couleur, miroir = true) {
  const n = rangs.length, m = rangs[0].length, g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.Float32BufferAttribute(rangs.flat(2), 3)); for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < m; j++) { const a = i * m + j; I.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; if (miroir) for (let i = 0; i < n; i++) for (const j of [0, m - 1]) { const k = i * m + j; if (Math.abs(rangs[i][j][2]) < 1e-4) { const v = new THREE.Vector3(N.getX(k), N.getY(k), 0).normalize(); N.setXYZ(k, v.x, v.y, 0); } }
  const u = g.toNonIndexed(), C = new Float32Array(I.length * 3); for (let i = 0, q = 0; i + 1 < n; i++) for (let j = 0; j + 1 < m; j++, q += 6) { const c = enC(couleur(i, j)); for (let k = 0; k < 6; k++) C.set(c, (q + k) * 3); } u.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (!miroir) return [u];
  const w = u.clone(), P = w.attributes.position, M = w.attributes.normal; for (let k = 0; k < P.count; k++) { P.setZ(k, -P.getZ(k)); M.setZ(k, -M.getZ(k)); } for (let k = 0; k < P.count; k += 3) for (const A of [P, M]) { const a = [A.getX(k + 1), A.getY(k + 1), A.getZ(k + 1)]; A.setXYZ(k + 1, A.getX(k + 2), A.getY(k + 2), A.getZ(k + 2)); A.setXYZ(k + 2, ...a); } return [u, w];
}
/** Les gabarits : longueur, demi-largeur, hauteur, la ceinture, le bord du capot, le pare-brise et la lunette (x en bas et en haut), le rayon des roues. */
const GABARITS = {
  citadine: { L: 4.02, w: 0.87, H: 1.46, cein: 0.95, nez: 0.82, pb: [1.1, 0.3], lu: [-1.9, -1.42], ro: 0.32 },
  break: { L: 4.38, w: 0.91, H: 1.63, cein: 1.05, nez: 0.95, pb: [1.14, 0.42], lu: [-2.06, -1.68], ro: 0.355 },
  camionnette: { L: 4.5, w: 0.92, H: 1.86, cein: 1.08, nez: 0.97, pb: [1.62, 0.92], lu: [-2.21, -2.16], ro: 0.33, plein: true },
  kei: { L: 3.35, w: 0.74, H: 1.68, cein: 0.98, nez: 0.88, pb: [1.36, 0.92], lu: [-1.64, -1.56], ro: 0.28 },
};
const VERRE = [0.006, 0.0095, 0.013], NOIR = [0.012, 0.012, 0.012], GRIS = [0.19, 0.2, 0.21];
/** Une voiture (l'avant vers +x). loin : la même en vingt fois plus simple. */
export function voiture(type = 'citadine', loin = false) {
  const G = GABARITS[type], { L, w, H, cein, nez } = G, D = L / 2, bas = 0.2, l = [], [x0, x1] = G.pb, [r0, r1] = G.lu, q = Math.min(1, (D - x0) / 0.9), feu = [0.6, 0.63, 0.66], rouge = [0.3, 0.012, 0.014];
  // la caisse : des coupes de l'arrière à l'avant [x, le bas, la ceinture, la largeur] ; les deux bouts sont presque droits, leurs coins arrondis en plan
  const C = loin ? [[-D, bas + 0.1, cein - 0.3, 0], [-D, bas + 0.06, cein - 0.1, 0.8], [-D + 0.22, bas, cein, 0.98], [x0, bas, cein - 0.03, 1], [D - 0.2, bas, nez, 0.94], [D, bas + 0.03, nez - 0.12, 0.74], [D, bas + 0.1, nez - 0.3, 0]]
    : [[-D - 0.004, bas + 0.16, cein - 0.34, 0], [-D, bas + 0.1, cein - 0.17, 0.68], [-D + 0.03, bas + 0.06, cein - 0.08, 0.83], [-D + 0.12, bas + 0.02, cein - 0.015, 0.935], [-D + 0.36, bas, cein + 0.005, 0.985], [-D * 0.4, bas, cein, 1], [x0 - 0.2, bas, cein - 0.012, 1], [x0 + 0.02, bas, cein - 0.03, 0.995], [(x0 + D) / 2, bas, (cein + nez) / 2 + 0.018, 0.985], [D - 0.33 * q, bas, nez + 0.012, 0.965], [D - 0.2 * q, bas, nez - 0.01, 0.93], [D - 0.1 * q, bas, nez - 0.045, 0.87], [D - 0.03 * q, bas + 0.01, nez - 0.1, 0.77], [D, bas + 0.03, nez - 0.17, 0.62], [D + 0.006, bas + 0.12, nez - 0.3, 0]];
  const coupe = ([x, b, c, k]) => { const W = w * k, h = c - b; return (loin ? [[b, 0], [b, W * 0.95], [b + h * 0.5, W], [c, W * 0.93], [c + 0.02, 0]] : [[b, 0], [b, W * 0.9], [b + h * 0.12, W * 0.965], [b + h * 0.44, W], [b + h * 0.66, W * 0.99], [b + h * 0.9, W * 0.965], [b + h * 0.985, W * 0.9], [c + 0.03, 0]]).map(([y, z]) => [x, y, z]); };
  l.push(...drap(C.map(coupe), (i, j) => (loin ? (i > 3 && i < 5 && j === 2 ? feu : PEINT) : j < 1 || (j === 1 && i > 2 && i < 10) ? NOIR : j === 4 && i > 9 && i < 13 ? feu : (j === 4 || (j === 3 && G.H > 1.6)) && i > 0 && i < 3 ? rouge : PEINT))); // (les feux tournent l'aile)
  // l'habitacle : le tour de la vitre en bas, au milieu, en haut, puis le toit
  const y0 = cein - 0.012, y1 = H - 0.075, W0 = w * 0.925, W1 = w * 0.755, xm = (x0 + r0) / 2 + 0.1, mix = (a, b, t) => a + (b - a) * t;
  const tour = (t) => { const f = mix(x0, x1, t), a = mix(r0, r1, t), W = mix(W0, W1, t) + Math.sin(t * Math.PI) * 0.02, y = mix(y0, y1, t), m = mix(xm, xm - 0.05, t); return (loin ? [[f, 0], [f - 0.1, W], [a + 0.08, W], [a, 0]] : [[f + 0.04, 0], [f - 0.02, W * 0.7], [f - 0.1, W * 0.93], [f - 0.18, W * 0.985], [m + 0.03, W], [m - 0.03, W], [a + 0.42, W * 0.99], [a + 0.13, W * 0.95], [a + 0.04, W * 0.78], [a, 0]]).map(([x, z]) => [x, y, z]); };
  const rang = loin ? [tour(0), tour(1)] : [tour(0), tour(0.55), tour(1)], haut = rang.at(-1), cx = (x1 + r1) / 2, toit = (k, y) => haut.map(([x, , z]) => [cx + (x - cx) * k, y, z * k]);
  const verre = (j) => { if (G.plein && j > (loin ? 0 : 4)) return PEINT; if (loin) return VERRE; return j === 2 || j === 6 ? PEINT : j === 4 ? NOIR : VERRE; }; // (les montants : le pare-brise, le milieu, l'arrière)
  l.push(...drap(rang, (i, j) => verre(j)), ...drap(loin ? [haut, toit(0.02, H)] : [haut, toit(0.94, H - 0.02), toit(0.5, H - 0.002), toit(0.02, H)], () => PEINT));
  const xr = [-L * 0.315, L * 0.318], W = w - 0.02;
  for (const x of xr) for (const s of [-1, 1]) {
    if (loin) { l.push(teindre(new THREE.CircleGeometry(G.ro + 0.02, 9).rotateY(s < 0 ? Math.PI : 0).translate(x, G.ro, s * (W + 0.03)), NOIR), teindre(new THREE.CircleGeometry(G.ro * 0.66, 7).rotateY(s < 0 ? Math.PI : 0).translate(x, G.ro, s * (W + 0.036)), GRIS)); continue; }
    l.push(teindre(new THREE.CylinderGeometry(G.ro + 0.055, G.ro + 0.055, 0.1, 18, 1).rotateX(Math.PI / 2).translate(x, G.ro + 0.01, s * (W - 0.022)), [0.006, 0.006, 0.006])); // (le passage de roue)
    l.push(teindre(new THREE.CylinderGeometry(G.ro, G.ro, 0.2, 16).rotateX(Math.PI / 2).translate(x, G.ro, s * (W - 0.062)), NOIR), teindre(new THREE.CircleGeometry(G.ro * 0.7, 14).rotateY(s < 0 ? Math.PI : 0).translate(x, G.ro, s * (W + 0.0405)), GRIS));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + x; l.push(teindre(new THREE.CircleGeometry(G.ro * 0.19, 5).rotateY(s < 0 ? Math.PI : 0).translate(x + Math.cos(a) * G.ro * 0.42, G.ro + Math.sin(a) * G.ro * 0.42, s * (W + 0.043)), [0.014, 0.014, 0.014])); }
  }
  const plaque = type === 'kei' ? [0.75, 0.56, 0.06] : [0.7, 0.7, 0.66];
  if (loin) { for (const s of [-1, 1]) l.push(bte(0.06, 0.2, 0.16, -D + 0.02, cein - 0.22, s * w * 0.74, rouge)); l.push(bte(0.03, 0.16, w * 1.1, D, bas + 0.16, 0, NOIR)); return souder(l); }
  // l'avant : la calandre, la prise d'air, la plaque ; l'arrière : la plaque, le bas noir
  l.push(bte(0.03, 0.09, w * 1.16, D - 0.001, nez - 0.245, 0, NOIR), bte(0.03, 0.13, w * 1.16, D - 0.002, bas + 0.13, 0, NOIR), bte(0.02, 0.105, 0.48, D + 0.014, bas + 0.285, 0, plaque), bte(0.02, 0.105, 0.48, -D - 0.012, bas + (G.plein ? 0.3 : 0.42), 0, plaque), bte(0.03, 0.15, w * 1.3, -D + 0.004, bas + 0.12, 0, NOIR));
  for (const s of [-1, 1]) {
    l.push(bte(0.17, 0.13, 0.16, x0 - 0.3, cein + 0.07, s * (w + 0.06), PEINT, s * 0.25), bte(0.007, 0.56, 0.008, xm + 0.02, 0.6, s * (w - 0.0005), NOIR), bte(0.007, 0.5, 0.008, x0 - 0.12, 0.62, s * (w - 0.0005), NOIR));
    for (const x of [xm - 0.2, xm + 0.74]) l.push(bte(0.17, 0.024, 0.022, x, cein - 0.15, s * (w * 0.982), GRIS));
  }
  return souder(l);
}
const PEINTURES = { nord: ['#e8e8e6', '#cfd1d2', '#101113', '#2c2f34', '#6b7075', '#6e1a1c', '#1b3252', '#3c5468', '#f2f1ec', '#8b8f92', '#4c5257', '#a9a59b'], rio: ['#eceae4', '#f0f0ee', '#c9cccd', '#141518', '#f2c21a', '#f2c21a', '#8d1a1a', '#5b6166', '#24508c'], tokyo: ['#f1f1ef', '#f1f1ef', '#dfe2e3', '#111215', '#1c1e22', '#8f979c', '#2e5d57', '#d9cfb8', '#a8c4cf', '#1d2c56'] };
const PARC = { nord: [['citadine', 0.6], ['break', 0.28], ['camionnette', 0.12]], rio: [['citadine', 0.66], ['break', 0.24], ['camionnette', 0.1]], tokyo: [['kei', 0.42], ['citadine', 0.3], ['break', 0.18], ['camionnette', 0.1]] };

// ───────────────────────────────────────────────────────────────── la lumière de la rue
/** Un lampadaire (le bras vers +x). Rend { geo, tete: [x, y] }. */
function lampadaire(monde) {
  if (monde === 'tokyo') { // le poteau de béton, ses traverses, son transformateur, la lampe au bout d'un petit bras
    const b = '#7d7b76', f = '#4a4d50', l = [tub(0.15, 0.1, 9.4, 0, 0, 0, b, 9), tuyau([0, 5.3, 0], [0.95, 5.65, 0], 0.028, 0.022, f), bte(0.52, 0.09, 0.2, 1.16, 5.66, 0, f), bte(0.44, 0.02, 0.15, 1.16, 5.605, 0, [8.6, 8.2, 7.2]), tub(0.17, 0.17, 0.62, 0.02, 7.1, 0.3, '#9ba0a2', 9)];
    for (const y of [8.3, 8.95]) { l.push(bte(0.08, 0.08, 1.7, 0, y, 0, f)); for (const z of [-0.75, -0.35, 0.35, 0.75]) l.push(tub(0.03, 0.022, 0.13, 0, y + 0.04, z, '#d8d6cf', 5)); } l.push(bte(0.02, 0.95, 0.24, 0.155, 1.9, 0, '#d7b21c')); return { geo: souder(l), tete: [1.16, 5.6] };
  }
  const m = monde === 'rio' ? '#8b8d8c' : '#474d50', l = [tub(0.105, 0.095, 0.95, 0, 0, 0, m, 9), tub(0.066, 0.042, 6.6, 0, 0.9, 0, m, 8), tuyau([0, 7.4, 0], [0.55, 7.78, 0], 0.036, 0.032, m), tuyau([0.55, 7.78, 0], [1.3, 7.84, 0], 0.032, 0.028, m), bte(0.66, 0.075, 0.23, 1.5, 7.83, 0, m), bte(0.52, 0.02, 0.17, 1.52, 7.783, 0, monde === 'rio' ? [9.5, 7.6, 5] : [10.5, 6.9, 3.4])];
  return { geo: souder(l), tete: [1.52, 7.78] };
}
/** Le cône de lumière sous une lampe : plus dense sous la pluie. h : la hauteur de la lampe. */
function faisceau(U, h, teinte) {
  const g = new THREE.CylinderGeometry(0.16, 2.7, h, 20, 1, true).translate(0, h / 2, 0), mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uAllume: U.uAllume, uPluie: U.uPluie, uMouille: U.uMouille, c: { value: new THREE.Color(...teinte) }, h: { value: h } },
    vertexShader: 'varying float vH; varying vec3 vN, vV; uniform float h; void main() { vH = position.y / h; vec4 p = instanceMatrix * vec4(position, 1.); vec4 v = modelViewMatrix * p; vN = normalMatrix * mat3(instanceMatrix) * normal; vV = v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying float vH; varying vec3 vN, vV; uniform float uAllume, uPluie, uMouille; uniform vec3 c; void main() { float b = abs(dot(normalize(vN), normalize(vV))); float d = length(vV); gl_FragColor = vec4(c * uAllume * (.050 + .05 * uMouille + .10 * uPluie) * b * b * pow(vH, 1.6) * smoothstep(1.5, 6., d) * (1. - smoothstep(60., 110., d)), 1.); }' }); return { geo: g, mat };
}

// ───────────────────────────────────────────────────────────────── les affiches, les enseignes, les écrans
const POLICE = 'Inter, "Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic", IPAGothic, Arial, sans-serif', FAITS = new Map(), unefois = (k, f) => { if (!FAITS.has(k)) FAITS.set(k, f()); return FAITS.get(k); };
const tex = (c, aniso = 8) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
/** Un ballon BOLA dessiné : un disque, et son croissant. */
const ballonA = (x, X, Y, R, clair, sombre) => { x.fillStyle = clair; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(X, Y, R, 0, 7); x.clip(); x.fillStyle = sombre; x.beginPath(); x.arc(X + R * 0.62, Y - R * 0.25, R * 0.98, 0, 7); x.fill(); x.restore(); };
/** Les quatre affiches (la moitié haute de l'image) ; en bas, l'aplat du cadre. */
const affiches = () => unefois('affiches', () => {
  const [c, x] = toile(1024, 512); x.fillStyle = '#23262a'; x.fillRect(0, 0, 1024, 512); x.textBaseline = 'middle'; const mots = [['#101012', '#ffffff', ['Il', 'manque', 'un joueur.']], ['#f3f3f1', '#101012', ['Reviens', 'au ballon.']], ['#ff8a4c', '#101012', ['Viens seul.', 'Repars à dix.']], ['#f3f3f1', '#101012', ['Ta carte', 'monte.']]];
  mots.forEach(([fond, encre, l], k) => { const X = k * 256; x.fillStyle = fond; x.fillRect(X + 2, 2, 252, 384); ballonA(x, X + (k % 2 ? 170 : 128), k % 2 ? 284 : 268, k % 2 ? 78 : 64, encre, fond); x.fillStyle = encre; x.textAlign = 'left'; let t = 46; const mesure = () => Math.max(...l.map((q) => x.measureText(q).width)); do { x.font = `800 ${t}px ${POLICE}`; t--; } while (mesure() > 214); l.forEach((q, i) => x.fillText(q, X + 20, 46 + i * t * 1.06)); x.font = `800 26px ${POLICE}`; x.fillText('BOLA', X + 20, 362); });
  return tex(c);
});
/** Une matière à image : elle éclaire d'elle-même (jour, puis nuit). choix : combien de cases côte à côte ; chaque objet prend la sienne, d'après sa place. */
function matiereImage(carte, cle, { choix = 1, jour = 0.1, nuit = 1 } = {}) {
  const mat = new THREE.MeshLambertMaterial({ map: carte });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_INSTANCING\n{ float k = floor(fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453) * ${choix}.); vMapUv.x = (vMapUv.x + k) / ${choix}.; }\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * mix(${jour.toFixed(2)}, ${nuit.toFixed(2)}, uAllume);`);
  };
  mat.customProgramCacheKey = () => `bola-image-v1-${cle}`; return mat;
}
/** Une boîte dont l'avant et l'arrière (±z) portent l'image [u0, v0, u1, v1], le reste un aplat (le point [a, b]). */
function plaque(l, h, p, y, [u0, v0, u1, v1], [a, b]) { const g = new THREE.BoxGeometry(l, h, p).translate(0, y, 0), U = g.attributes.uv; for (let k = 0; k < U.count; k++) { const f = k >> 2; if (f < 4) U.setXY(k, a, b); else U.setXY(k, u0 + (u1 - u0) * U.getX(k), v0 + (v1 - v0) * U.getY(k)); } return g; }
const sansCouleur = (l) => souder0(l.map((g) => (g.index ? g.toNonIndexed() : g)));
function souder0(l) { const n = l.reduce((s, g) => s + g.attributes.position.count, 0), r = new THREE.BufferGeometry(); for (const [k, t] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * t); let o = 0; for (const g of l) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } r.setAttribute(k, new THREE.BufferAttribute(a, t)); } return r; }
/** Les enseignes debout de Tokyo : huit colonnes. */
const VERTICALES = [['ラーメン', '#c4201b', '#fff'], ['カラオケ', '#d61e72', '#fff36b'], ['居酒屋', '#17171b', '#ffce7a'], ['薬', '#0f8a49', '#fff'], ['寿司', '#f4f0e4', '#b51f1b'], ['本', '#1b3f8f', '#fff'], ['喫茶', '#5a3119', '#ffe7bf'], ['焼肉', '#e2571a', '#fff']];
const enseignes = () => unefois('enseignes', () => { const [c, x] = toile(1024, 512); x.textAlign = 'center'; x.textBaseline = 'middle'; VERTICALES.forEach(([mot, fond, encre], k) => { x.fillStyle = fond; x.fillRect(k * 128, 0, 128, 512); x.strokeStyle = encre; x.lineWidth = 5; x.strokeRect(k * 128 + 9, 9, 110, 494); x.fillStyle = encre; const n = mot.length, t = Math.min(92, 440 / n); x.font = `800 ${t}px ${POLICE}`; [...mot].forEach((q, i) => x.fillText(q === 'ー' ? '｜' : q, k * 128 + 64, 256 + (i - (n - 1) / 2) * t * 1.12)); }); return tex(c); });
/** Le grand écran : trois images qui se relaient, en points lumineux. */
const ecrans = () => unefois('ecrans', () => { const [c, x] = toile(1024, 768); const cases = [['#101012', '#ffffff', 'BOLA'], ['#ffffff', '#101012', 'ボーラ'], ['#c4201b', '#ffffff', 'もう一人。']]; cases.forEach(([f, e, mot], k) => { x.fillStyle = f; x.fillRect(0, k * 256, 1024, 256); ballonA(x, 170, k * 256 + 128, 92, e, f); x.fillStyle = e; x.textAlign = 'left'; x.textBaseline = 'middle'; let t = 190; do { x.font = `800 ${t}px ${POLICE}`; t -= 4; } while (x.measureText(mot).width > 680); x.fillText(mot, 300, k * 256 + 138); }); return tex(c); });

// ───────────────────────────────────────────────────────────────── le reste
const BOISB = '#8a5f38', FERB = '#3b4145';
const banc = () => { const l = []; for (let k = 0; k < 4; k++) l.push(bte(1.7, 0.035, 0.09, 0, 0.45, -0.16 + k * 0.11, BOISB)); for (let k = 0; k < 3; k++) l.push(bte(1.7, 0.09, 0.03, 0, 0.6 + k * 0.12, -0.25 - k * 0.035, BOISB)); for (const s of [-1, 1]) l.push(bte(0.05, 0.45, 0.42, s * 0.7, 0.225, 0, FERB), bte(0.05, 0.55, 0.05, s * 0.7, 0.68, -0.29, FERB)); return souder(l); };
const corbeille = () => souder([tub(0.2, 0.23, 0.72, 0, 0.14, 0, '#33403a', 10), tub(0.245, 0.245, 0.06, 0, 0.84, 0, '#1d2421', 10), tub(0.03, 0.03, 0.2, 0, 0, 0, FERB, 6)]);
const potelet = () => souder([tub(0.038, 0.038, 0.95, 0, 0, 0, '#3a3f43', 7), tub(0.04, 0.04, 0.09, 0, 0.78, 0, '#e6e6e2', 7), teindre(new THREE.SphereGeometry(0.052, 7, 5).translate(0, 0.97, 0), '#3a3f43')]);
/** À Roubaix, les métiers qui ont un store, et ceux qui sortent des tables (l'ordre des enseignes, facades.js). */
const STORES = new Set([1, 3, 7, 8, 9, 10, 13]), TERRASSES = new Set([2, 3, 10, 13]);
/** Un store de boutique, d'un mètre de large (étiré à celle de la vitrine), deux tons, ou d'une seule toile. */
const store = (uni = false) => { const l = [], n = 10; for (let k = 0; k < n; k++) { const x = -0.5 + (k + 0.5) / n, c = k % 2 && !uni ? '#efe9dc' : PEINT; l.push(teindre(new THREE.BoxGeometry(1 / n, 0.02, 1.32).rotateX(0.42).translate(x, 2.93, 0.62), c), teindre(new THREE.BoxGeometry(1 / n, 0.2, 0.015).translate(x, 2.58, 1.225), c)); } return souder(l); };
const terrasse = () => { const l = [tub(0.02, 0.02, 0.72, 0, 0, 0, FERB, 6), tub(0.2, 0.2, 0.02, 0, 0, 0, FERB, 10), tub(0.33, 0.33, 0.03, 0, 0.72, 0, '#d9d3c4', 14)]; for (const s of [-1, 1]) { const x = s * 0.66; l.push(bte(0.4, 0.03, 0.4, x, 0.45, 0, PEINT), bte(0.03, 0.42, 0.38, x + s * 0.19, 0.67, 0, PEINT, 0, s * -0.12)); for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) l.push(bte(0.022, 0.45, 0.022, x + a, 0.225, b, FERB)); } return souder(l); };
const parasol = () => { const l = [tub(0.022, 0.022, 2.35, 0, 0, 0, '#dcd8cc', 6)], n = 10, c = new THREE.ConeGeometry(1.35, 0.46, n, 1, true).translate(0, 2.2, 0).toNonIndexed(), P = c.attributes.position, C = new Float32Array(P.count * 3); for (let k = 0; k < P.count; k++) { const m = Math.floor(k / 6); C.set(m % 2 ? lin('#f4efe2') : PEINT, k * 3); } c.setAttribute('color', new THREE.BufferAttribute(C, 3)); const d = c.clone(); { const A = d.attributes.position, N = d.attributes.normal; for (let k = 0; k < A.count; k += 3) for (const q of [A, N]) { const a = [q.getX(k + 1), q.getY(k + 1), q.getZ(k + 1)]; q.setXYZ(k + 1, q.getX(k + 2), q.getY(k + 2), q.getZ(k + 2)); q.setXYZ(k + 2, ...a); } for (let k = 0; k < N.count; k++) N.setXYZ(k, -N.getX(k), -N.getY(k) + 0.4, -N.getZ(k)); } l.push(c, d);
  for (const s of [-1, 1]) l.push(bte(0.55, 0.03, 1.15, s * 0.62, 0.2, 0.7, PEINT, 0, 0), teindre(new THREE.BoxGeometry(0.55, 0.03, 0.72).rotateX(0.95).translate(s * 0.62, 0.46, 0.02), PEINT), bte(0.03, 0.2, 1.1, s * 0.38, 0.1, 0.7, '#c9c5b8'), bte(0.03, 0.2, 1.1, s * 0.86, 0.1, 0.7, '#c9c5b8')); return souder(l); };
const kiosque = () => { const l = [bte(3.4, 1.05, 2.6, 0, 0.525, 0, '#e9e4d6'), bte(3.6, 0.07, 3, 0, 1.08, 0, '#b98b52'), bte(4.6, 0.12, 4, 0, 2.75, 0, PEINT), bte(4.7, 0.3, 0.06, 0, 2.62, 2.03, PEINT), bte(4.7, 0.3, 0.06, 0, 2.62, -2.03, PEINT), bte(1.2, 1.55, 1.1, 0, 1.85, -0.3, '#d8d3c6'), bte(3, 0.03, 2.4, 0, 2.67, 0, [2.6, 2.1, 1.4])]; for (const a of [-1.6, 1.6]) for (const b of [-1.2, 1.2]) l.push(tub(0.05, 0.05, 1.65, a, 1.08, b, '#f0ece0', 6)); for (let k = 0; k < 7; k++) l.push(teindre(new THREE.SphereGeometry(0.13, 7, 5).translate(-1.3 + k * 0.42, 1.24, 1.05), k % 3 ? '#4f8a3a' : '#d98a1e')); return souder(l); };
const filet = () => { const l = []; for (const s of [-1, 1]) l.push(tub(0.045, 0.045, 2.45, 0, 0, s * 4.5, '#e9e6dc', 7)); for (let k = 0; k <= 7; k++) l.push(bte(0.012, 0.012, 9, 0, 1.5 + k * 0.125, 0, k === 7 || !k ? '#ffffff' : '#2b2f33')); for (let k = 0; k <= 60; k++) l.push(bte(0.008, 0.88, 0.008, 0, 1.94, -4.5 + k * 0.15, '#2b2f33')); return souder(l); };
const distributeur = () => { const l = [bte(0.98, 1.86, 0.76, 0, 0.93, 0, PEINT), bte(0.88, 0.95, 0.02, 0, 1.28, 0.385, [2.1, 2.3, 2.5]), bte(0.78, 0.22, 0.02, 0, 0.3, 0.385, '#141517'), bte(0.16, 0.3, 0.02, 0.33, 0.66, 0.388, '#c9ccce')], T = ['#c2211c', '#1c4f9c', '#e3b21a', '#1d7a43', '#5b2a18', '#e8e8e4']; for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) l.push(teindre(new THREE.CylinderGeometry(0.035, 0.035, 0.15, 6).translate(-0.36 + k * 0.12, 0.98 + r * 0.28, 0.41), T[(k * 5 + r * 3) % 6]), bte(0.06, 0.018, 0.012, -0.36 + k * 0.12, 0.87 + r * 0.28, 0.402, [1.9, 0.5, 0.3])); return souder(l); };
const friterie = () => { const r = '#b3201d', c = '#f4efe2', l = [bte(5, 0.95, 2.2, 0, 1.02, 0, r), bte(5, 0.5, 2.2, 0, 2.62, 0, r), bte(5, 0.95, 0.08, 0, 1.92, -1.06, c), bte(0.08, 0.95, 2.2, -2.46, 1.92, 0, c), bte(0.08, 0.95, 2.2, 2.46, 1.92, 0, c), bte(5.1, 0.08, 2.3, 0, 2.9, 0, c), bte(4.7, 0.05, 0.42, 0, 1.52, 1.2, '#c9ccce'), bte(4.6, 0.02, 1.8, 0, 2.36, 0, [4.2, 3.2, 1.8]), bte(4.4, 0.6, 0.5, 0, 1.3, -0.5, '#aab0b3'), bte(1.5, 0.75, 0.04, -1.4, 1.98, -0.99, '#15161a'), bte(1.5, 0.75, 0.04, 1.4, 1.98, -0.99, '#15161a')]; for (const s of [-1, 1]) l.push(teindre(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12).rotateX(Math.PI / 2).translate(s * 0.55, 0.33, 0.98), NOIR), teindre(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12).rotateX(Math.PI / 2).translate(s * 0.55, 0.33, -0.98), NOIR)); for (let k = 0; k < 10; k++) l.push(teindre(new THREE.BoxGeometry(0.5, 0.02, 1.15).rotateX(0.36).translate(-2.25 + k * 0.5, 2.66, 1.62), k % 2 ? c : r)); for (let k = 0; k < 14; k++) l.push(teindre(new THREE.SphereGeometry(0.045, 6, 4).translate(-2.4 + k * 0.37, 2.42 - Math.sin((k / 13) * Math.PI) * 0.12, 2.14), [9, 6.4, 3])); return souder(l); };
const enseigneFrites = () => unefois('frites', () => { const [c, x] = toile(512, 128); x.fillStyle = '#ffe24a'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#b3201d'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 96px ${POLICE}`; x.fillText('FRITES', 256, 68); return tex(c); });

// ───────────────────────────────────────────────────────────────── où tout cela va
/**
 * Meuble une ville. d : les données ; hors(x, z) : hors des places de jeu ; cache(x, z, e) : devant l'œil d'un un contre un ; pres : les places ({ x, z, r }).
 * Rend { lots: [{ geo, mat, l, max, rayon, ombre, loin?, vernis?, lumiere? }], autos, mats, obstacles: [[l, r, h]], groupe, lampes }.
 */
export function meubler({ d, monde, solide, hors, cache = () => false, pres, vitrines, portes, fin, U, r, promenade, terrain = () => false, rueA = () => -8, releve = null }) {
  const lots = [], obstacles = [], extra = new THREE.Group(), lampes = [], vide = (x, z, e) => !solide.hauteur(x, z) && !solide.hauteur(x + e, z) && !solide.hauteur(x - e, z) && !solide.hauteur(x, z + e) && !solide.hauteur(x, z - e), tirer = (l) => l[Math.floor(r() * l.length)], couleurs = (l, k = 1) => l.map((c) => new THREE.Color(c).multiplyScalar(k));
  const objets = matiereObjets(), laque = matiereObjets(), T = couleurs(PEINTURES[monde], 0.66), autos = [], mats = [], bancs = [], poubelles = [], bornes = [], panneaux = [], lot = (geo, mat, l, max, rayon, plus = {}) => { if (l.length) lots.push({ geo, mat, l, max, rayon, ombre: true, ...plus }); };
  const quel = () => { let t = r(); for (const [n, p] of PARC[monde]) if ((t -= p) < 0) return n; return PARC[monde][0][0]; };
  if (releve) { for (const q of releve.autos) autos.push({ ...q, c: tirer(T), type: quel() }); for (const [l, k] of [[mats, 'mats'], [bancs, 'bancs'], [poubelles, 'poubelles'], [bornes, 'bornes'], [panneaux, 'panneaux']]) for (const q of releve[k]) l.push(q); } // (une ville relevée : tout est à sa place, releve.js)
  else for (const q of d.routes) {
    if (q.l < 4.5) continue; let reste = 4, total = 0; for (let k = 2; k < q.p.length; k += 2) total += Math.hypot(q.p[k] - q.p[k - 2], q.p[k + 1] - q.p[k - 1]); let fait = 0;
    for (let k = 2; k < q.p.length; k += 2) {
      const ax = q.p[k - 2], az = q.p[k - 1], dx = q.p[k] - ax, dz = q.p[k + 1] - az, l = Math.hypot(dx, dz); if (l < 0.5) continue; const ux = dx / l, uz = dz / l, bord = (t, e, c) => [ax + ux * t - uz * e * c, az + uz * t + ux * e * c];
      for (let t = 6; t < l - 6; t += 5.6) { if (q.rang <= 3 || r() < 0.38) continue; const c = r() < 0.5 ? -1 : 1, [x, z] = bord(t, q.l / 2 - 1, c); if (q.l >= 5 && vide(x, z, 1.6) && hors(x, z) && !terrain(x, z)) autos.push({ x, z, r: -Math.atan2(uz * c, ux * c), c: tirer(T), type: quel() }); }
      for (let t = reste; t < l; t += 27) { const c = Math.floor(t / 27) % 2 ? 1 : -1, [x, z] = bord(t, q.l / 2 + 0.6, c); if (!solide.hauteur(x, z) && hors(x, z) && !cache(x, z, 1.5)) mats.push({ x, z, r: Math.atan2(ux * c, uz * c) + Math.PI / 2, u: [ux, uz] }); }
      // de temps en temps, sur le trottoir : un banc, une corbeille, un panneau
      if (q.rang <= 5) for (let t = 11 + r() * 20; t < l - 5; t += 26 + r() * 40) {
        const c = r() < 0.5 ? -1 : 1, [x, z] = bord(t, q.l / 2 + 0.85, c), nx = -uz * c, nz = ux * c, a = Math.atan2(nx, nz); if (!vide(x + nx * 0.8, z + nz * 0.8, 0.9) || !hors(x, z) || solide.hauteur(x + nx * 1.6, z + nz * 1.6)) continue; const h = r();
        if (h < 0.4) poubelles.push({ x, z, r: a }); else if (h < 0.72) bancs.push({ x: x + nx * 0.2, z: z + nz * 0.2, r: a + (r() < 0.5 ? Math.PI : 0) }); else if (q.rang <= 4) panneaux.push({ x, z, r: Math.atan2(ux, uz) });
      }
      // les potelets, aux deux bouts de la rue
      if (q.rang <= 5 && q.l > 5 && total > 30) for (const ou of [fait <= 6 && fait + l > 12 ? 6 - fait : -1, total - fait - 6 > 0 && total - fait - 6 < l ? total - fait - 6 : -1]) if (ou >= 0) for (const c of [-1, 1]) for (let n = 0; n < 3; n++) { const [x, z] = bord(Math.min(l, Math.max(0, ou + (n - 1) * 1.4)), q.l / 2 + 0.42, c); if (!solide.hauteur(x, z) && hors(x, z)) bornes.push({ x, z }); }
      reste = (reste + 27 - (l % 27)) % 27; fait += l;
    }
  }
  for (const [n] of PARC[monde]) { const l = autos.filter((a) => a.type === n), k = l.length / Math.max(1, autos.length); lot(voiture(n), laque, l, Math.ceil((fin ? 95 : 40) * Math.max(0.2, k * 1.3)), fin ? 70 : 46, { loin: { geo: voiture(n, true), max: Math.ceil((fin ? 330 : 130) * Math.max(0.2, k * 1.3)), rayon: fin ? 300 : 170 }, vernis: LAQUE }); }
  // les places où l'on joue ont les leurs, tournés vers elles
  for (const p of pres) if (!p.porte && !p.sol) for (let k = 0; k < 4; k++) for (const e of [1.4, 3.4, 6]) { const a = k * 1.5708 + 0.6, x = p.x + Math.sin(a) * (p.r + e), z = p.z + Math.cos(a) * (p.r + e); if (solide.hauteur(x, z) || terrain(x, z) || rueA(x, z) > -0.4 || cache(x, z, 1.5) || mats.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 90)) continue; mats.push({ x, z, r: Math.atan2(z - p.z, p.x - x), u: [0, 0] }); break; }
  const L = lampadaire(monde), froid = monde === 'tokyo', teinte = froid ? [1, 0.93, 0.8] : monde === 'rio' ? [1, 0.82, 0.56] : [1, 0.68, 0.36], tetes = mats.map((q) => ({ x: q.x + Math.cos(q.r) * L.tete[0], z: q.z - Math.sin(q.r) * L.tete[0], r: 0, ey: q.ey ?? 1 }));
  if (releve) { // les candélabres bas du centre, et les lanternes sur les façades des rues étroites
    const c = candelabre(), f = lanterne(); lot(c.geo, objets, releve.bas, fin ? 120 : 50, fin ? 240 : 130); lot(f.geo, objets, releve.lanternes, fin ? 130 : 60, fin ? 260 : 150);
    for (const q of releve.bas) tetes.push({ x: q.x, z: q.z, r: 0, ey: ((q.ey ?? 1) * c.haut) / L.tete[1], e: 0.8 }); for (const q of releve.lanternes) tetes.push({ x: q.x + Math.sin(q.r) * f.tete, z: q.z + Math.cos(q.r) * f.tete, r: 0, ey: f.haut / L.tete[1], e: 0.8 });
  }
  lot(L.geo, objets, mats, fin ? 190 : 90, fin ? 360 : 210); { const f = faisceau(U, L.tete[1], teinte); lot(f.geo, f.mat, tetes, fin ? 40 : 16, fin ? 110 : 70, { ombre: false, lumiere: true }); }
  for (const q of tetes) lampes.push({ x: q.x, z: q.z, r: 15, c: froid ? [1.5, 1.36, 1.12] : monde === 'rio' ? [3.2, 2.45, 1.5] : [3.1, 2.1, 1.1] });
  lot(banc(), objets, bancs, fin ? 40 : 18, fin ? 110 : 60); lot(corbeille(), objets, poubelles, fin ? 40 : 18, fin ? 90 : 50); lot(potelet(), objets, bornes, releve ? (fin ? 420 : 150) : fin ? 160 : 70, fin ? 90 : 50);
  // les panneaux d'affichage : quatre affiches, éclairées la nuit
  { const cadre = [0.5, 0.06], A = matiereImage(affiches(), 'affiches', { choix: 4, jour: 0.1, nuit: 1.15 }), g = sansCouleur([plaque(1.3, 1.94, 0.16, 1.72, [0.01, 0.252, 0.99, 0.994], cadre), plaque(1.42, 2.1, 0.12, 1.72, [0.5, 0.06, 0.5, 0.06], cadre), plaque(0.34, 0.7, 0.12, 0.35, [0.5, 0.06, 0.5, 0.06], cadre)]); lot(g, A, panneaux, fin ? 40 : 18, fin ? 220 : 120, { sansCouleur: true }); for (const q of panneaux) lampes.push({ x: q.x, z: q.z, r: 4.6, c: [0.9, 0.86, 0.8] }); }
  // les boutiques : un store sur deux ou trois, des tables dehors
  if (monde !== 'tokyo') {
    const nord = monde === 'nord', TOILES = couleurs(['#8f1f22', '#1f4d3a', '#22385f', '#b5651d', '#3a3a3d', '#c9a227', '#7a2b45']), stores = [], tables = [], H = couleurs(['#8f1f22', '#c9a227', '#31597c', '#e8e4da', '#3f6a4a']);
    for (const q of vitrines) { const t = r(), l = Math.min(q.l - 0.44, 13), a = Math.atan2(q.nx, q.nz); if (nord ? t < 0.42 && STORES.has(q.k) && q.l < 8.5 : t < 0.5) stores.push({ x: q.x + q.nx * 0.04, z: q.z + q.nz * 0.04, r: a, ex: l, c: tirer(TOILES) }); if (r() < 0.4 && (!nord || TERRASSES.has(q.k))) { const n = Math.min(3, Math.floor(l / 2.4)), c = tirer(H); for (let k = 0; k < n; k++) { const e = (k - (n - 1) / 2) * 2.2, x = q.x + q.nx * 1.5 - q.nz * e, z = q.z + q.nz * 1.5 + q.nx * e; if (vide(x, z, 0.5) && hors(x, z)) tables.push({ x, z, r: a + (r() - 0.5) * 0.5, c }); } } }
    lot(store(nord), objets, stores, fin ? 60 : 24, fin ? 170 : 90); lot(terrasse(), objets, tables, fin ? 46 : 18, fin ? 90 : 45); obstacles.push([tables, 0.42, 0.8]);
  }
  if (monde === 'nord') { // une ou trois baraques à frites, près des premières places
    const f = []; for (const p of pres.filter((q) => !q.porte && !q.sol).slice(0, 6)) for (let k = 0; k < 40 && f.length < (d.routes.length > 700 ? 3 : 1); k++) { const a = k * 2.4, e = p.r + 7 + k * 0.5, x = p.x + Math.sin(a) * e, z = p.z + Math.cos(a) * e; if (vide(x, z, 3.4) && vide(x, z, 1.5) && ![[0, 0], [3.4, 0], [-3.4, 0], [0, 3.4], [0, -3.4]].some(([i, j]) => terrain(x + i, z + j)) && !autos.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 25) && !f.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 2500) && hors(x, z)) { f.push({ x, z, r: Math.atan2(p.x - x, p.z - z) }); break; } }
    lot(friterie(), objets, f, 5, 260); const g = new THREE.BoxGeometry(2.6, 0.62, 0.08).translate(0, 3.26, 1.1); lot(g, matiereImage(enseigneFrites(), 'frites', { jour: 0.12, nuit: 1.5 }), f, 5, 260, { sansCouleur: true }); obstacles.push([f.flatMap((q) => [-1.7, 0, 1.7].map((e) => ({ x: q.x + Math.cos(q.r) * e, z: q.z - Math.sin(q.r) * e }))), 1.25, 2.9]); for (const q of f) lampes.push({ x: q.x + Math.sin(q.r) * 1.6, z: q.z + Math.cos(q.r) * 1.6, r: 8, c: [1.5, 1.08, 0.58] });
  }
  if (monde === 'rio' && promenade?.length) { // la plage : des parasols par grappes, des filets, les kiosques de la promenade
    const P = [], K = [], F = [], C = couleurs(['#d8352a', '#f0b41c', '#1f7fc0', '#2b8a4b', '#e8702a', '#c93a78']);
    for (const { p } of promenade) { let reste = 10, mer = 0; for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], l = Math.hypot(dx, dz); if (l < 1) continue; const ux = dx / l, uz = dz / l; let g = 0, h = 0; for (let e = 20; e < 90; e += 10) { if (solide.hauteur(p[k] - uz * e, p[k + 1] + ux * e)) g++; if (solide.hauteur(p[k] + uz * e, p[k + 1] - ux * e)) h++; } mer = g <= h ? 1 : -1; let t = reste;
      for (; t < l; t += 13) { const n = Math.floor((p[k - 2] + t) / 13), X = p[k - 2] + ux * t, Z = p[k - 1] + uz * t, a = (e) => [X - uz * e * mer, Z + ux * e * mer], cap = Math.atan2(-uz * mer, ux * mer); if (n % 9 === 0) { const [x, z] = a(8.5); if (vide(x, z, 3) && hors(x, z)) K.push({ x, z, r: cap, c: tirer(C) }); } if (n % 7 === 3) { const [x, z] = a(40); if (hors(x, z)) F.push({ x, z, r: cap }); } else for (let e = 0; e < 3; e++) { const [x, z] = a(20 + r() * 46), q = { x: x + (r() - 0.5) * 9, z: z + (r() - 0.5) * 9 }; if (r() < 0.62 && hors(q.x, q.z) && vide(q.x, q.z, 1) && !solide.eau(q.x, q.z)) P.push({ ...q, r: cap + (r() - 0.5) * 0.5, c: tirer(C) }); } } reste = t - l; } }
    lot(parasol(), objets, P, fin ? 150 : 60, fin ? 260 : 130); lot(kiosque(), objets, K, 8, 320); lot(filet(), objets, F, 6, 200); obstacles.push([P, 0.1, 2.3], [K, 2.2, 2.9]); for (const q of K) lampes.push({ x: q.x, z: q.z, r: 9, c: [2.6, 2, 1.2] });
  }
  if (monde === 'tokyo') {
    // les enseignes debout, en drapeau sur les façades
    const E = [], M = []; for (const q of vitrines) { const t = r(), l = q.l, tx = -q.nz, tz = q.nx, a = Math.atan2(tx, tz); if (t < 0.72 && q.h > 7) { const s = r() < 0.5 ? -1 : 1, e = Math.max(0, l / 2 - 0.45) * s, h = Math.min(6.4, q.h - 4.4) * (0.62 + r() * 0.38); if (h > 1.6) E.push({ x: q.x + tx * e + q.nx * 0.62, z: q.z + tz * e + q.nz * 0.62, y: 3.6 + h / 2, r: a, ey: h, e: 1 }); }
      if (r() < 0.34) { const e = (l / 2 + 0.62) * (r() < 0.5 ? -1 : 1), x = q.x + tx * e + q.nx * 0.42, z = q.z + tz * e + q.nz * 0.42; if (!solide.hauteur(x, z) && !solide.hauteur(x + q.nx * 0.6, z + q.nz * 0.6) && hors(x, z)) M.push({ x, z, r: Math.atan2(q.nx, q.nz), c: new THREE.Color(tirer(['#b81f1b', '#e9eaea', '#1c4f9c', '#1f2226', '#e9eaea'])) }); } }
    lot(sansCouleur([plaque(1, 1, 0.2, 0, [0.02, 0.01, 0.98, 0.99], [0.03, 0.02])]), matiereImage(enseignes(), 'debout', { choix: 8, jour: 0.16, nuit: 1.7 }), E, fin ? 200 : 90, fin ? 330 : 190, { sansCouleur: true, ombre: false }); lot(distributeur(), objets, M, fin ? 60 : 24, fin ? 120 : 70); obstacles.push([M, 0.5, 1.9]);
    for (const q of E) lampes.push({ x: q.x, z: q.z, r: 5, c: [0.8, 0.44, 0.52] }); for (const q of M) lampes.push({ x: q.x + Math.sin(q.r) * 0.7, z: q.z + Math.cos(q.r) * 0.7, r: 4, c: [0.8, 0.9, 1.0] });
    // les fils, d'un poteau au suivant, dans les petites rues
    const W = []; for (const a of mats) { let b = null, m = 40; for (const c of mats) { if (c === a) continue; const dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz); if (l < 18 || l > m) continue; if ((dx * a.u[0] + dz * a.u[1]) / l > 0.72) { b = c; m = l; } } if (!b) continue; for (const [y, e] of [[8.45, -0.75], [8.45, 0.75], [9.1, -0.35], [9.1, 0.35], [6.9, 0]]) { const n = 7; let av = null; for (let k = 0; k <= n; k++) { const t = k / n, p = [a.x + (b.x - a.x) * t - a.u[1] * e, y - Math.sin(t * Math.PI) * 0.55, a.z + (b.z - a.z) * t + a.u[0] * e]; if (av) W.push(...av, ...p); av = p; } } }
    if (W.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); const f = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#17181b', transparent: true, opacity: 0.75 })); f.name = 'fils'; extra.add(f); }
    // les grands écrans, au-dessus du carrefour
    const murs = [], c = pres[0]; for (const q of [...vitrines, ...portes]) { if ((q.h ?? 0) < 13 || q.l < 7) continue; const dx = c.x - q.x, dz = c.z - q.z, l = Math.hypot(dx, dz); if (l < 130 && (dx * q.nx + dz * q.nz) / (l || 1) > 0.35) murs.push([l, q]); }
    murs.sort((a, b) => a[0] - b[0]); const G = matiereImage(ecrans(), 'ecrans', { jour: 0.9, nuit: 1.5 }), choisis = []; for (const [, q] of murs) { if (choisis.length >= 6) break; if (choisis.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 14)) continue; choisis.push(q); }
    for (const [k, q] of choisis.entries()) { const l = Math.min(q.l * 0.86, 15), h = l * 0.42, y = Math.min(q.h - h / 2 - 0.8, 7.5 + h / 2 + (k % 3) * 2), m = new THREE.Mesh(new THREE.BoxGeometry(l, h, 0.4), G); { const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) { if ((i >> 2) === 4) u.setXY(i, u.getX(i), (u.getY(i) + 2) / 3); else u.setXY(i, 0.99, 0.99); } } m.position.set(q.x + q.nx * 0.25, y, q.z + q.nz * 0.25); m.rotation.y = Math.atan2(q.nx, q.nz); m.name = 'ecran'; m.layers.enable(1); extra.add(m); lampes.push({ x: q.x + q.nx * 3, z: q.z + q.nz * 3, r: 12, c: [0.7, 0.7, 0.75] }); }
    if (choisis.length) { const avant = G.onBeforeCompile; G.onBeforeCompile = (s) => { avant(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec4 sampledDiffuseColor; { float t = uT / 4. + floor(vMo.x * .07) * .37, k = floor(mod(t, 3.)), k2 = mod(k + 1., 3.), f = smoothstep(.88, 1., fract(t)); vec2 u = vMapUv; vec4 a = texture2D(map, vec2(u.x, u.y - k / 3.)), b = texture2D(map, vec2(u.x, u.y - k2 / 3.)); sampledDiffuseColor = mix(a, b, step(u.x, f)); vec2 g = fract(u * vec2(192., 240.)) - .5; sampledDiffuseColor.rgb *= mix(1., 1.35 * smoothstep(.62, .28, length(g)), 1. - smoothstep(.2, .8, fwidth(u.x * 192.))); } diffuseColor *= sampledDiffuseColor;`); }; G.customProgramCacheKey = () => 'bola-ecran-v1'; }
  }
  if (releve) { obstacles.push([releve.bas, 0.09, 4.5], [releve.bornes, 0.06, 1], [releve.hautes, 0.16, 8], [releve.menus.filter((q) => PLEINS[q.g]), 0.2, 1.2]); if (releve.fils) extra.add(releve.fils); }
  return { lots, autos, mats, obstacles, extra, lampes, objets };
}
const PLEINS = { feu: 1, hydrant: 1, armoire: 1, lettres: 1, plot: 1, fleches: 1, stationnement: 1, interdit: 1, pieton: 1, ceder: 1, trente: 1 }; // (ce qu'on contourne)
