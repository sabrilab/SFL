// Comprendre une passe (23/12, Bola : « il faut qu'il y ait une réelle compréhension des passes. Parce que là, on dirait juste qu'il la
// passe un peu dans la direction, mais c'est tout »). Avant : le partenaire le plus aligné avec le stick, servi à la même force d'où qu'il
// soit, là où sa vitesse du moment l'aurait mené ; lui venait au-devant de la balle, même lancé : une fois sur trois il faisait demi-tour.
//
//   · À QUI (quiVise). Le pouce montre une direction à une douzaine de degrés près. Entre deux partenaires possibles, celui que le stick
//     désigne le mieux ET qui peut la recevoir : ligne ouverte, démarqué, lancé dans l'espace.
//   · OÙ et À QUELLE FORCE (servir). On essaie des points autour de lui : là où il sera s'il continue, dans l'espace devant, dans ses pieds,
//     du côté où son défenseur n'est pas. Pour chacun, l'heure à laquelle il peut y être (tempsCourse), la force qui y mène la balle à
//     cette heure-là (forcePour), et l'avance qui reste sur le premier adversaire capable de la couper en route. Le meilleur est servi.
//   · ET LUI (rencontrer). Il sait où elle vient : libre, il garde sa course et la prend dans sa foulée ; serré, il vient au-devant.
//
// Rien ne triche : la balle roule comme les autres (sim/ballon.js), chacun court comme il court (sim/corps.js) ; tout est calculé, sans
// tirage au sort. Les deux formules (course et roulement) sont recalées sur le moteur : tools/jeu-banc-passes.ts.
import { CORPS as C, BALLON, G, LB, TERRAIN, sens, suivreTerrain } from './constantes.js';
import { sin, cos, atan2, exp, hypot, acos } from './maths.js';
import { clamp, enrouler } from './corps.js';

let LX = 0, LZ = 0; // (la passe vise dans l'aire de jeu, à 80 cm des lignes)
suivreTerrain(() => { LX = TERRAIN.l / 2 - 0.8; LZ = LB - 0.8; });
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * Le temps (s) qu'il faut à j pour être en (x, z), à la course vm au plus, à portee m près : son élan le porte s'il est dans le bon sens,
 * et coûte s'il ne l'est pas. Écart avec le moteur : 4 centièmes.
 */
export function tempsCourse(j, x, z, vm = C.vSprint, portee = 0) {
  const dx = x - j.p.x, dz = z - j.p.z, D = hypot(dx, dz), d = D - portee;
  const s = hypot(j.v.x, j.v.z), c = s > 0.2 && D > 1e-3 ? (j.v.x * dx + j.v.z * dz) / (s * D) : 1;
  const occupe = j.mode === 'sol' ? 1.6 : j.mode === 'releve' ? 0.9 : j.mode === 'pivot' ? 0.25 : j.mode === 'geste' ? 0.3 : 0;
  if (d <= 0.02) return occupe;
  const V = 1.08 * vm * j.k.vite * j.frais;
  if (j.int?.souple && !j.gardien) return homme(s, c, D, d, V, j.mode) + occupe;
  return toutDroit(d, V, s) + 0.04 * s * (1 - c) * Math.sqrt(Math.max(0, 1 - c)) + occupe;
}
/** Le temps de faire d m tout droit, parti à v0 m/s, vers sa pointe V : x(t) = V t − (V − v0) (1 − e^(−kt)) / k ; deux pas de Newton. */
function toutDroit(d, V, v0) {
  if (d <= 0.02) return 0;
  const k = C.a0 / V; v0 = Math.min(v0, V * 0.98);
  let t = d / V + ((V - v0) / (V * k)) * (1 - exp((-k * d) / V));
  for (let i = 0; i < 2; i++) { const e = exp(-k * t); t += (d - (V * t - ((V - v0) * (1 - e)) / k)) / (V - (V - v0) * e); }
  return Math.max(t, 0);
}
/**
 * (29/12) Le temps d'un corps qui a la force d'un homme (ceux que mène l'ordinateur : corps.js, peser). Le calcul d'avant, juste pour un corps qui tourne
 * sans rien y perdre, lui promettait la balle 0,3 à 0,8 s trop tôt dès qu'il avait à tourner : les passes étaient servies et prises là où il n'arrivait
 * pas (sur 18 matchs, 4 passes ratées de plus sur 100 et deux sorties de plus par match). Mesuré sur 756 courses, à 0, 2, 3,5, 5 et 6,5 m/s, le point
 * à 1, 2, 3, 5, 8 et 12 m, tous les 30° :
 *  - devant ou de côté : le temps tout droit avec ce qu'il a d'élan vers le point, ou le temps de tuer son élan de travers (travers, s par m/s), le plus
 *    long des deux (norme 4) ; son élan à contresens coûte recul s par m/s. Trop lancé pour que son virage passe par le point (tourne : ce qu'un homme
 *    pousse de côté, m/s²), il freine d'abord : freine s par m/s de trop ;
 *  - dans son dos (dos : le cosinus, 145°) et lancé à plus de pivotVitesse : il se retourne. Sous volte.v, sur un appui planté (pivot : le temps du
 *    demi-tour, et la part de sa pointe où il repart) ; au-dessus, en pleine course (volte : le temps à 5 m/s, ce qu'ajoute chaque m/s, et la même part).
 * Écart avec le moteur : 5 centièmes en moyenne ; au pire, lancé à plus de 5 m/s pour un point à moins de 3 m sur son côté (il passe devant et revient).
 */
const HOMME = { recul: 0.22, travers: 0.2, freine: 0.15, tourne: 6.8, dos: -0.82, pivot: [0.66, 0.75], volte: [1.18, 0.06, 0.9] };
function homme(s, c, D, d, V, mode) {
  const H = HOMME;
  if (c < H.dos && s > C.pivotVitesse && mode !== 'pivot') return s < C.volte.v ? H.pivot[0] + toutDroit(d, V, H.pivot[1] * V) : H.volte[0] + H.volte[1] * (s - 5) + toutDroit(d, V, H.volte[2] * V);
  const sn = Math.sqrt(Math.max(0, 1 - c * c)), long = toutDroit(d, V, Math.max(0, s * c)) + H.recul * Math.max(0, -s * c), travers = H.travers * s * sn;
  const a = long * long, b = travers * travers, t = Math.sqrt(Math.sqrt(a * a + b * b));
  return sn > 1e-3 ? t + H.freine * Math.max(0, s - Math.sqrt((H.tourne * D) / (2 * sn))) : t;
}
/**
 * (29/12) Ce que son élan coûte (s) à un corps qui a la force d'un homme pour aller au point à (dx, dz) de lui, à D m, de plus que s'il y courait déjà :
 * pour le calcul rapide d'ia.js (tempsArrivee), qui ne comptait qu'un demi-tour d'avant. 0 pour les autres corps.
 */
export function detour(j, dx, dz, D) {
  if (!j.int?.souple || j.gardien || D < 0.05) return 0;
  const s = hypot(j.v.x, j.v.z); if (s < 0.3) return 0;
  const V = 1.08 * C.vSprint * j.k.vite * j.frais;
  return Math.max(0, homme(s, (j.v.x * dx + j.v.z * dz) / (s * D), D, D, V, j.mode) - toutDroit(D, V, s));
}
/**
 * (29/12) La vitesse au-dessus de laquelle le virage de j ne passe plus par le point à (dx, dz) de lui, à D m : celle du cercle qui part dans sa course
 * et passe par le point, avec ce qu'il pousse de côté (force, m/s² : HOMME.tourne pour celui qui se dépêche). 99 : il y va tout droit, ou il ne bouge
 * pas encore. Sans elle, un corps qui a la force d'un homme prend ses virages au large, à pleine vitesse : il arrive tard et court plus qu'il ne faut.
 */
export function virage(j, dx, dz, D, force = HOMME.tourne) {
  const s = hypot(j.v.x, j.v.z); if (s < 0.8 || D < 0.05) return 99;
  const c = (j.v.x * dx + j.v.z * dz) / (s * D), sn = c <= 0 ? 1 : Math.abs(j.v.x * dz - j.v.z * dx) / (s * D);
  return sn < 0.05 ? 99 : Math.max(1.2, Math.sqrt((force * D) / (2 * sn)));
}

// La balle qui roule : elle freine d'elle-même (g1) et d'autant plus qu'elle va vite (k v², l'air ; moins au-delà de 11 m/s : la crise de
// traînée). v² + g1/k décroît en e^(−2kx) : la vitesse et l'heure à chaque mètre sont exactes.
let G1; suivreTerrain(() => { G1 = BALLON.muRoule * G; }); // (29/12 : le parquet et le sable freinent autrement que l'herbe)
const FREIN = [[7, 0.0256], [9, 0.0248], [11, 0.022], [13, 0.0167], [16, 0.013], [20, 0.0122]];
function freinAir(v0) {
  for (let i = 1; i < FREIN.length; i++) if (v0 < FREIN[i][0]) { const [a, ka] = FREIN[i - 1], [b, kb] = FREIN[i]; return ka + (kb - ka) * clamp((v0 - a) / (b - a), 0, 1); }
  return FREIN[FREIN.length - 1][1];
}
const oR = { t: 0, v: 0 };
/** Une balle au sol partie à v0 : à d m de là, l'heure (s) et sa vitesse (m/s) ; t = 9 si elle n'y arrive pas. */
export function roule(v0, d, out = oR) {
  const k = freinAir(v0), q = G1 / k, v2 = (v0 * v0 + q) * exp(-2 * k * d) - q;
  if (v2 <= 0.05) { out.t = 9; out.v = 0; return out; }
  const v = Math.sqrt(v2), r = Math.sqrt(k / G1);
  out.v = v; out.t = (atan2(v0 * r, 1) - atan2(v * r, 1)) / Math.sqrt(G1 * k);
  return out;
}
/** La vitesse de départ pour qu'elle soit d m plus loin dans T s. */
export function forcePour(d, T) {
  let v = d / T + 1.1 * T;
  for (let i = 0; i < 4; i++) { const R = roule(v, d); if (R.t >= 9) { v += 2; continue; } v += ((R.t - T) * v * v) / d * 0.9; }
  return v;
}

const REGLAGE = {
  pouce: 13, manette: 9, libre: 32, // écart-type (degrés) de ce que montre le stick ; au repos, son corps
  arret: 70,                        // (24/12) balle arrêtée, sans rien montrer : le mieux placé, où qu'il soit devant lui (elle allait au second poteau, coupée une fois sur trois)
  reaction: 0.2, jambe: 0.55,       // un adversaire : le temps de comprendre (s), et jusqu'où sa jambe va (m)
  avance: 0.34,                     // l'avance qui suffit sur lui (s) : au-delà, elle ne compte plus
  force: [7.2, 14.5],               // m/s au départ
  arrive: [4.6, 10.5],              // m/s à l'arrivée : trop douce elle se coupe, trop forte elle se contrôle mal
  part: 0.6, hors: 0.5,             // (24/12) derrière le tireur d'un coup franc : deux partenaires sont au moins à tant l'un de l'autre pour le stick (rad) ; un qu'on ne voit pas compte comme s'il était à tant de plus
};

/** L'avance (s) d'une balle partie de (bx, bz) à v0 vers (x, z) sur le premier adversaire qui peut la couper ; pour : celui à qui elle va, même d'en face (un duo dans la rue, aventure/echange.js). */
export function avanceSur(m, e, bx, bz, x, z, v0, plafond = 1, pour = null) {
  const dx = x - bx, dz = z - bz, D = hypot(dx, dz) || 1, ux = dx / D, uz = dz / D; let mini = plafond;
  for (const o of m.joueurs) {
    if (o.absent || o.e === e || o === pour || o.mode === 'sol') continue;
    const rx = o.p.x + o.v.x * 0.15 - bx, rz = o.p.z + o.v.z * 0.15 - bz, l = rx * ux + rz * uz, lat = Math.abs(rx * uz - rz * ux);
    if (l < -1.5 || l > D + 6 || lat > 7) continue;
    // (là où il est le plus près de sa ligne, un peu avant, un peu après : c'est là qu'il la coupe)
    const jambe = o.gardien ? 0.8 : REGLAGE.jambe;
    for (const f of [-1.6, -0.7, 0, 0.8, 1.9]) {
      const s = clamp(l + f * Math.max(0.5, lat * 0.6), 0.25, D - 0.25), px = bx + ux * s, pz = bz + uz * s, tb = roule(v0, s).t;
      const d = hypot(o.p.x - px, o.p.z - pz);
      // (contre le pied du passeur : c'est son corps qui la bloque, sans avoir à bouger)
      const to = d < 0.42 ? 0 : REGLAGE.reaction * (d < 1 ? 0.6 : 1) + tempsCourse(o, px, pz, 6.6, jambe);
      if (to - tb < mini) mini = to - tb;
    }
  }
  return mini;
}

const ESSAIS = []; // les points essayés autour du receveur : lui, puis douze directions sur six distances
for (const r of [0, 0.9, 1.8, 2.9, 4.2, 5.8, 7.6]) for (let a = 0; a < (r ? 12 : 1); a++) ESSAIS.push([r * sin((a * Math.PI) / 6), r * cos((a * Math.PI) / 6), r]);

/**
 * Comment servir o : le point (x, z), la force v0 et l'heure t (s après le départ), écrits dans out ; out.note, ce que vaut cette passe
 * (au-delà de 1, elle est bonne) ; out.avance, l'avance sur le premier adversaire (s).
 * veut : { dx, dz } la direction montrée (unité), ou null ; profonde : 0 (une passe) à 1 (dans le dos de la défense) ; forte : elle part
 * plus vite ; force : la dose de la jauge (1 : la bonne).
 */
export function servir(m, j, o, { veut = null, profonde = 0, forte = false, force = 1 } = {}, out = {}) {
  const b = m.balle, bx = b.p.x, bz = b.p.z, e = j.e, s = sens(e), so = hypot(o.v.x, o.v.z), it = o.int;
  // (où il va : sa course, un peu ce qu'il veut ; sans élan, il l'attend dans ses pieds)
  const vv = it ? (it.allure * C.vTrot + it.sprint * (C.vSprint - C.vTrot)) * 0.35 : 0, wx = 0.65 * o.v.x + (it ? it.dx * vv : 0), wz = 0.65 * o.v.z + (it ? it.dz * vv : 0);
  const vmax = profonde ? C.vSprint : Math.max(C.vCourse, Math.min(C.vSprint, so + 1.2)), vm = forte ? 17 : REGLAGE.force[1], plus = forte ? 3 : 0;
  let bn = -Infinity;
  for (let i = 0; i < ESSAIS.length; i++) {
    const [ex, ez] = ESSAIS[i], x = o.p.x + ex, z = o.p.z + ez;
    if (Math.abs(x) > LX || Math.abs(z) > LZ) continue;
    const dx = x - bx, dz = z - bz, d = hypot(dx, dz);
    if (d < 2 || d > 24) continue;
    const av = ez * s; if (profonde && av < 2) continue;
    const tj = tempsCourse(o, x, z, vmax) + 0.06; // (l'heure où il peut y être)
    // (ni molle, ni trop appuyée : elle arrive entre 4,6 et 10,5 m/s)
    const mini = Math.max(REGLAGE.force[0], forcePourArriver(REGLAGE.arrive[0] + plus, d)), maxi = Math.max(mini, Math.min(vm, forcePourArriver(REGLAGE.arrive[1] + plus, d)));
    let commun = (profonde ? 0.1 : 0.03) * av;
    // la direction montrée (le pouce désigne quelqu'un, à 14° près, pas un point)
    if (veut) { const a = Math.max(0, acos(clamp((dx * veut.dx + dz * veut.dz) / d, -1, 1)) - 0.25) / 0.2; commun -= 0.12 * a * a; }
    // la force de tous les jours, plus loin plus fort ; et si un adversaire la menace, la plus tendue
    for (let q = 0; q < 2; q++) {
      const vite = q ? maxi : forte ? 15.5 : 8.6 + 0.34 * d;
      const v0 = clamp(Math.min(vite, forcePour(d, Math.max(tj, 0.15))) * force, mini, maxi), R = roule(v0, d), T = R.t, vArr = R.v;
      if (tj > T + 0.12) break; // (il n'y sera pas)
      // son élan : la vitesse qu'il lui faut pour y être à l'heure, contre celle qu'il a ; la prendre sans freiner ni se retourner
      let n = commun - 0.17 * hypot(ex / T - wx, ez / T - wz) - 0.14 * T;
      if (n < bn - 1.6) break; // (inutile de regarder les adversaires : elle ne passera pas devant)
      // l'espace à l'arrivée, puis la ligne
      let pres = 1; for (const a of m.joueurs) if (!a.absent && a.e !== e && a !== o && a.mode !== 'sol') pres = Math.min(pres, tempsCourse(a, x, z, 6.6, 0.4) - T);
      n += 0.5 * clamp(pres, -0.4, 0.7);
      const L = n + 0.95 < bn ? -1 : avanceSur(m, e, bx, bz, x, z, v0, 1, o);
      n += L < 0 ? 1.4 * Math.max(-1, L) - 0.5 : 0.95 * lisse(L / REGLAGE.avance);
      if (vArr > 9) n -= 0.06 * (vArr - 9);
      if (n > bn) { bn = n; out.x = x; out.z = z; out.v0 = v0; out.t = T; out.avance = L; out.pres = pres; }
      if (L >= REGLAGE.avance || v0 >= maxi - 0.2) break; // (elle passe : pas besoin de plus fort)
    }
  }
  out.note = bn;
  return bn > -Infinity ? out : null;
}
/** La vitesse de départ pour arriver à v, d m plus loin. */
function forcePourArriver(v, d) { const k = freinAir(v + 1.5), q = G1 / k; return Math.sqrt((v * v + q) * exp(2 * k * d) - q); }

const oS = {}, uV = { dx: 0, dz: 0 };
const pV = { a: 0, vu: false };
/**
 * (24/12) Derrière le tireur d'un coup franc (V : A.vue, sim/mur.js, vueTireur), la caméra est basse : les distances vers le but s'écrasent, et celui qu'on voit à
 * gauche est à trente degrés de l'axe. Où son corps paraît dans l'image, vu de la balle : l'angle a, 0 vers le haut, positif vers la gauche ; et s'il est
 * dans l'image (vu).
 */
function dansLaVue(V, b, x, z) {
  const s = sin(V.a), c = cos(V.a), px = b.p.x - V.x, pz = b.p.z - V.z, qx = x - V.x, qz = z - V.z, fb = px * s + pz * c, f = qx * s + qz * c, l = qx * c - qz * s;
  if (f < 0.6) { pV.a = l > 0 ? 2.6 : -2.6; pV.vu = false; return pV; }
  const h = (V.corps - V.h) / f;
  pV.a = atan2(l / f - (px * c - pz * s) / fb, h - (V.balle - V.h) / fb); pV.vu = Math.abs(l / f) < V.large && h > -V.bas;
  return pV;
}
const montres = [];
/**
 * Celui que montre le stick dans cette image : chacun répond à la part du tour la plus proche de lui. Deux presque du même côté (l'un à côté du mur, l'autre au
 * second poteau) : on écarte leurs parts, sinon on n'aurait jamais pu choisir le plus loin.
 */
function quiMontre(m, j, dx, dz, vue) {
  const h = enrouler(atan2(dx, dz) - vue.axe); let n = 0;
  for (const o of m.joueurs) {
    if (o.absent || o.e !== j.e || o === j || o.gardien) continue;
    const V = dansLaVue(vue, m.balle, o.p.x, o.p.z), Q = (montres[n++] ??= { o: null, a: 0, vu: false }); Q.o = o; Q.a = V.a; Q.vu = V.vu;
  }
  for (let i = 1; i < n; i++) for (let k = i; k > 0 && montres[k].a < montres[k - 1].a; k--) { const q = montres[k]; montres[k] = montres[k - 1]; montres[k - 1] = q; }
  for (let t = 0; t < 4; t++) for (let i = 1; i < n; i++) { const e = (REGLAGE.part - (montres[i].a - montres[i - 1].a)) / 2; if (e > 0) { montres[i - 1].a -= e; montres[i].a += e; } }
  let best = null, bd = Infinity;
  for (let i = 0; i < n; i++) { const Q = montres[i], d = Math.abs(enrouler(Q.a - h)) + (Q.vu ? 0 : REGLAGE.hors); if (d < bd) { bd = d; best = Q.o; } }
  return best;
}

/**
 * À qui le stick (dx, dz) demande la passe. aide : 1 au pouce, moins à la manette ; repos : le stick n'est pas poussé, il la donne au
 * mieux placé devant lui ; avant : celui qu'il avait choisi l'instant d'avant (l'élan est lancé, il ne change pas pour un rien). Ne
 * change rien au monde.
 */
export function quiVise(m, j, dx, dz, aide = 1, repos = false, avant = null, vue = null) {
  const L = hypot(dx, dz); if (L < 1e-6) return null;
  if (vue && !repos) return quiMontre(m, j, dx, dz, vue);
  const b = m.balle, h = atan2(dx, dz), sig = repos ? (m.arret?.tireur === j.i ? REGLAGE.arret : REGLAGE.libre) : aide >= 1 ? REGLAGE.pouce : REGLAGE.manette;
  let best = null, bn = -Infinity;
  for (const o of m.joueurs) {
    if (o.absent || o.e !== j.e || o === j || o.gardien) continue;
    const ox = o.p.x - b.p.x, oz = o.p.z - b.p.z, d = hypot(ox, oz); if (d < 1) continue;
    // (on le vise là où il est ; un peu devant lui s'il court ; rarement tout au bout de sa course)
    const t = clamp(d / 9.5, 0.25, 1.5), a0 = enrouler(atan2(ox, oz) - h), da = enrouler(atan2(ox + o.v.x * t, oz + o.v.z * t) - h - a0);
    let z2 = Infinity; for (const f of [0, 0.35, 0.7, 1]) { const z = ((a0 + f * da) * 57.3) / sig; z2 = Math.min(z2, z * z + 2.4 * f * f); }
    // ce que vaut la passe, à l'œil : sa ligne, son défenseur, la distance
    const v0 = clamp(forcePourArriver(7.5, d), 8, 14), l = avanceSur(m, j.e, b.p.x, b.p.z, o.p.x + o.v.x * t * 0.7, o.p.z + o.v.z * t * 0.7, v0, 0.6);
    let lib = 4; for (const a of m.joueurs) if (!a.absent && a.e !== j.e && !a.gardien) lib = Math.min(lib, hypot(a.p.x - o.p.x, a.p.z - o.p.z));
    const n = -0.5 * z2 + 0.7 * clamp(l / 0.4, -1, 1) + 0.14 * lib + (repos ? 0.05 * clamp(oz * sens(j.e), -6, 8) : 0) - (d < 2.5 ? 0.9 : 0) - 0.06 * Math.max(0, d - 13) + (o.i === avant ? 0.45 : 0) - (vue && !dansLaVue(vue, b, o.p.x, o.p.z).vu ? 2 : 0);
    if (n > bn) { bn = n; best = o; }
  }
  return best;
}

/** Le service d'une passe au sol en cours : revu dix fois par seconde pendant l'élan, une dernière fois au contact (gestes.js, viser). */
export function servicePasse(m, j, spec, o, frais) {
  const S = (spec._service ??= { t: -9, i: -1 });
  if (frais || S.i !== o.i || m.t - S.t > 0.1) {
    const l = spec.dx != null && spec.humain ? hypot(spec.dx, spec.dz) : 0; uV.dx = l ? spec.dx / l : 0; uV.dz = l ? spec.dz / l : 0;
    const force = spec.humain && spec.p != null ? 0.86 + 0.42 * clamp(spec.p, 0, 1) : 1;
    const R = servir(m, j, o, { veut: l > 0.2 ? uV : null, profonde: spec.type === 'profondeur' ? 0.4 + 0.6 * (spec.p ?? 0.3) : 0, forte: !!spec.puissante, force }, oS);
    S.t = m.t; S.i = o.i; S.ok = !!R; if (R) { S.x = R.x; S.z = R.z; S.v0 = R.v0; S.dans = R.t; S.avance = R.avance; S.note = R.note; }
    if (R && o.e !== j.e && spec.v0) { S.v0 = spec.v0; S.dans = roule(S.v0, hypot(S.x - m.balle.p.x, S.z - m.balle.p.z)).t; } // (deux qui échangent dans la rue : à la force qu'il a choisie)
  }
  return S.ok ? S : null;
}

const oL = { x: 0, z: 0, angle: 0, t: 0, avance: 0 };
/**
 * La ligne est fermée au sol : la lever par-dessus celui qui la ferme. L'angle qu'il faut pour passer au-dessus de lui (et de ceux qui
 * peuvent s'en mêler), l'endroit où elle retombe dans la course de o, l'avance qu'il y a sur le premier adversaire (s). null si on ne
 * peut pas : un adversaire collé au pied, ou o trop près.
 */
export function parDessus(m, j, o, out = oL) {
  const b = m.balle, bx = b.p.x, bz = b.p.z; let x = o.p.x, z = o.p.z, T = 0, t = 1;
  for (let k = 0; k < 3; k++) {
    const dx = x - bx, dz = z - bz, d = hypot(dx, dz); if (d < 4.5 || d > 19) return null;
    T = 0.62; // (32° au moins)
    for (const a of m.joueurs) {
      if (a.absent || a.e === j.e || a.mode === 'sol') continue;
      const rx = a.p.x + a.v.x * 0.3 - bx, rz = a.p.z + a.v.z * 0.3 - bz, l = (rx * dx + rz * dz) / d, lat = Math.abs(rx * dz - rz * dx) / d;
      // (sans l'air, à s m du pied elle est à s tan(θ) (1 − s / d) : au-dessus de sa tête s'il est sur la ligne, de sa jambe s'il est à côté)
      if (l > 0.3 && l < d - 1 && lat < 1.7) T = Math.max(T, (lat < 0.8 ? 2.1 : 1.5) / (l * (1 - l / d)));
    }
    if (T > 2.1) return null;
    t = Math.sqrt((2 * d * T) / G);
    x = clamp(o.p.x + o.v.x * t * 0.92, -LX, LX); z = clamp(o.p.z + o.v.z * t * 0.92, -LZ, LZ);
  }
  if (tempsCourse(o, x, z, C.vSprint, 0.4) > t + 0.1) return null;
  let L = 1; for (const a of m.joueurs) if (!a.absent && a.e !== j.e && a.mode !== 'sol') L = Math.min(L, tempsCourse(a, x, z, 6.8, 0.5) - t);
  out.x = x; out.z = z; out.t = t; out.angle = atan2(T, 1); out.avance = L;
  return out;
}

/**
 * (25/12) Voir venir : j aura la balle en (x, z) dans `dans` s ; combien de temps il lui restera avant qu'un adversaire (o) soit sur lui (t, en s ; 9 :
 * personne ne vient). Celui qui lui court dessus prend encore de la vitesse (tempsCourse) ; celui qui trottine garde son allure ; les autres ne comptent que tout près.
 * Une équipe plus faible (m.force) le voit venir plus tard, une plus forte, plus tôt.
 */
const VIENT = { loin: 10, court: 3, trotte: 1.8, pres: 1.6, bras: 0.9, mini: 3.4, vite: 7.2, niveau: 0.9 };
const oV = { t: 9, o: null };
export function venir(m, j, x, z, dans = 0) {
  oV.t = 9; oV.o = null;
  for (const o of m.joueurs) {
    if (o.absent || o.gardien || o.e === j.e || o.mode === 'sol' || o.mode === 'releve' || o.g?.type === 'elimine') continue;
    const rx = x - o.p.x, rz = z - o.p.z, d = hypot(rx, rz);
    if (d > VIENT.loin) continue;
    const v = (o.v.x * rx + o.v.z * rz) / (d || 1);
    if (v < VIENT.trotte && d > VIENT.pres) continue;
    const t = (v > VIENT.court ? tempsCourse(o, x, z, VIENT.vite, VIENT.bras) : Math.max(0, d - VIENT.bras) / Math.max(v, d > VIENT.pres ? VIENT.trotte : VIENT.mini)) - dans;
    if (t < oV.t) { oV.t = t; oV.o = o; }
  }
  if (oV.o) oV.t += VIENT.niveau * (1 - (m.force?.[j.e] ?? 1));
  return oV;
}

/** Elle roule (ou rebondit à peine) : vision.js sait où elle va ; en l'air, c'est l'affaire de ia.js (rdv). */
export const rouleAuSol = (b) => b.garde == null && b.p.y < 0.6 && b.v.y < 2;

const RDV = { x: 0, z: 0, t: 0, v: 0 };
/**
 * Le receveur d'une passe au sol : où il la prend, sur son chemin (x, z), dans t s, et l'allure v qui l'y mène. Libre, il garde sa course
 * et la prend dans sa foulée, là où elle a été servie ; un adversaire peut arriver avant, il vient au-devant. null si elle ne roule plus.
 */
export function rencontrer(m, j) {
  const b = m.balle, v = hypot(b.v.x, b.v.z);
  if (v < 0.6) return null;
  const P = b.service?.b === b.dernierT ? b.service : null, A = (j._rdv ??= { b: -9, t: -9, h: 0 });
  if (A.b !== b.dernierT) { A.b = b.dernierT; A.t = -9; A.h = -1; }
  if (m.t - A.t > 0.05) {
    const ux = b.v.x / v, uz = b.v.z / v; let bc = Infinity, bt = 0, bx = 0, bz = 0;
    for (let d = 0.3; d < 26; d += d < 6 ? 0.45 : 0.7) {
      const R = roule(v, d); if (R.t > 2.8) break;
      const x = b.p.x + ux * d, z = b.p.z + uz * d;
      if (Math.abs(x) > TERRAIN.l / 2 + 0.6 || Math.abs(z) > LB + 0.4) break;
      const late = tempsCourse(j, x, z, C.vSprint * 0.97, 0.28) - R.t, T = Math.max(R.t, 0.15);
      // (l'heure ; le retard ; ce qu'il faut changer à sa course ; l'écart avec ce que le passeur a voulu)
      let k = 0.3 * R.t + (late > 0 ? 6 * late : 0) + 0.15 * hypot((x - j.p.x) / T - j.v.x, (z - j.p.z) / T - j.v.z);
      if (P && P.i === j.i) k += 0.2 * Math.min(3, hypot(x - P.x, z - P.z));
      for (const o of m.joueurs) { if (o.absent || o.e === j.e || o.mode === 'sol') continue; const g = tempsCourse(o, x, z, 6.8, 0.6) + 0.08 - R.t; if (g < 0.3) k += 2.4 * (0.3 - g); }
      if (A.h >= 0 && Math.abs(m.t + R.t - A.h) < 0.12) k -= 0.16; // (il ne change pas d'avis pour un rien)
      if (k < bc) { bc = k; bt = R.t; bx = x; bz = z; }
    }
    if (bc === Infinity) return null;
    A.t = m.t; A.h = m.t + bt; A.x = bx; A.z = bz;
  }
  RDV.x = A.x; RDV.z = A.z; RDV.t = Math.max(0.05, A.h - m.t);
  RDV.v = hypot(A.x - j.p.x, A.z - j.p.z) / RDV.t;
  return RDV;
}
/**
 * Il court à sa rencontre, à l'allure qui l'y met à l'heure : lancé, il n'arrête pas sa course ; en avance, il ralentit et l'attend, face à
 * elle. Écrit son intention ; faux si elle ne roule plus vers lui.
 */
export function allerLaPrendre(m, j, it) {
  const R = rencontrer(m, j); if (!R) return false;
  const b = m.balle, dx = R.x - j.p.x, dz = R.z - j.p.z, D = hypot(dx, dz), s = hypot(j.v.x, j.v.z);
  it.regard = b.p; it.vaBalle = true;
  if (D < 0.4 && s > 1.5 && R.t < 0.4) { it.dx = j.v.x / s; it.dz = j.v.z / s; allure(it, s); return true; } // (elle est là : il la prend en courant)
  if (D < 0.3) { it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0; return true; }
  it.dx = dx / D; it.dz = dz / D;
  // (le temps de prendre son allure : il part un peu plus fort que la moyenne qu'il lui faut)
  // (29/12 : et pas plus vite que son virage ne le permet. Lancé droit sur un point tout proche, un corps qui a la force d'un homme tournait
  // autour sans jamais y passer ; il ralentit d'abord, et tempsCourse compte ce temps-là)
  allure(it, Math.min(clamp(R.v + 0.5 * Math.max(0, R.v - s), 1.2, C.vSprint), it.souple ? virage(j, dx, dz, D) : 99));
  return true;
}
/** L'allure et le sprint d'une intention, pour courir à v m/s. */
function allure(it, v) { it.allure = Math.min(1, v / C.vTrot); it.sprint = clamp((v - C.vTrot) / (C.vSprint - C.vTrot), 0, 1); }
