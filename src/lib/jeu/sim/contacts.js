// Les contacts entre joueurs : corps contre corps, épaule contre épaule, déséquilibre (bola-app#23) ; les tacles sont dans
// tacles.js. Plus de « séparation » qui déplace les corps sans conséquence : les vitesses changent vraiment.
//
//   · corps : cylindres de 0,33 m (les épaules). Pour une paire qui se recouvre : correction de position au prorata
//     inverse des masses (95 % de la pénétration, 6 cm par pas et 4 cm par passe de démêlage au plus : jamais de saut ;
//     contre un panneau ou dans un coin, l'autre prend la part refusée), impulsion J = −(1 + e) v_rel·n / (1/m₁ + 1/m₂)
//     (e = 0,15) seulement s'ils se rapprochent, frottement tangent 0,3 J. Un joueur lancé dans un autre est freiné,
//     l'autre est poussé ; un choc fort déséquilibre. (22/12) L'approche s'amortit sur les derniers centimètres, le choc se
//     mesure en entier (m.chocs), et les deux encaissent le temps d'un appui (corps.js, heurt) ; un geste lancé ne pousse pas
//     dans un corps (bloquer). (24/12) Celui qu'un dribble vient d'éliminer s'efface devant celui qui l'a passé (cede).
//   · épaule contre épaule, lancés côte à côte : sim/epaule.js (22/12).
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
import { CORPS as C, BALLON, BALLE_CORPS as BC, BX, BZ, JEU, DUELS, PAS } from './constantes.js';
import { tomber, trebucher, genreChute, clamp, duree, libre, hancheDe, taper } from './corps.js';
import { enPrise, pasControle, aimantee, rencontre, vaJouer } from './gestes.js';
import { annoncer, arrivee } from './foulee.js';
import { pasEpaules } from './epaule.js';
import { sortirBalle } from './ballon.js';
import { jambeContre } from './contre.js';
import { hauteurMur, MUR } from './mur.js';
import { atan2, cos, hypot, sin } from './maths.js';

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

/**
 * Au sol, ou en plein relevé : un obstacle bas, que les autres enjambent. (23/12) Celui qui tombe encore, le bassin au-dessus de 0,6 m, est
 * toujours un corps : le défenseur qui venait de le contrer lui passait au travers, poitrine contre poitrine, pendant un tiers de seconde.
 */
const aTerre = (j) => j.mode === 'releve' || (j.mode === 'sol' && !(j.g?.type === 'chute' && hancheDe(j.g) > 0.6));

/**
 * (24/12) A vient de se faire éliminer par B (elimine.js) : sur les talons, une jambe en travers, il ne pèse plus rien. B le frôle de
 * l'épaule et garde sa course ; c'est lui qui s'écarte. (Après un petit pont sur un défenseur qui courait vers lui, ils restaient
 * poitrine contre poitrine presque une seconde, la balle trois mètres derrière.) Rend 1 tant qu'il est pris (elimine.js, pasElimine), puis
 * de moins en moins le temps qu'il reprenne sa place.
 */
const cede = (m, A, B) => (A.cedeA === B.i ? clamp(1 - (m.t - A.cedeT) / C.efface.revient, 0, 1) : 0);
/** La distance (m) d'axe en axe où leurs corps se touchent : les épaules, ou moins s'il s'efface (k, de 0 à 1). */
const epaules = (k) => 2 * C.rayon - k * (2 * C.rayon - C.efface.d);

/**
 * (25/12) Deux corps serrés exprès (j.serre : le mur d'un coup franc, une accolade, un check) ne reprennent pas leur largeur d'un coup quand
 * on les lâche : leurs épaules se décollent en une demi-seconde, le temps de repartir. (Avant, la fin du mur écartait ses deux hommes de 7 cm
 * chacun en un seul pas de simulation.) j.tasse : le rayon qu'il a encore ; j.tasseQui : contre quel adversaire.
 */
const RELACHE = 0.2 * PAS; // (0,2 m/s)
function relacher(m) {
  for (const j of m.joueurs) {
    if (j.serre) { j.tasse = j.serre; j.tasseQui = j.serreQui ?? -1; }
    else if (j.tasse != null && (j.tasse += RELACHE) >= C.rayon) { j.tasse = null; j.tasseQui = -1; }
  }
}
const serreDe = (j) => j.serre ?? j.tasse;
const contreQui = (j) => j.serreQui ?? j.tasseQui;

/** Deux passes de plus sur les positions seules : trois corps serrés (contre un panneau) se démêlent ensemble. */
export function demeler(m) {
  const J = m.joueurs;
  relacher(m);
  for (let it = 0; it < 2; it++) for (let a = 0; a < J.length; a++) for (let c = a + 1; c < J.length; c++) {
    const A = J[a], B = J[c];
    if (A.absent || B.absent || aTerre(A) || aTerre(B)) continue;
    if (A.tient === B.i || B.tient === A.i) continue; // (25/12) l'un porte l'autre (sim/fete-duo.js) : leurs deux trajets sont écrits ensemble
    let nx = B.p.x - A.p.x, nz = B.p.z - A.p.z;
    // (23/12 : deux partenaires qui se prennent dans les bras se serrent plus près, sim/fete.js ; deux adversaires qui se checkent, sim/final.js)
    const amis = B.e === A.e || (contreQui(A) === B.i && contreQui(B) === A.i), sA = serreDe(A), sB = serreDe(B);
    const ca = cede(m, A, B), cb = ca ? 0 : cede(m, B, A);
    const rr = ca || cb ? epaules(ca || cb) : (sA || sB) && amis ? (sA || sB) + (sB || sA) : 2 * C.rayon;
    const d = hypot(nx, nz);
    if (d >= rr || d < 1e-6) continue;
    nx /= d; nz /= d;
    // (au plus 4 cm par passe : deux corps emmêlés, un joueur qui se relève sur un autre, se démêlent en glissant, pas
    // d'un saut)
    // (lot 2 : un relevé emmêlé se démêle doucement, 2 cm par passe : il ne chasse pas l'autre dans un troisième)
    const ia = 1 / A.m, ib = 1 / B.m, corr = Math.min((A.leve ?? 0) > 0 || (B.leve ?? 0) > 0 ? 0.02 : 0.04, 0.95 * (rr - d));
    const murA = contreMur(A, -nx, -nz), murB = contreMur(B, nx, nz);
    // (29/12) le buteur qui pose pour les siens, un genou à terre (m.fete.plante, sim/fete.js), ne se pousse pas : le copain qui arrive
    // s'arrête contre lui. Avant, chacun faisait la moitié du chemin, et le buteur à genoux glissait de quinze centimètres sur l'herbe. (Dans
    // une accolade, il cède comme avant : planté comme un poteau, les genoux des siens passaient trois fois plus souvent dans ses jambes)
    const F = m.fete, pose = F?.plante && amis ? (F.j === A.i ? 1 : F.j === B.i ? 2 : 0) : 0;
    const [pa, pb] = ca ? [1, 0] : cb ? [0, 1] : pose === 1 && !murB ? [0, 1] : pose === 2 && !murA ? [1, 0] : parts(A, B, murA, murB, ia, ib);
    ecarter(A, B, nx, nz, corr, pa, pb);
  }
}

/** Ce que veut un joueur (l'intention que son corps suit), le long de (nx, nz) : de −1 à 1 ; 0 s'il ne va nulle part. */
const veutVers = (j, nx, nz) => { const it = j.chasse > 0 ? j.ch : j.int, l = it && (it.allure ?? 0) > 0.3 ? hypot(it.dx, it.dz) : 0; return l > 0 ? (it.dx * nx + it.dz * nz) / l : 0; };
/** Il peut contourner : sur ses jambes, pas à l'épaule, ne protège pas, ne tient pas un maillot, et pas balle au pied (là, c'est un duel, il ne passe pas tout seul). */
const contourne = (m, j) => j.mode === 'loco' && !j.ep && !j.bq && !j.int?.tire && !(m.balle.possesseur === j.i && hypot(m.balle.p.x - j.p.x, m.balle.p.z - j.p.z) < 0.9);
/**
 * (22/12) Deux joueurs dont l'un veut aller là où est l'autre : il le contourne, du côté où il allait déjà, sans s'arrêter ; s'ils le
 * veulent tous les deux, ils tournent l'un autour de l'autre. Avant, ils se poussaient face à face, jusqu'à une seconde, la balle
 * libre à deux mètres d'eux. (corps.js suit j.autour, un cap, pendant deux pas.) Contre l'autre, il glisse le long de lui sans
 * appuyer : chaque appui lui prenait un peu de vitesse, il tournait autour à 0,2 m/s ; à 5 cm, il revient vers son but.
 */
function contourner(m, A, B, nx, nz, ecart) {
  const wa = veutVers(A, nx, nz), wb = veutVers(B, -nx, -nz);
  if (!(wa > 0.55 && contourne(m, A)) && !(wb > 0.55 && contourne(m, B))) return;
  const tx = -nz, tz = nx, G = A.autourDe?.o === B.i && m.t - A.autourDe.t < 0.2 ? A.autourDe : (A.autourDe = { o: B.i, s: veutVers(A, tx, tz) * Math.max(0, wa) - veutVers(B, tx, tz) * Math.max(0, wb) >= 0 ? 1 : -1, t: m.t });
  G.t = m.t;
  const k = 0.46 * clamp(ecart / 0.05, 0, 1) - 0.12;
  if (wa > 0.55 && contourne(m, A)) { A.autour = 2; A.autourH = atan2(tx * G.s + k * nx, tz * G.s + k * nz); }
  if (wb > 0.55 && contourne(m, B)) { B.autour = 2; B.autourH = atan2(-tx * G.s - k * nx, -tz * G.s - k * nz); }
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
  pasEpaules(m, dt); // (22/12 : sim/epaule.js)
  pasPaires(m, dt);
  tirages(m, dt);
  demeler(m);
  pasReleves(m, dt);
  pasCouches(m, dt);
  pasEnsemble(m, dt);
}

/**
 * (23/12, « une grosse passe globale de naturalité ») Au sol, on l'enjambe ; à mesure qu'il se redresse, il reprend sa place : lui et
 * celui qui est au-dessus de lui s'écartent, et son élan ne le porte plus dans ses jambes. C'est surtout l'autre qui fait un pas de
 * côté (lui a les mains et les pieds plantés), sauf s'il a la balle, et pas du tout s'il est en plein geste. Avant, sa tête montait dans le
 * ventre de l'autre, puis il en sortait d'un coup une fois debout.
 */
const RELEVE = { sol: 0.42, de: 0, long: 0.55, vite: 2.2 }; // m : entre deux axes quand il est au sol ; la part du relevé où il commence à prendre sa place, et le temps qu'il y met ; m/s
function pasReleves(m, dt) {
  for (const R of m.joueurs) {
    if (R.absent || R.mode !== 'releve' || !R.g) continue;
    const g = R.g, D = g.donnees, fin = D?.releve ? D.debout : (D?.debout ?? 0.9) * duree(g.nom);
    const u = clamp(((g.t - g.debut) / Math.max(0.05, fin - g.debut) - RELEVE.de) / RELEVE.long, 0, 1), k = u * u * (3 - 2 * u), rr = RELEVE.sol + (2 * C.rayon - RELEVE.sol) * k;
    for (const o of m.joueurs) {
      if (o === R || o.absent || o.mode === 'sol' || o.mode === 'releve') continue;
      let nx = o.p.x - R.p.x, nz = o.p.z - R.p.z;
      const d = hypot(nx, nz);
      if (d >= rr + 0.25) continue;
      if (d < 1e-3) { nx = cos(R.cap); nz = -sin(R.cap); } else { nx /= d; nz /= d; }
      // (son élan s'arrête à ses jambes, et l'autre ne marche pas dans lui)
      const jeu = Math.max(0, d - rr) * C.amorti;
      bloquer(R, nx, nz, Math.max(0, o.v.x * nx + o.v.z * nz) + jeu);
      const vers = -(o.v.x * nx + o.v.z * nz) - jeu;
      if (vers > 0 && o.mode === 'loco') { const p = Math.min(vers, k * C.a0 * 2 * dt); o.v.x += p * nx; o.v.z += p * nz; }
      if (d >= rr) continue;
      const pris = o.mode !== 'loco' || o.gardien ? 0 : m.balle.possesseur === o.i ? 0.35 : 0.7;
      ecarter(R, o, nx, nz, Math.min(RELEVE.vite * dt, rr - d), 1 - pris, pris);
    }
  }
}

/**
 * (23/12) Couché, il est un obstacle bas, long comme lui, de la tête aux pieds. Qui marche ne marche pas dessus : il s'arrête au bord, ou en
 * fait le tour par le bout où il va déjà ; un geste lancé (un tacle debout) ne le porte pas sur lui non plus. Qui court l'enjambe : le rendu
 * lève ses pieds (rendu/enjamber.js). Le porteur aussi, à toute allure : sa main ne bute pas sur un corps. Avant, on lui piétinait la poitrine.
 */
const COUCHE = {
  dos: [-0.5, 0.85], ventre: [-0.9, 0.5],   // m, le long de son cap : la tête et les pieds d'un joueur sur le dos ou le côté, puis sur le ventre
  bas: [0.3, 0.6],                          // m : le bassin sous 0,3, il est couché ; au-dessus de 0,6, il tombe encore
  large: 0.36, jambes: 0.5, zone: 0.3,      // m : du milieu du corps à celui qui est à côté, au buste puis à ses jambes, écartées ; et où celui-ci ralentit déjà
  marche: 2.2, course: 3.6, vite: 1.6,      // m/s : jusque-là il en fait le tour ; à partir de là il l'enjambe ; le pas de côté
  glisse: [-0.7, 0.3, 0.52, 2.6],           // (24/12) en pleine glissade : de sa tête à ses cuisses, la place qu'il prend de côté (m), et à quelle vitesse il pousse qui est debout
};
const VENTRE = new Set(['fall_trip', 'getup_ventre']);
/**
 * (24/12) Il glisse, la balle ou les jambes déjà prises : son buste ne passe pas à travers celui qui est resté debout, il le pousse de côté.
 * (Le pied qui balaie devant lui, c'est tacles.js ; qui saute par-dessus n'est pas touché.)
 */
function pousserAuPassage(m, A, dt) {
  const fx = sin(A.cap), fz = cos(A.cap), [l0, l1, large, vite] = COUCHE.glisse;
  for (const o of m.joueurs) {
    if (o === A || o.absent || o.mode === 'sol' || o.mode === 'releve' || o.g?.type === 'saut') continue;
    const dx = o.p.x - A.p.x, dz = o.p.z - A.p.z, l = dx * fx + dz * fz;
    if (l < l0 || l > l1) continue;
    const g = dx * fz - dz * fx, c = g < 0 ? -1 : 1, d = Math.abs(g);
    if (d < large) ecarter(A, o, c * fz, -c * fx, Math.min(vite * dt, large - d), 0, 1);
  }
}
function pasCouches(m, dt) {
  for (const A of m.joueurs) {
    if (A.absent || (A.mode !== 'sol' && A.mode !== 'releve') || !A.g) continue;
    if (A.g.type === 'tacle' && hancheDe(A.g) < COUCHE.bas[0]) pousserAuPassage(m, A, dt);
    // (en pleine glissade, c'est le tacle qui décide : tacles.js)
    const bas = (1 - clamp((hancheDe(A.g) - COUCHE.bas[0]) / (COUCHE.bas[1] - COUCHE.bas[0]), 0, 1)) * (1 - clamp(hypot(A.v.x, A.v.z) - 1, 0, 1));
    if (bas <= 0) continue;
    const ventre = VENTRE.has(A.g.nom), [l0, l1] = ventre ? COUCHE.ventre : COUCHE.dos, fx = sin(A.cap), fz = cos(A.cap);
    for (const o of m.joueurs) {
      if (o === A || o.absent || o.serre || o.mode === 'sol' || o.mode === 'releve' || m.balle.possesseur === o.i) continue;
      const dx = o.p.x - A.p.x, dz = o.p.z - A.p.z, k = bas * (1 - clamp((hypot(o.v.x, o.v.z) - COUCHE.marche) / (COUCHE.course - COUCHE.marche), 0, 1));
      if (dx * dx + dz * dz > 2.6 || k <= 0) continue;
      const l = clamp(dx * fx + dz * fz, l0, l1), large = COUCHE.large + (COUCHE.jambes - COUCHE.large) * clamp((ventre ? -l : l) / 0.25, 0, 1);
      let nx = dx - l * fx, nz = dz - l * fz;
      const d = hypot(nx, nz);
      if (d >= large + COUCHE.zone) continue;
      if (d < 1e-3) { const c = o.v.x * fz - o.v.z * fx < 0 ? -1 : 1; nx = c * fz; nz = -c * fx; } else { nx /= d; nz /= d; }
      const jeu = Math.max(0, d - large) * C.amorti;
      if (o.mode === 'geste') { bloquer(o, -nx, -nz, (1 - k) * 9 + jeu); continue; }
      const vers = -(o.v.x * nx + o.v.z * nz) - jeu;
      if (vers > 0 && o.mode === 'loco') { const p = Math.min(vers, k * C.a0 * 2 * dt); o.v.x += p * nx; o.v.z += p * nz; }
      // (il veut aller derrière : il longe le corps, du côté où il allait, et tourne au bout)
      const it = o.chasse > 0 ? o.ch : o.int, w = it && it.allure > 0.08 ? hypot(it.dx, it.dz) : 0;
      if (w > 0 && (it.dx * nx + it.dz * nz) / w < -0.35 && contourne(m, o)) {
        const le = (it.dx * fx + it.dz * fz) / w, bout = Math.abs(le) > 0.2 ? le : l1 - l < l - l0 ? 1 : -1;
        const G = o.autourDe?.o === A.i && m.t - o.autourDe.t < 0.3 ? o.autourDe : (o.autourDe = { o: A.i, s: (-nz * fx + nx * fz) * bout >= 0 ? 1 : -1, t: m.t });
        G.t = m.t;
        const e = 0.6 * clamp((large + 0.06 - d) / 0.12, -0.3, 1);
        o.autour = 2; o.autourH = atan2(-nz * G.s + e * nx, nx * G.s + e * nz);
      }
      if (d < large) ecarter(A, o, nx, nz, Math.min(COUCHE.vite * k * dt, large - d), 0, 1);
    }
  }
}

/**
 * (24/12) Deux corps au sol en même temps : le tacleur glissait dans celui qu'il venait de faucher, et se relevait à genoux sur son dos.
 * Chacun est une file de disques, de la tête aux pieds. Dès que le second tombe, ils s'écartent par le plus court, de préférence de part et
 * d'autre de la glissade, chacun la moitié du chemin. Deux jambes peuvent se croiser ; qui est presque debout ne prend plus que la place de
 * ses pieds.
 */
const ENSEMBLE = {
  l: [-0.57, -0.38, 0, 0.36, 0.72], r: [0.14, 0.2, 0.19, 0.17, 0.13], // m : la tête, le buste, le bassin, les genoux, les pieds (sur le dos) ; la place de chacun
  tombe: [0.8, 0.45], debout: 0.55, pieds: 0.2, // m : entre ces deux hauteurs du bassin, il compte de plus en plus ; au-dessus, en se relevant, il est sur ses pieds
  vite: 2.2,                                    // m/s, à eux deux
  // les huit façons de s'écarter : le long de la glissade, en travers, et ce que ça coûte
  sens: [[0, 1, 1], [0, -1, 1], [0.707, 0.707, 1.15], [0.707, -0.707, 1.15], [-0.707, 0.707, 1.15], [-0.707, -0.707, 1.15], [1, 0, 1.5], [-1, 0, 1.5]],
};
const file1 = { n: 0, k: 0, x: [0, 0, 0, 0, 0], z: [0, 0, 0, 0, 0] }, file2 = { n: 0, k: 0, x: [0, 0, 0, 0, 0], z: [0, 0, 0, 0, 0] };
/** Le corps de A en disques sur l'herbe, et ce qu'il compte (k, de 0 à 1, le temps qu'il tombe). */
function corpsAuSol(A, out) {
  const E = ENSEMBLE, h = hancheDe(A.g);
  out.k = A.mode === 'releve' || A.g.type === 'tacle' ? 1 : clamp((E.tombe[0] - h) / (E.tombe[0] - E.tombe[1]), 0, 1);
  if (A.mode === 'releve' && h > E.debout) { out.n = 1; out.x[0] = A.p.x; out.z[0] = A.p.z; return out; }
  const s = VENTRE.has(A.g.nom) ? -1 : 1, fx = sin(A.cap) * s, fz = cos(A.cap) * s;
  out.n = 5; for (let i = 0; i < 5; i++) { out.x[i] = A.p.x + fx * E.l[i]; out.z[i] = A.p.z + fz * E.l[i]; }
  return out;
}
/**
 * De combien (m) reculer b le long de (nx, nz) pour qu'il soit sorti de a tout entier (les disques qu'il croiserait en chemin comptent :
 * sans eux, deux corps en croix hésitaient d'un côté à l'autre et ne se quittaient plus) ; 0 s'ils ne se touchent pas.
 */
function degager(a, b, nx, nz) {
  const E = ENSEMBLE; let s = 0, touche = false;
  for (let u = 0; u < a.n; u++) for (let v = 0; v < b.n; v++) {
    if (a.n > 1 && b.n > 1 && u > 2 && v > 2) continue; // les jambes se croisent
    const r = (a.n > 1 ? E.r[u] : E.pieds) + (b.n > 1 ? E.r[v] : E.pieds), dx = b.x[v] - a.x[u], dz = b.z[v] - a.z[u], d2 = dx * dx + dz * dz;
    const le = dx * nx + dz * nz, reste = r * r - d2 + le * le;
    if (d2 < r * r) touche = true;
    if (reste > 0) s = Math.max(s, Math.sqrt(reste) - le);
  }
  return touche ? s : 0;
}
const auSol = (j) => !j.absent && (j.mode === 'sol' || j.mode === 'releve') && !!j.g;
function pasEnsemble(m, dt) {
  const E = ENSEMBLE, J = m.joueurs;
  for (let i = 0; i < J.length; i++) {
    const A = J[i]; if (!auSol(A)) continue;
    for (let q = i + 1; q < J.length; q++) {
      const B = J[q]; if (!auSol(B) || Math.abs(A.p.x - B.p.x) > 1.7 || Math.abs(A.p.z - B.p.z) > 1.7) continue;
      const a = corpsAuSol(A, file1), b = corpsAuSol(B, file2), k = a.k * b.k; if (k <= 0) continue;
      const T = B.g.type === 'tacle' && A.g.type !== 'tacle' ? B : A, tx = sin(T.cap), tz = cos(T.cap);
      let nx = 0, nz = 0, s = 0, prix = 9;
      for (const [le, la, c] of E.sens) {
        const x = le * tx + la * tz, z = le * tz - la * tx, e = degager(a, b, x, z);
        if (e <= 0) { s = 0; break; }
        if (e * c < prix) { prix = e * c; s = e; nx = x; nz = z; }
      }
      if (s > 0) ecarter(A, B, nx, nz, Math.min(E.vite * k * dt, s), 0.5, 0.5);
    }
  }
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

/** (24/12) P frôle O, qu'il vient d'éliminer, à d m de lui dans la direction (nx, nz) : O s'écarte, P y laisse un peu de sa vitesse. */
function frole(m, P, O, nx, nz, d, k) {
  const E = C.efface, pen = epaules(k) - d;
  bloquer(O, -nx, -nz, Math.max(0, -(P.v.x * nx + P.v.z * nz)) + Math.max(0, -pen) * C.amorti);
  if (pen <= 0) return;
  ecarter(P, O, nx, nz, Math.min(0.06, 0.95 * pen), 0, 1);
  const vn = P.v.x * nx + P.v.z * nz;
  if (vn > 0) { P.v.x -= E.prend * vn * nx; P.v.z -= E.prend * vn * nz; }
  P.corpsT = m.t; // (pour le rendu : c'est l'autre qui le freine, pas ses jambes)
}

function pasPaires(m, dt) {
  const J = m.joueurs;
  for (let a = 0; a < J.length; a++) for (let c = a + 1; c < J.length; c++) {
    const A = J[a], B = J[c];
    if (A.absent || B.absent) continue;
    const sA = serreDe(A), sB = serreDe(B), rr = sA && sB && A.e === B.e ? sA + sB : 2 * C.rayon; // (24/12 : épaule contre épaule, le mur d'un coup franc, sim/mur.js)
    // au sol (et pendant le relevé), on n'est plus qu'un obstacle bas : les autres l'enjambent
    if (aTerre(A) || aTerre(B)) continue;
    let nx = B.p.x - A.p.x, nz = B.p.z - A.p.z;
    const d = hypot(nx, nz);
    if (d >= rr + C.amortiZone || d < 1e-6) continue;
    nx /= d; nz /= d;
    const ca = cede(m, A, B), cb = ca ? 0 : cede(m, B, A);
    if (ca) { frole(m, B, A, -nx, -nz, d, ca); continue; }
    if (cb) { frole(m, A, B, nx, nz, d, cb); continue; }
    if (d < rr + 0.15) dos(m, A, B, nx, nz, d, dt);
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
    if (pen > -0.05) contourner(m, A, B, nx, nz, -pen);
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
    if (A.mode === 'sol' || B.mode === 'sol') continue; // (23/12 : l'un tombe contre l'autre ; il ne l'emporte pas dans sa chute)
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
  const mur = m.mur?.t0 != null; // (24/12 : le mur d'un coup franc est en l'air, sim/mur.js)
  if (b.garde != null || b.p.y > 1.6 + BALLON.R + 0.2 + (mur ? MUR.saut.h : 0)) return -1;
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
    // (24/12 : au sol, il l'arrête comme les autres : conduite, elle traversait le corps d'un joueur couché)
    if (tenue && j.e === P.e && j.mode !== 'sol' && j.mode !== 'releve') continue;
    if (j.i === b.possesseur && j.mode !== 'sol' && j.mode !== 'releve') continue;
    // (22/12 : le coup de pied parti, ses jambes arrêtent de nouveau une balle qui lui revient ; 25/12 : et tout de suite celle qu'il a manquée. Elle lui
    // entrait dans la poitrine, puis en ressortait d'un coup, vingt-six centimètres plus loin)
    if ((j.demande && !j.demande.tenue) || (j.g?.type === 'frappe' && (!j.g.fait || (b.dernier === j.i && j.g.age - j.g.impactAge < 0.2))) || j.g?.type === 'tacleDebout') continue;
    // (24/12) la glissade : sa jambe la joue d'abord (tacles.js, pasGlisse) ; manquée, c'est son corps, une fois couché, qui l'arrête. La balle
    // lui passait au travers, du bassin aux épaules
    const glisse = j.g?.type === 'tacle';
    if (glisse && (j.g.donnees.emmene || hancheDe(j.g) > BC.glisse[0])) continue;
    if (b.dernier === j.i && m.t - b.dernierT < BC.ignore) continue;
    // (il saute par-dessus la glissade : ses jambes sont en l'air, elle passe dessous)
    if (j.g?.type === 'saut' && b.p.y < 0.4 && j.g.t > 0.2 * j.g.fin && j.g.t < 0.75 * j.g.fin) continue;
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
    let r = 0, qx = b.p.x, qy = b.p.y, qz = b.p.z;
    if (j.mode === 'sol') {
      const [hl, y, rr] = BC.sol;
      const fx = sin(j.cap), fz = cos(j.cap);
      const u = glisse ? clamp(dx0 * fx + dz0 * fz, BC.glisse[1], BC.glisse[2]) : clamp(dx0 * fx + dz0 * fz, -hl, hl);
      pc.x = j.p.x + fx * u; pc.y = y; pc.z = j.p.z + fz * u; r = rr;
    } else {
      // (24/12 : au mur d'un coup franc, ses jambes, plus larges ; en l'air, la balle passe sous ses semelles, il a un peu plié les genoux)
      const auMur = !!m.mur?.places[j.i], caps = j.mode === 'releve' ? [BC.releve] : [auMur ? BC.mur : BC.jambes, BC.buste], saute = mur ? hauteurMur(m, j) : 0;
      let best = Infinity;
      for (const [y0, y1, rr] of caps) {
        const y = clamp(b.p.y, y0 > 0 ? y0 + saute : saute * 1.25 + Math.min(rr, saute * 4), y1 + saute);
        const d = hypot(dx0, b.p.y - y, dz0) - rr;
        if (d < best) { best = d; pc.x = j.p.x; pc.y = y; pc.z = j.p.z; r = rr; }
      }
      // (24/12) il se jette devant une frappe : la jambe lancée en travers, ou le genou remonté, l'arrête aussi (contre.js)
      const J = j.g?.type === 'contre' ? jambeContre(j, b) : null;
      if (J && J.e < best) { pc.x = J.x; pc.y = J.y; pc.z = J.z; r = J.r; qx = J.qx; qy = J.qy; qz = J.qz; }
    }
    let nx = qx - pc.x, ny = qy - pc.y, nz = qz - pc.z;
    const d = hypot(nx, ny, nz);
    if (d >= r + R || d < 1e-6) continue;
    if (tenue && -((b.v.x - j.v.x) * nx + (b.v.z - j.v.z) * nz) / d < BC.vTibia) continue;
    // un joueur debout et libre qui la reçoit dans les jambes ou le buste : un contrôle (moins bon), pas un rebond
    if (!tenue && j.mode !== 'sol' && j.mode !== 'releve' && j.g?.type !== 'contre' && !m.mur?.places[j.i] && b.p.y < 1.45 && pasControle(m, j, true)) return j.i;
    nx /= d; ny /= d; nz /= d;
    // hors de la capsule
    // (29/12, Sabri : « pas d'angle mort où on a l'impression d'avoir un bug de physique bizarre ») il trébuche et tombe à côté d'une balle arrêtée : son
    // corps couché la recouvre d'un coup, et elle sautait de quinze centimètres en une image. Il la chasse devant lui, de BC.tombe[0] m par pas au plus,
    // et elle roule. (Une balle qui lui arrive dessus est entrée par sa propre course, de deux pas au plus : elle sort d'un coup, comme avant.)
    // (Seulement une balle arrêtée ou lente, BC.tombe[2] : chassée aussi en pleine course, la balle d'un tacle filait de côté sous le corps du joueur
    // fauché, et le tacleur qui se relevait ne la retrouvait plus : la faute n'était plus sifflée, tools/jeu-banc.ts, les huit fautes provoquées.)
    const vr = -((b.v.x - j.v.x) * nx + b.v.y * ny + (b.v.z - j.v.z) * nz), doux = j.mode === 'sol' && !glisse && r + R - d > Math.max(BC.tombe[0], 2 * vr * PAS) && hypot(b.v.x, b.v.z) < BC.tombe[2];
    sortirBalle(b, pc.x, pc.y, pc.z, nx, ny, nz, doux ? d + BC.tombe[0] : r + R);
    if (doux && vr > -BC.tombe[1]) { const dv = BC.tombe[1] + vr, h = hypot(nx, nz) || 1; b.v.x += (dv * nx) / h; b.v.z += (dv * nz) / h; }
    // la vitesse relative au corps, réfléchie et freinée de côté
    const rx = b.v.x - j.v.x, ry = b.v.y, rz = b.v.z - j.v.z;
    const vn = rx * nx + ry * ny + rz * nz;
    if (vn >= 0) continue;
    const jn = -(1 + (tenue ? BC.eTibia : BC.e)) * vn;
    let ox = rx + jn * nx, oy = ry + jn * ny, oz = rz + jn * nz;
    const tn = ox * nx + oy * ny + oz * nz;
    const tx = ox - tn * nx, ty = oy - tn * ny, tz = oz - tn * nz, tl = hypot(tx, ty, tz);
    if (tl > 1e-6) { const k = Math.max(0, 1 - (BC.mu * jn) / tl); ox = tn * nx + tx * k; oy = tn * ny + ty * k; oz = tn * nz + tz * k; }
    const wx = b.v.x, wy = b.v.y, wz = b.v.z;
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
    if (j.g?.type === 'contre') { j.g.donnees.touche = m.t; j.g.finApresImpact = Math.max(0, j.g.age - (j.g.impactAge ?? j.g.age)) + j.g.donnees.N.revient; }
    if (glisse && !j.g.donnees.balle) { j.g.donnees.balle = m.t; j.g.donnees.issue = 'corps'; m.ev('tacleContre', { j: j.i, o: P?.i ?? null, glisse: true, h: hancheDe(j.g) }); }
    b.tir = null;
    if (b.recepteur != null && b.recepteur !== j.i) b.recepteur = null;
    b.dernier = j.i; b.dernierT = m.t;
    if (b.p.y < 0.45 && j.mode !== 'sol' && j.mode !== 'releve') annoncer(j, m.t, j.ct && Math.abs(j.ct.t - m.t) < 0.06 ? j.ct.pied : dx0 * cos(j.cap) - dz0 * sin(j.cap) > 0 ? 0 : 1, 'interieur', b.p.x, b.p.y, b.p.z, nx, nz, b.v.x, b.v.z);
    m.stats.contres = (m.stats.contres ?? 0) + 1;
    if (vin > 6) { m.ev('balleCorps', { j: j.i, v: vin }); if (j.g?.type !== 'contre') taper(m, j, wx - b.v.x, wy - b.v.y, wz - b.v.z, b); }
    return j.i;
  }
  return -1;
}
