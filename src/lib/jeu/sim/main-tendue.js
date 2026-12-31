// La main tendue (31/12, Bola : « Pour qu'elles soient beaucoup plus humaines. Beaucoup plus naturelles. », « Avec des animations similaires. À FC
// Mobile et à FIFA 27. »).
// Une faute, l'arbitre siffle, et avant, tout le monde se retrouvait debout à sa place : celui qu'on venait de faucher était couché, et
// l'image d'après il attendait le coup franc. Personne ne le relevait.
//
// Maintenant, pendant que l'arbitre est à l'écran, les dix se placent (monde.js, installer) ; puis la télé montre les deux de la faute, de
// près : l'un est assis dans l'herbe, une main derrière lui ; l'autre se penche et lui tend la sienne ; il l'attrape, l'autre se laisse aller en
// arrière et le lève ; une tape ou deux sur l'épaule. Une coupe, et le coup franc se joue.
//
// C'est un plan de coupe comme les autres (coupe.js : m.coupe, genre « main ») : la même caméra (rendu/camera.js, MAIN_TELE), une touche le passe,
// l'horloge du match et celle du coup franc attendent. Les autres attendent aussi, hors du cadre ou loin derrière ; à la coupe, chacun retrouve
// sa place. Les deux corps sont deux fiches écrites ensemble (rendu/fetes.js : seReleve, tendLaMain), lancées au même pas, à MAIN.e l'un de
// l'autre : leurs mains se tiennent au même point, dit une seule fois (POIGNEE).
//
// Pas à chaque fois : il faut qu'il soit encore au sol, qu'il y ait la place d'une caméra, et jamais deux à moins de MAIN.repos secondes.
//
// Pur : ni three, ni DOM ; les maths de maths.js (en ligne, les deux appareils voient le même plan).
import { LB, PAS, TERRAIN } from './constantes.js';
import { clamp, lancerGeste } from './corps.js';
import { PLAN, SOLEIL, ecart, tientLa } from './coupe.js';
import { LIEUX } from './lieux.js';
import { atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180;

/** Les réglages (s, m). */
export const MAIN = {
  avant: 0.6,        // l'arbitre est encore à l'écran (rendu/camera.js, ARBITRE_TELE) : ils sont déjà là
  plan: 2.35,        // puis ce que dure le plan
  repos: 40,         // entre deux
  chance: 0.85,
  e: 0.66,           // de l'un à l'autre, debout
  d: 4.5, h: 1.25,   // la caméra
  vide: 1.7,         // personne d'autre aussi près d'eux
  ouvre: 0.58, fond: 2.6, // le cadre : sa demi-largeur, par mètre devant la caméra (le téléphone couché) ; et jusqu'où derrière eux personne ne s'y tient
};

/** Où ils se relèvent et d'où on les voit : le plus près possible de la faute, de profil, personne entre eux et la caméra. Faux s'il n'y a pas la place. */
function placer(m, A, C, V, F) {
  const dehors = !!LIEUX[m.terrain]?.soleil, bx = TERRAIN.l / 2 - 1, bz = LB - 1.2; let mieux = 1.1;
  for (let r = 0; r <= 4; r++) for (let k = 0; k < (r ? 10 : 1); k++) {
    const x = V.p.x + sin((k * Math.PI) / 5) * r * 0.9, z = V.p.z + cos((k * Math.PI) / 5) * r * 0.9;
    if (Math.abs(x) > bx || Math.abs(z) > bz) continue;
    let c0 = 0.09 * r + clamp((1.5 - hypot(x - A.x, z - A.z)) / 0.6, 0, 1);
    for (const o of m.joueurs) if (o !== V && o !== F && !o.absent) c0 += clamp((MAIN.vide - hypot(o.p.x - x, o.p.z - z)) / 0.6, 0, 1);
    if (c0 >= mieux) continue;
    for (let q = 0; q < 12; q++) for (const a of [76, 98, -76, -98]) {
      // (h : de celui qui est tombé vers l'autre ; la caméra de profil, à a degrés de là)
      const h = (q * Math.PI) / 6, b = h + a * DEG, vx = sin(b), vz = cos(b), cx = x + vx * MAIN.d, cz = z + vz * MAIN.d;
      if (!tientLa(cx, cz)) continue;
      let c = c0 + 0.05 * m.rng.fetes.u();
      for (const o of m.joueurs) if (o !== V && o !== F && !o.absent) c += clamp((1.35 - ecart(cx, cz, x, z, o.p.x, o.p.z)) / 0.7, 0, 1);
      if (dehors) c += 0.3 * (0.5 - 0.5 * (vx * SOLEIL.x + vz * SOLEIL.z));
      if (c < mieux) { mieux = c; C.fx = x; C.fz = z; C.cx = cx; C.cz = cz; C.cam = b; C.hv = h; C.cote = a > 0 ? 1 : -1; }
    }
  }
  return C.hv != null;
}

/** Le coup franc A est installé (monde.js, pasArret) : les deux de la faute, s'il y a de quoi. tombe : il était encore au sol ; poser(j, x, z, cap) : le mettre là, d'un coup. Rend s'il s'ouvre. */
export function ouvrirMain(m, A, tombe, poser) {
  const V = m.joueurs[A.victime], F = m.joueurs[A.auteur], R = m.rng.fetes;
  if (!tombe || !V || !F || V.absent || F.absent || V.gardien || F.gardien || m.coupe || m.t - (m.mainT ?? -99) < MAIN.repos || m.t - (m.coupeT ?? -99) < PLAN.repos || R.u() > MAIN.chance) return false;
  const C = { genre: 'main', j: V.i, avec: F.i, e: V.e, t0: m.t, de: m.t + MAIN.avant, a: m.t + MAIN.avant + MAIN.plan, dx: 0, dz: 0, fx: 0, fz: 0, cx: 0, cz: 0, cam: 0, hv: null, h: MAIN.h, cote: 1, u: R.u() };
  if (!placer(m, A, C, V, F)) return false;
  const ux = sin(C.hv), uz = cos(C.hv), c = R.u() < 0.5 ? 1 : -1, n = Math.round((MAIN.avant + MAIN.plan) / PAS) + 60;
  poser(V, C.fx - ux * MAIN.e * 0.5, C.fz - uz * MAIN.e * 0.5, C.hv); poser(F, C.fx + ux * MAIN.e * 0.5, C.fz + uz * MAIN.e * 0.5, C.hv + Math.PI);
  const surPlace = () => ({ n, out: 0, s0: 0, x: new Float64Array(n + 1), z: new Float64Array(n + 1), cap: new Float64Array(n + 1) });
  const geste = (j, fiche, avec) => { lancerGeste(j, 'fete', { type: 'fete', fin: 1e9, donnees: { fete: fiche, avec, c, cote: c, plan: surPlace(), h0: j.cap, dcap: 0, v0: 5.9, e: MAIN.e, F: { phase: [[0, 0.1], [1, 0.1]] } } }); j.tient = avec; j.humeur = null; };
  geste(V, 'seReleve', F.i); geste(F, 'tendLaMain', V.i);
  // (ils se regardent : l'un lève les yeux, l'autre les baisse)
  V.yeux = { x: F.p.x, y: 1.6, z: F.p.z }; F.yeux = { x: V.p.x - ux * 0.3, y: 0.9, z: V.p.z - uz * 0.3 };
  m.coupe = C; m.mainT = m.t;
  sortirDuCadre(m, C, poser);
  return true;
}

/** Un autre que les deux du plan, dans le cadre (ou devant) : la télé le montre ailleurs, à côté ou loin derrière eux, tourné vers eux. */
function sortirDuCadre(m, C, poser) {
  const D = MAIN.d, ux = (C.fx - C.cx) / D, uz = (C.fz - C.cz) / D, bx = TERRAIN.l / 2 - 0.6, bz = LB - 0.6;
  for (const j of m.joueurs) {
    if (j.absent || j.gardien || dansLePlan(m, j)) continue;
    const rx = j.p.x - C.cx, rz = j.p.z - C.cz, u = rx * ux + rz * uz, s = rx * uz - rz * ux;
    if (u < -0.6 || u > D + MAIN.fond || Math.abs(s) > MAIN.ouvre * u + 0.7) continue;
    let mieux = 1e9, X = j.p.x, Z = j.p.z;
    for (let k = 0; k < 16; k++) { // (à droite ou à gauche du cadre, à la même distance ; ou derrière eux, de plus en plus loin)
      const cote = k % 2 ? -1 : 1, loin = k < 6, v = loin ? clamp(u, 0, D) + (k >> 1) * 0.9 : D + MAIN.fond + 0.4 + ((k - 6) >> 1) * 0.9, l = loin ? cote * (MAIN.ouvre * v + 1.1) : cote * (0.6 + 0.5 * ((k - 6) >> 1));
      const x = C.cx + ux * v + uz * l, z = C.cz + uz * v - ux * l;
      if (Math.abs(x) > bx || Math.abs(z) > bz) continue;
      let c = hypot(x - j.p.x, z - j.p.z);
      for (const o of m.joueurs) if (o !== j && !o.absent) c += 6 * clamp(1.2 - hypot(o.p.x - x, o.p.z - z), 0, 1);
      if (c < mieux) { mieux = c; X = x; Z = z; }
    }
    if (mieux < 1e9) poser(j, X, Z, atan2(C.fx - X, C.fz - Z));
  }
}

/** Ceux du plan. */
export const dansLePlan = (m, j) => m.coupe?.genre === 'main' && (j.i === m.coupe.j || j.i === m.coupe.avec);
/** Pendant le plan, personne ne bouge de sa place : ils les regardent ; et celui qui aide relève les yeux avec l'autre. */
export function pasMain(m) {
  const C = m.coupe; if (C?.genre !== 'main') return;
  const V = m.joueurs[C.j], F = m.joueurs[C.avec], u = clamp((m.t - C.de - 0.55) / 0.7, 0, 1); F.yeux.y = 0.9 + 0.7 * u; F.yeux.x = V.p.x - sin(C.hv) * 0.3 * (1 - u); F.yeux.z = V.p.z - cos(C.hv) * 0.3 * (1 - u);
}
