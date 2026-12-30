// Se proposer (23/12, Bola : « une compréhension plus automatique des passes, et cetera, avec un meilleur mouvement »). Avant, les
// partenaires se plaçaient bien, mais rien ne répondait au porteur : le regarder ne changeait rien, et celui qui venait de la donner restait
// planté là.
//
//   · CELUI QU'IL REGARDE PART (regarder, appelVu). Le stick le désigne depuis un quart de seconde, il a de l'espace : il s'y lance. La
//     passe, elle, le trouvera dans sa course (vision.js).
//   · IL LA DONNE ET IL VA (donner, passeEtVa). L'espace est libre devant le passeur : il y court deux secondes, prêt à la recevoir.
//   · IL SE DÉMARQUE (seDemarquer, 30/12). Un adversaire le colle et il y a de la place à deux pas : il y part d'un coup, et il lève la main.
//
// Un seul appel à la fois par équipe, jamais le dernier défenseur, et du repos entre deux courses : le reste du temps, chacun tient sa place
// (ia.js, attaque). Rien n'est tiré au sort ici, sauf l'envie du passeur de l'IA (flux « collectif »).
import { CORPS as C, BX, LB, LX, sens } from './constantes.js';
import { clamp } from './corps.js';
import { hypot } from './maths.js';
import { quiVise, servir } from './vision.js';

export const APPEL = {
  regard: 0.24,       // s : le temps qu'il faut le regarder
  court: 1.3,         // s : la durée d'une course
  repos: 1.7,         // s : avant la suivante
  va: 2.1,            // s : « il la donne et il va »
  devant: 6,          // m : jusqu'où il va
  libre: 2.3,         // m : personne à moins de ça là où il va
};

/**
 * Se démarquer (30/12) : un adversaire à moins de pres (m), de la place à plus de loin (m) ; il y va à vite (m/s) pendant court (s), puis repos (s) ;
 * sa place est à bord (m) de la touche au moins : l'élan le portait de l'autre côté de la ligne. Il ne part pas du côté de celui qui le marque
 * (fuit : le cosinus entre les deux, au plus) : ils couraient collés l'un à l'autre, 33 fois sur 24 matchs, 17 ainsi, 22 avant ces départs.
 */
export const DEMARQUE = { pres: 2.2, loin: 1.8, vite: 6.6, court: [0.55, 1.1], repos: 2.2, bord: 1.2, fuit: 0.35 };

/** Dix fois par seconde : qui le stick du porteur désigne (équipe e, entrée it). */
export function regarder(m, e, it) {
  const V = (m.vus ??= [{ i: -1, t0: 0, t: -9 }, { i: -1, t0: 0, t: -9 }])[e];
  if (m.pas % 12) return;
  const b = m.balle, p = b.possesseur != null ? m.joueurs[b.possesseur] : null;
  if (!p || p.e !== e || p.gardien || m.controle[e] !== p.i || !it || (it.allure ?? 0) < 0.3 || !(it.dx || it.dz)) { if (m.t - V.t > 0.3) V.i = -1; return; }
  const o = quiVise(m, p, it.dx, it.dz, m.aides[e] || 0.5, false, V.i >= 0 ? V.i : null);
  if (!o) return;
  if (o.i !== V.i) { V.i = o.i; V.t0 = m.t; }
  V.t = m.t;
}

const oV = {};
/** La course de celui que le porteur p regarde : { x, z, vmax }, ou null. */
export function appelVu(m, j, p) {
  if (j.vu && m.t < j.vu.t) return j.vu;
  if (j.vu) { j.vu = null; j.vuRepos = m.t + APPEL.repos; }
  const V = m.vus?.[j.e];
  if (!V || V.i !== j.i || m.t - V.t > 0.3 || m.t - V.t0 < APPEL.regard || m.t < (j.vuRepos ?? -9) || !p || p.e !== j.e) return null;
  for (const o of m.joueurs) if (o !== j && o.e === j.e && ((o.vu && m.t < o.vu.t) || (o.prof && m.t < o.prof.t))) return null;
  j.vuRepos = m.t + 0.25; // (rien trouvé : il regarde à nouveau dans un quart de seconde)
  const S = servir(m, p, j, { profonde: 0.3 }, oV);
  if (!S || S.avance < 0.12 || S.pres < 0.1) return null;
  // (il vise plus loin que l'endroit où elle lui serait servie : il ne s'y arrête pas)
  const dx = S.x - j.p.x, dz = S.z - j.p.z, d = hypot(dx, dz) || 1, L = d + 2.5;
  j.vu = { x: clamp(j.p.x + (dx / d) * L, -BX + 1, BX - 1), z: clamp(j.p.z + (dz / d) * L, -LB + 1.5, LB - 1.5), vmax: 7, t: m.t + APPEL.court };
  m.stats.appels++; m.ev('appel', { j: j.i, x: j.vu.x, z: j.vu.z, vu: true });
  return j.vu;
}

/** Il vient de la donner (gestes.js, lancer) : l'humain y va toujours s'il y a la place ; l'IA, selon ce qu'il aime. */
export function donner(m, j, spec) {
  j.va = null;
  if (spec.type !== 'passe' && spec.type !== 'profondeur') return;
  if (j.uneDeux || j.gardien || m.arret) return;
  if (!spec.humain && m.rng.collectif.u() > 0.35 * j.k.aime.appeler) return;
  j.va = { t: m.t, x: 0, z: 0, vu: false };
}
/** Sa course après la passe : devant lui, du côté où il n'y a personne ; { x, z, vmax }, ou null s'il n'y a pas la place. */
export function passeEtVa(m, j) {
  const A = j.va; if (!A) return null;
  if (m.t - A.t > APPEL.va || m.balle.recepteur === j.i) { j.va = null; return null; }
  if (!A.vu) {
    A.vu = true;
    const s = sens(j.e); let bd = APPEL.libre, ok = false;
    for (const [ex, ez] of [[0, 1], [0.55, 0.85], [-0.55, 0.85], [0.95, 0.4], [-0.95, 0.4]]) {
      const x = j.p.x + ex * APPEL.devant, z = j.p.z + ez * APPEL.devant * s;
      if (Math.abs(x) > BX - 1 || Math.abs(z) > LB - 1.6) continue;
      let d = 9; for (const o of m.joueurs) if (o !== j && !o.absent && o.mode !== 'sol') d = Math.min(d, hypot(o.p.x + o.v.x * 0.5 - x, o.p.z + o.v.z * 0.5 - z) + (o.e === j.e ? 0.6 : 0));
      if (d - 0.6 * Math.abs(ex) > bd) { bd = d - 0.6 * Math.abs(ex); A.x = x; A.z = z; ok = true; }
    }
    if (!ok) { j.va = null; return null; }
    A.vmax = C.vCourse; m.ev('appel', { j: j.i, x: A.x, z: A.z, va: true });
  }
  if (hypot(A.x - j.p.x, A.z - j.p.z) < 1) { j.va = null; return null; }
  return A;
}

/** Il court déjà pour l'avoir : le porteur le regarde, il part dans le dos de la défense, ou il se démarque. */
const lance = (m, o) => (o.vu && m.t < o.vu.t) || (o.prof && m.t < o.prof.t) || (o.demarque && m.t < o.demarque.t);
/**
 * (30/12, lot 51) IL SE DÉMARQUE. Un adversaire à portée de bras, et de la place un peu plus loin : il y va d'un coup, quelques appuis à fond, puis
 * il reprend son souffle. Avant, il y allait au petit trot, le temps que l'autre suive : sa place était libre, lui non. Un seul à la fois par
 * équipe. a : l'espace que son appel a trouvé (ia.js, appel) ; p : le porteur ; pres : l'adversaire le plus proche (m).
 * Rend { x, z, vmax, t }, ou null. (Mesuré, tools/jeu-banc.ts, « IA collective » : libre en 1,5 s 160 fois sur 160, 107 avant.)
 */
export function seDemarquer(m, j, p, a, pres) {
  const D = DEMARQUE, F = j.demarque;
  if (F && m.t < F.t) return F;
  if (F) { j.demarque = null; j.demarqueRepos = m.t + D.repos; }
  if (!a || !p || p.e !== j.e || pres > D.pres || m.t < (j.demarqueRepos ?? -9)) return null;
  const x = clamp(a.x, D.bord - LX, LX - D.bord), d = hypot(x - j.p.x, a.z - j.p.z);
  if (d < D.loin) return null;
  for (const o of m.joueurs) {
    if (o === j || o.absent) continue;
    if (o.e === j.e) { if (lance(m, o)) return null; continue; }
    // (il s'en va de celui qui le marque : pas vers lui, ni avec lui, ils couraient l'un contre l'autre)
    const ox = o.p.x - j.p.x, oz = o.p.z - j.p.z, l = hypot(ox, oz);
    if (l < D.pres && ox * (x - j.p.x) + oz * (a.z - j.p.z) > D.fuit * l * d) return null;
  }
  return (j.demarque = { x, z: a.z, vmax: D.vite, t: m.t + clamp(d / 5, D.court[0], D.court[1]) });
}
