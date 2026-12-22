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
// Ici, seulement où il va et comment ; le tacle se décide dans ia.js (tacleIA). Aucun hasard hors du flux passé en paramètre.
import { PAS, butDe } from './constantes.js';
import { cos, exp, hypot, sin } from './maths.js';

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
};
/** La garde de celui qu'une main dirige : à moins de d m d'un porteur qui va à moins de v m/s, devant lui (cote m vers son but). */
const MAIN = {
  entre: { d: 2.9, v: 3.6, cote: 0.25 }, sort: { d: 3.5, v: 4.3, cote: -0.15 },
  court: 0.25, pied: 1.5, vers: 0.55, // il court : au sprint, ou le stick vers une balle à plus de 1,5 m (à 57° près)
};

/**
 * La garde ne clignote pas : prise ou quittée, elle tient au moins un tiers de seconde (mesuré avant : une sur trois durait moins de
 * 0,3 s, la balle passant et repassant un seuil à chaque touche). coupe : il va à la balle ou tente un geste, elle cesse tout de suite.
 */
export function tientGarde(m, j, veut, coupe) {
  const G = (j._gd ??= { on: false, t: -9 });
  if (coupe) { G.on = false; G.t = -9; return false; }
  if (veut !== G.on && m.t - G.t > 0.35) { G.on = veut; G.t = m.t; }
  return G.on;
}

/**
 * Où va le défenseur j face au porteur p. o : { N (son niveau : 1 normal), presse (sa part de temps à fermer, 0 → 1), v (sa vitesse
 * pour venir), rng (le flux de hasard) }. Rend l'objet gardé sur lui (j._ten) : x, z, v : sa place et sa vitesse au plus ; garde : en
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
  if (vp > K.epaule.v && d < 2.4) {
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
  const pres = Math.abs(zn - b.p.z) < K.but || T.pousse, marge = clamp((pres ? K.serre : K.marge) + K.vite * vp, K.serre, Math.min(K.max, L * 0.6));
  const t = T.passe ? 0.45 : 0.18, avec = lb < 1.3, vx = avec ? p.v.x : b.v.x, vz = avec ? p.v.z : b.v.z;
  T.x = T.bx + vx * t + ux * marge; T.z = T.bz + vz * t + uz * marge; T.v = T.passe ? K.reprend : o.v;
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
