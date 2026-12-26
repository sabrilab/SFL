// Les reprises d'une balle en l'air, à l'écran (22/12, Bola : « en fonction de comment on reçoit le ballon, faire une belle reprise
// de volée, ou bien un ciseau, ou bien même la tête, qu'elle soit mieux faite, pas juste droite »). Aucun clip : la simulation
// (sim/reprises.js) a choisi le geste, l'instant, l'endroit et le trajet du corps ; ici, une fiche par geste écrit le bassin, le dos, les
// bras et les jambes en angles, et le contact se calcule :
//
//   · la jambe qui frappe est un fouet : la hanche tourne la première, la cuisse suit, le tibia se détend le dernier. À l'instant du
//     contact, ses angles sont exactement ceux qui posent le cou-de-pied (ou l'intérieur) derrière la balle, là où elle est, tourné
//     vers là où elle part ; la fiche dit d'où elle vient et où elle va, le calcul la courbe d'un sixième de seconde avant et après ;
//   · le front : la tête se tourne à mi-chemin entre d'où la balle vient et où elle part, et tout le corps se décale de quelques
//     centimètres pour l'y mener ;
//   · une balle déviée juste avant lui (deux joueurs sautent, l'autre l'a) : il finit son geste, il ne se recale pas d'un coup (adoucir) ;
//   · un pied posé ne bouge plus dans le monde ; son talon se lève quand la jambe n'atteint plus, il pivote avec le corps ;
//   · en l'air, le bassin suit la parabole de la simulation ; il retombe sur la hanche et la main (le ciseau), sur le dos et les deux
//     mains (le retourné), sur les mains et la poitrine (la tête plongeante), dans la pose d'où il se relève (rendu/glissade.js).
//
// Repère des fiches : S, le côté de la jambe qui frappe (pour une tête, celui d'où vient la balle), O l'autre ; x vers S, z devant. Le
// temps s : depuis le contact, tel que la fiche l'écrit ; un élan plus court se joue plus vite, mais les derniers instants gardent leur
// vitesse, et l'appel et la retombée tombent quand le corps quitte et retrouve l'herbe.
//
//   Tn, An, Rn   la durée de l'élan, l'instant de l'appel (ou, debout, ce qui garde sa vitesse), celui de la retombée (0 : debout)
//   hanches, thorax   [s, lacet, tangage, roulis] (degrés ; + : vers S, vers l'avant, vers S)
//   S, O         les jambes : [s, cuisse, écart, genou, vrille, pointe] depuis le bassin (cuisse + : devant ; écart + : vers son
//                extérieur ; genou 0 : tendu ; vrille + : le genou vers l'extérieur ; pointe + : tendue)
//   brasS, brasO [s, ouvert, devant, coude, dedans] (rendu/pose.js)
//   appuis       où et quand un pied est posé : { de, a, x, z, lacet, ref } (ref : l'instant du corps d'où se compte l'endroit)
//   quitte       à partir de quand un pied posé au départ s'en va ; talon : [s, degrés] le talon de l'appui après le contact
//   mains        les mains sur l'herbe : { r, de, a, x, z }, comptées du corps
import * as THREE from 'three';
import { auPlan, courbe } from '../sim/figures.js';
import { creerMembres } from './membres.js';
import { AXE, toucheEn } from './pied.js';
import { poseNeuve } from './pose.js';
import { nuque } from './yeux.js';

const DEG = Math.PI / 180, clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const tour = (a) => { let d = a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const JAMBE = 0.784;                                  // m : de la hanche à la cheville, le corps pour lequel les fiches sont écrites
const POSE = 0.1, AVANT = 32 * DEG;                    // (23/12) la retombée d'un saut : le talon levé, puis le temps qu'il met à se poser (s)
const LACETS = 21 * DEG;                              // (23/12) le dessus du pied descend vers la pointe : de combien il se relève vers la balle pour l'y poser à plat
const CRANE = { face: 0.1, cote: 0.08 }; // (26/12) du milieu du crâne au front, à la tempe (m)
const FRONT = { y: 0.205, z: 0.1, pente: 20 * DEG };  // le milieu du front, vu de l'os de la tête, et de combien il regarde vers le haut
const PAUME = 0.05;                                   // m : le poignet au-dessus de l'herbe, la main posée
const PRISE = 0.16;                                   // s : de part et d'autre du contact, ce que le calcul corrige de la fiche
const DEVIE = { place: 1.5, angle: 700 * DEG, rend: 0.2 }; // (26/12) m/s, rad/s : plus vite, ce qu'il vise a sauté (d'ordinaire 0,7 et 520 au plus) ; s : l'écart s'efface
const BASCULE = [0.2, 0.3];                           // (26/12) s : l'élan d'une tête plongeante ; en dessous, pas le temps de s'accroupir avant de sauter
const ROLES = ['S', 'O'];

/** La pose où finit un corps tombé sur la hanche (la fin de la fiche du tacle glissé, sim/tacles.js : c'est de là qu'il se relève). */
const COUCHE = {
  hanches: [-28, -40, -31], thorax: [-9, -20, -18], brasS: [42, 40, 66, 20], brasO: [46, -34, 26, 0],
  S: { A: [-0.06, 0.115, 0.755], pied: [-18, -44, 10], genou: [0.3, 1, 0.1] }, O: { A: [0.06, 0.085, 0.2], pied: [92, 36, -72], genou: [-0.9, -0.22, 0.5] },
};

export const FEUILLES = {
  // elle retombe devant lui : le cou-de-pied monte dedans, le buste au-dessus
  volee: {
    Tn: 0.27, An: 0.09, Rn: 0,
    hanches: [[-0.27, 6, 8, 0], [-0.11, 24, -6, -8], [0, 4, -12, -12], [0.09, -20, -10, -13], [0.2, -24, -1, -7], [0.32, -4, 9, 0]],
    thorax: [[-0.27, -4, 12, 0], [-0.11, -16, 4, -8], [0, 2, 8, -13], [0.1, 8, 14, -12], [0.22, 4, 14, -5], [0.32, -4, 13, 0]],
    S: [[-0.27, 4, 3, 46, 0, 16], [-0.11, -26, 12, 98, 8, 36], [-0.05, 6, 8, 88, 4, 40], [0, 40, 2, 40, 2, 42], [0.045, 58, -6, 12, 0, 46], [0.13, 78, -18, 22, 0, 40], [0.23, 56, -12, 60, 0, 14], [0.32, 27, 0, 48, 0, -4]],
    O: [[0.18, -14, 2, 24, 0, 40], [0.26, -2, 2, 62, 0, 30], [0.36, 18, 2, 72, 0, 6]],
    brasS: [[-0.27, 30, -14, 74, 18], [-0.1, 46, 34, 58, 14], [0, 48, -16, 48, 4], [0.1, 44, -52, 44, 0], [0.32, 30, -12, 76, 18]],
    brasO: [[-0.27, 34, 8, 70, 18], [-0.1, 76, -16, 34, 0], [0, 74, 14, 28, 0], [0.1, 54, 46, 44, 12], [0.32, 30, 14, 76, 20]],
    appuis: { S: [], O: [{ de: -0.13, a: 0.19, x: -0.05, z: 0.1, lacet: -6 }] }, quitte: { S: -0.2, O: -0.24 }, talon: [[0, 0], [0.09, 18], [0.19, 46]],
  },
  // à la ceinture, sur le côté : il se couche sur l'appui, la jambe passe à l'horizontale, et l'emmène
  voleeCote: {
    Tn: 0.33, An: 0.12, Rn: 0,
    hanches: [[-0.33, 6, 8, 0], [-0.13, 32, -2, -22], [0, 2, -8, -34], [0.09, -34, -6, -34], [0.22, -46, 6, -18], [0.38, -14, 10, 0]],
    thorax: [[-0.33, -2, 12, 0], [-0.13, -14, 4, -28], [0, 12, 0, -48], [0.1, -8, 4, -46], [0.23, -30, 14, -24], [0.38, -10, 14, 0]],
    S: [[-0.33, 4, 4, 46, 0, 16], [-0.13, -24, 40, 106, 0, 36], [-0.05, 6, 52, 86, 0, 40], [0, 38, 50, 44, 0, 42], [0.045, 58, 36, 14, 0, 46], [0.13, 82, -2, 28, 0, 40], [0.26, 62, -16, 66, 0, 14], [0.38, 27, 0, 50, 0, -4]],
    O: [[0.22, -14, 2, 24, 0, 40], [0.3, -2, 2, 62, 0, 30], [0.42, 18, 2, 72, 0, 6]],
    brasS: [[-0.33, 30, -14, 74, 18], [-0.13, 64, 32, 50, 8], [0, 58, -28, 42, 0], [0.12, 50, -58, 40, 0], [0.38, 32, -14, 74, 18]],
    brasO: [[-0.33, 36, 8, 66, 14], [-0.13, 88, 12, 32, 0], [0, 90, 26, 24, 0], [0.12, 70, 48, 38, 10], [0.26, 48, 40, 58, 16], [0.38, 32, 12, 74, 20]],
    appuis: { S: [], O: [{ de: -0.17, a: 0.23, x: -0.08, z: 0.03, lacet: -14 }] }, quitte: { S: -0.24, O: -0.3 }, talon: [[0, 4], [0.1, 24], [0.23, 50]],
  },
  // plus haut encore : il s'envole, la jambe O monte, l'autre claque, il retombe sur la hanche et la main
  ciseau: {
    Tn: 0.46, An: 0.21, Rn: 0.34,
    hanches: [[-0.46, 4, 8, 0], [-0.28, 14, 0, -8], [-0.18, 20, -12, -20], [-0.08, 18, -22, -38], [0, 0, -28, -48], [0.1, -26, -32, -46], [0.22, -36, -40, -40], [0.36, -30, -46, -35], [0.6, ...COUCHE.hanches]],
    thorax: [[-0.46, 0, 14, 0], [-0.28, -4, 8, -10], [-0.16, -10, -8, -30], [0, 8, -20, -62], [0.12, -8, -25, -52], [0.34, -12, -30, -24], [0.6, ...COUCHE.thorax]],
    S: [[-0.46, 4, 2, 40, 0, 10], [-0.21, -14, 4, 8, 0, 46], [-0.12, -20, 30, 102, 0, 36], [-0.05, 4, 46, 90, 0, 40], [0, 40, 44, 44, 0, 42], [0.045, 62, 26, 14, 0, 46], [0.14, 84, -10, 24, 0, 40], [0.26, 62, -12, 34, 0, 20]],
    O: [[-0.46, 0, 2, 34, 0, 10], [-0.3, 24, 2, 84, 0, 24], [-0.15, 88, 4, 72, 0, 22], [-0.06, 82, 4, 40, 0, 26], [0, 50, 2, 24, 0, 30], [0.1, 12, 6, 26, 0, 30], [0.24, 10, 14, 64, 20, 24]],
    brasS: [[-0.46, 30, -24, 70, 14], [-0.28, 44, 46, 60, 10], [-0.1, 70, 20, 40, 0], [0.05, 62, -40, 36, 0], [0.26, 54, 4, 50, 10], [0.6, ...COUCHE.brasS]],
    brasO: [[-0.46, 34, 8, 66, 14], [-0.28, 62, 40, 44, 4], [-0.1, 86, 4, 22, 0], [0.05, 82, -22, 18, 0], [0.3, 52, -34, 22, 0], [0.6, ...COUCHE.brasO]],
    appuis: { S: [{ de: -0.38, a: -0.21, ref: -0.21, x: 0.02, z: 0.04, lacet: 6 }], O: [] }, quitte: { S: -0.21, O: -0.4 }, couche: true,
    mains: [{ r: 'O', de: 0.28, a: 9, x: -0.46, z: -0.31 }],
  },
  // dos au but : il se renverse, la jambe O monte la première, l'autre passe par-dessus la tête ; il retombe sur le dos, les mains dessous
  retourne: {
    Tn: 0.52, An: 0.25, Rn: 0.4,
    hanches: [[-0.52, 0, 8, 0], [-0.36, 4, -8, -2], [-0.25, 6, -26, -4], [-0.13, 6, -62, -8], [0, 0, -96, -10], [0.1, -8, -116, -10], [0.24, -10, -112, -10], [0.38, -14, -96, -14], [0.54, -20, -72, -22], [0.78, ...COUCHE.hanches]],
    thorax: [[-0.52, 0, 14, 0], [-0.36, 0, -6, 0], [-0.24, 2, -26, -2], [-0.12, 2, -56, -4], [0, 0, -84, -6], [0.1, -4, -90, -6], [0.24, -6, -82, -8], [0.4, -8, -58, -12], [0.56, -9, -38, -16], [0.78, ...COUCHE.thorax]],
    S: [[-0.52, 6, 2, 44, 0, 10], [-0.25, -12, 0, 6, 0, 46], [-0.14, -16, 6, 92, 0, 36], [-0.06, 20, 6, 92, 0, 40], [0, 62, 2, 46, 0, 42], [0.045, 84, 0, 14, 0, 46], [0.14, 104, -4, 14, 0, 38], [0.3, 82, 0, 38, 0, 14], [0.5, 62, 4, 56, 0, 0]],
    O: [[-0.52, 0, 2, 30, 0, 10], [-0.36, 30, 4, 80, 0, 24], [-0.19, 92, 12, 62, 0, 22], [-0.1, 78, 18, 40, 0, 26], [-0.04, 52, 18, 34, 0, 28], [0.02, 30, 14, 32, 0, 30], [0.12, 14, 8, 40, 0, 30], [0.36, 32, 8, 84, 6, 10]],
    brasS: [[-0.52, 30, -30, 60, 10], [-0.34, 44, 66, 50, 6], [-0.12, 82, 30, 28, 0], [0.06, 84, -14, 18, 0], [0.28, 62, -44, 14, 0], [0.5, 52, -30, 24, 0], [0.78, ...COUCHE.brasS]],
    brasO: [[-0.52, 30, -30, 60, 10], [-0.34, 44, 66, 50, 6], [-0.12, 82, 30, 28, 0], [0.06, 84, -14, 18, 0], [0.28, 62, -44, 14, 0], [0.5, 52, -34, 22, 0], [0.78, ...COUCHE.brasO]],
    appuis: { S: [{ de: -0.42, a: -0.25, ref: -0.25, x: 0.03, z: 0.06, lacet: 0 }], O: [] }, quitte: { S: -0.25, O: -0.46 }, couche: true,
    mains: [{ r: 'S', de: 0.32, a: 0.6, x: 0.42, z: -0.3 }, { r: 'O', de: 0.32, a: 9, x: -0.46, z: -0.31 }],
  },
  // à hauteur de tête : le buste s'arme en arrière et se détord, les bras tirent, le front claque
  tete: {
    Tn: 0.29, An: 0.08, Rn: 0,
    hanches: [[-0.29, 0, 8, 0], [-0.12, 14, -8, 4], [0, -4, 12, -3], [0.11, -18, 20, -5], [0.3, -2, 10, 0]],
    thorax: [[-0.29, 0, 11, 0], [-0.12, 26, -20, 7], [-0.05, 14, -8, 3], [0, -6, 15, -4], [0.09, -26, 33, -9], [0.3, -4, 13, 0]],
    S: [[0.04, -16, 2, 18, 0, 44], [0.13, -6, 2, 60, 0, 30], [0.3, 27, 0, 46, 0, -4]],
    O: [[0.2, -12, 2, 24, 0, 40], [0.3, 0, 2, 62, 0, 26]],
    brasS: [[-0.29, 30, -10, 76, 18], [-0.12, 54, 32, 72, 16], [0, 50, -30, 96, 8], [0.1, 42, -46, 92, 6], [0.3, 30, -12, 78, 18]],
    brasO: [[-0.29, 30, 10, 76, 18], [-0.12, 58, 36, 70, 16], [0, 54, -24, 96, 8], [0.1, 46, -42, 92, 6], [0.3, 30, 12, 78, 20]],
    appuis: { S: [{ de: -0.2, a: 0.04, x: 0.12, z: -0.24, lacet: 16 }], O: [{ de: -0.14, a: 0.2, x: -0.1, z: 0.2, lacet: -4 }] }, quitte: { S: -0.29, O: -0.24 }, talon: [[-0.1, 0], [0.02, 22], [0.2, 46]],
  },
  // plus haut : l'appel sur un pied, l'autre genou monte, il se suspend, le dos cambré, et claque
  teteSautee: {
    Tn: 0.46, An: 0.24, Rn: 0.24,
    hanches: [[-0.46, 0, 14, 0], [-0.24, 6, 6, 2], [-0.1, 14, -4, 4], [0, -4, 8, -3], [0.09, -14, 16, -4], [0.24, -4, 8, 0], [0.4, 0, 14, 0]],
    thorax: [[-0.46, 0, 18, 0], [-0.24, 10, -4, 2], [-0.1, 26, -32, 7], [-0.04, 16, -18, 4], [0, -6, 14, -4], [0.08, -26, 42, -9], [0.24, -8, 24, 0], [0.4, 0, 20, 0]],
    S: [[-0.46, -10, 2, 40, 0, 20], [-0.3, 30, 2, 88, 0, 24], [-0.2, 62, 2, 94, 0, 24], [-0.08, 6, 6, 78, 0, 36], [0, 18, 6, 50, 0, 34], [0.08, 34, 6, 34, 0, 20], [0.24, 16, 5, 22, 0, 16]],
    O: [[-0.46, 6, 2, 34, 0, 10], [-0.24, -14, 0, 6, 0, 48], [-0.1, -22, 5, 72, 0, 40], [0, 4, 5, 46, 0, 36], [0.08, 24, 5, 30, 0, 20], [0.24, 10, 5, 20, 0, 16]],
    brasS: [[-0.46, 26, -46, 50, 10], [-0.26, 44, 58, 66, 12], [-0.1, 72, 40, 78, 10], [0, 62, -20, 98, 4], [0.09, 50, -44, 92, 4], [0.24, 52, 0, 60, 10], [0.4, 32, 0, 74, 18]],
    brasO: [[-0.46, 26, -40, 50, 10], [-0.26, 44, 70, 66, 12], [-0.1, 72, 44, 78, 10], [0, 62, -16, 98, 4], [0.09, 50, -42, 92, 4], [0.24, 52, 4, 60, 10], [0.4, 32, 4, 74, 18]],
    appuis: { S: [{ de: 0.24, a: 9, ref: 0.24, x: 0.12, z: 0.1, lacet: 8 }], O: [{ de: -0.36, a: -0.24, ref: -0.24, x: -0.02, z: 0.05, lacet: 0 }, { de: 0.255, a: 9, ref: 0.24, x: -0.12, z: -0.06, lacet: -8 }] }, quitte: { S: -0.42, O: -0.24 },
  },
  // basse, devant lui : il se jette, le corps à l'horizontale, les bras ouverts ; les mains, puis la poitrine
  tetePlongeante: {
    Tn: 0.36, An: 0.17, Rn: 0.2,
    hanches: [[-0.36, 0, 16, 0], [-0.17, 2, 46, 0], [-0.08, 4, 66, 0], [0, 0, 80, 0], [0.12, 0, 88, 0], [0.24, 0, 90, 0]],
    thorax: [[-0.36, 0, 24, 0], [-0.17, 4, 42, 2], [-0.08, 6, 54, 3], [0, 0, 66, -2], [0.1, -4, 74, -3], [0.24, 0, 78, 0], [0.4, 0, 84, 0]],
    S: [[-0.36, -4, 2, 44, 0, 16], [-0.17, -20, 2, 16, 0, 48], [0, -6, 4, 34, 0, 50], [0.12, -8, 5, 44, 0, 50], [0.3, 0, 6, 26, 0, 50], [0.5, 2, 6, 6, 0, 54]],
    O: [[-0.36, 14, 2, 56, 0, 10], [-0.17, -12, 2, 10, 0, 48], [0, -12, 4, 22, 0, 50], [0.12, -12, 5, 30, 0, 50], [0.3, 0, 6, 18, 0, 50], [0.5, 2, 6, 6, 0, 54]],
    brasS: [[-0.36, 28, -34, 50, 10], [-0.17, 48, 44, 50, 10], [0, 66, 84, 50, 10], [0.16, 44, 118, 60, 10], [0.4, 48, 112, 84, 10]],
    brasO: [[-0.36, 28, -28, 50, 10], [-0.17, 48, 50, 50, 10], [0, 66, 88, 50, 10], [0.16, 44, 120, 60, 10], [0.4, 48, 114, 84, 10]],
    appuis: { S: [], O: [{ de: -0.3, a: -0.17, ref: -0.17, x: -0.05, z: -0.1, lacet: 0 }] }, quitte: { S: -0.24, O: -0.17 },
    mains: [{ r: 'S', de: 0.135, a: 9, x: 0.3, z: 0.52 }, { r: 'O', de: 0.15, a: 9, x: -0.3, z: 0.52 }],
  },
};

/**
 * pose : creerPose(perso). commencer(gl, pieds) : pieds, les deux chevilles affichées à l'image d'avant ({ x, z, y, lacet, tangage, sol },
 * repère du jeu). maj(gl) : gl = { D (g.donnees), t, pos (le corps affiché : x, z, cap), b (la balle affichée), v (sa vitesse), rayon, dy }
 */
export function creerCorpsReprise(pose) {
  if (!pose) return null;
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const J = pose.jambes, k = (J[0].l1 + J[0].l2) / JAMBE, P = poseNeuve();
  P.hanches = V(); P.qTete = Q();
  const Yv = V().set(0, 1, 0), UN = Q();
  const jambes = { S: null, O: null };
  for (const r of ROLES) jambes[r] = { i: 0, sg: 1, fen: [], dec: [0, 0, 0, 0, 0], qr: Q(), A: V(), pole: V(), q: Q(), part: null, reste: 0, t0: 0, e: V(), eq: Q() };
  const Mb = creerMembres(pose), { f, g, y, a, b, n, u, p, s, kt, axes, os, piedLibre } = Mb; // (une jambe, de ses angles à ses os, repère du corps)
  const H = V(), C = V(), N = V(), d = V(), w = V(), d2 = V(), M = V(), Aw = V(), manque = V(), tete = V();
  const RB = Q(), RT = Q(), q0 = Q(), q1 = Q(), q2 = Q(), e2 = { x: 0, z: 0, cap: 0 }, AN = [0, 0, 0, 0, 0], sp = { x: 0, z: 0 };
  const L0 = Q(), vise = { ok: false, t: 0, m: V(), q: Q(), a: [0, 0, 0, 0, 0] }, ecart = { t: 9, m: V(), q: Q(), a: [0, 0, 0, 0, 0] }; // (la tête au contact ; ce qu'il visait à l'image d'avant ; l'écart qui s'efface)
  let D = null, F = null, t = 0, pos = null, c = 1, fige = false, coup = false;
  const vB = V(); // (sa vitesse tant qu'elle arrive : après le contact, ce serait celle où elle part)

  // ── l'horloge de la fiche ──
  const appel = () => (F.Rn || D.saut ? D.saut : F.An); // (debout : rien ne quitte l'herbe, les derniers instants gardent leur vitesse)
  /** L'instant t du geste (s), compté comme dans la fiche. */
  function horloge(t) {
    const x = t - D.T, A = appel();
    if (x > 0) { if (!F.Rn) return x; const r = Math.max(0.05, D.retombe); return x < r ? (x * F.Rn) / r : F.Rn + x - r; }
    const m = F.An / A; if (-x <= A) return x * m;
    const e = Math.max(0.02, D.T - A), z = Math.min(1, (-x - A) / e); return -F.An - z * m * e - z * z * (F.Tn - F.An - m * e);
  }
  /** Et l'inverse : quand, dans le geste, tombe l'instant x de la fiche. */
  function quand(x) {
    if (x > 0) { if (!F.Rn) return D.T + x; const r = Math.max(0.05, D.retombe); return D.T + (x < F.Rn ? (x * r) / F.Rn : r + x - F.Rn); }
    if (x < -F.Tn) return -9;
    let lo = 0, hi = D.T; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (horloge(m) < x) lo = m; else hi = m; } return (lo + hi) / 2;
  }

  // ── du monde au corps ──
  const versCorps = (x, z, out) => { const sn = Math.sin(pos.cap), cs = Math.cos(pos.cap), dx = x - pos.x, dz = z - pos.z; out.x = dx * cs - dz * sn; out.z = dx * sn + dz * cs; return out; };
  /** L'endroit (x vers S, z devant, au cap du contact) vu du corps à l'instant du geste ti : dans le monde. */
  function endroit(ti, x, z, out) {
    auPlan(D.plan, clamp(ti, 0, D.plan.n / 120), e2); const X = c * (e2.x + k * x), Z = e2.z + k * z, sn = Math.sin(D.h0), cs = Math.cos(D.h0);
    out.x = D.x0 + X * cs + Z * sn; out.z = D.z0 - X * sn + Z * cs; return out;
  }

  /**
   * Le contact de la jambe S : où sera la hanche, où sera la balle, vers où elle part ; donc la cheville, le genou, les angles, et ce
   * qu'ils ajoutent à la fiche (L.dec ; L.qr pour le pied). Trop loin, tout le corps va la chercher (manque).
   */
  function viserPied(gl) {
    const L = jambes.S, l1 = J[L.i].l1, l2 = J[L.i].l2, h = D.F.bassin, R = gl.rayon, h0 = tour(D.hb - D.h0), pousse = D.spec?.type && !/frappe|finesse|exterieur/i.test(D.spec.type);
    pose.orienter(c * courbe(F.hanches, 0, 1) * DEG, courbe(F.hanches, 0, 2) * DEG, c * courbe(F.hanches, 0, 3) * DEG, RB); axes(L, RB);
    pose.versHanche(L.i, RB, H).add(w.set(c * k * courbe(h, D.T, 2), k * courbe(h, D.T, 1), k * courbe(h, D.T, 3)));
    C.set(c * D.ici[0], D.ici[1] + gl.dy, D.ici[2]);
    const el = pousse ? 0.2 : 0.06; N.set(Math.sin(h0) * Math.cos(el), Math.sin(el), Math.cos(h0) * Math.cos(el));
    const cote = pousse && D.nom === 'volee', le = cote ? 0.062 : 0.115;
    // (le genou passe devant la balle, du côté où il l'envoie)
    d.copy(N).addScaledVector(Yv, D.nom === 'retourne' ? 0 : 0.3); if (cote) d.addScaledVector(g, 0.7);
    s.copy(C).sub(H).normalize(); manque.set(0, 0, 0);
    for (let q = 0; q < 4; q++) {
      if (cote) { a.copy(g).addScaledVector(Yv, 0.35); a.addScaledVector(N, -a.dot(N)).normalize(); n.crossVectors(a, w.copy(N).multiplyScalar(L.i ? 1 : -1)); }
      else { b.copy(s).addScaledVector(N, -s.dot(N)).normalize(); a.copy(b).multiplyScalar(Math.cos(LACETS)).addScaledVector(N, Math.sin(LACETS)); n.copy(N).multiplyScalar(Math.cos(LACETS)).addScaledVector(b, -Math.sin(LACETS)); }
      // (la vraie chaussure s'arrête contre le ballon : rendu/pied.js)
      b.crossVectors(n, a).multiplyScalar(L.i ? -1 : 1); const loin = toucheEn(le, AXE, 0, N.dot(a), N.dot(n), N.dot(b), R);
      Aw.copy(C).addScaledVector(N, -loin).addScaledVector(a, -le).addScaledVector(n, -AXE);
      w.copy(Aw).sub(H).sub(manque); const lw = w.length(), max = (l1 + l2) * 0.97;
      if (lw > max) manque.addScaledVector(w, (lw - max) / lw);
      w.copy(Aw).sub(H).sub(manque); const Dd = clamp(w.length(), Math.abs(l1 - l2) + 0.04, (l1 + l2) * 0.99); w.normalize();
      p.copy(d).addScaledVector(w, -d.dot(w)).normalize();
      const ca = clamp((l1 * l1 + Dd * Dd - l2 * l2) / (2 * l1 * Dd), -1, 1), sa = Math.sqrt(1 - ca * ca);
      u.copy(w).multiplyScalar(ca).addScaledVector(p, sa); s.copy(w).multiplyScalar(Dd).addScaledVector(u, -l1).normalize();
      AN[2] = Math.acos(clamp((Dd * Dd - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1));
    }
    if (manque.length() > 0.2) manque.multiplyScalar(0.2 / manque.length());
    // (l'avant du genou, dans le plan de la jambe)
    p.addScaledVector(u, -p.dot(u)).normalize();
    AN[0] = Math.atan2(u.dot(f), -u.dot(y)); AN[1] = Math.asin(clamp(u.dot(g), -1, 1));
    pose.piedVers(L.i, a, n, q2); d2.copy(a);
    { const cf = Math.cos(AN[0]), sf = Math.sin(AN[0]), ce = Math.cos(AN[1]), se = Math.sin(AN[1]); a.copy(f).multiplyScalar(sf).addScaledVector(y, -cf); n.copy(f).multiplyScalar(cf).addScaledVector(y, sf); b.copy(g).multiplyScalar(ce).addScaledVector(a, -se); }
    AN[3] = Math.atan2(p.dot(b), p.dot(n));
    os(AN); AN[4] = Math.atan2(d2.dot(s), d2.dot(kt));
    piedLibre(L, AN[4], q1); L.qr.copy(q1).invert().multiply(q2); if (L.qr.w < 0) L.qr.set(-L.qr.x, -L.qr.y, -L.qr.z, -L.qr.w);
    for (let q = 0; q < 5; q++) L.dec[q] = (q === 0 || q === 3 ? tour(AN[q] - courbe(F.S, 0, q + 1) * DEG) : AN[q] - courbe(F.S, 0, q + 1) * DEG);
  }

  /** Le contact du front : comment la tête doit être tournée (q2), et de combien décaler tout le corps pour l'y mener (manque). */
  function viserTete(gl) {
    const h = D.F.bassin, h0 = tour(D.hb - D.h0), reste = Math.max(0, D.T - t);
    // (d'où elle vient, vue de lui ; où elle part)
    const sn = Math.sin(D.h0), cs = Math.cos(D.h0), vx = vB.x * cs - vB.z * sn, vz = vB.x * sn + vB.z * cs, vy = vB.y - 9.81 * reste, vo = 12;
    N.set(Math.sin(h0) * vo, -0.6, Math.cos(h0) * vo).sub(w.set(vx, vy, vz)).normalize();
    // (le front regarde plus haut que la tête)
    const lac = Math.atan2(N.x, N.z), tan = FRONT.pente - Math.asin(clamp(N.y, -1, 1));
    P.hanches.set(c * k * courbe(h, D.T, 2), k * courbe(h, D.T, 1), k * courbe(h, D.T, 3)); lireCorps(0);
    // (26/12) une balle qui lui vient de côté ou de derrière : la nuque s'arrête à sa butée (yeux.js), et c'est la tempe, ou l'arrière du
    // crâne, qui la dévie. Le front la cherchait jusque dans son dos, à 167° du buste, et la tête revenait par derrière.
    const l0 = tour(lac - P.tl), l1 = Math.sign(l0) * nuque(Math.abs(l0)), r = CRANE.face + (CRANE.cote - CRANE.face) * lisse(Math.abs(l0 - l1) / (40 * DEG));
    pose.orienter(P.tl + l1, tan, 0, q2); P.qTete.copy(q2);
    pose.poser(P); pose.lieu('head', tete).add(w.set(0, FRONT.y - CRANE.face * Math.sin(FRONT.pente), FRONT.z - CRANE.face * Math.cos(FRONT.pente)).applyQuaternion(q2)).addScaledVector(N, r);
    manque.set(c * D.ici[0], D.ici[1] + gl.dy, D.ici[2]).addScaledVector(N, -gl.rayon * 0.97).sub(tete);
    if (manque.length() > 0.24) manque.multiplyScalar(0.24 / manque.length());
  }

  /**
   * (26/12) La balle déviée par un autre, juste avant lui : ce qu'il vise saute (de 78 cm, en une image), et tout son corps faisait un
   * bond de 12 à 25 cm. L'écart entre les deux visées est gardé, puis s'efface en un cinquième de seconde, contact passé ou pas.
   * neuf : ce qu'il vise vient d'être recalculé (dans manque, L0 ou les angles de la jambe) ; sinon, c'est la dernière visée.
   */
  function adoucir(pied, neuf) {
    const L = jambes.S, Z = pied ? L.qr : L0, dt = t - vise.t, suite = vise.ok && dt > 0, reste = suite ? 1 - lisse((ecart.t += dt) / DEVIE.rend) : 0;
    let k0 = reste;
    if (neuf) {
      let vite = suite ? Math.max(d.copy(manque).sub(vise.m).length() / DEVIE.place, Z.angleTo(vise.q) / DEVIE.angle) : 0;
      if (suite && pied) for (let q = 0; q < 5; q++) vite = Math.max(vite, Math.abs(tour(L.dec[q] - vise.a[q])) / DEVIE.angle);
      if (vite > dt) {
        ecart.t = 0; k0 = 1; ecart.m.multiplyScalar(reste).add(vise.m).sub(manque);
        ecart.q.copy(q1.copy(UN).slerp(ecart.q, reste)).multiply(vise.q).multiply(q1.copy(Z).invert()); if (ecart.q.w < 0) ecart.q.set(-ecart.q.x, -ecart.q.y, -ecart.q.z, -ecart.q.w);
        for (let q = 0; q < 5; q++) ecart.a[q] = pied ? tour(ecart.a[q] * reste + vise.a[q] - L.dec[q]) : 0;
      }
      vise.ok = true; vise.m.copy(manque); vise.q.copy(Z); for (let q = 0; q < 5; q++) vise.a[q] = L.dec[q];
    } else { manque.copy(vise.m); Z.copy(vise.q); if (pied) for (let q = 0; q < 5; q++) L.dec[q] = vise.a[q]; }
    vise.t = t; if (k0 <= 0) return;
    manque.addScaledVector(ecart.m, k0); Z.premultiply(q1.copy(UN).slerp(ecart.q, k0)); if (pied) for (let q = 0; q < 5; q++) L.dec[q] += ecart.a[q] * k0;
  }

  /**
   * La hauteur du bassin (h : celle du geste, sim/reprises.js). (26/12) Celui qui se jette sans avoir le temps de s'accroupir avant de
   * sauter : son bassin tombait de 12 cm en une image ; il bascule, et descend d'une traite jusqu'à la balle, comme un corps qui tombe.
   */
  function hauteur(h) {
    const y = courbe(h, t, 1), T = D.T, w = D.nom === 'tetePlongeante' && t < T ? lisse((T - D.saut - BASCULE[0]) / (BASCULE[1] - BASCULE[0])) : 1; if (w >= 1) return y;
    const y1 = courbe(h, T, 1), v1 = (courbe(h, T + 0.02, 1) - y1) / 0.02, z = t / T, z2 = z * z, z3 = z2 * z;
    return w * y + (1 - w) * (h[0][1] * (2 * z3 - 3 * z2 + 1) + y1 * (3 * z2 - 2 * z3) + T * v1 * (z3 - z2));
  }

  /** Le bassin, le dos et les bras à l'instant x de la fiche. */
  function lireCorps(x) {
    P.bl = c * courbe(F.hanches, x, 1) * DEG; P.bt = courbe(F.hanches, x, 2) * DEG; P.br = c * courbe(F.hanches, x, 3) * DEG;
    P.tl = c * courbe(F.thorax, x, 1) * DEG; P.tt = courbe(F.thorax, x, 2) * DEG; P.tr = c * courbe(F.thorax, x, 3) * DEG;
    for (const r of ROLES) {
      const B = P.bras[(r === 'S') === (c > 0) ? 0 : 1], K = r === 'S' ? F.brasS : F.brasO;
      B.ouvert = courbe(K, x, 1) * DEG; B.devant = courbe(K, x, 2) * DEG; B.coude = courbe(K, x, 3) * DEG; B.dedans = courbe(K, x, 4) * DEG;
    }
  }

  /** La tête : elle suit la balle des yeux, d'où que soit le corps (65° du buste au plus) ; wT : la part du contact du front. */
  function regarder(gl, wT) {
    pose.orienter(P.tl, P.tt, P.tr, RT);
    tete.set(0, 0.6 * k, 0.05).applyQuaternion(RT).add(P.hanches); versCorps(gl.b.x, gl.b.z, sp);
    w.set(sp.x, gl.b.y, sp.z).sub(tete); const l = w.length(); w.multiplyScalar(1 / Math.max(0.01, l));
    pose.orienter(Math.atan2(w.x, w.z), clamp(-Math.asin(clamp(w.y, -1, 1)) + 6 * DEG, -110 * DEG, 50 * DEG), 0.35 * P.tr, q0);
    q1.copy(RT).invert().multiply(q0); if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
    const an = 2 * Math.acos(clamp(q1.w, -1, 1)), max = 62 * DEG; if (an > max) q1.slerpQuaternions(UN, q0.copy(q1), max / an);
    P.qTete.copy(RT).multiply(q1);
    if (wT > 0) P.qTete.slerp(L0, wT);
  }

  /** Un pied posé en (x, z) du monde, au lacet dit : sa cheville, vue du corps, le talon levé de ce qu'il faut pour que la jambe suive. */
  function planter(L, W, talon, out, qOut) {
    versCorps(W.x, W.z, sp);
    // (23/12 : il retombe sur l'avant du pied, le talon se pose ensuite ; la pointe pendait, et le pied claquait à plat en une image)
    const vol = W.vol ? 1 - lisse((t - W.t0) / POSE) : 0;
    // (26/12 : au-delà de 45°, il pivote sur l'avant du pied avec le corps ; il restait en arrière, tordu sous le genou)
    const tw = tour(pos.cap - W.cap), suit = Math.max(fige ? 0.75 * Math.abs(tw) : 0, Math.abs(tw) - 45 * DEG) * Math.sign(tw);
    return Mb.planter(L, sp.x, sp.z, W.lacet + suit - pos.cap, Math.max(talon, vol * AVANT), H, out, qOut, vol > 0 ? AVANT + (1 - vol) * 30 * DEG : undefined);
  }

  /** La jambe r à cet instant (la hanche en H, le bassin orienté RB) : L.A, L.pole, L.q. */
  function jambeA(L, r, x, bosse) {
    axes(L, RB);
    const K = F[r], j = J[L.i];
    for (let q = 0; q < 5; q++) AN[q] = courbe(K, x, q + 1) * DEG + (r === 'S' && coup ? L.dec[q] * bosse : 0);
    AN[2] = clamp(AN[2], 0.02, 2.5); os(AN);
    L.A.copy(H).addScaledVector(u, j.l1).addScaledVector(s, j.l2); L.pole.copy(p);
    piedLibre(L, AN[4], L.q); if (r === 'S' && coup && bosse > 0) L.q.multiply(q1.copy(UN).slerp(L.qr, bosse));
    // (il était en l'air : il part d'où il est, et rejoint la fiche)
    if (L.part) {
      versCorps(L.part.x, L.part.z, sp); L.e.set(sp.x, L.part.y, sp.z).sub(L.A);
      pose.qPied(L.i, L.part.lacet - pos.cap, L.part.tangage, 0, L.eq).multiply(q1.copy(L.q).invert()); if (L.eq.w < 0) L.eq.set(-L.eq.x, -L.eq.y, -L.eq.z, -L.eq.w);
      L.part = null; L.reste = 1;
    }
    if (L.reste > 0) { L.reste = 1 - lisse((t - L.t0) / 0.2); L.A.addScaledVector(L.e, L.reste); L.q.premultiply(q1.copy(UN).slerp(L.eq, L.reste)); }
    // les appuis
    let i1 = -1, i2 = -1; for (let q = 0; q < L.fen.length; q++) { if (L.fen[q].t0 <= t) i1 = q; else { i2 = q; break; } }
    const A = i1 >= 0 ? L.fen[i1] : null, B = i2 >= 0 ? L.fen[i2] : null;
    if (A && t <= A.t1) { if (!A.fixe) { fixer(A); } }
    if (B && !B.fixe) situer(B);
    if (A && B && B.pas && t > A.t1) {
      // un pas, d'un appui à l'autre : le pied passe au ras de l'herbe
      const z = clamp((t - A.t1) / Math.max(0.02, B.t0 - A.t1), 0, 1), e = lisse(z), haut = Math.min(0.12, 0.05 + 0.12 * Math.hypot(B.x - A.x, B.z - A.z));
      planter(L, A, A.t1 > 0 ? talonA(A, x, A.t1) : A.talon0, Aw, q0); L.A.copy(Aw); L.q.copy(q0); // (là où son talon en était)
      planter(L, B, 0, Aw, q0); L.A.lerp(Aw, e); L.A.y += haut * Math.sin(Math.PI * z) + (A.y ?? 0) * (1 - e); L.q.slerp(q0, e);
      L.q.multiply(q1.setFromAxisAngle(w.set(Math.cos(j.eps), 0, -Math.sin(j.eps)), 30 * DEG * Math.sin(Math.PI * Math.min(1, z * 1.25)) * (1 - z)));
      poleAppui(L, 1); return;
    }
    const wa = A ? (t <= A.t1 ? 1 : 1 - lisse((t - A.t1) / 0.1)) : 0, wb = B ? 1 - lisse((B.t0 - t) / 0.12) : 0;
    if (wa > 0) { planter(L, A, talonDe(A, x), Aw, q0); L.A.lerp(Aw, wa); L.q.slerp(q0, wa); poleAppui(L, wa); }
    if (wb > 0) { planter(L, B, 0, Aw, q0); L.A.lerp(Aw, wb); L.q.slerp(q0, wb); poleAppui(L, wb); }
  }
  /** Le talon d'un appui : il se lève quand il va partir, et selon la fiche après le contact. */
  const talonA = (A, x, t) => Math.max(A.a < 5 ? 34 * DEG * lisse(1 - (A.t1 - t) / 0.09) : 0, A.contact && F.talon && D.vT > 0.6 ? courbe(F.talon, x, 1) * DEG : 0, (A.talon0 ?? 0) * (1 - lisse(t / 0.08)));
  const talonDe = (A, x) => talonA(A, x, t);
  /** (un pied posé : le genou regarde un peu où regarde le pied) */
  function poleAppui(L, w0) { a.set(Math.sin(J[L.i].eps), 0, Math.cos(J[L.i].eps)).applyQuaternion(q0); a.y = 0; if (a.lengthSq() > 0.05) L.pole.addScaledVector(a.normalize(), 0.7 * w0).normalize(); }
  function situer(W) { endroit(W.ref, W.x0, W.z0, sp); W.x = sp.x; W.z = sp.z; W.lacet = D.h0 + c * W.lac * DEG; W.cap = D.h0; }
  function fixer(W) { situer(W); W.fixe = true; }

  function commencer(gl, pieds) {
    D = gl.D; F = FEUILLES[D.nom]; c = D.c; pos = gl.pos; t = gl.t; fige = false; coup = false; manque.set(0, 0, 0); vise.ok = false; ecart.t = 9;
    for (const r of ROLES) {
      const L = jambes[r], i = (r === 'S') === (c > 0) ? 0 : 1, q = pieds[i], W = F.appuis[r] ?? [];
      L.i = i; L.sg = i ? -1 : 1; L.fen.length = 0; L.dec.fill(0); L.qr.identity(); L.part = null; L.reste = 0; L.t0 = t;
      const neuf = (w0) => ({ t0: quand(w0.de), t1: w0.a > 5 ? 99 : quand(w0.a), a: w0.a, ref: quand(w0.ref ?? 0), x0: w0.x, z0: w0.z, lac: w0.lacet ?? 0, fixe: false, x: 0, z: 0, lacet: 0, cap: 0, pas: false, contact: w0.de < 0 && w0.a > 0, vol: !!F.Rn && w0.de >= F.Rn });
      // (en l'air : de combien sa cheville est plus haut que le même pied posé, le talon levé)
      const e0 = clamp(q.tangage, 0, 62 * DEG), haut = q.sol ? 0 : Math.max(0, q.y + pose.pivot(i, 0, Math.max(1e-6, e0), 0, w).y);
      const ici = { t0: -9, t1: 0, a: 0, fixe: true, x: q.x, z: q.z, lacet: q.lacet, cap: pos.cap, talon0: e0, y: haut, pas: false, contact: false };
      let k0 = 0;
      if (W.length && W[0].de < 0) {
        // son appui d'élan : le pied y est déjà, à peu près ; ou il a un pas à faire
        const B = neuf(W[0]); situer(B); const loin = Math.hypot(B.x - q.x, B.z - q.z);
        if (q.sol && (loin < 0.17 || B.t0 < 0.1)) { ici.t1 = B.t1; ici.a = B.a; ici.contact = B.contact; L.fen.push(ici); k0 = 1; }
        else { ici.t1 = q.sol ? Math.min(Math.max(0.02, quand(F.quitte[r])), Math.max(0.02, B.t0 - 0.13)) : -1e-3; B.pas = true; B.t0 = Math.max(B.t0, ici.t1 + 0.1); L.fen.push(ici, B); k0 = 1; }
      } else if (q.sol) { ici.t1 = Math.max(0.03, quand(F.quitte[r])); L.fen.push(ici); } else L.part = q;
      for (let m = k0; m < W.length; m++) L.fen.push(neuf(W[m]));
    }
    // (debout et presque arrêté : il reste sur son appui, l'autre pied revient à côté)
    const lent = !F.Rn && D.vT < 1;
    if (lent) for (const r of ROLES) { const L = jambes[r], der = L.fen[L.fen.length - 1]; if (der && der.contact) { der.t1 = 99; der.a = 9; } else L.fen.push({ t0: D.duree - 0.05, t1: 99, a: 9, ref: D.duree, x0: r === 'S' ? 0.13 : -0.13, z0: r === 'S' ? 0.08 : -0.04, lac: r === 'S' ? 8 : -8, fixe: false, x: 0, z: 0, lacet: 0, cap: 0, pas: false, contact: false }); }
  }

  function maj(gl) {
    D = gl.D; t = gl.t; pos = gl.pos;
    const x = horloge(t), pied = D.pied !== 'tete', h = D.F.bassin; coup = pied;
    if (!D.part) vB.copy(gl.v);
    if (t <= D.T + 1e-4 && !fige) { if (pied) viserPied(gl); else { viserTete(gl); L0.copy(q2); } adoucir(pied, true); }
    else {
      if (!fige) { fige = true; for (const r of ROLES) for (const W of jambes[r].fen) if (W.fixe) W.cap = pos.cap; }
      if (vise.ok && ecart.t < DEVIE.rend) adoucir(pied, false);
    }
    const dt = t - D.T, bosse = 1 - lisse(Math.abs(dt) / PRISE), bC = 1 - lisse(Math.abs(dt) / (dt < 0 ? 0.2 : 0.24));
    lireCorps(x);
    P.hanches.set(c * k * courbe(h, t, 2), k * hauteur(h), k * courbe(h, t, 3)).addScaledVector(manque, bC);
    regarder(gl, pied ? 0 : 1 - lisse(Math.abs(dt) / (dt < 0 ? 0.13 : 0.1)));
    pose.poser(P);
    pose.orienter(P.bl, P.bt, P.br, RB);
    // couché : les jambes, puis la main, finissent où le relevé les attend
    const wC = F.couche ? lisse((x - F.Rn + 0.06) / 0.3) : 0;
    for (const r of ROLES) {
      const L = jambes[r]; pose.lieu(L.i ? 'rightupleg' : 'leftupleg', H);
      jambeA(L, r, x, bosse);
      if (wC > 0) {
        const Z = COUCHE[r]; L.A.lerp(Aw.set(c * k * Z.A[0], k * Z.A[1], k * Z.A[2]), wC);
        L.q.slerp(pose.qPied(L.i, c * Z.pied[0] * DEG, Z.pied[1] * DEG, c * Z.pied[2] * DEG, q0), wC); L.pole.lerp(w.set(c * Z.genou[0], Z.genou[1], Z.genou[2]), wC);
      }
      // (jamais sous l'herbe)
      const bas = Math.min(w.copy(J[L.i].avant).applyQuaternion(L.q).y, w.copy(J[L.i].talon).applyQuaternion(L.q).y) + L.A.y; if (bas < 0) L.A.y -= bas;
      pose.jambe(L.i, L.A, L.pole, L.q);
    }
    if (F.mains) for (const m of F.mains) {
      const tm = quand(m.de), poids = lisse((t - tm + 0.1) / 0.1) * (m.a < 5 ? 1 - lisse((x - m.a) / 0.16) : 1), sg = m.r === 'S' ? c : -c;
      if (poids <= 0.001) continue;
      const pl = D.nom === 'tetePlongeante';
      pose.main(sg > 0 ? 0 : 1, M.set(c * k * m.x, PAUME * k, k * m.z), pl ? w.set(sg * 0.8, 0.5, -0.5) : w.set(sg * 0.75, 0.25, -0.6), pl ? -sg * 14 * DEG : sg * 128 * DEG, poids);
    }
  }
  return { P, commencer, maj };
}
