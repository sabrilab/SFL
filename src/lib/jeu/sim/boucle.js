// La boucle à pas fixe du jeu (bola-app#23) : le temps réel de l'affichage est versé dans un accumulateur, la
// simulation avance par pas exacts de 1/120 s, et l'affichage interpole entre les deux derniers états (α = reste / pas).
// Rien ne dépend donc du nombre d'images par seconde : à 20, 60 ou 144 images/s, le même match se joue au même pas.
//   · au-delà de 0,25 s de retard (onglet caché, machine lente), le jeu ralentit au lieu d'enchaîner 30 pas d'un coup ;
//   · le ralenti du but agit sur le temps versé à l'accumulateur, jamais sur le pas.
// Sans three ni DOM : le banc (tools/jeu-banc.ts) l'emploie pour vérifier qu'un même match découpé en images de 1/60,
// 1/144 ou irrégulières donne la même empreinte.
import { PAS } from './constantes.js';
import { pas } from './monde.js';
import { hypot } from './maths.js';

const N_J = 10;

export function creerBoucle(monde) {
  const b = {
    m: monde, acc: 0,
    // l'état précédent, pour l'interpolation : par joueur x, z, cap ; la balle x, y, z
    prec: new Float64Array(N_J * 3 + 3), tPrec: 0,
    alpha: 0,
    note: null, // (23/12) appelé avec le monde après chaque pas (la course du ballon, pour les ralentis : rendu/ballon-choc.js)
  };
  sauver(b);
  return b;
}

function sauver(b) {
  const P = b.prec, J = b.m.joueurs;
  b.tPrec = b.m.t;
  for (let i = 0; i < J.length; i++) { P[i * 3] = J[i].p.x; P[i * 3 + 1] = J[i].p.z; P[i * 3 + 2] = J[i].cap; }
  const q = b.m.balle.p, k = N_J * 3;
  P[k] = q.x; P[k + 1] = q.y; P[k + 2] = q.z;
}

/**
 * (25/12) L'image coupe : elle montre le dernier pas, sans rien d'avant. Chacun vient d'être posé à sa place ; à moins de quarante centimètres de là où il
 * était, il y glissait sur une image (trois en ligne), et la balle aussi.
 */
export const couper = (b) => sauver(b);

/**
 * Verse dt secondes réelles (× ralenti) et fait les pas qu'elles paient. entrees() rend les intentions humaines au
 * moment de chaque pas (lues une fois par image, tenues pendant ses pas). apres(n) est appelé après chaque pas.
 * Renvoie le nombre de pas faits.
 */
export function avancer(b, dt, entrees = null, ralenti = 1, apres = null) {
  // (un dt NaN, négatif ou infini, et un accumulateur abîmé, ne gèlent jamais la boucle)
  if (!(dt > 0) || !Number.isFinite(dt)) dt = 0;
  if (!(ralenti >= 0) || !Number.isFinite(ralenti)) ralenti = 1;
  if (!Number.isFinite(b.acc)) b.acc = 0;
  b.acc += Math.min(0.25, dt) * ralenti;
  let n = 0;
  while (b.acc >= PAS) {
    sauver(b);
    pas(b.m, typeof entrees === 'function' ? entrees() : entrees);
    b.note?.(b.m);
    b.acc -= PAS;
    n++;
    apres?.(n);
  }
  b.alpha = b.acc / PAS;
  return n;
}

/** n pas exacts (banc, captures), sans toucher à l'accumulateur. */
export function avancerPas(b, n, entrees = null, apres = null) {
  for (let i = 0; i < n; i++) { sauver(b); pas(b.m, typeof entrees === 'function' ? entrees() : entrees); b.note?.(b.m); apres?.(i); }
  b.alpha = 1;
}

/** La position interpolée d'un joueur (x, z, cap) entre le pas précédent et le dernier ; retard : de combien l'image affichée
 *  est en arrière de la simulation (s), pour les gestes écrits au millième (rendu/figures.js). */
export function joueurInterpole(b, i, out) {
  const P = b.prec, j = b.m.joueurs[i], a = b.alpha;
  out.x = P[i * 3] + (j.p.x - P[i * 3]) * a;
  out.z = P[i * 3 + 1] + (j.p.z - P[i * 3 + 1]) * a;
  let d = j.cap - P[i * 3 + 2];
  while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  // un saut de cap (fin de plongeon, engagement) ne s'interpole pas
  out.cap = Math.abs(d) > 1.2 ? j.cap : P[i * 3 + 2] + d * a;
  if (hypot(j.p.x - P[i * 3], j.p.z - P[i * 3 + 1]) > 0.4) { out.x = j.p.x; out.z = j.p.z; } // (reposé ailleurs : aucun pas ne fait 40 cm)
  out.retard = (1 - a) * Math.max(0, Math.min(0.05, b.m.t - b.tPrec));
  return out;
}

/** L'instant que montre l'affichage, entre les deux derniers états. */
export const instantAffiche = (b) => b.tPrec + b.alpha * Math.max(0, b.m.t - b.tPrec);

/**
 * Le chemin du ballon entre deux états (a à l'instant ta, b à tb) : tout droit ; s'il a été touché entre les deux (E, b.ecrase : le sol, un poteau,
 * un pied), jusqu'à l'endroit du choc, puis au-delà (23/12 : une frappe rebondissait 20 cm devant le poteau, et quittait le pied avant qu'il
 * n'arrive).
 */
export function entreDeuxPas(ax, ay, az, bx, by, bz, ta, tb, E, t, out) {
  if (hypot(bx - ax, bz - az) > 1) { out.x = bx; out.y = by; out.z = bz; return out; } // (posé ailleurs)
  if (E && E.t > ta + 1e-6 && E.t < tb + 1e-6) {
    if (t < E.t) { tb = E.t; bx = E.px; by = E.py; bz = E.pz; } else { ta = E.t; ax = E.px; ay = E.py; az = E.pz; }
  }
  const u = tb > ta ? (t - ta) / (tb - ta) : 1;
  out.x = ax + (bx - ax) * u; out.y = ay + (by - ay) * u; out.z = az + (bz - az) * u;
  return out;
}

/** La position interpolée du ballon. */
export function balleInterpolee(b, out) {
  const P = b.prec, B = b.m.balle, q = B.p, k = N_J * 3;
  return entreDeuxPas(P[k], P[k + 1], P[k + 2], q.x, q.y, q.z, b.tPrec, b.m.t, B.ecrase, instantAffiche(b), out);
}

/** (15/12, en ligne) Un pas de plus sans toucher à l'état précédent : le second pas d'un tour (reseau/synchro.js), pour
 *  que l'affichage interpole sur le tour entier. */
export function pasSuivant(b, entrees = null) { pas(b.m, entrees); b.note?.(b.m); }
