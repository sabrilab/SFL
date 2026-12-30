// L'IA des joueurs de champ (bola-app#23) : elle écrit des intentions, comme le pouce ou la manette, et subit donc la
// même inertie, les mêmes virages, les mêmes touches de balle et les mêmes contrôles. Plus de triche : pas de balle
// collée, pas de demi-tour instantané, ses frappes passent par la même puissance et la même erreur.
//
// Ses décisions reprennent celles d'avant (placement par formation, chasseur et couvreur, porteur qui va au but,
// passes, tirs, tacles), avec trois changements : le chasseur est celui qui arrive le premier à la balle (temps
// d'arrivée, élan compris) ; le hasard vient de la graine (flux « ia ») ; le couvreur contient (pas chassés face au
// porteur) au lieu de foncer. Deux coéquipiers ne se collent plus (ecarterCoequipiers : 0,75 m au moins).
//
// (bola-app#26, lot 2) Le jeu collectif : appels de balle vers l'espace libre (grille de 2 m revue toutes les 0,25 s),
// une-deux (le passeur repart dans l'espace, le receveur lui remet en une touche si le couloir est libre), centres
// depuis les côtés, reprises de volée et de la tête ; en défense, un pressing coordonné (le chasseur, celui qui coupe
// la ligne de passe la plus dangereuse, le couvreur entre la balle et le but, et un second presseur sur un mauvais
// contrôle, un porteur dos au but ou contre un panneau) ; le défenseur collé dans le dos du porteur le tient parfois
// par le maillot (faute s'il insiste). Les décisions collectives tirent dans leur propre flux (« collectif »).
//
// (bola-app#32, lot B : placements de foot à 5, tactiques ; principes du futsal et sources dans le compte rendu de #32)
//   · plus de formation fixe : en attaque, chaque joueur tient un POSTE du losange 1-2-1 (sim/tactique.js : fixo derrière
//     la balle, ala côté balle le long du panneau, ala côté faible, pivot devant), qui suit la balle et TOURNE (le
//     porteur tient le sien, les autres prennent les postes restants au plus court) ; les appels se cherchent autour du
//     poste ; le pivot ou l'ala côté faible part dans le dos du dernier défenseur quand le porteur peut la donner ; sur un
//     côté près du but, ils attaquent le second poteau et le point de pénalty ;
//   · en défense, un bloc de zone en losange (defenseEquipe) qui coulisse avec la balle, à la hauteur du plan (pressing
//     haut, équilibre, bloc bas), avec le presseur (qui attend en haut du bloc hors de sa zone de sortie), le couvreur,
//     la ligne de passe coupée et le second presseur sur déclencheur (rolesDefense) ; celui qui ne peut pas couper une
//     passe va presser le receveur à la réception ;
//   · les transitions : après la perte, le repli au sprint derrière la balle (en la contournant) ; après la
//     récupération, les appels au sprint ;
//   · pas de ruée : sans rôle sur la balle, personne ne vient à moins de 7 m d'elle (ANNEAU) ; le couvreur et celui qui
//     coupe la ligne de passe se tiennent à 6 m du porteur hors du pressing haut ;
//   · le porteur choisit sur des critères (decider : chance de but, progression, démarquage, couloir, espace devant) et
//     utilise les commandes de la table (piqué, enroulée, ras de terre, passe puissante, profondeur lobée, centre lobé,
//     centre tendu) ; la variété vient d'un bruit borné à graine ;
//   · le tacle à bon escient (point 15) : pas en série, la récupération au pied de face, le glissé de côté (tacleIA).
//
// (22/12, Bola : « atteindre un niveau FIFA ») Chacun regarde où il va : deux courses qui vont se croiser s'évitent d'avance, l'un
// passe devant, l'autre derrière (croiser) ; une place qui bouge d'un mètre ne fait pas demi-tour à tout le monde (rejoindre) ; et
// un porteur qui n'avance plus est pressé, où qu'il soit (FIGE).
import { PAS, CORPS as C, LB, BUT_DL, JEU, butDe, sens, ELAN, TERRAIN, suivreTerrain } from './constantes.js';
// (14/12, sorties de terrain) pour l'IA, le fond est la ligne de but (à 30 cm près), plus le panneau 1 m derrière ; sur
// les côtés, ses repères étaient déjà à l'intérieur des lignes de touche (BX = le panneau)
let BX, BZ;
suivreTerrain(() => { BX = TERRAIN.l / 2 + 1; BZ = LB - 0.3; });
import { av, zDe, planDe, styleDe, phaseDe, cibleAttaque, chanceBut } from './tactique.js';
import { clamp, libre } from './corps.js';
import { porteur, adversaireProche, aimantee, choisirPartenaire, coinOuvert, vaJouer, suivreChute, hauteurApres, retombe } from './gestes.js';
import { balleApres, predire } from './ballon.js';
import { courseCombi, porteurCombi, passeCombi, uneTouche, espacer, espacerPlaces } from './phases.js';
import { TIENT_LE_SIEN, placerCorner } from './arrets.js';
import { MUR, tenirMur } from './mur.js';
import { avance, tenir, tientGarde } from './defense.js';
import { atan2, cos, exp, hypot, sin } from './maths.js';
import { USURE } from './usure.js';
import { allerLaPrendre, avanceSur, detour, rencontrer, rouleAuSol, venir, virage } from './vision.js';
import { appelVu, passeEtVa, seDemarquer } from './appels.js';
import { POINTU, serre } from './tir-choix.js';
import { horsDuCoup, longerBattu } from './elimine.js';
import { balleHaute, CENTRE, defendreHaute, dejaDessus } from './centres.js';

/** Remet une intention à zéro. */
export function intentionVide(it = {}) {
  it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0; it.regard = null;
  it.contenir = false; it.protege = false; it.charge = false; it.vaBalle = false; it.action = null; it.recupere = false; it.cherche = false;
  it.tire = false;
  // (correctifs #32, D6 du contrôle du code) la charge d'un humain : sans cela, un joueur repris par l'IA pendant qu'on
  // chargeait (manette débranchée, « IA contre IA » depuis la pause) gardait la touche « tenue » et l'élan armé 1,25 s
  it.tenir = false; it.bref = false; it.puissance = null; it.viseX = null; it.viseAuto = false; it.stickHumain = 0;
  it.souple = false; // (23/12) mené par l'ordinateur : le poids du corps, CORPS.souple
  it.doux = false; // (23/12) sans hâte : il se lance et il freine en douceur (POSTE)
  it.calme = false; it.recule = false; // (26/12) rien ne le presse, il se tient face au jeu ; il s'y rend à reculons ou de côté (CORPS.calme)
  it.arrondi = false; // (30/12) en plein jeu, mené par l'ordinateur : un petit écart de course se rattrape en arrondi (CORPS.souple, arrondi)
  it.hate = 0; it.presse = false; // (29/12) ce qu'il met dans ses jambes : ce qui le presse quand il tient son poste ; un appel, un pressing, une balle à prendre
  it.colle = null; // (25/12) celui contre qui sa place le met (le marquage au corner) : il n'en fait pas le tour
  it.enFace = null; // (29/12) il vient prendre quelqu'un dans ses bras : il se tourne vers ce qu'il regarde, à cet angle près (rad ; corps.js, tourAuJeu)
  // (25/12) l'allure au mètre près de ses derniers pas (une fête à plusieurs, sim/fete.js), et le cap de la frappe qu'il préparait (gestes.js) :
  // gardés après le but, l'un restait au pas pendant toute la fête, et le buteur fêtait tourné vers son dernier tir
  it.v = 0; it.tourne = null;
  return it;
}

/**
 * Aller vers (cx, cz) à vmax au plus, en freinant pour s'arrêter dessus. (29/12) tourne : il ralentit aussi avant de tourner, juste ce qu'il faut pour
 * que son virage passe par le point (vision.js, virage) ; pour celui qui a la force d'un homme et court à sa place en plein jeu (rejoindre). Pas pour
 * les placements d'une balle arrêtée : on y recule et on s'y décale face au jeu, sans virage, et chacun doit être prêt à l'heure.
 */
export function aller(j, it, cx, cz, vmax, freine = 5, tourne = false) {
  const dx = cx - j.p.x, dz = cz - j.p.z, d = hypot(dx, dz);
  if (d < 0.25) { it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0; return; }
  const v = Math.min(vmax, Math.sqrt(2 * freine * Math.max(0, d - 0.2)), tourne ? virage(j, dx, dz, d) : 99);
  it.dx = dx / d; it.dz = dz / d;
  if (v <= C.vTrot) { it.allure = v / C.vTrot; it.sprint = 0; }
  else { it.allure = 1; it.sprint = clamp((v - C.vTrot) / (C.vSprint - C.vTrot), 0, 1); }
}

/**
 * (26/12, « regarde un peu tout ce qui est fait pas naturel dans le jeu ») Tenir son poste. La place d'un rôle bouge à chaque pas avec la
 * balle, plus vite qu'un homme ne court. En la suivant au mètre près, un joueur sans ballon parcourait 170 m par minute, dont un tiers pour
 * rien, et son corps se retournait 43 fois par minute ; un joueur de futsal en fait 121, et un footballeur change de direction six à huit
 * fois par minute. Un homme tient une zone, pas un point :
 * – il vise la moyenne de sa place (suit, s), pas son dernier sursaut ;
 * – dans sa zone (zone, m), il reste, et ses yeux suivent la balle ; il n'en part que si elle s'est vraiment éloignée (sort : × zone), et il
 *   s'arrête en y rentrant, sans aller jusqu'au centre (rentre : × zone) ;
 * – il y va selon ce qui l'en sépare (dans, s), au pas au moins (pas, m/s) : il court de loin, il finit en marchant ;
 * – à moins de recule (m) derrière lui ou sur le côté, il y va à reculons ou en pas chassés, face au jeu.
 * En défense, plus il est près de la balle, plus il est vif : à moins de de (m), les réglages de vif ; à plus de a, ceux d'en haut.
 * Un coéquipier tout près, ou la largeur à tenir : il va jusqu'à sa place (serre, m).
 * (29/12) Il s'arrête à la force de ses jambes (lent, m/s²), et plus sa place est loin, plus il se dépêche : de rien à tout entre loin[0] et
 * loin[0] + loin[1] mètres (it.hate, 0 → 1 ; corps.js, APPUI.calme).
 * Et il ralentit avant de tourner (tourne, m/s² : ce qu'il pousse de côté, les huit dixièmes d'APPUI.calme.cote ; vision.js, virage) : il prenait ses
 * virages au large, à pleine allure.
 * Avant, une allure choisie parmi quatre (tempo, 23/12) vers la place du moment.
 */
const POSTE = { suit: 1, zone: 1.5, sort: 1.5, rentre: 0.4, dans: 1.3, lent: 2.4, tourne: 2.2, pas: 1.4, recule: 3.5, serre: 0.3, loin: [2, 4], vif: { de: 5, a: 12, suit: 0.25, zone: 0.3, dans: 0.8, lent: 4.4, tourne: 4 } };
function tenirPoste(m, j, it, B, cx, cz, vmax) {
  const P = POSTE, V = P.vif, b = m.balle.p, s = hypot(j.v.x, j.v.z);
  const q = m.possession?.e === j.e ? 1 : clamp((hypot(b.x - j.p.x, b.z - j.p.z) - V.de) / (V.a - V.de), 0, 1), entre = (v, c) => v + (c - v) * q;
  if (m.t - B.t > 0.1) { B.x = cx; B.z = cz; B.la = false; } else { const k = 1 - exp(-PAS / entre(V.suit, P.suit)); B.x += (cx - B.x) * k; B.z += (cz - B.z) * k; }
  B.t = m.t; B.n0 = -9;
  it.doux = it.calme = true;
  const dx = B.x - j.p.x, dz = B.z - j.p.z, d = hypot(dx, dz);
  const serre = d > 0.4 && ((Math.abs(B.x) > 4.5 && Math.abs(j.p.x) < Math.abs(B.x) - 0.5) || m.joueurs.some((o) => o !== j && o.e === j.e && !o.absent && hypot(o.p.x - j.p.x, o.p.z - j.p.z) < 2.2));
  const zone = serre ? P.serre : entre(V.zone, P.zone), bord = zone * P.rentre;
  B.la = d <= (B.la ? zone * P.sort : bord);
  if (B.la) { it.dx = it.dz = 0; it.allure = it.sprint = 0; return; }
  const ux = dx / d, uz = dz / d, reste = d - bord, h = (it.hate = Math.max(1 - q, clamp((reste - P.loin[0]) / P.loin[1], 0, 1))), presse = (c, v) => c + (v - c) * h;
  const v = Math.min(vmax, Math.max(P.pas, Math.min(reste / presse(P.dans, V.dans), Math.sqrt(1.7 * presse(P.lent, V.lent) * reste))), virage(j, dx, dz, d, presse(P.tourne, V.tourne)));
  it.dx = ux; it.dz = uz;
  if (v <= C.vTrot) { it.allure = v / C.vTrot; it.sprint = 0; } else { it.allure = 1; it.sprint = clamp((v - C.vTrot) / (C.vSprint - C.vTrot), 0, 1); }
  if (it.contenir) return;
  // (derrière lui : par rapport à sa course ; arrêté, par rapport à son corps ; parti comme ça, il finit comme ça)
  const face = sin(j.cap) * ux + cos(j.cap) * uz, dos = s > 1 ? (j.v.x * ux + j.v.z * uz) / s : face;
  if (reste < P.recule) { if (dos < -0.35 && s > 1.2) B.r = m.t + 0.3; else if ((B.r > m.t || s < 1.2) && face < 0.35) B.r = m.t + 0.2; }
  it.recule = B.r > m.t && reste < P.recule + 1;
}

/**
 * (22/12) Rejoindre sa place comme un corps, pas comme un curseur : une place qui bouge d'un mètre ne fait pas repartir tout
 * le monde en sens inverse. Celui qui a le temps tient son poste (tenirPoste) ; ici, ceux qui se dépêchent : celui qui va à la balle ou
 * qui fait un appel (presse : il réagit tout de suite, et se retourne s'il le faut), celui qui rentre défendre et le second presseur.
 * La place visée est suivie avec un quart de seconde de retard (le temps de réagir) ; quand elle est derrière lui à quelques mètres, il
 * freine et recule ou part en pas chassés, face au jeu, au lieu de lancer un demi-tour à pleine vitesse ; deux demi-tours ne se suivent
 * pas à moins de 1,3 s. Mesuré sur quatre matchs : 78 demi-tours lancés par minute avant, 31 après, et plus de doubles demi-tours.
 * Rend vrai s'il y va à reculons ou de côté (23/12 : la garde qui ne clignote pas, defense.js, le lui refusait une fois sur trois).
 * (23/12, « une grosse passe globale de naturalité ») Une place qui saute ailleurs d'un coup (la balle change de camp, une autre
 * répartition) ne compte que si elle y reste : le temps de la voir, plus long quand elle est loin (0,14 s et 0,03 s par mètre) et quand
 * il vient déjà de changer d'avis (AVIS s de plus) ; en attendant, il finit ce qu'il a commencé. Celui qui presse ou qui rentre réagit en
 * un dixième de seconde. Arrivé, il y reste : il ne repart que quand sa place s'est vraiment éloignée (TIENT m).
 */
const SUIT = 1 - exp(-PAS / 0.25), SAUTE = 2.5, VOIT = 0.4, AVIS = 0.2, TIENT = [0.7, 1.2], VITE = new Set(['appel', 'presse', 'coupe', 'recoit', 'uneDeux', 'profondeur', 'poteau', 'penalty']), RENTRE = new Set(['repli', 'double']);
function rejoindre(m, j, it, cx, cz, vmax, presse) {
  const B = (j._but ??= { x: cx, z: cz, t: -9, r: -9, nx: 0, nz: 0, nt: -9, n0: -9, t1: -9, la: false }), saut = hypot(cx - B.x, cz - B.z);
  if (!presse && !RENTRE.has(j.intention)) { tenirPoste(m, j, it, B, cx, cz, vmax); return false; }
  if (m.t - B.t > 0.1) { B.x = cx; B.z = cz; B.n0 = -9; B.la = false; }
  else if (saut > SAUTE) {
    if (B.n0 < 0) B.n0 = B.nt = m.t; else if (hypot(cx - B.nx, cz - B.nz) > SAUTE) B.nt = m.t;
    B.nx = cx; B.nz = cz;
    const voit = presse ? 0.22 : j.intention === 'repli' ? 0.15 : Math.min(VOIT, 0.14 + 0.03 * saut) + (m.t - B.t1 < 1 ? AVIS : 0);
    if (m.t - B.nt >= voit || m.t - B.n0 >= voit + (presse ? 0.1 : 0.35)) { B.x = cx; B.z = cz; B.n0 = -9; B.t1 = m.t; }
  } else { B.n0 = -9; const k = presse ? 1 : SUIT; B.x += (cx - B.x) * k; B.z += (cz - B.z) * k; }
  B.t = m.t;
  const x = B.x, z = B.z, dx = x - j.p.x, dz = z - j.p.z, d = hypot(dx, dz), s = hypot(j.v.x, j.v.z);
  if (!presse && !it.contenir) {
    // (sur un côté, il tient la largeur : rentré d'un demi-mètre, il y retourne ; un coéquipier tout près, il va jusqu'à sa place)
    const pres = d > 0.4 && m.joueurs.some((o) => o !== j && o.e === j.e && !o.absent && hypot(o.p.x - j.p.x, o.p.z - j.p.z) < 2.2);
    if (d < 0.35) B.la = true;
    else if (pres || d > (hypot(m.balle.p.x - j.p.x, m.balle.p.z - j.p.z) < 7 ? TIENT[0] : TIENT[1]) || (Math.abs(x) > 4.5 && Math.abs(j.p.x) < Math.abs(x) - 0.5)) B.la = false;
    if (B.la) { it.dx = it.dz = 0; it.allure = it.sprint = 0; return false; }
  } else B.la = false;
  aller(j, it, x, z, vmax, 5, !!it.souple && !it.contenir);
  if (it.contenir || d < 0.25) return false;
  const dos = s > 1 ? (j.v.x * dx + j.v.z * dz) / (s * d) : sin(j.cap) * (dx / d) + cos(j.cap) * (dz / d); // cos de l'écart avec sa course
  const loin = presse ? 1.6 : vmax > 6.9 ? 5 : 7, tot = m.t - (j._pivT ?? -9) < 1.3;
  // (il recule ou se décale tant que sa place reste derrière lui ; dès qu'il lui fait face, ou qu'elle s'éloigne, il court)
  if (dos < -0.35 && s > 1.2 && (d < loin || tot)) B.r = m.t + (presse ? 0.12 : 0.3);
  // (22/12) parti à reculons ou de côté vers une place toute proche, il y va comme ça jusqu'au bout, face au jeu, au lieu de se retourner en route
  // (23/12) à l'arrêt aussi : sa place est à deux pas derrière lui ou sur le côté, il y va en pas chassés, les yeux sur la balle ; avant, il
  // lui tournait le dos, faisait ses deux pas et se retournait
  else if (!it.vaBalle && (B.r > m.t || s < 1.2) && d < (presse ? 1.5 : 3.2) && sin(j.cap) * (dx / d) + cos(j.cap) * (dz / d) < 0.35) B.r = m.t + 0.2;
  if (!(B.r > m.t && (d < loin + 1 || tot))) return false;
  it.contenir = true; it.regard = m.balle.p;
  return true;
}

/** Temps pour qu'un joueur arrive au point (x, z), compte tenu de son élan (approché). */
export function tempsArrivee(j, x, z) {
  const dx = x - j.p.x, dz = z - j.p.z, d = hypot(dx, dz);
  const s = hypot(j.v.x, j.v.z);
  const dans = s > 0.3 ? (j.v.x * dx + j.v.z * dz) / (s * (d || 1)) : 0; // cos de l'écart
  // il faut d'abord tourner ou freiner (29/12 : avec la force d'un homme, c'est plus long qu'un demi-tour d'avant, de côté surtout ; il se donnait
  // rendez-vous avec une balle en l'air là où il n'arrivait pas : une passe en l'air manquée de plus par match)
  const demi = Math.max((1 - dans) * 0.35 * (s / 4), detour(j, dx, dz, d));
  return d / (6 * j.k.vite * j.frais) + demi + (j.mode === 'sol' || j.mode === 'releve' ? 2 : j.mode === 'geste' ? 0.6 : 0);
}

/** La distance du point (x, z) au segment (ax, az) → (bx, bz). */
function distSegment(x, z, ax, az, bx, bz) {
  const ex = bx - ax, ez = bz - az, E = ex * ex + ez * ez || 1;
  const u = clamp(((x - ax) * ex + (z - az) * ez) / E, 0, 1);
  return hypot(x - ax - ex * u, z - az - ez * u);
}
/** Le couloir de (ax, az) à (bx, bz) est-il libre d'adversaires de l'équipe e (à marge près ; sauf : celui qu'on ne compte pas) ? */
export function couloirLibre(m, e, ax, az, bx, bz, marge = 1.1, sauf = null) {
  for (const o of m.joueurs) {
    if (o.absent || o.e === e || o.mode === 'sol' || o.i === sauf) continue;
    if (distSegment(o.p.x, o.p.z, ax, az, bx, bz) < marge) return false;
  }
  return true;
}

/** (correctifs #26) Le porteur est-il derrière une ligne de but (la sienne ou celle d'en face), ou dans un coin ? */
function coinDe(j) {
  const az = Math.abs(j.p.z);
  return az > LB - 0.2 || (Math.abs(j.p.x) > BX - 3 && az > LB - 2.5);
}

/** L'intention d'un joueur de champ de l'IA. */
export function pasIA(m, j) {
  const it = intentionVide(j.int);
  const b = m.balle, rng = m.rng.ia;
  it.regard = b.p; it.souple = true;
  if (j.mode === 'pivot' || j.mode === 'frein') j._pivT = m.t;
  if (!libre(j) && j.mode !== 'frein') { if (b.possesseur === j.i) enchainer(m, j, it); return; }
  if (m.mur && tenirMur(m, j)) return; // (24/12 : le coup franc est parti, il retombe et suit la balle des yeux)
  const p = porteur(m);
  const notre = p ? p.e === j.e : b.garde != null ? m.joueurs[b.garde].e === j.e : null;
  j.decision = (j.decision ?? rng.u() * 0.3) - PAS;
  j.essai = (j.essai ?? 0) - PAS;

  if (p === j) { porteurIA(m, j, it); return; }

  // (23/12) le centre d'un corner est en l'air : chacun reste sur le sien, sauf ceux qui vont à la balle (sim/arrets.js)
  if (m.coin && auCoin(m, j, it, p)) return;

  // (bola-app#26, lot 2) notre attaque : la balle à nous, ou notre passe en l'air
  const nousAvons = notre === true || (!p && b.garde == null && b.recepteur != null && m.joueurs[b.recepteur].e === j.e);
  // (bola-app#32, lot B) la place de base : le poste d'attaque du losange (sim/tactique.js : fixo, alas, pivot, qui
  // tournent) quand l'équipe a la balle, ou l'a eue en dernier (balle libre) ; la place du bloc de zone sinon
  const enAttaqueE = nousAvons || (notre == null && b.recepteur == null && m.possession?.e === j.e);
  const phase = phaseDe(m, j.e), plan = planDe(m, j.e);
  // (23/12) une passe voyage : chacun joue déjà celui qui va la recevoir. Avant, le temps du trajet, il n'y avait plus de porteur : la défense
  // lâchait ses rôles, revenait en zone, et les reprenait à la réception ; quatre joueurs changeaient d'avis deux fois à chaque passe
  const vers = !p && b.garde == null && b.recepteur != null ? m.joueurs[b.recepteur] : null, tenant = p ?? vers ?? (enAttaqueE || notre != null ? null : balleLibre(m, 1 - j.e)), notreT = tenant ? tenant.e === j.e : notre;
  let cx, cz, vmax = 5.4, tient = false;
  if (enAttaqueE) { const c = cibleAttaque(m, j, tenant, (j._cible ??= { x: 0, z: 0 })); cx = c.x; cz = c.z; j.intention = 'poste'; }
  else {
    const D = defenseEquipe(m, j.e, tenant, notreT);
    const c = D.poste[j.i];
    if (c) { cx = c.x; cz = c.z; j.intention = c.nom; vmax = hypot(c.x - j.p.x, c.z - j.p.z) > 4 ? 6.4 : 5.4; }
    else { cx = j.p.x; cz = j.p.z; }
  }
  // (24/12) une balle en l'air pour un adversaire : le premier sur lui le prend, l'attaque ou saute avec lui (sim/centres.js)
  if (vers && vers.e !== j.e && balleHaute(m) && rolesDefense(m, j.e, vers, false).chasseur === j.i && defendreHaute(m, j, it)) return;
  if (notre !== true && b.garde == null) {
    const R = rolesDefense(m, j.e, tenant, notreT), coupe = vers && vers.e !== j.e && j.i === R.chasseur ? (pourSoi(m) ? gagner(m, j, vers) : couper(m, j)) : null;
    if (j.i === R.chasseur && R.attente && !coupe) {
      // (lot B) hors de sa zone de sortie (le plan), le presseur attend en haut du bloc, sur la ligne balle → but : il
      // cadre le porteur, il ne court pas après lui
      cx = R.attente.x; cz = R.attente.z; vmax = 6.2; j.intention = 'cadre';
      if (tenant && hypot(tenant.p.x - j.p.x, tenant.p.z - j.p.z) < 4.5 && hypot(tenant.v.x, tenant.v.z) < 3) { it.contenir = true; it.regard = tenant.p; }
      // (29/12) Un porteur lancé lui arrive dessus : il prend sa garde dès maintenant (defense.js, tenir), d'autant plus tôt que l'autre vient vite
      // (avance : ce que son corps, à la force d'un homme, a perdu pour repartir à reculons). Attendu jusqu'à 2,6 m, il trottinait vers le porteur
      // et se retrouvait dans ses pieds : à l'école des dribbles, le crochet réussissait 24 essais sur 64 au lieu de 50. Le bloc ne bouge pas : le
      // presseur ne « sort » pas plus tôt (rolesDefense, surLui : essayé, les ailes se vidaient et l'on se poussait plus), il se met en garde là où il est.
      else if (p && notre === false && !p.gardien) {
        const rx = j.p.x - p.p.x, rz = j.p.z - p.p.z, d = hypot(rx, rz) || 1, vc = Math.max(0, ((p.v.x - j.v.x) * rx + (p.v.z - j.v.z) * rz) / d);
        if (d < 2.6 + avance(vc)) {
          const T = tenir(m, j, p, { N: m.force[j.e], presse: plan.acoups + (1 - plan.acoups) * p.usure, v: plan.vPresse + 0.8 * p.usure, rng });
          cx = T.x; cz = T.z; vmax = T.v; it.vaBalle = T.va; it.contenir = T.garde; it.charge = T.charge; tient = !T.va; j.intention = 'presse';
        }
      }
    } else if (j.i === R.chasseur) {
      const t = Math.min(0.7, hypot(b.p.x - j.p.x, b.p.z - j.p.z) / 6.5);
      cx = b.p.x + b.v.x * t; cz = b.p.z + b.v.z * t;
      vmax = notre === false || (vers && vers.e !== j.e) ? plan.vPresse : 6.6; it.vaBalle = true; j.intention = notre === false ? 'presse' : 'balle';
      // (22/12) près du porteur, il se met entre la balle et son but, tient sa distance en garde, ferme par à-coups, et ne va à la
      // balle que quand elle échappe au porteur (sim/defense.js) ; avant, il courait droit dessus et finissait dans ses pieds
      if (p && notre === false && !p.gardien) {
        const T = tenir(m, j, p, { N: m.force[j.e], presse: plan.acoups + (1 - plan.acoups) * p.usure, v: plan.vPresse + 0.8 * p.usure, rng });
        if (hypot(p.p.x - j.p.x, p.p.z - j.p.z) < 6.5) { cx = T.x; cz = T.z; vmax = T.v; it.vaBalle = T.va; it.contenir = T.garde; it.charge = T.charge; tient = !T.va; }
      }
      const r = rdv(m, j);
      // (25/12 : libre, là où il la rejoint vraiment ; à fond si un autre y arrive en même temps que lui)
      if (!p && notre == null && !vers && !(r && tempsArrivee(j, r.x, r.z) < r.t - m.t + 0.2)) {
        const T = rejoindreBalle(m, j, eGa);
        cx = eGa.x; cz = eGa.z;
        for (const o of m.joueurs) if (o.e !== j.e && !o.gardien && !o.absent && Math.abs(tempsArrivee(o, cx, cz) - T) < 0.6) vmax = 7.2;
      } else if (r) { cx = r.x; cz = r.z; }
      // (lot B) une passe adverse en route : il ne court après la balle que s'il peut la couper ; sinon il va presser le
      // receveur à la réception, côté but (il arrive avec la balle, pas derrière elle)
      const R2 = b.recepteur != null ? m.joueurs[b.recepteur] : null;
      if (!r && R2 && R2.e !== j.e && !p) {
        if (coupe) { cx = coupe.x; cz = coupe.z; j.intention = 'coupe'; if (pourSoi(m)) vmax = Math.max(vmax, 7); }
        else { const zg = butDe(j.e), L = hypot(-R2.p.x, zg - R2.p.z) || 1; cx = R2.p.x - (R2.p.x / L) * 1.4; cz = R2.p.z + ((zg - R2.p.z) / L) * 1.4; it.vaBalle = false; j.intention = 'presse'; }
      }
      // (la remise du une-deux en une touche, si la passe est pour lui)
      if (j.i === b.recepteur && !j.demande) remise(m, j, it, true);
    } else if (j.i === R.couvreur && notreT === false && R.cov) {
      // la couverture : entre la balle et son but, à une marge qui grandit avec la vitesse du porteur, face à lui
      cx = R.cov.x; cz = R.cov.z; j.intention = 'couvre';
      // (lot B : en pas chassés seulement tout près, ou face à un porteur lent ; sinon il recule en courant pour tenir sa
      // distance de couverture)
      const dB = hypot(tenant.p.x - j.p.x, tenant.p.z - j.p.z), sp = p ? hypot(p.v.x, p.v.z) : 0;
      if (dB < 3 || (dB < 5 && sp < 3)) { it.contenir = true; it.regard = b.p; }
    } else if (j.i === R.double && tenant) {
      // le pressing à deux (mauvais contrôle, dos au but, contre un panneau ; en pressing haut, une passe en retrait) :
      // il ferme le côté du milieu
      cx = tenant.p.x + R.ferme.x * 0.85; cz = tenant.p.z + R.ferme.z * 0.85; vmax = 6.4; j.intention = 'double';
      it.regard = tenant.p;
      if (p && hypot(p.p.x - j.p.x, p.p.z - j.p.z) < 1.2) it.charge = true;
    } else if (j.i === R.ligne && notreT === false && R.lane) {
      // il coupe la ligne de passe la plus dangereuse
      cx = R.lane.x; cz = R.lane.z; vmax = 5.8; it.regard = b.p; j.intention = 'ligne';
    }
    if (nousAvons && j.i !== R.chasseur) ({ cx, cz, vmax } = attaque(m, j, it, cx, cz, vmax, tenant));
  } else if (b.recepteur === j.i) {
    // une passe arrive : à sa rencontre (bola-app#32, lot A : au-devant, au premier point de sa course qu'il atteint
    // avant elle ; avant : la balle dans 0,3 s)
    cx = b.p.x + b.v.x * 0.3; cz = b.p.z + b.v.z * 0.3; vmax = 6; it.vaBalle = true; j.intention = 'recoit';
    const r = auDevant(m, j);
    if (r) { cx = r.x; cz = r.z; vmax = 7; }
  } else if (nousAvons) ({ cx, cz, vmax } = attaque(m, j, it, cx, cz, vmax, tenant));
  // (lot B) la transition défensive : celui qui est devant la balle rentre au sprint derrière elle (le repli), en la
  // contournant (il ne repasse pas sur le porteur : si sa course passe à moins de 5,5 m de la balle, il fait le tour à
  // 7,5 m de côté)
  const q = tenant ?? b;
  if (!nousAvons && phase === 'transDef' && !it.vaBalle && !tient && j.intention !== 'cadre' && j.intention !== 'couvre' && j.intention !== 'double') {
    const aB = av(j.e, q.p.z);
    // (en équilibre et en bloc bas, celui dont la place est à plus de 4 m derrière lui rentre aussi au sprint)
    if (av(j.e, j.p.z) <= aB - 1 && plan.id !== 'pressing' && av(j.e, j.p.z) - av(j.e, cz) > 4) { vmax = Math.max(vmax, 7.2); j.intention = 'repli'; }
    else if (av(j.e, j.p.z) > aB - 1) {
      vmax = Math.max(vmax, 7.4); j.intention = 'repli';
      if (distSegment(q.p.x, q.p.z, j.p.x, j.p.z, cx, cz) < 5.5) { cx = clamp(q.p.x + (j.p.x >= q.p.x ? 1 : -1) * 7.5, -BX + 1, BX - 1); cz = q.p.z + (butDe(j.e) - q.p.z) * 0.25; }
    }
  }
  // (lot B) pas de ruée : sans rôle sur la balle (presseur, couvreur, second presseur, receveur, une-deux), on ne vient
  // pas à moins de 7 m d'elle (ANNEAU) ; la place visée est repoussée hors de ce rond
  // (23/12 : celui qui presse le receveur aussi ; le temps de la passe, il s'enfuyait à 7 m et revenait)
  const surBalle = it.vaBalle || tient || j.intention === 'presse' || j.intention === 'coupe' || j.intention === 'couvre' || j.intention === 'double' || j.intention === 'cadre' || j.intention === 'uneDeux' || j.intention === 'ligne' || j.intention === 'poteau' || j.intention === 'penalty' || COMBI.has(j.intention);
  if (!surBalle) {
    const rx = cx - q.p.x, rz = cz - q.p.z, d = hypot(rx, rz);
    // (déjà dans le rond : il en sort vite, en visant plus loin que son bord, sans ralentir avant d'en être sorti)
    const dedans = hypot(j.p.x - q.p.x, j.p.z - q.p.z) < ANNEAU;
    if (d < ANNEAU || (dedans && d < ANNEAU + 2)) { if (dedans) vmax = Math.max(vmax, 7); const S = horsDuRond(m, j, q.p, cx, cz, dedans ? ANNEAU + 2 : ANNEAU); cx = S.x; cz = S.z; }
  }
  // (15/12, phases de jeu) l'espacement : deux coéquipiers ne visent jamais le même endroit (sim/phases.js) ; ceux qui
  // jouent la balle ou une combinaison gardent leur place, les autres s'écartent d'eux, de côté
  const prio = it.vaBalle || PRIO.has(j.intention) || COMBI.has(j.intention);
  // (23/12 : celui qui va à la balle va jusqu'à elle, où qu'elle soit ; arrêtée sur la ligne dans un coin, il l'attendait à 90 cm)
  const E = espacer(m, j, cx, cz, prio, (j._esp ??= { x: 0, z: 0 }));
  if (!it.vaBalle) { cx = E.x; cz = E.z; if (!tient && j.intention !== 'marque' && j.intention !== 'presse') { laisserLoge(m, j, cx, cz, eLg); cx = eLg.x; cz = eLg.z; } }
  // (le chasseur va jusqu'au panneau : une balle collée au panneau du fond se joue aussi)
  const bord = it.vaBalle || tient ? 0.38 : 0.5;
  cx = clamp(cx, -BX + bord, BX - bord); cz = clamp(cz, -BZ + bord + 0.1 * (bord === 0.5 ? 1 : 0), BZ - bord - 0.1 * (bord === 0.5 ? 1 : 0));
  it.presse = it.vaBalle || VITE.has(j.intention) || COMBI.has(j.intention); it.arrondi = !m.arret;
  const recule = rejoindre(m, j, it, cx, cz, vmax, it.presse);
  // tout près de la balle, il va dessus (au lieu de s'arrêter à côté) : son pied doit l'atteindre
  if (it.vaBalle) {
    const dx = b.p.x - j.p.x, dz = b.p.z - j.p.z, d = hypot(dx, dz);
    if (d < 0.9 && d > 1e-6) { it.dx = dx / d; it.dz = dz / d; it.allure = Math.max(it.allure, 0.35); }
  }
  it.contenir = tientGarde(m, j, it.contenir || recule, it.vaBalle, recule) || (recule && it.vaBalle);
  const vx = it.dx, vz = it.dz;
  if (!it.vaBalle && !tient) passerDevant(m, j, it, cx, cz);
  ecarterCoequipiers(m, j, it);
  longer(m, j, it);
  croiser(m, j, it);
  if (it.vaBalle) dessous(m, j, it); else { contourner(m, j, it); devier(m, j, it, vx, vz); if (it.contenir) tientGarde(m, j, true, false, true); }
  // (bola-app#26, lot 2) une balle aérienne qui arrive à sa portée : reprise de volée ou de la tête, ou dégagement
  reprise(m, j, it, nousAvons);
  if (!p && b.recepteur === j.i && !it.action && !j.demande && rouleAuSol(b)) dePremiere(m, j, it);
  // (23/12) une passe au sol est pour lui : il va la prendre là où elle est servie, à l'allure qui l'y met à l'heure (vision.js)
  if (!p && b.recepteur === j.i && !it.action && rouleAuSol(b) && allerLaPrendre(m, j, it)) { j.intention = 'recoit'; it.contenir = false; it.presse = true; }
  // le tacle, sur le porteur d'en face
  if (p && p.e !== j.e && j.essai <= 0) tacleIA(m, j, it, p);
  if (p && p.e !== j.e && m.t < (j.tireJusque ?? -9)) {
    // il tient : il colle au dos du porteur
    it.tire = true;
    const s = hypot(p.v.x, p.v.z), fx = s > 0.8 ? p.v.x / s : sin(p.cap), fz = s > 0.8 ? p.v.z / s : cos(p.cap);
    const tx = p.p.x - fx * 0.6 - j.p.x, tz = p.p.z - fz * 0.6 - j.p.z, L = hypot(tx, tz);
    if (L > 0.05) { it.dx = tx / L; it.dz = tz / L; it.allure = 1; it.sprint = Math.max(it.sprint, clamp(L, 0, 1) * 0.6); }
    it.vaBalle = false;
  } else if (!p || p.e === j.e) j.tireJusque = -9;
}

/**
 * (lot B) Le rond de la balle : sans rôle sur elle, on reste à 7 m (la distance de soutien du futsal, à l'échelle du
 * terrain de 30 × 20 m). Réglé au banc (reprise du lot B) : à 6 m, 3,26 joueurs de champ à moins de 5 m de la balle
 * et trois d'une même équipe 31 % du temps ; à 7 m, avec la couverture et la ligne à 6 m et le repli élargi, 2,86 et
 * 21 % (avant le lot B : 3,11 et 19 %).
 */
const ANNEAU = 7.0;
/**
 * (25/12) Par où il sort du rond de la balle (q), sa place (cx, cz) étant dedans : le point du bord le plus court, compté de sa place et de là
 * où sa course le mène (SORT s) ; contre une ligne, le bord est plus près de la balle, ce qui coûte ; et il garde le côté qu'il a choisi. Avant,
 * toujours du côté de sa place, ou de travers contre une ligne : la balle qui la dépassait, ou lui qui passait devant elle, l'envoyait d'un coup
 * de l'autre côté. Celui qui partait dans le dos de la défense faisait demi-tour vers son but, le dernier défenseur hésitait entre les deux ailes.
 */
const SORT = 0.6, BORDS = 24, TOUR = (2 * Math.PI) / BORDS, BORD = Array.from({ length: BORDS }, (_, i) => [sin(i * TOUR), cos(i * TOUR)]), couts = new Array(BORDS);
function horsDuRond(m, j, q, cx, cz, r0) {
  const R = (j._rond ??= { x: 0, z: 0, t: -9 }), suite = m.t - R.t < 0.25, px = j.p.x + j.v.x * SORT, pz = j.p.z + j.v.z * SORT;
  // (jusqu'où va le bord de ce côté-là, avant une ligne)
  const long = (ux, uz) => Math.max(0, Math.min(r0, Math.abs(ux) > 0.02 ? ((ux > 0 ? BX - 1 : 1 - BX) - q.x) / ux : 99, Math.abs(uz) > 0.02 ? ((uz > 0 ? BZ - 1 : 1 - BZ) - q.z) / uz : 99));
  let k = 0;
  for (let i = 0; i < BORDS; i++) {
    const [ux, uz] = BORD[i], r = long(ux, uz), x = q.x + ux * r, z = q.z + uz * r;
    couts[i] = hypot(x - cx, z - cz) + 0.55 * hypot(x - px, z - pz) + 1.3 * Math.max(0, ANNEAU - r) + (suite ? 0.5 * hypot(x - R.x, z - R.z) : 0);
    if (couts[i] < couts[k]) k = i;
  }
  // (entre deux directions, sans à-coup)
  const a = couts[(k + BORDS - 1) % BORDS], c = couts[(k + 1) % BORDS], D = a - 2 * couts[k] + c, t = (k + (D > 1e-6 ? clamp((a - c) / (2 * D), -0.5, 0.5) : 0)) * TOUR;
  const ux = sin(t), uz = cos(t), r = long(ux, uz);
  R.x = q.x + ux * r; R.z = q.z + uz * r; R.t = m.t;
  return R;
}
/** (15/12) Les rôles qui jouent la balle (ils gardent leur place à l'espacement) et les courses des combinaisons. */
const PRIO = new Set(['presse', 'balle', 'coupe', 'recoit', 'cadre', 'couvre', 'double', 'marque']);
const COMBI = new Set(['appel', 'dedoublement', 'decroche', 'appelCroise', 'appui', 'largeur', 'troisieme']);

/** (22/12) Un porteur immobile : au bout de sort s le presseur vient, au bout de deux s un second ; il tacle franchement. */
const FIGE = { rayon: 2.2, sort: 1.4, deux: 3.2 };
/** Depuis combien de temps le porteur est au même endroit, à FIGE.rayon près (s). */
function surPlace(m, p) {
  const A = (m._place ??= { j: -1, x: 0, z: 0, t: 0 });
  if (A.j !== p.i || hypot(p.p.x - A.x, p.p.z - A.z) > FIGE.rayon) { A.j = p.i; A.x = p.p.x; A.z = p.p.z; A.t = m.t; }
  return m.t - A.t;
}

/**
 * (bola-app#32, lot B ; point 15 : « l'IA tacle à bon escient ») Le tacle de l'IA sur le porteur d'en face, à moins de
 * 2,4 m : pas de tacles en série (le tacleur attend 2,5 s après un glissé, 0,7 s après un tacle debout ; son équipe 0,7 s
 * entre deux tentatives) ; le porteur de face → la récupération au pied (tacle debout), jamais le glissé ; le glissé
 * seulement de côté ou de dos, la balle à 1,2-2,2 m, et jamais dans sa propre surface (le coup franc y serait trop cher).
 * La part de hasard est celle d'avant (le flux « ia »), sur ces seules situations.
 */
export function tacleIA(m, j, it, p) {
  const b = m.balle, rng = m.rng.ia;
  const d = hypot(p.p.x - j.p.x, p.p.z - j.p.z);
  if (d >= 2.4) return;
  const T = (m._tacleT ??= [-9, -9]);
  const lit = j.lit > m.t; // (23/12) il a lu le dribble : il y va tout de suite, et plus franchement (elimine.js)
  if (!lit && m.t - T[j.e] < 0.7 - 0.35 * p.usure) return;
  // (22/12) on ne tacle pas une balle en l'air (le pied montait à 84 cm)
  if (b.p.y > 0.4 && hauteurApres(b, 0.2) > 0.3) return;
  // (17/12 soir, « tir demandé, balle perdue avant » : 2 à 4 fois par match au doigt) l'humain qui arme sa passe ou sa
  // frappe ne se fait plus prendre la balle par un tacle de l'IA lancé pendant l'armé
  // (22/12 : dès l'appui, le temps qu'il règle son pas)
  if (m.humains[p.e] && m.controle[p.e] === p.i && vaJouer(p)) return;
  const db = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  // (correctifs #26) un porteur coincé dans un coin, presque à l'arrêt : on va au contact franchement
  // (22/12 : et un porteur qui ne bouge plus depuis un moment)
  // (23/12 : et un porteur usé contre qui on est déjà : le pied part, au lieu de se pousser poitrine contre poitrine)
  const coince = (hypot(p.v.x, p.v.z) < 1.2 && ((Math.abs(p.p.x) > BX - 2.5 || Math.abs(p.p.z) > LB - 0.5) && Math.abs(p.p.z) > LB - 3 || surPlace(m, p) > FIGE.deux)) || (p.usure > 0.15 && d < 0.85);
  const ch = (m.controle[p.e] === p.i ? (m.humains[p.e] ? JEU.aideHumain.tacleIA : 0.16) : 0.1) * (coince ? 2.5 : 1) * (lit ? 3 : 1) * (1 + USURE.tacle * p.usure) * m.force[j.e] ** 3 * j.k.aime.tacler;
  // le tacle debout : la balle devant lui, pas derrière les jambes du porteur
  const devant = (b.p.x - j.p.x) * sin(j.cap) + (b.p.z - j.p.z) * cos(j.cap) > (d < 0.85 ? 0.12 : 0.3); // (23/12 : au corps à corps, la balle est à ses pieds)
  // la course (ou le cap) du porteur, et d'où vient le défenseur : de face, de côté, de dos
  const s = hypot(p.v.x, p.v.z), fx = s > 0.8 ? p.v.x / s : sin(p.cap), fz = s > 0.8 ? p.v.z / s : cos(p.cap);
  const vers = ((j.p.x - p.p.x) * fx + (j.p.z - p.p.z) * fz) / (d || 1);
  const deFace = vers > 0.5, derriere = vers < -0.35;
  const surface = hypot(p.p.x, p.p.z - butDe(j.e)) < 7;
  // (une balle protégée derrière le porteur : le tacle debout passe par ses jambes et le déséquilibre)
  // (lot B : la récupération au pied seulement quand la balle est entre lui et le porteur, plus près de lui que le
  // porteur ; de face, il la tente plus volontiers ; la balle derrière les jambes du porteur, presque jamais)
  const entre = db < d - 0.1;
  const debout = db < 1.1 && devant && entre, jambes = db < 1.1 && d < 0.8 && !entre, glisse = !deFace && !surface && db < 2.2 && db > 1.2;
  // (22/12) la fente (tacles.js) : la balle à un grand pas ; plus volontiers quand elle est un peu loin du pied du porteur
  const fente = !debout && db < 1.5 && devant && entre, loin = fente && hypot(b.p.x - p.p.x, b.p.z - p.p.z) > 0.5;
  // (lot B : le délai de 0,7 s ne court qu'après une vraie occasion ; avant, il partait dès 2,4 m et le porteur lancé
  // passait avant la suivante)
  if (debout || jambes || fente || glisse || d < 1.0) j.essai = 0.7 - 0.4 * p.usure;
  if (debout && rng.u() < ch * (deFace ? 2 : 1.2)) { it.action = { type: 'tacle', glisse: false }; T[j.e] = m.t; }
  else if (jambes && rng.u() < ch * 0.12) { it.action = { type: 'tacle', glisse: false }; T[j.e] = m.t; }
  else if (fente && rng.u() < ch * (loin ? 1.2 : 0.5)) { it.action = { type: 'tacle', glisse: false }; T[j.e] = m.t; }
  // (bola-app#26 : le vrai tacle glissé porte plus loin, pieds devant ; lot B : jamais de face, ni dans sa surface)
  else if (glisse && rng.u() < ch * 0.3) { it.action = { type: 'tacle', glisse: true }; T[j.e] = m.t; j.essai = 2.5; }
  else if (d < 1.0 && rng.u() < 0.3) it.charge = true;
  // (bola-app#26, lot 2) collé dans le dos du porteur, la balle hors d'atteinte : il le tient par le maillot
  if (!it.action && derriere && d < 0.95 && !devant && m.rng.duels.u() < 0.14) j.tireJusque = m.t + 0.45 + m.rng.duels.u() * 0.7;
}

/**
 * (bola-app#32, lot B) Le bloc de zone de l'équipe e quand elle défend, une fois par pas : quatre places en losange qui
 * coulissent avec la balle (haut : sur la ligne balle → but, au plus haut du bloc ; couverture côté balle, 3 m plus bas ;
 * côté faible, à 3,2 m de l'axe de la balle ; bas : le dernier, devant le but), à la hauteur du plan (sim/tactique.js),
 * resserrées dans la largeur du plan. Le joueur côté faible prend l'attaquant qui entre dans sa zone (côté but). Les
 * joueurs de l'IA qui n'ont pas de rôle (presseur, couvreur, ligne, second presseur : rolesDefense) prennent les places
 * restantes, au plus court ; le gardien adverse qui tient la balle n'est pas pressé.
 */
// (correctifs #32, D9 du contrôle du code : les tampons du bloc sont gardés d'un pas à l'autre — places, postes, files —
// au lieu d'être recréés à chaque pas de 1/120 s pour les deux équipes)
function blocVide() {
  const pl = () => ({ nom: '', x: 0, z: 0 });
  return { pas: -1, poste: new Array(16).fill(null), de: new Array(16).fill(null), deAvant: new Array(16).fill(null), pl: [pl(), pl(), pl(), pl()], places: null, pris: new Set(), occupe: new Set(), libres: [], restes: [], ordre: [] };
}
function defenseEquipe(m, e, p, notre, tous = false) {
  m._bloc ??= [blocVide(), blocVide()];
  const D = m._bloc[e];
  if (D.pas === m.pas && D.tous === tous) return D;
  D.pas = m.pas; D.tous = tous;
  const b = m.balle, plan = planDe(m, e);
  const q = p ?? (b.garde != null ? m.joueurs[b.garde] : null);
  const xB = q ? q.p.x : b.p.x, aB = av(e, q ? q.p.z : b.p.z);
  const s = xB > 0.8 ? 1 : xB < -0.8 ? -1 : (D.s ?? 1);
  D.s = s;
  const L = plan.largeur / 2;
  const aHaut = Math.min(aB - 1.8, plan.haut);
  const tH = clamp((aB - aHaut) / (aB + LB || 1), 0.05, 0.95);
  const zg = butDe(e);
  // (correctifs #32, D9 du contrôle du jeu : en bloc bas, tant que la balle n'a pas passé le milieu, la couverture et le
  // côté faible restent sous −8 m ; seul le haut du bloc attend le porteur ; avant, bloc bas et équilibre ne différaient que
  // de 0,9 m en hauteur moyenne)
  const plafond = plan.id === 'blocBas' && aB > -2 ? -8 : Infinity;
  const places = D.pl;
  const poser = (P, nom, x, z) => { P.nom = nom; P.x = x; P.z = z; };
  poser(places[0], 'haut', xB + (0 - xB) * tH, zDe(e, aHaut));
  poser(places[1], 'couverture', clamp(xB * 0.55, xB - L, xB + L), zDe(e, Math.max(-13, Math.min(aB - 5.5, aHaut - 3, plafond))));
  poser(places[2], 'faible', clamp(xB * 0.25 - s * 3.2, xB - L, xB + L), zDe(e, Math.max(-13, Math.min(aB - 5, aHaut - 3.5, plafond))));
  poser(places[3], 'bas', clamp(xB * 0.2, -3, 3), zDe(e, Math.max(-13, Math.min(aB - 7.5, plan.bas))));
  // (la zone côté faible : un attaquant qui y entre, plus bas qu'elle, est pris côté but)
  const F = places[2];
  let menace = null, am = Infinity;
  for (const o of m.joueurs) {
    if (o.absent || o.e === e || o.gardien || o === q) continue;
    const ao = av(e, o.p.z);
    // (en pressing haut, il ne descend pas sous le dernier défenseur : le pivot adverse resté au fond est à celui-ci)
    if (o.p.x * s < 1 && ao < av(e, F.z) + 2 && ao < am && (plan.id !== 'pressing' || ao > plan.bas - 1)) { am = ao; menace = o; }
  }
  if (menace) { F.x = menace.p.x * 0.75; F.z = menace.p.z + (zg - menace.p.z) * 0.12; }
  // (15/12, phases de jeu) les places du bloc ne s'empilent plus : près du but, la couverture, le dernier et le côté
  // faible se mettaient au même point (−13 m) et les joueurs s'y rentraient dedans ; ils forment maintenant une ligne,
  // la couverture côté balle, le côté faible de l'autre côté
  espacerPlaces(places, (nom) => (nom === 'couverture' || nom === 'haut' ? s : nom === 'faible' ? -s : 0));
  D.places = places;
  // qui prend quoi : les rôles d'abord (balle en jeu), puis les places libres au plus court
  const humain = tous ? null : m.controle[e];
  const pris = D.pris, libres = D.libres;
  pris.clear(); libres.length = 0;
  D.poste.fill(null);
  const estIA = (o) => o.e === e && !o.gardien && !o.absent && o.i !== humain;
  if (b.garde == null && notre !== true) {
    const R = rolesDefense(m, e, p, notre);
    if (R.chasseur != null) pris.add('haut');
    if (R.couvreur != null && notre === false) pris.add('couverture');
    if (R.double != null) pris.add('haut');
    for (const o of m.joueurs) if (estIA(o) && o.i !== R.chasseur && !(o.i === R.couvreur && notre === false) && o.i !== R.double && !(o.i === R.ligne && notre === false)) libres.push(o);
    // (celui qui coupe la ligne de passe tient la place la plus proche de son point)
    if (R.ligne != null && notre === false && R.lane) {
      let bk = null, bd = Infinity;
      for (const P of places) { if (pris.has(P.nom)) continue; const dd = hypot(P.x - R.lane.x, P.z - R.lane.z) - (D.coupe === P.nom ? 2 : 0); if (dd < bd) { bd = dd; bk = P.nom; } }
      if (bk) pris.add(bk);
      D.coupe = bk; // (25/12 : et il la garde ; elle passait de l'une à l'autre, et le dernier défenseur avec)
    } else D.coupe = null;
  } else for (const o of m.joueurs) if (estIA(o)) libres.push(o);
  const restes = D.restes;
  restes.length = 0;
  for (const P of places) if (!pris.has(P.nom)) restes.push(P);
  // (au plus court, une place chacun ; celui qui la tenait déjà garde 1,5 m d'avance : pas de va-et-vient)
  const avant = D.de;
  D.de = D.deAvant; D.deAvant = avant;
  D.de.fill(null);
  const ordre = D.ordre;
  ordre.length = 0;
  for (const o of libres) ordre.push(o);
  ordre.sort((a, c) => a.i - c.i);
  // (15/12, phases de jeu : la répartition de plus courte distance TOTALE, et non plus le plus proche d'abord : deux
  // joueurs ne se croisent plus en allant chacun à la place de l'autre — ils se rentraient dedans ; au plus 4 × 4)
  const nO = ordre.length, nP = restes.length;
  let bc = Infinity;
  const choix = (D.choix ??= []), meil = (D.meil ??= []), prisP = (D.prisP ??= []);
  choix.length = nO; meil.length = 0; prisP.length = nP; prisP.fill(false);
  const essayer = (i, c) => {
    if (c >= bc) return;
    if (i === nO) { bc = c; meil.length = 0; for (let k = 0; k < nO; k++) meil.push(choix[k]); return; }
    const o = ordre[i];
    let place = false;
    for (let k = 0; k < nP; k++) {
      if (prisP[k]) continue;
      place = true;
      const P = restes[k];
      prisP[k] = true; choix[i] = k;
      essayer(i + 1, c + hypot(P.x - o.p.x - o.v.x * VA, P.z - o.p.z - o.v.z * VA) - (avant[o.i] === P.nom ? 2.5 : 0));
      prisP[k] = false;
    }
    // (plus de joueurs que de places : celui-ci n'en a pas)
    if (!place || nO > nP) { choix[i] = -1; essayer(i + 1, c); }
  };
  essayer(0, 0);
  for (let i = 0; i < nO; i++) {
    const k = meil[i];
    if (k == null || k < 0) continue;
    const o = ordre[i], P = restes[k];
    D.de[o.i] = P.nom; D.poste[o.i] = P;
  }
  // (sans place libre, il double la couverture, côté faible)
  for (const o of ordre) if (!D.poste[o.i]) D.poste[o.i] = places[2];
  return D;
}
/**
 * (25/12) Le gardien k va relancer (une sortie de but), l'image coupe (monde.js, installer) : où est j à cet instant (out). Les siens, à leur poste
 * d'attaque, hors du rond de la balle comme ils y seraient allés (dedans, ils en sortaient en courant, dos au gardien, dès la première image) ; ceux
 * d'en face, à la place de leur bloc, celui que tient un humain aussi. Faux pour l'autre gardien.
 */
export function placeSortie(m, j, k, out) {
  if (j.gardien) return false;
  if (j.e !== k.e) { const c = defenseEquipe(m, j.e, null, false, true).poste[j.i]; out.x = c.x; out.z = c.z; return true; }
  cibleAttaque(m, j, k, out);
  const r = ANNEAU + 0.6; if (hypot(out.x - k.p.x, out.z - k.p.z) < r) { const S = horsDuRond(m, j, k.p, out.x, out.z, r); out.x = S.x; out.z = S.z; }
  return true;
}

// (22/12) les hauteurs où prendre une balle qui retombe : de la tête, de la poitrine, de la cuisse, du pied levé, du pied au rebond ;
// recul : du corps au ballon à ce moment-là (m) ; cout : ce qu'il préfère, à distance égale (sim/aeriens.js dessine chacune)
const PRISES_AIR = [{ y: 1.55, recul: 0.12, cout: 1.2 }, { y: 1.27, recul: 0.2, cout: 0.2 }, { y: 0.95, recul: 0.28, cout: 0.35 }, { y: 0.5, recul: 0.44, cout: 0.3 }, { y: 0.3, recul: 0.4, cout: 0.45 }];
const NP = PRISES_AIR.length;
/**
 * (lot 2) Le rendez-vous avec une balle en l'air (un centre, une balle levée) : là où son corps doit être quand elle
 * redescend, revu toutes les 0,1 s et à chaque touche ; null si la balle est au sol.
 * (22/12, « quand la balle, elle retombe surtout ») Celui pour qui elle est la prenait de la tête, à hauteur de tête : elle
 * repartait à 5 m/s, et quatre passes en l'air sur cinq étaient reperdues dans la seconde. Il la laisse maintenant descendre
 * jusqu'à son pied ; si un adversaire peut l'y prendre, il l'amortit de la poitrine ; la tête, seulement quand elle est disputée.
 * (22/12, lot 7) Entre les deux, celle qui lui demande le moins de chemin : la poitrine si elle lui passe à cette hauteur, la cuisse,
 * le pied qui monte la chercher, ou le rebond ; à distance égale, l'une ou l'autre, une fois pour chaque balle.
 */
export function rdv(m, j) {
  const b = m.balle;
  if (b.garde != null || (b.p.y < 0.5 && b.v.y < 1)) { j.rdv = null; return null; }
  if (m.t >= (j.rdvT ?? -9) || j.rdvB !== b.dernierT) {
    j.rdvT = m.t + 0.1; j.rdvB = b.dernierT;
    const P = (j._prises ??= PRISES_AIR.map(() => ({ x: 0, z: 0, ux: 0, uz: 0, t: 0 })));
    let n = 0;
    predire(b, (q, t) => {
      while (n < NP && q.v.y < 0 && q.p.y < PRISES_AIR[n].y) { const c = P[n++], v = hypot(q.v.x, q.v.z) || 1; c.x = q.p.x; c.z = q.p.z; c.ux = q.v.x / v; c.uz = q.v.z / v; c.t = t; }
      return n === NP;
    }, 2.2);
    if (!n) j.rdv = null;
    else {
      const kM = Math.min(n - 1, prisePossible(m, j, P, n)), avant = j.rdv?.b === b.dernierT ? j.rdv.k : -1; let bc = Infinity, R = null;
      for (let k = kM > 0 ? 1 : 0; k <= kM; k++) {
        const c = P[k], A = PRISES_AIR[k], x = clamp(c.x + c.ux * A.recul, -BX + 0.4, BX - 0.4), z = clamp(c.z + c.uz * A.recul, -BZ + 0.4, BZ - 0.4);
        const gout = (Math.abs(Math.round(b.dernierT * 120) * 7919 + j.i * 104729 + k * 15485863) % 997) / 997;
        const v = A.cout + 0.5 * gout + 0.35 * hypot(x - j.p.x, z - j.p.z) + 5 * Math.max(0, tempsArrivee(j, x, z) - c.t) - (k === avant ? 0.35 : 0);
        if (v < bc) { bc = v; R = { x, z, k, b: b.dernierT, t: m.t + c.t }; }
      }
      j.rdv = R;
    }
  }
  return j.rdv;
}
/** Jusqu'où il peut la laisser descendre (0 : tête, 1 : poitrine… 4 : pied, au rebond) avant qu'un adversaire ne la lui prenne. */
function prisePossible(m, j, P, n) {
  const b = m.balle, humain = m.humains[j.e] && m.controle[j.e] === j.i;
  const pourLui = b.recepteur === j.i && b.dernier != null && m.joueurs[b.dernier].e === j.e;
  if (!pourLui && !humain) return 0;
  // (devant le but adverse, l'IA la reprend de la tête ou de volée, voir reprise ; l'humain l'attend à hauteur de poitrine :
  // la volée reste possible s'il la demande)
  const but = hypot(j.p.x, butDe(1 - j.e) - j.p.z), K = humain && but < 12 ? Math.min(n, 2) : n;
  if (!humain && but < 9) return 0;
  for (let k = 0; k < K; k++) for (const o of m.joueurs) {
    if (o.absent || o.e === j.e || o.mode === 'sol' || o.mode === 'releve') continue;
    const t = Math.min(P[k].t, 0.5);
    if (hypot(o.p.x + o.v.x * t - P[k].x, o.p.z + o.v.z * t - P[k].z) < 1) return Math.max(0, k - 1);
  }
  return K - 1;
}

/**
 * (bola-app#32, lot A) Au-devant de la passe : le premier point de la course prédite de la balle au sol (roulement
 * JEU.passeRoule) que le receveur atteint avant elle, en 0,05 à 2,5 s ; une balle en l'air : là où il la prendra en
 * retombant (rdv). null si la balle ne roule plus vers lui.
 */
export function auDevant(m, j) {
  const b = m.balle;
  if (b.garde != null) return null;
  if (b.p.y > 0.6 || b.v.y > 2) return rdv(m, j);
  const v = hypot(b.v.x, b.v.z);
  if (v < 0.6) return { x: b.p.x, z: b.p.z };
  const ux = b.v.x / v, uz = b.v.z / v, a = JEU.passeRoule;
  let x = b.p.x, z = b.p.z;
  for (let t = 0.05; t <= 2.5; t += 0.05) {
    const vt = Math.max(0, v - a * t), dist = (v * v - vt * vt) / (2 * a);
    x = clamp(b.p.x + ux * dist, -BX + 0.4, BX - 0.4); z = clamp(b.p.z + uz * dist, -BZ + 0.4, BZ - 0.4);
    if (tempsArrivee(j, x, z) <= t || vt === 0) break;
  }
  return { x, z };
}

/**
 * (25/12) La balle que personne n'a : son vrai chemin, rebonds et barrières compris, un point tous les dixièmes. Il ne se refait qu'une fois
 * touchée : tant qu'elle passe là où il l'annonce, il est bon.
 */
const CHEMIN = { pas: 0.1, n: 25, tient: 0.15, haut: 1.05, bras: 0.07 };
function chemin(m) {
  const b = m.balle, C = (m._chemin ??= { t0: -9, n: 0, P: Array.from({ length: CHEMIN.n }, () => ({ x: 0, y: 0, z: 0 })) });
  const k = (m.t - C.t0) / CHEMIN.pas, i = Math.floor(k + 1e-6);
  if (i >= 0 && i + 1 < C.n && k < 8) {
    const A = C.P[i], B = C.P[i + 1], u = k - i;
    if (hypot(A.x + (B.x - A.x) * u - b.p.x, A.z + (B.z - A.z) * u - b.p.z) < CHEMIN.tient) return C;
  }
  C.t0 = m.t; C.n = 0;
  const noter = (q) => { const P = C.P[C.n++]; P.x = q.p.x; P.y = q.p.y; P.z = q.p.z; };
  noter(b);
  predire(b, (q, t) => { if (t >= C.n * CHEMIN.pas - 1e-6) noter(q); return C.n === CHEMIN.n; }, 2.5);
  return C;
}
/**
 * (25/12) Où il la rejoint (out) : le premier point de ce chemin, à portée de pied ou de poitrine, où il est avant elle ; et dans combien de
 * temps (s). Avant, il visait la balle dans 0,7 s ou l'endroit où elle retombe, tour à tour à chaque rebond : il changeait de sens en route.
 */
function rejoindreBalle(m, j, out) {
  const C = chemin(m); let dt = 0, q = C.P[0];
  for (let i = Math.max(0, Math.ceil((m.t - C.t0) / CHEMIN.pas - 1e-6)); i < C.n; i++) {
    q = C.P[i]; dt = C.t0 + i * CHEMIN.pas - m.t;
    if (q.y < CHEMIN.haut && tempsArrivee(j, q.x, q.z) - CHEMIN.bras <= dt) { out.x = q.x; out.z = q.z; return dt; }
  }
  out.x = q.x; out.z = q.z;
  return Math.max(dt, tempsArrivee(j, q.x, q.z));
}

/**
 * (bola-app#32, lot B) Couper une passe adverse au sol : le premier point de sa course (roulement JEU.passeRoule) que le
 * défenseur atteint 0,15 s avant elle, avant les deux derniers mètres (le receveur la contrôle) ; null s'il n'y en a pas.
 */
function couper(m, j) {
  const b = m.balle, R2 = m.joueurs[b.recepteur];
  if (b.p.y > 0.6 || b.v.y > 2) return null;
  const v = hypot(b.v.x, b.v.z);
  if (v < 1) return null;
  const ux = b.v.x / v, uz = b.v.z / v, a = JEU.passeRoule;
  const dR = hypot(R2.p.x - b.p.x, R2.p.z - b.p.z);
  for (let t = 0.05; t <= 2; t += 0.05) {
    const vt = Math.max(0, v - a * t), dist = (v * v - vt * vt) / (2 * a);
    if (dist > dR - 2 || vt === 0) break;
    const x = b.p.x + ux * dist, z = b.p.z + uz * dist;
    if (tempsArrivee(j, x, z) <= t - 0.15 + j.k.coupe) return { x, z };
  }
  return null;
}

/** (23/12) Le porteur vient de la pousser loin devant lui, pour lui-même (grand pont, petit pont, percée) : ce n'est pas une passe, elle est à qui y arrive. */
const pourSoi = (m) => m.balle.recepteur != null && m.balle.recepteur === m.balle.dernier;
const eGa = { x: 0, z: 0 };
/** Cette balle-là, au sol : le premier point de sa course que j atteint avant o, qui l'a poussée ; null s'il n'y en a pas (il va alors le presser). */
function gagner(m, j, o) {
  const b = m.balle;
  if (b.p.y > 0.6 || b.v.y > 2) return null;
  for (let t = 0.1; t <= 1.6; t += 0.1) {
    balleApres(b, t, eGa);
    const T = tempsArrivee(j, eGa.x, eGa.z);
    if (T <= t + j.k.coupe && T < Math.max(t, tempsArrivee(o, eGa.x, eGa.z)) + 0.05) return { x: eGa.x, z: eGa.z };
  }
  return null;
}

/**
 * La remise du une-deux (bola-app#26, lot 2) : le receveur d'une passe dont le passeur est reparti dans l'espace décide
 * une fois (75 %) s'il la lui remet ; puis, dès que le passeur est à sa hauteur ou devant et le couloir libre, il la
 * remet : en une touche si la balle arrive encore (unTouche), sinon après son contrôle (2 s au plus). Renvoie null
 * si rien ne se joue, faux s'il attend, vrai si la remise part.
 */
function remise(m, j, it, unTouche) {
  const b = m.balle, der = m.passes[m.passes.length - 1];
  if (!der || der.a !== j.i || m.t - der.t > 3.5) return null;
  const X = m.joueurs[der.de], U = X.uneDeux;
  if (j.remiseDe !== der.t) { j.remiseDe = der.t; j.remiseOui = !!U && m.rng.collectif.u() < 0.75; j.remiseT = m.t; }
  if (!j.remiseOui || !U || m.t - U.t > 3.5 || X.mode !== 'loco' || (!unTouche && m.t - j.remiseT > 2)) return null;
  if (unTouche) {
    // (la balle arrive : à moins de 3 m, et elle vient vers lui)
    const rx = j.p.x - b.p.x, rz = j.p.z - b.p.z, d = hypot(rx, rz);
    if (d > 3 || b.p.y > 0.4 || (rx * b.v.x + rz * b.v.z) < 0.5 * d) return false;
  }
  // (bola-app#32, lot A : le passeur court plus vite ; la remise vise où il sera quand elle arrive, et non 0,5 s devant)
  let t = 0.5, xx = X.p.x + X.v.x * t, xz = X.p.z + X.v.z * t;
  for (let k = 0; k < 3; k++) { const dd = hypot(xx - b.p.x, xz - b.p.z); t = clamp(dd / 6.5, 0.4, 1.3); xx = X.p.x + X.v.x * t; xz = X.p.z + X.v.z * t; }
  const aHauteur = (xz - j.p.z) * sens(j.e) > (unTouche ? -2.5 : -1.0);
  if (!aHauteur || !couloirLibre(m, j.e, b.p.x, b.p.z, xx, xz, 1.0)) {
    // (le mur attend : balle au pied, il ne file pas vers le but, il temporise)
    if (!unTouche) { it.allure = Math.min(it.allure, 0.25); it.sprint = 0; }
    return false;
  }
  // (la remise part devant le passeur lancé, assez forte pour qu'il la reprenne dans sa course : 5,5 m/s à l'arrivée)
  const d = hypot(xx - b.p.x, xz - b.p.z), v0 = Math.sqrt(5.5 * 5.5 + 2 * 1.35 * d);
  it.action = { type: 'passe', p: clamp((v0 - 6) / 12, 0.2, 1), v0, cible: X.i, dx: xx - j.p.x, dz: xz - j.p.z };
  X.uneDeux = null; j.remiseOui = false; j.decision = 0.5;
  return true;
}

/**
 * (23/12) Le coup d'envoi : l'ordinateur la donne au partenaire vers qui il est tourné (monde.js, preparerEnvoi), le temps de lever la tête ;
 * il partait en dribble, seul contre cinq. Rend vrai tant que c'est à lui de la jouer.
 */
function engager(m, j, it) {
  const K = m.coupEnvoi, b = m.balle, o = m.joueurs[K.a];
  if (K.j !== j.i || o.absent || hypot(b.p.x, b.p.z) > 0.8) { m.coupEnvoi = null; return false; }
  K.t ??= m.t + m.rng.collectif.entre(0.2, 0.45);
  it.regard = b.p;
  if (m.t >= K.t) { it.action = passeVers(m, j, o, 'passe'); m.coupEnvoi = null; m.envoiT = m.t; }
  return true;
}

/**
 * Le porteur de l'IA : il conduit vers le but en évitant le plus proche (ou protège), joue la remise du une-deux, et,
 * toutes les 0,16 à 0,38 s (plus vite sous pression), choisit (bola-app#32, lot B : decider) entre frappe, passe (au
 * sol, profondeur, lobée, puissante, centre), conduite et dribble, sur des critères — plus de tirage au sort nu.
 */
function porteurIA(m, j, it) {
  if (m.coupEnvoi && engager(m, j, it)) return;
  const rng = m.rng.ia;
  const zb = butDe(1 - j.e);
  let cx = clamp(-j.p.x * 0.2, -3, 3), cz = zb;
  const { o: proche, d: dp } = adversaireProche(m, j);
  // (même battu, il ne le traverse pas)
  const { o: devant, d: dv } = adversaireProche(m, j, true);
  if (devant && dv < 3.5) cx = j.p.x + Math.sign(j.p.x - devant.p.x || 1) * 4;
  // le long d'un panneau, il revient vers le milieu (la balle coincée contre le panneau ne se joue plus)
  if (Math.abs(j.p.x) > BX - 2.2) cx = Math.sign(j.p.x) * (BX - 5);
  // (correctifs #26) derrière une ligne de but, ou dans un coin : il ressort vers le terrain (avant, il visait
  // la ligne de but et restait collé au coin avec trois défenseurs autour, 14 s sans que rien ne se passe)
  const coin = coinDe(j);
  if (coin) { cz = Math.sign(j.p.z) * (LB - 4.5); cx = Math.sign(j.p.x || 1) * Math.min(Math.abs(j.p.x), BX - 4.5); }
  cx = clamp(cx, -BX + 1.5, BX - 1.5);
  // (15/12) le dédoublement : il rentre vers l'axe, au pas de course, pour fixer son défenseur (sim/phases.js)
  const PC = !coin && !(proche && dp < 1.4) ? porteurCombi(m, j) : null;
  j._place = { x: j.p.x, z: j.p.z, prio: true };
  const V = venir(m, j, j.p.x, j.p.z), T = V.t, vient = V.o;
  if (PC) aller(j, it, PC.x, PC.z, 5.6 * PC.allure);
  else if (!coin && T < PRESSE.fuit && esquiver(m, j, it, vient)) { /* (il s'écarte de celui qui lui court dessus) */ }
  else aller(j, it, cx, cz, 5.6);
  // il garde la balle : il court vers elle quand elle file devant
  conduire(m, j, it);
  longerBattu(m, j, it);
  // il protège un moment, puis s'en va de l'autre côté (dans un coin : vers le terrain, pas dans les panneaux)
  // (24/12 : sa balle retombe encore, ou roule devant lui : il va d'abord la chercher ; il lui tournait autour, elle s'en allait)
  j.protegeT = proche && dp < 1.4 && hypot(j.v.x, j.v.z) < 2 && !retombe(m, j) && hypot(m.balle.p.x - j.p.x, m.balle.p.z - j.p.z) < 0.75 ? (j.protegeT ?? 0) + PAS : 0;
  if (j.protegeT > 0 && j.protegeT < (coin ? 0.6 : 1.2 * j.k.aime.garder)) { it.protege = true; it.regard = proche.p; }
  else if (j.protegeT > 0 && proche) {
    let ax = j.p.x - proche.p.x, az = j.p.z - proche.p.z, L = hypot(ax, az) || 1; ax /= L; az /= L;
    if (coin) { const tx = cx - j.p.x, tz = cz - j.p.z, T = hypot(tx, tz) || 1; ax = ax * 0.35 + tx / T; az = az * 0.35 + tz / T; L = hypot(ax, az) || 1; ax /= L; az /= L; }
    it.dx = ax; it.dz = az; it.allure = 0.8; if (j.protegeT > 2.4) j.protegeT = 0;
  }
  // (bola-app#26, lot 2) la remise du une-deux, en deux touches (en une, elle part avant le contrôle : pasIA)
  const r = remise(m, j, it, false);
  if (r !== null) return;
  // (lot B) le temps de lever la tête : 0,3 s après la prise de balle (0,12 s sous pression), avant le premier choix
  if (m.t - (j.porteurVu ?? -9) > 0.1) j.porteurT = m.t;
  j.porteurVu = m.t;
  // (22/12) épaule contre épaule, et il tient bon : il finit son duel avant de lâcher la balle (sauf près du but)
  if (j.ep && j.ep.q > -0.4 && j.ep.t < 0.8 && Math.abs(zb - j.p.z) > 6) return;
  // (15/12, le relais du triangle et du renversement : il la joue en une touche, la tête déjà levée)
  const une = uneTouche(m, j), vite = T < PRESSE.vite;
  if (m.t - j.porteurT < (une ? 0.04 : vite ? PRESSE.tete : dp < 2.2 ? 0.12 : 0.3)) return;
  if (j.decision > 0 && !une) return;
  j.decision = (dp < 2.4 || vite ? 0.16 : 0.26) + rng.u() * 0.12;
  decider(m, j, it, proche, dp, coin, T);
}

/**
 * (25/12) L'ordinateur voit venir celui qui le presse (vision.js venir), et joue plus vite que lui. Avant, il finissait son contrôle, levait la tête, puis
 * armait sa passe : six dixièmes de seconde à recevoir, que le premier qui lui courait dessus mettait à profit ; au coup d'envoi, il perdait la balle une
 * fois sur trois en moins de deux secondes et demie. Des temps avant que l'autre soit sur lui (s) :
 *   une    moins que ça à la réception : il la joue en une touche, s'il a quelqu'un ; de : quand il le décide, avant qu'elle arrive
 *   deux   moins que ça : il la joue dès que son contrôle l'a prise ; revoit : entre deux idées
 *   vite   moins que ça, balle au pied : la tête déjà levée (tete) ; presse : de là à là, la passe l'emporte de plus en plus sur la conduite
 *   fuit   moins que ça, et personne à servir : il s'écarte de lui, d'un côté qu'il garde au moins `cote` s
 *   sure   l'avance (s) qu'il veut à sa passe sur le premier qui peut la couper, le temps de l'armer compris
 *   passer ce que gagne un dribble à voir venir l'autre de loin : autant qu'une passe
 */
const PRESSE = { une: 0.45, de: 0.8, dos: 0.35, deux: 0.9, revoit: 0.08, vite: 1.2, tete: 0.05, presse: [1.3, 0.5], arme: 0.12, sure: 0.2, fuit: 0.9, cote: 0.6, passer: 0.25 };
/**
 * On lui court dessus et il a la balle : il ne va pas à sa rencontre, il emmène la balle de côté, là où il y a de la place, le corps entre les deux ; le temps
 * qu'une ligne s'ouvre. Sans se retourner d'un bloc : jamais à plus d'un quart de tour de sa course. Faux si l'autre arrive de son dos.
 */
function esquiver(m, j, it, o) {
  const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, d = hypot(rx, rz) || 1, ux = rx / d, uz = rz / d, s = hypot(j.v.x, j.v.z);
  const hx = s > 0.8 ? j.v.x / s : sin(j.cap), hz = s > 0.8 ? j.v.z / s : cos(j.cap);
  if (ux * hx + uz * hz < 0.25) return false;
  if (m.t > (j.esquiveT ?? -9)) {
    let mieux = -Infinity;
    for (const c of [-1, 1]) {
      const px = uz * c, pz = -ux * c, x = j.p.x + 3 * px, z = j.p.z + 3 * pz;
      let v = 1.2 * (px * hx + pz * hz) - 1.5 * Math.max(0, Math.abs(x) - BX + 2.4) - 1.5 * Math.max(0, Math.abs(z) - LB + 1.2) + 0.25 * pz * sens(j.e), libre = 4;
      for (const a of m.joueurs) if (!a.absent && a.e !== j.e && a !== o) libre = Math.min(libre, hypot(a.p.x - x, a.p.z - z));
      v += 0.35 * libre;
      if (v > mieux) { mieux = v; j.esquive = c; }
    }
    j.esquiveT = m.t + PRESSE.cote;
  }
  const c = j.esquive, dx = uz * c - 0.35 * ux, dz = -ux * c - 0.35 * uz, L = hypot(dx, dz);
  it.dx = dx / L; it.dz = dz / L; it.allure = 1; it.sprint = 0;
  return true;
}
/** Un ballon au sol lui arrive, quelqu'un avec : il le remet de première. */
function dePremiere(m, j, it) {
  const b = m.balle, R = rencontrer(m, j);
  if (!R || R.t > PRESSE.de || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 5.9 || j.uneT === b.dernierT) return;
  const T = venir(m, j, R.x, R.z, R.t).t;
  if (T > PRESSE.une) return;
  j.uneT = b.dernierT; // (une idée par passe)
  const { o, d } = adversaireProche(m, j);
  decider(m, j, it, o, d, null, T, { x: R.x, z: R.z });
}
/** Il est en train de la contrôler : ce qu'il en fera part dès que son pied l'a prise (monde.js agir). */
function enchainer(m, j, it) {
  if (j.g?.type !== 'controle' || j.file || m.t < (j.revoitT ?? -9)) return;
  j.revoitT = m.t + PRESSE.revoit;
  const T = venir(m, j, j.p.x, j.p.z).t;
  if (T > PRESSE.deux) return;
  const { o, d } = adversaireProche(m, j);
  decider(m, j, it, o, d, null, T);
  // (30/12 : un dribble aussi ; il était décidé puis oublié, et le joueur attendait deux secondes avant d'en tenter un autre)
  if (it.action) { j.file = { a: it.action, t: m.t, ia: true, muet: true }; j.decision = 0.3; }
  it.action = null;
}

/**
 * (23/12) La balle arrêtée (sim/arrets.js) : le tireur la joue de là, sans la conduire. En touche et au coup franc, il choisit comme un autre
 * porteur (decider), et à défaut le mieux placé. Au corner, le premier poteau, le second ou l'entrée de la surface, selon qui est libre ; à
 * l'entrée, au sol si le couloir est ouvert. L'action est dans j.int.action ; faux s'il n'a personne à servir.
 */
export function jouerArret(m, j, A) {
  const it = j.int, rng = m.rng.collectif, { o: proche, d: dp } = adversaireProche(m, j);
  it.action = null;
  if (!A.places) {
    if (m.mur && tirerCoupFranc(m, it)) return true;
    decider(m, j, it, proche, dp, null);
    if (it.action) return true;
    const o = choisirPartenaire(m, j, A.ux, A.uz);
    if (o) it.action = passeVers(m, j, o, 'passe');
    return !!o;
  }
  const o = m.joueurs[A.qui];
  if (!o || o.absent) return false;
  const Q = A.places[o.i], sol = Q.n === 2 && couloirLibre(m, A.e, A.x, A.z, Q.x, Q.z, 0.9), u = rng.u();
  it.action = passeVers(m, j, o, sol ? 'passe' : 'centre');
  if (!sol) { it.action.p = 0.9; it.action.tendu = Q.n !== 1 && u < 0.55; it.action.haut = Q.n === 1 && u < 0.35; }
  compter(m, sol ? 'cornerRetrait' : 'corner');
  return true;
}
/**
 * (24/12) Un coup franc, un mur devant lui (sim/mur.js) : plus il est près, plus il tire. Par-dessus, dans la lucarne que le mur cache, de loin
 * surtout ; de l'autre côté, où attend le gardien, de près surtout ; ou au ras du sol, dessous, s'il saute. Faux : il la joue.
 */
function tirerCoupFranc(m, it) {
  const W = m.mur, rng = m.rng.ia, u = rng.u(), v = rng.u(), c = W.cote, T = MUR.tir, k = clamp((W.D - T.entre[0]) / (T.entre[1] - T.entre[0]), 0, 1);
  const dessus = T.dessus[0] + (T.dessus[1] - T.dessus[0]) * k, autour = T.autour[0] + (T.autour[1] - T.autour[0]) * k;
  if (rng.u() > clamp(T.ose[0] - T.ose[1] * W.D, 0.3, 0.9)) return false;
  let a;
  if (u < dessus) a = { type: 'finesse', p: 0.55, x: c * (BUT_DL - 0.28 - 0.45 * v), y: 1.15 + 0.42 * rng.u() };
  else if (u < dessus + autour) a = { type: 'frappe', p: 0.5 + 0.3 * v, x: -c * (BUT_DL - 0.24 - 0.3 * rng.u()), y: 0.3 + 1.1 * rng.u() };
  else a = { type: 'frappe', ras: true, p: 0.6 + 0.3 * v, x: c * (0.35 + 0.8 * rng.u()), y: 0.15 };
  it.action = a;
  compter(m, a.ras ? 'coupFrancDessous' : a.x * c > 0 ? 'coupFrancDessus' : 'coupFrancAutour');
  return true;
}
/** Une passe de l'IA vers o : la force qu'il faut pour qu'elle lui arrive à 9 m/s (bola-app#32, lot A : la vitesse donnée telle quelle, v0). */
function passeVers(m, j, o, type) {
  const d = hypot(o.p.x - j.p.x, o.p.z - j.p.z), v0 = Math.sqrt(JEU.passeArrivee * JEU.passeArrivee + 2 * JEU.passeRoule * d);
  return { type, p: clamp((v0 - 6) / 12, 0.05, 1), v0, cible: o.i, dx: o.p.x - j.p.x, dz: o.p.z - j.p.z };
}

/** (lot B) L'espace devant le porteur j vers le but : le premier adversaire de champ dans un cône de 40° (8 m au plus). */
function espaceDevant(m, j, ux, uz) {
  let d0 = 8;
  for (const o of m.joueurs) {
    if (o.absent || o.e === j.e || o.mode === 'sol') continue;
    const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, d = hypot(rx, rz);
    if (d < 1e-6 || d > d0) continue;
    if ((rx * ux + rz * uz) / d > 0.77) d0 = d;
  }
  return d0;
}

/**
 * (23/12) Ce que vaut un dribble face au reste, pour l'ordinateur, hors du coup d'envoi (où il n'en fait plus). (30/12, Bola : « beaucoup plus de gestes techniques » ;
 * 0,74 avant, et SORTIR 0,66 : quatre gestes par match, six maintenant, pour autant de buts et de sorties.)
 */
const DRIBBLE = 0.86;
/** (29/12) Ce que vaut, pour un porteur serré par un adversaire qui n'est pas en face, de s'en sortir par un geste. */
const SORTIR = 0.74;
/** (30/12) Ce que vaut de se retourner autour de celui qui est collé dans son dos (même échelle). */
const TOURNER = 0.7;
/**
 * (30/12) Entre deux gestes d'un même joueur (s, fois son caractère), comptés du DÉPART du geste (j.partiT : dribbles.js, pont.js) : la moitié de ceux qu'il
 * décide ne partent pas (sa balle ou son pied n'y sont pas), et ils l'empêchaient d'en tenter un autre. Pas de geste non plus quand sa passe ou sa frappe est demandée,
 * ni juste après son coup d'envoi (ENVOI, s : pressé, il la fait tourner ; m.envoiT : engager).
 */
const REPIT = 1.7, ENVOI = 4;
const dispos = (m, j, A) => !j.demande && m.t - (j.partiT ?? -9) > REPIT * A.attendre && m.t - (m.envoiT ?? -9) > ENVOI;
/** (30/12) Le monde qu'il y a là où il sortirait, de ce côté (c : +1, sa gauche), « sauf » celui qu'il laisse derrière lui : 0, personne ; 1, quelqu'un y est. */
function encombre(m, j, c, sn, cs, sauf) {
  const x = j.p.x + 2.1 * c * cs + sn, z = j.p.z - 2.1 * c * sn + cs;
  let q = 0;
  for (const o of m.joueurs) {
    if (o === j || o === sauf || o.absent || o.mode === 'sol') continue;
    const d = hypot(o.p.x + 0.4 * o.v.x - x, o.p.z + 0.4 * o.v.z - z);
    if (d < 2.6) q += 1 - d / 2.6;
  }
  return q;
}
/**
 * (bola-app#32, lot B) Le choix du porteur de l'IA, sur des critères :
 *   · frappe : la chance de but (sim/tactique.js chanceBut : angle, distance, corps sur la ligne), moins sous pression ;
 *     tirée si elle passe le seuil du style (direct plus tôt que court ; perdant en fin de match, plus tôt encore) ;
 *     le geste suit la situation : piqué sur un gardien sorti, enroulée d'un angle, frappe à ras de terre de près ;
 *   · passe à chaque coéquipier : progression, chance de but du receveur, démarquage, couloir libre, longueur ; le type
 *     suit la situation : profondeur dans la course d'un receveur lancé avec de l'espace devant lui, par-dessus
 *     (profondeur lobée, passe lobée) si le couloir est fermé, puissante de loin en jeu direct, centre (tendu, ou lobé si
 *     des corps sont sur la ligne) d'un côté vers un receveur dans l'axe près du but ; pas de ping-pong ;
 *   · conduite : l'espace devant lui ; dribble (sim/dribbles.js) : un seul défenseur de face, à moins d'une seconde.
 * La variété vient d'un bruit borné (0 à 0,12) tiré dans le flux « ia », ajouté à chaque note : jamais d'un tirage nu.
 */
function decider(m, j, it, proche, dp, coin, vient = 9, une = null) {
  const rng = m.rng.ia, col = m.rng.collectif, e = j.e, zb = butDe(1 - e), s = sens(e);
  const T = styleDe(m, e);
  // (25/12, une : le ballon lui arrive là, il ne peut que le remettre)
  const X = une ?? j.p, Bq = une ?? m.balle.p, vb = hypot(m.balle.v.x, m.balle.v.z) || 1;
  const aJ = av(e, X.z);
  const colle = clamp((2.6 - dp) / 1.6, 0, 1), presse = Math.max(colle, clamp((PRESSE.presse[0] - vient) / (PRESSE.presse[0] - PRESSE.presse[1]), 0, 1));
  const perdTard = m.score[e] < m.score[1 - e] && m.reste < m.duree * 0.2;
  // (correctifs #26) pas de frappe de derrière la ligne ni d'un angle fermé : il remet en retrait
  const ferme = (j.p.z - zb) * Math.sign(zb) > -0.3 || Math.abs(j.p.x) > BUT_DL + 2.2 * Math.abs(zb - j.p.z);
  const xg = ferme || m.arret?.genre === 'touche' ? 0 : chanceBut(m, e, j.p.x, j.p.z) * (1 - 0.35 * presse);
  // (la patience : plus la possession dure, plus la frappe se tente ; à 4 s, le seuil baisse d'un tiers, à 7 s de moitié)
  const P = m.possession, dure = P && P.e === e ? m.t - P.t : 0;
  // (22/12 : A, ce que ce joueur-là aime faire : caractere.js)
  const A = j.k.aime;
  const seuil = T.seuilFrappe * (perdTard ? 0.65 : 1) * (dure > 7 ? 0.5 : dure > 4 ? 0.67 : 1) * A.tirer;
  const bruit = () => rng.u() * 0.12;
  const coupFranc = !!m.arret; // (23/12 : la balle est posée, touche ou coup franc ; il la joue de là)
  let best = { k: 'conduite', v: -Infinity };
  // la frappe
  // (au-dessus du seuil, elle passe avant presque tout ; en dessous, de 0,03 à lui, elle se compare aux autres choix)
  if (une) { /* (pas de frappe : elle est encore en route) */ }
  else if (xg >= seuil) best = { k: 'frappe', v: 0.7 + xg * 2 + bruit() };
  else if (xg >= 0.03) best = { k: 'frappe', v: 0.15 + (xg * 4.5) / A.tirer + bruit() };
  // les passes
  const der = m.passes[m.passes.length - 1];
  for (const o of m.joueurs) {
    if (o.absent || o.e !== e || o === j || o.gardien || o.mode === 'sol') continue;
    const ox = o.p.x - X.x, oz = o.p.z - X.z, d = hypot(ox, oz);
    // (de première, elle ne continue pas tout droit : il la remet d'où elle vient, ou de côté)
    if (une && (ox * m.balle.v.x + oz * m.balle.v.z) / (vb * (d || 1)) > PRESSE.dos) continue;
    // (15/12) la passe prévue par la combinaison en cours (sim/phases.js), au bon moment
    const bonus = passeCombi(m, j, o);
    if (d < (bonus > 0.5 ? 2.5 : 4)) continue;
    let libreO = 9;
    for (const a of m.joueurs) if (!a.absent && a.e !== e && !a.gardien) libreO = Math.min(libreO, hypot(a.p.x - o.p.x, a.p.z - o.p.z));
    // (25/12) pressé, il regarde aussi si un adversaire a le temps de la couper en route (vision.js), le sien compris ; il la donnait dans leurs pieds
    const L = presse > 0 ? avanceSur(m, e, Bq.x, Bq.z, o.p.x + 0.3 * o.v.x, o.p.z + 0.3 * o.v.z, clamp(8.6 + 0.34 * d, 9, 14), 0.4) - PRESSE.arme : 1;
    const ouvert = couloirLibre(m, e, Bq.x, Bq.z, o.p.x, o.p.z, 1.0) && L > -0.05;
    if (une && (!ouvert || libreO < 1.8)) continue;
    const dA = av(e, o.p.z) - aJ;
    const xgO = chanceBut(m, e, o.p.x, o.p.z);
    let v = clamp(dA, -8, 10) * 0.05 * T.progression + xgO * 2.5 * o.k.finit + 0.11 * Math.min(libreO, 4) + presse * 0.25 + T.garder + (ouvert || bonus < 0.5 ? bonus : bonus * 0.3) + A.passer + (L < PRESSE.sure ? presse * 1.2 * (L - PRESSE.sure) : 0);
    if (d > 13) v -= (d - 13) * 0.06 * T.longue;
    if (libreO < 1.3) v -= 0.5;
    // (le coup franc : les adversaires tenus à 3 m, la passe sûre d'abord, au pied d'un coéquipier libre)
    if (coupFranc) v += ouvert && libreO > 2.2 ? 0.5 : -0.6;
    // (pas de ping-pong : on ne la rend pas tout de suite à celui qui vient de la donner, sauf le une-deux)
    if (der && der.de === o.i && der.a === j.i && m.t - der.t < 2.5 && !o.uneDeux) v -= 0.2;
    const avance = o.v.z * s;
    let k = null;
    if (ouvert) {
      if (avance > 2.5 && dA > 1 && espaceDevant(m, o, 0, s) > 3) k = { k: 'profondeur', v: v + 0.25 * T.profondeur + A.lancer };
      else k = { k: 'passe', v, puissante: d > 11 && T.id === 'direct' };
    } else if (!coupFranc && d > 8 && libreO > 3.5 && (dA > 2 ? o.prof && m.t < o.prof.t : d > 10)) k = { k: dA > 2 ? 'profondeurLobee' : 'lob', v: v - 0.5 };
    // le centre : d'un côté, près du but, vers un receveur dans l'axe
    if (Math.abs(j.p.x) > 3.8 && Math.abs(zb - j.p.z) < 10 && Math.abs(o.p.x) < 3.4 && Math.abs(zb - o.p.z) < 8.5 && d > 4 && libreO > 1.5) {
      const c = { k: 'centre', v: v + xgO - (ouvert ? 0 : 0.2), haut: !ouvert, tendu: ouvert && d < 9 };
      if (!k || c.v > k.v) k = c;
    }
    if (!k) continue;
    k.v += bruit(); k.o = o; k.d = d;
    if (k.v > best.v) best = k;
  }
  if (une && !best.o) return;
  // la conduite et le dribble
  const ux = -j.p.x * 0.15, L0 = hypot(ux, s) || 1;
  const esp = espaceDevant(m, j, ux / L0, s / L0);
  const vConduite = 0.08 * Math.min(esp, 6) + (aJ < 4 ? 0.05 : esp > 3 ? 0.12 : 0) - presse * 0.5 - (coin ? 1 : 0) - (Math.abs(j.p.x) > BX - 1.6 ? 0.3 : 0) + bruit() + A.conduire;
  if (vConduite > best.v && !coupFranc && !une) best = { k: 'conduite', v: vConduite };
  // (22/12, Bola : « t'inspirer vraiment de FIFA Volta dans la dynamique ») le un contre un se tente : le défenseur vient de face,
  // seul, et il reste entre un quart de seconde et une seconde avant le contact (à moins de 2 m, tout de suite)
  if (proche && !une && !proche.gardien && dp > 1.2 && dp < 4 && hypot(j.v.x, j.v.z) > 1 && dispos(m, j, A) && aJ > -9) {
    const rx = proche.p.x - j.p.x, rz = proche.p.z - j.p.z;
    const deFace = (rx * sin(j.cap) + rz * cos(j.cap)) / dp > 0.6;
    const vient = ((j.v.x - proche.v.x) * rx + (j.v.z - proche.v.z) * rz) / dp, tc = (dp - 0.8) / Math.max(0.5, vient);
    let seul = true;
    for (const o of m.joueurs) if (o !== proche && !o.absent && o.e !== e && !o.gardien && hypot(o.p.x - proche.p.x, o.p.z - proche.p.z) < 2.4) seul = false;
    if (deFace && seul && (dp < 2 || (tc > 0.25 && tc < 1))) { const vD = DRIBBLE + 0.12 * Math.min(esp, 3) / 3 + PRESSE.passer * (presse - colle) + bruit() + A.dribbler; if (vD > best.v) best = { k: 'dribble', v: vD, o: proche }; }
  }
  // (29/12, Bola : « dans une petite surface, pour s'en tirer, etc., on peut avoir beaucoup plus de gestes techniques ») serré de près par
  // un adversaire qui n'est pas en face (à ses trousses ou sur son côté) et pas de passe qui vaille mieux : il s'en sort par un geste,
  // en coupant du côté où l'autre n'est pas (sim/dribbles.js : le poursuivant lancé passe tout droit)
  if (proche && !une && !coupFranc && !proche.gardien && dp < 2.2 && best.k !== 'dribble' && hypot(j.v.x, j.v.z) > 1 && dispos(m, j, A) && aJ > -9) {
    const rx = proche.p.x - j.p.x, rz = proche.p.z - j.p.z, sn = sin(j.cap), cs = cos(j.cap);
    if ((rx * sn + rz * cs) / dp <= 0.34 && proche.v.x * sn + proche.v.z * cs > 2) {
      // (30/12 : droit dans son dos, il sort du côté où il y a le moins de monde, des siens comme des autres ; à égalité, vers l'intérieur)
      const lat = rx * cs - rz * sn, g = encombre(m, j, 1, sn, cs, proche), d = encombre(m, j, -1, sn, cs, proche); // (lat > 0 : l'autre est à sa gauche)
      const c = Math.abs(lat) > 0.3 ? (lat > 0 ? -1 : 1) : Math.abs(g - d) > 0.15 ? (g < d ? 1 : -1) : cs * j.p.x < 0 ? 1 : -1;
      const vS = SORTIR + PRESSE.passer * (presse - colle) + bruit() + A.dribbler - 0.25 * (c > 0 ? g : d);
      if (vS > best.v) best = { k: 'dribble', v: vS, o: proche, sortir: true, c };
    }
  }
  // (30/12) dos au but, un adversaire collé derrière lui, seul, et pas de passe qui vaille mieux : il roule autour de lui
  if (proche && !une && !coupFranc && !proche.gardien && dp < 1.7 && best.k !== 'dribble' && hypot(j.v.x, j.v.z) < 2.4 && s * cos(j.cap) < -0.3 && dispos(m, j, A)) {
    // (la balle calmée devant lui : pendant qu'il la contrôle, la semelle ne la trouverait pas)
    const rx = proche.p.x - j.p.x, rz = proche.p.z - j.p.z, B = m.balle, sn = sin(j.cap), cs = cos(j.cap), devant = (B.p.x - j.p.x) * sn + (B.p.z - j.p.z) * cs;
    let seul = (rx * sn + rz * cs) / dp < -0.5 && s * rz > 0.5 * dp && devant > 0.12 && devant < 0.65 && hypot(B.v.x - j.v.x, B.v.z - j.v.z) < 1.8;
    for (const o of m.joueurs) if (o !== proche && !o.absent && o.e !== e && !o.gardien && hypot(o.p.x - proche.p.x, o.p.z + 0.6 * s - proche.p.z) < 2.2) seul = false;
    if (seul) { const vT = TOURNER + PRESSE.passer * (presse - colle) + bruit() + A.dribbler; if (vT > best.v) best = { k: 'dribble', v: vT, o: proche, tourner: true }; }
  }
  if (best.k === 'conduite') return;
  if (best.k === 'frappe') { frapperIA(m, j, it, xg); return; }
  if (best.k === 'dribble') {
    // (un des dribbles dessinés, tiré comme pour le bouton : sim/dribbles.js ; il sort de l'autre côté du défenseur, vers le but)
    const o = best.o, rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, L = hypot(rx, rz) || 1;
    let dx = -rz / L, dz = rx / L;
    if (best.sortir) {
      // (le côté où le poursuivant n'est pas, un peu vers l'avant : un crochet, un arrêt, une semelle)
      const sn = sin(j.cap), cs = cos(j.cap), c = best.c;
      // (ce côté le sortirait du terrain : sans direction, le geste choisit lui-même, loin de la ligne et du poursuivant)
      const dehors = Math.abs(j.p.x + 1.8 * c * cs) > BX - 1.6 || Math.abs(j.p.z - 1.8 * c * sn) > LB - 0.8;
      it.action = dehors ? { type: 'dribble', dx: 0, dz: 0 } : { type: 'dribble', dx: 0.9 * c * cs + 0.45 * sn, dz: -0.9 * c * sn + 0.45 * cs };
      m.stats.sortiesIA = (m.stats.sortiesIA ?? 0) + 1;
    } else if (best.tourner) {
      it.action = { type: 'dribble', dx: 0, dz: s }; m.stats.retournesIA = (m.stats.retournesIA ?? 0) + 1;
    } else {
      if (Math.abs(j.p.x) > 1 ? dx * -j.p.x < 0 : col.u() < 0.5) { dx = -dx; dz = -dz; }
      it.action = { type: 'dribble', dx: dx + (0.9 * rx) / L, dz: dz + (0.9 * rz) / L };
    }
    m.stats.dribblesIA = (m.stats.dribblesIA ?? 0) + 1; compter(m, it.action.type);
    return;
  }
  const o = best.o, d = best.d;
  // la force qu'il faut pour que la passe arrive à 9 m/s (bola-app#32, lot A : la vitesse donnée telle quelle, v0) ;
  // la passe puissante, 25 % de plus
  const v0 = Math.sqrt(JEU.passeArrivee * JEU.passeArrivee + 2 * JEU.passeRoule * d) * (best.puissante ? 1.25 : 1);
  const base = { p: clamp((v0 - 6) / 12, 0.05, 1), v0, cible: o.i, dx: o.p.x - j.p.x, dz: o.p.z - j.p.z, vite: vient < PRESSE.vite };
  if (best.k === 'profondeur') it.action = { type: 'profondeur', ...base };
  else if (best.k === 'profondeurLobee') it.action = { type: 'profondeur', lobe: true, ...base };
  else if (best.k === 'lob') it.action = { type: 'lob', haut: d > 12, ...base };
  else if (best.k === 'centre') it.action = { type: 'centre', haut: !!best.haut, tendu: !!best.tendu, ...base, p: 0.9 };
  else it.action = { type: 'passe', puissante: !!best.puissante, ...base };
  compter(m, it.action.type + (it.action.lobe ? 'Lobee' : it.action.puissante ? 'Puissante' : it.action.haut ? 'Haut' : it.action.tendu ? 'Tendu' : ''));
  // (bola-app#26, lot 2) le une-deux : après une passe courte, le passeur repart dans l'espace, devant, du côté opposé
  // au défenseur le plus proche, pour la redemander (lot B : voulu quand un défenseur le presse de face)
  // (22/12 : celui de derrière en 2-2 non plus ; depuis qu'une passe ne l'arrête plus, il finissait huit mètres devant sa ligne)
  if (it.action.type === 'passe' && !tientLigne(m, j) && d < 10 && aJ > -6 && col.u() < (dp < 2.6 ? 0.7 : 0.35)) {
    const lat = proche ? Math.sign(j.p.x - proche.p.x || 1) : 1;
    j.uneDeux = { t: m.t, cible: o.i, x: clamp(j.p.x + lat * 1.6, -BX + 1.2, BX - 1.2), z: clamp(j.p.z + s * 5.5, -LB + 2, LB - 2) };
  }
}

/**
 * (lot B) La frappe de l'IA : vers le côté que le gardien couvre le moins (trois fois sur quatre) ; le geste suit la
 * situation : piqué (L1 + ○) sur un gardien sorti de plus de 2,4 m, de 5 à 12 m ; enroulée (R1 + ○) d'un angle (à plus
 * de 2,2 m de l'axe, de 5,5 à 12 m), quand c'est le second poteau qu'elle vise ; à ras de terre (R2 + ○) de près (moins de 8 m) une fois
 * sur deux ; sinon la frappe du cou-de-pied, à mi-hauteur.
 */
function frapperIA(m, j, it, xg) {
  const rng = m.rng.ia, zb = butDe(1 - j.e);
  const g = m.joueurs.find((o) => o.gardien && !o.absent && o.e !== j.e);
  const dBut = hypot(j.p.x, zb - j.p.z);
  // (24/12 : vu de la balle, gestes.js ; il comparait la place du gardien à l'axe du but, et tirait du côté qu'il venait de fermer)
  const cote = g ? (coinOuvert(m, j, BUT_DL - 0.45) < 0 ? -1 : 1) : rng.u() < 0.5 ? -1 : 1;
  const x = (rng.u() < 0.75 ? cote : -cote) * (0.6 + rng.u() * (BUT_DL - 0.95));
  const sorti = g && Math.abs(g.p.z - zb) > 2.4;
  let a;
  if (sorti && dBut > 5 && dBut < 12) a = { type: 'lobFrappe', p: 0.45, x: x * 0.6 };
  // (30/12, lot 52) un adversaire sur lui, le but tout près : le pointu, une fois sur deux, comme au futsal (sim/tir-choix.js)
  else if (dBut < POINTU.loin && serre(m, j) < POINTU.pres && rng.u() < 0.5) a = { type: 'frappe', pointu: true, p: 0.8, x, y: 0.15 + rng.u() * 0.3 };
  else if (Math.abs(j.p.x) > 2.2 && dBut > 5.5 && dBut < 12 && x * j.p.x < 0) a = { type: 'finesse', p: 0.5 + rng.u() * 0.3, x: -Math.sign(j.p.x) * (0.7 + rng.u() * 0.6), y: 0.5 + rng.u() * 0.8 };
  else if (dBut < 8 && rng.u() < 0.5) a = { type: 'frappe', ras: true, p: 0.8, x, y: 0.15 };
  else a = { type: 'frappe', p: 0.45 + rng.u() * 0.4, x, y: 0.3 + rng.u() * 1.1 };
  // (l'élan) deux crans de jauge : l'IA arme sa frappe à fond, elle part surpuissante
  if (ELAN.actif && a.type === 'frappe' && !a.ras && m.elan[j.e] >= ELAN.frappe.cout) a.p = 0.9;
  it.action = a;
  compter(m, a.type + (a.ras ? 'Ras' : a.pointu ? 'Pointu' : ''));
  void xg;
}

/**
 * (23/12) Pendant le vol du centre d'un corner (m.coin), un joueur sans la balle garde sa place : les attaquants vont au bout de leur appel, les
 * défenseurs ne lâchent pas le leur. Celui à qui elle va, et le défenseur qui y sera le premier, jouent la balle. Vrai s'il est placé.
 */
function auCoin(m, j, it, p) {
  const K = m.coin, b = m.balle;
  if (m.t > K.fin || p || b.garde != null || (b.p.y < 0.4 && b.v.y <= 0)) { m.coin = null; return false; }
  // (24/12 : celui qui prend l'homme qui l'attend, sim/centres.js ; plus de receveur, celui qui y sera le premier)
  const H = balleHaute(m), v = H && H.R.e === K.e ? H.R : null;
  if (b.recepteur === j.i) return false;
  // (25/12) celui qui tient l'homme qui l'attend a les yeux sur lui, et le suit jusqu'aux derniers dixièmes ; les autres n'y vont que si elle tombe près
  // d'eux. Le premier dessus y courait dès le départ de la balle, en lisant sa chute : tenu de près ou de loin, l'attaquant arrivait toujours second
  if (j.e !== K.e) {
    const S = TIENT_LE_SIEN;
    if (v && K.places[j.i]?.sur === v.i) { if (H.T < S.suit && defendreHaute(m, j, it)) return true; }
    else if (rolesDefense(m, j.e, v, v ? false : null).chasseur === j.i && (!v || hypot(H.x - j.p.x, H.z - j.p.z) < S.pres)) return false;
  }
  if (!placerCorner(m, K, j)) return false;
  // (25/12) tant qu'elle n'a pas passé celui à qui elle est donnée, un partenaire la laisse filer : le premier poteau montait la prendre au second
  const R = j.e === K.e && b.recepteur != null && b.dernier === K.tireur ? K.places[b.recepteur] : null;
  if (!R || hypot(b.p.x - K.x, b.p.z - K.z) > hypot(R.x - K.x, R.z - K.z) + 0.4) reprise(m, j, it, j.e === K.e);
  return true;
}

/** (lot B) Les choix du porteur de l'IA, comptés pour le banc (m.choixIA, hors de m.stats : rien n'y est sommé). */
function compter(m, cle) { m.choixIA ??= {}; m.choixIA[cle] = (m.choixIA[cle] ?? 0) + 1; }

/** (23/12) Une balle que personne n'a, perdue par l'équipe e : pour la défense d'en face, un porteur sans jambes, là où elle est. */
function balleLibre(m, e) {
  const L = (m._libre ??= { i: -1, e: 0, p: null, v: null, cap: 0, usure: 0, controleQ: 1, controleT: -9, gardien: false });
  L.e = e; L.p = m.balle.p; L.v = m.balle.v; L.cap = e ? 0 : Math.PI;
  return L;
}

/** Le temps qu'une défense met à lire une passe adverse (s). */
const LIT = 0.25;
/** (23/12) Celui de l'équipe e qui va au porteur p d'en face (ou null). */
export const presseurDe = (m, e, p) => rolesDefense(m, e, p, false).chasseur;

/**
 * Les rôles de la défense de l'équipe e, calculés une fois par pas : le chasseur (le premier à la balle), le couvreur
 * (entre la balle et le but, à une marge qui grandit avec la vitesse du porteur), celui qui coupe la ligne de passe la
 * plus dangereuse, et, sur un déclencheur (mauvais contrôle, porteur dos au but, porteur contre un panneau), le second
 * presseur qui ferme le côté du milieu.
 * (bola-app#32, lot B) Le plan de l'équipe (sim/tactique.js) règle la sortie du chasseur : hors de sa zone de sortie, et
 * sans déclencheur, contre-pressing ni porteur sur lui, il attend en haut du bloc (R.attente), et le couvreur se règle
 * sur ce point ; le second presseur sort sur tout déclencheur en pressing haut (et sur une passe en retrait), seulement
 * près du but en bloc bas ; la ligne de passe est coupée à mi-chemin en pressing, plus près du receveur en bloc bas.
 */
const VA = 0.35, GARDE_ROLE = 0.5, TIENT_DEUX = 0.9; // (s) sa course d'ici là ; ce que tiennent au moins un déclencheur, puis le pressing à deux
function rolesDefense(m, e, p, notre) {
  m._roles ??= [{ pas: -1 }, { pas: -1 }];
  const R = m._roles[e];
  if (R.pas === m.pas) return R;
  R.pas = m.pas;
  const b = m.balle, plan = planDe(m, e);
  // (23/12) une passe adverse vient de partir : le temps de la lire, chacun garde son rôle
  if (p && notre === false && b.possesseur == null && b.recepteur === p.i && m.t - b.dernierT < (balleHaute(m) ? CENTRE.lit : LIT) && R.chasseur != null && m.joueurs[R.chasseur].e === e) return R;
  // qui va chercher la balle : celui de l'équipe qui y arrive le premier (sauf le joueur humain, qui choisit)
  // (23/12 : stick lâché en défense, le joueur tenu joue son rôle comme les autres ; m.mainLibre, monde.js)
  // (et quand il tient son gardien, les quatre défendent seuls)
  const auto = !!m.mainLibre?.[e], humain = auto || (m.controle[e] != null && m.joueurs[m.controle[e]].gardien) ? null : m.controle[e];
  const ia = m.joueurs.filter((o) => o.e === e && !o.gardien && !o.absent && o.i !== humain);
  // (23/12) une passe adverse en route : le plus près de celui qui va la recevoir, ou celui qui peut la couper ; une balle libre : elle
  const vol = !!p && notre === false && b.possesseur == null && b.recepteur === p.i && !pourSoi(m);
  // (24/12 : en l'air, le plus près de l'endroit où l'autre la reprendra ; sim/centres.js)
  const haute = vol ? balleHaute(m) : null, vx = haute ? haute.x : p?.p.x, vz = haute ? haute.z : p?.p.z;
  const T = (m._tb ??= m.joueurs.map(() => 0)), tb = (o) => T[o.i];
  // (25/12 : une balle libre, celui qui la rejoint le premier sur son chemin, et pas le plus près d'elle maintenant)
  const seule = !vol && b.possesseur == null && b.garde == null && b.recepteur == null;
  for (const o of m.joueurs) if (o.e === e && !o.gardien) T[o.i] = vol ? tempsArrivee(o, vx, vz) - (couper(m, o) ? 9 : 0) : seule ? rejoindreBalle(m, o, eGa) + 0.01 * hypot(eGa.x - o.p.x, eGa.z - o.p.z) : tempsArrivee(o, b.p.x + b.v.x * 0.3, b.p.z + b.v.z * 0.3);
  for (const o of ia) T[o.i] += horsDuCoup(o); // (23/12 : le porteur vient de l'éliminer, c'est à un autre de monter)
  ia.sort((a, c) => tb(a) - tb(c));
  const prochain = b.recepteur != null && m.joueurs[b.recepteur].e === e ? b.recepteur : null;
  const hj = humain != null ? m.joueurs[humain] : null;
  // (15/12, « c'est pas tout le monde qui va ») l'humain qui arrive à la balle aussi vite que le premier de l'IA la
  // prend : son coéquipier ne fonce pas sur lui, il couvre (le renfort, RB / R1, le relance)
  const humainPresse = hj && hj.mode !== 'sol' && (hypot(hj.p.x - b.p.x, hj.p.z - b.p.z) < 4 || (ia[0] && tb(hj) < tb(ia[0]) + 0.35));
  // (l'humain demande un renfort, RB / R1 : le plus proche de l'IA presse avec lui)
  const seul = humainPresse && !m.renfort?.[e];
  // (lot B : celui qui presse déjà garde le rôle, sauf si un autre arrive 0,4 s avant lui : pas de relais à chaque pas)
  let premier = ia[0] ?? null;
  const ancien = R.chasseur != null ? ia.find((o) => o.i === R.chasseur) : null;
  if (ancien && premier && ancien !== premier && tb(ancien) < tb(premier) + 0.4) premier = ancien;
  // (celui qu'on tient va au porteur, s'il y arrive presque aussi vite que le premier : c'est lui qu'on regarde)
  const tenu = auto ? ia.find((o) => o.i === m.controle[e]) : null;
  if (tenu && premier && tb(tenu) < tb(premier) + 0.6) premier = tenu;
  R.chasseur = prochain ?? (seul ? null : premier?.i ?? null);
  let reste = ia.filter((o) => o.i !== R.chasseur);
  const avant0 = { couvreur: R.couvreur, ligne: R.ligne, double: R.double };
  R.couvreur = null; R.ligne = null; R.double = null; R.attente = null;
  // (le plus près du point ; celui qui tenait déjà ce rôle garde 1,5 m d'avance : les rôles ne sautent pas d'un joueur à
  // l'autre à chaque pas ; 25/12 : compté de là où sa course le mène, comme les postes d'attaque)
  const avant = avant0;
  const plusPres = (pt, role) => { let best = null, bd = Infinity; for (const o of reste) { const d = hypot(o.p.x + o.v.x * VA - pt.x, o.p.z + o.v.z * VA - pt.z) - (o.i === avant[role] ? 2 : 0) + (role === 'double' && o.i === avant.ligne ? 1.5 : 0); if (d < bd) { bd = d; best = o; } } return best; };
  const zb = butDe(e);
  if (notre === false && p) {
    const aB = av(e, p.p.z);
    // le déclencheur du pressing à deux
    const dos = cos(p.cap) * sens(p.e) < -0.4;
    const panneau = Math.abs(p.p.x) > BX - 1.5 || Math.abs(p.p.z) > BZ - 2;
    const rate = (p.controleQ ?? 1) < 0.55 && m.t - (p.controleT ?? -9) < 1;
    // (lot B) une passe en retrait vient d'arriver au porteur (pressing haut : le signal de la sortie)
    const der = m.passes[m.passes.length - 1];
    const retrait = !!der && der.a === p.i && m.t - der.t < 1.5 && av(p.e, m.joueurs[der.de].p.z) > av(p.e, p.p.z) + 2;
    // (22/12) le porteur qui n'avance plus : on vient sur lui. Avant, hors de la zone de sortie, personne ne bougeait : un
    // joueur immobile gardait la balle quarante secondes, le premier défenseur à cinq mètres
    const fige = surPlace(m, p);
    // (23/12) et celui qui garde la balle trop longtemps : un presseur, puis deux, où qu'il soit (usure.js)
    const signal = dos || panneau || rate || fige > FIGE.deux || p.usure > USURE.deux || (plan.double === 'toujours' && retrait);
    // (25/12 : le second presseur parti ne s'arrête pas parce que le porteur vient de tourner une épaule)
    if (signal) { R.signal = m.t; R.surQui = p.i; } const declencheur = signal || (R.surQui === p.i && m.t - R.signal < GARDE_ROLE);
    // (lot B) la sortie du presseur : dans sa zone (le plan), sur un déclencheur, au contre-pressing, ou si le porteur
    // est déjà sur lui ; sinon il attend en haut du bloc
    const P = m.possession, contre = P && m.t - P.perte[e] < plan.contre;
    const c0 = R.chasseur != null ? m.joueurs[R.chasseur] : null;
    // (en bloc bas, au-dessus du haut du bloc, le porteur sur lui ne le fait pas sortir : il recule avec lui)
    const surLui = c0 && hypot(c0.p.x - p.p.x, c0.p.z - p.p.z) < 2.6 && (plan.id !== 'blocBas' || aB < plan.haut + 2);
    const tirable = chanceBut(m, p.e, p.p.x, p.p.z) > 0.07;
    // (un déclencheur ne fait sortir le presseur que près de sa zone : partout en pressing haut, 4 m au-delà de la ligne
    // de sortie en équilibre, au haut du bloc en bloc bas)
    const portee = plan.id === 'pressing' || p.usure > USURE.presse ? 99 : plan.id === 'equilibre' ? plan.sortie + 4 : plan.haut;
    const sort = p.i < 0 || aB < plan.sortie + (R.sort ? 0.8 : 0) || (declencheur && aB < portee) || fige > FIGE.sort || p.usure > USURE.presse || contre || surLui || tirable || prochain != null; R.sort = sort;
    let px = vol ? p.p.x : b.p.x, pz = vol ? p.p.z : b.p.z;
    if (!sort && c0) {
      const aH = Math.min(aB - 3.5, plan.haut), t = clamp((aB - aH) / (aB + LB || 1), 0.05, 0.9);
      R.attente = { x: p.p.x + (0 - p.p.x) * t, z: p.p.z + (zb - p.p.z) * t };
      px = R.attente.x; pz = R.attente.z;
    }
    const sp = hypot(p.v.x, p.v.z), m0 = plan.id === 'pressing' ? 2.8 : 6.0, marge = clamp(m0 + 0.3 * sp, m0, m0 + 1.6);
    const ux = -px, uz = zb - pz, L = hypot(ux, uz) || 1;
    R.cov = { x: px + (ux / L) * marge, z: pz + (uz / L) * marge };
    const c = plusPres(R.cov, 'couvreur');
    R.couvreur = c?.i ?? null;
    reste = reste.filter((o) => o !== c);
    // la ligne de passe la plus dangereuse : le receveur le plus près de notre but, démarqué (25/12 : la sienne, sans compter celui qui la
    // coupe déjà ; une fois fermée, il en changeait, elle se rouvrait, il y revenait)
    let q = null, dq = -Infinity;
    for (const o of m.joueurs) {
      if (o.absent || o.e === e || o.gardien || o === p) continue;
      // (hors du pressing haut, on ne suit pas un receveur au-dessus du haut du bloc : la zone le prendra s'il descend)
      if (plan.id !== 'pressing' && av(e, o.p.z) > plan.haut + 3) continue;
      const danger = 1 - hypot(o.p.x, o.p.z - zb) / 30 + (couloirLibre(m, o.e, p.p.x, p.p.z, o.p.x, o.p.z, 1.0, o.i === R.cible ? avant.ligne : null) ? 0.4 : 0) - hypot(o.p.x - p.p.x, o.p.z - p.p.z) / 40 + (o.i === R.cible ? 0.15 : 0);
      if (danger > dq) { dq = danger; q = o; }
    }
    // (25/12 : parti à deux, on y reste un instant ; le second repartait couper sa ligne deux dixièmes plus tard, et celui qui l'avait remplacé aussi)
    const lance = avant.double != null && R.surQui2 === p.i && m.t - R.doubleT < TIENT_DEUX;
    const double = lance || (declencheur && sort && (plan.double !== 'surface' || aB < -8));
    if (double && !seul && reste.length) {
      // le côté du milieu (perpendiculaire à la ligne porteur → but, vers x = 0)
      let nx = -(zb - p.p.z), nz = p.p.x - 0; const nl = hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      if (nx * -p.p.x < 0) { nx = -nx; nz = -nz; }
      R.ferme = { x: nx, z: nz };
      const d2 = plusPres({ x: p.p.x + nx, z: p.p.z + nz }, 'double');
      // (lot B : le piège à deux se referme avec celui qui est déjà là, à 6 m au plus ; personne ne traverse le terrain ;
      // 23/12 : sauf devant celui qui garde la balle trop longtemps)
      if (d2 && hypot(d2.p.x - p.p.x, d2.p.z - p.p.z) < 6 + USURE.loin * p.usure + (lance ? 2 : 0)) {
        if (avant.double == null || R.surQui2 !== p.i) { R.doubleT = m.t; R.surQui2 = p.i; }
        R.double = d2.i; reste = reste.filter((o) => o !== d2);
      }
    }
    if (q && reste.length) {
      // (hors du pressing haut, il se tient plus près du receveur que du porteur : à 6 m du porteur au moins, à
      // 0,8 m du receveur au plus près)
      const dq0 = hypot(q.p.x - p.p.x, q.p.z - p.p.z) || 1;
      const f = plan.id === 'pressing' ? plan.ligne : clamp(Math.max(plan.ligne, 6.0 / dq0), 0, Math.max(plan.ligne, 1 - 0.8 / dq0));
      R.lane = { x: p.p.x + (q.p.x - p.p.x) * f, z: p.p.z + (q.p.z - p.p.z) * f };
      R.ligne = plusPres(R.lane, 'ligne')?.i ?? null;
      R.cible = q.i;
    }
  } else R.couvreur = seul ? ia[0]?.i ?? null : ia[1]?.i ?? null;
  return R;
}

/**
 * L'attaque sans la balle (bola-app#26, lot 2) : le passeur d'un une-deux file vers son espace ; les autres font un appel
 * de balle vers l'espace libre le plus utile autour de leur poste (grille de 2 m, revue toutes les 0,25 s : loin des
 * adversaires, couloir de passe ouvert, vers le but, pas sur un coéquipier), au sprint quand le porteur relève la tête.
 * (bola-app#32, lot B) Autour du POSTE (sim/tactique.js), et non plus du rôle fixe : le fixo reste derrière la balle
 * (soutien, il ne cherche que de côté) ; aucun appel à moins de 4,5 m du porteur (la distance de soutien : la fin de la
 * ruée) ; le pivot ou l'ala côté faible part dans le dos du dernier défenseur quand le porteur peut la lui donner
 * (appelProfondeur), un seul à la fois ; en transition offensive, les appels se font au sprint.
 */
function attaque(m, j, it, cx, cz, vmax, p) {
  const U = j.uneDeux;
  if (U && m.t - U.t < 3 && b0(m).recepteur !== j.i) {
    // (arrivé à son espace, il ne s'arrête pas : il continue vers le but, la remise doit le trouver lancé)
    if (hypot(U.x - j.p.x, U.z - j.p.z) < 1.5) { U.z = clamp(U.z + sens(j.e) * 2.5, -LB + 2, LB - 2); }
    it.regard = m.balle.p; j.intention = 'uneDeux'; return { cx: U.x, cz: U.z, vmax: 6.6 };
  }
  if (U && m.t - U.t >= 3) j.uneDeux = null;
  // (15/12) une combinaison en cours (sim/phases.js : dédoublement, décrochage, renversement, remise en triangle) : sa
  // course passe avant l'appel libre
  // (23/12) lancé dans le dos de la défense, il va au bout de sa course : rappelé au bout d'une demi-seconde pour une combinaison, il se
  // retournait, puis se retournait encore quand la balle partait devant lui
  const K = j.prof && m.t < j.prof.t && p && p.e === j.e ? null : courseCombi(m, j);
  if (K) { it.regard = m.balle.p; j.intention = K.nom; return { cx: K.x, cz: K.z, vmax: K.vmax }; }
  const phase = phaseDe(m, j.e), poste = j.poste;
  // (lot B) le porteur sur un côté, près du but (là d'où il centre) : le pivot attaque le second poteau, l'ala côté
  // faible le point de pénalty ; ils vont au but, pas dans l'espace libre
  // (correctifs #32, D7 : seulement quand le porteur est vraiment en position de centrer, à moins de 7 m de la ligne de
  // but ; avant 10 m, et l'ala côté faible quittait sa largeur pour le point de pénalty dès le milieu de la moitié adverse)
  if ((poste === 'pivot' || poste === 'aileFaible') && p && p.e === j.e && Math.abs(p.p.x) > 3.8 && Math.abs(butDe(1 - j.e) - p.p.z) < 7) {
    const sc = Math.sign(p.p.x) || 1, a = poste === 'pivot' ? 12.5 : 10.3, x = -sc * (poste === 'pivot' ? 1 : 2.6);
    it.regard = m.balle.p; j.intention = poste === 'pivot' ? 'poteau' : 'penalty';
    return { cx: x, cz: zDe(j.e, a), vmax: 6.4 };
  }
  // (23/12) le porteur le regarde : il part dans l'espace ; il vient de la donner : il y va (appels.js)
  if (!tientLigne(m, j)) {
    const A = appelVu(m, j, p) ?? passeEtVa(m, j);
    if (A) { it.regard = m.balle.p; j.intention = 'appel'; return { cx: A.x, cz: A.z, vmax: A.vmax }; }
  }
  if ((poste === 'pivot' || poste === 'aileFaible') && p && p.e === j.e) {
    const P = appelProfondeur(m, j, p, phase);
    if (P) { it.regard = m.balle.p; j.intention = 'profondeur'; return { cx: P.x, cz: P.z, vmax: 7.0 }; }
  }
  // (correctifs #32, D7 du contrôle du jeu) les alas tiennent la largeur : leur appel reste dans le couloir de leur côté
  // (à 1 m près de leur poste vers l'axe) ; ce sont le fixo et le pivot qui viennent en soutien du porteur pressé ; une ala
  // marquée de près (à moins de 2,2 m) se démarque où elle peut
  // (22/12) en 2-2, le second défenseur tient sa ligne comme le fixo : ses appels vers l'avant défaisaient le carré
  const soutien = tientLigne(m, j);
  const ala = !soutien && tientCote(m, j) && p && p.e === j.e && adversaireProche(m, j).d > 2.2;
  const a = appel(m, j, cx, cz, p, soutien, ala);
  // (30/12, lot 51) serré de près, il part d'un coup là où il y a de la place (appels.js)
  const D = soutien ? null : seDemarquer(m, j, p, a, adversaireProche(m, j).d);
  if (D) { it.regard = m.balle.p; j.intention = 'appel'; return { cx: D.x, cz: D.z, vmax: D.vmax }; }
  j.intention = soutien ? 'soutien' : poste === 'aileBalle' ? 'ecartement' : poste === 'pivot' ? 'pivot' : 'diagonale';
  if (!a) return { cx, cz, vmax };
  const tete = p && (hypot(p.v.x, p.v.z) < 3.5 || (p.decision ?? 1) < 0.2);
  // (le pas de course de l'appel : 5,4 m/s, l'allure propre du clip de course ; au sprint quand le porteur relève la
  // tête, et en transition offensive)
  return { cx: a.x, cz: a.z, vmax: phase === 'transOff' ? 7.0 : tete ? 6.2 : 5.4 };
}
const b0 = (m) => m.balle;
/** Il garde son côté du terrain : les ailiers, et en 2-2 les deux attaquants. */
const tientCote = (m, j) => j.poste === 'aileBalle' || j.poste === 'aileFaible' || (j.poste === 'pivot' && m.tactique?.[j.e]?.dispositif === 'carre');
/** Il reste derrière la balle : le fixo, et en 2-2 l'autre défenseur. */
const tientLigne = (m, j) => j.poste === 'fixo' || (j.poste === 'aileBalle' && m.tactique?.[j.e]?.dispositif === 'carre');

/**
 * (bola-app#32, lot B) L'appel en profondeur (la relation « près / loin » du futsal) : le porteur a la tête levée
 * (personne à moins de 2,6 m) ou l'équipe est en transition offensive ; il y a de l'espace dans le dos du dernier
 * défenseur (2,5 m derrière lui, hors de la surface du gardien : 12,3 m au plus) ; personne d'autre ne court déjà.
 * La course dure 1,6 s ; ensuite 2 s de repos. Le style règle sa fréquence (direct plus que court), tirée dans le flux
 * « collectif ».
 */
function appelProfondeur(m, j, p, phase) {
  if (j.prof && m.t < j.prof.t) {
    // (25/12) le porteur monte avec lui : son espace reste devant la balle, il ne s'y fait pas rattraper
    const a = Math.min(12.3, av(j.e, p.p.z) + 5); if (av(j.e, j.prof.z) < a) j.prof.z = zDe(j.e, a);
    return j.prof;
  }
  if (j.prof) { j.prof = null; j.profRepos = m.t + 2; }
  if (m.t < (j.profRepos ?? -9)) return null;
  const e = j.e;
  const { d: dp } = adversaireProche(m, p);
  if (dp < 2.6 && phase !== 'transOff') return null;
  let aDer = -99;
  for (const o of m.joueurs) if (o.e !== e && !o.gardien && !o.absent && o.mode !== 'sol') aDer = Math.max(aDer, av(e, o.p.z));
  const cible = Math.min(12.3, aDer + 2.5), aJ = av(e, j.p.z);
  if (cible < aJ + 2 || cible < av(e, p.p.z) + 3) return null;
  for (const o of m.joueurs) if (o !== j && o.e === e && o.prof && m.t < o.prof.t) return null;
  j.profRepos = m.t + 0.6;
  if (m.rng.collectif.u() > 0.3 * styleDe(m, e).profondeur * j.k.aime.appeler) return null;
  // (correctifs #32, D7 : une ala libre fait son appel dans son couloir ; le pivot, ou une ala marquée, vers l'axe)
  const x = tientCote(m, j) && adversaireProche(m, j).d > 2.2 ? clamp(j.p.x, -6.5, 6.5) : clamp(j.p.x * 0.7, -6.5, 6.5);
  j.prof = { x, z: zDe(e, cible), t: m.t + 1.6 };
  m.stats.profondeurs = (m.stats.profondeurs ?? 0) + 1;
  m.ev('appel', { j: j.i, x, z: j.prof.z, profondeur: true });
  return j.prof;
}

function appel(m, j, cx0, cz0, p, fixo = false, largeur = false) {
  if (m.t < (j.appelT ?? -9)) return j.appel;
  j.appelT = m.t + 0.25;
  const b = m.balle, s = sens(j.e), zg = butDe(1 - j.e);
  const ox = p ? p.p.x : b.p.x, oz = p ? p.p.z : b.p.z;
  const aB = av(j.e, oz);
  let best = null, bs = -Infinity;
  const L = (j._places ??= Array.from({ length: 25 }, () => ({ x: 0, z: 0, sc: 0 }))); let n = 0;
  for (let ix = -2; ix <= 2; ix++) for (let iz = fixo ? 0 : -2; iz <= (fixo ? 0 : 2); iz++) {
    const x = clamp(cx0 + ix * 2, -BX + 1.2, BX - 1.2), z = clamp(cz0 + iz * 2, -LB + 1.5, LB - 1.5);
    // (le fixo reste derrière la balle : la passe en retrait, l'équilibre)
    if (fixo && av(j.e, z) > aB - 3.5) continue;
    // (une ala tient son couloir)
    if (largeur && (x * cx0 < 0 || Math.abs(x) < Math.abs(cx0) - 1)) continue;
    let dmin = 9;
    for (const o of m.joueurs) if (!o.absent && o.e !== j.e && o.mode !== 'sol') dmin = Math.min(dmin, hypot(o.p.x - x, o.p.z - z));
    let sc = Math.min(dmin, 4) * 0.9 + (fixo ? 0 : (z - cz0) * s * 0.18) - hypot(x - cx0, z - cz0) * 0.12;
    for (const o of m.joueurs) if (o !== j && !o.absent && o.e === j.e && !o.gardien) { const d = hypot(o.p.x - x, o.p.z - z); if (d < 3.5) sc -= (3.5 - d) * 0.6; }
    if (hypot(x, z - zg) < 2.5) sc -= 2;
    // (lot B) la distance de soutien : pas d'appel à moins de 4,5 m du porteur (avant : 2,5 m)
    const dpo = hypot(x - ox, z - oz);
    if (dpo < 4.5) sc -= (4.5 - dpo) * 0.7;
    const c = L[n++]; c.x = x; c.z = z; c.sc = sc; if (sc > bs) bs = sc;
  }
  // (23/12, « avec un meilleur mouvement ») la ligne compte autant que la place : là où la balle peut lui arriver avant qu'un adversaire ne
  // la coupe (vision.js, la même mesure que la passe) ; avant, une ligne passant à 1,2 m d'un adversaire était fermée, une autre ouverte
  const seuil = bs - 2.6; bs = -Infinity;
  for (let i = 0; i < n; i++) {
    const c = L[i]; if (c.sc < seuil) continue;
    const d = hypot(c.x - ox, c.z - oz), sc = c.sc + (d > 2 ? 1.3 * clamp(avanceSur(m, j.e, ox, oz, c.x, c.z, clamp(8.6 + 0.34 * d, 9, 14), 0.6) / 0.34, -1, 1) : 0);
    if (sc > bs) { bs = sc; best = c; }
  }
  // (25/12 : aucune case ne convient, son appel d'avant ne vaut plus : le dernier défenseur, la balle chez notre gardien, repartait vers celui
  // d'une autre action, à vingt mètres de là dans le camp adverse)
  if (!best) return (j.appel = null);
  best = { x: best.x, z: best.z, sc: bs };
  // (il ne change d'appel que pour un espace nettement meilleur, ou si le sien n'est plus près de son poste : pas
  // d'hésitation d'une case à l'autre)
  // (24/12) l'appel d'avant tient-il encore dans le couloir de l'ala ? Il restait bloqué à trois mètres de l'axe après une rotation
  const dedans = !largeur || !j.appel || (j.appel.x * cx0 > 0 && Math.abs(j.appel.x) >= Math.abs(cx0) - 1);
  const garde = dedans && j.appel && hypot(j.appel.x - cx0, j.appel.z - cz0) < 4.5 && best && best.sc < (j.appel.sc ?? -Infinity) + 0.8;
  if (garde) { j.appel.sc = Math.max(j.appel.sc - 0.05, best.sc - 0.79); return j.appel; }
  if (best && j.appel && hypot(best.x - j.appel.x, best.z - j.appel.z) > 2.5) { m.stats.appels++; m.ev('appel', { j: j.i, x: best.x, z: best.z }); }
  j.appel = best;
  return best;
}

/**
 * La reprise d'une balle aérienne (bola-app#26, lot 2) : si la balle va passer à sa portée (1,3 m) entre 0,45 et 2,2 m de
 * haut dans 0,15 à 0,75 s, il la reprend de volée ou de la tête (le geste : reprises.js) : vers
 * le but s'il en est à moins de 12 m, en dégagement devant son but ; ailleurs, il la contrôle.
 * (22/12) La passe en l'air d'un coéquipier devant notre but (la relance du gardien) : il la contrôle, il ne la dégage plus.
 */
function reprise(m, j, it, nousAvons) {
  const b = m.balle;
  if (b.garde != null || j.demande || m.t < (j.airT ?? -9)) return;
  if (b.p.y < 0.5 && b.v.y < 1) return;
  if (b.possesseur != null && b.possesseur !== j.i && m.joueurs[b.possesseur].e === j.e) return;
  if (hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 6 || dejaDessus(m, j)) return;
  j.airT = m.t + 0.1;
  // (22/12 : il la voit venir plus tôt, et d'un peu plus loin : un ciseau ou un retourné demande une demi-seconde et un ou deux pas)
  const r = predire(b, (q) => hypot(q.p.x - j.p.x, q.p.z - j.p.z) < 1.3 && q.p.y > 0.45 && q.p.y < 2.2, 0.75);
  if (!r || r.t < 0.15) return;
  const zg = butDe(1 - j.e), zn = butDe(j.e), col = m.rng.collectif;
  if (hypot(j.p.x, zg - j.p.z) < 12) {
    const g = m.joueurs.find((o) => o.gardien && !o.absent && o.e !== j.e);
    const cote = g ? (g.p.x > 0 ? -1 : 1) : 1;
    it.action = { type: 'frappe', p: 0.55 + col.u() * 0.3, x: cote * (0.5 + col.u() * 0.7), y: 0.4 + col.u() * 0.9 };
  } else if (hypot(j.p.x, zn - j.p.z) < 10 && !nousAvons) {
    it.action = { type: 'passe', p: 0.95, dx: j.p.x > 0 ? 0.6 : -0.6, dz: sens(j.e) };
  }
}

/**
 * (30/12) Le gardien a besoin de bouger. Un tiers des chocs entre coéquipiers, c'était un défenseur dans ses gants, balle à cinq mètres ou
 * à l'autre bout. de (m) : la place d'un des siens, qui ne va pas à la balle, sort de ce rond autour du gardien, par le plus court ; tot (s) :
 * le rond est là où le gardien sera ; large (m) : pour traverser devant le but, il passe à cette distance de lui, devant plutôt que derrière (dos : rad).
 */
const LOGE = { de: 1.9, tot: 0.3, large: 1.35, dos: 0.5, loin: 5 }, eLg = { x: 0, z: 0 };
const leGardien = (m, e) => m.joueurs.find((o) => o.gardien && o.e === e && !o.absent && o.mode !== 'sol');
function laisserLoge(m, j, cx, cz, out) {
  out.x = cx; out.z = cz; const G = leGardien(m, j.e); if (!G) return;
  const gx = G.p.x + G.v.x * LOGE.tot, gz = G.p.z + G.v.z * LOGE.tot, dx = cx - gx, dz = cz - gz, d = hypot(dx, dz);
  if (d >= LOGE.de) return;
  if (d > 0.05) { out.x = gx + (dx / d) * LOGE.de; out.z = gz + (dz / d) * LOGE.de; } else out.z = gz + sens(j.e) * LOGE.de;
}
/** Sa course frôlerait le gardien : elle s'ouvre jusqu'à longer son rond (la tangente), devant lui. (cx, cz) : sa place. */
function passerDevant(m, j, it, cx, cz) {
  if (!(it.dx || it.dz) || it.allure < 0.15) return;
  const G = leGardien(m, j.e); if (!G) return;
  const gx = G.p.x + G.v.x * LOGE.tot - j.p.x, gz = G.p.z + G.v.z * LOGE.tot - j.p.z, d = hypot(gx, gz);
  if (d > LOGE.loin || d < 0.05 || gx * it.dx + gz * it.dz <= 0 || hypot(cx - j.p.x, cz - j.p.z) < d - LOGE.large) return;
  // (a : de sa course vers le gardien, > 0 vers sa gauche ; b : la demi-ouverture du rond, vu d'où il est)
  const a = atan2(gx * it.dz - gz * it.dx, gx * it.dx + gz * it.dz), b = d > LOGE.large ? atan2(LOGE.large, Math.sqrt(d * d - LOGE.large * LOGE.large)) : Math.PI / 2;
  if (Math.abs(a) >= b) return;
  // les deux tangentes ; celle qui passe côté but coûte plus cher
  const dev = (t) => { const c = cos(t), n = sin(t); return (it.dz * c - it.dx * n) * sens(j.e) < (gz / d) * sens(j.e) ? LOGE.dos : 0; };
  const g = a + b, r = a - b, t = Math.abs(g) + dev(g) < Math.abs(r) + dev(r) ? g : r, c = cos(t), n = sin(t), ux = it.dx, uz = it.dz;
  it.dx = ux * c + uz * n; it.dz = uz * c - ux * n;
}

/**
 * Deux coéquipiers ne se collent pas : sous 1,1 m l'un de l'autre (0,75 m au moins entre les centres), l'intention
 * s'écarte de l'autre, d'autant plus qu'ils sont près (le chasseur, qui va à la balle, s'écarte moins).
 */
export function ecarterCoequipiers(m, j, it) {
  let rx = 0, rz = 0;
  for (const o of m.joueurs) {
    if (o === j || o.absent || o.e !== j.e || o.mode === 'sol') continue;
    const dx = j.p.x - o.p.x, dz = j.p.z - o.p.z, d = hypot(dx, dz);
    // (15/12, phases de jeu : laisser passer) un coéquipier lancé droit sur lui (le joueur de l'humain qui court à la
    // balle, un appel) : il s'écarte de sa course avant le contact, de côté — on lit leurs deux vitesses, le point le plus
    // proche dans les 0,7 s à venir
    if (d < 4 && d > 1e-6) {
      const vx = o.v.x - j.v.x, vz = o.v.z - j.v.z, V2 = vx * vx + vz * vz, so = hypot(o.v.x, o.v.z);
      if (so > 2.5 && V2 > 1) {
        const ts = clamp((dx * vx + dz * vz) / V2, 0, 0.7);
        const cx = dx - vx * ts, cz = dz - vz * ts, dc = hypot(cx, cz);
        if (ts > 0.05 && dc < 1.2) {
          // (de côté par rapport à sa course, du côté où il est déjà)
          let nx = -o.v.z / so, nz = o.v.x / so;
          if (nx * dx + nz * dz < 0) { nx = -nx; nz = -nz; }
          const w = (1.2 - dc) / 1.2 * (1 - ts / 0.9) * 1.2;
          rx += nx * w; rz += nz * w;
        }
      }
    }
    // (15/12, phases de jeu : on s'écarte dès 1,8 m, doucement, puis franchement sous 1,1 m ; avant, rien au-delà de
    // 1,1 m, et deux coéquipiers couraient côte à côte jusqu'à se toucher)
    if (d > 1.8 || d < 1e-6) continue;
    const w = d > 1.1 ? ((1.8 - d) / 0.7) * 0.35 : 0.35 + (1.1 - d) / (1.1 - 0.75 * 0.5);
    rx += (dx / d) * w; rz += (dz / d) * w;
  }
  if (!(rx || rz)) return;
  const k = it.vaBalle ? 0.6 : 1.5;
  const vx = it.dx * it.allure + rx * k, vz = it.dz * it.allure + rz * k, L = hypot(vx, vz);
  if (L < 0.02) return;
  it.dx = vx / L; it.dz = vz / L;
  it.allure = clamp(Math.max(it.allure, Math.min(0.6, L)), 0, 1);
}

/**
 * (lot 2) Contourner un adversaire planté devant soi (à moins de 1,1 m dans la direction voulue) : la course s'incline
 * vers la tangente, du côté choisi une fois (gardé tant qu'il est là), d'autant plus qu'il est droit devant et près ; le
 * changement de direction reste progressif (le cap suit la course : pas de pieds qui glissent).
 */
export function contourner(m, j, it) {
  if (!(it.dx || it.dz) || it.allure < 0.2) return;
  let best = null, bw = 0;
  for (const o of m.joueurs) {
    // (15/12) un coéquipier devant soi se contourne aussi, et de plus loin (1,6 m) : on ne se rentre plus dedans
    // (23/12 : en garde, il ne fait pas le tour du porteur, il lui fait face ; mais un autre sur son chemin, si)
    if (o.absent || o === j || o.mode === 'sol' || (it.contenir && o.i === m.balle.possesseur) || o.i === it.colle) continue;
    const ami = o.e === j.e, r0 = ami ? 1.6 : 1.1;
    const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, d = hypot(rx, rz);
    if (d > r0 || d < 1e-6) continue;
    const devant = (rx * it.dx + rz * it.dz) / d;
    let w = clamp((devant - 0.25) / 0.35, 0, 1) * clamp((r0 - d) / 0.4, 0, 1);
    // (25/12) celui qui file devant lui aussi vite que lui ne le gêne pas : il n'en fait pas le tour, il le suit
    if (w > 0) w *= clamp(((it.dx * it.allure * C.vTrot - o.v.x) * rx + (it.dz * it.allure * C.vTrot - o.v.z) * rz) / d / FILE.rapproche, 0, 1);
    if (w > bw) { bw = w; best = { ux: rx / d, uz: rz / d, d, o }; }
  }
  if (!best) return;
  const { ux, uz, d, o } = best;
  // le côté : choisi au début du contournement (celui de la course voulue), gardé tant que l'obstacle est là (et 0,4 s
  // après) : pas d'hésitation d'un côté à l'autre
  // (22/12 : celui qu'il a déjà pris de loin, croiser)
  // (25/12 : le signe était à l'envers. Il passait par le côté le plus long, devant l'autre, et courait contre lui ; de face, chacun à sa droite)
  // (29/12 : et pour celui-là seulement. Le côté pris pour un adversaire planté devant lui servait encore pour le suivant, tant qu'il trouvait
  // quelqu'un sur son chemin : il faisait le tour d'un coéquipier par le côté le plus long, en le suivant, et arrivait en retard)
  if (m.t > (j.contourneT ?? -9) || j.contourneQui !== o.i) j.contourneCote = m.t < (j.croiseT ?? -9) ? -j.croiseCote : (uz * it.dx - ux * it.dz) > 0 ? -1 : 1;
  j.contourneT = m.t + 0.4; j.contourneQui = o.i;
  const s = j.contourneCote ?? 1;
  const tx = -uz * s, tz = ux * s;
  const k = d < 0.72 ? 0.3 : 0.1;
  let nx = tx - ux * k, nz = tz - uz * k; const L = hypot(nx, nz) || 1; nx /= L; nz /= L;
  const vx = it.dx * (1 - bw) + nx * bw, vz = it.dz * (1 - bw) + nz * bw, V = hypot(vx, vz) || 1;
  it.dx = vx / V; it.dz = vz / V;
  // (25/12) l'autre court du côté par où il passerait : il le laisse filer et passe derrière. Il l'accompagnait, collé à lui : au corner, le
  // tireur parti à trois mètres du ballon suivait un défenseur jusqu'au poteau et revenait. Un seul des deux cède, celui qui est derrière.
  const so = hypot(o.v.x, o.v.z);
  if (so > FILE.court && (o.v.x * it.dx + o.v.z * it.dz) / so > FILE.meme) {
    const a = (rxDe(j, o) * o.v.x + rzDe(j, o) * o.v.z) / so;
    if (a > FILE.egal || (a > -FILE.egal && j.i > o.i)) { it.allure = Math.min(it.allure, (FILE.cede * so) / C.vTrot); it.sprint = 0; return; }
  }
  it.allure = Math.max(it.allure, 0.6);
}
const rxDe = (j, o) => o.p.x - j.p.x, rzDe = (j, o) => o.p.z - j.p.z;
/**
 * (25/12) Deux courses qui se gênent : à quelle vitesse il se rapproche pour avoir à contourner (m/s) ; à partir de quand l'autre court (m/s) ; de quel
 * côté (cosinus) ; à égalité à tant près (m) ; ce qu'il garde de la vitesse de l'autre pour passer derrière lui.
 */
const FILE = { rapproche: 1.2, court: 1.2, meme: 0.5, egal: 0.12, cede: 0.45 };
/**
 * (25/12) Deux adversaires qui courent dans le même sens, loin de la balle, gardent `de` m entre eux : ils couraient épaule contre épaule une à deux
 * secondes, sans rien se disputer, plus de trois fois par minute. Chacun s'écarte un peu, de côté, sans changer d'allure.
 */
const COTE = { de: 1.3, vite: 1.4, meme: 0.45, balle: 2.3, force: 0.6 };
function longer(m, j, it) {
  const b = m.balle, s = hypot(j.v.x, j.v.z);
  if (it.vaBalle || it.charge || !(it.dx || it.dz) || s < COTE.vite || hypot(j.p.x - b.p.x, j.p.z - b.p.z) < COTE.balle) return;
  let f = 0;
  for (const o of m.joueurs) {
    if (o.e === j.e || o.absent || o.mode === 'sol' || o.i === b.possesseur || o.i === it.colle) continue;
    const rx = j.p.x - o.p.x, rz = j.p.z - o.p.z, d = hypot(rx, rz), so = hypot(o.v.x, o.v.z);
    if (d > COTE.de || d < 1e-6 || so < COTE.vite || (o.v.x * j.v.x + o.v.z * j.v.z) / (s * so) < COTE.meme || hypot(o.p.x - b.p.x, o.p.z - b.p.z) < COTE.balle) continue;
    const l = (rx * it.dz - rz * it.dx) / d; // (à sa gauche : +)
    f += (Math.abs(l) < 0.15 ? (j.i > o.i ? 0.3 : -0.3) : l) * ((COTE.de - d) / (COTE.de - 0.66));
  }
  if (!f) return;
  const k = clamp(f, -1, 1) * COTE.force, vx = it.dx + it.dz * k, vz = it.dz - it.dx * k, L = hypot(vx, vz);
  it.dx = vx / L; it.dz = vz / L;
}

/**
 * Un détour : au plus max rad, pris et rendu à vite rad/s ; au-delà, il attend que l'autre passe (lent : ce qui reste de son allure).
 * Quelqu'un juste devant lui (contact : m, un adversaire, un coéquipier), il le contourne plus vite et plus loin, au lieu de pousser.
 */
const DEVIE = { max: 1.15, vite: 7, lent: 0.35, contact: [0.95, 1.6], maxC: 1.75, viteC: 14 };
/** (23/12) Sous une balle haute, il ne pousse pas celui qui est déjà dessous : il se met contre lui, les yeux en l'air, et saute avec lui. */
function dessous(m, j, it) {
  const b = m.balle;
  if (b.p.y < 1.7 || it.charge || !(it.dx || it.dz)) return;
  const attend = m.t - (j._sousT ?? -9) < 0.05; // (il y est déjà : il y reste tant que l'autre n'a pas bougé pour de bon)
  for (const o of m.joueurs) {
    if (o === j || o.absent || o.mode === 'sol') continue;
    const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, d = hypot(rx, rz);
    if (d > (attend ? 1.2 : 0.95) || d < 1e-6 || (rx * it.dx + rz * it.dz) / d < (attend ? 0.2 : 0.5)) continue;
    j._sousT = m.t;
    it.dx = it.dz = 0; it.allure = it.sprint = 0; it.contenir = true; it.regard = b.p;
    return;
  }
}
/**
 * (23/12) Ce que les trois évitements ont décidé, comme un corps le ferait : il se décale un peu, sans à-coup, et si ça ne suffit pas, il
 * ralentit et laisse passer. Avant, un coéquipier sur son chemin l'envoyait presque à l'opposé pour un dixième de seconde. (vx, vz) : où il allait.
 */
function devier(m, j, it, vx, vz) {
  if (!(vx || vz) || !(it.dx || it.dz)) {
    j._dev = 0;
    // (il était à sa place, un coéquipier passe tout près : il lui fait de la place en pas chassés, sans lui tourner le dos)
    if (it.dx || it.dz) { it.contenir = true; it.allure = Math.min(it.allure, 0.45); it.sprint = 0; }
    return;
  }
  let contre = false;
  for (const o of m.joueurs) if (o !== j && !o.absent && o.mode !== 'sol') { const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, d = hypot(rx, rz); if (d < DEVIE.contact[o.e === j.e ? 1 : 0] && rx * vx + rz * vz > 0.2 * d) contre = true; }
  const max = contre ? DEVIE.maxC : DEVIE.max, sn = it.dx * vz - it.dz * vx, cs = it.dx * vx + it.dz * vz, voulu = atan2(sn, cs), force = Math.abs(voulu) - max;
  const D = m.t - (j._devT ?? -9) < 0.1 ? j._dev ?? 0 : 0, pas = (contre ? DEVIE.viteC : DEVIE.vite) * PAS, d = D + clamp(clamp(voulu, -max, max) - D, -pas, pas), c = cos(d), n = sin(d);
  j._dev = d; j._devT = m.t;
  it.dx = vx * c + vz * n; it.dz = vz * c - vx * n;
  if (force > 0) { it.allure *= Math.max(DEVIE.lent, 1 - 0.6 * force); it.sprint = 0; }
}

/**
 * (23/12) Contourner sans à-coup, et une garde qui tient : ceux qui se placent pendant une balle arrêtée (monde.js).
 * (24/12) loin : il traverse le terrain, et regarde aussi une seconde devant lui (croiser). Sans cela, l'attaquant qui allait à son poste et le
 * défenseur qui allait au mur couraient collés l'un à l'autre, et le premier emmenait le second à sept mètres de sa place.
 */
export function eviter(m, j, it, garde = it.contenir, loin = false) {
  const vx = it.dx, vz = it.dz;
  if (loin) { longer(m, j, it); croiser(m, j, it); }
  contourner(m, j, it); devier(m, j, it, vx, vz);
  it.contenir = tientGarde(m, j, garde || it.contenir, false, true);
}

/**
 * Se croiser sans se heurter : jusqu'où il regarde (s), la place qu'il veut entre deux corps (m), le retard de sa course sur
 * ce qu'il veut (s), les écarts essayés (rad, vers sa droite puis vers sa gauche), combien de temps il garde son côté (s).
 * (30/12) Le retard d'un corps à la force d'un homme (souple) : le temps que ses jambes mettent à changer sa course, la moitié de ce changement
 * sur ce qu'elles poussent (pousse, m/s² : pressé, ni l'un ni l'autre, sans hâte), plus tau, au plus tard (s) ; compté 0,1 s, il s'écartait trop
 * tard. cede : au-delà de quelle gêne il freine pour laisser passer un des siens, sur combien, et de combien au plus.
 * (30/12, le soir) Il choisit un côté et s'y tient. Il changeait d'avis seize fois par minute de course, à gauche, à droite, et revenait sur
 * sa route dès qu'elle était libre d'un rien, pour s'en écarter aussitôt : il zigzaguait. Tant qu'il garde son côté : change, ce que coûte
 * l'autre ; suit (par rad), ce que coûte un autre écart que le sien ; tenu, sa marge, plus large. tau compte aussi le temps que met sa course
 * à s'incurver (constantes.js, CORPS.souple, arrondi).
 */
const CROISE = { horizon: 1, marge: 1.05, retard: 0.1, ecarts: [0, 0.2, 0.4, 0.62, 0.85], garde: 0.35, change: 0.5, suit: 0.3, tenu: 1.2, tau: 0.12, tard: 0.5, pousse: [8, 6.4, 3.9], cede: [0.2, 0.35, 0.8] };
/** Qui freine, de deux des nôtres qui vont se rentrer dedans : celui qui n'a rien à faire avec la balle ; sinon le plus grand numéro. Devant son gardien et devant celui que tient une main, toujours lui. */
const cede = (m, j, o) => { const b = m.balle, a = (q) => (q.gardien || m.controle[q.e] === q.i ? 3 : b.possesseur === q.i || b.recepteur === q.i ? 2 : q._place?.prio ? 1 : 0), x = a(j), y = a(o); return x < y || (x === y && j.i > o.i); };
/**
 * (22/12) Il regarde où il va : deux courses qui vont se rencontrer s'évitent une seconde avant, d'un petit angle. Avant,
 * 29 fois par minute, deux joueurs lancés se rentraient dedans (la moitié à plus de 2,5 m/s) et s'arrêtaient net. Neuf
 * directions autour de la sienne ; pour chacune, l'autre corps qui y gêne le plus (celui qui passera à moins de
 * CROISE.marge, d'autant plus que c'est bientôt) ; il prend la moins gênée, la plus proche de son idée. À égalité, à
 * droite : de face, chacun serre à sa droite. Ceux qui se disputent la balle ne s'évitent pas : c'est un duel (contacts.js).
 */
export function croiser(m, j, it) {
  if (!(it.dx || it.dz) || it.allure < 0.2) return;
  const p = m.balle.possesseur, ux = it.dx, uz = it.dz, s = Math.max(1.5, hypot(j.v.x, j.v.z)), tient = m.t < (j.croiseT ?? -9), marge = CROISE.marge * (tient ? CROISE.tenu : 1);
  const pousse = it.souple && !j.gardien ? CROISE.pousse[it.presse ? 0 : it.calme ? 2 : 1] : 0;
  let mieux = Infinity, A = 0, gene0 = 0, reste = 0;
  for (let k = 0; k < 2 * CROISE.ecarts.length - 1; k++) {
    const a = k ? CROISE.ecarts[(k + 1) >> 1] * (k & 1 ? -1 : 1) : 0, c = cos(a), n = sin(a);
    const vx = (ux * c + uz * n) * s, vz = (uz * c - ux * n) * s, tarde = pousse ? Math.min(CROISE.tard, CROISE.tau + hypot(j.v.x - vx, j.v.z - vz) / (2 * pousse)) : CROISE.retard;
    let gene = 0, ami = 0;
    for (const o of m.joueurs) {
      if (o === j || o.absent || o.mode === 'sol') continue;
      if (j.ep?.o === o.i || (it.charge && o.i === p)) continue; // (22/12 : épaule contre épaule, sim/epaule.js)
      if ((it.vaBalle || it.contenir) && o.e !== j.e && (o.i === p || o.int?.vaBalle)) continue;
      const rx = o.p.x - j.p.x - (j.v.x - vx) * tarde, rz = o.p.z - j.p.z - (j.v.z - vz) * tarde;
      if (rx * rx + rz * rz > 90) continue;
      const wx = o.v.x - vx, wz = o.v.z - vz, W2 = wx * wx + wz * wz;
      if (W2 < 1) continue;
      const t = -(rx * wx + rz * wz) / W2;
      if (t < 0.03 || t > CROISE.horizon) continue;
      const dm = hypot(rx + wx * t, rz + wz * t);
      if (dm >= marge) continue;
      const g = (1 - dm / marge) * (1.15 - t / CROISE.horizon);
      if (g > gene) gene = g;
      if (g > ami && o.e === j.e && cede(m, j, o)) ami = g;
    }
    if (!k) { gene0 = gene; if (!gene) return; }
    const cout = gene * 2.4 + Math.abs(a) * 0.45 + (tient ? (a * j.croiseCote < 0 ? CROISE.change : 0) + Math.abs(a - j.croiseA) * CROISE.suit : 0) + (a > 0 ? 0.01 : 0);
    if (cout < mieux) { mieux = cout; A = a; reste = ami; }
  }
  // (30/12) il ne peut plus passer à côté d'un des siens : il freine et le laisse passer, au lieu de lui rentrer dedans
  if (reste > CROISE.cede[0]) { it.allure *= 1 - CROISE.cede[2] * clamp((reste - CROISE.cede[0]) / CROISE.cede[1], 0, 1); it.sprint = 0; }
  if (!A || !gene0) return;
  j.croiseCote = Math.sign(A); j.croiseA = A; j.croiseT = m.t + CROISE.garde;
  // (tourner de A vers sa gauche)
  const c = cos(A), n = sin(A);
  it.dx = ux * c + uz * n; it.dz = uz * c - ux * n;
}

/** Aide de conduite (IA et humains) : la course se règle sur la balle qui file devant, pour la rattraper. */
export function conduire(m, j, it) {
  const b = m.balle;
  if (suivreChute(m, j, it)) return; // (22/12 : elle est en l'air, il va là où elle retombe)
  if (!(it.dx || it.dz)) return;
  const rx = b.p.x - j.p.x, rz = b.p.z - j.p.z, d = hypot(rx, rz);
  if (d > 5) return;
  // (bola-app#32, lot A) la balle aimantée suit le joueur : il n'a plus à courir après elle
  if (aimantee(m, j)) return;
  // la balle est restée à côté de lui ou derrière (il l'a dépassée) : il ralentit et revient dessus, au lieu de
  // l'abandonner en continuant tout droit
  const al0 = d > 1e-6 ? (rx * it.dx + rz * it.dz) / d : 1;
  if (d > 0.3 && d < 1.4 && al0 < 0.35 && b.p.y < 0.4 && hypot(b.v.x, b.v.z) < hypot(j.v.x, j.v.z) + 0.5) {
    it.dx = rx / d; it.dz = rz / d; it.allure = Math.min(Math.max(it.allure, 0.4), 0.6); it.sprint = 0;
    it.recupere = true; // (ce n'est pas un demi-tour demandé : monde.js ne le change pas en crochet)
    return;
  }
  // (24/12) elle est plus loin et il n'allait pas vers elle : il va d'abord la chercher (il repartait sans elle, demi-tour compris)
  if (d >= 1.4 && al0 < 0.35 && !j.aide) {
    const t = clamp(d / 6, 0.1, 0.5), tx = b.p.x + b.v.x * t - j.p.x, tz = b.p.z + b.v.z * t - j.p.z, L = hypot(tx, tz) || 1;
    it.dx = tx / L; it.dz = tz / L; it.allure = 1; it.sprint = Math.max(it.sprint, 0.6); it.recupere = true; it.regard = b.p;
    return;
  }
  if (d < 0.35) return;
  const al = al0;
  if (al < 0.35) return;
  // viser un peu derrière la balle, sur sa course
  const t = 0.12;
  const tx = b.p.x + b.v.x * t - j.p.x, tz = b.p.z + b.v.z * t - j.p.z, L = hypot(tx, tz) || 1;
  const w = clamp((d - 0.35) / 1.2, 0.3, 0.85);
  let ux = it.dx * (1 - w) + (tx / L) * w, uz = it.dz * (1 - w) + (tz / L) * w;
  const n = hypot(ux, uz) || 1;
  it.dx = ux / n; it.dz = uz / n;
  // la balle file : on accélère pour la rejoindre
  if (d > 1.6) it.allure = Math.max(it.allure, 1);
}
