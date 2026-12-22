// Les gestes techniques dessinés à la main (22/12, Sabri : « la roulette, j'ai l'impression qu'elle vient d'une animation
// préfaite […] que toi tu la fasses, c'est plus intéressant », « plusieurs types de dribbles, qui soient cohérents aussi avec
// le ballon »). Aucun clip : chaque geste est une fiche où le corps, les deux pieds et le ballon sont écrits ensemble, sur la
// même horloge. La simulation (monde.js) en lit le trajet du corps et les touches de balle ; le rendu (rendu/figures.js) en lit
// les appuis, le buste, les bras et le regard. Le ballon n'est jamais collé : il roule tout seul entre deux touches, et chaque
// touche l'envoie là où le pied suivant sera.
//
// Le repère d'une fiche. S : le côté où il sort (et le pied de ce côté) ; O : l'autre. x > 0 vers S, z devant, dans l'axe de
// sa course à l'instant dit ; les angles tournent vers S. La même fiche sert donc à gauche et à droite. Mètres, secondes,
// degrés. Une courbe est une liste de points [instant, valeur], reliés sans à-coup ni dépassement (courbe).
//
//   duree      le temps du geste ; il rend la main au pied qui vient de se poser (fin : ce pied, et sa phase)
//   entree     où en est la foulée quand il commence : la phase du pied S (0 : il se pose), et le jeu qu'on accepte
//   vitesse    [t, k, v] : son allure, k × l'allure d'entrée + v
//   cote       [t, m/s] : son pas de côté, vers S
//   tourne     [t, 0 → 1] : quand sa course tourne vers la sortie ; sortie : [min, max, sans stick] l'angle de sortie
//   lacet      [t, angle] : son corps, en plus de sa course (la roulette : un tour complet)
//   touches    le ballon : t ; pied ; surface ; ici : où il est au contact, du corps ; tient : combien de temps le pied reste
//              dessus (la semelle l'arrête, le tire, l'emmène) ; puis « va » : [t2, x, z] où il sera à t2, vu du corps ; ou
//              « v » : [k, x, z] sa vitesse après (k × l'allure d'entrée devant, plus x et z)
//   trompe     { t, rayon, plante, des } ce que ça fait aux défenseurs qui y croient
//   vmax       m/s : un geste qui s'arrête ou repart en arrière ne se fait pas plus vite que ça (dribbles.js en choisit un autre)
//   coupe      à partir de quand une passe ou une frappe demandée peut l'interrompre
//   appuis     par pied : [pose, départ, x, z, lacet, lacet au départ, instant dont on part (la pose)] ; un appui déjà en
//              cours au début : pose < 0
//   passages   par pied, en l'air : [t, x, z, hauteur, 'balle' ou 'corps', lacet, tangage] ; autour du ballon ou du corps
//   bassin…    haut (hauteur), ecart (vers S), tourneB (lacet du bassin), penche (buste vers l'avant), roulis (buste vers
//              S), epaules (elles tournent vers S), bras : [t, ouvert, devant, coude] par bras, en plus du balancier naturel
import { cos, exp, sin } from './maths.js';
import { PAS } from './constantes.js';

const DEG = Math.PI / 180;

/** La valeur d'une courbe [[t, v…], …] à l'instant t (colonne c) : cubique monotone, plate aux deux bouts. */
export function courbe(K, t, c = 1) {
  const n = K.length;
  if (t <= K[0][0]) return K[0][c];
  if (t >= K[n - 1][0]) return K[n - 1][c];
  let i = 1; while (K[i][0] < t) i++;
  const a = K[i - 1], b = K[i], h = b[0] - a[0], d = (b[c] - a[c]) / h;
  let m0 = 0, m1 = 0;
  if (i > 1) { const p = K[i - 2], e = (a[c] - p[c]) / (a[0] - p[0]); if (e * d > 0) m0 = (2 * e * d) / (e + d); }
  if (i < n - 1) { const q = K[i + 1], e = (q[c] - b[c]) / (q[0] - b[0]); if (e * d > 0) m1 = (2 * e * d) / (e + d); }
  const u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
  return a[c] * (2 * u3 - 3 * u2 + 1) + h * m0 * (u3 - 2 * u2 + u) + b[c] * (3 * u2 - 2 * u3) + h * m1 * (u3 - u2);
}

// ─────────────────────────────────────────── les fiches ───────────────────────────────────────────
export const FIGURES = {
  // Le passement : le pied O fait le tour du ballon, de l'intérieur vers l'extérieur, le corps part avec lui ; il se plante, et
  // l'extérieur du pied S emmène le ballon de l'autre côté.
  passement: {
    duree: 0.68, entree: { phase: 0.1, jeu: 0.14 }, coupe: 0.49, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.26, 0.74, 0.35], [0.47, 0.78, 0.6], [0.68, 0.92, 1.0]],
    cote: [[0, 0], [0.13, -0.961], [0.26, -1.555], [0.47, -0.087], [0.68, -0.542]],
    tourne: [[0.32, 0], [0.68, 1]], sortie: [18, 60, 36],
    touches: [{ t: 0.47, pied: 'S', surface: 'exterieur', ici: [0.071, 0.485], va: [0.88, 0.051, 0.708] }],
    trompe: { t: 0.2, rayon: 2.4, plante: 0.42, des: 0.18 },
    appuis: { S: [[-1, 0.215, 0.1, 0.02, 0], [0.561, 9, 0.097, 0.049, -22]], O: [[0.283, 0.456, -0.382, 0.293, -24, -11]] },
    passages: {
      O: [[0.121, 0.228, -0.097, 0.039, 'balle', 33, 6], [0.192, 0.001, 0.149, 0.263, 'balle', -19, -4], [0.234, -0.299, 0.056, 0.155, 'balle', -8, -2]],
    },
    haut: [[0, -0.03], [0.28, -0.08], [0.47, -0.045], [0.68, -0.02]],
    ecart: [[0, 0], [0.28, -0.09], [0.49, 0.03], [0.68, 0]],
    tourneB: [[0, 0], [0.23, -14], [0.47, 14], [0.68, 0]],
    penche: [[0, 8], [0.26, 15], [0.47, 13], [0.68, 9]],
    roulis: [[0, 0], [0.27, -14], [0.46, 9], [0.68, 3]],
    epaules: [[0, 0], [0.22, -18], [0.46, 14], [0.68, 0]],
  },

  // Le double passement : le pied S d'abord, puis le pied O, et l'extérieur du pied S repart avec.
  passement2: {
    duree: 0.94, entree: { phase: 0.62, jeu: 0.14 }, coupe: 0.75, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.28, 0.72, 0.35], [0.56, 0.62, 0.45], [0.74, 0.7, 0.7], [0.94, 0.86, 1.2]],
    cote: [[0, 0], [0.13, 1.567], [0.26, 1.708], [0.4, 0.016], [0.54, -1.594], [0.74, -0.138], [0.94, -0.218]],
    tourne: [[0.58, 0], [0.94, 1]], sortie: [18, 60, 36],
    touches: [{ t: 0.74, pied: 'S', surface: 'exterieur', ici: [0.062, 0.453], va: [1.14, 0.038, 0.684] }],
    trompe: { t: 0.42, rayon: 2.6, plante: 0.6, des: 0.24 },
    appuis: {
      O: [[-1, 0.169, -0.1, 0.02, 0], [0.55, 0.75, -0.331, 0.277, -25, -15]],
      S: [[0.283, 0.449, 0.338, -0.035, 42, 33], [0.865, 9, 0.199, -0.089, -23]],
    },
    passages: {
      S: [[0.104, -0.253, -0.084, 0.138, 'balle', -22, 6], [0.144, -0.075, 0.027, 0.28, 'balle', 10, -4], [0.187, 0.248, -0.075, 0.208, 'balle', -1, -2]],
      O: [[0.356, 0.173, -0.126, 0.149, 'balle', 22, 6], [0.426, 0.07, 0.137, 0.256, 'balle', -29, -4], [0.467, -0.244, 0.103, 0.22, 'balle', -18, -2]],
    },
    haut: [[0, -0.03], [0.25, -0.07], [0.38, -0.05], [0.52, -0.08], [0.7, -0.045], [0.9, -0.02]],
    ecart: [[0, 0], [0.24, 0.08], [0.52, -0.1], [0.72, 0.03], [0.9, 0]],
    tourneB: [[0, 0], [0.2, 13], [0.47, -15], [0.7, 14], [0.9, 0]],
    penche: [[0, 8], [0.25, 14], [0.52, 16], [0.7, 13], [0.9, 9]],
    roulis: [[0, 0], [0.23, 12], [0.5, -15], [0.69, 9], [0.9, 3]],
    epaules: [[0, 0], [0.19, 16], [0.45, -19], [0.69, 14], [0.9, 0]],
  },

  // La roulette : la semelle O arrête le ballon ; il l'enjambe en tournant le dos au défenseur ; la semelle S le tire et
  // l'emmène ; il finit son tour, le ballon devant lui.
  roulette: {
    duree: 0.96, entree: { phase: 0.8, jeu: 0.16 }, coupe: 0.72, fin: { pied: 'S', phase: 0.2 },
    vitesse: [[0, 1, 0], [0.3, 0.16, 1.7], [0.45, 0.06, 1.5], [0.6, 0.1, 1.6], [0.8, 0.3, 1.8], [0.96, 0.5, 1.8]],
    cote: [[0, 0], [0.3, 0.681], [0.5, 0.538], [0.75, 0.648], [0.96, 0.119]],
    tourne: [[0.5, 0], [0.96, 1]], sortie: [10, 45, 28],
    lacet: [[0.05, 0], [0.32, 68], [0.5, 180], [0.66, 280], [0.8, 338], [0.96, 360]],
    touches: [
      { t: 0.18, pied: 'O', surface: 'semelle', ici: [-0.077, 0.426], tient: 0.15, v: [0, 0.951, -0.559] },
      { t: 0.532, pied: 'S', surface: 'semelle', ici: [-0.037, -0.251], tient: 0.17, va: [1.08, 0.116, 0.622] },
    ],
    trompe: { t: 0.18, rayon: 2.6, plante: 0.8, des: 0.2 }, intouchable: 0.75,
    appuis: {
      O: [[-1, 0.041, -0.1, 0.02, 0], [0.432, 0.72, -0.056, 0.463, 111, 255]],
      S: [[0.149, 0.328, 0.191, 0.279, 40, 82], [0.879, 9, -0.064, -0.13, -42, 7]],
    },
    passages: { O: [[0.376, -0.094, 0.269, 0.238, 'balle', 72, 8]], S: [[0.417, 0.206, -0.181, 0.206, 'balle', 131, 14]] },
    haut: [[0, -0.02], [0.18, -0.03], [0.38, 0.0], [0.52, -0.05], [0.72, -0.05], [0.96, -0.02]],
    ecart: [[0, 0], [0.3, 0.02], [0.55, 0.09], [0.8, 0.02], [0.96, 0]],
    penche: [[0, 8], [0.2, 14], [0.45, 16], [0.7, 12], [0.96, 9]],
    roulis: [[0, 0], [0.25, 6], [0.5, 9], [0.75, 5], [0.96, 0]],
    epaules: [[0, 0], [0.2, 26], [0.5, 24], [0.75, 8], [0.96, 0]],
    bras: { S: [[0, 0, 0, 0], [0.3, 22, -14, 6], [0.6, 26, -8, 0], [0.96, 0, 0, 0]], O: [[0, 0, 0, 0], [0.3, 18, 16, 4], [0.6, 26, 8, 0], [0.96, 0, 0, 0]] },
    regard: 0.56,
  },

  // La croqueta : de l'intérieur d'un pied à l'intérieur de l'autre, le corps glisse de côté avec le ballon.
  croqueta: {
    duree: 0.54, entree: { phase: 0.06, jeu: 0.14 }, coupe: 0.32, fin: { pied: 'S', phase: 0.22 },
    vitesse: [[0, 1, 0], [0.2, 0.78, 0.2], [0.34, 0.8, 0.5], [0.54, 0.95, 0.9]],
    cote: [[0, 0], [0.12, 1.64], [0.27, 1.53], [0.42, 0.44], [0.54, -0.15]],
    tourne: [[0.26, 0], [0.54, 1]], sortie: [0, 35, 12],
    touches: [
      { t: 0.1, pied: 'O', surface: 'interieur', ici: [-0.072, 0.36], tient: 0.03, va: [0.3, 0.12, 0.47] },
      { t: 0.292, pied: 'S', surface: 'interieur', ici: [0.134, 0.47], tient: 0.03, va: [0.74, 0.03, 0.65] },
    ],
    trompe: { t: 0.1, rayon: 2.2, plante: 0.45, des: 0.16 },
    appuis: { S: [[-1, 0.08, 0.1, 0.02, 0], [0.378, 9, 0.21, 0.17, 14]], O: [[0.2, 0.35, -0.1, 0.09, -22, -8]] },
    passages: { S: [[0.246, 0.24, 0.19, 0.09, 'corps', 20, 4]] },
    haut: [[0, -0.04], [0.14, -0.07], [0.24, -0.03], [0.34, -0.07], [0.54, -0.02]],
    ecart: [[0, 0], [0.12, 0.05], [0.3, 0.02], [0.54, 0]],
    tourneB: [[0, 0], [0.12, 10], [0.3, -10], [0.54, 0]],
    penche: [[0, 9], [0.2, 14], [0.54, 9]],
    roulis: [[0, 0], [0.13, 12], [0.32, -9], [0.54, 2]],
    epaules: [[0, 0], [0.12, -10], [0.32, 10], [0.54, 0]],
  },

  // L'élastico : l'extérieur du pied O pousse le ballon dehors, le pied tourne autour et l'intérieur le ramène d'un coup sec.
  elastico: {
    duree: 0.6, entree: { phase: 0.02, jeu: 0.13 }, coupe: 0.36, fin: { pied: 'S', phase: 0.12 },
    vitesse: [[0, 1, 0], [0.18, 0.76, 0.15], [0.34, 0.74, 0.4], [0.6, 0.92, 1.0]],
    cote: [[0, 0], [0.16, -1.184], [0.28, -0.064], [0.44, 0.213], [0.6, -0.501]],
    tourne: [[0.3, 0], [0.6, 1]], sortie: [12, 55, 30],
    touches: [
      { t: 0.15, pied: 'O', surface: 'exterieur', ici: [-0.145, 0.448], tient: 0.05, v: [0.9, -0.698, 0.652] },
      { t: 0.322, pied: 'O', surface: 'interieur', ici: [-0.164, 0.55], tient: 0.04, va: [0.82, -0.039, 0.743] },
    ],
    trompe: { t: 0.17, rayon: 2.3, plante: 0.5, des: 0.2 },
    appuis: { S: [[-1, 0.27, 0.1, 0.16, 4, 14], [0.509, 9, 0.154, -0.061, 0]], O: [[0.416, 0.463, -0.239, 0.209, -23, -3]] },
    passages: { O: [[0.236, 0.009, -0.285, -0.008, 'balle', -15, 50]] },
    haut: [[0, -0.04], [0.16, -0.06], [0.31, -0.07], [0.6, -0.02]],
    ecart: [[0, 0], [0.18, -0.07], [0.34, 0.05], [0.6, 0]],
    tourneB: [[0, 0], [0.17, -14], [0.33, 14], [0.6, 0]],
    penche: [[0, 9], [0.2, 14], [0.36, 15], [0.6, 9]],
    roulis: [[0, 0], [0.18, -13], [0.35, 11], [0.6, 2]],
    epaules: [[0, 0], [0.16, -18], [0.34, 16], [0.6, 0]],
  },

  // Le roulé de semelle : la semelle O fait rouler le ballon devant lui, de côté ; il croise, et le pied S repart avec.
  roule: {
    duree: 0.74, entree: { phase: 0.02, jeu: 0.14 }, coupe: 0.56, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.26, 0.66, 0.2], [0.52, 0.72, 0.5], [0.74, 0.92, 1.0]],
    cote: [[0, 0], [0.14, 1.999], [0.28, 0.89], [0.42, 0.027], [0.56, 0.068], [0.74, -0.187]],
    tourne: [[0.4, 0], [0.74, 1]], sortie: [8, 50, 24],
    touches: [
      { t: 0.12, pied: 'O', surface: 'semelle', ici: [-0.003, 0.52], tient: 0.15, va: [0.54, 0.113, 0.498] },
      { t: 0.566, pied: 'S', surface: 'interieur', ici: [0.128, 0.499], va: [0.98, 0.029, 0.695] },
    ],
    trompe: { t: 0.14, rayon: 2.3, plante: 0.45, des: 0.16 },
    appuis: {
      S: [[-1, 0.167, 0.1, 0.14, 4], [0.283, 0.332, -0.033, -0.171, 4, 18], [0.682, 9, 0.177, 0.112, 11]],
      O: [[0.358, 0.589, -0.197, -0.063, -33, -3]],
    },
    passages: {},
    haut: [[0, -0.03], [0.14, -0.05], [0.3, -0.06], [0.48, -0.07], [0.74, -0.02]],
    ecart: [[0, 0], [0.16, -0.03], [0.34, 0.05], [0.74, 0]],
    tourneB: [[0, 0], [0.2, 10], [0.44, 16], [0.74, 0]],
    penche: [[0, 9], [0.2, 13], [0.46, 14], [0.74, 9]],
    roulis: [[0, 0], [0.18, -8], [0.4, 10], [0.74, 2]],
    epaules: [[0, 0], [0.2, -12], [0.46, 12], [0.74, 0]],
  },

  // La feinte de corps : un grand appui du côté O, l'épaule tombe, et l'extérieur du pied S part de l'autre côté.
  feinteCorps: {
    duree: 0.52, entree: { phase: 0.14, jeu: 0.16 }, coupe: 0.36, fin: { pied: 'S', phase: 0.12 },
    vitesse: [[0, 1, 0], [0.2, 0.74, 0.25], [0.34, 0.78, 0.6], [0.52, 0.94, 1.1]],
    cote: [[0, 0], [0.12, -0.47], [0.2, -0.43], [0.34, 0.8], [0.52, -0.29]],
    tourne: [[0.2, 0], [0.52, 1]], sortie: [18, 65, 40],
    touches: [{ t: 0.34, pied: 'S', surface: 'exterieur', ici: [0.127, 0.47], va: [0.72, 0.06, 0.64] }],
    trompe: { t: 0.14, rayon: 2.3, plante: 0.4, des: 0.18 },
    appuis: { S: [[-1, 0.07, 0.1, 0.02, 0], [0.416, 9, 0.09, 0.01, -9]], O: [[0.183, 0.3, -0.21, 0.22, -14, -11]] },
    passages: {},
    haut: [[0, -0.03], [0.18, -0.1], [0.34, -0.05], [0.52, -0.02]],
    ecart: [[0, 0], [0.18, -0.13], [0.36, 0.03], [0.52, 0]],
    tourneB: [[0, 0], [0.16, -16], [0.34, 14], [0.52, 0]],
    penche: [[0, 8], [0.18, 18], [0.34, 13], [0.52, 9]],
    roulis: [[0, 0], [0.17, -19], [0.34, 9], [0.52, 3]],
    epaules: [[0, 0], [0.15, -24], [0.33, 14], [0.52, 0]],
  },

  // Le crochet derrière la jambe d'appui : l'élan d'une frappe, puis l'intérieur du pied O tire le ballon derrière l'autre
  // jambe ; il repart dans l'autre sens.
  virgule: {
    duree: 1.16, entree: { phase: 0.62, jeu: 0.3 }, vmax: 1.6, coupe: 0.94, fin: { pied: 'S', phase: 0.16 },
    vitesse: [[0, 1, 0.5], [0.2, 0.7, 1.25], [0.36, 0.15, 0.5], [0.5, 0, 0.1], [0.76, 0, 0.5], [1.16, 0.5, 1.8]],
    cote: [[0, 0], [0.5, 0.368], [0.74, 0.009], [0.92, 1.356], [1.16, -0.217]],
    tourne: [[0.52, 0], [1.08, 1]], sortie: [100, 150, 125],
    touches: [
      { t: 0.48, pied: 'O', surface: 'interieur', ici: [-0.105, 0.326], tient: 0.06, v: [0, 1.713, -1.348] },
      { t: 0.951, pied: 'S', surface: 'avant', ici: [0.109, 0.382], va: [1.32, 0.072, 0.898] },
    ],
    trompe: { t: 0.32, rayon: 2.8, plante: 0.6, des: 0.18 },
    appuis: {
      S: [[0.253, 0.684, 0.264, 0.471, 45, 18], [1.028, 9, 0.155, -0.167, -18]],
      O: [[-1, 0.179, -0.1, 0, 0], [0.648, 0.999, -0.313, -0.063, -3, 6]],
    },
    passages: { O: [[0.297, -0.257, -0.441, 0.217, 'balle', -14, 50], [0.392, -0.179, 0.13, 0.189, 'balle', 57, 10]] },
    haut: [[0.0, -0.02], [0.28, -0.05], [0.5, -0.1], [0.72, -0.08], [1.16, -0.02]],
    ecart: [[0.0, 0], [0.48, 0.02], [1.16, 0]],
    tourneB: [[0.0, 0], [0.3, -16], [0.54, 16], [0.84, 8], [1.16, 0]],
    penche: [[0.0, 8], [0.3, 2], [0.5, 18], [0.84, 14], [1.16, 10]],
    roulis: [[0.0, 0], [0.33, 6], [0.56, 12], [0.84, 6], [1.16, 0]],
    epaules: [[0.0, 0], [0.3, -22], [0.54, 24], [0.84, 8], [1.16, 0]],
    bras: { S: [[0, 0, 0, 0], [0.28, 34, 18, -10], [0.48, 24, -20, 0], [1, 0, 0, 0]], O: [[0, 0, 0, 0], [0.28, 10, -26, 0], [0.48, 20, 18, 0], [1, 0, 0, 0]] },
  },

  // Le V : la semelle O ramène le ballon, l'intérieur du même pied le renvoie de l'autre côté.
  retrait: {
    duree: 0.78, entree: { phase: 0.8, jeu: 0.3 }, vmax: 3.4, coupe: 0.52, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.12, 0.5, 0.2], [0.24, 0.12, 0], [0.42, 0, -0.1], [0.56, 0.1, 0.9], [0.78, 0.5, 1.8]],
    cote: [[0, 0], [0.32, -0.1], [0.48, 0.44], [0.78, 0.03]],
    tourne: [[0.4, 0], [0.76, 1]], sortie: [30, 100, 60],
    touches: [
      { t: 0.14, pied: 'O', surface: 'semelle', ici: [-0.076, 0.44], tient: 0.18, v: [0, -0.17, -1.25] },
      { t: 0.45, pied: 'O', surface: 'interieur', ici: [-0.123, 0.23], tient: 0.04, va: [0.98, -0.02, 0.6] },
    ],
    trompe: { t: 0.14, rayon: 2.2, plante: 0.5, des: 0.16 },
    appuis: { S: [[0.066, 0.53, 0.22, 0.1, 7, 25], [0.666, 9, 0.19, 0.07, 7]], O: [[0.588, 0.75, -0.19, 0.04, -9, -1]] },
    passages: { O: [[0.371, -0.28, -0.13, 0.14, 'balle', -16, 8]] },
    haut: [[0, -0.03], [0.14, -0.04], [0.3, -0.08], [0.46, -0.07], [0.74, -0.02]],
    ecart: [[0, 0], [0.2, 0.05], [0.44, 0.06], [0.74, 0]],
    tourneB: [[0, 0], [0.24, -10], [0.46, 16], [0.74, 0]],
    penche: [[0, 9], [0.16, 6], [0.3, 13], [0.5, 15], [0.74, 10]],
    roulis: [[0, 0], [0.2, 4], [0.46, 10], [0.74, 2]],
    epaules: [[0, 0], [0.22, -14], [0.46, 16], [0.74, 0]],
  },

  // Le L : la semelle O ramène le ballon, l'intérieur le glisse derrière la jambe d'appui.
  derriere: {
    duree: 1.12, entree: { phase: 0.72, jeu: 0.3 }, vmax: 3.4, coupe: 0.94, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0.3], [0.16, 0.42, 0.9], [0.3, 0.06, 0.6], [0.46, 0, 0.15], [0.7, 0, 0.3], [1.12, 0.5, 1.8]],
    cote: [[0, 0], [0.3, 0.035], [0.5, -0.645], [0.66, 0.252], [0.9, 1.24], [1.12, 2.007]],
    tourne: [[0.6, 0], [1.06, 1]], sortie: [60, 110, 85],
    touches: [
      { t: 0.24, pied: 'O', surface: 'semelle', ici: [-0.048, 0.468], tient: 0.2, v: [0, -0.218, -1.39] },
      { t: 0.62, pied: 'O', surface: 'interieur', ici: [0.002, 0.113], tient: 0.05, v: [0, 1.874, -0.194] },
      { t: 0.956, pied: 'S', surface: 'avant', ici: [0.057, 0.183], va: [1.32, 0.129, 0.748] },
    ],
    trompe: { t: 0.24, rayon: 2.2, plante: 0.55, des: 0.16 },
    appuis: {
      S: [[0.222, 0.818, 0.192, 0.49, 21, -10], [1.171, 9, 0.229, -0.068, 24]],
      O: [[-1, 0.117, -0.1, 0, 0], [0.78, 1.021, -0.082, -0.116, -35, -86]],
    },
    passages: { O: [[0.506, -0.329, -0.122, 0.219, 'balle', -28, 8]] },
    haut: [[0.0, -0.03], [0.24, -0.05], [0.42, -0.08], [0.6, -0.1], [1.12, -0.02]],
    ecart: [[0.0, 0], [0.3, 0.05], [0.6, 0.07], [1.12, 0]],
    tourneB: [[0.0, 0], [0.38, -8], [0.62, 20], [1.12, 0]],
    penche: [[0.0, 9], [0.24, 7], [0.44, 13], [0.62, 18], [1.12, 10]],
    roulis: [[0.0, 0], [0.3, 4], [0.62, 12], [1.12, 2]],
    epaules: [[0.0, 0], [0.36, -14], [0.62, 22], [1.12, 0]],
  },

  // Les touches de semelle, sur place : un pied, l'autre, encore un, et il part.
  pianote: {
    duree: 1.0, entree: { phase: 0.9, jeu: 0.5 }, coupe: 0.76, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.2, 0.15, 0.1], [0.62, 0, 0.15], [0.76, 0.1, 0.8], [1.0, 0.4, 2.1]],
    cote: [[0, 0], [0.62, 0.137], [0.76, 0.913], [1, -0.594]],
    tourne: [[0.6, 0], [1.0, 1]], sortie: [20, 90, 45],
    touches: [
      { t: 0.12, pied: 'O', surface: 'semelle', ici: [-0.015, 0.404], tient: 0.05, v: [0, -0.139, -0.422] },
      { t: 0.303, pied: 'S', surface: 'semelle', ici: [-0.034, 0.302], tient: 0.05, v: [0, 0.107, 0.648] },
      { t: 0.514, pied: 'O', surface: 'semelle', ici: [-0.032, 0.356], tient: 0.05, v: [0, 0.77, 0.099] },
      { t: 0.779, pied: 'S', surface: 'exterieur', ici: [-0.081, 0.278], va: [1.2, 0.017, 0.694] },
    ],
    trompe: { t: 0.5, rayon: 2.0, plante: 0.35, des: 0.14 },
    appuis: {
      S: [[-1, 0.191, 0.12, 0, 6], [0.439, 0.654, 0.102, -0.279, 18], [0.898, 9, 0.257, -0.039, 0]],
      O: [[0.23, 0.399, -0.177, -0.062, -39], [0.635, 0.851, -0.16, -0.119, -3, 6]],
    },
    passages: {},
    haut: [[0, -0.05], [0.12, -0.03], [0.22, -0.05], [0.31, -0.03], [0.41, -0.05], [0.5, -0.03], [0.64, -0.08], [1.0, -0.02]],
    ecart: [[0, 0], [0.12, 0.05], [0.31, -0.05], [0.5, 0.05], [0.64, -0.06], [0.8, 0.02], [1.0, 0]],
    tourneB: [[0, 0], [0.6, -10], [0.76, 14], [1.0, 0]],
    penche: [[0, 10], [0.5, 13], [0.76, 15], [1.0, 10]],
    roulis: [[0, 0], [0.12, 4], [0.31, -4], [0.5, 4], [0.64, -11], [0.78, 8], [1.0, 2]],
    epaules: [[0, 0], [0.12, 6], [0.31, -6], [0.5, 6], [0.64, -16], [0.78, 14], [1.0, 0]],
  },
};
for (const n of Object.keys(FIGURES)) FIGURES[n].nom = n;

// ─────────────────────────────────────────── le trajet du corps ───────────────────────────────────────────
/** L'allure d'un geste (m/s), pour une allure d'entrée s : au-delà de 3 m/s, il se ramasse (des pieds plantés ne vont pas à 7 m/s). */
export const allureFigure = (s) => (s <= 3 ? s : 3 + 2 * (1 - exp(-(s - 3) / 2.6)));

/**
 * Le trajet du corps pendant une figure, un point par pas de jeu, dans le repère de son départ (x vers S, z devant, cap : l'angle
 * dont sa course a tourné vers S). vx, vz : sa vitesse d'entrée dans ce repère ; out : l'angle de sortie (rad) ; jusqua : ne
 * calculer que les premiers instants (s).
 */
export function planifier(F, { s0, vx = 0, vz = 0, out = 0 }, jusqua = F.duree) {
  const n = Math.min(Math.round(F.duree / PAS), Math.ceil(jusqua / PAS) + 1), P = { n, out, s0, x: new Float64Array(n + 1), z: new Float64Array(n + 1), cap: new Float64Array(n + 1) };
  const s = allureFigure(s0), pris = Math.min(0.2, Math.max(0.1, (s0 - s) / 13)); // (le temps de prendre cette allure)
  let x = 0, z = 0;
  for (let i = 0; i <= n; i++) {
    const t = i * PAS, a = out * courbe(F.tourne, t);
    P.x[i] = x; P.z[i] = z; P.cap[i] = a;
    const tm = t + PAS / 2, sa = sin(a), ca = cos(a);
    const vf = s * courbe(F.vitesse, tm, 1) + courbe(F.vitesse, tm, 2), vl = courbe(F.cote, tm);
    let wx = sa * vf + ca * vl, wz = ca * vf - sa * vl;
    if (tm < pris) { const f = tm / pris; wx = vx + (wx - vx) * f; wz = vz + (wz - vz) * f; }
    x += wx * PAS; z += wz * PAS;
  }
  return P;
}
/** Le corps rattrape (ex, ez) m entre t0 et t1, sans à-coup : le ballon n'est pas tout à fait où la fiche le voulait. */
export function corriger(P, t0, t1, ex, ez) {
  const h = Math.max(PAS, t1 - t0);
  for (let i = Math.max(0, Math.floor(t0 / PAS)); i <= P.n; i++) {
    const u = Math.max(0, Math.min(1, (i * PAS - t0) / h)), k = u * u * u * (10 - 15 * u + 6 * u * u);
    P.x[i] += ex * k; P.z[i] += ez * k;
  }
  return P;
}

/** Le point du trajet à l'instant t : out.x, out.z, out.cap ; après la fin, tout droit à la même vitesse. */
export function auPlan(P, t, out) {
  const f = t / PAS;
  if (f <= 0) { out.x = P.x[0]; out.z = P.z[0]; out.cap = P.cap[0]; return out; }
  if (f >= P.n) {
    const k = f - P.n, a = P.n;
    out.x = P.x[a] + (P.x[a] - P.x[a - 1]) * k; out.z = P.z[a] + (P.z[a] - P.z[a - 1]) * k; out.cap = P.cap[a]; return out;
  }
  const i = Math.floor(f), u = f - i;
  out.x = P.x[i] + (P.x[i + 1] - P.x[i]) * u; out.z = P.z[i] + (P.z[i + 1] - P.z[i]) * u; out.cap = P.cap[i] + (P.cap[i + 1] - P.cap[i]) * u;
  return out;
}

const A = { x: 0, z: 0, cap: 0 };
/** Un point vu du corps (x vers S, z devant, dans l'axe de sa course) à l'instant t, dans le repère du départ. */
export function vuDuCorps(P, t, x, z, out) {
  auPlan(P, t, A);
  const s = sin(A.cap), c = cos(A.cap);
  out.x = A.x + c * x + s * z; out.z = A.z - s * x + c * z;
  return out;
}
/** Du repère du départ (D : { x0, z0, h0, c }) au monde du jeu. */
export function duDepart(D, x, z, out) {
  const s = sin(D.h0), c = cos(D.h0), l = D.c * x;
  out.x = D.x0 + c * l + s * z; out.z = D.z0 - s * l + c * z;
  return out;
}
/** Du monde du jeu au repère du départ. */
export function versDepart(D, X, Z, out) {
  const s = sin(D.h0), c = cos(D.h0), dx = X - D.x0, dz = Z - D.z0;
  out.x = D.c * (c * dx - s * dz); out.z = s * dx + c * dz;
  return out;
}

/** Le lacet du corps en plus de sa course (rad, vers sa gauche si positif) : pour le rendu, et rien d'autre. */
export const lacetFigure = (F, c, t) => (F.lacet ? c * courbe(F.lacet, t) * DEG : 0);

/** L'angle de sortie d'une fiche (rad, vers S) pour un stick à l'angle a (rad, vers S ; null : pas de stick). */
export function sortieDe(F, a) {
  const [lo, hi, def] = F.sortie;
  return (a == null ? def : Math.max(lo, Math.min(hi, a / DEG))) * DEG;
}

/** La foulée (corps.js, j.phase) où la fiche le laisse à l'instant t : le dernier pied posé, et depuis quand. */
export function phaseFigure(F, c, t) {
  if (F.phase) { const x = courbe(F.phase, t) + (c > 0 ? 0 : 0.5); return x < 0 ? x + 2 : x; } // (un coup de pied, frappes.js : la foulée qu'il continue)
  let pied = F.fin.pied, x = F.fin.phase;
  if (t < F.duree - 1e-6) {
    let mieux = -9;
    for (const p of ['S', 'O']) for (const A of F.appuis[p] ?? []) if (A[0] <= t && A[0] > mieux) { mieux = A[0]; pied = p; }
    x = Math.min(0.3, 1.6 * (t - Math.max(0, mieux)));
  }
  return x + ((pied === 'S') === (c > 0) ? 0 : 0.5);
}
