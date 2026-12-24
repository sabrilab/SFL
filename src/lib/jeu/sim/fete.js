// La fête du but (23/12, Bola : « un jeu triple A, avec des animations similaires à FC Mobile et à FIFA »). Avant, le buteur
// s'arrêtait là où il était, les pieds plantés, et rejouait une capture ; un partenaire levait le pouce ; les huit autres attendaient.
//
// Maintenant, un but se fête en quatre temps (m.fete, avancé par monde.js pendant la phase « but ») :
//   0. il finit son geste, il se relève s'il est tombé ; il comprend ;
//   1. il court vers un endroit choisi pour lui (choisirLieu) : de la place devant, près d'une ligne ou d'un coin, personne sur son chemin
//      ni devant la caméra, le soleil sur son visage ; les bras déjà pris par sa joie ;
//   2. sa fin de course : une glissade sur les genoux, un saut qui se retourne vers nous, un saut le poing au ciel (dessinés,
//      rendu/fetes.js : ici, leur trajet), ou il s'arrête face à nous, les bras croisés, les doigts au ciel, la main à l'oreille… ;
//   3. il tient, ses partenaires arrivent sur lui.
// Les autres vivent aussi : ses trois partenaires courent à lui et prennent chacun une place autour (de côté ou derrière, jamais entre lui
// et la caméra), l'équipe battue baisse la tête, les mains sur les hanches ou sur la tête, et repart vers son camp en marchant. Les deux
// gardiens ont leurs réactions à eux (sim/gardien-*.js) : ici, ils ne bougent pas.
//
// Ce que le haut du corps en montre s'appelle une humeur (j.humeur : { nom, t0, c, i }), dessinée par rendu/gestuelle.js ; elle ne change
// rien au jeu. Une équipe encore menée ne fait pas la roue : le poing, ou les doigts au ciel, et on repart. Dans la rue (18 × 9,2 m), pas
// de place pour tout ça : le geste sur place d'avant (monde.js).
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne : les deux appareils voient la même fête).
import { BX, BZ, CORPS, LB, PAS, TERRAIN, butDe, sens } from './constantes.js';
import { cadence, clamp, enrouler, lancerGeste } from './corps.js';
import { courbe } from './figures.js';
import { phasePied } from './foulee.js';
import { aller, contourner } from './ia.js';
import { atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180, SPRINT = 0.32; // (part du sprint, dans sa course)

/** Les réglages (s, m, m/s). */
export const FETE = {
  comprend: 0.3,     // après le but, avant qu'il parte
  coupe: 0.62,       // la caméra passe près de lui (rendu/camera.js)
  auSol: 2.6,        // s'il est encore au sol, la télé l'attend jusque-là (match.js)
  v: 5.9,            // il court
  tient: 2.15,       // après sa fin de course, ce que dure encore la fête
  max: 8,            // au plus, du but à la fin
  sort: 0.46,        // la fin : un volet passe devant l'image, le ralenti ou le coup d'envoi commencent dessous (match.js)
  passe: 1.1,        // on peut passer la suite à partir de là ; l'adversaire humain de celui qui fête attend un peu plus (attend)
  attend: 3.4,
  serre: 0.215,      // le rayon de son corps contre un partenaire qui le prend dans ses bras (contacts.js, demeler)
};

/**
 * Les fins de course. loin : ce qu'elle parcourt à FETE.v ; axe : d'où la caméra la regarde, de l'axe de sa course vu de là où elle finit (deg,
 * d'un côté ou de l'autre) ; d, h : à combien elle est, sa hauteur ; court : les bras pendant la course ; dessin : le trajet
 * du corps, écrit ici ([s, part de sa vitesse]) et tourné vers la caméra (tourne : [s, part]).
 */
export const FINS = {
  // la glissade sur les genoux : trois mètres et demi, le buste en arrière, les bras ouverts
  genoux: {
    loin: 3.6, axe: [12, 26], d: 3.25, h: 0.82, court: ['cOuverts', 'cDoigt', 'cAvion'],
    dessin: { duree: 1.12, fini: 1.05, vitesse: [[0, 1], [0.12, 0.965], [0.26, 0.9], [0.5, 0.65], [0.8, 0.325], [1, 0.1], [1.12, 0]], tourne: [[0.2, 0], [1.1, 1]], tour: 14 },
  },
  // le saut qui se retourne : il retombe face à nous, les jambes écartées, les bras jetés vers le bas
  volte: {
    loin: 2.45, axe: [112, 138], d: 4.1, h: 1.05, court: ['cDoigt', 'cPoing'],
    dessin: { duree: 1.15, fini: 0.95, vitesse: [[0, 1], [0.09, 0.82], [0.17, 0.44], [0.69, 0.42], [0.8, 0.17], [0.95, 0.03], [1.15, 0]], tourne: [[0.06, 0], [0.17, 0.1], [0.66, 0.96], [0.8, 1]], tour: 180, pied: true },
  },
  // le saut, le poing au ciel, puis deux pas et le poing encore
  poing: {
    loin: 4.05, axe: [20, 48], d: 3.55, h: 1.15, court: ['cPoing', 'cDoigt'],
    dessin: { duree: 1.5, fini: 1.25, vitesse: [[0, 1], [0.15, 0.78], [0.63, 0.75], [0.83, 0.5], [1.04, 0.22], [1.25, 0.05], [1.5, 0]], tourne: [[0.6, 0], [1.3, 1]], tour: 42 },
  },
  // et celles où il s'arrête
  bras: { loin: 1.5, axe: [6, 20], d: 3.1, h: 1.35, court: ['cOuverts', 'cAvion'] },
  ciel: { loin: 1.5, axe: [10, 30], d: 3.5, h: 1.05, court: ['cDoigt', 'cOuverts'] },
  oreille: { loin: 1.5, axe: [14, 34], d: 3.1, h: 1.35, court: ['cOreille', 'cAvion'] },
  ouverts: { loin: 1.5, axe: [6, 24], d: 3.5, h: 1.15, court: ['cAvion', 'cOuverts'] },
  badge: { loin: 1.5, axe: [10, 28], d: 3, h: 1.38, court: ['cBadge', 'cPoing'] },
};
const TOUTES = Object.keys(FINS), MENE = ['poing', 'ciel', 'badge'];
/** Au coup de sifflet final (sim/final.js) : pas de course de buteur, il crie sa joie et les siens sont là. */
const FINALE = ['ciel', 'poing', 'ouverts', 'genoux'];

/** Les places des partenaires autour de lui, comptées de l'axe de la caméra (rad), et leur distance (m). */
const PLACES = { 1: [[1.9, 0.46]], 2: [[-1.85, 0.46], [1.85, 0.46]], 3: [[-1.8, 0.46], [2.95, 0.44], [1.8, 0.46]] };
/** (23/12 : 64 cm d'un axe à l'autre, ils se tenaient à bout de bras. À genoux, ses jambes repliées derrière lui : on reste un peu plus loin.) */
const A_GENOUX = { cote: 0.12, dos: 0.4 };
/** Les longueurs de course essayées (m ; au sifflet final, plus courtes), et de combien en combien on tourne (24 directions). */
const LONGS = [5, 6.4, 7.8, 9.2], COURTES = [3.4, 4.4, 5.6], CAPS = 24;
/** Le soleil du city de l'hippodrome, vu d'en haut (rendu/lumiere.js) : un visage tourné par là est éclairé. */
const SOLEIL = { x: 0.56, z: -0.83 };

const ecart = (ax, az, bx, bz, px, pz) => {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, u = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1);
  return hypot(ax + dx * u - px, az + dz * u - pz);
};

/** Où il finit, d'où on le regarde : la direction, la longueur et le côté de la caméra les moins gênés. Rend false s'il n'y a pas la place. */
function choisirLieu(m, F, j) {
  const N = FINS[F.nom], s = hypot(j.v.x, j.v.z), cap = s > 1.2 ? atan2(j.v.x, j.v.z) : j.cap, zb = butDe(1 - j.e), dehors = m.terrain === 'hippodrome';
  let mieux = Infinity;
  for (let k = 0; k < CAPS; k++) {
    const h = (k * 2 * Math.PI) / CAPS, ux = sin(h), uz = cos(h), tourne = Math.abs(enrouler(h - cap)) / Math.PI;
    for (const L of F.finale ? COURTES : LONGS) {
      const D = L + N.loin * 0.35, fx = j.p.x + ux * D, fz = j.p.z + uz * D;
      if (Math.abs(fx) > BX - 1.7 || Math.abs(fz) > LB - 1.7) continue;
      let c0 = (s > 2 ? 1 : 0.55) * tourne + (tourne > 0.8 && s > 3 ? 0.5 : 0) + 0.09 * Math.abs(D - (F.finale ? 4.8 : 7.6)) + 0.55 * clamp((4.6 - Math.abs(fx)) / 4.6, 0, 1) + (Math.abs(fz - zb) > 13 ? 0.3 : 0);
      for (const o of m.joueurs) {
        if (o === j || o.absent) continue;
        c0 += 0.6 * clamp((1.5 - ecart(j.p.x, j.p.z, fx, fz, o.p.x, o.p.z)) / 0.9, 0, 1) * (o.gardien ? 1.4 : 1);
      }
      if (c0 >= mieux) continue;
      for (const a of N.axe) for (const cote of [1, -1]) {
        const b = h + cote * a * DEG, cx = fx + sin(b) * N.d, cz = fz + cos(b) * N.d;
        if (Math.abs(cx) > BX - 0.55 || Math.abs(cz) > BZ - 1.2 || (Math.abs(cx) < 2.9 && Math.abs(cz) > LB - 1.2)) continue;
        // (personne entre elle et lui, ni pendant sa course ni à la fin ; le soleil de face ; le but derrière lui)
        let c1 = c0 + 0.22 * m.rng.fetes.u();
        for (const o of m.joueurs) {
          if (o === j || o.absent) continue;
          c1 += 0.8 * clamp((1.3 - ecart(cx, cz, fx, fz, o.p.x, o.p.z)) / 0.8, 0, 1) + 0.5 * clamp((0.9 - ecart(cx, cz, j.p.x, j.p.z, o.p.x, o.p.z)) / 0.6, 0, 1);
        }
        const vx = sin(b), vz = cos(b);
        if (dehors) c1 += 0.42 * (0.5 - 0.5 * (vx * SOLEIL.x + vz * SOLEIL.z));
        const gx = fx, gz = fz - zb, gl = hypot(gx, gz) || 1; c1 += 0.2 * (0.5 - 0.5 * (vx * gx + vz * gz) / gl);
        if (c1 < mieux) { mieux = c1; F.fx = fx; F.fz = fz; F.cx = cx; F.cz = cz; F.cam = b; F.h = h; F.long = D; }
      }
    }
  }
  return mieux < Infinity;
}

/** Le trajet d'une fin dessinée, qui finit à reste m d'ici : un point par pas de jeu, tout droit ; tour : de combien il se tourne (rad). */
function tracer(N, s0, reste, tour) {
  const D = N.dessin, n = Math.round(D.duree / PAS), P = { n, out: 0, s0, x: new Float64Array(n + 1), z: new Float64Array(n + 1), cap: new Float64Array(n + 1) };
  let A = 0, B = 0;
  const w = (t) => { const u = clamp(t / 0.15, 0, 1); return u * u * (3 - 2 * u); };
  for (let i = 0; i < n; i++) { const t = (i + 0.5) * PAS, f = s0 * courbe(D.vitesse, t) * PAS; A += f; B += f * w(t); }
  const k = clamp((reste - A) / (B || 1), -0.17, 0.17);
  let z = 0;
  for (let i = 0; i <= n; i++) { const t = (i + 0.5) * PAS; P.z[i] = z; P.cap[i] = tour * courbe(D.tourne, i * PAS); z += s0 * courbe(D.vitesse, t) * (1 + k * w(t)) * PAS; }
  return P;
}

/** Combien de foulées il fera encore, en accélérant, avant l'endroit d'où sa fin de course l'amène à sa place (à reste m d'ici). */
function foulees(j, s, reste, loin) {
  const vc = CORPS.vCourse + SPRINT * (CORPS.vSprint - CORPS.vCourse), h = 0.04; let v = s, d = reste, n = 0;
  for (let i = 0; i < 80 && d > loin * (v / FETE.v); i++) { v += CORPS.a0 * Math.max(0, 1 - v / (1.08 * vc)) * h; d -= v * h; n += cadence(v, false) * h; }
  return n;
}

const HUMEUR = (m, nom, c = 1, i = null, retard = 0) => ({ nom, t0: m.t + retard, c, i });
/** Change son humeur (la même ne recommence pas). */
function humeur(m, j, nom, c = 1, i = null, retard = 0) { if (j.humeur?.nom !== nom || j.humeur.i !== i) j.humeur = HUMEUR(m, nom, c, i, retard); }

/** Un but vient d'être marqué (monde.js, but) : qui le fête, comment. finale : c'est la victoire (sim/final.js). */
export function ouvrirFete(m, j, finale = false) {
  if (TERRAIN.cle === 'rue') return null;
  const E = m.score[j.e], A = m.score[1 - j.e], R = m.rng.fetes, der = (m.derniereFete ??= [null, null]);
  // (jamais deux fois la même de suite ; menée de deux buts ou plus, une équipe ne fait pas la roue)
  const choix = (finale ? FINALE : E < A ? MENE : TOUTES).filter((n) => n !== der[j.e]), nom = m.feteVoulue ?? R.choix(choix);
  der[j.e] = nom;
  return (m.fete = {
    j: j.i, e: j.e, nom, etape: 0, t: 0, tE: 0, attend: 0, passe: false,
    fx: j.p.x, fz: j.p.z, cx: 0, cz: 0, cam: 0, h: j.cap, long: 0, ux: 0, uz: 0, ph: [0, 0], tFin: 9, copains: null, u: R.u(), v: R.u(), finale,
  });
}

/** Il part : l'endroit, la caméra, ce que font ses bras, et ce que chacun fait pendant ce temps. */
function partir(m, F, j) {
  let ok = choisirLieu(m, F, j);
  if (!ok) { F.nom = 'ouverts'; ok = choisirLieu(m, F, j); }
  if (!ok) {
    // (coincé : il fête là où il est, face au milieu du terrain)
    const b = atan2(-j.p.x, -j.p.z); F.fx = j.p.x; F.fz = j.p.z; F.cam = b; F.h = b; F.long = 0;
    F.cx = j.p.x + sin(b) * 3.3; F.cz = j.p.z + cos(b) * 3.3;
  }
  const N = FINS[F.nom], s = hypot(j.v.x, j.v.z);
  F.etape = 1; F.tE = 0; F.dt0 = F.t;
  F.tFin = F.t + F.long / (0.9 * FETE.v) + 0.55 - 0.05 * s + (N.dessin ? 0.25 : 0.2);
  F.cote = sin(F.cam - F.h) >= 0 ? 1 : -1;
  humeur(m, j, N.court[Math.floor(F.u * N.court.length) % N.court.length], F.v < 0.5 ? 1 : -1, null, 0.12);
  // ses partenaires : chacun prend la place de son côté, du plus près au plus loin
  const P = [];
  for (const o of m.joueurs) if (o.e === j.e && o !== j && !o.gardien && !o.absent) P.push(o);
  const lat = (o) => (o.p.x - F.fx) * cos(F.cam) - (o.p.z - F.fz) * sin(F.cam), dist = (o) => hypot(o.p.x - F.fx, o.p.z - F.fz);
  P.sort((a, b) => dist(a) - dist(b) || a.i - b.i); P.length = Math.min(P.length, 3);
  const rang = new Map(P.map((o, k) => [o.i, k]));
  P.sort((a, b) => lat(a) - lat(b) || a.i - b.i);
  const Q = PLACES[P.length] ?? [];
  F.copains = P.map((o, k) => {
    const [a, r] = Q[k], b = F.cam + (P.length === 3 && k === 1 ? (lat(o) >= 0 ? a : -a) : a), q = rang.get(o.i);
    return { i: o.i, a: enrouler(b - F.cam), r, rang: q, depart: F.t + 0.16 + 0.24 * q + 0.12 * m.rng.fetes.u(), arrive: F.tFin + 0.15 + 0.3 * q, la: false, geste: m.rng.fetes.u() };
  });
  for (const o of m.joueurs) if (o.e !== j.e) { o._fete = { u: m.rng.fetes.u(), v: m.rng.fetes.u() }; }
}

/** De combien tourner autour de lui pour aller de l'angle a à l'angle b (comptés de la caméra), sans passer entre elle et lui. */
const tourner = (a, b) => (a * b >= 0 ? b - a : (a >= 0 ? 1 : -1) * (2 * Math.PI - Math.abs(a) - Math.abs(b)));
/** On sait où et quand il s'arrête : du plus près au plus loin, chacun de ses partenaires prend la place libre la plus proche de lui. */
function attendre(m, F) {
  const L = F.copains; if (!L?.length) return;
  const libres = PLACES[L.length].map((q) => q.slice());
  for (const C of L) { const o = m.joueurs[C.i], dx = o.p.x - F.fx, dz = o.p.z - F.fz; C.d = hypot(dx, dz); C.ou = enrouler(atan2(dx, dz) - F.cam); }
  [...L].sort((A, B) => A.d - B.d || A.i - B.i).forEach((C, k) => {
    // (derrière lui, à gauche ou à droite : le même endroit)
    const cout = ([a]) => Math.abs(tourner(C.ou, Math.abs(a) > 2.4 && C.ou < 0 ? -Math.abs(a) : a)); let q = 0;
    for (let i = 1; i < libres.length; i++) if (cout(libres[i]) < cout(libres[q]) - 1e-6) q = i;
    const [a, r] = libres.splice(q, 1)[0]; C.a = Math.abs(a) > 2.4 && C.ou < 0 ? -Math.abs(a) : a; C.r = r + (F.nom === 'genoux' ? (Math.abs(a) > 2.4 ? A_GENOUX.dos : A_GENOUX.cote) : 0); C.rang = k; C.arrive = F.tFin + 0.1 + 0.28 * k;
  });
}
/** Il est arrivé, il tient : la fête dure encore FETE.tient (sauf si quelqu'un l'a passée). */
function tenir(m, F) { F.etape = 3; F.tE = 0; if (!F.passe) m.phaseT = FETE.tient; }
/** Le buteur : la course, la fin, la tenue. */
function pasButeur(m, F, j) {
  const it = j.int, N = FINS[F.nom], s = hypot(j.v.x, j.v.z);
  if (F.etape === 0) {
    // (il finit de frapper, ou se relève d'un ciseau : la pause l'attend, trois secondes au plus)
    if (F.finale && F.t > 0.06) humeur(m, j, 'acclame', F.v < 0.5 ? 1 : -1);
    if (F.t < (F.finale ? 0.6 : FETE.comprend)) return;
    if (j.mode === 'loco' || j.mode === 'frein') { partir(m, F, j); return; }
    F.attend += PAS;
    if (F.attend > 3) { F.nom = 'ouverts'; F.etape = 3; F.tE = 0; }
    return;
  }
  const dx = F.fx - j.p.x, dz = F.fz - j.p.z, d = hypot(dx, dz);
  if (F.etape === 1) {
    const g = phasePied(j.phase, 0), r = phasePied(j.phase, 1), poseG = F.tE > 0 && g < F.ph[0] - 0.5, poseD = F.tE > 0 && r < F.ph[1] - 0.5;
    F.ph[0] = g; F.ph[1] = r;
    if (N.dessin) {
      const loin = N.loin * (s / FETE.v), h = atan2(j.v.x, j.v.z);
      // (lancé vers sa place, il ne change plus de cap : passé trop loin, il ne fait pas demi-tour)
      if (!F.ux || (d > loin * 1.06 && d > 1)) { F.ux = dx / (d || 1); F.uz = dz / (d || 1); }
      it.dx = F.ux; it.dz = F.uz; it.allure = 1; it.sprint = SPRINT;
      if (d > loin * 1.06) contourner(m, j, it);
      if (j.mode !== 'loco') return;
      const reste = dx * F.ux + dz * F.uz, tour = enrouler(F.cam - h), droit = Math.abs(enrouler(atan2(F.ux, F.uz) - h)) < 0.35;
      const pied = N.dessin.pied ? (tour >= 0 ? 0 : 1) : -1, veut = pied < 0 ? poseG || poseD : pied ? poseD : poseG;
      // (il règle ses pas pour que le bon pied se pose là d'où sa fin de course l'amène à sa place)
      if (s > 1.5 && reste > loin) {
        const tours = foulees(j, s, reste, N.loin), n = pied < 0 ? 0.5 : 1, x = phasePied(j.phase, Math.max(0, pied)) + tours, e = x - n * Math.round(x / n), lim = pied < 0 ? 0.2 : 0.3;
        if (tours > 0.05) j.rythme = clamp(-e / tours, -lim, lim) || 1e-4;
      }
      if (veut && s > 4.3 && reste <= loin * 1.16 && droit) {
        const c = poseG ? 1 : -1, a = clamp(tour, -N.dessin.tour * DEG, N.dessin.tour * DEG);
        lancerGeste(j, 'fete', { type: 'fete', fin: 1e9, donnees: { fete: F.nom, plan: tracer(N, s, reste, a * c), c, h0: h, dcap: enrouler(j.cap - h), v0: s, cam: tour, variante: F.v, F: { phase: [[0, 0.1], [1, 0.1]] } } });
        F.etape = 2; F.tE = 0; j.humeur = null; F.tFin = F.t + N.dessin.fini; attendre(m, F);
        m.ev('fete', { j: j.i, nom: F.nom });
      } else if (F.tE > 3.4) { F.nom = 'ouverts'; F.fx = j.p.x + 0.5 * j.v.x; F.fz = j.p.z + 0.5 * j.v.z; }
      return;
    }
    // il s'arrête là, et se tourne vers la caméra
    aller(j, it, F.fx, F.fz, FETE.v); contourner(m, j, it);
    it.regard = { x: F.cx, z: F.cz };
    if (d < 1.5 + 0.16 * s || F.tE > 3.4) { humeur(m, j, F.nom, F.cote); m.ev('fete', { j: j.i, nom: F.nom }); F.etape = 2; F.tE = 0; F.tFin = F.t + 0.55; attendre(m, F); }
    return;
  }
  if (F.etape === 2) {
    if (N.dessin) { if (j.g && j.g.t >= N.dessin.fini) tenir(m, F); return; }
    aller(j, it, F.fx, F.fz, FETE.v); it.regard = { x: F.cx, z: F.cz };
    if (F.tE > 1.6 || (F.tE > 0.6 && s < 0.4)) tenir(m, F);
    return;
  }
  if (!j.g) { it.regard = { x: F.cx, z: F.cz }; humeur(m, j, F.nom, F.cote); }
}

/**
 * Un partenaire qui le rejoint. Pendant la course il le suit, derrière lui (jamais devant la caméra) ; un partenaire qu'il va croiser lui
 * laisse le passage, les bras levés ; quand il s'arrête, chacun vient prendre sa place autour de lui, par derrière.
 */
function pasCopain(m, F, o, C) {
  const it = o.int, B = m.joueurs[F.j], g = C.a >= 0 ? 1 : -1;
  it.regard = B.p;
  if (o.mode !== 'loco' && o.mode !== 'frein') return;
  // (il a compris lui aussi : les bras se lèvent, puis il court)
  if (F.t < C.depart) { humeur(m, o, 'acclame', C.geste < 0.5 ? 1 : -1, null, 0.1 * C.geste); return; }
  const rx = o.p.x - B.p.x, rz = o.p.z - B.p.z, dB = hypot(rx, rz);
  if (F.etape < 2) {
    let ux = F.fx - B.p.x, uz = F.fz - B.p.z; const L = hypot(ux, uz) || 1; ux /= L; uz /= L;
    const long = rx * ux + rz * uz, lat = rx * uz - rz * ux, cote = Math.abs(lat) > 0.3 ? Math.sign(lat) : g; // (lat > 0 : à sa gauche)
    if (long > -0.9) {
      // (devant lui, ou à sa hauteur : il s'écarte de sa course et l'attend)
      if (Math.abs(lat) < 2.1) { it.dx = uz * cote; it.dz = -ux * cote; it.allure = 0.62; }
      humeur(m, o, 'acclame', C.geste < 0.5 ? 1 : -1);
      return;
    }
    const q = 1.7 + 0.55 * C.rang, x = B.p.x - ux * q + uz * cote * 0.75, z = B.p.z - uz * q - ux * cote * 0.75, d = hypot(x - o.p.x, z - o.p.z);
    aller(o, it, x, z, clamp(3.4 + 1.6 * d, 2.5, 6.7)); if (dB > 1.6) contourner(m, o, it); it.regard = B.p;
    humeur(m, o, 'cJoie', g);
    return;
  }
  // sa place, comptée de là où il finit ; s'il arrive de devant, il en fait le tour
  const ex = F.etape === 2 ? F.fx : B.p.x, ez = F.etape === 2 ? F.fz : B.p.z, vx = o.p.x - ex, vz = o.p.z - ez, dE = hypot(vx, vz), a = enrouler(atan2(vx, vz) - F.cam);
  let q = F.cam + C.a, r = C.r - 0.3; // (aller s'arrête 25 cm avant : il finit contre lui)
  const manque = tourner(a, C.a);
  if (dE > 0.5 && Math.abs(manque) > 0.7) { q = F.cam + a + clamp(manque, -0.75, 0.75); r = clamp(dE, 1.05, 1.6); }
  let x = ex + sin(q) * r, z = ez + cos(q) * r;
  // (il vient de devant : il s'écarte d'abord de ce que voit la caméra, il ne passe pas entre elle et lui)
  const long = dE * cos(a), lat = dE * sin(a);
  if (long > 0.7 && Math.abs(lat) < 1.8) { const h = Math.abs(lat) > 0.25 ? Math.sign(lat) : g, l = Math.max(0.2, long - 1); x = ex + sin(F.cam) * l + cos(F.cam) * h * 2.15; z = ez + cos(F.cam) * l - sin(F.cam) * h * 2.15; }
  const d = hypot(x - o.p.x, z - o.p.z);
  o.serre = dE < 1.7 ? FETE.serre : null;
  // (arrêté contre lui sans pouvoir faire le tour, un autre y est déjà : il reste de ce côté-là)
  if (C.la) { if (dE > C.r + 0.45) C.la = false; }
  else if (F.etape >= 2 && dE < C.r + 0.16 && Math.abs(manque) < 0.5) C.la = true;
  else if (F.etape >= 2 && dE < C.r + 0.2 && Math.abs(a) > 1.05 && F.t > C.arrive && hypot(o.v.x, o.v.z) < 0.6) { C.la = true; C.a = a; }
  // (il regarde un peu vers nous, par-dessus son épaule ; à deux bras, il se tourne davantage vers lui)
  const fait = Math.abs(C.a) > 2.4 ? 'accoladeDos' : C.geste < 0.5 ? 'embrasse' : C.geste < 0.78 ? 'accolade' : 'tape', vers = fait === 'embrasse' ? 0.16 : 0.35;
  const reg = { x: B.p.x + sin(F.cam) * vers, z: B.p.z + cos(F.cam) * vers };
  if (!C.la) {
    aller(o, it, x, z, clamp(d / Math.max(0.28, C.arrive - F.t), 2.4, 6)); if (dE > 2.4) contourner(m, o, it);
    it.regard = reg; humeur(m, o, dE > 2 ? 'cJoie' : 'approche', g);
    return;
  }
  // il y est : dans ses bras, la main sur son épaule ou sur sa tête
  it.regard = reg;
  humeur(m, o, fait, g, F.j);
}

/** Un partenaire de trop (un effectif réduit, une fête sur place) : il fête de loin. */
function pasLoin(m, F, o) {
  o.int.regard = m.joueurs[F.j].p;
  if (o.mode !== 'loco' && o.mode !== 'frein') return;
  if (F.t >= 0.35) humeur(m, o, F.t < 3.2 ? 'acclame' : 'applaudit', o.i % 2 ? 1 : -1, null, 0.15);
}

/** Un battu : il encaisse, puis regagne son camp en marchant, loin de la fête. */
function pasBattu(m, F, o) {
  const it = o.int, U = o._fete, b = m.balle.p;
  it.regard = b;
  if (!U || (o.mode !== 'loco' && o.mode !== 'frein')) return;
  const part = 0.5 + 1.3 * U.v;
  humeur(m, o, U.u < 0.3 ? 'tete' : U.u < 0.62 ? 'hanches' : U.u < 0.82 ? 'depit' : 'genouxMains', U.v < 0.5 ? 1 : -1, null, 0.1 + 0.35 * U.v);
  if (F.t < part || U.u >= 0.82) return;
  // (vers sa place du coup d'envoi ; il s'écarte de celui qui fête et de la caméra)
  const zp = sens(o.e) * -LB * 0.42, xp = clamp(o.p.x, -6, 6);
  let dx = xp - o.p.x, dz = zp - o.p.z; const L = hypot(dx, dz);
  if (F.etape >= 1) {
    const ux = F.fx - F.cx, uz = F.fz - F.cz, l = hypot(ux, uz) || 1, e = ecart(F.cx - ux / l, F.cz - uz / l, F.fx + (2 * ux) / l, F.fz + (2 * uz) / l, o.p.x, o.p.z);
    if (e < 2.4) { const c = ((o.p.x - F.cx) * uz - (o.p.z - F.cz) * ux) / l, g = c >= 0 ? 1 : -1; dx = (uz / l) * g * 3; dz = (-ux / l) * g * 3; }
  }
  const D = hypot(dx, dz);
  if (L > 0.6 || D > 2.9) {
    it.dx = dx / (D || 1); it.dz = dz / (D || 1); it.allure = 0.27; if (L < 0.9) it.allure *= L / 0.9;
    // (il tourne le dos au but et s'en va, les yeux par terre devant lui ; à regarder la balle, il repartait à reculons)
    const R = (U.reg ??= { x: 0, y: 0, z: 0 }); R.x = o.p.x + it.dx * 3.5; R.z = o.p.z + it.dz * 3.5; it.regard = R; U.part = true;
  } else if (U.part) it.regard = U.reg;
}

/** Un pas de la fête : les intentions de chacun (monde.js, phase « but », juste avant les corps). */
export function pasFete(m) {
  const F = m.fete; if (!F) return;
  const j = m.joueurs[F.j];
  F.t += PAS; F.tE += PAS;
  pasButeur(m, F, j);
  for (const o of m.joueurs) {
    if (o === j || o.absent) continue;
    if (o.gardien) { o.int.regard = m.balle.p; continue; } // (ses réactions sont à lui : sim/gardien-*.js)
    if (o.check) continue; // (au sifflet final, ceux qui se retrouvent : sim/final.js)
    if (o.e !== j.e) { pasBattu(m, F, o); continue; }
    const C = F.copains?.find((q) => q.i === o.i);
    if (C) pasCopain(m, F, o, C); else pasLoin(m, F, o);
  }
  if (F.passe || F.t > FETE.max - FETE.sort) m.phaseT = Math.min(m.phaseT, FETE.sort);
}

/** L'humain de l'équipe e veut passer la suite (sim/effectif.js, ordonner). */
export function passerFete(m, e) { const F = m.fete; if (F && F.t >= (e === F.e || !m.humains[F.e] ? FETE.passe : FETE.attend)) F.passe = true; }

/** La fête est finie : plus d'humeur, chacun reprend sa place. */
export function fermerFete(m) {
  m.fete = null;
  for (const j of m.joueurs) { j.humeur = null; j.serre = null; j._fete = null; }
}
