// La balle arrêtée : le corner, la touche, le coup franc (23/12, Bola : « marquer un temps de pause avant de jouer les corners. Parce que
// des fois, quand la balle est au corner, le joueur il se dirige vers la balle et il la sort sans faire exprès […] changer l'animation, que
// le joueur se retrouve derrière la balle »). Avant, le jeu reprenait la balle contre le pied du tireur, tourné vers la ligne : le stick
// tenu la faisait rouler dehors en deux dixièmes de seconde.
//
// Maintenant, la balle posée ne bouge plus tant qu'un pied ne l'a pas frappée (monde.js, pasArret) :
//   1. chacun se place. Le tireur passe derrière la balle, face au jeu, un pas de côté pour la jouer du pied qui va (placeTireur) ; au
//      corner, ses partenaires prennent le premier poteau, le second et l'entrée de la surface, chaque défenseur le sien côté but, un de plus
//      devant le premier poteau (placesCorner) ;
//   2. prêt (A.pret) : le stick ne fait plus courir le tireur, il tourne autour de la balle et montre où elle partira (viserArret), jamais
//      vers dehors. La passe, le centre ou la frappe part de là, avec son élan ; un humain a le temps de choisir (JEU.arrets.patience), et
//      l'horloge du match attend avec lui : personne ne gagne de temps en traînant ;
//      (25/12, à côté de FC Mobile : quatre à cinq secondes à les regarder marcher) au corner, l'image coupe, et chacun est à sa place d'un coup
//      (monde.js, installer). On le voit de derrière le tireur (vueCorner) : le stick montre l'un des trois qu'on y voit, de gauche à droite. Au coup
//      franc de même, une fois la faute vue (JEU.arrets.coupFranc.coupe) : le tireur, le mur, le gardien, ceux qui attaquent, ceux qui les prennent. À la
//      touche et à la sortie de but aussi (la balle y sautait d'un endroit à l'autre sous nos yeux) : trois partenaires, trois choix, qui viennent la
//      chercher chacun son tour (mur.js, seMontrer) ; le gardien debout, la balle dans les gants (monde.js, sortirDuBut) ;
//   3. il prend son élan (A.part) : ses partenaires attaquent leur place, la balle est mise là (A.places, lu par gestes.js viser) ; au contact,
//      le jeu reprend.
//
// A (m.arret) : { genre, e, x, z, tireur, t (la pause qui reste), age, ux, uz (où il vise), c (1 : il se tient à gauche de sa ligne, pour la
// jouer du droit ; -1 : à droite, du gauche), r (à combien d'elle), place (il y est), choisi (le stick a visé), axe, vers, visee (devant un mur : le cap du but, ce que montre le stick, et où il vise la ligne de but, en x ; va, sa vitesse ; lache, le stick a été lâché depuis le sifflet), pret (l'heure, ou null), part (l'heure de son élan, ou null), places (par joueur), rang, qui (au corner : ses partenaires de gauche à droite dans l'image, et celui que le stick a montré), vue (d'où on le voit), file, spec }.
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { BUT_DL, BX, BZ, JEU, LB, PAS, TERRAIN, butDe, sens } from './constantes.js';
import { clamp, enrouler } from './corps.js';
import { marquer } from './defense.js';
import { aller } from './ia.js';
import { atan2, cos, hypot, sin } from './maths.js';
import { MUR, ouvrirMur, placeCoupFranc, vueTireur } from './mur.js';

const reglage = (A) => JEU.arrets[A.genre] ?? JEU.arrets.coupFranc;
/** Le tireur se tient un peu de côté (rad) : personne ne frappe une balle posée bien dans son axe. Au corner, bien plus : la barrière est juste derrière. */
const DECALE = 0.32, DECALE_COIN = 0.95;
/** Des panneaux, il garde cette distance (m) : son corps, et un pied derrière lui. */
const MARGE = 0.42;
/**
 * Devant un mur, le stick pousse la visée comme un viseur : à fond, elle va d'un poteau à l'autre en tant (s) ; à peine poussé, à petits pas ; elle
 * prend sa vitesse en tant (s) ; sous mort, il est lâché. tourne : le tireur tourne avec elle, de tant au plus (rad). tenu : un stick tenu depuis avant le coup
 * de sifflet ne compte pas avant tant de secondes (une demi-seconde après que la vue s'ouvre, au plus tard : l'arbitre, avant).
 */
export const VISEUR = { de: 0.85, monte: 0.1, mort: 0.05, tourne: 0.3, tenu: 1.9, bord: BUT_DL - 0.35, vue: { balle: 0.3, corps: 1.2, large: 0.66, bas: 0.5 } };

/** Où la balle peut partir : vers le terrain (A.ux, A.uz). Un stick poussé dehors longe la ligne. */
function versTerrain(A, x, z) {
  const sx = Math.sign(A.x) || 1, sz = Math.sign(A.z) || 1;
  if (A.genre === 'corner' || A.genre === 'touche') { const d = -x * sx, m = A.genre === 'corner' ? 0.05 : 0.14; if (d < m) x = -m * sx; }
  if (A.genre === 'corner' && -z * sz < 0.05) z = -0.05 * sz;
  const L = hypot(x, z) || 1;
  A.ux = x / L; A.uz = z / L;
}

/** La balle est posée : où il vise d'abord, et la place de chacun. */
export function ouvrirArret(m, A) {
  const G = reglage(A), zb = butDe(1 - A.e), s = sens(A.e);
  A.t = G.pause; A.age = 0; A.pret = null; A.part = null; A.spec = null; A.place = false; A.choisi = false; A.c = 1; A.r = G.recul; A.axe = null; A.montre = null; A.visee = null; A.va = 0; A.lache = false; A.installe = null;
  // (au corner, le point de penalty ; en touche, l'intérieur, un peu vers l'avant ; au coup franc, le but)
  if (A.genre === 'corner') versTerrain(A, -A.x, zb - 4.5 * s - A.z);
  else if (A.genre === 'touche') versTerrain(A, -Math.sign(A.x), 0.55 * s);
  else versTerrain(A, -A.x, zb - A.z);
  // (au corner, du côté du terrain : de la ligne de but, il cachait la balle à la caméra, derrière lui)
  if (A.genre === 'corner') A.c = A.x * s > 0 ? -1 : 1;
  A.regarde = m.rng.collectif.entre(G.regarde[0], G.regarde[1]);
  A.places = null; A.vue = null; A.rang = null; A.qui = null;
  if (A.genre === 'corner') { placesCorner(m, A); A.vue = vueCorner(A.x, A.z, zb); ranger(m, A); A.qui = plusLibre(m, A); }
  placeTireur(A);
  ouvrirMur(m, A); // (24/12) au coup franc et à la touche : le mur, et qui prend qui
  if (m.mur) { // (sans rien viser : la lucarne que le mur cache ; tout près du but, l'autre côté)
    A.axe = atan2(A.ux, A.uz); A.visee = (m.mur.D < MUR.pres ? -1 : 1) * m.mur.cote * VISEUR.bord; placeTireur(A);
    A.vue = vueTireur(A.x, A.z, zb, -A.c, { ...VISEUR.vue, axe: A.axe, h: MUR.vue.h });
  }
}

/**
 * Le stick (dx, dz) d'un humain, à chaque pas : la direction où elle partira. (24/12) Devant un mur (A.axe, vers le but), le tireur reste derrière
 * la balle, face au but (il en faisait le tour) : le stick pousse la visée (A.visee, où passer la ligne de but, en x) vers la droite ou vers la gauche, et elle
 * reste où il la lâche ; pour une passe, il montre un partenaire (A.montre). Tenu depuis avant le coup de sifflet, il ne compte qu'une fois
 * lâché, ou passé VISEUR.tenu : celui qui courait n'a rien visé.
 */
export function viserArret(A, dx, dz, allure) {
  const pousse = allure > VISEUR.mort && (dx || dz);
  if (A.rang) { montrer(A, dx, dz, pousse, allure); return; }
  if (A.axe == null) { if (pousse && allure > 0.3) { A.choisi = true; versTerrain(A, dx, dz); (A.montre ??= { x: 0, z: 0 }).x = A.ux; A.montre.z = A.uz; } return; }
  if (!pousse) { A.lache = true; A.va = 0; return; }
  if (!A.lache && (A.pret == null || A.age < VISEUR.tenu)) return;
  if (allure > 0.3) { const L = hypot(dx, dz); A.choisi = true; (A.montre ??= { x: 0, z: 0 }).x = dx / L; A.montre.z = dz / L; }
  const e = enrouler(atan2(dx, dz) - A.axe), veut = -sin(e) * Math.min(1, allure) * (cos(A.axe) < 0 ? 1 : -1), pas = PAS / VISEUR.monte;
  A.va += clamp(veut - A.va, -pas, pas);
  A.visee = clamp((A.visee ?? 0) + (A.va * 2 * VISEUR.bord * PAS) / VISEUR.de, -VISEUR.bord, VISEUR.bord);
  const a = A.axe + clamp(enrouler(atan2(A.visee - A.x, butDe(1 - A.e) - A.z) - A.axe), -VISEUR.tourne, VISEUR.tourne);
  A.ux = sin(a); A.uz = cos(a);
}

/**
 * (25/12) Le corner se voit de derrière le tireur, comme dans FC Mobile : la balle devant, toute la surface, le but au bout. De la tribune, les huit
 * joueurs devant le but se cachaient les uns les autres. d : de la caméra à la balle, à plat (m) ; tourne : autour d'elle, depuis la ligne de but, vers
 * dehors (rad) ; regarde : son axe, depuis la ligne de but, vers le terrain (rad) ; h : sa hauteur (m). Ici, et non dans la vue (rendu/camera.js) :
 * celui que le stick montre est celui qu'on voit de ce côté de l'image.
 */
export const COIN_VU = { d: 6.5, tourne: 0.628, regarde: 0.471, h: 4.2 };
/** D'où on voit le corner posé en (bx, bz), la ligne de but en zb : x, z, et axe, le cap de la caméra. */
export function vueCorner(bx, bz, zb, K = {}) {
  const V = COIN_VU, c = Math.sign(bx) || 1, v = Math.sign(zb) || 1;
  K.x = bx + c * V.d * cos(V.tourne); K.z = bz + v * V.d * sin(V.tourne); K.axe = atan2(-c * cos(V.regarde), -v * sin(V.regarde)); K.h = V.h;
  return K;
}
/** Ses partenaires, de gauche à droite dans l'image, là où ils attendent. */
function ranger(m, A) {
  const V = A.vue, cap = (i) => enrouler(atan2(A.places[i].ax - V.x, A.places[i].az - V.z) - V.axe);
  A.rang = m.joueurs.filter((j) => j.e === A.e && A.places[j.i]).map((j) => j.i).sort((a, b) => cap(b) - cap(a));
}
/**
 * (25/12) Celui à qui elle ira si personne n'en montre un autre, la flèche dessus dès que l'image coupe : celui que son défenseur tient de plus loin, ou
 * presque (pas toujours le même). L'IA choisit de la même façon.
 */
export function plusLibre(m, A) {
  let i = null, bv = -Infinity;
  for (const q of m.joueurs) {
    const Q = q.e === A.e ? A.places[q.i] : null; if (!Q) continue;
    let libreO = 2; for (const d of m.joueurs) if (A.places[d.i]?.sur === q.i) libreO = A.places[d.i].ecart;
    const v = libreO - 0.1 * Q.n + m.rng.collectif.entre(0, 0.5);
    if (v > bv) { bv = v; i = q.i; }
  }
  return i;
}
/** Ce que le stick couvre d'un partenaire (rad) ; il le garde encore tant au-delà. */
const PART = 1.05, TIENT = 0.12;
/**
 * (25/12, « on dirait juste qu'il la passe un peu dans la direction ») Au corner, le stick montre un homme, pas un cap : vus de la balle, ils sont tous
 * les trois dans quinze degrés. À gauche, en avant, à droite : celui qu'on voit là, et il reste choisi quand on lâche. Comme devant un mur, un stick
 * tenu depuis avant que l'image coupe ne compte qu'une fois lâché, ou le tireur prêt.
 */
function montrer(A, dx, dz, pousse, allure) {
  if (!pousse) { A.lache = true; return; }
  const n = A.rang.length; if (!n || allure <= 0.3 || (!A.lache && A.pret == null)) return;
  const r = clamp((n - 1) / 2 - enrouler(atan2(dx, dz) - A.vue.axe) / PART, 0, n - 1), k = A.rang.indexOf(A.qui);
  if (k < 0 || Math.abs(r - k) > 0.5 + TIENT / PART) A.qui = A.rang[Math.round(r)];
  const Q = A.places[A.qui];
  A.choisi = true; versTerrain(A, Q.x - A.x, Q.z - A.z); (A.montre ??= { x: 0, z: 0 }).x = A.ux; A.montre.z = A.uz;
}

const P = { x: 0, z: 0 };
/** Derrière la balle, à r m d'elle, à gauche (c = 1) ou à droite de sa ligne ; contre un panneau, il s'en rapproche. */
function cote(A, c, r) {
  const q = A.axe != null ? MUR.decale : A.genre === 'corner' ? DECALE_COIN : DECALE, dx = -A.ux * cos(q) + A.uz * sin(q) * c, dz = -A.uz * cos(q) - A.ux * sin(q) * c, lx = BX - MARGE, lz = BZ - MARGE;
  if (Math.abs(dx) > 1e-6) r = Math.min(r, (Math.sign(dx) * lx - A.x) / dx);
  if (Math.abs(dz) > 1e-6) r = Math.min(r, (Math.sign(dz) * lz - A.z) / dz);
  P.x = A.x + dx * r; P.z = A.z + dz * r;
  return r;
}
/** Où le tireur se tient (P) : du côté où il a la place de prendre son élan. */
function placeTireur(A) {
  const v = A.axe == null ? reglage(A).recul : MUR.recul, r = cote(A, A.c, v), q = cote(A, -A.c, v);
  if (q > r + (A.genre === 'corner' ? 0.35 : 0.15)) { A.c = -A.c; A.r = q; } else A.r = cote(A, A.c, v);
  return P;
}

/**
 * Le tireur va à sa place, face au jeu ; la balle est sur son chemin, il en fait le tour. Renvoie s'il y est, tourné comme il faut.
 */
export function placerTireur(m, A, T) {
  const it = T.int, G = reglage(A), Q = placeTireur(A), h = atan2(A.ux, A.uz);
  const rx = T.p.x - A.x, rz = T.p.z - A.z, d = hypot(rx, rz), loin = hypot(T.p.x - Q.x, T.p.z - Q.z);
  const a = atan2(rx, rz), da = enrouler(atan2(Q.x - A.x, Q.z - A.z) - a);
  let x = Q.x, z = Q.z;
  if (d < 3.2 && Math.abs(da) > 0.5) {
    const k = a + clamp(da, -0.75, 0.75), r = Math.max(0.78, Math.min(d, A.r + 0.25));
    x = A.x + sin(k) * r; z = A.z + cos(k) * r;
  }
  // (25/12 : de loin, il y court ; au trot, celui qui partait de l'autre bout du terrain faisait attendre tout le monde quatre secondes)
  aller(T, it, x, z, loin < 1.7 ? JEU.arrets.tour : G.va + clamp((loin - JEU.arrets.loin[0]) * JEU.arrets.loin[1], 0, JEU.arrets.loin[2]));
  it.regard = null;
  if (loin < 1.7) it.tourne = h;
  return loin < 0.42 && Math.abs(enrouler(h - T.cap)) < 0.45 && hypot(T.v.x, T.v.z) < 0.9;
}

/**
 * Les places du corner, du côté de la balle (x) et devant la ligne de but (d), en m : celles qu'attaquent les partenaires du tireur, et
 * d'où ils partent (ax, ad).
 * (25/12 : le premier et le second partaient du même endroit, à un mètre l'un de l'autre ; de derrière le tireur, on n'en voyait qu'un. Et ils couraient
 * droit au but, où leur défenseur les attendait déjà. Ils partent maintenant de côté, comme on se démarque : l'un passe devant le sien, l'autre s'en va
 * dans son dos, le troisième vient la chercher)
 */
const COIN = [
  { x: 2.4, d: 3.2, ax: 1.5, ad: 5.5 },    // le premier poteau : il passe devant son défenseur, côté balle
  { x: -3.0, d: 4.2, ax: -0.8, ad: 5.2 },  // le second : il s'en va dans son dos, la balle passe par-dessus
  { x: 2.4, d: 7.0, ax: 0.6, ad: 8.8 },    // l'entrée de la surface : il vient la chercher en retrait, et c'est le premier à revenir
];
/** Au premier poteau, un pas devant la ligne, celui qui n'a personne à prendre : contre elle, il cachait son gardien à la caméra (rendu/camera.js, CORNER_TELE). */
const POTEAU = { x: 1.65, d: 1.15 };
/**
 * (25/12) Aucun ne tient le sien pareil : ecart (m) où il se tient de lui, du plus près au plus loin ; tourne (rad, au plus) : à côté de la ligne entre lui et
 * le but, du côté qu'il ne faut pas ; retard (s) à le suivre quand il part, et avance (s) : il le devance de tant. On voit donc lequel est libre. Avant,
 * ils partaient avec eux, un pas devant : un défenseur la prenait neuf fois sur dix. suit : il a les yeux sur son homme, et ne va à la balle que quand
 * elle est à tant de lui (s, ia.js auCoin) ; pres : celui qui n'a pas à la jouer n'y va que si elle tombe à tant (m).
 */
export const TIENT_LE_SIEN = { ecart: [0.65, 1.55], retard: [0, 0.3], avance: 0.28, tourne: 0.8, suit: 0.62, pres: 1.3 };
/** Son appel : à cette allure (m/s), lancé en tant (s) ; il part pour être à sa place tant avant elle (s). Avant de partir, un pas à l'opposé (m). */
const APPEL = { v: 5.6, lance: 0.32, avant: 0.12, feinte: 0.45 };

/** Qui prend quoi (qui : des joueurs ; ou : des points), le moins de chemin en tout ; au plus quatre et quatre. */
function partager(qui, ou) {
  const n = qui.length, choix = [], pris = ou.map(() => false);
  let mieux = Infinity, garde = [];
  const essayer = (i, c) => {
    if (c >= mieux) return;
    if (i === n) { mieux = c; garde = choix.slice(); return; }
    let place = false;
    for (let k = 0; k < ou.length; k++) {
      if (pris[k]) continue;
      place = true; pris[k] = true; choix[i] = k;
      essayer(i + 1, c + hypot(qui[i].p.x - ou[k].x, qui[i].p.z - ou[k].z));
      pris[k] = false;
    }
    if (!place) { choix[i] = -1; essayer(i + 1, c); }
  };
  essayer(0, 0);
  return garde;
}

/** Au corner, une fois : quel partenaire attaque quelle place, quel défenseur prend qui. */
export function placesCorner(m, A) {
  const zb = butDe(1 - A.e), s = sens(A.e), c = Math.sign(A.x) || 1, ok = (j) => !j.absent && !j.gardien;
  A.places = {};
  const eux = m.joueurs.filter((j) => ok(j) && j.e === A.e && j.i !== A.tireur), nous = m.joueurs.filter((j) => ok(j) && j.e !== A.e);
  const buts = COIN.slice(0, eux.length).map((q) => ({ x: q.x * c, z: zb - q.d * s, ax: q.ax * c, az: zb - q.ad * s }));
  partager(eux, buts).forEach((k, i) => { if (k >= 0) A.places[eux[i].i] = { ...buts[k], n: k }; });
  const prises = eux.filter((j) => A.places[j.i]).map((j) => ({ x: A.places[j.i].ax, z: A.places[j.i].az, sur: j.i }));
  prises.push({ x: POTEAU.x * c, z: zb - POTEAU.d * s, sur: null });
  const M = TIENT_LE_SIEN, R = m.rng.collectif;
  partager(nous, prises).forEach((k, i) => {
    if (k < 0) return;
    const Q = (A.places[nous[i].i] = prises[k]), u = R.u(); Q.mx = null;
    Q.ecart = M.ecart[0] + (M.ecart[1] - M.ecart[0]) * u * u; Q.retard = (M.retard[0] + (M.retard[1] - M.retard[0]) * u) * nous[i].k.lecture;
    // (de quel côté l'autre va partir : mal placé, il lui laisse ce côté-là)
    const W = Q.sur != null ? A.places[Q.sur] : null, ux = W ? W.x - W.ax : 0, uz = W ? W.z - W.az : 0, gx = W ? -W.ax * 0.6 : 0, gz = W ? zb - W.az : 1;
    Q.tourne = -M.tourne * u * Math.sign(gz * ux - gx * uz);
  });
}

/**
 * Au corner, un joueur sans la balle (j) va à sa place et y vit ; pendant le vol du centre aussi (m.coin, ia.js) : chacun reste sur le sien.
 * Faux s'il n'en a pas (l'IA le place).
 */
export function placerCorner(m, A, j) {
  const Q = A.places?.[j.i], it = j.int;
  if (!Q) return false;
  it.regard = m.balle.p;
  if (j.e === A.e) {
    // il attend plus loin, un pas d'un côté, un pas de l'autre ; quand le tireur lève le bras, un pas à l'opposé, puis il attaque sa place, à l'heure où il
    // faut partir pour y être avec elle (Q.quand). Il partait quand la jambe partait : un centre sur deux arrivait avant lui
    if (A.part != null) {
      const l = hypot(Q.x - j.p.x, Q.z - j.p.z);
      if (Q.quand == null || Q.quand - m.t < l / APPEL.v + APPEL.lance + APPEL.avant) { aller(j, it, Q.x, Q.z, APPEL.v); return true; }
      const k = APPEL.feinte / (hypot(Q.ax - Q.x, Q.az - Q.z) || 1);
      aller(j, it, Q.ax + (Q.ax - Q.x) * k, Q.az + (Q.az - Q.z) * k, 2.4); it.contenir = true;
      return true;
    }
    const b = A.rang ? balance(A, Q) : 0; // (la balle pas encore posée : il y va)
    aller(j, it, Q.ax + b * 0.8, Q.az + b * 0.5, A.rang ? 2.4 : 5.6);
    it.contenir = hypot(Q.ax - j.p.x, Q.az - j.p.z) < 1.4 && hypot(j.v.x, j.v.z) < 3; // (23/12 : ces petits pas-là, face à la balle)
    return true;
  }
  if (Q.sur == null) { aller(j, it, Q.x, Q.z, 5.2); it.contenir = hypot(Q.x - j.p.x, Q.z - j.p.z) < 1.5; return true; }
  const o = m.joueurs[Q.sur];
  marquer(j, o, A.x, A.z, P, Q.ecart, TIENT_LE_SIEN.avance, Q.tourne);
  // (25/12) il le suit avec un temps de retard, le sien
  if (A.part != null) { if (Q.mx == null) { Q.mx = P.x; Q.mz = P.z; } const k = PAS / (PAS + Q.retard); Q.mx += (P.x - Q.mx) * k; Q.mz += (P.z - Q.mz) * k; P.x = Q.mx; P.z = Q.mz; }
  // (25/12) il est déjà du bon côté de lui : il va droit à sa place, sans en faire le tour. Avant, l'attaquant qu'il devait coller comptait comme un
  // obstacle : il tournait autour, repassait devant, et les deux se poussaient sur place jusqu'au centre
  it.colle = (j.p.x - o.p.x) * (P.x - o.p.x) + (j.p.z - o.p.z) * (P.z - o.p.z) > 0 ? o.i : null;
  const d = hypot(P.x - j.p.x, P.z - j.p.z);
  aller(j, it, P.x, P.z, 6.2);
  it.contenir = d < 1.6 && hypot(j.v.x, j.v.z) < 3;
  return true;
}

/** Un pas d'un côté, un pas de l'autre : de combien il s'écarte de là où il attend (m), chacun à son heure. */
const balance = (A, Q) => 0.55 * sin(2.6 * A.age + 2.1 * Q.n);
/** (25/12) La place de j à l'instant où l'image coupe (monde.js, installer), les attaquants d'abord : le tireur, derrière la balle. Faux : il n'en a pas. */
export function placeArret(m, A, j, out) {
  if (j.i === A.tireur) { const q = placeTireur(A); out.x = q.x; out.z = q.z; return true; }
  return (A.places ? placeCorner : placeCoupFranc)(m, A, j, out);
}
/** Au corner : ses partenaires, là où ils attendent ; chaque défenseur, contre le sien, déjà placé ; son gardien, dans son but. */
function placeCorner(m, A, j, out) {
  const Q = A.places[j.i];
  if (j.gardien) { if (j.e === A.e) return false; out.x = -0.25 * Math.sign(A.x); out.z = butDe(j.e) + 0.85 * sens(j.e); return true; }
  if (!Q) return false;
  if (j.e === A.e) { const b = balance(A, Q); out.x = Q.ax + b * 0.8; out.z = Q.az + b * 0.5; } else if (Q.sur == null) { out.x = Q.x; out.z = Q.z; } else marquer(j, m.joueurs[Q.sur], A.x, A.z, out, Q.ecart, 0, Q.tourne);
  return true;
}

/** Le gardien, pendant un corner : au milieu de son but, un pas devant sa ligne, un peu au second poteau, prêt à sortir. */
export function placerGardienCorner(A, k) {
  const it = k.int, zb = butDe(k.e), x = -0.25 * Math.sign(A.x), z = zb + 0.85 * sens(k.e), dx = x - k.p.x, dz = z - k.p.z, d = hypot(dx, dz);
  it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0;
  if (d > 0.18) { it.dx = dx / d; it.dz = dz / d; it.allure = clamp(d / 1.5, 0.2, 1); }
}

/** Dans l'aire de jeu, à m mètres des lignes. */
export const dansAire = (x, z, m) => Math.abs(x) < TERRAIN.l / 2 - m && Math.abs(z) < LB - m;
