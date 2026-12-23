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
export const COIFFURES = ['rase', 'court', 'degrade', 'meche', 'boucle', 'afro', 'long', 'locks', 'frise', 'chauve', 'frange', 'plaque', 'releve', 'raie', 'rideau', 'toupet', 'milong', 'epi', 'twists', 'tresses', 'chignon', 'degarni']; // (à la fin : les index déjà enregistrés gardent leur sens)
export const YEUX = ['#2a1a10', '#4a2c14', '#6b4a1e', '#5c6b3a', '#4f7186', '#7d8791'];
export const BARBES = ['aucune', 'ombre', 'courte', 'pleine', 'bouc', 'moustache'];
/** (23/12) les montures du personnage Bola (tools/bola27/blender/coupes.py) */
export const LUNETTES = ['aucune', 'fines', 'rondes', 'epaisses'];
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
  levres: { type: 'nombre', min: -1, max: 1, sens: 'lèvres : −1 fines, 1 pleines' },
  yeux: { type: 'index', de: YEUX, sens: 'couleur des yeux : brun très foncé, brun, noisette, vert, bleu, gris' },
  oreilles: { type: 'nombre', min: -1, max: 1, sens: 'oreilles : −1 petites et collées, 1 grandes et décollées' },
  cheveux: { type: 'choix', de: COIFFURES, sens: 'coiffure : rasé, court, dégradé (court sur les côtés, plus haut dessus), mèche relevée sur le devant, bouclé, afro, long jusqu’à la nuque, locks courtes, frisé en volume, chauve' },
  teinteCheveux: { type: 'index', de: TEINTES_CHEVEUX, sens: 'noir, brun foncé, châtain, châtain clair, blond, gris' },
  barbe: { type: 'choix', de: BARBES, sens: 'aucune, ombre de barbe, barbe courte, barbe pleine, bouc et moustache, moustache et mouche' },
  lunettes: { type: 'choix', de: LUNETTES, sens: 'aucune, monture fine, monture ronde, monture épaisse' },
  bouche: { type: 'nombre', min: -1, max: 1, sens: 'bouche : −1 étroite, 1 large' },
  regard: { type: 'nombre', min: -1, max: 1, sens: 'yeux : −1 plissés, 1 grands ouverts' },
  taille: { type: 'nombre', min: -1, max: 1, sens: 'taille du joueur : −1 petit (1,71 m), 0 moyen (1,80 m), 1 grand (1,91 m)' },
  carrure: { type: 'nombre', min: -1, max: 1, sens: 'carrure : −1 fin, 0 normal, 1 costaud (épaules, bras et cuisses)' },
};

/** (23/12) ce que la photo mesure du vrai visage : l'ordre du tableau `portrait` d'une apparence (personnage-bola.js, mesures). */
export const MESURES = ['front', 'sourcilY', 'sourcilI', 'sourcilE', 'oeilX', 'oeilL', 'oeilO', 'oeilT', 'nezY', 'nezL', 'pontL', 'boucheY', 'boucheL', 'levreH', 'levreB', 'coin', 'mentonY', 'lOeil', 'lNez', 'lBouche', 'lMenton'];
const borne = (v, a, b, d = 0) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);
/** Remet une apparence (venue d'une API, d'un fichier, d'un tirage) dans les bornes du schéma. */
export function normaliserApparence(a = {}) {
  const choix = (v, liste, d = 0) => { const i = typeof v === 'string' ? liste.indexOf(v) : Math.round(+v); return i >= 0 && i < liste.length ? i : d; };
  return {
    peau: choix(a.peau, PEAUX, 2), forme: FORMES[choix(a.forme, FORMES, 0)],
    joues: borne(a.joues, -1, 1), machoire: borne(a.machoire, -1, 1), menton: borne(a.menton, -1, 1),
    nez: borne(a.nez, -1, 1), sourcils: borne(a.sourcils, -1, 1), oreilles: borne(a.oreilles, -1, 1), levres: borne(a.levres, -1, 1), yeux: choix(a.yeux, YEUX, 0),
    cheveux: COIFFURES[choix(a.cheveux, COIFFURES, 1)], teinteCheveux: choix(a.teinteCheveux, TEINTES_CHEVEUX, 0), barbe: BARBES[choix(a.barbe, BARBES, 0)],
    lunettes: LUNETTES[choix(a.lunettes, LUNETTES, 0)], bouche: borne(a.bouche, -1, 1), regard: borne(a.regard, -1, 1),
    taille: borne(a.taille, -1, 1), carrure: borne(a.carrure, -1, 1),
    // (15/12) la tête 3D de Tripo du joueur (tete-tripo.js), par son identifiant sur l'appareil : gardée telle quelle
    ...(typeof a.tete3d === 'string' && a.tete3d ? { tete3d: a.tete3d } : {}),
    ...(Array.isArray(a.portrait) ? { portrait: MESURES.map((_, i) => Math.round(borne(a.portrait[i], -450, 450))) } : {}),
    // (23/12) le visage pris sur la photo (visage-photo.js) : { image, peau, forme, barbe } ; une autre barbe choisie ensuite efface celle de la photo
    ...(a.photo?.image && Array.isArray(a.photo.forme) ? { photo: { ...a.photo, autreBarbe: !!a.photo.barbe && a.photo.barbe !== (a.barbe ?? 'aucune') } } : {}),
    ...(a.elle ? { elle: 1 } : {}), // (22/12) une joueuse : la silhouette de son corps (personnage.js)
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
  const frise = peau >= 3; // les cheveux crépus plus souvent sur les peaux foncées
  const c = r(), cheveux = frise
    ? (c < 0.14 ? 'rase' : c < 0.26 ? 'court' : c < 0.48 ? 'degrade' : c < 0.66 ? 'boucle' : c < 0.82 ? 'afro' : c < 0.95 ? 'locks' : 'long')
    : (c < 0.1 ? 'rase' : c < 0.32 ? 'court' : c < 0.52 ? 'degrade' : c < 0.72 ? 'meche' : c < 0.9 ? 'boucle' : 'long');
  const y = r(), yeux = peau >= 3 ? (y < 0.75 ? 0 : 1) : y < 0.35 ? 1 : y < 0.6 ? 2 : y < 0.75 ? 3 : y < 0.9 ? 4 : 5;
  const b = r(), barbe = BARBES[b < 0.28 ? 0 : b < 0.48 ? 1 : b < 0.72 ? 2 : b < 0.9 ? 3 : 4];
  return normaliserApparence({ peau, forme: FORMES[Math.floor(r() * FORMES.length)], joues: doux(), machoire: doux(), menton: doux(), nez: r() * 2 - 1, sourcils: r() * 2 - 1, levres: peau >= 3 ? 0.2 + 0.8 * r() : doux(), yeux,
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
  const N = [[1, 2], [0.4, 2.05], [0, 2.15], [-0.55, T.n + 0.12 + 0.25 * Math.max(0, A.machoire)], [-0.85, T.n * 1.05], [-1, 2]];
  const nez = 0.24 + 0.07 * A.nez, nezL = 0.1 + 0.035 * A.nez;
  /** Le point de la tête à la hauteur y (1 → −1) et à l'angle a (0 : à droite, π/2 : le visage, −π/2 : la nuque). */
  return function surface(y, a, out) {
    const w = Math.max(0, cle(W, y)), f = Math.max(0, cle(F, y)), b = Math.max(0, cle(B, y)), e = 2 / cle(N, y);
    const c = pow(Math.cos(a), e), s = pow(Math.sin(a), e);
    let x = w * c, z = (s >= 0 ? f : b) * s;
    if (s > 0) {
      const m = Math.min(1, s * 1.6), ax = Math.abs(x);
      let d = 0;
      d += 0.07 * g2(ax, y, 0.3, 0.31, 0.3, 0.075);                             // les arcades
      d -= 0.06 * g2(ax, y, 0.32, 0.07, 0.17, 0.1);                              // les orbites
      const k = Math.max(0, Math.min(1, (0.22 - y) / 0.46));                    // le long du nez, de la racine au bout
      if (y < 0.26 && y > -0.42) d += (0.035 + nez * k * k) * Math.exp(-((x / (0.055 + nezL * k)) ** 2)) * (y > -0.24 ? 1 : lisse(y, -0.52, -0.24));
      d += (0.03 + 0.015 * A.nez) * g2(x, y, 0, -0.25, 0.085, 0.085);            // le bout du nez, rond
      d += (0.03 + 0.015 * A.nez) * g2(ax, y, 0.105 + 0.02 * A.nez, -0.28, 0.05, 0.06); // les ailes du nez
      d -= 0.02 * g2(ax, y, 0.19, -0.2, 0.05, 0.1);                             // le pli entre le nez et la joue
      d += 0.04 * pom * g2(ax, y, 0.47, -0.04, 0.2, 0.12);                      // les pommettes
      d -= 0.07 * creux * g2(ax, y, 0.5, -0.4, 0.2, 0.17);                      // le creux (ou le plein) des joues
      // la bouche : un bourrelet, deux lèvres, la fente qui remonte aux coins (un léger sourire)
      const yb = -0.54 + 0.5 * x * x, lv = 1 + 0.45 * A.levres;
      d += 0.045 * g2(x, y, 0, -0.54, 0.28, 0.12);
      d += 0.022 * lv * g2(x, y, 0, yb + 0.045, 0.17, 0.03) * (1 - 0.5 * g2(x, y, 0, -0.47, 0.03, 0.05)); // la lèvre du haut et son arc
      d += 0.03 * lv * g2(x, y, 0, yb - 0.05, 0.14, 0.035);                     // la lèvre du bas, plus pleine
      d -= 0.03 * Math.exp(-(((y - yb) / 0.014) ** 2)) * Math.max(0, 1 - (ax / 0.21) ** 4); // la fente
      d -= 0.012 * g2(x, y, 0, -0.42, 0.03, 0.05);                              // le sillon sous le nez
      d -= 0.028 * g2(x, y, 0, -0.69, 0.2, 0.045);                              // le pli sous la lèvre
      d += (0.08 + 0.04 * A.menton) * g2(x, y, 0, -0.85, 0.22, 0.1);            // le menton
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
const parMorceaux = (K, u) => { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const [u0, v0] = K[i], [u1, v1] = K[i + 1]; return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0 || 1); };
function nappe(surface, { a0, a1, na, nt, haut, bas, ep = null, couleur, angles = null, rangs = null }) {
  const pos = new Float32Array((na + 1) * (nt + 1) * 3), col = new Float32Array((na + 1) * (nt + 1) * 3), idx = [];
  const v = new THREE.Vector3(), d = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i <= na; i++) {
    const a = angles ? parMorceaux(angles, i / na) : a0 + ((a1 - a0) * i) / na, yh = haut(a), yb = bas(a);
    for (let j = 0; j <= nt; j++) {
      const t = j / nt;
      // (en haut du crâne, les lignes se resserrent comme sur une sphère : y = cos)
      const y = rangs ? parMorceaux(rangs, t) : yh >= 0.999 ? yh + (yb - yh) * (1 - Math.cos((t * Math.PI) / 2 * (yb <= -0.999 ? 2 : 1))) / (yb <= -0.999 ? 2 : 1) : yh + (yb - yh) * t;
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

// (passe du 14/12, nuit) le relief des cheveux : des bosses rondes (boucles, mèches), entre 0 et 1, régulières sans être
// alignées ; fa et fy : combien de bosses autour de la tête et de haut en bas
const bosses3 = (p, f, g = 0) => {
  const u = 0.5 + 0.5 * Math.sin(f * p.x + 1.7 * Math.sin(f * 0.61 * p.y + g)), w = 0.5 + 0.5 * Math.sin(f * p.y + 1.7 * Math.sin(f * 0.61 * p.z + g * 1.3)),
    q = 0.5 + 0.5 * Math.sin(f * p.z + 1.7 * Math.sin(f * 0.61 * p.x + g * 0.7));
  return Math.cbrt(u * w * q);
};
const lisse = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Les COMPOSANTS d'une tête (le créateur d'avatars) : chaque apparence choisit une forme de visage, une coupe, une barbe,
 * des yeux, et règle le nez, les lèvres, les sourcils, les oreilles. Tout est construit ici, sans texture ni fichier.
 * Le rendu : un THREE.Mesh haut de 2 (du menton au sommet ; l'appelant le met à l'échelle), le visage vers +z,
 * l'origine à la base du crâne. fin : false sur téléphone (deux fois moins de triangles).
 */
export function creerTetePate(apparence, { fin = true } = {}) {
  const A = normaliserApparence(apparence);
  const surface = formeDe(A), T = TYPES[A.forme] ?? TYPES.ovale;
  const peau = new THREE.Color(PEAUX[A.peau]), poil = new THREE.Color(TEINTES_CHEVEUX[A.teinteCheveux]);
  const ombre = peau.clone().lerp(poil, 0.5);        // l'ombre de barbe, le crâne rasé
  const rose = peau.clone().multiply(new THREE.Color(1.06, 0.8, 0.78));   // le sang sous la peau : joues, nez, oreilles
  const creuxC = peau.clone().multiply(new THREE.Color(0.74, 0.66, 0.64)); // les creux : orbites, sous le nez, sous la lèvre
  const levre = peau.clone().multiply(new THREE.Color(0.86, 0.58, 0.56));
  const TAU = Math.PI * 2, DEMI = Math.PI / 2;
  const pieces = [], v = new THREE.Vector3();
  const s_ = (a) => Math.sin(a);
  const tmp = new THREE.Vector3();
  const bosses = (a, y, f) => bosses3(surface(Math.min(0.999, y), a, tmp), f, g0);
  const g0 = A.peau * 1.7 + FORMES.indexOf(A.forme) * 0.9 + A.teinteCheveux * 0.6; // la « graine » du relief des cheveux
  // la ligne des cheveux : sur le front (plus haute aux tempes pour les coupes nettes), devant l'oreille, puis la nuque
  const longs = A.cheveux === 'long';
  const ligne = (a) => {
    const s = s_(a);
    if (s > 0) return 0.1 + 0.6 * s ** 0.7 - 0.05 * g2(Math.cos(a), 0, 0.55, 0, 0.18, 1);
    return 0.1 + (longs ? 0.95 : 0.62) * s;
  };
  // la barbe : son bord haut passe sous la pommette, net, de la patte à la moustache
  const hautBarbe = (a) => -0.6 + 0.62 * (1 - s_(a)) ** 1.15;
  const dansBarbe = (y, a) => { const s = s_(a); return s > 0.2 && y < hautBarbe(a) ? lisse(hautBarbe(a) - y, 0, 0.035) * lisse(s, 0.2, 0.3) : 0; };
  const moust = (x, y) => { const yb = -0.54 + 0.5 * x * x; return Math.max(0, 1 - ((y - (yb + 0.085)) / 0.05) ** 2) * Math.max(0, 1 - (Math.abs(x) / 0.25) ** 4); };

  // ── la peau : toute la tête, peinte (le rose des joues, l'ombre des creux, les lèvres, l'ombre de barbe, le rasé) ──
  const teinteVisage = (x, y, a, c) => {
    c.copy(peau);
    const ax = Math.abs(x);
    if (s_(a) > 0) {
      c.lerp(rose, 0.26 * g2(ax, y, 0.46, -0.16, 0.2, 0.16) + 0.22 * g2(x, y, 0, -0.24, 0.12, 0.1));
      c.lerp(creuxC, Math.min(0.75, 0.6 * g2(ax, y, 0.33, 0.08, 0.16, 0.085) + 0.3 * g2(ax, y, 0.065, -0.35, 0.026, 0.016) + 0.3 * g2(x, y, 0, -0.69, 0.16, 0.035) + 0.25 * g2(ax, y, 0.2, -0.2, 0.04, 0.1)));
      const yb = -0.54 + 0.5 * x * x, lv = 1 + 0.45 * A.levres;
      const l = Math.max(0, 1 - ((y - yb) / (0.085 * lv)) ** 2) * Math.max(0, 1 - (ax / 0.2) ** 4);
      if (l > 0) c.lerp(levre, Math.min(1, l * 1.6));
      if (Math.abs(y - yb) < 0.011 && ax < 0.2) c.multiplyScalar(0.5);
      if (A.barbe === 'ombre') { const k = Math.max(dansBarbe(y, a), moust(x, y)); if (k > 0) c.lerp(ombre, 0.5 * k); }
    }
    if (y < -0.9) c.multiplyScalar(0.85 + 0.15 * lisse(y, -1, -0.9));
    if (A.cheveux === 'rase' || A.cheveux === 'degrade') { const k = lisse(y - ligne(a), 0, 0.03); if (k > 0) c.lerp(ombre, 0.92 * k); }
    return c;
  };
  // (le maillage se resserre sur le visage : près de la moitié des colonnes devant, les deux tiers des rangs du front
  // au menton ; la fente de la bouche, l'arc des lèvres et les ailes du nez restent nets)
  pieces.push(piece(nappe(surface, { a0: 0, a1: TAU, na: fin ? 92 : 48, nt: fin ? 84 : 44, haut: () => 1, bas: () => -1, couleur: teinteVisage,
    angles: [[0, 0], [0.11, DEMI - 0.62], [0.56, DEMI + 0.62], [1, TAU]], rangs: [[0, 1], [0.05, 0.93], [0.2, 0.42], [0.42, 0], [0.56, -0.2], [0.86, -0.72], [1, -1]] })));
  // le cou, un peu plus sombre sous la mâchoire
  { const g = new THREE.CylinderGeometry(0.41, 0.47, 1.3, fin ? 20 : 10, 1, true); g.translate(0, -1.2 * T.L, -0.2); pieces.push(piece(g, peau.clone().multiplyScalar(0.9))); }
  // les oreilles : le pavillon, et la conque, plus sombre
  for (const s of [-1, 1]) {
    surface(-0.03, s > 0 ? -0.14 : Math.PI + 0.14, v);
    const t = 0.175 + 0.04 * A.oreilles, ecart = 0.03 + 0.035 * Math.max(0, A.oreilles), tourne = s * (0.4 + 0.3 * Math.max(0, A.oreilles));
    const g = new THREE.SphereGeometry(t, fin ? 14 : 8, fin ? 12 : 6);
    g.scale(0.36, 1.32, 0.88); g.rotateY(tourne); g.translate(v.x + s * ecart, v.y + 0.02, v.z - 0.03);
    pieces.push(piece(g, peau.clone().lerp(rose, 0.5).multiplyScalar(0.96)));
    const h = new THREE.SphereGeometry(t * 0.62, fin ? 10 : 6, fin ? 8 : 5);
    h.scale(0.3, 1.15, 0.7); h.rotateY(tourne); h.translate(v.x + s * (ecart + 0.045), v.y + 0.01, v.z + 0.005);
    pieces.push(piece(h, creuxC.clone().multiplyScalar(0.9)));
  }
  // ── les yeux : grands et ouverts (l'iris de couleur, cerclé de sombre, la pupille, un reflet), les deux paupières ──
  const iris = new THREE.Color(YEUX[A.yeux]);
  for (const s of [-1, 1]) {
    surface(0.07, DEMI - s * 0.34, v);
    const ex = s * 0.31, ey = 0.07, ez = v.z - 0.075, R = 0.135, f = fin ? 14 : 8;
    pieces.push(piece(boule(R, ex, ey, ez, 1.16, 0.98, 0.82, f), new THREE.Color(0.74, 0.73, 0.71)));
    const ix = ex * 0.95, iz = ez + R * 0.82 - 0.03;
    pieces.push(piece(boule(0.092, ix, ey - 0.008, iz, 1, 1, 0.42, fin ? 12 : 7), iris.clone().multiplyScalar(0.45)));
    pieces.push(piece(boule(0.074, ix, ey - 0.008, iz + 0.012, 1, 1, 0.4, fin ? 12 : 7), iris));
    pieces.push(piece(boule(0.038, ix, ey - 0.008, iz + 0.024, 1, 1, 0.4, fin ? 10 : 6), new THREE.Color(0.02, 0.02, 0.02)));
    if (fin) pieces.push(piece(boule(0.02, ix + 0.028, ey + 0.03, iz + 0.036, 1, 1, 0.5, 6), new THREE.Color(0.85, 0.85, 0.85)));
    // la paupière du haut (un bandeau fin, bordé de cils sombres) et celle du bas
    { const g = new THREE.SphereGeometry(R * 1.035, f, fin ? 6 : 4, 0, TAU, 0, 0.92); g.scale(1.17, 1, 0.85); g.rotateX(-0.08); g.translate(ex, ey, ez); pieces.push(piece(g, peau.clone().lerp(creuxC, 0.35))); }
    { const g = new THREE.SphereGeometry(R * 1.05, f, 3, 0, TAU, 0.84, 0.12); g.scale(1.17, 1, 0.86); g.rotateX(-0.08); g.translate(ex, ey, ez); pieces.push(piece(g, new THREE.Color(0.07, 0.05, 0.04))); }
    { const g = new THREE.SphereGeometry(R * 1.03, f, fin ? 5 : 3, 0, TAU, Math.PI - 0.62, 0.62); g.scale(1.17, 1, 0.85); g.rotateX(0.06); g.translate(ex, ey, ez); pieces.push(piece(g, peau.clone().lerp(creuxC, 0.2))); }
    // le sourcil : épais vers le nez, il s'affine et retombe à peine vers la tempe (un regard franc, pas fâché)
    const ep = 0.026 + 0.014 * (A.sourcils + 1), n = fin ? 7 : 4;
    for (let q = 0; q < n; q++) {
      const u = q / (n - 1), bx = s * (0.12 + 0.36 * u), by = 0.3 + 0.035 * Math.sin(u * Math.PI * 0.75) - 0.045 * u * u;
      surface(by, DEMI - Math.asin(Math.max(-1, Math.min(1, bx / 0.82))) * 0.98, v);
      pieces.push(piece(boule(ep * (1.15 - 0.55 * u), bx, by, v.z + 0.004, 2.3, 0.9, 0.6, fin ? 8 : 5), poil.clone().lerp(peau, 0.06)));
    }
  }

  // ── les cheveux : la surface de la tête décalée, épaisse et bosselée selon la coupe, le bord arrondi ──
  const naC = fin ? 112 : 56, ntC = fin ? 46 : 24;
  const bordC = A.cheveux === 'court' || A.cheveux === 'degrade' || A.cheveux === 'meche' ? 0.4 : 0.16;
  const cheveux = (ep, teinte = null) => pieces.push(piece(nappe(surface, { a0: 0, a1: TAU, na: naC, nt: ntC, haut: () => 1, bas: ligne,
    ep: (t, a, y) => ep(y, a) * Math.min(1, Math.sqrt(Math.max(0, 1 - t) / bordC)),
    couleur: teinte ?? ((x, y, a, c) => c.copy(poil)) })));
  const teinteBosses = (f, bas = 0.62, haut = 1.25) => (x, y, a, c) => c.copy(poil).multiplyScalar(bas + (haut - bas) * bosses(a, y, f));
  const dessus = (y) => lisse(y, 0.45, 0.8);                               // 0 sur les côtés, 1 sur le dessus
  const devant = (a, y) => Math.max(0, Math.min(1, surface(Math.min(0.999, y), a, tmp).z / 0.8)); // 0 au sommet et derrière, 1 au-dessus du front
  if (A.cheveux === 'court') cheveux((y, a) => 0.035 + 0.03 * bosses(a, y, 26) + 0.035 * dessus(y), teinteBosses(26, 0.72, 1.2));
  else if (A.cheveux === 'degrade') cheveux((y, a) => 0.01 + dessus(y) * (0.1 + 0.05 * bosses(a, y, 22) + 0.05 * devant(a, y)),
    (x, y, a, c) => c.copy(ombre).lerp(poil, lisse(y, 0.36, 0.56)).multiplyScalar(0.78 + 0.42 * bosses(a, y, 22) * dessus(y) + 0.22 * (1 - dessus(y))));
  else if (A.cheveux === 'meche') cheveux((y, a) => 0.04 + dessus(y) * (0.08 + 0.22 * devant(a, y) ** 1.5 + 0.035 * bosses(a, y, 13)), teinteBosses(13, 0.72, 1.2));
  else if (A.cheveux === 'boucle') cheveux((y, a) => 0.05 + 0.05 * dessus(y) + 0.1 * bosses(a, y, 17), teinteBosses(17));
  else if (A.cheveux === 'afro') cheveux((y, a) => 0.24 + 0.1 * lisse(y, 0.2, 0.75) + 0.055 * bosses(a, y, 24), teinteBosses(24, 0.68, 1.2));
  else if (A.cheveux === 'long') cheveux((y, a) => 0.07 + 0.05 * dessus(y) + 0.11 * bosses(a, y, 13) + (s_(a) < 0 ? 0.08 * lisse(-y, -0.2, 0.6) : 0), teinteBosses(13));
  else if (A.cheveux === 'locks') {
    cheveux(() => 0.05, (x, y, a, c) => c.copy(poil).multiplyScalar(0.8));
    const rr = hasard(977 + Math.round(g0 * 100)), d = new THREE.Vector3(), q = new THREE.Quaternion(), HAUT = new THREE.Vector3(0, 1, 0), n = fin ? 54 : 28;
    for (let k = 0; k < n; k++) {
      const a = ((k + rr() * 0.6) / n) * TAU * 3.0, y = 0.98 - 0.72 * ((k + 0.5) / n) ** 0.8;
      if (y < ligne(a) + 0.06) continue;
      surface(y, a, v); d.copy(v).sub(CENTRE).normalize();
      d.multiplyScalar(0.45 + 0.4 * lisse(y, 0.7, 1)); d.y -= 0.8; d.normalize();
      const L = 0.24 + 0.14 * rr(), g = new THREE.CapsuleGeometry(0.06, L, 2, fin ? 7 : 5);
      g.translate(0, L / 2, 0); g.applyQuaternion(q.setFromUnitVectors(HAUT, d)); g.translate(v.x, v.y, v.z);
      pieces.push(piece(g, poil.clone().multiplyScalar(0.8 + 0.45 * rr())));
    }
  }

  // ── la barbe : le bas du visage décalé, au bord net ; la moustache rejoint la barbe aux coins de la bouche ──
  const barbe = (ep, c) => pieces.push(piece(nappe(surface, { a0: 0.2, a1: Math.PI - 0.2, na: Math.round(naC * 0.5), nt: Math.round(ntC * 0.6), haut: hautBarbe, bas: () => -1,
    ep: (t, a, y) => ep * (1 + 0.25 * bosses(a, y, 30)) * Math.min(1, Math.sqrt(t / 0.1)) * lisse(s_(a), 0.2, 0.32) * (1 - 0.92 * Math.max(0, 1 - ((y + 0.56) / 0.11) ** 2) * Math.max(0, 1 - (Math.cos(a) / 0.3) ** 4)),
    couleur: (x, y, a, cc) => cc.copy(c).multiplyScalar(0.8 + 0.35 * bosses(a, y, 30)) })));
  const moustache = (ep, c) => pieces.push(piece(nappe(surface, { a0: DEMI - 0.36, a1: DEMI + 0.36, na: fin ? 20 : 10, nt: fin ? 6 : 4, haut: (a) => -0.385 - 0.5 * Math.cos(a) ** 2, bas: (a) => -0.5 - 0.9 * Math.cos(a) ** 2,
    ep: (t) => ep * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)), couleur: c })));
  if (A.barbe === 'courte') { const c = poil.clone().lerp(peau, 0.1); barbe(0.03, c); moustache(0.032, c); }
  else if (A.barbe === 'pleine') { barbe(0.1, poil); moustache(0.06, poil); }
  else if (A.barbe === 'bouc') {
    moustache(0.045, poil);
    pieces.push(piece(nappe(surface, { a0: DEMI - 0.4, a1: DEMI + 0.4, na: 14, nt: 10, haut: () => -0.64, bas: () => -1, ep: (t, a) => 0.065 * Math.sin(Math.PI * Math.min(1, t * 1.2 + 0.1)) * Math.cos((a - DEMI) * 3.6), couleur: poil })));
  }

  const geo = mergeGeometries(pieces, false);
  for (const p of pieces) p.dispose();
  geo.translate(0, 0.82 * T.L, 0.08); // l'origine à la base du crâne
  const mat = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0 }), 'peau');
  mat.roughness = 0.66; // de la pâte : mate, à peine satinée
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
    peau: new THREE.Color(PEAUX[A.peau]), elle: !!A.elle,
  };
}
