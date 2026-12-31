// Le plan de coupe (23/12, Bola : « un jeu triple A, avec des animations similaires à FC Mobile et à FIFA 27 ») : après une occasion
// manquée ou un bel arrêt, la télé montre un visage, puis le jeu reprend. Avant, une frappe à côté ne durait que sept dixièmes de
// seconde : la balle sautait de derrière la barrière aux gants du gardien, et celui qui venait de tirer repartait en courant.
//
//   1. la balle est dehors : la caméra de la télé la suit encore un instant (PLAN.tele) ;
//   2. une coupe : de près, celui qui vient de la manquer finit de freiner et fait quelques pas, les mains sur la tête, les yeux au ciel
//      ou un bras qui jette tout ; ou le gardien qui vient de la sortir, le poing serré (rendu/gardien-humeurs.js) ;
//   3. une coupe encore : la balle est dans les gants du gardien, debout au milieu de son but, ou au point de corner, et chacun est à sa
//      place (25/12 : monde.js, installer). Le jeu reprend. Le corner attend la fin du plan : celui qu'on vient de voir peut le tirer.
//
// Pas à chaque fois : seulement une vraie occasion (tout près du cadre, ou de tout près), et jamais deux plans à moins de PLAN.repos s.
// Une touche le passe, comme la fête du but ; elle ne sert alors qu'à ça (pasCoupe). L'horloge du match attend. Dans la rue, rien : la
// balle n'y sort pas.
//
// (31/12) Et un troisième, après une faute : celui qui l'a fait tomber le relève (genre « main », avec : l'autre ; sim/main-tendue.js).
//
// m.coupe : { genre: 'rate' | 'arret', j, e, t0, de, a (le plan : de quand à quand), vers { x, y, z } (ce qu'il regarde d'abord), sol { x, y, z }
// (puis l'herbe devant lui), dx, dz (où il marche ; 0, 0 : il reste là), fx, fz (là où il finit), cx, cz, cam, h, cote (la caméra : sa
// place, d'où elle le voit, sa hauteur, le côté de l'image où il se tient), u }. m.tirVu : la dernière frappe { e, t0, j, x, z }, gardée après un arrêt.
//
// Pur : ni three, ni DOM ; les maths de maths.js (en ligne, les deux appareils voient le même plan).
import { BUT_DL, BUT_H, BX, BZ, CORPS, LB, TERRAIN, butDe } from './constantes.js';
import { clamp, enrouler } from './corps.js';
import { intentionVide } from './ia.js';
import { LIEUX } from './lieux.js';
import { atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180;

/** Les réglages (s, m, m/s). */
export const PLAN = {
  tele: 0.55,        // la télé suit encore la balle
  plan: 1.8,         // puis le plan ; celui d'un gardien, un peu plus long : il se relève d'abord
  gardien: 2.1,
  repos: 12,         // entre deux plans
  tir: 2.6,          // au plus, entre la frappe et la sortie
  pres: 1.7,         // une occasion : passée à moins de ça du cadre…
  loin: 9,           // … ou frappée d'aussi près
  passe: 0.25,       // on peut le passer à partir de là
  sort: 0.1,         // il se ferme
  freine: 0.42, v: 1.15, marche: 1.8, // il s'arrête, puis quelques pas
  d: 4.2,            // la caméra, d'où il finit
};
/** Ce que font ses bras (rendu/gestuelle.js) : les mains sur la tête, les yeux au ciel, un bras qui jette tout, « à ça près », le visage dans les mains. */
const RATE = ['tete', 'cielRate', 'depit', 'aCa', 'visage'];
/**
 * (25/12, un match entier au pouce) Jamais une des deux dernières du match : on revoyait les mains sur la tête à vingt secondes d'intervalle. Servi par l'un
 * des siens (dans les 5 s), une fois sur trois, le pouce levé vers lui. Rend l'humeur de j ; C.qui : celui qu'il remercie.
 */
function reagir(m, j, C) {
  const R = m.rng.fetes, vues = (m.coupeVues ??= []), P = m.passeur?.[j.e], q = P && P.j !== j.i && m.t - P.t < 5 ? m.joueurs[P.j] : null, t0 = m.t + 0.12 + 0.2 * R.u(), c = R.u() < 0.5 ? 1 : -1, L = RATE.filter((n) => !vues.includes(n));
  let nom = L[Math.floor(R.u() * L.length) % L.length], vers = null, cote = c;
  if (q && !q.absent && !vues.includes('merci') && R.u() < 0.34) {
    const dx = q.p.x - C.fx, dz = q.p.z - C.fz, l = hypot(dx, dz) || 1, devant = (dx * C.dx + dz * C.dz) / l;
    if (devant > -0.2) { nom = 'merci'; vers = { x: dx / l, y: 0, z: dz / l }; cote = dx * C.dz - dz * C.dx >= 0 ? 1 : -1; C.qui = q.i; } // (devant lui ou de côté ; le bras de ce côté-là)
  }
  m.coupeVues = [nom, vues[0]];
  return { nom, t0, c: cote, i: null, vers };
}
/** Le soleil des lieux en plein air (lieux.js), vu d'en haut (rendu/lumiere.js) : un visage tourné par là est éclairé. */
export const SOLEIL = { x: 0.56, z: -0.83 };

/** La distance de (px, pz) au segment qui va de (ax, az) à (bx, bz). */
export const ecart = (ax, az, bx, bz, px, pz) => {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, u = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1);
  return hypot(ax + dx * u - px, az + dz * u - pz);
};
/** Une caméra tient là : sur le terrain, ou juste derrière la ligne de but, mais ni dans les filets ni à travers eux. */
export const tientLa = (x, z) => Math.abs(x) < BX - 0.4 && Math.abs(z) < BZ - 0.6 && (Math.abs(z) < LB - 0.5 || Math.abs(x) > BUT_DL + 1.6);

/** Où il marche et d'où on le regarde : la direction, l'angle et le côté les moins gênés. Faux s'il n'y a pas la place. */
function placer(m, C, j) {
  const gardien = j.gardien, s = hypot(j.v.x, j.v.z), dehors = !!LIEUX[m.terrain]?.soleil, zb = butDe(1 - j.e);
  // (le gardien reste sur sa ligne, face au terrain ; l'autre finit de freiner, puis repart où il va)
  const cap = gardien ? (butDe(j.e) > 0 ? Math.PI : 0) : s > 1 ? atan2(j.v.x, j.v.z) : j.cap;
  const x0 = j.p.x + (gardien ? 0 : j.v.x * 0.26), z0 = j.p.z + (gardien ? 0 : j.v.z * 0.26), marche = gardien ? 0 : PLAN.marche;
  let mieux = Infinity;
  for (let k = 0; k < 24; k++) {
    const h = (k * Math.PI) / 12, ux = sin(h), uz = cos(h), fx = x0 + ux * marche, fz = z0 + uz * marche, tourne = Math.abs(enrouler(h - cap)) / Math.PI;
    if (gardien ? tourne > 0.34 : Math.abs(fx) > BX - 1 || Math.abs(fz) > LB - 0.6) continue;
    let c0 = (gardien ? 0.8 : 0.5) * tourne;
    for (const o of m.joueurs) if (marche && o !== j && !o.absent) c0 += 0.7 * clamp((1.4 - ecart(x0, z0, fx, fz, o.p.x, o.p.z)) / 0.8, 0, 1);
    if (c0 >= mieux) continue;
    // (jamais tout à fait de face : de trois quarts)
    for (const a of [20, 36, 52]) for (const g of [1, -1]) {
      const b = h + g * a * DEG, vx = sin(b), vz = cos(b), cx = fx + vx * PLAN.d, cz = fz + vz * PLAN.d;
      if (!tientLa(cx, cz)) continue;
      let c = c0 + 0.002 * a + 0.12 * m.rng.fetes.u();
      for (const o of m.joueurs) if (o !== j && !o.absent) c += 0.8 * clamp((1.3 - ecart(cx, cz, fx, fz, o.p.x, o.p.z)) / 0.8, 0, 1) + 0.4 * clamp((0.9 - ecart(cx, cz, x0, z0, o.p.x, o.p.z)) / 0.6, 0, 1);
      if (dehors) c += 0.5 * (0.5 - 0.5 * (vx * SOLEIL.x + vz * SOLEIL.z));
      // (le but qu'il a manqué, derrière lui)
      if (!gardien) { const gz = fz - zb, gl = hypot(fx, gz) || 1; c += 0.14 * (0.5 - 0.5 * (vx * fx + vz * gz) / gl); }
      if (c < mieux) { mieux = c; C.dx = marche ? ux : 0; C.dz = marche ? uz : 0; C.fx = fx; C.fz = fz; C.cx = cx; C.cz = cz; C.cam = b; }
    }
  }
  if (mieux === Infinity) return false;
  // (de l'air devant lui : il marche vers la gauche de l'image, il se tient à droite, et l'inverse)
  C.cote = (marche ? C.dz * sin(C.cam) - C.dx * cos(C.cam) : C.u - 0.5) >= 0 ? 1 : -1;
  return true;
}

const filmable = (j) => !!j && !j.absent && (j.gardien || (j.mode !== 'sol' && j.mode !== 'releve' && j.g?.donnees?.tombe == null));

/** La balle vient de sortir (monde.js, horsJeu) : un plan de coupe, s'il y a de quoi. Rend s'il s'ouvre. */
export function ouvrirCoupe(m, H) {
  const T = m.tirVu, b = m.balle, R = m.rng.fetes;
  if (TERRAIN.cle === 'rue' || H.genre === 'touche' || !T || m.t - T.t0 > PLAN.tir || m.t - (m.coupeT ?? -99) < PLAN.repos) return false;
  const def = H.genre === 'corner' ? 1 - H.e : H.e, tireur = m.joueurs[T.j], d = b.dernier != null ? m.joueurs[b.dernier] : null;
  if (T.e === def) return false;
  let j = tireur, genre = 'rate';
  if (H.genre === 'corner') {
    if (!d?.gardien || b.dernierT < T.t0) return false; // (déviée par un corps : rien à voir)
    genre = 'arret'; if (R.u() < 0.62 || !filmable(tireur)) j = d;
  } else {
    const cadre = hypot(Math.max(0, Math.abs(b.p.x) - BUT_DL), Math.max(0, b.p.y - BUT_H));
    if (cadre > PLAN.pres && hypot(T.x, T.z - butDe(def)) > PLAN.loin) return false;
  }
  if (!filmable(j)) return false;
  const C = { genre, j: j.i, e: j.e, t0: m.t, de: m.t + PLAN.tele, a: m.t + PLAN.tele + (j.gardien ? PLAN.gardien : PLAN.plan), dx: 0, dz: 0, fx: j.p.x, fz: j.p.z, cx: 0, cz: 0, cam: 0, h: j.gardien ? 1.15 : 1.4, cote: 1, u: R.u() };
  if (!placer(m, C, j)) return false;
  C.vers = j.gardien ? { x: j.p.x + (C.cx - j.p.x) * 0.6, y: 1.5, z: C.cz } : { x: b.p.x, y: 1.2, z: b.p.z };
  C.sol = { x: C.fx + C.dx * 2.6, y: 0, z: C.fz + C.dz * 2.6 };
  if (!j.gardien) j.humeur = reagir(m, j, C);
  m.coupe = C;
  return true;
}

/** Ce que fait celui qu'on filme : il suit la balle des yeux, freine, puis marche, la tête basse. Le gardien reste sur sa ligne. */
export function pasFilme(m, j) {
  const C = m.coupe, it = intentionVide(j.int), t = m.t - C.t0;
  it.regard = C.vers;
  if (j.gardien || t < PLAN.freine) return;
  const q = C.qui != null && t < PLAN.tele + 1.5 ? m.joueurs[C.qui] : null; // (celui qu'il remercie, avant de baisser les yeux)
  const reste = (C.fx - j.p.x) * C.dx + (C.fz - j.p.z) * C.dz;
  it.dx = C.dx; it.dz = C.dz; it.allure = (PLAN.v / CORPS.vTrot) * clamp((reste + 0.5) / 0.6, 0, 1); it.regard = q ? q.p : C.sol;
}

/** Personne ne passe devant l'objectif tant que la télé en filme un autre. */
export function laisserVoir(m, j) { const C = m.coupe; if (C && C.j !== j.i) ecarter(j, C.cx, C.cz, m.joueurs[C.j].p); }
/**
 * Il contourne le couloir qui va de la caméra (cx, cz) à ce qu'elle montre (q), 1,1 m de part et d'autre, ou attend au bord ; s'il y est, il
 * en sort. Sur son intention, déjà choisie.
 */
export function ecarter(j, cx, cz, q) {
  const it = j.int, dx = q.x - cx, dz = q.z - cz, D = hypot(dx, dz) || 1, ux = dx / D, uz = dz / D;
  const rx = j.p.x - cx, rz = j.p.z - cz, u = rx * ux + rz * uz, s = rx * uz - rz * ux, c = s >= 0 ? 1 : -1;
  if (u < -0.5 || u > D + 0.4) return;
  const bord = Math.abs(s) - 1.1;
  if (bord > 0.6) return;
  // (ce qu'il veut, en travers : vers le couloir, de moins en moins en approchant ; dedans, vers le bord)
  const a = it.allure ?? 0, vx = (it.dx ?? 0) * a, vz = (it.dz ?? 0) * a, vers = c * (vx * uz - vz * ux), min = bord < 0 ? clamp(0.18 - bord, 0.18, 0.6) : -bord / 0.6;
  if (vers >= min) return;
  const k = (min - vers) * c, nx = vx + k * uz, nz = vz - k * ux, l = hypot(nx, nz);
  it.sprint = 0; it.allure = Math.min(1, l);
  if (l > 1e-4) { it.dx = nx / l; it.dz = nz / l; }
}

/** On passe le plan (une touche, ou un ordre de la partie en ligne) ; pas avant de l'avoir vu commencer. */
export function passerCoupe(m) { const C = m.coupe; if (C && m.t > C.de + PLAN.passe) C.a = Math.min(C.a, m.t + PLAN.sort); }

/** Le plan est fini : il redevient un joueur comme les autres. */
export function fermerCoupe(m) {
  const C = m.coupe; if (!C) return;
  m.coupe = null; m.coupeT = m.t;
  if (!m.joueurs[C.j].gardien) m.joueurs[C.j].humeur = null;
  if (C.avec != null) for (const i of [C.j, C.avec]) { const j = m.joueurs[i]; j.yeux = j.tient = null; } // (31/12) la main tendue : ils se lâchent (sim/main-tendue.js)
}

/** Un pas du plan (monde.js) : la touche d'un humain le passe. Rend vrai tant qu'il dure. */
export function pasCoupe(m, entrees) {
  const C = m.coupe; if (!C) return false;
  for (const e of [0, 1]) if (m.humains[e] && entrees?.[e]?.action) passerCoupe(m);
  if (m.t < C.a) return true;
  fermerCoupe(m);
  return false;
}
