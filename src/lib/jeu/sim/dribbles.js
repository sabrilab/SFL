// Les dribbles (22/12, Sabri : « comme dans FC Mobile, lorsqu'on clique sur dribble […] des dribbles choisis aléatoirement […]
// plusieurs types de dribbles, qui soient cohérents aussi avec le ballon »). Les gestes eux-mêmes sont écrits dans
// sim/figures.js : le trajet du corps, les pieds et le ballon sur une même horloge. Ici : quand un geste commence, ce qu'il fait
// au ballon et aux défenseurs, et lequel choisir.
//
//   · Il attend le bon moment (pasDribble). Un dribble demandé ne part pas n'importe comment : il faut que le ballon soit à portée
//     du pied qui va le toucher, et que ce pied puisse y aller. Le joueur va au ballon, presque toujours il y est déjà (moins
//     d'un dixième de seconde), au plus ATTENTE s ; son corps se ramasse en attendant, on voit que c'est parti.
//   · Le corps suit la fiche (corps.js, pasGeste), et rattrape ce qui manque pour que le ballon soit au pied à chaque touche.
//   · Le ballon n'est jamais posé quelque part : à chaque touche, le pied lui donne la vitesse qui l'amène là où le pied suivant
//     sera (pasFigure) ; la semelle le tient un instant, il ralentit et repart sous elle ; entre deux, il roule tout seul.
//   · (23/12) Le sombrero et l'arc-en-ciel lèvent le ballon (lever) : le pied le prend par-dessous, ou le roule le long de l'autre jambe
//     (T.guide) ; il passe au-dessus de la tête du défenseur et retombe derrière lui, dans la course du joueur, qui le reprend en l'air.
//   · Un geste demandé par son genre (demanderGeste : le stick droit) en a plusieurs dessins : un crochet est de l'intérieur, de
//     l'extérieur ou du talon, un demi-tour un râteau ou un Cruyff ; il joue celui qui tombe le mieux, et pas deux fois le même.
//   · Il regarde le défenseur (place) : chaque geste est joué d'avance contre lui, avec sa course et sa feinte ; la sortie s'ouvre
//     et l'allure baisse juste ce qu'il faut pour que le ballon passe à côté de lui. Collé, on ne tente pas un double passement.
//   · Le hasard (choisirDribble) ne tire que parmi ce qui a du sens : l'allure, le défenseur, la place, le stick, le ballon ; et
//     jamais deux fois de suite le même.
import { PAS, G, DEDANS, LB, LX, BALLON } from './constantes.js';
import { atan2, cos, hypot, sin, exp } from './maths.js';
import { clamp, enrouler, lancerGeste, finirGeste, libre } from './corps.js';
import { annoncer, phasePied } from './foulee.js';
import { aideAuxLignes, porteur, rouler, vitesseTouche, balleApres, hauteurApres, annulerTouche, chasser, sortirDedans } from './gestes.js';
import { copierBalle, creerBalle, pasBalle, viser as lancerVers } from './ballon.js';
import { FIGURES, courbe, allureFigure, planifier, corriger, auPlan, vuDuCorps, duDepart, versDepart, sortieDe, parDessous } from './figures.js';
import { demanderGrandPont, demanderPont, devantLui, grandPontPossible, ouvreBientot } from './pont.js';
import { credule, juger, leurrer, lire, partFaux, REACTIONS, semer } from './elimine.js';

const ATTENTE = 0.42;   // s : au plus, entre la commande et le départ du geste
const PORTEE = 0.92;    // m : au-delà, au contact, le pied n'atteint plus le ballon : le geste s'arrête
const DEG = Math.PI / 180;
const VMAX = 7.2;       // m/s : la vitesse qu'un pied donne au ballon dans un dribble

const eA = { x: 0, z: 0 }, eB = { x: 0, z: 0 }, eG = { x: 0, y: 0, z: 0 }, eC = { x: 0, z: 0, cap: 0 }, eV = { x: 0, y: 0, z: 0 };

// Où sera le ballon s'il roule tout seul : la vraie physique (ballon.js), calculée une fois par pas de jeu, aussi loin qu'on le
// demande (un double passement ne le retouche qu'au bout de 0,7 s : l'approximation des touches courtes se trompait de 35 cm).
const TR = { m: null, pas: -1, px: 0, pz: 0, vx: 0, vz: 0, n: 0, x: new Float64Array(121), z: new Float64Array(121) }, trB = creerBalle();
function ballonDans(m, h, out) {
  const b = m.balle, k = Math.min(120, Math.max(0, Math.round(h / PAS)));
  if (TR.m !== m || TR.pas !== m.pas || TR.px !== b.p.x || TR.pz !== b.p.z || TR.vx !== b.v.x || TR.vz !== b.v.z) {
    TR.m = m; TR.pas = m.pas; TR.px = b.p.x; TR.pz = b.p.z; TR.vx = b.v.x; TR.vz = b.v.z;
    copierBalle(b, trB); trB.garde = null; TR.n = 0; TR.x[0] = b.p.x; TR.z[0] = b.p.z;
  }
  while (TR.n < k) { pasBalle(trB, null); TR.n++; TR.x[TR.n] = trB.p.x; TR.z[TR.n] = trB.p.z; }
  out.x = TR.x[k]; out.z = TR.z[k];
  return out;
}

/** L'axe de départ : sa course ; presque arrêté, il se tourne pour que le ballon soit où la fiche le veut. */
function axe(j, b, F, c) {
  const s = hypot(j.v.x, j.v.z), course = s > 0.3 ? atan2(j.v.x, j.v.z) : j.cap;
  if (s > 1.4) return course;
  const T = F.touches[0], vers = atan2(b.p.x - j.p.x, b.p.z - j.p.z) - atan2(c * T.ici[0], T.ici[1]);
  return course + clamp(enrouler(vers - course), -1.1, 1.1) * (s < 0.4 ? 1 : (1.4 - s) / 1);
}

/**
 * Ce que coûterait de commencer la fiche F maintenant, sortie du côté c (1 : sa gauche), vers l'angle « vers » (monde ; null :
 * pas de stick) : ce qu'il manque pour que le ballon soit au pied à la première touche, ce que le corps rattrape, et la foulée.
 * R reçoit de quoi le lancer.
 */
function essayer(m, j, F, c, vers, R, allure = 1, ouvre = 0) {
  R.j = j.i; const b = m.balle, T = F.touches[0], h0 = axe(j, b, F, c), sn = sin(h0), cs = cos(h0);
  R.F = F; R.c = c; R.vers = vers; R.x0 = j.p.x; R.z0 = j.p.z; R.h0 = h0; R.allure = allure; R.ouvre = ouvre;
  R.vz = Math.max(0, j.v.x * sn + j.v.z * cs); R.vx = c * (j.v.x * cs - j.v.z * sn); R.s0 = allure * R.vz;
  const av = vers == null ? null : c * enrouler(vers - h0);
  R.out = Math.min(Math.max(F.sortie[1] * DEG, sortieDe(F, av)), sortieDe(F, av == null || Math.abs(av) < 0.2 ? null : av) + ouvre);
  const P = planifier(F, R, T.t);
  ballonDans(m, T.t, eA); versDepart(R, eA.x, eA.z, eA);
  vuDuCorps(P, T.t, T.ici[0], T.ici[1], eB);
  const ex = eA.x - eB.x, ez = eA.z - eB.z, lx = Math.min(0.24, 0.65 * T.t);
  R.ex = clamp(ex, -lx, lx); R.ez = clamp(ez, -Math.min(0.5, 0.8 * T.t), Math.min(F.elan ?? 0.8, 0.06 + 1.1 * T.t));
  const reste = hypot(ex - R.ex, ez - R.ez), s = hypot(j.v.x, j.v.z);
  const e = phasePied(j.phase, c > 0 ? 0 : 1) - F.entree.phase, hors = Math.max(0, Math.abs(e - Math.floor(e + 0.5)) - F.entree.jeu);
  R.reste = reste; R.avance = ez;
  return reste / 0.12 + 0.22 * hypot(R.ex, R.ez) / T.t + (s > 1.2 ? hors / 0.16 : 0.2 * hors / 0.16) + (b.p.y > BALLON.R + 0.12 ? 6 : 0);
}

// Les courbes d'une fiche, échantillonnées une fois tous les H s : jouer un geste d'avance ne coûte alors presque rien.
const H = 1 / 30, GRILLES = new Map();
function grille(F) {
  let G = GRILLES.get(F);
  if (!G) {
    const n = Math.ceil((F.duree + 0.25) / H), col = (K, c) => Float64Array.from({ length: n }, (_, i) => courbe(K, (i + 0.5) * H, c));
    const S = F.sort;
    G = { n, k: col(F.vitesse, 1), v: col(F.vitesse, 2), k2: S && col(S, 1), v2: S && col(S, 2), l: col(F.cote, 1), a: col(F.tourne, 1), x: new Float64Array(n + 1), z: new Float64Array(n + 1), cap: new Float64Array(n + 1) };
    GRILLES.set(F, G);
  }
  return G;
}
/**
 * La place : le geste R joué d'avance contre le défenseur o ; renvoie à combien de lui (m) passent, au plus près, le ballon et le
 * corps. Le corps suit sa fiche, le ballon va d'une touche à l'autre ; o garde sa course et la corrige vers le ballon ; si la feinte
 * le prend (elimine.js), il part du mauvais côté, et ne revient qu'ensuite.
 */
const VIRE = 7, FREINE = 13;
/** Ce que vaut la feinte d'un geste (1 : un passement) : un double passement ou une roulette en valent un peu plus. */
const forceDe = (F) => (F.trompe ? 1 + 0.35 * (F.trompe.plante - 0.45) : 1);
function place(m, R, o, dos = false) {
  const F = R.F, G = grille(F), b = m.balle, s = allureFigure(R.s0), sn = sin(R.h0), cs = cos(R.h0), T = F.touches, Tr = F.trompe;
  let x = 0, z = 0; const ex = R.ex, ez = R.ez, t0 = T[0].t, so = sin(R.out), co = cos(R.out);
  for (let i = 0; i < G.n; i++) {
    const a = R.out * G.a[i], sa = sin(a), ca = cos(a), vf = s * G.k[i] + G.v[i], r = Math.min(1, (i * H) / t0);
    G.x[i] = x + ex * r; G.z[i] = z + ez * r; G.cap[i] = a;
    if (G.k2) { const v2 = s * G.k2[i] + G.v2[i]; x += (so * v2 + ca * G.l[i]) * H; z += (vf + co * v2 - sa * G.l[i]) * H; }
    else { x += (sa * vf + ca * G.l[i]) * H; z += (ca * vf - sa * G.l[i]) * H; }
  }
  // un point vu du corps à l'instant t (le corps, entre deux échantillons)
  const vu = (t, px, pz) => {
    const f = Math.min(G.n - 1.001, t / H), i = Math.floor(f), u = f - i, a = G.cap[i] + (G.cap[i + 1] - G.cap[i]) * u, sa = sin(a), ca = cos(a);
    eB.x = G.x[i] + (G.x[i + 1] - G.x[i]) * u + ca * px + sa * pz; eB.z = G.z[i] + (G.z[i + 1] - G.z[i]) * u - sa * px + ca * pz;
  };
  versDepart(R, o.p.x, o.p.z, eA);
  let ox = eA.x, oz = eA.z, vx = R.c * (o.v.x * cs - o.v.z * sn), vz = o.v.x * sn + o.v.z * cs, plante = o.plante, pire = 9, pris = -1;
  const vmax = Math.max(3, hypot(vx, vz));
  versDepart(R, b.p.x, b.p.z, eA);
  let ax = eA.x, az = eA.z, ta = 0, k = 0, tb = t0, V = T[0].ici; vu(tb, V[0], V[1]);
  let bx = eB.x, bz = eB.z;
  const fin = T[T.length - 1].va, queue = fin ?? [t0, ...T[T.length - 1].ici];
  for (let i = 0; i < G.n - 1; i++) {
    const t = i * H;
    while (t > tb && k < 99) {
      ta = tb; ax = bx; az = bz; k++;
      if (k < T.length) { tb = T[k].t; vu(tb, T[k].ici[0], T[k].ici[1]); } else { tb = Math.max(t + H, k === T.length && fin ? fin[0] : 0); vu(tb, queue[1], queue[2]); }
      bx = eB.x; bz = eB.z;
    }
    const u = tb > ta ? (t - ta) / (tb - ta) : 1, px = ax + (bx - ax) * u, pz = az + (bz - az) * u, dx = px - ox, dz = pz - oz, d = hypot(dx, dz);
    // (le corps entre eux deux : il ne voit plus le ballon)
    const cx = G.x[i] - ox, cz = G.z[i] - oz, dc = hypot(cx, cz), cache = d > dc && dx * cx + dz * cz > 0.85 * d * dc ? 0.35 : 0;
    const Tk = k ? T[Math.min(k, T.length) - 1] : null;
    const corps = dos ? 9 : dc + 0.15; // (30/12 : collé dans son dos, le toucher n'est pas la perdre ; seul compte le ballon)
    pire = Tk?.leve ? Math.min(pire, corps) : Math.min(pire, d + cache + (Tk?.monte ? 0.25 : 0), corps); // (levé, il lui passe au-dessus ; ou au-dessus du pied)
    if (Tr && Math.abs(t - Tr.t) < H / 2 && (-cz > 0.2 * dc - (F.nom === 'roulette' ? 9 : 0) || dc < (Tr.dos ?? 0))) {
      // (23/12 : la feinte, telle qu'il la lira à cet endroit et à cette allure ; éliminé, il part de l'autre côté et ne revient qu'ensuite)
      const bx1 = i ? (G.x[i + 1] - G.x[i]) / H : 0, bz1 = i ? (G.z[i + 1] - G.z[i]) / H : s, va = (vx * cx + vz * cz) / (dc || 1), w = juger(lire(m, m.joueurs[R.j], o, F.nom, forceDe(F), d, va - (bx1 * cx + bz1 * cz) / (dc || 1), va, -vx));
      if (w === 'elimine') pris = t; else if (w) plante = Math.max(plante, 0.3);
    }
    const v = hypot(vx, vz);
    if (pris >= 0 && t - pris < REACTIONS.contrepied.revient) { vx = -partFaux(t - pris); vz *= 0.9; }
    else if (plante > 0) { plante -= H; const f = v > 0.6 ? Math.max(0.6, v - FREINE * H) / v : 1; vx *= f; vz *= f; }
    else { vx += (dx / (d || 1)) * VIRE * H; vz += (dz / (d || 1)) * VIRE * H; const w = hypot(vx, vz); if (w > vmax) { vx *= vmax / w; vz *= vmax / w; } }
    ox += vx * H; oz += vz * H;
  }
  return pire;
}
/** Ce que ça risque : rien si le ballon passe à LARGE m du défenseur ou plus. */
const LARGE = 0.85, ALLURES = [1, 0.75, 0.5], OUVRE = [0, 0.3, 0.6, 0.9], RX = {};
const risque1 = (m, R, o, dos) => (o ? 2.4 * Math.max(0, LARGE - place(m, R, o, dos)) / 0.4 : 0);
/** (30/12) Ce geste sort-il du côté de celui-là ? */
const versLui = (R, o) => { const h = R.h0 + R.c * R.out, x = o.p.x - R.x0, z = o.p.z - R.z0; return x * sin(h) + z * cos(h) > 0.2 * hypot(x, z); };
/** Ce que risque un geste contre celui qu'il a devant lui, et (30/12) contre celui qu'il a dans le dos ou à côté si ça sort de son côté : le demi-tour lui mettait la balle dans les pieds. */
const risquer = (m, R, o, q) => Math.max(risque1(m, R, o), q && versLui(R, q) ? risque1(m, R, q, true) : 0);
/** Un côté : la fiche telle quelle si elle passe ; sinon la sortie un peu plus ouverte et l'allure un peu plus basse qui passent le mieux. */
function unCote(m, j, F, c, vers, o, R, q = null) {
  let prix = essayer(m, j, F, c, vers, R), risque = risquer(m, R, o, q);
  if (risque > 0.1) for (const k of ALLURES) for (const a of OUVRE) {
    if ((k === 1 && !a) || (k < 1 && R.vz < 1.5)) continue;
    const p = essayer(m, j, F, c, vers, RX, k, a), r = risquer(m, RX, o, q) + 0.5 * (1 - k) + 0.3 * a;
    if (p + r < prix + risque - 0.05) { prix = p; risque = r; Object.assign(R, RX); }
  }
  R.prix = prix; R.risque = risque;
  return prix + risque;
}

const R1 = {}, R2 = {};
/** Le défenseur qu'il a devant lui (à moins de 6 m, dans 70° de l'axe) : sa distance, et son écart de côté (> 0 : à sa gauche). */
function devant(m, j) {
  const s = hypot(j.v.x, j.v.z), h = s > 0.8 ? atan2(j.v.x, j.v.z) : j.cap, sn = sin(h), cs = cos(h);
  let d = Infinity, lat = 0, qui = null;
  for (const o of m.joueurs) {
    if (o.e === j.e || o.absent || o.mode === 'sol') continue;
    const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, q = hypot(rx, rz);
    if (q < 6 && q < d && rx * sn + rz * cs > 0.34 * q) { d = q; lat = rx * cs - rz * sn; qui = o; }
  }
  return { d, lat, h, cs, o: qui };
}
/**
 * (29/12, Bola : « dans une petite surface, pour s'en tirer ») Ce qui le serre : combien d'adversaires à moins de 3 m (n) ; celui qui le
 * poursuit (q : le plus proche de ceux-là qui n'est pas devant lui ; lq : son écart de côté, > 0 à sa gauche ; vq : sa vitesse le long
 * de sa course) ; et la ligne (ligne : de combien, 2 m devant lui, il serait sorti du jeu, m).
 */
function serre(m, j, D) {
  const sn = sin(D.h), cs = D.cs;
  let n = 0, q = null, dq = 3, lq = 0, vq = 0;
  for (const o of m.joueurs) {
    if (o.e === j.e || o.gardien || o.absent || o.mode === 'sol') continue;
    const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, d = hypot(rx, rz);
    if (d >= 3) continue;
    n++;
    if (o !== D.o && d < dq && rx * sn + rz * cs <= 0.34 * d) { q = o; dq = d; lq = rx * cs - rz * sn; vq = o.v.x * sn + o.v.z * cs; }
  }
  const ligne = Math.max(0, Math.abs(j.p.x + 2 * sn) - DEDANS, Math.abs(j.p.z + 2 * cs) - (LB - 0.6));
  return { n, q, lq, vq, ligne };
}
/** Les deux côtés d'une fiche quand le stick n'en demande aucun : loin du défenseur, loin de la ligne, loin de celui qui le poursuit (29/12), et du bon pied. */
/** (30/12) L'adversaire le plus près qu'il n'a pas devant lui (dans son dos, à côté), à moins de « loin » m, ou null. */
function auDos(m, j, D, loin = FIGURES.pivot.trompe.dos) {
  let o = null; const sn = sin(D.h);
  for (const q of m.joueurs) {
    if (q === D.o || q.e === j.e || q.gardien || q.absent || q.mode === 'sol') continue;
    const rx = q.p.x - j.p.x, rz = q.p.z - j.p.z, d = hypot(rx, rz);
    if (d < loin && rx * sn + rz * D.cs <= 0.34 * d) { loin = d; o = q; }
  }
  return o;
}
function deuxCotes(m, j, F, R) {
  const D = devant(m, j), Z = serre(m, j, D), bord = (c) => { const x = j.p.x + c * D.cs * 1.6; return Math.max(0, Math.abs(x) - DEDANS + 0.1) * 1.5; };
  const biais = (c) => bord(c) + (D.d < 5 ? 0.7 * clamp((c * D.lat) / 0.8, -1, 1) : 0) + (Z.q ? 0.6 * clamp((c * Z.lq) / 0.8, -1, 1) : 0);
  const q = auDos(m, j, D), a = unCote(m, j, F, 1, null, D.o, R1, q) + biais(1), z = unCote(m, j, F, -1, null, D.o, R2, q) + biais(-1);
  Object.assign(R, a <= z ? R1 : R2);
  return Math.min(a, z);
}
const cote = (j, vers) => {
  if (vers == null) return 0;
  const s = hypot(j.v.x, j.v.z), a = enrouler(vers - (s > 0.8 ? atan2(j.v.x, j.v.z) : j.cap));
  return Math.abs(a) < 0.2 || Math.abs(a) > Math.PI - 0.15 ? 0 : a > 0 ? 1 : -1; // (droit devant, droit derrière : ni l'un ni l'autre)
};
const R0 = {};
const LANCE = { virgule: 'derriere', derriere: 'roulette', retrait: 'roule', hocus: 'elasticoInv', vaEtVient: 'roule', pivot: 'roulette', rouleCrochet: 'crochet', tourniquet: 'roulette', croqueta2: 'croqueta', pianote: 'roule', rabona: 'crochet' };
// (23/12) ce que le stick droit demande par son genre, et les dessins qui y répondent
const GENRES = { crochet: ['crochet', 'crochetExt', 'crochetTalon'], crochetCourt: ['crochetExt', 'crochet'], tirerArriere: ['rateau', 'cruyff', 'pivot'], sombrero: ['sombrero', 'arcEnCiel'] };
/**
 * L'arc-en-ciel : il ne court pas, et quand le ballon quitte son talon, 0,66 s plus tard et un bon mètre plus loin, il reste de la place
 * jusqu'à celui qu'il lobe (23/12 : parti trop près, ils finissaient poitrine contre poitrine ; de près, c'est le sombrero).
 */
function arcPossible(j, s, D) {
  if (s >= FIGURES.arcEnCiel.vmax) return false;
  if (!D.o) return true;
  const o = D.o, vient = -(o.v.x * (o.p.x - j.p.x) + o.v.z * (o.p.z - j.p.z)) / D.d, reste = D.d - 0.97 - 0.22 * s - 0.66 * clamp(vient, -1, 6);
  return reste > 0.95 && reste < 3;
}

/**
 * Demande une figure (son nom, ou 'dribble' : au hasard), vers (dx, dz) (0, 0 : pas de direction). Elle part tout de suite si
 * tout y est, sinon elle se prépare (pasDribble). juste : celle-là et pas une autre, il freine s'il le faut (23/12 : un dribble demandé par
 * son nom, entrees/prises.js). Faux si le ballon n'est pas à lui.
 */
export function demanderFigure(m, j, nom, dx = 0, dz = 0, juste = false) {
  const b = m.balle, s = hypot(j.v.x, j.v.z);
  if (!libre(j) || porteur(m) !== j || b.p.y > 0.6 || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 2.2) return false;
  const vers = hypot(dx, dz) > 0.2 ? atan2(dx, dz) : null;
  annulerTouche(m, j); j.tp = null;
  if (nom === 'dribble') nom = choisirDribble(m, j, vers);
  // (23/12) trop loin de lui pour ses jambes : à côté ; personne : devant ; (31/12) ni la place ni le moment (sim/pont.js) : un autre geste
  if (nom === 'pont' || nom === 'grandPont') { if ((nom === 'pont' && demanderPont(m, j)) || demanderGrandPont(m, j, nom === 'pont')) return true; nom = 'autre'; }
  if (nom === 'autre') { nom = choisirDribble(m, j, vers, true); juste = false; }
  if (!juste) while (s > (FIGURES[nom].vmax ?? 99) && LANCE[nom]) nom = LANCE[nom]; // (trop lancé pour s'arrêter : le même genre de geste, en courant)
  j.prepa = { nom, t0: m.t, vers, c: cote(j, vers) };
  pasDribble(m, j);
  return true;
}
/** (23/12) Un geste demandé par son genre (GENRES), vers (dx, dz) : celui de ses dessins qui part le plus vite et passe le mieux, pas deux fois le même. */
export function demanderGeste(m, j, genre, dx = 0, dz = 0) {
  const s = hypot(j.v.x, j.v.z), vers = hypot(dx, dz) > 0.2 ? atan2(dx, dz) : null, c = cote(j, vers), D = devant(m, j), noms = GENRES[genre];
  let nom = noms[0], prix = Infinity;
  for (const n of noms) {
    const F = FIGURES[n], deja = j.derniers?.indexOf(n) ?? -1;
    if (s < (F.vmin ?? 0) || (n === 'arcEnCiel' && !arcPossible(j, s, D))) continue;
    const p = (c ? unCote(m, j, F, c, vers, D.o, R0, auDos(m, j, D)) : deuxCotes(m, j, F, R0)) + Math.max(0, s - (F.vmax ?? 99)) + (deja < 0 ? 0 : deja === 0 ? 1.2 : 0.4);
    if (p < prix) { prix = p; nom = n; }
  }
  return demanderFigure(m, j, nom, dx, dz);
}

/** À chaque pas : le dribble demandé part dès qu'il peut ; pendant le geste, le stick choisit encore la sortie. */
export function pasDribble(m, j) {
  const Q = j.prepa, humain = m.humains[j.e] && m.controle[j.e] === j.i, V = j.veut, stick = humain && V?.t === m.t && V.a > 0.3;
  if (j.g?.type === 'figure') {
    const D = j.g.donnees;
    // (il change d'avis avant de tourner : la sortie le suit)
    if (stick && j.g.t < D.F.tourne[0][0] - 1e-6) {
      const a = D.c * enrouler(atan2(V.dx, V.dz) - D.h0), out = sortieDe(D.F, Math.abs(a) < 0.2 ? null : a);
      if (Math.abs(out - D.out) > 0.05) { D.out = out; tracer(D); }
    }
    return;
  }
  if (!Q) return;
  if (!libre(j) || porteur(m) !== j || j.demande) { j.prepa = null; return; }
  if (stick) { Q.vers = atan2(V.dx, V.dz); if (m.t - Q.t0 < 0.05) Q.c = cote(j, Q.vers) || Q.c; }
  const F = FIGURES[Q.nom];
  // (23/12) trop lancé pour ce geste-là : il freine d'abord, sa balle avec lui ; un dixième de seconde suffit presque toujours
  Q.freine = hypot(j.v.x, j.v.z) > (F.vmax ?? 99) && m.t - (Q.t ??= Q.t0) < 0.5;
  if (Q.freine) { j.int.dx = j.int.dz = 0; j.int.allure = j.int.sprint = 0; Q.t0 = m.t; return; }
  const u = (m.t - Q.t0) / ATTENTE;
  if (Q.c) { const D = devant(m, j); unCote(m, j, F, Q.c, Q.vers, D.o, R0, auDos(m, j, D)); } else deuxCotes(m, j, F, R0);
  // (on est exigeant au début, de moins en moins ensuite ; le ballon arrive déjà sous lui : attendre serait pire ; à la fin, il part
  // si le pied peut atteindre le ballon)
  const part = R0.prix < 1 + 5 * u * u + (R0.avance < -0.05 ? 4 : 0) || (u >= 1 && R0.reste < 0.5);
  // (31/12) jusqu'à son premier appui sur elle, la balle roule toute seule : si elle doit sortir d'ici là, il la ramène d'abord, d'une touche
  Q.mene = m.t - Q.t0 < LIGNES.ramene && aideAuxLignes(m, j) && sortira(m, F.touches[0].t + (part ? 0 : LIGNES.attend));
  if (Q.mene) return;
  if (part) { j.prepa = null; lancer(m, j, R0); return; }
  // (un ballon poussé loin devant, en plein sprint : il va d'abord le rejoindre, une seconde au plus)
  const b = m.balle, s = hypot(j.v.x, j.v.z), d = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  if (u >= 1.15 && (d < 0.95 || m.t - Q.t0 > 1)) { j.prepa = null; return; }
  // il va au ballon, la foulée se règle sur l'entrée du geste
  if (d > 0.5) chasser(m, j, sin(R0.h0), cos(R0.h0), s, d, false);
  // (24/12) elle roule au moins aussi vite que lui, qui ralentit : il l'accompagne ; il la laissait filer, et son pied passait derrière elle
  else if (d > 0.3 && hypot(b.v.x, b.v.z) > 1.5 && (b.v.x - j.v.x) * (b.p.x - j.p.x) + (b.v.z - j.v.z) * (b.p.z - j.p.z) > -0.15 * d) { chasser(m, j, sin(R0.h0), cos(R0.h0), s, d, false); j.ch.v = Math.min(hypot(b.v.x, b.v.z), F.vmax ?? 99); }
  else j.conduit = 1;
  let e = F.entree.phase - phasePied(j.phase, R0.c > 0 ? 0 : 1); e -= Math.floor(e);
  j.rythme = e > 0.5 ? -0.3 : 0.5;
}

/** Le trajet du corps, refait depuis le départ : la sortie du moment, et tout ce qu'il a rattrapé. */
function tracer(D) {
  D.plan = planifier(D.F, D);
  for (const k of D.rattrape) corriger(D.plan, k[0], k[1], k[2], k[3]);
}

/**
 * (31/12, Bola le 15/12 : « trop de sorties de terrain ») Un geste suit la course qu'il avait en partant, et près d'une ligne elle l'emmenait dehors, sa
 * balle avec lui (roulé-passement : 31 fois sur 100). Dès la première touche, son trajet rentre peu à peu : le rattrapage qui lui sert déjà à
 * rejoindre sa balle, et les touches suivantes, dites depuis son corps, rentrent avec lui. bord, fond : à combien des lignes il finit ; but : devant
 * lui, rien ; vite : de tant de mètres par seconde de geste au plus ; lance : lancé vers la ligne, de cette part de sa vitesse vers elle ; suite :
 * là où il sera tant après la fin ; ramene : le temps de la ramener avant de partir ; attend : ce qu'il attend encore, à peu près, quand il ne part
 * pas tout de suite.
 */
const LIGNES = { bord: 0.15, fond: 0.9, but: 2.2, vite: 1.15, lance: 0.6, suite: 0.2, ramene: 0.6, attend: 0.1 };
function rentrer(m, j, D) {
  if (!aideAuxLignes(m, j)) return;
  const d = D.F.duree, t0 = D.F.touches[0].t; auPlan(D.plan, d + LIGNES.suite, eC); duDepart(D, eC.x, eC.z, eB);
  let ex = Math.max(0, Math.abs(eB.x) - DEDANS + LIGNES.bord) * -Math.sign(eB.x), ez = Math.abs(eB.x) < LIGNES.but ? 0 : Math.max(0, Math.abs(eB.z) - LB + LIGNES.fond) * -Math.sign(eB.z);
  const L = hypot(ex, ez), sn = sin(D.h0), cs = cos(D.h0); if (L < 0.05 || d - t0 < 0.15) return;
  const k = Math.min(1, (Math.max(LIGNES.vite, (-LIGNES.lance * (j.v.x * ex + j.v.z * ez)) / L) * (d - t0)) / L); ex *= k; ez *= k;
  D.rattrape.push([t0, d, D.c * (cs * ex - sn * ez), sn * ex + cs * ez]); tracer(D);
}
/** La balle, si personne n'y touche d'ici h s, sort-elle ? */
function sortira(m, h) {
  ballonDans(m, h, eA);
  return Math.abs(eA.x) > LX - 0.15 || (Math.abs(eA.z) > LB - 0.15 && Math.abs(eA.x) > LIGNES.but);
}

const ANCIENS = { passement: 'passement', passement2: 'passement', roulette: 'roulette', feinteCorps: 'feinte', crochet: 'crochet', crochetExt: 'crochet', crochetTalon: 'crochet', rateau: 'tirerArriere', cruyff: 'tirerArriere' };
function lancer(m, j, R) {
  const F = R.F, D = {
    F, nom: F.nom, c: R.c, x0: R.x0, z0: R.z0, h0: R.h0, s0: R.s0, vx: R.vx, vz: R.vz, out: R.out, rattrape: [[0, F.touches[0].t, R.ex, R.ez]], plan: null,
    dcap: enrouler(j.cap - R.h0), k: 0, dit: -1, tenu: null, trompe: false, perdu: null,
  };
  tracer(D); rentrer(m, j, D);
  annulerTouche(m, j); j.tp = null; j.chasse = 0;
  j.conduit = 0;
  lancerGeste(j, 'figure', { type: 'figure', fin: F.duree, donnees: D }); j.partiT = m.t;
  if (F.intouchable) j.intouchable = Math.max(j.intouchable, F.intouchable);
  (j.derniers ??= []).unshift(F.nom); j.derniers.length = Math.min(3, j.derniers.length);
  const ancien = ANCIENS[F.nom];
  if (ancien) m.ev(ancien, { j: j.i, cote: R.c, double: F.nom === 'passement2' });
  m.ev('dribble', { j: j.i, nom: F.nom, cote: R.c });
}

// (23/12) net : à tant du défenseur (m, + : derrière lui), il passe au moins à telle hauteur : sa poitrine et sa tête sont dessous ; rase : ce qui
// peut manquer, en tout ; vu : jusqu'où il en cherche un ; derriere : à combien de lui il retombe (essayés dans cet ordre) ; plus : en combien de
// temps de plus ou de moins ; cote : de combien il est décalé du côté où le joueur le contourne ; sourd : le défenseur le regarde passer, puis se
// retourne ; reprend : à partir d'où il peut le reprendre (part du vol)
const LEVE = { net: [[-0.32, 1.62], [-0.2, 1.86], [-0.08, 1.93], [0.32, 1.94]], vu: 4.4, derriere: [2.6, 2.3, 2.9, 1.9, 1.5, 1.2, 0.95], plus: [0.12, 0, 0.22, -0.1, 0.36], cote: 0.6, sourd: 0.85, reprend: 0.62, rase: 0.06 }, eL = { x: 0, y: 0, z: 0, vol: 1, o: null, passe: true };
/**
 * Un ballon levé depuis (x, y, z) (T.leve : { vol, haut } il est à « haut » m de l'herbe au bout de « vol » s) : il passe au-dessus du
 * défenseur qu'il a devant lui, hors de portée de sa tête, et retombe derrière (à « loin » m de lui si possible, 1,2 sinon), du côté où il
 * le contourne ; personne devant : dans sa course, « plus » m/s plus vite que lui (0,4 sinon), à « mini » m au moins (1,9 sinon). Toujours
 * dans le terrain, et là où il peut être à temps. out : l'endroit, le temps de vol, le défenseur.
 */
function ouLever(m, j, D, T, x, y, z, out) {
  const s = hypot(j.v.x, j.v.z), sn = sin(D.h0), cs = cos(D.h0), a = D.h0 + D.c * D.out, { vol, haut } = T.leve;
  let o = null, dist = 0, ux = sin(a), uz = cos(a);
  for (const q of m.joueurs) {
    if (q.e === j.e || q.absent || q.mode === 'sol') continue;
    const rx = q.p.x + 0.12 * q.v.x - x, rz = q.p.z + 0.12 * q.v.z - z, d = hypot(rx, rz); // (pris, il s'arrête presque tout de suite)
    if (d > 0.3 && d < LEVE.vu && rx * sn + rz * cs > 0.72 * d && (!o || d < dist)) { o = q; dist = d; ux = rx / d; uz = rz / d; }
  }
  const court = 3.2 + 0.85 * s * vol, bx = DEDANS, bz = LB - 0.8, k0 = o ? LEVE.cote * D.c : 0; let bon = Infinity;
  for (const p of LEVE.plus) for (const w of o ? LEVE.derriere : [0]) {
    const h = vol + p, L = o ? dist + w : Math.max(T.leve.mini ?? 1.9, s + (T.leve.plus ?? 0.4)) * h, vh = L / h, vy = (haut - y) / h + (G * h) / 2;
    const px = x + ux * L + uz * k0, pz = z + uz * L - ux * k0;
    let cout = 1.2 * Math.abs(p) + (o ? 0.5 * Math.abs(w - (T.leve.loin ?? 1.2)) : 0) + 2 * Math.max(0, L - court) + 3 * (Math.max(0, Math.abs(px) - bx) + Math.max(0, Math.abs(pz) - bz));
    let bas = 0; if (o) for (const [e, H0] of LEVE.net) { const q = Math.max(0, (dist + e) / vh); bas += Math.max(0, H0 - (y + vy * q - 0.5 * G * q * q)); }
    cout += 6 * bas + (bas < LEVE.rase ? 0 : 1.5);
    for (const q of m.joueurs) if (q.e !== j.e && !q.absent && q !== o && q.mode !== 'sol') cout += 1.5 * Math.max(0, 1.7 - hypot(q.p.x + 0.4 * q.v.x - px, q.p.z + 0.4 * q.v.z - pz)); // (pas dans les pieds d'un autre)
    if (cout < bon) { bon = cout; out.x = clamp(px, -bx, bx); out.z = clamp(pz, -bz, bz); out.y = haut; out.vol = h; out.o = o; out.passe = bas < LEVE.rase; }
  }
  return out;
}
/** Le pied le lâche : il s'envole. Le défenseur est planté, et trop tard pour le reprendre de la tête ; le joueur court le chercher. */
function lever(m, j, D, T) {
  const b = m.balle, sn = sin(D.h0), cs = cos(D.h0);
  ouLever(m, j, D, T, b.p.x, b.p.y, b.p.z, eL);
  b.w.x = b.w.y = b.w.z = 0; lancerVers(b, eL.x, eL.y, eL.z, eL.vol);
  b.possesseur = null; b.recepteur = j.i; D.envol = m.t; j.horsAimant = m.t + 0.3; j.leveT = m.t + LEVE.reprend * eL.vol;
  // (il court dessous, en contournant celui qu'il vient de lober : pont.js, sousElle)
  const q = eL.o, rx = (q ? q.p.x : eL.x) - b.p.x, rz = (q ? q.p.z : eL.z) - b.p.z, L = hypot(rx, rz) || 1;
  j.pont = { o: q ? q.i : null, c: D.c, ux: rx / L, uz: rz / L, t: m.t, non: 0, leve: true };
  // (23/12 : celui qu'il lobe, s'il est pris, lève la tête, recule et se retourne ; les autres regardent passer le ballon un instant)
  for (const o of m.joueurs) {
    if (o.e === j.e || o.gardien || o.absent || (o.mode !== 'loco' && o.mode !== 'frein')) continue;
    const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, d = hypot(rx, rz);
    if (o !== q && !(d < 3.2 && rx * sn + rz * cs > 0.2 * d)) continue;
    if (o === q && !eL.passe) continue; // (trop près : elle lui arrive dans la tête, il n'a plus qu'à la prendre)
    o.recup = Math.max(o.recup, LEVE.sourd * credule(m, j, o));
    if (o === q) leurrer(m, j, [o], D.nom, forceDe(D.F), D.c, D.h0); else o.plante = Math.max(o.plante, 0.3);
  }
  m.ev('sombrero', { j: j.i, nom: D.nom });
}

/**
 * Où est le ballon h s après le début d'une touche qui le roule le long de l'autre jambe, plantée devant lui (T.guide) : monde ; out.y sa
 * hauteur. ox, oz : de combien un défenseur a retenu son corps depuis ; le ballon reste contre sa jambe, il ne part pas sans lui.
 */
export function guider(D, T, h, out) {
  const G0 = D.guide, u = Math.min(h, T.guide[T.guide.length - 1][0]), a = D.h0 + D.c * D.out * courbe(D.F.tourne, T.t), x = D.c * courbe(T.guide, u, 1), z = courbe(T.guide, u, 3);
  out.x = G0.x + G0.ox + cos(a) * x + sin(a) * z; out.z = G0.z + G0.oz - sin(a) * x + cos(a) * z; out.y = courbe(T.guide, u, 2);
  return out;
}

/** Où la touche T envoie le ballon (vitesse, m/s) s'il part de (x, z) à (vx, vz) : là où la fiche veut le trouver ensuite. */
function viser(m, j, D, t, T, x, z, vx, vz, out) {
  const tient = T.pince ? 0 : T.tient ?? 0, te = T.pince ? t : T.t + tient;
  if (T.leve) { ouLever(m, j, D, T, x, T.y ?? BALLON.R, z, eL); out.x = (eL.x - x) / eL.vol; out.z = (eL.z - z) / eL.vol; out.y = (eL.y - (T.y ?? BALLON.R)) / eL.vol + (G * eL.vol) / 2; return out; }
  if (T.guide && !(T.pince && D.tenu && t > T.t + (T.tient ?? 0))) { out.x = sin(D.h0); out.z = cos(D.h0); return out; }
  if (T.v) {
    auPlan(D.plan, te, eC);
    const a = D.h0 + D.c * eC.cap, f = T.v[0] * allureFigure(D.s0) + T.v[2], l = D.c * T.v[1];
    out.x = sin(a) * f + cos(a) * l; out.z = cos(a) * f - sin(a) * l;
    return out;
  }
  // (le corps n'est pas tout à fait sur son trajet si un autre l'a retenu : le ballon va à lui, pas à la fiche)
  auPlan(D.plan, t, eC); duDepart(D, eC.x, eC.z, eB);
  const ax = j.p.x - eB.x, az = j.p.z - eB.z;
  vuDuCorps(D.plan, T.va[0], T.va[1], T.va[2], eB); duDepart(D, eB.x, eB.z, eB);
  const px = eB.x + ax - x, pz = eB.z + az - z, h = Math.max(0.08, T.va[0] - te);
  out.x = vx; out.z = vz;
  // (30/12 : tant que le pied le tient, il passe de sa vitesse à celle-là, tient / 2 de chemin pour chacune. L'approcher par essais
  // successifs s'emballait quand la semelle le tient plus longtemps qu'il ne roule ensuite : il partait à 5 m/s au lieu de 3)
  const rx = px - (tient * vx) / 2, rz = pz - (tient * vz) / 2, L = hypot(rx, rz), v = Math.min(VMAX, (vitesseTouche(L, h, 1) * h) / (h + tient / 2));
  if (L > 0.02) { out.x = (rx / L) * v; out.z = (rz / L) * v; } else { out.x = 0; out.z = 0; }
  if (T === D.F.touches[D.F.touches.length - 1]) sortirDedans(m, j, out, 0.35 + Math.min(0.65, Math.max(0, 0.22 * (hypot(out.x, out.z) - 4)))); // (31/12, Bola le 15/12 : « trop de sorties de terrain »)
  return out;
}

/**
 * Ce que le geste fait à celui qui est en face (23/12) : au bon moment, il part du mauvais côté et il est éliminé ; à moitié, il fait un
 * faux pas ; trop tôt, trop tard ou deux fois de suite, il ne s'y laisse pas prendre (elimine.js). Un second défenseur derrière lui ne
 * fait qu'un faux pas.
 */
function tromper(m, j, D) {
  const sn = sin(D.h0), cs = cos(D.h0), suit = [];
  // (29/12) un geste qui coupe sa course (de 52° à 115°) ou qui s'arrête presque : ceux qui le poursuivent passent tout droit (elimine.js,
  // semer). Pas celui vers qui il coupe. Pas pour un demi-tour : le poursuivant lancé, qui freine à la force d'un homme (sim/corps.js),
  // s'y emporte déjà plus loin que la fiche « depasse » ne l'emmène (mesuré : à 3,7 m du porteur 1,6 s après, contre 2,7 m avec la fiche).
  const tour = Math.abs(D.out), coupe = tour > 0.9 && tour <= 2, arret = tour <= 0.9 && D.F.vitesse.some((p) => p[1] <= 0.3 && p[2] <= 0.8);
  leurrer(m, j, m.joueurs.filter((o) => {
    if (o.e === j.e || o.gardien || o.absent || (o.mode !== 'loco' && o.mode !== 'frein')) return false;
    const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, d = hypot(rx, rz), av = rx * sn + rz * cs;
    if (d < 4.6 && (av > 0.2 * d || (D.nom === 'roulette' && d < 1.6) || d < (D.F.trompe.dos ?? 0))) return true;
    if ((arret || coupe) && !(coupe && D.c * (rx * cs - rz * sn) > 0.25)) suit.push(o);
    return false;
  }), D.nom, forceDe(D.F), D.c, D.h0);
  if (suit.length) semer(m, j, suit, D.nom, D.c, D.h0);
}

/**
 * Le ballon pendant une figure, une fois le corps avancé d'un pas : la touche qui vient est annoncée (le rendu y mène le pied) ;
 * au contact, le pied lui donne sa vitesse, tout de suite ou le temps qu'il le tient ; entre deux touches, rien.
 */
export function pasFigure(m, j) {
  const g = j.g, D = g.donnees, F = D.F, b = m.balle, t = g.t;
  if (!D.trompe && F.trompe && t >= F.trompe.t) { D.trompe = true; tromper(m, j, D); }
  const T = F.touches[D.k];
  if (!T) return;
  const pied = (T.pied === 'S') === (D.c > 0) ? 0 : 1, h = T.t - t;
  if (!D.tenu && h > PAS / 2) {
    // elle vient
    balleApres(b, h, eA);
    const x = eA.x, z = eA.z, avant = D.k ? F.touches[D.k - 1] : null;
    if (h < 0.3 && (!avant || t > avant.t + (avant.tient ?? 0) + 0.02)) {
      const dv = hypot(b.v.x, b.v.z), ralenti = dv > 0.1 ? Math.max(0, 1 - (BALLON.muRoule * G * h) / dv) : 0;
      viser(m, j, D, t, T, x, z, b.v.x * ralenti, b.v.z * ralenti, eV);
      // (levé, ou roulé le long de la jambe : le pied vient de derrière et de dessous, quelle que soit l'allure du ballon)
      const dessous = parDessous(T); let ix = dessous ? eV.x : eV.x - b.v.x * ralenti, iz = dessous ? eV.z : eV.z - b.v.z * ralenti; const L = hypot(ix, iz) || 1; ix /= L; iz /= L;
      const y = b.p.y > 0.2 ? hauteurApres(b, h) : b.p.y;
      if (D.dit !== D.k) { D.dit = D.k; annoncer(j, m.t + h, pied, T.surface, x, y, z, ix, iz, eV.x, eV.z); j.ct.tient = T.tient ?? 0; }
      else { const c = j.ct; c.t = m.t + h; c.x = x; c.y = y; c.z = z; c.dx = ix; c.dz = iz; c.vx = eV.x; c.vz = eV.z; }
      j.toucheT = m.t + h;
    }
    return;
  }
  if (!D.tenu) {
    // le contact
    const d = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
    if (d > PORTEE || b.p.y > (T.y ?? 0.11) + 0.34) { finirGeste(j); return; }
    viser(m, j, D, t, T, b.p.x, b.p.z, b.v.x, b.v.z, eV);
    D.tenu = { x0: b.v.x, z0: b.v.z, x1: eV.x, z1: eV.z, t0: t };
    let ix = eV.x - b.v.x, iz = eV.z - b.v.z, dv = hypot(ix, iz) || 1; ix /= dv; iz /= dv;
    if (T.leve || T.monte) { D.tenu.y0 = b.v.y; D.tenu.y1 = T.monte ?? eV.y; const L = hypot(eV.x, eV.z) || 1; ix = eV.x / L; iz = eV.z / L; dv = hypot(dv, D.tenu.y1 - b.v.y); }
    if (T.guide) {
      auPlan(D.plan, t, eC); duDepart(D, eC.x, eC.z, eB); D.guide = { x: b.p.x, z: b.p.z, x0: j.p.x - eB.x, z0: j.p.z - eB.z, ox: 0, oz: 0 }; ix = eV.x; iz = eV.z; dv = 1.5;
    }
    if (D.dit !== D.k) { D.dit = D.k; annoncer(j, m.t, pied, T.surface, b.p.x, b.p.y, b.p.z, ix, iz, eV.x, eV.z); j.ct.tient = T.tient ?? 0; }
    else { const c = j.ct; c.t = m.t; c.dx = ix; c.dz = iz; c.vx = eV.x; c.vz = eV.z; }
    m.ev('pousse', { j: j.i, v: T.surface === 'semelle' ? 0.4 * dv : dv, pied, raison: 'figure', surface: T.surface });
  }
  const K = D.tenu; let u = T.tient ? clamp((t - K.t0 + PAS) / T.tient, 0, 1) : 1; const k = u * u * (3 - 2 * u);
  if (T.guide) {
    // (23/12) il remonte entre le pied et l'autre jambe : à chaque pas, la vitesse qui le mène au point suivant du chemin
    const h = t + PAS - T.t; auPlan(D.plan, t, eC); duDepart(D, eC.x, eC.z, eB); D.guide.ox = j.p.x - eB.x - D.guide.x0; D.guide.oz = j.p.z - eB.z - D.guide.z0;
    guider(D, T, h, eG); u = h / T.guide[T.guide.length - 1][0];
    b.v.x = clamp((eG.x - b.p.x) / PAS, -9, 9); b.v.y = clamp((eG.y - b.p.y) / PAS, -9, 9); b.v.z = clamp((eG.z - b.p.z) / PAS, -9, 9); b.w.y = b.w.z = b.w.x = 0; b.sol = false;
  } else {
    b.v.x = K.x0 + (K.x1 - K.x0) * k; b.v.z = K.z0 + (K.z1 - K.z0) * k;
    if (T.leve || T.monte) { b.v.y = K.y0 + (K.y1 - K.y0) * k; b.w.x *= 0.7; b.w.y *= 0.7; b.w.z *= 0.7; b.sol = false; }
    else { b.v.y = Math.min(0, b.v.y); rouler(b); if (T.surface === 'semelle') b.w.y = 0; }
  }
  if (t < T.t + (T.tient ?? 0) + PAS) { j.ct.x = b.p.x; j.ct.y = b.p.y; j.ct.z = b.p.z; }
  j.toucheT = m.t;
  b.dernier = j.i; b.dernierT = m.t; b.possesseur = j.i; b.recepteur = null; b.tir = null;
  if (u < 1 - 1e-6) return;
  if (T.pince) { viser(m, j, D, t, T, b.p.x, b.p.z, 0, 0, eV); b.v.x = eV.x; b.v.z = eV.z; b.v.y = 0; rouler(b); }
  D.tenu = null; D.k++;
  if (T.leve) { lever(m, j, D, T); return; }
  // la touche suivante : le corps rattrape ce qui lui manque pour y être
  const N = F.touches[D.k];
  if (N && N.t - t > 0.07) {
    ballonDans(m, N.t - t, eA);
    auPlan(D.plan, t, eC); duDepart(D, eC.x, eC.z, eB);
    versDepart(D, eA.x - (j.p.x - eB.x), eA.z - (j.p.z - eB.z), eA);
    vuDuCorps(D.plan, N.t, N.ici[0], N.ici[1], eB);
    const l = Math.min(0.3, 0.9 * (N.t - t)), ex = clamp(eA.x - eB.x, -l, l), ez = clamp(eA.z - eB.z, -l, l);
    D.rattrape.push([t, N.t, ex, ez]); tracer(D);
  }
}

/** La figure vient de finir : la conduite reprend, le ballon file déjà dans la bonne direction. */
export function finFigure(m, j, g) {
  const D = g.donnees, T = D.F.touches[D.F.touches.length - 1], fini = D.k >= D.F.touches.length;
  if (j.mode !== 'loco' || !fini || D.envol != null) return;
  j.cdT = m.t; j.cdU = enrouler(D.h0 + D.c * D.out); j.cdPrevu = null;
  j.cdSuite = m.t + (T.va ? Math.max(0.05, T.va[0] - g.t) : 0.1);
}

/** Il a perdu le ballon en plein geste : le corps finit son mouvement, 0,2 s au plus. (Il l'a levé, il est en l'air : rien n'est perdu.) */
export function figurePerdue(m, j) {
  const D = j.g.donnees, b = m.balle;
  if (D.envol != null && b.dernier === j.i && b.garde == null) return;
  D.perdu ??= m.t;
  if (m.t - D.perdu > 0.2) finirGeste(j);
}

/**
 * Quel dribble ? Un poids à chacun selon ce qui se passe, puis un tirage (flux « dribbles » : le même match rejoue les mêmes) :
 * lancé, on passe le ballon d'un pied à l'autre ou on fait le tour du ballon ; arrêté, on le ramène de la semelle ; un défenseur
 * juste devant appelle la roulette, la croqueta, l'élastico ; le stick en arrière, le crochet derrière la jambe. Un geste dont
 * le premier contact tombe bien (le ballon, la foulée) a plus de chances : il part tout de suite.
 * (23/12) Le stick sur le côté appelle un crochet, d'autant plus qu'il tourne ; vers l'arrière, un râteau ou un Cruyff ; un défenseur
 * planté droit devant, de temps en temps, un sombrero ou un arc-en-ciel, plus souvent des pieds d'un joueur rusé.
 */
const SORT = ['hocus', 'vaEtVient', 'rouleCrochet', 'tourniquet', 'roule', 'retrait', 'derriere', 'crochetTalon', 'arretDepart', 'virgule'], PLACE = ['passement', 'passement2', 'roulePassement', 'pianote', 'talonTalon'];
const DROIT = ['arretDepart', 'talonTalon', 'vaEtVient', 'roule', 'croqueta'];
const FEINTES = ['passement', 'passement2', 'passementInv', 'roulePassement', 'croqueta', 'croqueta2', 'elastico', 'elasticoInv', 'feinteCorps', 'roulette', 'pianote', 'talonTalon', 'louche'];
export function choisirDribble(m, j, vers = null, sansPont = false) {
  const s = hypot(j.v.x, j.v.z), D = devant(m, j), c = cote(j, vers);
  const a = vers == null ? 0 : Math.abs(enrouler(vers - D.h)) * (180 / Math.PI), pres = D.d < 2.4, loin = D.d > 4.5;
  const vire = vers == null ? (pres ? 0.8 : 0.3) : a < 35 ? 0.3 : a < 130 ? 0.8 + 2.4 * clamp((a - 40) / 45, 0, 1) : 0.6, dos = a > 125 ? 4 : 0;
  const rx = D.o ? Math.abs(D.lat) / D.d : 1, leve = D.d > 0.9 && D.d < 4.6 && rx < 0.55 && a < 70 && !D.o.gardien ? 0.6 * j.k.ruse * j.k.ruse : 0;
  // (23/12) une jambe se tend vers la balle, ou va le faire : la louche passe par-dessus
  const louche = !D.o || D.d > 2.6 || a > 85 ? 0 : D.o.g?.type === 'tacleDebout' ? 3 : D.o._ten?.pousse && m.t < D.o._ten.jusque ? 2 : 0.6;
  const P = s > 2.2
    ? { passement: loin ? 1.3 : 1, passement2: pres ? 0.4 : 1.1, croqueta: pres ? 1.7 : 0.9, elastico: pres ? 1.5 : 0.8, roule: 0.8, feinteCorps: pres ? 1.2 : 0.8, roulette: pres ? 1.6 : 0.45, derriere: a > 60 ? 5 : 0.4, retrait: a > 60 ? 3 : 0.4, crochet: vire, crochetExt: a < 115 ? vire : 0.4, crochetTalon: 0.8 * vire, rateau: dos, cruyff: dos,
      arretDepart: a < 50 ? (pres ? 0.8 : 1) : 0, talonTalon: a < 50 ? 0.9 : 0, louche,
      elasticoInv: pres ? 1.3 : 0.7, hocus: a > 45 && a < 115 ? 2.2 : pres ? 1.1 : 0.5, vaEtVient: pres ? 1.2 : 0.6, rouleCrochet: a > 30 && a < 95 ? 1.8 : pres ? 1 : 0.6, tourniquet: a > 60 && a < 120 ? 2 : pres ? 0.7 : 0.3,
      passementInv: pres ? 1.2 : 0.8, roulePassement: pres ? 0.5 : 1, croqueta2: pres ? 1.2 : 0.5 }
    : { retrait: 1.1, derriere: a > 45 ? 1.4 : 0.7, pianote: pres ? 0.3 : 0.9, passement: 0.7, elastico: 0.9, roule: 0.8, feinteCorps: 0.7, croqueta: 0.7, roulette: pres ? 0.9 : 0.3, virgule: a > 95 ? 4 : 0, crochet: 0.7 * vire, crochetExt: a < 115 ? 0.7 * vire : 0.3, rateau: dos, louche,
      elasticoInv: 0.7, hocus: a > 45 && a < 115 ? 1.8 : pres ? 1.2 : 0.6, vaEtVient: pres ? 1.3 : 0.7, rouleCrochet: a > 30 && a < 95 ? 1.7 : pres ? 1.1 : 0.7, tourniquet: a > 60 && a < 120 ? 1.7 : pres ? 1 : 0.4,
      passementInv: 0.7, roulePassement: pres ? 0.5 : 0.8, croqueta2: pres ? 0.9 : 0.4, rabona: (a > 20 && a < 75 ? 0.9 : pres ? 0.7 : 0.3) * j.k.ruse };
  P.sombrero = D.d < 3.5 ? leve : 0; P.arcEnCiel = leve && arcPossible(j, s, D) ? 0.8 * leve : 0;
  // (29/12, Bola : « dans une petite surface, pour s'en tirer, etc., on peut avoir beaucoup plus de gestes techniques ») serré par un
  // second adversaire, par celui qui le poursuit ou contre la ligne : la semelle, le talon et l'arrêt, qui sortent d'un petit espace,
  // plutôt que ce qui demande de la place devant. La ligne devant lui et pas de stick : il fait demi-tour. Poursuivi sans personne
  // devant : une feinte ne trompe personne.
  const Z = serre(m, j, D), k = (Z.n >= 2 ? 1 : 0) + (Z.q ? 1 : 0) + (Z.ligne > 0 ? 1 : 0);
  if (k) {
    for (const n of SORT) if (P[n]) P[n] *= 1 + 0.7 * k;
    for (const n of PLACE) if (P[n]) P[n] /= 1 + 0.6 * k;
    if (Z.ligne > 0 && vers == null) { P.rateau = Math.max(P.rateau, 2.5); if (s > 2.2) P.cruyff = Math.max(P.cruyff, 2); }
    if (Z.ligne > 0) for (const n of DROIT) if (P[n]) P[n] *= 0.3; // (ce qui continue tout droit n'en sort pas)
    if (Z.q && !(D.d < 4.5)) for (const n of FEINTES) if (P[n]) P[n] *= 0.25;
    if (Z.q && Z.vq > 2.4 && P.arretDepart) P.arretDepart *= 2;
  }
  // (30/12) le saut du kangourou : entre deux adversaires qui lui barrent la route, ou par-dessus une jambe qui se tend ; sinon, rarement
  if (D.o && D.d > 1.1 && D.d < 2.8 && a < 50) {
    let mur = 0; const sn = sin(D.h);
    for (const o of m.joueurs) {
      if (o.e === j.e || o.gardien || o.absent || o.mode === 'sol') continue;
      const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, av = rx * sn + rz * D.cs;
      if (av > 0.4 && av < 3 && Math.abs(rx * D.cs - rz * sn) < 1.5) mur++;
    }
    P.kangourou = (mur > 1 ? 2.2 : louche >= 2 ? 1.8 : 0.5) * j.k.ruse;
  }
  // (30/12) un adversaire collé dans son dos, et c'est de ce côté qu'il veut aller : la semelle en arrière et le demi-tour lui mettaient la
  // balle dans les pieds (3 gardées sur 24) ; il roule autour de lui
  const colle = auDos(m, j, D);
  if (colle) {
    const e = vers == null ? 9 : Math.abs(enrouler(vers - atan2(colle.p.x - j.p.x, colle.p.z - j.p.z)));
    P.pivot = vers == null ? 0.9 : e < 0.9 ? 6 : a > 100 ? 2 : 0;
  }
  let total = 0;
  const noms = Object.keys(P);
  for (const n of noms) {
    const F = FIGURES[n]; if (s > (F.vmax ?? 99) || s < (F.vmin ?? 0) || !P[n]) { P[n] = 0; continue; }
    if (c) unCote(m, j, F, c, vers, D.o, R0, colle); else deuxCotes(m, j, F, R0);
    const hors = vers == null || a < 12 ? 0 : Math.max(0, a - F.sortie[1], F.sortie[0] - a);
    P[n] *= exp(-0.55 * Math.min(6, R0.prix) - 1.6 * Math.min(5, R0.risque)) * (hors > 60 && P.pivot > 5 ? 0.06 : hors > 25 ? 0.25 : 1);
    // (29/12, Bola le 15/12 : « trop de sorties de terrain ») là où ce geste emmène le ballon, par le côté où il sort : pas dehors
    const hs = R0.h0 + R0.c * R0.out, ls = 1.6 + 0.45 * s;
    if (Math.abs(j.p.x + ls * sin(hs)) > LX - 0.2 || Math.abs(j.p.z + ls * cos(hs)) > LB - 0.2) P[n] *= 0.08;
    const deja = j.derniers?.indexOf(n) ?? -1;
    if (deja >= 0) P[n] *= deja === 0 ? 0.02 : deja === 1 ? 0.12 : 0.5;
    total += P[n];
  }
  // (22/12) quelqu'un devant lui, dont les jambes s'ouvrent : le petit pont, une fois sur deux ou trois (sim/pont.js)
  const o = a < 50 && hypot(m.balle.p.x - j.p.x, m.balle.p.z - j.p.z) < 1 ? devantLui(m, j) : null, dejaPont = j.derniers?.indexOf('pont') ?? -1;
  if (o && !sansPont && ouvreBientot(m, j, o) < 0.3) { P.pont = Math.max(0.5, 0.7 * total) * (dejaPont < 0 ? 1 : dejaPont === 0 ? 0.15 : 0.5); total += P.pont; noms.push('pont'); }
  // (23/12) lancé, un défenseur devant et de la place derrière lui : le grand pont
  const og = s > 3 && a < 60 && hypot(m.balle.p.x - j.p.x, m.balle.p.z - j.p.z) < 1 ? grandPontPossible(m, j) : null, dejaG = j.derniers?.indexOf('grandPont') ?? -1;
  if (og && !sansPont) { P.grandPont = Math.max(0.3, 0.3 * total) * (dejaG < 0 ? 1 : dejaG === 0 ? 0.05 : 0.4); total += P.grandPont; noms.push('grandPont'); }
  let u = m.rng.dribbles.u() * total;
  for (const n of noms) { u -= P[n]; if (u <= 0) return n; }
  return noms[0];
}
