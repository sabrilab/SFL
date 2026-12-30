// L'école des dribbles (23/12, Bola : « les dribbles, tu peux en rajouter d'autres. À un moment donné, tu m'avais dit Sombrero, j'ai
// jamais vu comment faire »). L'écran « Dribbles » (src/app/jouer/dribbles.tsx) montre celui qu'on touche : ton joueur arrive balle au
// pied sur un défenseur, le fait, et s'en va, en boucle. Rien n'est préparé à part : c'est le moteur du match, la même demande que
// celle du bouton, le même défenseur, qui lit le geste comme en match (elimine.js).
//
// Il lui arrive donc de rater. Pour montrer ce que ça donne quand c'est bien fait, la scène est répétée d'abord sans image, à plusieurs
// distances et des deux côtés, sur un monde neuf ; la première qui passe est celle qu'on montre. La simulation est à graine et à pas
// fixes : rejouée, elle donne la même chose.
//
// Pur : ni three, ni DOM.
import { BALLON } from './constantes.js';
import { hypot } from './maths.js';
import { FIGURES } from './figures.js';
import { rouler } from './gestes.js';
import { pas } from './monde.js';

const R = BALLON.R;
/** Les distances (m) et les allures (m/s) essayées, la plus naturelle d'abord. */
const ESSAIS = [[2.3, 4.2], [1.9, 4], [2.7, 4.8], [2.1, 3.2], [1.6, 3.4], [3.1, 5.2], [2.4, 2.4], [3.6, 5.8]];
/** Ce qui change d'un dribble à l'autre : où il pousse le stick (de côté, devant), ce qu'il faut voir à la fin, combien de temps après la demande (s), et l'essai qui
 *  marche d'habitude (distance, allure, côté), joué en premier. */
const DROIT = { sort: [0.12, 1] }, RETOUR = { sort: [0.8, -0.6], but: 'garde', apres: 1.9 };
const FACONS = {
  sombrero: { ...DROIT, apres: 2.3 }, arcEnCiel: { ...DROIT, apres: 2.4 }, louche: { ...DROIT, apres: 2.1 }, kangourou: { ...DROIT, apres: 2.1 },
  pont: { ...DROIT, apres: 2, dabord: [2.3, 4.2, -1] }, grandPont: { ...DROIT, apres: 2.3, dabord: [2.7, 4.8, -1] }, feinteFrappe: { apres: 2.1, dabord: [3.1, 5.2, 1] },
  rateau: RETOUR, cruyff: RETOUR, talonnade: { sort: [0, 1], but: 'passe', apres: 1.8 },
  pivot: { sort: [0.2, 1], but: 'passer', apres: 2.1, dos: 0.95 }, // (30/12) arrêté dos au but, un adversaire collé à tant de mètres derrière lui
};
const FACON = { sort: [0.75, 1], but: 'passer', apres: 2.1 };

/** Les places de la scène : les deux gardiens (le moteur les attend), lui, son défenseur, et pour la talonnade celui qui la reçoit. */
export const presentsDe = (nom, e = 0) => [0, 5, e * 5 + 4, (1 - e) * 5 + 1, ...(nom === 'talonnade' ? [e * 5 + 3] : [])].sort((a, b) => a - b);

/**
 * Pose la scène dans un monde qui vient de démarrer. o : { action (celle du bouton), e (ton équipe), c (le côté : 1, -1), d (la
 * demande, à tant de mètres de lui), v (son allure) }. Rend { entrees(m) (à lire à chaque pas), annonce (le pouce part), part (l'heure de la
 * demande), reste (s avant la fin), fini, voir(evts), note(m) }.
 */
export function creerLecon(m, { action, e = 0, c = 1, d = 2.3, v = 4 }) {
  v = Math.min(v, (FIGURES[action.nom]?.vmax ?? 99) - 0.2); // (celle qu'il faut pour ce dribble : il n'a pas à freiner)
  const F = { ...FACON, ...FACONS[action.nom] }, g = e ? -1 : 1, a = e * 5 + 4, k = e * 5 + 3, D = (1 - e) * 5 + 1;
  const A = m.joueurs[a], B = m.joueurs[D], K = m.joueurs[k], b = m.balle;
  m.humains[e] = true; m.humains[1 - e] = false; m.controleFixe = e ? [null, a] : [a, null]; m.force[1 - e] = 1;
  const poser = (j, x, z, vz) => { j.p.x = x * g; j.p.z = z * g; j.cap = (vz < 0) === (g > 0) ? Math.PI : 0; j.v.x = 0; j.v.z = vz * g; };
  poser(A, 0, 4.7, -v); poser(B, 0.1 * c, -0.9, 0); B.cap = g > 0 ? 0 : Math.PI; B.v.z = 0;
  const suit = action.nom === 'talonnade';
  if (suit) poser(K, 0.9 * c, 8.2, -v);
  if (F.dos) { poser(A, 0, 1, 0); poser(B, 0.15 * c, 1 - F.dos, 0); A.capV = B.capV = A.cap; }
  b.p.x = F.dos ? 0 : 0.05 * g; b.p.y = R; b.p.z = (F.dos ? 1.45 : 4.15) * g; b.v.x = b.v.y = 0; b.v.z = F.dos ? 0 : -v * 1.05 * g; rouler(b);
  b.possesseur = b.dernier = a; b.dernierT = m.t; b.garde = b.tir = b.recepteur = null;
  // le stick : devant lui, puis du côté où il sort, une demi-seconde après son geste de nouveau devant
  const l = hypot(F.sort[0], F.sort[1]), sx = (F.sort[0] * c * g) / l, sz = (-F.sort[1] * g) / l, t0 = m.t;
  const L = {
    part: null, annonce: false, fini: false, pris: false, fait: null, reste: Infinity,
    entrees(M) {
      const ecart = hypot(A.p.x - B.p.x, A.p.z - B.p.z), t = L.part == null ? -1 : M.t - L.part;
      // (la talonnade : un partenaire court derrière lui, il la trouve dans ses pieds)
      if (suit && L.part == null) K.uneDeux = { t: M.t, cible: null, x: A.p.x + 0.9 * c * g, z: A.p.z + 3.6 * g };
      const it = { dx: 0, dz: F.dos ? 0 : -g, allure: F.dos ? 0 : Math.min(1, v / 4.5), sprint: v > 4.5 ? (v - 4.5) / 2.6 : 0, stickHumain: 1 };
      const va = F.dos ? M.t - t0 - 0.9 : (d - ecart) / (v + 0.8); // (il part, à tant de secondes près)
      // (le pouce part un peu avant le geste : à l'écran, on voit l'un puis l'autre)
      if (va > -0.18) L.annonce = true;
      if (L.part == null && va > 0) { L.part = M.t; it.action = { ...action, dx: sx, dz: sz }; }
      if (t > 0.02) { it.dx = sx; it.dz = sz; it.allure = 1; it.sprint = 0.6; if (t > 1.35 && F.but === 'passer') { it.dx = 0; it.dz = -g; } }
      if (t >= 0) L.reste = F.apres - t;
      if (t > F.apres || M.t - t0 > 5 || M.phase !== 'jeu') L.fini = true;
      return e ? [null, it] : [it, null];
    },
    /** Ce qu'on a vu : ce que disent les évènements du pas (à la répétition). Le petit pont manqué de place devient un grand pont : ce n'est pas celui-là qu'on montre. */
    voir(evts) {
      for (const q of evts) {
        if (q.j !== a) continue;
        if (q.type === 'dribble') L.fait = q.nom; else if (q.type === 'petitPont') L.fait = 'pont'; else if (q.type === 'talonnade' || q.type === 'feinteFrappe') L.fait = q.type;
        if (q.type === 'trompe' || (q.type === 'petitPont' && q.passe)) L.pris = true;
      }
    },
    /** De 0 à 1 : à la fin, ce geste a-t-il marché ? */
    note(M) {
      if (L.fait !== action.nom || M.phase !== 'jeu') return 0;
      if (F.but === 'passe') return b.possesseur === k ? 1 : b.dernier === k ? 0.5 : 0;
      const tient = b.possesseur === a || (b.possesseur == null && b.recepteur === a) ? 1 : 0, av = (B.p.z - A.p.z) * g, loin = hypot(A.p.x - B.p.x, A.p.z - B.p.z);
      if (F.but === 'garde') return tient * (loin > 1.3 ? (L.pris ? 1 : 0.8) : 0.4);
      return tient * (L.pris ? 0.6 : 0.2) + (tient && av > 0.6 ? 0.4 : 0);
    },
  };
  return L;
}

/** Les graines essayées, dans cet ordre (le hasard du moteur : où le défenseur se place, ce qu'il lit). */
const GRAINES = [7, 21, 33, 58];
/**
 * Répète un dribble sans image, un essai à chaque next() (une trentaine de millisecondes : la page n'attend pas), et rend la façon de le
 * montrer. neuf(graine) : un monde démarré, toujours le même pour une graine.
 */
export function* repetition(neuf, action, e = 0) {
  const T = FACONS[action.nom]?.dabord, essais = T ? [[...T, GRAINES[0]]] : [];
  for (const graine of GRAINES) for (const [d, v] of ESSAIS) for (const c of [1, -1]) essais.push([d, v, c, graine]);
  let mieux = null;
  for (const [d, v, c, graine] of essais) {
    const o = { action, e, c, d, v, graine }, m = neuf(graine), L = creerLecon(m, o);
    while (!L.fini) { pas(m, L.entrees(m)); L.voir(m.evts); m.evts.length = 0; }
    const n = L.note(m);
    if (!mieux || n > mieux.n) mieux = { ...o, n };
    if (n > 0.99) return mieux;
    yield n;
  }
  return mieux;
}
/** La même, d'une traite (au banc). */
export function repeter(neuf, action, e = 0) {
  const R = repetition(neuf, action, e); let r;
  do r = R.next(); while (!r.done);
  return r.value;
}
