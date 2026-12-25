// Les caméras du ralenti, et celui qui choisit entre elles (25/12/2026). Sans three ni DOM, comme ralenti.js.
//
// Soixante buts mesurés, et quatre matchs relus à côté de FC Mobile et d'une vraie télé : les plans se jouaient à tour de rôle, sans regarder. Derrière
// le buteur, la balle sortait du cadre trois secondes sur quatre et ses jambes étaient coupées ; dans le but, le dos du gardien prenait l'image ; au
// sol, une seconde d'herbe vide. Le tampon sait tout d'avance, comme un réalisateur qui a déjà vu l'action : il essaie donc chaque caméra à blanc, et
// en garde deux, une pour la frappe, une pour la balle qui entre, où l'on voit la balle et le buteur, de près, sans personne devant (realiser).
//
// Le temps suit l'action (temps de chaque plan : [instant, vitesse]) : vite pendant l'élan, presque arrêté quand le pied touche la balle, puis quand
// elle passe la ligne. Le ralenti dure cinq secondes au lieu de huit. Les deux durées ne dépendent que du but, pas des caméras : en ligne, les deux
// écrans finissent ensemble, même s'ils n'ont pas choisi les mêmes.
//
// Repère du jeu. s = le côté du but marqué ; F = l'instant de la frappe, en s, le but étant à 0. info : { zBut (la ligne du but marqué), xBut (où elle
// l'a passée), buteur { x, z } (au moment du but), j (qui), tir { x, z, t } (d'où et quand il a frappé), geste (une reprise en l'air : t, hb, c,
// vient), cible { x, z, y } (où il est à cette image, y : son bassin), lui(t) et balle(t) (où ils sont à chaque instant), plafond (m, en salle) }.

import { BALLON, butDe } from '../sim/constantes.js';

const RAD = Math.PI / 180;
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

// ─────────────────────────── le but ───────────────────────────
/** Ce qu'il faut retenir d'une frappe (l'événement « frappe ») au cas où elle irait au fond : qui, d'où, quand, et son geste si c'est une reprise en l'air. */
export function retenirTir(m, j) {
  const J = m.joueurs[j], D = J.g?.donnees;
  return { j, x: J.p.x, z: J.p.z, t: m.t, geste: D?.rep ? { hb: D.hb, vient: D.hb + D.c * D.delta, c: D.c, sol: D.tombe != null } : null };
}
/**
 * Le but que l'équipe e vient de marquer : on revoit la touche qui l'a envoyée au fond. La frappe, même si le gardien ou un défenseur l'a déviée
 * depuis ; mais un rebond repris, ou une balle poussée par un partenaire, c'est cette touche-là. Un but contre son camp : celui qui l'a mis dedans.
 */
export function decrireBut(m, e, marqueur, tir, plafond = 0) {
  const b = m.balle, d = b.dernier ?? marqueur, sien = m.joueurs[d].e === e;
  const D = tir && m.t - tir.t < 2.4 && m.joueurs[tir.j].e === e && (!sien || (d === tir.j && b.dernierT - tir.t < 0.3)) ? tir : null;
  const j = D?.j ?? d, P = m.joueurs[j].p, t = (D?.t ?? b.dernierT) - m.t;
  return { zBut: butDe(1 - e), xBut: b.p.x, buteur: { x: P.x, z: P.z }, j, e, plafond, cible: { x: P.x, z: P.z }, tir: { x: D?.x ?? P.x, z: D?.z ?? P.z, t }, geste: D?.geste ? { ...D.geste, t } : null };
}

// ─────────────────────────── le temps ───────────────────────────
/** L'instant de la frappe, avant le but : le vrai (info.tir.t), sinon une balle poussée au fond. */
export const instantTir = (info) => borne(info?.tir?.t ?? info?.geste?.t ?? -0.35, -2.4, -0.02);
/** Le plan de la frappe : l'élan, le pied, et la balle qui part. */
export const tempsFrappe = (F) => { const a = Math.max(F + 0.32, Math.min(F + 0.6, 0.1)); return { de: F - 0.95, a, temps: [[F - 0.95, 0.9], [F - 0.36, 0.66], [F - 0.13, 0.3], [F + 0.1, 0.3], [Math.min(a, F + 0.3), 0.6], [a + 0.01, 0.6]] }; };
/** Le plan du but : elle vient, elle entre, le filet se tend, chacun comprend. */
export const tempsBut = (F) => { const de = borne(F - 0.28, -1.2, -0.5); return { de, a: 0.66, temps: [[de, 0.72], [-0.27, 0.56], [-0.08, 0.32], [0.18, 0.32], [0.42, 0.62], [0.66, 0.72]] }; };

/** La vitesse d'un plan à l'instant t (s après le but). */
export function allure(plan, t) {
  const K = plan.temps; if (!K) return plan.vitesse;
  if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (t < K[i][0]) return K[i - 1][1] + ((K[i][1] - K[i - 1][1]) * (t - K[i - 1][0])) / (K[i][0] - K[i - 1][0]);
  return K[K.length - 1][1];
}

// ─────────────────────────── les caméras ───────────────────────────
/** Le flou de l'arrière-plan de chaque plan : le rayon d'un point à l'infini, en part de la hauteur de l'image. */
export const FLOU_PLAN = { geste: 0.0036, epaule: 0.0014, face: 0.0014, cote: 0.0014 };
/**
 * Les fiches : l'angle vertical sur un écran couché (large ; debout, c'est moitié plus) ; l'axe d'où elles regardent (deux plans de suite ne se
 * ressemblent pas) ; leurs places possibles (cotes : ± un côté, ou un angle en degrés) ; ce qu'elles coûtent d'avance, pour la frappe et pour le but.
 */
export const CAMERAS = {
  epaule: { axe: 'dos', large: 38, cotes: [1, -1], aime: [0, 0] },                 // derrière l'épaule du buteur, tout son corps, le but au fond
  face: { axe: 'but', large: 27, cotes: [1, -1], aime: [-0.05, 0] },                  // au-dessus de la barre : il arrive de face, par-dessus le gardien
  geste: { axe: 'geste', large: 31, cotes: [72, -72, 98, -98, 48, 124], aime: [-0.12, 0] }, // une reprise en l'air, de tout près
  cote: { axe: 'cote', large: 26, cotes: [1, -1], aime: [0.07, 0.05] },            // au bord du terrain, à mi-chemin : tout le tir d'un coup
  poteau: { axe: 'ligne', large: 38, cotes: [1, -1], aime: [0, 0] },               // au ras du sol, à côté du but : la balle et le filet de profil
  filet: { axe: 'but', large: 54, cotes: [1, -1], aime: [0, -0.06] },                 // dans le but, dans un coin : la balle entre sous ses yeux
  grue: { axe: 'haut', large: 32, cotes: [1, -1], aime: [0.22, 0.22] },            // de haut, derrière le tireur
  cube: { axe: 'haut', large: 30, cotes: [0], aime: [0.24, 0.24] },                // à la verticale, le but en haut de l'image
};
/** Ce que chacune peut montrer : le geste, ou la balle qui entre. */
const FRAPPE = ['epaule', 'face', 'cote', 'grue'], GESTE = ['geste', 'cote', 'epaule', 'face'], ENTREE = ['poteau', 'filet', 'cote', 'grue', 'cube'];
/** L'angle vertical (degrés) de la caméra d'un plan, selon l'écran. */
export const fovPlan = (c, large) => (large ? c.large : c.debout);

const M = { x: 0, z: 0 }, S = { x: 0, y: 0, z: 0 };
/** L'angle qui montre h mètres au-dessus et au-dessous de ce qu'on vise, à la distance d. */
const cadre = (h, d, min, max) => borne((2 * Math.atan(h / Math.max(0.5, d))) / RAD, min, max);
/** Où est le buteur à l'instant t, lissé autour de lui (le film est connu d'avance : aucun retard, aucun à-coup) ; après la frappe, la caméra ne le suit plus. */
function porter(info, t, F, out) {
  const D = info.tir ?? info.buteur; if (!info.lui) { out.x = D.x; out.z = D.z; return out; }
  let x = 0, z = 0, n = 0;
  for (let k = -3; k <= 3; k++) { const p = info.lui(Math.min(t + k * 0.07, F + 0.12)); if (!p) continue; const w = 4 - Math.abs(k); x += p.x * w; z += p.z * w; n += w; }
  out.x = n ? x / n : D.x; out.z = n ? z / n : D.z; return out;
}
/** La balle de la même façon : l'opérateur l'a déjà vue partir, il l'accompagne au lieu de courir après (pas : s de jeu entre deux des neuf instants lissés). */
function accompagner(info, t, balle, pas, out) {
  if (!info.balle) { out.x = balle.x; out.y = balle.y; out.z = balle.z; return out; }
  out.x = out.y = out.z = 0;
  for (let k = -4; k <= 4; k++) { const p = info.balle(t + k * pas), w = (5 - Math.abs(k)) / 25; out.x += p.x * w; out.y += p.y * w; out.z += p.z * w; }
  return out;
}
/** Pas plus que max, sans coup d'arrêt : le regard ralentit sur les r derniers mètres. */
const auPlus = (x, max, r) => (x <= max - r ? x : x >= max + r ? max : max - (max + r - x) ** 2 / (4 * r));
/** Dans l'enceinte, à 40 cm des panneaux. */
function dedans(p) { p.x = borne(p.x, -9.6, 9.6); if (Math.abs(p.z) > 15.6) p.z = Math.sign(p.z) * 15.6; }

/** La caméra d'un plan (posée dans c : pos, regard, large, debout, net, flou), à l'instant t (s après le but) ; balle : où elle est à cette image. */
export function cameraPlan(c, plan, info, balle, dt, premier, t = 0) {
  const s = Math.sign(info.zBut) || 1, C = CAMERAS[plan.nom], q = plan.cote || 1, F = instantTir(info), T = info.tir ?? info.buteur, zB = info.zBut;
  const pos = (c.pos ??= { x: 0, y: 0, z: 0 }), regard = (c.regard ??= { x: 0, y: 0, z: 0 });
  accompagner(info, t, balle, allure(plan, t) * 0.13, S); // (± une demi-seconde à l'écran, quelle que soit la vitesse du film)
  const reste = Math.max(0, (zB - S.z) * s); // (m : ce qu'il lui reste jusqu'à la ligne)
  c.large = C.large; c.dehors = c.grille = false;
  if (plan.nom === 'epaule') {
    // derrière lui, dans l'axe de sa frappe, à hauteur d'épaule, assez loin pour voir ses pieds et la balle ; il part, elle reste et la suit des yeux
    const dx = info.xBut - T.x, dz = zB + s * 0.4 - T.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; porter(info, t, F, M);
    const d = 4.1 - 0.5 * lisse((t - F + 0.5) / 1.1), lat = q * 1.35;
    pos.x = M.x - ux * d + uz * lat; pos.z = M.z - uz * d - ux * lat; pos.y = 1.5; dedans(pos);
    const w = 0.8 * lisse((t - F + 0.06) / 0.34), ax = M.x + ux * 2.2, az = M.z + uz * 2.2;
    regard.x = ax + (S.x - ax) * w; regard.z = az + (S.z - az) * w; regard.y = 0.82 + (borne(S.y, 0.6, 1.7) - 0.82) * w;
  } else if (plan.nom === 'face') {
    // au-dessus de la barre : le buteur arrive de face, le gardien passe dessous ; elle reste sur lui, et baisse les yeux quand la balle vient
    porter(info, t, F, M); const w = 0.35 * lisse((t - F) / 0.4);
    pos.x = q * 1.05; pos.y = 2.5; pos.z = zB + s * 0.12;
    regard.x = M.x + (S.x - M.x) * w; regard.z = M.z + (S.z - M.z) * w; regard.z = zB + s * auPlus((regard.z - zB) * s, -3, 1.5); regard.y = 0.95;
    c.large = cadre(1.9, Math.hypot(T.x - pos.x, T.z - pos.z), 17, 33);
  } else if (plan.nom === 'geste') {
    // le geste en pied, à hauteur de hanche, de trois quarts ou de profil : on voit le contact ; la caméra le suit s'il retombe, et tourne à peine
    const G = info.geste, K = info.cible ?? info.buteur, d = 4.3, y = K.y ?? 0.95;
    if (premier || c.angle == null) { c.angle = G.hb + (q > 0 ? 1 : -1) * G.c * Math.abs(q) * RAD; c.cx = K.x; c.cz = K.z; c.cy = y; }
    else { const k = 1 - Math.exp(-dt * 4); c.cx += (K.x - c.cx) * k; c.cz += (K.z - c.cz) * k; c.cy += (y - c.cy) * k; c.angle += dt * 0.07; }
    pos.x = c.cx + Math.sin(c.angle) * d; pos.y = 0.9; pos.z = c.cz + Math.cos(c.angle) * d;
    c.dehors = Math.abs(pos.x) > 9.4 || Math.abs(pos.z) > 14.4 || Math.abs(Math.atan2(Math.sin(c.angle - G.vient), Math.cos(c.angle - G.vient))) < 26 * RAD; // (ni dans le but, ni dans l'axe de la balle)
    regard.x = c.cx; regard.y = 0.42 + 0.68 * c.cy; regard.z = c.cz;
  } else if (plan.nom === 'poteau') {
    // à côté du but, presque sur la ligne, à hauteur de hanche : la frappe vient, le filet se tend de profil
    pos.x = q * 4.7; pos.y = 1.05; pos.z = zB - s * 0.7;
    regard.x = S.x; regard.y = 0.5 + 0.5 * borne(S.y, 0.2, 1.8); regard.z = zB + s * auPlus((S.z - zB) * s, 0.35, 1.6);
    c.large = cadre(1.75, Math.hypot(S.x - pos.x, S.z - pos.z), 26, 40); // (elle est serrée sur le tireur, et s'ouvre quand la balle arrive)
  } else if (plan.nom === 'filet') {
    // posée dans un coin du but, sous le toit du filet, à l'opposé de là où la balle entre. Elle est presque fixe, comme une vraie : au grand angle,
    // elle glisse du terrain vers le poteau d'en face quand la balle arrive (a : 0, l'autre côté du filet ; 90°, le terrain)
    pos.x = q * 1.16; pos.y = 1.22; pos.z = zB + s * 0.46;
    const a = (58 - 31 * lisse((t + 0.36) / 0.52)) * RAD;
    regard.x = pos.x - q * Math.cos(a) * 3; regard.y = 0.72; regard.z = pos.z - s * Math.sin(a) * 3;
    c.dehors = info.xBut * q > 0.3; // (de l'autre côté, elle la prendrait en plein objectif)
    c.grille = reste > 0.2 && Math.abs(pos.x + ((balle.x - pos.x) * 0.46) / (Math.max(0, (zB - balle.z) * s) + 0.46)) > 1.32; // (elle la verrait à travers le poteau et les mailles du côté)
  } else if (plan.nom === 'cote') {
    // au bord du terrain, à mi-chemin : le buteur au tiers de l'image, puis le tir qui passe devant, puis le filet
    const mz = (T.z + zB) / 2, w = lisse((t - F + 0.1) / 0.3);
    pos.x = q * borne(q * T.x + 5.8, 6.4, 9.2); pos.y = 0.95; pos.z = borne(mz, -13.4, 13.4); porter(info, t, F, M);
    const ax = M.x, az = M.z + s * 0.9; // (24/12 : elle lève les yeux avec une balle haute ; sur une tête, elle ne montrait que des genoux)
    regard.x = ax + (S.x - ax) * w; regard.z = az + (zB + s * auPlus((S.z - zB) * s + 0.6, 0.45, 1.6) - az) * w; regard.y = 0.9 + 0.4 * borne(S.y - 0.6, 0, 1.7);
    c.large = cadre(1.7, Math.hypot(regard.x - pos.x, regard.z - pos.z), 19, 31);
  } else if (plan.nom === 'grue') {
    // de haut, derrière le tireur, sur le côté : tout le camp, le tir qui file vers le but
    pos.x = q * borne(q * T.x + 2.6, 2.2, 7); pos.y = Math.min(8.2, info.plafond || 99); pos.z = borne(T.z - s * 6.8, -15.4, 15.4);
    const az = zB - s * Math.max(2.4, Math.abs(zB - T.z) * 0.46); regard.x = S.x * 0.6 + T.x * 0.15; regard.y = 0; regard.z = az + (S.z - az) * 0.35;
  } else {
    // à la verticale (le cube, ou un drone) : la ligne de but bien droite, en haut de l'image
    pos.x = regard.x = borne(S.x * 0.8, -5, 5); pos.y = 10.5; pos.z = zB - s * (1.9 + reste * 0.5); regard.y = 0; regard.z = pos.z + s * 1.2;
  }
  c.debout = Math.min(66, c.large * 1.5);
  // la mise au point : le buteur (la frappe), la balle au ras du sol ; vus de haut ou du but, tout est net
  c.net = plan.nom === 'geste' ? Math.hypot(pos.x - regard.x, pos.z - regard.z) + 0.5
    : plan.nom === 'epaule' || plan.nom === 'cote' ? Math.max(5.5, Math.hypot(pos.x - S.x, pos.z - S.z) + 0.9)
      : plan.nom === 'face' ? Math.hypot(pos.x - regard.x, pos.z - regard.z) + 1.5 : 0;
  c.flou = FLOU_PLAN[plan.nom] ?? 0;
  return c;
}

// ─────────────────────────── le réalisateur ───────────────────────────
// Ce que coûte une image (à l'échelle d'un plan : 1 = tout du long)
const COUT = { balle: 1.3, cachee: 0.7, buteur: 0.9, derriere: 0.6, dos: 2.6, vide: 0.8, petit: 0.55, coupe: 0.5, loin: 3, grille: 0.6, fouet: 0.5, dehors: 3, memeAxe: 0.3, deja: 0.12 };
const N = 22, PRES = 3.4; // (images essayées par plan ; m : un corps plus près que ça prend de la place)
const PROJ = { x: 0, y: 0, d: 0 };
/** Où tombe un point dans l'image de c (−1 à 1), et à quelle distance devant elle. */
export function projeter(c, v, x, y, z, out = PROJ) {
  const P = c.pos, fx = c.regard.x - P.x, fy = c.regard.y - P.y, fz = c.regard.z - P.z, l = Math.hypot(fx, fy, fz) || 1, h = Math.hypot(fx, fz) || 1e-6;
  const a = x - P.x, b = y - P.y, e = z - P.z, d = (a * fx + b * fy + e * fz) / l; // (à droite de l'image : (−fz, fx))
  out.d = d; out.x = d > 0.05 ? (e * fx - a * fz) / h / (d * v.x) : 9; out.y = d > 0.05 ? (b * h - ((a * fx + e * fz) / h) * fy) / l / (d * v.y) : 9;
  return out;
}
const dansLe = (p, m = 0.94) => p.d > 0.2 && Math.abs(p.x) < m && Math.abs(p.y) < m;
/** Un corps (autre que moi) est-il entre la caméra et ce point ? */
function masque(c, corps, x, y, z, moi) {
  const P = c.pos, dx = x - P.x, dz = z - P.z, D = Math.hypot(dx, dz) || 1;
  for (let k = 0; k < corps.length; k++) {
    const b = corps[k]; if (!b || k === moi) continue;
    const u = ((b.x - P.x) * dx + (b.z - P.z) * dz) / (D * D); if (u < 0.02 || u * D > D - 0.3) continue;
    const debout = (b.y ?? 0.93) > 0.7, e = Math.abs((b.x - P.x) * dz - (b.z - P.z) * dx) / D;
    if (e < (debout ? 0.23 : 0.5) && P.y + (y - P.y) * u < (debout ? 1.78 : 0.55)) return true;
  }
  return false;
}
/** Le film d'un moment (W : de, a, temps), en N images : l'instant, sa vitesse, la balle, les corps. */
function images(W, lire, tBut) {
  return Array.from({ length: N }, (_, k) => { const t = W.de + ((W.a - W.de) * k) / (N - 1), I = lire(tBut + t); return { t, v: allure(W, t), balle: I.balle, corps: I.corps }; });
}
/**
 * Ce que vaut un plan (0 : parfait), joué à blanc : la balle hors du cadre ou cachée, le buteur aussi, un dos devant l'objectif, personne à l'image,
 * un buteur ou une balle minuscules. film : images() ; vue(c) : { x, y }, la demi-largeur et la demi-hauteur de l'image à un mètre ;
 * quoi : 0, le plan de la frappe ; 1, celui du but.
 */
export function noter(plan, info, film, vue, quoi = 1) {
  const c = {}, F = instantTir(info), J = info.j, pas = (plan.a - plan.de) / (N - 1), fini = quoi ? 0.05 : Math.min(0.05, F + 0.2); let cout = 0, poids = 0, cap = null; // (au plan de la frappe, la balle est partie : l'autre plan montre la suite)
  for (let k = 0; k < film.length; k++) {
    const { t, v: v0, balle, corps } = film[k], w = 1 / v0, B = J != null ? corps[J] : null; // (à l'écran, un instant ralenti compte plus)
    if (B && info.cible) { info.cible.x = B.x; info.cible.z = B.z; info.cible.y = B.y; }
    cameraPlan(c, plan, info, balle, pas / v0, k === 0, t); if (c.dehors) return COUT.dehors;
    const v = vue(c), clef = t > F - 0.15 && t < fini, avant = t > F - 0.55 && t < F + 0.14, p = projeter(c, v, balle.x, balle.y, balle.z); let n = c.grille ? COUT.grille : 0;
    const vise = Math.atan2(c.regard.x - c.pos.x, c.regard.z - c.pos.z), tour = cap == null ? 0 : (Math.abs(Math.atan2(Math.sin(vise - cap), Math.cos(vise - cap))) / RAD) * (v0 / pas); cap = vise;
    n += Math.min(1, Math.max(0, tour / 80 - 1)) * COUT.fouet; // (plus vite que 80° par seconde, on ne voit plus rien)
    if (t < 0.12) {
      if (!dansLe(p)) n += COUT.balle * (clef ? 1.6 : t < fini ? 0.5 : 0.2); else if (masque(c, corps, balle.x, balle.y, balle.z, t < F ? J : -1)) n += COUT.cachee * (clef ? 1.6 : t < fini ? 0.5 : 0.2);
      if (t > -0.12) n += Math.max(0, 0.05 - BALLON.R / (Math.max(0.3, p.d) * v.y)) * COUT.loin; // (à l'instant du but, on veut voir la balle)
    }
    if (B && avant) {
      const h = projeter(c, v, B.x, 0.95, B.z);
      if (!dansLe(h, 0.97)) n += COUT.buteur;
      else {
        if (masque(c, corps, B.x, 1.15, B.z, J)) n += COUT.derriere;
        const taille = 0.9 / (h.d * v.y); if (taille < 0.46) n += (0.46 - taille) * COUT.petit; else if (taille > 0.86) n += (taille - 0.86) * COUT.coupe * 2; // (sa hauteur, en part de l'image)
      }
    }
    // un dos devant l'objectif (le gardien compte), et l'image où il n'y a personne
    let pris = 0, monde = 0;
    for (let i = 0; i < corps.length; i++) {
      const b = corps[i]; if (!b) continue;
      const q = projeter(c, v, b.x, Math.min(1, b.y ?? 0.93), b.z); if (q.d < 0.1) continue;
      const demi = 0.27 / (q.d * v.x), part = (Math.min(1, q.x + demi) - Math.max(-1, q.x - demi)) / 2, grand = 0.9 / (q.d * v.y);
      if (part > 0 && q.d < PRES && i !== J) pris += (part * Math.max(0, Math.min(1, q.y + grand) - Math.max(-1, q.y - grand))) / 2; // (la part de l'image qu'il couvre)
      if (!b.gardien && Math.abs(q.x) < 0.97 && Math.abs(q.y) < 1) monde++;
    }
    n += COUT.dos * Math.min(0.5, Math.max(0, pris - (plan.nom === 'filet' ? 0.2 : 0.07))); if (!monde) n += COUT.vide; // (dans le but, le gardien est toujours tout près)
    cout += n * w; poids += w;
  }
  return cout / poids;
}

/** Chaque caméra, à chacune de ses places. */
const essais = (noms, W) => noms.flatMap((nom) => CAMERAS[nom].cotes.map((cote) => ({ nom, cote, ...W })));
/**
 * Les deux plans du ralenti : [le plan de la frappe, le plan du but]. lire(t) : { balle, corps [{ x, z, y : la hauteur du bassin, gardien } ou null] } ;
 * dernieres : les caméras du but d'avant (à valeur égale, on change) ; impose : deux noms, pour les planches de contrôle.
 */
export function realiser(info, lire, vue, { tBut = 0, dernieres = [], impose = null } = {}) {
  const F = instantTir(info), J = info.j, G = info.geste;
  info.balle ??= (t) => lire(tBut + t).balle; if (J != null) info.lui ??= (t) => lire(tBut + t).corps[J];
  const WF = G ? { de: G.t - 0.6, a: G.t + 0.5, temps: [[G.t - 0.6, 0.62], [G.t - 0.2, 0.34], [G.t + 0.14, 0.34], [G.t + 0.5, 0.6]] } : tempsFrappe(F), WB = tempsBut(F);
  const peser = (noms, W, quoi) => { const film = images(W, lire, tBut); return essais(noms, W).map((p) => { p.cout = noter(p, info, film, vue, quoi) + CAMERAS[p.nom].aime[quoi] + (dernieres.includes(p.nom) ? COUT.deja : 0); return p; }); };
  const A = peser(impose ? [impose[0]] : G ? GESTE : FRAPPE, WF, 0), B = peser(impose ? [impose[1] ?? impose[0]] : ENTREE, WB, 1); let mieux = Infinity, choix = [A[0], B[0]];
  for (const p of A) for (const q of B) {
    const k = p.cout + q.cout + (CAMERAS[p.nom].axe === CAMERAS[q.nom].axe && !impose ? COUT.memeAxe + (p.nom === q.nom ? 1 : 0) : 0);
    if (k < mieux) { mieux = k; choix = [p, q]; }
  }
  return choix;
}
