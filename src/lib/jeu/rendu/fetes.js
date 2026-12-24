// Les fins de course d'un buteur, à l'écran (23/12, Bola : « des animations similaires à FC Mobile et à FIFA »). Aucun clip : la simulation
// (sim/fete.js) a choisi l'endroit, la fin et le trajet du corps ; ici, une fiche par fin écrit le bassin, le dos, les bras et les jambes.
//
//   · genoux : il se laisse tomber en pleine course, les deux genoux se posent, il glisse, le buste en arrière, les bras ouverts ; arrêté, son
//     élan le ramène devant, il serre les poings, puis ouvre les bras à ceux qui arrivent ;
//   · volte : l'appel sur un pied, le corps se retourne en l'air, il retombe face à nous, les jambes écartées, les bras jetés vers le bas ; puis il ramène un pied et ouvre les bras ;
//   · poing : un genou monte, le poing d'en face part au ciel, redescend d'un coup quand il retombe, et une seconde fois une fois posé ;
//   · (24/12) ventre : il plonge, glisse à plat ventre les bras devant, tambourine sur l'herbe, puis se redresse à genoux ;
//   · roue : un appel, une main puis l'autre sur l'herbe, les jambes passent au-dessus, il repart de face, les bras au ciel ;
//   · salto : deux pas, un appel des deux pieds, le tour en avant, groupé, et il amortit sur ses jambes ;
//   · barque : il s'assoit en glissant, puis rame, le buste d'abord, les bras ensuite ; assise : celui qui le rejoint à pied et s'assoit derrière.
//
// Repère des fiches : S, le côté du pied posé quand elle commence, O l'autre ; x vers S, z devant ; le temps t depuis le début (s).
//
//   bassin       [t, y, x, z] : le milieu des hanches (m, l'herbe à 0 ; x et z comptés du corps)
//   hanches, thorax, tete   [t, lacet, tangage, roulis] (degrés ; + : vers S, vers l'avant, vers S)
//   S, O         les jambes : [t, cuisse, écart, genou, vrille, pointe] depuis le bassin (rendu/membres.js)
//   brasS, brasO [t, ouvert, devant, coude, dedans, tourne] (rendu/pose.js)
//   quitteO      (parti de l'arrêt) les deux pieds sont posés au départ : quand part l'autre
//   quitte       quand le pied S, posé au départ, s'en va
//   appuis       où et quand un pied est posé : { de, a, x, z, lacet } (comptés du corps à cet instant-là ; loin : et de plus, devant lui sur
//                l'axe de sa course, m : son élan l'amène au-dessus)
//   genoux       à partir de quand les genoux portent : le bassin monte ou descend pour que le plus bas soit juste sur l'herbe
//   mains        [t, S, O] : 0, la main détendue ; 1, le poing ; -1, la main ouverte
//   rame         (la barque) l'instant où il prend les rames : le buste et les mains suivent alors l'horloge de la fête, en cadence
//   regard       [t, part] : combien la tête se tourne vers nous (1 si la fiche n'en dit rien)
//   course       les appuis et les paumes se comptent de l'axe de la course, pas du corps qui a tourné (x : vers S, pour les deux mains)
//   paumes       (24/12) où et quand une main porte, à plat sur l'herbe : { de, a, x (vers l'extérieur de cette main), z, lacet, coude }
import * as THREE from 'three';
import { courbe } from '../sim/figures.js';
import { creerMembres } from './membres.js';
import { poseNeuve } from './pose.js';
import { ENSEMBLE, sauter } from './saut-ensemble.js';

const DEG = Math.PI / 180, PAS = 1 / 120, clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const JAMBE = 0.784;   // m : de la hanche à la cheville, le corps pour lequel les fiches sont écrites
const GENOU = 0.056;   // m : le milieu du genou au-dessus de l'herbe, le genou posé
const PAUME = 0.045;   // m : le poignet, la main à plat sur l'herbe
const ROLES = ['S', 'O'], AXE_X = new THREE.Vector3(1, 0, 0), AXE_Y = new THREE.Vector3(0, 1, 0);
/** La barque : un coup de rame toutes les T secondes, sur l'horloge de la fête, la même pour tous ceux qui rament. */
const RAME = { T: 1.3, bassin: [5, -19], thorax: [44, -25], tete: [12, -8], loin: [0.13, 0.43, 0.72], pres: [0.17, 0.4, 0.1], coude: [0.75, -0.15, -0.8] };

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
  ventre: {
    bassin: [[0, 0.85, 0, 0], [0.08, 0.8, 0, 0.01], [0.16, 0.742, 0, 0.03], [0.22, 0.675, 0, 0.05], [0.28, 0.575, 0, 0.07], [0.34, 0.45, 0, 0.08], [0.4, 0.3, 0, 0.08], [0.45, 0.175, 0, 0.07], [0.5, 0.145, 0, 0.06], [0.58, 0.16, 0, 0.05], [0.68, 0.145, 0, 0.04], [1.62, 0.145, 0, 0], [1.8, 0.17, 0, 0], [1.93, 0.3, 0, 0], [2.05, 0.42, 0, 0], [2.17, 0.47, 0, 0], [2.3, 0.465, 0, 0], [2.5, 0.455, 0, 0]],
    hanches: [COURSE.hanches, [0.08, 3, 18, 0], [0.16, 4, 36, 0], [0.22, 2, 50, 0], [0.28, 0, 63, 0], [0.34, 0, 74, 0], [0.4, 0, 84, 0], [0.46, 0, 90, 0], [0.56, 0, 86, 0], [0.8, 0, 84, 0], [1.2, 2, 84, 3], [1.34, -2, 84, -3], [1.48, 2, 84, 3], [1.62, -1, 84, -2], [1.8, 0, 78, 0], [1.93, 0, 66, 0], [2.05, 0, 50, 0], [2.17, 0, 28, 0], [2.3, 0, 8, 0], [2.5, 0, -4, 0]],
    thorax: [COURSE.thorax, [0.08, -2, 30, 0], [0.16, -3, 50, 0], [0.22, -1, 63, 0], [0.28, 0, 72, 0], [0.34, 0, 78, 0], [0.4, 0, 80, 0], [0.46, 0, 73, 0], [0.56, 0, 58, 0], [0.75, 0, 53, 0], [1.05, 0, 55, 0], [1.2, -5, 60, 5], [1.34, 5, 58, -5], [1.48, -5, 60, 5], [1.62, 4, 58, -4], [1.8, 0, 52, 0], [1.93, 0, 46, 0], [2.05, 0, 36, 0], [2.17, 0, 18, 0], [2.3, 0, 0, 0], [2.46, 0, -16, 0], [2.76, 0, -13, 0], [3.6, 0, -11, 0]],
    tete: [COURSE.tete, [0.16, 0, 6, 0], [0.34, 0, 18, 0], [0.5, 0, 9, 0], [0.7, 0, -1, 0], [1.05, 0, -2, 0], [1.2, 4, 7, 4], [1.34, -4, 5, -4], [1.48, 4, 8, 4], [1.62, -2, 5, -2], [1.95, 0, 8, 0], [2.25, 0, 0, 0], [2.52, 0, -17, 0], [3.2, 0, -9, 0]],
    S: [COURSE.S, [0.08, 22, 2, 30, 0, 10], [0.14, 10, 2, 16, 0, 34], [0.2, -2, 2, 8, 0, 56], [0.3, -8, 4, 22, 0, 52], [0.42, -10, 6, 40, 0, 48], [0.5, -2, 8, 62, 0, 46], [0.62, 6, 9, 78, 0, 44], [0.9, 7, 9, 64, 0, 40], [1.06, 7, 9, 74, 0, 40], [1.2, 7, 9, 40, 0, 48], [1.34, 7, 9, 82, 0, 36], [1.48, 7, 9, 38, 0, 48], [1.62, 6, 9, 60, 0, 44], [1.8, 4, 9, 18, 0, 56], [1.93, 11, 10, 38, 0, 60], [2.05, 20, 11, 62, 0, 60], [2.17, 20, 12, 85, 2, 60], [2.3, 21, 12, 104, 4, 62], [2.5, 14, 12, 108, 4, 62]],
    O: [COURSE.O, [0.08, 30, 2, 100, 0, 24], [0.16, 32, 3, 80, 0, 30], [0.26, 8, 4, 50, 0, 40], [0.36, -10, 6, 26, 0, 48], [0.46, -12, 8, 24, 0, 50], [0.56, 0, 9, 48, 0, 46], [0.7, 6, 9, 70, 0, 42], [0.95, 7, 9, 78, 0, 40], [1.2, 7, 9, 84, 0, 36], [1.34, 7, 9, 38, 0, 48], [1.48, 7, 9, 80, 0, 36], [1.62, 6, 9, 36, 0, 48], [1.8, 4, 9, 18, 0, 56], [1.93, 11, 10, 38, 0, 60], [2.05, 20, 11, 62, 0, 60], [2.17, 20, 12, 85, 2, 60], [2.3, 21, 12, 104, 4, 62], [2.5, 14, 12, 108, 4, 62]],
    // (les bras partent devant dès l'appel ; il glisse comme il vole ; puis il tambourine, un poing après l'autre, les pieds aussi)
    brasS: [COURSE.brasS, [0.07, 38, 20, 66, -6, 0], [0.13, 52, 88, 50, -16, 0], [0.19, 44, 136, 30, -10, 0], [0.26, 34, 156, 14, 0, 0], [0.4, 32, 154, 12, 0, 0], [0.6, 38, 166, 8, 0, 0], [0.95, 42, 164, 12, 0, 0], [1.09, 40, 158, 74, 0, 0], [1.2, 34, 121, 14, 0, 0], [1.34, 40, 156, 78, 0, 0], [1.48, 34, 121, 14, 0, 0], [1.59, 40, 146, 78, 0, 0], [2.15, 40, 30, 70, 0, 0], [2.34, 84, 24, 62, 4, 6], [2.62, 124, 4, 18, 0, 18], [3.2, 106, 6, 26, 0, 16], [3.9, 98, 4, 30, 0, 14]],
    brasO: [COURSE.brasO, [0.07, 40, 66, 62, -6, 0], [0.13, 50, 104, 46, -14, 0], [0.19, 44, 140, 28, -10, 0], [0.26, 34, 158, 12, 0, 0], [0.4, 32, 156, 12, 0, 0], [0.6, 40, 164, 10, 0, 0], [1.02, 44, 164, 14, 0, 0], [1.22, 40, 158, 76, 0, 0], [1.34, 34, 120, 14, 0, 0], [1.48, 40, 156, 78, 0, 0], [1.62, 34, 122, 14, 0, 0], [1.73, 40, 146, 76, 0, 0], [2.15, 42, 30, 70, 0, 0], [2.36, 88, 24, 60, 4, 6], [2.64, 128, 4, 16, 0, 18], [3.2, 110, 6, 24, 0, 16], [3.9, 100, 4, 30, 0, 14]],
    mains: [[0, 0, 0], [0.2, -1, -1], [0.95, -1, -1], [1.08, 1, 1], [1.58, 1, 1], [1.68, -1, -1], [2.2, -1, -1], [2.34, 0.7, 0.7], [2.64, -1, -1]],
    quitte: 0.17, appuis: { S: [], O: [] }, genoux: [1.74, 1.86],
    paumes: { S: [{ de: 1.74, a: 2.1, x: 0.3, z: 0.46, lacet: 18 }], O: [{ de: 1.86, a: 2.14, x: 0.31, z: 0.44, lacet: 16 }] },
  },
  // (tout se compte du chemin de la course : les mains et les pieds se posent sur une même ligne, le corps tourne dans ce plan-là)
  roue: {
    course: true,
    bassin: [[0, 0.85, 0, 0], [0.07, 0.82, 0, 0], [0.15, 0.87, 0, 0.01], [0.22, 0.885, 0, 0], [0.28, 0.85, 0, 0], [0.36, 0.8, 0, 0], [0.44, 0.85, 0, 0], [0.52, 0.99, 0, 0], [0.6, 1.13, 0, 0], [0.68, 1.2, 0, 0], [0.77, 1.15, 0, 0], [0.86, 1.01, 0, 0], [0.95, 0.875, 0, 0], [1.05, 0.79, 0, 0], [1.17, 0.785, 0, 0], [1.38, 0.835, 0, 0], [1.64, 0.842, 0, 0]],
    hanches: [COURSE.hanches, [0.15, 0, 4, 0], [0.28, 0, 16, -8], [0.36, 0, 32, -32], [0.46, 0, 20, -80], [0.56, 0, 6, -128], [0.67, 0, 0, -178], [0.78, 0, 0, -231], [0.89, 0, 2, -283], [1.0, 0, 8, -324], [1.12, 0, 9, -350], [1.24, 0, 3, -360], [1.54, 0, -2, -360]],
    thorax: [COURSE.thorax, [0.15, 0, 0, 0], [0.28, 0, 28, -14], [0.36, 0, 46, -48], [0.46, 0, 26, -100], [0.56, 0, 8, -143], [0.67, 0, 0, -181], [0.78, 0, 0, -222], [0.89, 0, 4, -266], [1.0, 0, 12, -307], [1.12, 0, 14, -340], [1.24, 0, 2, -358], [1.4, 0, -11, -360], [2, 0, -8, -360]],
    tete: [COURSE.tete, [0.15, 0, -4, 0], [0.3, 0, 20, -10], [0.46, 0, 4, -80], [0.56, 0, -12, -134], [0.67, 0, -16, -178], [0.78, 0, -14, -223], [0.89, 0, -8, -271], [1.0, 0, 2, -314], [1.12, 0, 4, -346], [1.24, 0, -6, -360], [1.44, 0, -14, -360], [2.2, 0, -7, -360]],
    regard: [[0, 1], [0.2, 0], [1.06, 0], [1.28, 1]],
    S: [COURSE.S, [0.08, 4, 2, 22, 0, 20], [0.15, -18, 2, 10, 0, 46], [0.24, -22, 5, 42, 0, 40], [0.34, -24, 18, 24, 0, 45], [0.46, -14, 46, 6, 0, 52], [0.58, -4, 60, 4, 0, 55], [0.72, 2, 58, 4, 0, 55], [0.83, 8, 48, 8, 0, 40], [0.92, 12, 36, 16, 0, 12], [1.02, 16, 22, 28, 0, 0], [1.16, 12, 16, 22, 0, 0], [1.38, 3, 15, 8, 0, 0]],
    O: [COURSE.O, [0.1, 34, 2, 88, 0, 10], [0.2, 46, 3, 42, 0, -8], [0.28, 40, 4, 24, 0, -8], [0.38, 22, 6, 34, 0, 8], [0.47, -6, 18, 8, 0, 46], [0.58, -4, 44, 6, 0, 54], [0.72, 2, 56, 4, 0, 55], [0.85, 8, 56, 8, 0, 48], [0.95, 12, 44, 14, 0, 24], [1.04, 14, 28, 18, 0, 2], [1.18, 12, 17, 22, 0, 0], [1.38, 3, 15, 8, 0, 0]],
    brasS: [COURSE.brasS, [0.1, 60, 24, 60, 0, 0], [0.2, 138, 14, 24, 0, 0], [0.32, 158, 8, 12, 0, 0], [0.5, 160, 4, 6, 0, 0], [0.95, 152, 4, 10, 0, 0], [1.1, 112, -4, 26, 0, 0], [1.24, 112, -8, 16, 0, 0], [1.46, 144, -6, 12, 0, 10], [2.1, 134, -4, 16, 0, 12]],
    brasO: [COURSE.brasO, [0.1, 66, 40, 56, 0, 0], [0.2, 142, 14, 22, 0, 0], [0.32, 160, 8, 10, 0, 0], [0.5, 160, 4, 6, 0, 0], [0.86, 152, 4, 10, 0, 0], [1.04, 108, -4, 28, 0, 0], [1.22, 114, -8, 16, 0, 0], [1.46, 146, -6, 12, 0, 10], [2.1, 136, -4, 16, 0, 12]],
    mains: [[0, 0, 0], [0.2, -1, -1], [2, -1, -1]],
    quitte: 0.15,
    appuis: { S: [{ de: 0.91, a: 9, x: 0, z: 0.38, lacet: 78 }], O: [{ de: 0.28, a: 0.47, x: 0, z: 0.38, lacet: 24 }, { de: 1.04, a: 9, x: 0, z: 0.48, lacet: 102 }] },
    paumes: { O: [{ de: 0.46, a: 0.78, x: 0, z: 0.55, lacet: -70, coude: [0.6, 0, 0.8] }], S: [{ de: 0.57, a: 0.88, x: 0, z: 0.55, lacet: -95, coude: [0.6, 0, 0.8] }] },
  },
  // (l'appel à deux pieds, le corps se ferme et tourne vers l'avant, il s'ouvre et retombe sur ses deux pieds)
  salto: {
    bassin: [[0, 0.85, 0, 0], [0.07, 0.81, 0, 0], [0.13, 0.86, 0, 0.01], [0.21, 0.9, 0, 0], [0.3, 0.845, 0, -0.02], [0.355, 0.785, 0, -0.02], [0.42, 0.989, 0, 0.0], [0.5, 1.212, 0, -0.129], [0.58, 1.541, 0, -0.127], [0.66, 1.626, 0, 0.112], [0.74, 1.413, 0, 0.26], [0.82, 1.155, 0, 0.167], [0.9, 0.99, 0, 0.06], [1.0, 0.726, 0, 0.01], [1.09, 0.62, 0, -0.05], [1.28, 0.74, 0, -0.05], [1.5, 0.835, 0, 0], [1.8, 0.848, 0, 0]],
    hanches: [COURSE.hanches, [0.13, 0, 2, 0], [0.3, 0, -4, 0], [0.355, 0, 6, 0], [0.42, 0, 14, 0], [0.5, 0, 46, 0], [0.58, 0, 102, 0], [0.66, 0, 166, 0], [0.74, 0, 228, 0], [0.82, 0, 284, 0], [0.9, 0, 326, 0], [1.0, 0, 352, 0], [1.09, 0, 382, 0], [1.28, 0, 374, 0], [1.5, 0, 361, 0], [1.8, 0, 359, 0]],
    thorax: [COURSE.thorax, [0.13, 0, 4, 0], [0.3, 0, -8, 0], [0.355, 0, 4, 0], [0.42, 0, 16, 0], [0.5, 0, 62, 0], [0.58, 0, 128, 0], [0.66, 0, 192, 0], [0.74, 0, 252, 0], [0.82, 0, 302, 0], [0.9, 0, 338, 0], [1.0, 0, 364, 0], [1.09, 0, 394, 0], [1.28, 0, 376, 0], [1.5, 0, 352, 0], [1.8, 0, 350, 0], [2.4, 0, 352, 0]],
    tete: [COURSE.tete, [0.13, 0, -2, 0], [0.3, 0, -8, 0], [0.355, 0, 0, 0], [0.42, 0, 18, 0], [0.5, 0, 82, 0], [0.58, 0, 156, 0], [0.66, 0, 220, 0], [0.74, 0, 274, 0], [0.82, 0, 314, 0], [0.9, 0, 346, 0], [1.0, 0, 372, 0], [1.09, 0, 378, 0], [1.28, 0, 360, 0], [1.5, 0, 346, 0], [2.2, 0, 354, 0]],
    regard: [[0, 1], [0.24, 0], [1.02, 0], [1.24, 1]],
    S: [COURSE.S, [0.07, 4, 2, 24, 0, 18], [0.13, -16, 2, 12, 0, 46], [0.21, 6, 3, 48, 0, 26], [0.3, 27, 4, 22, 0, -2], [0.355, 30, 4, 48, 0, -4], [0.42, -4, 4, 6, 0, 50], [0.5, 40, 6, 54, 0, 48], [0.58, 102, 8, 110, 0, 44], [0.66, 120, 9, 126, 0, 40], [0.74, 112, 9, 118, 0, 38], [0.82, 84, 8, 84, 0, 30], [0.9, 54, 8, 46, 0, 14], [1.0, 38, 8, 34, 0, 4], [1.09, 64, 10, 82, 0, 0], [1.28, 28, 10, 40, 0, 0], [1.5, 5, 9, 9, 0, 0]],
    O: [COURSE.O, [0.1, 40, 2, 90, 0, 12], [0.2, 42, 3, 58, 0, 6], [0.3, 28, 4, 24, 0, -2], [0.355, 30, 4, 48, 0, -4], [0.42, -4, 4, 6, 0, 50], [0.5, 40, 6, 54, 0, 48], [0.58, 102, 8, 110, 0, 44], [0.66, 120, 9, 126, 0, 40], [0.74, 112, 9, 118, 0, 38], [0.82, 84, 8, 84, 0, 30], [0.9, 54, 8, 46, 0, 14], [1.0, 38, 8, 34, 0, 4], [1.09, 64, 10, 82, 0, 0], [1.28, 28, 10, 40, 0, 0], [1.5, 5, 9, 9, 0, 0]],
    brasS: [COURSE.brasS, [0.12, 38, -46, 40, 0, 0], [0.24, 48, -34, 40, 0, 0], [0.33, 58, 60, 40, 0, 0], [0.41, 40, 158, 16, 0, 0], [0.47, 38, 158, 22, 0, 0], [0.56, 36, 92, 66, 6, 0], [0.64, 22, 62, 74, 14, 0], [0.76, 24, 58, 70, 12, 0], [0.86, 58, 44, 44, 0, 0], [0.98, 84, 24, 26, 0, 0], [1.1, 62, 30, 38, 0, 0], [1.3, 70, 6, 36, 0, 10], [1.54, 140, -4, 14, 0, 14], [2.3, 112, 4, 24, 0, 16]],
    brasO: [COURSE.brasO, [0.12, 38, -36, 44, 0, 0], [0.24, 48, -34, 42, 0, 0], [0.33, 58, 62, 42, 0, 0], [0.41, 40, 160, 16, 0, 0], [0.47, 38, 160, 22, 0, 0], [0.56, 36, 94, 66, 6, 0], [0.64, 22, 62, 76, 14, 0], [0.76, 24, 58, 72, 12, 0], [0.86, 60, 44, 44, 0, 0], [0.98, 88, 22, 26, 0, 0], [1.1, 64, 28, 40, 0, 0], [1.3, 74, 6, 36, 0, 10], [1.54, 142, -4, 14, 0, 14], [2.3, 114, 4, 24, 0, 16]],
    mains: [[0, 0, 0], [0.35, -1, -1], [0.6, 0.4, 0.4], [0.86, -1, -1], [2, -1, -1]],
    quitte: 0.13, appuis: { S: [{ de: 0.3, a: 0.42, x: 0.11, z: 0.36, lacet: 6 }, { de: 1, a: 9, x: 0.16, z: 0.03, lacet: 12, loin: 0.42 }], O: [{ de: 0.3, a: 0.42, x: -0.11, z: 0.34, lacet: -6 }, { de: 1.015, a: 9, x: -0.17, z: -0.02, lacet: -14, loin: 0.4 }] },
  },
  // (il se laisse tomber en arrière, glisse assis, les pieds devant ; puis il prend les rames, et ceux qui sont derrière lui aussi)
  barque: {
    bassin: [[0, 0.85, 0, 0], [0.08, 0.81, 0, 0], [0.16, 0.785, 0, -0.02], [0.24, 0.69, 0, -0.05], [0.32, 0.53, 0, -0.07], [0.4, 0.31, 0, -0.08], [0.47, 0.145, 0, -0.08], [0.52, 0.092, 0, -0.08], [0.6, 0.106, 0, -0.07], [0.7, 0.094, 0, -0.06], [1.5, 0.09, 0, 0]],
    hanches: [COURSE.hanches, [0.1, 2, 2, 0], [0.2, 4, -14, 3], [0.3, 6, -28, 5], [0.42, 5, -40, 4], [0.52, 3, -42, 2], [0.8, 0, -38, 0], [1.1, 0, -30, 0], [1.35, 0, -14, 0], [1.6, 0, -10, 0]],
    thorax: [COURSE.thorax, [0.1, 0, 2, 0], [0.2, 6, -10, 4], [0.3, 8, -20, 6], [0.42, 4, -26, 4], [0.52, 0, -20, 0], [0.62, 0, -30, 0], [0.9, 0, -28, 0], [1.15, 0, -14, 0], [1.35, 0, 14, 0], [1.5, 0, 20, 0]],
    tete: [COURSE.tete, [0.2, 0, -2, 0], [0.42, 0, 4, 0], [0.55, 0, 8, 0], [0.7, 0, -6, 0], [1.1, 0, -6, 0], [1.4, 0, 6, 0], [1.7, 0, 0, 0]],
    regard: [[0, 1], [0.2, 0.5], [0.6, 0.7], [1.5, 0.55]],
    S: [COURSE.S, [0.08, 4, 2, 22, 0, 16], [0.17, -18, 3, 14, 0, 44], [0.25, -4, 5, 50, 0, 30], [0.35, 40, 8, 92, 0, 12], [0.46, 70, 10, 84, 0, -4], [0.56, 76, 11, 62, 0, -14], [0.8, 78, 11, 58, 0, -16], [1.1, 84, 11, 62, 0, -14], [1.35, 100, 11, 70, 0, -10], [1.6, 104, 11, 72, 0, -10]],
    O: [COURSE.O, [0.1, 36, 2, 84, 0, 6], [0.2, 58, 4, 58, 0, -8], [0.3, 64, 6, 52, 0, -12], [0.42, 70, 8, 60, 0, -14], [0.54, 72, 10, 66, 0, -14], [0.8, 74, 10, 62, 0, -16], [1.1, 80, 10, 66, 0, -14], [1.35, 98, 10, 74, 0, -10], [1.6, 102, 10, 76, 0, -10]],
    brasS: [COURSE.brasS, [0.12, 48, -20, 50, 0, 0], [0.26, 68, -26, 34, 0, 10], [0.4, 58, -56, 18, 0, 0], [0.54, 44, -66, 14, 0, 0], [0.85, 46, -60, 18, 0, 0], [1.1, 48, -36, 34, 0, 0], [1.28, 44, 20, 60, -8, 0], [1.5, 44, 50, 40, -8, 0]],
    brasO: [COURSE.brasO, [0.12, 46, 16, 60, 0, 0], [0.26, 70, -16, 36, 0, 10], [0.4, 60, -52, 18, 0, 0], [0.54, 46, -64, 14, 0, 0], [0.85, 48, -58, 18, 0, 0], [1.1, 50, -34, 34, 0, 0], [1.28, 44, 20, 62, -8, 0], [1.5, 44, 50, 40, -8, 0]],
    mains: [[0, 0, 0], [0.24, -1, -1], [1.12, -1, -1], [1.36, 1, 1]],
    quitte: 0.18, appuis: { S: [], O: [] }, rame: 1.22,
  },
  // (celui qui rejoint la barque à pied : il s'accroupit, s'assoit derrière ses pieds et prend les rames)
  assise: {
    bassin: [[0, 0.86, 0, 0], [0.1, 0.8, 0, -0.03], [0.22, 0.66, 0, -0.1], [0.36, 0.45, 0, -0.2], [0.5, 0.24, 0, -0.32], [0.62, 0.092, 0, -0.41], [0.7, 0.104, 0, -0.42], [0.8, 0.09, 0, -0.42]],
    hanches: [[0, 0, 0, 0], [0.12, 0, 14, 0], [0.24, 0, 30, 0], [0.38, 0, 22, 0], [0.5, 0, 2, 0], [0.62, 0, -18, 0], [0.8, 0, -14, 0], [1, 0, -6, 0]],
    thorax: [[0, 0, 0, 0], [0.12, 0, 20, 0], [0.26, 0, 42, 0], [0.4, 0, 36, 0], [0.54, 0, 12, 0], [0.66, 0, -8, 0], [0.82, 0, 8, 0], [1, 0, 24, 0]],
    tete: [[0, 0, 0, 0], [0.2, 0, 12, 0], [0.4, 0, 12, 0], [0.62, 0, 2, 0], [1, 0, 2, 0]],
    regard: [[0, 0.6], [1.2, 0.5]],
    S: [[0, 2, 3, 6, 0, 0], [0.6, 98, 10, 108, 0, 0], [0.76, 101, 11, 90, 0, -6], [0.94, 104, 11, 73, 0, -10]],
    O: [[0, 2, 3, 6, 0, 0], [0.6, 98, 10, 108, 0, 0], [0.8, 100, 10, 92, 0, -6], [1, 102, 10, 76, 0, -10]],
    brasS: [[0, 12, 4, 18, 0, 0], [0.2, 34, 44, 34, 0, 0], [0.4, 42, 14, 30, 0, 0], [0.54, 46, -40, 16, 0, 0], [0.68, 44, -52, 16, 0, 0], [0.86, 44, 10, 50, -8, 0], [1.02, 44, 50, 40, -8, 0]],
    brasO: [[0, 12, 0, 18, 0, 0], [0.2, 36, 40, 34, 0, 0], [0.4, 44, 8, 30, 0, 0], [0.54, 48, -42, 16, 0, 0], [0.68, 46, -52, 16, 0, 0], [0.88, 44, 10, 50, -8, 0], [1.04, 44, 50, 40, -8, 0]],
    mains: [[0, 0, 0], [0.3, -1, -1], [0.72, -1, -1], [0.94, 1, 1]],
    quitte: 0.62, quitteO: 0.67, appuis: { S: [], O: [] }, rame: 0.8,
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
  const paumes = { S: [], O: [] }, M = V(), coude = V();
  const rame = { M: V() }, SE = { w: 0, y: 0, sous: 0, vole: 0 };
  const mains = [0, 0]; // (ce que font ses doigts, à gauche et à droite : rendu/doigts.js)
  let D = null, F = null, t = 0, pos = null, c = 1;

  const versCorps = (x, z, out) => { const sn = Math.sin(pos.cap), cs = Math.cos(pos.cap), dx = x - pos.x, dz = z - pos.z; out.x = dx * cs - dz * sn; out.z = dx * sn + dz * cs; return out; };
  const auTrajet = (T, ti) => { const n = D.plan.n, u = clamp(ti / PAS, 0, n), i = Math.min(n - 1, Math.floor(u)), f = u - i; return T[i] + (T[i + 1] - T[i]) * f; };
  /** L'appui W, compté du corps tel qu'il sera à l'instant ti de la fiche : dans le monde. */
  function situer(W, ti) {
    const { plan, h0 } = D, x = c * (auTrajet(plan.x, ti) - auTrajet(plan.x, t)), z = auTrajet(plan.z, ti) - auTrajet(plan.z, t), sn = Math.sin(h0), cs = Math.cos(h0);
    const h = h0 + (F.course ? 0 : c * auTrajet(plan.cap, ti)), sh = Math.sin(h), ch = Math.cos(h), X = c * k * W.x0, Z = k * W.z0;
    W.x = pos.x + x * cs + (z + k * W.loin) * sn + X * ch + Z * sh; W.z = pos.z - x * sn + (z + k * W.loin) * cs - X * sh + Z * ch; W.lacet = h + c * W.lac * DEG;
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

  /** La main du côté r (i : 0 la gauche, 1 la droite), posée sur l'herbe pendant ses fenêtres : elle y vient, elle porte, elle s'en va. */
  function mainAuSol(r, i) {
    const sg = i ? -1 : 1;
    for (const W of paumes[r]) {
      const w1 = lisse((t - W.de + 0.14) / 0.14), w2 = 1 - lisse((t - W.a) / 0.16), p = Math.min(w1, w2); if (p <= 0) continue;
      if (!W.fixe) { situer(W, W.de); W.fixe = t >= W.de; }
      versCorps(W.x, W.z, sp); M.set(sp.x, k * (W.y ?? PAUME), sp.z); coude.set(sg * W.coude[0], W.coude[1], W.coude[2]);
      pose.main(i, M, coude, W.lacet - pos.cap, p);
    }
  }

  /** Un coup de rame : le dos s'ouvre, puis les bras tirent ; les mains repartent d'abord, le buste les suit. w : à quel point il rame. */
  function ramer(w) {
    const ph = (((D.tF ?? 0) + t) / RAME.T) % 1, dos = lisse(ph / 0.38) - lisse((ph - 0.62) / 0.36), br = lisse((ph - 0.1) / 0.36) - lisse((ph - 0.52) / 0.32);
    const vers = (a, K, s) => a + ((K[0] + (K[1] - K[0]) * s) * DEG - a) * w;
    P.bt = vers(P.bt, RAME.bassin, dos); P.tt = vers(P.tt, RAME.thorax, dos); P.ht = vers(P.ht, RAME.tete, dos);
    const A = RAME.loin, B = RAME.pres; rame.M.set(A[0] + (B[0] - A[0]) * br, A[1] + (B[1] - A[1]) * br + 0.05 * (ph < 0.5 ? Math.sin(2 * Math.PI * ph) : 0.7 * Math.sin(2 * Math.PI * ph)), A[2] + (B[2] - A[2]) * br).multiplyScalar(k);
  }

  /** pieds : ses deux chevilles à l'image d'avant ({ x, z, lacet, tangage, sol }, repère du jeu). */
  function commencer(gl, pieds) {
    D = gl.D; F = FEUILLES[D.fete]; c = D.c; pos = gl.pos; t = gl.t;
    for (const r of ROLES) {
      const L = jambes[r], i = (r === 'S') === (c > 0) ? 0 : 1, q = pieds[i];
      L.i = i; L.sg = i ? -1 : 1; L.fen.length = 0;
      if (r === 'S' || F.quitteO) L.fen.push({ de: -9, a: r === 'S' ? F.quitte : F.quitteO, x: q.x, z: q.z, lacet: q.lacet, talon0: clamp(q.tangage, 0, 62 * DEG), fixe: true });
      for (const W of F.appuis[r]) L.fen.push({ de: W.de, a: W.a, x0: W.x, z0: W.z, loin: W.loin ?? 0, lac: W.lacet, x: 0, z: 0, lacet: 0, talon0: 0, fixe: false });
      paumes[r].length = 0;
      for (const W of F.paumes?.[r] ?? []) paumes[r].push({ de: W.de, a: W.a, x0: r === 'S' || F.course ? W.x : -W.x, z0: W.z, loin: W.loin ?? 0, y: W.y, lac: r === 'S' || F.course ? W.lacet : -W.lacet, coude: W.coude ?? [0.9, 0.25, -0.5], x: 0, z: 0, lacet: 0, fixe: false });
    }
  }

  function maj(gl) {
    D = gl.D; t = gl.t; pos = gl.pos;
    const l = (K, i) => courbe(K, t, i), fin = lisse((t - 1.5) / 0.6), souffle = fin * Math.sin(t * 3.6), v = clamp((D.v0 ?? 5.9) / 5.9, 0.8, 1.1);
    P.hanches.set(c * k * l(F.bassin, 2), k * l(F.bassin, 1) + 0.004 * souffle, k * v * l(F.bassin, 3));
    P.bl = c * l(F.hanches, 1) * DEG; P.bt = l(F.hanches, 2) * DEG; P.br = c * l(F.hanches, 3) * DEG;
    P.tl = c * l(F.thorax, 1) * DEG; P.tt = (l(F.thorax, 2) - 2.2 * souffle) * DEG; P.tr = c * l(F.thorax, 3) * DEG;
    // la tête : vers nous (70° du buste au plus)
    const yeux = F.regard ? l(F.regard, 1) : 1;
    P.hl = clamp(c * l(F.tete, 1) * DEG + yeux * gl.tete.lacet, P.tl - 70 * DEG, P.tl + 70 * DEG); P.ht = (l(F.tete, 2) - 1.2 * souffle) * DEG + 0.35 * yeux * gl.tete.tangage; P.hr = c * l(F.tete, 3) * DEG;
    for (const r of ROLES) {
      const i = (r === 'S') === (c > 0) ? 0 : 1, b = P.bras[i], K = r === 'S' ? F.brasS : F.brasO;
      b.ouvert = (l(K, 1) + 2.4 * souffle) * DEG; b.devant = l(K, 2) * DEG; b.coude = l(K, 3) * DEG; b.dedans = l(K, 4) * DEG; b.tourne = l(K, 5) * DEG;
      mains[i] = l(F.mains, r === 'S' ? 1 : 2);
    }
    const wR = F.rame ? lisse((t - F.rame) / 0.5) : 0; if (wR > 0) ramer(wR);
    pose.orienter(P.bl, P.bt, P.br, RB);
    for (const r of ROLES) { const L = jambes[r]; pose.versHanche(L.i, RB, L.H).add(P.hanches); jambeA(L, r); }
    // les genoux portent : le plus bas des deux juste sur l'herbe
    const wG = F.genoux ? lisse((t - F.genoux[0]) / (F.genoux[1] - F.genoux[0])) : 0;
    if (wG > 0) {
      let bas = 9; for (const r of ROLES) { const L = jambes[r]; Mb.axes(L, RB); for (let q = 0; q < 5; q++) AN[q] = courbe(F[r], t, q + 1) * DEG; Mb.os(AN); bas = Math.min(bas, L.H.y + Mb.u.y * J[L.i].l1); }
      const dy = (GENOU * k - bas) * wG; P.hanches.y += dy; for (const r of ROLES) { jambes[r].H.y += dy; jambes[r].A.y += dy; }
    }
    // (24/12) les siens sont là : il saute avec eux, sur la même horloge (rendu/saut-ensemble.js)
    if (gl.saute && sauter(gl.saute, SE).w > 0) {
      const dy = SE.y - ENSEMBLE.plie * SE.w * SE.sous; P.hanches.y += dy;
      for (const r of ROLES) { const L = jambes[r], eps = J[L.i].eps; L.H.y += dy; L.A.y += SE.y; L.q.multiply(q0.setFromAxisAngle(AXE_Y, eps)).multiply(q0.setFromAxisAngle(AXE_X, ENSEMBLE.pointe * SE.vole * DEG)).multiply(q0.setFromAxisAngle(AXE_Y, -eps)); }
    }
    pose.poser(P);
    for (const r of ROLES) {
      const L = jambes[r];
      // (jamais sous l'herbe)
      const bas = Math.min(w.copy(J[L.i].avant).applyQuaternion(L.q).y, w.copy(J[L.i].talon).applyQuaternion(L.q).y) + L.A.y; if (bas < 0) L.A.y -= bas;
      pose.jambe(L.i, L.A, L.pole, L.q);
      if (paumes[r].length) mainAuSol(r, L.i);
      if (wR > 0) { const sg = L.i ? -1 : 1; M.copy(rame.M); M.x *= sg; coude.set(sg * RAME.coude[0], RAME.coude[1], RAME.coude[2]); pose.main(L.i, M, coude, 0, wR); }
      const f = mains[L.i]; pose.mainSurLHerbe(L.i, 0.15 - (f > 0 ? 0.06 : 0.035) * f, 0.02);
    }
  }
  return { P, mains, commencer, maj };
}
