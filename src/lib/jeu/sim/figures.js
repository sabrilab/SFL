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
//   sort       (22/12) un vrai changement de direction, pas un virage : « vitesse » ne va plus que dans l'axe de départ (il freine,
//              jusqu'à 0), et « sort » [t, k, v] grandit dans l'axe de sortie (il repart) ; entre les deux, son corps se tourne
//              (tourne) pendant qu'il glisse encore dans l'autre sens
//   cote       [t, m/s] : son pas de côté, vers S
//   tourne     [t, 0 → 1] : quand sa course tourne vers la sortie ; sortie : [min, max, sans stick] l'angle de sortie
//   lacet      [t, angle] : son corps, en plus de sa course (la roulette : un tour complet)
//   touches    le ballon : t ; pied ; surface ; ici : où il est au contact, du corps ; tient : combien de temps le pied reste
//              dessus (la semelle l'arrête, le tire, l'emmène) ; puis « va » : [t2, x, z] où il sera à t2, vu du corps ; ou
//              « v » : [k, x, z] sa vitesse après (k × l'allure d'entrée devant, plus x et z)
//              (23/12) « leve » : { vol, haut } il s'envole, passe au-dessus du défenseur, et il est à « haut » m de l'herbe au bout de
//              « vol » s (dribbles.js, lever) ; « guide » : [dt, x, hauteur, z] le pied le roule le long de l'autre jambe, plantée devant lui
//              (x et z depuis l'endroit où il l'a pris) ; « y » : sa hauteur au contact, s'il n'est plus au sol ; « monte » : m/s vers le
//              haut, avec « va » : une louche, il passe par-dessus une jambe et retombe là
//              (30/12) « pince » : les deux pieds, posés de chaque côté, serrent le ballon et le gardent le temps de « tient » (le kangourou),
//              le long de « guide » ; puis ils s'ouvrent, et il finit seul sa descente vers « va »
//   saut       (30/12) s : ce geste-là quitte vraiment l'herbe des deux pieds, ce temps-là au plus ; « haut » y suit la pesanteur
//   trompe     { t, rayon, plante, des } ce que ça fait aux défenseurs qui y croient
//              (30/12) « dos » : et à celui qu'il a dans le dos, à moins de tant de mètres (les autres gestes ne trompent que devant)
//   elan       (22/12) m : ce que le corps rattrape au plus avant la première touche ; au-delà, il attend que le ballon soit plus près
//              (un crochet joué tout de suite sur un ballon loin devant : il bondissait de 4 à 6 m/s avant de freiner)
//   vmin       m/s : un geste d'élan ne se fait pas à l'arrêt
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

  // (30/12) La double croqueta : d'un intérieur à l'autre, puis il revient. Le corps part d'un côté, le défenseur avec, et il s'en va de l'autre.
  croqueta2: {
    duree: 0.84, entree: { phase: 0.56, jeu: 0.14 }, vmax: 5.2, coupe: 0.64, fin: { pied: 'S', phase: 0.22 },
    vitesse: [[0, 1, 0], [0.2, 0.74, 0.2], [0.44, 0.66, 0.4], [0.62, 0.74, 0.7], [0.84, 0.92, 1.1]],
    cote: [[0, 0], [0.12, -1.3], [0.27, -1.1], [0.4, 0.905], [0.54, 1.53], [0.7, 0.406], [0.84, -0.127]],
    tourne: [[0.5, 0], [0.84, 1]], sortie: [2, 42, 18],
    touches: [
      { t: 0.1, pied: 'S', surface: 'interieur', ici: [0.072, 0.38], tient: 0.03, va: [0.31, -0.13, 0.459] },
      { t: 0.31, pied: 'O', surface: 'interieur', ici: [-0.131, 0.46], tient: 0.03, va: [0.54, 0.133, 0.467] },
      { t: 0.54, pied: 'S', surface: 'interieur', ici: [0.123, 0.477], tient: 0.03, va: [0.98, 0.017, 0.664] },
    ],
    trompe: { t: 0.12, rayon: 2.3, plante: 0.5, des: 0.2 },
    appuis: { O: [[-1, 0.08, -0.1, 0.02, 0], [0.389, 0.49, -0.2, 0.121, -10, -4]], S: [[0.19, 0.27, 0.12, 0.12, 16, 6], [0.64, 9, 0.228, 0.369, 26]] },
    passages: { O: [[0.25, -0.25, 0.2, 0.09, 'corps', -20, 4]], S: [[0.47, 0.24, 0.2, 0.09, 'corps', 20, 4]] },
    haut: [[0, -0.04], [0.14, -0.07], [0.24, -0.03], [0.34, -0.08], [0.46, -0.03], [0.57, -0.07], [0.84, -0.02]],
    ecart: [[0, 0], [0.12, -0.05], [0.33, 0.04], [0.54, 0.02], [0.84, 0]],
    tourneB: [[0, 0], [0.12, -10], [0.34, 11], [0.57, -9], [0.84, 0]],
    penche: [[0, 9], [0.2, 14], [0.54, 15], [0.84, 9]],
    roulis: [[0, 0], [0.13, -12], [0.35, 12], [0.58, -7], [0.84, 2]],
    epaules: [[0, 0], [0.12, 10], [0.35, -12], [0.58, 9], [0.84, 0]],
    bras: { S: [[0, 0, 0, 0], [0.14, 12, 10, -6], [0.36, 26, -8, -8], [0.6, 14, 8, -4], [0.84, 0, 0, 0]], O: [[0, 0, 0, 0], [0.14, 26, -8, -8], [0.36, 12, 10, -6], [0.6, 20, -6, -6], [0.84, 0, 0, 0]] },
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
  // jambe ; il repart dans l'autre sens. (23/12 : un geste à l'arrêt ; en marchant, son corps rattrapait la balle et elle passait dans sa
  // jambe d'appui : lancé, il fait le dribble derrière la jambe)
  virgule: {
    duree: 1.16, entree: { phase: 0.62, jeu: 0.3 }, vmax: 0.5, coupe: 0.94, fin: { pied: 'S', phase: 0.16 },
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

  // ── (22/12, Bola : « des vrais gestes techniques différents comme des crochets […] ou des trucs stylés ») les changements de direction ──
  // Le crochet intérieur : le pied S se plante devant, le corps freine et bascule vers la sortie ; le pied O fait le tour du ballon
  // et le ramène de l'intérieur devant l'autre jambe ; il se pose là, pousse, et le pied S repart dans la nouvelle direction.
  crochet: {
    duree: 0.58, entree: { phase: 0.93, jeu: 0.16 }, coupe: 0.3, elan: 0.18, fin: { pied: 'S', phase: 0.17 },
    vitesse: [[0, 1, 0], [0.08, 0.97, 0], [0.24, 0.42, 0], [0.42, 0, 0]],
    sort: [[0.14, 0, 0], [0.34, 0.3, 0.9], [0.58, 0.72, 1.5]],
    cote: [[0, 0], [0.28, -0.31], [0.58, -0.147]],
    tourne: [[0.1, 0], [0.46, 1]], sortie: [35, 125, 80],
    touches: [{ t: 0.2, pied: 'O', surface: 'interieur', ici: [-0.053, 0.338], tient: 0.03, va: [0.72, 0.018, 0.531] }],
    trompe: { t: 0.16, rayon: 2.4, plante: 0.45, des: 0.16 },
    appuis: { S: [[0.064, 0.241, 0.229, 0.184, 2, 26], [0.447, 9, 0.126, 0.146, 2]], O: [[0.304, 0.47, -0.213, 0.199, -13, 30]] },
    passages: { O: [[0.11, -0.24, -0.101, 0.1, 'balle', -6, 20]] },
    haut: [[0, -0.03], [0.18, -0.12], [0.32, -0.1], [0.58, -0.02]],
    ecart: [[0, 0], [0.2, 0.08], [0.34, 0.07], [0.58, 0]],
    tourneB: [[0, 0], [0.09, -10], [0.24, 20], [0.4, 10], [0.58, 0]],
    penche: [[0, 8], [0.14, 3], [0.3, 15], [0.58, 11]],
    roulis: [[0, 0], [0.14, 17], [0.3, 24], [0.44, 14], [0.58, 3]],
    epaules: [[0, 0], [0.1, -12], [0.28, 20], [0.58, 0]],
    bras: { S: [[0, 0, 0, 0], [0.18, 14, 16, -6], [0.4, 8, -10, 0], [0.58, 0, 0, 0]], O: [[0, 0, 0, 0], [0.2, 26, -12, -14], [0.4, 14, 12, 0], [0.58, 0, 0, 0]] },
  },

  // Le crochet extérieur : le pied O se plante loin de l'autre côté, tout le corps tombe vers la sortie ; l'extérieur du pied S
  // attrape le ballon par devant et l'emmène.
  crochetExt: {
    duree: 0.52, entree: { phase: 0.42, jeu: 0.16 }, coupe: 0.3, elan: 0.18, fin: { pied: 'S', phase: 0.26 },
    vitesse: [[0, 1, 0], [0.08, 0.95, 0], [0.24, 0.4, 0], [0.42, 0, 0]],
    sort: [[0.1, 0, 0], [0.32, 0.3, 1.1], [0.52, 0.72, 1.5]],
    cote: [[0, 0], [0.26, -0.125], [0.52, -0.201]],
    tourne: [[0.12, 0], [0.46, 1]], sortie: [35, 110, 70],
    touches: [{ t: 0.22, pied: 'S', surface: 'exterieur', ici: [0.129, 0.395], tient: 0.03, va: [0.68, 0.019, 0.573] }],
    trompe: { t: 0.16, rayon: 2.4, plante: 0.45, des: 0.16 },
    appuis: { S: [[0.37, 9, 0.12, 0.109, 1]], O: [[0.068, 0.251, -0.235, 0.255, -10, 10]] },
    passages: { S: [[0.127, -0.21, -0.048, 0.1, 'balle', 0, 20]] },
    haut: [[0, -0.03], [0.18, -0.12], [0.32, -0.08], [0.52, -0.02]],
    ecart: [[0, 0], [0.12, -0.05], [0.3, 0.09], [0.52, 0]],
    tourneB: [[0, 0], [0.14, -14], [0.3, 16], [0.52, 0]],
    penche: [[0, 8], [0.15, 6], [0.3, 16], [0.52, 11]],
    roulis: [[0, 0], [0.09, -9], [0.24, 25], [0.38, 18], [0.52, 4]],
    epaules: [[0, 0], [0.12, -20], [0.3, 18], [0.52, 0]],
  },

  // Le crochet du talon, en pleine course : il passe par-dessus le ballon ; pendant que la jambe S file devant, l'intérieur du
  // pied O le rabat derrière elle ; il se reçoit, pivote sur ce pied, et repart de ce côté.
  crochetTalon: {
    duree: 0.68, entree: { phase: 0.62, jeu: 0.13 }, vmin: 2.4, coupe: 0.44, elan: 0.2, fin: { pied: 'O', phase: 0.2 },
    vitesse: [[0, 1, 0], [0.22, 0.95, 0.1], [0.42, 0.3, 0], [0.56, 0, 0]],
    sort: [[0.26, 0, 0], [0.46, 0.3, 0.9], [0.68, 0.72, 1.5]],
    cote: [[0, 0], [0.3, 0.088], [0.68, -0.067]],
    tourne: [[0.2, 0], [0.56, 1]], sortie: [60, 130, 95],
    touches: [{ t: 0.24, pied: 'O', surface: 'interieur', ici: [-0.062, 0.097], tient: 0.03, va: [0.82, 0.02, 0.51] }],
    trompe: { t: 0.2, rayon: 2.5, plante: 0.55, des: 0.18 },
    appuis: { S: [[0.25, 0.532, 0.148, 0.22, 9, 57, 0.24, null, 'balle']], O: [[-1, 0.1, -0.209, -0.013, -5], [0.514, 9, -0.118, 0.195, 0]] },
    passages: { O: [[0.17, -0.239, -0.061, 0.15, 'balle', 10, 20]] },
    haut: [[0, -0.02], [0.17, 0.02], [0.36, -0.12], [0.5, -0.08], [0.68, -0.02]],
    ecart: [[0, 0], [0.24, -0.03], [0.4, 0.07], [0.68, 0]],
    tourneB: [[0, 0], [0.16, -10], [0.3, 18], [0.5, 8], [0.68, 0]],
    penche: [[0, 8], [0.2, 2], [0.34, 14], [0.68, 11]],
    roulis: [[0, 0], [0.18, -6], [0.36, 20], [0.5, 14], [0.68, 3]],
    epaules: [[0, 0], [0.16, -14], [0.34, 20], [0.68, 0]],
    bras: { S: [[0, 0, 0, 0], [0.2, 24, 16, -8], [0.4, 14, -12, 0], [0.68, 0, 0, 0]], O: [[0, 0, 0, 0], [0.2, 30, -16, -10], [0.4, 18, 14, 0], [0.68, 0, 0, 0]] },
  },

  // Le râteau : la semelle du pied S monte sur le ballon et le ramène en arrière pendant qu'il freine sur l'autre pied ; il
  // s'ouvre de ce côté, le ballon passe devant lui, et il repart d'où il vient.
  rateau: {
    duree: 1.0, entree: { phase: 0.6, jeu: 0.3 }, vmax: 4.5, coupe: 0.72, elan: 0.2, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.14, 0.75, 0], [0.34, 0.15, 0], [0.48, 0, 0]],
    sort: [[0.44, 0, 0], [0.7, 0.2, 0.9], [1.0, 0.6, 1.8]],
    cote: [[0, 0], [0.4, -0.004], [0.7, -0.016], [1, 0]],
    tourne: [[0.3, 0], [0.74, 1]], sortie: [140, 180, 165],
    touches: [
      { t: 0.15, pied: 'S', surface: 'semelle', ici: [0.148, 0.443], tient: 0.24, va: [0.7, -0.167, 0.351] },
      { t: 0.7, pied: 'O', surface: 'avant', ici: [-0.16, 0.36], va: [1.2, 0, 0.66] },
    ],
    trompe: { t: 0.16, rayon: 2.4, plante: 0.5, des: 0.16 },
    appuis: { O: [[0.084, 0.599, -0.191, 0.281, -2, 91], [0.85, 9.1, -0.1, 0.099, 0]], S: [[0.511, 0.861, 0.139, -0.206, 5, 30]] },
    passages: { S: [[0.454, 0.08, -0.362, 0.2, 'balle', 10, 10]] },
    haut: [[0, -0.03], [0.15, -0.04], [0.34, -0.1], [0.56, -0.1], [0.8, -0.06], [1.0, -0.02]],
    ecart: [[0, 0], [0.2, -0.05], [0.4, -0.04], [0.6, 0.03], [1.0, 0]],
    tourneB: [[0, 0], [0.26, 6], [0.48, 20], [0.74, 8], [1.0, 0]],
    penche: [[0, 8], [0.16, 0], [0.36, 13], [0.6, 16], [1.0, 11]],
    roulis: [[0, 0], [0.2, -5], [0.46, 8], [0.7, 8], [1.0, 2]],
    epaules: [[0, 0], [0.2, -6], [0.42, 24], [0.7, 12], [1.0, 0]],
    bras: { S: [[0, 0, 0, 0], [0.2, 20, 14, -6], [0.46, 26, -16, 0], [0.9, 0, 0, 0]], O: [[0, 0, 0, 0], [0.2, 26, -6, -6], [0.46, 18, 20, 0], [0.9, 0, 0, 0]] },
  },

  // Le Cruyff, lancé : il arme une frappe, le pied S se plante plus loin que le ballon ; le pied O passe devant, et son intérieur
  // le ramène derrière la jambe d'appui ; il pivote dessus et repart derrière lui.
  cruyff: {
    duree: 1.0, entree: { phase: 0.55, jeu: 0.2 }, vmax: 5.5, coupe: 0.7, elan: 0.3, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0.2], [0.26, 0.92, 0.6], [0.46, 0.35, 0.3], [0.64, 0, 0]],
    sort: [[0.5, 0, 0], [0.76, 0.2, 0.9], [1.0, 0.6, 1.7]],
    cote: [[0, 0], [0.46, 0.041], [0.74, -0.034], [1, 0.088]],
    tourne: [[0.34, 0], [0.86, 1]], sortie: [120, 180, 160],
    touches: [{ t: 0.46, pied: 'O', surface: 'interieur', ici: [-0.11, 0.126], tient: 0.05, va: [1.14, 0.026, 0.533] }],
    trompe: { t: 0.27, rayon: 2.8, plante: 0.65, des: 0.2 },
    appuis: { S: [[0.316, 0.699, 0.291, 0.163, 13, 39], [0.904, 9, 0.116, -0.021, -15]], O: [[-1, 0.15, -0.218, 0.266, -4], [0.648, 0.88, -0.091, 0.117, 0, 20]] },
    passages: { O: [[0.273, -0.207, -0.421, 0.42, 'corps', 0, 60], [0.386, -0.24, 0.078, 0.16, 'balle', 25, 10]] },
    haut: [[0, -0.02], [0.28, -0.04], [0.46, -0.12], [0.66, -0.1], [0.86, -0.06], [1.0, -0.02]],
    ecart: [[0, 0], [0.3, -0.02], [0.5, 0.05], [0.75, 0.03], [1.0, 0]],
    tourneB: [[0, 0], [0.27, -16], [0.48, 18], [0.76, 10], [1.0, 0]],
    penche: [[0, 8], [0.27, 1], [0.48, 18], [0.76, 15], [1.0, 11]],
    roulis: [[0, 0], [0.3, 5], [0.54, 14], [0.78, 8], [1.0, 2]],
    epaules: [[0, 0], [0.27, -22], [0.48, 22], [0.78, 10], [1.0, 0]],
    bras: { S: [[0, 0, 0, 0], [0.27, 36, 18, -10], [0.48, 24, -20, 0], [0.9, 0, 0, 0]], O: [[0, 0, 0, 0], [0.27, 12, -28, 0], [0.48, 22, 18, 0], [0.9, 0, 0, 0]] },
  },
  // (30/12) Dos au défenseur, collé à lui : l'épaule plonge d'un côté, la semelle du pied opposé à la sortie emmène le ballon en arc
  // autour du pied d'appui ; le corps tourne avec, toujours entre les deux, et il repart derrière lui.
  pivot: {
    duree: 1.12, entree: { phase: 0.5, jeu: 0.5 }, vmax: 2.4, coupe: 0.96, fin: { pied: 'S', phase: 0.12 },
    vitesse: [[0, 1, 0], [0.16, 0.3, 0], [0.34, 0.1, 0.4], [0.56, 0.1, 1.3], [0.8, 0.3, 1.9], [1.12, 0.5, 2.3]],
    cote: [[0, 0], [0.2, 0.872], [0.38, 0.984], [0.58, 0.001], [0.8, 0.03], [1.12, 0.012]],
    tourne: [[0.12, 0], [0.86, 1]], sortie: [115, 178, 155],
    touches: [
      { t: 0.2, pied: 'O', surface: 'semelle', ici: [-0.017, 0.453], tient: 0.22, va: [0.48, -0.074, 0.358] },
      { t: 0.48, pied: 'O', surface: 'semelle', ici: [-0.078, 0.387], tient: 0.16, va: [0.94, 0.085, 0.462] },
      { t: 0.94, pied: 'S', surface: 'avant', ici: [0.067, 0.437], va: [1.3, 0.04, 0.72] },
    ],
    trompe: { t: 0.2, rayon: 1.9, plante: 0.6, des: 0.3, dos: 1.8 },
    appuis: { S: [[-1, 0.038, 0.087, 0, -8], [0.135, 0.718, 0.286, 0.042, 40, 0], [1.02, 9, 0.12, 0.053, -10]], O: [[-1, 0.12, -0.102, 0.022, 0], [0.807, 0.94, -0.085, -0.07, -40, -10]] },
    passages: { S: [[0.098, 0.235, 0.006, 0.08, 'corps', 25, 6]] },
    haut: [[0, -0.03], [0.2, -0.07], [0.45, -0.1], [0.7, -0.085], [0.9, -0.05], [1.12, -0.02]],
    ecart: [[0, 0], [0.12, -0.04], [0.32, 0.01], [0.6, 0.04], [0.9, 0], [1.12, 0]],
    tourneB: [[0, 0], [0.12, -12], [0.32, 4], [0.56, 12], [0.8, 4], [1.12, 0]],
    penche: [[0, 9], [0.15, 13], [0.4, 17], [0.65, 16], [0.9, 15], [1.12, 10]],
    roulis: [[0, 0], [0.13, -9], [0.34, 6], [0.6, 11], [0.84, 7], [1.12, 1]],
    epaules: [[0, 0], [0.14, -18], [0.36, 12], [0.62, 16], [0.86, 6], [1.12, 0]],
    bras: { S: [[0, 0, 0, 0], [0.22, 30, -18, -8], [0.5, 42, -12, -12], [0.8, 22, 8, -6], [1.12, 0, 0, 0]], O: [[0, 0, 0, 0], [0.16, 12, -20, -6], [0.44, 30, 14, -10], [0.78, 24, 12, -6], [1.12, 0, 0, 0]] },
  },

  // ── (23/12) le ballon levé ──
  // Le sombrero : le pied S se plante à côté du ballon, le pied O glisse dessous et l'enlève d'un coup de cheville, le genou monte ; le
  // ballon passe au-dessus du défenseur, lui pousse sur le pied O et le contourne.
  sombrero: {
    duree: 0.66, entree: { phase: 0.92, jeu: 0.12 }, vmax: 5.8, coupe: 0.36, elan: 0.14, fin: { pied: 'O', phase: 0.16 },
    vitesse: [[0, 1, 0], [0.2, 0.72, 0.25], [0.36, 0.66, 0.6], [0.66, 0.85, 1.5]],
    cote: [[0, 0], [0.3, 0.1], [0.52, 0.9], [0.66, 1.2]],
    tourne: [[0.3, 0], [0.66, 1]], sortie: [0, 45, 20],
    touches: [{ t: 0.2, pied: 'O', surface: 'sous', ici: [-0.069, 0.562], tient: 0.05, leve: { vol: 1.12, haut: 0.95, loin: 2.6 } }],
    trompe: { t: 0.2, rayon: 2.6, plante: 0.3, des: 0.12 },
    appuis: { S: [[0.065, 0.44, 0.14, 0.3, 4, 12]], O: [[0.5, 9, -0.16, 0.2, 4]] },
    passages: { O: [[0.1, -0.058, -0.432, 0.093, 'balle', 0, 25], [0.318, 0.003, 0.361, 0.417, 'corps', 2, 4]] },
    haut: [[0, -0.03], [0.17, -0.1], [0.32, -0.03], [0.52, -0.07], [0.66, -0.02]],
    ecart: [[0, 0], [0.2, 0.04], [0.5, -0.03], [0.66, 0]],
    tourneB: [[0, 0], [0.14, -10], [0.3, 12], [0.66, 0]],
    penche: [[0, 9], [0.15, 13], [0.31, 1], [0.5, 8], [0.66, 10]],
    roulis: [[0, 0], [0.2, 4], [0.52, 9], [0.66, 4]],
    epaules: [[0, 0], [0.15, 12], [0.31, -14], [0.66, 0]],
    bras: { S: [[0, 0, 0, 0], [0.31, 30, 16, -12], [0.66, 0, 0, 0]], O: [[0, 0, 0, 0], [0.31, 26, -22, -8], [0.66, 0, 0, 0]] },
    regard: 9,
  },

  // L'arc-en-ciel : il enjambe le ballon ; le pied O le coince contre le talon S et le roule le long du mollet ; il repose le pied O,
  // et le talon S, en remontant, l'envoie par-dessus son dos et la tête du défenseur.
  arcEnCiel: {
    duree: 1.08, entree: { phase: 0.76, jeu: 0.3 }, vmax: 3.2, coupe: 0.74, fin: { pied: 'S', phase: 0.12 },
    vitesse: [[0, 1, 0.3], [0.26, 0.25, 1.5], [0.5, 0.1, 1.9], [0.68, 0.1, 2.2], [0.85, 0.15, 2.9], [1.08, 0.3, 2.7]],
    cote: [[0, 0], [0.7, 0], [0.9, 0.8], [1.08, 0.9]],
    tourne: [[0.64, 0], [1.08, 1]], sortie: [0, 40, 16],
    touches: [
      { t: 0.28, pied: 'O', surface: 'enroule', ici: [-0.011, 0.052], tient: 0.17, guide: [[0, 0, 0.11, 0], [0.05, 0, 0.125, 0.02], [0.1, 0, 0.18, 0.05], [0.17, 0.01, 0.29, 0.12], [0.22, 0.02, 0.36, 0.18], [0.28, 0.03, 0.41, 0.26], [0.34, 0.04, 0.435, 0.34], [0.38, 0.04, 0.43, 0.39]] },
      { t: 0.66, pied: 'S', surface: 'talonHaut', ici: [0.04, -0.22], y: 0.43, tient: 0.03, leve: { vol: 1.25, haut: 0.95, mini: 3.1, plus: 0.9, loin: 2.8 } },
    ],
    trompe: { t: 0.66, rayon: 3, plante: 0.3, des: 0.14 },
    appuis: { S: [[0.23, 0.55, 0.062, 0.251, 0, 0, 0.28, null, 'balle'], [0.96, 9, 0.1, 0.18, 0]], O: [[-1, 0.15, -0.12, 0, 0], [0.61, 0.95, -0.09, 0.08, 0, 6]] },
    passages: { S: [[0.12, 0.22, -0.02, 0.17, 'balle', 6, 10], [0.75, 0.06, -0.36, 0.5, 'corps', 0, 74]], O: [[0.22, -0.068, -0.367, 0.077, 'balle', 41, 20], [0.53, -0.261, -0.117, 0.294, 'corps', 9, 14]] },
    haut: [[0, -0.02], [0.28, -0.048], [0.45, -0.027], [0.67, 0], [0.82, -0.08], [1.08, -0.02]],
    ecart: [[0, 0], [0.42, 0.071], [0.66, -0.03], [1.08, 0]],
    penche: [[0, 9], [0.3, 12], [0.54, 18], [0.68, 25], [0.85, 14], [1.08, 10]],
    roulis: [[0, 0], [0.4, 2.939], [0.66, -3], [0.9, 6], [1.08, 2]],
    epaules: [[0, 0], [0.4, -8], [0.66, 10], [1.08, 0]],
    bras: { S: [[0, 0, 0, 0], [0.4, 22, 8, 0], [0.67, 40, -12, -14], [1.08, 0, 0, 0]], O: [[0, 0, 0, 0], [0.4, 26, -4, 0], [0.67, 40, 14, -14], [1.08, 0, 0, 0]] },
    regard: 9,
  },

  // ── (23/12, Bola : « les dribbles, tu peux en rajouter d'autres ») ──
  // L'arrêt-départ : en pleine course, la semelle O bloque le ballon net, tout le corps s'assoit et le défenseur avec lui ; un temps mort,
  // puis le cou-de-pied S le pousse droit devant et il démarre.
  arretDepart: {
    duree: 0.8, entree: { phase: 0.8, jeu: 0.3 }, vmin: 2.4, vmax: 6.4, coupe: 0.55, elan: 0.4, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.1, 0.62, 0.1], [0.2, 0.2, 0.05], [0.3, 0.03, 0], [0.44, 0, 0.15], [0.58, 0.28, 1.5], [0.8, 0.7, 2.6]],
    cote: [[0, 0], [0.3, -0.137], [0.55, -0.064], [0.8, 0.008]],
    tourne: [[0.42, 0], [0.8, 1]], sortie: [0, 45, 10],
    touches: [
      { t: 0.13, pied: 'O', surface: 'semelle', ici: [-0.071, 0.415], tient: 0.13, v: [0, 0.362, -0.346] },
      { t: 0.53, pied: 'S', surface: 'avant', ici: [0.034, 0.414], va: [0.98, 0.041, 0.78] },
    ],
    trompe: { t: 0.17, rayon: 2.4, plante: 0.5, des: 0.16 },
    appuis: { S: [[0.061, 0.42, 0.2, 0.157, 6, 10], [0.7, 9, 0.15, 0.102, 0]], O: [[0.361, 0.66, -0.182, 0.102, -18, 0]] },
    passages: { S: [[0.476, 0.026, -0.347, 0.12, 'balle', 0, 25]] },
    haut: [[0, -0.03], [0.13, -0.07], [0.28, -0.16], [0.42, -0.15], [0.56, -0.07], [0.8, -0.02]],
    ecart: [[0, 0], [0.26, 0.04], [0.5, -0.04], [0.8, 0]],
    tourneB: [[0, 0], [0.16, 8], [0.44, -8], [0.56, 10], [0.8, 0]],
    penche: [[0, 8], [0.13, -3], [0.27, 4], [0.42, 17], [0.56, 24], [0.8, 14]],
    roulis: [[0, 0], [0.2, 4], [0.42, -6], [0.56, 5], [0.8, 0]],
    epaules: [[0, 0], [0.16, -8], [0.42, 12], [0.57, -15], [0.8, 0]],
    bras: { S: [[0, 0, 0, 0], [0.18, 30, 24, -24], [0.38, 22, 6, -6], [0.55, 4, 34, 6], [0.8, 0, 0, 0]], O: [[0, 0, 0, 0], [0.18, 32, 28, -24], [0.38, 20, 10, -6], [0.55, 6, -34, 0], [0.8, 0, 0, 0]] },
  },

  // Le talon-talon : lancé, il passe la jambe S par-dessus le ballon, son talon le renvoie d'une pichenette contre le pied O qui arrive, et
  // ce pied le relance loin devant ; il accélère dans le même pas.
  talonTalon: {
    duree: 0.66, entree: { phase: 0.66, jeu: 0.14 }, vmin: 2.2, coupe: 0.44, elan: 0.3, fin: { pied: 'O', phase: 0.16 },
    vitesse: [[0, 1, 0], [0.17, 0.95, 0.1], [0.31, 1, 0.5], [0.5, 1.02, 1.4], [0.66, 1.05, 1.8]],
    cote: [[0, 0], [0.2, -0.048], [0.4, -0.124], [0.66, 0.011]],
    tourne: [[0.4, 0], [0.66, 1]], sortie: [-8, 14, 4], // (droit devant, ou presque : plus vers S, le ballon rentrerait dans la jambe qui vient de se poser)
    touches: [
      { t: 0.17, pied: 'S', surface: 'talon', ici: [0.056, 0.18], va: [0.31, -0.066, -0.1] },
      { t: 0.31, pied: 'O', surface: 'avant', ici: [-0.084, -0.043], tient: 0.02, va: [0.82, -0.01, 0.761] },
    ],
    trompe: { t: 0.18, rayon: 2.4, plante: 0.5, des: 0.16 },
    appuis: { S: [[0.258, 0.424, 0.193, 0.372, 10, 25]], O: [[-1, 0.067, -0.106, -0.063, -3], [0.56, 9, -0.161, 0.146, -20]] },
    passages: { S: [[0.099, 0.185, 0.1, 0.17, 'balle', 6, 10]], O: [[0.22, -0.04, -0.4, 0.14, 'balle', 0, 40]] },
    haut: [[0, -0.03], [0.16, -0.05], [0.31, -0.03], [0.5, -0.06], [0.66, -0.02]],
    ecart: [[0, 0], [0.18, -0.04], [0.36, 0.05], [0.66, 0]],
    tourneB: [[0, 0], [0.16, -14], [0.32, 13], [0.5, 6], [0.66, 0]],
    penche: [[0, 9], [0.16, 4], [0.32, 18], [0.5, 18], [0.66, 12]],
    roulis: [[0, 0], [0.16, -6], [0.32, 8], [0.66, 0]],
    epaules: [[0, 0], [0.16, 16], [0.32, -18], [0.5, -6], [0.66, 0]],
    bras: { S: [[0, 0, 0, 0], [0.17, 20, -18, -6], [0.33, 14, 26, 0], [0.66, 0, 0, 0]], O: [[0, 0, 0, 0], [0.17, 20, 22, 0], [0.33, 16, -28, -6], [0.66, 0, 0, 0]] },
  },

  // (30/12) Le coup du foulard : le pied O se plante à côté du ballon, la jambe S passe derrière lui et l'extérieur du pied chasse le ballon de l'autre
  // côté ; il pousse sur la jambe plantée et le suit.
  rabona: {
    duree: 1.04, entree: { phase: 0.14, jeu: 0.2 }, vmax: 2.6, elan: 0.12, coupe: 0.82, fin: { pied: 'S', phase: 0.3 },
    vitesse: [[0, 1, 0], [0.22, 0.5, 0.15], [0.46, 0.14, 0.2], [0.7, 0.12, 0.9], [1.04, 0.5, 1.9]],
    cote: [[0, 0], [0.2, -0.378], [0.44, -0.623], [0.64, 0.84], [0.82, 0.333], [1.04, -0.91]],
    tourne: [[0.52, 0], [1.02, 1]], sortie: [22, 64, 44],
    touches: [{ t: 0.46, pied: 'S', surface: 'exterieur', ici: [-0.209, 0.243], tient: 0.03, va: [1.18, -0.228, 1.101] }],
    trompe: { t: 0.34, rayon: 2.3, plante: 0.55, des: 0.2 },
    appuis: { O: [[0.283, 0.761, 0.069, 0.287, 4.746, 43.881]], S: [[-1, 0.19, 0.1, 0.14, 4.174, 0.213], [0.773, 9, 0.26, 0.194, 30.243]] },
    passages: { S: [[0.33, 0.018, -0.261, 0.17, 'corps', -6, 30], [0.386, 0.001, -0.199, 0.12, 'corps', 0, 20], [0.611, 0.033, -0.241, 0.14, 'corps', 0, 20]] },
    haut: [[0, -0.03], [0.2, -0.05], [0.46, -0.12], [0.62, -0.1], [0.8, -0.05], [1.04, -0.02]],
    ecart: [[0, 0], [0.24, -0.03], [0.46, -0.06], [0.68, 0.02], [1.04, 0]],
    tourneB: [[0, 0], [0.26, 8], [0.46, 20], [0.62, 12], [0.82, 8], [1.04, 0]],
    penche: [[0, 9], [0.26, 13], [0.46, 18], [0.72, 15], [1.04, 9]],
    roulis: [[0, 0], [0.24, -5], [0.46, 9], [0.68, 14], [1.04, 2]],
    epaules: [[0, 0], [0.26, -10], [0.46, -20], [0.64, 6], [0.82, 12], [1.04, 0]],
    bras: { S: [[0, 0, 0, 0], [0.46, 38, 20, -14], [0.7, 22, -8, -6], [1.04, 0, 0, 0]], O: [[0, 0, 0, 0], [0.46, 44, -24, -12], [0.7, 20, 14, -8], [1.04, 0, 0, 0]] },
  },

  // La louche : le défenseur tend la jambe ; le pied O glisse sous le ballon et l'enlève à hauteur de genou, en biais, par-dessus elle. Il le
  // suit sans ralentir.
  louche: {
    duree: 0.62, entree: { phase: 0.92, jeu: 0.16 }, vmax: 6.4, coupe: 0.4, elan: 0.16, fin: { pied: 'O', phase: 0.16 },
    vitesse: [[0, 1, 0], [0.18, 0.74, 0.25], [0.34, 0.76, 0.7], [0.62, 0.96, 1.5]],
    cote: [[0, 0], [0.18, 0.01], [0.4, -0.009], [0.62, -0.033]],
    tourne: [[0.2, 0], [0.56, 1]], sortie: [15, 65, 38],
    touches: [{ t: 0.2, pied: 'O', surface: 'sous', ici: [-0.058, 0.515], tient: 0.04, va: [0.74, 0.031, 0.768], monte: 2.5 }],
    trompe: { t: 0.2, rayon: 2.4, plante: 0.45, des: 0.16 },
    appuis: { S: [[0.161, 0.378, 0.14, 0.313, 4, 12]], O: [[0.489, 9, -0.139, 0.245, 4]] },
    passages: { O: [[0.109, -0.137, -0.365, 0.093, 'balle', 0, 25], [0.323, 0.052, 0.266, 0.3, 'corps', 2, 4]] },
    haut: [[0, -0.03], [0.18, -0.09], [0.33, -0.03], [0.48, -0.07], [0.62, -0.02]],
    ecart: [[0, 0], [0.2, 0.04], [0.46, -0.02], [0.62, 0]],
    tourneB: [[0, 0], [0.13, -8], [0.3, 14], [0.62, 0]],
    penche: [[0, 9], [0.16, 14], [0.31, 5], [0.48, 11], [0.62, 10]],
    roulis: [[0, 0], [0.2, 5], [0.34, 13], [0.5, 8], [0.62, 2]],
    epaules: [[0, 0], [0.14, 10], [0.31, -12], [0.62, 0]],
    bras: { S: [[0, 0, 0, 0], [0.3, 26, 14, -10], [0.62, 0, 0, 0]], O: [[0, 0, 0, 0], [0.3, 30, -20, -8], [0.62, 0, 0, 0]] },
  },

  // Les touches de semelle, sur place : un pied, l'autre, encore un, et il part.
  pianote: {
    duree: 1.0, entree: { phase: 0.9, jeu: 0.5 }, vmax: 2.6, coupe: 0.76, fin: { pied: 'S', phase: 0.14 },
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
  // (29/12, Bola : « que tu m'en rajoutes des différents […] dans une petite surface, pour s'en tirer ») ── les gestes de petit espace ──
  // L'élastique inversé : l'intérieur du pied S pousse le ballon vers l'autre jambe, le pied passe derrière lui et l'extérieur le renvoie d'un
  // coup sec du côté d'où il vient.
  elasticoInv: {
    duree: 0.6, entree: { phase: 0.52, jeu: 0.13 }, coupe: 0.36, fin: { pied: 'O', phase: 0.12 },
    vitesse: [[0, 1, 0], [0.18, 0.76, 0.15], [0.34, 0.74, 0.4], [0.6, 0.92, 1.0]],
    cote: [[0, 0], [0.16, -0.816], [0.28, -0.167], [0.44, 0.33], [0.6, -0.002]],
    tourne: [[0.3, 0], [0.6, 1]], sortie: [12, 55, 30],
    touches: [
      { t: 0.15, pied: 'S', surface: 'interieur', ici: [0.099, 0.394], tient: 0.05, v: [0.8, -0.948, 0.53] },
      { t: 0.32, pied: 'S', surface: 'exterieur', ici: [0.05, 0.49], tient: 0.04, va: [0.86, 0.033, 0.776] },
    ],
    trompe: { t: 0.17, rayon: 2.3, plante: 0.5, des: 0.2 },
    appuis: { O: [[-1, 0.245, -0.123, 0.34, -4.761, -15.041], [0.518, 9, -0.154, -0.055, -0.387]], S: [[0.417, 0.463, 0.181, 0.158, 24.24, 3.203]] },
    passages: { S: [[0.249, 0.024, -0.378, 0, 'balle', -12, 45]] },
    haut: [[0, -0.04], [0.16, -0.06], [0.31, -0.07], [0.6, -0.02]],
    ecart: [[0, 0], [0.18, -0.06], [0.34, 0.05], [0.6, 0]],
    tourneB: [[0, 0], [0.17, -12], [0.33, 14], [0.6, 0]],
    penche: [[0, 9], [0.2, 14], [0.36, 15], [0.6, 9]],
    roulis: [[0, 0], [0.18, -12], [0.35, 11], [0.6, 2]],
    epaules: [[0, 0], [0.16, -18], [0.34, 16], [0.6, 0]],
    bras: { S: [[0, 0, 0, 0], [0.18, 22, -14, -8], [0.36, 16, 12, -4], [0.6, 0, 0, 0]], O: [[0, 0, 0, 0], [0.18, 26, 16, -10], [0.36, 14, -10, -4], [0.6, 0, 0, 0]] },
  },

  // Le hocus pocus : la semelle du pied S ramène le ballon, son intérieur l'emmène derrière le talon de la jambe d'appui ; la cheville se
  // retourne et l'extérieur le renvoie du côté d'où il vient.
  hocus: {
    duree: 1.04, entree: { phase: 0.58, jeu: 0.14 }, vmax: 3.4, coupe: 0.84, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0.2], [0.16, 0.4, 0.7], [0.3, 0.06, 0.5], [0.46, 0, 0.2], [0.7, 0, 0.25], [1.04, 0.5, 1.7]],
    cote: [[0, 0], [0.3, -0.007], [0.48, -0.207], [0.64, -0.2], [0.84, 0.862], [1.04, 1.769]],
    tourne: [[0.6, 0], [1.0, 1]], sortie: [50, 105, 78],
    touches: [
      { t: 0.14, pied: 'S', surface: 'semelle', ici: [0.115, 0.458], tient: 0.16, v: [0, -0.282, -1.248] },
      { t: 0.44, pied: 'S', surface: 'interieur', ici: [0.063, 0.128], tient: 0.05, v: [0, -1.547, -0.244] },
      { t: 0.62, pied: 'S', surface: 'exterieur', ici: [-0.152, 0.029], tient: 0.05, va: [1.24, 0.128, 0.8] },
    ],
    trompe: { t: 0.46, rayon: 2.2, plante: 0.6, des: 0.18 },
    appuis: { O: [[-1, 0.13, -0.099, -0.056, -2.858], [0.223, 0.843, -0.092, 0.402, -10.106, 45.068]], S: [[0.807, 9, 0.177, 0.044, -33.171]] },
    passages: { S: [[0.356, 0.201, -0.125, 0.1, 'balle', 6, 6], [0.54, -0.02, -0.06, 0.27, 'balle', -25, 8]] },
    haut: [[0, -0.03], [0.2, -0.06], [0.44, -0.1], [0.62, -0.11], [0.84, -0.07], [1.04, -0.02]],
    ecart: [[0, 0], [0.3, -0.03], [0.6, -0.06], [0.84, 0.04], [1.04, 0]],
    tourneB: [[0, 0], [0.3, -8], [0.5, -26], [0.64, -22], [0.84, 14], [1.04, 0]],
    penche: [[0, 9], [0.2, 6], [0.44, 13], [0.62, 16], [1.04, 10]],
    roulis: [[0, 0], [0.3, -4], [0.6, -10], [0.82, 10], [1.04, 2]],
    epaules: [[0, 0], [0.3, 8], [0.56, 20], [0.7, 10], [0.86, -14], [1.04, 0]],
    bras: { S: [[0, 0, 0, 0], [0.5, 30, -16, -10], [0.8, 16, 14, 0], [1.04, 0, 0, 0]], O: [[0, 0, 0, 0], [0.5, 34, 18, -14], [0.8, 14, -12, 0], [1.04, 0, 0, 0]] },
  },

  // Le va-et-vient : la semelle O roule le ballon dehors, le reprend et le ramène devant lui de l'autre côté ; l'extérieur du pied S l'emmène.
  vaEtVient: {
    duree: 0.98, entree: { phase: 0.02, jeu: 0.25 }, vmax: 3.8, coupe: 0.76, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.2, 0.4, 0.3], [0.56, 0.15, 0.4], [0.78, 0.35, 1.0], [0.98, 0.6, 1.7]],
    cote: [[0, 0], [0.18, -0.499], [0.34, -0.227], [0.54, 0.498], [0.76, 0.489], [0.98, 0.101]],
    tourne: [[0.56, 0], [0.96, 1]], sortie: [10, 60, 32],
    touches: [
      { t: 0.14, pied: 'O', surface: 'semelle', ici: [-0.093, 0.453], tient: 0.16, v: [0.3, -1.141, 0.102] },
      { t: 0.38, pied: 'O', surface: 'semelle', ici: [-0.188, 0.49], tient: 0.18, va: [0.76, 0.116, 0.442] },
      { t: 0.77, pied: 'S', surface: 'exterieur', ici: [0.12, 0.431], va: [1.18, 0.03, 0.717] },
    ],
    trompe: { t: 0.2, rayon: 2.2, plante: 0.5, des: 0.18 },
    appuis: { S: [[-1, 0.283, 0.11, 0.272, 5.163, 9.004], [0.371, 0.66, 0.127, 0.092, 8.21, 12.033], [0.9, 9, 0.199, 0.101, 7.297]], O: [[0.623, 0.856, -0.146, 0.097, -6.731, 1.146]] },
    passages: {},
    haut: [[0, -0.03], [0.14, -0.05], [0.34, -0.04], [0.5, -0.07], [0.76, -0.07], [0.98, -0.02]],
    ecart: [[0, 0], [0.2, 0.04], [0.4, 0.03], [0.6, -0.03], [0.8, 0.03], [0.98, 0]],
    tourneB: [[0, 0], [0.22, -12], [0.5, 10], [0.76, 14], [0.98, 0]],
    penche: [[0, 9], [0.2, 12], [0.5, 14], [0.76, 14], [0.98, 9]],
    roulis: [[0, 0], [0.2, -8], [0.5, 6], [0.76, 10], [0.98, 2]],
    epaules: [[0, 0], [0.2, -14], [0.5, 10], [0.76, 14], [0.98, 0]],
    bras: { S: [[0, 0, 0, 0], [0.24, 24, -10, -8], [0.56, 20, 12, -6], [0.98, 0, 0, 0]], O: [[0, 0, 0, 0], [0.24, 30, 14, -12], [0.56, 16, -10, -4], [0.98, 0, 0, 0]] },
  },

  // (30/12) Le passement inversé : le pied S fait le tour du ballon de dehors en dedans, comme s'il le ramenait vers l'autre jambe, et se plante là ;
  // l'extérieur du même pied l'emmène de son côté.
  passementInv: {
    duree: 0.8, entree: { phase: 0.62, jeu: 0.14 }, coupe: 0.61, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.28, 0.74, 0.35], [0.48, 0.7, 0.5], [0.62, 0.74, 0.7], [0.8, 0.9, 1.1]],
    cote: [[0, 0], [0.16, -0.396], [0.3, -0.701], [0.46, 0.063], [0.62, 0.32], [0.8, -0.106]],
    tourne: [[0.44, 0], [0.8, 1]], sortie: [18, 60, 36],
    touches: [{ t: 0.59, pied: 'S', surface: 'exterieur', ici: [0.086, 0.461], va: [1, 0.04, 0.723] }],
    trompe: { t: 0.2, rayon: 2.4, plante: 0.45, des: 0.2 },
    appuis: { O: [[-1, 0.133, -0.131, 0.193, -9.404], [0.414, 0.614, -0.227, 0.336, -11.838, -8.5]], S: [[0.3, 0.438, -0.06, 0.11, -14.507, -6.038], [0.701, 9, 0.16, 0, -14.148]] },
    passages: { S: [[0.08, 0.245, -0.025, 0.138, 'balle', 14, 4], [0.153, 0.057, 0.166, 0.28, 'balle', 0, -4], [0.191, -0.26, 0.06, 0.208, 'balle', -14, -2]] },
    haut: [[0, -0.03], [0.28, -0.08], [0.44, -0.06], [0.6, -0.045], [0.8, -0.02]],
    ecart: [[0, 0], [0.27, -0.06], [0.44, -0.03], [0.6, 0.04], [0.8, 0]],
    tourneB: [[0, 0], [0.2, -20], [0.34, -14], [0.58, 16], [0.8, 0]],
    penche: [[0, 8], [0.26, 15], [0.5, 14], [0.8, 9]],
    roulis: [[0, 0], [0.25, -13], [0.42, -5], [0.58, 10], [0.8, 3]],
    epaules: [[0, 0], [0.2, -20], [0.36, -12], [0.58, 15], [0.8, 0]],
    bras: { S: [[0, 0, 0, 0], [0.22, 20, 14, -8], [0.56, 16, -12, -4], [0.8, 0, 0, 0]], O: [[0, 0, 0, 0], [0.22, 28, -16, -10], [0.56, 14, 10, -4], [0.8, 0, 0, 0]] },
  },

  // Le roulé-passement : la semelle S roule le ballon devant lui, et le pied O en fait aussitôt le tour ; il se plante, et l'extérieur du pied S le
  // reprend de l'autre côté.
  roulePassement: {
    duree: 0.98, entree: { phase: 0.52, jeu: 0.14 }, vmax: 5.2, coupe: 0.79, fin: { pied: 'S', phase: 0.14 },
    vitesse: [[0, 1, 0], [0.26, 0.66, 0.2], [0.5, 0.62, 0.4], [0.76, 0.7, 0.65], [0.98, 0.88, 1.1]],
    cote: [[0, 0], [0.14, -1.566], [0.28, -0.906], [0.42, -1.002], [0.56, -1.509], [0.77, -0.098], [0.98, -0.402]],
    tourne: [[0.62, 0], [0.98, 1]], sortie: [14, 60, 34],
    touches: [
      { t: 0.12, pied: 'S', surface: 'semelle', ici: [0.015, 0.498], tient: 0.15, va: [0.77, 0.095, 0.478] },
      { t: 0.77, pied: 'S', surface: 'exterieur', ici: [0.064, 0.479], va: [1.18, 0.049, 0.708] },
    ],
    trompe: { t: 0.48, rayon: 2.4, plante: 0.5, des: 0.22 },
    appuis: {
      O: [[-1, 0.15, -0.119, 0.176, -26.436], [0.283, 0.33, 0.032, -0.132, -3.892, -17.304], [0.586, 0.756, -0.369, 0.288, -23.779, -10.279]],
      S: [[0.363, 0.497, 0.18, -0.002, 30.247, -3.296], [0.864, 9, 0.1, 0.048, -22.792]],
    },
    passages: { O: [[0.423, 0.228, -0.108, 0.05, 'balle', 30, 6], [0.479, 0.116, 0.207, 0.263, 'balle', -19, -4], [0.534, -0.32, 0.127, 0.155, 'balle', -8, -2]] },
    haut: [[0, -0.03], [0.14, -0.05], [0.34, -0.06], [0.6, -0.085], [0.78, -0.045], [0.98, -0.02]],
    ecart: [[0, 0], [0.16, 0.03], [0.36, -0.03], [0.58, -0.09], [0.79, 0.03], [0.98, 0]],
    tourneB: [[0, 0], [0.2, -10], [0.53, -15], [0.77, 14], [0.98, 0]],
    penche: [[0, 9], [0.2, 13], [0.56, 15], [0.77, 13], [0.98, 9]],
    roulis: [[0, 0], [0.18, 8], [0.38, -4], [0.57, -14], [0.76, 9], [0.98, 3]],
    epaules: [[0, 0], [0.2, 12], [0.4, -8], [0.52, -18], [0.76, 14], [0.98, 0]],
    bras: { S: [[0, 0, 0, 0], [0.2, 22, -10, -8], [0.52, 20, 14, -8], [0.78, 14, -10, -4], [0.98, 0, 0, 0]], O: [[0, 0, 0, 0], [0.2, 26, 12, -10], [0.52, 26, -14, -10], [0.78, 14, 10, -4], [0.98, 0, 0, 0]] },
  },

  // (30/12) Le roulé-crochet : la semelle du pied S roule le ballon vers l'autre jambe, son corps suit, l'autre pied passe dehors et le
  // coupe de l'intérieur dans l'autre sens.
  rouleCrochet: {
    duree: 1.0, entree: { phase: 0.53, jeu: 0.18 }, vmax: 4.2, coupe: 0.76, fin: { pied: 'S', phase: 0.12 },
    vitesse: [[0, 1, 0], [0.2, 0.62, 0.25], [0.44, 0.34, 0.5], [0.62, 0.4, 0.9], [1.0, 0.72, 1.5]],
    cote: [[0, 0], [0.16, -0.972], [0.34, -0.98], [0.5, -0.46], [0.72, 0.445], [1.0, 0.009]],
    tourne: [[0.46, 0], [0.9, 1]], sortie: [30, 85, 55],
    touches: [
      { t: 0.13, pied: 'S', surface: 'semelle', ici: [0.017, 0.481], tient: 0.16, v: [0.45, -1.643, -0.013] },
      { t: 0.5, pied: 'O', surface: 'interieur', ici: [-0.132, 0.429], tient: 0.04, va: [0.94, 0.058, 0.722] },
    ],
    trompe: { t: 0.44, rayon: 2.4, plante: 0.55, des: 0.2 },
    appuis: {
      O: [[-1, 0.215, -0.129, 0.2, -18], [0.631, 0.83, -0.137, 0.249, -3.762, -19.899]],
      S: [[0.375, 0.63, 0.06, 0.09, 21, 45], [0.884, 9, 0.14, 0.051, -6.9]],
    },
    passages: { O: [[0.398, -0.264, -0.094, 0.09, 'balle', 25, 8]] },
    haut: [[0, -0.03], [0.16, -0.05], [0.4, -0.085], [0.56, -0.095], [0.76, -0.055], [1.0, -0.02]],
    ecart: [[0, 0], [0.2, -0.02], [0.46, -0.06], [0.62, 0], [0.8, 0.03], [1.0, 0]],
    tourneB: [[0, 0], [0.22, -10], [0.46, -14], [0.62, 8], [0.8, 14], [1.0, 0]],
    penche: [[0, 9], [0.24, 13], [0.5, 17], [0.76, 14], [1.0, 9]],
    roulis: [[0, 0], [0.2, -6], [0.42, -13], [0.58, 2], [0.76, 13], [1.0, 3]],
    epaules: [[0, 0], [0.22, -12], [0.44, -18], [0.62, 10], [0.8, 16], [1.0, 0]],
    bras: { S: [[0, 0, 0, 0], [0.3, 26, 10, -8], [0.52, 20, -12, -8], [0.78, 12, -10, -4], [1.0, 0, 0, 0]], O: [[0, 0, 0, 0], [0.3, 16, -10, -8], [0.52, 28, 10, -10], [0.78, 20, 14, -6], [1.0, 0, 0, 0]] },
  },
  // (30/12) Le tourniquet (Aiden McGeady) : l'intérieur du pied O passe le ballon derrière la jambe d'appui et se pose croisé ; il se décroise
  // en tournant dans l'autre sens, de trois quarts de tour, le dos entre le ballon et le défenseur, et il sort du côté où le ballon est parti.
  tourniquet: {
    duree: 1.24, entree: { phase: 0.62, jeu: 0.26 }, vmax: 3.2, coupe: 1.06, fin: { pied: 'O', phase: 0.12 },
    vitesse: [[0, 1, 0.2], [0.2, 0.6, 0.7], [0.42, 0.08, 0.5], [0.58, 0, 0.35], [0.88, 0.1, 1.3], [1.24, 0.4, 2.0]],
    cote: [[0, 0], [0.38, 0.51], [0.56, 0.915], [0.72, 0.643], [0.92, 0.396], [1.24, 0.004]],
    tourne: [[0.5, 0], [1.0, 1]], sortie: [68, 112, 90],
    lacet: [[0.38, 0], [0.5, -40], [0.63, -130], [0.78, -235], [0.92, -318], [1.08, -360]],
    touches: [
      { t: 0.4, pied: 'O', surface: 'interieur', ici: [0.067, 0.067], tient: 0.05, va: [1.06, 0.001, 0.267] },
      { t: 1.06, pied: 'O', surface: 'avant', ici: [-0.018, 0.243], va: [1.42, 0.003, 0.762] },
    ],
    trompe: { t: 0.43, rayon: 2.3, plante: 0.6, des: 0.18 },
    appuis: {
      S: [[0.346, 0.681, 0.08, 0.4, 27, -115], [0.839, 1.048, 0.071, 0.063, -294, -350]],
      O: [[-1, 0.182, -0.121, 0.119, -5], [0.558, 0.819, 0.023, 0.295, -50, -211], [1.174, 9, -0.136, 0.063, -2]],
    },
    passages: { S: [[0.759, 0.069, 0.002, 0.14, 'corps', -225, 10]], O: [[0.937, -0.16, 0.008, 0.12, 'corps', -330, 10]] },
    haut: [[0, -0.03], [0.32, -0.06], [0.5, -0.05], [0.68, -0.025], [0.84, -0.06], [1.06, -0.055], [1.24, -0.02]],
    ecart: [[0, 0], [0.38, 0.03], [0.64, 0.04], [0.88, 0], [1.24, 0]],
    tourneB: [[0, 0], [0.38, 14], [0.52, -8], [0.68, -12], [0.92, -4], [1.24, 0]],
    penche: [[0, 9], [0.38, 17], [0.58, 14], [0.78, 11], [1.06, 13], [1.24, 9]],
    roulis: [[0, 0], [0.38, 8], [0.58, 2], [0.78, -6], [0.98, -4], [1.24, 0]],
    epaules: [[0, 0], [0.34, 14], [0.5, -22], [0.68, -24], [0.88, -10], [1.08, 0], [1.24, 0]],
    bras: { S: [[0, 0, 0, 0], [0.38, 26, -8, -6], [0.58, 30, 14, -12], [0.8, 14, 10, 6], [1.08, 8, 0, 0], [1.24, 0, 0, 0]], O: [[0, 0, 0, 0], [0.38, 24, 12, -6], [0.58, 28, -16, -10], [0.8, 14, -10, 6], [1.08, 8, 0, 0], [1.24, 0, 0, 0]] },
    regard: 0.74,
  },
  // Le saut du kangourou (Cuauhtémoc Blanco) : les deux pieds se posent de chaque côté du ballon, le serrent, et il saute avec, entre deux
  // défenseurs ou par-dessus une jambe tendue ; il le lâche avant de retomber, et le ballon roule devant lui.
  kangourou: {
    duree: 1.13, entree: { phase: 0.93, jeu: 0.2 }, vmin: 1, vmax: 4.2, coupe: 0.9, elan: 0.3, saut: 0.38, fin: { pied: 'S', phase: 0.3 },
    vitesse: [[0, 1, 0], [0.18, 0.6, 0.5], [0.3, 0.32, 1.4], [0.425, 0.2, 2.2], [0.77, 0.2, 2.2], [0.89, 0.3, 1.7], [1.13, 0.6, 1.6]],
    cote: [[0, 0], [1.13, 0]],
    tourne: [[0.06, 0], [0.42, 1]], sortie: [6, 28, 16],
    touches: [
      { t: 0.43, pied: 'S', pince: true, surface: 'interieur', ici: [0, 0.02], tient: 0.26, guide: [[0, 0, 0.11, 0], [0.06, 0, 0.14, 0.15], [0.18, 0, 0.3, 0.52], [0.26, 0, 0.27, 0.81], [0.34, 0, 0.15, 1.13], [0.37, 0, 0.11, 1.25]], va: [1.03, 0.06, 0.5] },
      { t: 1.03, pied: 'S', surface: 'avant', ici: [0.06, 0.5], va: [1.37, 0.03, 0.76] },
    ],
    trompe: { t: 0.43, rayon: 2.6, plante: 0.45, des: 0.35 },
    appuis: { O: [[0.29, 0.425, -0.205, -0.04, -12, -4, 0.43, 0, 'balle'], [0.79, 1.04, -0.14, 0.1, -4, 0]], S: [[0.05, 0.16, 0.1, 0.26, 0, 0], [0.325, 0.425, 0.205, -0.04, 12, 4, 0.43, 0, 'balle'], [0.78, 0.89, 0.14, 0.1, 4, 0]] },
    passages: { S: [], O: [] },
    haut: [[0, -0.065], [0.16, -0.091], [0.25, -0.1], [0.3, -0.093], [0.36, -0.042], [0.42, 0.049], [0.5, 0.107], [0.58, 0.104], [0.66, 0.051], [0.73, -0.031], [0.79, -0.124], [0.85, -0.137], [0.95, -0.091], [1.13, -0.037]],
    ecart: [[0, 0], [1.13, 0]],
    tourneB: [[0, 0], [1.13, 0]],
    penche: [[0, 9], [0.28, 22], [0.44, 13], [0.62, 14], [0.86, 22], [1.13, 10]],
    roulis: [[0, 0], [1.13, 0]],
    epaules: [[0, 0], [1.13, 0]],
    bras: { S: [[0, 0, 0, 0], [0.28, 12, -34, -10], [0.5, 42, 22, -20], [0.64, 46, 18, -20], [0.88, 24, 8, -6], [1.13, 0, 0, 0]], O: [[0, 0, 0, 0], [0.28, 12, -34, -10], [0.5, 42, 22, -20], [0.64, 46, 18, -20], [0.88, 24, 8, -6], [1.13, 0, 0, 0]] },
  },
};
for (const n of Object.keys(FIGURES)) FIGURES[n].nom = n;
/** Cette touche prend le ballon par-dessous : le pied le lève, ou le roule le long de l'autre jambe. */
export const parDessous = (T) => !!(T.leve || T.guide || T.monte);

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
  const so = sin(out), co = cos(out);
  let x = 0, z = 0;
  for (let i = 0; i <= n; i++) {
    const t = i * PAS, a = out * courbe(F.tourne, t);
    P.x[i] = x; P.z[i] = z; P.cap[i] = a;
    const tm = t + PAS / 2, sa = sin(a), ca = cos(a);
    const vf = s * courbe(F.vitesse, tm, 1) + courbe(F.vitesse, tm, 2), vl = courbe(F.cote, tm);
    let wx = sa * vf + ca * vl, wz = ca * vf - sa * vl;
    if (F.sort) { const v2 = s * courbe(F.sort, tm, 1) + courbe(F.sort, tm, 2); wx = so * v2 + ca * vl; wz = vf + co * v2 - sa * vl; }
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

/**
 * L'angle de sortie d'une fiche (rad, vers S) pour un stick à l'angle a (rad, vers S ; null : pas de stick). (23/12 : derrière lui, un peu
 * de l'autre côté, un demi-tour tourne jusqu'au bout ; avant, il s'arrêtait à sa sortie la plus courte, à 60° de là où on allait)
 */
export function sortieDe(F, a) {
  const [lo, hi, def] = F.sortie;
  if (a == null) return def * DEG;
  const d = a / DEG;
  return Math.max(lo, Math.min(hi, d < 0 && d + 360 - hi < lo - d ? d + 360 : d)) * DEG;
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
