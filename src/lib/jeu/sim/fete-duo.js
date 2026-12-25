// Les fêtes à deux (25/12). Un but se fête d'abord avec quelqu'un : celui qui a fait la passe, s'il est là. Nos fins d'avant se jouaient
// seul, les autres autour ; le pack de captures que Bola a repéré en compte soixante, dont beaucoup à deux ou à trois.
//
// Une fête à deux tient en deux gestes, celui du buteur et celui de son partenaire, lancés au même pas de jeu, et en deux trajets écrits
// ensemble : ils ne se cherchent pas, ils se trouvent. Avant ça, le partenaire court à sa place et l'attend, tourné vers lui ; le buteur court
// vers lui, règle son allure et ses pas, et ne part que quand l'autre est prêt. S'il n'y arrive pas, il ouvre les bras et la fête reste celle
// d'avant (fete.js).
//
//   · porte : il lui saute dans les bras, les jambes autour de sa taille ; l'autre l'attrape, recule d'un pas sous le choc, puis le tourne
//     vers nous, un poing au ciel ;
//   · surLeDos : il s'arrête face à nous, les bras ouverts ; l'autre arrive de derrière en courant et lui saute sur le dos ; il avance d'un pas
//     sous le choc, le prend par les cuisses et le promène. (C'est le partenaire qui s'élance : dos.)
//
// Ce que font les deux corps est dessiné dans rendu/fetes.js (les fiches) et rendu/fetes-duo.js (les prises : qui tient quoi).
//
// Pur : ni three, ni DOM ; les maths de maths.js. Ce module n'importe pas fete.js, qui l'importe.
import { CORPS, PAS } from './constantes.js';
import { cadence, clamp, enrouler, lancerGeste } from './corps.js';
import { courbe } from './figures.js';
import { phasePied } from './foulee.js';
import { aller, contourner } from './ia.js';
import { atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180;
const lisse = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

/**
 * Les fins à deux ; les mêmes champs que FINS (fete.js), et duo :
 *   fiche     ce que fait l'autre (rendu/fetes.js, FEUILLES)
 *   v         l'allure à laquelle il s'élance (m/s)
 *   contact   quand les deux corps se touchent (s) ; e0 : d'axe en axe à cet instant ; e : une fois serrés (m)
 *   recul     ce que l'autre recule sous le choc, en secondes de l'élan reçu
 *   tourne    [de, à] : quand ils se tournent vers nous (s) ; face : de combien le visage du buteur reste de côté (deg)
 *   dos       c'est l'autre qui s'élance, de derrière : le buteur est celui qui le reçoit (fiche), le dos tourné ; pose : ce que fait le
 *             buteur en l'attendant (rendu/gestuelle.js)
 */
export const DUOS = {
  porte: {
    cadre: 'duo', loin: 2.6, axe: [80, 96], d: 4.4, h: 1.3, court: ['cMontre', 'cOuverts'], tient: 3.3,
    duo: { fiche: 'porteur', v: 4.4, contact: 0.37, e0: 0.4, e: 0.27, recul: 0.07, tourne: [1, 2.25], face: 40 },
    dessin: { duree: 2.5, fini: 1.2, vitesse: [[0, 1], [0.08, 0.97], [0.16, 0.93], [0.6, 0.92]], tour: 0, pied: true },
  },
  surLeDos: {
    cadre: 'duo', loin: 1.5, axe: [8, 24], d: 4.2, h: 1.3, court: ['cOuverts', 'cAvion'], tient: 3.1, pose: 'ouverts',
    duo: { dos: true, fiche: 'dessous', v: 4.2, contact: 0.36, e0: 0.33, e: 0.2, recul: 0.075, tourne: [0.9, 2], face: 16 },
    dessin: { duree: 2.5, fini: 1.2, vitesse: [[0, 1], [0.08, 0.97], [0.16, 0.93], [0.6, 0.92]], tour: 0, pied: true },
  },
};
/** Les places des deux autres autour de lui (rad, m) : dans son dos et de l'autre côté, jamais devant l'objectif ; g : de quel côté est l'objectif. (Celui qu'on porte est sur son dos : un de chaque côté.) */
export const autourDuDuo = (n, g, dos = false) => (dos ? [[1.95 * g, 0.7], [-1.95 * g, 0.7]] : [[2.62 * g, 0.5], [-2.18 * g, 0.62]]).slice(0, n);

/** Le partenaire choisi par quiDuo, pour l'endroit essayé en dernier. */
export const CHOIX = { i: -1 };
/**
 * Avec qui fêter à cet endroit-là : celui qui y sera le premier, plutôt le passeur. Rend ce qu'il en coûte (fete.js, choisirLieu) : le retard
 * qu'il aurait sur le buteur ; 9 s'il n'y a personne.
 */
export function quiDuo(m, j, fx, fz, D) {
  const P = m.passeur?.[j.e], passeur = P && P.j !== j.i && m.t - P.t < 8 ? P.j : -1;
  let mieux = 9; CHOIX.i = -1; const dos = DUOS[m.fete?.nom]?.duo.dos;
  for (const o of m.joueurs) {
    if (o.e !== j.e || o === j || o.gardien || o.absent || (o.mode !== 'loco' && o.mode !== 'frein')) continue;
    if (dos) {
      // (il vient de derrière : le buteur court dans le sens où l'autre arrive ; et il ne l'attend pas plus d'une seconde, les bras ouverts)
      const ux = fx - j.p.x, uz = fz - j.p.z, qx = fx - o._ou[0].x, qz = fz - o._ou[0].z, d = hypot(qx, qz), tard = 0.35 + d / 5.6 - (0.95 + D / 5.4);
      const c = 0.7 * Math.max(0, tard) + 0.9 * (1 - (ux * qx + uz * qz) / (D * (d || 1))) + (d < 3.4 ? 0.5 : 0) - (o.i === passeur ? 0.25 : 0);
      if (c < mieux) { mieux = c; CHOIX.i = o.i; }
      continue;
    }
    // (il réagit, accélère, s'arrête et se tourne : 1,1 s de plus que sa course ; s'il arrive de face, il n'a pas à se tourner)
    const qx = fx - o._ou[0].x, qz = fz - o._ou[0].z, d = hypot(qx, qz), face = d > 0.8 ? -(qx * (fx - j.p.x) + qz * (fz - j.p.z)) / (d * D) : 1;
    const tard = 0.95 - 0.25 * face + d / 5.8 - (0.25 + Math.max(0, D - 1.9) / 5), c = 0.9 * Math.max(0, tard) + (tard > 0.7 ? 1.5 : 0) - (o.i === passeur ? 0.35 : 0);
    if (c < mieux) { mieux = c; CHOIX.i = o.i; }
  }
  return mieux;
}

const surPieds = (o) => o.mode === 'loco' || o.mode === 'frein';
/** Le temps qu'il lui faut pour être à sa place, arrêté et tourné vers l'autre (s) : dO, ce qu'il lui reste à courir ; sO, son allure ; vu, de combien il lui tourne le dos (rad). */
const tardDe = (dO, sO, vu) => Math.max(0, dO - 0.25) / 3.2 + (dO > 0.5 ? 0.12 : 0) + (dO > 0.9 ? Math.max(0, 2.6 - sO) / 9 : 0) + 0.12 * vu;
/** Ce que le buteur parcourt avant de toucher l'autre, en secondes de son allure. */
const elanDe = (N) => (N.duo.part ??= (() => { let a = 0; const n = Math.round(N.duo.contact / PAS); for (let i = 0; i < n; i++) a += courbe(N.dessin.vitesse, (i + 0.5) * PAS) * PAS; return a; })());

/** Il règle ses pas : l'un de ses pieds se pose là d'où il saute, à reste m d'ici ; v : l'allure qu'il y aura. */
function regler(j, s, reste, v) {
  if (!(s > 1.5 && reste > 0.05)) return;
  const vm = 0.5 * (s + v), tours = (reste * cadence(vm, false)) / vm, q = phasePied(j.phase, 0) + tours, e = q - 0.5 * Math.round(2 * q);
  if (tours > 0.05) j.rythme = clamp(-e / tours, -0.24, 0.24) || 1e-4;
}

/**
 * Le buteur court vers celui qui l'attend (F.duo), règle son allure et ses pas, et s'élance. Rend 'part' au pas où il s'élance, 'rate' s'il
 * n'y arrivera pas, null sinon.
 */
export function versLui(m, F, j) {
  const N = DUOS[F.nom], T = N.duo, it = j.int, U = F.duo, o = m.joueurs[U.i], s = hypot(j.v.x, j.v.z), h = s > 0.5 ? atan2(j.v.x, j.v.z) : j.cap;
  const g = phasePied(j.phase, 0), r = phasePied(j.phase, 1), poseG = F.tE > 0 && g < F.ph[0] - 0.5, poseD = F.tE > 0 && r < F.ph[1] - 0.5;
  F.ph[0] = g; F.ph[1] = r;
  if (!(surPieds(o) || o.mode === 'pivot') || F.tE > 4.4) return 'rate';
  // (l'autre arrivé, c'est vers lui qu'il court ; avant, vers sa place)
  const dO = hypot(o.p.x - U.x, o.p.z - U.z), la = dO < 1, x = la ? o.p.x + 0.12 * o.v.x : U.x, z = la ? o.p.z + 0.12 * o.v.z : U.z, dx = x - j.p.x, dz = z - j.p.z, d = hypot(dx, dz) || 1;
  const sO = hypot(o.v.x, o.v.z), vu = Math.abs(enrouler(atan2(-dx, -dz) - o.cap));
  U.pret = dO < 0.75 && sO < 1.5 && vu < 0.6 && o.mode !== 'pivot';
  const loin = elanDe(N) * s + T.e0;
  if (!F.ux || d > loin + 0.5) { F.ux = dx / d; F.uz = dz / d; }
  const reste = dx * F.ux + dz * F.uz - loin, tO = U.pret ? 0 : tardDe(dO, sO, vu);
  it.dx = F.ux; it.dz = F.uz; it.allure = 1; it.sprint = 0; it.colle = o.i;
  // (à toutes jambes, puis à l'allure de son saut ; l'autre pas encore prêt, il l'attend en route)
  const v = Math.min(T.v + 0.45 * Math.max(0, reste), 5.9);
  it.v = U.pret ? v : clamp(reste / Math.max(0.1, tO), 2.2, v);
  if (reste > 2) contourner(m, j, it);
  if (j.mode !== 'loco') return null;
  regler(j, s, reste, Math.min(it.v, T.v + 0.4));
  // (du pas le plus près de cet endroit-là : il part d'un peu plus loin, ou d'un peu plus près, et son saut dure ce qu'il faut)
  if ((poseG || poseD) && U.pret && s > 2.5 && reste < 0.25 * s / cadence(s, false) && reste > -0.65 && Math.abs(enrouler(atan2(dx, dz) - h)) < 0.35) { elancer(m, F, j, o, h, s, poseD ? -1 : 1, clamp(T.contact + reste / s, T.contact - 0.06, T.contact + 0.08)); return 'part'; }
  return reste < -0.7 ? 'rate' : null;
}

const voie = (n) => ({ x: new Float64Array(n + 1), z: new Float64Array(n + 1), cap: new Float64Array(n + 1) });
/** Un trajet du monde (un point par pas) dans le repère d'un geste (corps.js, pasGeste) : compté de son départ, vu de h0, en miroir si c < 0. */
function versPlan(n, V, h0, c, s0) {
  const P = { n, out: 0, s0, ...voie(n) }, sn = sin(h0), cs = cos(h0);
  for (let i = 0; i <= n; i++) { const dx = V.x[i] - V.x[0], dz = V.z[i] - V.z[0]; P.x[i] = c * (dx * cs - dz * sn); P.z[i] = dx * sn + dz * cs; P.cap[i] = c * V.cap[i]; }
  return P;
}

/** Celui qui saute, j, s'élance de son pied c (1 : le gauche), lancé à s m/s vers h, et touche l'autre, o, tc secondes plus tard ; o le reçoit : leurs deux trajets, leurs deux gestes. */
function elancer(m, F, j, o, h, s, c, tc) {
  const N = DUOS[F.nom], T = N.duo, D = N.dessin, n = Math.round(D.duree / PAS), J = voie(n), P = voie(n), plus = tc - T.contact;
  // (là où l'autre sera au contact : il finit de s'arrêter)
  const px = o.p.x + 0.12 * o.v.x, pz = o.p.z + 0.12 * o.v.z, h1 = atan2(px - j.p.x, pz - j.p.z), ux = sin(h1), uz = cos(h1), fx = sin(h), fz = cos(h), S = (elanDe(N) + plus * courbe(D.vitesse, tc)) * s;
  const kx = px - ux * T.e0 - j.p.x - fx * S, kz = pz - uz * T.e0 - j.p.z - fz * S, recul = T.recul * s;
  // (ils se tournent autour d'un point entre eux deux, plus près de celui qui porte : face à nous, à T.face près)
  const cx = px + ux * (recul - 0.1), cz = pz + uz * (recul - 0.1), cam = atan2(F.cx - cx, F.cz - cz), a = enrouler(cam - h1), g = a >= 0 ? 1 : -1, tour = clamp(Math.abs(a) - T.face * DEG, -0.2, 1.4) * g;
  const vers = enrouler(h1 + (T.dos ? 0 : Math.PI) - o.cap), droit = enrouler(h1 - h);
  let I = 0;
  for (let i = 0; i <= n; i++) {
    const t = i * PAS, w = lisse((t - 0.02) / (tc - 0.02)), q = tour * lisse((t - plus - T.tourne[0]) / (T.tourne[1] - T.tourne[0])), dir = h1 + q, dx = sin(dir), dz = cos(dir);
    const u = clamp((t - tc) / 0.46, 0, 1), b = recul * (1 - (1 - u) * (1 - u)), z = clamp((t - tc) / 0.1, 0, 1), e = T.e + (T.e0 - T.e) * (1 - z) * (1 - z), f = Math.min(1, t / 0.24), el = 0.24 * (f - 0.5 * f * f);
    if (t < tc) { J.x[i] = j.p.x + fx * s * I + w * kx; J.z[i] = j.p.z + fz * s * I + w * kz; P.x[i] = o.p.x + o.v.x * el; P.z[i] = o.p.z + o.v.z * el; I += courbe(D.vitesse, t + 0.5 * PAS) * PAS; }
    else { const X = px + ux * (b - 0.1), Z = pz + uz * (b - 0.1); P.x[i] = X + dx * 0.1; P.z[i] = Z + dz * 0.1; J.x[i] = X - dx * (e - 0.1); J.z[i] = Z - dz * (e - 0.1); }
    J.cap[i] = droit * w + q; P.cap[i] = vers * lisse(t / (0.9 * tc)) + q;
  }
  const geste = (A, fiche, V, h0, c1, avec) => lancerGeste(A, 'fete', { type: 'fete', fin: 1e9, donnees: { fete: fiche, avec, cote: g, saut: [T.contact, tc], plan: versPlan(n, V, h0, c1, s), c: c1, h0, dcap: enrouler(A.cap - h0), v0: s, cam: enrouler(cam - h0), variante: F.v, tF: F.t, F: { phase: [[0, 0.1], [1, 0.1]] } } });
  geste(j, F.nom, J, h, c, o.i); geste(o, T.fiche, P, o.cap, g, j.i);
  j.tient = o.i; o.tient = j.i; j.humeur = o.humeur = null;
  F.ax = F.fx; F.az = F.fz; F.fx = cx; F.fz = cz; F.cam = F.face = cam; F.hf = h1 + tour; F.cote = g;
}

/**
 * Celui qui va lui sauter sur le dos (dos) : il le suit, passe derrière lui, et prend son élan pour arriver un instant après qu'il s'est
 * arrêté, face à nous. Rend 'part' au pas où il s'élance, 'rate' s'il n'y arrivera pas, null sinon.
 */
export function pasSaute(m, F, o, C, humeur) {
  const it = o.int, B = m.joueurs[F.j], N = DUOS[F.nom], T = N.duo, g = C.geste < 0.5 ? 1 : -1, ph = (C.ph ??= [9, 9]);
  const p0 = phasePied(o.phase, 0), p1 = phasePied(o.phase, 1), poseG = p0 < ph[0] - 0.5, poseD = p1 < ph[1] - 0.5; ph[0] = p0; ph[1] = p1;
  it.regard = B.p;
  if (o.g?.type === 'fete') { C.la = true; return null; }
  if (!surPieds(o)) return F.etape > 1 && F.tE > 0.8 ? 'rate' : null;
  if (F.t < C.depart) { humeur(m, o, 'acclame', g); return null; }
  humeur(m, o, 'cJoie', g);
  const ux = sin(F.cam), uz = cos(F.cam), vB = hypot(B.v.x, B.v.z), ici = F.etape > 1, x = ici ? B.p.x + 0.12 * B.v.x : F.fx, z = ici ? B.p.z + 0.12 * B.v.z : F.fz;
  const pret = ici && vB < 0.9 && surPieds(B) && Math.abs(enrouler(F.cam - B.cap)) < 0.45, dans = pret ? 0 : ici ? 0.2 + vB / 9 : 0.55 + hypot(F.fx - B.p.x, F.fz - B.p.z) / 5.7;
  const dx = x - o.p.x, dz = z - o.p.z, d = hypot(dx, dz) || 1, s = hypot(o.v.x, o.v.z), h = s > 0.5 ? atan2(o.v.x, o.v.z) : o.cap, loin = elanDe(N) * s + T.e0, reste = d - loin;
  if (ici && F.etape === 3 && F.tE > 1.7) return 'rate';
  // (de côté, il s'arrondit pour passer derrière lui, sans ralentir ; devant lui, il en fait le tour)
  const long = dx * ux + dz * uz, lat = -(dx * uz - dz * ux), k = lat >= 0 ? 1 : -1;
  if (long / d < 0.76 || (d < 1.9 && s < 2.8)) {
    const avant = long < 0.9, l = avant ? 1.6 * k : 0.12 * lat, r = avant ? 1 : clamp(0.9 * Math.abs(lat) + 0.6, 2, 3.4), tx = x - ux * r + uz * l - o.p.x, tz = z - uz * r - ux * l - o.p.z, e = hypot(tx, tz) || 1;
    it.dx = tx / e; it.dz = tz / e; it.allure = 1; it.sprint = 0; it.v = clamp((e + r - loin) / Math.max(0.1, dans + 0.12), 3.2, 6.4); it.colle = d < 2.4 ? B.i : -1; if (d > 1.6) contourner(m, o, it);
    return null;
  }
  it.colle = B.i; it.dx = dx / d; it.dz = dz / d; it.allure = 1; it.sprint = 0;
  const v = Math.min(T.v + 0.45 * Math.max(0, reste), 6.4); it.v = pret ? v : clamp(reste / Math.max(0.1, dans + 0.12), 2.2, v);
  if (reste > 1.6) contourner(m, o, it);
  if (o.mode !== 'loco') return null;
  regler(o, s, reste, Math.min(it.v, T.v + 0.4));
  if ((poseG || poseD) && pret && s > 2.6 && reste < 0.25 * s / cadence(s, false) && reste > -0.6 && Math.abs(enrouler(atan2(dx, dz) - h)) < 0.35) { elancer(m, F, o, B, h, s, poseD ? -1 : 1, clamp(T.contact + reste / s, T.contact - 0.06, T.contact + 0.08)); C.la = true; return 'part'; }
  return reste < -0.65 ? 'rate' : null;
}

/** Celui qui l'attend : il court à sa place, se tourne vers lui, lui ouvre les bras, puis se campe quand il arrive. humeur : fete.js. */
export function pasAttend(m, F, o, C, humeur) {
  const it = o.int, B = m.joueurs[F.j], U = F.duo, N = DUOS[F.nom], T = N.duo, g = C.geste < 0.5 ? 1 : -1;
  it.regard = B.p;
  if (o.g?.type === 'fete') C.la = true;
  if (o.g?.type === 'fete' || !surPieds(o)) return;
  if (F.t < C.depart) { humeur(m, o, 'acclame', g); return; }
  const d = hypot(U.x - o.p.x, U.z - o.p.z), dB = hypot(B.p.x - o.p.x, B.p.z - o.p.z), s = hypot(B.v.x, B.v.z), reste = dB - elanDe(N) * T.v - T.e0;
  it.colle = B.i;
  // (arrivé à un demi-mètre près, il y reste : revenir sur ses pas lui faisait tourner le dos à celui qui saute)
  if (d > 0.5 || (hypot(o.v.x, o.v.z) > 1.4 && d > 0.25)) { aller(o, it, U.x, U.z, clamp(d / Math.max(0.3, reste / 5.2 - 0.4), 3.4, CORPS.vSprint), 8); if (d > 1.6) contourner(m, o, it); }
  humeur(m, o, d > 1.6 ? 'cJoie' : reste < 0.42 * s + 0.1 && d < 0.6 ? 'tendLesBras' : 'appelle', g);
}
