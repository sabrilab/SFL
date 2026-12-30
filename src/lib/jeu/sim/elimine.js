// Le défenseur devant un dribble (23/12, Bola : « les dribbles […] doivent aussi réagir par rapport au joueur qui est en face. On doit
// voir vraiment que le dribble a fonctionné quand il est bien fait. Au bon moment. »). Avant, quiconque se trouvait à moins de 2,4 m
// d'une feinte se figeait une demi-seconde sur place, sans rien montrer : passé ou pas, on ne voyait pas la différence.
//
//   · Il lit le geste (lire). Le bon moment, c'est quand la balle est à un ou deux mètres de lui, plus loin s'ils courent l'un vers
//     l'autre : assez près pour qu'il doive réagir, assez loin pour qu'il ne puisse plus corriger. Trop tôt, il regarde faire ; trop
//     tard, il est déjà sur la balle. Un défenseur qui se jette s'y fait prendre plus facilement qu'un défenseur qui attend en garde ;
//     la ruse de l'un (DRI), la lecture de l'autre (DEF), le niveau de l'équipe et la mémoire (deux fois le même geste) comptent aussi.
//   · Pris pour de bon (juger, eliminer), son corps part du mauvais côté et il lui faut une seconde pour revenir : le pied planté du
//     mauvais côté, les jambes qui se croisent et le demi-tour par le dos, l'appui qui glisse, les talons qui freinent trop tard, la jambe
//     jetée devant un tir qui ne part pas, la jambe tendue vers une balle déjà passée, les genoux qui se referment sur un petit pont, les
//     yeux qui suivent un ballon levé. À moitié
//     pris, il fait un faux pas (hesite). Pas dupe, il va à la balle.
//   · Chaque réaction est une fiche écrite comme un dribble (figures.js), sans touche de balle : le corps, les appuis, le buste, les
//     bras. S : le mauvais côté, là où la feinte l'envoie ; O : celui par où le porteur s'en va. z devant lui (il fait face à la balle).
//   · Celui qui l'a éliminé repart plus vite que d'habitude pendant une demi-seconde (ELANCE, corps.js).
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { ELANCE, LX } from './constantes.js';
import { acos, atan2, cos, hypot, sin } from './maths.js';
import { clamp, enrouler, lancerGeste, tomber } from './corps.js';
import { courbe, duDepart, planifier, vuDuCorps } from './figures.js';
import { USURE } from './usure.js';

/** Les réglages de la lecture (m, s, m/s). */
export const LECTURE = {
  loin: [0.95, 0.25],               // le bon moment : la balle à tant de lui, plus tant par m/s dont ils se rapprochent
  bon: [0.65, 0.55], nul: [1, 1.35], // autour de ce point, vers lui et à l'opposé : tout l'effet jusqu'à tant, plus rien au-delà de tant
  garde: 0.62, humain: 0.52,         // ce que vaut la feinte devant un défenseur qui attend (1 : il se jette) ; devant celui qu'un joueur tient
  elimine: 0.57, hesite: 0.36,       // au-dessus : pris pour de bon ; au-dessus : un faux pas
  tombe: 1.02,                       // tellement pris qu'il peut en tomber
  deja: [4, 0.35], mefiant: [3, 0.7], // il a déjà vu ce geste il y a moins de tant ; il s'est fait prendre par un autre il y a moins de tant
};

/**
 * À quel point o croit au geste de j (1 : comme tout le monde) : son équipe (m.force, 1,45 au plus dur), la ruse de l'un (DRI),
 * la lecture de l'autre (DEF). Les dribbles, le petit pont, le sombrero et la feinte de frappe passent tous par là.
 * (24/12) Les deux forces comptent : un débutant feinte moins bien, et le plus fort ne se fait prendre qu'au bon moment ou quand il se jette.
 */
export function credule(m, j, o) { return clamp(1.58 - 0.58 * m.force[o.e], 0.7, 1.2) * clamp(0.2 + 0.8 * m.force[j.e], 0.75, 1.3) * j.k.ruse * o.k.lecture * (1 - USURE.dribble * j.usure); }

/** Le moment (0 à 1) : la balle à d m de lui, ils se rapprochent de vc m/s. */
export function moment(d, vc) {
  const L = LECTURE, e = d - L.loin[0] - L.loin[1] * clamp(vc, 0, 7), [b, n] = e < 0 ? [L.bon[0], L.nul[0]] : [L.bon[1], L.nul[1]];
  return clamp((n - Math.abs(e)) / (n - b), 0, 1);
}
/**
 * À quel point o se fait prendre par la feinte « nom » de j : d et vc (moment), va : à quelle vitesse il vient sur lui, lat : à quelle
 * vitesse il va déjà du mauvais côté (m/s) ; force : ce que vaut la feinte (1 : un passement).
 */
export function lire(m, j, o, nom, force, d, vc, va, lat) {
  const L = LECTURE, f = moment(d, vc); if (f <= 0) return 0;
  const tenu = m.humains[o.e] && m.controle[o.e] === o.i, garde = tenu ? L.humain : L.garde;
  const se_jette = clamp(0.6 * clamp(va / 3, 0, 1) + (o._ten?.pousse && m.t < o._ten.jusque ? 0.3 : 0) + (o.int?.charge ? 0.25 : 0) + 0.25 * clamp(lat / 1.5, -1, 1), 0, 1);
  const memoire = o.trompeNom === nom && m.t - o.trompeT < L.deja[0] ? L.deja[1] : m.t - o.prisT < L.mefiant[0] ? L.mefiant[1] : 1;
  return f * (garde + (1 - garde) * se_jette) * force * credule(m, j, o) * memoire;
}
export const juger = (q) => (q >= LECTURE.elimine ? 'elimine' : q >= LECTURE.hesite ? 'hesite' : null);

// ─────────────────────────────────────────── les fiches ───────────────────────────────────────────
// (le même format que figures.js ; « mauvais » : où va son corps, pour qui joue le geste d'avance : [t, m/s] ; « long » : il se retourne
// par le côté de la feinte, dos à la balle ; « revient » : à partir de quand il court de nouveau)
export const REACTIONS = {
  // Le contre-pied : un grand appui du mauvais côté, tout le poids dessus ; il voit la balle partir de l'autre, il est coincé sur cette
  // jambe, puis il pousse et ouvre les hanches pour repartir derrière.
  contrepied: {
    duree: 0.98, fin: { pied: 'S', phase: 0.12 }, revient: 0.56,
    vitesse: [[0, 1, 0], [0.24, 0.4, 0], [0.46, 0, 0]],
    cote: [[0, 0], [0.08, 0.9], [0.2, 2.6], [0.32, 1.9], [0.46, 0.5], [0.58, 0]],
    sort: [[0.5, 0, 0], [0.72, 0, 1.2], [0.98, 0, 3.2]],
    tourne: [[0.44, 0], [0.88, 1]],
    appuis: {
      S: [[0.23, 0.78, 0.4, 0.05, 16, 80], [0.93, 9, 0.1, 0.16, 0]],
      O: [[-1, 0.17, -0.22, 0.02, -8], [0.38, 0.53, -0.2, -0.05, -10, 0], [0.68, 0.9, -0.12, 0.06, 4, 0]],
    },
    haut: [[0, -0.05], [0.24, -0.16], [0.44, -0.18], [0.66, -0.09], [0.98, -0.02]],
    ecart: [[0, 0], [0.2, 0.06], [0.42, 0.1], [0.72, -0.04], [0.98, 0]],
    tourneB: [[0, 0], [0.22, 12], [0.5, -14], [0.98, 0]],
    penche: [[0, 12], [0.24, 14], [0.44, 21], [0.68, 15], [0.98, 11]],
    roulis: [[0, 0], [0.2, 14], [0.36, 20], [0.54, 5], [0.72, -13], [0.98, 0]],
    epaules: [[0, 0], [0.2, 18], [0.38, 10], [0.54, -24], [0.8, -10], [0.98, 0]],
    bras: { S: [[0, 0, 0, 0], [0.26, 30, 12, -34], [0.46, 40, -22, -40], [0.74, 12, 20, 0], [0.98, 0, 0, 0]], O: [[0, 0, 0, 0], [0.26, 16, 30, -20], [0.46, 40, -6, -36], [0.74, 10, -16, 0], [0.98, 0, 0, 0]] },
    regard: 9,
  },

  // Les jambes croisées : il suit la feinte de deux pas, le second croise derrière le premier ; la balle est de l'autre côté, il ne peut
  // plus que se retourner par le dos, et la perd de vue.
  croise: {
    duree: 1.14, fin: { pied: 'O', phase: 0.12 }, revient: 0.72, long: true,
    vitesse: [[0, 1, 0], [0.24, 0.35, 0], [0.46, 0, 0]],
    cote: [[0, 0], [0.08, 0.9], [0.2, 2.4], [0.38, 2.0], [0.54, 0.8], [0.7, 0.1]],
    sort: [[0.64, 0, 0], [0.86, 0, 1.4], [1.14, 0, 3.3]],
    tourne: [[0.34, 0], [1.04, 1]],
    appuis: {
      S: [[0.19, 0.6, 0.36, 0.06, 18, 0], [0.8, 0.98, 0.14, 0.12, 10, 0]],
      O: [[-1, 0.14, -0.22, 0.02, -8], [0.4, 0.86, 0.16, -0.24, 16, -60], [1.08, 9, -0.1, 0.18, 0]],
    },
    passages: { O: [[0.28, -0.04, -0.3, 0.09, 'corps', 8, 18]], S: [[0.7, 0.3, 0.02, 0.12, 'corps', 20, 14]] },
    haut: [[0, -0.05], [0.22, -0.13], [0.44, -0.12], [0.66, -0.09], [0.86, -0.06], [1.14, -0.02]],
    ecart: [[0, 0], [0.2, 0.05], [0.44, 0.08], [0.8, 0.02], [1.14, 0]],
    tourneB: [[0, 0], [0.2, 10], [0.46, 20], [0.76, 8], [1.14, 0]],
    penche: [[0, 12], [0.24, 14], [0.46, 20], [0.72, 22], [1.14, 12]],
    roulis: [[0, 0], [0.2, 12], [0.44, -10], [0.68, 14], [0.9, 8], [1.14, 0]],
    epaules: [[0, 0], [0.18, 16], [0.4, -20], [0.66, 24], [0.9, 12], [1.14, 0]],
    bras: { S: [[0, 0, 0, 0], [0.24, 26, -14, -20], [0.5, 44, 26, -34], [0.8, 30, -18, -10], [1.14, 0, 0, 0]], O: [[0, 0, 0, 0], [0.24, 20, 30, -20], [0.5, 40, -24, -34], [0.8, 22, 18, 0], [1.14, 0, 0, 0]] },
    regard: 9,
  },

  // L'appui qui glisse : il pousse sur le pied du mauvais côté pour revenir, le pied part, il se retrouve sur l'autre genou, une main dans
  // l'herbe, et se relève.
  glisse: {
    duree: 1.24, fin: { pied: 'S', phase: 0.12 }, revient: 0.86,
    vitesse: [[0, 1, 0], [0.24, 0.35, 0], [0.46, 0, 0]],
    cote: [[0, 0], [0.08, 0.9], [0.2, 2.5], [0.32, 1.7], [0.5, 0.6], [0.72, 0]],
    sort: [[0.76, 0, 0], [0.98, 0, 1.3], [1.24, 0, 3.2]],
    tourne: [[0.62, 0], [1.12, 1]],
    appuis: {
      S: [[0.2, 0.27, 0.36, 0.05, 18, 0], [0.5, 0.74, 0.62, 0.12, 40, 20], [0.9, 1.04, 0.12, 0.1, 4, 0], [1.2, 9, 0.1, 0.18, 0]],
      O: [[-1, 0.16, -0.22, 0.02, -8], [0.36, 0.94, -0.12, -0.16, -4, 60], [1.06, 1.18, -0.1, 0.16, 0, 0]],
    },
    passages: { S: [[0.38, 0.52, 0.09, 0.012, 'corps', 30, -6]] },
    haut: [[0, -0.05], [0.22, -0.16], [0.36, -0.26], [0.52, -0.36], [0.68, -0.33], [0.9, -0.13], [1.24, -0.02]],
    ecart: [[0, 0], [0.2, 0.06], [0.5, -0.05], [0.9, 0], [1.24, 0]],
    tourneB: [[0, 0], [0.2, 12], [0.5, -8], [0.9, -6], [1.24, 0]],
    penche: [[0, 12], [0.24, 15], [0.42, 30], [0.56, 37], [0.72, 34], [0.9, 22], [1.24, 12]],
    roulis: [[0, 0], [0.2, 14], [0.34, 6], [0.52, -23], [0.7, -19], [0.94, -4], [1.24, 0]],
    epaules: [[0, 0], [0.2, 16], [0.46, -14], [0.7, -16], [1.24, 0]],
    bras: { S: [[0, 0, 0, 0], [0.26, 30, 10, -34], [0.5, 60, -26, -44], [0.8, 24, 0, -10], [1.24, 0, 0, 0]], O: [[0, 0, 0, 0], [0.26, 16, 26, -20], [0.46, 26, 40, -50], [0.8, 14, 10, -10], [1.24, 0, 0, 0]] },
    main: { pied: 'O', t: [0.34, 0.5, 0.76, 0.92], x: -0.46, z: 0.36, bout: true },
    regard: 9,
  },

  // Sur les talons : il reculait devant la course, le porteur s'arrête ou coupe ; il freine trop tard, le buste en arrière, les bras devant,
  // et repart quand l'autre est déjà loin.
  talons: {
    duree: 1.02, fin: { pied: 'S', phase: 0.12 }, revient: 0.62,
    vitesse: [[0, 1, 0], [0.16, 0.8, -1], [0.34, 0.4, -1.1], [0.54, 0, -0.2], [0.62, 0, 0]],
    cote: [[0, 0], [0.16, 0.5], [0.4, 0.4], [0.6, 0]],
    sort: [[0.54, 0, 0], [0.76, 0, 1.3], [1.02, 0, 3.2]],
    tourne: [[0.46, 0], [0.92, 1]],
    appuis: {
      S: [[-1, 0.06, 0.2, 0, 8], [0.2, 0.36, 0.2, -0.2, 14, 4], [0.52, 0.82, 0.24, -0.02, 14, 70], [0.98, 9, 0.1, 0.16, 0]],
      O: [[-1, 0.22, -0.2, 0, -8], [0.36, 0.62, -0.22, -0.3, -16, 0], [0.74, 0.94, -0.12, 0.08, 2, 0]],
    },
    haut: [[0, -0.05], [0.2, -0.09], [0.4, -0.18], [0.56, -0.17], [0.74, -0.09], [1.02, -0.02]],
    ecart: [[0, 0], [0.4, 0.03], [0.7, 0], [1.02, 0]],
    tourneB: [[0, 0], [0.3, 6], [0.6, -14], [1.02, 0]],
    penche: [[0, 10], [0.18, 4], [0.38, -9], [0.54, 6], [0.74, 19], [1.02, 12]],
    roulis: [[0, 0], [0.24, 5], [0.46, 9], [0.7, -12], [1.02, 0]],
    epaules: [[0, 0], [0.24, 8], [0.48, 4], [0.64, -22], [0.86, -10], [1.02, 0]],
    bras: { S: [[0, 0, 0, 0], [0.24, 24, 34, -30], [0.42, 36, 52, -44], [0.68, 20, 0, -10], [1.02, 0, 0, 0]], O: [[0, 0, 0, 0], [0.24, 24, 40, -30], [0.42, 34, 58, -44], [0.68, 16, 14, 0], [1.02, 0, 0, 0]] },
    regard: 9,
  },

  // Il passe tout droit : il courait vers la balle ou à côté du porteur, l'autre coupe ; trois appuis longs pour s'arrêter, le bassin bas,
  // les bras en l'air, puis il se retourne.
  depasse: {
    duree: 1.06, fin: { pied: 'S', phase: 0.12 }, revient: 0.68,
    vitesse: [[0, 1, 0], [0.2, 0.92, 0], [0.42, 0.42, 0], [0.62, 0, 0]],
    cote: [[0, 0], [0.24, 0.35], [0.46, 0.2], [0.6, 0]],
    sort: [[0.58, 0, 0], [0.8, 0, 1.3], [1.06, 0, 3.3]],
    tourne: [[0.4, 0], [0.94, 1]],
    appuis: {
      S: [[0.14, 0.34, 0.12, 0.3, 4, 6], [0.56, 0.86, 0.2, 0.2, 16, 80], [1.01, 9, 0.1, 0.16, 0]],
      O: [[-1, 0.06, -0.1, 0, 0], [0.33, 0.66, -0.16, 0.4, -14, 0], [0.78, 0.97, -0.12, 0.06, 2, 0]],
    },
    haut: [[0, -0.02], [0.18, -0.08], [0.38, -0.19], [0.56, -0.18], [0.78, -0.09], [1.06, -0.02]],
    ecart: [[0, 0], [0.3, 0.04], [0.56, 0.08], [0.8, -0.03], [1.06, 0]],
    tourneB: [[0, 0], [0.34, 10], [0.62, -14], [1.06, 0]],
    penche: [[0, 9], [0.18, 2], [0.38, -5], [0.58, 12], [0.78, 18], [1.06, 12]],
    roulis: [[0, 0], [0.28, 7], [0.5, 15], [0.74, -12], [1.06, 0]],
    epaules: [[0, 0], [0.24, 10], [0.46, 6], [0.64, -24], [0.88, -10], [1.06, 0]],
    bras: { S: [[0, 0, 0, 0], [0.22, 30, 22, -30], [0.42, 48, 30, -44], [0.7, 18, 0, -10], [1.06, 0, 0, 0]], O: [[0, 0, 0, 0], [0.22, 26, 26, -30], [0.42, 40, 40, -44], [0.7, 16, 12, 0], [1.06, 0, 0, 0]] },
    regard: 9,
  },

  // Le ballon lui passe au-dessus : il lève la tête, recule de deux pas en le suivant des yeux, un bras vers lui, se retourne sous lui sans le
  // quitter, et court derrière.
  lobe: {
    duree: 1.46, fin: { pied: 'S', phase: 0.12 }, revient: 1.12,
    vitesse: [[0, 1, 0], [0.14, 0.5, -0.2], [0.38, 0.1, -0.8], [0.62, 0, -0.7], [0.86, 0, -0.2], [1.0, 0, 0]],
    cote: [[0, 0], [0.5, 0.25], [0.9, 0.1], [1.1, 0]],
    sort: [[0.98, 0, 0], [1.2, 0, 1.4], [1.46, 0, 3.3]],
    tourne: [[0.62, 0], [1.28, 1]],
    appuis: {
      S: [[-1, 0.2, 0.2, 0, 8], [0.36, 0.6, 0.18, -0.26, 18, 10], [0.76, 1.0, 0.2, -0.12, 16, 40], [1.12, 1.3, 0.12, 0.06, 4, 0], [1.42, 9, 0.1, 0.18, 0]],
      O: [[-1, 0.02, -0.2, 0, -8], [0.18, 0.4, -0.18, -0.18, -16, -8], [0.56, 0.8, -0.2, -0.2, -24, 30], [0.94, 1.16, -0.12, 0.02, -4, 0], [1.26, 1.4, -0.1, 0.16, 0, 0]],
    },
    haut: [[0, -0.04], [0.16, -0.06], [0.36, -0.01], [0.6, -0.05], [0.9, -0.07], [1.16, -0.09], [1.46, -0.02]],
    penche: [[0, 9], [0.18, -2], [0.4, -11], [0.64, -7], [0.9, 2], [1.14, 15], [1.46, 12]],
    roulis: [[0, 0], [0.4, 5], [0.8, -7], [1.1, -8], [1.46, 0]],
    epaules: [[0, 0], [0.3, 10], [0.66, -16], [0.96, -20], [1.2, -8], [1.46, 0]],
    bras: { S: [[0, 0, 0, 0], [0.3, 40, 30, -40], [0.6, 46, 14, -40], [0.96, 26, -6, -20], [1.2, 8, 0, 0], [1.46, 0, 0, 0]], O: [[0, 0, 0, 0], [0.28, 44, 70, -50], [0.52, 60, 82, -60], [0.9, 34, 40, -30], [1.2, 8, 6, 0], [1.46, 0, 0, 0]] },
    regard: 9, leve: -46,
  },

  // La feinte de frappe : il se jette devant un tir qui ne part pas, la jambe levée vers lui, les bras dans le dos, le buste qui s'écarte ; il
  // retombe loin sur cette jambe, étiré, et doit tout ramener avant de repartir.
  bloque: {
    duree: 1.14, fin: { pied: 'O', phase: 0.12 }, revient: 0.78,
    vitesse: [[0, 1, 0], [0.12, 0.6, 0.5], [0.36, 0.1, 0.5], [0.52, 0, 0]],
    cote: [[0, 0], [0.1, 0.9], [0.24, 1.9], [0.42, 1.2], [0.56, 0.2], [0.66, 0]],
    sort: [[0.68, 0, 0], [0.9, 0, 1.3], [1.14, 0, 3.2]],
    tourne: [[0.58, 0], [1.04, 1]],
    appuis: {
      S: [[0.44, 0.84, 0.56, 0.3, 26, 70], [1.0, 1.1, 0.12, 0.12, 4, 0]],
      O: [[-1, 0.5, -0.2, 0, -10, 14], [0.68, 0.98, -0.16, 0.02, -6, 0], [1.09, 9, -0.1, 0.17, 0]],
    },
    passages: { S: [[0.24, 0.5, 0.42, 0.34, 'corps', 34, -24]] },
    haut: [[0, -0.05], [0.12, -0.13], [0.26, -0.06], [0.46, -0.2], [0.62, -0.21], [0.82, -0.1], [1.14, -0.02]],
    ecart: [[0, 0], [0.24, -0.07], [0.5, 0.06], [0.84, 0], [1.14, 0]],
    tourneB: [[0, 0], [0.26, -16], [0.5, 8], [0.8, -10], [1.14, 0]],
    penche: [[0, 11], [0.14, 9], [0.27, -3], [0.48, 14], [0.66, 21], [0.86, 17], [1.14, 12]],
    roulis: [[0, 0], [0.12, 5], [0.27, -17], [0.46, 6], [0.62, 14], [0.84, -10], [1.14, 0]],
    epaules: [[0, 0], [0.26, -20], [0.5, 6], [0.72, -20], [1.14, 0]],
    bras: { S: [[0, 0, 0, 0], [0.18, -10, -46, -26], [0.42, -8, -48, -30], [0.62, 30, -4, -30], [0.86, 12, 14, 0], [1.14, 0, 0, 0]], O: [[0, 0, 0, 0], [0.18, -6, -48, -26], [0.42, 0, -46, -30], [0.62, 34, 14, -30], [0.86, 10, -12, 0], [1.14, 0, 0, 0]] },
    regard: 9,
  },

  // Le petit pont : elle est déjà passée quand ses pieds se referment, d'un petit saut ; plié en deux, il la cherche entre ses jambes, puis se
  // retourne.
  ferme: {
    duree: 1.04, fin: { pied: 'S', phase: 0.12 }, revient: 0.62,
    vitesse: [[0, 0.7, 0], [0.2, 0.2, 0], [0.4, 0, 0]],
    cote: [[0, 0]],
    sort: [[0.56, 0, 0], [0.8, 0, 1.3], [1.04, 0, 3.2]],
    tourne: [[0.4, 0], [0.96, 1]],
    appuis: {
      S: [[-1, 0.03, 0.26, 0.02, 14, 6], [0.15, 0.52, 0.075, 0.03, -12, 30], [0.68, 0.94, 0.14, 0.04, 14, 0], [1.0, 9, 0.1, 0.16, 0]],
      O: [[-1, 0.05, -0.26, 0, -14, -6], [0.17, 0.7, -0.075, -0.02, 12, -70], [0.86, 1.02, -0.11, 0.1, 2, 0]],
    },
    passages: { S: [[0.09, 0.17, 0.03, 0.07, 'corps', 0, -8]], O: [[0.11, -0.17, 0, 0.07, 'corps', 0, -8]] },
    haut: [[0, -0.15], [0.09, -0.04], [0.2, 0], [0.32, 0.03], [0.44, 0.02], [0.58, -0.07], [0.8, -0.07], [1.04, -0.02]], bassin: 0.62, // (24/12 : plié aux hanches, les jambes presque droites ; il s'asseyait)
    ecart: [[0, 0]],
    penche: [[0, 16], [0.12, 26], [0.28, 46], [0.42, 42], [0.6, 22], [0.8, 16], [1.04, 12]],
    roulis: [[0, 0], [0.3, 3], [0.62, -12], [1.04, 0]],
    epaules: [[0, 0], [0.3, 6], [0.5, 0], [0.66, -24], [0.88, -10], [1.04, 0]],
    bras: { S: [[0, 0, 0, 0], [0.14, 24, 30, -30], [0.3, -4, 46, -44], [0.44, 0, 40, -40], [0.7, 16, 0, -8], [1.04, 0, 0, 0]], O: [[0, 0, 0, 0], [0.14, 24, 30, -30], [0.3, -4, 50, -44], [0.44, 0, 40, -40], [0.7, 14, 14, 0], [1.04, 0, 0, 0]] },
    regard: 9, baisse: 62,
  },

  // Il mord (24/12) : l'épaule du porteur est partie de ce côté, il y va d'un grand pas, tout le poids sur cette jambe, l'autre pied resté loin
  // derrière. Entre les deux, la place d'une balle (sim/pont.js). Si elle ne vient pas, il se reprend.
  mord: {
    duree: 0.9, fin: { pied: 'O', phase: 0.12 }, revient: 0.62,
    vitesse: [[0, 1, 0], [0.16, 0.45, 0], [0.34, 0, 0]],
    cote: [[0, 0], [0.06, 0.8], [0.15, 2], [0.26, 1.3], [0.4, 0.25], [0.52, 0]],
    sort: [[0.6, 0, 0], [0.9, 0, 2.2]],
    tourne: [[0.56, 0], [0.9, 1]],
    appuis: { S: [[0.17, 0.76, 0.5, 0.1, 16, 40]], O: [[-1, 0.62, -0.24, 0, -10, 12], [0.84, 9, -0.1, 0.16, 0]] },
    haut: [[0, -0.05], [0.1, -0.1], [0.22, -0.19], [0.42, -0.2], [0.64, -0.12], [0.9, -0.03]],
    ecart: [[0, 0], [0.17, 0.05], [0.4, 0.06], [0.62, 0], [0.9, 0]],
    tourneB: [[0, 0], [0.18, 14], [0.44, 10], [0.7, -10], [0.9, 0]],
    penche: [[0, 12], [0.2, 16], [0.44, 20], [0.66, 16], [0.9, 12]],
    roulis: [[0, 0], [0.17, 13], [0.32, 15], [0.5, 8], [0.68, -8], [0.9, 0]],
    epaules: [[0, 0], [0.16, 16], [0.36, 12], [0.6, -14], [0.9, 0]],
    bras: { S: [[0, 0, 0, 0], [0.2, 34, 6, -34], [0.44, 38, 0, -34], [0.66, 16, 10, -10], [0.9, 0, 0, 0]], O: [[0, 0, 0, 0], [0.2, 26, 22, -24], [0.44, 34, 12, -30], [0.66, 14, -8, 0], [0.9, 0, 0, 0]] },
    regard: 9,
  },

  // … et elle vient : elle passe entre ses pieds. L'autre jambe se rabat, trop tard ; plié en deux sur celle qui porte, il la cherche sous lui,
  // puis se retourne.
  referme: {
    duree: 1.1, fin: { pied: 'S', phase: 0.12 }, revient: 0.66,
    vitesse: [[0, 0.6, 0], [0.2, 0.1, 0], [0.4, 0, 0]],
    cote: [[0, 0.3], [0.2, 0.1], [0.4, 0]],
    sort: [[0.6, 0, 0], [0.84, 0, 1.3], [1.1, 0, 3.2]],
    tourne: [[0.42, 0], [1.0, 1]],
    appuis: {
      S: [[-1, 0.6, 0.24, 0.06, 14, 60], [1.05, 9, 0.1, 0.16, 0]],
      O: [[0.17, 0.44, -0.08, 0.04, 6, 0], [0.72, 1.0, -0.12, 0.04, 2, 0]],
    },
    passages: { O: [[0.09, -0.28, 0.02, 0.05, 'corps', 0, -10]] },
    haut: [[0, -0.19], [0.12, -0.12], [0.27, 0.03], [0.44, 0.03], [0.62, -0.06], [0.84, -0.06], [1.1, -0.02]], bassin: 0.62, // (plié aux hanches, les jambes presque droites : il cherche la balle entre ses pieds)
    ecart: [[0, 0.05], [0.2, 0.06], [0.44, 0.04], [0.7, 0]],
    penche: [[0, 16], [0.14, 30], [0.29, 47], [0.42, 42], [0.6, 22], [0.84, 16], [1.1, 12]],
    roulis: [[0, 10], [0.2, 5], [0.5, 0], [0.7, -12], [1.1, 0]],
    epaules: [[0, 10], [0.3, 6], [0.52, 0], [0.7, -24], [0.92, -10], [1.1, 0]],
    bras: { S: [[0, 30, 6, -30], [0.16, 28, 30, -34], [0.32, 2, 46, -44], [0.46, 4, 40, -40], [0.74, 16, 0, -8], [1.1, 0, 0, 0]], O: [[0, 26, 16, -26], [0.16, 30, 34, -34], [0.32, 0, 50, -44], [0.46, 2, 40, -40], [0.74, 14, 14, 0], [1.1, 0, 0, 0]] },
    regard: 9, baisse: 62,
  },

  // La jambe tendue : il se jette d'un pied vers la balle, le plus loin qu'il peut ; elle vient de passer, à côté ou par-dessus. Étiré, une
  // main dans l'herbe, il doit tout ramener sous lui avant de repartir.
  tend: {
    duree: 1.16, fin: { pied: 'O', phase: 0.12 }, revient: 0.8,
    vitesse: [[0, 1, 0], [0.14, 0.5, 0.15], [0.32, 0.1, 0.1], [0.5, 0, 0]],
    cote: [[0, 0], [0.09, 0.55], [0.2, 0.9], [0.34, 0.35], [0.48, 0], [0.66, -0.3], [0.8, 0]],
    sort: [[0.7, 0, 0], [0.92, 0, 1.3], [1.16, 0, 3.2]],
    tourne: [[0.6, 0], [1.06, 1]],
    appuis: {
      S: [[0.29, 0.72, 0.62, 0.16, 48, 50], [1.0, 1.12, 0.12, 0.12, 4, 0]],
      O: [[-1, 0.5, -0.2, 0, -10, 20], [0.7, 0.98, -0.16, 0.02, -6, 0], [1.11, 9, -0.1, 0.17, 0]],
    },
    passages: { S: [[0.15, 0.4, 0.2, 0.1, 'corps', 34, -14]] },
    haut: [[0, -0.05], [0.12, -0.14], [0.3, -0.3], [0.46, -0.36], [0.62, -0.28], [0.84, -0.1], [1.16, -0.02]],
    ecart: [[0, 0], [0.2, 0.05], [0.46, 0.02], [0.84, 0], [1.16, 0]],
    tourneB: [[0, 0], [0.2, 20], [0.46, 26], [0.74, -4], [1.16, 0]],
    penche: [[0, 11], [0.14, 14], [0.32, 25], [0.48, 32], [0.66, 28], [0.88, 17], [1.16, 12]],
    roulis: [[0, 0], [0.14, 6], [0.32, -14], [0.48, -20], [0.66, -10], [0.88, -5], [1.16, 0]],
    epaules: [[0, 0], [0.2, -10], [0.44, -16], [0.72, -18], [1.16, 0]],
    bras: { S: [[0, 0, 0, 0], [0.2, 34, 20, -34], [0.44, 46, 10, -44], [0.76, 20, 0, -10], [1.16, 0, 0, 0]], O: [[0, 0, 0, 0], [0.2, 24, -20, -20], [0.42, 30, 34, -50], [0.76, 14, 10, -10], [1.16, 0, 0, 0]] },
    main: { pied: 'O', t: [0.3, 0.46, 0.64, 0.8], x: -0.4, z: 0.34, bout: true },
    regard: 9,
  },

  // Dépossédé (25/12), lancé : l'autre vient de lui prendre la balle du pied (tacles.js). Sa jambe rencontre la sienne, le pied traîne au ras de
  // l'herbe, le buste part en avant ; deux longs appuis pour se rattraper, les bras ouverts, et il se retourne vers elle.
  vole: {
    duree: 1.06, fin: { pied: 'S', phase: 0.12 }, revient: 0.54,
    vitesse: [[0, 1, 0], [0.14, 0.82, 0], [0.34, 0.5, 0], [0.54, 0.1, 0], [0.62, 0, 0]],
    cote: [[0, 0], [0.1, 0.6], [0.26, 1.1], [0.44, 0.5], [0.6, 0]],
    sort: [[0.56, 0, 0], [0.8, 0, 1.4], [1.06, 0, 3.3]],
    tourne: [[0.42, 0], [0.94, 1]],
    appuis: {
      S: [[0.2, 0.4, 0.15, 0.34, 6, 10], [0.62, 0.88, 0.2, 0.14, 16, 80], [1.02, 9, 0.1, 0.16, 0]],
      O: [[-1, 0.12, -0.1, 0, 0], [0.38, 0.72, -0.18, 0.28, -16, 0], [0.8, 0.98, -0.12, 0.06, 2, 0]],
    },
    passages: { S: [[0.09, 0.1, -0.16, 0.045, 'corps', 4, 34]] },
    haut: [[0, 0], [0.1, 0], [0.22, -0.02], [0.4, -0.02], [0.56, -0.01], [0.78, 0], [1.06, 0]],
    ecart: [[0, 0], [0.24, 0.04], [0.5, 0.07], [0.78, -0.02], [1.06, 0]],
    tourneB: [[0, 0], [0.16, -6], [0.36, 10], [0.6, -14], [1.06, 0]],
    penche: [[0, 10], [0.1, 22], [0.22, 35], [0.38, 29], [0.56, 19], [0.78, 17], [1.06, 12]],
    roulis: [[0, 0], [0.18, 8], [0.42, 13], [0.68, -11], [1.06, 0]],
    epaules: [[0, 0], [0.14, -10], [0.36, 13], [0.6, -24], [0.86, -10], [1.06, 0]],
    bras: { S: [[0, 0, 0, 0], [0.14, 32, 4, -30], [0.32, 52, 24, -46], [0.54, 32, 6, -26], [0.78, 14, 0, -6], [1.06, 0, 0, 0]], O: [[0, 0, 0, 0], [0.14, 30, 34, -34], [0.32, 46, 46, -48], [0.54, 28, 18, -28], [0.78, 12, 10, 0], [1.06, 0, 0, 0]] },
    regard: 9,
  },

  // Dépossédé à l'arrêt ou presque : le pied que l'autre vient de bousculer se lève, il recule d'un pas pour ne pas tomber, le buste en arrière,
  // les bras ouverts, puis il repart derrière elle.
  arrache: {
    duree: 0.88, fin: { pied: 'S', phase: 0.12 }, revient: 0.44,
    vitesse: [[0, 1, 0], [0.12, 0.5, -0.7], [0.26, 0.1, -1.0], [0.42, 0, -0.2], [0.5, 0, 0]],
    cote: [[0, 0], [0.08, 0.6], [0.2, 1.0], [0.36, 0.4], [0.48, 0]],
    sort: [[0.42, 0, 0], [0.64, 0, 1.4], [0.88, 0, 3.2]],
    tourne: [[0.3, 0], [0.78, 1]],
    appuis: {
      S: [[-1, 0.04, 0.16, 0, 8], [0.19, 0.5, 0.26, -0.14, 18, 70], [0.84, 9, 0.1, 0.16, 0]],
      O: [[0.36, 0.66, -0.2, 0.02, -18, 0], [0.72, 0.8, -0.12, 0.08, 2, 0]],
    },
    passages: { O: [[0.12, -0.22, 0.14, 0.16, 'corps', -10, 14]] },
    haut: [[0, 0.02], [0.1, 0.03], [0.22, 0], [0.36, -0.01], [0.58, 0], [0.88, 0]],
    ecart: [[0, 0], [0.2, 0.05], [0.4, 0.02], [0.88, 0]],
    tourneB: [[0, 0], [0.14, 10], [0.4, -12], [0.88, 0]],
    penche: [[0, 13], [0.12, 5], [0.24, -5], [0.38, 9], [0.56, 18], [0.88, 12]],
    roulis: [[0, 0], [0.14, 11], [0.28, 12], [0.48, -10], [0.88, 0]],
    epaules: [[0, 0], [0.12, 14], [0.28, 8], [0.46, -22], [0.68, -8], [0.88, 0]],
    bras: { S: [[0, 0, 0, 0], [0.14, 36, -10, -30], [0.28, 46, 12, -38], [0.52, 18, 4, -8], [0.88, 0, 0, 0]], O: [[0, 0, 0, 0], [0.14, 30, 36, -34], [0.28, 40, 42, -42], [0.52, 16, -4, -6], [0.88, 0, 0, 0]] },
    regard: 9,
  },

  // Dépossédé, et le corps de l'autre est en travers de sa course (un tacle les deux pieds plantés, ou de face) : il bute dessus, l'épaule la
  // première, sa jambe se pose loin sur le côté pour ne pas tomber, le buste revient, il pivote sur cet appui et repart.
  bute: {
    duree: 1.0, fin: { pied: 'O', phase: 0.12 }, revient: 0.5,
    vitesse: [[0, 0.7, 0], [0.12, 0.28, 0], [0.3, 0, -0.35], [0.5, 0, 0]],
    cote: [[0, 0.2], [0.1, 1.0], [0.24, 1.6], [0.42, 0.8], [0.58, 0]],
    sort: [[0.5, 0, 0], [0.74, 0, 1.3], [1, 0, 3.2]],
    tourne: [[0.38, 0], [0.88, 1]],
    appuis: {
      S: [[0.2, 0.74, 0.3, 0.12, 14, 60]],
      O: [[-1, 0.26, -0.12, 0.06, -4], [0.44, 0.62, -0.16, -0.06, -14, 20], [0.96, 9, -0.1, 0.16, 0]],
    },
    passages: { O: [[0.35, -0.14, -0.02, 0.06, 'corps', -8, 26]] },
    haut: [[0, 0], [0.1, 0], [0.22, -0.03], [0.4, -0.03], [0.6, -0.01], [1, 0]],
    ecart: [[0, 0], [0.2, 0.06], [0.42, 0.08], [0.64, -0.02], [1, 0]],
    tourneB: [[0, 0], [0.14, 12], [0.4, -12], [1, 0]],
    penche: [[0, 12], [0.08, 20], [0.2, 10], [0.36, 14], [0.58, 18], [1, 12]],
    roulis: [[0, 0], [0.12, 10], [0.26, 17], [0.46, 4], [0.62, -10], [1, 0]],
    epaules: [[0, 0], [0.1, 18], [0.28, 10], [0.5, -22], [0.72, -8], [1, 0]],
    bras: { S: [[0, 0, 0, 0], [0.12, 30, 20, -20], [0.28, 50, 8, -40], [0.5, 30, 0, -20], [0.74, 12, 0, 0], [1, 0, 0, 0]], O: [[0, 0, 0, 0], [0.1, 24, 40, -6], [0.26, 30, 44, -30], [0.5, 20, 10, -18], [0.74, 10, 6, 0], [1, 0, 0, 0]] },
    regard: 9,
  },

  // Le faux pas : un petit appui du mauvais côté, il se reprend.
  hesite: {
    duree: 0.5, fin: { pied: 'O', phase: 0.12 }, revient: 0.34,
    vitesse: [[0, 1, 0], [0.2, 0.6, 0], [0.5, 0.5, 0]],
    cote: [[0, 0], [0.07, 0.8], [0.16, 1.5], [0.27, 0.4], [0.38, -0.7], [0.5, -0.8]],
    tourne: [[0.3, 0], [0.5, 1]],
    appuis: { S: [[0.16, 0.42, 0.34, 0.03, 12, 0]], O: [[-1, 0.12, -0.2, 0.01, -8], [0.34, 9, -0.22, 0.02, -12]] },
    haut: [[0, -0.05], [0.18, -0.12], [0.34, -0.1], [0.5, -0.05]],
    ecart: [[0, 0], [0.16, 0.05], [0.34, 0], [0.5, 0]],
    penche: [[0, 11], [0.2, 15], [0.5, 12]],
    roulis: [[0, 0], [0.16, 11], [0.32, -5], [0.5, 0]],
    epaules: [[0, 0], [0.15, 13], [0.33, -10], [0.5, 0]],
    bras: { S: [[0, 0, 0, 0], [0.18, 20, 6, -16], [0.5, 0, 0, 0]], O: [[0, 0, 0, 0], [0.18, 14, 16, -10], [0.5, 0, 0, 0]] },
    regard: 9,
  },
};
for (const n of Object.keys(REACTIONS)) Object.assign(REACTIONS[n], { nom: n, touches: [], entree: { phase: 0, jeu: 1 }, sortie: [0, 180, 0] });

/** Ce qu'il fait devant chaque dribble : une feinte de côté l'envoie de l'autre ; un arrêt ou un crochet le laisse sur les talons. */
const DE_COTE = ['contrepied', 'croise', 'glisse'], COUPE = ['talons', 'glisse', 'contrepied'];
const DEVANT = {
  passement: DE_COTE, passement2: ['croise', 'glisse', 'contrepied'], elastico: ['glisse', 'contrepied', 'croise'], feinteCorps: DE_COTE, croqueta: ['contrepied', 'croise'], roule: DE_COTE,
  roulette: ['croise', 'contrepied'], pianote: ['contrepied', 'talons'], retrait: ['talons', 'contrepied'], derriere: ['talons', 'croise'], virgule: ['talons', 'glisse'],
  crochet: COUPE, crochetExt: COUPE, crochetTalon: ['talons', 'croise'], rateau: ['talons'], cruyff: ['talons', 'glisse'], sombrero: ['lobe'], arcEnCiel: ['lobe'], feinteFrappe: ['bloque'], petitPont: ['ferme'],
  arretDepart: ['talons'], talonTalon: ['talons', 'croise'], louche: ['tend'], grandPont: ['tend'],
  elasticoInv: ['glisse', 'contrepied', 'croise'], hocus: ['talons', 'contrepied'], vaEtVient: DE_COTE, pivot: ['croise', 'contrepied', 'talons'], rouleCrochet: ['contrepied', 'croise', 'glisse'], tourniquet: ['croise', 'talons'],
  croqueta2: ['croise', 'contrepied', 'glisse'], rabona: ['croise', 'glisse', 'contrepied'], passementInv: ['contrepied', 'glisse', 'croise'], roulePassement: ['croise', 'contrepied', 'glisse'], kangourou: ['tend', 'talons'],
};
/** Vers où il se retournera : celui qui l'a passé, là où il sera ; ou la balle en l'air ; ou, s'il est tenu par un joueur, son stick. */
function vers(m, o, D) {
  const V = o.veut, g = o.g, h = D.F.revient - (g?.donnees === D ? g.t : 0);
  if (m.humains[o.e] && m.controle[o.e] === o.i && V?.t === m.t && V.a > 0.3) return atan2(V.dx, V.dz);
  const b = m.balle, j = m.joueurs[D.de], q = b.possesseur == null || b.possesseur !== j.i ? b : j, t = Math.max(0.1, h);
  return atan2(q.p.x + q.v.x * t - o.p.x, q.p.z + q.v.z * t - o.p.z);
}
/** L'angle dont il se retournera (rad, vers le mauvais côté : + ; presque toujours −, par où l'autre est parti). */
function retour(m, o, D) {
  const a = D.c * enrouler(vers(m, o, D) - D.h0), max = 3.05;
  if (D.F.long) return clamp(a < 0.6 ? a + 2 * Math.PI : a, 2.4, 5.2);
  return clamp(a > 2.6 ? a - 2 * Math.PI : a, -max, max);
}

/**
 * o est pris : il joue la réaction « nom » (ou celle qui va avec le dribble « devant »), du mauvais côté (ux, uz : monde, unitaire).
 * Son élan entre dans la fiche ; son retour se vise jusqu'à ce qu'il se tourne (pasElimine).
 */
export function eliminer(m, j, o, devant, ux, uz, nom = null) {
  const h0 = o.cap, sn = sin(h0), cs = cos(h0), vz = o.v.x * sn + o.v.z * cs, lat = ux * cs - uz * sn;
  if (!nom) {
    // (il courait : il passe tout droit ; sinon une des réactions qui vont avec ce geste, pas deux fois la même)
    const L = vz > 2.4 && devant !== 'petitPont' ? ['depasse'] : DEVANT[devant] ?? DE_COTE; let k = Math.floor(m.rng.dribbles.u() * L.length * 0.999);
    if (L.length > 1 && L[k] === o.reaction) k = (k + 1) % L.length;
    nom = L[k];
  }
  const F = REACTIONS[nom], c = lat >= 0 ? 1 : -1;
  const D = { F, nom, c, x0: o.p.x, z0: o.p.z, h0, s0: vz, vx: c * (o.v.x * cs - o.v.z * sn), vz, out: 0, rattrape: [], plan: null, dcap: 0, k: 0, dit: -1, tenu: null, trompe: true, perdu: null, de: j.i };
  D.out = retour(m, o, D); D.plan = planifier(F, D);
  o.reaction = nom; o.tp = null; o.prepa = null; o.pont = null; o.demande = null; o.vise = null;
  lancerGeste(o, nom, { type: 'elimine', fin: F.duree, donnees: D });
  if (nom !== 'hesite') { o.recup = Math.max(o.recup, F.revient); o.d = Math.max(o.d, 0.2); }
}
/** À chaque pas : tant qu'il ne s'est pas tourné, il suit des yeux celui qui passe, et c'est là qu'il se retournera. */
export function pasElimine(m, o) {
  const g = o.g, D = g.donnees;
  if (D.nom !== 'hesite') { o.cedeA = D.de; o.cedeT = m.t; } // (il s'efface devant celui qui l'a passé : contacts.js)
  if (g.t >= D.F.tourne[0][0] - 1e-6) return;
  const out = retour(m, o, D);
  if (Math.abs(out - D.out) > 0.05) { D.out = out; D.plan = planifier(D.F, D); }
}

const eP = { x: 0, z: 0 };
/** (24/12) Le milieu de ses deux appuis dans t secondes, d'après sa fiche (un pied en l'air compte pour là où il se posera) : c'est là que passe un petit pont. */
export function entrePieds(o, t, out) {
  const g = o.g, D = g.donnees, u = g.t + t; let x = 0, z = 0;
  for (const c of 'SO') {
    const L = D.F.appuis[c], A = L.find((q) => q[1] > u) ?? L[L.length - 1];
    vuDuCorps(D.plan, Math.max(0, A[0]), A[2], A[3], eP); x += eP.x / 2; z += eP.z / 2;
  }
  return duDepart(D, x, z, out);
}

/** Il est éliminé et n'a pas fini de se reprendre : il ne gêne plus personne (gestes.js, adversaireProche). */
export const battu = (o) => o.g?.type === 'elimine' && o.g.nom !== 'hesite';
/** Il est hors du coup encore tant de secondes (ia.js, rolesDefense : un autre monte sur le porteur). */
export const horsDuCoup = (o) => (battu(o) ? Math.max(0, o.g.donnees.F.revient - o.g.t) + 0.5 : 0);

const asin = (x) => Math.PI / 2 - acos(x);
/** Passer à côté de celui qu'on vient de battre : dès pres (m) ; corps, balle : à combien de son axe (m) ; max : le détour (rad) ; garde : le côté choisi (s). */
export const LONGE = { pres: 1.9, corps: 0.56, balle: 0.42, max: 1, garde: 0.4 };
/**
 * (30/12) Dos à lui, il se retourne au stick vers un adversaire collé (tournerAutour) : jusqu'où il est collé (m) ; tourne : dès quel demi-tour
 * (rad) ; lent : à quelle allure au plus (m/s) ; angle : à combien de l'autre il part (rad), max : le détour (rad) ; garde : le temps de le passer (s) ;
 * lache : le stick a tourné de tant, il change d'avis (rad) ; ligne : il garde tant de terrain (m) ; autre : un second adversaire de ce côté, à moins de (m).
 */
export const AUTOUR = { pres: 1.45, tourne: 1.75, lent: 1.8, angle: 1.15, max: 1.3, garde: 0.9, lache: 0.5, ligne: 1.3, autre: 1.7 };
/**
 * (30/12) Se retourner vers celui qu'on a dans le dos, au stick seul. La touche partait tout droit, dans ses pieds : la balle perdue une fois sur
 * deux, et jamais passé. Il part à côté de lui, corps et balle ensemble, du côté où il y a le moins à tourner (sauf s'il y manque de terrain, ou s'il
 * y en a un autre) ; l'autre passé, il va où le stick le demande. Le joueur tenu seulement : l'ordinateur choisit entre protéger, passer et dribbler.
 */
export function tournerAutour(m, j, it) {
  const K = AUTOUR;
  if (!(it.dx || it.dz)) { j.autourT = -9; return; }
  const h = atan2(it.dx, it.dz); let o = null;
  if (m.t < (j.autourT ?? -9)) { if (Math.abs(enrouler(h - j.autourH)) < K.lache) o = m.joueurs[j.autourO]; else j.autourT = -9; }
  if (!o) {
    // (la balle est de l'autre côté de lui, ou il tourne le dos à là où il veut aller)
    const b = m.balle.p; let d = K.pres;
    if (hypot(j.v.x, j.v.z) > K.lent || (Math.abs(enrouler(h - j.cap)) < K.tourne && (b.x - j.p.x) * sin(h) + (b.z - j.p.z) * cos(h) > 0.05)) return;
    for (const q of m.joueurs) {
      if (q.e === j.e || q.absent || q.mode === 'sol') continue;
      const x = q.p.x - j.p.x, z = q.p.z - j.p.z, l = hypot(x, z);
      if (l < d && l > 1e-6 && Math.abs(enrouler(atan2(x, z) - h)) < K.angle) { d = l; o = q; }
    }
    if (!o) return;
    const e = enrouler(atan2(o.p.x - j.p.x, o.p.z - j.p.z) - h), cap = enrouler(j.cap - h) > 0 ? 0.03 : -0.03;
    let mieux = Infinity;
    for (const c of [1, -1]) {
      const v = clamp(e + c * K.angle, -K.max, K.max), x = j.p.x + 1.5 * sin(h + v), z = j.p.z + 1.5 * cos(h + v);
      let prix = Math.abs(v) - c * cap;
      if (Math.abs(x) > LX - K.ligne) prix += 0.6;
      for (const q of m.joueurs) if (q !== o && q.e !== j.e && !q.absent && q.mode !== 'sol' && hypot(q.p.x - x, q.p.z - z) < K.autre) prix += 0.5;
      if (prix < mieux) { mieux = prix; j.autourD = v; }
    }
    j.autourO = o.i; j.autourH = h; j.autourT = m.t + K.garde;
  }
  const x = o.p.x - j.p.x, z = o.p.z - j.p.z;
  if (Math.abs(enrouler(atan2(x, z) - h)) > 1.3 || hypot(x, z) > 1.9) { j.autourT = -9; return; }
  it.dx = sin(h + j.autourD); it.dz = cos(h + j.autourD);
}

/**
 * (25/12) Celui qu'il vient de battre est encore sur son chemin : il passe à côté de lui, et la balle aussi. Avant, une demi-seconde après un
 * tacle gagné, la touche suivante partait tout droit dans les jambes de l'autre ; elle y rebondissait et y restait, et tout était à refaire.
 * Tourne la course voulue it, de LONGE.max au plus, du côté qui demande le moins (gardé tant qu'il le longe). seul : il court vers la balle, elle
 * n'est pas à ses pieds ; seul son corps doit passer.
 */
export function longerBattu(m, j, it, seul = false) {
  if (!(it.dx || it.dz) || it.protege) return;
  const K = LONGE; let o = null, d = K.pres;
  for (const q of m.joueurs) if (q.e !== j.e && !q.absent && q.mode !== 'sol' && battu(q)) { const l = hypot(q.p.x - j.p.x, q.p.z - j.p.z); if (l < d) { d = l; o = q; } }
  if (!o || d < 1e-6) return;
  const h = atan2(it.dx, it.dz), b = m.balle.p, db = hypot(o.p.x - b.x, o.p.z - b.z);
  // (l'angle entre sa course et l'autre, vu de lui, puis de la balle ; et celui qu'il faut pour passer à côté ; à l'équerre, il s'en éloigne)
  const e = enrouler(h - atan2(o.p.x - j.p.x, o.p.z - j.p.z)), a = asin(Math.min(1, K.corps / d));
  const eb = seul || db < 1e-6 ? 9 : enrouler(h - atan2(o.p.x - b.x, o.p.z - b.z)), ab = asin(Math.min(1, K.balle / Math.max(db, 1e-6)));
  const manque = (c) => Math.max(0, Math.abs(e) < Math.PI / 2 ? a - c * e : 0, Math.abs(eb) < Math.PI / 2 ? ab - c * eb : 0);
  const g = manque(1), r = manque(-1);
  if (Math.min(g, r) <= 0) return;
  let c = g <= r ? 1 : -1;
  if (m.t < (j.longeT ?? -9) && (j.longeC > 0 ? g : r) < Math.min(g, r) + 0.5) c = j.longeC;
  j.longeC = c; j.longeT = m.t + K.garde;
  const H = h + c * Math.min(c > 0 ? g : r, K.max) * clamp((K.pres - d) / 0.4, 0, 1);
  it.dx = sin(H); it.dz = cos(H);
}

/** Ce qui arrive à o, qui s'y fait prendre à q (lire) ; seul : c'est lui, le défenseur qu'il a en face (un second ne fait qu'un faux pas). Vrai s'il est éliminé. */
function reagir(m, j, o, nom, c, h, q, seul) {
  const R = juger(q);
  if (q > 0) { o.trompeNom = nom; o.trompeT = m.t; }
  if (!R) {
    // (pas dupe : la balle est devant lui, il y va)
    if (hypot(m.balle.p.x - o.p.x, m.balle.p.z - o.p.z) < 2.4) { o.lit = m.t + 0.6; o.essai = 0; }
    return false;
  }
  o.prisT = m.t;
  const ux = -c * cos(h), uz = c * sin(h);
  if (R === 'hesite' || !seul) { eliminer(m, j, o, nom, ux, uz, 'hesite'); return false; }
  if (q > LECTURE.tombe && DEVANT[nom]?.[0] !== 'lobe' && m.rng.dribbles.u() < 0.45) { tomber(o, 'arriere'); m.ev('chute', { j: o.i, genre: 'arriere' }); }
  else eliminer(m, j, o, nom, ux, uz);
  return true;
}
/**
 * La feinte « nom » de j part maintenant (il sortira du côté c de l'axe h ; force : ce qu'elle vaut, 1 un passement ; plus : de combien
 * elle porte plus loin qu'un dribble, m ; kv : ce que compte leur vitesse dans le bon moment, 1 d'habitude). vus : ceux qui la voient ; le
 * plus proche est celui qu'il a en face. Renvoie qui est éliminé.
 */
export function leurrer(m, j, vus, nom, force, c, h, plus = 0, kv = 1) {
  const b = m.balle, sn = sin(h), cs = cos(h), loin = (o) => hypot(o.p.x - j.p.x, o.p.z - j.p.z);
  let qui = null;
  vus.sort((x, y) => loin(x) - loin(y) || x.i - y.i).forEach((o, k) => {
    const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, L = hypot(rx, rz) || 1, va = -(o.v.x * rx + o.v.z * rz) / L; // (à quelle vitesse il vient sur lui)
    const q = lire(m, j, o, nom, force, hypot(b.p.x - o.p.x, b.p.z - o.p.z) - plus, kv * (va + (j.v.x * rx + j.v.z * rz) / L), va, c * (o.v.z * sn - o.v.x * cs));
    if (reagir(m, j, o, nom, c, h, q, k === 0)) qui = o;
  });
  if (qui) { j.elance = ELANCE.duree; m.ev('trompe', { j: j.i, n: 1, nom, o: qui.i }); }
  return qui;
}

/** Le poursuivant : la vitesse qu'il lui faut le long de la course du porteur (m/s) ; pris à coup sûr en deçà de « pres » (m), jamais au-delà de « loin ». */
export const POURSUITE = { lance: 2.4, pres: 1.4, loin: 3.2 };
/**
 * (29/12, Bola : « Qu'ils agissent mieux avec le ballon. Avec le joueur. ») Ceux qui courent à ses trousses, sur le côté ou dans son dos
 * (vus) : le porteur s'arrête net ou coupe sa course, et le poursuivant lancé passe tout droit avant de pouvoir freiner (la fiche
 * « depasse »). Avant, un geste ne trompait que le défenseur d'en face ; celui qui le serrait à la course tournait avec lui comme sur un
 * rail. h : la course du porteur quand le geste est parti ; c : le côté où il sort. Plus le poursuivant va vite et plus il est près,
 * moins il peut freiner ; sa lecture et la ruse du porteur comptent comme pour une feinte, il se méfie s'il vient d'être pris, et le même
 * geste ne le prend pas deux fois de suite. Le
 * joueur tenu à la manette freine quand il veut : rien pour lui. Renvoie le premier qui est semé.
 */
export function semer(m, j, vus, nom, c, h) {
  const K = POURSUITE, L = LECTURE, sn = sin(h), cs = cos(h);
  let qui = null;
  for (const o of vus) {
    if (battu(o) || (m.humains[o.e] && m.controle[o.e] === o.i)) continue;
    const d = hypot(o.p.x - j.p.x, o.p.z - j.p.z), va = o.v.x * sn + o.v.z * cs;
    if (!(d < K.loin && va >= K.lance)) continue;
    const q = clamp(0.45 + (va - K.lance) / 2.2, 0, 1) * clamp((K.loin - d) / (K.loin - K.pres), 0, 1) * credule(m, j, o) * (o.trompeNom === nom && m.t - o.trompeT < L.deja[0] ? L.deja[1] : m.t - o.prisT < L.mefiant[0] ? L.mefiant[1] : 1);
    if (!(q >= L.hesite)) continue;
    o.trompeNom = nom; o.trompeT = m.t; o.prisT = m.t;
    eliminer(m, j, o, nom, -c * cs, c * sn, 'depasse');
    qui ??= o;
  }
  if (qui) { j.elance = ELANCE.duree; m.ev('trompe', { j: j.i, n: 1, nom, o: qui.i, seme: true }); }
  return qui;
}

/** La vitesse à laquelle un défenseur éliminé part du mauvais côté, t s après la feinte (m/s) : pour jouer un dribble d'avance (dribbles.js, place). */
export const partFaux = (t) => (t < 0.6 ? courbe(REACTIONS.contrepied.cote, t) : 0);
