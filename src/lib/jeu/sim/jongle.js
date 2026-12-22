// Les jongles, pour tous les jeux (22/12, Sabri : « le gameplay, il doit être unifié partout […] aussi dans les mini-jeux »). Où
// le corps prend vraiment la balle, et comment l'envoyer au suivant avec la physique du match. Pur : ni three, ni règle du jeu.
//
//   const p = priseJongle('cuisse', corps, 1);            // où sera le ballon contre sa cuisse droite (monde)
//   viser(balle, p.x, p.y, p.z, 0.95);                    // (ballon.js) la balle part de là où elle est, elle y sera dans 0,95 s
//   perso.jouer(p.clip, { impact: p.t, impactDans: 0.4 }) // quand il reste p.t s ou moins (ici 0,4) : le geste est au contact
//                                                          // quand elle arrive
//   voler(balle, dt)                                      // (ballon.js) à chaque pas
//
// Les endroits sont mesurés sur le corps du jeu (1,80 m), clip par clip : le centre du ballon contre le cou-de-pied, la cuisse, le
// front, la poitrine à l'instant du contact, vu du joueur (x à sa gauche, z devant). La balle et le corps tombent donc juste sans
// que personne ne triche au dernier moment. corps : { x, z, cap, taille (1 : 1,80 m), sol (hauteur du sol, 0) }.
import { cos, sin } from './maths.js';

// clip : [celui qui joue du pied gauche ou de face, celui du droit] ; t : le contact, dans le clip (s) ; ici : le centre du ballon,
// pour le premier clip ; repart : quand il quitte le corps (s), avec son chemin d'ici là (seul l'équilibre garde la balle)
export const JONGLES = {
  pied: { clips: ['kickup', 'kickup_l'], pied: 0, t: 0.6, ici: [0.14, 0.31, 0.43] },
  cuisse: { clips: ['knee_l', 'knee'], pied: 0, t: 0.2, ici: [0.14, 0.98, 0.26] },
  tete: { clips: ['head_std', 'head_std'], pied: null, t: 0.53, ici: [-0.01, 1.72, 0.25] },
  poitrine: { clips: ['chest', 'chest'], pied: null, t: 0.2, ici: [-0.08, 1.31, 0.17] },
  equilibre: {
    clips: ['stall_l', 'stall'], pied: 0, t: 0.4, ici: [0.24, 0.53, 0.61],
    chemin: [[0.4, 0.24, 0.53, 0.61], [0.8, 0.26, 0.52, 0.64], [1.17, 0.31, 0.5, 0.61], [1.3, 0.3, 0.54, 0.62], [1.4, 0.29, 0.65, 0.65], [1.47, 0.28, 0.77, 0.68]], repart: 1.47,
  },
};

const O = { x: 0, y: 0, z: 0, t: 0, clip: '' };
function versMonde(corps, x, y, z, out) {
  const k = corps.taille ?? 1, s = sin(corps.cap), c = cos(corps.cap);
  out.x = corps.x + k * (x * c + z * s); out.z = corps.z + k * (z * c - x * s); out.y = (corps.sol ?? 0) + k * y;
  return out;
}

/** Où sera le centre du ballon quand ce corps le touchera par ce geste. pied : 0 le gauche, 1 le droit (le front et la poitrine s'en moquent). */
export function priseJongle(geste, corps, pied = 0, out = { ...O }) {
  const J = JONGLES[geste] ?? JONGLES.pied, m = J.pied == null ? 1 : pied === J.pied ? 1 : -1;
  out.t = J.t; out.clip = J.clips[m > 0 ? 0 : 1];
  return versMonde(corps, m * J.ici[0], J.ici[1], J.ici[2], out);
}

/** L'inverse : où se mettre (x, z), tourné vers cap, pour prendre par ce geste une balle qui passera en (bx, bz). */
export function placeJongle(geste, bx, bz, cap, pied = 0, taille = 1, out = { x: 0, z: 0 }) {
  const p = priseJongle(geste, { x: 0, z: 0, cap, taille }, pied, O);
  out.x = bx - p.x; out.z = bz - p.z;
  return out;
}

/** La balle tenue en équilibre, t s après le début du clip : son centre dans le monde, ou null quand elle est repartie. */
export function tenueJongle(geste, corps, t, pied = 0, out = { ...O }) {
  const J = JONGLES[geste]; if (!J?.chemin || t >= J.repart) return null;
  const K = J.chemin, m = pied === J.pied ? 1 : -1; let i = 1; while (i < K.length - 1 && t > K[i][0]) i++;
  const a = K[i - 1], b = K[i], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return versMonde(corps, m * (a[1] + (b[1] - a[1]) * u), a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u, out);
}
