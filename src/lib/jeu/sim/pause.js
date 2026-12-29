// La mi-temps, filmée de près (23/12, Bola : « un jeu triple A, avec des animations similaires à FC Mobile et à FIFA 27 »). Avant, au coup
// de sifflet, le tableau du score se posait sur dix joueurs qui regagnaient leur place en trottinant, chacun pour soi : on ne voyait
// personne vivre la mi-temps.
//
// Maintenant (m.mitemps, avancé par monde.js pendant la phase « mitemps », filmé par match.js) :
//   tele     la caméra de la télé : l'arbitre siffle ; ton joueur se met à marcher, le partenaire le plus proche le rejoint en trottinant ;
//   marche   une coupe : ils viennent vers nous côte à côte, la caméra recule devant eux. Il lui pose la main dans le dos, lui explique, lui
//            montre le terrain ; l'autre l'écoute, fait oui de la tête et répond (rendu/gestuelle.js, coteACote et ecoute). Un troisième
//            suit et applaudit ceux du bord ; menés, il a les mains sur les hanches.
// Puis c'est fini : la télé, le tableau de la mi-temps, et chacun regagne sa place (monde.js). Un toucher y va tout de suite. La scène
// est la même pour deux joueurs, sur un écran ou en ligne : l'équipe qui mène, comme à la télé. Dans la rue, rien : on n'y joue pas en deux périodes.
//
// m.mitemps : { e (leur équipe), a (ton joueur, ou le dernier à avoir marqué), b, c (-1 : personne), plan, t, tP (depuis son début), fini, tF
// (depuis la fin), h (le cap de la marche), ux, uz, x, z (d'où part le milieu des deux), part (quand), cote (1 : b est à gauche de a),
// cam (d'où on les voit), g (1 : de leur gauche), large (la place du troisième, à leur gauche), mene (1, 0, -1), dit, de (quand il lui parle, null : pas encore) }.
//
// Pur : ni three, ni DOM ; les maths de maths.js (en ligne, les deux appareils voient la même scène).
import { BX, CORPS, LB, PAS, TERRAIN } from './constantes.js';
import { clamp } from './corps.js';
import { ecart, ecarter, tientLa } from './coupe.js';
import { contourner } from './ia.js';
import { LIEUX } from './lieux.js';
import { cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180;

/** Les réglages (s, m, m/s). */
export const PAUSE = {
  souffle: 0.35,     // après le sifflet, avant qu'il se mette à marcher
  tele: 1.05, attend: 2.9, // la caméra de la télé : au moins, et au plus, le temps que l'autre l'ait rejoint
  pres: 1.5,         // à cette distance de sa place, on coupe : on le voit arriver
  plan: 4.6,         // le plan
  tableau: 2.5,      // sans joueur humain, ce que dure ensuite le tableau
  v: 1.32, rejoint: 3.1, // le pas des deux ; celui qui les rejoint
  cote: 0.285, serre: 0.24, // chacun de son côté de l'axe ; leur rayon, l'un contre l'autre
  derriere: 1.75, large: 0.8, loin: 2, // le troisième, derrière eux : du côté de la caméra, ou de l'autre (de plus loin, sinon ils le cachent)
  gene: 0.95,        // … et il ne passe jamais entre eux et la caméra, à moins de tant de m
  face: 0.6,         // on coupe quand les deux regardent à peu près vers où ils marchent (cosinus)
  parle: 0.85,       // il lui parle quand il est à moins de ça
  passe: 0.35,       // on peut passer à partir de là
  d: 4.15, h: 1.36,  // la caméra
};
/** Le soleil des lieux en plein air (lieux.js), vu d'en haut (rendu/lumiere.js) : un visage tourné par là est éclairé. */
const SOLEIL = { x: 0.56, z: -0.83 };
/** Le chemin que la marche peut prendre, au plus (m) : le temps que l'autre arrive, puis le plan. */
const LONG = PAUSE.v * (PAUSE.plan + 1.1);

/** La place où joue l'humain de l'équipe e (la fiche 4 de son effectif). */
const placeMoi = (m, e) => { const k = m.effectif?.[e]?.place.indexOf(4) ?? 4; return e * 5 + (k >= 0 && k < 5 ? k : 4); };
const surPieds = (j) => j.mode === 'loco' || j.mode === 'frein';
const humeur = (m, j, nom, c, i = null) => { if (j.humeur?.nom !== nom) j.humeur = nom ? { nom, t0: m.t, c, i } : null; }; // (i : celui que sa main touche)
const regarder = (j, x, y, z) => { const Y = (j.yeux ??= { x: 0, y: 0, z: 0 }); Y.x = x; Y.y = y; Y.z = z; };

/** Le milieu des deux à l'instant t : la caméra recule devant lui, d'un trait. */
export function milieuPause(P, t, out) {
  const s = P.part == null ? 0 : PAUSE.v * Math.max(0, t - P.part);
  out.x = P.x + P.ux * s; out.z = P.z + P.uz * s; return out;
}

/**
 * Vers où ils marchent, et d'où on les voit : la direction, l'angle et le côté les moins gênés, et par qui (P.b : son partenaire). Rend ce
 * que ça coûte ; Infinity s'il n'y a pas la place.
 */
function placer(m, P) {
  const A = m.joueurs[P.a], B = m.joueurs[P.b], b = m.balle, dehors = !!LIEUX[m.terrain]?.soleil;
  const x0 = A.p.x + 0.45 * A.v.x, z0 = A.p.z + 0.45 * A.v.z, bx = b.p.x + 0.6 * b.v.x, bz = b.p.z + 0.6 * b.v.z;
  let mieux = Infinity;
  for (let k = 0; k < 24; k++) {
    const h = (k * Math.PI) / 12, ux = sin(h), uz = cos(h);
    // (l'autre se met du côté d'où il vient ; le milieu des deux part à côté de lui)
    const gx = uz, gz = -ux, cote = (B.p.x - x0) * gx + (B.p.z - z0) * gz >= 0 ? 1 : -1, x = x0 + cote * PAUSE.cote * gx, z = z0 + cote * PAUSE.cote * gz;
    const fx = x + ux * LONG, fz = z + uz * LONG;
    if (Math.abs(fx) > BX - 1.1 || Math.abs(fz) > LB - 0.8 || Math.abs(x) > BX - 0.9 || Math.abs(z) > LB - 0.6) continue;
    // (il tourne le moins possible, et l'autre a le moins de chemin)
    const s = hypot(A.v.x, A.v.z), tourne = s > 1 ? 1 - (A.v.x * ux + A.v.z * uz) / s : 0.6 * (1 - cos(A.cap - h));
    let c0 = 0.28 * tourne + 0.09 * hypot(x + ux * 2 + cote * PAUSE.cote * gx - B.p.x, z + uz * 2 + cote * PAUSE.cote * gz - B.p.z);
    c0 += 0.9 * clamp((1 - ecart(x, z, fx, fz, bx, bz)) / 0.6, 0, 1);
    for (const o of m.joueurs) if (!o.absent && o.i !== P.a && o.i !== P.b && o.i !== P.c) c0 += 0.35 * clamp((1.5 - ecart(x, z, fx, fz, o.p.x, o.p.z)) / 0.8, 0, 1);
    if (c0 >= mieux) continue;
    // (devant eux, un peu de côté : celui de l'autre, vers qui il se tourne)
    for (const a of [13, 20, 28]) for (const g of [cote, -cote]) {
      const q = h + g * a * DEG, vx = sin(q), vz = cos(q);
      if (!tientLa(x + vx * PAUSE.d, z + vz * PAUSE.d) || !tientLa(fx + vx * PAUSE.d, fz + vz * PAUSE.d)) continue;
      let c = c0 + (g === cote ? 0 : 0.3) + 0.01 * Math.abs(a - 19) + 0.1 * m.rng.fetes.u();
      if (dehors) c += 0.5 * (0.5 - 0.5 * (vx * SOLEIL.x + vz * SOLEIL.z));
      // (24/12 : personne entre eux et la caméra, ni au début ni à la fin ; l'autre non plus, en les rejoignant)
      for (const o of m.joueurs) {
        if (o.absent || o.i === P.a) continue;
        const ox = o.p.x + 0.9 * o.v.x, oz = o.p.z + 0.9 * o.v.z;
        c += 0.45 * clamp((1.7 - Math.min(ecart(x, z, x + vx * PAUSE.d, z + vz * PAUSE.d, ox, oz), o.i === P.b ? 9 : ecart(fx, fz, fx + vx * PAUSE.d, fz + vz * PAUSE.d, ox, oz))) / 1, 0, 1);
      }
      if (c < mieux) { mieux = c; P.h = h; P.ux = ux; P.uz = uz; P.x = x; P.z = z; P.cote = cote; P.cam = q; P.g = g; }
    }
  }
  return mieux;
}

/**
 * (24/12) Le troisième : celui qui peut les suivre sans passer devant la caméra. Il venait de n'importe où, et traversait le plan en
 * courant, plus grand qu'eux. Vu d'eux (ils avancent, la caméra recule devant eux), son chemin va tout droit de là où il est à sa place,
 * derrière, d'un côté ou de l'autre ; personne ne le peut : ils ne sont que deux.
 */
function troisieme(m, P, eux) {
  const gx = P.uz, gz = -P.ux, vx = sin(P.cam) * PAUSE.d, vz = cos(P.cam) * PAUSE.d; let mieux = Infinity;
  for (const o of eux) for (const l of [P.g * PAUSE.large, -P.g * PAUSE.loin]) {
    const x0 = o.p.x + 0.5 * o.v.x - P.x, z0 = o.p.z + 0.5 * o.v.z - P.z, x1 = l * gx - PAUSE.derriere * P.ux, z1 = l * gz - PAUSE.derriere * P.uz;
    let pres = Infinity; for (let k = 0; k <= 8; k++) pres = Math.min(pres, ecart(0, 0, vx, vz, x0 + ((x1 - x0) * k) / 8, z0 + ((z1 - z0) * k) / 8));
    const loin = hypot(x1 - x0, z1 - z0); if (pres < PAUSE.gene || loin > 9) continue;
    const c = loin + (l * P.g > 0 ? 0 : 0.8); if (c < mieux) { mieux = c; P.c = o.i; P.large = l; }
  }
}

/** Le coup de sifflet de la mi-temps (monde.js). Rend m.mitemps, ou null : la rue, personne debout, ou pas la place. */
export function ouvrirPause(m) {
  m.mitemps = null;
  if (TERRAIN.cle === 'rue') return null;
  const H = m.humains, D = m.score[0] - m.score[1], e = H[0] === H[1] ? (D < 0 ? 1 : 0) : H[0] ? 0 : 1, moi = m.joueurs[placeMoi(m, e)], but = m.marque[e] != null ? m.joueurs[m.marque[e]] : null;
  const siens = m.joueurs.filter((j) => j.e === e && !j.gardien && !j.absent && surPieds(j));
  if (siens.length < 2) return null;
  const A = siens.includes(moi) ? moi : siens.includes(but) ? but : siens[0], d = (j) => hypot(j.p.x + 0.4 * j.v.x - A.p.x, j.p.z + 0.4 * j.v.z - A.p.z);
  const autres = siens.filter((j) => j !== A).sort((p, q) => d(p) - d(q) || p.i - q.i);
  const P = { e, a: A.i, b: autres[0].i, c: -1, large: 0, plan: 'tele', t: 0, tP: 0, fini: false, tF: 0, h: 0, ux: 0, uz: 1, x: 0, z: 0, part: null, cote: 1, cam: 0, g: 1, mene: D === 0 ? 0 : (D > 0) === (e === 0) ? 1 : -1, de: null };
  // (l'un des deux plus proches : celui qui les rejoint sans détour)
  let k = Infinity, Q = null;
  for (const o of autres.slice(0, 2)) { const R = { ...P, b: o.i }, c = placer(m, R); if (c < k) { k = c; Q = R; } }
  if (!Q) return null;
  Object.assign(P, Q); troisieme(m, P, autres.filter((o) => o.i !== P.b));
  m.mitemps = P;
  return P;
}

/** Il est de la scène (monde.js : son intention vient d'ici). */
export const dansPause = (m, j) => { const P = m.mitemps; return !!P && !P.fini && (j.i === P.a || j.i === P.b || j.i === P.c); };

const M0 = { x: 0, z: 0 };
/** Ce que fait l'un des trois à ce pas : rejoindre sa place dans la marche, et la garder. */
export function pasMarcheur(m, j) {
  const P = m.mitemps, it = j.int, A = m.joueurs[P.a], B = m.joueurs[P.b], b = j.i === P.b, c = j.i === P.c;
  if (P.t < PAUSE.souffle || !surPieds(j)) { it.regard = m.balle.p; return; }
  milieuPause(P, m.t, M0);
  // (à gauche d'eux : (uz, -ux) ; le troisième, derrière : on le voit entre eux et un bord de l'image)
  const l = c ? P.large : (b ? 1 : -1) * P.cote * PAUSE.cote, r = c ? PAUSE.derriere : 0;
  const x = M0.x + l * P.uz - r * P.ux - j.p.x, z = M0.z - l * P.ux - r * P.uz - j.p.z, d = hypot(x, z), k = d > 1 ? 1.5 : 1.9;
  const va = P.part != null ? PAUSE.v : 0, vx = P.ux * va + k * x, vz = P.uz * va + k * z, v = hypot(vx, vz), max = j === A ? 2.2 : PAUSE.rejoint;
  if (v > 0.12) { it.dx = vx / v; it.dz = vz / v; it.allure = Math.min(v, max) / CORPS.vTrot; }
  it.souple = true; it.doux = true;
  if (d > 2.4) contourner(m, j, it);
  // (son corps : dans l'axe de la marche ; s'il attend l'autre, vers lui)
  const R = (j.face ??= { x: 0, y: 0, z: 0 }); R.x = j.p.x + 6 * P.ux; R.z = j.p.z + 6 * P.uz; it.regard = R;
  // ses pas s'accordent à ceux de l'autre, sur le même pied ou sur l'autre : deux qui marchent ensemble le font sans y penser
  if (b && d < 0.4 && P.part != null) { let e = (A.phase - B.phase) % 0.5; e -= 0.5 * Math.round(e / 0.5); j.rythme = clamp(1.6 * e, -0.16, 0.16); }
}

/** Où ils regardent, et ce que disent leurs bras ; t : depuis qu'il lui parle. */
function jouer(m, P) {
  const A = m.joueurs[P.a], B = m.joueurs[P.b], C = P.c >= 0 ? m.joueurs[P.c] : null, t = P.de == null ? -1 : m.t - P.de, cs = P.ux, cz = P.uz;
  const devant = (j, d, h) => regarder(j, j.p.x + d * cs, h, j.p.z + d * cz);
  if (t < 0) {
    // (ils se cherchent des yeux)
    if (P.t > PAUSE.souffle) { regarder(A, B.p.x, 1.6, B.p.z); regarder(B, A.p.x, 1.6, A.p.z); }
  } else {
    // il lui parle ; il regarde ce qu'il montre, puis revient à lui
    if (t > 1.95 && t < 2.85) devant(A, 9, 0.9); else regarder(A, B.p.x, 1.62, B.p.z);
    // l'autre regarde l'herbe, puis lui, puis ce qu'il montre, et lui répond
    if (t < 0.5) devant(B, 2.6, 0.2); else if (t > 2.15 && t < 2.95) devant(B, 9, 0.9); else regarder(B, A.p.x, 1.62, A.p.z);
    // (c : le côté de sa main libre, celle qui parle ; l'autre est dans son dos)
    humeur(m, A, 'coteACote', -P.cote, B.i); humeur(m, B, 'ecoute', P.cote);
  }
  if (!C) return;
  // (ceux du bord, de son côté ; puis devant lui)
  if (P.mene < 0) { devant(C, 2.4, 0.1); if (P.t > 0.9) humeur(m, C, 'souffle', P.g); return; }
  if (P.plan !== 'marche') { devant(C, 7, 1.4); return; }
  if (P.tP < 3.2) regarder(C, C.p.x + 5 * cs + 6 * P.g * cz, 1.5, C.p.z + 5 * cz - 6 * P.g * cs); else devant(C, 7, 1.4);
  humeur(m, C, 'applaudit', P.g);
}

/** Personne ne passe entre eux et la caméra, ni maintenant ni dans la seconde qui vient. */
function champLibre(m, P) {
  const vx = sin(P.cam) * PAUSE.d, vz = cos(P.cam) * PAUSE.d;
  for (const o of m.joueurs) {
    if (o.absent || o.i === P.a || o.i === P.b) continue;
    for (const h of [0, 0.5, 1]) { milieuPause(P, m.t + h, M0); if (ecart(M0.x, M0.z, M0.x + vx, M0.z + vz, o.p.x + h * o.v.x, o.p.z + h * o.v.z) < PAUSE.gene) return false; }
  }
  return true;
}

function finir(m, P) {
  P.fini = true; P.tF = 0;
  for (const i of [P.a, P.b, P.c]) if (i >= 0) { const j = m.joueurs[i]; j.yeux = null; j.serre = null; j.serreQui = null; humeur(m, j, null); }
}

/** Un pas de la mi-temps (monde.js, avant les intentions). */
export function pasPause(m) {
  const P = m.mitemps; if (!P) return;
  if (P.fini) { P.tF += PAS; return; }
  P.t += PAS; P.tP += PAS;
  const A = m.joueurs[P.a], B = m.joueurs[P.b], debout = surPieds(A) && surPieds(B);
  if (P.part == null) {
    // (il part quand il a fini de freiner et qu'il est dans l'axe ; l'autre le rattrape)
    if (P.t > PAUSE.souffle + 0.15 && debout && hypot(A.p.x - (P.x - P.cote * PAUSE.cote * P.uz), A.p.z - (P.z + P.cote * PAUSE.cote * P.ux)) < 0.7) P.part = m.t;
  }
  const d = hypot(A.p.x - B.p.x, A.p.z - B.p.z);
  if (P.part != null && d < 1.3) { A.serre = B.serre = PAUSE.serre; A.serreQui = B.i; B.serreQui = A.i; }
  if (P.de == null && P.plan === 'marche' && d < PAUSE.parle) P.de = m.t;
  jouer(m, P);
  if (P.plan === 'tele') {
    // (côte à côte, de face, et personne entre eux et la caméra ; passé un moment, il suffit qu'il arrive, de face)
    const prets = P.part != null && debout && P.t > PAUSE.tele && d < (P.t > PAUSE.attend ? 2.6 : PAUSE.pres) && cos(A.cap - P.h) > PAUSE.face && cos(B.cap - P.h) > PAUSE.face;
    if (prets && (P.t > PAUSE.attend || champLibre(m, P))) { P.plan = 'marche'; P.tP = 0; }
    else if (P.t > PAUSE.attend + 0.7) finir(m, P); // (l'un des deux est resté au sol, ou trop loin : pas de scène, le tableau)
  } else if (P.tP > PAUSE.plan) finir(m, P);
}

/** Les autres laissent la place : à la caméra, et à ceux qu'elle filme. */
export function laisserPasser(m, j) {
  const P = m.mitemps; if (!P || P.fini || j.gardien) return;
  milieuPause(P, m.t, M0);
  ecarter(j, M0.x + sin(P.cam) * PAUSE.d, M0.z + cos(P.cam) * PAUSE.d, M0);
}

/** Un joueur en a assez vu (sim/effectif.js, ordonner) : le tableau. */
export function passerPause(m) { const P = m.mitemps; if (P && !P.fini && P.t > PAUSE.passe) finir(m, P); }

/** Le jeu reprend (monde.js) : plus rien de la mi-temps. */
export function fermerPause(m) { if (!m.mitemps) return; if (!m.mitemps.fini) finir(m, m.mitemps); m.mitemps = null; }
