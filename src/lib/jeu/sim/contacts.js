// Les contacts entre joueurs : corps contre corps, épaule contre épaule, déséquilibre, tacles debout et glissés
// (bola-app#23). Plus de « séparation » qui déplace les corps sans conséquence : les vitesses changent vraiment.
//
//   · corps : cylindres de 0,33 m (les épaules). Pour une paire qui se recouvre : correction de position au prorata
//     inverse des masses (95 % de la pénétration, 6 cm par pas et 4 cm par passe de démêlage au plus : jamais de saut ;
//     contre un panneau ou dans un coin, l'autre prend la part refusée), impulsion J = −(1 + e) v_rel·n / (1/m₁ + 1/m₂)
//     (e = 0,15) seulement s'ils se rapprochent, frottement tangent 0,3 J. Un joueur lancé dans un autre est freiné,
//     l'autre est poussé ; un choc fort déséquilibre.
//   · épaule : deux joueurs côte à côte, qui vont dans le même sens, dont un charge (bouton, ou l'IA qui va à la
//     balle). Le duel se gagne au moment m (v·n) + F dt (×1,3 pour qui protège la balle) ; le perdant prend du
//     déséquilibre et dérive de côté, le gagnant garde sa ligne.
//   · tacle glissé (bola-app#26) : le tacleur part au sol, couché sur le dos, pieds devant (clip « slide »), et
//     glisse de sa vitesse sur le gazon (7,5 m/s², ~0,9 s) ; tant qu'il glisse hanches au sol (sous 0,25 m), ses deux pieds (table du clip)
//     balaient la balle et les jambes (0,22 m de rayon). Balle touchée d'abord : elle repart le long de la glissade.
//     Jambes du porteur d'abord : il tombe (balayé, ou croc-en-jambe par derrière). Les deux : la balle part et le
//     porteur est déséquilibré. De face, la balle passe presque toujours en premier ; par derrière, les jambes. Il se
//     relève du dos (getup_dos) dès que la glissade s'arrête : environ 2,3 s en tout.
//   · tacle debout : une extension de jambe (clip « shoot2 », rapide) de portée 0,9 m ; réussi si la balle est dans
//     le secteur, sinon un contact qui déséquilibre sans prendre la balle.
//   · le ballon contre les corps (balleCorps) : personne n'est traversé. Jambes et buste en capsules, corps couché ou qui
//     se relève ; la balle en ressort (e = 0,3, frottement 0,5), une frappe contrée n'est plus un tir ; un joueur debout
//     et libre qui la prend dans les jambes la contrôle (moins bien).
//   · (bola-app#26, lot 2) tirage de maillot : un défenseur collé dans le dos du porteur le tient (intention « tire »,
//     ou l'IA qui revient par derrière) : le porteur perd 15 % d'allure, les deux perdent de l'équilibre ; tenu plus de
//     0,8 s, c'est une faute. Protection : le porteur qui protège recule dans le défenseur collé dans son dos (poussée de
//     dos, 420 N) et le déséquilibre. Tacle debout : balle prise, balle contrée (les deux pieds dessus : elle gicle),
//     ou jambes. Fautes légères (JEU.fautes, règle à faire valider par Sabri) : des jambes touchées avant la balle sur
//     le porteur (tacle glissé, tacle debout qui le fait trébucher ou tomber) ou un tirage trop long ; l'arbitre laisse
//     l'avantage (monde.js, pasAvantage) : si l'équipe fautée garde ou reprend la balle dans les 2,5 s, le jeu continue,
//     sinon coup franc au point de la faute.
import { CORPS as C, BALLON, BALLE_CORPS as BC, BX, BZ, JEU, DUELS } from './constantes.js';
import { lancerGeste, tomber, trebucher, genreChute, piedA, hancheA, duree, versMonde, clamp, enrouler, libre } from './corps.js';
import { rouler, pasControle, aimantee, rencontre, vaJouer } from './gestes.js';
import { annoncer, arrivee } from './foulee.js';
import { sortirBalle } from './ballon.js';
import { atan2, cos, hypot, sin } from './maths.js';
import { CLIPS } from './clips.js';

const t1 = { x: 0, y: 0, z: 0 }, t2 = { x: 0, y: 0, z: 0 };

/**
 * Applique un déséquilibre (et ses conséquences : trébucher, tomber). pousse : la direction où le corps est poussé
 * (x, z), qui choisit la chute (corps.js, genreChute) ; genre : une chute imposée (le balayage d'un tacle). Un
 * déséquilibre sous le seuil se voit aussi : le rendu joue le choc reçu (j.chocT, j.chocX, j.chocZ, j.chocF).
 */
export function desequilibrer(m, j, dd, pousse = null, genre = null) {
  if (j.mode === 'sol' || j.mode === 'releve' || dd <= 0) return;
  j.d += dd;
  if (pousse && dd > 0.08) { j.chocT = m.t; j.chocX = pousse.x; j.chocZ = pousse.z; j.chocF = Math.min(1, dd); }
  if (j.d >= C.chute) { const gc = genre ?? (pousse ? genreChute(j, pousse.x, pousse.z) : 'avant'); tomber(j, gc); m.ev('chute', { j: j.i, genre: gc }); }
  else if (j.d >= C.trebuche && j.mode === 'loco') { trebucher(j); m.ev('trebuche', { j: j.i }); }
}

/**
 * Une faute légère (bola-app#26, lot 2) de auteur sur victime : seulement si l'équipe de la victime avait la balle (le
 * porteur, ou une balle libre qu'elle a touchée en dernier à moins de 2 m de lui). L'arbitre regarde l'avantage
 * (monde.js) : la faute est notée avec son point, et le jeu continue. Renvoie vrai si la faute est notée.
 */
export function faute(m, auteur, victime, genre) {
  if (!JEU.fautes || m.terrain === 'rue' || auteur.e === victime.e || victime.gardien) return false; // (dans la rue, pas d'arbitre)
  const b = m.balle;
  const aLaBalle = b.possesseur === victime.i
    || (b.possesseur == null && b.garde == null && b.dernier != null && m.joueurs[b.dernier].e === victime.e && hypot(b.p.x - victime.p.x, b.p.z - victime.p.z) < 2);
  if (!aLaBalle) return false;
  if (m.avantage || m.arret) return false; // (une faute à la fois : la suivante attend que celle-ci soit réglée)
  m.avantage = { e: victime.e, auteur: auteur.i, victime: victime.i, x: victime.p.x, z: victime.p.z, t0: m.t, genre };
  m.stats.fautes++;
  m.ev('faute', { j: auteur.i, o: victime.i, genre, x: victime.p.x, z: victime.p.z });
  return true;
}

/** Le joueur est-il contre un panneau dans la direction (dx, dz) ? */
function contreMur(j, dx, dz) {
  const lim = 0.36;
  return (dx > 0.3 && j.p.x >= BX - lim) || (dx < -0.3 && j.p.x <= -BX + lim) || (dz > 0.3 && j.p.z >= BZ - lim) || (dz < -0.3 && j.p.z <= -BZ + lim);
}

/**
 * Écarte A et B de corr le long de n (de A vers B), au prorata (pa, pb) ; un panneau ne se traverse pas : la part
 * qu'il refuse à l'un (sa composante vers le panneau) est donnée à l'autre, et dans un coin chacun glisse le long de
 * son panneau (deux corps coincés dans un coin ne restent plus l'un dans l'autre).
 */
const LIM_MUR = 0.35;
function bloque(j, dx, dz, out) {
  out.x = (dx > 0 && j.p.x >= BX - LIM_MUR - 1e-9) || (dx < 0 && j.p.x <= -BX + LIM_MUR + 1e-9) ? 0 : dx;
  out.z = (dz > 0 && j.p.z >= BZ - LIM_MUR - 1e-9) || (dz < 0 && j.p.z <= -BZ + LIM_MUR + 1e-9) ? 0 : dz;
  return out;
}
const ca = { x: 0, z: 0 }, cb = { x: 0, z: 0 };
function ecarter(A, B, nx, nz, corr, pa, pb) {
  bloque(A, -nx * corr * pa, -nz * corr * pa, ca);
  bloque(B, nx * corr * pb, nz * corr * pb, cb);
  let sa = -(ca.x * nx + ca.z * nz), sb = cb.x * nx + cb.z * nz;
  const manque = corr - sa - sb;
  if (manque > 1e-6) {
    // l'autre prend ce qui manque, dans les directions qui lui restent ouvertes
    if (sb > 1e-6 || pb === 0) { bloque(B, nx * corr, nz * corr, cb); sb = cb.x * nx + cb.z * nz; }
    if (sa + sb < corr - 1e-6) { bloque(A, -nx * corr, -nz * corr, ca); sa = -(ca.x * nx + ca.z * nz); }
    const tot = sa + sb;
    if (tot > 1e-6) { const k = Math.min(3, corr / tot); ca.x *= k; ca.z *= k; cb.x *= k; cb.z *= k; }
  }
  A.p.x += ca.x; A.p.z += ca.z; B.p.x += cb.x; B.p.z += cb.z;
}

/** Deux passes de plus sur les positions seules : trois corps serrés (contre un panneau) se démêlent ensemble. */
export function demeler(m) {
  const J = m.joueurs, rr = 2 * C.rayon;
  for (let it = 0; it < 2; it++) for (let a = 0; a < J.length; a++) for (let c = a + 1; c < J.length; c++) {
    const A = J[a], B = J[c];
    if (A.absent || B.absent || A.mode === 'sol' || B.mode === 'sol' || A.mode === 'releve' || B.mode === 'releve') continue;
    let nx = B.p.x - A.p.x, nz = B.p.z - A.p.z;
    const d = hypot(nx, nz);
    if (d >= rr || d < 1e-6) continue;
    nx /= d; nz /= d;
    // (au plus 4 cm par passe : deux corps emmêlés, un joueur qui se relève sur un autre, se démêlent en glissant, pas
    // d'un saut)
    // (lot 2 : un relevé emmêlé se démêle doucement, 2 cm par passe : il ne chasse pas l'autre dans un troisième)
    const ia = 1 / A.m, ib = 1 / B.m, corr = Math.min((A.leve ?? 0) > 0 || (B.leve ?? 0) > 0 ? 0.02 : 0.04, 0.95 * (rr - d));
    const murA = contreMur(A, -nx, -nz), murB = contreMur(B, nx, nz);
    const [pa, pb] = parts(A, B, murA, murB, ia, ib);
    ecarter(A, B, nx, nz, corr, pa, pb);
  }
}

/**
 * Qui recule, entre A et B (parts de la correction) : pas celui qui est contre un panneau ; (lot 2) celui qui vient de se
 * relever (j.leve, 0,5 s) se dégage seul, sans pousser l'autre dans un troisième (un relevé emmêlé dans un coin) ;
 * sinon au prorata inverse des masses.
 */
function parts(A, B, murA, murB, ia, ib) {
  if (murA) return [0, 1];
  if (murB) return [1, 0];
  const la = (A.leve ?? 0) > 0, lb = (B.leve ?? 0) > 0;
  if (la && !lb) return [1, 0];
  if (lb && !la) return [0, 1];
  return [ia / (ia + ib), ib / (ia + ib)];
}

/** Corps contre corps, pour toutes les paires (45 au plus). */
export function pasCorpsACorps(m, dt) {
  pasPaires(m, dt);
  tirages(m, dt);
  demeler(m);
}

/**
 * Le tirage de maillot (bola-app#26, lot 2) : le défenseur collé dans le dos du porteur (centres à moins de 0,78 m, il
 * est derrière lui), qui le veut (intention « tire », l'IA qui revient par derrière), le tient : le porteur perd 15 %
 * d'allure (corps.js, tireF), les deux perdent de l'équilibre ; tenu plus de 0,8 s : faute (si elle est sifflée), et le
 * défenseur lâche. Pour le rendu : j.tireCible (le défenseur tend le bras vers lui), j.tirePar (le porteur tiré).
 */
function tirages(m, dt) {
  const b = m.balle, T = DUELS.tirage;
  const p = b.possesseur != null ? m.joueurs[b.possesseur] : null;
  for (const o of m.joueurs) {
    if (o.absent || o.gardien) continue;
    const tient = p && o.e !== p.e && o.int?.tire && o.mode === 'loco' && p.mode !== 'sol' && p.mode !== 'releve' && m.t >= (o.tireRepos ?? -9);
    let ok = false;
    if (tient) {
      const rx = o.p.x - p.p.x, rz = o.p.z - p.p.z, d = hypot(rx, rz);
      // derrière lui : du côté opposé à sa course (ou à son cap s'il est arrêté)
      const s = hypot(p.v.x, p.v.z);
      const fx = s > 0.8 ? p.v.x / s : sin(p.cap), fz = s > 0.8 ? p.v.z / s : cos(p.cap);
      ok = d < T.portee && d > 1e-6 && (rx * fx + rz * fz) < -0.35 * d;
    }
    if (!ok) { if (o.tireCible != null) { o.tireCible = null; o.tireT = 0; } continue; }
    if (o.tireCible !== p.i) { o.tireCible = p.i; o.tireT = 0; m.ev('tirage', { j: o.i, o: p.i }); m.stats.tirages++; }
    o.tireT += dt;
    p.tireF = 0.12; p.tirePar = o.i; o.tireF = 0.12;
    // (au plus 0,6 de déséquilibre par le tirage : il gêne, il ne fait pas tomber)
    if (p.d < 0.6) desequilibrer(m, p, T.desPorteur * dt);
    if (o.d < 0.6) desequilibrer(m, o, T.desTireur * dt);
    if (o.tireT > T.faute) {
      faute(m, o, p, 'tirage');
      o.tireCible = null; o.tireT = 0; o.tireRepos = m.t + T.repos;
    }
  }
}

function pasPaires(m, dt) {
  const J = m.joueurs, rr = 2 * C.rayon;
  for (let a = 0; a < J.length; a++) for (let c = a + 1; c < J.length; c++) {
    const A = J[a], B = J[c];
    if (A.absent || B.absent) continue;
    // au sol (et pendant le relevé), on n'est plus qu'un obstacle bas : les autres l'enjambent
    if (A.mode === 'sol' || B.mode === 'sol' || A.mode === 'releve' || B.mode === 'releve') continue;
    let nx = B.p.x - A.p.x, nz = B.p.z - A.p.z;
    const d = hypot(nx, nz);
    if (d >= rr + 0.15 || d < 1e-6) continue;
    nx /= d; nz /= d;
    epaule(m, A, B, nx, nz, d, dt);
    dos(m, A, B, nx, nz, d, dt);
    if (d >= rr + 0.01) continue;
    // (22/12) qui protège sa balle est campé sur ses appuis : il pèse trois fois plus lourd dans la poussée
    const ia = 1 / (A.m * campe(m, A)), ib = 1 / (B.m * campe(m, B));
    const pen = rr - d, corr = Math.max(0, Math.min((A.leve ?? 0) > 0 || (B.leve ?? 0) > 0 ? 0.02 : 0.06, 0.95 * pen));
    // (un corps collé à un panneau ne recule pas : l'autre prend toute la correction)
    const murA = contreMur(A, -nx, -nz), murB = contreMur(B, nx, nz);
    const [pa, pb] = parts(A, B, murA, murB, ia, ib);
    ecarter(A, B, nx, nz, corr, pa, pb);
    // (le prochain pas d'un geste à root motion ne poussera plus dans l'autre corps)
    if (pen > 0) { A.bloque = A.bloque ?? { x: 0, z: 0 }; A.bloque.x = nx; A.bloque.z = nz; B.bloque = B.bloque ?? { x: 0, z: 0 }; B.bloque.x = -nx; B.bloque.z = -nz; A.bloqueT = B.bloqueT = 1; }
    const rvx = B.v.x - A.v.x, rvz = B.v.z - A.v.z;
    const vn = rvx * nx + rvz * nz;
    // deux joueurs qui se poussent sur place (chacun voudrait passer) : ils se contournent, l'un de chaque côté
    if (pen > -0.005 && hypot(A.v.x, A.v.z) < 0.6 && hypot(B.v.x, B.v.z) < 0.6) {
      if ((A.int?.allure ?? 0) > 0.3) { A.v.x += -nz * 18 * dt; A.v.z += nx * 18 * dt; }
      if ((B.int?.allure ?? 0) > 0.3) { B.v.x -= -nz * 18 * dt; B.v.z -= nx * 18 * dt; }
    }
    if (vn >= 0) continue;
    const jn = (-(1 + C.restitution) * vn) / (ia + ib);
    A.v.x -= jn * nx * ia; A.v.z -= jn * nz * ia;
    B.v.x += jn * nx * ib; B.v.z += jn * nz * ib;
    // frottement tangent
    const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz;
    const jt = clamp(-vt / (ia + ib), -C.frottementCorps * jn, C.frottementCorps * jn);
    A.v.x -= jt * tx * ia; A.v.z -= jt * tz * ia;
    B.v.x += jt * tx * ib; B.v.z += jt * tz * ib;
    // un choc fort déséquilibre (impulsion par unité de masse)
    // (entre coéquipiers, on s'évite : moitié moins)
    const f = A.e === B.e ? 0.5 : 1;
    const dva = jn * ia, dvb = jn * ib;
    // (un joueur lancé dans sa percée tient debout : sim/monde.js, percee)
    // (17/12, la grosse passe : sur six matchs IA, 8 chutes et 11 trébuchements par match venaient de simples chocs de
    // course, un toutes les 8 s de jeu, ce qui fait brouillon) le seuil monte de 1,4 à C.chocSeuil m/s, et un seul
    // choc ne donne jamais plus de C.chocMax de déséquilibre : on trébuche sur un gros choc, on ne tombe que sur deux
    // chocs rapprochés, un tacle ou une charge
    if (dva > C.chocSeuil && !(A.percee > 0)) desequilibrer(m, A, Math.min(C.chocMax, (f * (dva - C.chocSeuil)) / (2 * C.impDes)), { x: -nx, z: -nz });
    if (dvb > C.chocSeuil && !(B.percee > 0)) desequilibrer(m, B, Math.min(C.chocMax, (f * (dvb - C.chocSeuil)) / (2 * C.impDes)), { x: nx, z: nz });
    if (jn * Math.max(ia, ib) > 1.2) m.ev('choc', { a: A.i, b: B.i, force: jn });
  }
}

/** Le poids en plus d'un porteur qui protège sa balle, jambes fléchies, contre celui qui le pousse. */
const campe = (m, j) => (j.int?.protege && m.balle.possesseur === j.i ? 3 : 1);

/**
 * La poussée de dos (bola-app#26, lot 2) : le porteur qui protège la balle (dos à l'adversaire) recule dans le
 * défenseur collé derrière lui : le défenseur est repoussé (420 N) et perd un peu d'équilibre ; le porteur, lui, tient.
 */
function dos(m, A, B, nx, nz, d, dt) {
  if (A.e === B.e || A.gardien || B.gardien || d > 2 * C.rayon + 0.06) return;
  for (const [P, D, s] of [[A, B, 1], [B, A, -1]]) {
    if (!P.int?.protege || m.balle.possesseur !== P.i || D.mode === 'sol' || D.mode === 'releve') continue;
    // le défenseur est dans le dos du porteur (son cap regarde à l'opposé)
    const ux = s * nx, uz = s * nz; // du porteur vers le défenseur
    if (ux * sin(P.cap) + uz * cos(P.cap) > -0.4) continue;
    // (le défenseur contre un panneau ne recule plus : la poussée l'écraserait dans le coin)
    if (contreMur(D, ux, uz)) continue;
    const F = DUELS.dos.force;
    D.v.x += (F / D.m) * ux * dt; D.v.z += (F / D.m) * uz * dt;
    // (22/12 : il ne recule pas de plus d'un demi-mètre par seconde sous la poussée, le défenseur bute contre lui)
    const vr = -(P.v.x * ux + P.v.z * uz) - 0.5;
    if (vr > 0) { P.v.x += vr * ux; P.v.z += vr * uz; }
    if (D.d < 0.5) desequilibrer(m, D, DUELS.dos.des * dt);
    if (m.t - (P.dosT ?? -9) > 0.8) { P.dosT = m.t; m.ev('dos', { j: P.i, o: D.i }); }
    P.appuiX = ux; P.appuiZ = uz; P.appuiF = 0.6; P.appuiT = m.t;
  }
}

function epaule(m, A, B, nx, nz, d, dt) {
  if (A.e === B.e || A.gardien || B.gardien) return;
  if (!(A.mode === 'loco' && B.mode === 'loco')) return;
  const sa = hypot(A.v.x, A.v.z), sb = hypot(B.v.x, B.v.z);
  if (sa < 1.5 || sb < 1.5) return;
  // côte à côte, dans le même sens
  const ca = (A.v.x * B.v.x + A.v.z * B.v.z) / (sa * sb);
  if (ca < cos((50 * Math.PI) / 180)) return;
  // côte à côte : la normale presque perpendiculaire à la course commune ; on ne garde que sa part latérale
  let ux = A.v.x + B.v.x, uz = A.v.z + B.v.z; const ul = hypot(ux, uz) || 1; ux /= ul; uz /= ul;
  const nu = nx * ux + nz * uz;
  if (Math.abs(nu) > 0.5) return;
  let lx = nx - nu * ux, lz = nz - nu * uz; const ll = hypot(lx, lz) || 1; lx /= ll; lz /= ll;
  nx = lx; nz = lz;
  const engA = A.int?.charge ? 1 : A.int?.vaBalle ? 0.6 : 0.15;
  const engB = B.int?.charge ? 1 : B.int?.vaBalle ? 0.6 : 0.15;
  const prA = A.int?.protege || m.balle.possesseur === A.i ? 1.3 : 1, prB = B.int?.protege || m.balle.possesseur === B.i ? 1.3 : 1;
  const Fa = C.forceEpaule * engA, Fb = C.forceEpaule * engB;
  // (pour le rendu : chacun s'appuie vers l'autre, buste penché selon la poussée qu'il reçoit et qu'il donne)
  A.appuiX = nx; A.appuiZ = nz; A.appuiF = (Fa + Fb) / (2 * C.forceEpaule); A.appuiT = m.t;
  B.appuiX = -nx; B.appuiZ = -nz; B.appuiF = A.appuiF; B.appuiT = m.t;
  // les deux se poussent l'un l'autre, de côté
  A.v.x -= (Fb / A.m) * nx * dt; A.v.z -= (Fb / A.m) * nz * dt;
  B.v.x += (Fa / B.m) * nx * dt; B.v.z += (Fa / B.m) * nz * dt;
  // qui gagne : le moment latéral, une part de l'élan (le plus lourd et le plus lancé tient sa ligne) et la force
  const mA = (A.m * (Math.max(0, A.v.x * nx + A.v.z * nz) + 0.15 * sa) + Fa * 0.1) * prA * (1 - 0.4 * A.d);
  const mB = (B.m * (Math.max(0, -(B.v.x * nx + B.v.z * nz)) + 0.15 * sb) + Fb * 0.1) * prB * (1 - 0.4 * B.d);
  const ecart = (mA - mB) / (mA + mB + 1e-6);
  const perdant = ecart > 0 ? B : A, gagnant = ecart > 0 ? A : B;
  const f = Math.abs(ecart);
  if (f > 0.08) {
    // dérive latérale du perdant
    const s = perdant === B ? 1 : -1;
    desequilibrer(m, perdant, f * 1.1 * dt * 6, { x: s * nx, z: s * nz });
    perdant.v.x += s * nx * f * 3 * dt; perdant.v.z += s * nz * f * 3 * dt;
  }
  if (m.t - (A.epauleT ?? -9) > 0.6 && (engA >= 1 || engB >= 1)) {
    A.epauleT = m.t; B.epauleT = m.t;
    m.ev('epaule', { a: A.i, b: B.i, gagnant: gagnant.i });
    m.stats.epaules++;
  }
}

/**
 * La portée des pieds pendant la glissade (hanches au sol) : le plus loin devant le corps (z, m) et leur écart moyen
 * de côté (x, m, repère du joueur : la jambe gauche, tendue, mène).
 */
let porteeG = null;
function porteeGlissade() {
  if (porteeG) return porteeG;
  let z = 0.8, sx = 0, n = 0;
  for (let t = 0; t <= duree('slide'); t += 1 / 30) {
    if (hancheA('slide', t) > 0.3) continue;
    for (let p = 0; p < 2; p++) { piedA('slide', t, p, t1); z = Math.max(z, t1.z); sx += t1.x; n++; }
  }
  return (porteeG = { z, x: n ? sx / n : 0 });
}

/** Demande un tacle (glissé ou debout). */
export function demanderTacle(m, j, glisse) {
  if (!libre(j) || j.gardien) return false;
  const s = hypot(j.v.x, j.v.z);
  const cible = m.balle;
  // vers la balle
  const h = atan2(cible.p.x - j.p.x, cible.p.z - j.p.z);
  if (glisse) {
    // (bola-app#26) le vrai tacle glissé : le corps part au sol, couché sur le dos, pieds devant (clip slide), et
    // glisse de sa vitesse sur le gazon (freinGlissade). La glissade vise où sera la balle quand les pieds y arrivent :
    // la portée des pieds devant le corps (table du clip, ~1 m) et la vitesse de départ (bornée) sont choisies pour ça.
    const { z: portee, x: decale } = porteeGlissade();
    const a = C.freinGlissade;
    const [vmin, vmax] = C.vGlissade;
    // (bola-app#32, lot A2) la portée de la glissade vient de la course : v0 = 1,2 + 0,95 v (3,2 m/s arrêté, 7,6 m/s au
    // sprint : de 0,7 à 3,9 m de glissade, plus les pieds devant) ; elle ne se règle plus sur la balle (avant : la vitesse
    // qu'il fallait pour y arriver). Le timing compte : trop tôt ou trop loin, la glissade s'arrête court.
    const v0 = clamp(1.2 + 0.95 * s, vmin, vmax);
    let bx = cible.p.x, bz = cible.p.z, hb = j.cap;
    for (let k = 0; k < 3; k++) {
      // (le corps vise à côté de la balle : ce sont les pieds, décalés de côté, qui doivent passer dessus ; la direction
      // vise où sera la balle quand les pieds y arrivent)
      const cx = bx - decale * cos(hb), cz = bz + decale * sin(hb);
      hb = atan2(cx - j.p.x, cz - j.p.z);
      const L = Math.max(0, hypot(cx - j.p.x, cz - j.p.z) - portee);
      // le temps pour couvrir L en glissant (v0 t − a t² / 2 = L), sinon le bout de la glissade
      const disc = v0 * v0 - 2 * a * L;
      const T = disc > 0 ? (v0 - Math.sqrt(disc)) / a : v0 / a;
      bx = cible.p.x + cible.v.x * T; bz = cible.p.z + cible.v.z * T;
    }
    j.cap = Math.abs(enrouler(hb - j.cap)) < 1.4 || s < 2 ? hb : j.cap;
    lancerGeste(j, 'slide', { taux: 1.15, type: 'tacle', donnees: { vLim: v0, v0, glisse: { x: sin(j.cap), z: cos(j.cap) }, commande: 'tacle' } });
    j.mode = 'sol'; j.solT = 0; j.recup = 3;
    j.v.x = sin(j.cap) * v0; j.v.z = cos(j.cap) * v0;
  } else {
    j.cap = h;
    lancerGeste(j, 'shoot2', { taux: 1.6, type: 'tacleDebout', finApresImpact: 0.2, donnees: { commande: 'recuperer' } });
  }
  m.stats.tacles++;
  return true;
}

/** Pendant un tacle : le balayage du pied, et ses conséquences. */
export function pasTacle(m, j) {
  const g = j.g;
  if (!g) return;
  const b = m.balle;
  if (g.type === 'tacle') {
    // le balayage : tant que le tacleur est au sol et glisse (hanches sous 0,3 m, encore lancé), ses deux pieds
    // balaient la balle et les jambes des adversaires ; la balle touchée part le long de la glissade, les jambes
    // touchées tombent (balayé de côté ou de face, croc-en-jambe par derrière)
    if (g.donnees.fini) return;
    const sv = hypot(j.v.x, j.v.z);
    if (hancheA(g.nom, g.t) > 0.25) { if (g.t > duree(g.nom) * 0.5) { g.donnees.fini = true; finTacle(m, j); } return; }
    if (sv < 0.6) { g.donnees.fini = true; finTacle(m, j); return; }
    // (22/12) prise sans partenaire devant : son pied crochète la balle et l'emmène jusqu'au bout de la glissade (elle
    // repartait moins vite que lui, il lui passait dessus)
    if (g.donnees.emmene && b.dernier === j.i && b.possesseur == null && b.garde == null) {
      const v = sv + 0.2;
      b.v.x = sin(j.cap) * v; b.v.z = cos(j.cap) * v; rouler(b);
    }
    const rr = C.rayonJambes;
    for (let pied = 0; pied < 2; pied++) {
      piedA(g.nom, g.t, pied, t1);
      versMonde(j.cap, t1.x, t1.z, t2);
      const fx = j.p.x + t2.x, fz = j.p.z + t2.z;
      // la balle (22/12 : au pied, ou contre le tibia ; elle passait à travers la jambe quand le pied la manquait de peu)
      if (!g.donnees.balle && b.garde == null && b.p.y < 0.5) {
        const kx = j.p.x + sin(j.cap) * 0.35, kz = j.p.z + cos(j.cap) * 0.35, ex = fx - kx, ez = fz - kz;
        const u = clamp(((b.p.x - kx) * ex + (b.p.z - kz) * ez) / (ex * ex + ez * ez || 1), 0, 1);
        if (hypot(b.p.x - fx, b.p.z - fz) < rr + BALLON.R || hypot(b.p.x - kx - ex * u, b.p.z - kz - ez * u) < 0.07 + BALLON.R) {
          g.donnees.balle = m.t; g.donnees.impactH = hancheA(g.nom, g.t);
          issueBalle(m, j, g, sv);
        }
      }
      // les jambes des adversaires
      for (const o of m.joueurs) {
        if (o.absent || o.e === j.e || o.mode === 'sol' || o.gardien || g.donnees['j' + o.i]) continue;
        // (toute la jambe balaie : le segment du genou, 0,35 m devant les hanches, au pied)
        const kx = j.p.x + sin(j.cap) * 0.35, kz = j.p.z + cos(j.cap) * 0.35;
        const ex = fx - kx, ez = fz - kz, E = ex * ex + ez * ez || 1;
        const u = clamp(((o.p.x - kx) * ex + (o.p.z - kz) * ez) / E, 0, 1);
        const dj = hypot(o.p.x - kx - ex * u, o.p.z - kz - ez * u);
        // (bola-app#32, lot A2) la glissade passe juste devant ses pieds, la balle déjà jouée ou loin : le porteur lancé
        // saute par-dessus (clip « saut », player3) au lieu d'être fauché
        if (dj < rr + C.rayonJambes + 0.35 && dj >= rr + C.rayonJambes - 0.02 && !g.donnees['s' + o.i] && sauter(m, o, j)) { g.donnees['s' + o.i] = m.t; continue; }
        if (dj < rr + C.rayonJambes && o.g?.type !== 'saut') {
          g.donnees['j' + o.i] = m.t;
          const balleAvant = g.donnees.balle && g.donnees.balle < m.t;
          // par derrière (le porteur file dans le sens de la glissade) : croc-en-jambe ; sinon balayé
          const memeSens = o.v.x * sin(j.cap) + o.v.z * cos(j.cap) > 1.5;
          // (la faute : les jambes avant la balle ; elle se note avant la chute, quand le porteur a encore la balle)
          if (!balleAvant) faute(m, j, o, memeSens ? 'derriere' : 'glisse');
          desequilibrer(m, o, balleAvant ? 0.6 : 1.2, { x: sin(j.cap), z: cos(j.cap) }, memeSens ? 'croc' : 'balaye');
          m.ev('tacleJambes', { j: j.i, o: o.i, balleAvant: !!balleAvant, h: hancheA(g.nom, g.t) });
        }
      }
    }
  } else if (g.type === 'tacleDebout' && !g.fait && g.t < g.impact) {
    // (22/12) son pied vise la balle, là où elle sera à l'impact
    const h = (g.impact - g.t) / g.taux;
    if (h < 0.24 && b.garde == null) {
      rencontre(b, j, h, R0);
      const L = R0.d || 1, al = ((R0.x - j.p.x - j.v.x * h) * sin(j.cap) + (R0.z - j.p.z - j.v.z * h) * cos(j.cap)) / L;
      if (R0.d < 0.9 + BALLON.R && al > 0.6 && R0.y < 0.6) annoncer(j, m.t + h, CLIPS[g.nom]?.piedImpact?.pied === 'd' ? 1 : 0, 'interieur', R0.x, R0.y, R0.z, sin(j.cap), cos(j.cap));
    }
  } else if (g.type === 'tacleDebout' && !g.fait && g.t >= g.impact) {
    g.fait = true; g.impactAge = g.age;
    const fx = sin(j.cap), fz = cos(j.cap);
    const rx = b.p.x - j.p.x, rz = b.p.z - j.p.z, d = hypot(rx, rz);
    const al = d > 0 ? (rx * fx + rz * fz) / d : 1;
    const p = b.possesseur != null ? m.joueurs[b.possesseur] : null;
    const dp = p && p.e !== j.e ? hypot(p.p.x - j.p.x, p.p.z - j.p.z) : 99;
    // (bola-app#26, lot 2) la balle sous le pied du porteur : les deux pieds la touchent ensemble, elle gicle (contrée)
    const dbp = p && p.e !== j.e ? hypot(b.p.x - p.p.x, b.p.z - p.p.z) : 99;
    // (bola-app#32, lot A2, point 15 : l'issue ne se tire plus au sort — selon l'angle : la balle sous le pied du porteur et
    // le défenseur pile dans son axe (moins de 10° de sa course, ou de son regard s'il marche), les deux pieds se
    // rencontrent sur la balle, contrée ; un peu de côté, ou la balle plus loin de son pied, le défenseur la prend)
    const pv0 = p ? hypot(p.v.x, p.v.z) : 0;
    const hx = pv0 > 0.8 ? p.v.x / pv0 : sin(p?.cap ?? 0), hz = pv0 > 0.8 ? p.v.z / pv0 : cos(p?.cap ?? 0);
    const deFaceP = !!p && ((j.p.x - p.p.x) * hx + (j.p.z - p.p.z) * hz) / Math.max(0.1, dp) > DUELS.contre.axe;
    if (b.garde == null && b.p.y < 0.6 && d < 0.9 + BALLON.R && al > 0.64 && d < dp - 0.05 && dbp < DUELS.contre.pied && deFaceP) {
      // (elle gicle du côté où était la balle par rapport au défenseur, à 70° de lui, 3,5 m/s, en l'air)
      const cote = (rx * fz - rz * fx) >= 0 ? 1 : -1;
      const h = atan2(fx, fz) + cote * 1.22;
      const sv = 3.5;
      b.v.x = sin(h) * sv; b.v.z = cos(h) * sv; b.v.y = 1.1;
      b.w.x = 0; b.w.y = cote * 10; b.w.z = 0;
      b.dernier = j.i; b.dernierT = m.t; b.possesseur = null; b.recepteur = null; b.tir = null;
      desequilibrer(m, p, 0.25, { x: fx, z: fz });
      desequilibrer(m, j, 0.15, { x: -fx, z: -fz });
      m.ev('tacleContre', { j: j.i, o: p.i, dbp });
      m.stats.contresTacle++;
    } else if (b.garde == null && b.p.y < 0.6 && d < 0.9 + BALLON.R && al > 0.64 && d < dp - 0.05 && !vientDePrendre(m, p)) {
      // (prise : le pied tendu la ramène devant le défenseur ; 22/12 : elle l'attend à un demi-mètre quand il reprend ses
      // appuis, au lieu de filer à 3,5 m/s vers le premier venu)
      const T = 0.32, cx = j.p.x + fx * 0.5 + j.v.x * T * 0.6 - b.p.x, cz = j.p.z + fz * 0.5 + j.v.z * T * 0.6 - b.p.z;
      const k = Math.min(1 / T, 4 / (hypot(cx, cz) || 1));
      b.v.x = cx * k; b.v.z = cz * k; b.v.y = 0.2;
      rouler(b);
      b.dernier = j.i; b.dernierT = m.t; b.possesseur = j.i; b.recepteur = null; b.tir = null;
      b.priseT = m.t;
      // (sa passe ou sa frappe déjà armée : la jambe est partie, la balle n'y est plus)
      if (p && p.g?.type === 'frappe' && !p.g.fait) p.g.donnees.perdue = true;
      m.ev('tacleBalle', { j: j.i, debout: true, dbp });
      m.stats.vols++;
    } else if (p && dp < 0.95) {
      // (les jambes sans la balle ; la faute se note avant le choc, balle encore à lui. Un contact jambe contre jambe qui le fait trébucher : l'arbitre siffle une fois sur deux par derrière ou de
      // côté, une fois sur sept de face ; toujours s'il tombe)
      const pv = hypot(p.v.x, p.v.z), pfx = pv > 0.8 ? p.v.x / pv : sin(p.cap), pfz = pv > 0.8 ? p.v.z / pv : cos(p.cap);
      const deFace = ((j.p.x - p.p.x) * pfx + (j.p.z - p.p.z) * pfz) > 0.3 * dp;
      // (le choc des jambes : 0,4 à 0,85 de déséquilibre)
      const dd = 0.4 + 0.45 * m.rng.duels.u();
      const u = m.rng.duels.u();
      if (p.d + dd >= C.chute || (p.d + dd >= C.trebuche && u < (deFace ? 0.15 : 0.5))) faute(m, j, p, 'debout');
      desequilibrer(m, p, dd, { x: fx, z: fz });
      m.ev('tacleJambes', { j: j.i, o: p.i, debout: true });
    } else {
      j.plante = 0.45;
    }
  }
}

/** (22/12) Il vient de gagner la balle au tacle : elle ne se reprend pas dans l'instant (les tacles se répondaient en 0,1 s). */
const vientDePrendre = (m, p) => !!p && m.balle.dernier === p.i && m.t - m.balle.priseT < 0.4;

function finTacle(m, j) {
  const g = j.g;
  if (g.donnees.balle) m.stats.vols++;
  if (!g.donnees.balle) j.plante = 0.45;
  // (bola-app#32, lot A2) raté (ni balle ni jambes) : le tacleur reste au sol un court instant (0,7 s) avant de se
  // relever ; réussi : il se relève vite (corps.js, relever)
  g.donnees.rate = !g.donnees.balle && !Object.keys(g.donnees).some((k) => /^j\d+$/.test(k));
  m.ev('tacleFin', { j: j.i, rate: g.donnees.rate, balle: !!g.donnees.balle });
}

/**
 * (bola-app#32, lot A2) L'issue d'un tacle glissé qui touche la balle d'abord, sans hasard : selon où est la balle et
 * l'angle d'attaque.
 *   · contrée : la balle est encore au pied du porteur (à moins de 0,65 m de lui) et le tacle vient de face (plus de
 *     110° entre la glissade et la course du porteur) : les deux pieds la touchent, elle gicle de côté (du côté opposé à
 *     la jambe qui mène, 55° de la glissade), en l'air ; le porteur est déséquilibré ;
 *   · prise proprement (sinon : de côté, ou la balle loin de son pied) : déviée vers un coéquipier du tacleur s'il en a un
 *     devant lui (cône de 60°, 3 à 14 m), à la vitesse d'une passe ; sinon elle reste près du tacleur, qui la garde (1 à
 *     2,5 m/s le long de la glissade) et se relève vite.
 */
function issueBalle(m, j, g, sv) {
  const b = m.balle;
  const p = b.possesseur != null ? m.joueurs[b.possesseur] : null;
  const gx = sin(j.cap), gz = cos(j.cap);
  const dPied = p && p.e !== j.e ? hypot(b.p.x - p.p.x, b.p.z - p.p.z) : 9;
  const ps = p ? hypot(p.v.x, p.v.z) : 0;
  const angle = p && ps > 0.5 ? Math.acos(clamp((p.v.x * gx + p.v.z * gz) / ps, -1, 1)) : Math.PI / 2;
  b.dernier = j.i; b.dernierT = m.t; b.possesseur = null; b.recepteur = null; b.tir = null;
  if (p && p.e !== j.e && dPied < 0.65 && angle > (110 * Math.PI) / 180) {
    // contrée : du côté opposé à la jambe gauche qui mène (vers la droite de la glissade), 55° de la glissade
    const h = j.cap - (55 * Math.PI) / 180, sb = clamp(2.5 + 0.3 * sv + 0.2 * ps, 3, 5.5);
    b.v.x = sin(h) * sb; b.v.z = cos(h) * sb; b.v.y = 1.6;
    b.w.x = 0; b.w.y = 12; b.w.z = 0;
    desequilibrer(m, p, 0.35, { x: gx, z: gz });
    g.donnees.issue = 'contree';
    m.ev('tacleContre', { j: j.i, o: p.i, glisse: true, h: g.donnees.impactH });
    m.stats.contresTacle = (m.stats.contresTacle ?? 0) + 1;
    return;
  }
  // prise proprement : vers un coéquipier devant, sinon gardée près de lui
  let vers = null, vd = 99;
  for (const o of m.joueurs) {
    if (o.absent || o.e !== j.e || o === j || o.gardien || o.mode === 'sol') continue;
    const rx = o.p.x - b.p.x, rz = o.p.z - b.p.z, d = hypot(rx, rz);
    if (d < 3 || d > 14) continue;
    if ((rx * gx + rz * gz) / d < cos((30 * Math.PI) / 180)) continue;
    if (d < vd) { vd = d; vers = o; }
  }
  if (vers) {
    const v = Math.sqrt(5.5 * 5.5 + 2 * 1.35 * vd), rx = vers.p.x + vers.v.x * 0.4 - b.p.x, rz = vers.p.z + vers.v.z * 0.4 - b.p.z, L = hypot(rx, rz) || 1;
    b.v.x = (rx / L) * v; b.v.z = (rz / L) * v; b.v.y = 0.1;
    b.recepteur = vers.i;
  } else {
    const v = sv + 0.2;
    b.v.x = gx * v; b.v.z = gz * v; b.v.y = 0;
    g.donnees.emmene = true;
  }
  rouler(b);
  g.donnees.issue = 'prise';
  m.ev('tacleBalle', { j: j.i, h: g.donnees.impactH, propre: true, vers: vers?.i ?? null });
}

/** (lot A2) Le porteur lancé (plus de 3 m/s, debout, libre) saute par-dessus la glissade : vrai s'il saute. */
function sauter(m, o, j) {
  const s = hypot(o.v.x, o.v.z);
  if (s < 3 || o.mode !== 'loco' || !CLIPS.saut || o.gardien) return false;
  // (22/12) il ne saute que la glissade qu'il voit venir : pas celle qui arrive dans son dos
  const rx = j.p.x - o.p.x, rz = j.p.z - o.p.z;
  if ((rx * o.v.x + rz * o.v.z) / s < -0.35 * hypot(rx, rz)) return false;
  // (il saute dans sa course, au-dessus des jambes du tacleur)
  o.cap = atan2(o.v.x, o.v.z);
  lancerGeste(o, 'saut', { taux: 1.35, rm: true, echelle: clamp(s / (4 * 1.35), 0.6, 1.6), type: 'saut', fin: duree('saut') * 0.92 });
  m.ev('saut', { j: o.i, o: j.i });
  return true;
}

// ── le ballon contre les corps ──
const R0 = { x: 0, y: 0, z: 0, d: 0 };
/**
 * (22/12) La balle qui va heurter les jambes d'un joueur debout : il met le pied. Un dixième de seconde avant le choc
 * (balleCorps), le pied du côté de la balle est annoncé, le rendu l'y mène ; avant, elle rebondissait dans le vide, à 25 cm
 * d'une jambe qui courait ailleurs.
 */
export function preparerContres(m) {
  const b = m.balle;
  if (b.garde != null || b.p.y > 0.6) return;
  for (const j of m.joueurs) {
    if (j.absent || j.gardien || j.mode === 'sol' || j.mode === 'releve' || (j.ct && j.ct.t > m.t && j.ct.t - m.t > 0.02)) continue;
    if (j.demande || (j.g && j.g.type !== 'controle') || (b.dernier === j.i && m.t - b.dernierT < 0.3)) continue;
    if (Math.abs(b.p.x - j.p.x) > 1.9 || Math.abs(b.p.z - j.p.z) > 1.9) continue;
    if (b.recepteur != null && b.dernier != null && j.e === m.joueurs[b.dernier].e) continue;
    const t = arrivee(b, j, BC.jambes[2] + BALLON.R + 0.02);
    if (!(t > 0.02 && t < 0.13)) continue;
    rencontre(b, j, t, R0);
    if (R0.d > BC.jambes[2] + BALLON.R + 0.05 || R0.y > 0.45) continue;
    const rx = R0.x - j.p.x - j.v.x * t, rz = R0.z - j.p.z - j.v.z * t, L = hypot(rx, rz) || 1;
    // (le même pied d'un pas à l'autre : la jambe lancée ne laisse pas sa place à l'autre au dernier moment)
    const pied = j.ctControle === b.dernierT && Math.abs(j.ct.t - m.t - t) < 0.06 ? j.ct.pied : rx * cos(j.cap) - rz * sin(j.cap) > 0 ? 0 : 1;
    annoncer(j, m.t + t, pied, 'interieur', R0.x, R0.y, R0.z, rx / L, rz / L);
    j.ctControle = b.dernierT; // (s'il la contrôle au lieu de la contrer : le même pied, la même surface)
  }
}
const pc = { x: 0, y: 0, z: 0 };
/**
 * La balle ne traverse personne : jambes (capsule du sol à 0,9 m, r 0,14), buste (0,9 à 1,6 m, r 0,2), corps couché
 * (le long du cap, à 0,15 m) ou qui se relève. Une balle qui entre dans une capsule en ressort par la normale, sa vitesse
 * relative au corps réfléchie (e = 0,3) et freinée de côté (μ = 0,5). Ignorés : le porteur qui la conduit, un joueur
 * qui frappe ou tacle (ses gestes la touchent eux-mêmes), celui qui vient de la toucher (0,15 s), les gardiens
 * (gardien.js : mains et corps). Une frappe contrée n'est plus un tir ; le corps touché devient le dernier à l'avoir
 * jouée. Renvoie l'index du joueur touché, ou -1.
 */
export function balleCorps(m) {
  const b = m.balle;
  if (b.garde != null || b.p.y > 1.6 + BALLON.R + 0.2) return -1;
  // (correctifs #32, D11 du contrôle du jeu) la balle aimantée au pied d'un porteur debout ne rebondit sur aucun autre
  // corps : un coéquipier ou un adversaire qui la frôle ne la libère pas (avant : trois pertes en une seconde contre un
  // coéquipier collé, 4 pertes par match « au contact ») ; on la prend au tacle ou à la récupération (tacle debout)
  // (22/12, Sabri : « pas d'angle mort où on a l'impression d'avoir un bug de physique bizarre ») elle traversait pourtant les
  // jambes d'un défenseur planté devant : poussée dans ses tibias (plus de BC.vTibia), elle y bute et revient mollement au
  // porteur, qui l'a toujours. Un coéquipier s'écarte
  const P = b.possesseur != null ? m.joueurs[b.possesseur] : null;
  const tenue = !!P && P.mode !== 'sol' && P.mode !== 'releve' && (libre(P) || P.mode === 'frein' || P.mode === 'pivot' || (P.g?.type === 'controle' && P.g.donnees?.prise) || (P.g?.type === 'tacleDebout' && P.g.fait) || vaJouer(P)) && aimantee(m, P);
  const R = BALLON.R;
  for (const j of m.joueurs) {
    if (j.absent || j.gardien) continue;
    if (tenue && (j.e === P.e || j.mode === 'sol' || j.mode === 'releve')) continue;
    if (j.i === b.possesseur && j.mode !== 'sol' && j.mode !== 'releve') continue;
    // (22/12 : le coup de pied parti, ses jambes arrêtent de nouveau une balle qui lui revient)
    if (j.demande || (j.g?.type === 'frappe' && (!j.g.fait || j.g.age - j.g.impactAge < 0.2)) || j.g?.type === 'tacle' || j.g?.type === 'tacleDebout') continue;
    if (b.dernier === j.i && m.t - b.dernierT < BC.ignore) continue;
    // (un petit pont réussi : ses jambes écartées laissent passer la balle, monde.js)
    if ((j.ouvertT ?? -9) > m.t) continue;
    // (17/12 soir, Sabri : « la balle revient et rebondit sur lui […] ça devient la base du jeu ») une passe ne rebondit
    // plus sur le corps de celui qui la reçoit ni sur ses coéquipiers debout : c'est le contrôle (gestes.js) qui la prend
    if (b.recepteur != null && b.dernier != null && j.e === m.joueurs[b.dernier].e && j.mode !== 'sol' && j.mode !== 'releve') continue;
    const dx0 = b.p.x - j.p.x, dz0 = b.p.z - j.p.z;
    if (dx0 * dx0 + dz0 * dz0 > 1.2 * 1.2) continue;
    // (17/12, six matchs mesurés : 3 passes par match contrées du corps par le presseur collé au passeur, puis une
    // mêlée) la passe sort du pressing : juste après le coup de pied, l'adversaire debout ne la contre que si elle
    // vient droit sur lui ; à côté de son axe, elle passe (pour la couper, il tacle ou il coupe la ligne)
    if (b.recepteur != null && b.dernier != null && m.t - b.dernierT < BC.sortPasse && j.e !== m.joueurs[b.dernier].e && j.mode !== 'sol' && j.mode !== 'releve') {
      const vb = hypot(b.v.x, b.v.z);
      if (vb > 3 && Math.abs(dx0 * b.v.z - dz0 * b.v.x) / vb > BC.axe) continue;
    }
    // le point le plus proche sur l'axe de la capsule touchée, et son rayon
    let r = 0;
    if (j.mode === 'sol') {
      const [hl, y, rr] = BC.sol;
      const fx = sin(j.cap), fz = cos(j.cap);
      const u = clamp(dx0 * fx + dz0 * fz, -hl, hl);
      pc.x = j.p.x + fx * u; pc.y = y; pc.z = j.p.z + fz * u; r = rr;
    } else {
      const caps = j.mode === 'releve' ? [BC.releve] : [BC.jambes, BC.buste];
      let best = Infinity;
      for (const [y0, y1, rr] of caps) {
        const y = clamp(b.p.y, y0, y1);
        const d = hypot(dx0, b.p.y - y, dz0) - rr;
        if (d < best) { best = d; pc.x = j.p.x; pc.y = y; pc.z = j.p.z; r = rr; }
      }
    }
    let nx = b.p.x - pc.x, ny = b.p.y - pc.y, nz = b.p.z - pc.z;
    const d = hypot(nx, ny, nz);
    if (d >= r + R || d < 1e-6) continue;
    if (tenue && -((b.v.x - j.v.x) * nx + (b.v.z - j.v.z) * nz) / d < BC.vTibia) continue;
    // un joueur debout et libre qui la reçoit dans les jambes ou le buste : un contrôle (moins bon), pas un rebond
    if (!tenue && j.mode !== 'sol' && j.mode !== 'releve' && b.p.y < 1.45 && pasControle(m, j, true)) return j.i;
    nx /= d; ny /= d; nz /= d;
    // hors de la capsule
    sortirBalle(b, pc.x, pc.y, pc.z, nx, ny, nz, r + R);
    // la vitesse relative au corps, réfléchie et freinée de côté
    const rx = b.v.x - j.v.x, ry = b.v.y, rz = b.v.z - j.v.z;
    const vn = rx * nx + ry * ny + rz * nz;
    if (vn >= 0) continue;
    const jn = -(1 + (tenue ? BC.eTibia : BC.e)) * vn;
    let ox = rx + jn * nx, oy = ry + jn * ny, oz = rz + jn * nz;
    const tn = ox * nx + oy * ny + oz * nz;
    const tx = ox - tn * nx, ty = oy - tn * ny, tz = oz - tn * nz, tl = hypot(tx, ty, tz);
    if (tl > 1e-6) { const k = Math.max(0, 1 - (BC.mu * jn) / tl); ox = tn * nx + tx * k; oy = tn * ny + ty * k; oz = tn * nz + tz * k; }
    b.v.x = ox + j.v.x; b.v.y = oy; b.v.z = oz + j.v.z;
    b.w.x *= 0.4; b.w.y *= 0.4; b.w.z *= 0.4;
    const vin = -vn;
    // (22/12) la balle conduite bute dans ses tibias et revient mollement : elle est toujours au porteur ; pour la lui
    // prendre, il faut jouer la balle, du pied
    // (lancé droit dans ses jambes, plus vite que BC.vPerdue : la balle est perdue, elle traîne entre eux, au premier qui la joue)
    if (tenue && (vin < BC.vPerdue || vaJouer(P))) return j.i;
    // (un frôlement lent, une balle calée entre un corps et un panneau : le corps ne « joue » pas la balle, il reste
    // libre de la contrôler au pas suivant)
    if (vin < 1.5) continue;
    if (b.possesseur !== j.i) b.possesseur = null;
    if (b.tir && b.tir.e !== j.e) m.ev('contre', { j: j.i, v: vin });
    b.tir = null;
    if (b.recepteur != null && b.recepteur !== j.i) b.recepteur = null;
    b.dernier = j.i; b.dernierT = m.t;
    if (b.p.y < 0.45 && j.mode !== 'sol' && j.mode !== 'releve') annoncer(j, m.t, j.ct && Math.abs(j.ct.t - m.t) < 0.06 ? j.ct.pied : dx0 * cos(j.cap) - dz0 * sin(j.cap) > 0 ? 0 : 1, 'interieur', b.p.x, b.p.y, b.p.z, nx, nz, b.v.x, b.v.z);
    m.stats.contres = (m.stats.contres ?? 0) + 1;
    if (vin > 6) m.ev('balleCorps', { j: j.i, v: vin });
    return j.i;
  }
  return -1;
}
