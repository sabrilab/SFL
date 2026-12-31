// Le « personnage Bola » (23/12/2026, Bola : « un système de caractère qui permettra de faire tous les autres […] à partir d'une
// photo, déduire les traits […] qu'on pourra toujours modifier »). Un seul modèle pour tous (joueur-sculpte.js) ; ce module en fait
// quelqu'un, à partir de son apparence (tete-pate.js, SCHEMA_APPARENCE) : les couleurs, la coupe, la barbe et les lunettes sont des
// pièces à poser ; la forme du visage, le nez, la bouche… sont une même déformation, appliquée à la tête et à tout ce qu'elle porte ;
// la carrure élargit le corps et la tenue, autour des os. Tout est fait une fois, au chargement : rien par image.
import { FORME_MOYENNE } from './forme-moyenne.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { normaliserApparence, MESURES } from './tete-pate.js';
import { GRILLE } from './visage-photo.js';
import { POINTS } from './visage-points.js';

/** Les teintes du personnage, dans l'ordre de PEAUX, TEINTES_CHEVEUX et YEUX (tete-pate.js) : les mêmes, vues sous nos lampes. */
const PEAU = ['#dfb79d', '#cb9d7f', '#b68665', '#8f6044', '#694531', '#472e24'], POIL = ['#1a1513', '#2e2119', '#4a3120', '#85552d', '#c79d5c', '#9b9994'], IRIS = ['#3a2212', '#5a3418', '#7d5722', '#5f7a3c', '#4f86a6', '#7f8f9c'];
/** Les barbes qui sont des volumes ; l'ombre, elle, est une teinte de la peau. */
const VOLUMES = new Set(['courte', 'pleine', 'bouc']);

/** La peau relevée sur la photo (linéaire), à mi-chemin de la teinte choisie : l'exposition d'une photo ne dit pas tout. */
const lineaire = (h) => [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const teinteVraie = (p, teinte) => { const t = lineaire(teinte); return '#' + p.map((x, k) => { const v = Math.max(0.012, Math.min(0.75, Math.sqrt(x * [0.98, 0.98, 0.88][k] * t[k]))); return Math.round(255 * (1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0'); }).join(''); };
/** Ce qu'il faut pour bâtir ce joueur : ses couleurs, ses pièces, son apparence remise dans les bornes. */
/** (25/12, le jury) Les peaux foncées perdaient leur modelé dans le noir : leur teinte est relevée, d'autant plus qu'elle est sombre ; les claires ne bougent pas. */
function eclaircir(teinte) {
  const c = new THREE.Color(teinte), l = 0.21 * c.r + 0.72 * c.g + 0.07 * c.b, k = 1 + 0.55 * (1 - lisse(l, 0.05, 0.24)); return `#${c.multiplyScalar(k).getHexString()}`;
}
export function reglages(apparence) {
  const A = normaliserApparence(apparence); return { A, peau: eclaircir(A.photo ? teinteVraie(A.photo.peau, PEAU[A.peau]) : PEAU[A.peau]), poil: POIL[A.teinteCheveux], iris: IRIS[A.yeux] };
}

const lisse = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const VISAGES = {
  ovale: { l: 1, L: 1, mach: 1, menton: 1, joues: 0 }, rond: { l: 1.045, L: 0.95, mach: 1.07, menton: 1.06, joues: 0.6 }, carre: { l: 1.02, L: 0.98, mach: 1.10, menton: 1.14, joues: 0.1 },
  long: { l: 0.955, L: 1.09, mach: 0.97, menton: 0.97, joues: -0.5 }, coeur: { l: 1.02, L: 1.01, mach: 0.90, menton: 0.84, joues: -0.1 }, losange: { l: 1.0, L: 1.03, mach: 0.93, menton: 0.88, joues: -0.5 },
};
// du repère de la tête (m, l'origine à l'os, les yeux à 9,8 cm) à la pose de liaison du corps : les mesures de tools/bola27/blender/joueur.py
export const ECHELLE = 0.86 * 1.25, HAUT = 1.50 + (1.5625 - 1.50) * 1.25 - 0.030, AVANT = 0.012 * 0.25;
const YEUX_Y = 0.098, MENTON_Y = -0.028;

/** Le centre de l'œil, de son côté (repère de la tête) : il y tourne (visage-bola.js). */
export const OEIL = [0.0338, 0.0985, 0.0800];
/**
 * Le vrai visage (23/12, Bola : « on reconnaît même pas la vraie tête des gens »). Ce que la photo mesure, en écarts au visage moyen de la
 * SFL, en millièmes de l'écart entre les yeux ; l'ordre est celui de MESURES (tete-pate.js). Les hauteurs vont vers le haut depuis les
 * yeux, les largeurs sont des demi-largeurs. Une seule déformation lisse : tout ce que la tête porte suit.
 */
const D = 0.0676, NIV = [-0.075, -0.030, 0.0235, 0.046, 0.0985, 0.160, 0.215], LARG = [-0.060, -0.020, 0.0235, 0.052, 0.0985, 0.150, 0.215];
const courbe = (X, Y) => (x) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x < X[i]) { const t = (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[i - 1] + (Y[i] - Y[i - 1]) * t * t * (3 - 2 * t); } return Y[Y.length - 1]; };
const CARICATURE = 0.90; // (23/12, passe 5) un personnage se reconnaît à ce qu’il a de fort : chaque écart est appuyé
function mesures(M, globe) {
  const m = Object.fromEntries(MESURES.map((k, i) => [k, ((M[i] ?? 0) / 1000) * D * CARICATURE])), haut = courbe(NIV, [0, m.mentonY, m.boucheY, m.nezY, 0, m.front, m.front * 0.7]), large = courbe(LARG, [0, m.lMenton, m.lBouche, m.lNez, m.lOeil, m.lOeil * 0.8, m.lOeil * 0.5]);
  const pres = (x, y, z, cx, cy, cz, rx, ry, rz) => 1 - lisse(Math.hypot((Math.abs(x) - cx) / rx, (y - cy) / ry, (z - cz) / rz), 0.3, 1);
  return (p) => {
    const [x, y, z] = p, X = Math.abs(x), s = x < 0 ? -1 : 1, av = lisse(z, -0.055, 0.035); let nx = X, ny = y, nz = z, k;
    // l'œil : sa place, sa largeur, son ouverture, sa pente
    k = pres(x, y, z, 0.0338, 0.0985, 0.088, 0.027, 0.021, 0.034); nx += m.oeilX * k; if (!globe) { nx += (X - 0.0338) * (m.oeilL / 0.0165) * k; ny += (y - 0.0985) * (m.oeilO / 0.0062) * k; } ny += (X - 0.0338) * (m.oeilT / 0.0165) * k;
    if (!globe) {
      // le sourcil et son arcade : la tête, le milieu, la queue
      k = pres(x, y, z, 0.035, 0.1165, 0.092, 0.036, 0.0165, 0.045); ny += k * (X < 0.036 ? m.sourcilI + (m.sourcilY - m.sourcilI) * lisse(X, 0.012, 0.036) : m.sourcilY + (m.sourcilE - m.sourcilY) * lisse(X, 0.036, 0.060));
      // le nez : les ailes, l'arête, la pointe
      k = pres(x, y, z, 0, 0.053, 0.120, 0.030, 0.021, 0.036); nx += X * (m.nezL / 0.0175) * k; nz += 0.35 * m.nezL * k; k = pres(x, y, z, 0, 0.082, 0.112, 0.020, 0.028, 0.030); nx += X * (m.pontL / 0.0085) * k;
      // la bouche et les lèvres
      k = pres(x, y, z, 0, 0.0235, 0.104, 0.046, 0.024, 0.040); nx += X * (m.boucheL / 0.0275) * k; ny += (y > 0.0245 ? (y - 0.0245) * (m.levreH / 0.0072) : (y - 0.0245) * (m.levreB / 0.0105)) * k; nz += 0.30 * (m.levreH + m.levreB) * k; ny += m.coin * k * lisse(X, 0.010, 0.027);
    }
    nx += large(y) * lisse(X, 0.012, 0.062) * (0.45 + 0.55 * av); ny += haut(y) * (y > 0.0985 ? 1 : lisse(z, -0.03, 0.05));
    p[0] = s * Math.max(0, nx); p[1] = ny; p[2] = nz;
  };
}

/** Entre deux points de la grille, une courbe qui passe par eux sans se casser (Catmull-Rom) : des droites laissaient un pli sur la pommette. */
const poids = (t) => [t * (-0.5 + t * (1 - 0.5 * t)), 1 + t * t * (1.5 * t - 2.5), t * (0.5 + t * (2 - 1.5 * t)), t * t * (0.5 * t - 0.5)], borne = (i, n) => Math.max(0, Math.min(n - 1, i));
/** De combien les traits s'éloignent de la moyenne, en plus de la photo. */
const CARACTERE = 0.10; // (24/12, « c'est pas encore ça ») 0,85 grossissait les nez et creusait les joues : la caricature
/** (25/12, Bola : « Snow est plus harmonieux », « ça fait grotesque ») Combien les grandes proportions sont appuyées, et combien les plans du visage sont taillés : des volumes simples et pleins. */
const ELAN = 0.45, RELIEF = 0.42;
/** La forme prise sur la photo (visage-photo.js, formeDe) : chaque endroit de la tête suit le point du visage le plus proche. */
function moule(forme, globe) {
  const G = forme.map((v, i) => { const e = v - FORME_MOYENNE[i]; return v + (CARACTERE * e) / (1 + Math.abs(e) / 16); }); // (4 mm d'écart : la moitié de l'élan)
  const { nx, ny, x0, x1, y0, y1, pas } = GRILLE, lire = (x, y, o) => { const u = Math.max(0, Math.min(nx - 1.001, ((x - x0) / (x1 - x0)) * (nx - 1))), v = Math.max(0, Math.min(ny - 1.001, ((y - y0) / (y1 - y0)) * (ny - 1))), i = u | 0, j = v | 0, a = poids(u - i), b = poids(v - j); for (let k = 0; k < 3; k++) { let t = 0; for (let q = 0; q < 4; q++) for (let r = 0; r < 4; r++) t += a[r] * b[q] * G[(borne(j + q - 1, ny) * nx + borne(i + r - 1, nx)) * 3 + k]; o[k] = t * pas; } return o; }, d = [0, 0, 0], e = [0, 0, 0];
  // (24/12, « les types de visages ») les grandes proportions de chacun, face à la moyenne des joueurs : mâchoire, joues, nez, menton. Une seule valeur par trait, la même des deux côtés : on les appuie sans grossir les défauts de la photo
  const ecart = (x, y, k) => { const i = borne(Math.round(((x - x0) / (x1 - x0)) * (nx - 1)), nx), j = borne(Math.round(((y - y0) / (y1 - y0)) * (ny - 1)), ny), n = (j * nx + i) * 3 + k; return (forme[n] - FORME_MOYENNE[n]) * pas; }, large = (x, y) => (ecart(x, y, 0) - ecart(-x, y, 0)) / 2, cloche = (v, g, l) => ELAN * g * v * Math.exp(-((v / l) ** 2)), large2 = (v, g) => cloche(v, g, 0.0050) - 1.25 * Math.max(0, v - 0.0050); // (l'écart ordinaire, 1 à 4 mm, est poussé franchement ; au-delà de 5 mm de plus en largeur, c'est la photo qui se trompe : on revient)
  const fort = globe ? null : { mach: large2(large(0.050, 0.005), 1.9) - 2.6 * Math.max(0, large(0.050, 0.005) - Math.max(0, large(0.0625, 0.057)) - 0.0015), joue: large2(large(0.0625, 0.057), 1.5), nez: cloche(large(0.0125, 0.057), 2.6, 0.0025), long: cloche(ecart(0, 0.044, 1), 0.75, 0.0060), menton: cloche(ecart(0, -0.034, 1), 1.5, 0.0080), front: cloche(large(0.055, 0.110), 1.2, 0.0035) };
  // (une mâchoire plus large que les joues : la photo est de biais, on la ramène)
  const appuyer = (p, X, Y, Z, s) => { const av = lisse(Z, -0.020, 0.040), n = Math.exp(-((X / 0.026) ** 4 + ((Y - 0.055) / 0.021) ** 2)) * lisse(Z, 0.070, 0.095);
    p[0] += s * (lisse(X, 0.010, 0.050) * av * (fort.mach * Math.exp(-(((Y - 0.002) / 0.030) ** 2)) + fort.joue * Math.exp(-(((Y - 0.060) / 0.030) ** 2)) + fort.front * Math.exp(-(((Y - 0.115) / 0.022) ** 2))) + fort.nez * n * Math.min(1, X / 0.0165));
    p[1] += fort.long * n + fort.menton * lisse(0.012 - Y, 0, 0.034) * lisse(Z, 0.0, 0.050) * lisse(Y, -0.080, -0.045); };
  return (p) => { if (globe) { const c = p[0] < 0 ? -1 : 1; lire(c * OEIL[0], OEIL[1], d); p[0] += d[0]; p[1] += d[1]; p[2] += d[2] * 0.5; return; }
    const av = lisse(p[2], -0.055, 0.045), Xa = Math.abs(p[0]), Ya = p[1], Za = p[2], sa = p[0] < 0 ? -1 : 1; lire(p[0], p[1], d);
    // (24/12, passe 13) la bouche est droite : la photo est souvent un peu tournée, et tout le monde souriait du même côté
    { const m = 0.5 * 0.88 * Math.exp(-((p[0] / 0.046) ** 4 + ((p[1] - 0.022) / 0.034) ** 4)); if (m > 0.01) { lire(-p[0], p[1], e); d[0] += (-e[0] - d[0]) * m; d[1] += (e[1] - d[1]) * m; d[2] += (e[2] - d[2]) * m; } }
    { // (passe 9, « les types de visages ») le contour va plus loin que la photo : un visage rond est franchement rond, un long franchement long
      const c = p[0] < 0 ? -1 : 1, plus = (e, k) => (k * e) / (1 + Math.abs(e) / 0.013), bord = 0.75 * lisse(Math.abs(p[0]), 0.030, 0.062) * lisse(0.135 - p[1], 0, 0.045);
      d[0] += c * bord * plus(c * d[0] - 0.0022 * lisse(0.085 - p[1], 0, 0.03), 0.15); d[1] += lisse(0.030 - p[1], 0, 0.040) * plus(d[1] + 0.003, 0.35); } p[0] += d[0] * (0.35 + 0.65 * av); p[1] += d[1] * lisse(p[2], -0.03, 0.05); p[2] += d[2] * lisse(p[2], 0.0, 0.06); appuyer(p, Xa, Ya, Za, sa); };
}
const BARBE_COURTE = 0.0060; // de combien le bas de la barbe remonte (m)
const EPAIS = { pleine: 0.0080, courte: 0.0030, bouc: 0.0025 };
/**
 * (23/12, passe 8) Les plans du visage, comme sur ses images : pommette en avant, joue creusée dessous, arcade et orbite, arête du nez,
 * pli sous la lèvre, menton. Une bosse par ligne : où (x, y), sur combien (x, y), de combien (x, y, z), en millimètres. Le même modelé pour
 * tous, posé avant la forme de la photo : la ressemblance ne change pas.
 */
const PLANS = [
  [54, 71, 16, 11, 1.2, 0.6, 2.4], [50, 43, 16, 15, -2.0, 0, -1.4], // la pommette, le creux de la joue
  [31, 118, 17, 6, 0, -0.5, 2.6], [15.5, 101, 5.5, 8, 0, 0, -2.6], [66, 114, 13, 22, -0.8, 0, -0.2], // l'arcade, le coin de l'œil, la tempe
  [11.5, 80, 4.5, 14, -0.9, 0, -2.0], [0, 80, 5, 17, 0, 0, 1.4], [22, 55, 5, 6, 0, 0, -1.8], // les flancs du nez, son arête, le pli de l'aile
  [13, 38.5, 15, 5.5, 0, 0, -1.2], [0, 30.5, 27, 7.5, 0, 0, -2.4], // entre le nez et la lèvre : à plat, plus de coussin
  [0, 9.5, 17, 5, 0, 0, -2.0], [0, -14, 15, 11, 0, -1.2, 2.6], [30, -13, 11, 11, -1.4, 0, -1.2], [60, 4, 10, 14, 0.4, -0.6, 0.2], // sous la lèvre, le menton, l'angle de la mâchoire
].map((l) => l.map((v) => v / 1000));
/** Le nez se raccourcit d'autant plus qu'il est long sur la photo (sa base face aux yeux) ; un nez déjà court ne bouge presque pas. */
function nezCourt(forme) {
  const { nx, ny, y0, y1, pas } = GRILLE, dy = (y) => { const v = ((y - y0) / (y1 - y0)) * (ny - 1), j = v | 0, u = v - j, n = (k) => forme[(k * nx + (nx >> 1)) * 3 + 1] * pas; return n(j) * (1 - u) + n(j + 1) * u; };
  return Math.min(1.1, Math.max(0.12, (0.0045 - dy(0.047) + dy(0.098)) / 0.0060));
}
function sculpter(p, nez) {
  const X = Math.abs(p[0]), Y = p[1], av = lisse(p[2], 0.0, 0.045), s = Math.sign(p[0]); if (!av) return; let a = 0, b = 0, c = 0;
  for (const [cx, cy, rx, ry, dx, dy, dz] of PLANS) { const k = Math.exp(-(((X - cx) / rx) ** 2) - ((Y - cy) / ry) ** 2); a += k * dx; b += k * dy; c += k * dz; } a *= RELIEF; b *= RELIEF; c *= RELIEF;
  p[0] += s * a * av * lisse(X, 0, 0.006); p[1] += b * av; p[2] += c * av;
  // (24/12) le nez plus court, mesuré sur ses images (de l'œil à sa base : 0,65 fois l'écart des yeux, pas 0,82), les narines moins ouvertes
  { const n = Math.exp(-((X / 0.0235) ** 4) - ((Y - 0.0470) / (Y < 0.047 ? 0.0095 : 0.0190)) ** 2) * lisse(p[2], 0.070, 0.092) * nez; if (n > 0.01) { p[1] += 0.0068 * n; p[0] -= p[0] * 0.05 * n; p[2] -= 0.0012 * n; } }
  // (24/12) la base du nez se couche : la pointe descend, l'arrière remonte ; de face on ne voit plus dans les narines, comme sur ses images
  { const n = Math.exp(-((X / 0.0215) ** 4) - ((Y - 0.0500) / (Y < 0.05 ? 0.0100 : 0.0130)) ** 2) * lisse(p[2], 0.074, 0.086); p[1] -= 0.42 * n * Math.max(-0.010, Math.min(0.010, p[2] - 0.0920)); }
  // (24/12, vu de profil) le nez dépasse moins et sa pointe s'arrondit
  { const n = Math.exp(-((X / 0.0230) ** 4)) * lisse(Y, 0.034, 0.044) * (1 - lisse(Y, 0.058, 0.100)), e = p[2] - 0.1020; if (e > 0) p[2] -= n * e * 0.26 * lisse(e, 0.0, 0.010); }
  // (24/12) des lèvres équilibrées, comme sur ses images : celle du haut plus pleine, celle du bas moins lourde, surtout vers les coins
  const m = Math.exp(-((X / 0.0250) ** 4)) * lisse(p[2], 0.065, 0.085), f = (u) => u * Math.exp((1 - u * u) / 2); if (m > 0.01) p[1] += m * (Y > 0.0236 ? 0.0014 * f((Y - 0.0236) / 0.0080) : (0.0036 - 0.0022 * Math.exp(-(((X - 0.0135) / 0.0065) ** 2))) * f((0.0236 - Y) / 0.0088));
}
/** (24/12, à côté de ses images) Le cou s'évase vers les épaules, ses deux muscles descendent de l'oreille au creux du col ; la mâchoire s'affine vers le menton. */
function galber(p) {
  const s = Math.sign(p[0]) || 1, X = Math.abs(p[0]), Y = p[1], Z = p[2], bas = lisse(-0.018 - Y, 0, 0.110) * (1 - lisse(Z, 0.045, 0.068));
  if (Y < -0.005) { // le cou : du haut (0.056, −0.012, −0.012) au creux (0.010, −0.112, 0.040)
    const t = Math.min(1, Math.max(0, (-0.012 - Y) / 0.100)), dx = X - (0.056 - 0.046 * t), dz = Z - (-0.012 + 0.052 * t), dehors = lisse(-0.018 - Y, 0, 0.018), k = Math.exp(-(dx * dx + dz * dz) / 0.00040) * dehors, l = Math.hypot(X, Z + 0.02) || 1;
    const creux = Math.exp(-((X / 0.009) ** 2) - ((Y + 0.112) / 0.020) ** 2) * lisse(Z, 0, 0.02);
    p[0] += s * ((0.0070 * k * X) / l + X * 0.50 * bas); p[2] += (0.0085 * k * (Z + 0.02)) / l - 0.0075 * creux; }
  const m = lisse(0.040 - Y, 0, 0.055) * lisse(Y, -0.050, -0.030) * lisse(Z, 0.005, 0.070); p[0] -= p[0] * 0.040 * m; // la mâchoire
  // (24/12, passe 11) les lignes du visage, comme taillées : la pommette avance, la joue se creuse dessous en biais jusqu'à la bouche, l'angle de la mâchoire reste net, les tempes rentrent
  const av = lisse(Z, 0.005, 0.045), os = Math.exp(-(((X - 0.058) / 0.017) ** 2) - ((Y - 0.0700 - 0.25 * (X - 0.058)) / 0.0100) ** 2) * av, joue = Math.exp(-(((X - 0.052) / 0.016) ** 2) - ((Y - 0.0340 - 0.50 * (X - 0.052)) / 0.0150) ** 2) * av;
  const angle = Math.exp(-(((X - 0.060) / 0.012) ** 2) - ((Y - 0.0040) / 0.0110) ** 2) * lisse(Z, -0.010, 0.020), tempe = Math.exp(-(((X - 0.064) / 0.012) ** 2) - ((Y - 0.1200) / 0.0160) ** 2) * av;
  p[0] += RELIEF * s * (0.0030 * os - 0.0024 * joue - 0.0010 * angle - 0.0006 * tempe); p[2] += RELIEF * (0.0026 * os - 0.0018 * joue);
  // (25/12, « Snow est plus harmonieux ») la joue : un seul volume rond sous l'œil, qui prend la lumière, puis descend sans creux jusqu'à la mâchoire
  { const j = Math.exp(-(((X - 0.043) / 0.0210) ** 2) - ((Y - 0.0600) / (Y > 0.0600 ? 0.0170 : 0.0260)) ** 2) * lisse(Z, 0.020, 0.055); p[2] += 0.0080 * j; p[0] += s * 0.0010 * j; }
  // (24/12, « la modélisation », vu en terre) la ligne de la mâchoire, de l'oreille au menton : un bord franc, et le cou qui rentre dessous ;
  // l'os de la joue file jusqu'à l'oreille, le creux dessous ; la tempe se creuse : le côté du visage n'est plus un seul plan
  { const long = lisse(Z, -0.026, -0.008), d = Y - (0.020 - 0.054 * Math.min(1, Math.max(0, (Z + 0.016) / 0.090)) ** 0.80), cote = lisse(X, 0.014, 0.034);
    const bord = Math.exp(-(((d - 0.006) / 0.0085) ** 2)) * long * cote, sous = lisse(-d, -0.002, 0.016) * (1 - lisse(-d, 0.026, 0.074)) * lisse(Z, -0.046, -0.012) * (1 - lisse(Z, 0.036, 0.066)) * cote;
    const sillon = Math.exp(-(((Z + 0.026) / 0.0120) ** 2)) * lisse(Y, 0.004, 0.020) * (1 - lisse(Y, 0.028, 0.040)) * cote;
    const derriere = lisse(-0.015 - Z, 0, 0.018) * (1 - lisse(-0.017 - Z, 0.006, 0.066)) * lisse(Y, -0.075, -0.010) * (1 - lisse(Y, 0.016, 0.046)) * cote; // (24/12, passe 16, vu de profil) la branche de la mâchoire, sous l'oreille : le cou passe derrière elle
    const l2 = lisse(Z, -0.026, -0.006) * (1 - lisse(Z, 0.040, 0.066)) * cote, arcade = Math.exp(-(((Y - 0.0735) / 0.0085) ** 2)) * l2, creux = Math.exp(-(((Y - 0.0440) / 0.0170) ** 2)) * l2, tempeC = Math.exp(-(((Y - 0.1130) / 0.0190) ** 2)) * lisse(Z, -0.012, 0.012) * (1 - lisse(Z, 0.045, 0.066)) * cote;
    const fin = 0.12 * Math.max(0, X - 0.030) * lisse(0.016 - Y, 0, 0.040) * lisse(Z, -0.012, 0.014); // (vers le menton, elle s'affine sans coin)
    p[0] += s * (0.0022 * bord - 0.0022 * derriere - fin - 0.0058 * sous - 0.0018 * sillon + RELIEF * (0.0018 * arcade - 0.0020 * creux - 0.0020 * tempeC)); }
  // (24/12, passe 15, de face) le menton large et plat de ses images, à la place d'un coin
  { const k = lisse(0.010 - Y, 0, 0.022) * lisse(Y, -0.062, -0.040) * lisse(Z, 0.030, 0.062); p[0] *= 1 + 0.15 * k * (1 - lisse(X, 0.026, 0.050)); }
  // (24/12, passe 16) la mâchoire carrée de ses images : le bas du visage presque aussi large que la joue, l'angle sous l'oreille bien posé
  p[0] += s * 0.0056 * Math.exp(-(((Y - 0.018) / 0.030) ** 2)) * lisse(Z, -0.030, -0.006) * (1 - lisse(Z, 0.052, 0.076)) * lisse(X, 0.018, 0.042);
  { const c = 0.0050 * Math.exp(-(((X - 0.038) / 0.015) ** 2) - ((Y + 0.010) / 0.014) ** 2) * lisse(Z, 0.030, 0.056); p[0] += s * c * 0.75; p[2] += c * 0.65; } // (24/12, vu de trois quarts) plus d'encoche entre le menton et l'angle de la mâchoire
  // l'arcade avance au-dessus de l'œil, l'orbite se creuse à côté du nez : le regard a une ombre à lui, comme sur ses images
  { const f = lisse(Z, 0.040, 0.062), arc = Math.exp(-(((Y - 0.1010 + 0.10 * Math.max(0, X - 0.034)) / 0.0085) ** 2)) * lisse(X, 0.004, 0.016) * (1 - lisse(X, 0.046, 0.062)) * f, coin = Math.exp(-(((X - 0.0165) / 0.0065) ** 2) - ((Y - 0.0880) / 0.0085) ** 2) * f;
    p[2] += 0.0016 * arc - 0.0016 * coin; }
  // (24/12, passe 18, vu de trois quarts) l'os de la tempe passe devant l'œil : son coin ne dépasse plus du visage
  { const h = Math.exp(-(((Y - 0.0880) / (Y > 0.0880 ? 0.0190 : 0.0420)) ** 2)) * lisse(Z, 0.018, 0.040), b = h * lisse(X, 0.046, 0.057); p[0] += s * 0.0046 * b * (1 - lisse(X, 0.070, 0.084)); p[2] += 0.0050 * b; }
  // (24/12, passe 21, vu en terre) le cou d'un sportif : presque aussi large que la mâchoire de face, plus épais de profil ; il rejoint sa taille d'avant au ras du col
  { const k = lisse(0.006 - Y, 0, 0.024) * (1 - lisse(-0.022 - Y, 0, 0.032)) * (1 - lisse(Z, 0.040, 0.062)); p[0] += p[0] * 0.12 * k; p[2] += (Z + 0.02) * 0.07 * k; }
  // le bout du nez : une boule, et des ailes plus pleines
  { const f = lisse(Z, 0.074, 0.088), boule = Math.exp(-(((X - 0.0070) / 0.0090) ** 2) - ((Y - 0.0540) / 0.0095) ** 2) * f, aile = Math.exp(-(((X - 0.0150) / 0.0060) ** 2) - ((Y - 0.0490) / 0.0075) ** 2) * lisse(Z, 0.066, 0.078);
    p[0] += s * (0.0026 * boule * Math.min(1, X / 0.005) + 0.0024 * aile); p[2] += 0.0020 * boule - 0.0022 * Math.exp(-((X / 0.012) ** 2) - ((Y - 0.0440) / 0.0045) ** 2) * f; }
  p[0] *= 1 - 0.045 * lisse(Y, 0.128, 0.195) * lisse(X, 0.0, 0.05); // (le haut du crâne s'arrondit de face, plus de coins)
  // (24/12, passe 14, vu de trois quarts) la bouche suit l'arrondi des dents : ses coins reculent, les lèvres sortent moins ; la joue reste pleine à côté
  const bouche = Math.exp(-(((Y - 0.0225) / 0.0165) ** 2)) * lisse(Z, 0.055, 0.080); p[2] -= (0.0042 + 0.0044 * lisse(X, 0.006, 0.030) * (1 - lisse(X, 0.034, 0.052))) * bouche;
}
/** Les traits : la même déformation pour la peau, les cheveux, la barbe, les sourcils et les lunettes. p : un point du repère de la tête. */
/** (24/12) L'air de chacun au repos, tiré de son visage et toujours le même : sourire, côté du sourire, sourcils, yeux. De −1 à 1. */
/** (30/12, tous les juges, à chaque passe : « des sourcils collés ») Le sourcil n'est plus une pièce : des poils peints sur la peau (joueur-sculpte.js). Celui de chacun : épaisseur, arc, tête plus ou moins basse, densité. */
export function sourcilDe(A) {
  const lu = A.photo?.sourcils, m = A.photo ? humeur(A.photo.forme) : { arc: 0, front: 0 }, large = lu ? lu.slice(0, 4).reduce((s, v) => s + v / 400, 0) : 1;
  return [Math.max(0.98, Math.min(1.20, (0.93 + 0.4 * (A.sourcils - 0.2)) * Math.max(0.90, Math.min(1.14, large ** 0.35)))), m.arc, m.front, Math.max(0.86, Math.min(1, 0.95 + 0.12 * (A.sourcils - 0.1)))];
}
function humeur(forme) {
  let h = 2166136261; for (const c of JSON.stringify(forme ?? '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const n = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) ^ (h >>> 13); h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
  return { sourire: n(), biais: n(), front: n(), arc: n(), oeil: n() };
}
/**
 * (24/12, à côté de ses images) Son visage quand on le regarde de près, dans « Ton joueur » et sur sa fiche : les neuf nombres de VISAGE
 * (visage-bola.js) et les deux travers. Un tiers sourit à pleines dents, un tiers bouche fermée, un tiers prend l'air sûr de lui ;
 * toujours le même chez un même joueur.
 */
export function airDePres(forme) {
  const h = humeur(forme), k = (h.sourire + 1) * 1.5, dents = Math.max(0, k - 2.5) /* (29/12, l'image de l'objectif : des visages calmes, bouche fermée) un sur six seulement montre ses dents */, sur = Math.max(0, 1 - k), rit = lisse(dents, 0.15, 0.45), m = (a, b, t) => a + (b - a) * t;
  return { v: [0.028 * rit, m(m(0.32, 0.46, Math.min(1, k / 2)), 0.28, sur) + 0.38 * rit, -0.16 + 0.66 * rit, m(0.18, 0.08, sur) + 0.10 * h.front + 0.34 * rit, 0.18 + 0.22 * h.arc, 0.05 + 0.08 * sur, m(0.24, 0.80, rit) + 0.06 * h.oeil, 0, 0], travers: [0, (0.01 + 0.05 * sur) * Math.sign(h.arc) + 0.02 * h.arc] /* (26/12, jury 78) les lèvres se ferment au repos : deux fentes noires tordaient la bouche ; (« bouche de travers ») la bouche droite, un sourcil à peine */ };
}
/**
 * (24/12, « les traits sont pas reconnus ») La justesse : une fois tous les traits posés, la bouche et le menton sont ramenés aux proportions
 * de la photo. Les points du lecteur de visage passent par la même déformation ; on mesure, et on corrige l'écart. Chaque ligne : les deux
 * points, puis de la grille de la photo à la vraie photo (la pente, la moyenne de la grille, celle des photos), relevé sur 42 joueurs.
 */
const JUSTE = { bouche: [61, 291, 1.225, 0.583, 0.575], philtre: [2, 0, 1.365, 0.198, 0.196], bas: [2, 152, 0.964, 0.824, 0.860] };
function justesse(forme, f) {
  const { nx, ny, x0, x1, y0, y1, pas } = GRILLE, borner = (v, a, b) => Math.max(a, Math.min(b, v)), base = (i) => POINTS[i].map((v) => v / 1e4), loin = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const photo = (i) => { const b = base(i), u = borner(((b[0] - x0) / (x1 - x0)) * (nx - 1), 0, nx - 1.001), v = borner(((b[1] - y0) / (y1 - y0)) * (ny - 1), 0, ny - 1.001), c = u | 0, l = v | 0, g = (m, n, k) => forme[(n * nx + m) * 3 + k]; return b.map((z, k) => z + pas * ((g(c, l, k) * (1 - u + c) + g(c + 1, l, k) * (u - c)) * (1 - v + l) + (g(c, l + 1, k) * (1 - u + c) + g(c + 1, l + 1, k) * (u - c)) * (v - l))); };
  const jeu = (i) => { const p = base(i); f(p); return p; }, yeuxP = loin(photo(33), photo(263)), yeuxJ = loin(jeu(33), jeu(263)), ecart = {};
  for (const k in JUSTE) { const [a, b, pente, mF, mP] = JUSTE[k]; ecart[k] = [(mP + 1.12 * pente * (loin(photo(a), photo(b)) / yeuxP - mF)) * yeuxJ, loin(jeu(a), jeu(b))]; } // (à peine appuyé : 1,12)
  const large = borner(1.02 * ecart.bouche[0] / ecart.bouche[1], 0.86, 1.24) - 1, monte = borner(ecart.philtre[1] - ecart.philtre[0], -0.005, 0.005), menton = borner(ecart.bas[1] - ecart.bas[0], -0.009, 0.009), fente = borner(jeu(13)[1] - jeu(14)[1] - 0.0009, -0.001, 0.0060);
  // (26/12, jury 50, les trois juges : « des lèvres énormes ») au-delà d'une lèvre pleine, on n'en garde que le tiers
  const trop = (a, b, max) => 0.68 * borner(jeu(a)[1] - jeu(b)[1] - max, 0, 0.006), haut = 1.25 * trop(0, 13, 0.0048), bas = trop(14, 17, 0.0086);
  // (26/12, jury 51, mesuré sur ses images) à hauteur de bouche, le visage fait 0,82 fois les pommettes ; le nôtre se pinçait en V, à 0,70 : l'angle de la mâchoire sort, moins chez ceux qui l'ont déjà large
  const jm = Math.abs(jeu(172)[0]), machoire = 0.0060 * (1 - lisse(jm, 0.0575, 0.0640)) - 0.0045 * lisse(jm, 0.0625, 0.0680);
  return (p) => { // p : le point de repos ; rend sa correction
    const X = Math.abs(p[0]), Y = p[1], av = lisse(p[2], 0.040, 0.078), b = av * Math.exp(-((X / 0.046) ** 4)), m = b * lisse(0.0455 - Y, 0, 0.0125) * lisse(Y, -0.012, 0.012), c = lisse(0.012 - Y, 0, 0.030) * lisse(p[2], -0.010, 0.045) * lisse(Y, -0.075, -0.030);
    const l = lisse(0.0238 - Y, 0, 0.0006) * lisse(Y, 0.0060, 0.0190) * Math.exp(-((X / 0.0235) ** 4)) * lisse(p[2], 0.070, 0.088);
    const mj = X > 0.018 ? (machoire / X) * lisse(X, 0.018, 0.045) * (1 - lisse(p[2], 0.074, 0.094)) * lisse(p[2], -0.030, 0.0) * Math.exp(-(((Y - 0.0100) / 0.0250) ** 2)) : 0;
    return [mj + large * av * Math.exp(-((X / 0.043) ** 4) - ((Y - 0.0235) / 0.0190) ** 4), monte * m + menton * c + fente * l + b * (bas * lisse(0.0225 - Y, 0, 0.0110) * lisse(Y, -0.026, 0.004) - haut * lisse(Y - 0.0249, 0, 0.0061) * (1 - lisse(Y, 0.034, 0.047)))]; };
}
/** (24/12) L'œil de chacun, mesuré sur sa photo (portrait : largeur, ouverture, pente) : la grille de la photo est trop large pour lui. */
function fendre(M) {
  if (!M) return null; const v = (i, a) => Math.max(-a, Math.min(a, M[MESURES.indexOf(i)] ?? 0)) / 1000 * D, plein = (e, plus, moins) => e * (e > 0 ? plus : moins), L = plein(v('oeilL', 16), 0.9, 0.9), O = plein(v('oeilO', 18), 0.40, 0.24) + 0.0015, T = 1.3 * v('oeilT', 12) - 0.0016; /* (24/12, à côté de ses images) l'œil presque à l'horizontale : le coin du nez pendait, tout le monde avait l'air fâché */ // (jamais endormi : on ferme moins qu'on n'ouvre)
  const avance = 0.0004 + 1.3 * Math.max(0, -O) + 1.1 * Math.max(0, -L) + 0.4 * Math.abs(T); // un œil plus petit : ses paupières passent devant le globe, qui les perçait au coin
  return (p) => {
    const X = Math.abs(p[0]), k = (1 - lisse(Math.hypot((X - 0.0338) / 0.026, (p[1] - 0.0985) / 0.0165), 0.42, 1)) * lisse(p[2], 0.050, 0.070); if (!k) return;
    const x = X - 0.0338, y = p[1] - 0.0985; p[0] = Math.sign(p[0]) * (X + x * (L / 0.0165) * k); p[1] += (y * (O / 0.0062) + x * (T / 0.0165)) * k; p[2] += avance * k; };
}
/** (24/12, à côté de ses images) Les cils : un trait fin posé sur la paupière, effilé aux deux coins. La bande du kit, épaisse, pendait sur l'œil et finissait en carré. */
function affinerCils(p) {
  const X = Math.abs(p[0]), d = X - 0.0378, h = 0.1025 - (d < 0 ? 0.0046 * (d / 0.0165) ** 2 : 0.0018 * (d / 0.009) ** 2), k = lisse(X, 0.0180, 0.0330) * (1 - 0.97 * lisse(X, 0.0400, 0.0450)); if (X > 0.0465) p[0] = Math.sign(p[0]) * (0.0465 + 0.30 * (X - 0.0465)); // (jury 34 : « un trait noir effilé, effet maquillé ») plus de virgule au coin dehors
  p[1] = h + 0.0004 + (p[1] - h) * (0.17 + 0.48 * k); p[2] += 0.0007 * lisse(X, 0.0200, 0.0280); p[2] -= 0.0022 * (1 - lisse(X, 0.0185, 0.0270));
}
/** (24/12, mesuré sur ses images) De l'œil au menton : 0,79 fois la largeur du visage, le nôtre faisait 0,88. Le bas du visage se ramasse, le cou absorbe l'écart. */
function ramasser(p) { const d = 0.0940 - p[1]; if (d > 0) p[1] += 0.078 * Math.min(d, 0.130) * lisse(d, 0, 0.030) * (1 - lisse(d, 0.132, 0.180)); }
/** (25/12, « Snow est plus harmonieux ») L'œil et sa paupière, agrandis ensemble autour du même centre : un regard ouvert et calme. */
const GRAND = 0.205; /* (à la même échelle que ses images : son iris fait 0,09 du visage, le nôtre 0,11) */ // (26/12, jury 54, deux juges sur trois : ouvrir l'œil de 12 à 15 %) 0,21 ; (26/12, jury 33, deux juges sur trois : « des yeux petits ») 0,17 avant
/** (26/12, jury 40, les trois juges : « les mêmes yeux pour tous ») l'œil de chacun, plus grand ou plus petit selon sa photo : la peau et le globe ensemble. */
const ouvert = (M) => (M ? Math.max(0.94, 1 + 0.34 * Math.tanh(0.9 * ((M[MESURES.indexOf('oeilL')] ?? 0) / 7.8 + (M[MESURES.indexOf('oeilO')] ?? 0) / 10.8) / 1.4)) : 1); // (26/12, jury 123 : des yeux presque fermés) jamais plus petit que 0,94
function agrandir(p, tout, taille = 1) {
  const X = Math.abs(p[0]), s = p[0] < 0 ? -1 : 1, k = GRAND * taille * (tout ? 1 : (1 - lisse(Math.hypot((X - OEIL[0]) / 0.052, (p[1] - OEIL[1]) / (p[1] > OEIL[1] ? 0.0460 : 0.0300)), 0.35, 1)) * lisse(X, 0.003, 0.018) * lisse(p[2], 0.045, 0.062)); if (!k) return;
  p[0] += s * (X - OEIL[0]) * k; p[1] += (p[1] - OEIL[1]) * k; p[2] += (p[2] - OEIL[2]) * k;
}
/** (26/12, mesuré sur ses images, de face) D'un œil à l'autre : 0,385 fois l'écart des oreilles, le nôtre faisait 0,42. L'œil, sa paupière et son sourcil se rapprochent du nez ensemble. */
function rapprocher(p, tout) {
  const X = Math.abs(p[0]), k = tout ? 1 : (1 - lisse(Math.hypot((X - OEIL[0]) / 0.046, (p[1] - OEIL[1] - 0.006) / 0.046), 0.40, 1)) * lisse(X, 0.002, 0.018) * lisse(p[2], 0.040, 0.062);
  p[0] -= (p[0] < 0 ? -1 : 1) * 0.0028 * k;
}
/**
 * (25/12, « ça fait grotesque », « Snow est plus harmonieux ») Notre tête sculptée est harmonieuse ; c'est la photo, prise au pied de la lettre,
 * qui l'abîmait. On part donc de la sculpture, avec les mesures de chacun (portrait), et la forme lue sur la photo n'y entre que pour une part.
 */
function traits(A, globe = false) {
  if (!A.photo) return traitsPhoto(A, globe);
  const pure = traitsPoses({ ...A, photo: null, poilPhoto: A.photo }, globe), oe = Math.min(1.16, ouvert(A.portrait)), mien = globe ? null : moulage(A.portrait), q = [0, 0, 0];
  const mele = (p, f, part) => { for (let k = 0; k < 3; k++) q[k] = p[k]; f(q); for (let k = 0; k < 3; k++) p[k] += (q[k] - p[k]) * part; };
  // (26/12, passe 59) la tête sculptée d'abord : la photo ne déforme plus rien, elle donne les mesures (yeux, nez, mâchoire, sourcils), la barbe, la peau et la coupe
  return (p) => { if (!globe) lobe(p); mele(p, (a) => agrandir(a, globe, oe), 0.7); pure(p); if (mien) { mele(p, mien, 0.35); mien.gros(p, 1); } mele(p, ramasser, 0.6); rapprocher(p, globe); if (!globe) { plans(p, EPAIS[A.barbe] && !A.photo.autreBarbe ? 1 : 0); fut(p); voute(p); if (mien) mien.type(p); } };
}
/** (26/12, jury 123 : « des oreilles en goutte », à côté de ses images) L'oreille s'arrête sous le nez : le bas remonte, le lobe s'arrondit et ne file plus vers la mâchoire. */
function lobe(p) {
  const X = Math.abs(p[0]), d = 0.092 - p[1]; if (d <= 0 || X < 0.058) return;
  const o = lisse(X, 0.0580, 0.0730) * lisse(0.034 - p[2], 0, 0.020) * lisse(p[2], -0.060, -0.030) * lisse(p[1], 0.012, 0.046);
  p[1] += 0.22 * d * o; p[2] -= 0.08 * d * o; p[0] += Math.sign(p[0]) * 0.0030 * o * lisse(d, 0.010, 0.034);
}
/** (26/12, jury 69 : « un crâne pointu et anguleux de face ») La voûte du crâne : les côtés montent droits puis tournent en rond, le sommet bombe. Les cheveux suivent. */
function voute(p) {
  const X = Math.abs(p[0]), Y = p[1];
  p[0] *= 1 + 0.085 * Math.exp(-(((Y - 0.158) / 0.026) ** 2)) * lisse(X, 0.020, 0.052);
  p[1] += 0.0060 * lisse(Y, 0.150, 0.185) * Math.exp(-((X / 0.036) ** 2));
  const h = Math.max(0, Y - 0.128); p[1] -= 0.0040 * Math.exp(-(((h - 0.036) / 0.022) ** 2)) * lisse(h, 0, 0.012) * lisse(p[2], 0, 0.040); // (26/12, jury 125 : « un front trop haut ») la ligne des cheveux descend ; le sommet garde sa hauteur (jury 126 : « un crâne aplati »)
}
/** (26/12, jury 63, les trois juges : « des crans sur le contour du cou », « le cou aussi large que la mâchoire ») Le fût du cou, de face : une seule ligne, plus étroite que la mâchoire, qui s'évase juste avant le col. */
function fut(p) {
  const X = Math.abs(p[0]), Y = p[1], k = lisse(0.012 + 0.034 * lisse(0.016 - p[2], 0, 0.020) - Y, 0, 0.030) * lisse(0.050 - p[2], 0, 0.030), b = lisse(-0.040 - Y, 0, 0.050);
  if (b) { p[0] *= 1 + 0.42 * b * lisse(X, 0.010, 0.030); p[2] += 0.006 * b * lisse(p[2], 0, 0.03); } // au creux du col, les trapèzes le remplissent : plus de trou noir de trois quarts
  if (!k) return;
  const l = 0.0496 /* (0,0452 avant que la mâchoire s'ouvre) */ + 0.0200 * lisse(-0.030 - Y, 0, 0.060) + 0.0170 * lisse(-0.046 - Y, 0, 0.032), x = Math.abs(p[0]); if (x > l) p[0] -= Math.sign(p[0]) * (x - l) * 0.86 * k;
}
/**
 * (26/12, le jury, dix-huit fois : « le même moule pour tous ») La charpente de chacun, posée en dernier, en grands volumes : mâchoire large ou
 * étroite, visage long ou court, pommettes, nez large ou fin, long ou court, menton carré ou pointu, front. Elle vient de ses mesures (portrait),
 * comparées à celles de la ligue : on garde ce qui le distingue des autres. Des formes douces et symétriques ; l'œil ne bouge pas.
 */
const LIGUE = { nezY: [0.3, 53], nezL: [0, 32], pontL: [1, 16], boucheL: [0, 33], mentonY: [0, 71], lMenton: [-1, 51], lBouche: [18, 53], lNez: [43, 58], front: [-12, 78], levreH: [0, 26], levreB: [0, 31] };
const ORL = -0.16; // (26/12, à côté de ses images) les oreilles : de face, chacune fait le cinquième du visage ; les nôtres, moitié moins
function moulage(M) {
  if (!M) return null; const z = Object.fromEntries(Object.entries(LIGUE).map(([k, [m, e]]) => { const v = ((M[MESURES.indexOf(k)] ?? 0) - m) / e; return [k, (/^nez|^pont|^bouche/.test(k) ? 2.5 : 2.05) * Math.tanh(v / 1.35)]; }));
  z.lvr = 0.5 * (z.levreH + z.levreB);
  const haut = 0.75 * Math.tanh(0.6 * z.front - 0.5 * z.mentonY + 0.3 * z.nezY), rond = 0.8 * Math.tanh(0.6 * z.lNez + 0.4 * z.lMenton - 0.4 * z.front), arcade = Math.tanh(0.5 * z.pontL - 0.5 * z.nezY + 0.4 * z.lBouche); // (le crâne de chacun : haut ou bas, large ou étroit ; l'arcade plus ou moins marquée)
  const doux = (v) => (v > 0 ? 0.46 * v : 1.15 * v), joue = doux(z.lNez), mach = doux(0.75 * z.lBouche + 0.55 * (z.lBouche - z.lNez)), // (un visage large l'est à peine plus : au-delà, les joues tombent et ça caricature)
    ment = 0.6 * z.lMenton + 0.7 * (z.lMenton - z.lBouche), long = z.mentonY > 0 ? -z.mentonY : -0.40 * z.mentonY; // (26/12, jury 34, les trois juges : « nez trop long, mâchoire démesurée ») un visage long l'est à peine, un visage court garde tout son écart
  // (26/12, jury 45, les trois juges : « un même crâne, avec des accessoires différents ») de vrais types de tête : carrée, fine, longue, courte, ronde.
  // Les mêmes mesures, mais poussées franchement d'un côté ou de l'autre au lieu de rester autour de la moyenne
  const franc = (v) => Math.tanh(1.5 * v), tM = franc(0.6 * z.lBouche + 0.5 * z.lMenton - 0.5 * z.lNez), tL = franc(0.8 * z.mentonY - 0.3 * z.lNez), tJ = franc(0.7 * z.lNez - 0.5 * z.mentonY);
  // (26/12, jury 56, les trois juges, vu en terre sans cheveux : « même nez, mêmes yeux, même arcade ») le profil du nez (busqué, droit ou retroussé), l'os de la joue, la hauteur du sourcil : trois écarts qui se lisent de trois quarts
  const prof = Math.tanh(0.8 * z.pontL + 0.5 * z.nezY - 0.6 * z.nezL), pom = Math.tanh(0.9 * (z.lNez - z.lBouche)), sour = Math.tanh(0.8 * z.front - 0.4 * z.lNez);
  // (26/12, jury 62 : « le même homme 42 fois ») les grands volumes seuls : largeur du bas, longueur, joues, crâne. Ils se poussent sans caricature, pas les traits fins
  // (26/12, jury 75, les trois juges : « le même crâne, le même nez ») le type de tête, posé en DERNIER, sur la tête finie :
  // avant, `ramasser` et `plans` ramenaient tout le monde vers la même forme. Carrée ou fine (tM), courte ou longue (tL), pleine ou creusée (tJ)
  const type = (p) => {
    const Y = p[1], X = Math.abs(p[0]), Z = p[2], s = p[0] < 0 ? -1 : 1, f = lisse(Z, -0.030, 0.020), b = lisse(0.070 - Y, 0, 0.045) * lisse(Y, -0.085, -0.045);
    const coin = Math.exp(-(((Y - 0.004) / 0.022) ** 2)) * lisse(X, 0.022, 0.046), pt = Math.exp(-(((Y + 0.030) / 0.018) ** 2)) * lisse(Z, 0.030, 0.062);
    p[0] += s * f * (tM > 0 ? 0.0036 * tM * coin : 0.082 * tM * b * X) + s * Math.min(X, 0.022) * (tM > 0 ? 0.27 : 0.15) * tM * pt;
    p[0] *= 1 + (0.105 - 0.045 * Math.max(-1, Math.min(1, z.boucheL))) * Math.exp(-((X / 0.036) ** 4) - ((Y - 0.0235) / 0.0170) ** 4) * lisse(Z, 0.050, 0.074); // (jury 96, les trois juges : « une bouche petite, pincée ») les bouches étroites s'élargissent, les larges à peine
    p[0] += s * f * (tJ > 0 ? 0.0004 : 0.0026) * tJ * Math.exp(-(((Y - 0.036) / 0.018) ** 2)) * lisse(X, 0.024, 0.044);
    p[0] -= s * f * 0.0048 * Math.max(0, tM, tJ, -tL) * Math.exp(-(((Y - 0.0240) / 0.0200) ** 2)) * lisse(X, 0.030, 0.048); // (un visage large ou court : la joue ne se remplit pas, elle gonflerait)
    p[1] -= (tL > 0 ? 0.120 : 0.068) * tL * Math.min(0.100, Math.max(0, 0.074 - Y)) * f * lisse(Y, -0.085, -0.045);
  };
  const gros = (p, part) => {
    { const Y = p[1], Z = p[2], X = Math.abs(p[0]), f = part * lisse(Z, -0.030, 0.020), J = tJ > 0 ? 0.012 * tJ : 0.050 * tJ, bas = lisse(0.066 - Y, 0, 0.050) * lisse(Y, -0.085, -0.040), jou = Math.exp(-(((Y - 0.034) / 0.026) ** 2)) * lisse(X, 0.026, 0.050);
      p[0] *= 1 + f * (bas * (tM > 0 ? 0.022 : 0.085) * tM + J * jou); // (les écarts se creusent en s'affinant : élargi, le bas du visage gonflait)
      p[1] -= (tL > 0 ? 0.062 : 0.070) * tL * Math.min(0.100, Math.max(0, 0.076 - Y)) * f * lisse(Y, -0.085, -0.040); }
    { // (26/12, jury 67 : « même nez, même crâne ») le nez entier, d'un bloc : large ou fin, long ou court
      const X = Math.abs(p[0]), Y = p[1], n = Math.exp(-((X / 0.028) ** 4)) * lisse(p[2], 0.066, 0.088);
      p[0] += p[0] * (z.nezL > 0 ? 0.130 : 0.190) * part * Math.tanh(0.8 * z.nezL) * n * Math.exp(-(((Y - 0.056) / 0.020) ** 2)); p[1] += 0.0050 * part * Math.tanh(0.8 * z.nezY) * n * Math.exp(-(((Y - 0.050) / 0.014) ** 2)); }
    { const X = Math.abs(p[0]), n = Math.exp(-((X / 0.016) ** 4)) * lisse(p[2], 0.066, 0.088); p[2] += 0.0026 * part * prof * n * Math.exp(-(((p[1] - 0.080) / 0.013) ** 2)); p[1] += 0.0030 * part * sour * Math.exp(-(((p[1] - 0.119) / 0.012) ** 2)) * lisse(p[2], 0.030, 0.062); } // (jury 73 : « même nez, même regard » : l'arête et le sourcil de chacun)
    const h = Math.max(0, p[1] - 0.128); p[1] += (haut > 0 ? 0.13 : 0.27) * part * haut * h; p[0] *= 1 + 0.074 * part * rond * lisse(p[1], 0.122, 0.160);
  };
  return Object.assign((p) => {
    { const Y = p[1], Z = p[2], X = Math.abs(p[0]), f = lisse(Z, -0.030, 0.020), bas = lisse(0.066 - Y, 0, 0.050) * lisse(Y, -0.085, -0.040), jou = Math.exp(-(((Y - 0.034) / 0.026) ** 2)) * lisse(X, 0.026, 0.050);
      p[0] *= 1 + f * (bas * (tM > 0 ? 0.050 : 0.085) * tM + 0.045 * tJ * jou);
      p[1] -= (tL > 0 ? 0.050 : 0.085) * tL * Math.min(0.100, Math.max(0, 0.076 - Y)) * f * lisse(Y, -0.085, -0.040); }
    const s = p[0] < 0 ? -1 : 1, X = Math.abs(p[0]), Y = p[1], Z = p[2], av = lisse(Z, -0.045, 0.015), gorge = lisse(Y, -0.085, -0.040), c = (y, h) => Math.exp(-(((Y - y) / h) ** 2));
    const cote = lisse(X, 0.012, 0.050) * av, nez = Math.exp(-((X / 0.024) ** 4)) * lisse(Z, 0.074, 0.092);
    p[0] += s * cote * gorge * (0.0036 * joue * c(0.058, 0.026) + 0.0054 * mach * c(0.004, 0.028)) * (1 - lisse(Y, 0.084, 0.094));
    p[0] += s * Math.min(X, 0.022) * 0.20 * ment * c(-0.028, 0.017) * lisse(Z, 0.030, 0.062);                                  // le menton, carré ou pointu
    p[0] += s * Math.min(X, 0.018) * 0.215 * Math.min(1.5, z.nezL) * nez * c(0.052, 0.012) + s * Math.min(X, 0.010) * 0.20 * z.pontL * nez * c(0.082, 0.016); // le nez : ses ailes, son arête
    { const o = lisse(X, 0.0690, 0.0760) * (1 - lisse(Math.abs(Z + 0.004), 0.040, 0.052)) * lisse(Y, 0.040, 0.050) * (1 - lisse(Y, 0.122, 0.134)); p[0] += s * ORL * (1 - 0.75 * lisse(Y, 0.088, 0.112)) * Math.max(0, X - 0.0700) * o; p[2] += 0.0050 * lisse(X, 0.0600, 0.0700) * (1 - lisse(Math.abs(Z + 0.004), 0.030, 0.056)) * lisse(Y, 0.020, 0.044) * (1 - lisse(Y, 0.126, 0.150)); /* (jury 30 : « une grande joue vide, de l'œil à l'oreille ») l'oreille avance et se décolle */ p[1] += ((Y < 0.098 ? 0.20 : -0.10) + 0.05 * rond) * (Y - 0.098) * o; const lobe = lisse(X, 0.0660, 0.0720) * (1 - lisse(Math.abs(Z + 0.006), 0.026, 0.040)) * lisse(0.0660 - Y, 0, 0.022) * lisse(Y, 0.020, 0.034); p[1] += 0.0075 * lobe; } // (26/12) le lobe s'arrondit et se détache de la mâchoire
    // (26/12, jury 32 : « mêmes yeux, même mâchoire ») les écarts d'un joueur à l'autre, une fois et demie plus grands
    // l'oreille // (le jury : des oreilles décollées et trop grandes)
    { const h = Math.max(0, Y - 0.128); p[1] += 0.19 * haut * h; p[0] *= 1 + 0.074 * rond * lisse(Y, 0.122, 0.160); }
    { const a = Math.exp(-(((X - 0.030) / 0.022) ** 2) - ((Y - 0.1190) / 0.0085) ** 2) * lisse(Z, 0.045, 0.070); p[2] += 0.0018 * arcade * a; }
    p[0] += p[0] * (z.boucheL > 0 ? 0.052 : 0.018) * z.boucheL * Math.exp(-((X / 0.036) ** 4)) * c(0.0235, 0.0150) * lisse(Z, 0.055, 0.078); // (la bouche, large ou petite)
    { const l = Math.exp(-((X / 0.036) ** 4) - ((Y - 0.0245) / 0.0190) ** 4) * lisse(Z, 0.060, 0.080), e = Math.max(0, z.lvr); p[1] -= (Y > 0.0238 ? Math.min(0.70, 0.06 + 0.37 * e) : Math.min(0.56, 0.06 + 0.28 * e)) * (Y - 0.0238) * l; p[2] -= (0.0016 + 0.0021 * Math.min(2, e)) * l; { const m = Math.min(1, Math.max(0, -z.lvr)) * l; if (Y < 0.0238) { p[1] += 0.34 * m * (Y - 0.0238); p[2] += 0.0016 * m * Math.exp(-(((Y - 0.0175) / 0.0060) ** 2)); } } /* (jury 45 : « des lèvres trop fines et plates ») */ } // (jury 41, deux juges : « la bouche avance en museau »)
    { const m = Math.exp(-((X / 0.030) ** 4) - ((Y - 0.0365) / 0.0070) ** 2) * lisse(Z, 0.066, 0.086); p[2] -= 0.0012 * m; } // (sous le nez, la lèvre se creuse) // (des lèvres très épaisses sur la photo : pleines, plus en moue)
    { // (26/12, jury 42, les trois juges : « un nez coupé à plat ») le dessous du nez : la pointe descend en rond, chaque aile remonte et s'arrondit, la base rentre
      const f = lisse(Z, 0.066, 0.084), lg = 0.0100 + 0.0016 * Math.max(0, z.nezL), pt = Math.exp(-((X / lg) ** 2) - ((Y - 0.0540) / 0.0110) ** 2) * f, al = Math.exp(-(((X - 1.75 * lg) / 0.0070) ** 2) - ((Y - 0.0520) / 0.0095) ** 2) * f;
      const q = 0.30 + 1.10 * lisse(z.nezL, 0, 1.6); p[1] += q * (-0.0030 * pt + 0.0038 * al); p[2] += q * (0.0010 * pt - 0.0030 * al); }
    { const n = Math.exp(-((X / 0.0160) ** 4)) * lisse(Z, 0.070, 0.088), m = Math.exp(-((X / 0.0200) ** 4)) * lisse(Z, 0.074, 0.092) * c(0.056, 0.012); p[2] += (prof > 0 ? 0.0040 : 0.0034) * prof * n * c(0.0790, 0.0125) - 0.0012 * prof * m; p[1] -= (prof > 0 ? 0.0024 : 0.0016) * prof * m; }
    { const o = c(0.0700, 0.0120) * lisse(X, 0.034, 0.052) * lisse(Z, -0.010, 0.026); p[0] += s * 0.0034 * pom * o; p[2] += 0.0030 * pom * o; }
    p[1] += 0.0028 * sour * c(0.1190, 0.0120) * lisse(Z, 0.030, 0.062);
    p[1] += 0.0042 * (z.nezY > 0 ? z.nezY : 0.35 * z.nezY) * nez * c(0.052, 0.013);
    p[1] -= 0.054 * long * Math.min(0.105, Math.max(0, 0.074 - Y)) * lisse(Z, -0.030, 0.030) * gorge;                              // du nez au menton : long ou court
    p[2] += 0.0028 * (ment + 0.5 * long) * c(-0.024, 0.016) * lisse(Z, 0.055, 0.085);
  }, { gros, type });
}
/**
 * (26/12, jury 59, les trois juges : « un nez trop long, trop étroit », « les joues, une paroi lisse ») Les plans du visage, les mêmes pour tous, une
 * fois la tête sculptée : le nez remonte et s'élargit aux ailes, la pommette sort, la joue se creuse dessous, l'angle de la mâchoire se marque.
 */
function plans(p, barbe = 0) {
  const s = p[0] < 0 ? -1 : 1, X = Math.abs(p[0]), Y = p[1], Z = p[2], c = (y, h) => Math.exp(-(((Y - y) / h) ** 2)), f = 1.35 * lisse(Z, -0.010, 0.030);
  const nez = Math.exp(-((X / 0.027) ** 4)) * lisse(Z, 0.066, 0.086), bas = lisse(Y, 0.0365, 0.0475) * (1 - lisse(Y, 0.058, 0.094));
  p[1] += 0.0058 * nez * bas + 0.0026 * lisse(Y, -0.034, 0.012) * (1 - lisse(Y, 0.040, 0.076)) * lisse(Z, 0.030, 0.070); // (26/12, mesuré sur ses images) de l'œil au bas du nez : 0,235 fois l'écart des oreilles, le nôtre faisait 0,27 ; la bouche suit
  p[0] -= s * 0.24 * Math.max(0, X - 0.0125) * nez * c(0.049, 0.016); // les ailes des nez larges se resserrent
  p[2] -= 0.0022 * nez * c(0.058, 0.016);
  p[0] += s * Math.min(X, 0.020) * nez * (0.10 * c(0.052, 0.013) + 0.08 * c(0.074, 0.016));
  { // (26/12, jury 79, les trois juges : « un nez pincé ») le bout en boule, les ailes rondes, et l'arête qui s'y fond
    const f = lisse(Z, 0.070, 0.086), boule = Math.exp(-((X / 0.0125) ** 2) - ((Y - 0.0570) / 0.0095) ** 2) * f, aile = Math.exp(-(((X - 0.0145) / 0.0060) ** 2) - ((Y - 0.0530) / 0.0080) ** 2) * f;
    p[0] += s * (0.0004 * boule * Math.min(1, X / 0.006) + 0.0014 * aile); p[2] -= 0.0014 * boule; p[1] += 0.0010 * boule;
    // (jury 89, les trois juges : « un bout carré ») vu de face, le dessous du nez dessine un arc : le milieu descend, les ailes remontent
    const o = f * lisse(Y, 0.0400, 0.0460) * (1 - lisse(Y, 0.0540, 0.0680)); p[1] += o * (0.0026 * lisse(X, 0.006, 0.0165)); }
  p[1] += (0.0033 + 0.0004 * Math.exp(-(((X - 0.0260) / 0.0070) ** 2))) * Math.exp(-(((X - 0.0325) / 0.0165) ** 4)) * lisse(Y, 0.0990, 0.1040) * (1 - lisse(Y, 0.1060, 0.1160)) * lisse(Z, 0.050, 0.066); // la paupière du haut découvre l'iris
  p[1] += 0.0026 * Math.exp(-(((X - 0.0285) / 0.0085) ** 2)) * c(0.0238, 0.0085) * lisse(Z, 0.050, 0.070); // le coin des lèvres remonte à peine : un air sûr de lui, pas inquiet
  { // (26/12, jury 72, les trois juges : « une bouche posée », « une bande de dents ») la lèvre du haut, pleine et bombée comme sur ses images : elle se perdait en un trait
    const o = Math.exp(-((X / 0.0235) ** 4)) * lisse(Z, 0.066, 0.084) * lisse(Y, 0.0245, 0.0300) * (1 - lisse(Y, 0.0325, 0.0440)); p[1] += 0.0030 * o; p[2] += 0.0016 * Math.exp(-((X / 0.0225) ** 4)) * lisse(Z, 0.066, 0.084) * lisse(Y, 0.0225, 0.0250) * (1 - lisse(Y, 0.0275, 0.0370)); }
  { // (26/12, jury 75, les trois juges : « un air inquiet ») le sourcil : la tête descend vers le nez, la queue remonte ; un regard sûr de lui
    const o = lisse(Z, 0.040, 0.062) * Math.exp(-(((Y - 0.1190) / 0.0110) ** 4)); p[1] += o * (0.0012 * lisse(X, 0.034, 0.050) - 0.0010 * (1 - lisse(X, 0.012, 0.030))); }
  { // (26/12, jury 73, les trois juges : « des lèvres en bec, des coins étirés ») la bouche rentre et s'enroule sur l'arrondi des dents ; ses coins se logent dans la joue
    const m = lisse(Z, 0.052, 0.080) * Math.exp(-((X / 0.036) ** 4 + ((Y - 0.0235) / 0.0160) ** 4)); p[2] -= m * (0.0060 + 0.0008 * Math.min(1, X / 0.026) ** 2); p[0] -= s * 0.0016 * m * lisse(X, 0.014, 0.026); }
  { // (26/12, jury 82, les trois juges : « des lèvres en bec, posées sur la face ») vue sans couleur, la lèvre du bas faisait une marche au-dessus d'un creux : le creux se remplit, la lèvre rentre et descend en pente douce vers le menton
    const o = lisse(Z, 0.048, 0.072); p[2] += o * (0.0031 * Math.exp(-((X / 0.042) ** 2)) * c(0.0065, 0.0095) - 0.0015 * Math.exp(-((X / 0.0245) ** 4)) * c(0.0185, 0.0060)
      + Math.exp(-((X / 0.0230) ** 4)) * (0.0013 * c(0.0285, 0.0032) - 0.0011 * c(0.0360, 0.0036))); } // (jury 83 : « la lèvre du haut en visière ») son bord du bas avance, le haut rentre : elle regarde la lumière, plus le sol
  { // (26/12, jury 85, les trois juges : « une bouche de travers, en bec ») le milieu de la lèvre du haut plongeait en crochet sur celle du bas : la ligne des lèvres se redresse, une onde à peine
    p[1] += 0.0019 * Math.exp(-((X / 0.0100) ** 2)) * c(0.0250, 0.0050) * lisse(Z, 0.066, 0.082); }
  { // (26/12, jury 105 : « la joue et la mâchoire forment un seul pan lisse ») la pommette, ronde, prend la lumière ; le plan casse dessous, en biais vers la bouche
    const o = lisse(Z, 0.004, 0.034), l = 0.0700 + 0.16 * (X - 0.046), pom = Math.exp(-(((X - 0.0480) / 0.0150) ** 2) - ((Y - l) / 0.0110) ** 2), creuse = Math.exp(-(((X - 0.0480) / 0.0135) ** 2) - ((Y - l + 0.0310) / 0.0125) ** 2) * (1 - 0.6 * barbe);
    p[2] += o * (0.0030 * pom - 0.0014 * creuse); p[0] += s * o * (0.0010 * pom - 0.0010 * creuse); }
  { // (26/12, posé à côté de ses images) la lèvre du bas : un bourrelet plein, un pli dessous, puis le menton
    const o = lisse(Z, 0.060, 0.078); p[2] += o * (0.0008 * Math.exp(-((X / 0.0205) ** 4)) * c(0.0178, 0.0048) - 0.0008 * Math.exp(-((X / 0.0190) ** 4)) * c(0.0085, 0.0040)); }
  { // (26/12, jury 85 : « un nez vu par en dessous ») l’arrière des ailes remonte, la pointe reste : de face, les narines se devinent
    const g = Math.exp(-((X / 0.021) ** 4)) * lisse(Y, 0.036, 0.043) * (1 - lisse(Y, 0.060, 0.080)); p[1] += g * (0.0036 - 0.0042 * lisse(Z, 0.078, 0.102)); }
  { // (26/12, jury 88, les trois juges : « une arête qui se perd », « une joue plate jusqu'à l'oreille ») l'arête du nez : un plan étroit devant, deux côtés qui tournent ; l'os de la joue sort, et le plan casse dessous
    const o = lisse(Z, 0.062, 0.080) * lisse(Y, 0.058, 0.070) * (1 - lisse(Y, 0.092, 0.106)); p[2] += 0.0016 * o * Math.exp(-((X / 0.0088) ** 2)); p[2] -= 0.0016 * o * Math.exp(-(((X - 0.0150) / 0.0062) ** 2));
    const q = Math.exp(-(((Y - 0.0660 - 0.22 * (X - 0.046)) / 0.0085) ** 2)) * lisse(X, 0.032, 0.046) * (1 - lisse(X, 0.062, 0.074)) * lisse(Z, 0.0, 0.026); p[2] += 0.0026 * q; p[0] += s * 0.0004 * q; }
  { const o = c(0.0705, 0.0125) * lisse(X, 0.030, 0.048) * f; p[0] += s * 0.0008 * o; p[2] += 0.0050 * o * (1 - lisse(X, 0.060, 0.072)); }
  { const o = c(0.0340, 0.0165) * lisse(X, 0.032, 0.050) * f * (1 - lisse(X, 0.066, 0.076)); p[0] -= s * 0.0004 * o; p[2] -= 0.0034 * o; }
  { // (26/12, jury 76, les trois juges : « les joues pincées, puis le menton regonfle, en poire ») une ligne continue de la pommette au menton : la joue se remplit à hauteur de bouche, la boule sous l'angle rentre
    const g = lisse(Z, -0.030, 0.014) * lisse(X, 0.030, 0.046); p[0] += s * g * (0.0029 * c(0.0290, 0.0170) - 0.0030 * c(-0.0130, 0.0120)); }
  { // (26/12, mesuré sur ses images, de face) à la hauteur de la bouche, le visage garde 0,72 fois l'écart des oreilles ; le nôtre tombait à 0,60. Le côté descend droit jusqu'à l'angle de la mâchoire, puis le menton se coupe net
    const av = lisse(Z, -0.040, 0.010), cote = lisse(X, 0.024, 0.046), h = lisse(0.050 - Y, 0, 0.040) * lisse(Y, -0.028, 0.014);
    p[0] *= 1 + av * (0.056 * cote * h * (1 - 1.25 * lisse(X, 0.0470, 0.0600)) + 0.085 * lisse(X, 0.002, 0.036) * c(-0.024, 0.021) * lisse(Z, 0.030, 0.060)); }
  { // (26/12, jury 71, les trois juges : « le menton se fond dans le cou ») le menton : un plan droit, face à la lumière, qui finit en bord net ; il fuyait et s'assombrissait
    const o = Math.exp(-((X / 0.034) ** 2)) * lisse(Z, 0.030, 0.066) * lisse(0.016 - Y, 0, 0.034) * lisse(Y, -0.044, -0.030); const m = 1 - 0.55 * barbe; p[2] += 0.0078 * o * m; p[1] -= 0.0038 * o * m; }
  { // (26/12, jury 65 : « des visages mous ») l'arête de la mâchoire, de l'oreille au menton : le bord sort, le dessous rentre
    const d = Y - (0.0020 - 0.0320 * lisse(Z, -0.006, 0.070)), g = lisse(Z, -0.034, 0.014) * lisse(X, 0.016, 0.034), b = Math.exp(-(((d - 0.005) / 0.0130) ** 2)) * g, u = Math.exp(-(((d + 0.016) / 0.0120) ** 2)) * g;
    p[0] += s * (0.0004 * b - 0.0036 * u); p[2] += 0.0010 * b - 0.0022 * u; p[1] += 0.0018 * u; }
  { // (26/12, passe 91, vu nu à côté de ses images) la lèvre du bas n'était que peinte : elle prend du corps, un creux la sépare du menton, et celle du haut s'ourle ; les coins s'enfoncent dans la joue
    const o = lisse(Z, 0.046, 0.070);
    p[1] += 0.0030 * o * Math.exp(-((X / 0.0230) ** 2)) * c(0.0125, 0.0058); // (jury 97, les trois juges : « des lèvres épaisses ») le dessous de la lèvre du bas remonte
    p[1] += 0.0018 * Math.exp(-((X / 0.0070) ** 2)) * c(0.0455, 0.0060) * lisse(Z, 0.070, 0.086); // la cloison du nez ne pend plus sous les ailes
    p[2] += o * (0.0050 * Math.exp(-((X / 0.0185) ** 2)) * c(0.0188 + 0.0038 * Math.min(1, X / 0.0250) ** 2, 0.0040 - 0.0012 * Math.min(1, X / 0.0250) ** 2) - 0.0042 * Math.exp(-((X / 0.0170) ** 2)) * c(0.0088, 0.0046) + 0.0022 * Math.exp(-(((X - 0.0065) / 0.0085) ** 2)) * c(0.0300, 0.0030) - 0.0012 * Math.exp(-((X / 0.0032) ** 2)) * c(0.0350, 0.0055) + 0.0008 * Math.exp(-(((X - 0.0062) / 0.0030) ** 2)) * c(0.0370, 0.0060) - 0.0012 * Math.exp(-(((X - 0.0300) / 0.0065) ** 2)) * c(0.0245, 0.0070)
      + 0.0018 * Math.exp(-(((X - 0.0275) / 0.0085) ** 2)) * c(0.0125, 0.0090)); } // (26/12, vu sans couleur : « un bloc posé ») sous le coin, le creux se remplit : la lèvre du bas finit en croissant dans la joue
  // (26/12, jury 92, les trois juges : « le nez est un bloc ») le bout rond se détache des ailes par un sillon, et passe un peu devant elles
  { const o = lisse(Z, 0.066, 0.080) * c(0.0535, 0.0075); { const t = Math.exp(-((X / 0.0135) ** 4)) * lisse(Z, 0.078, 0.098) * lisse(Y, 0.040, 0.050) * (1 - lisse(Y, 0.060, 0.086)); p[2] -= 0.0040 * t; p[1] += 0.0018 * t; } // (jury 93 : « un bout lourd et tombant ») vu de trois quarts, le nez avance moins et sa pointe se relève
    p[2] += o * (0.0012 * Math.exp(-((X / 0.0080) ** 2)) - 0.0004 * Math.exp(-(((X - 0.0125) / 0.0040) ** 2)) + 0.0006 * Math.exp(-(((X - 0.0170) / 0.0030) ** 2))); }
  { // (jury 90 : « la joue du fond se creuse en angle ») sous l'os, la joue descend en rond jusqu'à la mâchoire
    const g = lisse(Z, -0.010, 0.026) * lisse(X, 0.034, 0.050); p[0] += s * g * (0.0036 * c(0.0420, 0.0150) - 0.0014 * c(0.0700, 0.0080)); p[2] += 0.0026 * g * c(0.0420, 0.0150) * (1 - lisse(X, 0.062, 0.074)); }
  { // (26/12, jury 100 : « le profil côté fond cassé ») de trois quarts, l'os de la joue pointait et la tempe se creusait derrière l'œil : le creux se remplit, le contour descend d'un trait
    const t = c(0.0940, 0.0240) * lisse(X, 0.044, 0.070) * lisse(Z, -0.020, 0.030); p[0] += s * 0.0026 * t; p[2] += 0.0014 * t * (1 - lisse(X, 0.062, 0.080)); }
  if (barbe < 1) { // (26/12, jury 99, les trois juges : « un menton long et mou ») sans barbe pleine, le menton remonte et s'élargit : le bas du visage se ferme par un plan court
    const k = (1 - barbe) * lisse(Z, 0.004, 0.046), o = k * lisse(0.010 - Y, 0, 0.040); p[1] += 0.0062 * o; p[0] += s * 0.0030 * o * lisse(X, 0.006, 0.022) * (1 - lisse(X, 0.040, 0.058)); }
}
function traitsPhoto(A, globe = false) {
  const f = traitsPoses(A, globe); if (A.photo && globe) return (p) => { agrandir(p, true, ouvert(A.portrait)); f(p); }; if (!A.photo) return f; const juste = justesse(A.photo.forme, traitsPoses(A, false, true)), oeil = fendre(A.portrait);
  const pose = (p) => { const [kx, dy] = juste(p), bm = lisse(p[2], 0.050, 0.078) * Math.exp(-((p[0] / 0.038) ** 4 + ((p[1] - 0.0235) / 0.0170) ** 4)); oeil?.(p); agrandir(p, false, ouvert(A.portrait)); f(p); p[0] *= (1 + kx) * (1 - 0.17 * bm); /* (24/12) la bouche moins large que sur la photo : 0,42 du visage sur ses images, 0,48 chez nous */ p[1] += dy; ramasser(p); }, haut = [0, -0.036, 0.052]; pose(haut); const tire = haut[1] + 0.036;
  // (24/12) un menton qui descend tire la gorge avec lui, en pente douce jusqu'au col : elle se repliait en un trait sombre
  return (p) => { const Y = p[1], Z = p[2]; pose(p); const k = lisse(-0.036 - Y, 0, 0.005) * lisse(Z, 0.0, 0.035) * (1 - lisse(Z, 0.058, 0.072)); if (k) p[1] += (Y + tire * (1 - lisse(-0.036 - Y, 0, 0.080)) - p[1]) * k; };
}
function traitsPoses(A, globe = false, nu = false) {
  const air = A.photo && !globe ? humeur(A.photo.forme) : null, nez = air ? nezCourt(A.photo.forme) : 0;
  const mesure = A.photo ? moule(A.photo.forme, globe) : A.portrait ? mesures(A.portrait, globe) : null, V = VISAGES[A.forme] ?? VISAGES.ovale, mach = V.mach * (1 + 0.085 * A.machoire), ment = V.menton * (1 + 0.13 * A.menton), joues = V.joues * 0.5 + 0.7 * A.joues;
  return (p) => {
    const B = A.photo ?? A.poilPhoto; // (la barbe lue sur la photo, même quand la forme vient de la sculpture)
    const touffe = B && !globe && !nu && !B.autreBarbe ? (EPAIS[A.barbe] ?? 0) * (B.longue ? 1.9 : 1) * (B.longue ? B.volume ?? 1 : Math.min(2.4, (B.volume ?? 1) ** 1.5)) : 0; // la barbe : la mâchoire et le menton s'épaississent, la peinture suit
    if (touffe) { const X = Math.abs(p[0]), t = touffe * lisse(0.046 - p[1], 0, 0.030) * (0.30 * lisse(p[2], 0.0, 0.030) + 0.70 * lisse(p[2], 0.035, 0.080)) * lisse(p[1], -0.055, -0.020) * (1 - Math.exp(-((X / 0.024) ** 2 + ((p[1] - 0.0235) / 0.013) ** 2)));
      const nx = p[0] * 1.1, nz = p[2] - 0.035, ny = (p[1] - 0.020) * 0.9, L = Math.hypot(nx, ny, nz) || 1; p[0] += (t * nx) / L * (1 - 0.75 * lisse(p[1], -0.030, 0.012)); if (X > 0.030) p[0] *= 1 - 0.055 * lisse(X, 0.030, 0.046) * lisse(p[2], -0.010, 0.020) * Math.exp(-(((p[1] - 0.014) / 0.024) ** 2)); /* (26/12, jury 95) la joue débordait en angle au bord de la barbe */ p[1] += (t * ny) / L; p[2] += (t * nz) / L; const tombe = B.longue ? 1 : A.barbe === 'pleine' ? 0.42 * (B.volume ?? 1) ** 2 : 0; if (tombe) { const b = lisse(0.012 - p[1], 0, 0.030) * (B.longue ? lisse(p[2], 0.030, 0.075) : lisse(p[2], 0.006, 0.056)) * lisse(p[1], -0.075, -0.040); p[1] -= 0.026 * b * tombe; if (!B.longue) p[0] *= 1 + 0.07 * b; p[2] += 0.006 * b * tombe; } }
    if (A.photo && !globe) { // au repos, l'air vivant de ses images : les coins de la bouche à peine relevés, l'œil un peu plus ouvert
      const X = Math.abs(p[0]), av = lisse(p[2], 0.050, 0.075), coin = Math.exp(-(((X - 0.0290) / 0.0125) ** 2 + ((p[1] - 0.0255) / 0.0115) ** 2)) * av, o = Math.exp(-(((X - 0.0338) / 0.020) ** 2 + ((p[1] - 0.0985) / 0.012) ** 2)) * av;
      sculpter(p, nez); { const k = lisse(-0.018 - p[1], 0, 0.020) * lisse(p[1], -0.125, -0.060) * lisse(0.030 - p[2], -0.03, 0.02); p[0] *= 1 - 0.100 * k; } // (26/12, jury 60, les trois juges : « un cou presque aussi large que la tête »)
      galber(p);
      if (touffe) p[0] *= 1 - (A.photo.longue ? 0.26 : 0.17) * lisse(-0.012 - p[1], 0, 0.046) * lisse(p[2], 0.018, 0.056); // (24/12, passe 16) la barbe finit en rond, plus en carré
      // (24/12, à côté de ses images) un sourire léger qui remonte la joue, l'œil plus grand, le nez plus fin, le front moins haut
      const jo = Math.exp(-(((X - 0.044) / 0.016) ** 2 + ((p[1] - 0.056) / 0.014) ** 2)) * av, nz = Math.exp(-((X / 0.026) ** 4 + ((p[1] - 0.058) / 0.026) ** 2)) * av;
      const ri = 1.60 + 0.45 * air.sourire, tete = Math.exp(-(((X - 0.016) / 0.013) ** 2 + ((p[1] - 0.115) / 0.013) ** 2)) * av, queue = Math.exp(-(((X - 0.045) / 0.015) ** 2 + ((p[1] - 0.118) / 0.013) ** 2)) * av;
      p[1] += 0.0034 * coin * (0.55 + 0.45 * ri) + 0.0019 * coin * air.biais * Math.sign(p[0]) /* (26/12, jury 123 : « un vrai sourire en coin ») */ + 0.0022 * jo * ri - 0.0004 * tete + 0.0008 * queue + (p[1] - 0.0975) * ((p[1] > 0.0975 ? -0.10 : 0.06) + 0.08 * air.oeil) * o + 0.0030 * nz + 0.0026 * air.front * tete + 0.0027 * (air.arc + 0.3 * air.biais * Math.sign(p[0])) * queue; p[0] += Math.sign(p[0]) * (0.0022 * coin + (X - 0.0338) * 0.15 * o) - p[0] * 0.165 * nz /* (0,235 pinçait les nez fins : une colonne) */; p[2] += 0.0024 * jo - 0.0016 * nz; if (p[1] > 0.122) p[1] -= 0.10 * (p[1] - 0.122) * lisse(p[1], 0.122, 0.15); }
    if (A.photo && !globe) { const X = Math.abs(p[0]), l = lisse(p[2], 0.070, 0.090) * Math.exp(-((X / 0.024) ** 4 + ((p[1] - 0.0240) / 0.0120) ** 4)); { const li = 0.0235 + 0.0023 * Math.min(1, X / 0.0252) ** 2 + 0.0006; if (p[1] < li) p[1] += (0.0015 + 0.0009 * Math.exp(-(((X - 0.0135) / 0.007) ** 2))) * lisse(li - p[1], 0, 0.0007) * lisse(p[1], 0.0125, 0.0190) * (0.62 + 0.38 * lisse(X, 0.002, 0.011)) * lisse(0.0270 - X, 0, 0.006) * lisse(p[2], 0.080, 0.092); } // (passe 13 : les lèvres se touchent jusqu'au coin)
      { const m = lisse(p[2], 0.074, 0.088); p[1] += 0.0020 * m * Math.exp(-((X / 0.0115) ** 2)) * Math.exp(-(((p[1] - 0.0225) / 0.0085) ** 4)) - 0.0024 * m * Math.exp(-(((X - 0.0135) / 0.0070) ** 2)) * Math.exp(-(((p[1] - 0.0165) / 0.0048) ** 2)); } // (24/12, à côté de ses images) la fente presque droite au lieu d'un V, la lèvre du bas large et ronde
     
      p[1] += (p[1] - 0.0245) * (p[1] > 0.0245 ? 0.30 : -0.12) * l; p[2] += 0.0018 * l; const m = lisse(p[2], 0.050, 0.078) * Math.exp(-((X / 0.036) ** 4 + ((p[1] - 0.0235) / 0.0150) ** 4)); p[0] *= 1 - 0.01 * m; } // (24/12) les lèvres pleines de ses images
    mesure?.(p); let [x, y, z] = p; const c = lisse(y, -0.075, -0.030); if (!c) return; const s = Math.sign(x), X0 = x, Y0 = y, Z0 = z;
    const boule = (cx, cy, cz, rx, ry, rz) => 1 - lisse(Math.hypot((Math.abs(x) - cx) / rx, (y - cy) / ry, (z - cz) / rz), 0.25, 1);
    let k = boule(0, 0.054, 0.120, 0.027, 0.034, 0.034); x *= 1 + 0.26 * A.nez * k; z += 0.0035 * A.nez * k; y -= 0.0018 * A.nez * k * lisse(0.06 - y, 0, 0.02);      // le nez
    k = boule(0, 0.0230, 0.108, 0.040, 0.020, 0.030); y += (y - 0.0245) * 0.30 * A.levres * k; z += 0.0020 * A.levres * k; x *= 1 + 0.15 * A.bouche * k;                 // les lèvres, la bouche
    k = boule(0.0338, 0.0985, 0.090, 0.027, 0.020, 0.030); y += (y - 0.0985) * 0.20 * A.regard * k;                                                                      // les yeux, plus ou moins ouverts
    k = lisse(Math.abs(x), 0.0715, 0.084) * lisse(0.045 - Math.abs(z), 0, 0.01) * lisse(0.135 - y, 0, 0.02); x += s * 0.0065 * A.oreilles * k; y += (y - 0.085) * 0.14 * A.oreilles * k; // les oreilles
    if (y < YEUX_Y) { // le bas du visage
      const bas = lisse(YEUX_Y - y, 0, YEUX_Y - MENTON_Y), milieu = Math.sin(Math.PI * Math.min(1, bas)), devant = lisse(z, -0.02, 0.055);
      x *= 1 + devant * ((mach - 1) * bas + 0.062 * joues * milieu) + devant * (ment - 1) * 0.55 * lisse(bas, 0.72, 1);
      z += devant * (0.0045 * joues * milieu * lisse(Math.abs(x), 0.02, 0.05) + 0.0070 * A.menton * lisse(bas, 0.72, 1)); y = YEUX_Y - (YEUX_Y - y) * (1 + (V.L - 1 + 0.035 * A.menton) * devant * bas);
    }
    x *= V.l; p[0] = X0 + (x - X0) * c; p[1] = Y0 + (y - Y0) * c; p[2] = Z0 + (z - Z0) * c;
  };
}
/** Une copie déformée ; la lumière reste celle du modèle fin, tournée de ce que la déformation a tourné. */
function deformer(g, f) {
  const n = g.clone(), P = n.attributes.position, N = n.attributes.normal, plat = (h) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', h.attributes.position); q.setIndex(h.index); q.computeVertexNormals(); return q.attributes.normal; };
  const avant = plat(g), v = [0, 0, 0]; for (let i = 0; i < P.count; i++) { v[0] = P.getX(i); v[1] = P.getY(i); v[2] = P.getZ(i); f(v, i); P.setXYZ(i, v[0], v[1], v[2]); }
  const apres = plat(n), w = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { w.set(N.getX(i) + apres.getX(i) - avant.getX(i), N.getY(i) + apres.getY(i) - avant.getY(i), N.getZ(i) + apres.getZ(i) - avant.getZ(i)).normalize(); N.setXYZ(i, w.x, w.y, w.z); } return n;
}
const garde = new Map(), memoire = (cle, max, f) => { if (garde.has(cle)) return garde.get(cle); if (garde.size > max) { const [k, g] = garde.entries().next().value; garde.delete(k); for (const h of g.isBufferGeometry ? [g] : Object.values(g)) h.dispose(); } const v = f(); garde.set(cle, v); return v; };

/** Où était chaque point avant ses traits (repère de la tête) : la ligne des cheveux et la barbe s'y dessinent au pixel. */
/**
 * (29/12) D'un point de la tête de Blender Studio à celui de l'ancienne base, où toute la peinture du visage a été réglée (joueur-sculpte.js,
 * visage-photo.js) : la ligne des lèvres et son coin, la fente de l'œil, le dessous du nez s'y retrouvent à leur place. Ailleurs, rien ne bouge.
 */
function ancien(R, i) {
  const x = R[i], y = R[i + 1], z = R[i + 2], X = Math.abs(x), s = x < 0 ? -1 : 1, av = lisse(z, 0.045, 0.065); { const c = lisse(0.012 - y, 0, 0.026) * (1 - lisse(-0.020 - y, 0, 0.050)) * lisse(z, -0.010, 0.030); R[i + 1] -= 0.0115 * c; /* le menton, plus haut que l'ancien */ } if (!av || y < -0.005 || y > 0.125) return;
  const m = av * lisse(0.052 - X, 0, 0.014) * lisse(y, 0, 0.014) * (1 - lisse(y, 0.037, 0.046)); // la bouche
  if (m) { const k = Math.min(1, X / 0.0300) ** 2, d = y - 0.0258 - 0.0006 * k; R[i] -= 0.14 * m * x; R[i + 1] += m * (0.0235 + 0.0023 * k + (d > 0 ? 0.94 : 0.90) * d - y); }
  const n = av * Math.exp(-((X / 0.030) ** 4)) * lisse(y, 0.040, 0.047) * (1 - lisse(y, 0.054, 0.075)); if (n) { R[i + 1] -= 0.0040 * n; R[i] -= 0.10 * n * x; } // le nez
  const e = av * lisse(1.55 - Math.hypot((X - 0.0340) / 0.0225, (y - 0.0975) / 0.0125), 0, 0.50); // l'œil
  if (e) { const u = Math.max(-1.1, Math.min(1.1, (X - 0.0338) / 0.0182)), h = 0.1038 - (u < 0 ? 0.0074 * u * u : 0.0082 * u * u), b = 0.0906 + (u < 0 ? 0.0018 * u * u : 0.0062 * u ** 2.4), X2 = 0.0343 + 0.0157 * u + (X - 0.0338 - 0.0182 * u), d = X2 - 0.0378, h2 = 0.1029 - (d < 0 ? 0.0046 * (d / 0.0165) ** 2 : 0.0018 * (d / 0.009) ** 2), c = X2 - 0.0345, b2 = 0.0918 + 0.0028 * (c < 0 ? (-c / 0.0115) ** 2 : (c / 0.0095) ** 2.4);
    const t = Math.max(0, Math.min(1, (y - b) / Math.max(0.001, h - b))); R[i] += e * (s * X2 - x); R[i + 1] += e * ((b2 - b) * (1 - t) + (h2 - h) * t); }
}
function repos(g, n) {
  const P = g.attributes.position, R = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { R[i * 3] = P.getX(i) / ECHELLE; R[i * 3 + 1] = (P.getY(i) - HAUT) / ECHELLE; R[i * 3 + 2] = (P.getZ(i) - AVANT) / ECHELLE; ancien(R, i * 3); }
  n.setAttribute('aRepos', new THREE.BufferAttribute(R, 3)); return n;
}
/** Une barbe se reconnaît à son vert nul (joueur-sculpte.js, POIL_BASE) : son bord se fond dans la peau. */
/** Sur la joue, au-dessus de sa ligne (zoneB, joueur-sculpte.js), la barbe s'enfonce dans la peau : pas de marche, pas de pointe de profil. */
const JOUE_BARBE = [[0, 0.0425], [0.012, 0.0418], [0.026, 0.0380], [0.034, 0.0345], [0.046, 0.0310], [0.060, 0.0470], [0.070, 0.105], [0.080, 0.135]];
function rentrerBarbe(p) {
  const X = Math.abs(p[0]); if (X < 0.030 || X > 0.066) return; const i = JOUE_BARBE.findIndex((q) => q[0] > X), a = JOUE_BARBE[i - 1], b = JOUE_BARBE[i], haut = a[1] + ((b[1] - a[1]) * (X - a[0])) / (b[0] - a[0]);
  const k = 0.0040 * lisse(p[1], haut - 0.0070, haut + 0.0010) * lisse(X, 0.030, 0.036), l = Math.hypot(p[0], p[2] - 0.03) || 1; p[0] -= (k * p[0]) / l; p[2] -= (k * (p[2] - 0.03)) / l;
}
function barbu(g) { const C = g.attributes.aPart = g.attributes.aPart.clone(); for (let i = 0; i < C.count; i++) C.setY(i, 0); return g; }
/** (26/12, jury 123 : « des lunettes déformées ») La monture ne se tord pas avec le visage : la face est posée d'un bloc devant les yeux, seules les branches suivent la tempe. t : les traits du joueur. */
function monture(t) {
  const va = (q) => { const p = [...q]; t(p); return p; }, a = va([0.0338, 0.0985, 0.0920]), b = va([-0.0338, 0.0985, 0.0920]), k = (a[0] - b[0]) / 0.0676, cx = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
  const dz = Math.max(...[[0, 0.1000, 0.1000], [0.034, 0.1160, 0.0950], [0.034, 0.0820, 0.0880], [-0.034, 0.1160, 0.0950]].map((q) => va(q)[2] - q[2]));
  return (p) => { const w = lisse(p[2], 0.040, 0.082), X = Math.abs(p[0]), r = [cx + Math.sign(p[0]) * (X - 0.115 * X * lisse(X, 0.008, 0.030)) * k, y + (p[1] - 0.0985) * 0.94 * (0.5 + 0.5 * k), p[2] + dz - 0.0045 * lisse(X, 0.024, 0.062)]; /* (31/12, sur les affiches) le verre dépassait de la joue : la face un peu plus étroite, galbée vers la tempe */ t(p); for (let i = 0; i < 3; i++) p[i] += (r[i] - p[i]) * w; p[0] -= Math.sign(p[0]) * 0.0125 * lisse(0.018 - p[2], 0, 0.026); }; // (29/12) le bout des branches passe derrière l'oreille
}
/** (26/12, le jury : « les lunettes rondes en fil disparaissent ») Une monture qui se lit de loin : chaque point s'écarte du fil. */
function epaissir(g, e) {
  const P = g.attributes.position, N = g.attributes.normal; if (!e || !N) return g;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + e * N.getX(i), P.getY(i) + e * N.getY(i), P.getZ(i) + e * N.getZ(i));
  P.needsUpdate = true; return g;
}
/** La tête de ce joueur : { tete, yeux, poils, lunettes? }, à partir des pièces de base (tete.bin). */
/** La coupe à la hauteur que la photo montre (haut : le sommet des cheveux, repère de la tête) ; les côtés un peu plus près du crâne. */
function coiffe(g, haut, suite, long = false, propre = null, boucles = 0, remonte = 0.62) {
  const P = g.attributes.position; let y = 0; for (let i = 0; i < P.count; i++) y = Math.max(y, (P.getY(i) - HAUT) / ECHELLE);
  const k = haut ? Math.max(0.90, Math.min(1.7, (Math.max(0.214, haut) - 0.165) / (y - 0.165))) : 0.95;
  return (p) => { propre?.(p); if (p[1] > 0.165) p[1] = 0.165 + (p[1] - 0.165) * (1 + (k - 1) * lisse(p[1], 0.165, 0.190)); p[0] *= (boucles ? 0.935 : 0.955) + 0.06 * Math.max(0, k - 1) * lisse(p[1], 0.13, 0.18); if (boucles) { const b = Math.min(1, boucles * lisse(0.200 - p[1], 0, 0.045)), X = Math.abs(p[0]); if (X > 0.068) p[0] = Math.sign(p[0]) * (0.068 + (X - 0.068) * (1 - 0.60 * b)); const z = p[2] + 0.012, r = Math.hypot(p[0], z); if (z < 0 && r > 0.074) { const e = (0.074 + (r - 0.074) * (1 - 0.72 * b)) / r; p[0] *= e; p[2] = -0.012 + z * e; } { const bas = lisse(0.172 - p[1], 0, 0.034), an = Math.atan2(p[0], p[2] + 0.012), ar = 1 - 0.65 * lisse(p[2], 0.020, 0.060); p[1] += bas * ar * (0.0065 * Math.sin(7 * an + 1.3) + 0.0055 * Math.sin(13 * an + 0.4) + 0.0030 * Math.sin(23 * an)); } /* (jury 26) le bord du bas n'est plus une ligne droite */ } if (boucles && p[1] < 0.146) p[1] += remonte * (0.146 - p[1]) * lisse(p[2], -0.050, -0.020) * lisse(Math.abs(p[0]), 0.050, 0.062); /* (29/12, le jury) plus de mèches qui pendent aux tempes */ /* (26/12, le jury : « un casque de boucles ») le bord des boucles rentre vers la tempe, au ras du dégradé */ { const X = Math.abs(p[0]); if (X > 0.080 && !long) p[0] = Math.sign(p[0]) * (0.080 + (boucles ? 0.30 : 0.55) * (X - 0.080)); } /* (le jury : des boucles moins larges que la tête, et pas de mèche qui pend devant l'oreille) */ if (!long && p[1] < 0.125) { const b = lisse(p[2], -0.045, -0.015); p[0] *= 1 - 0.08 * b * lisse(0.112 - p[1], 0, 0.022); p[1] += 0.62 * (0.125 - p[1]) * b; } if (long) { const b = lisse(0.135 - p[1], 0, 0.05); p[2] += b * (-0.010 + 0.026 * lisse(Math.abs(p[0]), 0.050, 0.078) * lisse(0.078 - p[1], 0, 0.030) * lisse(-p[2], 0, 0.020)); p[0] *= 1 - 0.05 * b; } suite(p); }; // (longs : passés derrière les oreilles)
}
/** (24/12) Deux joueurs n'ont jamais tout à fait la même coupe : la même sculpture, dans un miroir pour la moitié d'entre eux… */
const A_SENS = new Set(['raie', 'releve', 'chignon', 'tresses']); // (la raie reste du côté de la photo ; les rangs restent droits)
function miroir(g) {
  const n = g.clone(), P = n.attributes.position, N = n.attributes.normal, X = n.index.array; for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.setX(i, -N.getX(i)); }
  for (let t = 0; t < X.length; t += 3) { const a = X[t]; X[t] = X[t + 1]; X[t + 1] = a; } return n;
}
/** … puis repeignée à sa façon : la mèche du front plus ou moins longue et décalée, le dessus qui penche, des creux et des bosses à lui. Rien ne rentre dans le crâne. */
function peigne(air) {
  const a = air.arc * 3.1, b = air.oeil * 3.1, c = air.biais * 3.1, pointe = 0.5 + 0.5 * air.front;
  return (p) => {
    const [x, y, z] = p, dessus = lisse(y, 0.150, 0.180), front = lisse(z, 0.050, 0.080) * (1 - lisse(Math.abs(x), 0.045, 0.062));
    if (y < 0.166) p[1] += (0.166 - y) * front * (0.95 - 0.95 * pointe) * lisse(y, 0.120, 0.140); // la pointe du milieu, de très courte à entière
    p[0] += dessus * (0.0060 * air.biais * front + 0.0032 * Math.sin(62 * z + a) + 0.0022 * Math.sin(95 * y + b));
    p[1] += dessus * (0.0028 * (1 + Math.sin(74 * x + 48 * z + c)) + 0.0022 * (1 + Math.sin(118 * x - 60 * z + a)) + 0.06 * Math.max(0, x * Math.sign(air.arc)));
    p[2] += dessus * 0.0030 * Math.sin(70 * x + b);
  };
}
/** (24/12, vu de dos) La nuque de la sculpture avait deux rigoles au-dessus du col : elle est polie une fois pour toutes. */
function nuqueLisse(g) {
  if (!g.userData.nuque) { g.userData.nuque = true; polir(g, (x, y, z) => { const Y = (y - HAUT) / ECHELLE, Z = (z - AVANT) / ECHELLE; return lisse(0.020 - Y, 0, 0.040) * lisse(-0.004 - Z, 0, 0.026); }, 30, 8); }
  return g;
}
/** (24/12) Des joues et un front lisses : la lumière y glisse d'un seul plan, sans accrocher les petites bosses. Le nez, la bouche, l'œil et la mâchoire gardent leur relief. */
function joueLisse(g) {
  const N = g.attributes.normal, R = g.attributes.aRepos, ix = g.index?.array; if (!R || !ix) return g;
  const n = N.count, w = new Float32Array(n), a = new Float32Array(n * 3), v = [0, 0, 0];
  for (let i = 0; i < n; i++) { const x = Math.abs(R.getX(i)), y = R.getY(i); const sousOeil = lisse(y, 0.066, 0.074), o = 0.010 * sousOeil; w[i] = lisse(x, 0.026 - o, 0.036 - o) * (1 - lisse(x, 0.066, 0.074)) * lisse(y, 0.006, 0.026) * (1 - lisse(y, 0.0835, 0.0900)) * lisse(R.getZ(i), 0.0, 0.02) + Math.max(lisse(y, 0.122, 0.132), lisse(y, 0.104, 0.112) * (1 - lisse(x, 0.012, 0.020))) * (1 - lisse(x, 0.062, 0.074)) * lisse(R.getZ(i), 0.0, 0.02);
    { const z = R.getZ(i); w[i] = Math.max(w[i], 0.75 * lisse(x, 0.022, 0.036) * lisse(0.040 - y, 0, 0.012) * lisse(0.010 - z, 0, 0.016) * lisse(z, -0.075, -0.055), 0.95 * lisse(x, 0.020, 0.034) * lisse(0.016 - y, 0, 0.014) * lisse(y, -0.075, -0.055) * lisse(0.056 - z, 0, 0.018) * lisse(z, -0.02, 0.0)); } } // (l'arrière de la mâchoire et le côté du cou : un modelé sans petites bosses)
  for (let tour = 0; tour < 14; tour++) {
    a.fill(0);
    for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) { const i = ix[t + k], j = ix[t + ((k + 1) % 3)]; if (!w[i] && !w[j]) continue; a[i * 3] += N.getX(j); a[i * 3 + 1] += N.getY(j); a[i * 3 + 2] += N.getZ(j); a[j * 3] += N.getX(i); a[j * 3 + 1] += N.getY(i); a[j * 3 + 2] += N.getZ(i); }
    for (let i = 0; i < n; i++) { if (!w[i]) continue; const l = Math.hypot(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) v[k] = N.getComponent(i, k) * (1 - 0.7 * w[i]) + (a[i * 3 + k] / l) * 0.7 * w[i]; const m = Math.hypot(...v) || 1; N.setXYZ(i, v[0] / m, v[1] / m, v[2] / m); }
  }
  return g;
}
/**
 * (24/12, à côté de ses images) La ligne de la bouche : le bord de la lèvre du bas, en dents de scie dans le maillage, est reposé d'un seul
 * trait sous la lèvre du haut, dont on relève la courbe une fois ses traits posés. Le reste de la lèvre suit, de moins en moins.
 */
const BORD_HAUT = [[0.0012, 0.0244, 0.1074], [0.0036, 0.0245, 0.1078], [0.0080, 0.0256, 0.1059], [0.0141, 0.0259, 0.1043], [0.0187, 0.0260, 0.1017], [0.0248, 0.0262, 0.0974], [0.0275, 0.0265, 0.0961]];
function ourler(t) {
  const [G, D] = [-1, 1].map((s) => { let n = 0, a = 0, b = 0, c = 0, d = 0; for (const [x, y, z] of BORD_HAUT) { const p = [s * x, y, z], u = (x / 0.028) ** 2; t(p); n++; a += u; b += u * u; c += p[1]; d += u * p[1]; } const k = (n * d - a * c) / (n * b - a * a); return [(c - k * a) / n, k]; });
  return (p) => {
    const X = Math.abs(p[0]), y = p[1], u = (X / 0.028) ** 2, bas = 0.0145 + 0.0095 * u, w = y < 0.0235 + 0.0018 * Math.min(1, X / 0.018) ? lisse(y, bas, bas + 0.0035) * lisse(0.0290 - X, 0, 0.004) * lisse(p[2], 0.088, 0.096) : 0, [h, k] = p[0] < 0 ? G : D, [H, K] = p[0] < 0 ? D : G, m = 0.5 * (1 - lisse(X, 0, 0.004));
    t(p); if (w) p[1] += w * ((h + k * u) * (1 - m) + (H + K * u) * m - 0.0004 - Math.max(0, 0.0212 - y) - p[1]);
  };
}
/**
 * (24/12, vu de trois quarts, à côté de ses images) La joue pleine : une fois ses traits posés, le côté du visage se creusait entre la pommette et
 * la mâchoire, comme un sablier. On relève la largeur autour de la tête, et ce creux est comblé d'une ligne tendue, un peu bombée : chacun garde
 * sa pommette et sa mâchoire. Rend la suite à donner à chaque point déjà posé.
 */
const JOUE = { a0: 0.32, da: 0.12, na: 10, y0: -0.030, dy: 0.005, ny: 24 };
function joueTendue(g, t) {
  const { a0, da, na, y0, dy, ny } = JOUE, R = new Float32Array(na * ny), P = g.attributes.position, p = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    p[0] = P.getX(i) / ECHELLE; p[1] = (P.getY(i) - HAUT) / ECHELLE; p[2] = (P.getZ(i) - AVANT) / ECHELLE;
    if (p[1] < -0.06 || p[1] > 0.12 || p[2] < 0) continue; t(p);
    const a = Math.round((Math.atan2(Math.abs(p[0]), p[2]) - a0) / da), y = Math.round((p[1] - y0) / dy); if (a < 0 || a >= na || y < 0 || y >= ny) continue;
    R[a * ny + y] = Math.max(R[a * ny + y], Math.hypot(p[0], p[2]));
  }
  let D = new Float32Array(na * ny);
  for (let a = 0; a < na; a++) {
    const r = (y) => R[a * ny + y], cime = (u, v) => { let m = u; for (let y = u; y <= v; y++) if (r(y) > r(m)) m = y; return m; }, b = cime(4, 11), h = cime(17, 22); if (!r(b) || !r(h)) continue;
    for (let y = b + 1; y < h; y++) { const u = (y - b) / (h - b); if (r(y)) D[a * ny + y] = Math.max(0, r(b) + (r(h) - r(b)) * u + 0.0022 * 4 * u * (1 - u) - r(y)); }
  }
  for (let k = 0; k < 3; k++) { const E = new Float32Array(D.length); for (let a = 0; a < na; a++) for (let y = 0; y < ny; y++) { let v = 0, n = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (a + i >= 0 && a + i < na && y + j >= 0 && y + j < ny) { const w = (2 - Math.abs(i)) * (2 - Math.abs(j)); v += w * D[(a + i) * ny + y + j]; n += w; } E[a * ny + y] = v / n; } D = E; }
  return (q) => {
    if (q[2] < 0.002) return; const a = Math.atan2(Math.abs(q[0]), q[2]), A = Math.min(na - 1.001, Math.max(0, (a - a0) / da)), Y = (q[1] - y0) / dy; if (Y <= 0 || Y >= ny - 1) return;
    const i = A | 0, j = Y | 0, u = A - i, v = Y - j, d = (D[i * ny + j] * (1 - v) + D[i * ny + j + 1] * v) * (1 - u) + (D[(i + 1) * ny + j] * (1 - v) + D[(i + 1) * ny + j + 1] * v) * u;
    const r = Math.hypot(q[0], q[2]) || 1, k = (0.95 * d * lisse(a, 0.30, 0.50) * (1 - lisse(a, 1.38, 1.54))) / r; q[0] *= 1 + k; q[2] *= 1 + k;
  };
}
/** (26/12, jury 86, les trois juges : « un menton bosselé, une plaque sous la bouche ») les gestes s'empilent sur le bas du visage : une fois tout posé, le menton et la mâchoire se fondent. Les lèvres ne bougent pas. */
function mentonLisse(g) {
  return polir(g, (x, y, z) => { const X = Math.abs(x) / ECHELLE, Y = (y - HAUT) / ECHELLE, Z = (z - AVANT) / ECHELLE, l = Y < 0.022 ? Math.hypot(X / 0.0275, (Y - 0.022) / 0.0145) : Math.hypot(X / 0.034, (Y - 0.022) / 0.019); // (26/12, passe 101) dessous, un croissant : le coin de la lèvre du bas se fond aussi
   
    return 0.95 * lisse(Z, 0.004, 0.034) * lisse(0.046 - Y, 0, 0.018) * lisse(Y, -0.066, -0.046) * lisse(l, 1.0, 1.35); }, 40, 10);
}
/** (26/12, passe 101) La lèvre du bas : les bords droits de celle du modèle se fondent, elle roule dans la joue et vers le menton. La ligne des lèvres reste nette. */
function levreLisse(g) {
  const R = g.attributes.aRepos; return polir(g, (x, y, z, i) => { const X = Math.abs(R.getX(i)), Y = R.getY(i), Z = R.getZ(i); // (à la place du point avant ses traits : la lèvre de chacun, où qu'elle soit)
    const bas = lisse(Y, -0.006, 0.006) * lisse(0.0212 + 0.0012 * Math.min(1, X / 0.026) - Y, 0, 0.0040), haut = 0.8 * lisse(Y, 0.0305, 0.0335) * (1 - lisse(Y, 0.0430, 0.0480));
    return 0.9 * lisse(Z, 0.046, 0.060) * (1 - lisse(X, 0.032, 0.042)) * Math.max(bas, haut); }, 60, 14);
}
/**
 * (26/12, jury 108, vu sans couleur) La lèvre du haut n'était que peinte : le polissage du philtrum l'effaçait. Une fois tout lissé, elle se
 * sculpte là où elle est peinte (joueur-sculpte.js, hL) : un bourrelet, un ourlet net, l'arc de Cupidon, le sillon sous le nez ; le coin se loge dans la joue.
 */
function ourletHaut(g, barbe = 0) {
  const R = g.attributes.aRepos;
  return deformer(g, (v, i) => {
    const x = R.getX(i), X = Math.abs(x), Y = R.getY(i), Z = R.getZ(i), av = lisse(Z, 0.060, 0.076); if (!av || X > 0.045 || Y < 0.008 || Y > 0.054) return;
    const k = Math.min(1, X / 0.0252), d = Y - 0.0235 - 0.0023 * k * k, h = 0.0080 * (1 - 0.66 * k * k) - 0.0009 * Math.exp(-((X / 0.0034) ** 2)), t = d / h, bout = 1 - lisse(X, 0.0190, 0.0270), nu = 1 - 0.6 * barbe;
    let z = 0; if (d > -0.0001) z += 0.0007 * bout * lisse(t, 0, 0.72) * (1 - lisse(d - h, -0.0006, 0.0034)); // (elle s'avance vers son ourlet : son dessous regarde un peu le sol)
    const haut = 0.0007 * bout * lisse(t, 0.05, 1) * (1 - lisse(Y, h + 0.0245, 0.0450)); // l'ourlet monte : la lèvre du haut vaut les trois quarts de celle du bas
    const fil = lisse(d, h - 0.001, h + 0.002) * (1 - lisse(Y, 0.0400, 0.0460));
    z += nu * fil * (0.0002 * Math.exp(-(((X - 0.0070) / 0.0032) ** 2)) - 0.0004 * Math.exp(-((X / 0.0038) ** 2)));
    z -= 0.0007 * Math.exp(-(((X - 0.0290) / 0.0045) ** 2) - ((d - 0.0002) / 0.0048) ** 2);
    v[1] += haut * av * ECHELLE; v[2] += z * av * ECHELLE;
  });
}
/**
 * (26/12, jury 109, les trois juges : « la joue est une plaque lisse, la mâchoire une boîte ») La joue tendue effaçait ses plans. Tout lissé, ils se
 * sculptent : l'os de la joue prend la lumière, le plan casse dessous en biais vers la bouche, l'angle de la mâchoire s'arrondit.
 */
function plansJoue(g, barbe = 0, rire = 0) {
  const R = g.attributes.aRepos, nu = 1 - 0.65 * barbe;
  return deformer(g, (v, i) => {
    const x = R.getX(i), X = Math.abs(x), Y = R.getY(i), Z = R.getZ(i), o = lisse(X, 0.026, 0.042) * lisse(Z, -0.012, 0.016) * (1 - lisse(X, 0.0720, 0.0765));
    // (jury 110 : « le sourire n'entraîne ni les joues ni les yeux ») la pomme de la joue monte et sort quand il rit
    const pomme = rire * Math.exp(-(((X - 0.0370) / 0.0165) ** 2) - ((Y - 0.0640) / 0.0170) ** 2) * lisse(Z, 0.010, 0.060); if (pomme > 0.01) { v[2] += 0.0015 * pomme * ECHELLE; v[1] += 0.0008 * pomme * ECHELLE; v[0] += Math.sign(x) * 0.0003 * pomme * ECHELLE; }
    // (26/12, à l'aveugle, trois juges : « l'orbite se creuse, la pommette pointe » de trois quarts) le coin de l'œil se remplit : du sourcil à la joue, le contour descend d'un trait
    const coin = Math.exp(-(((Y - 0.0900) / 0.0135) ** 2)) * lisse(X, 0.046, 0.058) * lisse(Z, 0.006, 0.030) * (1 - lisse(Z, 0.056, 0.070)); if (coin > 0.01) { v[0] += Math.sign(x) * 0.0026 * coin * ECHELLE; v[2] += 0.0006 * coin * ECHELLE; }
    if (!o || Y < -0.03 || Y > 0.10) return;
    const l = 0.0690 + 0.20 * (X - 0.050), os = Math.exp(-(((Y - l) / 0.0095) ** 2) - ((Z - 0.046) / 0.0260) ** 2), creux = Math.exp(-(((Y - l + 0.0290 - 0.25 * (Z - 0.040)) / 0.0140) ** 2) - ((Z - 0.036) / 0.0210) ** 2), angle = Math.exp(-(((Y - 0.0020) / 0.0130) ** 2) - ((Z - 0.004) / 0.0160) ** 2);
    const d = o * (0.0012 * os - 0.0024 * nu * creux - 0.0016 * nu * angle), n = Math.hypot(x, Z + 0.010) || 1; v[0] += (d * x) / n * ECHELLE; v[2] += (d * (Z + 0.010)) / n * ECHELLE;
  });
}
/** (26/12, jury 89) Le bout du nez : l'arête entre le devant et le dessous, trop franche, se fond en une boule. */
function nezLisse(g) {
  const R = g.attributes.aRepos; return polir(g, (x, y, z, i) => { const X = Math.abs(R.getX(i)), Y = R.getY(i), Z = R.getZ(i), k = 0.0050 * lisse(X, 0.005, 0.012);
    return 0.9 * lisse(Z, 0.070, 0.082) * (1 - lisse(X, 0.0280, 0.0350)) * lisse(Y, 0.0405 + k, 0.0455 + k) * (1 - lisse(Y, 0.0680, 0.0800)); }, 110, 34);
}
/** (26/12, passe 116) Tout est posé : la joue, du nez et des lèvres jusqu'à la mâchoire, se tend d'une seule peau. Ni le nez, ni les lèvres, ni l'œil ne bougent. */
function visagePoli(g) {
  const R = g.attributes.aRepos;
  const zone = (haut) => (x, y, z, i) => { const X = Math.abs(R.getX(i)), Y = R.getY(i), Z = R.getZ(i);
    return 0.95 * lisse(Z, 0.020, 0.046) * lisse(Math.hypot(X / 0.0250, (Y - 0.054) / 0.0165), 1.0, 1.35) * lisse(X, 0.0100 + 0.0060 * lisse(0.080 - Y, 0, 0.03), 0.0230) * lisse(Math.hypot(X / 0.0290, (Y - 0.0225) / 0.0135), 1.0, 1.30) * lisse(Y, -0.012, 0.010) * (1 - lisse(Y, haut, haut + 0.010)); };
  const levres = (x, y, z, i) => { const X = Math.abs(R.getX(i)), Y = R.getY(i), Z = R.getZ(i), f = 0.0235 + 0.0023 * Math.min(1, X / 0.0258) ** 2; // les deux lèvres et la gouttière, sans la fente ni la narine
    return 0.9 * lisse(Z, 0.062, 0.074) * (1 - lisse(X, 0.0230, 0.0290)) * lisse(Y, 0.004, 0.008) * (1 - lisse(Y, 0.0385, 0.0420)) * lisse(Math.abs(Y - f), 0.0007, 0.0020); };
  return polir(polir(polir(g, zone(0.0740), 70, 20), levres, 0, 10), zone(0.0790), 0, 90); // (puis la lumière seule : de face, l'ombre glissait sur de petites vagues)
}
/** (26/12, jury 118 : « une grande joue lisse de l'œil à la mâchoire ») La charpente, sculptée après le lissage qui l'effaçait : l'os de la joue file vers l'oreille, un creux en biais descend vers la bouche, l'angle de la mâchoire sort sous le lobe, le menton se pose. */
function charpente(g, barbe = 0) {
  const R = g.attributes.aRepos, nu = 1 - 0.75 * barbe, trait = (x, y, [ax, ay], [bx, by], h) => { const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); return Math.exp(-(((x - ax - t * (bx - ax)) ** 2 + (y - ay - t * (by - ay)) ** 2) / (h * h))); };
  const f = deformer(g, (v, i) => {
    const x = R.getX(i), s = x < 0 ? -1 : 1, X = Math.abs(x), Y = R.getY(i), Z = R.getZ(i), u = 0.100 - Z; if (Y < -0.070 || Y > 0.105 || Z < -0.045) return; // u : ce qu'on parcourt du bout du visage vers l'oreille
    const cote = lisse(X, 0.024, 0.040) * lisse(Z, -0.030, -0.005), os = trait(u, Y, [0.030, 0.0700], [0.085, 0.0830], 0.0105) * cote, creux = trait(u, Y, [0.030, 0.0400], [0.066, 0.0530], 0.0125) * cote * (1 - lisse(X, 0.062, 0.074)) * nu;
    const d = 0.0078 * os - 0.0072 * creux, n = Math.hypot(x, Z + 0.010) || 1, m = Math.exp(-((X / 0.0230) ** 4)) * lisse(Z, 0.040, 0.066) * Math.exp(-(((Y + 0.0200) / 0.0120) ** 2)) * nu;
    v[0] += ((d * x) / n + s * 0.0016 * m * lisse(X, 0.004, 0.018)) * ECHELLE; v[2] += ((d * (Z + 0.010)) / n + 0.0036 * m - 0.0085 * Math.exp(-((X / 0.0300) ** 4)) * lisse(Z, 0.030, 0.056) * (1 - lisse(Y, -0.044, -0.024)) * nu) * ECHELLE; // (le bas du menton s'arrondit au lieu d'être coupé droit)
  });
  const Q = f.attributes.aRepos, menton = polir(f, (x, y, z, i) => { const X = Math.abs(Q.getX(i)), Y = Q.getY(i), Z = Q.getZ(i); return 0.95 * (1 - barbe) * lisse(X, 0.016, 0.024) * (1 - lisse(X, 0.046, 0.056)) * lisse(Z, 0.016, 0.034) * lisse(Y, -0.040, -0.030) * (1 - lisse(Y, -0.004, 0.008)); }, 45, 40); // (à côté du menton, des plis en griffures ; surtout la lumière : lisser la forme fondait la mâchoire dans le cou)
  const joue = polir(menton, (x, y, z, i) => { const X = Math.abs(Q.getX(i)), Y = Q.getY(i), Z = Q.getZ(i); return 0.95 * (1 - barbe * (1 - lisse(Y, 0.050, 0.058))) * lisse(X, 0.034, 0.042) * lisse(Z, 0.020, 0.036) * lisse(Y, 0.034, 0.044) * (1 - lisse(Y, 0.082 + 0.014 * lisse(X, 0.047, 0.053), 0.089 + 0.014 * lisse(X, 0.047, 0.053))); }, 40, 20); // (de trois quarts, un point dépassait sur la joue du fond)
  return polir(joue, (x, y, z, i) => { const X = Math.abs(Q.getX(i)), Y = Q.getY(i), Z = Q.getZ(i); return 0.9 * (1 - barbe * (1 - lisse(Y, 0.050, 0.058))) * lisse(X, 0.030, 0.040) * lisse(Z, -0.030, 0.0) * lisse(Y, 0.026, 0.040) * (1 - lisse(Y, 0.080, 0.092)); }, 0, 24);
}
/** Une surface lisse (paraboloïde) qui passe au mieux par des points, moindres carrés : z = f(x, y). */
function nappe(points) {
  const A = points.map(([x, y]) => [1, x * x * 1e3, y * 10, y * y * 1e2, x * x * y * 1e4]), m = 5, M = Array.from({ length: m }, (_, i) => [...Array.from({ length: m }, (_, j) => A.reduce((s, a) => s + a[i] * a[j], i === j ? 1e-9 : 0)), A.reduce((s, a, k) => s + a[i] * points[k][2], 0)]);
  for (let i = 0; i < m; i++) { let r = i; for (let k = i + 1; k < m; k++) if (Math.abs(M[k][i]) > Math.abs(M[r][i])) r = k; [M[i], M[r]] = [M[r], M[i]]; for (let k = 0; k < m; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let l = i; l <= m; l++) M[k][l] -= f * M[i][l]; } }
  const c = M.map((l, i) => l[m] / l[i]); return (x, y) => c[0] + c[1] * x * x * 1e3 + c[2] * y * 10 + c[3] * y * y * 1e2 + c[4] * x * x * y * 1e4;
}
/**
 * (26/12, passe 116) La bouche, comme le nez : une nappe lisse entre le nez, les joues et le menton, puis deux lèvres posées dessus. Celle du haut
 * dessine son arc et roule vers la fente, celle du bas est la plus pleine ; un creux sous elle, une gouttière sous le nez, les coins rentrés.
 */
function boucheSculptee(g, barbe = 0, dire = () => {}) {
  const P = g.attributes.position, R = g.attributes.aRepos, n = P.count, D = new Float32Array(n), F = new Float32Array(n), bord = [];
  const loc = (i) => [P.getX(i) / ECHELLE, (P.getY(i) - HAUT) / ECHELLE, (P.getZ(i) - AVANT) / ECHELLE], fente = (X) => 0.1078 - 17 * X * X;
  let cx = 0, m = 0; for (let i = 0; i < n; i++) if (Math.abs(R.getX(i)) < 0.002 && R.getZ(i) > 0.098 && R.getY(i) < 0.036 && R.getY(i) > 0.012) { cx += P.getX(i) / ECHELLE; m++; } cx /= m || 1;
  const tour = [];
  for (let i = 0; i < n; i++) { const X = Math.abs(R.getX(i)), Y = R.getY(i), Z = R.getZ(i); if (Z < 0.05 || X > 0.046 || Y < -0.012 || Y > 0.041) continue; if ((X > 0.0345 && Y > 0.002) || (Y > 0.0375 && X < 0.030) || (Y < 0.0010 && Y > -0.010 && X < 0.026)) { const v = loc(i); tour.push([v[0] - cx, v[1], v[2]]); } }
  const base = nappe(tour), c = (v, o, l) => Math.exp(-(((v - o) / l) ** 2));
  for (let i = 0; i < n; i++) {
    const X = Math.abs(R.getX(i)), Y = R.getY(i), Z = R.getZ(i); if (Z < 0.055 || X > 0.041 || Y < 0.0005 || Y > 0.0400) continue;
    const k = Math.min(1, X / 0.0268), d = Y - 0.0235 - 0.0023 * k * k, dedans = Math.abs(d) < 0.0130 && Z < fente(X) - 0.0020 - 0.10 * Math.abs(d); if (dedans) { F[i] = d > 0 ? 1 : -1; continue; }
    const v = loc(i), w = (1 - lisse(X, 0.0310, 0.0400)) * lisse(Y, 0.0010, 0.0085) * (1 - lisse(Y, 0.0345, 0.0395)) * lisse(Z, 0.060, 0.072), bout = Math.max(0, 1 - k ** 2.4) ** 0.75;
    const hh = 0.0082 * (1 - 0.62 * k * k) + 0.0007 * c(X, 0.0062, 0.0034) - 0.0008 * c(X, 0, 0.0028), hb = 0.0108 * (1 - 0.62 * k * k), t = d >= 0 ? d / hh : -d / hb;
    let z = d >= 0 ? 0.0027 * lisse(t, -0.30, 0.45) * (1 - 0.85 * lisse(t, 0.45, 1.25)) : 0.0036 * lisse(t, -0.25, 0.46) * (1 - lisse(t, 0.50, 1.40));
    z *= bout; if (d >= 0) z += lisse(t, 0.9, 1.3) * (0.0006 * c(X, 0.0062, 0.0030) - 0.0009 * c(X, 0, 0.0032)) - 0.0002;
    z -= 0.0013 * c(Y, 0.0075, 0.0050) * c(X, 0, 0.0200) * (1 - barbe); z -= 0.0034 * c(X, 0.0278, 0.0040) * c(d, -0.0004, 0.0052) - 0.0005 * c(X, 0.0350, 0.0050) * c(d, 0.0010, 0.0080) * (1 - barbe); /* (26/12) le coin s'enfonce, la joue le borde d'un petit bourrelet */
    D[i] = w * (base(v[0] - cx, v[1]) + z - v[2]); if (Math.abs(d) < 0.0016) bord.push([R.getX(i), d > 0 ? 1 : -1, D[i]]);
  }
  for (let i = 0; i < n; i++) if (F[i]) { let s = 0, q = 0; const x = R.getX(i); for (const b of bord) if (b[1] === F[i]) { const k = c(b[0], x, 0.0022); s += k * b[2]; q += k; } D[i] = q > 1e-3 ? s / q : 0; }
  { let a = 0, b = 0; for (const e of bord) if (Math.abs(e[0]) < 0.016) { a += e[2]; b++; } dire(b ? a / b : 0); } // (les dents reculent ou avancent avec les lèvres)
  const I = g.index.array, S = new Float32Array(n), Q = new Float32Array(n); // le geste se fond d'un point à ses voisins : aucun bord ne reste en dents de scie
  for (let r = 0; r < 14; r++) { S.fill(0); Q.fill(0); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + ((k + 1) % 3)]; if (!D[a] && !D[b]) continue; S[a] += D[b]; Q[a]++; S[b] += D[a]; Q[b]++; } for (let i = 0; i < n; i++) if (Q[i]) D[i] = 0.45 * D[i] + 0.55 * (S[i] / Q[i]); }
  const s = deformer(g, (v, i) => { v[2] += D[i] * ECHELLE; }), N = s.attributes.normal, u = new THREE.Vector3(), t = new THREE.BufferGeometry(); t.setAttribute('position', s.attributes.position); t.setIndex(s.index); t.computeVertexNormals(); const V = t.attributes.normal;
  for (let i = 0; i < n; i++) { const X = Math.abs(R.getX(i)), Y = R.getY(i), k = 0.9 * (1 - lisse(X, 0.0310, 0.0400)) * lisse(Y, 0.0010, 0.0085) * (1 - lisse(Y, 0.0345, 0.0395)) * lisse(R.getZ(i), 0.060, 0.072); if (k > 0.01) { u.set(N.getX(i) * (1 - k) + V.getX(i) * k, N.getY(i) * (1 - k) + V.getY(i) * k, N.getZ(i) * (1 - k) + V.getZ(i) * k).normalize(); N.setXYZ(i, u.x, u.y, u.z); } }
  return s;
}
/**
 * (26/12, jury 115, les trois juges : « resculpter la tête de base ») Le nez n'est plus une suite de retouches : une arête, un bout rond, deux ailes et
 * leurs narines, fondus dans la face, aux mesures de ce joueur (largeur, longueur, avancée). Chaque point du maillage vient se poser sur ce volume.
 */
function nezSculpte(g) {
  const P = g.attributes.position, R = g.attributes.aRepos, n = P.count, id = new Int32Array(n).fill(-1), zone = [], q = [], w = [];
  const loc = (i) => [P.getX(i) / ECHELLE, (P.getY(i) - HAUT) / ECHELLE, (P.getZ(i) - AVANT) / ECHELLE], moy = (f) => { let s = [0, 0, 0], m = 0; for (let i = 0; i < n; i++) { const k = f(Math.abs(R.getX(i)), R.getY(i), R.getZ(i)); if (k) { const v = loc(i); s = s.map((a, j) => a + (j ? v[j] : Math.abs(v[0])) * k); m += k; } } return s.map((a) => a / (m || 1)); };
  let bout = [0, 0, -1], cx = 0, mx = 0; const A = [];
  for (let i = 0; i < n; i++) {
    const X = Math.abs(R.getX(i)), Y = R.getY(i), Z = R.getZ(i); if (Z < 0.045 || Y < 0.030 || Y > 0.112 || X > 0.044) continue; const v = loc(i);
    if (X < 0.005 && Y > 0.046 && Y < 0.068) { cx += v[0]; mx++; if (v[2] > bout[2]) bout = v; }
    if ((X > 0.028 && X < 0.040 && Y > 0.040 && Y < 0.082) || (X < 0.024 && Y > 0.0335 && Y < 0.0385)) A.push(v);
    const k = (1 - lisse(X, 0.0235, 0.0320)) * lisse(Y, 0.0365, 0.0425) * (1 - lisse(Y, 0.080, 0.100)) * lisse(Z, 0.062, 0.076); if (k > 0.001) { id[i] = zone.length; zone.push(i); q.push(v); w.push(k); }
  }
  cx /= mx; const face = nappe(A);
  const pres = (x, y, r) => (X, Y, Z) => (Z > 0.06 ? Math.exp(-(((X - x) / r) ** 2) - ((Y - y) / r) ** 2) : 0), aile = moy(pres(0.0180, 0.0520, 0.0020)), racine = moy(pres(0, 0.0960, 0.0030));
  const L = Math.max(0.0140, Math.min(0.0205, aile[0])), ty = Math.max(aile[1] + 0.0028, Math.min(aile[1] + 0.0044, bout[1])), tz = bout[2], uni = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const oeuf = (x, y, z, a, b, d) => { const l = Math.hypot(x / a, y / b, z / d), e = Math.hypot(x / a / a, y / b / b, z / d / d); return e ? (l * (l - 1)) / e : -Math.min(a, b, d); };
  const RB = 0.0088 + 0.20 * (L - 0.0165), a0 = [racine[1] + 0.004, racine[2] - 0.0068], a1 = [ty + 0.0020, tz - 0.0098], lx = a1[0] - a0[0], lz = a1[1] - a0[1];
  const trou = (x, y, z) => oeuf(x - 0.0070 - 0.10 * (L - 0.0165), y - ty + 0.0102, z - tz + 0.0122, 0.0032, 0.0026, 0.0044); // la narine
  const f = (x, y, z) => {
    x = Math.abs(x - cx); let d = (z - face(x, y)) * 0.92;
    const t = (y - a0[0]) / lx, zr = a0[1] + 0.0070 + Math.min(1, t) * lz + 0.0008 * Math.exp(-(((t - 0.42) / 0.22) ** 2)) - 0.050 * Math.max(0, t - 0.60) ** 2; // l'arête : un toit arrondi, ses deux flancs en pente vers la joue, une bosse à peine au milieu
    let e = (z - zr + 1.42 * (Math.hypot(x, 0.0078) - 0.0078)) / 1.60;
    e = uni(e, oeuf(x, y - ty + 0.0004, z - tz + RB, RB * 1.06, RB * 0.90, RB), 0.0060); // le bout
    e = uni(e, oeuf(x - (L - 0.0072), y - ty + 0.0026, z - tz + 0.0165, 0.0058, 0.0066, 0.0108), 0.0085); // l'aile
    d = uni(d, e, 0.0190);
    return -uni(-d, trou(x, y, z), 0.0040);
  };
  const pas = 3e-4, coller = (p) => { for (let k = 0; k < 5; k++) { const d = f(p[0], p[1], p[2]), a = (f(p[0] + pas, p[1], p[2]) - d) / pas, b = (f(p[0], p[1] + pas, p[2]) - d) / pas, e = (f(p[0], p[1], p[2] + pas) - d) / pas, l = Math.max(0.2, a * a + b * b + e * e), s = Math.max(-0.004, Math.min(0.004, d)) / l; p[0] -= s * a; p[1] -= s * b; p[2] -= s * e; } };
  const V = zone.map(() => new Set()), I = g.index.array; for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = id[I[i + k]]; if (a >= 0) { V[a].add(I[i + ((k + 1) % 3)]); V[a].add(I[i + ((k + 2) % 3)]); } }
  const avant = q.map((p) => [...p]), serre = Math.min(1, L / aile[0]), leve = Math.max(0, aile[1] + 0.0042 - bout[1]); q.forEach((p) => { p[0] = cx + (p[0] - cx) * serre; p[1] -= leve * lisse(Math.abs(p[0] - cx), 0.004, 0.012); }); q.forEach(coller); // (un nez très large rentre d'abord dans la forme : sa narine perçait l'aile)
  for (let r = 0; r < TOURS_NEZ; r++) { const s = q.map((p, a) => { let u = [0, 0, 0]; for (const j of V[a]) { const v = id[j] >= 0 ? q[id[j]] : loc(j); u = u.map((x, k) => x + v[k]); } return p.map((x, k) => x + 0.5 * (u[k] / V[a].size - x)); }); s.forEach((p, a) => { coller(p); q[a] = p; }); }
  // le dedans des narines du kit, retourné, passe sous la peau : il se mêlait à elle
  const G = q.map(() => [0, 0, 0]), pt = (j) => (id[j] >= 0 ? q[id[j]] : loc(j)); for (let i = 0; i < I.length; i += 3) { if (id[I[i]] < 0 && id[I[i + 1]] < 0 && id[I[i + 2]] < 0) continue; const [a, b, e] = [pt(I[i]), pt(I[i + 1]), pt(I[i + 2])], u = b.map((x, k) => x - a[k]), t = e.map((x, k) => x - a[k]), m = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]; for (let k = 0; k < 3; k++) { const z = id[I[i + k]]; if (z >= 0) G[z] = G[z].map((x, l) => x + m[l]); } }
  const sens = (p) => { const d = f(...p), u = [f(p[0] + pas, p[1], p[2]) - d, f(p[0], p[1] + pas, p[2]) - d, f(p[0], p[1], p[2] + pas) - d], l = Math.hypot(...u) || 1; return u.map((x) => x / l); };
  const S = q.map(sens), cache = q.map((_, a) => { const l = Math.hypot(...G[a]) || 1; return (G[a][0] * S[a][0] + G[a][1] * S[a][1] + G[a][2] * S[a][2]) / l < 0.3 ? 1 : 0; });
  q.forEach((p, a) => { if (cache[a]) for (let k = 0; k < 3; k++) p[k] -= 0.0052 * S[a][k]; });
  const s = deformer(g, (v, i) => { const a = id[i]; if (a < 0) return; const k = w[a], p = q[a], o = avant[a]; v[0] += k * (p[0] - o[0]) * ECHELLE; v[1] += k * (p[1] - o[1]) * ECHELLE; v[2] += k * (p[2] - o[2]) * ECHELLE; });
  const N = s.attributes.normal, u = new THREE.Vector3(); zone.forEach((i, a) => { // la lumière lit le volume lui-même
    const k = w[a] * w[a]; u.set(...S[a]); N.setXYZ(i, N.getX(i) * (1 - k) + u.x * k, N.getY(i) * (1 - k) + u.y * k, N.getZ(i) * (1 - k) + u.z * k); u.fromBufferAttribute(N, i).normalize(); N.setXYZ(i, u.x, u.y, u.z); });
  const C = new Float32Array(n * 2); zone.forEach((i, a) => { const [x, y, z] = q[a]; C[i * 2 + 1] = lisse(0.0022 - trou(Math.abs(x - cx), y, z), 0, 0.0016); }); s.setAttribute('aOmbre', new THREE.BufferAttribute(C, 2)); // (le fond de la narine, lu par joueur-sculpte.js)
  return s;
}
const TOURS_NEZ = 24;
/** (26/12, jury 100, les trois juges : « l'angle de la mâchoire n'est pas marqué ») la joue tendue, l'angle sort sous l'oreille et le plan devant lui se creuse : la lumière casse là. */
function angler(p) {
  const X = Math.abs(p[0]), Y = p[1], Z = p[2], g = lisse(X, 0.036, 0.052); if (!g) return;
  const a = Math.exp(-(((Y - 0.0060) / 0.0130) ** 2) - ((Z - 0.002) / 0.0190) ** 2) * g, b = Math.exp(-(((Y - 0.0330) / 0.0150) ** 2) - ((Z - 0.034) / 0.0180) ** 2) * g; p[0] += (p[0] < 0 ? -1 : 1) * (0.0006 * a - 0.0030 * b); p[2] -= 0.0014 * b;
}
/**
 * (26/12, mesuré de face contre ses images) À la hauteur de la bouche, ses visages gardent 0,9 de leur largeur aux yeux, les nôtres 0,75 : une tête en
 * poire renversée, « mannequin ». Les mâchoires étroites s'ouvrent vers cette mesure, les larges ne bougent pas ; la bouche et le menton non plus.
 */
/**
 * (26/12, jury 108, les trois juges : « une même tête déclinée ») L'ossature de chacun, lue sur sa photo et rapportée aux 42 : la mâchoire, le menton,
 * la longueur sous les yeux. De −1,8 à 1,8 écart type ; une moyenne donne zéro.
 */
function ossature(forme) {
  const { nx, ny, x0, x1, y0, y1, pas } = GRILLE, tenir = (v, a, b) => Math.max(a, Math.min(b, v));
  const q = (i) => { const b = POINTS[i].map((v) => v / 1e4), u = tenir(((b[0] - x0) / (x1 - x0)) * (nx - 1), 0, nx - 1.001), v = tenir(((b[1] - y0) / (y1 - y0)) * (ny - 1), 0, ny - 1.001), c = u | 0, l = v | 0, g = (m, n, k) => forme[(n * nx + m) * 3 + k]; return [0, 1].map((k) => b[k] + pas * ((g(c, l, k) * (1 - u + c) + g(c + 1, l, k) * (u - c)) * (1 - v + l) + (g(c, l + 1, k) * (1 - u + c) + g(c + 1, l + 1, k) * (u - c)) * (v - l))); };
  const d = (a, b) => { const p = q(a), r = q(b); return Math.hypot(p[0] - r[0], p[1] - r[1]); }, L = d(234, 454), ecart = (v, m, s) => tenir((v - m) / s, -1.8, 1.8);
  return { mach: ecart(d(172, 397) / L, 0.800, 0.0177), ment: ecart(d(149, 378) / L, 0.454, 0.0167), long: ecart(((q(33)[1] + q(263)[1]) / 2 - q(152)[1]) / L, 0.8103, 0.0325) };
}
/** Une fois la mâchoire ouverte : le menton plus large ou plus fin, le bas du visage plus long ou plus court ; le cou suit sans pli. */
function ossatureMenton({ ment, long }) {
  return (p) => { const Y = p[1], av = lisse(p[2], -0.010, 0.040), cou = lisse(Y, -0.090, -0.036); p[0] *= 1 + (0.060 * ment - 0.075) * av * cou * (1 - lisse(Y, -0.012, 0.026)); /* (jury 110 : « menton massif ») plus étroit chez tous */ p[1] -= 0.0026 * long * lisse(0.066 - Y, 0, 0.090) * lisse(p[2], -0.030, 0.030) * cou; };
}
const CARREE = 0.880, PART_CARREE = 0.76; // (jury 104 : 0,895 faisait un bloc ; la mâchoire se resserre plus tôt vers le menton)
function ouvrirMachoire(g, t, mach = 0) {
  const y0 = -0.035, dy = 0.005, n = 29, L = new Float32Array(n), P = g.attributes.position, p = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    p[0] = P.getX(i) / ECHELLE; p[1] = (P.getY(i) - HAUT) / ECHELLE; p[2] = (P.getZ(i) - AVANT) / ECHELLE;
    if (p[1] < -0.06 || p[1] > 0.12 || p[2] < 0.006) continue; t(p);
    const k = Math.round((p[1] - y0) / dy); if (k >= 0 && k < n && p[2] > 0.004) L[k] = Math.max(L[k], Math.abs(p[0]));
  }
  const yeux = L[Math.round((0.090 - y0) / dy)];
  let S = L.map((l, k) => { const y = y0 + k * dy, but = yeux * (CARREE + 0.018 * mach - 0.30 * lisse(0.028 - y, 0, 0.050) + 0.10 * lisse(y, 0.030, 0.085)); return l ? PART_CARREE * Math.max(0, but / l - 1) * lisse(y, -0.034, -0.014) * (1 - lisse(y, 0.060, 0.085)) : 0; });
  for (let k = 0; k < 4; k++) S = S.map((s, i) => (S[Math.max(0, i - 1)] + 2 * s + S[Math.min(n - 1, i + 1)]) / 4);
  return (q) => { const Y = (q[1] - y0) / dy; if (Y <= 0 || Y >= n - 1) return; const i = Y | 0, s = Math.min(0.24, S[i] + (S[i + 1] - S[i]) * (Y - i)), X = Math.abs(q[0]); q[0] *= 1 + s * lisse(X, 0.016, 0.048) * lisse(q[2], -0.040, 0.004); };
}
/** (26/12, jury 106 : « le visage est plaqué sur un bloc, l'œil éloigné collé au bord ») La face tourne autour de la tête : les coins des yeux, de la bouche et les joues reculent, le milieu reste. */
const ROND = 0.0045;
/** (26/12, mesuré sur ses images) L'écart des yeux vaut 0,42 à 0,55 fois la largeur du visage ; le nôtre 0,39 : l'œil, la paupière et le sourcil s'écartent d'un bloc. */
const ECART = 0.0006; /* (à l'aveugle, 2 juges sur 3 : écarté, l'œil lointain s'écrase au bord du visage) */
function ecarter(p) { const X = Math.abs(p[0]), k = lisse(X, 0.003, 0.022) * (1 - lisse(X, 0.047, 0.069)) * Math.exp(-(((p[1] - 0.104) / 0.030) ** 4)) * lisse(p[2], 0.020, 0.050); p[0] += Math.sign(p[0]) * ECART * k; }
function arrondir(p) { const X = Math.min(Math.abs(p[0]), 0.060), a = lisse(p[2], -0.010, 0.050); p[2] -= ROND * a * (X / 0.050) ** 2; }
/**
 * (27/12, mesuré de face sur ses quatre images, en part de la largeur aux yeux) Le contour du visage, posé en tout dernier : de la pommette au menton,
 * une seule ligne. Les nôtres s'évasaient à la joue puis se pinçaient à hauteur de bouche. Chacun garde un tiers de ce qui le distingue.
 */
const CONTOUR = [[-0.030, 0.41], [-0.012, 0.545], [0.004, 0.655], [0.020, 0.742], [0.036, 0.812], [0.056, 0.892], [0.076, 0.960], [0.095, 1]];
function contour(g, barbe = 0, mach = 0) {
  const y0 = -0.035, dy = 0.005, n = 30, L = new Float32Array(n), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const Y = (P.getY(i) - HAUT) / ECHELLE, Z = (P.getZ(i) - AVANT) / ECHELLE, k = Math.round((Y - y0) / dy); if (Z > (Y > 0 && Y < 0.040 ? -0.020 : 0.012) && k >= 0 && k < n) L[k] = Math.max(L[k], Math.abs(P.getX(i)) / ECHELLE); }
  const lu = (y) => { const i = Math.max(1, CONTOUR.findIndex((q) => q[0] >= y)), a = CONTOUR[i - 1], b = CONTOUR[i]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); }, yeux = L[Math.round((0.095 - y0) / dy)];
  let S = Array.from(L, (l, k) => { const y = y0 + k * dy; if (!l || y > 0.095 || y < -0.030) return 0; const T = lu(y) + (0.020 * mach + 0.02 * barbe) * (1 - lisse(y, 0.030, 0.060)), r = l / yeux; return ((T + 0.33 * (r - T)) / r - 1) * lisse(y, -0.034, -0.012) * (1 - lisse(y, 0.078, 0.095)) * (1 - 0.5 * barbe); });
  for (let k = 0; k < 3; k++) S = S.map((v, i) => (S[Math.max(0, i - 1)] + 2 * v + S[Math.min(n - 1, i + 1)]) / 4);
  if (globalThis.CONTOUR_LU) console.warn('contour', Array.from(L, (l) => (l / yeux).toFixed(2)).join(' '), '|', S.map((v) => v.toFixed(2)).join(' '));
  return deformer(g, (v) => { const x = v[0] / ECHELLE, X = Math.abs(x), Z = (v[2] - AVANT) / ECHELLE, y = ((v[1] - HAUT) / ECHELLE - y0) / dy; if (y <= 0 || y >= n - 1 || Z < -0.045) return; const i = y | 0, k = S[i] + (S[i + 1] - S[i]) * (y - i); v[0] *= 1 + k * lisse(X, 0.024, 0.052) * lisse(Z, -0.045, 0.008); });
}
/**
 * (27/12, vu de très près) La fente des lèvres : le maillage y a peu de points, elle faisait des angles et ses coins tombaient. Le bord de chaque lèvre
 * se pose sur une courbe lisse, la même à gauche et à droite, coins relevés ; la bouche fermée ne garde qu'une ligne.
 */
function levresNettes(g) {
  const P = g.attributes.position, R = g.attributes.aRepos, n = P.count, pas = 0.0012, M = 23, N = 2 * M + 1, fente = (X) => 0.0235 + 0.0023 * Math.min(1, X / 0.0268) ** 2;
  let cx = 0, m = 0; for (let i = 0; i < n; i++) if (Math.abs(R.getX(i)) < 0.002 && R.getZ(i) > 0.098 && R.getY(i) < 0.036 && R.getY(i) > 0.012) { cx += P.getX(i) / ECHELLE; m++; } cx /= m || 1;
  const L = []; for (let i = 0; i < n; i++) { const X = Math.abs(R.getX(i)), d = R.getY(i) - fente(X); if (X < 0.030 && Math.abs(d) < 0.0060 && R.getZ(i) > 0.1078 - 17 * X * X - 0.0060) L.push([P.getX(i) / ECHELLE - cx, (P.getY(i) - HAUT) / ECHELLE, P.getZ(i) / ECHELLE, d >= 0 ? 1 : -1]); }
  const borde = (s) => { const A = Array(N).fill(null); for (let b = 0; b < N; b++) { const x = (b - M) * pas, V = L.filter((v) => v[3] === s && Math.abs(v[0] - x) < 0.0010); if (V.length < 2) continue; const z = Math.max(...V.map((v) => v[2])); A[b] = s * Math.min(...V.filter((v) => v[2] > z - 0.0034).map((v) => s * v[1])); } return A; }; // (ce qu'on voit de face : le bas de la lèvre du haut, le haut de celle du bas)
  const ligne = (A) => { let a = 0, b = 0, c = 0, d = 0, e = 0; A.forEach((y, k) => { const x = (k - M) * pas; if (y === null || Math.abs(x) > 0.0235) return; const u = x * x * 1e3; a++; b += u; c += u * u; d += y; e += u * y; }); const D = a * c - b * b; return D ? [(d * c - b * e) / D, ((a * e - b * d) / D) * 1e3] : null; };
  const H = borde(1), B = borde(-1), h = ligne(H), l = ligne(B); if (!h || !l) return g;
  if (h[0] - l[0] < 0.0026) { const y = 0.5 * (h[0] + l[0]), k = Math.max(3.2, 0.5 * (h[1] + l[1])); h[0] = l[0] = y; h[1] = l[1] = k; } // (fermée : une seule ligne, coins relevés)
  const ecart = (A, q) => { let D = A.map((y, k) => (y === null ? null : q[0] + q[1] * ((k - M) * pas) ** 2 - y)); for (let r = 0; r < 60 && D.includes(null); r++) D = D.map((v, k) => v ?? D[k - 1] ?? D[k + 1] ?? null); return D.map((v, k) => ((D[k - 1] ?? v) + 2 * v + (D[k + 1] ?? v)) / 4); }, EH = ecart(H, h), EB = ecart(B, l);
  return deformer(g, (v, i) => {
    const X = Math.abs(R.getX(i)), d = R.getY(i) - fente(X); if (X > 0.040 || Math.abs(d) > 0.0110 || R.getZ(i) < 0.066) return; const devant = lisse(R.getZ(i), 0.1078 - 17 * X * X - 0.0110, 0.1078 - 17 * X * X - 0.0040); if (!devant) return; // (le dedans de la bouche ne bouge pas : il se déchirait bouche ouverte)
    const b = Math.max(0, Math.min(N - 1.001, (v[0] / ECHELLE - cx) / pas + M)), k = b | 0, de = (E) => E[k] + (E[k + 1] - E[k]) * (b - k), c = lisse(X, 0.0225, 0.0300), e = d >= 0 ? de(EH) : de(EB), moyen = 0.5 * (de(EH) + de(EB));
    v[1] += (e + (moyen - e) * c) * (1 - lisse(Math.abs(d), 0.0030, 0.0110)) * (1 - lisse(X, 0.0270, 0.0400)) * devant * ECHELLE;
  });
}
/** (27/12, les trois juges : « de trois quarts, la joue est une grande surface plate ») L'os de la pommette avance, la joue se tend dessous, l'angle de la mâchoire ressort. Trois volumes larges, posés après tout polissage. */
function pommettes(g, plein = 0) {
  const rond = Math.max(0, Math.min(1, plein));
  return deformer(g, (v) => { // (lu sur la forme finie : les places de repos, serrées par endroits, y traçaient des cicatrices)
    const X = v[0] / ECHELLE, x = Math.abs(X), y = (v[1] - HAUT) / ECHELLE, z = (v[2] - AVANT) / ECHELLE; if (y < -0.045 || y > 0.100 || z < -0.03) return;
    // (27/12, les juges : « une découpe collée sur une face plate ») la bouche tourne autour des dents : le milieu s'avance, les coins reculent dans une petite fossette
    { const b = Math.exp(-(((y - 0.0245) / 0.0135) ** 2)) * lisse(z, 0.052, 0.068); v[2] += (0.0012 * Math.exp(-((x / 0.0130) ** 2)) - 0.0021 * Math.exp(-(((x - 0.0275) / 0.0085) ** 2))) * b * ECHELLE; }
    // (27/12, à côté de ses images) la lèvre du bas est un vrai volume : pleine au milieu, elle roule vers l'avant, et un creux net la sépare du menton
    { const f = 0.0235 + 0.0023 * Math.min(1, x / 0.0268) ** 2, u = y - f, c = Math.max(0, 1 - (x / 0.0245) ** 2) * lisse(z, 0.060, 0.074); if (u < 0.0004) v[2] += (0.0011 * Math.exp(-(((u + 0.0048) / 0.0038) ** 2)) * c - 0.0008 * Math.exp(-(((u + 0.0135) / 0.0042) ** 2)) * c) * ECHELLE; }
    const s = Math.sign(X), av = lisse(z, -0.020, 0.035) * lisse(x, 0.018, 0.050);
    // (27/12) des arêtes, pas des bosses : l'os file de l'oreille vers l'aile du nez, le creux le suit dessous, puis la ligne de la mâchoire
    const crete = 0.0610 + 0.55 * (x - 0.0520), d = y - crete, plat = lisse(x, 0.030, 0.046), arete = (u, h, b) => Math.exp(-((u / (u > 0 ? h : b)) ** 2));
    const os = 0.0054 * arete(d, 0.0170, 0.0130) * plat * (1 - lisse(y, 0.066, 0.088)), creux = 0.0022 * (1 - 0.55 * rond) * arete(d + 0.0290, 0.0190, 0.0200) * lisse(x, 0.034, 0.050) * lisse(z, -0.005, 0.030) * (1 - 0.6 * lisse(z, 0.066, 0.086));
    const bord = -0.0010 - 0.34 * (0.0560 - x), mach = 0.0036 * (1 - 0.4 * rond) * arete(y - bord, 0.0110, 0.0080) * lisse(x, 0.026, 0.046) * lisse(z, -0.020, 0.010);
    v[0] += s * (0.62 * os - 0.8 * creux + 0.75 * mach) * av * ECHELLE; v[2] += (0.70 * os - 0.45 * creux + 0.35 * mach) * av * ECHELLE;
    // (27/12, les juges : « la mâchoire se dissout dans le cou ») le dessous rentre d'un coup sous l'arête, de l'angle au menton
    const sous = 0.0046 * (1 - 0.6 * rond) * lisse(bord - y, 0.0020, 0.0150) * (1 - lisse(bord - y, 0.0300, 0.0700)) * lisse(x, 0.022, 0.040) * lisse(z, -0.022, 0.004); v[0] -= s * sous * ECHELLE; v[2] -= 0.35 * sous * ECHELLE;
  });
}
/**
 * (27/12, coupe mesurée à hauteur de joue) Entre la bouche et l'oreille, la peau ne reculait que de 4 mm : une plaque, puis un coin, « une boîte ».
 * À chaque hauteur, le contour vu de dessus est ramené vers une courbe qui tourne d'un trait, du coin des lèvres à l'oreille. Ni le nez, ni la bouche, ni l'œil.
 */
const TOURNE = 0.32; // (jury : à 0,75, la joue gonfle et la mâchoire se perd dans le cou)
function tourner(g, barbe = 0) {
  const P = g.attributes.position, y0 = -0.040, dy = 0.006, H = 22, T = 18, da = Math.PI / 2 / T, axe = 0.012, R = Array.from({ length: H }, () => new Float32Array(T)), lit = (i) => [Math.abs(P.getX(i)) / ECHELLE, (P.getY(i) - HAUT) / ECHELLE, (P.getZ(i) - AVANT) / ECHELLE - axe];
  for (let i = 0; i < P.count; i++) { const [x, y, z] = lit(i), h = Math.round((y - y0) / dy), a = Math.floor(Math.atan2(x, z) / da); if (h < 0 || h >= H || a < 0 || a >= T) continue; R[h][a] = Math.max(R[h][a], Math.hypot(x, z)); } // (la peau seule : le dedans de la bouche est plus près de l'axe)
  let C = R.map((r) => { // r = a + b t² + c t⁴, moindres carrés, du coin des lèvres à l'oreille
    const M = [[1e-6, 0, 0, 0], [0, 1e-4, 0, 0], [0, 0, 2e-3, 0]]; r.forEach((v, k) => { const t = (k + 0.5) * da; if (!v || t < 0.24 || t > 1.50) return; const b = [1, t * t, t ** 4]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) M[i][j] += b[i] * b[j]; M[i][3] += b[i] * v; } });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (k !== i) { const q = M[k][i] / M[i][i]; for (let l = i; l < 4; l++) M[k][l] -= q * M[i][l]; } return M.map((l, i) => l[3] / l[i]); });
  for (let n = 0; n < 2; n++) C = C.map((c, i) => c.map((v, k) => (C[Math.max(0, i - 1)][k] + 2 * v + C[Math.min(H - 1, i + 1)][k]) / 4));
  return deformer(g, (v) => {
    const x = v[0] / ECHELLE, X = Math.abs(x), y = (v[1] - HAUT) / ECHELLE, z = (v[2] - AVANT) / ECHELLE - axe, t = Math.atan2(X, z), b = (y - y0) / dy; if (b <= 0 || b >= H - 1 || t < 0.1 || t > 1.57) return;
    const k = b | 0, r = Math.hypot(X, z), c = (j) => C[k][j] + (C[k + 1][j] - C[k][j]) * (b - k), but = c(0) + c(1) * t * t + c(2) * t ** 4;
    const w = TOURNE * (1 - 0.6 * barbe) * lisse(X, 0.024, 0.036) * lisse(y, 0.014, 0.034) * (1 - lisse(y, 0.066, 0.084)) * (1 - lisse(t, 1.25, 1.5)); if (!w) return;
    const d = Math.max(-0.0090, Math.min(0.0050, but - r)) * w; v[0] += ((d * x) / r) * ECHELLE; v[2] += ((d * z) / r) * ECHELLE;
  });
}
/**
 * (27/12, le jury, trois fois sur trois : « une paupière mince ») La paupière du haut, une vraie épaisseur : son bord, lu sur la forme finie, se bombe
 * en bourrelet devant l'œil, et un pli se creuse au-dessus. Rend de quoi appliquer le même relief aux cils, posés dessus.
 */
const PAUPIERE = [0.0022, 0.0019];
const BOURRELET = 0.0017, PLI = 0.0013;
function paupiere(g) {
  const P = g.attributes.position, N = 11, X0 = 0.0170, PAS = 0.0030, lire = (i) => [Math.abs(P.getX(i)) / ECHELLE, (P.getY(i) - HAUT) / ECHELLE, (P.getZ(i) - AVANT) / ECHELLE];
  const avant = Array(N).fill(-9), bord = Array(N).fill(9), dans = (f) => { for (let i = 0; i < P.count; i++) { const [x, y, z] = lire(i); if (y < 0.0995 || y > 0.1240) continue; const b = (x - X0) / PAS; for (let n = Math.max(0, Math.ceil(b - 1)); n <= Math.min(N - 1, Math.floor(b + 1)); n++) f(n, y, z); } };
  dans((n, y, z) => { avant[n] = Math.max(avant[n], z); }); dans((n, y, z) => { if (z > avant[n] - 0.0075) bord[n] = Math.min(bord[n], y); });
  for (let k = 0; k < 2; k++) { const l = [...bord]; for (let n = 1; n < N - 1; n++) bord[n] = (l[n - 1] + 2 * l[n] + l[n + 1]) / 4; }
  return (h) => deformer(h, (v) => {
    const x = Math.abs(v[0]) / ECHELLE, y = (v[1] - HAUT) / ECHELLE, z = (v[2] - AVANT) / ECHELLE; if (y < 0.092 || y > 0.128 || z < 0.055) return;
    const b = Math.max(0, Math.min(N - 1.001, (x - X0) / PAS)), n = b | 0, d = y - (bord[n] + (bord[n + 1] - bord[n]) * (b - n)), la = lisse(x, 0.0170, 0.0250) * (1 - lisse(x, 0.0430, 0.0500)); if (!la || d < -0.008) return;
    const r = BOURRELET * Math.exp(-(((d - 0.0008) / 0.0030) ** 2)) * la, c = PLI * Math.exp(-(((d - 0.0058) / 0.0024) ** 2)) * la;
    v[2] += (r - c) * ECHELLE; v[1] -= 0.35 * r * ECHELLE; });
}
/** (27/12, le jury : « un crâne en œuf ») Rasé ou chauve, rien ne cache le crâne : il reste large plus haut, puis tourne d'un trait, au lieu de finir en pointe. */
function craneRond(g) {
  return deformer(g, (v) => { const y = (v[1] - HAUT) / ECHELLE, X = Math.abs(v[0]) / ECHELLE; if (y < 0.118) return; v[0] *= 1 + 0.068 * lisse(y, 0.118, 0.176) * lisse(X, 0.004, 0.030) * (1 - 0.5 * lisse(y, 0.186, 0.205)); });
}
/** (27/12, vu de profil) Tout est posé. Le menton roule : son bord du bas et ses deux coins reculent, il était coupé au carré. Puis la joue et le dessous de l'œil se fondent : une fine cicatrice y descendait vers la bouche. */
const OREILLE = { sort: 0.22, taille: 0.0, pose: 0.0125 };
function finir(g, barbe = 0) {
  const lit = (x, y, z) => [Math.abs(x) / ECHELLE, (y - HAUT) / ECHELLE, (z - AVANT) / ECHELLE];
  const f = deformer(g, (v) => {
    const [X, y, z] = lit(...v); if (y < -0.135) return;
    { // (27/12, silhouette mesurée sur ses images) l'oreille : du sourcil au bas du nez, et deux fois plus sortie ; la nôtre s'arrêtait à mi-hauteur du nez
      const o = lisse(X, 0.0660, 0.0735) * (1 - lisse(Math.abs(z + 0.004), 0.042, 0.062)) * lisse(y, 0.028, 0.044) * (1 - lisse(y, 0.128, 0.146)), d = y - 0.088, b = 1 - lisse(y, 0.064, 0.108);
      if (o) { v[0] += Math.sign(v[0]) * (OREILLE.sort * (0.25 + 0.75 * b) * Math.max(0, X - 0.0705) + 0.0012 * b * lisse(X, 0.0715, 0.0770)) * o * ECHELLE; v[1] += (OREILLE.taille * d - OREILLE.pose) * o * ECHELLE;
        const f = (v[1] - HAUT) / ECHELLE, r = 0.0535 - f; if (r > 0) { v[1] += 0.62 * r * o * ECHELLE; v[2] += 0.25 * r * o * ECHELLE; } } } // le lobe s'arrondit
    if (y > 0.062) return;
    { const k = lisse(0.012 - y, 0, 0.030) * lisse(y, -0.108, -0.056); if (k) v[0] *= 1 + (0.075 - 0.056 * lisse(y, -0.070, -0.010)) * k; } // (27/12, silhouette mesurée sur ses images) sous la mâchoire, le cou fait 0,80 fois l'écart des tempes ; le nôtre 0,70
    if (y < -0.062 || z < -0.020) return; const av = lisse(z, 0.034, 0.075) * (1 - 0.7 * barbe) * lisse(y, -0.062, -0.046);
    const bas = Math.max(0, Math.min(1, (-0.008 - y) / 0.026)), coin = lisse(X, 0.006, 0.032) * lisse(0.010 - y, 0, 0.020);
    { const fin = Math.exp(-(((y - 0.0250) / 0.0190) ** 2)), angle = Math.exp(-(((y - 0.0040) / 0.0120) ** 2)) * (1 - lisse(z, 0.020, 0.050)); v[0] *= 1 + (0.030 * angle + 0.034 * fin * (1 - lisse(z, 0.085, 0.100))) * lisse(X, 0.030, 0.050) * (1 - 0.6 * barbe); } // (27/12, les juges : « le bas des joues trop large, sans angle de mâchoire »)
    v[2] -= (0.0100 * bas * bas + 0.0020 * coin) * av * ECHELLE; v[1] += 0.0022 * coin * bas * av * ECHELLE;
  });
  const attache = polir(f, (x, y, z) => { const [X, Y, Z] = lit(x, y, z); return 0.9 * lisse(X, 0.050, 0.060) * (1 - lisse(X, 0.0735, 0.0765)) * lisse(Y, 0.018, 0.030) * (1 - lisse(Y, 0.066, 0.080)) * lisse(Z, -0.012, 0.004) * (1 - lisse(Z, 0.036, 0.050)); }, 24, 30); // (devant le lobe, un pli courait vers la joue)
  const rond = polir(attache, (x, y, z) => { const [X, Y, Z] = lit(x, y, z); return 0.8 * lisse(X, 0.0690, 0.0730) * (1 - lisse(Y, 0.056, 0.066)) * lisse(Y, 0.030, 0.040) * (1 - lisse(Math.abs(Z + 0.004), 0.036, 0.046)); }, 7, 10); // (le lobe, anguleux)
  return polir(rond, (x, y, z) => { const [X, Y, Z] = lit(x, y, z);
    return 0.95 * lisse(Z, 0.030, 0.050) * lisse(X, 0.0230, 0.0290) * (1 - lisse(X, 0.0400, 0.0480)) * lisse(Y, 0.034, 0.046) * (1 - lisse(Y, 0.0760, 0.0840)); }, 6, 26); // (la seule cicatrice : plus large, l'os de la joue s'effaçait)
}
export function teteBola(base, A) {
  return memoire('t' + JSON.stringify([A.forme, A.joues, A.machoire, A.menton, A.nez, A.sourcils, A.levres, A.bouche, A.regard, A.oreilles, A.cheveux, A.barbe, A.lunettes, A.photo?.forme, A.portrait, A.photo?.haut, A.photo?.longue, A.photo?.volume, A.photo?.sourcils]), 60, () => {
    const pose = traits(A), tendue = joueTendue(base.tete, pose), os = A.photo ? ossature(A.photo.forme) : null, ouvre = os && ouvrirMachoire(base.tete, (p) => { pose(p); tendue(p); }, os.mach), finit = os && ossatureMenton(os), carree = os ? (p) => { ouvre(p); finit(p); } : () => {}, t = (p) => { pose(p); tendue(p); carree(p); angler(p); if (A.photo) { ecarter(p); arrondir(p); } }, dans = (f) => (p) => { p[0] /= ECHELLE; p[1] = (p[1] - HAUT) / ECHELLE; p[2] = (p[2] - AVANT) / ECHELLE; f(p); p[0] *= ECHELLE; p[1] = p[1] * ECHELLE + HAUT; p[2] = p[2] * ECHELLE + AVANT; };
    const poser = (g, f = t) => repos(g, deformer(g, dans(f))), souder = (L) => (L.length > 1 ? mergeGeometries(L) : L[0]);
    // (24/12, à côté de ses images) les sourcils : épais, taillés, bas près du nez, cassés aux deux tiers, la queue fine. La bande du kit est redessinée, colonne par colonne.
    const S = base.sourcils, B = 14, bas = Array(B).fill(9), haut = Array(B).fill(-9), col = (x) => Math.min(B - 1, Math.max(0, ((Math.abs(x) - 0.010) / 0.052) * B - 0.5)), lu = A.photo?.sourcils, gros = 1 + (lu ? 0.40 : A.sourcils >= 0 ? 0.42 : 0.30) * (A.sourcils - 0.2);
    // (24/12) la forme du sourcil de chacun, lue sur sa photo (sourcilsDe) : fin ou fourni, plein ou léger près du nez, plat ou en arc
    const long = (l, u) => { const T = [0.12, 0.3, 0.5, 0.7]; if (u <= T[0]) return l[0]; for (let i = 1; i < 4; i++) if (u <= T[i]) return l[i - 1] + (l[i] - l[i - 1]) * lisse(u, T[i - 1], T[i]); return l[3]; };
    const fourni = lu?.slice(0, 4).map((v, i) => Math.max(i ? 0.92 : 0.96, Math.min(1.24, (v / 100) ** 0.90))), creux = lu ? lu.slice(4).reduce((s, v) => s + v / 4, 0) : 0, cintre = A.photo ? humeur(A.photo.forme).arc : 0 /* (26/12, jury 100 : « les mêmes sourcils ») plat chez l'un, en arc chez l'autre */, arc = lu?.slice(4).map((v) => 0.00006 * Math.max(-14, Math.min(14, v - creux)));
    for (let i = 0; i < S.attributes.position.count; i++) { const b = Math.round(col(S.attributes.position.getX(i) / ECHELLE)), y = (S.attributes.position.getY(i) - HAUT) / ECHELLE; bas[b] = Math.min(bas[b], y); haut[b] = Math.max(haut[b], y); }
    const entre = (l, x) => { const i = Math.min(B - 2, x | 0); return l[i] + (l[i + 1] - l[i]) * (x - i); };
    // (24/12) l'air fâché : une fois ses traits posés, la pente du sourcil, du nez vers la tempe, est ramenée à celle d'un visage au repos
    const pente = [-1, 1].map((s) => { const a = [s * 0.018, 0.1145, 0.098], b = [s * 0.043, 0.1168, 0.088]; t(a); t(b); const k = (b[1] - a[1]) / Math.max(0.01, Math.abs(b[0]) - Math.abs(a[0])); return k - (k > -0.02 ? 0.008 + 0.42 * (k + 0.02) : 0.008); }), leve = pente.map((e) => 0.0005 * lisse(e, 0.030, 0.050)); // (celui qui fronce : la tête du sourcil remonte ; l'air triste, jamais)
    // (24/12) trop hauts, ils donnent l'air étonné : au-delà d'un écart ordinaire avec l'œil, on les ramène, de la même hauteur des deux côtés
    const descend = (() => { let e = 0; for (const s of [-1, 1]) { const a = [s * 0.034, 0.1160, 0.095], b = [s * 0.034, 0.0985, 0.092]; t(a); t(b); e += (a[1] - b[1]) / 2; } return 0.0016 + 0.78 * Math.max(0, e - 0.0158); /* (26/12, posé sur son image) le sourcil touche presque l'œil, une paupière à peine visible */ })();
    const sourcils = poser(S, (p) => { const x = col(p[0]), u = x / (B - 1), b = entre(bas, x), h = entre(haut, x), v = Math.max(-0.5, Math.min(0.5, (p[1] - b) / Math.max(1e-4, h - b) - 0.5));
      const ligne = u < 0.64 ? 0.1139 + 0.0038 * (1 + 0.45 * cintre) * lisse(u, -0.10, 0.70) : 0.1175 + 0.0020 * cintre - 0.0062 * (1 + 0.45 * cintre) * ((u - 0.64) / 0.36) ** 1.35, ep = 0.0118 * gros * (lu ? long(fourni, u) : 1) * lisse(u, -0.30, 0.03) * (1 - 0.66 * lisse(u, 0.48, 1.0)); { const X = Math.abs(p[0]); if (X > 0.052) p[0] = Math.sign(p[0]) * (0.052 + 0.55 * (X - 0.052)); } /* (une queue courte et franche, comme sur ses images, plus d'aiguille) */ p[1] = ligne + v * ep + (lu ? long(arc, u) : 0); p[2] += 0.0001 + 0.0012 * (1 - 4 * v * v) * lisse(u, 0, 0.12) * lisse(1 - u, 0, 0.25); t(p); p[1] -= pente[p[0] < 0 ? 0 : 1] * (Math.min(Math.abs(p[0]), 0.050) - 0.034) + descend - leve[p[0] < 0 ? 0 : 1] * (1 - lisse(Math.abs(p[0]), 0.016, 0.032)); }); // (26/12, jury 108 : « tout le monde fronce ») la tête du sourcil remonte
    // (24/12) les dents et la langue sont dans la pièce des yeux : elles suivent la bouche de ce joueur, pas son œil (elles perçaient la joue d'un visage étroit)
    const globeNu = traits(A, true), globe = A.photo ? (p) => { globeNu(p); ecarter(p); arrondir(p); } : globeNu, dent = (p) => { const X = Math.min(Math.abs(p[0]), 0.0245), l = (X / 0.0252) ** 2, q = [Math.sign(p[0]) * X, 0.0235 + 0.0023 * l, 0.1076 - 0.0098 * l], [x, y, z] = q; t(q); p[0] = 1.10 * p[0] + q[0] - x; p[1] += q[1] - y; p[2] += q[2] - z + recul; };
    let recul = 0; const nue = finir(pommettes(tourner(contour(levresNettes(charpente(visagePoli(boucheSculptee(nezSculpte(plansJoue(ourletHaut((A.barbe === 'pleine' || A.barbe === 'courte' ? (g) => g : mentonLisse)(nezLisse(levreLisse(joueLisse(poser(nuqueLisse(base.tete), ourler(t)))))), A.barbe === 'pleine' || A.barbe === 'courte' ? 1 : 0), A.barbe === 'pleine' || A.barbe === 'courte' ? 1 : 0, A.photo ? lisse(humeur(A.photo.forme).sourire, -0.1, 0.6) : 0)), A.barbe === 'pleine' || A.barbe === 'courte' ? 1 : 0, (z) => { recul = z; })), A.barbe === 'pleine' || A.barbe === 'courte' ? 1 : A.barbe && A.barbe !== 'aucune' && A.barbe !== 'sans' ? 0.7 : 0)), A.barbe === 'pleine' || A.barbe === 'courte' ? 1 : 0, os?.mach ?? 0), A.barbe === 'pleine' || A.barbe === 'courte' ? 1 : 0), A.joues ?? 0), A.barbe === 'pleine' || A.barbe === 'courte' ? 1 : 0), ourle = paupiere(nue), tete = (A.cheveux === 'rase' || !base[A.cheveux] ? craneRond : (g) => g)(ourle(nue));
    const yeux = poser(base.yeux, (p) => (p[1] < 0.060 ? dent : globe)(p)), oeil = [OEIL[0] * ECHELLE, OEIL[1] * ECHELLE + HAUT, OEIL[2] * ECHELLE + AVANT]; dans(globe)(oeil); yeux.userData = { oeil }; // (le centre du sien, autour duquel il tourne ; un objet neuf : clone() partage celui de la base)
    const coupe = () => { // la coupe de la sculpture, puis la sienne
      const g = base[A.cheveux]; if (!A.photo) return poser(g, t); const air = humeur(A.photo.forme), libre = !A_SENS.has(A.cheveux);
      return poser(libre && air.biais > 0 ? miroir(g) : g, coiffe(g, A.photo.haut, t, A.cheveux === 'long', libre ? peigne(air) : null, { toupet: 1, boucle: 0.6, frise: 0.55, afro: 0.25 }[A.cheveux] ?? 0));
    };
    return {
      tete, yeux,
      poils: souder([sourcils, ourle(poser(base.cils, (p) => { affinerCils(p); p[1] -= 0.0003; p[2] += 0.0010; t(p); })), ...(base[A.cheveux] && A.cheveux !== 'rase' ? [coupe()] : []), ...((!A.photo || A.photo.autreBarbe) && VOLUMES.has(A.barbe) ? [barbu(poser(base[A.barbe], (p) => { rentrerBarbe(p); t(p); }))] : [])]),
      ...(A.lunettes !== 'aucune' && base['lunettes-' + A.lunettes] ? { lunettes: epaissir(poser(base['lunettes-' + A.lunettes], monture(t)), A.lunettes === 'epaisses' ? 0 : 0.0008) } : {}),
    };
  });
}

// ── le corps : la carrure, autour des os (pose de liaison, en T) ──
const EPAULE_X = 0.17, jambeX = (y) => 0.100 + 0.040 * lisse(0.85 - y, 0, 0.5);
/**
 * (24/12, à côté de ses images) La silhouette d'un sportif, pour tous : la poitrine et le dos plus larges, la taille plus fine, l'avant-bras
 * plein près du coude et fin au poignet. Autour des os, comme la carrure : le corps et la tenue ensemble.
 */
const DOIGTS_Z = [0.0195, -0.0095, -0.0345, -0.0582]; // l'axe de chaque doigt, bras en croix (corps.py, DOIGTS)
function athlete(p) {
  const s = Math.sign(p[0]), X = Math.abs(p[0]), y = p[1], g = (v, o, l) => Math.exp(-(((v - o) / l) ** 2)), av = lisse(p[2], -0.05, 0.05), ar = 1 - av; // (av : du dos au ventre, sans marche sur la couture)
  if (y > 0.60 && y <= 0.93 && X < 0.32) p[0] *= 1 - 0.080 * lisse(y, 0.70, 0.93); // (24/12) les hanches suivent la taille : le V de ses images
  if (y > 0.93 && X < 0.32) { // le buste
    const b = 1 - lisse(X, 0.17, 0.32), k = (0.060 * g(y, 1.335, 0.095) - 0.080 * lisse(y, 0.93, 1.02) - (0.080 + 0.060 * g(y, 1.09, 0.100)) * lisse(1.27 - y, 0, 0.17)) * lisse(1.47 - y, 0, 0.05);
    p[0] = s * (X + Math.min(X, 0.17) * k * b); p[2] = -0.02 + (p[2] + 0.02) * (1 + (-0.11 * av * g(y, 1.27, 0.08) + 0.055 * ar * g(y, 1.32, 0.08) + (0.02 * av - 0.045 * ar) * g(y, 1.06, 0.08)) * b * lisse(y, 0.93, 0.99)); }
  if (y > 1.36 && X > 0.12 && X < 0.34) p[1] += 0.002 * g(X, 0.205, 0.058) * lisse(y, 1.36, 1.44); // (le jury) l'épaule plus haute et plus ronde au deltoïde
  if (y > 1.2 && X > 0.24) { // le bras : l'épaule et le biceps, l'avant-bras, le poignet
    const k = 1 - 0.05 * lisse(X, 0.36, 0.44) * lisse(0.72 - X, 0, 0.06) + 0.015 * g(X, 0.40, 0.05) + 0.035 * g(X, 0.462, 0.030) + 0.110 * g(X, 0.550, 0.052) + 0.030 * g(X, 0.650, 0.050) + 0.075 * g(X, 0.715, 0.050) - 0.015 * lisse(X, 0.735, 0.775); p[1] = 1.417 + (p[1] - 1.417) * k * (1 - (p[1] > 1.417 ? 0.22 : 0.06) * g(X, 0.712, 0.034)); p[2] = -0.037 + (p[2] + 0.037) * k * (1 - (p[2] > -0.037 ? 0.10 : 0.03) * g(X, 0.708, 0.026)); }
  if (y > 1.2 && X > 0.40 && X < 0.53) p[2] -= 0.0120 * g(X, 0.462, 0.018) * lisse(-0.037 - p[2], 0, 0.030); // la pointe du coude : plié, il ne finit plus en carré
  if (y > 1.2 && X > 0.34 && X < 0.56) p[2] += 0.0085 * g(X, 0.446, 0.034) * lisse(p[2] + 0.037, 0, 0.030); // le pli du coude : le biceps y descend en pente douce, sans marche
  if (X > 0.795 && y > 1.2) { let c = DOIGTS_Z[0]; for (const d of DOIGTS_Z) if (Math.abs(p[2] - d) < Math.abs(p[2] - c)) c = d; const o = 1.4085 - 0.024 * lisse(X, 0.812, 0.890) - 0.004 * lisse(X, 0.80, 0.83), f = lisse(X, 0.800, 0.822); p[2] = c + (p[2] - c) * (1 - 0.05 * f); p[1] = o + (p[1] - o) * (1 + 0.16 * f); } // les doigts : ronds et charnus comme sur ses images, un jour entre chacun
  if (y > 1.2 && X > 0.700 && X < 0.830) { const k = lisse(X, 0.700, 0.745) * lisse(0.830 - X, 0, 0.040) * (1 - lisse(p[2], 0.002, 0.018)), q = 1.4115; p[1] = q + (p[1] - q) * (1 + (p[1] < q ? 0.30 : 0.10) * k); } // la paume épaisse, le talon de la main plein
  if (y < 0.95 && y > 0.6 && X < 0.32) p[2] = -0.012 + (p[2] + 0.012) * (1 - (0.09 + 0.04 * av) * g(y, 0.81, 0.075)); // le bassin : ni ventre ni fesses qui débordent du short
}
/** Ce qui s'écarte des os du joueur : le torse, les bras, les jambes ; ni les mains, ni les pieds. c : −1 fin, 1 costaud. */
function gabarit(c, brut = true) {
  const buste = 1 + (c > 0 ? 0.075 : 0.055) * c, ventre = 1 + (c > 0 ? 0.13 : 0.06) * c, bras = 1 + (c > 0 ? 0.15 : 0.10) * c, cuisse = 1 + (c > 0 ? 0.10 : 0.08) * c;
  return (p) => {
    if (brut) athlete(p); const x = p[0], X = Math.abs(x), y = p[1], z = p[2], s = Math.sign(x);
    if (y > 1.02 || X > 0.30) { const b = lisse(X, 0.15, 0.24), m = 1 - lisse(X, 0.60, 0.68), e = 1 + (bras - 1) * m, t = lisse(1.50 - y, 0, 0.05);
      p[0] = s * (X <= EPAULE_X ? X * (1 + (buste - 1) * t) : X + EPAULE_X * (buste - 1) * (1 - lisse(X, 0.17, 0.30)) * t); p[1] = y + (y - 1.418) * (e - 1) * b; p[2] = (z + 0.03) * (1 + (e - 1) * b + (ventre - 1) * (1 - b) * t) - 0.03; return; }
    const h = lisse(0.86 - y, 0, 0.10), j = jambeX(y), m = lisse(y, 0.485, 0.580), e = (1 + (cuisse - 1) * m) * (1 - 0.19 * lisse(0.484 - y, 0, 0.020) * lisse(y, 0.10, 0.16)); // de la taille aux jambes ; sous la chaussette, la peau rentre : genou plié, elle ne perce plus
    p[0] = s * (X * buste * (1 - h) + (j + (X - j) * e + j * 0.10 * Math.max(0, c) * lisse(y, 0.45, 0.80)) * h); p[2] = (z + 0.012) * (1 + (ventre - 1) * (1 - h) + (e - 1) * h) - 0.012;
  };
}
/**
 * (24/12) L'encolure du maillot : son bord, relevé sur le maillage, est lissé (plus de marches), et chaque point du tissu garde sa distance à ce bord
 * (aOmbre.y, en décimètres) : la bande du col suit la couture à largeur égale, de la gorge à la nuque (joueur-sculpte.js, MAILLOT).
 */
/** (26/12, le jury : « un col aux bords irréguliers ») Le bord du col, de la pointe du V à la nuque, d'un seul côté : relevé sur le maillage, puis lissé. */
export const BORD_COL = [[0.0000, 1.4545, 0.0580], [0.0077, 1.4596, 0.0543], [0.0138, 1.4707, 0.0461], [0.0198, 1.4816, 0.0369], [0.0251, 1.4824, 0.0338], [0.0321, 1.4883, 0.0270], [0.0444, 1.4951, 0.0183], [0.0572, 1.5033, 0.0053], [0.0649, 1.5116, -0.0122], [0.0633, 1.5162, -0.0320], [0.0543, 1.5169, -0.0496], [0.0410, 1.5152, -0.0651], [0.0213, 1.5133, -0.0747], [0.0000, 1.5121, -0.0771]];
const trace = (X, y, z) => { // la distance à cette courbe, la même que dans le nuanceur (bordCol) : le point garde son écart, et la bande reste lisse entre deux points du maillage
  const x = Math.abs(X); let m = 1; for (let k = 1; k < BORD_COL.length; k++) { const a = BORD_COL[k - 1], b = BORD_COL[k], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = Math.min(1, Math.max(0, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); m = Math.min(m, Math.hypot(x - a[0] - t * d[0], y - a[1] - t * d[1], z - a[2] - t * d[2])); } return m;
};
function encoler(g) {
  const P = g.attributes.position, I = g.index.array, n = P.count, meme = new Int32Array(n), vus = new Map(), aretes = new Map(), C = new Float32Array(n * 2), O = g.attributes.aOmbre;
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`; if (!vus.has(k)) vus.set(k, i); meme[i] = vus.get(k); C[i * 2] = O.getX(i); C[i * 2 + 1] = 5; }
  const pres = (i) => P.getY(i) > 1.36 && Math.abs(P.getX(i)) < 0.14, cle = (a, b) => (a < b ? a * n + b : b * n + a);
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = meme[I[t + k]], b = meme[I[t + (k + 1) % 3]]; if (a !== b && pres(a) && pres(b)) aretes.set(cle(a, b), (aretes.get(cle(a, b)) ?? 0) + 1); }
  const bord = [...aretes].filter(([, c]) => c === 1).map(([k]) => [Math.floor(k / n), k % n]), voisins = new Map(); for (const [a, b] of bord) { voisins.set(a, [...(voisins.get(a) ?? []), b]); voisins.set(b, [...(voisins.get(b) ?? []), a]); }
  const pointe = (i) => Math.abs(P.getX(i)) < 0.006 && P.getZ(i) > 0; // la pointe du V reste nette
  for (let tour = 0; tour < 12; tour++) { const suite = [...voisins].filter(([i, v]) => v.length === 2 && !pointe(i)).map(([i, [a, b]]) => [i, ...['getX', 'getY', 'getZ'].map((q) => P[q](i) + (tour % 2 ? -0.52 : 0.5) * ((P[q](a) + P[q](b)) / 2 - P[q](i)))]); for (const [i, x, y, z] of suite) P.setXYZ(i, x, y, z); }
  for (let i = 0; i < n; i++) if (voisins.has(meme[i]) && meme[i] !== i) P.setXYZ(i, P.getX(meme[i]), P.getY(meme[i]), P.getZ(meme[i]));
  // seulement la boucle du col : les coutures internes du maillage ont aussi des bords libres, et la bande y faisait un cran
  const col = new Set(), debut = [...voisins.keys()].filter((i) => P.getZ(i) > 0).sort((a, b) => Math.abs(P.getX(a)) - Math.abs(P.getX(b)))[0], file = [debut]; while (file.length) { const i = file.pop(); if (col.has(i)) continue; col.add(i); for (const j of voisins.get(i) ?? []) file.push(j); }
  const S = bord.filter(([a]) => col.has(a)).map(([a, b]) => { const ax = P.getX(a), ay = P.getY(a), az = P.getZ(a), dx = P.getX(b) - ax, dy = P.getY(b) - ay, dz = P.getZ(b) - az; return [ax, ay, az, dx, dy, dz, dx * dx + dy * dy + dz * dz || 1e-9]; });
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y < 1.33 || Math.abs(x) > 0.17) continue; let m = 0.25; for (const [ax, ay, az, dx, dy, dz, l] of S) { const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l)), u = x - ax - t * dx, v = y - ay - t * dy, w = z - az - t * dz, d = u * u + v * v + w * w; if (d < m) m = d; } C[i * 2 + 1] = (Math.sqrt(m) - trace(x, y, z)) * 10; }
  g.setAttribute('aOmbre', new THREE.BufferAttribute(C, 2)); return g;
}
/**
 * (26/12, passe 101) Les gestes de `plans` sont plus fins que le maillage de la tête : autour de la bouche, ils tombaient entre deux points, et
 * une lèvre devenait un bloc à facettes. Ici, dans la zone, chaque arête plus longue que `long` (repère de la tête) se coupe en deux ; son
 * milieu se pose sur la courbe que dessinent les normales de ses bouts. Un bord garde un milieu droit : rien ne s'ouvre. Une fois, au chargement.
 */
export function affiner(g, zone, long, tours = 1) {
  for (let t = 0; t < tours; t++) {
    const A = g.attributes, P = A.position, N = A.normal, I = g.index.array, n = P.count, W = new Uint8Array(n), vues = new Map(), cle = (a, b) => (a < b ? a * n + b : b * n + a);
    for (let i = 0; i < n; i++) W[i] = zone(Math.abs(P.getX(i)) / ECHELLE, (P.getY(i) - HAUT) / ECHELLE, (P.getZ(i) - AVANT) / ECHELLE) ? 1 : 0;
    for (let k = 0; k < I.length; k++) { const c = cle(I[k], I[k % 3 === 2 ? k - 2 : k + 1]); vues.set(c, (vues.get(c) ?? 0) + 1); }
    const milieux = new Map(), paires = [], couper = (a, b) => {
      if (!W[a] || !W[b] || Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b)) < long * ECHELLE) return -1;
      const c = cle(a, b); if (!milieux.has(c)) { milieux.set(c, n + paires.length); paires.push([Math.min(a, b), Math.max(a, b), vues.get(c) > 1]); } return milieux.get(c);
    };
    const T = [];
    for (let k = 0; k < I.length; k += 3) {
      let a = I[k], b = I[k + 1], c = I[k + 2], x = couper(a, b), y = couper(b, c), z = couper(c, a); const m = (x >= 0) + (y >= 0) + (z >= 0);
      if (m === 0) T.push(a, b, c); else if (m === 3) T.push(a, x, z, x, b, y, z, y, c, x, y, z);
      else { while (m === 1 ? x < 0 : z >= 0) [a, b, c, x, y, z] = [b, c, a, y, z, x]; if (m === 1) T.push(a, x, c, x, b, c); else T.push(x, b, y, a, x, y, a, y, c); }
    }
    const f = new THREE.BufferGeometry(), total = n + paires.length;
    for (const [nom, q] of Object.entries(A)) {
      const d = q.itemSize, R = new THREE.BufferAttribute(new q.array.constructor(total * d), d, q.normalized); for (let i = 0; i < n; i++) for (let c = 0; c < d; c++) R.setComponent(i, c, q.getComponent(i, c));
      if (nom !== 'skinIndex' && nom !== 'skinWeight') paires.forEach(([a, b], j) => { for (let c = 0; c < d; c++) R.setComponent(n + j, c, (q.getComponent(a, c) + q.getComponent(b, c)) / 2); });
      f.setAttribute(nom, R);
    }
    paires.forEach(([a, b, lie], j) => {
      const i = n + j, F = f.attributes; { const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; F.normal.setXYZ(i, x / l, y / l, z / l); }
      if (lie) { const dx = P.getX(b) - P.getX(a), dy = P.getY(b) - P.getY(a), dz = P.getZ(b) - P.getZ(a), u = (dx * N.getX(a) + dy * N.getY(a) + dz * N.getZ(a)) / 8, v = -(dx * N.getX(b) + dy * N.getY(b) + dz * N.getZ(b)) / 8;
        F.position.setXYZ(i, F.position.getX(i) - u * N.getX(a) - v * N.getX(b), F.position.getY(i) - u * N.getY(a) - v * N.getY(b), F.position.getZ(i) - u * N.getZ(a) - v * N.getZ(b)); }
      if (A.skinIndex) { const os = new Map(); for (const e of [a, b]) for (let c = 0; c < 4; c++) { const w = A.skinWeight.getComponent(e, c); if (w > 0) os.set(A.skinIndex.getComponent(e, c), (os.get(A.skinIndex.getComponent(e, c)) ?? 0) + w); }
        const L = [...os].sort((p, q) => q[1] - p[1]).slice(0, 4), somme = L.reduce((q, l) => q + l[1], 0) || 1; let reste = 255; // (en octets, la somme juste : un cran de travers, et le point saute de 6 mm)
        for (let c = 3; c >= 0; c--) { const w = c ? (L[c] ? Math.round((255 * L[c][1]) / somme) : 0) : reste; F.skinIndex.array[i * 4 + c] = L[c]?.[0] ?? 0; F.skinWeight.array[i * 4 + c] = w; reste -= w; } }
    });
    f.setIndex(T); f.userData = g.userData; g = f;
  }
  return g;
}
/** Là où se lit un visage : la bouche, le menton haut, le bas du nez. Les paupières restent celles du modèle. */
export const BOUCHE = (X, Y, Z) => X < 0.043 && Y > -0.004 && Y < 0.070 && Z > 0.048;
/**
 * (24/12, « la modélisation ») La forme polie là où poids(x, y, z) le demande : les creux et les arêtes se fondent sans que le volume rentre
 * (un pas en dedans, un pas en dehors), puis la lumière suit. Une fois par carrure, au chargement.
 */
function polir(g, poids, tours = 6, lumiere = 3, retour = 0.57) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, n = P.count, vus = new Map(), meme = new Int32Array(n), W = new Float32Array(n), V = new Map(), cote = new Map();
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`; if (!vus.has(k)) vus.set(k, i); meme[i] = vus.get(k); W[i] = poids(P.getX(i), P.getY(i), P.getZ(i), i); }
  const lier = (a, b) => { if (W[a] <= 0) return; if (!V.has(a)) V.set(a, new Set()); V.get(a).add(b); };
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = meme[I[t + k]], b = meme[I[t + (k + 1) % 3]]; if (a === b) continue; lier(a, b); lier(b, a); if (W[a] > 0 || W[b] > 0) { const c = a < b ? a * n + b : b * n + a; cote.set(c, (cote.get(c) ?? 0) + 1); } }
  const bord = new Set(); for (const [c, m] of cote) if (m === 1) { bord.add(Math.floor(c / n)); bord.add(c % n); } // (un bord libre, col ou ourlet, reste où il est)
  const L = [...V].filter(([i]) => !bord.has(i)).map(([i, v]) => [i, [...v]]), B = new Float32Array(L.length * 3);
  const passe = (A, f) => { L.forEach(([i, v], q) => { for (let c = 0; c < 3; c++) { let m = 0; for (const j of v) m += A.getComponent(j, c); B[q * 3 + c] = A.getComponent(i, c) + (m / v.length - A.getComponent(i, c)) * f * W[i]; } }); L.forEach(([i], q) => A.setXYZ(i, B[q * 3], B[q * 3 + 1], B[q * 3 + 2])); };
  const Q = new THREE.BufferAttribute(new Float32Array(n * 3), 3); for (let i = 0; i < n; i++) Q.setXYZ(i, N.getX(meme[i]), N.getY(meme[i]), N.getZ(meme[i]));
  for (let t = 0; t < tours; t++) { passe(P, 0.55); passe(P, -retour); }
  for (let t = 0; t < lumiere; t++) passe(Q, 0.6);
  const O = g.attributes.aOmbre; if (O) { // (l'ombre cuite se fond aussi : plus de taches à bord franc sur le flanc)
    let o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = O.getX(meme[i]);
    for (let t = 0; t < lumiere; t++) { const q = o.slice(); for (const [i, v] of L) { let m = 0; for (const j of v) m += o[j]; q[i] = o[i] + (m / v.length - o[i]) * 0.6 * W[i]; } o = q; }
    for (let i = 0; i < n; i++) if (W[i] > 0) O.setX(i, o[meme[i]]); }
  const F = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = meme[i], x = Q.getX(j), y = Q.getY(j), z = Q.getZ(j), l = Math.hypot(x, y, z) || 1; F[i * 3] = x / l; F[i * 3 + 1] = y / l; F[i * 3 + 2] = z / l; if (W[i] > 0 && j !== i) P.setXYZ(i, P.getX(j), P.getY(j), P.getZ(j)); }
  for (let i = 0; i < n; i++) if (W[i] > 0) N.setXYZ(i, F[i * 3], F[i * 3 + 1], F[i * 3 + 2]); // (dans le même format, pour rester d'une pièce avec les jambes)
  return g;
}
/**
 * (29/12) La jambe, la chaussette et la chaussure viennent d'un vrai corps (tools/bola27/modele/reel/), déjà à leur forme : ici, seulement la
 * carrure, autour des os. La cuisse prend le plus, le mollet un peu, la cheville et le pied rien ; peau et chaussette ensemble.
 */
const galbe = (c) => (p) => {
  const y = p[1], x = (p[0] < 0 ? -1 : 1) * jambeX(y), e = 1 + c * ((c > 0 ? 0.100 : 0.080) * lisse(y, 0.50, 0.64) + 0.055 * lisse(y, 0.17, 0.32) * (1 - lisse(y, 0.50, 0.64)));
  p[0] = x + (p[0] - x) * e; p[2] = -0.012 + (p[2] + 0.012) * e;
};
/** Le bras, d'un vrai corps lui aussi : il grossit autour de son os, jusqu'au poignet ; la main ne change pas. */
const muscle = (c) => (p) => { const X = Math.abs(p[0]), e = 1 + c * (c > 0 ? 0.15 : 0.10) * (1 - lisse(X, 0.58, 0.67)); p[1] = 1.414 + (p[1] - 1.414) * e; p[2] = -0.036 + (p[2] + 0.036) * e; };
/** Le short, ajusté à ce corps (reel/ajuster.py) : la taille suit le buste et le ventre, chaque jambe suit sa cuisse. */
const ample = (c) => { const buste = 1 + (c > 0 ? 0.075 : 0.055) * c, ventre = 1 + (c > 0 ? 0.13 : 0.06) * c, e = 1 + (c > 0 ? 0.100 : 0.080) * c;
  return (p) => { const s = p[0] < 0 ? -1 : 1, X = Math.abs(p[0]), y = p[1], h = lisse(0.86 - y, 0, 0.10), j = jambeX(y); p[0] = s * (X * buste * (1 - h) + Math.max(X * 0.5, j + (X - j) * e) * h); /* (le fond de l'entrejambe reste de son côté : un costaud le faisait passer de l'autre) */ p[2] = -0.012 + (p[2] + 0.012) * (1 + (ventre - 1) * (1 - h) + (e - 1) * h); }; };
/** Une pièce du corps ou de la tenue, à la carrure du joueur (neuf tailles, gardées). */
export function auGabarit(nom, g, carrure) {
  const c = Math.round(carrure * 4) / 4; if (nom === 'crampons') return g; const os = { bas: galbe, jambe: galbe, bras: muscle, plie: muscle, short: ample }[nom]; if (os) return memoire(`c${nom}${c}`, 120, () => (c ? deformer(g, os(c)) : g.clone())); // (une copie, même à la carrure 0 : rendu/loin.js écrit ses paliers et sa fenêtre de dessin dans la forme qu'il affiche, et les autres carrures se clonent sur l'origine)
  // (29/12) le maillot est déjà ajusté à ce corps (reel/ajuster.py), col compris : ici, la carrure, puis la distance au bord du col
  if (nom === 'col') return memoire(`c${nom}${c}`, 120, () => deformer(g, c ? gabarit(c, false) : () => {})); // (31/12) le col sculpté de l'accueil (rendu/pose-accueil.js), à la carrure du maillot qu'il borde
  if (nom === 'maillot') return memoire(`c${nom}${c}`, 120, () => { const m = encoler(deformer(g, c ? gabarit(c, false) : () => {})); Object.assign(m.userData, { carrure: c, plein: m.index.count }); return m; });
  return memoire(`c${nom}${c}`, 120, () => deformer(g, gabarit(c)));
}
/** De combien les épaules s'écartent (l'os du bras). */
export const epaules = (carrure) => 1 + (carrure > 0 ? 0.05 : 0.04) * Math.round(carrure * 4) / 4;

// ── (29/12/2026) la tête de Blender Studio (tools/bola27/blender/tete.py) : elle est juste au départ ; seuls les écarts de chacun la déforment ──
/** Les traits d'un joueur : la barbe épaissit la mâchoire, ses mesures (portrait) à dose légère, puis les curseurs de l'éditeur. */
/** Le visage de chacun, d'après ses mesures (portrait) comparées à celles de la ligue : de grands volumes simples, sur une base déjà juste. */
const SUIVRE = 1.0; // la peau tirée vers la bouche garde le bombé de la joue
const ACCENT = 0.75; // chacun sa tête : l'écart à la moyenne de la ligue, un peu poussé
/** (29/12, son image de l'objectif) La tête un peu plus grande que nature, comme sur son image : le cou, lui, garde sa taille, et paraît donc plus fin. */
const POMMETTE = 0.0012, NEZ_FIN = 0.20, ARETE = 0.0026, PONT_FIN = 0.22, ARCADE = 0.0026, ORBITE = 0.0020, NEZ_COURT = 0.0044, JOUE_ETROITE = 0.0050, BARBE_FINE = 0.11;
const NEZ_PROFIL = 0.24, MENTON_PROFIL = 0.0040;
const PROFIL = [0.13, 0.0050, 0.0030]; // (l'arrière du crâne, le haut du front, l'arcade)
const NU_COURT = 0.12; // (31/12, mesuré sur quatre de ses images) sans barbe, de l'œil au menton le visage prenait 0,58 de la tête ; 0,50 sur les images
const GRANDE_TETE = 0.12, GORGE = 0.010, VISAGE_ETROIT = 0.12, MENTON_COURT = 0.0065, MACHOIRE_RONDE = 0.0060;
const MENTON_ROND = [0.07, 0.0030];
const JOUE_PLEINE = 0.0020, BOUCHE_NUE = 0.17;
const OEIL_PETIT = [0.15, 0.15], COIN_BOUCHE = 0.0004, OVALE = [0.06, 0.02], OREILLE_PETITE = 0.11; // (essayé 0,12 et 0,26 avec 0,0022 : les trois juges voient un regard endormi, en fente)
const DOME = 0.085; // (31/12, mesuré sur son image) les coins du haut s'arrondissent, crâne et cheveux ensemble : à 8 % sous le sommet, 0,78 de la largeur de la tête chez nous, 0,58 sur l'image (« un casque ») ; à 0,20 les juges voient un crâne en pointe
const CRANE_DES = 0.110, CRANE_BAS = 0.34; // (30/12, mesuré sur son image) du front au sommet, le crâne était presque deux fois trop haut : il s'abaisse, cheveux compris
const TETE_SOURCIL = 0.0018; // (31/12, les quatre juges : « un regard triste, le sourcil relevé au centre ») la tête du sourcil descend, le pli du front au-dessus se détend
const QUEUE = 0.0022, VISAGE_COURT = 0.0060, YEUX_SERRES = 0.0042; // (30/12, mesuré sur son image) du regard à la bouche, 9 % plus court ; les yeux un peu plus proches
const MACHOIRE_FINE = 0.07; // (29/12) essayé à 0,13 : les trois juges préfèrent sans (menton en pointe, un cran noir au bord du bouc)
function mouleStudio(M) {
  const z = Object.fromEntries(Object.entries(LIGUE).map(([k, [m, e]]) => [k, Math.tanh(((M[MESURES.indexOf(k)] ?? 0) - m) / e / 1.1)])), borne = (v) => Math.max(-1, Math.min(1, v)), lvr = 0.5 * (z.levreH + z.levreB);
  const mach = borne(0.8 * z.lBouche + 0.5 * z.lMenton - 0.4 * z.lNez), long = borne(0.9 * z.mentonY - 0.2 * z.lNez), joue = borne(z.lNez - 0.4 * z.mentonY), ment = borne(1.1 * z.lMenton - 0.4 * z.lBouche), prof = borne(0.8 * z.pontL + 0.5 * z.nezY - 0.6 * z.nezL), haut = borne(0.8 * z.front - 0.3 * z.mentonY), sour = borne(0.8 * z.front - 0.4 * z.lNez), oe = borne(0.7 * z.front - 0.6 * z.pontL);
  return (p) => {
    const q0 = p[0], q1 = p[1], q2 = p[2], s = p[0] < 0 ? -1 : 1, X = Math.abs(p[0]), Y = p[1], Z = p[2], f = lisse(Z, -0.030, 0.020), c = (y, h) => Math.exp(-(((Y - y) / h) ** 2)), bas = lisse(0.070 - Y, 0, 0.060) * lisse(Y, -0.075, -0.030);
    p[0] *= 1 + f * (0.095 * (mach < 0 ? 0.40 * mach : mach) * bas /* (29/12) une mâchoire resserrée cassait la joue en deux plans : le pli brun du nez à la mâchoire */ + 0.065 * (joue < 0 ? 0.35 * joue : joue) * c(0.045, 0.036) * lisse(X, 0.006, 0.064)); // (29/12, les trois juges : « taches brunes de chaque côté du nez ») la joue creusée faisait un pli près du nez : elle se creuse trois fois moins et sur toute sa largeur
    p[0] += s * Math.min(X, 0.026) * 0.27 * ment * c(-0.012, 0.016) * lisse(Z, 0.030, 0.062);
    p[1] -= (long > 0 ? 0.095 : 0.120) * long * Math.min(0.105, Math.max(0, 0.080 - Y)) * f * lisse(Y, -0.075, -0.030);
    const n = Math.exp(-((X / 0.027) ** 4)) * lisse(Z, 0.074, 0.092); // le nez : large ou fin, long ou court, busqué ou retroussé
    p[0] += p[0] * n * (0.20 * z.nezL * c(0.054, 0.016) + 0.12 * z.pontL * c(0.080, 0.018)); p[1] += 0.0032 * z.nezY * n * c(0.054, 0.016); p[2] += n * (0.0030 * prof * c(0.080, 0.013) - 0.0016 * prof * c(0.056, 0.012));
    { const l = Math.exp(-((X / 0.040) ** 4) - ((Y - 0.0258) / 0.0170) ** 4) * lisse(Z, 0.060, 0.084); p[1] += 0.19 * lvr * (Y - 0.0258) * l; p[2] += 0.0016 * lvr * l; p[0] += p[0] * 0.045 * z.boucheL * l; } // les lèvres, la bouche
    { const o = Math.exp(-((Math.hypot((X - 0.0338) / 0.028, (Y - 0.0975) / 0.017)) ** 4)) * lisse(Z, 0.045, 0.065); p[1] += 0.10 * oe * (Y - 0.0965) * o; } // l'œil, plus ou moins ouvert
    p[1] += 0.0024 * sour * c(0.1180, 0.0100) * lisse(Z, 0.030, 0.062); p[2] += 0.0016 * prof * c(0.1160, 0.0090) * lisse(Z, 0.045, 0.070);
    { const h = Math.max(0, Y - 0.128); p[1] += 0.10 * haut * h; p[0] *= 1 + 0.035 * joue * lisse(Y, 0.120, 0.160); }
    p[0] = q0 + ACCENT * (p[0] - q0); p[1] = q1 + ACCENT * (p[1] - q1); p[2] = q2 + ACCENT * (p[2] - q2);
  };
}
function traitsStudio(A, globe = false) {
  const poilu = /pleine|courte|bouc/.test(A.barbe ?? '') ? 1 : 0;
  const serre = /pleine|courte|bouc/.test(A.barbe ?? '') ? 0.12 : BOUCHE_NUE - 0.05; // (30/12, les trois juges : « une bouche pincée, un pli de chaque côté ») sans barbe, la bouche se serre moins : c'est elle qui plissait les joues
  const B = A.photo ?? null, touffe = B && !globe && !B.autreBarbe ? (EPAIS[A.barbe] ?? 0) * (B.longue ? 1.9 : 1) * (B.longue ? B.volume ?? 1 : Math.min(2.4, (B.volume ?? 1) ** 1.5)) : 0;
  const mien = A.portrait && !globe ? mouleStudio(A.portrait) : null, V = VISAGES[A.forme] ?? VISAGES.ovale, mach = (A.photo ? 1 : V.mach) * (1 + 0.085 * A.machoire), ment = (A.photo ? 1 : V.menton) * (1 + 0.13 * A.menton), joues = (A.photo ? 0 : V.joues * 0.5) + 0.7 * A.joues;
  return (p) => {
    if (touffe) { const X = Math.abs(p[0]), t = 0.8 * touffe * lisse(0.046 - p[1], 0, 0.030) * (0.30 * lisse(p[2], 0.0, 0.030) + 0.70 * lisse(p[2], 0.035, 0.080)) * lisse(p[1], -0.055, -0.020) * (1 - Math.exp(-((X / 0.026) ** 2 + ((p[1] - 0.0245) / 0.014) ** 2)));
      const nx = p[0] * 1.1, nz = p[2] - 0.035, ny = (p[1] - 0.020) * 0.9, L = Math.hypot(nx, ny, nz) || 1; p[0] += 0.4 * (t * nx) / L; p[1] += (t * ny) / L; p[2] += (t * nz) / L; }
    if (touffe) { const X = Math.abs(p[0]), k = lisse(0.006 - p[1], 0, 0.040) * lisse(p[1], -0.060, -0.036) * lisse(p[2], 0.010, 0.050) * lisse(X, 0.004, 0.024); if (k) { p[0] *= 1 - 0.09 * k; p[1] += 0.0018 * k * lisse(X, 0.010, 0.032); } } // (30/12, les juges : « un menton de barbe carré ») le bas de la barbe s'arrondit
    if (touffe) { const k = lisse(0.004 - p[1], 0, 0.040) * lisse(p[1], -0.090, -0.045) * lisse(p[2], 0.015, 0.055); p[1] += BARBE_COURTE * k; } // (31/12, les juges : « un menton de barbe trop long de 15 % »)
    if (!globe) { const X = Math.abs(p[0]), k = lisse(0.012 - p[1], 0, 0.040) * lisse(p[1], -0.100, -0.045) * lisse(p[2], -0.010, 0.050) * lisse(X, 0.004, 0.026); if (k) { const r = touffe ? 0.5 : 1; p[0] *= 1 - MENTON_ROND[0] * r * k; p[1] += MENTON_ROND[1] * r * k * lisse(X, 0.012, 0.034); } } // (30/12, les trois juges : « un menton trop large, plat et carré ») les coins du menton remontent et rentrent : il finit en arrondi
    mien?.(p);
    if (!globe && !poilu && p[1] < 0.0900) p[1] += NU_COURT * Math.min(0.130, 0.0900 - p[1]) * lisse(p[1], -0.084, -0.040) * lisse(p[2], -0.025, 0.030);
    { const X = Math.abs(p[0]), k = Math.exp(-((X / 0.047) ** 4) - ((p[1] - 0.0245) / 0.0200) ** 4) * lisse(p[2], 0.040, 0.075); if (k) { const u = Math.min(1.2, X / 0.028); { const d = serre * k * X; p[2] += SUIVRE * d * lisse(X, 0.012, 0.058); } p[0] *= 1 - serre * k; p[1] += k * ((COIN_BOUCHE - 0.0022 * poilu) * u * u * (1 - 0.35 * u) - (0.13 + 0.09 * poilu) * (p[1] - 0.0245)); p[2] -= 0.0022 * k * u * u; } } // (29/12, les trois juges) la bouche moins large, les lèvres moins épaisses, les coins relevés et rentrés
    { const X = Math.abs(p[0]), k = Math.exp(-(((X - 0.044) / 0.016) ** 2) - (((p[1] - 0.046) / 0.022) ** 2)) * lisse(p[2], 0.020, 0.050); if (k > 0.01) { p[2] += JOUE_PLEINE * k; p[0] += Math.sign(p[0]) * 0.55 * JOUE_PLEINE * k; } } // (29/12, les trois juges : « des taches brunes de chaque côté du nez ») ce n'était pas de la peinture mais un creux de la joue : il est rempli
    { const k = lisse(0.040 - p[1], 0, 0.055) * lisse(p[1], -0.050, -0.022) * lisse(p[2], -0.020, 0.020); if (k) p[0] *= 1 - MACHOIRE_FINE * k; } // (29/12, le jury : « joues en poire, mâchoire molle ») le bas du visage se resserre vers le menton, comme sur l'image de l'objectif
    { const X = Math.abs(p[0]) - 0.0338, Y = p[1] - 0.0985, k = Math.exp(-((Math.hypot(X / 0.026, Y / 0.018)) ** 4)) * lisse(p[2], 0.045, 0.065); if (k > 0.002) { p[0] = Math.sign(p[0]) * (0.0338 + X * (1 - OEIL_PETIT[0] * k)); p[1] = 0.0985 + Y * (1 - (globe ? OEIL_PETIT[0] : OEIL_PETIT[1]) * k); } } // (29/12, les trois juges, mesuré sur l'image de l'objectif : l'œil y fait 0,17 de la largeur du visage sur 0,06, le nôtre 0,23 sur 0,10) un œil plus petit, en amande
    { const X = Math.abs(p[0]) - 0.0338, k = Math.exp(-((Math.hypot(X / 0.017, (p[1] - 0.1070) / 0.0085)) ** 2)) * lisse(p[2], 0.050, 0.070); if (!globe) p[1] -= 0.0021 * k; p[2] += 0.0005 * k; } // la paupière du haut se pose sur l'iris
    if (!globe) { const X = Math.abs(p[0]), h = 0.1058 - 9.5 * (X - 0.0338) ** 2, la = lisse(X, 0.0165, 0.0235) * (1 - lisse(X, 0.0440, 0.0510)) * lisse(p[2], 0.050, 0.070), d = p[1] - h; p[2] += la * (PAUPIERE[0] * Math.exp(-(((d + 0.0018) / 0.0022) ** 2)) - PAUPIERE[1] * Math.exp(-(((d - 0.0026) / 0.0017) ** 2))); } // (31/12, les juges : « une paupière mince et plate ») son bord s'épaissit, le pli se creuse au-dessus
    { const e = VISAGE_ETROIT * lisse(0.082 - p[1], 0, 0.060) * lisse(p[1], -0.038, -0.006) * lisse(p[2], -0.030, 0.010); /* (jury : à 0,10 jusqu'au menton, pincé et en pointe ; le menton garde sa largeur, c'est l'angle de la mâchoire qui rentre) */ if (e) p[0] *= 1 - e; } // (29/12, à côté de l'image de l'objectif : ses visages sont des ovales étroits, les nôtres des carrés larges) de la pommette au menton, le visage se resserre d'un trait
    { const h = lisse(0.018 - p[1], 0, 0.050) * lisse(p[1], -0.085, -0.040) * lisse(p[2], 0.000, 0.045); if (h) p[1] += MENTON_COURT * h; const c = Math.exp(-(((Math.abs(p[0]) - 0.037) / 0.013) ** 2)) * lisse(0.012 - p[1], 0, 0.028) * lisse(p[1], -0.075, -0.040) * lisse(p[2], -0.005, 0.030); if (c) p[1] -= MACHOIRE_RONDE * c; /* (31/12, le contour de sa barbe est un arc d un seul trait : le notre se creusait entre le menton et l angle de la machoire) */ } // (un menton plus court : refusé par le jury, le bas du visage est déjà court ; sourcils plus bas : air fâché, refusé)
    { const f = lisse(p[1], -0.040, -0.010); if (f) { p[0] *= 1 - OVALE[0] * f; if (p[1] < 0.0985) p[1] = 0.0985 - (0.0985 - p[1]) * (1 + OVALE[1] * f * lisse(p[2], -0.020, 0.040)); } } // (29/12, un seul joueur à côté du joueur en noir de son image) la tête entière plus étroite, le bas du visage plus long : un ovale
    // (30/12, les trois juges : « visage long et plat, nez mou ») les pommettes avancent et remontent, le bas du nez s'affine, son arête se marque
    if (!globe) { const X = Math.abs(p[0]), g = Math.sign(p[0]);
      const po = Math.exp(-(((X - 0.047) / 0.015) ** 2) - (((p[1] - 0.072) / 0.012) ** 2)) * lisse(p[2], 0.030, 0.060); p[2] += POMMETTE * po; p[0] += g * 0.5 * POMMETTE * po;
      const cr = Math.exp(-(((X - 0.050) / 0.014) ** 2) - (((p[1] - 0.034) / 0.017) ** 2)) * lisse(p[2], 0.010, 0.040); p[2] -= 0.0016 * cr; p[0] -= g * 0.0022 * cr; // (31/12, sept juges sur huit : « visage large et plat ») le creux sous la pommette
      const na = lisse(0.024 - X, 0, 0.008) * lisse(p[1], 0.038, 0.048) * lisse(0.080 - p[1], 0, 0.016) * lisse(p[2], 0.085, 0.100); p[0] *= 1 - NEZ_FIN * na;
      const ar = Math.exp(-((X / 0.0065) ** 2)) * lisse(p[1], 0.056, 0.070) * lisse(0.108 - p[1], 0, 0.014) * lisse(p[2], 0.070, 0.090); p[2] += ARETE * ar;
      { const k = lisse(0.052 - X, 0, 0.028) * lisse(p[1], -0.022, 0.010) * lisse(0.098 - p[1], 0, 0.046) * lisse(p[2], 0.040, 0.070); p[1] += NEZ_COURT * k; } // (31/12, mesuré sur son image, deux juges sur quatre) un nez un peu plus court ; la bouche monte avec lui, la moustache garde sa hauteur
      // (30/12, à côté du joueur en noir de son image) le haut du nez se pince entre deux flancs, l'arcade avance au-dessus de l'œil, le coin de l'orbite se creuse
      const pf = lisse(0.022 - X, 0, 0.009) * lisse(p[1], 0.066, 0.078) * lisse(0.112 - p[1], 0, 0.012) * lisse(p[2], 0.066, 0.084); p[0] *= 1 - PONT_FIN * pf;
      const ac = Math.exp(-(((p[1] - 0.1190) / 0.0075) ** 2)) * lisse(X, 0.008, 0.018) * lisse(0.060 - X, 0, 0.018) * lisse(p[2], 0.045, 0.066); p[2] += ARCADE * ac;
      const ob = Math.exp(-(((X - 0.0185) / 0.0070) ** 2) - (((p[1] - 0.1030) / 0.0085) ** 2)) * lisse(p[2], 0.055, 0.074); p[2] -= ORBITE * ob; }
    if (touffe) { const k = lisse(0.026 - p[1], 0, 0.046) * lisse(p[1], -0.090, -0.048) * lisse(p[2], -0.005, 0.045); p[0] *= 1 - BARBE_FINE * k; } // (31/12, les quatre juges, à chaque jury : « un menton de barbe trop large et carré » ; à 0,17 il pince) le bas de la barbe se resserre
    { const X = Math.abs(p[0]), k = lisse(X, 0.045, 0.067) * lisse(p[1], -0.030, 0.012) * lisse(0.158 - p[1], 0, 0.036); p[0] -= Math.sign(p[0]) * JOUE_ETROITE * k; } // (31/12, mesuré sur son image, trois juges sur quatre : « resserrer les joues ») les côtés du visage rentrent, les yeux ne bougent pas
    { const X = Math.abs(p[0]), k = lisse(X, 0.062, 0.074) * lisse(0.045 - Math.abs(p[2]), 0, 0.012) * lisse(0.135 - p[1], 0, 0.02) * lisse(p[1], 0.03, 0.05); if (k) { p[0] -= Math.sign(p[0]) * (X - 0.064) * OREILLE_PETITE * k; p[1] -= (p[1] - 0.090) * OREILLE_PETITE * k; } }
    if (!globe) { const k = GORGE * lisse(-0.020 - p[1], 0, 0.026) * lisse(p[1], -0.090, -0.050) * lisse(p[2], -0.010, 0.040); if (k) { p[2] -= k; p[0] *= 1 - 3 * k; } } // (29/12, les trois juges : « la mâchoire se fond dans le cou, pas de dessous de menton ») la gorge recule sous la mâchoire, le menton s'en détache
    { const Y = p[1], X = Math.abs(p[0]), b = lisse(-0.040 - Y, 0, 0.050); if (b) { p[0] *= 1 + 0.08 * b * lisse(X, 0.010, 0.030); } } // au creux du col, les trapèzes le remplissent
    let [x, y, z] = p; const c = lisse(y, -0.075, -0.030); if (!c) return; const s = Math.sign(x), X0 = x, Y0 = y, Z0 = z;
    const boule = (cx, cy, cz, rx, ry, rz) => 1 - lisse(Math.hypot((Math.abs(x) - cx) / rx, (y - cy) / ry, (z - cz) / rz), 0.25, 1);
    let k = boule(0, 0.054, 0.110, 0.027, 0.034, 0.036); x *= 1 + 0.26 * A.nez * k; z += 0.0035 * A.nez * k; y -= 0.0018 * A.nez * k * lisse(0.06 - y, 0, 0.02);
    k = boule(0, 0.0245, 0.100, 0.040, 0.020, 0.032); y += (y - 0.0245) * 0.30 * A.levres * k; z += 0.0020 * A.levres * k; x *= 1 + 0.15 * A.bouche * k;
    k = boule(0.0338, 0.0985, 0.090, 0.027, 0.020, 0.030); y += (y - 0.0985) * 0.20 * A.regard * k;
    k = lisse(Math.abs(x), 0.0680, 0.080) * lisse(0.045 - Math.abs(z), 0, 0.01) * lisse(0.135 - y, 0, 0.02); x += s * 0.0065 * A.oreilles * k; y += (y - 0.085) * 0.14 * A.oreilles * k;
    if (y < YEUX_Y) {
      const bas = lisse(YEUX_Y - y, 0, YEUX_Y - MENTON_Y), milieu = Math.sin(Math.PI * Math.min(1, bas)), devant = lisse(z, -0.02, 0.055);
      x *= 1 + devant * ((mach - 1) * bas + 0.062 * joues * milieu) + devant * (ment - 1) * 0.55 * lisse(bas, 0.72, 1);
      z += devant * (0.0045 * joues * milieu * lisse(Math.abs(x), 0.02, 0.05) + 0.0070 * A.menton * lisse(bas, 0.72, 1)); y = YEUX_Y - (YEUX_Y - y) * (1 + ((A.photo ? 1 : V.L) - 1 + 0.035 * A.menton) * devant * bas);
    }
    x *= A.photo ? 1 : V.l; p[0] = X0 + (x - X0) * c; p[1] = Y0 + (y - Y0) * c; p[2] = Z0 + (z - Z0) * c;
  };
}
/**
 * (30/12, les trois juges, à chaque passe : « un pli en diagonale sur la joue ») Les réglages du bas du visage (bouche, mâchoire, ovale) s'additionnent
 * et laissent une vallée entre la joue et la bouche. La joue est retendue d'un seul arrondi entre la pommette, la mâchoire et le coin de la bouche,
 * qui, eux, ne bougent pas : chaque point cherche la courbure la plus régulière (et non le plat, qui creuserait la joue).
 */
const TENDRE = 400, GONFLE = 0.002; // (m) la joue est poussée vers le dehors pendant qu'elle se lisse : pleine, sans bosse
/** (31/12, les quatre juges : « une ligne de cheveux découpée ») La lisière : 1 sous les mèches, 0 à `LISIERE` m de la plus proche. La peau y fonce, comme sur l'image de Bola (joueur-sculpte.js). */
const LISIERE = 0.024;
function lisiere(tete, coupe) {
  const P = tete.attributes.position, Q = tete.attributes.aRepos, C = coupe.attributes.position, L = new Float32Array(P.count), cases = new Map(), T = LISIERE, cle = (x, y, z) => (Math.floor(x / T) + 512) * 1048576 + (Math.floor(y / T) + 512) * 1024 + Math.floor(z / T) + 512;
  for (let i = 0; i < C.count; i++) { const k = cle(C.getX(i), C.getY(i), C.getZ(i)), c = cases.get(k); if (c) c.push(i); else cases.set(k, [i]); }
  for (let i = 0; i < P.count; i++) {
    if (Math.abs(Q.getX(i)) > 0.070 || Q.getY(i) < 0.095 || Q.getZ(i) < 0.014) continue; // le front seul, là où la peau s'en sert
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let m = T * T;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const j of cases.get(cle(x + a * T, y + b * T, z + c * T)) ?? []) { const d = (C.getX(j) - x) ** 2 + (C.getY(j) - y) ** 2 + (C.getZ(j) - z) ** 2; if (d < m) m = d; }
    L[i] = 1 - Math.sqrt(m) / T;
  }
  tete.setAttribute('aLis', new THREE.BufferAttribute(L, 1)); return tete;
}
/** (31/12, à côté de l'image de Bola : « des oreilles plates, pâles ») Le creux de l'oreille : à quel point chaque point est au fond, sous l'ourlet et le lobe qui l'entourent (0 au bord, 1 au fond). Rangé dans aLis, libre hors du front ; la peau y fonce. */
function creuserOreille(tete) {
  const P = tete.attributes.position, Q = tete.attributes.aRepos, N = tete.attributes.normal, L = tete.attributes.aLis?.array ?? new Float32Array(P.count), cotes = [[], []];
  for (let i = 0; i < P.count; i++) { const X = Math.abs(Q.getX(i)); if (X > 0.0665 && Q.getY(i) > 0.030 && Q.getY(i) < 0.135 && Math.abs(Q.getZ(i)) < 0.046) cotes[Q.getX(i) < 0 ? 0 : 1].push(i); }
  cotes.forEach((I, k) => { const s = k ? 1 : -1, h = I.map((i) => 0.88 * s * P.getX(i) + 0.47 * P.getZ(i)), t = I.map((i) => 0.88 * P.getZ(i) - 0.47 * s * P.getX(i)), y = I.map((i) => P.getY(i));
    I.forEach((i, a) => { let m = 0; for (let b = 0; b < I.length; b++) { const e = h[b] - h[a]; if (e <= m) continue; const q = ((t[b] - t[a]) ** 2 + (y[b] - y[a]) ** 2) / 0.000225; if (q < 1) m = Math.max(m, e * (1 - q * q)); } L[i] = lisse(m, 0.0010, 0.0075) * lisse(0.88 * s * N.getX(i) + 0.47 * N.getZ(i), -0.35, 0.15); }); });
  tete.setAttribute('aLis', new THREE.BufferAttribute(L, 1)); return tete;
}
/** (31/12, à côté de l'image : « un nez mou ») Le pli de l'aile, la narine, le dessous du nez : à quel point chaque point voit la peau d'en face plutôt que le ciel (0 à découvert, 1 au fond du pli). Rangé dans aLis. */
function creuserNez(tete) {
  const P = tete.attributes.position, Q = tete.attributes.aRepos, N = tete.attributes.normal, L = tete.attributes.aLis.array, I = [], R = 0.013;
  for (let i = 0; i < P.count; i++) if (Math.abs(Q.getX(i)) < 0.034 && Q.getY(i) > 0.034 && Q.getY(i) < 0.070 && Q.getZ(i) > 0.066) I.push(i);
  for (const i of I) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i); let s = 0, w = 0;
    for (const j of I) { const u = P.getX(j) - x, v = P.getY(j) - y, t = P.getZ(j) - z, d = Math.sqrt(u * u + v * v + t * t); if (d > R || d < 0.0008) continue; const f = 1 - d / R; w += f; s += f * Math.max(0, (u * a + v * b + t * c) / d); }
    if (w) L[i] = lisse(s / w, 0.09, 0.32); }
  return tete;
}
/** (31/12, le cri vu de près : « un liseré blanc au coin de la bouche ») La face intérieure des joues et des lèvres, tournée vers les dents : −1 dans aLis, la peau y passe au noir de la bouche (joueur-sculpte.js). */
function dedansBouche(tete) {
  const Q = tete.attributes.aRepos, N = tete.attributes.normal, L = tete.attributes.aLis.array;
  for (let i = 0; i < Q.count; i++) {
    const X = Q.getX(i), Y = Q.getY(i), Z = Q.getZ(i); if (Math.abs(X) > 0.036 || Y < -0.002 || Y > 0.046 || Z < 0.030 || Z > 0.1072 - 15.7 * X * X - 0.0015) continue;
    const u = X, v = Z - 0.045, d = Math.hypot(u, v) || 1, n = (N.getX(i) * u + N.getZ(i) * v) / d; if (n < -0.1) L[i] = -lisse(-n, 0.1, 0.4);
    if (Math.abs(X) < 0.0248 && Math.abs(Y - 0.0252) < 0.0045) L[i] = Math.min(L[i], -lisse(0.1072 - 15.7 * X * X - Z, 0.0042, 0.0062)); // (le coin des lèvres : étiré quand il crie, il regarde devant lui)
  }
  return tete;
}
function tendreJoue(g) {
  const P = g.attributes.position, N = g.attributes.normal, R = g.attributes.aRepos, I = g.index.array, n = P.count, vus = new Map(), meme = new Int32Array(n), W = new Float32Array(n), V = new Map();
  for (let i = 0; i < n; i++) { const X = Math.abs(R.getX(i)), Y = R.getY(i), Z = R.getZ(i); meme[i] = i; if (Z < -0.030 || Y < -0.050 || Y > 0.110) continue; const k = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`; if (!vus.has(k)) vus.set(k, i); meme[i] = vus.get(k);
    W[i] = lisse(X, 0.029 - 0.013 * lisse(Math.abs(Y - 0.0235), 0.010, 0.020), 0.037 - 0.009 * lisse(Math.abs(Y - 0.0235), 0.010, 0.020)) * (1 - lisse(X, 0.058, 0.068)) * lisse(Y, -0.016, 0.004) * (1 - lisse(Y, 0.056, 0.074)) * lisse(Z, 0.004, 0.030); }
  for (let t = 0; t < I.length; t += 3) { const a = meme[I[t]], b = meme[I[t + 1]], c = meme[I[t + 2]]; if (W[a] + W[b] + W[c] <= 0) continue; for (const [u, v] of [[a, b], [b, c], [c, a]]) if (u !== v) { if (!V.has(u)) V.set(u, new Set()); if (!V.has(v)) V.set(v, new Set()); V.get(u).add(v); V.get(v).add(u); } }
  const L = [...V].map(([i, v]) => { const j = [...v], w = j.map((k) => 1 / (1e-5 + Math.hypot(P.getX(k) - P.getX(i), P.getY(k) - P.getY(i), P.getZ(k) - P.getZ(i)))), s = w.reduce((a, b) => a + b, 0); return [i, j, w.map((k) => k / s)]; }), A = new Float64Array(n * 3), plat = () => { const q = new THREE.BufferGeometry(); q.setAttribute('position', P); q.setIndex(g.index); q.computeVertexNormals(); return q.attributes.normal; };
  const F0 = plat(), S0 = new Float64Array(n * 3); // (les voisins proches comptent plus : le maillage n'est pas régulier)
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) S0[meme[i] * 3 + c] += F0.getComponent(i, c);
  for (const [i] of L) { const j = i * 3, l = Math.hypot(S0[j], S0[j + 1], S0[j + 2]) || 1; for (let c = 0; c < 3; c++) S0[j + c] /= l; }
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) A[i * 3 + c] = P.getComponent(i, c);
  // (tout à plat dans des tableaux : 42 visages au chargement, sur un téléphone)
  const m = L.length, rang = new Int32Array(n).fill(-1), deb = new Int32Array(m + 1), vois = [], poids = [], p = new Float64Array(m * 3), d = new Float64Array(m), e = new Float64Array(m); L.forEach(([i], k) => { rang[i] = k; });
  L.forEach(([i, v, q], k) => { deb[k] = vois.length; v.forEach((j, r) => { vois.push(rang[j]); poids.push(q[r]); }); for (let c = 0; c < 3; c++) p[k * 3 + c] = A[i * 3 + c]; }); deb[m] = vois.length;
  const J = Int32Array.from(vois), Q = Float64Array.from(poids), M = Float64Array.from(L, ([i]) => W[i]), H = new Float64Array(m * 3); L.forEach(([i], k) => { for (let c = 0; c < 3; c++) H[k * 3 + c] = S0[i * 3 + c]; });
  for (let t = 0; t < TENDRE; t++) {
    for (let k = 0; k < m; k++) { let x = 0, y = 0, z = 0; for (let r = deb[k]; r < deb[k + 1]; r++) { const j = J[r] * 3, w = Q[r]; x += w * p[j]; y += w * p[j + 1]; z += w * p[j + 2]; } const a = k * 3; d[k] = (x - p[a]) * H[a] + (y - p[a + 1]) * H[a + 1] + (z - p[a + 2]) * H[a + 2]; }
    for (let k = 0; k < m; k++) if (M[k] > 0) { let b = 0; for (let r = deb[k]; r < deb[k + 1]; r++) b += Q[r] * d[J[r]]; e[k] = M[k] * (GONFLE / TENDRE - 0.45 * (b - d[k])); }
    for (let k = 0; k < m; k++) if (M[k] > 0) { const a = k * 3; p[a] += e[k] * H[a]; p[a + 1] += e[k] * H[a + 1]; p[a + 2] += e[k] * H[a + 2]; } // (chaque point ne bouge que vers le dehors ou le dedans : en glissant, ils faisaient des plis)
  }
  L.forEach(([i], k) => { for (let c = 0; c < 3; c++) A[i * 3 + c] = p[k * 3 + c]; });
  for (let i = 0; i < n; i++) if (W[i] > 0) { const j = meme[i] * 3; P.setXYZ(i, A[j], A[j + 1], A[j + 2]); }
  const F1 = plat(), S1 = new Float64Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) S1[meme[i] * 3 + c] += F1.getComponent(i, c);
  const u = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < n; i++) if (W[i] > 0) { const j = meme[i] * 3, w = W[i]; a.set(S0[j], S0[j + 1], S0[j + 2]).normalize(); b.set(S1[j], S1[j + 1], S1[j + 2]).normalize(); u.fromBufferAttribute(N, i).sub(a).multiplyScalar(1 - w).add(b).normalize(); N.setXYZ(i, u.x, u.y, u.z); } // la lumière suit la nouvelle forme
  return g;
}
/** (31/12, à côté de l'image : « une calotte posée », le côté tombait droit sous les boucles) L'épaisseur des cheveux des côtés, au-dessus et derrière l'oreille ; devant, les boucles tombent sur la tempe (les quatre juges). En mètres, sur le crâne au repos. */
const COTE_EPAIS = 0.0032;
function epaisseurCote([x, Y, Z]) {
  const X = Math.abs(x), haut = lisse(Y, 0.092, 0.136) * (1 - lisse(Y, 0.140, 0.205)), oreille = 1 - lisse(X, 0.0690, 0.0725) * (1 - lisse(Y, 0.128, 0.136));
  const devant = 1 - lisse(Z, -0.012, 0.022), k = haut * oreille * devant * lisse(X, 0.036, 0.056) * lisse(Z, -0.100, -0.050);
  return k ? COTE_EPAIS * k : 0;
}
/** (31/12) Le dessous d'une barbe resserrée : ses bosses se fondent en un seul arc. */
function barbeLisse(A, g) {
  if (!A.photo || !(A.barbe === 'pleine' || A.barbe === 'courte')) return g;
  return polir(g, (x, y, z) => { const Y = (y - HAUT) / ECHELLE, Z = (z - AVANT) / ECHELLE; return lisse(0.020 - Y, 0, 0.030) * lisse(Y, -0.058, -0.044) * lisse(Z, -0.020, 0.015) * (1 - lisse(0.030 - Math.abs(x) / ECHELLE, 0, 0.010) * lisse(Y, -0.012, 0.004)); }, 26, 8, 0.30); // (la bouche ne bouge pas)
}
export function teteStudio(base, A) {
  return memoire('s' + JSON.stringify([A.forme, A.joues, A.machoire, A.menton, A.nez, A.sourcils, A.levres, A.bouche, A.regard, A.oreilles, A.cheveux, A.barbe, A.lunettes, A.photo?.forme, A.portrait, A.photo?.haut, A.photo?.longue, A.photo?.volume, A.photo?.sourcils]), 60, () => {
    const cDes = A.cheveux === 'rase' ? 0.110 : CRANE_DES, cBas = A.cheveux === 'rase' ? 0.34 : CRANE_BAS; // (31/12, les quatre juges) un crâne rasé montre tout son front : un cran plus court
    const nuP = !/pleine|courte|bouc/.test(A.barbe ?? '');
    const t = traitsStudio(A), globe = traitsStudio(A, true), dans = (f) => (p) => { p[0] /= ECHELLE; p[1] = (p[1] - HAUT) / ECHELLE; p[2] = (p[2] - AVANT) / ECHELLE; f(p); if (p[1] > cDes) { const d = p[1] - cDes; p[0] *= (1 - 0.09 * lisse(d, 0.004, 0.050)) * (1 - (A.cheveux === 'rase' ? 0 : DOME) * Math.min(1.1, Math.max(0, (d - 0.030) / 0.058)) ** 2); p[1] -= cBas * d * d / (d + 0.012); }
      if (nuP) { const X = Math.abs(p[0]), Y = p[1]; // (31/12, les quatre juges, vu de profil : « un nez trop long et pointu, un menton en retrait »)
        const n = lisse(0.026 - X, 0, 0.012) * lisse(Y, 0.034, 0.048) * lisse(0.100 - Y, 0, 0.030); if (n && p[2] > 0.098) p[2] -= NEZ_PROFIL * n * (p[2] - 0.098);
        p[2] += MENTON_PROFIL * lisse(0.012 - Y, 0, 0.018) * lisse(Y, -0.052, -0.030) * lisse(p[2], 0.030, 0.070); }
      if (A.cheveux === 'rase') { const X = Math.abs(p[0]), Y = p[1]; // (31/12, huit juges sur huit, vu de profil : « un crâne trop long, un front qui fuit derrière une bosse »)
        if (p[2] < -0.020) p[2] = -0.020 + (p[2] + 0.020) * (1 - PROFIL[0] * lisse(Y, 0.030, 0.075));
        const av = lisse(p[2], Y > 0.140 ? -0.020 : 0.030, 0.060); p[2] += av * (PROFIL[1] * Math.exp(-(((Y - 0.140) / (Y > 0.140 ? 0.036 : 0.0165)) ** 2)) - PROFIL[2] * Math.exp(-(((Y - 0.1200) / 0.0125) ** 2)) * (1 - lisse(X, 0.040, 0.060))); }
      { const X = Math.abs(p[0]); p[1] += QUEUE * lisse(X, 0.036, 0.054) * (1 - lisse(X, 0.064, 0.074)) * lisse(p[1], 0.106, 0.114) * (1 - lisse(p[1], 0.126, 0.144)) * lisse(p[2], 0.020, 0.040); { const X = Math.abs(p[0]), Y = p[1]; p[1] -= TETE_SOURCIL * (1 - lisse(X, 0.018, 0.040)) * lisse(Y, 0.100, 0.110) * (1 - lisse(Y, 0.120, 0.152)) * lisse(p[2], 0.020, 0.040); } } // (30/12, les trois juges : « un regard triste ») la queue du sourcil remonte avec la peau qui la porte
    { const X = Math.abs(p[0]); p[0] -= Math.sign(p[0]) * YEUX_SERRES * (lisse(X, 0.010, 0.022) + (lisse(X, 0, 0.034) - lisse(X, 0.010, 0.022)) * lisse(p[1], 0.104, 0.122)) * (1 - lisse(X, 0.050, 0.068)) * lisse(p[1], 0.066, 0.086) * (1 - lisse(p[1], 0.116, 0.156)) * lisse(p[2], 0.030, 0.050); p[1] -= VISAGE_COURT * Math.max(0, Math.min(1, (p[1] - 0.032) / 0.0665)); } { const g = GRANDE_TETE * lisse(p[1], -0.062, -0.012); p[0] *= 1 + g; p[1] = -0.035 + (p[1] + 0.035) * (1 + g); p[2] = -0.008 + (p[2] + 0.008) * (1 + g); } p[0] *= ECHELLE; p[1] = p[1] * ECHELLE + HAUT; p[2] = p[2] * ECHELLE + AVANT; };
    const poser = (g, f = t) => repos(g, deformer(g, dans(f))), souder = (L) => (L.length > 1 ? mergeGeometries(L) : L[0]);
    // les dents et la langue sont dans la pièce des yeux : elles suivent la bouche, pas l'œil
    const nu = !/pleine|courte|bouc/.test(A.barbe ?? '');
    const dent = (p) => { const X = Math.min(Math.abs(p[0]), 0.0245), l = (X / 0.0252) ** 2, m = [Math.sign(p[0]) * X, 0.0235 + 0.0023 * l, 0.1076 - 0.0098 * l], [x, y, z] = m; t(m); p[0] += m[0] - x; p[1] += m[1] - y; p[2] += m[2] - z; p[0] *= 1 - 2.2 * MACHOIRE_FINE * lisse(Math.abs(p[0]), 0.014, 0.030); { const b = lisse(0.012 - p[1], 0, 0.030) * lisse(Math.abs(p[0]), 0.004, 0.020); p[0] *= 1 - 1.8 * MENTON_ROND[0] * b; if (p[1] < 0.012) p[1] += 0.40 * (0.012 - p[1]) * b; if (nu) { const c = lisse(0.024 - p[1], 0, 0.011) * lisse(Math.abs(p[0]), 0.008, 0.022); p[1] += 0.009 * c; p[0] *= 1 - 0.30 * c; } /* (31/12) sans barbe, le menton est remonté : le fond de la bouche le suit */ } /* (30/12) et sous le menton arrondi : il perçait la mâchoire */ /* (29/12) le fond de la bouche se resserre avec la mâchoire : il perçait la joue, un point noir au bord du bouc */ };
    const yeux = poser(base.yeux, (p) => (p[1] < 0.060 ? dent : globe)(p)), oeil = [OEIL[0] * ECHELLE, OEIL[1] * ECHELLE + HAUT, OEIL[2] * ECHELLE + AVANT]; dans(globe)(oeil); yeux.userData = { oeil };
    const effiler = (() => { // (30/12, le jury : « un trait de cils coupé en carré ») les cils finissent en pointe aux deux coins
      const n = 24, S = new Float64Array(n).fill(-9); let a = 1, b = 0; deformer(base.cils, dans((p) => { const X = Math.abs(p[0]); a = Math.min(a, X); b = Math.max(b, X); })); const i = (X) => Math.min(n - 1, Math.floor(((X - a) / (b - a || 1)) * n));
      deformer(base.cils, dans((p) => { const k = i(Math.abs(p[0])); S[k] = Math.max(S[k], p[1]); })); return (p) => { const X = Math.abs(p[0]), k = i(X); if (S[k] > -9) { const y = S[k] - 0.0002; /* vers le bord de la paupière : vers le milieu, un éclat de blanc passait au-dessus */ p[1] = y + (p[1] - y) * (0.12 + 0.88 * lisse(X - a, 0, 0.0080) * (0.25 + 0.75 * lisse(b - X, 0, 0.0050))); } };
    })();
    const coupe = () => { const g = base[A.cheveux]; if (!A.photo) return poser(g, t); const air = humeur(A.photo.forme), libre = !A_SENS.has(A.cheveux);
      return poser(libre && air.biais > 0 ? miroir(g) : g, coiffe(g, A.photo.haut, t, A.cheveux === 'long', libre ? peigne(air) : null, { frise: 0.65, boucle: 0.55, toupet: 0.4 }[A.cheveux] ?? 0, A.cheveux === 'boucle' ? 0 : 0.62 /* (30/12, le jury) ses boucles descendent jusqu'à l'oreille */)); };
    const meches = base[A.cheveux] && A.cheveux !== 'rase' ? coupe() : null, bord = (g) => dedansBouche(creuserNez(creuserOreille(meches ? lisiere(g, meches) : g)));
    const cotes = A.cheveux === 'boucle' || A.cheveux === 'frise';
    return {
      tete: bord(barbeLisse(A, tendreJoue(poser(base.tete, (p) => { const X = Math.abs(p[0]), k = lisse(X, 0.0685, 0.0745) * lisse(0.060 - Math.abs(p[2]), 0, 0.012) * lisse(p[1], 0.000, 0.022) * lisse(0.140 - p[1], 0, 0.02); if (k) { p[0] -= Math.sign(p[0]) * k * 0.36 * (X - 0.0685); p[1] += k * 0.15 * (0.080 - p[1]); } const e = cotes ? epaisseurCote(p) : 0, sg = Math.sign(p[0]); t(p); if (e) { p[0] += sg * e; p[2] += 0.25 * e * lisse(p[2], 0.02, 0.05); } })))), yeux, // (29/12) des oreilles plus petites, plus près du crâne
      poils: souder([poser(base.cils, (p) => { effiler(p); t(p); }), ...(meches ? [meches] : []), ...((!A.photo || A.photo.autreBarbe) && VOLUMES.has(A.barbe) ? [barbu(poser(base[A.barbe], (p) => { rentrerBarbe(p); t(p); }))] : [])]),
      ...(A.lunettes !== 'aucune' && base['lunettes-' + A.lunettes] ? { lunettes: epaissir(poser(base['lunettes-' + A.lunettes], monture(t)), A.lunettes === 'epaisses' ? 0 : 0.0008) } : {}),
    };
  });
}
