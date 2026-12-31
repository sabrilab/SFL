// Ce que disent les bras, le dos et la tête d'un joueur, par-dessus ses pas (23/12, Bola : « des animations similaires à FC Mobile et à
// FIFA »). Avant, ceux qui n'avaient pas la balle couraient et attendaient, rien d'autre. Ici, une fiche par attitude : le buteur qui court
// les bras ouverts, les bras croisés face à nous, les partenaires qui le prennent par l'épaule, les battus les mains sur la tête.
//
//   · La simulation choisit un but qui se fête (j.humeur : { nom, t0, c, i }, sim/fete.js), rendu/vie.js tout le reste du match (l'appel,
//     le tir raté, le jeu arrêté) ; ici on dessine, rien ne revient au jeu.
//   · Le bassin et les jambes restent ceux de la course, de la marche ou de l'attente (P.tel, rendu/pose.js) ; s'il descend ou se penche,
//     les pieds restent où ils étaient et les genoux plient (retenirJambes) ; rendu/jambes.js les pose ensuite.
//   · Une main qui touche quelque chose y est vraiment : la tête, la hanche, le cœur, l'épaule d'un partenaire (CIBLES).
//   · D'une attitude à l'autre, l'écart se résorbe comme un ressort qui garde son élan (OMEGA) : rien ne saute.
//
// Une fiche, vue du côté c (a : ce bras-là, b : l'autre) ; t depuis le début (s), des degrés et des mètres :
//   tronc   [t, bassin plus bas (m), en arrière (m), penché, thorax lacet, tangage, roulis]   lacet et roulis + : vers a
//   tete    [t, lacet, tangage, roulis, part du regard (1 : là où il regarde ; 0 : ces angles-là)]
//   a, b    [t, ouvert, devant, coude, dedans, tourne]
//   mainA, mainB   { ou (CIBLES), k: [t, poids] }
//   doigts  [t, a, b, index a, index b]   1 : le poing, -1 : ouverte, 0 : détendue ; l'index : 1 tendu, -1 il pince avec le pouce
//   forme   { nom (FORMES, rendu/doigts.js), k: [t, poids], seule }   les deux mains prennent cette forme-là (la moitié d'un cœur, à plat) ; seule : a
//   vers    [t, buste, tête]   s'il montre quelque chose (e.humeur.vers) : la part de l'angle que prennent son buste et sa tête
//   foulee  { a, b (part du balancement de la course gardée par ce bras), dos (part du dos qui reste à la course), saute (degrés, à chaque pas),
//             libre (1 : ses deux bras restent à ses pas), libreB (1 : l'autre bras y reste) }
//   vie     (X, t, c, ph, va) : ce qui ne tient pas dans une fiche (un battement, un tremblement de joie) ; ph : la foulée, va : 0 arrêté, 1 en course
//
// (26/12) Dans la mêlée d'après le but, une main ne va plus chercher un copain de l'autre côté de sa propre tête ni derrière son dos (aPortee) :
// elle glisse sur le flanc de celui qu'il serre (flanc), et ne retombe (BAISSE) que si ce flanc est loin aussi. Celui qui arrive par derrière prend
// les épaules par l'arrière, l'avant-bras vient d'en bas (agrippe) : ses mains, posées à plat au-dessus, montaient devant son propre visage.
import * as THREE from 'three';
import { courbe } from '../sim/figures.js';
import { creerPose, poseNeuve } from './pose.js';

const DEG = Math.PI / 180, TAU = 2 * Math.PI, clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const OMEGA = 12;      // rad/s : une attitude passe à l'autre
const MAIN = 17;       // rad/s : une main va à ce qu'elle touche, ou le quitte
const PRISE = 11;      // rad/s : le buteur ouvre les bras à ses partenaires
const AUTRUI = new Set(['sonDos', 'sonEpaule', 'saTete', 'saMain', 'sonDosFace', 'saPoitrine']); // (les mains qui tiennent un autre : tient)

/**
 * (23/12) Le sifflet aux lèvres, vu de la tête (m ; x : vers l'autre main) : où sont les lèvres, de combien les doigts sont devant elles, vers où
 * vont la main et sa paume, et, du poignet au bout du pouce et de l'index qui pincent (doigts.js) : le long de la main, sous la paume, du côté
 * du pouce. rendu/arbitre.js y met le sifflet.
 */
export const SIFFLET = { levres: [0, 0.026, 0.121], long: 0.036, doigts: [0.72, 0.62, 0.1], paume: [0.15, -0.25, -0.95], pince: [0.1135, 0.0944, 0.039] };

/** (25/12) L'index tendu, dans la main : sa racine comptée du poignet (m : vers les doigts, vers la paume, vers le pouce), de combien il penche vers la paume, et où il touche les lèvres, compté de sa racine. */
const INDEX = { racine: [0.0985, 0.0173, 0.0389], cos: Math.cos(20.5 * DEG), sin: Math.sin(20.5 * DEG), levres: 0.056 };

const NEUTRE = [[0, 16, 2, 22, 8, 0]];
const COURT = [[0, 22, 2, 84, 16, 0]]; // le bras de la course, autour duquel il balance

export const ATTITUDES = {
  // ── le buteur, en courant ──
  cOuverts: {
    tronc: [[0, 0, 0, 0, 0, 8, 0], [0.3, 0, 0, 0, 0, 1, 0]], tete: [[0, 0, 0, 0, 0.6], [0.35, 0, -9, 0, 0.7]],
    a: [[0, 40, 10, 60, 6, 0], [0.24, 88, 2, 24, 0, 12], [0.6, 95, -8, 13, 0, 22]], b: [[0, 40, 10, 60, 6, 0], [0.28, 90, 2, 22, 0, 12], [0.6, 96, -7, 12, 0, 22]],
    doigts: [[0, -1, -1, 0, 0]], foulee: { a: 0.16, b: 0.16, dos: 0.3, saute: 5 },
  },
  cAvion: {
    tronc: [[0, 0, 0, 0, 0, 10, 0], [0.35, 0, 0, 0, 0, 12, 0]], tete: [[0, 0, 0, 0, 0.6], [0.35, 0, -4, 0, 0.7]],
    a: [[0, 40, 10, 50, 0, 0], [0.26, 90, 0, 14, 0, 0]], b: [[0, 40, 10, 50, 0, 0], [0.3, 90, 0, 14, 0, 0]],
    doigts: [[0, -1, -1, 0, 0]], foulee: { a: 0.08, b: 0.08, dos: 0.2, saute: 2 },
    vie(X, t, c) { const r = 17 * lisse(t / 0.5) * Math.sin(1.1 + t * 3.4) * c; X.tr += r; X.hr -= 0.35 * r; X.tl += 0.35 * r; },
  },
  cDoigt: {
    tronc: [[0, 0, 0, 0, 0, 9, 0], [0.3, 0, 0, 0, 3, 5, -3]], tete: [[0, 0, 0, 0, 0.7], [0.3, 0, -8, 3, 0.75]],
    a: [[0, 44, 46, 76, 6, 0], [0.22, 126, 44, 34, 0, 0], [0.42, 152, 22, 9, 0, 0]], b: COURT,
    doigts: [[0, 0.5, 0.35, 0, 0], [0.16, 1, 0.5, 1, 0]], foulee: { a: 0.1, b: 1, dos: 0.55, saute: 5 },
  },
  cPoing: {
    tronc: [[0, 0, 0, 0, 0, 10, 0], [0.3, 0, 0, 0, 4, 8, -2]], tete: [[0, 0, 0, 0, 0.7], [0.3, 0, -4, 0, 0.75]],
    a: [[0, 40, 50, 88, 10, 0], [0.2, 70, 70, 96, 4, 0]], b: COURT,
    doigts: [[0, 1, 1, 0, 0]], foulee: { a: 0, b: 1, dos: 0.6, saute: 0 },
    vie(X, t, c, ph) { const s = Math.cos(TAU * ph + (c > 0 ? Math.PI : 0)); X.da += 20 * s; X.ca += 16 * s; X.oa += 6 * s; }, // (il le secoue à chaque foulée)
  },
  cOreille: {
    tronc: [[0, 0, 0, 0, 0, 9, 0], [0.35, 0, 0, 0, 9, 7, 5]], tete: [[0, 0, 0, 0, 0.6], [0.35, -10, -2, 9, 0.75]],
    a: [[0, 40, 40, 90, 10, 0], [0.3, 74, 52, 138, 0, 0]], b: COURT, mainA: { ou: 'oreille', k: [[0.08, 0], [0.32, 1]] },
    doigts: [[0, 0, 0.4, 0, 0], [0.2, -0.75, 0.4, 0, 0]], foulee: { a: 0.05, b: 0.9, dos: 0.55, saute: 0 },
  },
  cBadge: { // (toujours la main droite : l'écusson est à gauche)
    tronc: [[0, 0, 0, 0, 0, 10, 0], [0.3, 0, 0, 0, 5, 5, 0]], tete: [[0, 0, 0, 0, 0.7], [0.3, 0, -6, 0, 0.8]], droite: true,
    a: [[0, 34, 46, 96, 20, 0], [0.25, 40, 52, 112, 46, 0]], b: COURT, mainA: { ou: 'coeur', k: [[0.05, 0], [0.26, 1]] },
    doigts: [[0, 0, 0.5, 0, 0], [0.2, -0.4, 0.5, 0, 0]], foulee: { a: 0, b: 1, dos: 0.55, saute: 0 },
  },
  // ── le buteur, arrêté face à nous ──
  bras: { // les bras croisés, le menton haut
    tronc: [[0, 0, 0, 0, 0, 6, 0], [0.45, 0.004, 0.01, -3, -4, -5, 2], [1.6, 0.004, 0.01, -3, 3, -7, -2], [2.8, 0.004, 0.01, -3, -2, -6, 1]],
    tete: [[0, 0, 0, 0, 1], [0.45, 5, -10, 5, 0.85], [1.0, 3, 2, 3, 0.9], [1.18, 3, -11, 3, 0.9], [1.36, 3, 1, 3, 0.9], [1.6, -5, -11, -5, 0.85], [2.8, 4, -9, 3, 0.85]],
    a: [[0, 40, 20, 70, 20, 0], [0.4, 27, 23, 97, 74, 0]], b: [[0, 40, 20, 70, 20, 0], [0.46, 26, 26, 95, 72, 0]],
    mainA: { ou: 'croiseDessus', k: [[0.1, 0], [0.44, 1]] }, mainB: { ou: 'croiseDessous', k: [[0.1, 0], [0.42, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.4, -0.2, 0.3, 0, 0]],
  },
  ciel: { // les deux index au ciel, la tête renversée, puis vers nous
    tronc: [[0, 0, 0, 0, 0, 8, 0], [0.3, 0, 0.01, -2, 0, -10, 0], [1.5, 0, 0.01, -2, 0, -12, 0], [1.95, 0, 0, 0, 0, -3, 0], [3, 0, 0, 0, 0, -4, 0]],
    tete: [[0, 0, 4, 0, 1], [0.36, 0, -40, 0, 0.15], [1.45, 0, -42, 2, 0.15], [1.95, 0, -4, 0, 1]],
    a: [[0, 34, 40, 96, 8, 0], [0.24, 118, 44, 50, 0, 0], [0.44, 157, 20, 9, 0, 0], [0.86, 150, 26, 26, 0, 0], [1.0, 160, 18, 6, 0, 0], [1.6, 156, 20, 10, 0, 0], [2.1, 134, 34, 26, 0, 0], [3, 130, 34, 30, 0, 0]],
    b: [[0, 34, 40, 96, 8, 0], [0.27, 118, 44, 50, 0, 0], [0.47, 158, 18, 8, 0, 0], [0.86, 151, 24, 25, 0, 0], [1.02, 161, 16, 5, 0, 0], [1.6, 157, 18, 9, 0, 0], [2.1, 136, 32, 25, 0, 0], [3, 132, 32, 29, 0, 0]],
    doigts: [[0, 1, 1, 0, 0], [0.14, 1, 1, 1, 1]],
  },
  oreille: { // la main à l'oreille : on n'entend rien ; puis les deux
    tronc: [[0, 0, 0, 0, 0, 8, 0], [0.4, 0.012, 0.01, 3, 16, 9, 11], [1.5, 0.012, 0.01, 3, 13, 10, 10], [1.95, 0.004, 0, 0, 0, 4, 0], [3, 0.004, 0, 0, -3, 5, -2]],
    tete: [[0, 0, 0, 0, 1], [0.4, -30, 0, 12, 0.8], [1.5, -26, 1, 11, 0.8], [1.95, 0, -5, 0, 1], [3, 5, -4, 3, 1]],
    a: [[0, 40, 40, 90, 10, 0], [0.34, 76, 50, 138, 0, 0]], b: [[0, 24, 0, 40, 10, 0], [0.4, 46, 18, 34, 4, 26], [1.5, 44, 18, 36, 4, 26], [1.9, 76, 50, 138, 0, 0]],
    mainA: { ou: 'oreille', k: [[0.1, 0], [0.36, 1]] }, mainB: { ou: 'oreille', k: [[1.55, 0], [1.86, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.25, -0.75, -0.8, 0, 0]],
  },
  chut: { // (25/12) l'index sur les lèvres : silence. Son regard fait le tour des autres, puis il nous fixe et le doigt s'en va
    tronc: [[0, 0, 0, 0, 0, 8, 0], [0.42, 0.006, 0.01, -1, 10, 4, 4], [1.05, 0.006, 0.01, -1, 8, 3, 4], [1.6, 0.006, 0.01, -1, -7, 3, -3], [2.4, 0.004, 0.01, -2, -3, -2, -1]],
    tete: [[0, 0, 0, 0, 1], [0.42, 15, 4, 6, 0.55], [1.05, 17, 4, 6, 0.55], [1.6, -15, 4, -5, 0.55], [2.0, -12, 3, -4, 0.7], [2.45, 0, -7, 0, 1]],
    a: [[0, 40, 40, 90, 10, 0], [0.34, 34, 46, 130, 44, 0], [2.3, 34, 46, 130, 44, 0], [2.75, 30, 10, 60, 14, 0]], b: [[0, 26, 4, 46, 10, 0], [0.45, 21, -3, 24, 8, 0], [1.7, 23, -1, 28, 8, 0], [2.6, 20, -2, 22, 8, 0]],
    mainA: { ou: 'levres', k: [[0.07, 0], [0.37, 1], [2.3, 1], [2.7, 0]] }, doigts: [[0, 0, 0, 0, 0], [0.18, 1, 0.1, 1, 0], [2.4, 1, 0.1, 1, 0], [2.7, 0.2, 0, 0, 0]],
  },
  montrePied: { // (25/12, le cireur) il montre sa chaussure du doigt, deux fois, l'autre main sur la hanche : regardez ça
    tronc: [[0, 0, 0, 0, 0, 8, 0], [0.34, 0.012, 0, 6, 10, 9, 4], [0.7, 0.008, 0, 4, 8, 6, 3], [0.95, 0.014, 0, 7, 11, 11, 4], [1.6, 0.008, 0, 4, 6, 5, 2], [2.4, 0.008, 0, 3, 4, 4, 1]],
    tete: [[0, 0, 0, 0, 1], [0.34, 8, 24, 3, 0], [0.62, 6, 20, 2, 0], [0.95, 9, 28, 4, 0], [1.6, 4, 12, 0, 0.3], [2.4, 0, 6, 0, 0.6]],
    a: [[0, 36, 30, 60, 0, 0], [0.32, 34, 42, 26, 6, 10], [0.62, 32, 36, 46, 8, 10], [0.92, 34, 45, 18, 6, 10], [1.3, 33, 40, 30, 8, 10], [2.4, 32, 36, 38, 8, 10]],
    b: [[0, 46, -14, 84, 20, 0], [0.4, 46, -16, 84, 20, 0]],
    mainB: { ou: 'hanche', k: [[0.1, 0], [0.42, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.3, 1, 0.1, 1, 0]],
  },
  ouverts: { // les bras ouverts, les paumes vers le ciel
    tronc: [[0, 0, 0, 0, 0, 8, 0], [0.4, 0, 0.01, -3, 0, -9, 0], [1.3, 0, 0.01, -3, 6, -10, 2], [2.4, 0, 0.01, -3, -5, -8, -2]],
    tete: [[0, 0, 0, 0, 1], [0.4, 0, -12, 0, 0.9], [1.3, 6, -10, 4, 0.85], [2.4, -6, -9, -4, 0.85]],
    a: [[0, 34, 20, 70, 10, 0], [0.26, 42, 26, 66, -10, 40], [0.5, 50, 10, 50, -26, 82], [1.2, 42, 14, 62, -22, 78], [1.5, 58, 8, 44, -26, 86], [3, 48, 12, 54, -22, 78]],
    b: [[0, 34, 20, 70, 10, 0], [0.3, 42, 26, 66, -10, 40], [0.54, 52, 9, 48, -26, 82], [1.2, 44, 14, 60, -22, 78], [1.52, 60, 7, 42, -26, 86], [3, 50, 12, 52, -22, 78]],
    doigts: [[0, 0, 0, 0, 0], [0.3, -0.85, -0.85, 0, 0]],
  },
  badge: { // le poing sur l'écusson, deux fois, puis il nous montre du doigt
    droite: true,
    tronc: [[0, 0, 0, 0, 0, 8, 0], [0.25, 0, 0, 0, 7, 2, 0], [0.95, 0, 0, 0, 6, -1, 0], [1.25, 0.006, 0, 2, -14, 7, 0], [2.1, 0.006, 0, 2, -12, 5, 0], [2.5, 0, 0, 0, 0, -3, 0]],
    tete: [[0, 0, 0, 0, 1], [0.25, 0, 0, 0, 0.9], [0.95, 0, -6, 0, 0.95], [1.3, 0, 2, 0, 1], [2.5, 0, -7, 0, 0.95]],
    a: [[0, 36, 44, 100, 24, 0], [0.24, 38, 50, 112, 48, 0], [1.02, 40, 56, 112, 40, 0], [1.24, 30, 84, 16, 6, 0], [1.42, 26, 80, 7, 4, 0], [2.1, 24, 78, 12, 4, 0], [2.6, 40, 48, 112, 46, 0]], b: [[0, 26, 10, 70, 12, 0], [0.4, 26, -8, 60, 10, 0], [1.3, 26, -14, 66, 10, 0]],
    mainA: { ou: 'coeurFrappe', k: [[0.06, 0], [0.22, 1], [0.98, 1], [1.1, 0], [2.3, 0], [2.7, 1]] }, doigts: [[0, 0.6, 0.5, 0, 0], [0.16, 1, 0.8, 0, 0], [1.0, 1, 0.8, 0, 0], [1.12, 1, 0.8, 1, 0], [2.2, 1, 0.8, 1, 0], [2.5, -0.4, 0.4, 0, 0]],
  },
  // (24/12, six de plus : Bola, « des animations similaires à FC Mobile et à FIFA »)
  rage: { // les deux poings : il se redresse, les ramène d'un coup devant lui, plié sur ses jambes, et crie vers nous ; et une deuxième fois
    tronc: [[0, 0, 0, 0, 0, 7, 0], [0.24, 0, 0.015, -5, 0, -15, 0], [0.42, 0.1, 0.05, 14, 0, 29, 0], [0.66, 0.085, 0.04, 11, 5, 21, 2], [1.02, 0.085, 0.04, 11, -4, 23, -2], [1.24, 0.005, 0.015, -4, 0, -13, 0], [1.42, 0.12, 0.06, 17, 0, 33, 0], [1.8, 0.09, 0.04, 11, -4, 21, -2], [2.3, 0.02, 0.01, 0, 2, -4, 1], [3, 0.01, 0.005, 0, -2, -5, -1]],
    tete: [[0, 0, 0, 0, 1], [0.24, 0, -21, 0, 0.5], [0.42, 0, 0, 0, 0.9], [1.02, 0, -3, 0, 0.9], [1.24, 0, -20, 0, 0.5], [1.42, 0, 0, 0, 0.9], [1.8, 0, -3, 0, 0.9], [2.4, 0, -10, 0, 0.9]],
    a: [[0, 38, 24, 84, 10, 0], [0.12, 40, 30, 116, 0, 0], [0.24, 38, 34, 128, -6, 0], [0.4, 25, 30, 84, 12, 0], [0.6, 29, 22, 108, 16, 0], [1.02, 29, 23, 106, 16, 0], [1.13, 34, 30, 120, 0, 0], [1.24, 38, 36, 130, -6, 0], [1.41, 24, 32, 82, 12, 0], [1.8, 29, 22, 108, 16, 0], [2.4, 46, 10, 88, 6, 0]],
    b: [[0, 38, 24, 84, 10, 0], [0.13, 38, 32, 118, 0, 0], [0.25, 36, 36, 130, -6, 0], [0.42, 26, 32, 82, 13, 0], [0.62, 30, 21, 110, 17, 0], [1.02, 30, 22, 108, 17, 0], [1.14, 34, 32, 122, 0, 0], [1.25, 36, 38, 132, -6, 0], [1.43, 25, 34, 80, 13, 0], [1.8, 30, 21, 110, 17, 0], [2.4, 48, 8, 90, 6, 0]],
    doigts: [[0, 0.6, 0.6, 0, 0], [0.12, 1, 1, 0, 0]],
    vie(X, t) { const k = Math.max(lisse((t - 0.42) / 0.08) * (1 - lisse((t - 0.8) / 0.3)), lisse((t - 1.42) / 0.08) * (1 - lisse((t - 1.8) / 0.35))), s = k * Math.sin(TAU * 5.2 * t); X.ca += 5 * s; X.cb += 4.4 * s; X.tt += 1.2 * s; }, // (la voix lui secoue les bras)
  },
  coeur: { // les deux mains font un cœur devant le visage, il nous le tend, puis le montre un peu plus haut
    tronc: [[0, 0, 0, 0, 0, 7, 0], [0.4, 0.004, 0.005, -1, 0, 2, 0], [0.72, 0.012, -0.03, 3, -4, 8, -2], [1.5, 0.008, -0.015, 1, 3, 2, 2], [2.4, 0.008, -0.01, 1, -3, 3, -2]], tete: [[0, 0, 0, 0, 1], [0.4, 0, 3, -5, 0.95], [1.5, 0, -4, 7, 0.95], [2.4, 0, -2, -6, 0.95]],
    a: [[0, 40, 40, 90, 10, 0], [0.34, 46, 72, 96, 30, 0]], b: [[0, 40, 40, 90, 10, 0], [0.36, 46, 72, 96, 30, 0]],
    mainA: { ou: 'faitCoeur', k: [[0.06, 0], [0.4, 1]] }, mainB: { ou: 'faitCoeur', k: [[0.06, 0], [0.4, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.2, -0.4, -0.4, 0, 0]], forme: { nom: 'coeur', k: [[0.12, 0], [0.4, 1]] },
  },
  dodo: { // les deux mains sous la joue, la tête posée dessus, les yeux fermés ; puis il nous regarde en souriant
    tronc: [[0, 0, 0, 0, 0, 7, 0], [0.45, 0.006, 0, 1, 7, 4, 9], [1.7, 0.006, 0, 1, 5, 5, 11], [2.6, 0.004, 0, 1, 4, 3, 7]], tete: [[0, 0, 0, 0, 1], [0.46, 9, 9, 31, 0.6], [1.7, 7, 11, 34, 0.6], [2.6, 3, 2, 22, 0.9]],
    a: [[0, 38, 44, 96, 10, 0], [0.36, 48, 66, 126, 10, 0]], b: [[0, 38, 44, 96, 10, 0], [0.36, 26, 76, 118, 46, 0]],
    mainA: { ou: 'oreiller', k: [[0.06, 0], [0.4, 1]] }, mainB: { ou: 'oreiller', k: [[0.06, 0], [0.42, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.24, -0.6, -0.6, 0, 0]], forme: { nom: 'plate', k: [[0.08, 0], [0.3, 1]] },
    vie(X, t) { const q = lisse((t - 0.5) / 0.4) * Math.sin(TAU * 0.42 * (t - 0.5)); X.tr += 2.4 * q; X.hr += 1.6 * q; X.h -= 0.004 * (1 + q); }, // (il se berce)
  },
  epaules: { // il époussette une épaule, deux coups, puis l'autre ; le menton haut
    tronc: [[0, 0, 0, 0, 0, 7, 0], [0.36, 0.002, 0.01, -2, 8, -3, 3], [1.02, 0.002, 0.01, -2, 7, -4, 3], [1.42, 0.002, 0.01, -2, -8, -3, -3], [2.1, 0.002, 0.01, -2, -6, -4, -3], [2.7, 0, 0.01, -2, 0, -6, 0]],
    tete: [[0, 0, 0, 0, 1], [0.34, -34, 9, -6, 0.2], [0.86, -30, 8, -6, 0.2], [1.06, 0, -6, 3, 0.95], [1.42, 34, 9, 6, 0.2], [1.94, 30, 8, 6, 0.2], [2.16, 0, -7, -3, 0.95]],
    a: [[0, 36, 44, 96, 14, 0], [0.3, 40, 74, 112, 60, 0], [1.02, 40, 70, 112, 56, 0], [1.4, 24, 0, 34, 10, 0]], b: [[0, 26, 6, 56, 10, 0], [0.4, 22, -2, 30, 8, 0], [1.02, 24, 10, 50, 10, 0], [1.36, 40, 74, 112, 60, 0], [2.1, 40, 70, 112, 56, 0], [2.6, 24, 0, 34, 10, 0]],
    mainA: { ou: 'epousse', k: [[0.06, 0], [0.32, 1], [0.94, 1], [1.16, 0]] }, mainB: { ou: 'epousse', k: [[1.08, 0], [1.36, 1], [2.02, 1], [2.26, 0]] }, doigts: [[0, 0, 0, 0, 0], [0.25, -0.75, 0, 0, 0], [1.1, -0.3, -0.75, 0, 0], [2.3, 0, 0, 0, 0]], forme: { nom: 'plate', k: [[0.08, 0], [0.3, 0.8], [2.1, 0.8], [2.5, 0]] },
  },
  dos: { // le dos à nous, il regarde par-dessus son épaule, les deux index vers son nom
    tronc: [[0, 0, 0, 0, 0, 7, 0], [0.45, 0.002, 0, 0, 9, -3, 2], [1.5, 0.002, 0, 0, 6, -5, -1], [2.6, 0, 0, 0, 0, -2, 0]], tete: [[0, 0, 0, 0, 1], [0.5, 74, 4, 6, 0], [1.4, 72, 0, 8, 0], [1.9, 0, -5, 0, 0.6], [2.6, 0, -4, 0, 0.6]],
    a: [[0, 40, 40, 90, 10, 0], [0.18, 92, 40, 104, 0, 0], [0.36, 132, 24, 138, 0, 0]], b: [[0, 40, 40, 90, 10, 0], [0.2, 92, 40, 104, 0, 0], [0.4, 132, 24, 138, 0, 0]],
    mainA: { ou: 'nomDos', k: [[0.16, 0], [0.46, 1]] }, mainB: { ou: 'nomDos', k: [[0.18, 0], [0.5, 1]] }, doigts: [[0, 0.4, 0.4, 0, 0], [0.24, 1, 1, 1, 1]],
    vie(X, t) { const s = Math.max(0, Math.sin(TAU * 1.7 * clamp(t - 0.62, 0, 1.18))); X.h += 0.006 * s; X.tt -= 2 * s; },
  },
  berceau: { // un enfant dans les bras, il le berce : le poids passe d'un pied sur l'autre, les yeux sur lui, puis sur nous
    tronc: [[0, 0, 0, 0, 0, 7, 0], [0.45, 0.012, 0, 2, 0, 8, 0]], tete: [[0, 0, 0, 0, 1], [0.45, 0, 27, 0, 0.1], [1.5, 0, 25, 0, 0.1], [1.95, 0, -3, 0, 0.9], [3, 0, 2, 0, 0.8]],
    a: [[0, 34, 34, 84, 20, 0], [0.36, 30, 34, 92, 62, 0]], b: [[0, 34, 34, 84, 20, 0], [0.36, 30, 28, 92, 64, 0]],
    mainA: { ou: 'berce', k: [[0.04, 0], [0.38, 1]] }, mainB: { ou: 'berce', k: [[0.04, 0], [0.4, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.3, -0.35, -0.35, 0, 0]],
    vie(X, t) { const s = balance(t), e = lisse((t - 0.3) / 0.4); X.x = 0.065 * s; X.br = -4 * s; X.tl += 23 * s; X.tr += 8 * s; X.hl += 26 * s * (1 - 0.7 * lisse((t - 1.5) / 0.4)); X.hr += 5 * s; X.h -= 0.018 * e * s * s; },
  },
  // ── ses partenaires ──
  auMilieu: { // (25/12, la photo) debout derrière lui, les bras sur les épaules de ses deux voisins (prendre) ; le menton haut
    tronc: [[0, 0, 0, 0, 0, 6, 0], [0.45, 0, 0, -1, 0, -2, 0], [1.4, 0, 0, -1, 3, -4, 2], [2.6, 0, 0, -1, -3, -3, -2]], tete: [[0, 0, 0, 0, 1], [0.5, 0, -5, 3, 1], [1.6, 0, -8, -4, 1], [2.8, 0, -5, 3, 1]],
    a: [[0, 30, 10, 50, 8, 0], [0.4, 34, 0, 30, 0, 0]], b: [[0, 30, 10, 50, 8, 0], [0.4, 34, 0, 30, 0, 0]], doigts: [[0, 0, 0, 0, 0]], foulee: { a: 0, b: 0, dos: 0.2, saute: 0 },
  },
  aCote: { // (25/12, la photo) au coude à coude : un bras dans le dos de celui du milieu, l'autre poing serré devant lui ; il se penche vers les autres
    tronc: [[0, 0, 0, 0, 0, 6, 0], [0.45, 0.004, 0, 0, -4, 1, 4], [1.5, 0.004, 0, 0, -6, -1, 6], [2.7, 0.004, 0, 0, -4, 0, 4]], tete: [[0, 0, 0, 0, 1], [0.5, 0, -4, 4, 1], [1.5, 0, -7, 8, 1], [2.7, 0, -4, 5, 1]],
    a: [[0, 30, 14, 60, 8, 0], [0.4, 36, 60, 104, 6, 0], [0.56, 32, 34, 122, 10, 0], [0.8, 34, 46, 114, 8, 0], [1.3, 34, 44, 114, 8, 0], [1.46, 36, 58, 106, 6, 0], [1.6, 32, 34, 122, 10, 0], [1.85, 34, 46, 114, 8, 0]], b: [[0, 60, 40, 40, 0, 0], [0.3, 60, 40, 40, 10, 0]],
    mainB: { ou: 'sonDos', k: [[0.05, 0], [0.4, 1]] }, doigts: [[0, 0.3, -0.3, 0, 0], [0.3, 1, -0.2, 0, 0]], foulee: { a: 0, b: 0, dos: 0.2, saute: 0 },
  },
  acclame: { // les bras au ciel, les poings serrés
    tronc: [[0, 0, 0, 0, 0, 6, 0], [0.12, 0.03, 0, 4, 0, 12, 0], [0.32, 0, 0, -3, 0, -8, 0], [2.4, 0, 0, -2, 0, -5, 0]], tete: [[0, 0, 0, 0, 1], [0.3, 0, -12, 0, 0.9], [2.4, 0, -6, 0, 1]],
    a: [[0, 26, 0, 50, 10, 0], [0.12, 34, -14, 70, 10, 0], [0.24, 108, 34, 62, 0, 0], [0.38, 154, 14, 22, 0, 0], [2.4, 148, 18, 30, 0, 0]], b: [[0, 26, 0, 50, 10, 0], [0.14, 34, -10, 70, 10, 0], [0.27, 104, 36, 64, 0, 0], [0.42, 150, 16, 26, 0, 0], [2.4, 144, 20, 34, 0, 0]],
    doigts: [[0, 0, 0, 0, 0], [0.14, 1, 1, 0, 0]], foulee: { a: 0.06, b: 0.06, dos: 0.3, saute: 6 },
    vie(X, t) { const s = lisse((t - 0.4) / 0.2) * Math.sin(TAU * 2.1 * t); X.ca += 13 * s; X.cb += 12 * s; X.oa -= 5 * s; X.ob -= 5 * s; X.tt += 2 * s; },
  },
  cJoie: { // il le rejoint en courant : un bras haut, l'autre ouvert
    tronc: [[0, 0, 0, 0, 0, 9, 0], [0.3, 0, 0, 0, 0, 5, 0]], tete: [[0, 0, 0, 0, 1], [0.3, 0, -5, 0, 1]],
    a: [[0, 40, 30, 70, 6, 0], [0.26, 118, 40, 44, 0, 0], [0.45, 134, 30, 34, 0, 0]], b: [[0, 40, 20, 70, 6, 0], [0.3, 78, 34, 48, 0, 10]],
    doigts: [[0, 0.5, -0.4, 0, 0], [0.2, 1, -0.8, 0, 0]], foulee: { a: 0.2, b: 0.3, dos: 0.45, saute: 7 },
  },
  // (25/12, une fête à deux : sim/fete-duo.js) il court vers lui, le doigt pointé ; l'autre l'attend les bras grands ouverts, puis se campe pour le recevoir
  cMontre: {
    tronc: [[0, 0, 0, 0, 0, 9, 0], [0.3, 0, 0, 0, -7, 6, 0]], tete: [[0, 0, 0, 0, 1], [0.3, 0, -3, 0, 1]],
    a: [[0, 40, 40, 80, 6, 0], [0.24, 38, 78, 42, 0, 0], [0.42, 30, 87, 8, 0, 0]], b: COURT,
    doigts: [[0, 0.5, 0.35, 0, 0], [0.16, 1, 0.5, 1, 0]], foulee: { a: 0.1, b: 1, dos: 0.6, saute: 4 },
    vie(X, t) { const s = lisse((t - 0.5) / 0.2) * Math.sin(TAU * 1.7 * t); X.ca += 11 * Math.max(0, s); X.da += 3 * s; },
  },
  appelle: {
    tronc: [[0, 0, 0, 0, 0, 6, 0], [0.3, 0.015, 0, 0, 0, -3, 0]], tete: [[0, 0, 0, 0, 1], [0.3, 0, -4, 0, 1]],
    a: [[0, 40, 30, 60, 0, 0], [0.3, 70, 46, 28, -14, 48]], b: [[0, 40, 30, 60, 0, 0], [0.34, 72, 44, 26, -14, 48]],
    doigts: [[0, -0.7, -0.7, 0, 0]], foulee: { a: 0.3, b: 0.3, dos: 0.5, saute: 3 },
    vie(X, t) { const s = lisse((t - 0.3) / 0.2) * Math.sin(TAU * 2.2 * t); X.ca += 15 * Math.max(0, s); X.cb += 14 * Math.max(0, s); X.h -= 0.012 * s; },
  },
  tendLesBras: {
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.28, 0.03, 0, 6, 0, 12, 0]], tete: [[0, 0, 0, 0, 1], [0.28, 0, -8, 0, 1]],
    a: [[0, 60, 46, 34, 0, 40], [0.24, 44, 48, 44, 0, 40]], b: [[0, 60, 46, 34, 0, 40], [0.26, 44, 48, 44, 0, 40]],
    doigts: [[0, -0.7, -0.7, 0, 0]], foulee: { a: 0.2, b: 0.2, dos: 0.4, saute: 2 },
  },
  approche: { // les bras s'ouvrent vers lui (24/12 : devant, pas en croix)
    tronc: [[0, 0, 0, 0, 0, 7, 0], [0.3, 0.01, 0, 1, 0, 8, 0]], tete: [[0, 0, 0, 0, 1]],
    a: [[0, 42, 50, 64, 0, 0], [0.25, 45, 77, 32, 0, 10]], b: [[0, 42, 50, 64, 0, 0], [0.28, 50, 73, 28, 0, 10]],
    doigts: [[0, -0.6, -0.6, 0, 0]], foulee: { a: 0.25, b: 0.25, dos: 0.5, saute: 3 },
  },
  accolade: { // de côté : le bras dans son dos, l'autre poing qui serre devant nous ; (26/12) puis ce poing monte au ciel par le côté, deux coups qui restent au-dessus des têtes (plus bas, il passait devant les yeux du buteur), et la main retombe sur sa poitrine
    tronc: [[0, 0.008, 0, 3, 0, 9, 0], [0.4, 0.012, -0.03, 5, -6, 11, 0]], tete: [[0, 0, 0, 0, 1], [0.6, 0, -2, 4, 0.8]], versLui: 1,
    a: [[0, 44, 44, 86, 6, 0], [0.24, 46, 58, 112, 4, 0], [0.42, 38, 34, 128, 10, 0], [0.6, 46, 56, 112, 6, 0], [0.76, 40, 40, 126, 8, 0], [0.94, 100, -4, 60, 0, 0], [1.12, 154, 12, 12, 0, 0], [1.36, 151, 15, 30, 0, 0], [1.54, 156, 12, 9, 0, 0], [1.74, 152, 15, 27, 0, 0], [1.94, 155, 12, 11, 0, 0], [2.14, 128, 0, 44, 0, 0], [2.5, 46, 66, 58, 20, 0]],
    b: [[0, 66, 60, 40, 0, 0], [0.3, 70, 66, 34, 10, 0]],
    mainA: { ou: 'saPoitrine', k: [[2.24, 0], [2.6, 1]] }, mainB: { ou: 'sonDos', k: [[0, 0], [0.24, 1]] }, doigts: [[0, 0.6, -0.4, 0, 0], [0.2, 1, -0.3, 0, 0], [2.2, 1, -0.3, 0, 0], [2.5, -0.3, -0.3, 0, 0]], foulee: { a: 0, b: 0, dos: 0.2, saute: 0 },
    vie(X, t) { const s = lisse((t - 0.7) / 0.4) * Math.sin(TAU * 1.9 * t); X.h -= 0.012 * s; X.tt += 2.4 * s; },
  },
  embrasse: { // de côté, à deux bras : une main dans son dos, l'autre sur sa poitrine, la tête contre la sienne ; ils sautillent
    tronc: [[0, 0.008, 0, 3, -4, 9, 0], [0.4, 0.016, -0.05, 6, -12, 11, -7], [2.6, 0.014, -0.05, 6, -9, 9, -6]], tete: [[0, 0, 0, 0, 1], [0.5, 4, 3, -10, 0.4], [1.4, 10, -2, -8, 0.4], [2.6, 5, 2, -11, 0.4]], versLui: 1,
    a: [[0, 58, 62, 46, 0, 0], [0.3, 44, 70, 52, 20, 0]], b: [[0, 66, 60, 40, 0, 0], [0.3, 70, 66, 34, 10, 0]],
    mainA: { ou: 'saPoitrine', k: [[0.04, 0], [0.32, 1]] }, mainB: { ou: 'sonDos', k: [[0, 0], [0.24, 1]] }, doigts: [[0, -0.6, -0.4, 0, 0], [0.5, -0.1, -0.3, 0, 0]], foulee: { a: 0, b: 0, dos: 0.2, saute: 0 },
    vie(X, t) { const k = lisse((t - 0.35) / 0.3), s = Math.sin(TAU * 1.9 * t); X.h -= 0.02 * k * (0.5 + 0.5 * s); X.tt += 2.6 * k * s; X.hr += 2 * k * Math.sin(TAU * 0.95 * t); },
  },
  accoladeDos: { // par derrière : les deux mains sur ses épaules, il le secoue
    tronc: [[0, 0.004, 0, 3, 0, 9, 0], [0.35, 0.006, -0.05, 6, 0, 12, 0]], tete: [[0, 0, 0, 0, 1], [0.5, 9, -4, 8, 0.5]], versLui: 1,
    a: [[0, 60, 60, 40, 0, 0], [0.3, 46, 72, 44, 0, 0]], b: [[0, 60, 60, 40, 0, 0], [0.33, 46, 72, 44, 0, 0]],
    mainA: { ou: 'sonEpaule', k: [[0, 0], [0.24, 1]] }, mainB: { ou: 'sonEpaule', k: [[0.05, 0], [0.3, 1]] }, doigts: [[0, -0.4, -0.4, 0, 0], [0.35, 0.2, 0.2, 0, 0]], foulee: { a: 0, b: 0, dos: 0.2, saute: 0 },
    vie(X, t) { const s = lisse((t - 0.3) / 0.3) * Math.sin(TAU * 2.2 * t); X.h -= 0.02 * (0.5 + 0.5 * s) * lisse((t - 0.3) / 0.3); X.tt += 3.2 * s; X.tl += 2 * Math.sin(TAU * 1.1 * t); },
  },
  tape: { // il lui frotte la tête, l'autre main dans le dos
    tronc: [[0, 0.008, 0, 3, 0, 9, 0], [0.4, 0.01, -0.03, 4, -8, 10, 0]], tete: [[0, 0, 0, 0, 1], [0.6, 0, 0, 4, 0.9]], versLui: 1,
    a: [[0, 60, 60, 50, 0, 0], [0.3, 74, 74, 50, 0, 0]], b: [[0, 66, 60, 40, 0, 0], [0.3, 66, 66, 40, 10, 0]],
    mainA: { ou: 'saTete', k: [[0, 0], [0.26, 1]] }, mainB: { ou: 'sonDos', k: [[0, 0], [0.3, 1]] }, doigts: [[0, -0.7, -0.4, 0, 0]], foulee: { a: 0, b: 0, dos: 0.2, saute: 0 },
  },
  applaudit: {
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.4, 0, 0, 0, 0, 2, 0]], tete: [[0, 0, 0, 0, 1]],
    a: [[0, 30, 40, 80, 10, 0], [0.3, 36, 52, 86, 30, 0]], b: [[0, 30, 40, 80, 10, 0], [0.3, 36, 52, 86, 30, 0]],
    mainA: { ou: 'applaudit', k: [[0.05, 0], [0.3, 1]] }, mainB: { ou: 'applaudit', k: [[0.05, 0], [0.3, 1]] }, doigts: [[0, -0.8, -0.8, 0, 0]], foulee: { a: 0, b: 0, dos: 0.4, saute: 0 },
  },
  // ── au coup de sifflet final (sim/final.js) ──
  check: { // face à l'autre, à deux : la main qui part de loin et claque dans la sienne, elles se serrent ; épaule contre épaule, l'autre bras dans le dos
    droite: true,
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.22, 0, 0.01, 0, 13, 2, 3], [0.42, 0.006, -0.01, 3, -9, 8, 0], [0.95, 0.018, -0.06, 9, -27, 15, 5], [1.65, 0.016, -0.06, 9, -25, 14, 5], [2.1, 0.004, 0, 1, -6, 3, 0], [2.6, 0, 0, 0, 0, 3, 0]],
    tete: [[0, 0, 0, 0, 1], [0.45, 0, 2, 0, 1], [0.86, -16, -6, -9, 0], [1.65, -15, -4, -9, 0], [2.05, 0, 0, 0, 1], [2.3, 0, 8, 0, 1], [2.55, 0, -1, 0, 1]],
    a: [[0, 22, 6, 40, 8, 0], [0.2, 62, 16, 44, -6, 0], [0.34, 40, 50, 12, 2, 0], [0.46, 34, 50, 34, 6, 0], [0.64, 36, 44, 78, 18, 0], [0.95, 40, 34, 108, 30, 0], [1.65, 40, 34, 108, 30, 0], [2.05, 26, 40, 60, 8, 0], [2.6, 16, 4, 20, 6, 0]],
    b: [[0, 18, 4, 26, 8, 0], [0.42, 30, 14, 40, 4, 0], [0.7, 62, 48, 40, 0, 0], [0.95, 58, 62, 58, 10, 0], [1.65, 58, 62, 58, 10, 0], [2.0, 40, 40, 46, 4, 0], [2.5, 16, 4, 20, 6, 0]],
    mainA: { ou: 'saMain', k: [[0.12, 0], [0.3, 1], [1.95, 1], [2.2, 0]] }, mainB: { ou: 'sonDosFace', k: [[0.5, 0], [0.82, 1], [1.62, 1], [1.85, 0]] },
    doigts: [[0, 0, 0, 0, 0], [0.2, -0.8, -0.3, 0, 0], [0.42, -0.5, -0.4, 0, 0], [0.56, 0.62, -0.4, 0, 0], [1.9, 0.6, -0.3, 0, 0], [2.15, -0.2, 0, 0, 0], [2.5, 0, 0, 0, 0]], foulee: { a: 0, b: 0, dos: 0.15, saute: 0 },
  },
  // ── à la mi-temps (sim/pause.js) ──
  coteACote: { // ils marchent côte à côte : une main dans son dos ; de l'autre il explique, la paume ouverte, lui montre le terrain, revient à lui
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.4, 0, 0, 0, -9, 6, 2], [1.75, 0, 0, 0, -8, 5, 2], [2.1, 0, 0, 0, 3, 6, 0], [2.75, 0, 0, 0, 1, 5, 0], [3.15, 0, 0, 0, -10, 6, 3]],
    tete: [[0, 0, 0, 0, 1], [0.5, 0, 0, 2, 1], [0.62, 0, 5, 2, 1], [0.8, 0, -1, 2, 1], [1.36, 0, 4, 3, 1], [1.55, 0, 0, 2, 1], [2.1, 0, 0, 0, 1], [3.2, 0, 0, 3, 1], [3.42, 0, 6, 3, 1], [3.62, 0, -1, 2, 1]],
    a: [[0, 18, 6, 28, 8, 10], [0.36, 20, 26, 92, 10, 66], [0.56, 19, 20, 74, 10, 70], [0.76, 22, 28, 94, 2, 70], [0.98, 20, 20, 76, 4, 72], [1.2, 24, 28, 92, -4, 70], [1.4, 21, 22, 78, 2, 70], [1.7, 24, 40, 84, 8, 40], [2.05, 24, 76, 20, 0, 0], [2.25, 26, 68, 36, 2, 0], [2.45, 23, 78, 16, 0, 0], [2.75, 24, 66, 34, 2, 10], [3.1, 22, 28, 92, 6, 66], [3.34, 20, 21, 74, 8, 70], [3.6, 22, 27, 90, 4, 70], [4.0, 20, 18, 66, 8, 50], [4.5, 17, 6, 32, 8, 14]],
    b: [[0, 40, -6, 50, 0, 0], [0.3, 56, -22, 62, 8, 0]], mainB: { ou: 'sonDos', k: [[0.02, 0], [0.34, 1]] },
    doigts: [[0, 0, 0, 0, 0], [0.3, -0.55, -0.35, 0, 0], [1.7, -0.3, -0.35, 0, 0], [1.95, 0.85, -0.35, 1, 0], [2.7, 0.8, -0.35, 1, 0], [3.0, -0.55, -0.35, 0, 0], [4.4, 0, -0.3, 0, 0]], foulee: { a: 0.12, b: 0, dos: 0.6, saute: 0 },
  },
  ecoute: { // … et l'autre l'écoute, les bras à sa marche : il fait oui de la tête, deux fois, regarde ce qu'il montre, et encore oui
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.5, 0, 0, 0, -5, 5, 0], [2.3, 0, 0, 0, 0, 4, 0], [3.1, 0, 0, 0, -6, 4, 0]],
    tete: [[0, 0, 0, 0, 1], [0.9, 0, 0, -2, 1], [1.06, 0, 9, -2, 1], [1.24, 0, -1, -2, 1], [1.4, 0, 8, -2, 1], [1.6, 0, 0, -2, 1], [2.3, 0, 0, 0, 1], [3.2, 0, 0, -3, 1], [3.36, 0, 10, -3, 1], [3.56, 0, -2, -3, 1], [3.74, 0, 6, -3, 1], [3.95, 0, 0, -2, 1]],
    a: NEUTRE, doigts: [[0, 0, 0, 0, 0]], foulee: { a: 1, b: 1, dos: 0.75, saute: 0, libre: 1 },
  },
  // ── en plein jeu, sans la balle (rendu/vie.js) ──
  appel: { // il la demande : un bras en l'air, la main ouverte
    tronc: [[0, 0, 0, 0, 0, 8, 0], [0.32, 0, 0, 0, 5, 5, -5]], tete: [[0, 0, 0, 0, 1]],
    a: [[0, 36, 34, 84, 8, 0], [0.15, 92, 56, 70, 0, 0], [0.32, 152, 24, 20, 0, 0], [0.46, 162, 14, 9, 0, 0], [0.95, 158, 16, 14, 0, 0], [1.3, 148, 24, 28, 0, 0]], b: COURT,
    doigts: [[0, 0, 0.35, 0, 0], [0.22, -0.8, 0.35, 0, 0]], foulee: { a: 0.1, b: 1, dos: 0.7, saute: 4 },
    vie(X, t, c, ph, va) { X.ca += 9 * lisse((t - 0.42) / 0.15) * (1 - Math.cos(TAU * 2.2 * (t - 0.42))); X.cb -= 58 * (1 - va); X.ob -= 7 * (1 - va); X.eb -= 8 * (1 - va); X.tt -= 5 * (1 - va); },
  },
  signe: { // le corner : un bras levé, droit, la main ouverte ; il ne bouge plus, et les siens partent quand il le baisse
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.3, 0, 0, 0, 3, 1, -4]], tete: [[0, 0, 0, 0, 1]],
    a: [[0, 22, 12, 40, 8, 0], [0.14, 88, 48, 58, 0, 0], [0.3, 154, 18, 12, 0, 0], [0.42, 169, 9, 4, 0, 0], [0.6, 165, 11, 7, 0, 0]], b: NEUTRE,
    doigts: [[0, 0, 0.2, 0, 0], [0.22, -0.8, 0.2, 0, 0]], foulee: { a: 0.1, b: 1, dos: 0.7, saute: 2 },
  },
  appelDevant: { // là, devant : le doigt vers l'espace où il court, deux fois
    tronc: [[0, 0, 0, 0, 0, 8, 0], [0.3, 0, 0, 0, -8, 8, 0]], tete: [[0, 0, 0, 0, 1]],
    a: [[0, 36, 34, 84, 8, 0], [0.16, 34, 74, 60, 4, 0], [0.32, 24, 100, 8, 0, 0], [0.52, 28, 86, 36, 2, 0], [0.7, 23, 101, 6, 0, 0], [0.95, 25, 96, 12, 0, 0], [1.2, 34, 66, 48, 6, 0]], b: COURT,
    doigts: [[0, 0.4, 0.35, 0, 0], [0.16, 0.9, 0.35, 1, 0]], foulee: { a: 0.12, b: 1, dos: 0.7, saute: 4 },
    vie(X, t, c, ph, va) { X.cb -= 58 * (1 - va); X.ob -= 7 * (1 - va); },
  },
  montre: { // de côté, à un partenaire : prends-le ; il y regarde, puis revient au jeu
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.32, 0, 0, 0, 15, 4, 0], [1.0, 0, 0, 0, 13, 4, 0], [1.5, 0, 0, 0, 0, 5, 0]], tete: [[0, 0, 0, 0, 1], [0.3, 34, 0, 0, 0.25], [0.85, 32, 0, 0, 0.25], [1.2, 0, 0, 0, 1]],
    a: [[0, 24, 12, 50, 10, 0], [0.19, 62, 60, 66, 0, 0], [0.35, 84, 60, 5, 0, 0], [0.55, 74, 58, 30, 0, 0], [0.74, 86, 60, 4, 0, 0], [1.1, 82, 58, 8, 0, 0], [1.5, 34, 24, 50, 8, 0]], b: NEUTRE,
    doigts: [[0, 0.3, 0, 0, 0], [0.16, 0.9, 0, 1, 0], [1.2, 0.9, 0, 1, 0], [1.45, 0.2, 0, 0, 0]], foulee: { a: 0.15, b: 0.8, dos: 0.5, saute: 1 },
  },
  pardon: { // une main levée, la paume vers les siens, la tête qui le reconnaît
    tronc: [[0, 0, 0, 0, 0, 6, 0], [0.3, 0, 0, 0, -3, 7, 0]], tete: [[0, 0, 0, 0, 1], [0.3, 0, 3, 0, 0.8], [0.55, 0, 13, 0, 0.6], [0.85, 0, 2, 0, 1]],
    a: [[0, 28, 26, 74, 10, 0], [0.2, 44, 50, 104, -10, 0], [0.75, 44, 50, 104, -10, 0], [1.05, 30, 30, 76, 6, 0]], b: COURT,
    mainA: { ou: 'leve', k: [[0.02, 0], [0.24, 1], [0.76, 1], [0.98, 0]] }, doigts: [[0, 0, 0.3, 0, 0], [0.2, -0.8, 0.3, 0, 0]], foulee: { a: 0.12, b: 1, dos: 0.6, saute: 3 },
    vie(X, t, c, ph, va) { X.cb -= 58 * (1 - va); X.ob -= 7 * (1 - va); },
  },
  cielRate: { // à côté : la tête vers le ciel, les bras qui tombent, puis l'herbe
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.3, 0, 0.01, -2, 0, -9, 0], [0.95, 0, 0.01, -2, 0, -8, 0], [1.5, 0.004, 0, 2, 0, 12, 0]], tete: [[0, 0, 0, 0, 0.8], [0.32, 0, -36, 2, 0.2], [0.95, 0, -34, 5, 0.2], [1.5, 0, 27, 0, 0.15], [2.1, 0, 20, 0, 0.3]],
    a: [[0, 24, 12, 56, 10, 0], [0.3, 34, 12, 74, -32, 72], [0.5, 31, 9, 66, -30, 74], [0.95, 29, 8, 62, -28, 70], [1.4, 14, 3, 18, 8, 0]], b: [[0, 24, 8, 50, 10, 0], [0.34, 33, 11, 72, -30, 72], [0.55, 30, 8, 64, -28, 74], [0.95, 28, 7, 60, -26, 70], [1.46, 15, 2, 20, 8, 0]],
    doigts: [[0, 0, 0, 0, 0], [0.25, -0.7, -0.7, 0, 0], [1.3, 0, 0, 0, 0]], foulee: { a: 0.25, b: 0.25, dos: 0.4, saute: 0 },
  },
  aCa: { // (25/12) à ça près : les deux paumes face à face mesurent l'écart, la tête fait non ; puis les bras retombent
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.32, 0.004, 0, 2, 0, 9, 0], [1.5, 0.004, 0, 2, 0, 8, 0], [2.05, 0.002, 0, 1, 0, 11, 0]], tete: [[0, 0, 0, 0, 0.9], [0.35, 0, 7, 0, 0.45], [1.4, 0, 9, 0, 0.4], [1.95, 0, 21, 0, 0.2]],
    a: [[0, 24, 12, 56, 10, 0], [0.28, 16, 40, 78, 16, 0], [1.42, 16, 40, 78, 16, 0], [1.95, 14, 4, 20, 8, 0]], b: [[0, 24, 12, 56, 10, 0], [0.31, 16, 40, 78, 16, 0], [1.46, 16, 40, 78, 16, 0], [2, 14, 4, 20, 8, 0]],
    mainA: { ou: 'aCa', k: [[0.06, 0], [0.32, 1], [1.42, 1], [1.8, 0]] }, mainB: { ou: 'aCa', k: [[0.08, 0], [0.35, 1], [1.46, 1], [1.84, 0]] }, doigts: [[0, 0, 0, 0, 0], [0.25, -0.7, -0.7, 0, 0], [1.5, -0.5, -0.5, 0, 0], [1.9, 0, 0, 0, 0]], foulee: { a: 0.1, b: 0.1, dos: 0.4, saute: 0 },
    vie(X, t) { X.hl += 13 * lisse((t - 0.5) / 0.2) * (1 - lisse((t - 1.45) / 0.3)) * Math.sin(TAU * 1.15 * (t - 0.5)); },
  },
  visage: { // (25/12) le visage dans les deux mains, qui le tirent vers le bas ; il lève les yeux au ciel, puis repart
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.4, 0.008, 0, 4, 0, 17, 0], [1.1, 0.008, 0, 4, 0, 18, 0], [1.6, 0, 0, 0, 0, -3, 0], [2.3, 0.002, 0, 1, 0, 9, 0]], tete: [[0, 0, 0, 0, 0.8], [0.38, 0, 21, 0, 0], [1.1, 0, 22, 0, 0], [1.6, 0, -15, 0, 0], [2, 0, -11, 0, 0.1], [2.5, 0, 17, 0, 0.2]],
    a: [[0, 24, 20, 60, 10, 0], [0.36, 24, 62, 136, 14, 0], [1.62, 24, 58, 136, 14, 0], [2.2, 14, 5, 20, 8, 0]], b: [[0, 24, 20, 60, 10, 0], [0.4, 24, 62, 136, 14, 0], [1.66, 24, 58, 136, 14, 0], [2.26, 14, 5, 20, 8, 0]],
    mainA: { ou: 'visage', k: [[0.08, 0], [0.4, 1], [1.62, 1], [1.98, 0]] }, mainB: { ou: 'visage', k: [[0.11, 0], [0.44, 1], [1.66, 1], [2.03, 0]] }, doigts: [[0, 0, 0, 0, 0], [0.3, -0.35, -0.35, 0, 0], [1.6, -0.2, -0.2, 0, 0], [2, 0, 0, 0, 0]], foulee: { a: 0.1, b: 0.1, dos: 0.35, saute: 0 },
  },
  merci: { // (25/12) le pouce levé à celui qui la lui a donnée : la passe était belle
    tronc: [[0, 0, 0, 0, 0, 6, 0], [0.35, 0, 0, 0, 0, 4, 0]], tete: [[0, 0, 0, 0, 1]], vers: [[0, 0, 0], [0.32, 0.5, 1], [1.35, 0.5, 1], [1.8, 0, 0]],
    a: [[0, 24, 12, 50, 10, 0], [0.32, 34, 72, 46, 8, 0], [1.3, 34, 70, 48, 8, 0], [1.75, 16, 5, 24, 8, 0]], b: NEUTRE, mainA: { ou: 'pouceVers', k: [[0.05, 0], [0.34, 1], [1.28, 1], [1.62, 0]] },
    forme: { nom: 'pouce', k: [[0.05, 0], [0.26, 1], [1.4, 1], [1.7, 0]], seule: true }, doigts: [[0, 0, 0, 0, 0], [0.2, 0.7, 0, 0, 0], [1.4, 0.7, 0, 0, 0], [1.7, 0, 0, 0, 0]], foulee: { a: 0.1, b: 1, dos: 0.5, saute: 0, libreB: 1 },
  },
  souffle: { // les mains sur les hanches, la poitrine qui monte et descend, les yeux sur le jeu
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.6, 0.004, 0, 2, 0, 5, 2], [2.4, 0.004, 0, 2, 2, 7, -2], [4.4, 0.004, 0, 2, -1, 5, 1]], tete: [[0, 0, 0, 0, 1]],
    a: [[0, 22, 6, 44, 6, 0], [0.4, 46, -16, 84, 20, 0]], b: [[0, 22, 6, 44, 6, 0], [0.5, 46, -16, 84, 20, 0]],
    mainA: { ou: 'hanche', k: [[0.12, 0], [0.46, 1]] }, mainB: { ou: 'hanche', k: [[0.2, 0], [0.6, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.4, -0.2, -0.2, 0, 0]], foulee: { a: 0.1, b: 0.1, dos: 0.4, saute: 0 },
    vie(X, t) { const q = lisse(t / 0.8) * Math.sin(TAU * 0.52 * t); X.tt -= 2.4 * q; X.ht += 2 * q; X.oa += 1.4 * q; X.ob += 1.4 * q; },
  },
  front: { // un revers de main sur le front, d'une tempe à l'autre
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.3, 0.003, 0, 1, -5, 6, 0], [0.9, 0.003, 0, 1, 4, 6, 0]], tete: [[0, 0, 0, 0, 1], [0.3, 0, 9, 0, 0.45], [0.55, -5, 10, -3, 0.45], [0.9, 5, 9, 3, 0.45], [1.25, 0, 0, 0, 1]],
    a: [[0, 24, 16, 60, 10, 0], [0.3, 58, 72, 122, 30, 0], [0.88, 66, 60, 124, 14, 0], [1.25, 24, 18, 52, 10, 0]], b: NEUTRE, mainA: { ou: 'front', k: [[0.08, 0], [0.34, 1], [0.86, 1], [1.08, 0]] },
    doigts: [[0, 0, 0, 0, 0], [0.25, 0.25, 0, 0, 0]], foulee: { a: 0, b: 0.8, dos: 0.4, saute: 0 },
  },
  allez: { // deux claquements de mains : on repart
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.3, 0.006, 0, 2, 0, 9, 0], [0.9, 0.003, 0, 1, 0, 6, 0]], tete: [[0, 0, 0, 0, 1]],
    a: [[0, 30, 40, 80, 10, 0], [0.2, 36, 52, 86, 30, 0], [0.75, 38, 52, 84, 24, 0], [1.1, 28, 30, 66, 10, 0]], b: [[0, 30, 40, 80, 10, 0], [0.2, 36, 52, 86, 30, 0], [0.75, 38, 52, 84, 24, 0], [1.1, 28, 30, 66, 10, 0]],
    mainA: { ou: 'applaudit', k: [[0.03, 0], [0.2, 1], [0.76, 1], [0.96, 0]] }, mainB: { ou: 'applaudit', k: [[0.03, 0], [0.2, 1], [0.76, 1], [0.96, 0]] }, doigts: [[0, -0.8, -0.8, 0, 0], [0.9, 0, 0, 0, 0]], foulee: { a: 0, b: 0, dos: 0.4, saute: 0 },
  },
  // ── il attend (24/12, rendu/attente.js pour ses jambes) ──
  uneHanche: { // une main sur la hanche, l'autre bras pend
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.55, 0.002, 0, 1, -3, 4, 3], [2.3, 0.002, 0, 1, 2, 6, 1], [4.2, 0.002, 0, 1, -2, 4, 3]], tete: [[0, 0, 0, 0, 1]],
    a: [[0, 20, 6, 40, 6, 0], [0.42, 46, -16, 84, 20, 0]], mainA: { ou: 'hanche', k: [[0.12, 0], [0.5, 1]] },
    doigts: [[0, 0, 0, 0, 0], [0.4, -0.2, 0, 0, 0]], foulee: { a: 0.1, b: 1, dos: 0.55, saute: 0, libreB: 1 },
    vie(X, t) { const q = lisse(t / 0.8) * Math.sin(TAU * 0.4 * t); X.tt -= 1.4 * q; X.oa += q; },
  },
  nuque: { // la main sur la nuque, qu'il masse ; la tête penche d'un côté, puis de l'autre
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.55, 0, 0, 0, -4, 3, 3], [1.8, 0, 0, 0, 2, 4, 1], [2.5, 0, 0, 0, 0, 5, 0]], tete: [[0, 0, 0, 0, 1], [0.55, -4, 15, -9, 0.35], [1.15, 5, 11, 9, 0.35], [1.7, -2, 15, -6, 0.4], [2.3, 0, 0, 0, 1]],
    a: [[0, 14, 5, 26, 8, 0], [0.32, 24, 44, 104, 12, 0], [1.95, 24, 44, 104, 12, 0], [2.6, 14, 5, 26, 8, 0]], mainA: { ou: 'nuque', k: [[0.04, 0], [0.44, 1], [1.95, 1], [2.35, 0]] },
    doigts: [[0, 0, 0, 0, 0], [0.3, -0.35, 0, 0, 0], [2, 0, 0, 0, 0]], foulee: { a: 0.05, b: 1, dos: 0.5, saute: 0, libreB: 1 },
  },
  secoueBras: { // les bras pendent, il les secoue ; le cou se dénoue
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.3, 0.004, 0, 1, 0, 6, 0], [1.6, 0.004, 0, 1, 0, 5, 0]], tete: [[0, 0, 0, 0, 1], [0.5, 0, 7, 17, 0.45], [1.05, 0, 9, -16, 0.45], [1.6, 0, 3, 0, 0.8], [1.9, 0, 0, 0, 1]],
    a: [[0, 14, 3, 24, 8, 0], [0.25, 21, 6, 15, 4, 0], [1.5, 21, 6, 15, 4, 0], [1.9, 14, 3, 22, 8, 0]], b: [[0, 14, 3, 24, 8, 0], [0.28, 20, 7, 17, 4, 0], [1.45, 20, 7, 17, 4, 0], [1.9, 14, 3, 22, 8, 0]],
    doigts: [[0, 0, 0, 0, 0], [0.25, -0.25, -0.25, 0, 0], [1.7, 0, 0, 0, 0]], foulee: { a: 0.3, b: 0.3, dos: 0.55, saute: 0 },
    vie(X, t) {
      const k = lisse((t - 0.14) / 0.2) * (1 - lisse((t - 1.42) / 0.3)), f = TAU * 4.7 * t, x = Math.sin(f), y = Math.sin(f + 1.9), l = Math.sin(TAU * 0.9 * t);
      X.oa += k * (3 * x + 5 * l); X.ob += k * (3 * y - 5 * l); X.ca += 7 * k * y; X.cb += 7 * k * x; X.ea += 9 * k * x; X.eb += 9 * k * y; X.ua += 30 * k * x; X.ub += 30 * k * y; X.h -= 0.004 * k * x; X.tr += 2 * k * l;
    },
  },
  chaussette: { // plié sur une jambe, les deux mains remontent sa chaussette
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.3, 0.06, 0.05, 16, 3, 36, 2], [0.62, 0.25, 0.17, 42, 7, 82, 5], [1.42, 0.25, 0.17, 42, 6, 83, 5], [1.75, 0.08, 0.07, 18, 2, 38, 1], [2.1, 0, 0, 0, 0, 5, 0]],
    tete: [[0, 0, 0, 0, 1], [0.3, 5, 30, 0, 0.3], [0.62, 9, 74, 0, 0], [1.42, 8, 70, 0, 0], [1.8, 0, 14, 0, 0.6], [2.1, 0, 0, 0, 1]],
    a: [[0, 16, 6, 30, 8, 0], [0.55, 14, 58, 42, 6, 0], [1.45, 14, 58, 42, 6, 0], [2.05, 13, 4, 24, 8, 0]], b: [[0, 16, 6, 30, 8, 0], [0.6, 11, 62, 38, 14, 0], [1.4, 11, 62, 38, 14, 0], [2.0, 13, 4, 24, 8, 0]],
    mainA: { ou: 'chaussette', k: [[0.26, 0], [0.62, 1], [1.4, 1], [1.62, 0]] }, mainB: { ou: 'chaussette', k: [[0.3, 0], [0.68, 1], [1.36, 1], [1.58, 0]] },
    doigts: [[0, 0, 0, 0, 0], [0.5, -0.4, -0.4, 0, 0], [0.7, 0.45, 0.45, 0, 0], [1.4, 0.45, 0.45, 0, 0], [1.6, 0, 0, 0, 0]], arret: true,
  },
  joue: { // il s'essuie la joue sur sa manche : l'épaule monte et vient devant, la joue y descend et frotte deux fois (25/12 : elle passait à 10 cm du bras)
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.3, 0, 0, 0, -18, 9, -8], [0.8, 0, 0, 0, -17, 9, -8], [1.15, 0, 0, 0, 0, 5, 0]], tete: [[0, 0, 0, 0, 1], [0.3, 44, 29, 22, 0.05], [0.48, 52, 25, 20, 0], [0.63, 43, 30, 23, 0], [0.8, 52, 25, 20, 0.05], [1.12, 0, 0, 0, 1]],
    a: [[0, 20, 10, 40, 8, 0], [0.28, 80, 113, 102, 10, 0], [0.48, 83, 118, 106, 10, 0], [0.63, 80, 113, 102, 10, 0], [0.8, 83, 118, 104, 10, 0], [1.15, 20, 8, 36, 8, 0]],
    doigts: [[0, 0, 0, 0, 0], [0.3, 0.5, 0, 0, 0], [0.9, 0.2, 0, 0, 0]], foulee: { a: 0.15, b: 1, dos: 0.5, saute: 0, libreB: 1 },
  },
  // ── le mur d'un coup franc (24/12, rendu/mur.js) ──
  mur: { // les mains croisées devant, une épaule contre l'autre ; il souffle, il attend
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.4, 0, 0, 1, 0, 6, 0], [2, 0, 0, 1, 2, 8, 1], [3.8, 0, 0, 1, -2, 6, -1]], tete: [[0, 0, 0, 0, 1], [1.6, 0, 3, 0, 1], [3.2, 2, 0, 1, 1]],
    a: [[0, 20, 6, 40, 6, 0], [0.32, 17, 20, 40, 36, 0]], b: [[0, 20, 6, 40, 6, 0], [0.4, 17, 20, 40, 36, 0]],
    mainA: { ou: 'devantDessus', k: [[0.06, 0], [0.42, 1]] }, mainB: { ou: 'devantDessous', k: [[0, 0], [0.34, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.4, 0.15, 0.1, 0, 0]], foulee: { a: 0.1, b: 0.1, dos: 0.3, saute: 0 },
  },
  murFrappe: { // la jambe du tireur part : il se ramasse ; il frappe (0,26 s) : la tête rentre, tournée, puis il la suit des yeux
    tronc: [[0, 0, 0, 1, 0, 7, 0], [0.16, 0, 0, 5, 0, 17, 0], [0.3, 0, 0, 0, 5, 9, 2], [0.5, 0, 0, 2, 9, 13, 3], [0.8, 0, 0, 3, 5, 13, 1], [1.2, 0, 0, 1, 0, 6, 0]],
    tete: [[0, 0, 0, 0, 1], [0.2, 0, 4, 0, 1], [0.32, 20, 19, 7, 0.35], [0.6, 24, 21, 8, 0.3], [0.8, 6, 5, 2, 0.8], [1.1, 0, 0, 0, 1]],
    a: [[0, 17, 20, 40, 36, 0], [0.4, 20, 26, 50, 40, 0]], b: [[0, 17, 20, 40, 36, 0], [0.4, 20, 26, 50, 40, 0]],
    mainA: { ou: 'devantDessus', k: [[0, 1], [0.84, 1], [1.2, 0]] }, mainB: { ou: 'devantDessous', k: [[0, 1], [0.8, 1], [1.16, 0]] }, doigts: [[0, 0.15, 0.1, 0, 0], [0.3, 0.45, 0.4, 0, 0], [1, 0, 0, 0, 0]],
  },
  // ── ceux qui l'ont pris ──
  tete: { // les deux mains sur la tête, puis elles retombent
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.5, 0, 0.005, 0, 0, -5, 0], [2.1, 0, 0.005, 0, 0, -2, 0], [2.7, 0.004, 0, 2, 0, 13, 0]], tete: [[0, 0, 0, 0, 0.8], [0.5, 0, -6, 0, 0.35], [1.9, 0, 4, 0, 0.35], [2.6, 0, 24, 0, 0.1]],
    a: [[0, 24, 20, 60, 10, 0], [0.24, 84, 44, 110, 0, 0], [0.46, 112, 22, 138, 0, 0], [1.86, 110, 22, 138, -20, 0], [2.12, 72, 30, 120, -60, 0], [2.4, 34, 30, 104, -40, 0], [2.66, 20, 18, 54, -10, 0], [2.92, 13, 6, 18, 6, 0]], b: [[0, 24, 20, 60, 10, 0], [0.28, 84, 44, 110, 0, 0], [0.52, 112, 22, 138, 0, 0], [1.94, 110, 22, 138, -20, 0], [2.22, 72, 30, 120, -60, 0], [2.5, 34, 30, 104, -40, 0], [2.76, 20, 18, 54, -10, 0], [3.02, 13, 6, 18, 6, 0]],
    mainA: { ou: 'crane', k: [[0.12, 0], [0.42, 1], [1.84, 1], [2.32, 0]] }, mainB: { ou: 'crane', k: [[0.16, 0], [0.48, 1], [1.92, 1], [2.42, 0]] }, doigts: [[0, 0, 0, 0, 0], [0.3, -0.6, -0.6, 0, 0], [2.4, 0, 0, 0, 0]], foulee: { a: 0.15, b: 0.15, dos: 0.4, saute: 0 },
  },
  hanches: { // les mains sur les hanches, il regarde l'herbe
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.6, 0.004, 0, 2, 0, 9, 2], [1.8, 0.004, 0, 2, 0, 12, -2]], tete: [[0, 0, 0, 0, 0.8], [0.5, 0, 8, 0, 0.6], [1.2, 6, 27, 3, 0.1], [2.4, -8, 24, -3, 0.1]],
    a: [[0, 22, 6, 44, 6, 0], [0.4, 46, -16, 84, 20, 0]], b: [[0, 22, 6, 44, 6, 0], [0.48, 46, -16, 84, 20, 0]],
    mainA: { ou: 'hanche', k: [[0.12, 0], [0.46, 1]] }, mainB: { ou: 'hanche', k: [[0.18, 0], [0.56, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.4, -0.2, -0.2, 0, 0]], foulee: { a: 0.1, b: 0.1, dos: 0.4, saute: 0 },
  },
  depit: { // un bras qui jette tout par terre, la tête qui fait non, puis les mains sur les hanches
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.18, 0, 0, 0, 10, -3, 0], [0.36, 0.02, 0, 5, -12, 17, 0], [0.7, 0.006, 0, 2, 0, 9, 0], [2, 0.004, 0, 2, 0, 11, 0]], tete: [[0, 0, 0, 0, 0.8], [0.36, 0, 12, 0, 0.4], [0.9, 0, 17, 0, 0.1], [2.2, 0, 22, 0, 0.1]],
    a: [[0, 24, 10, 60, 10, 0], [0.18, 76, 62, 74, 0, 0], [0.33, 40, 16, 12, 0, 0], [0.5, 22, -12, 10, 0, 0], [1.3, 16, 4, 20, 6, 0], [1.8, 46, -16, 84, 20, 0]], b: [[0, 20, 6, 40, 8, 0], [0.33, 26, -10, 34, 6, 0], [1.3, 16, 4, 20, 6, 0], [1.9, 46, -16, 84, 20, 0]],
    mainA: { ou: 'hanche', k: [[1.4, 0], [1.75, 1]] }, mainB: { ou: 'hanche', k: [[1.5, 0], [1.86, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.15, -0.6, 0, 0, 0], [0.5, 0, 0, 0, 0]], foulee: { a: 0.3, b: 0.3, dos: 0.4, saute: 0 },
    vie(X, t) { X.hl += 15 * lisse((t - 0.55) / 0.2) * (1 - lisse((t - 1.7) / 0.3)) * Math.sin(TAU * 1.05 * (t - 0.55)); },
  },
  genouxMains: { // plié, les mains sur les genoux
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.6, 0.13, 0.16, 34, 0, 60, 0], [1.6, 0.135, 0.165, 35, 3, 63, 2], [2.8, 0.13, 0.16, 34, -2, 60, -1]], tete: [[0, 0, 0, 0, 0.8], [0.6, 0, 58, 0, 0], [1.6, 4, 44, 0, 0], [2.8, 0, 60, 0, 0]],
    a: [[0, 22, 6, 44, 6, 0], [0.5, 20, 62, 16, 0, 0]], b: [[0, 22, 6, 44, 6, 0], [0.55, 20, 62, 16, 0, 0]],
    mainA: { ou: 'genou', k: [[0.2, 0], [0.55, 1]] }, mainB: { ou: 'genou', k: [[0.24, 0], [0.6, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.4, -0.3, -0.3, 0, 0]], arret: true,
  },
};

const OS = ['spine', 'spine1', 'spine2', 'neck', 'head', 'leftshoulder', 'leftarm', 'leftforearm', 'lefthand', 'rightshoulder', 'rightarm', 'rightforearm', 'righthand'], DOS = 3, BRAS = 5;
// ce qui se résorbe d'une attitude à l'autre : le tronc, la tête, les bras (gauche, droite), les doigts
const CLES = ['h', 'x', 'z', 'bt', 'br', 'tl', 'tt', 'tr', 'hl', 'ht', 'hr', 'og', 'dg', 'cg', 'eg', 'ug', 'od', 'dd', 'cd', 'ed', 'ud', 'fg', 'fd', 'ig', 'id', 'dos', 'lib', 'lg', 'ld'];
const vide = () => Object.fromEntries(CLES.map((k) => [k, 0]));
/**
 * (24/12) La taille de sa tête par rapport à celle sur laquelle ces gestes ont été posés : son os la porte (joueur-sculpte.js). Une main sur le
 * crâne, le front ou la nuque suit donc la tête quand on la redessine (elle flottait à deux centimètres au-dessus de la nouvelle).
 */
const TETE = 1.04;
export const tailleTete = (o) => (o ? o.scale.x / TETE : 1);
/** (24/12) Le berceau va et vient : + à sa gauche ; tous au même instant (sim/fete.js). */
const balance = (t) => lisse((t - 0.3) / 0.45) * Math.sin(TAU * 0.66 * (t - 0.3));

/**
 * fiches : d'autres attitudes, en plus de celles d'ici (les réactions d'un gardien, rendu/gardien-*.js) ; bassin : faux si personne ne
 * repose les pieds après (un gardien : ses jambes viennent de son clip), le bassin ne bouge alors pas.
 * maj(e, dt, I) ; e : rendu/etat.js (humeur : { nom, age, c, autre }) ; I : { tete: { lacet, tangage } (là où il regarde), libre (0 : un
 * geste l'occupe), pieds [Vector3] (ses chevilles à l'image d'avant, dans le monde), vers (ce qu'il montre : une direction du monde, ou
 * null) }. Rend l'état (k : son poids ; doigts, index), ou null.
 * prendre(e.prend, dt) : ensuite, le buteur et ceux qui l'ont rejoint.
 */
export function creerGestuelle(perso, { fiches = null, bassin = true } = {}) {
  const TOUTES = fiches ? { ...ATTITUDES, ...fiches } : ATTITUDES;
  const pose = creerPose(perso); if (!pose) return null;
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), P = poseNeuve(); P.tel = true;
  const os = OS.map((n) => perso.rig.bones.get(n)?.obj ?? null), q0 = os.map(Q), q1 = Q();
  const X = vide(), avant = vide(), dec = vide(), decV = vide(), affX = vide(), affV = vide();
  const A = {}; // (la fiche, vue du côté c, puis rangée à gauche et à droite)
  const mains = [0, 1].map(() => ({ ou: null, w: 0, v: 0, r: 1, f: 0, c: 0, qui: null })); // (r : de combien elle l'atteint ; f : posée sur son flanc ; c, qui : sur un voisin)
  const S = { k: 0, kV: 0, nom: null, c: 1, bas: 0, doigts: [0, 0], index: [0, 0], forme: null, formeK: 0, formeDe: null }, jambes = [0, 1].map(() => ({ A: V(), K: V(), q: Q() }));
  let F = null, c = 1, t = 0, tDec = 9, t0 = null, autre = null, temps = 0, regard = 1, versB = 0, versT = 0;
  const kM = pose.tailleMain; // (25/12) ses mains ont rapetissé (joueur-sculpte.js) : du poignet à la paume et au bout des doigts, tout se compte à leur taille
  // les endroits du corps
  const H = V(), G = V(), D = V(), C = V(), N = V(), d = V(), pole = V(), M = V(), w = V(), RT = Q(), RH = Q(), RB = Q(), qM = Q(), av = V(), la = V(), montre = V(), C1 = V(), N1 = V(), d1 = V(), M1 = V(), p1 = V(), qM1 = Q();

  /** Un point de sa tête (m, vu d'elle), mis à sa taille et rangé dans C. */
  const surTete = (x, y, z) => { pose.lieu('head', H); return C.set(x, y, z).multiplyScalar(tailleTete(os[OS.indexOf('head')])).applyQuaternion(RH).add(H); };
  /** Une main posée à plat : la paume en C sur une surface tournée vers N (dehors), les doigts vers d. */
  function aPlat(i) { d.normalize(); N.normalize(); M.copy(C).addScaledVector(N, 0.026 * kM).addScaledVector(d, -0.082 * kM); w.copy(N).negate(); pose.mainVers(i, d, w, qM); }
  /** Les épaules et le dos de l'autre, vus d'ici : G et D ses épaules, av devant lui. Rend false s'il n'est pas là. */
  function lAutre(q = autre) {
    const b = q?.rig?.bones; if (!b) return false;
    b.get('leftarm').obj.getWorldPosition(G); b.get('rightarm').obj.getWorldPosition(D); pose.duMonde(G); pose.duMonde(D);
    b.get('head').obj.getWorldPosition(H); pose.duMonde(H);
    la.copy(G).sub(D).normalize(); av.crossVectors(la, w.set(0, 1, 0)).normalize(); return true; // (la : vers sa gauche ; av : devant lui)
  }
  /** (26/12) Ma main i sur une épaule X, vers son cou (H) de ce que dit cou : la paume à 45° derrière, les doigts par-dessus. */
  function agrippe(i, X, cou) {
    pose.lieu(i ? 'rightarm' : 'leftarm', w); d.copy(X).sub(w).setY(0).normalize(); // (d : de mon épaule à la sienne)
    C.copy(X).lerp(H, cou); C.y = X.y + 0.035; C.addScaledVector(d, -0.06); N.set(0, 0.72, 0).addScaledVector(d, -0.69); d.multiplyScalar(0.72); d.y = 0.69;
  }
  const CIBLES = {
    /** Les doigts croisés sur le haut du crâne. */
    crane(i, sg) {
      surTete(sg * 0.055, 0.243, -0.02); N.set(sg * 0.38, 0.9, -0.18).applyQuaternion(RH); d.set(-sg * 0.78, 0.3, -0.42).applyQuaternion(RH);
      aPlat(i); pole.set(sg * 1, -0.15, 0.3).applyQuaternion(RT); return true;
    },
    /** La main en cornet derrière l'oreille. */
    oreille(i, sg) {
      surTete(sg * 0.112, 0.115, -0.02); d.set(-sg * 0.1, 0.94, -0.18).applyQuaternion(RH).normalize(); N.set(sg * 0.5, 0.1, -0.86).applyQuaternion(RH).normalize();
      aPlat(i); pole.set(sg * 0.95, -0.55, 0.25).applyQuaternion(RT); return true;
    },
    /**
     * (25/12) L'index debout sur les lèvres, du menton au bout du nez : le dos de la main vers nous et de son côté, l'avant-bras vient d'en bas.
     * L'index tendu ne suit pas tout à fait la main : il penche de 20° vers la paume, sa racine est à 10 cm du poignet, du côté du pouce (INDEX).
     */
    levres(i, sg) {
      surTete(0, 0.03, 0.15); w.set(-sg * 0.15, 0.93, 0.31).applyQuaternion(RH).normalize(); C.addScaledVector(w, -INDEX.levres * kM);
      N.set(-sg * 0.72, 0.1, -0.68).applyQuaternion(RH); N.addScaledVector(w, -N.dot(w)).normalize();
      d.copy(w).multiplyScalar(INDEX.cos).addScaledVector(N, -INDEX.sin); N.multiplyScalar(INDEX.cos).addScaledVector(w, INDEX.sin); // (d, N : la main ; w : l'index)
      w.crossVectors(d, N).multiplyScalar(-sg); M.copy(C).addScaledVector(d, -INDEX.racine[0] * kM).addScaledVector(N, -INDEX.racine[1] * kM).addScaledVector(w, -INDEX.racine[2] * kM); // (w : vers le pouce)
      pose.mainVers(i, d, N, qM); pole.set(sg * 0.75, -0.9, 0.2).applyQuaternion(RT); return true;
    },
    /** La main levée à côté de la tête, la paume devant, les doigts vers le ciel. */
    leve(i, sg) {
      pose.lieu(i ? 'rightarm' : 'leftarm', H); const q = 0.02 * Math.sin(TAU * 1.3 * t);
      M.set(sg * (0.17 + q), 0.13, 0.23).applyQuaternion(RT).add(H); d.set(sg * 0.12, 0.97, 0.12).applyQuaternion(RT).normalize(); N.set(sg * 0.12, -0.1, 1).applyQuaternion(RT).normalize();
      pose.mainVers(i, d, N, qM); pole.set(sg * 0.7, -0.75, -0.1).applyQuaternion(RT); return true;
    },
    /** Le revers de la main sur le front : la paume dehors, elle glisse de l'autre tempe vers la sienne. */
    front(i, sg) {
      const x = -0.045 + 0.1 * lisse((t - 0.36) / 0.46); surTete(sg * x, 0.178, 0.112 - 2.6 * x * x); N.set(sg * x * 3.4, 0.22, 0.95).applyQuaternion(RH).normalize();
      d.set(-sg * 0.92, 0.3, 0.1 - 2.2 * x).applyQuaternion(RH).normalize();
      M.copy(C).addScaledVector(N, 0.022 * kM).addScaledVector(d, -0.05 * kM); pose.mainVers(i, d, N, qM); pole.set(sg * 0.85, -0.2, 0.5).applyQuaternion(RT); return true;
    },
    hanche(i, sg) {
      pose.lieu('hips', H); C.set(sg * 0.168, 0.05, -0.005).applyQuaternion(RB).add(H); N.set(sg * 1, 0.12, 0).applyQuaternion(RB); d.set(-sg * 0.12, -0.42, 0.9).applyQuaternion(RB);
      aPlat(i); pole.set(sg * 0.9, 0.05, -0.55).applyQuaternion(RT); return true;
    },
    coeur(i) {
      pose.lieu('leftarm', G); pose.lieu('rightarm', D); C.set(0.07, -0.115, 0.128).applyQuaternion(RT).addScaledVector(G, 0.5).addScaledVector(D, 0.5);
      N.set(0.12, 0.05, 1).applyQuaternion(RT); d.set(i ? 0.93 : -0.3, 0.3, i ? 0 : 0.2).applyQuaternion(RT); aPlat(i); pole.set(i ? -0.8 : 0.8, -0.75, 0.2).applyQuaternion(RT); return true;
    },
    /** Le même, frappé deux fois : la main s'en éloigne entre les deux. */
    coeurFrappe(i) {
      CIBLES.coeur(i); const x = t < 1.2 ? Math.max(0, Math.sin(clamp((t - 0.3) / 0.3, 0, 1) * Math.PI), Math.sin(clamp((t - 0.66) / 0.24, 0, 1) * Math.PI) * 0.6) : 0;
      M.add(w.set(-0.04, 0.02, 0.15).applyQuaternion(RT).multiplyScalar(x)); return true;
    },
    croiseDessus(i, sg) { return croise(i, sg, 0.012, -0.196, 0.212, 0.14); },
    croiseDessous(i, sg) { return croise(i, sg, 0.012, -0.252, 0.166, -0.06); },
    /** (24/12) Devant lui, en bas : une main sur l'autre, les doigts vers l'herbe. Le mur d'un coup franc. */
    devantDessus(i, sg) { return devant(i, sg, 0.03); },
    devantDessous(i, sg) { return devant(i, sg, 0); },
    applaudit(i, sg) {
      pose.lieu('leftarm', G); pose.lieu('rightarm', D); const e = 0.5 - 0.5 * Math.cos(TAU * 3.1 * t), q = 0.012 + 0.13 * e * e;
      M.set(sg * (q + 0.03 * kM), -0.09 + 0.02 * e, 0.27).applyQuaternion(RT).addScaledVector(G, 0.5).addScaledVector(D, 0.5);
      d.set(-sg * (i === (c > 0 ? 0 : 1) ? 0.35 : 0.05), 0.72, 0.62).applyQuaternion(RT).normalize(); w.set(-sg, 0, i === (c > 0 ? 0 : 1) ? -0.2 : 0.1).applyQuaternion(RT); pose.mainVers(i, d, w, qM);
      pole.set(sg * 0.6, -0.9, 0).applyQuaternion(RT); return true;
    },
    /**
     * (24/12) Sur la nuque, les doigts de l'autre côté : elle masse. La main mène, le coude suit : elle monte devant l'épaule, passe à côté
     * de l'oreille, contourne la tête et se pose derrière ; au retour, le même chemin. (Le coude en premier, c'était une aile de poulet.)
     */
    nuque(i, sg) {
      const e = lisse((t - 0.28) / 0.36) * (1 - lisse((t - 1.66) / 0.36)), x = e * Math.sin(TAU * 1.5 * t), A = (62 + 112 * e) * DEG, r = 0.185 - 0.1 * e + 0.022 * Math.sin(Math.PI * e);
      surTete(sg * (r * Math.sin(A) + 0.012 * x), 0.028 + 0.01 * x + 0.035 * (1 - e), r * Math.cos(A));
      N.set(sg * Math.sin(A), 0.12 * e, Math.cos(A)).applyQuaternion(RH); d.set(-sg * (0.12 + 0.83 * e), 0.9 - 0.66 * e, -0.42 + 0.37 * e).applyQuaternion(RH); d.addScaledVector(N, -d.dot(N) / N.lengthSq());
      aPlat(i); pole.set(sg * (0.55 + 0.35 * e), -0.8 + 0.92 * e, 0.45).applyQuaternion(RT); return true;
    },
    /** (24/12) Le haut de sa chaussette, sur la jambe du côté c : une main dehors, l'autre dedans, qui tirent deux fois. */
    chaussette(i, sg, I) {
      const L = c > 0 ? 0 : 1, l = L ? -1 : 1, A0 = I.pieds?.[L]; if (!A0) return false;
      pose.lieu(L ? 'rightupleg' : 'leftupleg', H); pose.duMonde(D.copy(A0)); pose.genou(L, H, D, pole.set(l * 0.22, 0, 1), G); // (G : le genou ; D : la cheville)
      const tire = Math.max(0, Math.sin(clamp((t - 0.74) / 0.27, 0, 1) * Math.PI), Math.sin(clamp((t - 1.06) / 0.27, 0, 1) * Math.PI)), dehors = i === L ? l : -l;
      d.copy(D).sub(G).normalize(); w.set(0, 0, 1).addScaledVector(d, -d.z).normalize(); // (d : le long du tibia ; w : devant lui)
      C.copy(G).addScaledVector(d, 0.145 - 0.05 * tire); N.set(dehors, 0, 0).addScaledVector(w, 0.45); N.addScaledVector(d, -N.dot(d)).normalize(); C.addScaledVector(N, 0.05);
      d.addScaledVector(w, 0.3); aPlat(i); pole.set(sg * 0.6, 0.25, -0.75); return true;
    },
    /** Juste au-dessus du genou, le pouce vers l'intérieur. */
    genou(i, sg, I) {
      const A0 = I.pieds?.[i]; if (!A0) return false;
      pose.lieu(i ? 'rightupleg' : 'leftupleg', H); pose.genou(i, H, pose.duMonde(C.copy(A0)), pole.set(sg * 0.22, 0, 1), G);
      C.copy(G).lerp(H, 0.2); N.copy(H).sub(G).normalize(); w.set(0, 0, 1).addScaledVector(N, -N.z).normalize(); C.addScaledVector(w, 0.062); d.copy(N).negate().addScaledVector(w, 0.12); d.x += sg * 0.12; N.copy(w);
      aPlat(i); pole.set(sg * 0.85, 0.35, -0.2); return true;
    },
    /** (24/12) La moitié d'un cœur : les doigts montent et se courbent vers ceux de l'autre main, les pouces se touchent en bas ; il nous le tend. */
    faitCoeur(i, sg) {
      const u = lisse((t - 0.5) / 0.26), h = 0.05 * lisse((t - 1.2) / 0.4); pose.lieu('leftarm', G); pose.lieu('rightarm', D);
      M.set(sg * 0.12 * kM, -0.2 + 2 * h, 0.27 + 0.1 * u - 0.03 * lisse((t - 1) / 0.4)).applyQuaternion(RT).addScaledVector(G, 0.5).addScaledVector(D, 0.5);
      d.set(-sg * 0.34, 0.94, 0.04).applyQuaternion(RT).normalize(); N.set(-sg * 0.94, -0.34, 0.02).applyQuaternion(RT).normalize(); pose.mainVers(i, d, N, qM); pole.set(sg * 0.85, -1, -0.12).applyQuaternion(RT); return true;
    },
    /** (25/12) De combien il l'a manqué : une main de chaque côté de l'écart, la paume vers l'autre ; elles battent deux fois et se rapprochent. */
    aCa(i, sg) {
      const bat = Math.max(0, Math.sin(clamp((t - 0.42) / 0.25, 0, 1) * Math.PI), Math.sin(clamp((t - 0.86) / 0.25, 0, 1) * Math.PI)), e = 0.21 - 0.1 * lisse((t - 0.6) / 0.35); pose.lieu('leftarm', G); pose.lieu('rightarm', D);
      M.set(sg * (0.5 * e + 0.028 * kM), -0.2 - 0.045 * bat, 0.27).applyQuaternion(RT).addScaledVector(G, 0.5).addScaledVector(D, 0.5);
      d.set(-sg * 0.06, 0.42, 0.9).applyQuaternion(RT).normalize(); N.set(-sg, 0.02, 0).applyQuaternion(RT).normalize(); pose.mainVers(i, d, N, qM); pole.set(sg * 0.55, -0.95, -0.1).applyQuaternion(RT); return true;
    },
    /** (25/12) Une main sur chaque joue, les doigts jusqu'au front ; elles glissent vers le menton. */
    visage(i, sg) {
      const u = lisse((t - 1.05) / 0.42); surTete(sg * (0.047 + 0.006 * u), 0.082 - 0.052 * u, 0.113 - 0.008 * u);
      N.set(sg * 0.42, 0.06 - 0.12 * u, 0.9).applyQuaternion(RH); d.set(-sg * 0.16, 0.97, 0.02).applyQuaternion(RH); aPlat(i); pole.set(sg * 0.6, -0.95, 0.3).applyQuaternion(RT); return true;
    },
    /** (25/12) Le poing tendu vers celui qu'il remercie (I.vers), le pouce en l'air : le dos de la main dehors. */
    pouceVers(i, sg, I) {
      if (!I.vers) return false;
      pose.lieu(i ? 'rightarm' : 'leftarm', H); C.set(montre.x, 0, montre.z).normalize(); C.x += sg * Math.max(0, 0.35 - sg * C.x); C.normalize(); // (pas en travers de lui)
      M.copy(C).multiplyScalar(0.43).add(H); M.y += 0.02 + 0.03 * lisse((t - 0.3) / 0.25);
      d.copy(C).multiplyScalar(0.86); d.x -= sg * 0.3; d.y = 0.34; d.normalize(); N.set(-sg, 0.05, sg * 0.1); N.addScaledVector(d, -N.dot(d)).normalize(); pose.mainVers(i, d, N, qM); pole.set(sg * 0.6, -0.95, -0.2).applyQuaternion(RT); return true;
    },
    /** (24/12) Les deux mains l'une contre l'autre, sous la joue du côté c : celle de l'autre côté contre elle, par le dos de la main. */
    oreiller(i, sg) {
      const k = c > 0 ? 1 : -1, loin = i === (c > 0 ? 0 : 1); surTete(k * (0.1 + (loin ? 0.032 * kM : 0)), 0.046, 0.05); d.set(-k * 0.04, 0.76, -0.64).normalize(); N.set(loin ? -k : k, 0.05, 0.1).normalize();
      M.copy(d).multiplyScalar(-0.095 * kM).applyQuaternion(RH).add(C); d.addScaledVector(N, -0.175).applyQuaternion(RH).normalize(); N.applyQuaternion(RH);
      pose.mainVers(i, d, N, qM); pole.set(loin ? sg * 0.7 : k * 0.25, -0.95, 0.35).applyQuaternion(RT); return true;
    },
    /** (24/12) Du plat de la main sur l'autre épaule, du cou vers le bras, deux fois ; elle revient par au-dessus. */
    epousse(i, sg) {
      const t1 = i === (c > 0 ? 0 : 1) ? 0.34 : 1.38, x = clamp((t - t1) / 0.29, 0, 1.999), f = x - Math.floor(x), va = f < 0.55, u = va ? lisse(f / 0.55) : 1 - lisse((f - 0.55) / 0.45), y = va ? 0 : 0.05 * Math.sin(Math.PI * (f - 0.55) / 0.45);
      pose.lieu(i ? 'leftarm' : 'rightarm', H); C.set(sg * (0.07 - 0.12 * u), 0.068 - 0.028 * u + y, 0.012).applyQuaternion(RT).add(H);
      N.set(-sg * 0.3 * u, 1, 0.12).applyQuaternion(RT); d.set(-sg * 0.92, 0.02 - 0.3 * u, -0.34).applyQuaternion(RT); aPlat(i); pole.set(sg * 0.1, -0.35, 1).applyQuaternion(RT); return true;
    },
    /** (24/12) Le coude en l'air, la main passe derrière l'épaule et l'index descend vers son nom ; deux coups. */
    nomDos(i, sg) {
      const x = 0.022 * Math.max(0, Math.sin(TAU * 1.7 * clamp(t - 0.62, 0, 1.18))); pose.lieu('leftarm', G); pose.lieu('rightarm', D); d.set(-sg * 0.42, -0.88, -0.1).normalize();
      M.set(sg * 0.172 + d.x * x, 0.115 + d.y * x, -0.112).applyQuaternion(RT).addScaledVector(G, 0.5).addScaledVector(D, 0.5); d.applyQuaternion(RT); N.set(0, -0.12, 1).applyQuaternion(RT);
      pose.mainVers(i, d, N, qM); pole.set(sg * 0.55, 0.8, 0.3).applyQuaternion(RT); return true;
    },
    /** (24/12) L'avant-bras couché devant le ventre, la paume au ciel ; les deux se balancent ensemble. */
    berce(i, sg) {
      const s = balance(t), loin = i === (c > 0 ? 0 : 1); pose.lieu('leftarm', G); pose.lieu('rightarm', D);
      M.set(sg * 0.03 + 0.075 * s, -0.315 + 0.045 * s * s, loin ? 0.305 : 0.24).applyQuaternion(RT).addScaledVector(G, 0.5).addScaledVector(D, 0.5);
      d.set(-sg * 0.97, 0.08 - sg * 0.2 * s, 0.12).applyQuaternion(RT).normalize(); N.set(-0.2 * s, 1, -0.12).applyQuaternion(RT).normalize(); pose.mainVers(i, d, N, qM); pole.set(sg * 0.9, -0.55, -0.12).applyQuaternion(RT); return true;
    },
    /** Dans son dos, sur l'omoplate la plus loin. */
    sonDos(i) {
      if (!lAutre()) return false;
      const g = w.copy(G).add(D).multiplyScalar(0.5).dot(la) > 0 ? -1 : 1; // (de quel côté de lui je suis : je suis à l'origine ; g > 0 : il me présente sa gauche)
      C.copy(G).add(D).multiplyScalar(0.5).addScaledVector(la, -g * 0.07).addScaledVector(av, -0.125); C.y -= 0.07 + 0.012 * Math.max(0, Math.sin(TAU * 2.3 * t));
      N.copy(av).negate(); d.copy(la).multiplyScalar(-g); d.y += 0.25; aPlat(i); pole.set(0, -0.7, 0).addScaledVector(av, -0.7); return true;
    },
    /**
     * Sur son épaule, par derrière. (26/12) La paume sur le haut du dos de l'épaule, les doigts par-dessus, l'avant-bras vient d'en bas : à plat
     * au-dessus, la main montait devant mon propre visage. Un copain le tient déjà de ce côté-là, la tête contre la sienne : la main va sur
     * l'épaule de ce copain, la plus près de moi.
     */
    sonEpaule(i) {
      if (!lAutre()) return false;
      agrippe(i, i ? D : G, 0.26); pole.set(0, -1, 0).addScaledVector(la, i ? -0.35 : 0.35);
      const v = mains[i]; if (v.c > 0.004) { C1.copy(C); N1.copy(N).normalize(); d1.copy(d).normalize(); if (lAutre(v.qui)) {
        const u = lisse(v.c); agrippe(i, Math.hypot(G.x, G.z) < Math.hypot(D.x, D.z) ? G : D, 0.1);
        C.lerp(C1, 1 - u); C.y += 0.05 * Math.sin(Math.PI * u); N.normalize().lerp(N1, 1 - u); d.normalize().lerp(d1, 1 - u); pole.x += (i ? -0.5 : 0.5) * u;
      } else { C.copy(C1); N.copy(N1); d.copy(d1); } }
      aPlat(i); return true;
    },
    /** Sur le crâne, du côté d'où je viens, et la main frotte sans le quitter (23/12 : le coude en bas ; levé, il me cachait le visage). */
    saTete(i, sg) {
      if (!lAutre()) return false;
      const x = Math.sin(TAU * 2.4 * t); w.copy(H).multiplyScalar(-1).setY(0).normalize(); // (d'où je viens)
      N.copy(w).multiplyScalar(0.7).addScaledVector(av, -0.12 + 0.2 * x); N.y += 0.68; N.normalize();
      const k = tailleTete(autre.rig.bones.get('head').obj); C.copy(H).addScaledVector(N, 0.112 * k); C.y += 0.128 * k; d.copy(w).multiplyScalar(-0.62).addScaledVector(av, 0.16); d.y += 0.74; d.addScaledVector(N, -d.dot(N)); aPlat(i);
      pole.set(sg * 0.45, -0.95, 0.1); return true;
    },
    /**
     * Sa main dans la sienne, les pouces en haut, comme au bras de fer : à mi-chemin des deux épaules droites (chacun trouve le même
     * endroit), à hauteur de poitrine ; elles se secouent une fois, puis montent entre les deux bustes.
     */
    saMain(i) {
      if (!lAutre()) return false;
      pose.lieu(i ? 'rightarm' : 'leftarm', w); const O = i ? D : G, serre = lisse((t - 0.55) / 0.4) * (1 - lisse((t - 1.7) / 0.35));
      d.copy(O).sub(w).setY(0).normalize(); C.copy(O).add(w).multiplyScalar(0.5); C.y -= 0.27 - 0.07 * serre + 0.025 * Math.sin(TAU * 2.6 * clamp(t - 0.42, 0, 0.39));
      // (la paume vers la sienne : à gauche de l'axe pour la main droite)
      N.set(-d.z, 0, d.x).multiplyScalar(i ? 1 : -1); d.multiplyScalar(0.62 - 0.4 * serre); d.y = 0.72; aPlat(i); pole.set(i ? -0.75 : 0.75, -0.9, -0.1); return true;
    },
    /** Dans son dos, de face : par-dessus son bras, à plat entre les omoplates ; deux tapes. */
    sonDosFace(i) {
      if (!lAutre()) return false;
      const x = t > 0.9 && t < 1.62 ? Math.max(0, Math.sin(TAU * 2.8 * (t - 0.9))) : 0;
      C.copy(G).add(D).multiplyScalar(0.5).addScaledVector(la, i ? 0.05 : -0.05).addScaledVector(av, -0.128 - 0.05 * x); C.y -= 0.12;
      N.copy(av).negate(); d.copy(la).multiplyScalar(i ? -1 : 1); d.y += 0.12; aPlat(i); pole.set(i ? -0.9 : 0.9, 0.05, -0.2); return true;
    },
    /** (23/12, l'arbitre) Le sifflet aux lèvres, tenu du bout des doigts : la main vient d'en bas, de son côté (SIFFLET). */
    bouche(i, sg) {
      const B = SIFFLET; pose.lieu('head', H); d.set(-sg * B.doigts[0], B.doigts[1], B.doigts[2]).applyQuaternion(RH).normalize(); N.set(-sg * B.paume[0], B.paume[1], B.paume[2]).applyQuaternion(RH);
      N.addScaledVector(d, -N.dot(d)).normalize(); M.crossVectors(d, N).multiplyScalar(sg * B.pince[2]).addScaledVector(d, -B.pince[0]).addScaledVector(N, -B.pince[1]).multiplyScalar(kM).add(H);
      w.set(0, B.levres[1], B.levres[2] + B.long).applyQuaternion(RH); M.add(w);
      pose.mainVers(i, d, N, qM); pole.set(sg * 0.72, -0.9, 0.12).applyQuaternion(RT); return true;
    },
    /** (23/12, l'arbitre) Le bras tendu vers ce qu'il montre, la paume de côté, le coude jamais bloqué. */
    pointe(i, sg, I) {
      if (!I.vers) return false;
      // (l'épaule ne va pas derrière le dos : passé 115°, le bras s'arrête là)
      const l = Math.hypot(montre.x, montre.z), a = clamp(Math.atan2(montre.x * sg, montre.z), -40 * DEG, 115 * DEG), P = pose.bras[i];
      d.set(sg * l * Math.sin(a), montre.y, l * Math.cos(a)); pose.lieu(i ? 'rightarm' : 'leftarm', H); M.copy(H).addScaledVector(d, 0.982 * (P.l1 + P.l2));
      N.set(0, -0.8, 0.6); pose.mainVers(i, d, N, qM); pole.set(sg * 0.15, -1, -0.45).applyQuaternion(RT); return true;
    },
    /** Sur sa poitrine, un peu plus loin que le milieu. */
    saPoitrine(i) {
      if (!lAutre()) return false;
      w.copy(G).add(D).multiplyScalar(0.5); C.copy(w); w.setY(0).normalize(); // (vers lui)
      C.addScaledVector(av, 0.128).addScaledVector(w, 0.015); C.y -= 0.085 + 0.01 * Math.sin(TAU * 1.9 * t); N.copy(av); N.y += 0.12; d.copy(w); d.y += 0.28; aPlat(i); pole.set(0, -0.85, 0).addScaledVector(av, 0.45); return true;
    },
  };
  /** Une main au bas du ventre, à z de plus devant ; elle suit le buste plus que le bassin : un bras n'est pas si long. */
  function devant(i, sg, z) {
    pose.lieu('hips', H); C.set(sg * 0.012, 0.055, 0.118 + z).applyQuaternion(RB).add(H); N.set(sg * 0.12, 0.05, 1).applyQuaternion(RB); d.set(-sg * 0.5, -0.86, 0.02).applyQuaternion(RB);
    aPlat(i); pole.set(sg * 0.9, -0.1, -0.42).applyQuaternion(RT); return true;
  }
  /**
   * (26/12) Une main ne va pas chercher son partenaire de l'autre côté de sa propre tête, ni derrière son dos : l'autre a tourné, il le lâche.
   * (Il lui frottait la tête de la gauche, l'autre passait à sa droite, et son bras lui traversait le cou pendant une seconde et demie.) La
   * paume en M, vue de l'épaule et du buste : à hauteur du visage, 30 à 58° en travers ; devant la poitrine, le bras passe, jusqu'à 100°.
   */
  function aPortee(i, sg) {
    pose.lieu(i ? 'rightarm' : 'leftarm', w); w.sub(M).negate().applyQuaternion(q1.copy(RT).invert());
    const a = Math.atan2(w.x * sg, w.z), l0 = 30 * DEG + 44 * DEG * lisse(clamp((-0.02 - w.y) / 0.15, 0, 1));
    return (1 - lisse(clamp((-a - l0) / (27 * DEG), 0, 1))) * (1 - lisse(clamp((a - 120 * DEG) / (25 * DEG), 0, 1)));
  }
  /**
   * (26/12) L'endroit qu'elle tenait a tourné hors de portée : la main glisse sur le flanc de celui qu'il serre, de mon côté, l'avant-bras le long
   * de ses côtes. (Avant : le bras retombait, raide, contre le dos du buteur.) u : de l'endroit voulu (0) au flanc (1), en passant devant.
   */
  function flanc(i, sg, u) {
    if (!lAutre()) return false;
    M1.copy(M); qM1.copy(qM); p1.copy(pole);
    w.copy(G).add(D).multiplyScalar(0.5); d.copy(w).setY(0).normalize(); N.set(d.z * sg, 0, -d.x * sg); // (w : entre ses épaules ; d : de moi à lui ; N : mon côté)
    const l = Math.hypot(0.165 * N.dot(la), 0.125 * N.dot(av)), p = Math.hypot(0.165 * d.dot(la), 0.125 * d.dot(av));
    C.copy(w).addScaledVector(N, l * 0.94).addScaledVector(d, -p * 0.4); C.y -= 0.3; C1.copy(d);
    N.addScaledVector(d, -0.35); d.addScaledVector(N, 0.3); d.y = 0.3; aPlat(i); pole.set(sg * 0.6, -0.8, -0.35);
    M.lerp(M1, 1 - u).addScaledVector(C1, -0.1 * Math.sin(Math.PI * u)); qM.slerp(qM1, 1 - u); pole.lerp(p1, 1 - u); return true;
  }
  /** Le bras d'une main qui l'a lâché pour de bon retombe le long du corps [ouvert, devant, coude, dedans, tourne], en degrés. */
  const BAISSE = { o: 13, d: 6, c: 30, e: 14, u: 0 };
  /** Un avant-bras en travers de la poitrine, la main sur l'autre bras. */
  function croise(i, sg, x, y, z, haut) {
    pose.lieu('leftarm', G); pose.lieu('rightarm', D); M.set(sg * x, y, z).applyQuaternion(RT).addScaledVector(G, 0.5).addScaledVector(D, 0.5);
    d.set(-sg * 0.95, haut, -0.32).applyQuaternion(RT).normalize(); w.set(-sg * 0.25, 0.1, -1).applyQuaternion(RT); pose.mainVers(i, d, w, qM); pole.set(sg * 0.55, -0.85, -0.1).applyQuaternion(RT); return true;
  }

  /** Lit la fiche à l'instant t, vue du côté c ; la range à gauche et à droite dans X. */
  function lire(e) {
    const l = (K, i) => courbe(K, t, i), f = F.foulee, ph = e.phase, s = Math.hypot(e.vx, e.vz), va = f ? lisse(s / 4) : 0, a = F.a, b = F.b ?? NEUTRE;
    A.h = -l(F.tronc, 1); A.z = -l(F.tronc, 2); A.bt = l(F.tronc, 3); A.tl = c * l(F.tronc, 4); A.tt = l(F.tronc, 5); A.tr = c * l(F.tronc, 6);
    A.hl = c * l(F.tete, 1); A.ht = l(F.tete, 2); A.hr = c * l(F.tete, 3); A.regard = l(F.tete, 4);
    A.oa = l(a, 1); A.da = l(a, 2); A.ca = l(a, 3); A.ea = l(a, 4); A.ua = l(a, 5); A.ob = l(b, 1); A.db = l(b, 2); A.cb = l(b, 3); A.eb = l(b, 4); A.ub = l(b, 5);
    A.x = A.br = 0; A.dos = f?.dos ?? 0; A.lib = f?.libre ?? 0; X.lg = c > 0 ? 0 : f?.libreB ?? 0; X.ld = c > 0 ? f?.libreB ?? 0 : 0;
    // la course : un bras va devant quand le pied d'en face se pose (gauche : phase 0) ; tout saute un peu à chaque pas
    if (va > 0) {
      const g = Math.cos(TAU * ph), na = c > 0 ? -g : g, saute = f.saute * va * Math.sin(2 * TAU * ph + 0.6);
      A.da += 36 * na * f.a * va; A.ca += 10 * na * f.a * va; A.db -= 36 * na * f.b * va; A.cb -= 10 * na * f.b * va; A.oa += saute; A.ob += saute * 0.9; A.tl += 6 * g * va;
    }
    F.vie?.(A, t, c, ph, va);
    // il souffle
    const r = Math.sin(temps * 2.9); A.tt -= 1.1 * r; A.oa += 0.7 * r; A.ob += 0.7 * r;
    for (const k of ['h', 'x', 'z', 'bt', 'br', 'tl', 'tt', 'tr', 'hl', 'ht', 'hr', 'dos', 'lib']) X[k] = A[k];
    const [g, dr] = c > 0 ? ['a', 'b'] : ['b', 'a'];
    for (const [x, y] of [['o', 'o'], ['d', 'd'], ['c', 'c'], ['e', 'e'], ['u', 'u']]) { X[x + 'g'] = A[y + g]; X[x + 'd'] = A[y + dr]; }
    const fa = l(F.doigts, 1), fb = l(F.doigts, 2), ia = l(F.doigts, 3), ib = l(F.doigts, 4);
    X.fg = c > 0 ? fa : fb; X.fd = c > 0 ? fb : fa; X.ig = c > 0 ? ia : ib; X.id = c > 0 ? ib : ia;
    return A.regard;
  }

  function maj(e, dt, I) {
    const Hu = e.humeur, veut = Hu && TOUTES[Hu.nom] && !e.saut && !(TOUTES[Hu.nom].arret && Math.hypot(e.vx, e.vz) > 1.2) ? I.libre : 0;
    const w0 = veut > S.k ? 13 : 9;
    { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n && dt > 0; i++) { S.kV += (w0 * w0 * (veut - S.k) - 2 * w0 * S.kV) * h; S.k += S.kV * h; } }
    S.k = clamp(S.k, 0, 1);
    if (S.k <= 0.003 && veut <= 0) { S.nom = null; F = null; t0 = null; S.k = S.kV = versB = versT = 0; for (const m of mains) { m.w = m.v = m.c = m.f = 0; m.r = 1; m.ou = m.qui = null; } S.doigts[0] = S.doigts[1] = S.index[0] = S.index[1] = 0; return null; }
    temps += dt;
    const neuf = Hu && veut > 0 && (Hu.nom !== S.nom || Hu.t0 !== t0);
    if (neuf) {
      // (d'une attitude à l'autre : l'écart, avec sa vitesse ; de rien : le poids fait le fondu)
      const suite = F !== null; for (const k of CLES) { avant[k] = affX[k]; decV[k] = affV[k]; }
      F = TOUTES[Hu.nom]; S.nom = Hu.nom; t0 = Hu.t0; c = S.c = F.droite ? -1 : Hu.c; t = Hu.age; lire(e);
      for (const k of CLES) { dec[k] = suite ? avant[k] - X[k] : 0; if (!suite) decV[k] = 0; } tDec = 0;
    }
    if (!F) return null;
    if (Hu && Hu.nom === S.nom) { t = Hu.age; autre = Hu.autre ?? null; } else t += dt; // (elle s'en va : il finit son mouvement)
    const vise = lire(e); tDec += dt;
    // (la part du regard : d'une attitude à l'autre, elle glisse ; ses yeux sautaient de 36° d'une image à l'autre)
    regard = S.k < 0.05 ? vise : regard + (vise - regard) * (1 - Math.exp(-dt * 11));
    const ex = Math.exp(-OMEGA * tDec);
    for (const k of CLES) { const v = X[k] + (dec[k] + (decV[k] + OMEGA * dec[k]) * tDec) * ex; affV[k] = dt > 0 && !neuf ? clamp((v - affX[k]) / dt, -1500, 1500) : affV[k]; affX[k] = v; }
    // un partenaire à genoux : il se penche vers lui
    let bas = 0; if (F.versLui && lAutre()) bas = clamp((1.36 - 0.5 * (G.y + D.y)) / 0.45, 0, 1);
    S.bas += (bas - S.bas) * (1 - Math.exp(-dt * 8));

    // ce qu'il montre, vu de son corps : son buste et sa tête s'y tournent, pour la part que dit la fiche
    let phi = 0; if (I.vers) { montre.copy(I.vers).applyQuaternion(perso.corps.getWorldQuaternion(q1).invert()).normalize(); phi = clamp(Math.atan2(montre.x, montre.z), -95 * DEG, 95 * DEG); }
    { const k = 1 - Math.exp(-dt * 11), v = I.vers && F.vers; versB += ((v ? phi * courbe(v, t, 1) : 0) - versB) * k; versT += ((v ? courbe(v, t, 2) : 0) - versT) * k; }

    const x = affX, T = I.tete, kB = bassin ? S.k : 0;
    P.h = (x.h - 0.11 * S.bas) * kB; P.x = x.x * kB; P.z = (x.z - 0.1 * S.bas) * kB; P.bl = 0; P.bt = (x.bt + 20 * S.bas) * DEG * kB; P.br = x.br * DEG * kB;
    P.tl = x.tl * DEG + versB; P.tt = (x.tt + 34 * S.bas) * DEG; P.tr = x.tr * DEG;
    P.hl = x.hl * DEG + regard * T.lacet; P.hl = clamp(P.hl + (phi - P.hl) * versT, P.tl - 68 * DEG, P.tl + 68 * DEG); P.ht = x.ht * DEG + regard * T.tangage; P.hr = x.hr * DEG;
    for (let i = 0; i < 2; i++) { const b = P.bras[i], q = i ? 'd' : 'g', r = lisse(mains[i].r), y = (n) => (x[n + q] + (BAISSE[n] - x[n + q]) * (1 - r)) * DEG; b.ouvert = y('o'); b.devant = y('d'); b.coude = clamp(y('c'), 2 * DEG, 146 * DEG); b.dedans = y('e'); b.tourne = y('u'); }
    for (let i = 0; i < os.length; i++) if (os[i]) q0[i].copy(os[i].quaternion);
    const plie = Math.abs(P.h) + Math.abs(P.x) + Math.abs(P.z) + 0.3 * Math.abs(P.bt) > 1e-4;
    if (plie) pose.retenirJambes(jambes);
    pose.poser(P);
    if (plie) pose.rendreJambes(jambes);
    pose.orienter(P.tl, P.tt, P.tr, RT); pose.orienter(P.hl, P.ht, P.hr, RH); pose.bassin(RB);
    // les mains, là où elles touchent
    for (let i = 0; i < 2; i++) {
      const m = mains[i], sg = i ? -1 : 1, cote = (i === 0) === (c > 0) ? F.mainA : F.mainB;
      if (m.ou !== (cote?.ou ?? null) && m.w < 0.04) m.ou = cote?.ou ?? null;
      let but = cote && m.ou === cote.ou && Hu ? clamp(courbe(cote.k, t, 1), 0, 1) : 0; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      const ami = Hu?.cotes?.qui[i] ?? null; if (ami && (m.c < 0.02 || m.qui == null)) m.qui = ami; m.c += ((ami && ami === m.qui ? 1 : 0) - m.c) * (1 - Math.exp(-dt * 8));
      const la0 = m.ou && (m.w > 0.004 || but > 0) && CIBLES[m.ou](i, sg, I), autrui = la0 && AUTRUI.has(m.ou), k = 1 - Math.exp(-dt * 7); m.f += ((autrui ? 1 - aPortee(i, sg) : 0) - m.f) * k; if (autrui && m.f > 0.004) flanc(i, sg, lisse(m.f));
      const r = autrui ? aPortee(i, sg) : 1; but *= r; m.r += (r - m.r) * k;
      for (let q = 0; q < n && dt > 0; q++) { m.v += (MAIN * MAIN * (but - m.w) - 2 * MAIN * m.v) * h; m.w += m.v * h; }
      m.w = clamp(m.w, 0, 1);
      if (m.w > 0.004 && la0) pose.main(i, M, pole, qM, lisse(m.w));
    }
    // par-dessus la course : les bras à lui (ou à sa foulée : libre), le dos en partie
    for (let i = 0; i < os.length; i++) {
      const o = os[i]; if (!o) continue;
      const p = S.k * (i < DOS ? 1 - x.dos : i >= BRAS ? (1 - x.lib) * (1 - (i < BRAS + 4 ? x.lg : x.ld)) : 1); if (p < 0.999) { q1.copy(o.quaternion); o.quaternion.copy(q0[i]).slerp(q1, p); }
    }
    S.doigts[0] = x.fg * S.k; S.doigts[1] = x.fd * S.k; S.index[0] = clamp(x.ig, -1, 1) * S.k; S.index[1] = clamp(x.id, -1, 1) * S.k;
    S.forme = F.forme?.nom ?? null; S.formeK = S.forme ? courbe(F.forme.k, t, 1) * S.k : 0; S.formeDe = F.forme?.seule ? (c > 0 ? 0 : 1) : null;
    return S;
  }
  const prises = [0, 1].map(() => ({ w: 0, v: 0, qui: null, cote: 1, o: 0, ov: 0 }));
  const l = V(), n2 = V(), d2 = V(), B0 = V(), E = V(), q2 = Q(), ressort = (m, x, v, but, dt) => { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let q = 0; q < n && dt > 0; q++) { m[v] += (PRISE * PRISE * (but - m[x]) - 2 * PRISE * m[v]) * h; m[x] += m[v] * h; } m[x] = clamp(m[x], 0, 1); };
  /**
   * Ses partenaires sont sur lui : le buteur les prend par le cou, un bras à gauche, un à droite, quoi qu'il fasse à ce moment-là (les bras
   * croisés, à genoux…). prend : { qui : [le corps à sa gauche, celui à sa droite], vient : [de combien un autre arrive de ce côté-là, 0 à 1] }
   * (rendu/etat.js), ou null. Rend le plus grand des poids.
   */
  function prendre(prend, dt) {
    let k = 0;
    for (let i = 0; i < 2; i++) {
      const m = prises[i], sg = i ? -1 : 1, b = prend?.qui[i] ?? null;
      if (b && m.w < 0.04) m.qui = b;
      const sur = b && m.qui === b; ressort(m, 'w', 'v', sur ? 1 : 0, dt); ressort(m, 'o', 'ov', sur ? 1 : lisse(prend?.vient[i] ?? 0), dt);
      const p = Math.max(m.w, m.o); if (p <= 0.004) continue;
      if (!k) pose.relire(); // (posé par sa fin de course, ou par-dessus sa foulée : ses épaules sont là où on les voit)
      // (23/12 : le bras se lève quand il arrive, il passe dessous ; puis il retombe derrière lui. Avant, il lui traversait le visage)
      pose.lieu(i ? 'rightarm' : 'leftarm', B0); B0.x += sg * 0.28; B0.y += 0.41; B0.z -= 0.11; d.set(sg * 0.45, 0.88, -0.1).normalize(); N.set(-sg * 0.3, 0, 1).normalize(); pose.mainVers(i, d, N, qM);
      M.copy(B0); pole.set(sg * 0.35, 0.1, -0.9);
      if (m.w > 0.004 && lAutre(m.qui)) {
        // (de côté, épaule contre épaule, le bras passe derrière son cou et les doigts retombent sur son épaule la plus loin ; s'il me fait
        // face, il passe par-dessus son épaule, celle de derrière, et la main se pose à plat dans son dos : elle dépassait dans le vide.
        // Plus bas que moi : la main plus bas dans son dos)
        w.copy(G).add(D).multiplyScalar(0.5); C.copy(w); const y = clamp((C.y - 1.1) / 0.3, 0, 1); w.setY(0).normalize();
        const face = lisse(-1.25 * av.dot(w) - 0.1), u = lisse(m.w);
        if (m.w < 0.1) m.cote = la.dot(w) * (1 - face) - 0.8 * la.z * face >= 0 ? 1 : -1;
        l.copy(la).multiplyScalar(m.cote);
        M.copy(C).addScaledVector(av, -0.105).addScaledVector(l, 0.04 + 0.05 * face); M.y += (0.06 + 0.045 * face) * y - 0.05 * (1 - y);
        d.copy(l).multiplyScalar(0.92).addScaledVector(av, 0.1); d.y -= 0.35 * y; N.copy(av).multiplyScalar(0.75); N.y -= 0.65 * y;
        d2.copy(l).multiplyScalar(-0.3).addScaledVector(av, -0.35); d2.y -= 0.8; n2.copy(av).multiplyScalar(0.9); n2.y -= 0.4;
        d.normalize().lerp(d2.normalize(), face).normalize(); N.normalize().lerp(n2.normalize(), face); pose.mainVers(i, d, N, q2); qM.slerp(q2, u);
        // (de la main levée à sa place, par derrière sa tête)
        E.copy(M).addScaledVector(av, -0.17 * (1 - face)).addScaledVector(l, 0.17 * face); E.y += 0.27;
        M.multiplyScalar(u * u).addScaledVector(E, 2 * u * (1 - u)).addScaledVector(B0, (1 - u) * (1 - u));
        pole.lerp(n2.set(sg * 0.1, 0.35 * face - 0.3 * (1 - face), -1), u);
      }
      pose.main(i, M, pole, qM, lisse(p)); k = Math.max(k, p);
    }
    return k;
  }
  /** Le poids de chaque prise (les doigts s'ouvrent). */
  const prise = (i) => Math.max(prises[i].w, prises[i].o);
  /** De combien cette main tient un autre joueur, 0 à 1 : son bras s'appuie contre lui, il ne s'en écarte pas (rendu/corps-a-corps.js). */
  const tient = (i) => Math.max(prises[i].w, mains[i].ou && AUTRUI.has(mains[i].ou) ? mains[i].w * S.k : 0);
  /** (25/12) … et qui : dans une grappe, il ne s'appuie que sur celui-là. */
  const tientQui = (i) => (prises[i].w > 0.004 ? prises[i].qui : mains[i].ou && AUTRUI.has(mains[i].ou) ? (mains[i].ou === 'sonEpaule' && mains[i].c > 0.5 && mains[i].f < 0.5 ? mains[i].qui : autre) : null);
  return { maj, prendre, prise, tient, tientQui, etat: S };
}
