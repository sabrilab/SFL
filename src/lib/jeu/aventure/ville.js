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
import { lireVille, creerSolide, rectangle, rueProche, dedans, planRues, sensRues, REGIONS, VILLES, SURFACE } from './geo.js';
import { BASE, respirer, alea, toile, image, colorer, souder } from './matieres.js';
import { eclairer } from './lumiere.js';
import { tisser, matiereBatiments } from './facades.js';

// ───────────────────────────────────────────────────────────────── les bâtiments
const CARRE = 300; // m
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
  tPlan.magFilter = THREE.LinearFilter; tPlan.minFilter = THREE.LinearMipmapLinearFilter; tPlan.generateMipmaps = true; tPlan.needsUpdate = true; await respirer();
  const tSens = new THREE.DataTexture(sensRues(donnees.routes, v.demi, px / 2), px / 2, px / 2, THREE.RedFormat); tSens.needsUpdate = true; sol.poser(nom, { sol: tSol, plan: tPlan, sens: tSens }); const U = sol.lumiere;
  // la brique est du Nord : ailleurs, des enduits et du béton peint (Rio plus clair que Tokyo)
  if (v.monde !== 'nord') for (const b of donnees.bats) { if (b.mur === 0 || (v.monde === 'rio' && b.mur === 2 && b.alea < 0.7)) b.mur = 1; }
  const groupe = new THREE.Group(); groupe.name = `ville-${nom}`; groupe.position.set(v.x, 0, v.z);
  // la distance au bord de la rue, lue dans le plan ; les grandes rues ont le leur, plus grossier
  const lire = (d, n) => (x, z) => { const i = Math.floor(((x + v.demi) / (2 * v.demi)) * n), j = Math.floor(((z + v.demi) / (2 * v.demi)) * n); return i < 0 || j < 0 || i >= n || j >= n ? -8 : (d[j * n + i] - 128) / 16; };
  const rueA = lire(tPlan.image.data, px), passanteA = lire(planRues(donnees.routes.filter((q) => q.rang <= 3 && q.l > 5), v.demi, 1024), 1024), vitrines = [], portes = [];
  const mat = eclairer(matiereBatiments(sol.uniformes, v.monde, v.demi), U, { recul: 0.7, ombrage: 0.3, mur: true }), carres = new Map();
  for (const b of donnees.bats) { const k = `${Math.floor(b.p[0] / CARRE)},${Math.floor(b.p[1] / CARRE)}`; if (!carres.has(k)) carres.set(k, []); carres.get(k).push(b); }
  const geos = []; let fait = 0; for (const l of carres.values()) { const geo = tisser(l, { monde: v.monde, rueA, passanteA, vitrines, portes }); if (geo.attributes.position.count) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.layers.enable(1); groupe.add(m); geos.push(geo); } if (++fait % 6 === 0) { surProgres(0.4 + (0.5 * fait) / carres.size); await respirer(); } }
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
  for (const s of semis) { s.mesh.visible = false; s.mesh.layers.enable(1); groupe.add(s.mesh); }
  groupe.traverse((o) => { for (const m of [].concat(o.material ?? [])) if (m !== mat && (m.isMeshLambertMaterial || m.isMeshStandardMaterial)) eclairer(m, U); });
  surProgres(1);
  return {
    nom, groupe, donnees, solide, autos, ombres: [...geos, ...semis.filter((q) => q.mesh.castShadow && q.loin !== false).map((q) => q.mesh)], geos,
    // ce qui éclaire et ce qui assombrit le sol, vu du ciel (lumiere.js, creerPres)
    lampes: [...mats.map((q) => ({ x: q.x + Math.cos(q.r) * 1.35, z: q.z - Math.sin(q.r) * 1.35, r: 15, c: [3.4, 2.1, 0.95] })), ...vitrines.map((q) => ({ x: q.x + q.nx * 0.2, z: q.z + q.nz * 0.2, r: 5 + Math.min(4, q.l * 0.35), c: [1.5, 1.15, 0.72], nx: q.nx, nz: q.nz }))], vitrines, portes, taches: [...arbres.map((q) => ({ x: q.x, z: q.z, r: 1.5 + q.e * 0.12, a: 0.42 })), ...autos.map((q) => ({ x: q.x, z: q.z, r: 2.6, a: 0.8 }))],
    rue: (x, z, l) => rueProche(donnees.routes, x, z, l),
    /** (x, z) dans le repère de la ville ; de haut, les petits objets ne se voient pas. */
    maj(x, z, altitude) { const bas = altitude < 260; for (const s of semis) { s.mesh.visible = bas; if (bas) s.maj(x, z); } },
    liberer() { groupe.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); mat.dispose(); },
  };
}
