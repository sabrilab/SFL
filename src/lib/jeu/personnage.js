// Un joueur du jeu : un corps Mixamo (X Bot, Y Bot pour une joueuse) habillé en tenue Bola par le code, la grosse
// tête (tete.js) posée sur le cou, et les animations Mixamo de la bibliothèque (library.js) transposées dessus.
// Repris de sabrilab/bola-game (src/game/character.js), avec la tenue et la tête en plus.
//
// La tenue est peinte sur le corps d'après les os qui le portent (poids de peau) : torse et haut des bras = maillot,
// bassin et cuisses = short, bas des jambes = chaussettes, pieds = crampons, avant-bras et mains = peau du joueur
// (la couleur mesurée sur sa photo). La vraie tête du corps est repliée (os de la tête à l'échelle 0) : la grosse
// tête suit le cou et reprend chaque image la rotation de l'os de la tête.
import * as THREE from 'three';
import { creerTetePate, corpsDe } from './tete-pate.js';
import { chargerKit, creerTeteKit } from './tete-kit.js';
import { teteTripoPour, teinteTete3d } from './tete-tripo.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadPak } from './pak.js';
import { makeRig, clipsFor, boneKey } from './library.js';
import { GABARIT, sculpter, couper, carrer, defroisser, affiner } from './silhouette.js';
import { creerTissu, poidsTissu } from './tissu.js';
import { chargerSculpte, sculpterJoueur, TETES_SCULPTEES, tourDuCou } from './joueur-sculpte.js';
import { coudreTenue } from './couture.js';
import { decouper, geometrieTete } from './tete-joueur.js';
import { matiere, plierCou } from './rendu/materiaux.js';
import { preparerOs } from './rendu/lumiere.js';
import { KITS, maillotPour, plaqueDos } from './maillot.js';
import { ANGLES, AXE, bordCol, colDuBuste, faireCou } from './cou.js';

const HAUTEUR = 1.8; // taille d'un joueur (m)
const RAYON_TETE_KIT = 0.127; // m : la demi-hauteur (menton → sommet) de la tête du kit : 27,6 cm, 15 % de plus que nature (le style de la jaquette)
const RAYON_TETE_PATE = 0.136; // m : le rayon du crâne de la tête « pâte à modeler » (un peu plus grosse que nature)

// Corps lisses « Universal Base Characters » de Quaternius (licence CC0, repris de sabrilab/mixamo-library, viewer/char-m
// et char-f) : homme et femme, sans texture. Leur squelette (pelvis, thigh_l…) est renommé à la Mixamo au chargement,
// pour que les animations de la bibliothèque s'y transposent. X Bot et Y Bot (Mixamo, .pak) restent possibles.
const UBC = { pelvis: 'Hips', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', Head: 'Head' };
for (const [m, s] of [['Left', 'l'], ['Right', 'r']]) {
  Object.assign(UBC, { [`clavicle_${s}`]: `${m}Shoulder`, [`upperarm_${s}`]: `${m}Arm`, [`lowerarm_${s}`]: `${m}ForeArm`, [`hand_${s}`]: `${m}Hand`,
    [`thigh_${s}`]: `${m}UpLeg`, [`calf_${s}`]: `${m}Leg`, [`foot_${s}`]: `${m}Foot`, [`ball_${s}`]: `${m}ToeBase` });
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) for (let k = 1; k <= 3; k++) UBC[`${f.toLowerCase()}_0${k}_${s}`] = `${m}Hand${f}${k}`;
}
let glbLoader = null;
const glbCache = new Map();
function chargerCorps(modele) {
  if (modele === 'footballeur') {
    if (!glbCache.has(modele)) {
      const p = Promise.all([loadPak(`/jeu/chars/${modele}.pak`), chargerCreux()]).then(([g, creux]) => { g.scene.traverse((o) => { if (o.isSkinnedMesh) detacherDoigts(o); }); poserCreux(g.scene, creux); unirSquelette(g.scene); return g; });
      p.catch(() => glbCache.delete(modele));
      glbCache.set(modele, p);
    }
    return glbCache.get(modele);
  }
  if (modele === 'xbot' || modele === 'ybot') return loadPak(`/jeu/chars/${modele}.pak`);
  glbLoader ??= new GLTFLoader();
  if (!glbCache.has(modele)) {
    const p = glbLoader.loadAsync(`/jeu/chars/${modele}.glb`).then((g) => {
      g.scene.traverse((o) => { if (UBC[o.name]) o.name = UBC[o.name]; });
      return g;
    });
    p.catch(() => glbCache.delete(modele));
    glbCache.set(modele, p);
  }
  return glbCache.get(modele);
}

/** Le footballeur tel qu'il est dans son fichier (pour l'outil des creux, tools/bola27/occlusion.mjs). */
export const corpsEntier = () => chargerCorps('footballeur');

/** Les tenues : les Noirs et les Blancs de la ligue, et les statues (adversaires sans visage). */
export const TENUES = {
  noirs: { maillot: 0x0d0d0f, short: 0x0d0d0f, chaussettes: 0x0d0d0f, crampons: 0x2a2a2c, liseré: 0xf2f2f2 },
  blancs: { maillot: 0xf4f4f2, short: 0xf4f4f2, chaussettes: 0xf4f4f2, crampons: 0x161618, liseré: 0x111111 },
  marbre: { maillot: 0xe9e6df, short: 0xe9e6df, chaussettes: 0xe9e6df, crampons: 0xe9e6df, liseré: 0xe9e6df, peau: 0xe9e6df },
  obsidienne: { maillot: 0x1a1a1c, short: 0x1a1a1c, chaussettes: 0x1a1a1c, crampons: 0x1a1a1c, liseré: 0x1a1a1c, peau: 0x1a1a1c },
};

const ZONE = {
  hips: 'short', leftupleg: 'short', rightupleg: 'short',
  leftleg: 'chaussettes', rightleg: 'chaussettes',
  leftfoot: 'crampons', rightfoot: 'crampons', lefttoebase: 'crampons', righttoebase: 'crampons', lefttoeend: 'crampons', righttoeend: 'crampons',
  spine: 'maillot', spine1: 'maillot', spine2: 'maillot', leftshoulder: 'maillot', rightshoulder: 'maillot',
  leftarm: 'maillot', rightarm: 'maillot',
  neck: 'peau', head: 'peau', headtopend: 'peau', leftforearm: 'peau', rightforearm: 'peau',
};
const zoneDe = (k) => ZONE[k] ?? (/hand|thumb|index|middle|ring|pinky/.test(k) ? 'peau' : 'maillot');

/**
 * (22/12) Les doigts du footballeur : son maillage les tient en bloc (trois doigts sur une seule phalange, l'auriculaire
 * sur la paume), sa main ne peut pas se fermer. Chaque sommet de la main rejoint, d'après sa place à la pose de liaison, la
 * paume ou la phalange la plus proche, avec un fondu aux articulations ; la part du poignet est gardée. Une seule fois :
 * la géométrie est commune à tous les joueurs.
 */
function detacherDoigts(mesh) {
  const poids = mesh.geometry.attributes.skinWeight, quels = mesh.geometry.attributes.skinIndex, pos = mesh.geometry.attributes.position;
  if (!poids || !quels || !pos) return;
  const cles = mesh.skeleton.bones.map((b) => boneKey(b.name)), m = new THREE.Matrix4(), v = new THREE.Vector3(), ab = new THREE.Vector3(), ap = new THREE.Vector3();
  const place = (i) => new THREE.Vector3().setFromMatrixPosition(m.copy(mesh.skeleton.boneInverses[i]).invert());
  // les chaînes : la paume puis les trois phalanges { cote, os: [4 indices], pts: [4 points, de la base au bout] }
  const chaines = [];
  for (const cote of ['left', 'right']) for (const doigt of Object.keys(DOIGTS)) {
    const os = [`${cote}hand`, ...[1, 2, 3].map((k) => `${cote}hand${doigt}${k}`)].map((c) => cles.indexOf(c)), bout = cles.indexOf(`${cote}hand${doigt}4`);
    if (os.some((i) => i < 0)) continue;
    const pts = os.slice(1).map(place);
    pts.push(bout >= 0 ? place(bout) : pts[2].clone().multiplyScalar(2).sub(pts[1]));
    chaines.push({ cote, os, pts });
  }
  if (!chaines.length) return;
  const FONDU = 0.3; // part de phalange, de chaque côté d'une articulation
  for (let i = 0; i < pos.count; i++) {
    let part = 0, cote = null, autre = -1, wAutre = 0;
    for (let k = 0; k < 4; k++) {
      const w = poids.getComponent(i, k), t = w > 0 ? /^(left|right)hand/.exec(cles[quels.getComponent(i, k)]) : null;
      if (t) { part += w; cote = t[1]; } else if (w > wAutre) { wAutre = w; autre = quels.getComponent(i, k); }
    }
    if (part < 0.5) continue;
    v.fromBufferAttribute(pos, i);
    let C = null, seg = 0, u = 0, dMin = Infinity;
    for (const c of chaines) if (c.cote === cote) for (let k = 0; k < 3; k++) {
      ab.copy(c.pts[k + 1]).sub(c.pts[k]); ap.copy(v).sub(c.pts[k]);
      const t = ap.dot(ab) / ab.lengthSq(), d = ap.addScaledVector(ab, -THREE.MathUtils.clamp(t, 0, 1)).lengthSq();
      if (d < dMin) { dMin = d; C = c; seg = k; u = t; }
    }
    if (!C) continue;
    // (os[seg + 1] : la phalange ; os[seg] : la précédente, la paume pour la première)
    let a = C.os[seg + 1], b = a, wb = 0;
    if (u < FONDU) { b = C.os[seg]; wb = THREE.MathUtils.clamp(0.5 * (1 - u / FONDU), 0, 1); } else if (u > 1 - FONDU && seg < 2) { b = C.os[seg + 2]; wb = 0.5 * Math.min(1, (u - 1 + FONDU) / FONDU); }
    const tot = part + wAutre;
    quels.setXYZW(i, a, b, autre >= 0 ? autre : 0, 0);
    poids.setXYZW(i, (part * (1 - wb)) / tot, (part * wb) / tot, wAutre / tot, 0);
  }
  quels.needsUpdate = poids.needsUpdate = true;
}

/**
 * (22/12) Un seul squelette pour les sept pièces du footballeur : chacune avait le sien (sept textures d'os par joueur,
 * envoyées à chaque image). Les poids de chaque pièce renvoient désormais à la même liste d'os.
 */
function unirSquelette(scene) {
  const pieces = []; scene.traverse((o) => { if (o.isSkinnedMesh) pieces.push(o); });
  const os = [], inverses = [];
  for (const o of pieces) {
    const place = o.skeleton.bones.map((b, k) => { let i = os.indexOf(b); if (i < 0) { i = os.length; os.push(b); inverses.push(o.skeleton.boneInverses[k].clone()); } return i; });
    const I = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, t = new Uint8Array(I.count * 4);
    for (let i = 0; i < I.count; i++) for (let k = 0; k < 4; k++) t[i * 4 + k] = W.getComponent(i, k) > 0 ? place[I.getComponent(i, k)] : 0;
    o.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(t, 4));
  }
  const commun = new THREE.Skeleton(os, inverses);
  for (const o of pieces) o.bind(commun, o.bindMatrix);
}
/** Les creux du corps au repos (tools/bola27/occlusion.mjs) : par pièce, un octet par sommet, 0 à découvert, 255 au fond d'un pli. Sans le fichier, rien n'est creusé. */
const chargerCreux = () => fetch('/jeu/chars/footballeur-creux.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
function poserCreux(scene, creux) {
  if (!creux) return;
  scene.traverse((o) => {
    const t = o.isSkinnedMesh && creux[o.name]; if (!t) return;
    const b = atob(t), n = o.geometry.attributes.position.count; if (b.length !== n) return;
    const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i);
    o.geometry.setAttribute('aOcc', new THREE.BufferAttribute(a, 1, true));
  });
}
/** Le corps sans sa tête (repliée sous la vraie) : 11 000 triangles de moins à chaque image ; sansCou : sans son cou non plus, quand la tête apporte le sien. Une géométrie pour tous. */
const sansTete = [null, null];
function corpsSansTete(o, sansCou = false) {
  const c = sansTete[+sansCou]; if (c?.de === o.geometry) return c.geo;
  const g = o.geometry.clone(), I = g.attributes.skinIndex, W = g.attributes.skinWeight, cles = o.skeleton.bones.map((b) => boneKey(b.name)), cache = new Uint8Array(I.count), garde = [];
  for (let i = 0; i < I.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if ((sansCou ? /^(head|neck|spine)/ : /^head/).test(cles[I.getComponent(i, k)])) w += W.getComponent(i, k); cache[i] = w > (sansCou ? 0.5 : 0.96) ? 1 : 0; }
  const x = g.index; for (let t = 0; t < x.count; t += 3) { const a = x.getX(t), b = x.getX(t + 1), c = x.getX(t + 2); if (!(cache[a] && cache[b] && cache[c])) garde.push(a, b, c); }
  // (les sommets qui restent seulement : la carte graphique ne pose pas les autres)
  const neuf = new Int32Array(I.count).fill(-1); let n = 0; for (const v of garde) if (neuf[v] < 0) neuf[v] = n++;
  for (const [nom, a] of Object.entries(g.attributes)) {
    const T = a.isInterleavedBufferAttribute ? a.data.array.constructor : a.array.constructor, t = new T(n * a.itemSize), b = new THREE.BufferAttribute(t, a.itemSize, a.normalized);
    for (let i = 0; i < I.count; i++) if (neuf[i] >= 0) for (let k = 0; k < a.itemSize; k++) b.setComponent(neuf[i], k, a.getComponent(i, k));
    g.setAttribute(nom, b);
  }
  g.setIndex(garde.map((v) => neuf[v])); g.boundingBox = g.boundingSphere = null;
  sansTete[+sansCou] = { de: o.geometry, geo: g }; return g;
}

// (22/12) les mains : les clips n'animent pas les doigts, qui restaient raides, la main à plat, dans tout le jeu. Ils
// prennent une fois pour toutes la main détendue de celui qui court, à demi fermée (degrés de flexion des trois phalanges)
const DOIGTS = { index: [30, 44, 22], middle: [34, 48, 24], ring: [38, 50, 25], pinky: [42, 52, 26], thumb: [12, 18, 24] };
/** Plie les doigts du squelette, à la part donnée (1 : la main détendue ; moins : plus ouverte, le gardien). */
function plierDoigts(rig, part = 1) {
  const d = new THREE.Vector3(), axe = new THREE.Vector3(), q = new THREE.Quaternion();
  // à la pose de liaison, bras écartés, la paume regarde le sol et le pouce l'avant : les doigts plient vers le bas, le
  // pouce vers l'auriculaire
  const paume = new THREE.Vector3(0, -1, 0), travers = new THREE.Vector3(0, 0, -1);
  for (const cote of ['left', 'right']) for (const [doigt, angles] of Object.entries(DOIGTS)) for (let k = 1; k <= 3; k++) {
    const os = rig.bones.get(`${cote}hand${doigt}${k}`), suite = rig.bones.get(`${cote}hand${doigt}${k + 1}`), avant = rig.bones.get(`${cote}hand${doigt}${k - 1}`);
    if (!os || (!suite && !avant)) continue;
    if (suite) d.copy(suite.wp).sub(os.wp); else d.copy(os.wp).sub(avant.wp);
    d.normalize();
    // les doigts, écartés à la pose de liaison, se rapprochent du majeur
    const m1 = rig.bones.get(`${cote}handmiddle1`), m2 = rig.bones.get(`${cote}handmiddle2`);
    if (k === 1 && m1 && m2 && doigt !== 'thumb' && doigt !== 'middle') {
      axe.copy(m2.wp).sub(m1.wp).normalize();
      const e = Math.acos(THREE.MathUtils.clamp(axe.dot(d), -1, 1)) * 0.8;
      axe.crossVectors(d, axe);
      if (axe.lengthSq() > 1e-12) os.obj.quaternion.multiply(q.setFromAxisAngle(axe.normalize().applyQuaternion(q.copy(os.wq).invert()), e));
    }
    axe.crossVectors(d, doigt === 'thumb' ? travers : paume);
    if (axe.lengthSq() < 1e-12) continue;
    axe.normalize().applyQuaternion(q.copy(os.wq).invert());
    os.obj.quaternion.multiply(q.setFromAxisAngle(axe, angles[k - 1] * part * THREE.MathUtils.DEG2RAD));
  }
}

/**
 * Prépare la tenue d'un corps : pour chaque sommet, la part de chaque morceau du corps (torse, bassin, mollet, pied,
 * peau) et quelques poids de détail (cou, avant-bras, mollet, cuisse), lus dans les poids de peau. Le shader
 * (materiauTenue) choisit la couleur au pixel : les bords du col, des manches, du short et des chaussettes suivent
 * des lignes de niveau lisses au lieu des dents de scie des triangles.
 */
function peindre(mesh) {
  const geo = mesh.geometry = mesh.geometry.clone();
  const idx = geo.attributes.skinIndex, w = geo.attributes.skinWeight, n = idx.count;
  const bones = mesh.skeleton.bones.map((b) => boneKey(b.name));
  const parts = new Float32Array(n * 4), detail = new Float32Array(n * 4), cuisse = new Float32Array(n);
  // le tissu : maillot et short un peu décollés du corps (gonflés le long de la normale), pas une combinaison
  geo.computeBoundingBox();
  const h = geo.boundingBox.max.y - geo.boundingBox.min.y || 1;
  const GONFLE = { maillot: 0.011, short: 0.016, chaussettes: 0.004, crampons: 0.003, peau: 0 };
  const PART = { maillot: 0, short: 1, chaussettes: 2, crampons: 3, peau: 4 };
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const zones = new Array(n);
  const somme = new Float32Array(5);
  for (let i = 0; i < n; i++) {
    somme.fill(0);
    let cou = 0, avantBras = 0, mollet = 0, cuisseP = 0;
    for (let j = 0; j < 4; j++) {
      const k = bones[idx.getComponent(i, j)], p = w.getComponent(i, j);
      if (!p) continue;
      somme[PART[zoneDe(k)]] += p;
      if (/forearm/.test(k)) avantBras += p;
      if (k === 'neck' || k === 'head') cou += p;
      if (k === 'leftleg' || k === 'rightleg') mollet += p;
      if (k === 'leftupleg' || k === 'rightupleg') cuisseP += p;
    }
    parts.set([somme[0], somme[1], somme[2], somme[3]], i * 4);
    detail.set([somme[4], cou, avantBras, mollet], i * 4);
    cuisse[i] = cuisseP;
    let best = 0;
    for (let z = 1; z < 5; z++) if (somme[z] > somme[best]) best = z;
    const z = ['maillot', 'short', 'chaussettes', 'crampons', 'peau'][best];
    zones[i] = z;
    if (nor && GONFLE[z]) {
      const g = GONFLE[z] * h;
      pos.setXYZ(i, pos.getX(i) + nor.getX(i) * g, pos.getY(i) + nor.getY(i) * g, pos.getZ(i) + nor.getZ(i) * g);
    }
  }
  geo.setAttribute('aParts', new THREE.BufferAttribute(parts, 4));
  geo.setAttribute('aDetail', new THREE.BufferAttribute(detail, 4));
  geo.setAttribute('aCuisse', new THREE.BufferAttribute(cuisse, 1));
  lisser(geo, zones, new Set(['maillot', 'short', 'crampons', 'chaussettes']), 4);
}

/** Le tissu de la tenue : un MeshStandardMaterial dont la couleur est choisie au pixel (voir peindre). */
function materiauTenue(couleurs, statue) {
  const lin = (c) => new THREE.Color(c).convertSRGBToLinear();
  const u = {
    cMaillot: { value: lin(couleurs.maillot) }, cShort: { value: lin(couleurs.short) },
    cChaussettes: { value: lin(couleurs.chaussettes) }, cCrampons: { value: lin(couleurs.crampons) },
    cPeau: { value: lin(couleurs.peau) }, cLisere: { value: lin(couleurs.liseré) },
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: statue ? 0.38 : 0.8, metalness: 0.02 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aParts; attribute vec4 aDetail; attribute float aCuisse;\nvarying vec4 vParts; varying vec4 vDetail; varying float vCuisse;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvParts = aParts; vDetail = aDetail; vCuisse = aCuisse;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 cMaillot, cShort, cChaussettes, cCrampons, cPeau, cLisere;
        varying vec4 vParts; varying vec4 vDetail; varying float vCuisse;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float t = vParts.x, p = vParts.y, l = vParts.z, f = vParts.w, s = vDetail.x;
          vec3 c = cMaillot; float m = t;
          if (p > m) { m = p; c = cShort; }
          if (l > m) { m = l; c = cChaussettes; }
          if (f > m) { m = f; c = cCrampons; }
          if (s > m) { m = s; c = cPeau; }
          bool torse = t >= m - 1e-4;
          // col et manches : le liseré
          if (torse && (vDetail.y > 0.26 || vDetail.z > 0.14)) c = cLisere;
          if (torse && (vDetail.y > 0.62 || vDetail.z > 0.3)) c = cPeau;
          // le genou nu entre le short et les chaussettes
          if (p >= m - 1e-4 && vDetail.w > 0.05) c = cPeau;
          if (l >= m - 1e-4 && vCuisse > 0.2) c = cPeau;
          diffuseColor.rgb = c;
        }`);
  };
  mat.customProgramCacheKey = () => 'bola-tenue-v1';
  mat.userData.uniforms = u;
  return mat;
}

/** Lissage laplacien des sommets habillés : les muscles et les orteils du corps nu disparaissent sous le tissu. */
function lisser(geo, zones, garder, iterations) {
  const pos = geo.attributes.position, n = pos.count;
  // sommets soudés par position (le maillage est découpé aux coutures d'UV)
  const cle = (i) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const groupe = new Int32Array(n), reps = new Map();
  for (let i = 0; i < n; i++) { const k = cle(i); if (!reps.has(k)) reps.set(k, reps.size); groupe[i] = reps.get(k); }
  const m = reps.size, voisins = Array.from({ length: m }, () => new Set());
  const index = geo.index ? geo.index.array : Array.from({ length: n }, (_, i) => i);
  for (let t = 0; t < index.length; t += 3) {
    const a = groupe[index[t]], b = groupe[index[t + 1]], c = groupe[index[t + 2]];
    voisins[a].add(b).add(c); voisins[b].add(a).add(c); voisins[c].add(a).add(b);
  }
  const P = new Float32Array(m * 3), mobile = new Uint8Array(m);
  for (let i = 0; i < n; i++) {
    const g = groupe[i];
    P[g * 3] = pos.getX(i); P[g * 3 + 1] = pos.getY(i); P[g * 3 + 2] = pos.getZ(i);
    if (garder.has(zones[i])) mobile[g] = 1;
  }
  const Q = new Float32Array(m * 3);
  for (let it = 0; it < iterations; it++) {
    Q.set(P);
    for (let g = 0; g < m; g++) {
      if (!mobile[g] || !voisins[g].size) continue;
      let x = 0, y = 0, z = 0;
      for (const v of voisins[g]) { x += P[v * 3]; y += P[v * 3 + 1]; z += P[v * 3 + 2]; }
      const k = voisins[g].size;
      Q[g * 3] = P[g * 3] * 0.4 + (x / k) * 0.6; Q[g * 3 + 1] = P[g * 3 + 1] * 0.4 + (y / k) * 0.6; Q[g * 3 + 2] = P[g * 3 + 2] * 0.4 + (z / k) * 0.6;
    }
    P.set(Q);
  }
  for (let i = 0; i < n; i++) { const g = groupe[i]; pos.setXYZ(i, P[g * 3], P[g * 3 + 1], P[g * 3 + 2]); }
  geo.computeVertexNormals();
}

/**
 * Crée un joueur.
 * tenue : 'noirs' | 'blancs' | 'marbre' | 'obsidienne' ; tete : un THREE.Object3D (creerTete) ; peau : THREE.Color.
 * packs : paquets d'animations ('player', 'keeper', 'celeb').
 */
const geometriesPeintes = new WeakMap();

// Le footballeur de Sabri (Mixamo « Ch38 », 03/11, public/jeu/chars/footballeur.pak) : un maillage par pièce
// (Ch38_Shirt, Ch38_Shorts, Ch38_Socks, Ch38_Shoes, Ch38_Body, Ch38_Hair, Ch38_Eyelashes). La tenue blanche de sa
// texture est teintée par équipe (multipliée : les plis, le tissu et l'écusson restent) ; corps, cheveux et
// crampons gardent leur texture. Un matériau par pièce et par tenue, partagé par toute l'équipe.
// (17/12) le maillot des Noirs et des Blancs n'est plus teinté : c'est le vrai maillot de la ligue (maillot.js) ; le
// short est noir dans les deux équipes, comme sur la planche « K-maillots » et les photos du maillot porté
export const TEINTE = {
  noirs: { maillot: 0x1e1e21, short: 0x1e1e21, chaussettes: 0x1e1e21 },
  blancs: { maillot: 0xffffff, short: 0x1e1e21, chaussettes: 0xffffff },
  marbre: { maillot: 0xffffff, short: 0xffffff, chaussettes: 0xffffff },
  obsidienne: { maillot: 0x1e1e21, short: 0x1e1e21, chaussettes: 0x1e1e21 },
};
const materiauxEquipe = new Map();
// (14/12, têtes « pâte à modeler ») la peau du corps prend la teinte de la tête : la texture du footballeur (peau claire,
// PEAU_BASE mesurée sur ses bras) est multipliée par teinte / PEAU_BASE ; une matière par teinte, partagée
const PEAU_BASE = new THREE.Color('#a08275');
function habiller(o, tenue, peau = null) {
  o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
  const nom = o.name.toLowerCase();
  const piece = /shirt/.test(nom) ? 'maillot' : /short/.test(nom) ? 'short' : /sock/.test(nom) ? 'chaussettes' : null;
  const genre = piece ? 'tissu' : /hair|eyelash/.test(nom) ? 'cheveux' : /shoe/.test(nom) ? 'crampons' : 'peau';
  // (les crampons partagent l'atlas du corps : une matière à eux quand même, d'où le genre dans la clé)
  const teinte = peau && genre === 'peau' ? peau.getHexString() : '';
  const cle = `${tenue}:${o.material.name}:${piece ?? 'peau'}:${genre}:${teinte}`;
  if (!materiauxEquipe.has(cle)) {
    const m = o.material.clone();
    if (piece) m.color.set((TEINTE[tenue] ?? TEINTE.noirs)[piece]);
    if (teinte) m.color.setRGB(Math.min(2.2, peau.r / PEAU_BASE.r), Math.min(2.2, peau.g / PEAU_BASE.g), Math.min(2.2, peau.b / PEAU_BASE.b));
    if (m.transparent) { m.alphaTest = 0.4; m.transparent = false; m.depthWrite = true; } // cheveux : pas de tri par image
    // (bola-app#26, lot 4) la matière de chaque pièce : tissu, peau, cheveux, crampons (rendu/materiaux.js)
    matiere(m, genre);
    materiauxEquipe.set(cle, m);
  }
  o.material = materiauxEquipe.get(cle);
}

/** Le nouveau modèle (23/12) : chaque pièce resculptée au gabarit G ; le bras sort de la manche ; la tête et les cheveux du joueur sont cousus au même squelette. */
const placer = (g, source) => { g.setAttribute('aPose', source.attributes.position); return g; };
/** Ajoute du code à une matière, après ce qu'elle a déjà. */
function greffer(m, cle0, sommet, fragments) {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (s, r) => { avant?.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${sommet[0]}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${sommet[1]}`); for (const [a, b] of fragments) s.fragmentShader = s.fragmentShader.replace(`#include <${a}>`, b.replace('@', `#include <${a}>`)); };
  m.customProgramCacheKey = () => `${cle}|${cle0}`; m.needsUpdate = true; return m;
}
const RELIEF_GLSL = 'vec3 bosse( vec3 N, float h, float f ) { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), a = cross( sy, N ), b = cross( N, sx ); float d = dot( sx, a ) * f; return normalize( abs( d ) * N - sign( d ) * ( dFdx( h ) * a + dFdy( h ) * b ) ); }';
/** La peau nue des bras et des jambes : plus rose aux coudes, aux genoux et aux doigts, plus sombre sous la manche et le short ; le relief d'origine ne sert qu'à la main. */
function chairFine(m, main = null) {
  const avant = m.onBeforeCompile; if (main) m.onBeforeCompile = function (s, r) { avant?.call(this, s, r); s.uniforms.uMain = { value: main }; };
  return greffer(m, `bola-chair-v2${main ? 'm' : ''}`, ['attribute vec3 aPose; varying vec3 vChair; varying vec2 vMain;', 'vChair = aPose; vMain = uv;'], [
    ['common', `@\nvarying vec3 vChair; varying vec2 vMain; ${main ? 'uniform sampler2D uMain;' : ''} ${RELIEF_GLSL}`],
    ['color_fragment', `@
    { float x = abs( vChair.x ), y = vChair.y, bras = step( 1.0, y ); vec3 q = vChair * 38.0; float n = sin( q.x + 1.7 * sin( q.y * 0.7 ) ) * sin( q.y * 1.3 + q.z ) * 0.5;
      float r = bras * ( 0.55 * exp( - pow( ( x - 0.47 ) / 0.022, 2.0 ) ) * smoothstep( -0.03, -0.06, vChair.z ) + 0.4 * smoothstep( 0.76, 0.84, x ) ) + ( 1.0 - bras ) * 0.5 * exp( - pow( ( y - 0.52 ) / 0.04, 2.0 ) ) * smoothstep( 0.0, 0.05, vChair.z );
      diffuseColor.rgb *= 1.0 - ( r + 0.12 * n + 0.1 ) * vec3( 0.03, 0.2, 0.24 );
      float o = bras > 0.5 ? smoothstep( 0.4, 0.35, x ) : smoothstep( 0.6, 0.67, y ); diffuseColor.rgb *= 1.0 - o * vec3( 0.35, 0.52, 0.58 ); ${main ? `if ( x > 0.7 ) { vec3 t = texture2D( uMain, vMain ).rgb / vec3( ${PEAU_BASE.r.toFixed(4)}, ${PEAU_BASE.g.toFixed(4)}, ${PEAU_BASE.b.toFixed(4)} ); diffuseColor.rgb *= mix( vec3( 1.0 ), clamp( t, 0.45, 1.45 ), 0.85 * smoothstep( 0.7, 0.74, x ) ); }` : ''} }`],
    ['normal_fragment_maps', 'if ( abs( vChair.x ) > 0.7 ) {\n@\n}'],
  ]);
}
/** Les cheveux : des brins fins peignés dans chaque mèche (aBrin : en travers, le long, sa graine), leur creux plus sombre et leur dos satiné. */
function brins(m) {
  m.roughness = 0.62;
  return greffer(m, 'bola-brins-v1', ['attribute vec3 aBrin; varying vec3 vBrin;', 'vBrin = aBrin;'], [
    ['common', `@\nvarying vec3 vBrin; float hBrin = 0.0; ${RELIEF_GLSL}
    float brinH( float n ) { return fract( sin( n * 91.7 ) * 4375.5 ); } float brinN( float x ) { float i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( brinH( i ), brinH( i + 1.0 ), f ); }`],
    ['color_fragment', `@
    { float u = vBrin.x + 0.16 * sin( vBrin.y * 3.0 + vBrin.z * 9.0 ), w = clamp( fwidth( vBrin.x ) * 8.0, 0.0, 1.0 ), s = mix( 0.65 * brinN( u * 5.0 + vBrin.z * 57.0 ) + 0.35 * brinN( u * 12.0 + vBrin.z * 31.0 ), 0.5, w ); hBrin = s; diffuseColor.rgb = diffuseColor.rgb * ( 0.6 + 1.0 * s ) + vec3( 0.03, 0.019, 0.012 ) * s * ( 0.5 + vBrin.y ); }`],
    ['roughnessmap_fragment', '@\n roughnessFactor = mix( 0.8, 0.52, hBrin );'],
    ['normal_fragment_maps', '@\n normal = bosse( normal, hBrin * 0.0006, faceDirection );'],
  ]);
}
/** Sur la tête peinte, ce qui est sombre (barbe, sourcils, cheveux ras) est du poil : mat, sans le reflet de la peau. */
function poilMat(m) {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (s, r) => { avant?.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = mix( 1.0, roughnessFactor, smoothstep( 0.012, 0.09, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) );'); };
  m.customProgramCacheKey = () => `${cle}|bola-poil-v1`; m.needsUpdate = true; return m;
}
function habillerNeuf(corps, neuf, G, peau, squelette) {
  const pieces = [], vets = { sources: {} }; corps.traverse((o) => { if (o.isSkinnedMesh && o.visible) pieces.push(o); });
  const ajouter = (geo, mat, modele, nom) => { const m = new THREE.SkinnedMesh(geo, mat); m.name = nom; m.castShadow = true; m.frustumCulled = false; modele.parent.add(m); m.position.copy(modele.position); m.quaternion.copy(modele.quaternion); m.scale.copy(modele.scale); m.bind(squelette, modele.bindMatrix); return m; };
  for (const o of pieces) {
    const n = o.name.toLowerCase(), source = o.geometry;
    if (/shirt/.test(n)) {
      const { vetement, lisse, bras } = decoupeMaillot(source), chair = matiere(new THREE.MeshStandardMaterial({ color: peau }), 'peau');
      o.geometry = poidsTissu(sculpter(lisse, 'maillot', G), vetement, 'maillot'); o.material.side = THREE.DoubleSide; vets.maillot = o; vets.sources.maillot = lisse; ajouter(placer(rentrer(sculpter(bras, 'bras', G), bras), bras), chairFine(chair), o, 'neuf_bras');
    } else if (/body/.test(n)) {
      const fin = corpsFin(source), D = decouper(fin), t = geometrieTete(fin, neuf.mesures, G), map = neuf.image; map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
      const reste = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(fin.attributes)) reste.setAttribute(k, a); reste.setIndex(D.corps);
      ajouter(t.tete, poilMat(matiere(new THREE.MeshStandardMaterial({ map }), 'peau')), o, 'neuf_tete');
      if (t.cheveux) ajouter(t.cheveux, brins(matiere(new THREE.MeshStandardMaterial({ map, vertexColors: true }), 'cheveux')), o, 'neuf_cheveux');
      const nu = matiere(o.material.clone(), 'peau'); const main = nu.map; nu.map = nu.aoMap = nu.roughnessMap = null; chairFine(nu, main); nu.color.copy(peau); o.material = nu; o.geometry = placer(sculpter(reste, (x, y) => (y > 1 ? 'bras' : 'jambe'), G), reste);
    } else if (/short/.test(n)) { o.geometry = poidsTissu(sculpter(shortLisse(source), 'short', G), source, 'short'); vets.short = o; vets.sources.short = shortLisse(source); }
    else o.geometry = sculpter(source, /sock/.test(n) ? 'jambe' : 'pied', G);
  }
  return vets;
}
/** Au poignet, l'avant-bras rentre d'un rien dans la main. */
function rentrer(g, source) { const p = g.attributes.position, s = source.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.09 * Math.min(1, Math.max(0, (Math.abs(s.getX(i)) - 0.655) / 0.02)); if (k) p.setXYZ(i, p.getX(i), p.getY(i) + (1.423 - p.getY(i)) * k, p.getZ(i) + (-0.036 - p.getZ(i)) * k); } return g; }
/** L'avant-bras passe de quelques millimètres sous la main : aucun jour au poignet. */
function rallonger(g) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), a = Math.abs(x); if (a > 0.655) p.setX(i, x + Math.sign(x) * 0.012 * Math.min(1, (a - 0.655) / 0.02)); } return g; }
const fins = new WeakMap(), corpsFin = (geo) => { if (!fins.has(geo)) fins.set(geo, affiner(geo)); return fins.get(geo); };
const decoupes = new WeakMap(), shorts = new WeakMap();
const shortLisse = (geo) => { if (!shorts.has(geo)) shorts.set(geo, defroisser(geo, 16, 0.63)); return shorts.get(geo); };
/** Le maillot du modèle coupé en deux : le vêtement à manches courtes, et le bras nu, qui commence sous la manche. */
function decoupeMaillot(geo) {
  if (!decoupes.has(geo)) { const vetement = couper(geo, (x) => 0.37 - Math.abs(x)); decoupes.set(geo, { vetement: affiner(vetement), lisse: affiner(defroisser(vetement, 60, 0.95)), bras: rallonger(affiner(couper(geo, (x) => Math.abs(x) - 0.3))) }); }
  return decoupes.get(geo);
}

/**
 * apparence (tete-pate.js, footballeur seulement) : la tête du modèle est repliée et remplacée par une tête « pâte à
 * modeler », la peau du corps prend sa teinte, le corps sa taille et sa carrure ; teteFine : false sur téléphone.
 */
export async function creerPersonnage({ modele = 'homme', tenue = 'noirs', tete = null, peau = null, packs = ['player'], echelleTete = 1.55, apparence = null, teteFine = true, numero = null, nom = null, nouveau = false }) {
  const gltf = await chargerCorps(modele);
  const corps = cloneSkinned(gltf.scene);
  const t = TENUES[tenue] ?? TENUES.noirs;
  const statue = tenue === 'marbre' || tenue === 'obsidienne';
  const couleurs = {
    maillot: t.maillot, short: t.short, chaussettes: t.chaussettes, crampons: t.crampons, liseré: t.liseré,
    peau: t.peau ?? (peau ? `#${peau.getHexString()}` : 0xb98a6a),
  };
  const footballeur = modele === 'footballeur';
  const morph = footballeur && apparence ? corpsDe(apparence) : null;
  // (22/12) tête « maison » : le corps prend exactement la peau de la tête
  // (0,84 : la texture du corps est plus claire que celle de la tête sous les mêmes projecteurs)
  if (morph) morph.peau = teinteTete3d(apparence.tete3d)?.clone().multiplyScalar(0.84) ?? morph.peau.clone().multiplyScalar(0.82); // (0,82 : comme la tête du kit, tete-kit.js)
  // (23/12) le nouveau modèle : le corps resculpté au gabarit du joueur (silhouette.js), sa tête à lui, d'une pièce avec le
  // corps (tete-joueur.js)
  // (nouveau, 23/12, le match : « publie […] les nouveaux joueurs ») le corps et la tenue sculptés de zéro, pour tous ; la tête
  // sculptée pour ceux qui l'ont, les autres gardent la leur sur le cou neuf. Une joueuse, une tenue hors de la ligue, ou une
  // sculpture qui ne se charge pas : le modèle d'avant
  const sculpte = footballeur && nouveau && morph && !morph.elle && KITS[tenue] && !apparence.visage ? await chargerSculpte().then(() => true, () => false) : false;
  const teteS = sculpte ? TETES_SCULPTEES[apparence.tete3d] ?? null : null;
  const neuf = footballeur ? apparence?.visage ?? (teteS && { gabarit: {}, peau: teteS.peau, sculpte: { ...teteS, jeu: true } }) : null, G = neuf ? { ...GABARIT, ...neuf.gabarit } : null;
  if (neuf) { morph.taille = G.taille; morph.peau = new THREE.Color(neuf.peau); }
  const maillots = [];
  let squelette = null; // (22/12) un seul par footballeur : la copie en a refait un par pièce
  corps.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (footballeur) {
      if (!squelette) squelette = preparerOs(o.skeleton); else o.bind(squelette, o.bindMatrix);
      if (morph) { if (/body/i.test(o.name)) { if (!neuf) o.geometry = corpsSansTete(o); } else if (/hair|eyelash/i.test(o.name)) o.visible = false; }
      habiller(o, tenue, morph?.peau ?? null);
      if (/shirt/i.test(o.name)) maillots.push(o);
      return;
    }
    o.castShadow = true;
    o.receiveShadow = false;
    o.frustumCulled = false;
    // la géométrie habillée ne dépend que du corps : peinte une fois, partagée par tous les joueurs (dix sur le terrain)
    const source = o.geometry;
    if (geometriesPeintes.has(source)) o.geometry = geometriesPeintes.get(source);
    else { peindre(o); geometriesPeintes.set(source, o.geometry); }
    o.material = materiauTenue(couleurs, statue);
  });

  // (17/12) le vrai maillot de la ligue (maillot.js) : col en V, bandes aux manches, SFL et BOLA, numéro au dos ; la
  // peau du joueur dans le V et sur les avant-bras (manches courtes). Sans lui (tenue d'arbitre ou de spectateur, ou
  // logos introuvables), la tenue teintée reste.
  const tissuNu = maillots[0]?.material ?? null; // la matière du tissu, avant le maillot peint
  if (!sculpte) for (const o of maillots) {
    const peauJ = morph?.peau ?? new THREE.Color(PEAU_BASE);
    const m = await maillotPour(o, o.material, { tenue, peau: peauJ, numero, nom }).catch(() => null);
    if (m) o.material = m;
  }
  const vets = neuf && !neuf.sculpte ? habillerNeuf(corps, neuf, G, morph.peau, squelette) : null; // ses vêtements, pour le tissu qui bouge

  if (vets && KITS[tenue]) await coudreTenue({ ...vets, base: { maillot: tissuNu, short: vets.short.material } }, vets.sources, { kit: tenue, peau: morph.peau, numero: await plaqueDos(numero, nom) }).catch((e) => console.warn('couture', e));

  // (23/12) le joueur sculpté de zéro (joueur-sculpte.js) : du modèle, il garde le squelette et les crampons
  if (neuf?.sculpte) await sculpterJoueur(corps, squelette, { ...neuf.sculpte, peau: neuf.peau, kit: tenue, numero: await plaqueDos(numero, nom) });
  const pieces = sculpte && !teteS ? await sculpterJoueur(corps, squelette, { jeu: true, tete: false, peau: morph.peau, kit: tenue, numero: await plaqueDos(numero, nom) }) : null;

  const racine = new THREE.Group(); // déplacée et tournée par le jeu, à l'échelle du mètre
  racine.add(corps);
  corps.updateMatrixWorld(true);
  let top = -Infinity, bottom = Infinity;
  const w = new THREE.Vector3();
  corps.traverse((o) => {
    if (!o.isBone) return;
    o.getWorldPosition(w);
    top = Math.max(top, w.y);
    if (/toe|foot/i.test(o.name)) bottom = Math.min(bottom, w.y);
  });
  const scale = (HAUTEUR * (morph?.taille ?? 1)) / (top - bottom);
  corps.scale.setScalar(scale);
  corps.position.y = -bottom * scale;

  const rig = makeRig(corps, true);
  const clips = {};
  for (const p of packs) Object.assign(clips, await clipsFor(rig, p));

  if (!statue) plierDoigts(rig, packs.includes('keeper') ? 0.5 : 1);
  const os = {};
  for (const [k, b] of rig.bones) os[k] = b.obj;

  // la grosse tête : sur le cou, à l'endroit de l'os de la tête, qui est replié
  const osTete = os.head, cou = os.neck;
  let pivot = null, contre = null; // contre : défait la carrure du buste avant que la tête ne tourne (sinon elle se cisaille)
  if (osTete && cou && tete && !footballeur) {
    pivot = new THREE.Group();
    pivot.position.copy(osTete.position);
    cou.add(pivot);
    // taille de la tête en mètres → repère local du cou (le corps est mis à l'échelle, l'armature Mixamo aussi)
    racine.updateMatrixWorld(true);
    const sw = cou.getWorldScale(new THREE.Vector3()).x || 1;
    const R = 0.12 * echelleTete; // rayon de l'œuf, en mètres
    tete.scale.setScalar(R / sw);
    tete.position.set(0, (R * 0.86) / sw, (R * 0.12) / sw);
    pivot.add(tete);
    osTete.scale.setScalar(0.0001);
  }

  // (14/12) la tête « pâte à modeler » du footballeur : posée à la base du crâne, la vraie tête (et ses cheveux) repliée
  if (osTete && cou && footballeur && apparence && !neuf) {
    // (15/12) la tête du kit Quaternius (tete-kit.js) ; s'il manque, la tête « pâte à modeler »
    await chargerKit();
    // (15/12) la tête 3D faite par Tripo (tete-tripo.js, posée par la page avant le match) passe avant
    tete = teteTripoPour(apparence.tete3d) ?? creerTeteKit(apparence) ?? creerTetePate(apparence, { fin: teteFine });
    pivot = new THREE.Group(); contre = new THREE.Group();
    contre.position.copy(osTete.position);
    contre.add(pivot); cou.add(contre);
    racine.updateMatrixWorld(true);
    const sw = cou.getWorldScale(new THREE.Vector3()).x || 1;
    tete.scale.setScalar((tete.userData.kit ? RAYON_TETE_KIT : RAYON_TETE_PATE) / sw);
    // l'os de la tête n'a pas les axes du monde : au repos (le corps debout, face à +z), la tête est remise droite
    pivot.quaternion.copy(osTete.quaternion);
    pivot.add(tete);
    racine.updateMatrixWorld(true);
    tete.quaternion.copy(pivot.getWorldQuaternion(new THREE.Quaternion()).invert());
    // (22/12) la tête est portée en avant du cou, comme chez tout le monde : posée d'aplomb, elle reculait dans les épaules
    if (tete.userData.kit) {
      tete.position.set(0, 0.008 / sw, 0.011 / sw).applyQuaternion(tete.quaternion);
      for (const o of pieces ? [pieces.maillot, pieces.gorge] : maillots) o.geometry = colDuBuste(o, (b) => boneKey(b.name));
    }
    osTete.scale.setScalar(0.0001);
  }
  /** La tête affichée suit l'os de la tête (l'animateur l'appelle après avoir posé le corps ; les ralentis aussi). */
  const majTete = () => {
    if (!osTete || !pivot) return;
    pivot.quaternion.copy(osTete.quaternion);
    osTete.scale.setScalar(0.0001);
    pivot.userData.pli?.poser();
  };
  // la carrure : le buste plus large et plus épais (les bras suivent), les cuisses plus épaisses ; reposée à chaque image.
  // (14/12 nuit, Sabri : « des corps sportifs, un peu simplifiés et plus élancés », comme sur la jaquette Bola 27) la
  // silhouette de base s'affine : la taille et les cuisses plus minces, les épaules gardées par le haut du buste (un V)
  // (15/12, Sabri : « bien sportifs, un peu minces et musclés », comme sur la jaquette) la taille encore resserrée, les
  // épaules plus larges, les bras et les mollets plus pleins (mains et pieds gardés à leur taille), la tête moins grosse
  // (22/12) une joueuse (apparence.elle) : les épaules et les bras plus fins, la taille marquée, les hanches un peu plus larges
  const FIN = pieces ? { taille: 1, ventre: 1, epaules: 1, poitrine: 1, cuisse: 1, bras: 1, avantBras: 1, mollet: 1, hanches: 1 } // (le corps sculpté a déjà ses formes)
    : morph?.elle ? { taille: 0.8, ventre: 0.82, epaules: 1.06, poitrine: 1.16, cuisse: 0.95, bras: 0.98, avantBras: 0.92, mollet: 0.98, hanches: 1.1 }
    : { taille: 0.86, ventre: 0.8, epaules: 1.13, poitrine: 1.04, cuisse: 0.95, bras: 1.16, avantBras: 1.1, mollet: 1.07, hanches: 1 };
  if (neuf && !neuf.sculpte) carrer(os, G);
  const carrure = morph && !neuf ? () => {
    const lx = morph.largeur * FIN.taille, lz = morph.epaisseur * FIN.ventre, haut = os.spine2 ? 1 : 0;
    if (FIN.hanches !== 1) os.hips?.scale.set(FIN.hanches, 1, 1);
    os.spine?.scale.set(lx, 1, lz);
    if (haut) os.spine2.scale.set(FIN.epaules, 1, FIN.poitrine);
    const c = morph.epaisseur * FIN.cuisse;
    os.leftupleg?.scale.set(c, 1, c); os.rightupleg?.scale.set(c, 1, c);
    for (const cote of ['left', 'right']) {
      os[cote + 'arm']?.scale.set(FIN.bras, 1, FIN.bras);
      os[cote + 'forearm']?.scale.set(FIN.avantBras / FIN.bras, 1, FIN.avantBras / FIN.bras);
      os[cote + 'hand']?.scale.set(1 / FIN.avantBras, 1, 1 / FIN.avantBras);
      os[cote + 'leg']?.scale.set(FIN.mollet / c, 1, FIN.mollet / c);
      os[cote + 'foot']?.scale.set(1 / FIN.mollet, 1, 1 / FIN.mollet);
    }
    if (contre) contre.scale.set(1 / (lx * (haut ? FIN.epaules : 1)), 1, 1 / (lz * (haut ? FIN.poitrine : 1)));
  } : null;
  carrure?.();

  // (22/12) la tête vit : elle suit l'os de la tête, et son cou plie (cou.js, materiaux.js plierCou), posé dans le col de ce
  // corps-là ; des matières et une peau à lui, le pli est propre à chaque joueur (les têtes Tripo et maison partagent les leurs)
  if (contre && tete?.userData.kit) {
    racine.updateMatrixWorld(true);
    const col = pieces ? tourDuCou(pieces.gorge, { angles: ANGLES, axe: AXE }) : maillots.length ? bordCol(maillots[0]) : null, propres = [], M4 = () => new THREE.Matrix4(), UN = new THREE.Quaternion();
    const pli = { buste: { value: M4() }, nuque: { value: M4() }, peau: { value: morph?.peau ?? new THREE.Color(PEAU_BASE) }, nu: !!pieces };
    let plie = false;
    tete.traverse((o) => {
      if (!o.isMesh || !o.material?.isMeshStandardMaterial) return; const genre = o.userData.genre ?? 'peau';
      const g = genre === 'peau' && col ? faireCou(o.geometry, col, o.matrixWorld) : null;
      o.material = matiere(o.material.clone(), genre, { tete: true }); propres.push(o.material);
      if (g) { o.geometry = g; propres.push(g); plierCou(o.material, pli); plie = true; }
    });
    // du repère de la tête à celui de l'os du cou (A), puis du buste (D) ; au repos, puis à chaque image
    const Te = M4().compose(tete.position, tete.quaternion, tete.scale), A = M4(), D = M4(), r = M4(), A0 = M4(), D0 = M4();
    const lire = () => { A.compose(contre.position, UN, contre.scale).multiply(r.makeRotationFromQuaternion(pivot.quaternion)).multiply(Te); D.compose(cou.position, cou.quaternion, cou.scale).multiply(A); };
    lire(); A0.copy(A); D0.copy(D);
    pli.poser = () => { if (!plie) return; lire(); pli.nuque.value.copy(A.invert()).multiply(A0); pli.buste.value.copy(D.invert()).multiply(D0); };
    pli.liberer = () => { for (const m of propres) m.dispose(); };
    if (plie && !pieces) corps.traverse((o) => { if (o.isSkinnedMesh && /body/i.test(o.name)) o.geometry = corpsSansTete(o, true); });
    pivot.userData.pli = pli;
  }

  const mixer = new THREE.AnimationMixer(corps);
  const actions = {};
  for (const [name, clip] of Object.entries(clips)) {
    const a = mixer.clipAction(clip);
    if (!clip.userData.loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    actions[name] = a;
  }
  const metresParHanche = rig.hipH * scale;
  const vitesseClip = (n) => {
    const u = clips[n]?.userData;
    return u && u.dur ? (Math.hypot(u.move[0], u.move[1]) * metresParHanche) / u.dur : 0;
  };

  let courant = null, ponctuel = null, locoNom = null;
  function fondu(name, fade = 0.2, timeScale = 1, sync = false) {
    const next = actions[name];
    if (!next) return null;
    if (courant === next) {
      if (!next.isRunning()) next.reset().play();
      next.setEffectiveTimeScale(timeScale);
      return next;
    }
    next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).play();
    // d'un cycle de course à l'autre, on garde la phase du pas : le pied d'appui ne saute pas
    if (sync && courant && clips[name]?.userData.loop && courant.getClip().userData?.loop) {
      // la phase se compte depuis l'appui du pied gauche (plant), propre à chaque cycle
      const cc = courant.getClip(), dc = cc.duration, dn = next.getClip().duration;
      const pc = cc.userData?.plant ?? 0, pn = clips[name].userData.plant ?? 0;
      if (dc > 0) next.time = ((((courant.time % dc) / dc - pc + pn) % 1 + 1) % 1) * dn;
    }
    if (courant) next.crossFadeFrom(courant, fade, false);
    courant = next;
    return next;
  }

  const p = {
    racine, corps, rig, os, clips, actions, mixer, scale, tete, majTete, squelette, taille: morph?.taille ?? 1,
    get occupe() { return !!ponctuel; },
    get ponctuelNom() { return ponctuel?.name ?? null; },
    vitesseClip,
    /** locomotion : le cycle suit la vitesse (m/s), la cadence des pas aussi. */
    loco(vitesse, { force = null, fade = 0.25, balle = false } = {}) {
      if (ponctuel) return;
      // des seuils avec une marge (hystérésis) : à vitesse constante, la foulée ne bascule pas d'un cycle à l'autre
      const m = (seuil) => (seuil - 0.25);
      const rangs = ['idle', 'jog', 'run', 'sprint'], seuils = [0.45, 3.5, 5.7];
      let r = rangs.indexOf(locoNom); if (r < 0) r = vitesse > 0.45 ? 1 : 0;
      while (r < 3 && vitesse > seuils[r]) r++;
      while (r > 0 && vitesse < m(seuils[r - 1])) r--;
      let n = rangs[r];
      // balle au pied, la conduite (dribble) tant que son pas suit la vitesse ; au-delà, la course de sprint
      if (balle && actions.drib && r > 0 && vitesse < 4.4) n = 'drib';
      if (force) n = force;
      if (!actions[n]) n = Object.keys(actions).find((k) => /idle/.test(k)) ?? n;
      const cs = vitesseClip(n);
      const ts = /idle/.test(n) || !cs ? 1 : THREE.MathUtils.clamp(vitesse / cs, 0.6, 1.7);
      if (n !== locoNom) { fondu(n, /idle/.test(n) || /idle/.test(locoNom ?? 'idle') ? fade : 0.35, ts, true); locoNom = n; }
      else courant?.setEffectiveTimeScale(ts);
    },
    /** clip joué une fois ; surImpact à l'instant d'impact mesuré (ou impact, en secondes dans le clip : sim/jongle.js), surFin à la fin. */
    jouer(name, { fade = 0.12, timeScale = 1, surImpact, surFin, depuis = 0, impact = null, impactDans = null, apres = 1.1 } = {}) {
      const u = clips[name]?.userData;
      if (!u) return null;
      const hitT = impact ?? (u.hit != null ? u.hit * clips[name].duration : null);
      let ts = timeScale;
      if (impactDans && hitT != null) ts = THREE.MathUtils.clamp((hitT - depuis * clips[name].duration) / impactDans, timeScale, 3.2);
      const a = fondu(name, fade, ts);
      if (!a) return null;
      a.time = depuis * clips[name].duration;
      locoNom = null;
      ponctuel = { name, action: a, hitT, fait: false, surImpact, surFin, apres: impactDans ? apres : null };
      return a;
    },
    /** boucle jouée tant qu'on ne demande rien d'autre (célébration, pose du studio) */
    boucle(name, fade = 0.3) { ponctuel = null; locoNom = name; return fondu(name, fade, 1); },
    arreterPonctuel() { ponctuel = null; },
    pencher(roulis, tangage) { corps.rotation.z = roulis; corps.rotation.x = tangage; },
    update(dt) {
      mixer.update(dt);
      carrure?.();
      majTete();
      if (!ponctuel) return;
      const s = ponctuel, t = s.action.time, dur = clips[s.name].duration;
      if (s.hitT != null && !s.fait && t >= s.hitT) {
        s.fait = true;
        if (s.apres) s.action.setEffectiveTimeScale(s.apres);
        s.surImpact?.();
      }
      if (!clips[s.name].userData.loop && t >= dur - 1e-3) {
        ponctuel = null;
        s.surFin?.();
      }
    },
    osMonde(key, out = new THREE.Vector3()) {
      const b = os[boneKey(key)];
      return b ? b.getWorldPosition(out) : out.copy(racine.position);
    },
    face(out = new THREE.Vector3()) {
      return out.set(Math.sin(racine.rotation.y), 0, Math.cos(racine.rotation.y));
    },
    liberer() {
      mixer.stopAllAction();
      corps.traverse((o) => { if (o.isSkinnedMesh) o.material.dispose(); }); // la géométrie est partagée (geometriesPeintes)
      tete?.userData.dispose?.();
      pivot?.userData.pli?.liberer();
      tissu?.liberer();
    },
  };
  const tissu = vets ? creerTissu({ os, racine, ...vets }) : null;
  if (tissu) p.majTissu = tissu.maj; // (23/12) à appeler une fois les os posés ; 0 : le tissu se repose
  p.loco(0);
  return p;
}
