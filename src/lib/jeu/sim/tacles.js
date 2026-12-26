// Les tacles, dessinés à la main (22/12, Sabri : « imagine différents types de tacles. Parce que là, en fait, le tacle, c'est juste
// il se couche […] peut-être un seul pied en avant »). Aucun clip : comme les dribbles (figures.js), chaque tacle est une fiche
// que la simulation et le rendu lisent sur la même horloge. Le pied qu'on voit est celui qui prend la balle.
//
// Debout (○), le geste dépend de l'endroit où sera la balle quand le pied y arrive :
//   · pique : la balle est près ; appuyé sur une jambe, l'autre pique la balle et revient ;
//   · fente : la balle est loin ; un grand pas, le genou arrière près de l'herbe, la jambe tendue devant ;
//   · bloc : le porteur arrive droit sur lui ; l'intérieur du pied planté contre la balle, le corps bas derrière.
// Le pied parti ne se reprend plus (engage s avant le contact) : un dribble à cet instant, et il passe dans le vide.
//
// Glissé (□) : il se laisse descendre sur une hanche, une jambe repliée sous lui, l'autre tendue qui balaie de l'extérieur vers
// l'intérieur, une main à l'herbe. Il a pris la balle : il rebondit sur ses appuis dans l'élan de la glissade et repart avec.
// Il l'a manquée : il reste assis un instant, passe par le genou et se relève. Il glisse à gauche comme à droite.
//
// Repère d'une fiche : S, le côté du pied qui tacle ; O, l'autre. x vers S, z devant, y le haut ; mètres, secondes, degrés.
import { CORPS as C, BALLON, DUELS, LB, LX, PAS, sens } from './constantes.js';
import { lancerGeste, versMonde, clamp, enrouler, libre, duree, hancheDe } from './corps.js';
import { rouler, rencontre, vitesseTouche } from './gestes.js';
import { annoncer, phasePied } from './foulee.js';
import { desequilibrer, faute } from './contacts.js';
import { courbe, planifier, corriger, auPlan, vuDuCorps, duDepart, versDepart } from './figures.js';
import { atan2, cos, hypot, sin } from './maths.js';
import { CLIPS } from './clips.js';
import { USURE } from './usure.js';
import { contrer } from './contre.js';
import { eliminer } from './elimine.js';

const DEG = Math.PI / 180, R = BALLON.R;
const mele = (a, b, u) => a + (b - a) * clamp(u, 0, 1);

// ─────────────────────────────────────────── debout : trois fiches ───────────────────────────────────────────
// Chacune se dessine au départ du geste, d'après la place de la balle au contact (x, z, vue du corps) : u va de 0 (tout près) à 1
// (au bout de la jambe). impact : l'instant du contact ; engage : avant lui, le pied ne change plus de cible ; zone : la distance
// de la balle au corps, au plus près et au plus loin ; pas : ce que le corps peut encore rattraper d'ici là.
export const DEBOUT = {
  pique: {
    impact: 0.17, engage: 0.09, zone: [0.42, 0.86], aise: 0.68, pas: 0.2, reprise: 0.16, prix: 0,
    vitesse: [[0, 1, 0], [0.17, 0.62, 0.35], [0.3, 0.42, 0.25], [0.46, 0.5, 0.3]],
    fiche: (x, z, u, a) => ({
      duree: 0.46, fin: { pied: 'S', phase: 0.1 },
      appuis: { O: [[-1, 0.38, -0.13, 0.13, -20]], S: [[0.345, 9, 0.1, 0.24, 6]] },
      passages: { S: [[0.085, 0.13 + 0.3 * x, mele(0.24, 0.36, u), 0.06, 'corps', 20, 2], [0.262, 0.12 + 0.4 * x, mele(0.4, 0.56, u), 0.07, 'corps', 24, -4]] },
      haut: [[0, -0.02], [0.17, -0.05 - 0.09 * u], [0.3, -0.05 - 0.04 * u], [0.46, -0.02]],
      tourneB: [[0, 0], [0.17, -7 - 9 * u + 0.5 * a], [0.32, -3 + 0.25 * a], [0.46, 0]],
      penche: [[0, 9], [0.16, 9 - 5 * u], [0.3, 11], [0.46, 9]],
      roulis: [[0, 0], [0.17, -6 - 5 * u], [0.32, -3], [0.46, 0]],
      epaules: [[0, 0], [0.17, 10 + 8 * u], [0.34, 2], [0.46, 0]],
      bras: { S: [[0, 0, 0, 0], [0.16, 8 + 10 * u, -20, -14], [0.34, 3, -4, -4], [0.46, 0, 0, 0]], O: [[0, 0, 0, 0], [0.16, 8 + 12 * u, 18, -12], [0.34, 3, 6, -4], [0.46, 0, 0, 0]] },
    }),
  },
  fente: {
    impact: 0.25, engage: 0.13, zone: [0.7, 1.08], aise: 0.98, pas: 0.36, reprise: 0.3, prix: 0.35,
    vitesse: [[0, 1, 0.5], [0.16, 0.9, 1.5], [0.3, 0.5, 0.7], [0.46, 0.25, 0.25], [0.66, 0.4, 0.7], [0.86, 0.5, 1.2]],
    fiche: (x, z, u, a) => ({
      duree: 0.86, fin: { pied: 'O', phase: 0.08 },
      appuis: { O: [[-1, 0.5, -0.12, 0.1, -14, -6], [0.8, 9, -0.11, 0.24, -4]], S: [[0.335, 0.83, 0.5 * x + 0.06, mele(0.5, 0.66, u), 8, 0, 0.27]] },
      passages: {
        S: [[0.1, 0.12 + 0.2 * x, 0.2, 0.1, 'corps', 14, 10]],
        O: [[0.6, -0.12, -0.2, 0.16, 'corps', -4, 34], [0.7, -0.11, 0.08, 0.11, 'corps', -3, 12]],
      },
      haut: [[0, -0.03], [0.16, -0.13], [0.26, -0.24 - 0.07 * u], [0.36, -0.29 - 0.06 * u], [0.5, -0.2], [0.68, -0.08], [0.86, -0.02]],
      tourneB: [[0, 0], [0.25, -14 - 6 * u + 0.5 * a], [0.42, -10 + 0.3 * a], [0.7, 0]],
      penche: [[0, 11], [0.16, 13], [0.27, 15], [0.4, 24], [0.58, 21], [0.86, 9]],
      roulis: [[0, 0], [0.26, -5], [0.42, -4], [0.7, 0]],
      epaules: [[0, 0], [0.14, -6], [0.27, 16], [0.44, 12], [0.7, -4], [0.86, 0]],
      bras: { S: [[0, 0, 0, 0], [0.25, 26, -34, -34], [0.42, 24, -26, -26], [0.66, 6, 8, 0], [0.86, 0, 0, 0]], O: [[0, 0, 0, 0], [0.25, 22, 34, -22], [0.42, 26, 26, -18], [0.66, 6, -10, 0], [0.86, 0, 0, 0]] },
    }),
  },
  bloc: {
    impact: 0.19, engage: 0.08, zone: [0.3, 0.62], aise: 0.46, pas: 0.2, reprise: 0.18, prix: 1.6, tient: 0.08,
    vitesse: [[0, 1, 0], [0.12, 0.7, 0.4], [0.19, 0.4, 0.4], [0.3, 0.15, 0.2], [0.52, 0.4, 0.4]],
    fiche: (x, z) => ({
      duree: 0.52, fin: { pied: 'S', phase: 0.1 },
      appuis: { O: [[0.095, 0.44, -0.19 + 0.3 * x, Math.max(0.12, z - 0.16), -16]], S: [[0.42, 9, 0.13, 0.22, 6]] },
      passages: { S: [[0.1, 0.17, -0.1, 0.17, 'corps', 48, 16], [0.36, 0.14, 0.26, 0.06, 'corps', 28, 2]] },
      haut: [[0, -0.03], [0.12, -0.08], [0.2, -0.15], [0.32, -0.14], [0.52, -0.03]],
      tourneB: [[0, 0], [0.09, 10], [0.2, -8], [0.34, -8], [0.52, 0]],
      penche: [[0, 11], [0.1, 13], [0.21, 23], [0.34, 21], [0.52, 9]],
      roulis: [[0, 0], [0.19, -7], [0.34, -5], [0.52, 0]],
      epaules: [[0, 0], [0.1, -12], [0.21, 8], [0.36, 4], [0.52, 0]],
      bras: { S: [[0, 0, 0, 0], [0.19, 26, -16, -10], [0.36, 18, -8, -6], [0.52, 0, 0, 0]], O: [[0, 0, 0, 0], [0.19, 28, 16, -8], [0.36, 20, 8, -4], [0.52, 0, 0, 0]] },
    }),
  },
};
for (const [nom, N] of Object.entries(DEBOUT)) { N.nom = nom; N.duree = N.vitesse[N.vitesse.length - 1][0]; N.cote = [[0, 0]]; N.tourne = [[0, 0]]; }

const eA = { x: 0, z: 0, cap: 0 }, eB = { x: 0, z: 0, cap: 0 }, eR = { x: 0, y: 0, z: 0, d: 0 }, t1 = { x: 0, y: 0, z: 0 }, t2 = { x: 0, y: 0, z: 0 };
/** L'angle où un pied va chercher la balle, vu du corps (degrés vers son côté) : un peu devant l'autre jambe, jusqu'à 58° dehors. */
const ANGLE = [-16, 58];

/**
 * Un tacle debout essayé d'avance : le corps va vers la balle autant que sa course le permet, le pied la vise à l'instant du contact.
 * Remplit Q ; renvoie son prix (0 : tout tombe bien ; au-delà de 3, il ne l'aura pas).
 */
function essayer(m, j, N, c, p, Q) {
  const T = N.impact, s = hypot(j.v.x, j.v.z), b = m.balle;
  rencontre(b, j, T, eR);
  const hv = s > 0.6 ? atan2(j.v.x, j.v.z) : j.cap, hb = atan2(eR.x - j.p.x - 0.5 * j.v.x * T, eR.z - j.p.z - 0.5 * j.v.z * T);
  const lim = s < 1.5 ? Math.PI : clamp((16 * T) / s, 0.35, Math.PI), h0 = enrouler(hv + clamp(enrouler(hb - hv), -lim, lim)), sn = sin(h0), cs = cos(h0);
  Q.N = N; Q.F = N; Q.c = c; Q.x0 = j.p.x; Q.z0 = j.p.z; Q.h0 = h0; Q.out = 0;
  Q.vz = j.v.x * sn + j.v.z * cs; Q.vx = c * (j.v.x * cs - j.v.z * sn); Q.s0 = Math.max(0, Q.vz);
  const P = planifier(N, Q, T);
  versDepart(Q, eR.x, eR.z, eA); auPlan(P, T, eB);
  viser(Q, eA.x - eB.x, eA.z - eB.z);
  const x = phasePied(j.phase, c > 0 ? 0 : 1);
  // (en course, un pied qui vient de se poser porte tout le corps : c'est l'autre qui part)
  const porte = s > 1.2 && x < 0.3 ? 0.9 * (1 - x / 0.3) + 0.15 : 0;
  Q.prix = Q.reste / 0.1 + 0.5 * hypot(Q.ex, Q.ez) + 0.35 * Math.abs(hypot(Q.x, Q.z) - N.aise) / 0.2 + porte + 0.012 * Math.max(0, Math.abs(Q.a - 14) - 14);
  let prior = N.prix;
  if (N.nom === 'bloc' && p) {
    // (le bloc : le porteur vient droit sur lui, la balle devant ses pieds)
    const ps = hypot(p.v.x, p.v.z), rx = j.p.x - p.p.x, rz = j.p.z - p.p.z, d = hypot(rx, rz) || 1;
    if (ps > 1 && (p.v.x * rx + p.v.z * rz) / (ps * d) > 0.86) prior = -0.35;
  }
  return Q.prix + prior;
}
/** Où va le pied, pour une balle en (bx, bz) vue du corps à l'instant du contact : au plus près dans sa zone ; le corps rattrape le reste. */
function viser(Q, bx, bz) {
  const { zone, pas } = Q.N, r = hypot(bx, bz), a = clamp(atan2(bx, bz) / DEG, ANGLE[0], ANGLE[1]), q = clamp(r, zone[0], zone[1]);
  Q.a = a; Q.x = q * sin(a * DEG); Q.z = q * cos(a * DEG);
  let ex = bx - Q.x, ez = bz - Q.z; const l = hypot(ex, ez), k = l > pas ? pas / l : 1;
  ex *= k; ez *= k; Q.ex = ex; Q.ez = ez; Q.reste = l * (1 - k);
}

const essais = {}, choisi = {};
/** Le tacle debout qui va avec la place de la balle, du pied qui convient. */
function lancerDebout(m, j) {
  const p = m.balle.possesseur != null ? m.joueurs[m.balle.possesseur] : null, V = p && p.e !== j.e ? p : null;
  let mieux = Infinity;
  for (const nom in DEBOUT) for (const c of [1, -1]) {
    const prix = essayer(m, j, DEBOUT[nom], c, V, essais);
    if (prix < mieux) { mieux = prix; Object.assign(choisi, essais); }
  }
  const Q = choisi, N = Q.N, D = {
    N, F: null, nom: N.nom, c: Q.c, x0: Q.x0, z0: Q.z0, h0: Q.h0, s0: Q.s0, vx: Q.vx, vz: Q.vz, out: 0, rattrape: [[0, N.impact, Q.ex, Q.ez]], plan: null,
    dcap: enrouler(j.cap - Q.h0), k: 0, dit: 0, perdu: null, but: { x: 0, z: 0, y: R }, commande: 'recuperer',
  };
  const u = clamp((hypot(Q.x, Q.z) - N.zone[0]) / (N.zone[1] - N.zone[0]), 0, 1);
  // (loin sur le côté, il la pique du bout du pied ; devant, l'intérieur du pied lui fait face)
  const surface = Q.a > 34 && N.nom !== 'bloc' ? 'pointe' : 'interieur';
  D.F = {
    ...N.fiche(Q.x, Q.z, u, Q.a), nom: N.nom, vitesse: N.vitesse, cote: N.cote, tourne: N.tourne, portee: 2.6, regard: 9,
    touches: [{ t: N.impact, pied: 'S', surface, ici: [Q.x, Q.z], tient: N.tient ?? 0.03, v: [0, 0, 1] }],
  };
  tracer(D);
  j.file = j.apres = null; j.chasse = 0;
  lancerGeste(j, N.nom, { type: 'tacleDebout', fin: D.F.duree, impact: N.impact, donnees: D });
  viserEncore(m, j, D, 0);
}
function tracer(D) {
  D.plan = planifier(D.N, D);
  for (const k of D.rattrape) corriger(D.plan, k[0], k[1], k[2], k[3]);
}
/** Avant que le pied ne parte : il suit la balle des yeux, le corps se règle encore un peu ; l'endroit visé, dans le monde (D.but). */
function viserEncore(m, j, D, t) {
  const N = D.N, h = N.impact - t;
  rencontre(m.balle, j, h, eR); versDepart(D, eR.x, eR.z, eA); auPlan(D.plan, N.impact, eB);
  essais.N = N; viser(essais, eA.x - eB.x, eA.z - eB.z);
  let deja = 0; for (const k of D.rattrape) deja += hypot(k[2], k[3]);
  const l = hypot(essais.ex, essais.ez), k = Math.max(0, Math.min(1, (N.pas + 0.12 + j.k.portee - deja) / (l || 1)));
  if (l * k > 0.02) { D.rattrape.push([t, N.impact, essais.ex * k, essais.ez * k]); tracer(D); }
  // (le pied, là où sera la balle ; hors de portée, au bout de la jambe, de son côté)
  vuDuCorps(D.plan, N.impact, essais.x + essais.ex * (1 - k), essais.z + essais.ez * (1 - k), eB); duDepart(D, eB.x, eB.z, eB);
  auPlan(D.plan, t, eA); duDepart(D, eA.x, eA.z, eA); // (un autre joueur a pu retenir le corps)
  D.but.x = eB.x + j.p.x - eA.x; D.but.z = eB.z + j.p.z - eA.z; D.but.y = clamp(eR.y, R, 0.45);
}

/** Ce que le pied touche : la balle au bout du soulier, à cette marge près (m). */
const PIED = 0.17;
/** Un tacle debout, une fois le corps avancé d'un pas. */
function pasDebout(m, j) {
  const g = j.g, D = g.donnees, N = D.N, b = m.balle, h = N.impact - g.t, pied = D.c > 0 ? 0 : 1;
  if (!g.fait) {
    if (b.garde == null && h > N.engage * j.k.suit) viserEncore(m, j, D, g.t); // (22/12 : un bon défenseur la suit plus tard, et son pas va plus loin)
    const T = D.F.touches[0], sn = sin(j.cap), cs = cos(j.cap);
    // (l'intérieur du pied fait face à la balle ; la pointe va droit dessus)
    let dx = sn, dz = cs; if (T.surface === 'pointe') { dx = D.but.x - j.p.x; dz = D.but.z - j.p.z; const l = hypot(dx, dz) || 1; dx /= l; dz /= l; }
    annoncer(j, m.t + Math.max(0, h), pied, T.surface, D.but.x, D.but.y, D.but.z, dx, dz, dx * 1.2, dz * 1.2);
    j.ct.tient = T.tient;
    if (h > PAS / 2) return;
    g.fait = true; g.impactAge = g.age;
    contact(m, j, g, D);
    return;
  }
  // (le bloc : la balle coincée entre les deux pieds un instant, puis elle part)
  if (D.coince) {
    if (g.t < N.impact + N.tient) { b.v.x *= 0.6; b.v.z *= 0.6; rouler(b); j.ct.x = b.p.x; j.ct.z = b.p.z; return; }
    const k = D.coince; D.coince = null;
    if (b.garde == null && b.dernier === j.i) contree(m, j, k.p, k.sx, k.sz, k.dbp);
  }
}

/** (22/12) Il vient de gagner la balle au tacle : elle ne se reprend pas dans l'instant (les tacles se répondaient en 0,1 s). */
const vientDePrendre = (m, p) => !!p && m.balle.dernier === p.i && m.t - m.balle.priseT < SORTIE.tient;

/** Les jambes de p, entre lui et la balle, ou la balle sous son corps : le pied du tacleur les rencontre avant elle. */
function jambesDevant(j, p, b) {
  const ex = b.p.x - j.p.x, ez = b.p.z - j.p.z, L2 = ex * ex + ez * ez || 1, u = clamp(((p.p.x - j.p.x) * ex + (p.p.z - j.p.z) * ez) / L2, 0, 1);
  const d = hypot(p.p.x - j.p.x - ex * u, p.p.z - j.p.z - ez * u);
  return u > 0.15 && d < (u < 0.98 ? 0.19 : 0.14);
}
/** Deux pieds sur la balle : elle gicle de côté, en l'air, les deux sont un peu déséquilibrés. */
function contree(m, j, p, sx, sz, dbp) {
  const b = m.balle;
  b.v.x = sx * 3.5; b.v.z = sz * 3.5; b.v.y = 1.1; b.w.x = 0; b.w.y = 10; b.w.z = 0;
  b.dernier = j.i; b.dernierT = m.t; b.possesseur = null; b.recepteur = null; b.tir = null;
  const fx = sin(j.cap), fz = cos(j.cap);
  desequilibrer(m, p, 0.25, { x: fx, z: fz }); desequilibrer(m, j, 0.15, { x: -fx, z: -fz });
  m.ev('tacleContre', { j: j.i, o: p.i, dbp });
  m.stats.contresTacle++;
}
// ── la sortie d'un tacle gagné (25/12) ──
// Relevé sur 131 tacles debout gagnés : celui qui venait de perdre la balle ne réagissait pas. Sur sa lancée, il courait dessus : les deux corps
// emmêlés jusqu'à une seconde, la balle entre ses jambes ; et après une fente, il la reprenait sept fois sur dix un quart de seconde plus tard,
// sans avoir rien fait. Maintenant elle sort de sa course, du côté où il ne va pas, et lui paie le contact : un faux pas, ou un pas en arrière.
export const SORTIE = {
  pique: { T: 0.42, loin: 0.95 }, bloc: { T: 0.4, loin: 0.8 }, // s, m : à tant de lui, dans tant de temps ; il court la reprendre (gestes.js, pasConduite)
  fente: { T: 0.5, loin: 1.35 },  // étiré, il la pique plus loin devant lui : il lui faut le temps de se relever
  vite: 5.2,                      // m/s au plus
  freine: [0.36, 0.6],            // ce que l'autre parcourt encore, en secondes de sa course, et le temps qu'il y met (elimine.js, vole)
  large: [0.6, 1.1, 0.62],        // m : l'écart qu'on veut entre elle et lui, en chemin, puis à l'arrivée ; et entre lui et celui qui court la reprendre
  lance: 1.7, bute: 0.62,         // m/s : plus vite, il trébuche en avant ; en dessous, il recule d'un pas ; m : si près de l'autre, il bute sur lui
  jambes: 0.34,                   // m : plus près de l'axe de l'autre, elle rebondirait dans ses jambes
  tient: 0.65,                    // s : un tacle ne la lui reprend pas avant
  court: 0.9,                     // s : il court à elle pendant ce temps-là au plus, où que pointe le stick
};
/**
 * Ce que p parcourt encore après avoir perdu la balle, en secondes de sa course : SORTIE.freine, ou moins si le corps de j est en travers (un
 * tacle de face, ou les deux pieds plantés devant lui : il bute dessus).
 */
function lancee(j, p) {
  const [F, tF] = SORTIE.freine;
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * tF, w = 1 - i / 9, q = F * (1 - w * w);
    if (hypot(p.p.x + p.v.x * q - j.p.x - j.v.x * t * 0.5, p.p.z + p.v.z * q - j.p.z - j.v.z * t * 0.5) < SORTIE.bute && (p.v.x * (j.p.x - p.p.x) + p.v.z * (j.p.z - p.p.z)) > 0) return q;
  }
  return F;
}
/**
 * Où il emmène la balle qu'il vient de prendre à p (qui parcourt encore F s de sa course) : hors de la course de p d'abord, là où il peut aller la reprendre sans le traverser, devant lui
 * plutôt que derrière ; puis vers le stick d'un humain (vers le but d'en face pour l'ordinateur), loin d'un autre adversaire et des lignes. Le
 * but, dans out.
 */
function sortie(m, j, p, F, S, out) {
  const V = j.veut, b = m.balle, T = S.T, stick = m.humains[j.e] && m.controle[j.e] === j.i && V?.t === m.t && V.a > 0.3;
  const jx = j.p.x + j.v.x * T * 0.5, jz = j.p.z + j.v.z * T * 0.5, tF = SORTIE.freine[1], [l0, l1, l2] = SORTIE.large;
  const px = p ? p.p.x + p.v.x * F : 0, pz = p ? p.p.z + p.v.z * F : 0; // (là où il s'arrêtera)
  const dbp = p ? hypot(b.p.x - p.p.x, b.p.z - p.p.z) : 9;
  let mieux = -Infinity;
  for (let k = -8; k <= 8; k++) {
    const h = j.cap + k * 0.35, x = sin(h), z = cos(h), cx = jx + x * S.loin, cz = jz + z * S.loin;
    let s = 0.35 * cos(k * 0.35) + (stick ? 0.4 * (x * V.dx + z * V.dz) : 0.2 * z * sens(j.e));
    if (p) {
      // (elle et lui avancent ensemble : au plus près en chemin, et à l'arrivée ; et elle ne lui passe pas au travers des jambes pour y aller)
      let d = 9, fin = 0, ras = 9;
      for (let i = 1; i <= 12; i++) {
        const u = i / 12, w = 1 - Math.min(1, (u * T) / tF), q = F * (1 - w * w);
        fin = hypot(b.p.x + (cx - b.p.x) * u - p.p.x - p.v.x * q, b.p.z + (cz - b.p.z) * u - p.p.z - p.v.z * q); ras = Math.min(ras, fin); if (i > 3) d = Math.min(d, fin);
      }
      s -= 2.4 * clamp((Math.min(SORTIE.jambes, dbp - 0.02) - ras) / 0.12, 0, 1);
      // (et le chemin de l'autre, de là où il est jusqu'à elle)
      const u = clamp(((px - j.p.x) * (cx - j.p.x) + (pz - j.p.z) * (cz - j.p.z)) / ((cx - j.p.x) * (cx - j.p.x) + (cz - j.p.z) * (cz - j.p.z) || 1), 0, 1);
      s += 1.4 * clamp(d / l0, 0, 1) + 0.6 * clamp(fin / l1, 0, 1) + 0.7 * clamp(hypot(j.p.x + (cx - j.p.x) * u - px, j.p.z + (cz - j.p.z) * u - pz) / l2, 0, 1);
    }
    for (const o of m.joueurs) if (o !== p && o.e !== j.e && !o.absent && o.mode !== 'sol') s -= 0.7 * (1 - clamp(hypot(o.p.x + o.v.x * T - cx, o.p.z + o.v.z * T - cz) / 1.6, 0, 1));
    if (Math.abs(cx) > LX - 0.15 || Math.abs(cz) > LB - 0.15) s -= 1.2;
    if (s > mieux) { mieux = s; out.x = cx; out.z = cz; }
  }
  return out;
}
/** p vient de perdre la balle, qui part à la vitesse (vx, vz) : il paie le contact, du côté où elle ne va pas (elimine.js). F : lancee. */
function depouiller(m, j, p, F, vx, vz) {
  if (!p || p.gardien || p.mode === 'sol' || p.mode === 'releve') return;
  // (sa passe ou sa frappe est armée : c'est la jambe qui part que l'autre accroche. Il la reposait et repartait à l'instant : une fois sur dix,
  // la balle était déjà revenue dans ses pieds)
  if (p.g?.type === 'frappe' && p.ct && p.ct.t > m.t) p.ct.t = -9;
  const s = hypot(p.v.x, p.v.z), hx = s > 0.8 ? p.v.x / s : sin(p.cap), hz = s > 0.8 ? p.v.z / s : cos(p.cap), c = vx * hz - vz * hx > 0 ? -1 : 1;
  eliminer(m, j, p, 'tacle', c * hz, -c * hx, s < SORTIE.lance ? 'arrache' : F < 0.6 * SORTIE.freine[0] ? 'bute' : 'vole');
}

/** Le contact d'un tacle debout : la balle prise, contrée, ou les jambes, ou rien. */
function contact(m, j, g, D) {
  const b = m.balle, N = D.N, fx = sin(j.cap), fz = cos(j.cap), rx = b.p.x - j.p.x, rz = b.p.z - j.p.z;
  const p0 = b.possesseur != null ? m.joueurs[b.possesseur] : null, p = p0 && p0.e !== j.e ? p0 : null;
  const dp = p ? hypot(p.p.x - j.p.x, p.p.z - j.p.z) : 99, dbp = p ? hypot(b.p.x - p.p.x, b.p.z - p.p.z) : 99;
  // (22/12) le pied est là où il visait : la balle y est encore, ou elle n'y est plus
  // (ni celle qui vient de lui passer entre les jambes : sim/pont.js)
  const touche = b.garde == null && b.p.y < 0.6 && hypot(b.p.x - D.but.x, b.p.z - D.but.z) < R + PIED + (p ? USURE.porte * p.usure : 0) && !(p && jambesDevant(j, p, b)) && !((j.ouvertT ?? -9) > m.t);
  // (bola-app#32, lot A2, point 15 : l'issue ne se tire plus au sort — selon l'angle : la balle sous le pied du porteur et
  // le défenseur pile dans son axe (moins de 10° de sa course, ou de son regard s'il marche), les deux pieds se
  // rencontrent sur la balle, contrée ; un peu de côté, ou la balle plus loin de son pied, le défenseur la prend)
  const pv = p ? hypot(p.v.x, p.v.z) : 0, hx = pv > 0.8 ? p.v.x / pv : sin(p?.cap ?? 0), hz = pv > 0.8 ? p.v.z / pv : cos(p?.cap ?? 0);
  const face = p ? ((j.p.x - p.p.x) * hx + (j.p.z - p.p.z) * hz) / Math.max(0.1, dp) : 0;
  if (touche && p && dbp < DUELS.contre.pied && face > DUELS.contre.axe) {
    // (elle gicle du côté où était la balle par rapport au défenseur, à 70° de lui)
    const h = atan2(fx, fz) + (rx * fz - rz * fx >= 0 ? 1.22 : -1.22), sx = sin(h), sz = cos(h);
    b.dernier = j.i; b.dernierT = m.t; b.possesseur = null; b.recepteur = null; b.tir = null;
    if (N.tient) { D.coince = { p, sx, sz, dbp }; b.v.x *= 0.2; b.v.z *= 0.2; b.v.y = 0; rouler(b); } else contree(m, j, p, sx, sz, dbp);
  } else if (touche && !vientDePrendre(m, p)) {
    // (prise : le pied la sort de la course de l'autre, et il court la reprendre)
    const S = SORTIE[N.nom], F = p ? lancee(j, p) : 0, e = sortie(m, j, p, F, S, t1), cx = e.x - b.p.x, cz = e.z - b.p.z, D0 = hypot(cx, cz) || 1, k = Math.min(SORTIE.vite, vitesseTouche(D0, S.T, 1)) / D0;
    b.v.x = cx * k; b.v.z = cz * k; b.v.y = 0.2; rouler(b); j.court = m.t + SORTIE.court;
    b.dernier = j.i; b.dernierT = m.t; b.possesseur = j.i; b.recepteur = null; b.tir = null; b.priseT = m.t;
    depouiller(m, j, p, F, b.v.x, b.v.z);
    g.finApresImpact = N.reprise; // (il ne finit pas son geste : il repart avec)
    m.ev('tacleBalle', { j: j.i, o: p?.i ?? null, debout: true, dbp, nom: D.nom });
    m.stats.vols++;
  } else if (p && dp < 0.95 && !vientDePrendre(m, p)) {
    // (les jambes sans la balle ; la faute se note avant le choc, balle encore à lui. Un contact jambe contre jambe qui le fait trébucher : l'arbitre siffle une fois sur deux par derrière ou de
    // côté, une fois sur sept de face ; toujours s'il tombe)
    const deFace = face > 0.3, dd = 0.4 + 0.45 * m.rng.duels.u(), u = m.rng.duels.u();
    if (p.d + dd >= C.chute || (p.d + dd >= C.trebuche && u < (deFace ? 0.15 : 0.5))) faute(m, j, p, 'debout');
    desequilibrer(m, p, dd, { x: fx, z: fz });
    m.ev('tacleJambes', { j: j.i, o: p.i, debout: true });
  } else j.plante = 0.45;
}

// ─────────────────────────────────────────── glissé : une fiche, deux relevés ───────────────────────────────────────────
// Tout est vu du corps qui glisse (son milieu au sol). bassin : hauteur, puis x et z ; les orientations : lacet (vers S), tangage
// (vers l'avant), roulis (vers S) ; S et O : la cheville (x, y, z) ; piedS, piedO : lacet, tangage (la pointe vers le bas), roulis ;
// genouS, genouO : de quel côté pointe le genou ; brasS, brasO : ouvert, devant, coude, dedans ; main : le poids de la main O
// posée sur l'herbe, et où. Le corps descend en 0,3 s : c'est le temps d'une chute, pas d'une claque au sol.
export const GLISSE = {
  nom: 'glisse', pose: 0.42, balaie: 0.09, touche: 0.085, // balaie : à partir de quand sa jambe prend la balle ; touche : de la cheville à la semelle
  choc: [0.28, 0.6], // ce qu'il perd contre des jambes, en part de la vitesse à laquelle il leur arrive ; ce qui lui reste, au moins
  bassin: [[0, 0.86, 0, 0], [0.08, 0.76, 0, 0], [0.16, 0.55, -0.02, 0], [0.24, 0.31, -0.05, 0], [0.31, 0.2, -0.06, 0], [0.42, 0.175, -0.06, 0]],
  hanches: [[0, 4, 10, 0], [0.08, 0, 2, -6], [0.16, -12, -16, -16], [0.25, -24, -38, -30], [0.36, -28, -48, -36], [0.62, -30, -50, -36], [1, -28, -40, -31]],
  thorax: [[0, -4, 16, 0], [0.08, 4, 11, -4], [0.17, 2, -4, -12], [0.27, -8, -22, -20], [0.38, -12, -30, -23], [0.62, -13, -32, -23], [1, -9, -20, -18]],
  tete: [[0, 0, 14, 0], [0.16, 2, 12, -4], [0.3, 4, 6, -9], [0.5, 5, 3, -10], [1, 3, 9, -6]],
  S: [[0, 0.1, 0.18, 0.06], [0.08, 0.17, 0.2, 0.38], [0.16, 0.27, 0.185, 0.62], [0.24, 0.26, 0.165, 0.74], [0.34, 0.15, 0.15, 0.775], [0.52, 0, 0.14, 0.775], [0.8, -0.06, 0.125, 0.765], [1, -0.06, 0.115, 0.755]],
  piedS: [[0, 4, 12, 0], [0.08, 6, -6, 0], [0.18, 14, -34, 6], [0.3, -4, -50, 10], [0.5, -22, -54, 14], [1, -18, -44, 10]],
  genouS: [[0, 0, 0, 1], [0.12, 0.12, 0.5, 1], [0.28, 0.25, 1, 0.25], [0.5, 0.3, 1, 0.1]],
  O: [[0, -0.1, 0.13, -0.16], [0.08, -0.12, 0.17, -0.4], [0.16, -0.12, 0.2, -0.33], [0.24, -0.05, 0.15, -0.04], [0.32, 0.04, 0.095, 0.17], [0.42, 0.06, 0.085, 0.2]],
  piedO: [[0, -6, 22, 0], [0.08, -4, 48, 0], [0.17, 10, 56, -14], [0.26, 56, 48, -44], [0.35, 92, 36, -72]],
  genouO: [[0, 0, -0.1, 1], [0.12, -0.3, -0.35, 1], [0.24, -0.75, -0.3, 0.7], [0.36, -0.9, -0.22, 0.5]],
  coucheO: [[0.2, 68], [0.225, 62], [0.258, 45], [0.29, 31], [0.325, 25]], // (26/12) le genou O pendant qu'il se couche sur l'herbe : son cap, de devant vers son côté
  brasS: [[0, 26, 12, 78, 20], [0.12, 52, -8, 58, 10], [0.26, 78, 14, 44, 6], [0.42, 70, 30, 48, 12], [0.7, 60, 34, 56, 14], [1, 42, 40, 66, 20]],
  brasO: [[0, 26, -14, 78, 20], [0.1, 40, -10, 60, 8], [0.24, 46, -34, 26, 0]],
  main: [[0.14, 0, -0.42, -0.26], [0.27, 1, -0.46, -0.32], [0.6, 1, -0.48, -0.36], [1, 1, -0.46, -0.31]],

  // il l'a eue : le talon S mord l'herbe, le corps passe par-dessus dans l'élan, le pied O pousse dessous et repart
  vif: {
    duree: 0.52, debout: 0.4, vitesse: [[0, 1], [0.2, 0.92], [0.52, 0.8]], plante: { S: [0, 0.42], O: [0.13, 0.31], main: 0.13 }, phase: 0.36,
    bassin: [[0, 0.175, -0.06, 0], [0.09, 0.25, -0.04, 0.02], [0.18, 0.42, -0.02, 0.03], [0.28, 0.63, 0, 0.02], [0.4, 0.82, 0, 0], [0.52, 0.875, 0, 0]],
    hanches: [[0, -28, -48, -36], [0.1, -18, -26, -24], [0.2, -8, 2, -10], [0.31, -2, 16, -2], [0.52, 4, 10, 0]],
    thorax: [[0, -12, -30, -23], [0.09, -8, -8, -14], [0.19, 2, 20, -6], [0.3, 6, 30, 0], [0.52, -4, 14, 0]],
    tete: [[0, 5, 3, -10], [0.2, 2, 12, -3], [0.52, 0, 8, 0]],
    S: [[0, 0, 0.14, 0.775], [0.12, 0, 0.11, 0.775], [0.42, 0, 0.11, 0.3], [0.52, 0.09, 0.17, -0.02]],
    piedS: [[0, -20, -52, 12], [0.12, -8, 0, 0], [0.34, 0, 4, 0], [0.52, 2, 34, 0]],
    genouS: [[0, 0.3, 1, 0.1], [0.15, 0.2, 0.8, 0.6], [0.3, 0.05, 0.2, 1]],
    O: [[0, 0.06, 0.085, 0.2], [0.07, 0.02, 0.12, 0.12], [0.14, -0.05, 0.17, 0.02], [0.31, -0.07, 0.2, -0.24], [0.4, -0.1, 0.27, -0.12], [0.52, -0.1, 0.2, 0.3]],
    piedO: [[0, 90, 36, -72], [0.08, 40, 48, -30], [0.14, 12, 52, 0], [0.31, 2, 62, 0], [0.4, 0, 34, 0], [0.52, 0, 0, 0]],
    genouO: [[0, -0.9, -0.22, 0.5], [0.1, -0.6, 0, 0.8], [0.2, -0.15, 0, 1]],
    brasS: [[0, 70, 30, 48, 12], [0.12, 50, 40, 56, 20], [0.28, 32, -26, 74, 20], [0.52, 28, -14, 82, 22]],
    brasO: [[0, 46, -34, 26, 0], [0.12, 46, -30, 30, 0], [0.28, 32, 30, 74, 20], [0.52, 28, 14, 84, 22]],
  },
  // il l'a manquée : il ramène le pied S, passe par le genou O, et se redresse
  lent: {
    // (22/12 au soir) par le genou, pour de bon : le genou O se pose et ne bouge plus, le pied S ramené à plat devant, la main qui
    // pousse ; le bassin monte autour du genou puis passe par-dessus, le corps avance (avance, m/s) et finit debout entre ses pieds
    duree: 0.96, debout: 0.78, vitesse: [[0, 0.4], [0.12, 0]], avance: [[0.2, 0], [0.34, 0.5], [0.46, 1.15], [0.6, 0.75], [0.75, 0.4], [0.96, 0.12]],
    plante: { S: [0.21, 0.96], O: [0.43, 0.74], main: 0.2 }, phase: 0.24, genouSol: { jusque: 0.43, tibia: [[0, 67], [0.12, 60], [0.26, 32], [0.36, 12], [0.43, 7]] },
    bassin: [[0, 0.175, -0.06, 0], [0.12, 0.19, -0.06, 0], [0.26, 0.27, -0.07, 0], [0.43, 0.42, -0.06, 0.02], [0.58, 0.61, -0.03, 0.03], [0.76, 0.8, 0, 0.02], [0.96, 0.875, 0, 0]],
    hanches: [[0, -28, -40, -31], [0.14, -26, -30, -28], [0.3, -14, 0, -14], [0.46, -4, 20, -4], [0.6, 0, 26, 0], [0.76, 0, 18, 0], [0.96, 0, 8, 0]],
    thorax: [[0, -9, -20, -18], [0.12, -7, -4, -15], [0.3, 0, 30, -8], [0.46, 4, 46, -3], [0.6, 3, 42, 0], [0.76, 1, 26, 0], [0.96, 0, 11, 0]],
    tete: [[0, 3, 9, -6], [0.3, 4, 20, -5], [0.6, 0, 18, 0], [0.96, 0, 8, 0]],
    S: [[0, -0.06, 0.115, 0.755], [0.1, 0.02, 0.17, 0.7], [0.21, 0.11, 0.11, 0.6], [0.96, 0.11, 0.11, 0.6]],
    piedS: [[0, -18, -44, 10], [0.1, -6, -28, 4], [0.21, 8, 0, 0]],
    genouS: [[0, 0.3, 1, 0.1], [0.2, 0.25, 1, 0.5], [0.4, 0.15, 0.4, 1]],
    O: [[0, 0.06, 0.085, 0.2], [0.2, 0, 0.1, 0], [0.36, -0.2, 0.13, -0.05], [0.43, -0.2, 0.135, -0.1], [0.74, -0.18, 0.18, -0.38], [0.85, -0.13, 0.24, -0.16], [0.96, -0.1, 0.115, 0.02]],
    piedO: [[0, 92, 36, -72], [0.2, 48, 50, -40], [0.36, 10, 62, 0], [0.7, 2, 58, 0], [0.86, 0, 30, 0], [0.96, -6, 0, 0]],
    genouO: [[0, -0.9, -0.22, 0.5], [0.43, -0.2, -0.3, 1], [0.6, -0.12, 0, 1]],
    brasS: [[0, 42, 40, 66, 20], [0.3, 36, 46, 62, 24], [0.55, 26, 40, 76, 26], [0.96, 26, 2, 78, 22]],
    brasO: [[0, 46, -34, 26, 0], [0.34, 44, -26, 30, 0], [0.56, 30, 20, 76, 24], [0.96, 26, -2, 78, 22]],
  },
};
/** La cheville du pied qui mène à l'instant t (repère du corps : x vers S, y, z devant). */
function chevilleS(t, out) { out.x = courbe(GLISSE.S, t, 1); out.y = courbe(GLISSE.S, t, 2); out.z = courbe(GLISSE.S, t, 3); return out; }

/** Le tacle glissé : la jambe qui mène, la direction, et le corps part. */
function lancerGlisse(m, j) {
  const s = hypot(j.v.x, j.v.z), b = m.balle, a = C.freinGlissade, [vmin, vmax] = C.vGlissade;
  // (bola-app#32, lot A2) la portée de la glissade vient de la course : v0 = 1,2 + 0,95 v (3,2 m/s arrêté, 7,6 m/s au
  // sprint : de 0,7 à 3,9 m de glissade, plus les pieds devant) ; elle ne se règle pas sur la balle. Le timing compte : trop
  // tôt ou trop loin, la glissade s'arrête court.
  const v0 = clamp(1.2 + 0.95 * s, vmin, vmax);
  const p = b.possesseur != null ? m.joueurs[b.possesseur] : null, h1 = atan2(b.p.x - j.p.x, b.p.z - j.p.z);
  // la jambe qui mène : celle qui est en l'air ; à défaut, la plus loin du porteur, la jambe repliée entre lui et le tacleur
  let c = 1, mieux = Infinity;
  for (const k of [1, -1]) {
    const x = phasePied(j.phase, k > 0 ? 0 : 1), porte = s > 1.2 && x < 0.3 ? 0.8 * (1 - x / 0.3) : 0;
    const cote = p && p.e !== j.e ? (p.p.x - j.p.x) * cos(h1) - (p.p.z - j.p.z) * sin(h1) : 0; // (> 0 : à sa gauche)
    const e = porte + 0.4 * clamp((cote * k) / 0.4, -1, 1) + (k > 0 ? 0.05 : 0);
    if (e < mieux) { mieux = e; c = k; }
  }
  // (22/12) il ne tourne pas d'un coup : sa course (hc, s) rejoint la glissade en RAC.T s, et la visée en tient compte ; avant, de
  // 48° en une image à 7 m/s
  const hc = s > 0.6 ? atan2(j.v.x, j.v.z) : j.cap;
  // (24/12) à quel instant sa semelle atteint la balle : le premier où la glissade et sa jambe vont aussi loin qu'elle. Avant, il cherchait
  // cet instant de proche en proche, et de face, la balle venant aussi vite que lui, il sautait d'un instant à l'autre sans se fixer : il
  // visait un demi-mètre à côté, une fois sur quatre
  let hb = j.cap, ox = 0, oz = 0;
  for (let k = 0; k < 3; k++) {
    let T = GLISSE.balaie;
    for (; T < 0.8; T += PAS) {
      rencontre(b, j, T, eR); chevilleS(T, t1);
      const g = T < v0 / a ? v0 * T - (a * T * T) / 2 : (v0 * v0) / (2 * a);
      if (hypot(eR.x - j.p.x - ox * jusqua(T), eR.z - j.p.z - oz * jusqua(T)) <= hypot(t1.x - 0.03, g + t1.z + GLISSE.touche)) break;
      if (T > v0 / a) break; // (trop loin : la glissade s'arrête avant)
    }
    // (le corps vise à côté de la balle : c'est le pied, décalé de côté, qui doit passer dessus)
    const cx = eR.x - j.p.x - ox * jusqua(T), cz = eR.z - j.p.z - oz * jusqua(T), g = Math.max(0.2, v0 * T - (a * T * T) / 2 + t1.z + GLISSE.touche);
    hb = atan2(cx, cz) - atan2(c * (t1.x - 0.03), g);
    if (Math.abs(enrouler(hb - hc)) >= RAC.max && s >= 2) hb = hc + RAC.max * Math.sign(enrouler(hb - hc));
    hb = enrouler(hb);
    // (où le raccord l'emmène de travers)
    ox = oz = 0; const d = enrouler(hc - hb);
    for (let q = 0; q < 6; q++) { const w = 1 - (q + 0.5) / 6, h = hb + d * w * w, v = v0 + (s - v0) * w * w; ox += ((sin(h) * v - sin(hb) * v0) * RAC.T) / 6; oz += ((cos(h) * v - cos(hb) * v0) * RAC.T) / 6; }
  }
  const raccord = { T: RAC.T, h: hb, d: enrouler(hc - hb), dc: enrouler(j.cap - hb), dv: s - v0 };
  lancerGeste(j, 'slide', { type: 'tacle', fin: 9, impact: GLISSE.balaie, donnees: { F: GLISSE, c, vLim: v0, v0, raccord, glisse: { x: sin(hb), z: cos(hb) }, commande: 'tacle' } });
  j.mode = 'sol'; j.solT = 0; j.recup = 3;
}
/** Le raccord de la course à la glissade : sa durée (s), et de combien elle peut se détourner (rad). */
const RAC = { T: 0.16, max: 1.05 };
/** La part du raccord déjà faite à l'instant t. */
const jusqua = (t) => { const w = Math.max(0, 1 - t / RAC.T); return 1 - w * w * w; };

/** Le balayage d'un tacle glissé : la jambe tendue, du genou à la semelle, prend la balle et les jambes ; le genou replié aussi. */
function pasGlisse(m, j) {
  const g = j.g, D = g.donnees, b = m.balle;
  if (D.fini || g.t < GLISSE.balaie) return;
  const sv = hypot(j.v.x, j.v.z);
  // (il a la balle : il se relève dans l'élan, avant de s'arrêter)
  if (sv < (D.issue === 'prise' ? 2.1 : 0.9) && g.t > GLISSE.pose - 0.06) { D.fini = true; finTacle(m, j); return; }
  // (22/12) prise sans partenaire devant : son pied crochète la balle et l'emmène jusqu'au bout de la glissade (elle
  // repartait moins vite que lui, il lui passait dessus)
  if (D.emmene && b.dernier === j.i && b.possesseur == null && b.garde == null) { const v = sv + 0.2; b.v.x = sin(j.cap) * v; b.v.z = cos(j.cap) * v; rouler(b); }
  chevilleS(g.t, t1);
  versMonde(j.cap, D.c * t1.x, t1.z + GLISSE.touche, t2); const fx = j.p.x + t2.x, fz = j.p.z + t2.z;
  versMonde(j.cap, D.c * 0.1, 0.3, t2); const kx = j.p.x + t2.x, kz = j.p.z + t2.z, ex = fx - kx, ez = fz - kz, E = ex * ex + ez * ez || 1;
  if (!D.balle && b.garde == null && b.p.y < 0.45) {
    const u = clamp(((b.p.x - kx) * ex + (b.p.z - kz) * ez) / E, 0, 1);
    if (hypot(b.p.x - fx, b.p.z - fz) < 0.12 + R || hypot(b.p.x - kx - ex * u, b.p.z - kz - ez * u) < 0.075 + R) {
      D.balle = m.t; D.impactH = hancheDe(g);
      annoncer(j, m.t, D.c > 0 ? 0 : 1, 'interieur', b.p.x, b.p.y, b.p.z, sin(j.cap), cos(j.cap));
      issueBalle(m, j, g, sv);
    }
  }
  const rr = C.rayonJambes;
  for (const o of m.joueurs) {
    if (o.absent || o.e === j.e || o.mode === 'sol' || o.gardien || D['j' + o.i]) continue;
    const u = clamp(((o.p.x - kx) * ex + (o.p.z - kz) * ez) / E, 0, 1), dj = hypot(o.p.x - kx - ex * u, o.p.z - kz - ez * u);
    // (bola-app#32, lot A2) la glissade passe juste devant ses pieds, la balle déjà jouée ou loin : le porteur lancé
    // saute par-dessus (clip « saut », player3) au lieu d'être fauché
    if (dj < rr + C.rayonJambes + 0.35 && dj >= rr + C.rayonJambes - 0.02 && !D['s' + o.i] && sauter(m, o, j)) { D['s' + o.i] = m.t; continue; }
    if (dj < rr + C.rayonJambes && o.g?.type !== 'saut') {
      D['j' + o.i] = m.t;
      // (24/12) des jambes fauchées, c'est un choc : il y laisse de la vitesse, d'autant plus qu'elles venaient vers lui. Il glissait à
      // travers comme s'il n'avait rien touché, et finissait loin derrière celui qu'il venait de faucher
      const vers = Math.max(0, sv - o.v.x * sin(j.cap) - o.v.z * cos(j.cap)), reste = clamp(1 - (GLISSE.choc[0] * vers) / Math.max(sv, 0.1), GLISSE.choc[1], 1);
      j.v.x *= reste; j.v.z *= reste; D.v0 *= reste; D.vLim *= reste; D.raccord.dv *= reste;
      const balleAvant = D.balle && D.balle < m.t;
      // par derrière (le porteur file dans le sens de la glissade) : croc-en-jambe ; sinon balayé
      const memeSens = o.v.x * sin(j.cap) + o.v.z * cos(j.cap) > 1.5;
      // (la faute : les jambes avant la balle ; elle se note avant la chute, quand le porteur a encore la balle)
      if (!balleAvant) faute(m, j, o, memeSens ? 'derriere' : 'glisse');
      desequilibrer(m, o, balleAvant ? 0.6 : 1.2, { x: sin(j.cap), z: cos(j.cap) }, memeSens ? 'croc' : 'balaye');
      m.ev('tacleJambes', { j: j.i, o: o.i, balleAvant: !!balleAvant, h: hancheDe(g) });
    }
  }
}

function finTacle(m, j) {
  const D = j.g.donnees;
  if (D.balle) m.stats.vols++; else j.plante = 0.45;
  // (bola-app#32, lot A2) raté (ni balle ni jambes) : le tacleur reste au sol un court instant avant de se relever ; réussi : il
  // se relève vite (corps.js)
  D.rate = !D.balle && !Object.keys(D).some((k) => /^j\d+$/.test(k));
  m.ev('tacleFin', { j: j.i, rate: D.rate, balle: !!D.balle });
}

/**
 * (bola-app#32, lot A2) L'issue d'un tacle glissé qui touche la balle d'abord, sans hasard : selon où est la balle et
 * l'angle d'attaque.
 *   · contrée : la balle est encore au pied du porteur (à moins de 0,65 m de lui) et le tacle vient de face (plus de
 *     110° entre la glissade et la course du porteur) : les deux pieds la touchent, elle gicle de côté (du côté opposé à
 *     la jambe qui mène, 55° de la glissade), en l'air ; le porteur est déséquilibré ;
 *   · prise proprement (sinon : de côté, ou la balle loin de son pied) : déviée vers un coéquipier du tacleur s'il en a un
 *     devant lui (cône de 60°, 3 à 14 m), à la vitesse d'une passe ; sinon elle reste près du tacleur, qui la garde (1 à
 *     2,5 m/s le long de la glissade) et se relève vite.
 */
function issueBalle(m, j, g, sv) {
  const b = m.balle, D = g.donnees;
  const p = b.possesseur != null ? m.joueurs[b.possesseur] : null;
  const gx = sin(j.cap), gz = cos(j.cap);
  const dPied = p && p.e !== j.e ? hypot(b.p.x - p.p.x, b.p.z - p.p.z) : 9;
  const ps = p ? hypot(p.v.x, p.v.z) : 0;
  const angle = p && ps > 0.5 ? Math.acos(clamp((p.v.x * gx + p.v.z * gz) / ps, -1, 1)) : Math.PI / 2;
  b.dernier = j.i; b.dernierT = m.t; b.possesseur = null; b.recepteur = null; b.tir = null;
  if (p && p.e !== j.e && dPied < 0.65 && angle > 110 * DEG) {
    // contrée : du côté opposé à la jambe qui mène, 55° de la glissade
    const h = j.cap - D.c * 55 * DEG, sb = clamp(2.5 + 0.3 * sv + 0.2 * ps, 3, 5.5);
    b.v.x = sin(h) * sb; b.v.z = cos(h) * sb; b.v.y = 1.6;
    b.w.x = 0; b.w.y = 12; b.w.z = 0;
    desequilibrer(m, p, 0.35, { x: gx, z: gz });
    D.issue = 'contree';
    m.ev('tacleContre', { j: j.i, o: p.i, glisse: true, h: D.impactH });
    m.stats.contresTacle = (m.stats.contresTacle ?? 0) + 1;
    return;
  }
  // prise proprement : vers un coéquipier devant, sinon gardée près de lui
  let vers = null, vd = 99;
  for (const o of m.joueurs) {
    if (o.absent || o.e !== j.e || o === j || o.gardien || o.mode === 'sol') continue;
    const rx = o.p.x - b.p.x, rz = o.p.z - b.p.z, d = hypot(rx, rz);
    if (d < 3 || d > 14) continue;
    if ((rx * gx + rz * gz) / d < cos(30 * DEG)) continue;
    if (d < vd) { vd = d; vers = o; }
  }
  if (vers) {
    const v = Math.sqrt(5.5 * 5.5 + 2 * 1.35 * vd), rx = vers.p.x + vers.v.x * 0.4 - b.p.x, rz = vers.p.z + vers.v.z * 0.4 - b.p.z, L = hypot(rx, rz) || 1;
    b.v.x = (rx / L) * v; b.v.z = (rz / L) * v; b.v.y = 0.1;
    b.recepteur = vers.i;
  } else {
    const v = sv + 0.2;
    b.v.x = gx * v; b.v.z = gz * v; b.v.y = 0;
    D.emmene = true;
  }
  rouler(b);
  D.issue = 'prise';
  m.ev('tacleBalle', { j: j.i, h: D.impactH, propre: true, vers: vers?.i ?? null });
}

/** (lot A2) Le porteur lancé (plus de 3 m/s, debout, libre) saute par-dessus la glissade : vrai s'il saute. */
function sauter(m, o, j) {
  const s = hypot(o.v.x, o.v.z);
  if (s < 3 || o.mode !== 'loco' || !CLIPS.saut || o.gardien) return false;
  // (22/12) il ne saute que la glissade qu'il voit venir : pas celle qui arrive dans son dos
  const rx = j.p.x - o.p.x, rz = j.p.z - o.p.z;
  if ((rx * o.v.x + rz * o.v.z) / s < -0.35 * hypot(rx, rz)) return false;
  // (il saute dans sa course, au-dessus des jambes du tacleur)
  o.cap = atan2(o.v.x, o.v.z);
  lancerGeste(o, 'saut', { taux: 1.35, rm: true, echelle: clamp(s / (4 * 1.35), 0.6, 1.6), type: 'saut', fin: duree('saut') * 0.92 });
  m.ev('saut', { j: o.i, o: j.i });
  return true;
}

// ─────────────────────────────────────────── ce que le monde appelle ───────────────────────────────────────────
/** Demande un tacle (glissé ou debout). */
export function demanderTacle(m, j, glisse) {
  if (!libre(j) || j.gardien) return false;
  // (22/12) pris par une feinte, il est planté sur ses appuis : pas de tacle avant de les avoir repris
  if (j.plante > (m.humains[j.e] && m.controle[j.e] === j.i ? 0.3 : 0.08)) return false;
  // (24/12) un adversaire frappe et la balle est hors de portée de son pied : il se jette devant (contre.js)
  if (glisse) lancerGlisse(m, j); else if (!contrer(m, j)) lancerDebout(m, j);
  m.stats.tacles++;
  return true;
}
/** Pendant un tacle : le pied, et ses conséquences. */
export function pasTacle(m, j) {
  if (j.g?.type === 'tacle') pasGlisse(m, j);
  else if (j.g?.type === 'tacleDebout') pasDebout(m, j);
}
