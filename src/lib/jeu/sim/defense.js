// Le défenseur face au porteur (22/12, Bola : « atteindre un niveau FIFA », « t'inspirer vraiment de FIFA Volta dans la dynamique et le
// rig, des structures de jeu »). Avant, le presseur d'un match courait droit sur la balle et finissait dans les pieds du porteur, ou
// un mètre derrière lui ; celui de la rue, lui, savait attendre. Un seul modèle maintenant, pour les deux (ia.js, duel.js) :
//
//   · il court se mettre entre la balle et son but, freine à temps, puis tient sa distance en garde (garde.js) : il recule et glisse
//     avec le porteur, avec le temps de réagir de son niveau ;
//   · il ferme par à-coups : une demi-seconde près de la balle, puis il rend l'espace ; tout près de son but, il reste serré ;
//   · un porteur qui lui tourne le dos : il se colle à lui, sans se jeter ;
//   · la balle échappe au porteur (une touche trop longue, un contrôle raté) et il y est le premier : il y va ;
//   · un porteur trop rapide pour des pas glissés, ou qui l'a passé : il court se remettre devant lui ; à sa hauteur, il va le plus
//     souvent à l'épaule (sim/epaule.js), pour le faire plier et lui prendre la balle.
//
// Et pour celui qu'une main dirige (gardeAuto) : près d'un porteur lent, il ne lui tourne plus le dos, il glisse en face de lui ; le
// sprint, une touche, ou le stick poussé vers la balle : il court, comme avant.
//
// (23/12, Bola : « une défense automatique […] un joueur qui reste aux abords d'un autre joueur qui a la balle, pas forcément un joueur
// qui va prendre la balle, mais qui le suit. Comme quand tu joues à un jeu de guerre et qu'il y a le cadrage auto ») deux façons :
//   · stick lâché (suivreSeul) : il va se mettre entre le porteur et son but et le suit tout seul, à sa distance, en garde ; il ne se
//     jette pas, il ne prend la balle que si elle échappe au porteur. Loin de l'action, l'IA lui fait tenir sa place (monde.js) ;
//   · stick poussé à peu près vers le porteur, ou dans le sens de sa course (cadrer) : sa course est ramenée vers la bonne place, il
//     tient l'allure du porteur et ne le dépasse plus. Poussé ailleurs, ou au sprint, il est libre.
//
// Ici, seulement où il va et comment ; le tacle se décide dans ia.js (tacleIA). Aucun hasard hors du flux passé en paramètre.
import { CORPS, PAS, butDe } from './constantes.js';
import { cos, exp, hypot, sin } from './maths.js';
import { USURE } from './usure.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Les réglages (m, s, m/s). */
export const TENIR = {
  marge: 1.25, serre: 0.75, vite: 0.2, max: 2.6, // sa distance à la balle : au large, serré, et ce qu'elle gagne par m/s du porteur
  acoup: 0.55, repos: 0.5, hasard: 0.6,          // il ferme pendant tant, puis attend tant (et jusqu'à tant de plus)
  but: 5,                                        // à moins de tant de sa ligne de but, il reste serré
  reprend: 7.4,                                  // passé, il court à cette vitesse
  loin: 4.5, entre: 1.9, sort: 2.6,              // en garde à moins de tant du porteur, et de sa place (il y entre, il en sort)
  tropVite: 4.6, tropVite2: 5.3,                 // un porteur plus rapide que ça vers son but : il court avec lui (il sort, il reste)
  dos: 0.64,                                     // contre un porteur qui lui tourne le dos : d'un corps à l'autre
  echappe: 0.72,                                 // la balle à plus de tant du porteur (et 6 cm par m/s) lui échappe
  epaule: { v: 3.2, cote: 1.5, derriere: 1.5, devant: 0.6, prend: 0.75, part: 0.8 }, // à l'épaule : contre un porteur lancé (m/s), à sa hauteur ou presque (m) ; quatre fois sur cinq
  homme: 7.5, avant: 14, cede: 2.6,              // (29/12) ce qu'il lui faut pour repartir à reculons (m/s², corps.js, APPUI.garde), ce qu'avait le corps d'avant (il freinait à 11 ou 16, poussait à 9 ou 11), et ce qu'il cède d'avance au plus (m)
};
/** La garde de celui qu'une main dirige : à moins de d m d'un porteur qui va à moins de v m/s, devant lui (cote m vers son but). */
const MAIN = {
  entre: { d: 2.9, v: 3.6, cote: 0.25 }, sort: { d: 3.5, v: 4.3, cote: -0.15 },
  court: 0.25, pied: 1.5, vers: 0.55, // il court : au sprint, ou le stick vers une balle à plus de 1,5 m (à 57° près)
};

/** (23/12) La défense automatique (m, m/s ; les cônes en cosinus). */
export const AUTO = {
  repos: 0.15, attend: 0.12,       // le stick est lâché sous cette allure, depuis tant (s)
  v: 6.6,                          // stick lâché : sa vitesse pour venir
  loin: 6.5, vers: [0.3, 0.85],    // stick poussé : cadré à moins de tant du porteur ; de rien (à 72° de sa place) à tout (à 32°)
  part: 0.8,                       // la part de sa course que prend le cadrage
  colle: 0.5,                      // il est à sa place à moins de tant : le stick vers la balle, ou dans le sens du porteur, l'y tient
};

/**
 * (23/12) Il prend le joueur o au marquage (au corner) : côté but, un peu côté balle (bx, bz), à un bras de lui (ecart, m), et il le suit quand il
 * part (avance, s : il le devance de tant). tourne (rad) : mal placé, à côté de la ligne entre lui et le but. Où se tenir (out : x, z).
 */
export function marquer(j, o, bx, bz, out, ecart = 0.7, avance = 0.28, tourne = 0) {
  let gx = -o.p.x * 0.6, gz = butDe(j.e) - o.p.z; const gl = hypot(gx, gz) || 1, dx = bx - o.p.x, dz = bz - o.p.z, l = hypot(dx, dz) || 1;
  if (tourne) { const s = sin(tourne), c = cos(tourne), x = gx; gx = x * c + gz * s; gz = gz * c - x * s; }
  out.x = o.p.x + (ecart * gx) / gl + (0.3 * dx) / l + avance * o.v.x; out.z = o.p.z + (ecart * gz) / gl + (0.3 * dz) / l + avance * o.v.z;
  return out;
}

/**
 * La garde ne clignote pas : prise ou quittée, elle tient au moins un tiers de seconde (mesuré avant : une sur trois durait moins de
 * 0,3 s, la balle passant et repassant un seuil à chaque touche). coupe : il va à la balle ou tente un geste, elle cesse tout de suite.
 */
export function tientGarde(m, j, veut, coupe, vite = false) {
  const G = (j._gd ??= { on: false, t: -9 });
  if (coupe) { G.on = false; G.t = -9; return false; }
  if (veut !== G.on && (m.t - G.t > 0.35 || (veut && vite))) { G.on = veut; G.t = m.t; }
  return G.on;
}

/**
 * (29/12) Ce qu'un défenseur mené par l'ordinateur cède d'avance (m) à un porteur qui lui arrive dessus de dv m/s : la distance qu'il lui faut
 * en plus, à la force d'un homme (K.homme), pour changer de vitesse, par rapport au corps d'avant (K.avant). Il part plus tôt de ce que son
 * corps a perdu, et se retrouve à la même distance du porteur qu'avant, là où la feinte et le tacle se jouent.
 */
export const avance = (dv) => (dv > 0 ? Math.min(TENIR.cede, dv * dv * (0.5 / TENIR.homme - 0.5 / TENIR.avant)) : 0);

/**
 * Où va le défenseur j face au porteur p. o : { N (son niveau : 1 normal), presse (sa part de temps à fermer, 0 → 1), v (sa vitesse
 * pour venir), rng (le flux de hasard), sage (il ne va pas à l'épaule) }. Rend l'objet gardé sur lui (j._ten) : x, z, v : sa place et sa vitesse au plus ; garde : en
 * garde, face à la balle ; passe : il est passé ; va : la balle échappe au porteur, il va dessus ; dos : il est dans son dos ;
 * epaule : il est à sa hauteur, il y va de l'épaule (charge : il la met).
 */
export function tenir(m, j, p, o) {
  const K = TENIR, b = m.balle, zn = butDe(j.e), N = o.N ?? 1;
  const T = (j._ten ??= { x: 0, z: 0, v: 0, garde: false, passe: false, va: false, dos: false, epaule: false, charge: false, epT: -9, epOui: false, bx: 0, bz: 0, t: -9, pousse: false, jusque: -9, gardeT: -9 });
  const neuf = m.t - T.t > 0.2;
  const vp = hypot(p.v.x, p.v.z), d = hypot(p.p.x - j.p.x, p.p.z - j.p.z), lb = hypot(b.p.x - p.p.x, b.p.z - p.p.z), db = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  const ux0 = -b.p.x * 0.75, uz0 = zn - b.p.z, L = hypot(ux0, uz0) || 1, ux = ux0 / L, uz = uz0 / L;
  // passé : il n'est plus du côté de son but
  T.passe = (j.p.x - p.p.x) * ux + (j.p.z - p.p.z) * uz < (T.passe && !neuf ? 0.35 : 0.1);
  if (m.t > T.jusque || neuf) { T.pousse = o.rng.u() < o.presse; T.jusque = m.t + (T.pousse ? K.acoup : K.repos + o.rng.u() * K.hasard); }
  // la balle, telle qu'il la voit : avec son temps de réaction (0,05 s pour un très fort, 0,3 s pour un débutant)
  const lu = 1 - exp(-PAS / clamp(0.55 - 0.35 * N, 0.05, 0.3));
  if (neuf) { T.bx = b.p.x; T.bz = b.p.z; T.garde = false; } else { T.bx += (b.p.x - T.bx) * lu; T.bz += (b.p.z - T.bz) * lu; }
  T.t = m.t; T.epaule = T.charge = false;
  // elle échappe au porteur, et il y est avant lui
  const vj = Math.max(3.6, hypot(j.v.x, j.v.z));
  T.va = (!T.passe || db < lb - 0.3) && b.p.y < 0.5 && db < 2.6 && lb > K.echappe + 0.06 * vp && (db - 0.4) / vj < (lb - 0.4) / Math.max(3, vp) - (T.va ? 0 : 0.05);
  if (T.va) { T.x = b.p.x + b.v.x * 0.15; T.z = b.p.z + b.v.z * 0.15; T.v = Math.max(o.v, 7); T.garde = false; T.dos = false; return T; }
  // il lui tourne le dos : contre lui, la balle de l'autre côté
  const face = ((j.p.x - p.p.x) * sin(p.cap) + (j.p.z - p.p.z) * cos(p.cap)) / (d || 1);
  T.dos = !T.passe && d < 2.2 && vp < (T.dos ? 2.6 : 2) && face < (T.dos ? -0.1 : -0.35);
  if (T.dos) { T.x = p.p.x + p.v.x * 0.15 + ux * K.dos; T.z = p.p.z + p.v.z * 0.15 + uz * K.dos; T.v = o.v; T.garde = true; T.gardeT = m.t; return T; }
  // lancés côte à côte, ou presque : l'épaule, un peu devant la sienne
  if (!o.sage && vp > K.epaule.v && d < 2.4) {
    const E = K.epaule, sx = p.v.x / vp, sz = p.v.z / vp, rx = j.p.x - p.p.x, rz = j.p.z - p.p.z, av = rx * sx + rz * sz, la = rx * sz - rz * sx, c = la > 0 ? 1 : -1;
    const pris = j.ep?.o === p.i, zone = Math.abs(la) < E.cote && av > -E.derriere && av < E.devant && j.v.x * sx + j.v.z * sz > 2.5 && m.t >= (j.epRepos ?? -9);
    if (zone && m.t - T.epT > 1.2) T.epOui = o.rng.u() < E.part;
    if (zone) T.epT = m.t;
    if (pris || (zone && T.epOui)) {
      const l = pris ? 0.7 : 0.78, f = 0.3 + 0.2 * vp;
      T.x = p.p.x + sx * f + c * sz * l; T.z = p.p.z + sz * f - c * sx * l; T.v = Math.min(7.8, vp + (av < 0.1 ? 1.9 : 0.5));
      T.epaule = true; T.charge = Math.abs(av) < E.prend; T.garde = false; return T;
    }
  }
  // sinon entre la balle et son but, à sa distance ; il lit la course du porteur, pas chaque touche de balle
  const pres = Math.abs(zn - b.p.z) < K.but || T.pousse, colle = 1 - USURE.colle * p.usure, marge = clamp(((pres ? K.serre : K.marge) + K.vite * vp) * colle, K.serre * colle, Math.min(K.max, L * 0.6));
  const t = T.passe ? 0.45 : 0.18, avec = lb < 1.3, vx = avec ? p.v.x : b.v.x, vz = avec ? p.v.z : b.v.z;
  T.x = T.bx + vx * t + ux * marge; T.z = T.bz + vz * t + uz * marge; T.v = T.passe ? K.reprend : o.v;
  // (29/12) À la force d'un homme (corps.js, peser), il ne s'arrête plus sur place : lancé vers un porteur qui vient sur lui, il lui faut
  // 0,8 s pour repartir à reculons, et il se retrouvait dans ses pieds (à l'école des dribbles, le crochet ne trompait plus personne : le
  // défenseur était déjà sur la balle, 21 essais réussis sur 64 au lieu de 49). Il vise donc sa place un peu plus près de son but : de ce
  // que son corps a perdu pour changer de vitesse (avance, K.homme contre K.avant), K.cede au plus. Il cède du terrain plus tôt, comme un
  // défenseur qui voit venir, et se retrouve à la distance d'avant ; à la même vitesse que le porteur, rien ne change. (Tout ce qu'il lui
  // faut, sans K.avant : il restait à 3 m, plus aucune feinte de loin ne le prenait, et 3,9 buts par match au lieu de 2,2 sur 18 matchs.)
  if (j.int?.souple && !T.passe) { const plus = avance(vx * ux + vz * uz - (j.v.x * ux + j.v.z * uz)); T.x += ux * plus; T.z += uz * plus; }
  // en garde : près de sa place, devant un porteur qui ne court pas plus vite que ses pas glissés
  const e = hypot(T.x - j.p.x, T.z - j.p.z), vers = p.v.x * ux + p.v.z * uz;
  const garde = !T.passe && d < K.loin && e < (T.garde ? K.sort : K.entre) && vers < (T.garde ? K.tropVite2 : K.tropVite);
  if (garde !== T.garde && m.t - T.gardeT > 0.22) { T.garde = garde; T.gardeT = m.t; }
  return T;
}

/** Celui qu'une main dirige, face au porteur p : la garde vient toute seule (elle ne prend pas la main : le stick commande toujours où il va). */
export function gardeAuto(m, j, p) {
  const b = m.balle, it = j.int, K = j._gd?.on ? MAIN.sort : MAIN.entre;
  const bx = b.p.x - j.p.x, bz = b.p.z - j.p.z, db = hypot(bx, bz) || 1, d = hypot(p.p.x - j.p.x, p.p.z - j.p.z), vp = hypot(p.v.x, p.v.z);
  const ux = -b.p.x * 0.75, uz = butDe(j.e) - b.p.z, cote = ((j.p.x - p.p.x) * ux + (j.p.z - p.p.z) * uz) / (hypot(ux, uz) || 1);
  const court = it.sprint > MAIN.court || !!it.action || it.charge || (it.allure > 0.25 && db > MAIN.pied && (it.dx * bx + it.dz * bz) / db > MAIN.vers);
  if (tientGarde(m, j, d < K.d && vp < K.v && cote > K.cote, court || d > MAIN.sort.d + 0.4 || vp > MAIN.sort.v + 0.6)) { it.contenir = true; it.regard = b.p; }
}

/** Son intention : aller dans la direction (x, z) (unité) à v m/s. */
function courir(it, x, z, v) {
  it.dx = x; it.dz = z; it.allure = Math.min(1, v / CORPS.vTrot); it.sprint = clamp((v - CORPS.vTrot) / (CORPS.vSprint - CORPS.vTrot), 0, 1);
}
/** La vitesse à laquelle il peut arriver à d m d'une place qui bouge à (vx, vz) sans la dépasser, en y allant selon (x, z) (unité). */
const sansDepasser = (d, vx, vz, x, z) => Math.max(0, vx * x + vz * z) + Math.sqrt(2 * 5 * Math.max(0, d - 0.12));

/** (23/12) Le stick est lâché : il suit le porteur p tout seul, à sa distance, sans se jeter. */
export function suivreSeul(m, j, p) {
  const it = j.int, T = tenir(m, j, p, { N: 1, presse: 0, v: AUTO.v, rng: m.rng.duels, sage: true });
  const dx = T.x - j.p.x, dz = T.z - j.p.z, d = hypot(dx, dz) || 1;
  if (d < 0.16 && hypot(p.v.x, p.v.z) < 0.4) { it.dx = it.dz = 0; it.allure = it.sprint = 0; }
  else courir(it, dx / d, dz / d, Math.min(T.v, sansDepasser(d, p.v.x, p.v.z, dx / d, dz / d)));
  it.vaBalle = T.va; it.contenir = tientGarde(m, j, T.garde, T.va); it.regard = m.balle.p;
}

/** (23/12) Le stick est poussé : s'il va à peu près vers sa place face au porteur p, elle l'attire (le cadrage). Sinon gardeAuto. */
export function cadrer(m, j, p) {
  const it = j.int, b = m.balle, d = hypot(p.p.x - j.p.x, p.p.z - j.p.z);
  const T = d < AUTO.loin && !it.action && !it.charge && it.sprint < MAIN.court ? tenir(m, j, p, { N: 1, presse: 1, v: AUTO.v, rng: m.rng.duels, sage: true }) : null;
  if (!T) { gardeAuto(m, j, p); return; }
  const dx = T.x - j.p.x, dz = T.z - j.p.z, e = hypot(dx, dz) || 1, vp = hypot(p.v.x, p.v.z), sx = it.dx, sz = it.dz;
  let k = clamp(((dx * sx + dz * sz) / e - AUTO.vers[0]) / (AUTO.vers[1] - AUTO.vers[0]), 0, 1);
  // à sa place : le stick vers la balle, ou dans le sens du porteur, l'y tient
  if (e < AUTO.colle) {
    const bx = b.p.x - j.p.x, bz = b.p.z - j.p.z, db = hypot(bx, bz) || 1;
    const c = Math.max((bx * sx + bz * sz) / db, vp > 1 ? (p.v.x * sx + p.v.z * sz) / vp : -1), h = clamp((c - 0.2) / 0.4, 0, 1), f = e / AUTO.colle;
    k = Math.max(k * f, h * (1 - f) + k * f);
  }
  if (k <= 0) { gardeAuto(m, j, p); return; }
  const w = AUTO.part * k; let x = sx * (1 - w) + (dx / e) * w * Math.min(1, e / 0.3), z = sz * (1 - w) + (dz / e) * w * Math.min(1, e / 0.3);
  if (e < AUTO.colle && vp > 0.4) { const q = w * (1 - e / AUTO.colle); x += (p.v.x / vp) * q; z += (p.v.z / vp) * q; }
  const l = hypot(x, z) || 1; x /= l; z /= l;
  // son allure : celle du stick, assez pour tenir un porteur lancé, pas assez pour le dépasser
  const vs = it.allure * CORPS.vTrot + it.sprint * (CORPS.vSprint - CORPS.vTrot), voulu = it.allure > 0.7 ? Math.max(vs, Math.min(T.passe ? TENIR.reprend : AUTO.v, vp + 1.2)) : vs;
  courir(it, x, z, vs + (Math.min(voulu, sansDepasser(e, p.v.x, p.v.z, x, z)) - vs) * k);
  it.vaBalle = T.va; if (tientGarde(m, j, T.garde, T.va)) { it.contenir = true; it.regard = b.p; }
}
