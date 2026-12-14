// Les têtes « pâte à modeler » des joueurs de Bola 27 (14/12/2026, Sabri : « couper la tête du modèle et faire des
// joueurs différents […] pas des visages réalistes, un truc en mode pâte à modeler, comme sur la fiche Bola 27 »).
//
// Une tête stylisée entièrement décrite par une APPARENCE : un petit objet de nombres et de choix (peau, forme du
// visage, cheveux, barbe, sourcils, carrure, taille). Deux usages :
//   - aujourd'hui, tirerApparence(rng) en tire une au hasard pour chaque joueur du match ;
//   - demain, une API (un modèle de vision, Haiku par exemple) lira la photo d'un joueur et renverra ce même objet :
//     SCHEMA_APPARENCE le décrit champ par champ, normaliserApparence remet toute réponse dans les bornes. Rien d'autre
//     à changer : creerMatch({ apparences }) pose la tête et le corps.
//
// Aucune photo, aucune texture, aucun téléchargement : une seule géométrie par tête (crâne, oreilles, nez, yeux,
// sourcils, bouche, cheveux, barbe fusionnés, couleurs aux sommets), donc un seul appel de dessin par joueur.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { matiere } from './rendu/materiaux.js';

export const PEAUX = ['#e8c3a6', '#dcae8a', '#c98f67', '#a8704a', '#7d4e30', '#55331f'];
export const TEINTES_CHEVEUX = ['#0d0b0a', '#1e1611', '#3a2616', '#6b4423', '#b8925a', '#8d8d8a'];
export const COIFFURES = ['rase', 'court', 'degrade', 'boucle', 'afro', 'long'];
export const BARBES = ['aucune', 'ombre', 'courte', 'pleine', 'bouc'];
// (14/12, Sabri : « pas une sphère, une vraie forme de tête […] comme les planches "si vous avez un visage ovale…" :
// un visage long avec les joues creusées, ou un visage plutôt rond ») les types de visage : chacun règle la longueur
// du visage (L), la largeur du front, des pommettes, de la mâchoire et du menton, et le carré de la mâchoire (n)
export const FORMES = ['ovale', 'rond', 'carre', 'long', 'coeur', 'losange'];
const TYPES = {
  ovale: { L: 1.0, front: 1.0, pom: 1.0, mach: 1.0, menton: 1.0, n: 2.25, creux: 0.15 },
  rond: { L: 0.92, front: 1.02, pom: 1.07, mach: 1.14, menton: 1.3, n: 2.1, creux: -0.5 },
  carre: { L: 0.97, front: 1.05, pom: 1.02, mach: 1.2, menton: 1.4, n: 2.8, creux: 0.1 },
  long: { L: 1.13, front: 0.96, pom: 0.95, mach: 0.93, menton: 0.95, n: 2.3, creux: 0.75 },
  coeur: { L: 1.0, front: 1.08, pom: 1.05, mach: 0.86, menton: 0.68, n: 2.2, creux: 0.3 },
  losange: { L: 1.04, front: 0.9, pom: 1.1, mach: 0.88, menton: 0.8, n: 2.25, creux: 0.5 },
};

/**
 * Le schéma d'une apparence : ce qu'une API doit renvoyer pour un joueur (JSON). Les nombres sont bornés, les choix
 * sont des index ou des noms des listes ci-dessus.
 */
export const SCHEMA_APPARENCE = {
  peau: { type: 'index', de: PEAUX, sens: 'teinte de peau, de la plus claire (0) à la plus foncée (5)' },
  forme: { type: 'choix', de: FORMES, sens: 'type de visage : ovale, rond, carré, long (allongé), en cœur (front large, menton fin), en losange (pommettes larges, front et menton étroits)' },
  joues: { type: 'nombre', min: -1, max: 1, sens: 'joues : −1 creusées, 1 pleines' },
  machoire: { type: 'nombre', min: -1, max: 1, sens: 'mâchoire : −1 étroite, 1 large et marquée' },
  menton: { type: 'nombre', min: -1, max: 1, sens: 'menton : −1 court et fuyant, 1 fort et avancé' },
  nez: { type: 'nombre', min: -1, max: 1, sens: 'nez : −1 petit et fin, 1 fort et large' },
  sourcils: { type: 'nombre', min: -1, max: 1, sens: 'sourcils : −1 fins, 1 épais' },
  oreilles: { type: 'nombre', min: -1, max: 1, sens: 'oreilles : −1 petites et collées, 1 grandes et décollées' },
  cheveux: { type: 'choix', de: COIFFURES, sens: 'coiffure : rasé, court, dégradé (court sur les côtés, plus haut dessus), bouclé, afro, long bouclé' },
  teinteCheveux: { type: 'index', de: TEINTES_CHEVEUX, sens: 'noir, brun foncé, châtain, châtain clair, blond, gris' },
  barbe: { type: 'choix', de: BARBES, sens: 'aucune, ombre de barbe, barbe courte, barbe pleine, bouc et moustache' },
  taille: { type: 'nombre', min: -1, max: 1, sens: 'taille du joueur : −1 petit (1,71 m), 0 moyen (1,80 m), 1 grand (1,91 m)' },
  carrure: { type: 'nombre', min: -1, max: 1, sens: 'carrure : −1 fin, 0 normal, 1 costaud (épaules, bras et cuisses)' },
};

const borne = (v, a, b, d = 0) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);
/** Remet une apparence (venue d'une API, d'un fichier, d'un tirage) dans les bornes du schéma. */
export function normaliserApparence(a = {}) {
  const choix = (v, liste, d = 0) => { const i = typeof v === 'string' ? liste.indexOf(v) : Math.round(+v); return i >= 0 && i < liste.length ? i : d; };
  return {
    peau: choix(a.peau, PEAUX, 2), forme: FORMES[choix(a.forme, FORMES, 0)],
    joues: borne(a.joues, -1, 1), machoire: borne(a.machoire, -1, 1), menton: borne(a.menton, -1, 1),
    nez: borne(a.nez, -1, 1), sourcils: borne(a.sourcils, -1, 1), oreilles: borne(a.oreilles, -1, 1),
    cheveux: COIFFURES[choix(a.cheveux, COIFFURES, 1)], teinteCheveux: choix(a.teinteCheveux, TEINTES_CHEVEUX, 0), barbe: BARBES[choix(a.barbe, BARBES, 0)],
    taille: borne(a.taille, -1, 1), carrure: borne(a.carrure, -1, 1),
  };
}

/** Un générateur de hasard à graine (mulberry32) : le même joueur a la même tête d'un appareil à l'autre. */
export function hasard(graine) {
  let s = graine >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Tire une apparence au hasard (r : un générateur de [0, 1[). Les corps varient peu : « pas trop différents ». */
export function tirerApparence(r = Math.random) {
  const doux = () => (r() + r() + r()) / 1.5 - 1; // resserré autour de 0
  const peau = Math.floor(r() * PEAUX.length);
  // des cheveux foncés le plus souvent ; les teintes claires surtout sur les peaux claires
  const t = r(), teinteCheveux = t < 0.5 ? 0 : t < 0.78 ? 1 : t < 0.9 ? 2 : peau <= 2 ? (t < 0.96 ? 3 : 4) : 1;
  const c = r(), cheveux = COIFFURES[c < 0.14 ? 0 : c < 0.4 ? 1 : c < 0.62 ? 2 : c < 0.82 ? 3 : c < 0.92 ? 4 : 5];
  const b = r(), barbe = BARBES[b < 0.28 ? 0 : b < 0.48 ? 1 : b < 0.72 ? 2 : b < 0.9 ? 3 : 4];
  return normaliserApparence({ peau, forme: FORMES[Math.floor(r() * FORMES.length)], joues: doux(), machoire: doux(), menton: doux(), nez: r() * 2 - 1, sourcils: r() * 2 - 1,
    oreilles: doux(), cheveux, teinteCheveux, barbe, taille: doux(), carrure: doux() });
}

// ── la forme de la tête ──
// La tête n'est pas une boule déformée : c'est une surface décrite tranche par tranche, du sommet du crâne (y = 1) au
// dessous du menton (y = −1). À chaque hauteur : la demi-largeur, la profondeur vers l'avant (le visage) et vers
// l'arrière (le crâne, la nuque), et le « carré » de la tranche (une superellipse : 2 = ovale, 3 = presque carrée).
// Sur le visage s'ajoutent les reliefs : arcades, orbites, arête et bout du nez, pommettes, creux des joues, bouche,
// menton. Les cheveux et la barbe sont cette même surface, décalée vers l'extérieur : ils épousent la tête.
const cle = (keys, y) => { // interpolation de Catmull-Rom sur des clés [y, valeur] rangées de haut en bas
  let i = 0; while (i < keys.length - 2 && y < keys[i + 1][0]) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
  const t = Math.max(0, Math.min(1, (y - k1[0]) / (k2[0] - k1[0] || 1)));
  const m1 = (k2[1] - k0[1]) / 2, m2 = (k3[1] - k1[1]) / 2, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * k1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * k2[1] + (t3 - t2) * m2;
};
const g2 = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e;

function formeDe(A) {
  const T = TYPES[A.forme] ?? TYPES.ovale;
  const mach = T.mach * (1 + 0.1 * A.machoire), menton = T.menton * (1 + 0.12 * A.machoire), pom = T.pom;
  const creux = Math.max(-1, Math.min(1.2, T.creux - A.joues * 0.8)); // > 0 : joues creusées ; < 0 : joues pleines
  const W = [[1, 0], [0.93, 0.36 * T.front], [0.72, 0.66 * T.front], [0.4, 0.78], [0.05, 0.75 * pom], [-0.28, 0.7 * (pom * 0.55 + mach * 0.45) - 0.03 * creux],
    [-0.55, 0.62 * mach], [-0.8, 0.4 * menton * (0.45 + 0.55 * mach)], [-0.95, 0.2 * menton], [-1, 0]];
  const F = [[1, 0], [0.93, 0.42], [0.72, 0.8], [0.45, 0.92], [0.2, 0.93], [-0.1, 0.9], [-0.5, 0.9], [-0.82, 0.8 + 0.04 * A.menton], [-0.96, 0.5], [-1, 0.2]];
  const B = [[1, 0], [0.93, 0.5], [0.65, 0.98], [0.25, 1.1], [-0.15, 0.98], [-0.45, 0.66], [-0.75, 0.42], [-1, 0.2]];
  const N = [[1, 2], [0.4, 2.05], [0, 2.15], [-0.55, T.n + 0.25 * Math.max(0, A.machoire)], [-0.85, T.n * 0.92], [-1, 2]];
  const nez = 0.19 + 0.06 * A.nez, nezL = 0.115 + 0.035 * A.nez;
  /** Le point de la tête à la hauteur y (1 → −1) et à l'angle a (0 : à droite, π/2 : le visage, −π/2 : la nuque). */
  return function surface(y, a, out) {
    const w = Math.max(0, cle(W, y)), f = Math.max(0, cle(F, y)), b = Math.max(0, cle(B, y)), e = 2 / cle(N, y);
    const c = pow(Math.cos(a), e), s = pow(Math.sin(a), e);
    let x = w * c, z = (s >= 0 ? f : b) * s;
    if (s > 0) {
      const m = Math.min(1, s * 1.6), ax = Math.abs(x);
      let d = 0;
      d += 0.045 * g2(ax, y, 0.3, 0.3, 0.3, 0.07);                              // les arcades
      d -= 0.055 * g2(ax, y, 0.33, 0.12, 0.15, 0.085);                          // les orbites
      const k = Math.max(0, Math.min(1, (0.2 - y) / 0.45));                     // le long du nez, de la racine au bout
      if (y < 0.24 && y > -0.42) d += (0.04 + nez * k * k) * Math.exp(-((x / (0.06 + nezL * k)) ** 2)) * (y > -0.27 ? 1 : Math.max(0, 1 - (-0.27 - y) / 0.09));
      d += 0.035 * pom * g2(ax, y, 0.47, -0.02, 0.2, 0.12);                     // les pommettes
      d -= 0.07 * creux * g2(ax, y, 0.5, -0.4, 0.2, 0.17);                      // le creux (ou le plein) des joues
      d += 0.05 * g2(x, y, 0, -0.54, 0.27, 0.11);                               // la bouche
      d -= 0.02 * g2(x, y, 0, -0.545, 0.2, 0.018);                              // la fente des lèvres
      d -= 0.025 * g2(x, y, 0, -0.68, 0.2, 0.05);                               // le pli sous la lèvre
      d += (0.05 + 0.04 * A.menton) * g2(x, y, 0, -0.85, 0.2, 0.1);             // le menton
      z += d * m;
      x -= Math.sign(x) * 0.05 * creux * g2(ax, y, 0.55, -0.4, 0.25, 0.17) * (1 - m * 0.5);
    }
    // le bas du visage s'allonge ou se tasse avec le type (le crâne garde sa hauteur)
    const Y = y < 0.2 ? 0.2 + (y - 0.2) * T.L : y;
    return out.set(x, Y, z);
  };
}

const CENTRE = new THREE.Vector3(0, 0.1, -0.03);
/** Une nappe de la surface : colonnes d'angle a0 → a1, lignes de haut(a) à bas(a), décalée de ep(t, a) vers l'extérieur. */
function nappe(surface, { a0, a1, na, nt, haut, bas, ep = null, couleur }) {
  const pos = new Float32Array((na + 1) * (nt + 1) * 3), col = new Float32Array((na + 1) * (nt + 1) * 3), idx = [];
  const v = new THREE.Vector3(), d = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i <= na; i++) {
    const a = a0 + ((a1 - a0) * i) / na, yh = haut(a), yb = bas(a);
    for (let j = 0; j <= nt; j++) {
      const t = j / nt;
      // (en haut du crâne, les lignes se resserrent comme sur une sphère : y = cos)
      const y = yh >= 0.999 ? yh + (yb - yh) * (1 - Math.cos((t * Math.PI) / 2 * (yb <= -0.999 ? 2 : 1))) / (yb <= -0.999 ? 2 : 1) : yh + (yb - yh) * t;
      surface(y, a, v);
      if (ep) { const h = ep(t, a, y); d.copy(v).sub(CENTRE).normalize(); v.addScaledVector(d, h); }
      const o = (i * (nt + 1) + j) * 3;
      pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      const cc = typeof couleur === 'function' ? couleur(v.x, y, a, c) : couleur;
      col[o] = cc.r; col[o + 1] = cc.g; col[o + 2] = cc.b;
    }
  }
  for (let i = 0; i < na; i++) for (let j = 0; j < nt; j++) { const p = i * (nt + 1) + j, q = p + nt + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const piece = (g, c) => {
  g.deleteAttribute('uv');
  if (!g.attributes.color) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return g.index ? g.toNonIndexed() : g;
};
const boule = (r, x, y, z, sx = 1, sy = 1, sz = 1, fin = 10) => { const g = new THREE.SphereGeometry(r, fin, Math.max(4, Math.round(fin * 0.7))); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };

/**
 * La tête d'une apparence : un THREE.Mesh haut de 2 (du menton au sommet ; l'appelant le met à l'échelle), le visage
 * vers +z, l'origine à la base du crâne (là où il se pose sur le cou). fin : false sur téléphone (environ 3 000
 * triangles au lieu de 8 000).
 */
export function creerTetePate(apparence, { fin = true } = {}) {
  const A = normaliserApparence(apparence);
  const surface = formeDe(A), T = TYPES[A.forme] ?? TYPES.ovale;
  const peau = new THREE.Color(PEAUX[A.peau]), poil = new THREE.Color(TEINTES_CHEVEUX[A.teinteCheveux]);
  const ombre = peau.clone().lerp(poil, 0.45);       // l'ombre de barbe, le crâne rasé
  const levre = peau.clone().multiply(new THREE.Color(0.84, 0.6, 0.58));
  const na = fin ? 56 : 34, nt = fin ? 44 : 28, TAU = Math.PI * 2;
  const pieces = [], v = new THREE.Vector3();
  // la ligne des cheveux : haute sur le front, elle descend devant l'oreille puis jusqu'à la nuque
  const s_ = (a) => Math.sin(a);
  const ligne = (a) => { const s = s_(a); return s > 0 ? 0.08 + 0.6 * s ** 0.75 : 0.08 + (A.cheveux === 'long' ? 0.85 : 0.62) * s; };
  // la barbe : sous la bouche au milieu, elle remonte en patte devant l'oreille
  const hautBarbe = (a) => -0.66 + 0.6 * (1 - s_(a)) ** 1.25;
  const dansBarbe = (x, y, a) => { const s = s_(a); return s > 0.22 && y < hautBarbe(a) + 0.02 ? Math.min(1, (hautBarbe(a) + 0.02 - y) / 0.08) * Math.min(1, (s - 0.22) / 0.1) : 0; };
  const moust = (x, y) => g2(x, y, 0, -0.44, 0.2, 0.045);
  // la peau : toute la tête, avec les lèvres teintées, l'ombre de barbe et le crâne rasé peints dedans
  const tmp = new THREE.Color();
  pieces.push(piece(nappe(surface, { a0: 0, a1: TAU, na, nt, haut: () => 1, bas: () => -1, couleur: (x, y, a, c) => {
    c.copy(peau);
    const l = s_(a) > 0 ? g2(x, y, 0, -0.545, 0.19, 0.045) : 0; if (l > 0.05) c.lerp(levre, Math.min(1, l * 1.3));
    if (A.barbe === 'ombre') { const k = Math.max(dansBarbe(x, y, a), s_(a) > 0 ? moust(x, y) : 0); if (k > 0) c.lerp(ombre, 0.85 * k); }
    if (A.cheveux === 'rase' || A.cheveux === 'degrade') { const k = Math.max(0, Math.min(1, (y - ligne(a)) / 0.05)); if (k > 0) c.lerp(ombre, 0.9 * k); }
    return c;
  } })));
  // le cou
  { const g = new THREE.CylinderGeometry(0.4, 0.46, 1.3, fin ? 18 : 10, 1, true); g.translate(0, -1.2 * T.L, -0.2); pieces.push(piece(g, peau)); }
  // les oreilles : posées sur le côté de la tête, à la hauteur des yeux et du nez
  for (const s of [-1, 1]) {
    surface(-0.02, s > 0 ? -0.12 : Math.PI + 0.12, v);
    const t = 0.17 + 0.04 * A.oreilles, g = new THREE.SphereGeometry(t, fin ? 12 : 8, fin ? 10 : 6);
    g.scale(0.38, 1.3, 0.85); g.rotateY(s * (0.35 + 0.3 * Math.max(0, A.oreilles))); g.translate(v.x + s * (0.03 + 0.03 * Math.max(0, A.oreilles)), v.y * 1 + 0.02, v.z - 0.03);
    pieces.push(piece(g, peau.clone().multiplyScalar(0.93)));
  }
  // les yeux, au fond des orbites : le blanc, l'iris sombre, un reflet ; la paupière du haut en peau
  for (const s of [-1, 1]) {
    surface(0.12, Math.PI / 2 - s * 0.36, v);
    const ex = s * 0.33, ez = v.z - 0.07;
    pieces.push(piece(boule(0.135, ex, 0.115, ez, 1.2, 0.85, 0.8, fin ? 12 : 8), new THREE.Color(0.94, 0.93, 0.91)));
    pieces.push(piece(boule(0.075, ex * 0.98, 0.105, ez + 0.072, 1, 1, 0.55, fin ? 10 : 7), new THREE.Color(0.1, 0.065, 0.045)));
    if (fin) pieces.push(piece(boule(0.022, ex * 0.98 + 0.03, 0.14, ez + 0.108, 1, 1, 0.5, 6), new THREE.Color(1, 1, 1)));
    { const g = new THREE.SphereGeometry(0.135, fin ? 12 : 8, fin ? 6 : 4, 0, TAU, 0, 0.8); g.scale(1.24, 0.9, 0.86); g.rotateX(0.35); g.translate(ex, 0.12, ez); pieces.push(piece(g, peau.clone().multiplyScalar(0.92))); }
    // le sourcil : posé sur l'arcade, il descend vers le nez
    const sg = new THREE.CapsuleGeometry(0.03 + 0.016 * (A.sourcils + 1), 0.27, 3, fin ? 8 : 5);
    sg.rotateZ(Math.PI / 2 + s * 0.07); sg.rotateY(s * 0.3); sg.scale(1, 1, 0.7);
    surface(0.3, Math.PI / 2 - s * 0.36, v); sg.translate(s * 0.33, 0.31, v.z + 0.005);
    pieces.push(piece(sg, poil.clone().lerp(peau, 0.08)));
  }

  // les cheveux : la surface de la tête, décalée (plus épaisse sur le dessus, fine au bord), et les boucles posées dessus
  const cheveux = (ep, c) => pieces.push(piece(nappe(surface, { a0: 0, a1: TAU, na, nt: Math.round(nt * 0.6), haut: () => 1, bas: ligne, ep: (t, a, y) => ep(y, a) * (0.25 + 0.75 * Math.min(1, (1 - t) * 3.5)), couleur: c })));
  const boucles = (n, r0, loin, c) => {
    const rr = hasard(1000 + A.peau * 97 + COIFFURES.indexOf(A.cheveux) * 31 + FORMES.indexOf(A.forme) * 7), d = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = rr() * TAU, yb = ligne(a) + 0.04, y = yb + (1 - yb) * (1 - rr() ** 1.6);
      surface(Math.min(0.97, y), a, v); d.copy(v).sub(CENTRE).normalize(); v.addScaledVector(d, loin * (0.5 + 0.5 * Math.min(1, (y - yb) * 3)));
      pieces.push(piece(boule(r0 * (0.8 + 0.45 * rr()), v.x, v.y, v.z, 1, 1, 1, fin ? 8 : 6), c.clone().multiplyScalar(0.85 + 0.3 * rr())));
    }
  };
  if (A.cheveux === 'court') cheveux(() => 0.07, poil);
  else if (A.cheveux === 'degrade') cheveux((y) => 0.012 + 0.13 * Math.max(0, Math.min(1, (y - 0.42) / 0.3)), (x, y, a, c) => c.copy(ombre).lerp(poil, Math.max(0, Math.min(1, (y - 0.3) / 0.25))));
  else if (A.cheveux === 'boucle') { cheveux(() => 0.06, poil); boucles(fin ? 60 : 32, 0.15, 0.1, poil); }
  else if (A.cheveux === 'afro') { cheveux(() => 0.1, poil); boucles(fin ? 90 : 44, 0.24, 0.3, poil); }
  else if (A.cheveux === 'long') { cheveux(() => 0.08, poil); boucles(fin ? 84 : 42, 0.19, 0.17, poil); }

  // la barbe : la surface du bas du visage, décalée ; la moustache au-dessus de la lèvre
  const barbe = (ep, c) => pieces.push(piece(nappe(surface, { a0: 0.24, a1: Math.PI - 0.24, na: Math.round(na * 0.5), nt: Math.round(nt * 0.4), haut: hautBarbe, bas: () => -1,
    ep: (t, a) => ep * (0.2 + 0.8 * Math.min(1, t * 4)) * Math.min(1, (s_(a) - 0.2) * 5), couleur: c })));
  const moustache = (ep, c) => pieces.push(piece(nappe(surface, { a0: Math.PI / 2 - 0.3, a1: Math.PI / 2 + 0.3, na: 10, nt: 4, haut: () => -0.385, bas: () => -0.5, ep: (t) => ep * Math.sin(Math.PI * Math.min(1, t + 0.15)), couleur: c })));
  if (A.barbe === 'courte') { const c = poil.clone().lerp(peau, 0.14); barbe(0.035, c); moustache(0.035, c); }
  else if (A.barbe === 'pleine') { barbe(0.11, poil); moustache(0.06, poil); }
  else if (A.barbe === 'bouc') {
    moustache(0.05, poil);
    pieces.push(piece(nappe(surface, { a0: Math.PI / 2 - 0.42, a1: Math.PI / 2 + 0.42, na: 12, nt: 8, haut: () => -0.64, bas: () => -1, ep: (t, a) => 0.07 * Math.sin(Math.PI * Math.min(1, t * 1.2 + 0.1)) * Math.cos((a - Math.PI / 2) * 3.4), couleur: poil })));
  }

  const geo = mergeGeometries(pieces, false);
  for (const p of pieces) p.dispose();
  geo.translate(0, 0.82 * T.L, 0.08); // l'origine à la base du crâne
  const mat = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0 }), 'peau');
  mat.roughness = 0.72; // de la pâte : mate, sans éclat de vernis
  const tete = new THREE.Mesh(geo, mat);
  tete.name = 'tete_pate'; tete.castShadow = false; tete.frustumCulled = false;
  tete.userData.apparence = A;
  tete.userData.dispose = () => { geo.dispose(); mat.dispose(); };
  return tete;
}

/** La taille (facteur sur 1,80 m) et la carrure (largeur, épaisseur) du corps d'une apparence. */
export function corpsDe(apparence) {
  const A = normaliserApparence(apparence);
  return {
    taille: 1 + (A.taille >= 0 ? 0.06 : 0.05) * A.taille,              // de 1,71 m à 1,91 m
    largeur: 1 + (A.carrure >= 0 ? 0.11 : 0.07) * A.carrure,           // les épaules
    epaisseur: 1 + (A.carrure >= 0 ? 0.13 : 0.06) * A.carrure,         // le buste, les bras, les cuisses
    peau: new THREE.Color(PEAUX[A.peau]),
  };
}
