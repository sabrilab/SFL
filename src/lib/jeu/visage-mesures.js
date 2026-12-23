/**
 * Les mesures d'un visage, à partir des 478 points que le lecteur de visage repère sur une photo (MediaPipe Face
 * Landmarker, sur l'appareil : la photo n'en sort pas). Tout est rapporté à l'écart entre les deux pupilles, tête
 * remise de face, puis comparé au visage moyen de la ligue : l'écart à cette moyenne, un peu appuyé, donne le
 * `portrait` d'une apparence (MESURES, tete-pate.js), que personnage-bola.js pose sur la tête.
 */
import { MESURES } from './tete-pate.js';

const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], sca = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unite = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Le visage en chiffres, en millièmes de l'écart des pupilles. points : les 478 (x, y de 0 à 1, z à l'échelle de x) ; w, h : l'image. */
export function mesurerVisage(points, w, h) {
  const P = points.map((q) => { const [x, y, z] = Array.isArray(q) ? q : [q.x, q.y, q.z]; return [x * w, -y * h, -z * w]; });
  const X = unite(moins(P[263], P[33]).map((v, i) => v + moins(P[454], P[234])[i] * 0.5)), v = moins(P[10], P[152]), Y = unite(v.map((c, i) => c - sca(v, X) * X[i])), Z = vect(X, Y), O = P[468].map((c, i) => (c + P[473][i]) / 2), D = Math.abs(sca(moins(P[473], P[468]), X));
  const q = P.map((p) => { const d = moins(p, O); return [(sca(d, X) / D) * 1000, (sca(d, Y) / D) * 1000, (sca(d, Z) / D) * 1000]; });
  const larg = (a, b) => (q[b][0] - q[a][0]) / 2, haut = (...L) => L.reduce((s, i) => s + q[i][1], 0) / L.length;
  return {
    front: haut(10), sourcilY: haut(105, 334, 52, 282), sourcilI: haut(107, 336, 55, 285), sourcilE: haut(70, 300, 46, 276), oeilX: 0,
    oeilL: (larg(33, 133) + larg(362, 263)) / 2, oeilO: (haut(159, 386) - haut(145, 374)) / 2, oeilT: (haut(33, 263) - haut(133, 362)) / 2,
    nezY: haut(2), nezL: larg(129, 358), pontL: larg(193, 417), boucheY: haut(13, 14), boucheL: larg(61, 291), levreH: haut(0) - haut(13), levreB: haut(14) - haut(17), coin: haut(61, 291) - haut(13, 14),
    mentonY: haut(152), lOeil: larg(127, 356), lNez: larg(93, 323), lBouche: larg(58, 288), lMenton: larg(149, 378),
  };
}

/** Le visage moyen de la ligue (42 joueurs lus le 23/12/2026) et ce qui varie d'un joueur à l'autre, dans l'ordre de MESURES. */
const MOYEN = [811, 307, 254, 167, 0, 212, 67, 3, -709, 325, 111, -1065, 395, 114, 169, -13, -1805, 1060, 1045, 947, 485], ECART = [54, 25, 27, 17, 0, 7, 7, 4, 39, 15, 9, 51, 22, 18, 23, 16, 74, 45, 44, 42, 20];
/** De combien on appuie chaque écart : le lecteur ramène les visages vers la moyenne, et un personnage se reconnaît à ce qu'il a de fort. La racine des cheveux n'est pas lue. */
const APPUI = [0, 1.7, 1.7, 1.6, 0, 1.8, 1.8, 2, 1.4, 2.1, 2, 1.3, 1.7, 1.5, 1.4, 1.2, 1.2, 1.5, 1.5, 1.6, 1.8];
/** Ce que la tête de base doit rattraper pour être ce visage moyen : la mâchoire un peu plus large. */
const BASE = { lNez: 20, lBouche: 45, lMenton: 15 };
/** Le `portrait` d'une apparence, lu sur une photo : 21 entiers. */
export function portraitDe(points, w, h) {
  const m = mesurerVisage(points, w, h);
  return MESURES.map((k, i) => { const e = Math.max(-2.3 * ECART[i], Math.min(2.3 * ECART[i], m[k] - MOYEN[i])); return Math.round(e * APPUI[i] + (BASE[k] ?? 0)); });
}
