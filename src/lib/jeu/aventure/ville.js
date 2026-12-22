// Une ville du mode histoire, en trois dimensions (22/12/2026, Ilyes et Sabri : « on tomberait dans une ville carrément
// faite en 3D […] comme GTA […] des villes comme Roubaix »).
//
// Tout vient des vraies données (geo.js, tools/bola27/aventure/donnees.py) : chaque maison est à sa place, à sa hauteur,
// de son matériau. Le code n'invente que ce que la carte ne dit pas : les briques, les fenêtres, les portes, les tuiles,
// les voitures garées et les réverbères.
//
//   creerSol()      un seul plan pour toute la métropole. Le shader empile les photos aériennes, de la plus large à la plus
//                   fine, puis, sous les pieds, redessine la rue : bitume, bordure, trottoir, herbe (là où la photo est
//                   verte). On passe du ciel à la rue sans couture.
//   monterVille()   les bâtiments (un maillage par carré de 300 m : murs, toits à deux pans, clochers), les arbres, les
//                   terrains de sport, l'eau, et ce qui ne se voit que de près (semis : voitures, réverbères, arbres
//                   pleins), redistribué autour du joueur.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lireVille, creerSolide, rectangle, rueProche, dedans, planRues, villesDe, REGIONS, VILLES, AUTOUR, GENRE, SURFACE } from './geo.js';

const BASE = '/jeu/aventure/';
const respirer = () => new Promise((r) => setTimeout(r, 0));
export function alea(graine) { let s = graine >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
export function toile(l, h) { const c = document.createElement('canvas'); c.width = l; c.height = h; return [c, c.getContext('2d')]; }

const chargeur = new THREE.TextureLoader();
export function image(nom, { srgb = true, aniso = 4 } = {}) {
  return chargeur.loadAsync(BASE + nom).then((t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; });
}
const VIDE = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
/** Un bruit qui se répète (r : fin, g : large), pour salir le bitume, l'herbe et les murs. */
function bruit(n = 256) {
  const r = alea(9), d = new Uint8Array(n * n * 4), gros = Array.from({ length: 32 * 32 }, r);
  const lisse = (x, y, m) => { const s = (v) => ((v % m) + m) % m, X = Math.floor(x), Y = Math.floor(y), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), g = (i, j) => gros[s(j) * 32 + s(i)]; return (g(X, Y) * (1 - a) + g(X + 1, Y) * a) * (1 - b) + (g(X, Y + 1) * (1 - a) + g(X + 1, Y + 1) * a) * b; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d[o] = r() * 255; d[o + 1] = 255 * (lisse((x / n) * 8, (y / n) * 8, 8) * 0.55 + lisse((x / n) * 16, (y / n) * 16, 16) * 0.3 + lisse((x / n) * 32, (y / n) * 32, 32) * 0.15); d[o + 2] = 0; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
let BRUIT = null;
export const texBruit = () => (BRUIT ??= bruit());

// ───────────────────────────────────────────────────────────────── le sol
/** Le sol de tout un monde (geo.js, REGIONS). Rend { mesh, uniformes, poser(ville, { sol, plan }) }. */
export function creerSol(monde = 'nord') {
  const noms = villesDe(monde), R = REGIONS[monde], v2 = (v) => new THREE.Vector2(v.x, v.z);
  const U = {
    tMetro: { value: VIDE() }, tBruit: { value: texBruit() }, tSol: { value: VIDE() }, tPlan: { value: VIDE() },
    tA0: { value: VIDE() }, tA1: { value: VIDE() }, tA2: { value: VIDE() }, oA: { value: [0, 1, 2].map((k) => (noms[k] ? v2(VILLES[noms[k]]) : new THREE.Vector2(1e7, 1e7))) }, aA: { value: [0, 0, 0] },
    oVille: { value: new THREE.Vector2(1e7, 1e7) }, dVille: { value: 1 }, aVille: { value: 0 }, uSable: { value: R.mer ? 1 : 0 }, uT: { value: 0 },
    uRepere: { value: new THREE.Matrix4() }, // (le décor d'un match : du repère du terrain à celui du monde)
  };
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vM; uniform sampler2D tMetro, tBruit, tSol, tPlan, tA0, tA1, tA2; uniform vec2 oA[3]; uniform float aA[3]; uniform vec2 oVille; uniform float dVille, aVille, uSable, uT; uniform mat4 uRepere;
      vec2 enUv(vec2 p, float d) { return vec2(p.x / d, -p.y / d) * .5 + .5; }
      float bord(vec2 p, float d, float f) { vec2 a = abs(p) / d; return 1. - smoothstep(1. - f, .998, max(a.x, a.y)); }`)
      .replace('#include <color_fragment>', `
      vec2 m = (uRepere * vec4(vM, 1.)).xz; float dist = length(vM - cameraPosition);
      vec3 c = texture2D(tMetro, enUv(m, ${R.demi}.)).rgb;
      vec3 q; vec2 l;
      l = m - oA[0]; q = texture2D(tA0, enUv(l, ${AUTOUR}.)).rgb; c = mix(c, q, bord(l, ${AUTOUR}., .12) * aA[0]);
      l = m - oA[1]; q = texture2D(tA1, enUv(l, ${AUTOUR}.)).rgb; c = mix(c, q, bord(l, ${AUTOUR}., .12) * aA[1]);
      l = m - oA[2]; q = texture2D(tA2, enUv(l, ${AUTOUR}.)).rgb; c = mix(c, q, bord(l, ${AUTOUR}., .12) * aA[2]);
      l = m - oVille; float ici = bord(l, dVille, .04) * aVille;
      q = texture2D(tSol, enUv(l, dVille)).rgb; c = mix(c, q, ici);
      // (Rio) la mer : là où la photo est plus bleue que verte (voyage.py la peint) ; turquoise au bord, profonde au large
      float eau = uSable * smoothstep(.002, .012, c.b - c.g) * smoothstep(.006, .016, c.g - c.r);
      vec3 mer = mix(vec3(.010, .105, .165), vec3(.035, .30, .30), smoothstep(.009, .05, c.r));
      if (eau > .001) { vec2 h1 = texture2D(tBruit, m / 9. + vec2(uT * .012, uT * .019)).rg, h2 = texture2D(tBruit, m / 31. - vec2(uT * .006, 0.)).rg; float clapot = h1.g * .6 + h2.g * .4;
        mer *= .72 + clapot * .62; mer += vec3(.75, .72, .62) * smoothstep(.60, .74, clapot) * .16 * (1. - smoothstep(200., 1500., dist)); }
      c = pow(c, vec3(.80)) * vec3(.93, .90, .84); // la photo, ombres relevées
      // sous les pieds : la rue redessinée
      float pres = ici * (1. - smoothstep(45., 230., dist));
      if (pres > .001) {
        float s = (texture2D(tPlan, l / dVille * .5 + .5).r * 255. - 128.) / 16.;
        vec2 n1 = texture2D(tBruit, m / 3.1).rg, n2 = texture2D(tBruit, m / 23.7).rg, n3 = texture2D(tBruit, m / 97.).rg;
        float grain = (n1.r - .5) * (1. - smoothstep(6., 40., dist)), tache = n2.g * .6 + n3.g * .4;
        float vert = smoothstep(.03, .16, (q.g - max(q.r, q.b)) / max(q.g, .02)) * (1. - uSable * smoothstep(.42, .6, q.b / max(q.g, .02))); // (le bord de l'eau n'est pas de l'herbe)
        vec3 bitume = vec3(.098, .098, .105) * (.72 + tache * .6) + grain * .03;
        // une rustine, une fissure de loin en loin
        bitume *= 1. - .28 * smoothstep(.62, .66, n2.g) * smoothstep(.5, .54, n3.g);
        vec2 dalle = abs(fract(m / vec2(.6, .6)) - .5); float joint = smoothstep(.47, .495, max(dalle.x, dalle.y)) * (1. - smoothstep(8., 26., dist));
        vec3 trottoir = vec3(.30, .285, .265) * (.78 + tache * .42) * (1. - joint * .35) + grain * .035;
        vec3 herbe = mix(vec3(.075, .115, .035), vec3(.135, .165, .06), tache) * (.85 + n1.g * .35) + grain * .05;
        vec3 cour = mix(vec3(.24, .225, .205) * (.75 + tache * .5) + grain * .04, q * 1.25, .12 + .5 * smoothstep(20., 160., dist));
        // (Rio) la plage, du sable
        float sable = uSable * smoothstep(.09, .17, q.r - q.b) * smoothstep(.22, .32, q.r); cour = mix(cour, vec3(.50, .42, .305) * (.80 + tache * .36) * mix(.58, 1., smoothstep(.32, .66, q.r)) + grain * .06, sable);
        vec3 z = mix(cour, herbe, vert);
        z = mix(z, trottoir, smoothstep(-2.7, -2.5, s) * (1. - vert * .85));
        float aa = clamp(dist * .012, .03, .5);
        z = mix(z, vec3(.42, .41, .39) * (.85 + n1.g * .2), smoothstep(-.2 - aa, -.2 + aa, s));
        z = mix(z, bitume, smoothstep(-aa, aa, s));
        // le caniveau, plus sombre
        z *= 1. - .3 * smoothstep(.0, .05, s) * (1. - smoothstep(.12, .4, s));
        c = mix(c, z, pres * .94);
        // les vagues : une frange d'écume qui va et vient sur le sable, deux autres plus loin
        if (uSable > .5) { float w = sqrt(q.r), l2 = sqrt(texture2D(tSol, enUv(l, dVille), 4.).r), va = sin(uT * .55 + n2.g * 5.) * .07;
          float ecume = (smoothstep(.07, .0, abs(w - .46 - va)) + .6 * smoothstep(.022, .0, abs(l2 - .30 - va * .4)) + .45 * smoothstep(.016, .0, abs(l2 - .21 - va * .3))) * smoothstep(.28, .52, n1.g * .5 + n2.g * .5) * max(max(sable, eau), smoothstep(1.08, 1.25, q.g / max(q.r, .01)) * smoothstep(.5, .65, q.b / max(q.g, .01)));
          eau *= 1. - .5 * smoothstep(.3, .6, w); c = mix(c, mer, eau); eau = 0.; c = mix(c, vec3(.80, .82, .80), clamp(ecume, 0., 1.) * pres * .85); }
      }
      c = mix(c, mer, eau);
      diffuseColor.rgb = c;`);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000, 24, 24).rotateX(-Math.PI / 2), mat); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'sol';
  const rang = Object.fromEntries(noms.map((n, k) => [n, k]));
  return {
    mesh, uniformes: U,
    metro: () => image(R.photo).then((t) => { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; U.tMetro.value = t; }), // (au-delà des 18 km, la campagne en miroir)
    autour: (n) => image(`${n}-autour.webp`).then((t) => { U['tA' + rang[n]].value = t; U.aA.value[rang[n]] = 1; }),
    poser(n, { sol, plan }) { const v = VILLES[n]; U.tSol.value = sol; U.tPlan.value = plan; U.oVille.value.set(v.x, v.z); U.dVille.value = v.demi; U.aVille.value = 0; },
    liberer() { for (const u of Object.values(U)) if (u.value?.isTexture && u.value !== BRUIT) u.value.dispose(); mesh.geometry.dispose(); mat.dispose(); },
  };
}

// ───────────────────────────────────────────────────────────────── les bâtiments
const CARRE = 300; // m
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
function tisser(bats) {
  // P position, N normale, F (le long du mur, hauteur, longueur du mur ou −1 pour un toit, hauteur du mur), G (mur, genre, alea, 0)
  const P = [], N = [], F = [], G = [], v2 = (x, z) => new THREE.Vector2(x, z);
  const tri = (a, b, c, n, f, g) => { for (const [k, q] of [a, b, c].entries()) { P.push(q[0], q[1], q[2]); N.push(n[0], n[1], n[2]); F.push(...f[k]); G.push(...g); } };
  const toitPlan = (poly, h, g) => { const pts = poly.map(([x, z]) => v2(x, z)); if (pts.length < 3) return;
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const A = [poly[i][0], h(poly[i]), poly[i][1]], B = [poly[j][0], h(poly[j]), poly[j][1]], C = [poly[k][0], h(poly[k]), poly[k][1]];
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
      let n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
      const f = [[0, A[1], -1, 0], [0, B[1], -1, 0], [0, C[1], -1, 0]];
      if (n[1] < 0) tri(A, C, B, n.map((q) => -q), [f[0], f[2], f[1]], g); else tri(A, B, C, n, f, g);
    } };
  for (const b of bats) {
    const n = b.p.length / 2, g = [b.mur, b.genre, b.alea, 0], poly = Array.from({ length: n }, (_, k) => [b.p[k * 2], b.p[k * 2 + 1]]);
    let pans = null, dessus = () => b.h;
    if (b.genre === GENRE.MAISON || b.genre === GENRE.EGLISE) {
      // le faîte : d'un mur mitoyen à l'autre (la rangée de maisons), sinon dans la longueur
      const r = rectangle(b.p);
      if (r) {
        let ux = r.ux, uz = r.uz, dem = r.b, mu = 0, mv = 0;
        for (let k = 0; k < n; k++) if (b.mitoyen & (1 << k)) { const [x0, z0] = poly[k], [x1, z1] = poly[(k + 1) % n], l = Math.hypot(x1 - x0, z1 - z0), d = Math.abs(((x1 - x0) * ux + (z1 - z0) * uz) / (l || 1)); if (d > 0.8) mu += l; else if (d < 0.6) mv += l; }
        if (mu > mv * 1.2) { [ux, uz] = [-uz, ux]; dem = r.a; }
        const eglise = b.genre === GENRE.EGLISE, monte = eglise ? Math.min(12, dem * 1.1) : Math.max(1.4, Math.min(b.faite || dem * 0.75, dem * 1.05, 4.6));
        const c = -r.x * uz + r.z * ux, h = ([x, z]) => b.h + monte * Math.max(0, 1 - Math.abs(-x * uz + z * ux - c) / dem);
        dessus = h; pans = [couper(poly, -uz, ux, c), couper(poly, uz, -ux, -c)];
        // les pignons : un sommet là où le faîte coupe un mur
        for (let k = poly.length - 1; k >= 0; k--) { const A = poly[k], B = poly[(k + 1) % poly.length], dA = -A[0] * uz + A[1] * ux - c, dB = -B[0] * uz + B[1] * ux - c; if (dA * dB < -1e-3) { const t = dA / (dA - dB); A.coupe = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; } }
        if (eglise) clocher(poly, b, r, tri, g);
      }
    }
    for (let k = 0; k < n; k++) {
      if (b.mitoyen & (1 << k) && !poly[k].coupe) continue;
      const A = poly[k], B = poly[(k + 1) % n], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.05) continue;
      const nn = [(B[1] - A[1]) / L, 0, -(B[0] - A[0]) / L], pts = A.coupe ? [A, A.coupe, B] : [A, B]; let u = 0;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [C, D] = [pts[i], pts[i + 1]], l = Math.hypot(D[0] - C[0], D[1] - C[1]), hC = dessus(C), hD = dessus(D), q = b.mitoyen & (1 << k) ? 0.02 : 1;
        const f = (uu, y) => [uu, y, L * q, b.h];
        tri([C[0], 0, C[1]], [C[0], hC, C[1]], [D[0], hD, D[1]], nn, [f(u, 0), f(u, hC), f(u + l, hD)], g);
        tri([C[0], 0, C[1]], [D[0], hD, D[1]], [D[0], 0, D[1]], nn, [f(u, 0), f(u + l, hD), f(u + l, 0)], g); u += l;
      }
    }
    if (pans) for (const pan of pans) toitPlan(pan, dessus, g); else toitPlan(poly, () => b.h, g);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  geo.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(F), 4)); geo.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(G), 4)); return geo;
}
/** Le clocher d'une église : une tour carrée à un bout de la nef, une flèche d'ardoise. */
function clocher(poly, b, r, tri, g) {
  const s = Math.min(4.2, r.b * 0.55), x = r.x - r.ux * (r.a - s), z = r.z - r.uz * (r.a - s), H = b.h + 13, T = H + 15;
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + (r.ux * i - r.uz * j) * s, z + (r.uz * i + r.ux * j) * s]);
  for (let k = 0; k < 4; k++) {
    const A = c[k], B = c[(k + 1) % 4], L = 2 * s, n = [(B[1] - A[1]) / L, 0, -(B[0] - A[0]) / L], f = (u, y) => [u, y, L, H];
    tri([A[0], 0, A[1]], [A[0], H, A[1]], [B[0], H, B[1]], n, [f(0, 0), f(0, H), f(L, H)], g); tri([A[0], 0, A[1]], [B[0], H, B[1]], [B[0], 0, B[1]], n, [f(0, 0), f(L, H), f(L, 0)], g);
    tri([A[0], H, A[1]], [x, T, z], [B[0], H, B[1]], [n[0] * 0.95, 0.3, n[2] * 0.95], [[0, H, -1, 0], [0, T, -1, 0], [0, H, -1, 0]], g);
  }
}
/** Les enseignes de Tokyo, peintes une fois : huit verticales, quatre panneaux (dont « あと一人 », il en manque un). */
let ENSEIGNES = null;
function texEnseignes() {
  if (ENSEIGNES) return ENSEIGNES; const [c, x] = toile(1024, 1024), police = '"Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic", IPAGothic, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  [['ラーメン', '#c8231e', '#ffffff'], ['カラオケ', '#f2c21a', '#15130c'], ['居酒屋', '#17171a', '#ffd9a0'], ['フットサル', '#1c5fb0', '#ffffff'], ['寿司', '#f4f1ea', '#c8231e'], ['渋谷', '#0f7a4a', '#ffffff'], ['喫茶', '#6b3a24', '#fbe6c4'], ['五人制', '#ff7a3c', '#15130c']].forEach(([mot, fond, encre], k) => {
    x.fillStyle = fond; x.fillRect(k * 128, 0, 128, 512); x.strokeStyle = encre; x.globalAlpha = 0.5; x.lineWidth = 5; x.strokeRect(k * 128 + 9, 9, 110, 494); x.globalAlpha = 1; x.fillStyle = encre; const n = mot.length, h = Math.min(104, 452 / n); x.font = `800 ${Math.min(96, h * 0.94)}px ${police}`; for (let i = 0; i < n; i++) { const y = 256 + (i - (n - 1) / 2) * h, ch = mot[i]; if (ch === 'ー') { x.save(); x.translate(k * 128 + 64, y); x.rotate(Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); } else x.fillText(ch, k * 128 + 64, y); }
  });
  [['', '#111113', '#ffffff'], ['あと一人。', '#ffd24a', '#111113'], ['', '#f3f2ee', '#111113'], ['5 対 5', '#c8231e', '#ffffff']].forEach(([mot, fond, encre], k) => { const X = (k % 2) * 512, Y = 512 + (k >> 1) * 256; x.fillStyle = fond; x.fillRect(X, Y, 512, 256); x.fillStyle = encre; x.font = `800 ${mot.length > 4 ? 88 : 120}px ${police}`; if (mot) x.fillText(mot, X + 256, Y + 134); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const im = new Image(); im.src = '/jeu/plateau/logo-blanc.svg'; im.decode().then(() => { const l = 340, h = (l * im.naturalHeight) / im.naturalWidth, [d, g] = toile(l, Math.ceil(h)); g.drawImage(im, 0, 0, l, h); x.drawImage(d, 86, 640 - h / 2); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#111113'; g.fillRect(0, 0, l, d.height); x.drawImage(d, 86, 896 - h / 2); t.needsUpdate = true; }).catch(() => {});
  return (ENSEIGNES = t);
}
/** La matière des bâtiments : briques, enduits, fenêtres et portes dessinées au pixel ; les toits prennent la photo. */
function matiereBatiments(U, centre, demi) {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.FrontSide });
  const tokyo = centre.monde === 'tokyo', rio = centre.monde === 'rio', u = { tSol: U.tSol, tBruit: U.tBruit, dVille: { value: demi }, ...(tokyo ? { tEnseignes: { value: texEnseignes() } } : {}) };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aF, aG; varying vec4 vF; flat varying vec3 vG; varying vec3 vL; varying vec3 vMo; varying vec3 vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF; vG = aG.xyz; vL = position; vNo = normal; vMo = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vF; flat varying vec3 vG; varying vec3 vL; varying vec3 vMo; varying vec3 vNo; uniform sampler2D tSol, tBruit; uniform float dVille;${tokyo ? ' uniform sampler2D tEnseignes;' : ''}
      float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      float boite(vec2 p, vec2 c, vec2 d, float e) { vec2 q = abs(p - c) - d; return 1. - smoothstep(-e, e, max(q.x, q.y)); }
      vec3 brique(float a, float mur) {
        float k = floor(a * 7.99);
        if (mur > 2.5) return mix(vec3(.50, .47, .41), vec3(.38, .36, .33), fract(a * 13.));
        if (mur > 1.5) return mix(vec3(.46, .45, .43), vec3(.33, .33, .34), fract(a * 13.));
        if (mur > .5) return k < 3. ? vec3(.62, .58, .50) : k < 5. ? vec3(.55, .52, .48) : k < 6. ? vec3(.47, .40, .30) : k < 7. ? vec3(.36, .40, .43) : vec3(.60, .46, .36);
        return k < 2. ? vec3(.245, .105, .075) : k < 4. ? vec3(.20, .092, .07) : k < 5. ? vec3(.29, .155, .105) : k < 6. ? vec3(.165, .085, .07) : k < 7. ? vec3(.33, .235, .165) : vec3(.27, .12, .08);
      }`)
      .replace('#include <color_fragment>', `
      float dist = length(vMo - cameraPosition), L = vF.z, a = vG.z; vec3 c; float eclat = 0.;
      vec2 br = texture2D(tBruit, vec2(vF.x + vL.x * .31, vF.y) / 5.3).rg;
      if (L < 0.) { // le toit : la photo aérienne, des rangs de tuiles de près
        vec3 ph = texture2D(tSol, vec2(vL.x, -vL.z) / dVille * .5 + .5).rgb;
        vec3 t = vG.y > .5 && vG.y < 1.5 || vG.y > 2.5 ? vec3(.23, .225, .22) : a < .6 ? vec3(.225, .095, .062) : vec3(.095, .10, .112);
        c = mix(ph * 1.25, t, vNo.y > .97 ? .35 : .55);
        float r = fract(vF.y * 3.6), k = 1. - smoothstep(14., 55., dist); if (vNo.y < .97) c *= 1. - k * .38 * smoothstep(.72, 1., r) + k * .05;
        c *= .86 + br.g * .3;
      } else {
        float u = vF.x, y = vF.y, H = vF.w; vec3 base = brique(a, vG.x); float maison = step(vG.y, .5);
        float fin = 1. - smoothstep(9., 34., dist), moy = 1. - smoothstep(170., 420., dist);
        // l'appareil de briques
        if (vG.x < .5) { // (le détail s'efface dès qu'un rang couvre moins de deux pixels et demi : pas de moiré)
          float net = fin * (1. - smoothstep(.010, .030, fwidth(y))), rang = floor(y / .075); vec2 q = vec2(fract(u / .23 + mod(rang, 2.) * .5), fract(y / .075)); float j = max(smoothstep(.93, .97, q.x), smoothstep(.80, .9, q.y));
          base *= mix(1.01, .86 + .3 * h1(rang * 7.1 + floor(u / .23 + mod(rang, 2.) * .5)), net); base = mix(base, vec3(.40, .37, .33), j * .55 * net + (1. - net) * .10); }
        ${rio ? 'float k9 = h1(a * 41.3); base = k9 < .34 ? vec3(.70, .69, .66) : k9 < .52 ? vec3(.66, .60, .49) : k9 < .64 ? vec3(.64, .47, .40) : k9 < .76 ? vec3(.44, .55, .60) : k9 < .86 ? vec3(.62, .55, .30) : k9 < .94 ? vec3(.47, .56, .46) : vec3(.50, .33, .27);' : ''}
        base *= .82 + br.g * .34; c = base;
        c = mix(c, c * .62, (1. - smoothstep(.0, 1.6, y)) * .5);           // le bas des murs, sali
        float egout = H; c = mix(c, vG.x < .5 ? vec3(.44, .41, .36) : c * .8, boite(vec2(0., y), vec2(0., egout - .14), vec2(9., .13), .03) * moy * step(3.2, L)); // la corniche
        if (L > 2.2 && moy > .01) {
          float grand = step(2.5, vG.y), et = mix(mix(3.05, 3.3, 1. - maison), 4.4, grand), nE = max(1., floor(H / et + .3)); et = H / nE;
          float tr = mix(mix(2.05, 2.7, h1(a * 9.)), 3.4, max(grand, step(12., H))), nT = max(1., floor(L / tr)); tr = L / nT;
          vec2 id = vec2(floor(u / tr), floor(y / et)), p = vec2((fract(u / tr) - .5) * tr, fract(y / et) * et); float aa = clamp(dist * .0016, .006, .2);
          float porte = maison * step(id.y, .5) * step(abs(id.x - floor(h1(a * 31.) * nT)), .5);
          float vit = step(y, H - .5) * (vG.y > 1.5 && vG.y < 2.5 ? 0. : 1.);
          vec2 dem = grand > .5 ? vec2(tr * .40, et * .20) : vec2(min(.56, tr * .29), et * .255), cen = vec2(0., grand > .5 ? et * .66 : et * .54);
          if (porte > .5) { dem = vec2(.52, 1.12); cen = vec2(0., 1.12); }
          float cadre = boite(p, cen, dem + vec2(.10, .10), aa), v = boite(p, cen, dem, aa) * vit;
          float linteau = boite(p, vec2(0., cen.y + dem.y + .15), vec2(dem.x + .16, .12), aa) * vit, appui = boite(p, vec2(0., cen.y - dem.y - .07), vec2(dem.x + .14, .06), aa) * vit * (1. - porte);
          vec3 clair = vG.x < .5 ? vec3(.52, .49, .43) : base * 1.18;
          c = mix(c, clair, max(linteau, appui) * moy); c = mix(c, vec3(.62, .61, .58), cadre * vit * moy);
          float g2 = h1(dot(id, vec2(12.7, 71.3)) + a * 51.); vec3 vue = normalize(vMo - cameraPosition); vec3 re = reflect(vue, normalize(vNo));
          vec3 verre = mix(vec3(.035, .042, .05), vec3(.42, .50, .58), smoothstep(-.05, .55, re.y) * .55 + pow(1. - abs(dot(vue, vNo)), 3.) * .4);
          verre = mix(verre, vec3(.55, .50, .42), step(.72, g2) * .55 * smoothstep(-.1, .2, p.y - cen.y + dem.y * (g2 * 2. - 1.))); // un rideau, un store
          if (porte > .5) verre = (h1(a * 77.) < .3 ? vec3(.09, .15, .12) : h1(a * 77.) < .6 ? vec3(.20, .05, .045) : vec3(.08, .10, .16)) * (.8 + .3 * step(.1, abs(p.x)));
          else { float men = max(1. - smoothstep(.02, .02 + aa, abs(p.x)), 1. - smoothstep(.02, .02 + aa, abs(p.y - cen.y - dem.y * .35))); verre = mix(verre, vec3(.60, .59, .56), men * (1. - smoothstep(20., 70., dist))); }
          c = mix(c, verre, v * moy);
          c = mix(c, base * .78, (1. - moy) * .3);
          // une boutique au rez-de-chaussée, de loin en loin : l'enseigne, la vitrine, la porte
          if (h1(a * 3.31) > .8 && vG.y < 1.5 && H > 5. && y < 3.25) {
            float e = h1(a * 17.7); vec3 ens = e < .2 ? vec3(.02, .05, .035) : e < .4 ? vec3(.18, .02, .025) : e < .6 ? vec3(.02, .035, .09) : e < .8 ? vec3(.03) : vec3(.42, .38, .30);
            float w = max(L / max(1., floor(L / 2.4)), .5), x = (fract(u / w) - .5) * w, vit2 = boite(vec2(x, y), vec2(0., 1.5), vec2(w * .5 - .07, 1.08), aa);
            vec3 inter = mix(vec3(.10, .085, .065), vec3(.62, .50, .34), smoothstep(.2, 2.4, y) * (.45 + .55 * h1(floor(u / w) + a * 5.)));
            vec3 b2 = mix(ens, ens * 1.4 + .02, step(2.72, y) * step(y, 3.12)); c = mix(b2, mix(inter, verre, .45), vit2); }
        }
        ${rio ? `// Rio : une bande de couleur à chaque dalle, des balcons à l'ombre un immeuble sur deux
        if (H > 14. && L > 6.) { float et2 = H / max(1., floor(H / 3.3 + .3)), f2 = fract(y / et2), b1 = h1(a * 23.7); if (b1 > .45) c = mix(c, base * 1.32, smoothstep(.86, .90, f2) * moy); if (b1 > .55) c *= 1. - .34 * smoothstep(.86, .70, f2) * smoothstep(.2, .5, f2) * step(.5, fract(u / 5.6 + b1)) * moy; }` : ''}
        ${tokyo ? `// Tokyo : des murs plus froids, une enseigne verticale au bord d'une façade sur deux, un panneau en haut des grands murs
        c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(.93, 1., 1.08), .62);
        float g3 = h1(a * 5.7 + floor(L * 2.) * .37), g4 = h1(a * 8.1 + floor(L * 3.) * .53);
        if (H > 6.5 && L > 4.) { float hh = min(H - 4., 6.4), x0 = g4 < .5 ? .5 : L - 1.75; vec2 e = vec2((u - x0) / 1.25, (y - 3.5) / hh); if (g3 < .62 && min(e.x, e.y) > 0. && max(e.x, e.y) < 1.) { c = texture2D(tEnseignes, vec2((floor(g4 * 7.99) + 1. - e.x) / 8., .5 + e.y * .5)).rgb; eclat = .55; } }
        if (H > 14. && L > 9.) { float l3 = min(L * .72, 13.); vec2 e = vec2((u - (L - l3) * .5) / l3, (y - H + 1.2 + l3 * .5) / (l3 * .5)); if (g4 > .35 && min(e.x, e.y) > 0. && max(e.x, e.y) < 1.) { float k = floor(g3 * 3.99); c = texture2D(tEnseignes, vec2((mod(k, 2.) + 1. - e.x) * .5, .5 - (floor(k * .5) + 1. - e.y) * .25)).rgb; eclat = .5; } }` : ''}
      }
      diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * eclat;');
  };
  mat.customProgramCacheKey = () => `bola-ville-v3${tokyo ? 't' : rio ? 'r' : ''}`;
  return mat;
}

// ───────────────────────────────────────────────────────────────── ce qui ne se voit que de près
/** Des objets semés dans la ville, dont seuls les plus proches du joueur sont dessinés (un InstancedMesh rempli à la demande). */
class Semis {
  /** apres : le semis « de près » que celui-ci prolonge au loin ; il ne redessine pas ses objets, et se remplit avec lui. */
  constructor(geo, mat, max, rayon, objets, ombre = true, apres = null) {
    this.apres = apres; this.suite = null; this.pris = new Set(); if (apres) apres.suite = this;
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = ombre; this.mesh.receiveShadow = true;
    this.max = max; this.rayon = rayon; this.cases = new Map(); this.x = 1e9; this.z = 1e9; this.pas = Math.max(6, rayon * 0.08);
    for (const o of objets) { const k = this.cle(Math.floor(o.x / 50), Math.floor(o.z / 50)); if (!this.cases.has(k)) this.cases.set(k, []); this.cases.get(k).push(o); }
  }
  cle(a, b) { return (a + 512) * 1024 + b + 512; }
  maj(x, z, force = false) {
    if (!force && Math.hypot(x - this.x, z - this.z) < this.pas) return; this.x = x; this.z = z;
    const l = [], R = this.rayon; for (let a = Math.floor((x - R) / 50); a <= Math.floor((x + R) / 50); a++) for (let b = Math.floor((z - R) / 50); b <= Math.floor((z + R) / 50); b++) for (const o of this.cases.get(this.cle(a, b)) ?? []) { const d = (o.x - x) ** 2 + (o.z - z) ** 2; if (d < R * R && !this.apres?.pris.has(o)) l.push([d, o]); }
    if (l.length > this.max) l.sort((p, q) => p[0] - q[0]);
    this.pris.clear(); const n = Math.min(this.max, l.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), H = new THREE.Vector3(0, 1, 0), e = new THREE.Vector3(), t = new THREE.Vector3();
    for (let k = 0; k < n; k++) { const o = l[k][1]; this.pris.add(o); q.setFromAxisAngle(H, o.r ?? 0); M.compose(t.set(o.x, o.y ?? 0, o.z), q, e.set(o.e ?? 1, o.ey ?? o.e ?? 1, o.e ?? 1)); this.mesh.setMatrixAt(k, M); if (o.c) this.mesh.setColorAt(k, o.c); }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.suite?.maj(x, z, true);
  }
}
const colorer = (geo, c) => { const k = new THREE.Color(c), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo.index ? geo.toNonIndexed() : geo; };
const nu = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
export const souder = (l) => mergeGeometries(l.map(nu));
/** Une citadine en volumes simples : la caisse arrondie, l'habitacle vitré, les roues, les phares. Longue de 4 m, l'avant vers +x. */
function voiture() {
  const profil = (pts, l, biseau) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return new THREE.ExtrudeGeometry(s, { depth: l - 2 * biseau, bevelEnabled: true, bevelSize: biseau, bevelThickness: biseau, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -l / 2 + biseau); };
  const caisse = colorer(profil([[-1.95, 0.32], [1.95, 0.32], [2.0, 0.62], [1.86, 0.78], [0.95, 0.92], [-1.8, 0.95], [-1.98, 0.7]], 1.72, 0.06), '#ffffff');
  const verre = colorer(profil([[-1.62, 0.95], [0.92, 0.92], [0.28, 1.4], [-1.22, 1.42]], 1.5, 0.05), '#27313a'), toit = colorer(profil([[-1.24, 1.4], [0.3, 1.39], [0.12, 1.47], [-1.12, 1.48]], 1.36, 0.03), '#ffffff');
  const roues = [[-1.22, 0.78], [-1.22, -0.78], [1.2, 0.78], [1.2, -0.78]].flatMap(([x, z]) => [colorer(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 12).rotateX(Math.PI / 2).translate(x, 0.31, z), '#0c0c0d'), colorer(new THREE.CylinderGeometry(0.17, 0.17, 0.21, 8).rotateX(Math.PI / 2).translate(x, 0.31, z), '#8d9094')]);
  const feu = (x, z, c) => colorer(new THREE.BoxGeometry(0.06, 0.12, 0.34).translate(x, 0.7, z), c);
  return souder([caisse, verre, toit, ...roues, feu(1.97, 0.58, '#f6f3e6'), feu(1.97, -0.58, '#f6f3e6'), feu(-1.99, 0.6, '#a01010'), feu(-1.99, -0.6, '#a01010')]);
}
function reverbere() {
  const m = '#2b2f33'; return souder([colorer(new THREE.CylinderGeometry(0.05, 0.09, 6.4, 6).translate(0, 3.2, 0), m), colorer(new THREE.BoxGeometry(1.5, 0.06, 0.06).translate(0.7, 6.4, 0), m), colorer(new THREE.BoxGeometry(0.62, 0.09, 0.2).translate(1.35, 6.36, 0), '#d9d4c4')]);
}
/** Le grain du feuillage : des feuilles peintes. r : leur clarté ; v : là où il y en a (les bords de l'arbre s'y découpent). */
let FEUILLAGE = null;
function texFeuilles() {
  if (FEUILLAGE) return FEUILLAGE; const n = 256, [c, x] = toile(n, n), r = alea(41); x.fillStyle = 'rgb(46,0,0)'; x.fillRect(0, 0, n, n);
  for (let k = 0; k < 520; k++) { const X = r() * n, Y = r() * n, a = r() * 6.28, l = 8 + r() * 7, clair = Math.round(70 + 185 * (k / 520) * (0.6 + r() * 0.4)); x.fillStyle = `rgb(${clair},255,0)`; for (const i of [-n, 0, n]) for (const j of [-n, 0, n]) { if (X + i < -20 || X + i > n + 20 || Y + j < -20 || Y + j > n + 20) continue; x.beginPath(); x.ellipse(X + i, Y + j, l, l * 0.48, a, 0, 7); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return (FEUILLAGE = t);
}
/** La matière des arbres : les feuilles posées sur trois plans, découpées au bord des touffes ; le bois garde sa couleur. */
function matiereArbres(cotes = THREE.FrontSide) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: cotes }), palme = cotes === THREE.DoubleSide;
  mat.onBeforeCompile = (s) => {
    s.uniforms.tFeuille = { value: texFeuilles() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl, vNl; varying float vBois;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvBois = step(.015, color.r - color.b); if (vBois > .5) vColor.rgb = color.rgb;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNl = normal; vPl = position;\n#ifdef USE_INSTANCING\nvPl *= length(instanceMatrix[0].xyz);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl, vNl; varying float vBois; uniform sampler2D tFeuille;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${palme ? '' : `if (vBois < .5) {
        vec3 w = vNl * vNl; w /= w.x + w.y + w.z; vec3 p = vPl * .44;
        vec2 f = texture2D(tFeuille, p.zy).rg * w.x + texture2D(tFeuille, p.xz).rg * w.y + texture2D(tFeuille, p.xy).rg * w.z;
        float face = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        if (f.g < (1. - smoothstep(.10, .60, face)) * .95) discard;
        diffuseColor.rgb *= mix(.58, 1.30, f.r);
      }`}`)
      // la lumière traverse un peu les feuilles : le côté à l'ombre n'est jamais noir
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vBois < .5) totalEmissiveRadiance += diffuseColor.rgb * .14;');
  };
  mat.customProgramCacheKey = () => `bola-arbre-v1${palme ? 'p' : ''}`; return mat;
}
const BOIS = '#7d6650';
/** Une branche : un cône de a à b. */
function branche(a, b, r0, r1, c = BOIS) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, 7, 1, true).translate(0, l / 2, 0);
  return colorer(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a), c);
}
/** Un arbre d'un mètre de haut (mis à l'échelle par le semis) : un tronc qui fourche, des touffes bosselées, claires en haut et sombres dessous. */
function arbre(graine, haut, detail) {
  const r = alea(graine), l = [], T = [];
  if (haut) { l.push(branche([0, -0.01, 0], [0, 0.5, 0], 0.024, 0.014)); for (const [y, t] of [[0.3, 0.11], [0.46, 0.145], [0.64, 0.125], [0.82, 0.085]]) T.push([(r() - 0.5) * 0.03, y, (r() - 0.5) * 0.03, t, 1.25]); }
  else {
    l.push(branche([0, -0.01, 0], [0.012, 0.32, 0.006], 0.033, 0.021), branche([0.012, 0.31, 0.006], [0.12, 0.56, 0.05], 0.018, 0.008), branche([0.012, 0.31, 0.006], [-0.11, 0.55, -0.06], 0.018, 0.008), branche([0.012, 0.31, 0.006], [0.01, 0.6, 0.02], 0.018, 0.01));
    T.push([0, 0.68, 0, 0.225, 0.92]); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + r() * 0.7, d = 0.17 + r() * 0.04; T.push([Math.sin(a) * d, 0.53 + r() * 0.13, Math.cos(a) * d, 0.145 + r() * 0.045, 0.88]); }
    T.push([0.07, 0.84, -0.03, 0.14, 0.9], [-0.08, 0.81, 0.05, 0.125, 0.9]);
  }
  const mi = haut ? 0.56 : 0.64, dem = haut ? 0.42 : 0.33, n = new THREE.Vector3(), q = new THREE.Vector3();
  for (const [x, y, z, t, e] of T) {
    const g = new THREE.IcosahedronGeometry(t, detail), p = g.attributes.position, N = g.attributes.normal, c = new Float32Array(p.count * 3), [s1, s2, s3] = [r() * 6, r() * 6, r() * 6];
    for (let i = 0; i < p.count; i++) {
      n.set(p.getX(i), p.getY(i), p.getZ(i)).normalize(); const b = 1 + 0.13 * Math.sin(n.x * 5 + s1) * Math.sin(n.y * 5.5 + s2) * Math.sin(n.z * 5 + s3) + 0.055 * Math.sin(n.x * 11 + s2) * Math.sin(n.z * 12 + s1) + 0.04 * Math.sin(n.y * 13 + s3);
      p.setXYZ(i, x + n.x * t * b, y + n.y * t * b * e, z + n.z * t * b); q.set(p.getX(i), p.getY(i) - mi, p.getZ(i)); const h = q.y / dem, o = 0.5 + 0.42 * Math.max(-0.6, Math.min(1, h)) * 0.6 + 0.26 * (n.y * 0.5 + 0.5) + 0.3 * Math.min(1, q.length() / dem);
      c.set([o, o, o], i * 3); n.multiplyScalar(0.72).addScaledVector(q.normalize(), 0.42).normalize(); N.setXYZ(i, n.x, n.y, n.z);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); l.push(g);
  }
  return souder(l.map((g) => (g.index ? g.toNonIndexed() : g)));
}
/** Un cocotier d'un mètre (Rio) : un tronc penché, treize palmes dont les folioles pendent. */
function palmier(graine) {
  const r = alea(graine), l = [], P = [], N = [], C = [], tronc = (s) => [0.11 * s * s, 0.8 * s, 0.03 * s * s]; for (let k = 0; k < 6; k++) l.push(branche(tronc(k / 6), tronc((k + 1) / 6), 0.021 - k * 0.0017 + (k ? 0 : 0.01), 0.018 - k * 0.0014, k % 2 ? '#94836a' : '#85745c'));
  const [X, Y, Z] = tronc(1), A = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Vector3();
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * 6.283 * 2.4 + r() * 0.4, monte = 0.62 - (k / 13) * 0.75, L = 0.3 + r() * 0.05, dx = Math.sin(a), dz = Math.cos(a), pt = (s, o) => o.set(X + dx * L * s, Y + L * (monte * s - 0.78 * s * s), Z + dz * L * s);
    for (let i = 0; i < 11; i++) for (const c of [-1, 1]) {
      const s = 0.06 + (i / 11) * 0.94, w = 0.1 * Math.sin(Math.min(1, s * 1.12 + 0.12) * 2.75) + 0.012; pt(s, A); pt(Math.min(1.02, s + 0.1), B); M.addVectors(A, B).multiplyScalar(0.5); const o = 0.72 + 0.5 * s + (r() - 0.5) * 0.16;
      for (const [x, y, z] of [[A.x, A.y, A.z], [B.x, B.y, B.z], [M.x + dz * c * w + dx * 0.035, M.y - w * 0.62, M.z - dx * c * w + dz * 0.035]]) { P.push(x, y, z); N.push(dz * c * 0.35, 0.93, -dx * c * 0.35); C.push(o * 0.99, o, o); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); l.push(g); return souder(l);
}
const TEINTES_VOITURE = ['#e9e9e7', '#d5d6d6', '#17181a', '#2b2d31', '#6e7276', '#8f1d1d', '#1d3557', '#3a5a78', '#f0efe9', '#4b4f45', '#b08d57'];
const FEUILLES = {
  nord: ['#5d6b2c', '#6f7430', '#7d6a2c', '#8a5f2a', '#4d5f2f', '#93702f', '#566833'], // décembre dans le Nord
  rio: ['#46632f', '#4f6c36', '#3d5b2d', '#5b7441', '#4a6736'], tokyo: ['#4d5f2f', '#93702f', '#a8842f', '#566833', '#3f5a2c'],
};

/** Un terrain de sport posé sur le sol : gazon ou synthétique, ses lignes, ses buts, sa barrière (petit terrain). */
function terrains(surfaces, groupe, mer) {
  const l = [], mats = { [SURFACE.GRAND_TERRAIN]: '#4a7a34', [SURFACE.PETIT_TERRAIN]: '#36503f', [SURFACE.PISTE]: '#8c4a34', [SURFACE.EAU]: '#26343a' }, lignes = [], fers = [];
  for (const s of surfaces) {
    if (s.genre > SURFACE.PISTE || (mer && s.genre === SURFACE.EAU)) continue; // (la mer de Rio est peinte dans le sol)
    const n = s.p.length / 2, poly = Array.from({ length: n }, (_, k) => new THREE.Vector2(s.p[k * 2], s.p[k * 2 + 1])); if (THREE.ShapeUtils.isClockWise(poly)) poly.reverse();
    const pos = [], y = s.genre === SURFACE.EAU ? 0.02 : 0.04; for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(poly, [])) for (const q of [i, k, j]) pos.push(poly[q].x, y, poly[q].y);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); l.push(colorer(g, mats[s.genre]));
    if (s.genre !== SURFACE.GRAND_TERRAIN && s.genre !== SURFACE.PETIT_TERRAIN) continue;
    const r = rectangle(s.p); if (!r || r.b < 5) continue;
    const m = s.genre === SURFACE.PETIT_TERRAIN ? 0.8 : 3, A = r.a - m, B = r.b - m, e = s.genre === SURFACE.PETIT_TERRAIN ? 0.08 : 0.12, w = (a, b) => [r.x + r.ux * a - r.uz * b, r.z + r.uz * a + r.ux * b], ang = -Math.atan2(r.uz, r.ux);
    const trait = (a, b, la, lb) => { const [x, z] = w(a, b); lignes.push(colorer(new THREE.PlaneGeometry(la, lb).rotateX(-Math.PI / 2).rotateY(ang).translate(x, 0.055, z), '#e8e8e2')); };
    trait(0, B, 2 * A, e); trait(0, -B, 2 * A, e); trait(A, 0, e, 2 * B); trait(-A, 0, e, 2 * B); trait(0, 0, e, 2 * B);
    { const [x, z] = w(0, 0); lignes.push(colorer(new THREE.RingGeometry(Math.min(B * 0.33, 9.15) - e / 2, Math.min(B * 0.33, 9.15) + e / 2, 40).rotateX(-Math.PI / 2).translate(x, 0.055, z), '#e8e8e2')); }
    const L = s.genre === SURFACE.PETIT_TERRAIN ? 1.5 : 3.66, Hh = s.genre === SURFACE.PETIT_TERRAIN ? 2 : 2.44, barre = (a, b, y2, da, dy, db, c = '#f2f2ef') => { const [x, z] = w(a, b); fers.push(colorer(new THREE.BoxGeometry(da, dy, db).rotateY(ang).translate(x, y2, z), c)); };
    for (const s2 of [-1, 1]) { barre(s2 * A, L, Hh / 2, 0.1, Hh, 0.1); barre(s2 * A, -L, Hh / 2, 0.1, Hh, 0.1); barre(s2 * A, 0, Hh, 0.1, 0.1, 2 * L + 0.1); }
    if (s.genre === SURFACE.PETIT_TERRAIN) { // la barrière du city : deux lisses et des poteaux, une ouverture au milieu d'un long côté
      const g2 = '#3b4045'; for (const y2 of [0.12, 1.05]) { for (const c of [-1, 1]) { barre(c * r.a, 0, y2, 0.05, 0.05, 2 * r.b, g2); barre(c * (r.a / 2 + 0.8), r.b, y2, r.a - 1.6, 0.05, 0.05, g2); } barre(0, -r.b, y2, 2 * r.a, 0.05, 0.05, g2); }
      for (let a = -r.a; a <= r.a + 0.01; a += (2 * r.a) / Math.round(r.a)) for (const c of [-1, 1]) if (c < 0 || Math.abs(a) > 1.5) barre(a, c * r.b, 0.55, 0.05, 1.1, 0.05, g2);
    }
  }
  if (!l.length) return; const mat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // le grain du synthétique et les traces d'usage, sinon le terrain est un aplat
  mat.onBeforeCompile = (c) => {
    c.vertexShader = c.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = position.xz;');
    c.fragmentShader = c.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vS; float hs(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float net = 1. - smoothstep(.05, .35, fwidth(vS.x) + fwidth(vS.y)); diffuseColor.rgb *= .80 + .22 * ns(vS * .22) + .14 * ns(vS * 1.1) + (hs(floor(vS * 28.)) - .5) * .20 * net;`);
  };
  mat.customProgramCacheKey = () => 'bola-terrain-v1';
  const a = new THREE.Mesh(souder(l), mat); a.receiveShadow = true; groupe.add(a);
  if (lignes.length) { const b = new THREE.Mesh(souder(lignes.map((g) => (g.index ? g.toNonIndexed() : g))), new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); b.receiveShadow = true; groupe.add(b); }
  if (fers.length) { const c = new THREE.Mesh(souder(fers.map((g) => (g.index ? g.toNonIndexed() : g))), new THREE.MeshLambertMaterial({ vertexColors: true })); c.castShadow = true; groupe.add(c); }
}

/** La peinture des rues : les tirets de l'axe (rues passantes à double sens), les passages piétons aux carrefours. */
function marquage(routes, passages) {
  const P = [], quad = (x, z, ux, uz, a, b) => { const c = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([i, j]) => [x + ux * i - uz * j, z + uz * i + ux * j]); for (const k of [0, 2, 1, 0, 3, 2]) P.push(c[k][0], 0.03, c[k][1]); };
  for (const r of routes) {
    if (r.l < 5 || r.rang > 5) continue; const n = r.p.length / 2; let total = 0; for (let k = 1; k < n; k++) total += Math.hypot(r.p[k * 2] - r.p[k * 2 - 2], r.p[k * 2 + 1] - r.p[k * 2 - 1]);
    let fait = 0;
    for (let k = 1; k < n; k++) {
      const ax = r.p[k * 2 - 2], az = r.p[k * 2 - 1], dx = r.p[k * 2] - ax, dz = r.p[k * 2 + 1] - az, l = Math.hypot(dx, dz); if (l < 0.3) continue; const ux = dx / l, uz = dz / l;
      if (!r.sens && r.rang <= 4) for (let d = 4 - (fait % 4); d < l; d += 4) if (fait + d > 13 && fait + d < total - 13) quad(ax + ux * d, az + uz * d, ux, uz, 0.75, 0.06);
      if (total > 40 && !passages.length) for (const [ou, bout] of [[9 - fait, true], [total - 9 - fait, false]]) if (ou >= 0 && ou < l && bout !== null) for (let e = -r.l / 2 + 0.55; e < r.l / 2 - 0.3; e += 1) quad(ax + ux * ou - uz * e, az + uz * ou + ux * e, ux, uz, 1.3, 0.25);
      fait += l;
    }
  }
  // ailleurs que dans le Nord, les vrais passages (OpenStreetMap), dont les diagonales du grand carrefour de Shibuya
  for (const { p } of passages) {
    let total = 0, reste = 0.5; for (let k = 2; k < p.length; k += 2) total += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
    for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], l = Math.hypot(dx, dz); if (l < 0.05) continue; let d = reste; for (; d < l; d += 0.95) quad(p[k - 2] + (dx / l) * d, p[k - 1] + (dz / l) * d, dx / l, dz / l, 0.24, total > 22 ? 2.8 : 1.8); reste = d - l; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#b9b7b0', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.receiveShadow = true; m.name = 'marquage'; return m;
}

/** La promenade de Copacabana : un ruban de pavés noirs et blancs, en vagues le long de la mer. */
function promenade(lignes) {
  const [c, x] = toile(512, 256), r = alea(8), P = [], V = [], I = [], L = 11;
  x.fillStyle = '#d9d5ca'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#29292c';
  for (const d of [-256, 0, 256]) { x.beginPath(); for (let k = 0; k <= 64; k++) x.lineTo(k * 8, d + 64 + Math.sin((k / 64) * Math.PI * 2) * 46); for (let k = 64; k >= 0; k--) x.lineTo(k * 8, d + 192 + Math.sin((k / 64) * Math.PI * 2) * 46); x.fill(); }
  for (let j = 0; j < 32; j++) for (let k = 0; k < 64; k++) { x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.13})` : `rgba(255,255,255,${r() * 0.12})`; x.fillRect(k * 8, j * 8, 7, 7); }
  for (const { p } of lignes) {
    let s = 0; const n = p.length / 2, i0 = P.length / 3;
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(dx, dz) || 1; if (k) s += Math.hypot(p[k * 2] - p[k * 2 - 2], p[k * 2 + 1] - p[k * 2 - 1]);
      for (const c2 of [-1, 1]) { P.push(p[k * 2] - (dz / l) * c2 * (L / 2), 0.04, p[k * 2 + 1] + (dx / l) * c2 * (L / 2)); V.push(s / 6.4, c2 < 0 ? 0 : L / 2.75); }
      if (k) { const q = i0 + k * 2; I.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; m.name = 'promenade'; return m;
}

/** Ne garde de la ville que ce qui est à moins de r mètres de (x, z) : le décor d'un match. */
function garder(d, { x, z, r }) {
  const pres = (p) => { for (let k = 0; k < p.length; k += 2) if ((p[k] - x) ** 2 + (p[k + 1] - z) ** 2 < r * r) return true; return false; };
  for (const k of ['bats', 'routes', 'surfaces']) d[k] = d[k].filter((o) => pres(o.p)); d.arbres = d.arbres.filter((a) => (a.x - x) ** 2 + (a.z - z) ** 2 < r * r);
}
/** Monte une ville. autour : { x, z, r }, seulement ce coin-là. fin : l'appareil dessine beaucoup (ordinateur) ; preparer({ donnees, solide }) rend les places à dégager ({ x, z, r }) : ni voiture, ni arbre, ni réverbère. Rend { groupe, donnees, solide, maj(x, z, altitude), rue }. */
export async function monterVille(nom, sol, { fin = false, surProgres = () => {}, preparer = null, autour = null } = {}) {
  const v = VILLES[nom], grand = v.demi > 1000;
  const [tampon, tSol] = await Promise.all([
    fetch(`${BASE}${nom}.bin`).then((r) => { if (!r.ok) throw new Error(`${nom} : ${r.status}`); return r.arrayBuffer(); }),
    image(grand && !fin ? `${nom}-sol-tel.webp` : `${nom}-sol.webp`, { aniso: 8 }),
  ]);
  surProgres(0.4);
  const donnees = lireVille(tampon), px = grand ? 4096 : 2560; if (autour) garder(donnees, autour);
  const solide = creerSolide(donnees.bats, donnees.surfaces), places = preparer?.({ donnees, solide }) ?? [], hors = (x, z) => !places.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < q.r * q.r),  tPlan = new THREE.DataTexture(planRues(donnees.routes, v.demi, px), px, px, THREE.RedFormat);
  tPlan.magFilter = THREE.LinearFilter; tPlan.minFilter = THREE.LinearMipmapLinearFilter; tPlan.generateMipmaps = true; tPlan.needsUpdate = true; sol.poser(nom, { sol: tSol, plan: tPlan });
  // la brique est du Nord : ailleurs, des enduits et du béton peint (Rio plus clair que Tokyo)
  if (v.monde !== 'nord') for (const b of donnees.bats) { if (b.mur === 0 || (v.monde === 'rio' && b.mur === 2 && b.alea < 0.7)) b.mur = 1; }
  const groupe = new THREE.Group(); groupe.name = `ville-${nom}`; groupe.position.set(v.x, 0, v.z);
  const mat = matiereBatiments(sol.uniformes, v, v.demi), carres = new Map();
  for (const b of donnees.bats) { const k = `${Math.floor(b.p[0] / CARRE)},${Math.floor(b.p[1] / CARRE)}`; if (!carres.has(k)) carres.set(k, []); carres.get(k).push(b); }
  let fait = 0; for (const l of carres.values()) { const geo = tisser(l); if (geo.attributes.position.count) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; groupe.add(m); } if (++fait % 6 === 0) { surProgres(0.4 + (0.5 * fait) / carres.size); await respirer(); } }
  terrains(donnees.surfaces, groupe, REGIONS[v.monde].mer); await respirer();
  // les arbres : pleins de près (semis), en touffes simples plus loin
  const r = alea(27), feuilles = FEUILLES[v.monde], feuille = () => new THREE.Color(feuilles[Math.floor(r() * feuilles.length)]).multiplyScalar(0.85 + r() * 0.4), sports = donnees.surfaces.filter((s) => s.genre && s.genre <= SURFACE.PISTE), lignes = (g) => donnees.surfaces.filter((s) => s.genre === g);
  const arbres = donnees.arbres.filter((a) => !sports.some((s) => dedans(a.x, a.z, s.p)) && hors(a.x, a.z)).map((a) => ({ x: a.x, z: a.z, r: r() * 6.28, e: a.t * (a.genre ? 1.25 : 1.05), c: feuille(), genre: a.genre })), semis = [];
  // de près, des touffes rondes qui font de l'ombre ; plus loin, les mêmes en plus simple
  const matA = matiereArbres(), portee = fin ? 420 : 260, PRES = fin ? 75 : 52, palmes = v.monde === 'rio' ? arbres.filter((a) => a.genre || r() < 0.4) : [], hauts = v.monde === 'rio' ? [] : arbres.filter((a) => a.genre), ronds = arbres.filter((a) => !a.genre && !palmes.includes(a));
  for (const [l, haut, pres, loin] of [[ronds, false, fin ? 90 : 42, fin ? 800 : 280], [hauts, true, fin ? 40 : 18, fin ? 200 : 80]]) if (l.length) { const a = new Semis(arbre(haut ? 5 : 3, haut, fin ? 3 : 2), matA, pres, PRES, l); semis.push(a, new Semis(arbre(haut ? 5 : 3, haut, 1), matA, loin, portee, l, false, a)); }
  if (palmes.length) { const matP = matiereArbres(THREE.DoubleSide); for (const a of palmes) a.c.set('#537437').multiplyScalar(0.85 + r() * 0.35); semis.push(new Semis(palmier(7), matP, fin ? 420 : 200, portee, palmes)); }
  // la rue : les voitures garées le long du trottoir, les réverbères
  const autos = [], mats = [], teinte = TEINTES_VOITURE.map((c) => new THREE.Color(c)), libre = (x, z, d) => !solide.hauteur(x, z) && !solide.hauteur(x + d, z) && !solide.hauteur(x - d, z) && !solide.hauteur(x, z + d) && !solide.hauteur(x, z - d);
  for (const q of donnees.routes) {
    if (q.l < 4.5) continue;
    let reste = 4;
    for (let k = 2; k < q.p.length; k += 2) {
      const ax = q.p[k - 2], az = q.p[k - 1], dx = q.p[k] - ax, dz = q.p[k + 1] - az, l = Math.hypot(dx, dz); if (l < 0.5) continue; const ux = dx / l, uz = dz / l;
      for (let d = 6; d < l - 6; d += 5.6) { if (q.rang <= 3 || r() < 0.38) continue; const c = r() < 0.5 ? -1 : 1, e = q.l / 2 - 1.0, x = ax + ux * d - uz * e * c, z = az + uz * d + ux * e * c; if (q.l >= 5 && libre(x, z, 1.6) && hors(x, z)) autos.push({ x, z, r: -Math.atan2(uz * c, ux * c), c: teinte[Math.floor(r() * teinte.length)] }); }
      for (let d = reste; d < l; d += 27) { const c = Math.floor(d / 27) % 2 ? 1 : -1, e = q.l / 2 + 0.55, x = ax + ux * d - uz * e * c, z = az + uz * d + ux * e * c; if (!solide.hauteur(x, z) && hors(x, z)) mats.push({ x, z, r: Math.atan2(ux * c, uz * c) + Math.PI / 2 + (c < 0 ? 0 : 0) }); }
      reste = (reste + 27 - (l % 27)) % 27;
    }
  }
  solide.garer(autos); solide.planter(arbres, 0.2, 3.2); solide.planter(mats, 0.08, 5); groupe.add(marquage(donnees.routes, lignes(SURFACE.PASSAGE))); if (lignes(SURFACE.PROMENADE).length) groupe.add(promenade(lignes(SURFACE.PROMENADE)));
  const matV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.15 });
  semis.push(new Semis(voiture(), matV, fin ? 260 : 120, fin ? 230 : 140, autos), new Semis(reverbere(), new THREE.MeshLambertMaterial({ vertexColors: true }), fin ? 220 : 110, fin ? 320 : 200, mats));
  for (const s of semis) { s.mesh.visible = false; groupe.add(s.mesh); }
  surProgres(1);
  return {
    nom, groupe, donnees, solide, autos, rue: (x, z, l) => rueProche(donnees.routes, x, z, l),
    /** (x, z) dans le repère de la ville ; de haut, les petits objets ne se voient pas. */
    maj(x, z, altitude) { const bas = altitude < 260; for (const s of semis) { s.mesh.visible = bas; if (bas) s.maj(x, z); } },
    liberer() { groupe.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); mat.dispose(); },
  };
}
