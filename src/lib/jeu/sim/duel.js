// L'adversaire du un contre un de rue (22/12/2026, Bola : « toutes les modifications que tu fais, il faut qu'elles soient
// unifiées et distribuées », « des petits 1 contre 1 »). Le terrain de rue (constantes.js, TERRAINS.rue) se joue avec le moteur
// du match : mêmes corps, mêmes appuis, même ballon, mêmes gestes et mêmes tacles. Ici, seulement ce que décide celui d'en
// face, seul contre un, sans gardien derrière ni partenaire : il n'écrit que des intentions, comme ia.js.
//
//   sans la balle : il se place entre elle et son but, à une distance qui grandit avec la vitesse du porteur, en pas chassés,
//     et se jette de temps en temps ; éliminé, il revient au sprint sur la ligne de but, pas dans le dos du porteur ;
//   avec la balle : il cherche la fenêtre de tir (un point du but que le défenseur n'a pas le temps de fermer), sinon il
//     l'attire d'un côté, le passe d'un geste et accélère de l'autre ; collé et arrêté, il protège puis repart.
// m.force règle son niveau (0,75 : un débutant ; 1 : normal ; 1,45 : très fort) : il lit plus vite où va la balle, se jette
// plus juste, dribble plus souvent, hésite moins. Aucun hasard hors des flux de la graine.
import { PAS, BX, BZ, LB, BUT_DL, butDe, sens } from './constantes.js';
import { clamp, libre } from './corps.js';
import { porteur } from './gestes.js';
import { intentionVide, aller, conduire, auDevant, tacleIA } from './ia.js';
import { cos, exp, hypot } from './maths.js';

const VISEES = [-0.72, -0.36, 0, 0.36, 0.72];

/**
 * La fenêtre de tir du porteur j face à o : le point du but (x) le plus loin de ce que o peut fermer pendant le vol, et la
 * marge qui reste (m ; négative : fermé). o réagit en 0,22 s, puis se décale à 3,2 m/s ; sa jambe couvre 0,5 m.
 */
export function fenetre(m, j, o) {
  const b = m.balle, zb = butDe(1 - j.e);
  let best = { x: 0, marge: -9 };
  for (const k of VISEES) {
    const x = k * BUT_DL, ex = x - b.p.x, ez = zb - b.p.z, L = hypot(ex, ez) || 1;
    let marge = 2;
    if (o && o.mode !== 'sol') {
      const u = clamp(((o.p.x - b.p.x) * ex + (o.p.z - b.p.z) * ez) / (L * L), 0, 1);
      if (u > 0.02) marge = hypot(o.p.x - b.p.x - ex * u, o.p.z - b.p.z - ez * u) - 0.5 - Math.max(0, (u * L) / 15 - 0.22) * 3.2;
    }
    marge -= Math.abs(k) * 0.12; // (à marge égale, plutôt au milieu qu'au ras du poteau)
    if (marge > best.marge) best = { x, marge };
  }
  return best;
}

export function pasIADuel(m, j) {
  const it = intentionVide(j.int), b = m.balle, rng = m.rng.ia;
  it.regard = b.p;
  if (!libre(j) && j.mode !== 'frein') return;
  const p = porteur(m);
  j.decision = (j.decision ?? rng.u() * 0.3) - PAS;
  j.essai = (j.essai ?? 0) - PAS;
  if (p === j) attaquer(m, j, it);
  else if (p) defendre(m, j, it, p);
  else {
    const r = auDevant(m, j) ?? { x: b.p.x + b.v.x * 0.2, z: b.p.z + b.v.z * 0.2 };
    aller(j, it, clamp(r.x, -BX + 0.4, BX - 0.4), clamp(r.z, -BZ + 0.4, BZ - 0.4), 7.2);
    it.vaBalle = true; j.intention = 'balle';
  }
}

/** Avec la balle : tirer si la fenêtre est ouverte, passer le défenseur, filer au but, ou protéger. */
function attaquer(m, j, it) {
  const rng = m.rng.ia, N = m.force[j.e], s = sens(j.e), zb = butDe(1 - j.e);
  const o = m.joueurs.find((q) => q.e !== j.e && !q.absent && !q.gardien) ?? null;
  const dBut = hypot(j.p.x, zb - j.p.z), v = hypot(j.v.x, j.v.z);
  const ox = o ? o.p.x - j.p.x : 0, oz = o ? o.p.z - j.p.z : 99, d = hypot(ox, oz);
  const couche = !o || o.mode === 'sol' || o.mode === 'releve';
  // le défenseur est-il encore entre lui et le but (sinon il est passé : tout droit)
  const devant = !couche && oz * s > -0.3 && Math.abs(oz) < Math.abs(zb - j.p.z) + 0.5;
  // le côté par où il passe : le plus ouvert, gardé tant qu'il n'est pas passé (0,7 s au moins), jamais contre un mur
  if (m.t > (j._duelT ?? -9)) {
    const large = (c) => BX - c * j.p.x;
    let c = Math.sign(j.p.x - (o?.p.x ?? 0)) || (rng.u() < 0.5 ? -1 : 1);
    if (large(c) < 1.5 || (large(-c) > large(c) * 1.8 && rng.u() < 0.6)) c = -c;
    if (c !== j._duelC) j._duelC = c;
    j._duelT = m.t + 0.7 + rng.u() * 0.5;
  }
  const c = j._duelC;
  let cx, cz, vmax = 5.8;
  if (devant && d < 4.2) {
    // il l'attire : en biais vers son côté, moins vite tant qu'il est loin, puis il passe
    cx = clamp(o.p.x + c * 1.9, -BX + 0.7, BX - 0.7); cz = o.p.z + s * 0.9; vmax = d > 2.4 ? 4.6 : 5.8;
  } else { cx = clamp(j.p.x * 0.35, -BUT_DL * 0.6, BUT_DL * 0.6); cz = zb; vmax = devant ? 5.4 : 7.1; }
  if ((j.p.z - zb) * s > -0.4) { cx = j.p.x * 0.4; cz = zb - s * 3; } // (au bout, à côté du but : il ressort)
  aller(j, it, cx, cz, vmax);
  j.intention = 'duel';
  conduire(m, j, it);
  // collé et presque arrêté : le corps entre lui et la balle, puis il s'échappe
  j.protegeT = !couche && d < 1.15 && v < 1.6 ? (j.protegeT ?? 0) + PAS : 0;
  if (j.protegeT > 0 && j.protegeT < 0.55) { it.protege = true; it.regard = o.p; }
  if (m.t - (j.porteurVu ?? -9) > 0.1) j.porteurT = m.t;
  j.porteurVu = m.t;
  if (m.t - j.porteurT < 0.26 / N || j.decision > 0) return;
  j.decision = (0.2 + rng.u() * 0.16) / N;
  // la frappe : la fenêtre ouverte, de près ou bien ouverte de loin ; de face ou de biais, jamais dos au but
  const f = fenetre(m, j, couche ? null : o), face = cos(j.cap) * s;
  if (dBut < 11 && face > 0.1 && (j.p.z - zb) * s < -0.6 && f.marge > (dBut < 5 ? 0.02 : 0.12 + (dBut - 5) * 0.05)) {
    it.action = { type: 'frappe', ras: dBut < 9, p: clamp(0.25 + dBut * 0.045, 0.3, 0.7), x: f.x, y: 0.15 };
    return;
  }
  // le geste : le défenseur à portée, de face ; un temps entre deux gestes, d'autant plus court qu'il est fort
  if (devant && d > 1.0 && d < 2.5 && m.t - (j.dribbleT ?? -9) > 2.3 - N && rng.u() < 0.45 + 0.35 * (N - 0.7)) {
    const L = d || 1; let dx = -oz / L, dz = ox / L; if (dx * c < 0) { dx = -dx; dz = -dz; }
    j.dribbleT = m.t; j._duelT = m.t + 0.9;
    // (22/12) un des dribbles dessinés, celui qui va avec le moment (sim/dribbles.js) ; il sort à côté du défenseur, vers le but
    it.action = { type: 'dribble', dx: dx + (0.8 * ox) / L, dz: dz + (0.8 * oz) / L };
  }
}

/** Sans la balle : entre elle et son but ; il recule avec le porteur, puis se jette. */
function defendre(m, j, it, p) {
  const b = m.balle, rng = m.rng.ia, N = m.force[j.e], zn = butDe(j.e), s = sens(j.e);
  const vp = hypot(p.v.x, p.v.z), d = hypot(p.p.x - j.p.x, p.p.z - j.p.z);
  const ux = -b.p.x * 0.75, uz = zn - b.p.z, L = hypot(ux, uz) || 1;
  // éliminé : le porteur est plus près de notre but que lui ; il revient sur la ligne, devant lui
  const passe = (p.p.z - j.p.z) * s < -0.2;
  // il presse par à-coups : il ferme la distance pendant 0,5 s, puis la rend
  if (m.t > (j._duelT ?? -9)) { j._duelP = rng.u() < 0.35 + 0.3 * (N - 0.8); j._duelT = m.t + (j._duelP ? 0.55 : 0.5 + rng.u() * 0.6); }
  const pres = Math.abs(zn - b.p.z) < 5 || j._duelP;
  const marge = clamp((pres ? 0.75 : 1.25) + 0.2 * vp, 0.75, Math.min(2.6, L * 0.6));
  const t = passe ? 0.45 : 0.18;
  // (22/12) il suit la balle avec le temps de réagir de son niveau : un débutant est encore parti du mauvais côté quand la
  // balle a changé de direction (0,3 s), un très fort est déjà revenu (0,05 s)
  const lu = 1 - exp(-PAS / clamp(0.55 - 0.35 * N, 0.05, 0.3)), V = (j._duelV ??= { x: b.p.x, z: b.p.z, t: -9 });
  if (m.t - V.t > 0.2) { V.x = b.p.x; V.z = b.p.z; } else { V.x += (b.p.x - V.x) * lu; V.z += (b.p.z - V.z) * lu; }
  V.t = m.t;
  const cx = V.x + b.v.x * t + (ux / L) * marge, cz = V.z + b.v.z * t + (uz / L) * marge;
  aller(j, it, clamp(cx, -BX + 0.4, BX - 0.4), clamp(cz, -LB + 0.2, LB - 0.2), passe ? 7.4 : 6.4);
  j.intention = passe ? 'repli' : 'presse';
  if (!passe && d < 4.5) { it.contenir = hypot(cx - j.p.x, cz - j.p.z) < 2; it.regard = b.p; }
  tacleIA(m, j, it, p);
}
