// Les contrôles en l'air, dessinés à la main (22/12, Sabri : « quand la balle, elle retombe », « des mock-ups de football humaines,
// premium »). Avant, un clip : la jambe se levait devant lui, la balle lui tombait devant sans la toucher, et il restait assis en l'air,
// les deux pieds décollés, pendant qu'elle roulait déjà. Une balle qu'on lui lève se prend ici comme au sol (sim/controles.js) :
// pendant qu'elle vole, on cherche avec quoi et dans combien de temps la prendre, pour qu'elle tombe à sa place au contact :
//
//   · la poitrine : le buste en arrière, les bras ouverts ; elle s'efface au contact, la balle meurt et tombe devant lui ;
//   · la cuisse : levée à plat sous la balle, elle descend avec elle ;
//   · la volée : le dessus du pied monte la chercher et redescend avec elle, sans bruit, jusqu'à un doigt de l'herbe ;
//   · l'intérieur levé : une balle qui file à hauteur de genou ; la hanche s'ouvre, le plat du pied lui fait face et recule avec elle.
//
// Ensuite la balle retombe, devant lui, là où son corps va : le pied la prend à la retombée (gestes.js, amortir et poserPied).
// La tête reste un clip : elle est rare, et remet la balle à un partenaire quand il est serré (gestes.js, remiseTete).
//
//   haut   entre quelles hauteurs elle se prend (m, le centre de la balle) ; bien : la meilleure
//   ici, jeu, tient, cout : comme au sol ; mou : la part de sa vitesse que la balle garde contre lui, avant de s'amortir
//   cone   de combien (degrés) elle peut venir de côté ; vy : sa vitesse verticale quand il la lâche (m/s)
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { PAS } from './constantes.js';
import { balleApres, hauteurApres } from './ballon.js';
import { cadence, clamp, enrouler } from './corps.js';
import { auPlan } from './figures.js';
import { appuiFoulee, phasePied } from './foulee.js';
import { appuiPour } from './frappes.js';
import { ecrirePas, FICHES, MOU, POUSSEE, TOURNE, trajetPrise } from './controles.js';
import { atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180;

export const AIR = {
  volee: { air: true, jambe: true, surface: 'plat', corps: 'pied', haut: [0.3, 0.8], bien: 0.5, ici: [0.1, 0.45], jeu: [0.14, 0.14, 0.09], tient: 0.13, mou: 0.45, cout: 0.6, cone: 115, vy: -1.3 },
  leve: { air: true, jambe: true, surface: 'interieur', corps: 'pied', haut: [0.26, 0.74], bien: 0.44, ici: [0.13, 0.43], jeu: [0.1, 0.12, 0.09], tient: 0.1, mou: 0.35, cout: 0.55, cone: 80, vy: -1.2 },
  cuisse: { air: true, surface: 'cuisse', corps: 'cuisse', haut: [0.84, 1.06], bien: 0.94, ici: [0.1, 0.31], jeu: [0.07, 0.05, 0.06], tient: 0.07, mou: 0.2, cout: 0.45, cone: 80, vy: 0.1 },
  poitrine: { air: true, surface: 'poitrine', corps: 'poitrine', haut: [1.08, 1.4], bien: 1.24, ici: [0, 0.2], jeu: [0.07, 0.05, 0.06], tient: 0.08, mou: 0.14, cout: 0.2, cone: 62, vy: -0.9 },
};
Object.assign(FICHES, AIR);
const NOMS = Object.keys(AIR);
/** Au plus tôt, au plus tard, et à partir de quand le geste part (s) : la jambe a plus de chemin à faire qu'au sol. */
export const TEMPS_AIR = { tot: 0.16, tard: 0.46, part: 0.36 };

/**
 * (31/12) En courant, la jambe qui va la cueillir vient de derrière : il lui faut ce temps-là (s), d'autant plus qu'il va vite. Elle restait plantée
 * jusqu'à sept centièmes du contact, puis montait d'un mètre vingt en quatre images.
 */
const elanPour = (s) => 0.13 + 0.014 * Math.min(s, 6);
/** Dans combien de temps ce pied-là peut partir vers elle, x sa phase : au bout de son appui ; tout de suite s'il est déjà en l'air ; ou après s'être posé. */
const quitte = (x, app, cad) => (x < app ? (app - x) / cad : x < 0.5 + app ? 0 : (1 - x) / cad + 0.06);

const B = { x: 0, z: 0 }, B2 = { x: 0, z: 0 }, E = { x: 0, z: 0, cap: 0 };
const mieux = { type: '', pied: 0, c: 1, T: 0, hc: 0, qx: 0, qz: 0, bx: 0, bz: 0, y: 0, tp: 0, garde: false, pose: 1, marche: false, v1x: 0, v1z: 0, vr: 0, lance: false, cout: Infinity };

/**
 * La meilleure façon de prendre en l'air la balle qui arrive : mêmes entrées et même sortie que choisirPrise (controles.js), et y, sa
 * hauteur au contact. gout : son envie, cette fois, de la cueillir du pied plutôt que d'attendre le rebond. Null si aucune ne tient.
 */
export function choisirAir(j, b, V, gout = 0) {
  const s0 = hypot(j.v.x, j.v.z), marche = s0 > 0.45, hv = s0 > 0.4 ? atan2(j.v.x, j.v.z) : j.cap;
  const cad = cadence(s0, true), app = appuiFoulee(s0), v = V.stop ? 0 : Math.min(V.v, 4.4), wx = V.stop ? 0 : sin(V.h) * v, wz = V.stop ? 0 : cos(V.h) * v;
  mieux.cout = Infinity;
  for (let T = TEMPS_AIR.tot; T <= TEMPS_AIR.tard; T += 3 * PAS) {
    const y = hauteurApres(b, T);
    if (y < AIR.volee.haut[0] || y > AIR.poitrine.haut[1]) continue;
    balleApres(b, T, B); balleApres(b, T + 0.02, B2);
    const ix = (B2.x - B.x) / 0.02, iz = (B2.z - B.z) / 0.02, vy = (hauteurApres(b, T + 0.01) - y) / 0.01;
    const dx = wx - j.v.x, dz = wz - j.v.z, dL = hypot(dx, dz), A = POUSSEE[dx * j.v.x + dz * j.v.z < 0 ? 1 : 0], k0 = dL > 1e-6 ? Math.min(1, (0.6 * A * T) / dL) : 0;
    const dvx = j.v.x + dx * k0, dvz = j.v.z + dz * k0, rx = B.x - j.p.x - 0.5 * (j.v.x + dvx) * T, rz = B.z - j.p.z - 0.5 * (j.v.z + dvz) * T;
    if (hypot(rx, rz) > 1.2) continue;
    // (d'où elle vient, vue de lui ; 23/12 : une balle qui tombe à pic ne vient de nulle part, il la prend dans le sens où il est)
    const irx = ix - dvx, irz = iz - dvz, vh = hypot(irx, irz), couchee = vh > 1.2 ? clamp((3 * vh) / hypot(vh, vy) - 1, 0, 1) : 0, hb = couchee > 0 ? atan2(-irx, -irz) : j.cap;
    const tour = TOURNE[0] * T + TOURNE[1], lim = 0.5 * A * T * T + 0.05, sortie = V.stop ? hb : V.h;
    for (let n = 0; n < NOMS.length; n++) {
      const F = AIR[NOMS[n]];
      if (y < F.haut[0] || y > F.haut[1]) continue;
      const dy = (y - F.bien) / (0.5 * (F.haut[1] - F.haut[0]));
      // (une balle qui monte encore se prend mal ; à plat, l'intérieur du pied ; qui tombe, le dessus)
      const kT = F.cout - (F.jambe ? gout : 0) + 1.2 * T + 0.5 * dy * dy + 0.05 * Math.max(0, vy + 1) * Math.max(0, vy + 1) + (n === 0 ? 0.014 * vh * vh : n === 1 ? 0.6 * Math.max(0, -vy / Math.max(1, vh) - 0.6) : 0);
      let dernier = 99;
      for (let q = 0; q < 3; q++) {
        // le cap au contact : face à elle, à mi-chemin de la sortie, ou le sien
        const vise = q === 0 ? enrouler(hb - j.cap) : q === 1 ? enrouler(hb + 0.5 * enrouler(sortie - hb) - j.cap) : 0, hc = enrouler(j.cap + clamp(vise, -0.92 * tour, 0.92 * tour));
        if (Math.abs(enrouler(hc - dernier)) < 0.05) continue;
        dernier = hc;
        const biais = couchee > 0 ? (couchee * Math.abs(enrouler(hc - hb))) / (F.cone * DEG) : 0;
        if (biais > 1) continue;
        const rot = Math.abs(enrouler(hc - j.cap)), sh = sin(hc), ch = cos(hc);
        for (let p = 0; p < 2; p++) {
          const c = p === 0 ? 1 : -1, x = c * (rx * ch - rz * sh), z = rx * sh + rz * ch;
          const qx = clamp(x, F.ici[0] - F.jeu[0], F.ici[0] + F.jeu[0]), qz = clamp(z, F.ici[1] - F.jeu[1], F.ici[1] + F.jeu[2]), ex = x - qx, ez = z - qz, e = hypot(ex, ez);
          if (e > lim) continue;
          const gx = (2 * c * ex) / T, gz = (2 * ez) / T, v1x = dvx + gx * ch + gz * sh, v1z = dvz - gx * sh + gz * ch;
          const av = v1x * sh + v1z * ch, co = Math.abs(v1x * ch - v1z * sh), dv0 = hypot(v1x - j.v.x, v1z - j.v.z);
          let k = kT + 1.1 * (e / lim) * (e / lim) + 0.6 * (rot / tour) * (rot / tour) + 0.4 * (dv0 / (A * T)) * (dv0 / (A * T)) + 0.8 * biais * biais;
          const recule = Math.max(0, -av - 1), derive = Math.max(0, co - 1.4 - 0.45 * Math.max(0, av)), trop = Math.max(0, hypot(v1x, v1z) - 5.6);
          k += 0.7 * recule * recule + 0.4 * derive * derive + 1.5 * trop * trop;
          if (!V.stop) { const reste = enrouler(V.h - hc); k += 0.12 * reste * reste + (c * reste < 0 ? 0.06 : 0); } // (le pied du côté où il part fait le premier pas)
          const ux = (qx - F.ici[0]) / F.jeu[0], uz = (qz - F.ici[1]) / (qz > F.ici[1] ? F.jeu[2] : F.jeu[1]);
          k += 0.16 * ux * ux + 0.16 * uz * uz;
          // (30/12) le pied cède avec elle : prise trop près de lui, elle finissait dans ses jambes
          if (F.jambe) { const en = 0.5 * (F.mou ?? MOU) * F.tient, xs = qx + en * c * (irx * ch - irz * sh), zs = qz + en * (irx * sh + irz * ch), g = Math.max(0, 0.32 - hypot(xs, zs)); k += (g * g) / 0.004; }
          let tp = T - 0.12, garde = true;
          if (marche) {
            const xO = phasePied(j.phase, 1 - p), v2 = 0.5 * (s0 + hypot(v1x, v1z)), av0 = Math.min(0.15, 0.1 * s0) - (s0 * xO) / cad;
            const fx = av0 * sin(hv) - c * 0.04 * cos(j.cap), fz = av0 * cos(hv) + c * 0.04 * sin(j.cap), bx = 0.5 * (j.v.x + v1x) * T, bz = 0.5 * (j.v.z + v1z) * T;
            const S = appuiPour(xO, cad, app, v2, T, hypot(fx - bx + c * 0.09 * ch, fz - bz - c * 0.09 * sh));
            tp = S.tp; garde = S.garde; k += 0.3 * S.cout;
            if (NOMS[n] !== 'poitrine') { const m = Math.max(0, elanPour(s0) - T + quitte(phasePied(j.phase, p), app, cad)); k += 0.8 * (m / 0.07) * (m / 0.07); }
          }
          if (k >= mieux.cout) continue;
          mieux.cout = k; mieux.type = NOMS[n]; mieux.pied = p; mieux.c = c; mieux.T = T; mieux.hc = hc; mieux.qx = qx; mieux.qz = qz; mieux.bx = B.x; mieux.bz = B.z; mieux.y = y;
          mieux.tp = tp; mieux.garde = garde; mieux.v1x = v1x; mieux.v1z = v1z; mieux.lance = s0 > 1.2; mieux.vr = hypot(vh, vy); mieux.pose = V.stop || !marche ? 0.15 : 1; mieux.marche = marche;
        }
      }
    }
  }
  return mieux.cout < Infinity ? mieux : null;
}

/** La fiche et le trajet d'une prise en l'air (même forme que tracerPrise). */
export function tracerAir(j, C, V) {
  const P0 = AIR[C.type], D = trajetPrise(j, C, V), { T } = C, reste = D.reste, vT = hypot(D.v1x, D.v1z), tient = P0.tient;
  D.air = true; D.y = C.y; D.jambe = !!P0.jambe;
  // arrêté, mais la balle n'arrive pas tout à fait sur lui : un petit pas vif d'abord, puis la jambe monte
  auPlan(D.plan, T, E); let { tp, garde } = C;
  if (!C.marche && hypot(E.x, E.z) > 0.09 && T > 0.24) { garde = false; tp = Math.max(0.1, T - (C.type === 'poitrine' ? 0.13 : 0.18)); }
  const poitrine = C.type === 'poitrine', cuisse = C.type === 'cuisse', d = poitrine || cuisse ? 0.2 : 0.15, duree = T + tient + d + (V.stop ? 0.06 : 0.02);
  const xS = phasePied(j.phase, C.pied), app = appuiFoulee(D.s0), court = C.marche && !poitrine;
  let leve = poitrine ? T + tient + 0.02 : Math.max(garde ? 0 : tp - 0.02, cuisse ? T - 0.25 : T - 0.24);
  if (court) leve = xS >= app && xS < 0.5 + app ? 0 : Math.min(leve, T - elanPour(D.s0)); // (déjà en l'air, il y va ; posé, il part à temps)
  // la poitrine : un pied devant, l'autre derrière, les deux au sol ; il repart du pied de derrière, ou il y reste s'il s'arrête (leve). La
  // cuisse et la volée : debout sur l'autre jambe. La suite, comme au sol (controles.js, ecrirePas)
  const oz = clamp((poitrine ? 0.15 : 0.03) + 0.05 * vT, -0.2, 0.26);
  // la cuisse : le genou à la hauteur qui met le dessus de la cuisse sous la balle, le tibia qui pend
  const h1 = clamp(0.14 + 1.7 * (C.y - 0.92), 0.06, 0.44), z1 = 0.36 + 0.5 * (C.y - 0.92);
  D.F = {
    ctl: C.type, air: true, T, duree, vT, garde, lance: C.lance, stop: V.stop, reste, portee: 1.15,
    touches: [{ t: T, pied: P0.jambe ? 'S' : null, surface: P0.surface, ici: [C.qx, C.qz], tient, v: [0, 0, 1] }],
    appuis: { S: [[-1, Math.max(0, leve), C.qx * 0.5, poitrine ? -0.14 : -0.08, 0, 0]], O: [garde ? [-1, 9, -0.1, oz, 0, 0, T] : [tp, 9, -0.1, oz, 6, 0, T]] },
    repose: { part: d, arret: [d, 0.13, poitrine ? 0.05 : 0.09, -4], leve: poitrine ? Math.max(0, leve) : null },
    passages: cuisse ? { S: [[T - 0.02, C.qx, z1, h1, '', 3, 24], [T + tient, C.qx, z1 - 0.03, Math.max(0.05, h1 - 0.1), '', 2, 28]] } : {},
    fin: { pied: 'S', phase: 0.1 }, regard: 9,
    phase: [[0, xS > 0.88 ? xS - 1 : xS], [T, 0.72]],
  };
  ecrirePas(D, V);
  return D;
}
