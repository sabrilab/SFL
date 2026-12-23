// Les fins de course d'un buteur, à l'écran (23/12, Bola : « des animations similaires à FC Mobile et à FIFA »). Aucun clip : la simulation
// (sim/fete.js) a choisi l'endroit, la fin et le trajet du corps ; ici, une fiche par fin écrit le bassin, le dos, les bras et les jambes.
//
//   · genoux : il se laisse tomber en pleine course, les deux genoux se posent, il glisse, le buste en arrière, les bras ouverts ; arrêté, son
//     élan le ramène devant, il serre les poings, puis ouvre les bras à ceux qui arrivent ;
//   · volte : l'appel sur un pied, le corps se retourne en l'air, il retombe face à nous, les jambes écartées, les bras jetés vers le bas ; puis il ramène un pied et ouvre les bras ;
//   · poing : un genou monte, le poing d'en face part au ciel, redescend d'un coup quand il retombe, et une seconde fois une fois posé.
//
// Repère des fiches : S, le côté du pied posé quand elle commence, O l'autre ; x vers S, z devant ; le temps t depuis le début (s).
//
//   bassin       [t, y, x, z] : le milieu des hanches (m, l'herbe à 0 ; x et z comptés du corps)
//   hanches, thorax, tete   [t, lacet, tangage, roulis] (degrés ; + : vers S, vers l'avant, vers S)
//   S, O         les jambes : [t, cuisse, écart, genou, vrille, pointe] depuis le bassin (rendu/membres.js)
//   brasS, brasO [t, ouvert, devant, coude, dedans, tourne] (rendu/pose.js)
//   quitte       quand le pied S, posé au départ, s'en va
//   appuis       où et quand un pied est posé : { de, a, x, z, lacet } (comptés du corps à cet instant-là)
//   genoux       à partir de quand les genoux portent : le bassin monte ou descend pour que le plus bas soit juste sur l'herbe
//   mains        [t, S, O] : 0, la main détendue ; 1, le poing ; -1, la main ouverte
import * as THREE from 'three';
import { courbe } from '../sim/figures.js';
import { creerMembres } from './membres.js';
import { poseNeuve } from './pose.js';

const DEG = Math.PI / 180, PAS = 1 / 120, clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const JAMBE = 0.784;   // m : de la hanche à la cheville, le corps pour lequel les fiches sont écrites
const GENOU = 0.056;   // m : le milieu du genou au-dessus de l'herbe, le genou posé
const ROLES = ['S', 'O'];

// la course, au moment où le pied S se pose : d'où partent toutes les fiches
const COURSE = { S: [0, 30, 2, 24, 0, -4], O: [0, -6, 2, 98, 0, 26], brasS: [0, 24, -36, 78, 14, 0], brasO: [0, 24, 36, 86, 20, 0], hanches: [0, 0, 8, 0], thorax: [0, 0, 13, 0], tete: [0, 0, 0, 0] };

export const FEUILLES = {
  genoux: {
    bassin: [[0, 0.85, 0, 0], [0.07, 0.805, 0, -0.01], [0.13, 0.74, 0, -0.03], [0.2, 0.6, 0, -0.06], [0.27, 0.47, 0, -0.09], [0.34, 0.425, 0, -0.11], [0.9, 0.42, 0, -0.12], [1.1, 0.44, 0, -0.07], [1.26, 0.455, 0, -0.03], [1.6, 0.45, 0, -0.05]],
    hanches: [COURSE.hanches, [0.12, 5, 5, 0], [0.26, 2, -2, 0], [0.42, -1, -12, 2], [0.8, 2, -14, -2], [1.06, 0, -4, 0], [1.24, 0, 7, 0], [1.5, 0, 2, 0], [1.8, 0, -5, 0]],
    thorax: [COURSE.thorax, [0.13, 6, 12, 0], [0.26, 3, 2, 0], [0.42, -3, -17, 4], [0.66, 0, -25, 0], [0.86, 4, -24, -5], [1.04, 1, -7, -1], [1.17, 0, 6, 0], [1.3, 0, 24, 0], [1.44, 2, 14, 2], [1.56, -2, 21, -2], [1.8, -2, -7, 2], [2.2, 1, -14, 0], [2.8, 2, -10, -2], [3.4, 0, -11, 0]],
    tete: [COURSE.tete, [0.16, 0, 2, 0], [0.4, 0, -14, 4], [0.66, 0, -26, 0], [0.88, 0, -24, -4], [1.06, 0, -10, 0], [1.22, 0, 8, 0], [1.36, 0, 6, 0], [1.6, 0, -8, 3], [2.1, 0, -14, 0], [2.8, 0, -7, -3], [3.4, 0, -8, 0]],
    S: [COURSE.S, [0.07, 8, 2, 38, 0, 6], [0.13, -10, 3, 52, 0, 34], [0.2, 4, 6, 88, 0, 48], [0.27, 20, 9, 116, 2, 58], [0.36, 18, 11, 124, 4, 60], [0.66, 13, 12, 123, 4, 62], [1.06, 14, 12, 116, 4, 62], [1.26, 20, 12, 108, 4, 62], [1.7, 10, 12, 108, 4, 62]],
    O: [COURSE.O, [0.07, 34, 3, 108, 0, 28], [0.13, 47, 5, 110, 0, 36], [0.2, 46, 7, 112, 0, 48], [0.27, 32, 9, 118, 2, 56], [0.36, 22, 11, 128, 4, 60], [0.66, 17, 12, 127, 4, 62], [1.06, 18, 12, 120, 4, 62], [1.26, 24, 12, 112, 4, 62], [1.7, 14, 12, 112, 4, 62]],
    brasS: [COURSE.brasS, [0.14, 44, -16, 58, 8, 0], [0.3, 80, -8, 30, 0, 14], [0.52, 97, -12, 15, 0, 26], [0.86, 92, -15, 20, 0, 22], [1.05, 82, 0, 50, 0, 6], [1.17, 56, 62, 118, 8, 0], [1.3, 34, 22, 134, 14, 0], [1.44, 44, 42, 122, 12, 0], [1.56, 34, 24, 132, 14, 0], [1.76, 84, 24, 62, 4, 6], [2.1, 122, 6, 20, 0, 18], [2.7, 106, 6, 26, 0, 16], [3.4, 98, 4, 30, 0, 14]],
    brasO: [COURSE.brasO, [0.14, 48, 12, 62, 8, 0], [0.3, 86, 2, 26, 0, 14], [0.52, 99, -9, 14, 0, 26], [0.86, 95, -13, 18, 0, 22], [1.05, 84, 2, 46, 0, 6], [1.18, 58, 64, 120, 8, 0], [1.31, 36, 24, 136, 14, 0], [1.45, 46, 44, 122, 12, 0], [1.57, 36, 26, 132, 14, 0], [1.78, 88, 24, 60, 4, 6], [2.1, 126, 6, 18, 0, 18], [2.7, 110, 6, 24, 0, 16], [3.4, 100, 4, 30, 0, 14]],
    mains: [[0, 0, 0], [0.24, -1, -1], [1.0, -1, -1], [1.12, 1, 1], [1.6, 1, 1], [1.78, -1, -1]],
    quitte: 0.135, appuis: { S: [], O: [] }, genoux: [0.2, 0.3],
  },
  volte: {
    bassin: [[0, 0.85, 0, 0], [0.06, 0.81, 0, 0], [0.12, 0.835, 0, 0.01], [0.17, 0.94, 0, 0.02], [0.25, 1.106, 0, 0.02], [0.33, 1.208, 0, 0], [0.415, 1.243, 0, -0.01], [0.5, 1.204, 0, 0], [0.58, 1.102, 0, 0], [0.64, 0.985, 0, 0], [0.69, 0.868, 0, 0], [0.76, 0.772, 0, 0.01], [0.84, 0.742, 0, 0.02], [0.98, 0.768, 0, 0.02], [1.16, 0.796, 0, 0.02], [1.34, 0.8, -0.05, 0.02], [1.5, 0.806, -0.17, 0.02], [1.7, 0.826, -0.13, 0.01], [1.9, 0.838, -0.07, 0], [2.3, 0.85, -0.07, 0]],
    hanches: [COURSE.hanches, [0.08, -4, 5, 0], [0.17, 5, -2, 3], [0.3, 12, -5, 4], [0.45, 5, 2, 0], [0.66, 0, 5, 0], [0.82, 0, 15, 0], [1.0, 0, 6, 0], [1.3, 0, 1, 0], [1.52, -3, 3, 3], [1.76, 2, 3, -1], [2.1, 0, 1, 0]],
    thorax: [COURSE.thorax, [0.08, -6, 11, 0], [0.17, 14, -4, 3], [0.3, 20, -9, 3], [0.45, 9, -4, 0], [0.62, -2, 7, 0], [0.8, 0, 24, 0], [0.95, 0, 9, 0], [1.14, 0, -9, 0], [1.4, 0, -11, 0], [1.62, -3, -4, -2], [1.95, 3, -5, 1], [2.3, 0, -6, 0], [2.9, 0, -4, 0]],
    tete: [COURSE.tete, [0.1, 6, 4, 0], [0.3, 26, -8, 0], [0.48, 10, 0, 0], [0.66, 0, 8, 0], [0.82, 0, 15, 0], [1.0, 0, 0, 0], [1.16, 0, -13, 0], [1.6, 0, -15, 0], [2.2, 0, -4, 0], [2.9, 0, 0, 0]],
    S: [COURSE.S, [0.06, 12, 2, 40, 0, 6], [0.12, -4, 3, 28, 0, 30], [0.17, -16, 4, 6, 0, 50], [0.28, -14, 9, 60, 0, 42], [0.42, 6, 15, 80, 2, 36], [0.55, 20, 23, 50, 4, 24], [0.66, 14, 27, 16, 8, 28], [1.42, 4, 27, 12, 8, 14], [1.56, 20, 15, 48, 6, 24], [1.72, 9, 10, 14, 4, 2]],
    O: [COURSE.O, [0.08, 36, 2, 106, 0, 22], [0.17, 78, 4, 98, 0, 20], [0.28, 74, 8, 94, 0, 24], [0.42, 38, 16, 86, 2, 32], [0.55, 24, 23, 52, 4, 24], [0.66, 16, 27, 16, 8, 28]],
    brasS: [COURSE.brasS, [0.08, 36, -42, 42, 6, 0], [0.17, 74, 56, 42, 0, 0], [0.29, 150, 12, 26, 0, 0], [0.45, 160, 0, 20, 0, 0], [0.57, 118, 22, 40, 0, 0], [0.68, 66, 26, 46, 0, 0], [0.78, 36, -26, 14, 0, 0], [0.9, 38, -40, 4, 0, 0], [1.14, 41, -34, 6, 0, 0], [1.36, 43, -30, 8, 0, 0], [1.62, 44, 2, 44, -8, 34], [1.95, 54, 12, 56, -24, 78], [2.4, 62, 10, 46, -26, 84], [3.2, 54, 13, 54, -23, 79]],
    brasO: [COURSE.brasO, [0.08, 34, -26, 46, 6, 0], [0.17, 70, 64, 46, 0, 0], [0.29, 146, 16, 30, 0, 0], [0.45, 158, 0, 22, 0, 0], [0.57, 116, 22, 42, 0, 0], [0.68, 64, 26, 48, 0, 0], [0.78, 36, -24, 16, 0, 0], [0.9, 38, -39, 5, 0, 0], [1.14, 41, -33, 7, 0, 0], [1.36, 43, -29, 9, 0, 0], [1.66, 44, 3, 46, -8, 34], [2.0, 56, 12, 54, -24, 78], [2.45, 64, 10, 44, -26, 84], [3.2, 56, 13, 52, -23, 79]],
    mains: [[0, 0, 0], [0.14, 1, 1], [0.7, 1, 1], [0.84, -1, -1], [2, -1, -1]],
    quitte: 0.17, appuis: { S: [{ de: 0.69, a: 1.42, x: 0.28, z: -0.12, lacet: 24 }, { de: 1.72, a: 9, x: 0.16, z: 0.05, lacet: 15 }], O: [{ de: 0.755, a: 9, x: -0.48, z: -0.05, lacet: -26 }] }, // (il dérive encore de 30 cm vers O : ce pied-là se pose plus loin, l'autre le rejoint ensuite)
  },
  poing: {
    bassin: [[0, 0.85, 0, 0], [0.05, 0.815, 0, 0], [0.1, 0.85, 0, 0.01], [0.15, 0.94, 0, 0.02], [0.22, 1.073, 0, 0.02], [0.3, 1.168, 0, 0], [0.385, 1.203, 0, -0.01], [0.47, 1.166, 0, 0], [0.54, 1.077, 0, 0], [0.59, 0.985, 0, 0], [0.63, 0.905, 0, 0], [0.71, 0.812, 0, 0.01], [0.8, 0.802, 0, 0], [0.92, 0.83, 0, 0], [1.04, 0.826, 0, 0], [1.18, 0.79, 0, -0.02], [1.32, 0.798, 0, -0.02], [1.56, 0.845, 0, 0], [2.1, 0.852, 0, 0]],
    hanches: [COURSE.hanches, [0.08, 4, 5, 0], [0.15, 9, -4, 3], [0.3, 14, -8, 5], [0.44, 10, -5, 3], [0.62, 3, 8, 0], [0.75, 0, 14, 0], [0.92, -3, 8, 0], [1.06, 0, 7, 0], [1.2, 3, 14, 0], [1.4, 2, 8, 0], [1.6, 0, 2, 0]],
    thorax: [COURSE.thorax, [0.08, -4, 9, 0], [0.15, -10, -3, -2], [0.3, -16, -13, -6], [0.42, -13, -11, -6], [0.6, 2, 9, 0], [0.74, 8, 28, 2], [0.9, 2, 14, 0], [1.05, -2, 8, 0], [1.19, 9, 30, 3], [1.34, 5, 21, 1], [1.6, 0, 2, 0], [2, 0, -6, 0], [3, 0, -5, 0]],
    tete: [COURSE.tete, [0.15, 0, -4, 0], [0.32, 0, -22, 0], [0.44, 0, -16, 0], [0.64, 0, 4, 0], [0.78, 0, 10, 0], [1.0, 0, -2, 0], [1.2, 0, 10, 0], [1.4, 0, 4, 0], [1.7, 0, -7, 0], [2.2, 0, -8, 0], [3, 0, -5, 0]],
    S: [COURSE.S, [0.05, 14, 2, 38, 0, 4], [0.1, -4, 2, 24, 0, 26], [0.15, -18, 2, 6, 0, 50], [0.26, -32, 4, 68, 0, 44], [0.38, -26, 5, 94, 0, 42], [0.5, -4, 4, 90, 0, 36], [0.63, 22, 3, 72, 0, 20], [0.74, 42, 3, 50, 0, 2], [0.83, 34, 3, 28, 0, -6]],
    O: [COURSE.O, [0.07, 40, 2, 110, 0, 20], [0.15, 84, 3, 106, 0, 18], [0.26, 98, 3, 100, 0, 22], [0.38, 86, 3, 84, 0, 20], [0.5, 54, 3, 48, 0, 14], [0.6, 30, 2, 18, 0, 8], [0.68, 26, 2, 24, 0, 0], [0.92, -14, 2, 34, 0, 36], [0.98, 16, 3, 60, 0, 14], [1.04, 30, 4, 36, 0, -4]],
    brasS: [COURSE.brasS, [0.08, 32, -50, 56, 10, 0], [0.15, 46, 16, 92, 10, 0], [0.24, 108, 52, 66, 0, 0], [0.33, 166, 10, 12, 0, 0], [0.43, 171, 4, 5, 0, 0], [0.53, 150, 22, 44, 0, 0], [0.63, 78, 64, 104, 4, 0], [0.74, 32, 12, 136, 12, 0], [0.86, 40, 34, 122, 12, 0], [1.0, 66, 76, 102, 6, 0], [1.08, 66, 84, 98, 4, 0], [1.19, 28, 4, 138, 12, 0], [1.32, 34, 18, 128, 12, 0], [1.6, 38, 32, 118, 12, 0], [1.92, 44, 24, 78, -8, 46], [2.3, 56, 12, 52, -24, 80], [3.2, 52, 13, 56, -23, 78]],
    brasO: [COURSE.brasO, [0.15, 36, -8, 70, 12, 0], [0.3, 42, -42, 60, 8, 0], [0.43, 44, -42, 56, 8, 0], [0.63, 46, -10, 72, 10, 0], [0.75, 38, -28, 92, 10, 0], [0.95, 34, 4, 92, 12, 0], [1.08, 38, 20, 96, 12, 0], [1.2, 34, -28, 106, 10, 0], [1.34, 34, -14, 100, 12, 0], [1.6, 36, 8, 90, 14, 0], [1.96, 44, 18, 72, -8, 46], [2.34, 58, 12, 50, -24, 80], [3.2, 54, 13, 54, -23, 78]],
    mains: [[0, 0, 0], [0.12, 1, 1], [1.7, 1, 1], [2.1, -1, -1]],
    quitte: 0.15, appuis: { S: [{ de: 0.83, a: 9, x: 0.14, z: 0.33, lacet: 14 }], O: [{ de: 0.63, a: 0.92, x: -0.06, z: 0.2, lacet: -4 }, { de: 1.04, a: 9, x: -0.16, z: 0.3, lacet: -12 }] },
  },
};

/** pose : creerPose(perso). maj(gl) : gl = { D (g.donnees), t, pos (le corps affiché : x, z, cap), tete { lacet, tangage } (vers où il regarde) } */
export function creerCorpsFete(pose) {
  if (!pose) return null;
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const J = pose.jambes, k = (J[0].l1 + J[0].l2) / JAMBE, P = poseNeuve(), Mb = creerMembres(pose);
  P.hanches = V();
  const Aw = V(), w = V(), a = V(), RB = Q(), q0 = Q(), AN = [0, 0, 0, 0, 0], sp = { x: 0, z: 0 };
  const jambes = { S: null, O: null };
  for (const r of ROLES) jambes[r] = { i: 0, sg: 1, fen: [], A: V(), pole: V(), q: Q(), H: V() };
  const mains = [0, 0]; // (ce que font ses doigts, à gauche et à droite : rendu/doigts.js)
  let D = null, F = null, t = 0, pos = null, c = 1;

  const versCorps = (x, z, out) => { const sn = Math.sin(pos.cap), cs = Math.cos(pos.cap), dx = x - pos.x, dz = z - pos.z; out.x = dx * cs - dz * sn; out.z = dx * sn + dz * cs; return out; };
  const auTrajet = (T, ti) => { const n = D.plan.n, u = clamp(ti / PAS, 0, n), i = Math.min(n - 1, Math.floor(u)), f = u - i; return T[i] + (T[i + 1] - T[i]) * f; };
  /** L'appui W, compté du corps tel qu'il sera à l'instant ti de la fiche : dans le monde. */
  function situer(W, ti) {
    const { plan, h0 } = D, x = c * (auTrajet(plan.x, ti) - auTrajet(plan.x, t)), z = auTrajet(plan.z, ti) - auTrajet(plan.z, t), sn = Math.sin(h0), cs = Math.cos(h0);
    const h = h0 + c * auTrajet(plan.cap, ti), sh = Math.sin(h), ch = Math.cos(h), X = c * k * W.x0, Z = k * W.z0;
    W.x = pos.x + x * cs + z * sn + X * ch + Z * sh; W.z = pos.z - x * sn + z * cs - X * sh + Z * ch; W.lacet = h + c * W.lac * DEG;
  }
  /** Le talon d'un appui : il se lève quand le pied va partir. */
  const talonDe = (W, ti) => Math.max(W.a < 5 ? 34 * DEG * lisse(1 - (W.a - ti) / 0.09) : 0, W.talon0 * (1 - lisse(ti / 0.08)));

  /** La jambe r (le bassin orienté RB, la hanche en L.H) : L.A, L.pole, L.q. */
  function jambeA(L, r) {
    const j = J[L.i], K = F[r];
    Mb.axes(L, RB); for (let q = 0; q < 5; q++) AN[q] = courbe(K, t, q + 1) * DEG; AN[2] = clamp(AN[2], 0.02, 2.6); Mb.os(AN);
    L.A.copy(L.H).addScaledVector(Mb.u, j.l1).addScaledVector(Mb.s, j.l2); L.pole.copy(Mb.p); Mb.piedLibre(L, AN[4], L.q);
    let A = null, B = null; for (const W of L.fen) { if (W.de <= t) A = W; else { B = W; break; } }
    if (A && !A.fixe) { situer(A, A.de); A.fixe = true; }
    if (B && !B.fixe) situer(B, B.de);
    const wa = A ? (t <= A.a ? 1 : 1 - lisse((t - A.a) / 0.1)) : 0, wb = B ? 1 - lisse((B.de - t) / 0.12) : 0;
    if (wa > 0) poserPied(L, A, talonDe(A, Math.min(t, A.a)), wa);
    if (wb > 0) poserPied(L, B, 0, wb);
  }
  function poserPied(L, W, talon, poids) {
    versCorps(W.x, W.z, sp); Mb.planter(L, sp.x, sp.z, W.lacet - pos.cap, talon, L.H, Aw, q0);
    L.A.lerp(Aw, poids); L.q.slerp(q0, poids);
    // (un pied posé : le genou regarde un peu où regarde le pied)
    a.set(Math.sin(J[L.i].eps), 0, Math.cos(J[L.i].eps)).applyQuaternion(q0); a.y = 0; if (a.lengthSq() > 0.05) L.pole.addScaledVector(a.normalize(), 0.7 * poids).normalize();
  }

  /** pieds : ses deux chevilles à l'image d'avant ({ x, z, lacet, tangage, sol }, repère du jeu). */
  function commencer(gl, pieds) {
    D = gl.D; F = FEUILLES[D.fete]; c = D.c; pos = gl.pos; t = gl.t;
    for (const r of ROLES) {
      const L = jambes[r], i = (r === 'S') === (c > 0) ? 0 : 1, q = pieds[i];
      L.i = i; L.sg = i ? -1 : 1; L.fen.length = 0;
      if (r === 'S') L.fen.push({ de: -9, a: F.quitte, x: q.x, z: q.z, lacet: q.lacet, talon0: clamp(q.tangage, 0, 62 * DEG), fixe: true });
      for (const W of F.appuis[r]) L.fen.push({ de: W.de, a: W.a, x0: W.x, z0: W.z, lac: W.lacet, x: 0, z: 0, lacet: 0, talon0: 0, fixe: false });
    }
  }

  function maj(gl) {
    D = gl.D; t = gl.t; pos = gl.pos;
    const l = (K, i) => courbe(K, t, i), fin = lisse((t - 1.5) / 0.6), souffle = fin * Math.sin(t * 3.6), v = clamp((D.v0 ?? 5.9) / 5.9, 0.8, 1.1);
    P.hanches.set(c * k * l(F.bassin, 2), k * l(F.bassin, 1) + 0.004 * souffle, k * v * l(F.bassin, 3));
    P.bl = c * l(F.hanches, 1) * DEG; P.bt = l(F.hanches, 2) * DEG; P.br = c * l(F.hanches, 3) * DEG;
    P.tl = c * l(F.thorax, 1) * DEG; P.tt = (l(F.thorax, 2) - 2.2 * souffle) * DEG; P.tr = c * l(F.thorax, 3) * DEG;
    // la tête : vers nous (70° du buste au plus)
    P.hl = clamp(c * l(F.tete, 1) * DEG + gl.tete.lacet, P.tl - 70 * DEG, P.tl + 70 * DEG); P.ht = (l(F.tete, 2) - 1.2 * souffle) * DEG + 0.35 * gl.tete.tangage; P.hr = c * l(F.tete, 3) * DEG;
    for (const r of ROLES) {
      const i = (r === 'S') === (c > 0) ? 0 : 1, b = P.bras[i], K = r === 'S' ? F.brasS : F.brasO;
      b.ouvert = (l(K, 1) + 2.4 * souffle) * DEG; b.devant = l(K, 2) * DEG; b.coude = l(K, 3) * DEG; b.dedans = l(K, 4) * DEG; b.tourne = l(K, 5) * DEG;
      mains[i] = l(F.mains, r === 'S' ? 1 : 2);
    }
    pose.orienter(P.bl, P.bt, P.br, RB);
    for (const r of ROLES) { const L = jambes[r]; pose.versHanche(L.i, RB, L.H).add(P.hanches); jambeA(L, r); }
    // les genoux portent : le plus bas des deux juste sur l'herbe
    const wG = F.genoux ? lisse((t - F.genoux[0]) / (F.genoux[1] - F.genoux[0])) : 0;
    if (wG > 0) {
      let bas = 9; for (const r of ROLES) { const L = jambes[r]; Mb.axes(L, RB); for (let q = 0; q < 5; q++) AN[q] = courbe(F[r], t, q + 1) * DEG; Mb.os(AN); bas = Math.min(bas, L.H.y + Mb.u.y * J[L.i].l1); }
      const dy = (GENOU * k - bas) * wG; P.hanches.y += dy; for (const r of ROLES) { jambes[r].H.y += dy; jambes[r].A.y += dy; }
    }
    pose.poser(P);
    for (const r of ROLES) {
      const L = jambes[r];
      // (jamais sous l'herbe)
      const bas = Math.min(w.copy(J[L.i].avant).applyQuaternion(L.q).y, w.copy(J[L.i].talon).applyQuaternion(L.q).y) + L.A.y; if (bas < 0) L.A.y -= bas;
      pose.jambe(L.i, L.A, L.pole, L.q);
    }
  }
  return { P, mains, commencer, maj };
}
