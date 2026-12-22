// Les contacts entre joueurs : corps contre corps, épaule contre épaule, déséquilibre (bola-app#23) ; les tacles sont dans
// tacles.js. Plus de « séparation » qui déplace les corps sans conséquence : les vitesses changent vraiment.
//
//   · corps : cylindres de 0,33 m (les épaules). Pour une paire qui se recouvre : correction de position au prorata
//     inverse des masses (95 % de la pénétration, 6 cm par pas et 4 cm par passe de démêlage au plus : jamais de saut ;
//     contre un panneau ou dans un coin, l'autre prend la part refusée), impulsion J = −(1 + e) v_rel·n / (1/m₁ + 1/m₂)
//     (e = 0,15) seulement s'ils se rapprochent, frottement tangent 0,3 J. Un joueur lancé dans un autre est freiné,
//     l'autre est poussé ; un choc fort déséquilibre. (22/12) L'approche s'amortit sur les derniers centimètres, le choc se
//     mesure en entier (m.chocs), et les deux encaissent le temps d'un appui (corps.js, heurt) ; un geste lancé ne pousse pas
//     dans un corps (bloquer).
//   · épaule : deux joueurs côte à côte, qui vont dans le même sens, dont un charge (bouton, ou l'IA qui va à la
//     balle). Le duel se gagne au moment m (v·n) + F dt (×1,3 pour qui protège la balle) ; le perdant prend du
//     déséquilibre et dérive de côté, le gagnant garde sa ligne.
//   · le ballon contre les corps (balleCorps) : personne n'est traversé. Jambes et buste en capsules, corps couché ou qui
//     se relève ; la balle en ressort (e = 0,3, frottement 0,5), une frappe contrée n'est plus un tir ; un joueur debout
//     et libre qui la prend dans les jambes la contrôle (moins bien).
//   · (bola-app#26, lot 2) tirage de maillot : un défenseur collé dans le dos du porteur le tient (intention « tire »,
//     ou l'IA qui revient par derrière) : le porteur perd 15 % d'allure, les deux perdent de l'équilibre ; tenu plus de
//     0,8 s, c'est une faute. Protection : le porteur qui protège recule dans le défenseur collé dans son dos (poussée de
//     dos, 420 N) et le déséquilibre. Fautes légères (JEU.fautes, règle à faire valider par Sabri) : des jambes touchées
//     avant la balle sur le porteur (tacle glissé, tacle debout qui le fait trébucher ou tomber) ou un tirage trop long ;
//     l'arbitre laisse l'avantage (monde.js, pasAvantage) : si l'équipe fautée garde ou reprend la balle dans les 2,5 s, le jeu continue,
//     sinon coup franc au point de la faute.
import { CORPS as C, BALLON, BALLE_CORPS as BC, BX, BZ, JEU, DUELS } from './constantes.js';
import { tomber, trebucher, genreChute, clamp, libre } from './corps.js';
import { enPrise, pasControle, aimantee, rencontre, vaJouer } from './gestes.js';
import { annoncer, arrivee } from './foulee.js';
import { sortirBalle } from './ballon.js';
import { cos, hypot, sin } from './maths.js';

/**
 * Applique un déséquilibre (et ses conséquences : trébucher, tomber). pousse : la direction où le corps est poussé
 * (x, z), qui choisit la chute (corps.js, genreChute) ; genre : une chute imposée (le balayage d'un tacle). Un
 * déséquilibre sous le seuil se voit aussi : le rendu joue le choc reçu (j.chocT, j.chocX, j.chocZ, j.chocF).
 */
export function desequilibrer(m, j, dd, pousse = null, genre = null) {
  if (j.mode === 'sol' || j.mode === 'releve' || dd <= 0) return;
  dd *= j.k.appui; // (22/12 : un costaud tient debout, caractere.js)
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

/** Le corps le plus gênant autour de j : vers lui (x, z), et à quelle vitesse au plus il s'en approche encore (v). */
function bloquer(j, x, z, v) {
  const B = (j.bloque ??= { x: 0, z: 0, v: 0 });
  if (j.bloqueT > 0 && B.v <= v) return;
  B.x = x; B.z = z; B.v = v; j.bloqueT = 1;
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
    if (d >= rr + C.amortiZone || d < 1e-6) continue;
    nx /= d; nz /= d;
    if (d < rr + 0.15) { epaule(m, A, B, nx, nz, d, dt); dos(m, A, B, nx, nz, d, dt); }
    // (22/12) qui protège sa balle est campé sur ses appuis : il pèse trois fois plus lourd dans la poussée
    const ia = 1 / (A.m * campe(m, A)), ib = 1 / (B.m * campe(m, B));
    const pen = rr - d, touche = pen > -0.01;
    if (touche) {
      const corr = Math.max(0, Math.min((A.leve ?? 0) > 0 || (B.leve ?? 0) > 0 ? 0.02 : 0.06, 0.95 * pen));
      // (un corps collé à un panneau ne recule pas : l'autre prend toute la correction)
      const murA = contreMur(A, -nx, -nz), murB = contreMur(B, nx, nz);
      const [pa, pb] = parts(A, B, murA, murB, ia, ib);
      ecarter(A, B, nx, nz, corr, pa, pb);
    }
    // (le prochain pas d'un geste à root motion ne poussera plus dans l'autre corps : corps.js, retenir)
    if (pen > -0.3) {
      const g = Math.max(0, -pen) * C.amorti;
      bloquer(A, nx, nz, Math.max(0, B.v.x * nx + B.v.z * nz) + g);
      bloquer(B, -nx, -nz, Math.max(0, -(A.v.x * nx + A.v.z * nz)) + g);
    }
    const rvx = B.v.x - A.v.x, rvz = B.v.z - A.v.z;
    const vn = rvx * nx + rvz * nz;
    // deux joueurs qui se poussent sur place (chacun voudrait passer) : ils se contournent, l'un de chaque côté
    if (pen > -0.005 && hypot(A.v.x, A.v.z) < 0.6 && hypot(B.v.x, B.v.z) < 0.6) {
      if ((A.int?.allure ?? 0) > 0.3) { A.v.x += -nz * 18 * dt; A.v.z += nx * 18 * dt; }
      if ((B.int?.allure ?? 0) > 0.3) { B.v.x -= -nz * 18 * dt; B.v.z -= nx * 18 * dt; }
    }
    // (22/12) l'approche s'amortit sur les derniers centimètres ; avant, tout s'arrêtait en une image, de 5,7 à 1,1 m/s
    const trop = -vn - Math.max(0, -pen) * C.amorti;
    if (trop <= 0) continue;
    const jn = ((touche ? 1 + C.restitution : 1) * trop) / (ia + ib);
    A.v.x -= jn * nx * ia; A.v.z -= jn * nz * ia;
    B.v.x += jn * nx * ib; B.v.z += jn * nz * ib;
    // frottement tangent
    const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz;
    const jt = clamp(-vt / (ia + ib), -C.frottementCorps * jn, C.frottementCorps * jn);
    A.v.x -= jt * tx * ia; A.v.z -= jt * tz * ia;
    B.v.x += jt * tx * ib; B.v.z += jt * tz * ib;
    // le choc entier, somme de ses instants : c'est lui qui déséquilibre (impulsion par unité de masse)
    const K = (m.chocs ??= new Map()), cle = a * 16 + c;
    let H = K.get(cle);
    if (!H) K.set(cle, (H = { t: -9, j: 0, a: 0, b: 0, dit: false }));
    if (m.t - H.t > 0.12) { H.j = H.a = H.b = 0; H.dit = false; }
    H.t = m.t; H.j += jn;
    A.corpsT = B.corpsT = m.t; // (pour le rendu : c'est l'autre qui l'arrête, pas ses jambes)
    // un choc fort déséquilibre
    // (entre coéquipiers, on s'évite : moitié moins)
    const f = A.e === B.e ? 0.5 : 1;
    const dva = (1 + C.restitution) * H.j * ia, dvb = (1 + C.restitution) * H.j * ib;
    // (un joueur lancé dans sa percée tient debout : sim/monde.js, percee)
    // (17/12, la grosse passe : sur six matchs IA, 8 chutes et 11 trébuchements par match venaient de simples chocs de
    // course, un toutes les 8 s de jeu, ce qui fait brouillon) le seuil monte de 1,4 à C.chocSeuil m/s, et un seul
    // choc ne donne jamais plus de C.chocMax de déséquilibre : on trébuche sur un gros choc, on ne tombe que sur deux
    // chocs rapprochés, un tacle ou une charge
    const desA = Math.min(C.chocMax, (f * (dva - C.chocSeuil)) / (2 * C.impDes)), desB = Math.min(C.chocMax, (f * (dvb - C.chocSeuil)) / (2 * C.impDes));
    if (desA > H.a && !(A.percee > 0)) { desequilibrer(m, A, desA - H.a, { x: -nx, z: -nz }); H.a = desA; }
    if (desB > H.b && !(B.percee > 0)) { desequilibrer(m, B, desB - H.b, { x: nx, z: nz }); H.b = desB; }
    if (!H.dit && Math.max(dva, dvb) > 1.2) { H.dit = true; m.ev('choc', { a: A.i, b: B.i, force: (1 + C.restitution) * H.j }); }
    // (22/12) heurté, il encaisse avant de repartir : le temps d'un appui (corps.js), la moitié pour celui qu'une main dirige
    for (const [j, dv] of [[A, dva], [B, dvb]]) if (dv > C.heurt.seuil && !(j.percee > 0)) j.heurt = Math.max(j.heurt ?? 0, Math.min(C.heurt.max, C.heurt.base + C.heurt.par * dv) * (m.humains[j.e] && m.controle[j.e] === j.i ? 0.5 : 1));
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
    if ((j.demande && !j.demande.tenue) || (j.g && (j.g.type !== 'controle' || enPrise(j))) || (b.dernier === j.i && m.t - b.dernierT < 0.3)) continue;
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
    j.ctControle = b.dernierT; j.ctN = j.ct.n; // (s'il la contrôle au lieu de la contrer : le même pied, la même surface)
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
  const tenue = !!P && P.mode !== 'sol' && P.mode !== 'releve' && (libre(P) || P.mode === 'frein' || P.mode === 'pivot' || P.g?.type === 'figure' || (P.g?.type === 'controle' && (P.g.donnees?.prise || P.g.donnees?.ctl)) || (P.g?.type === 'tacleDebout' && P.g.fait) || vaJouer(P)) && aimantee(m, P);
  const R = BALLON.R;
  for (const j of m.joueurs) {
    if (j.absent || j.gardien) continue;
    if (tenue && (j.e === P.e || j.mode === 'sol' || j.mode === 'releve')) continue;
    if (j.i === b.possesseur && j.mode !== 'sol' && j.mode !== 'releve') continue;
    // (22/12 : le coup de pied parti, ses jambes arrêtent de nouveau une balle qui lui revient)
    if ((j.demande && !j.demande.tenue) || (j.g?.type === 'frappe' && (!j.g.fait || j.g.age - j.g.impactAge < 0.2)) || j.g?.type === 'tacle' || j.g?.type === 'tacleDebout') continue;
    if (b.dernier === j.i && m.t - b.dernierT < BC.ignore) continue;
    // (un petit pont réussi : ses jambes écartées laissent passer la balle, monde.js)
    if ((j.ouvertT ?? -9) > m.t) continue;
    // (22/12 : il va la prendre du pied, le contact est prévu ; ses tibias ne la renvoient pas avant)
    if (enPrise(j) && !j.g.donnees.fait) continue;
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
