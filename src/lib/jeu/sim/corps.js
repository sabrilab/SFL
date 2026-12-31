// Les corps des joueurs : élan, virages, pivots, orientation, gestes à root motion, chute et relevé (bola-app#23).
//
// La simulation décide des positions et des vitesses ; l'animation suit (rendu/animateur.js). Chaque joueur reçoit à
// chaque pas une intention (sim/commandes.js : direction, allure, sprint, regard, contenir, protéger…), la même pour le
// pouce, la manette et l'IA, et ce fichier la change en mouvement avec les limites d'un vrai corps :
//   · accélération a(v) = a0 (1 − v / 1,08 v_cible) : 0 → 7 m/s en 1,7 s environ (bola-app#32, « du peps » ; 2,5 s avant) ; le
//     premier pas d'un humain pousse plus fort (22/12) ;
//   · virage : la direction de la course tourne d'au plus ω = min(16 ; a_lat / v) rad/s, donc un rayon v² / a_lat
//     (0,2 m à 2 m/s, 2,7 m à 7 m/s ; bola-app#32, a_lat 18 m/s² au lieu de 7,5) ; au-delà de 45° d'écart, le joueur
//     ralentit, au-delà de 90° il freine sur ses appuis (16 m/s²) ; un demi-tour (plus de 150°) lancé passe par un
//     freinage court puis le pivot (turn180 joué 2,2 fois, reparti à 4,2 m/s) ; à plus de 4,4 m/s, il le prend en pleine course
//     (22/12, la volte : il plante le pied d'appel loin devant, le bassin bas, la main au ras du sol, et repart ; son côté est celui
//     du pied qui arrive le plus tôt) ; le stick lâché, il s'arrête net (16 m/s²) ;
//   · orientation (cap) séparée de la vitesse : en contenant ou en protégeant, le joueur fait face au porteur ou dos
//     à l'adversaire et se déplace en pas chassés ou en arrière (3 m/s au plus) ;
//   · gestes à root motion (tacle, chute, roulette, frappe en course, relances du gardien) : la vitesse EST la courbe
//     du clip (sim/clips.js), mise à l'échelle de la vitesse d'entrée ; plus de geste joué sur place ;
//   · déséquilibre d (contacts.js) : il réduit vitesse et accélération, fait trébucher (≥ 0,65) ou tomber (≥ 1) ; le
//     corps qui tombe garde au plus sa vitesse d'avant le contact plus 0,5 m/s, freine dès le contact (4 m/s²), ne
//     réaccélère jamais et frotte au sol à 7 m/s² ;
//   · la foulée : une phase φ ∈ [0 ; 2) qui avance de v / L(v) (L, longueur d'une foulée du clip voisin) ; le rendu
//     y cale les clips de course ; piedLoco donne, à cette phase, où est chaque pied (la touche de balle et le
//     contrôle se mesurent depuis lui) ;
//   · les appuis (22/12, APPUIS) : un corps ne démarre, ne freine et ne tourne que par ses pieds. Au départ arrêté, un pied se
//     lève tout de suite (balle au pied, celui qui la pousse) et les premiers pas sont vifs ; pour couper sa course, il presse le
//     pas jusqu'à poser le pied extérieur et reste dessus le temps de pousser ; balle au pied, des pas plus courts et plus vifs ;
//   · les raccords (22/12) : un geste qui avance prend la vitesse de sa capture sans saut (raccorder), ne traverse pas un autre
//     corps (retenir), et un joueur heurté encaisse le temps d'un appui avant de repartir (heurt).
// Pas fixe (constantes.js, PAS), aucune allocation par pas, rien de three.
import { CORPS as C, DUELS, ELAN, ELANCE, JEU } from './constantes.js';
import { CLIPS, FPS_CLIPS } from './clips.js';
import { atan2, cos, exp, hypot, sin } from './maths.js';
import { auPlan, courbe, phaseFigure } from './figures.js';
import { NEUTRE } from './caractere.js';
import { cadenceGarde, enGarde, pasGarde, presseGarde } from './garde.js';
import { USURE } from './usure.js';

const TAU = Math.PI * 2;
export const enrouler = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// ── lecture des tables de clips ──
function echantillon(tab, n, stride, off, t, dur) {
  const f = clamp(t / dur, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(f)), a = f - i;
  return tab[i * stride + off] + (tab[(i + 1) * stride + off] - tab[i * stride + off]) * a;
}
/** Le root motion (m, repère du joueur) d'un clip au temps t : out.x, out.z. */
export function racineA(nom, t, out) {
  const c = CLIPS[nom];
  if (!c) { out.x = 0; out.z = 0; return out; }
  out.x = echantillon(c.root, c.n, 2, 0, t, c.dur);
  out.z = echantillon(c.root, c.n, 2, 1, t, c.dur);
  return out;
}
/** La vitesse du root motion (m/s, repère du joueur, au rythme 1). */
export function vitesseRacine(nom, t, out) {
  const c = CLIPS[nom];
  if (!c) { out.x = 0; out.z = 0; return out; }
  const h = 1 / FPS_CLIPS;
  const t0 = clamp(t - h / 2, 0, c.dur - h), t1 = t0 + h;
  const x0 = echantillon(c.root, c.n, 2, 0, t0, c.dur), z0 = echantillon(c.root, c.n, 2, 1, t0, c.dur);
  out.x = (echantillon(c.root, c.n, 2, 0, t1, c.dur) - x0) / h;
  out.z = (echantillon(c.root, c.n, 2, 1, t1, c.dur) - z0) / h;
  return out;
}
/** Le milieu d'un pied (0 = gauche, 1 = droit), en m, repère du joueur (sans le root motion), au temps t. */
export function piedA(nom, t, pied, out) {
  const c = CLIPS[nom];
  if (!c) { out.x = 0; out.y = 0; out.z = 0; return out; }
  out.x = echantillon(c.pieds, c.n, 6, pied * 3, t, c.dur) / 100;
  out.y = echantillon(c.pieds, c.n, 6, pied * 3 + 1, t, c.dur) / 100;
  out.z = echantillon(c.pieds, c.n, 6, pied * 3 + 2, t, c.dur) / 100;
  return out;
}
/** Le milieu des mains du gardien (m, repère du joueur, hanches comprises), au temps t. */
export function mainsA(nom, t, out) {
  const c = CLIPS[nom];
  if (!c?.mains) { out.x = 0; out.y = 0.8; out.z = 0.3; return out; }
  out.x = echantillon(c.mains, c.n, 3, 0, t, c.dur) / 100;
  out.y = echantillon(c.mains, c.n, 3, 1, t, c.dur) / 100;
  out.z = echantillon(c.mains, c.n, 3, 2, t, c.dur) / 100;
  return out;
}
/** La tête (m, repère du joueur) d'un clip de tête au temps t ; à défaut, le haut du corps. */
export function teteA(nom, t, out) {
  const c = CLIPS[nom];
  if (!c?.tete) { out.x = 0; out.y = 1.6; out.z = 0.1; return out; }
  out.x = echantillon(c.tete, c.n, 3, 0, t, c.dur) / 100;
  out.y = echantillon(c.tete, c.n, 3, 1, t, c.dur) / 100;
  out.z = echantillon(c.tete, c.n, 3, 2, t, c.dur) / 100;
  return out;
}
/** La hauteur des hanches (m) d'un clip au temps t (1 m si le clip n'est pas mesuré). */
export function hancheA(nom, t) {
  const c = CLIPS[nom];
  return c?.hanche ? echantillon(c.hanche, c.n, 1, 0, t, c.dur) / 100 : 1;
}
/** La même, pour le geste en cours : dans sa fiche s'il est dessiné (le tacle glissé et son relevé, tacles.js), sinon dans son clip. */
export function hancheDe(g) {
  const F = g.donnees?.releve ?? g.donnees?.F;
  // (24/12 : dans la fiche d'un défenseur éliminé, elimine.js, bassin est une part de sa penchée, un nombre : lu comme une courbe, il plantait)
  return Array.isArray(F?.bassin) ? courbe(F.bassin, g.t) : hancheA(g.nom, g.t);
}
export const duree = (nom) => CLIPS[nom]?.dur ?? 1;
/** L'instant d'impact d'un geste (s de clip) : le contact mesuré au pied, sinon l'impact noté. */
export const impactDe = (nom) => { const c = CLIPS[nom]; return c ? (c.impact ?? c.hit ?? 0.3) * c.dur : 0; };

/** Repère du joueur → monde (x, z) : le joueur regarde (sin cap, cos cap). */
export function versMonde(cap, lx, lz, out) {
  const c = cos(cap), s = sin(cap);
  out.x = lx * c + lz * s; out.z = -lx * s + lz * c;
  return out;
}

// ── la foulée ──
const L_JOG = 2.85 * 0.7333, L_RUN = 5.391 * 0.6333;
/** Longueur d'une foulée complète (deux pas) à la vitesse v : le jog raccourci au pas, le run au-delà de 5,4 m/s. */
export function longueurFoulee(v) {
  if (v < 2.85) return L_JOG * (0.55 + 0.45 * (v / 2.85));
  if (v < 5.39) return L_JOG + ((L_RUN - L_JOG) * (v - 2.85)) / (5.39 - 2.85);
  // (21/12) au sprint, la foulée s'allonge encore : 3,9 m à 7,8 m/s ; avant, seule la cadence montait, les jambes moulinaient
  return L_RUN + 0.22 * (v - 5.39);
}
/**
 * Les foulées par seconde à la vitesse v. (22/12) Balle au pied, des pas plus courts et plus vifs que sans elle, comme en vrai :
 * un pied n'est jamais loin d'elle (avant, c'était l'inverse : 10 % plus longs, la cadence du clip de conduite, et la jambe de
 * derrière traînait).
 */
export function cadence(v, balle, sens = 1) {
  if (!balle && (v < 2.85 || sens < 1)) return v / fouleeLibre(v, sens);
  const f = v / longueurFoulee(v);
  return balle && v < 6 ? f * (1 + 0.32 * Math.min(1, (6 - v) / 4.5)) : f;
}
/**
 * (26/12) Sans ballon, la foulée d'un marcheur puis d'un trotteur : 1,2 m à 1 m/s, 1,45 m à 1,5, 1,7 m à 2, 2,1 m à 2,85 m/s. Elle faisait
 * 1,5 m à 1 m/s : 81 pas par minute, une grande enjambée lente que ses jambes ne pouvaient pas tenir. sens : le cosinus de l'angle entre
 * sa course et son corps ; de côté, puis à reculons, ses pas sont plus courts (0,85 puis 0,73), donc plus fréquents.
 */
function fouleeLibre(v, sens) {
  return (v < 2.85 ? L_JOG * (0.36 + 0.64 * (v / 2.85)) : longueurFoulee(v)) * (0.85 + (sens > 0 ? 0.15 : 0.12) * sens);
}

/**
 * Le pied (0 gauche, 1 droit) d'un joueur qui court, dans le monde (x, y, z) : la table des pieds du clip de course que
 * montre le rendu (drib balle au pied sous 4,4 m/s, jog, run), posée à la phase de foulée φ avec le même calage que
 * rendu/animateur.js. C'est le pied « prévu » : la touche de balle et le contrôle se mesurent depuis lui, pas depuis
 * le centre du corps.
 */
export function piedLoco(j, balle, pied, out) {
  const s = hypot(j.v.x, j.v.z);
  const nom = balle && s < 4.4 ? 'drib' : s < 2.85 ? 'jog' : 'run';
  const c = CLIPS[nom];
  const cal = c?.appuis?.[0]?.[0]?.[0] ?? 0;
  const u = nom === 'drib' ? ((j.phase / 2 + cal) % 1 + 1) % 1 : ((j.phase % 1) + cal) % 1;
  piedA(nom, u * duree(nom), pied, out);
  const lx = out.x, lz = out.z;
  const cs = cos(j.cap), sn = sin(j.cap);
  out.x = j.p.x + lx * cs + lz * sn; out.z = j.p.z - lx * sn + lz * cs;
  return out;
}

// ── les appuis d'un départ, d'un freinage, d'une coupe (22/12, Bola : « atteindre un niveau FIFA ») ──
// Un corps ne démarre, ne freine et ne tourne que par ses pieds, et la foulée le dit : au départ arrêté, un pied se lève à
// l'instant (celui du côté où il part ; l'autre pousse) et les premiers pas sont courts et vifs, comme les derniers d'un
// freinage ; quand il coupe sa course, il presse le pas jusqu'à poser le pied extérieur, puis reste un instant de plus dessus,
// le temps de pousser. Avant, la cadence ne suivait que la vitesse : à l'arrêt, elle était nulle, et le corps partait tout
// droit, les deux pieds au sol pendant 0,3 s.
export const APPUIS = {
  repos: 0.12,             // s : arrêté depuis ce temps-là, il repart d'un vrai premier pas
  leve: 0.5,               // la phase du pied qui se lève au départ : le milieu de son pas, l'autre vient de se poser
  arret: 2.75, freine: [1.2, 4], // (29/12) … sans la balle, ses derniers pas : ceux d'une capture (0,18 s d'une pose à l'autre) ; de rien à tout (m/s²)
  depart: 1.95, frein: 2.2, // foulées par seconde des pas d'un départ et d'un freinage francs
  coupe: 2.4, angle: 0.6,  // m/s, rad : au-delà, un changement de direction se prend sur le pied extérieur
  presse: 3.1, tient: 0.6, // foulées par seconde au plus pour aller le poser ; la part de la cadence tant qu'il pousse
};
/**
 * (29/12, Bola : « beaucoup plus humaines. Beaucoup plus naturelles ») Ce que ses appuis donnent à un corps que personne ne tient. Une capture
 * ne dépasse pas 7 m/s² sur la durée d'un pas ; nos joueurs prenaient 10 à 18 m/s² d'une image à l'autre, un sixième du temps, et s'arrêtaient
 * comme contre un mur. pousse, frein, cote (m/s²) : au plus ; tau (s) : le temps qu'un appui met à prendre sa force, et à la rendre ; mou :
 * il finit de freiner en douceur (m/s² par m/s qui lui reste à perdre, et ce qu'il garde à la fin).
 */
export const APPUI = {
  vif: { pousse: 8, frein: 7.5, cote: 8.5, tau: 0.045 }, seul: { pousse: 6.2, frein: 5.8, cote: 6.5, tau: 0.055 }, garde: { pousse: 7.5, frein: 7.5, cote: 8, tau: 0.045 }, mou: [5, 0.7],
  calme: { pousse: [2.4, 4.6], frein: [2.8, 4.8], cote: [2.8, 5], tau: [0.1, 0.06] }, // rien ne le presse ; et près de la balle qu'on défend (it.hate : 0 → 1)
};
/**
 * Son demi-tour : frein (m/s²), et la vitesse où il pivote (entree, m/s), la cadence du pivot et celle du demi-tour en pleine course (part de
 * la capture). Celui que tient une main garde le sien, vif (CORPS) ; les autres mettent le temps d'un homme : de presse, puis sans hâte.
 */
/** (29/12) La cadence de la foulée : le temps qu'elle met à changer (s), et en dessous de quoi (foulées/s) elle part d'un coup : il était arrêté. */
const CADENCE = { suit: 0.06, part: 0.05 };
const VIF = { frein: C.freinPlante, entree: C.pivotEntree, taux: C.pivotTaux, volte: C.volte.taux };
const TOUR = [{ frein: 9, entree: 3.2, taux: 1.45, volte: 1.5 }, { frein: 6.5, entree: 2.9, taux: 1.15, volte: 1.25 }];
/**
 * Balle au pied, celui que personne ne tient : ce qu'il demande à ses appuis, en part de ce que fait celui qu'une main conduit (qui, elle, doit
 * répondre au pouce). Ses touches de balle (prochainsPas, gestes.js) comptent avec les mêmes nombres : sa balle l'attend où il sera.
 */
const PORTE = { pousse: 0.85, frein: 0.66, cote: 0.72 }, TIENT = { pousse: 1, frein: 1, cote: 1 };
export const porteDe = (j) => (j.int?.souple && !j.gardien ? PORTE : TIENT);
/** Comment il se retourne sur ses appuis : { frein, entree, taux, volte }. */
export const tourDe = (j, balle) => (j.gardien || !j.int?.souple ? VIF : TOUR[balle || j.int.presse ? 0 : 1]);
const EFFORT = { pousse: 0, frein: 0, cote: 0, tau: 0 };
/** Ce qu'il y met quand rien ne le presse : un homme qui se replace trottine, il ne jaillit pas à chaque fois que sa place bouge. */
function sansHate(h) { const L = APPUI.calme; for (const c in EFFORT) EFFORT[c] = L[c][0] + (L[c][1] - L[c][0]) * h; return EFFORT; }
/**
 * De (vx, vz) à la vitesse que demande sa course (j.v) : pas plus que ce que ses appuis lui donnent, et pas d'un coup.
 * (29/12) Ce qu'il demande en long et en travers est d'abord ramené, chacun, à ce que ses jambes savent faire ; puis les deux ensemble. Avant,
 * toute la demande était réduite d'un bloc : un virage en demande dix fois trop (son cap suit sa course à 9 rad/s), et celui qui tournait
 * ne freinait plus du tout. Le copain venu fêter un but en courbe arrivait dans le buteur à 1,5 m/s ; un homme freine et tourne à la fois.
 */
function peser(j, vx, vz, L, dt) {
  const s = hypot(vx, vz), ax0 = (j.v.x - vx) / dt, az0 = (j.v.z - vz) / dt, n = s > 0.3 ? s : hypot(ax0, az0) || 1, ux = (s > 0.3 ? vx : ax0) / n, uz = (s > 0.3 ? vz : az0) / n;
  const al = clamp(ax0 * ux + az0 * uz, -L.frein, L.pousse), at = clamp(ax0 * uz - az0 * ux, -L.cote, L.cote);
  const q = Math.max(1, hypot(al / (al > 0 ? L.pousse : L.frein), at / L.cote)), ax = (al * ux + at * uz) / q, az = (al * uz - at * ux) / q, k = 1 - exp(-dt / L.tau);
  j.ax += (ax - j.ax) * k; j.az += (az - j.az) * k;
  j.v.x = vx + j.ax * dt; j.v.z = vz + j.az * dt;
}
const phaseDe = (phase, pied) => { const x = phase - (pied ? 0.5 : 0); return x - Math.floor(x); };
/** Il part d'un arrêt vers le cap h : le pied du côté où il va se lève tout de suite ; tout droit, celui qui était posé depuis le plus longtemps. */
function premierPas(j, h) {
  const d = enrouler(h - j.cap), pied = d > 0.6 ? 0 : d < -0.6 ? 1 : phaseDe(j.phase, 0) > phaseDe(j.phase, 1) ? 0 : 1;
  j.phase = (APPUIS.leve + (pied ? 0.5 : 0)) % 2; j.immobile = 0;
}
/** (22/12) Il part balle au pied : le pied qui la pousse (0 gauche, 1 droit) est celui qui se lève, l'autre reste au sol et pousse le corps. */
export function premierPasBalle(j, pied) {
  if (j.immobile <= APPUIS.repos || j.mode !== 'loco') return;
  j.phase = (APPUIS.leve + (pied ? 0.5 : 0)) % 2; j.immobile = 0;
}
/** Les foulées par seconde de ce pas, f étant celles de la course lancée à cette vitesse. */
function cadenceAppuis(j, s, f, balle) {
  const a = j.aLong;
  if (!balle && s > 0.5) {
    const d = enrouler(atan2(j.v.x, j.v.z) - j.cap), al = -(j.aLong * cos(d) + j.aLat * sin(d));
    if (al > APPUIS.freine[0]) f += (Math.max(f, APPUIS.arret) - f) * clamp((al - APPUIS.freine[0]) / (APPUIS.freine[1] - APPUIS.freine[0]), 0, 1);
  }
  if (a > 2.5 && s < 5.6) f += (Math.max(f, APPUIS.depart) - f) * clamp((a - 2.5) / 3, 0, 1);
  else if (a < -5 && s > 0.9) f += (Math.max(f, APPUIS.frein) - f) * clamp((-a - 5) / 5, 0, 1);
  if (j.coupeP >= 0) {
    const x = phaseDe(j.phase, j.coupeP);
    if (!j.coupeE) { if (x < 0.14) j.coupeE = 1; else f = Math.max(f, Math.min(APPUIS.presse, (1 - x) / 0.12)); }
    // (lancé, il n'a pas le temps d'attendre dessus : le corps ne fait pas plus de 0,85 m au-dessus d'un pied posé)
    if (j.coupeE) { if (x > 0.3 && x < 0.9) j.coupeP = -1; else f = Math.max(f * APPUIS.tient, Math.min(f, 0.36 * s)); }
  }
  return f;
}

/**
 * (24/12, Bola : « la poussée du ballon […] quand on accélère avec le ballon ») Ses prochains pas, balle au pied, s'il continue de pousser le
 * stick vers le cap hv : les lois de pasCorps et de cadenceAppuis, déroulées d'avance pendant T s. À chaque passage d'un pied devant lui (à la
 * phase xv de sa foulée), out reçoit { t, pied, x, z, h, s } : dans combien de temps, lequel, où sera son corps, son cap, sa vitesse.
 * Rend combien il y en a. (Avant, la touche visait une vitesse moyenne, sans l'élan de l'équipe ni la pointe du joueur : lancé, il était
 * sur sa balle un pas trop tôt, et la touchait deux fois de suite.)
 */
export function prochainsPas(j, it, hv, xv, T, out) {
  // (24/12 : sa percée finit, il reprend son allure ; elle comptait jusqu'au bout, et la balle partait à dix mètres par seconde sans lui)
  const vS = vitesseVoulue(j, it, true, true), vP = Math.max(vS, j.percee > 0 ? ELAN.percee.vBalle : 0), dt = 1 / 60, accF = 1 - 0.6 * clamp(j.d, 0, 1), K = porteDe(j), vif = C.a0 * j.k.vif * accF * K.pousse, om = C.aLat * C.balleLat * accF * K.cote;
  const premier = vS > 2 && (it.stickHumain ?? 0) > 0.5 ? 2.4 : 1, kA = 1 - exp(-dt * 2 * Math.PI * 4);
  let s = hypot(j.v.x, j.v.z), h = s > 0.05 ? atan2(j.v.x, j.v.z) : hv, x = j.p.x, z = j.p.z, ph = j.phase, a = j.aLong, n = 0;
  for (let i = 1; i <= T * 60 && n < out.length; i++) {
    const delta = enrouler(hv - h), ad = Math.abs(delta), vt = i * dt < j.percee ? vP : vS;
    let v = vt;
    if (s < 0.4) h = hv;
    else {
      if (ad > Math.PI / 2) v = Math.min(vt, 0.5 * s); else if (ad > Math.PI / 4) v = vt * (1 - (0.35 * (ad - Math.PI / 4)) / (Math.PI / 4));
      const m = Math.min(C.lacetMax, om / Math.max(0.1, s)); h += clamp(delta, -m * dt, m * dt);
    }
    const s1 = s < v ? Math.min(v, s + vif * (s < 1.4 ? premier : 1) * Math.max(0.15, 1 - s / (1.08 * v)) * dt) : Math.max(v, s - ralentir(s, v, ad) * K.frein * dt);
    a += ((s1 - s) / dt - a) * kA; s = s1; x += sin(h) * s * dt; z += cos(h) * s * dt;
    let f = cadence(s, true);
    if (a > 2.5 && s < 5.6) f += (Math.max(f, APPUIS.depart) - f) * clamp((a - 2.5) / 3, 0, 1);
    else if (a < -5 && s > 0.9) f += (Math.max(f, APPUIS.frein) - f) * clamp((-a - 5) / 5, 0, 1);
    for (let p = 0; p < 2; p++) {
      const q = phaseDe(ph, p), w = q + dt * f;
      if (w < xv || (q >= xv && w < xv + 1)) continue;
      // (où il en est à cet instant du pas, pas à la fin du pas)
      const u = clamp((xv - q + (q >= xv ? 1 : 0)) / (dt * f), 0, 1), r = (1 - u) * s * dt, o = out[n++];
      o.t = (i - 1 + u) * dt; o.pied = p; o.x = x - sin(h) * r; o.z = z - cos(h) * r; o.h = h; o.s = s;
      if (n >= out.length) break;
    }
    ph = (ph + dt * f) % 2;
  }
  return n;
}

// ── un joueur ──
export function creerCorps(i, e, role) {
  const gardien = role === 'G';
  return {
    i, e, role, gardien, m: gardien ? C.masseGardien : C.masse,
    p: { x: 0, z: 0 }, v: { x: 0, z: 0 }, cap: 0,
    mode: 'loco',          // loco | frein | pivot | geste | sol | releve
    g: null,               // le geste en cours (voir lancerGeste)
    cible: 0,              // direction visée pendant un freinage avant pivot
    phase: 0,              // foulée, [0 ; 2)
    immobile: 0, coupeP: -1, coupeE: 0, pasF: 0, // (22/12) arrêté depuis (s) ; la coupe en cours : le pied à planter (-1 : aucune), planté ou pas
    ax: 0, az: 0,          // (29/12) l'accélération que lui donnent ses appuis (m/s², repère du jeu) : peser
    courbe: 0, capV: 0,    // (23/12) à quelle vitesse sa course s'incurve, son corps se tourne (rad/s) : CORPS.souple
    auJeu: false, suitJeu: false, // (26/12) sans hâte, il se tient face au jeu ; la balle est sortie de son angle, son corps la suit : CORPS.calme
    gCote: 0, gLat: 0, gX: 0, gZ: 0, gA: 11, gFrein: 0, gPas: 0, cad: 0, // (22/12) en garde (garde.js) : son côté ouvert, où il va, la vitesse qu'il veut, ce qu'il y met, son pas de freinage
    d: 0,                  // déséquilibre
    aLong: 0, aLat: 0,     // accélérations (m/s²), filtrées, pour le buste et le roulis
    solT: 0,               // temps passé au sol
    recup: 0,              // ne peut plus toucher la balle pendant ce temps (s)
    suit: 0,               // (24/12) à quelle vitesse au moins il court derrière la balle qu'il vient de pousser (gestes.js, suivre)
    rattrape: 0,           // (24/12) il court sur la balle qu'il veut frapper, il ne la conduit plus : son allure d'homme sans ballon (en pas ; gestes.js approcher)
    plante: 0,             // planté (après un tacle raté, une roulette subie) : s
    intouchable: 0,
    serre: null, serreQui: null, tasse: null, tasseQui: -1, // (24/12, 25/12) serré exprès contre un autre (son rayon, qui), et ce qu'il en reste quand on le lâche (contacts.js)
    cedeA: -1, cedeT: -9,  // (24/12) qui vient de l'éliminer, et la dernière fois qu'il en était pris : il s'efface devant lui (contacts.js)
    elance: 0,             // (23/12) il vient d'éliminer son défenseur : il repart fort pendant ce temps (s) ; elimine.js
    lit: -9, prisT: -9, reaction: null, // (23/12) face à un dribble : jusqu'à quand il va à la balle, il l'a lu ; quand il s'est fait prendre, et ce qu'il a fait
    usure: 0,              // (23/12) la balle gardée trop longtemps, de 0 à 1 (usure.js)
    k: NEUTRE, souffle: 1, frais: 1, // (22/12) sa façon de jouer (caractere.js), son souffle, ce qu'il lui en reste dans les jambes
    regard: null,          // vers où regarde la tête (x, z), pour le rendu
    int: null,             // l'intention du pas
    pieds: [{ x: 0, z: 0 }, { x: 0, z: 0 }],
  };
}

const tmp = { x: 0, y: 0, z: 0 };

/**
 * Un geste : nom du clip, rythme (taux), root motion appliqué ou non (avec son échelle), et ce qu'il fait (type,
 * données libres). Le temps du clip avance de dt × taux ; le rendu pose le clip à ce temps, sans le laisser avancer seul.
 */
export function lancerGeste(j, nom, { taux = 1, depuis = 0, rm = false, echelle = 1, type = nom, fin = null, finApresImpact = null, donnees = null, impact = null } = {}) {
  j.mode = 'geste';
  j.g = {
    nom, type, t: depuis * duree(nom), debut: depuis * duree(nom), taux, rm, echelle, cap0: j.cap, donnees,
    impact: impact ?? impactDe(nom), fait: false,
    fin: fin ?? duree(nom),
    finApresImpact, // s de jeu après l'impact où le geste rend la main (le reste des clips de passe est trop long)
    age: 0,
    vx0: j.v.x, vz0: j.v.z, // (22/12) la vitesse d'avant : elle rejoint celle du clip en 0,12 s (pasGeste), pas d'un coup
  };
  return j.g;
}

/** Fin d'un geste : retour à la course (la vitesse reste celle du moment), du pied où le geste le laisse. */
export function finirGeste(j) {
  if (j.g?.donnees?.plan) j.phase = phaseFigure(j.g.donnees.F, j.g.donnees.c, j.g.t);
  // (22/12 : après un demi-tour en pleine course, le pied qui vient de se poser porte tout le premier pas, l'autre a le temps de monter)
  else if (j.g && estVolte(j.g.nom)) j.phase = (Math.floor(j.phase) + C.volte.reprend + (j.g.nom === 'volte_r' ? 0.5 : 0)) % 2;
  else if (j.g) j.phase = phaseApres(j.g.nom, j.g.t, hypot(j.v.x, j.v.z), j.phase);
  j.g = null;
  // (22/12 : balle au pied, son premier pas suit encore la balle ; le stick retourné pendant un contrôle, il se plantait pour
  // faire demi-tour et elle partait sans lui)
  j.conduit = 1;
  if (j.mode === 'geste') j.mode = 'loco';
}
const pA = { x: 0, y: 0, z: 0 }, pB = { x: 0, y: 0, z: 0 }, pC = { x: 0, y: 0, z: 0 };
const fA = { x: 0, z: 0, cap: 0 }, fB = { x: 0, z: 0, cap: 0 };
/**
 * (21/12) La phase de la foulée qui ressemble le plus à la pose des jambes d'un clip au temps t : les deux pieds aux mêmes
 * places, allant dans le même sens. Avant, la course reprenait à la phase d'avant le geste : un pied qui venait de
 * frapper, loin devant, se retrouvait derrière en 0,1 s.
 */
export function phaseApres(nom, t, s, phase) {
  const c = CLIPS[nom], cy = s < 1.9 && CLIPS.marche ? 'marche' : s < 3.4 ? 'jog' : 'run', C2 = CLIPS[cy];
  if (!c?.pieds || !C2?.appuis?.[0]?.[0]) return phase;
  const cal = C2.appuis[0][0][0], h = 0.05, f = 0.6 + 0.5 * Math.min(1, s / 5);
  let mieux = Infinity, x = phase;
  for (let k = 0; k < 20; k++) {
    let e = 0;
    for (let p = 0; p < 2; p++) {
      piedA(nom, Math.min(t, c.dur), p, pA); piedA(nom, Math.max(0, Math.min(t, c.dur) - h), p, pB);
      const u = (k / 20 + cal) % 1;
      piedA(cy, u * C2.dur, p, pC);
      const dz = pA.z - pC.z * f, dy = pA.y - pC.y;
      const vz = (pA.z - pB.z) / h, y0 = pC.y, z0 = pC.z;
      piedA(cy, ((u + 1 - h / C2.dur) % 1) * C2.dur, p, pC);
      const wz = (z0 - pC.z) / h;
      e += dz * dz + 1.5 * dy * dy + 0.004 * (vz - wz) * (vz - wz) + 0 * y0;
    }
    if (e < mieux) { mieux = e; x = k / 20; }
  }
  // (la foulée de conduite compte deux tours : on garde le tour)
  return (Math.floor(phase) + x) % 2;
}

// ── les chutes et les relevés (bola-app#26) ──
// La chute dépend du contact : poussé de face (en arrière, fall_back), de côté (coup d'épaule, fall_side), par
// derrière (croc-en-jambe, fall_trip, sur le ventre), balayé par un tacle (fall_sweep) ; sans direction, la chute en
// avant lancée (trip, avec son root motion). Le relevé suit la pose au sol : du dos (getup_dos) ou du ventre
// (getup_ventre, à la place de getting_up, 8,6 s joué depuis 72 %).
export const CHUTES = { avant: 'trip', cote: 'fall_side', arriere: 'fall_back', balaye: 'fall_sweep', croc: 'fall_trip' };
const RELEVES = { trip: 'getup_ventre', fall_trip: 'getup_ventre', fall_side: 'getup_dos', fall_back: 'getup_dos', fall_sweep: 'getup_dos' };
// le relevé : depuis (part du clip), rythme, et la part du clip où il est debout (il peut rejouer la balle)
const RELEVE = { getup_dos: { depuis: 0.04, taux: 1.9, debout: 0.5, fin: 0.56 }, getup_ventre: { depuis: 0.05, taux: 1.6, debout: 0.5, fin: 0.72 }, getup: { depuis: 0.72, taux: 1.6, debout: 0.92 } };
// le rythme des chutes sans root motion (la simulation fait glisser le corps) : au sol en 0,7 à 1,1 s
const TAUX_CHUTE = { fall_side: 1.5, fall_back: 1.45, fall_sweep: 1.35, fall_trip: 1.5 };
// (correctifs #26) balayé ou croché, le corps part tout de suite : ces deux clips restent debout près d'une seconde
// avant de basculer (hanches à 0,8 m jusqu'à 1,1 s) ; ils sont pris à partir de 36 % (au sol en ~0,3 s)
const DEPUIS_CHUTE = { fall_sweep: 0.36, fall_trip: 0.36 };
// (correctifs #32, D6 du contrôle du jeu, point 15 « relevé rapide ») la chute s'arrête peu après que les hanches touchent
// le sol (s de clip) : les clips restaient couchés 1,2 s de plus, et une collision gardait le joueur 3,3 s au sol
const FIN_CHUTE = { fall_back: 2.1, fall_side: 1.9, fall_sweep: 1.95, fall_trip: 2.0 };

/** Le genre de chute que donne une poussée (px, pz : la direction où le corps est poussé), dans son repère. */
export function genreChute(j, px, pz) {
  const L = hypot(px, pz);
  if (L < 1e-6) return 'avant';
  const av = (px * sin(j.cap) + pz * cos(j.cap)) / L;
  if (av > 0.5) return hypot(j.v.x, j.v.z) > 2.5 ? 'croc' : 'avant';
  if (av < -0.5) return 'arriere';
  return 'cote';
}

/**
 * La chute : le corps garde son élan (borné, 6 m/s au plus), freine dès le contact et frotte au sol, puis se relève.
 * genre : voir CHUTES. La chute en avant suit le root motion de trip ; les autres clips sont sur place : le corps
 * glisse de sa vitesse, freiné de 4 m/s² puis de 7 m/s² une fois les hanches au sol.
 */
export function tomber(j, genre = 'avant') {
  if (j.mode === 'sol' || j.mode === 'releve') return;
  const nom = CHUTES[genre] && CLIPS[CHUTES[genre]] ? CHUTES[genre] : 'trip';
  const s = hypot(j.v.x, j.v.z);
  const h = s > 0.3 ? atan2(j.v.x, j.v.z) : j.cap;
  // (la vitesse du corps qui tombe ne dépasse jamais celle d'avant le contact plus 0,5 m/s, puis ne fait que baisser)
  if (nom === 'trip') {
    j.cap = h;
    lancerGeste(j, 'trip', { taux: 1.5, rm: true, echelle: clamp(s / 3.4, 0.5, 1.4), type: 'chute', donnees: { vLim: s + 0.5 } });
  } else {
    // (de côté ou en arrière : le corps garde son cap, il est emporté par sa course)
    lancerGeste(j, nom, { taux: TAUX_CHUTE[nom] ?? 1.4, depuis: DEPUIS_CHUTE[nom] ?? 0, fin: FIN_CHUTE[nom] != null ? Math.min(duree(nom), FIN_CHUTE[nom]) : null, type: 'chute', donnees: { vLim: Math.min(6, s + 0.5), glisse: { x: s > 0.3 ? j.v.x / s : 0, z: s > 0.3 ? j.v.z / s : 0 } } });
  }
  j.mode = 'sol';
  j.solT = 0;
  j.d = 0;
  j.recup = 3;
}

/**
 * Le relevé, selon la pose au sol du clip qui finit. (22/12) Le tacle glissé a le sien, dessiné (tacles.js) : dans l'élan de la
 * glissade s'il a eu la balle, par le genou sinon.
 */
export function relever(j, apres, rapide = 1) {
  const D = j.g?.donnees;
  if (D?.F?.vif) {
    const Rl = D.issue === 'prise' ? D.F.vif : D.F.lent;
    lancerGeste(j, apres, { type: 'releve', fin: Rl.duree, donnees: { F: D.F, releve: Rl, c: D.c, v0: Math.min(2.2, hypot(j.v.x, j.v.z)), debout: Rl.debout } });
    j.mode = 'releve';
    return;
  }
  const nom = RELEVES[apres] && CLIPS[RELEVES[apres]] ? RELEVES[apres] : 'getup';
  const r = RELEVE[nom];
  lancerGeste(j, nom, { taux: r.taux * rapide, depuis: r.depuis, type: 'releve', fin: (r.fin ?? 1) * duree(nom), donnees: { debout: r.debout } });
  j.mode = 'releve';
  j.v.x = 0; j.v.z = 0;
}

/**
 * (31/12) La balle vient de le taper : vers où elle le pousse (le changement de sa vitesse, dvx, dvy, dvz), à quelle hauteur, de quelle
 * force (0 à 1). Rien que pour le dessin (rendu/encaisse.js) : ni la balle, ni sa course n'en savent rien.
 */
export const TAPE = { des: 2, plein: 22, repos: 0.6 }; // m/s : en dessous, il ne sent rien ; au-dessus, tout ce qu'il a ; deux coups de suite n'en font qu'un (s)
export function taper(m, j, dvx, dvy, dvz, b) {
  const L = hypot(dvx, dvz), v = hypot(L, dvy);
  if (v < TAPE.des || !(L > 0.5) || (j.tape && m.t - j.tape.t < TAPE.repos)) return;
  // (vr : de quel côté de son axe elle tape, m : elle le fait tourner ; + vers sa gauche)
  j.tape = { t: m.t, x: dvx / L, z: dvz / L, y: b.p.y, vr: ((b.p.z - j.p.z) * dvx - (b.p.x - j.p.x) * dvz) / L, f: Math.min(1, (v - TAPE.des) / (TAPE.plein - TAPE.des)) };
}
/**
 * Trébucher (déséquilibre sans chute) : le déséquilibre en course de shove_reaction (le corps part en avant, se
 * rattrape sur ses appuis, reste debout), à la vitesse d'avant le contact au plus, puis la course reprend.
 */
export function trebucher(j) {
  if (j.mode !== 'loco') return;
  const s = hypot(j.v.x, j.v.z);
  // (22/12 : il part du côté de sa course, un quart de tour au plus ; arrêté net par le choc, il lui restait 0,5 m/s dans
  // n'importe quel sens et son corps se retournait d'un coup, jusqu'à 145° en une image)
  if (s > 1.2) { const e = enrouler(atan2(j.v.x, j.v.z) - j.cap); if (Math.abs(e) < 1.6) j.cap = enrouler(j.cap + clamp(e, -0.4, 0.4)); }
  const nom = CLIPS.stagger ? 'stagger' : 'trip';
  if (nom === 'trip') lancerGeste(j, 'trip', { taux: 1.6, rm: true, echelle: clamp(s / 3.4, 0.4, 1.1), type: 'trebuche', fin: 0.45 * duree('trip'), donnees: { vLim: s + 0.5 } });
  else {
    // (le clip avance de 2,5 m en 2,4 s : son root motion est mis à l'échelle de la course, 1,1 s de clip à 1,5 fois)
    const fin = 1.1, vClip = Math.max(0.3, racineA('stagger', fin, tmp).z / fin);
    lancerGeste(j, 'stagger', { taux: 1.5, rm: true, echelle: clamp((0.8 * s) / (vClip * 1.5), 0.3, 3), type: 'trebuche', fin, donnees: { vLim: s + 0.5 } });
  }
  j.recup = Math.max(j.recup, 0.5);
}

/**
 * (24/12, Bola : « tout ce qui est fait pas naturel ») Ce qu'il perd par seconde quand il court à s et veut courir à vt, vers un cap écarté de
 * ad : lancé, il lève le pied, sa course retombe en quelques appuis. Il ne plante ses appuis que pour marcher, s'arrêter ou casser sa course.
 * (Avant, de la pointe au trot en un dixième et demi, sans rien changer à sa foulée, quarante fois par minute de jeu.)
 */
export const ralentir = (s, vt, ad) => C.leve + (C.frein - C.leve) * Math.max(clamp((s - vt - 3) / 2.5, 0, 1), clamp((ad - 0.35) / 0.4, 0, 1));

/** À quelle vitesse il veut courir (m/s) ; seul : par lui-même, une fois sa percée finie. */
export function vitesseVoulue(j, it, balle, seul = false) {
  // (l'élan de l'équipe relève la pointe de vitesse : j.elan, posé par le monde à chaque pas)
  // (22/12 : et le joueur a la sienne, un peu moins quand le souffle manque : caractere.js)
  const ke = (1 + ELAN.vitesse * (j.elan ?? 0)) * (j.vite ?? 1) * j.k.vite * j.frais;
  let v = (it.allure * C.vTrot + it.sprint * (C.vSprint - C.vTrot)) * ke;
  if (it.v > 0) return it.v * (1 - 0.5 * clamp(j.d, 0, 1)); // (il va chercher sa balle : gestes.js chasser)
  if (balle && !(j.rattrape > 0)) v = Math.min(v * C.balleV * j.k.vBalle, C.vSprintBalle * ke * j.k.vBalle) * (1 - USURE.vitesse * j.usure); // (23/12 : la balle gardée trop longtemps, usure.js)
  // (la percée : la pointe monte d'un coup, le temps de la poussée)
  if (j.percee > 0 && !seul) v = Math.max(v, balle ? ELAN.percee.vBalle : ELAN.percee.v);
  if (j.elance > 0 && balle && it.allure > 0.6 && !seul) v = Math.max(v, ELANCE.v * j.k.vBalle);
  if (j.suit > 0 && balle && !seul) v = Math.max(v, Math.min(j.suit, C.vSprintBalle * ke * j.k.vBalle)); // (24/12 : sa balle file devant ; gestes.js, suivre)
  if (it.contenir) v = Math.min(v, C.vChasse);
  else if (it.recule) v = Math.min(v, C.calme.reste); // (26/12)
  if (it.protege) v = Math.min(v, C.vProtege);
  if (j.plante > 0) v = Math.min(v, 0.6);
  // (bola-app#26, lot 2) tenu par le maillot (ou en train de tenir) : 15 % d'allure en moins
  if (j.tireF > 0) v *= 1 - DUELS.tirage.frein;
  return v * (1 - 0.5 * clamp(j.d, 0, 1));
}

/** j.cdU (la direction voulue à la dernière touche de conduite) quand cette touche était pour s'arrêter. */
export const ARRETE = 99;
/** La direction voulue h (null : s'arrêter) a changé depuis la dernière touche : la balle, elle, file toujours comme avant. */
export function balleIgnore(j, h) {
  if (h == null) return j.cdU !== ARRETE;
  return j.cdU == null || j.cdU === ARRETE || Math.abs(enrouler(h - j.cdU)) > JEU.conduite.change;
}

/**
 * (21/12) Le côté d'un demi-tour (+1 : par sa gauche, planté sur le pied droit ; -1 : par sa droite, sur le gauche) : celui
 * dont le pied sera en l'air, à mi-course, quand le freinage finira ; loin du demi-tour exact, plutôt le chemin le plus court.
 */
export function cotePivot(j, delta, s, balle) {
  const K = tourDe(j, balle), av = cadence(s, balle) * Math.max(0, (s - K.entree) / K.frein);
  let mieux = Infinity, cote = 1;
  for (let c = -1; c < 2; c += 2) {
    let e = 0.55 - (j.phase - (c > 0 ? 0.5 : 0)) - av; e -= Math.floor(e + 0.5);
    const long = delta * c > 0 ? Math.abs(delta) : TAU - Math.abs(delta), k = Math.abs(e) + Math.max(0, long - Math.PI) * 1.2;
    if (k < mieux) { mieux = k; cote = c; }
  }
  return cote;
}

/** (22/12) Le demi-tour en pleine course : son clip, et combien de tours de foulée avant que le pied d'appel soit à sa place. */
const estVolte = (nom) => nom === 'volte_l' || nom === 'volte_r';
const attenteVolte = (j, cote) => { const e = C.volte.phase - (j.phase - (cote > 0 ? 0 : 0.5)); return e - Math.floor(e + C.volte.tol); };
/** Son côté : celui dont le pied d'appel arrive le plus tôt, et le chemin le plus court. */
function coteVolte(j, delta) {
  let mieux = Infinity, cote = 1;
  for (let c = -1; c < 2; c += 2) {
    const long = delta * c > 0 ? Math.abs(delta) : TAU - Math.abs(delta), k = Math.max(0, attenteVolte(j, c)) + Math.max(0, long - Math.PI) * 0.6;
    if (k < mieux) { mieux = k; cote = c; }
  }
  return cote;
}
/** L'allure d'un pivot à la part u du clip : k > 0, l'élan qui reste (part de l'entrée) ; k < 0, la relance (part de la sortie). */
function allurePivot(u, volte) {
  const mort = volte ? C.volte.mort : C.pivotMort, tient = volte ? C.volte.tient : 0;
  if (u < mort) { const x = Math.max(0, (u - tient) / (mort - tient)); return volte ? 1 - x * (0.85 + 0.15 * x) : 1 - x; }
  // (22/12 : la relance pousse d'abord fort, sur le pied planté ; avant, elle poussait de plus en plus fort jusqu'au bout)
  const k = (u - mort) / (1 - mort);
  return -k * (1.35 - 0.35 * k);
}
/** Où sera le corps dans h s s'il finit ce qu'il fait : tout droit, à la même vitesse ; en freinant, moins loin ; en pivot, retourné. */
export function corpsApres(j, h, out) {
  out.x = j.p.x + j.v.x * h; out.z = j.p.z + j.v.z * h;
  if (j.mode === 'frein') {
    const K = j.frT ?? VIF, s = hypot(j.v.x, j.v.z), t = Math.min(h, Math.max(0, s - K.entree) / K.frein), k = s > 0.1 ? (0.5 * K.frein * t * t + K.frein * t * (h - t)) / s : 0;
    out.x -= j.v.x * k; out.z -= j.v.z * k;
  } else if (j.mode === 'pivot' && j.g) {
    const g = j.g, D = g.donnees, n = 6, dt = h / n, volte = estVolte(g.nom);
    out.x = j.p.x; out.z = j.p.z;
    for (let i = 0; i < n; i++) {
      const k = allurePivot(Math.min(1, (g.t + (i + 0.5) * dt * g.taux) / g.fin), volte), s = (k > 0 ? D.s0 * k : -D.sortie * k) * dt, a = k > 0 ? D.h0 : D.cible;
      out.x += sin(a) * s; out.z += cos(a) * s;
    }
  }
  return out;
}

/**
 * (23/12) À quelle vitesse il se tourne quand il lui reste l'angle a à faire (rad/s, max au plus) : il freine assez tôt pour ne pas
 * dépasser, avec la moitié de ce que son corps peut (acc), puis de moins en moins (raide).
 */
const virage = (a, max, acc, raide = C.souple.raide) => { const b = Math.abs(a); return Math.sign(a) * Math.min(max, b * raide, Math.sqrt(acc * b)); };
/** (30/12, le soir) De quel élan sa course tourne vers a (1/s) : en plein jeu, un petit écart se rattrape en arrondi, un vrai virage, net. */
const arrondir = (a, it) => { const S = C.souple, r = it.arrondi ? S.arrondi[it.vaBalle ? 1 : 0] : S.raide; return r + (S.raide - r) * clamp((Math.abs(a) - S.net[0]) / (S.net[1] - S.net[0]), 0, 1); };

/** (24/12) Son corps et sa course font plus que cet angle (rad) : il va de côté ou en arrière, face au jeu. */
const DE_DOS = 1.2;
/**
 * (24/12) Il reculait ou glissait face au jeu (il sort de sa garde) et veut aller ailleurs : ses jambes freinent et poussent tout droit
 * de l'une à l'autre. Il passait par le demi-tour d'un coureur : son corps se retournait d'un coup vers sa course (jusqu'à 130° en une
 * image), puis pivotait sur place pour revenir là où il regardait déjà. Rend sa vitesse.
 */
function repartir(j, hv, vc, acc, dt) {
  const dx = sin(hv) * vc - j.v.x, dz = cos(hv) * vc - j.v.z, d = hypot(dx, dz), s = hypot(j.v.x, j.v.z);
  if (d < 1e-6) return s;
  // (il plante le pied pour freiner ; l'élan perdu, celui que tient une main repart fort, comme de l'arrêt)
  const contre = s > 0.05 ? clamp(-(dx * j.v.x + dz * j.v.z) / (d * s), 0, 1) : 0, pousse = j.heurt > 0 ? C.heurt.a : s < 1.4 && (j.int?.stickHumain ?? 0) > 0.5 ? 2.4 : 1;
  const k = Math.min(1, (Math.min((C.freinPlante * contre + C.a0 * j.k.vif * pousse * (1 - contre)) * acc, j.int?.souple ? APPUI.mou[0] * d + APPUI.mou[1] : 99) * dt) / d);
  j.v.x += dx * k; j.v.z += dz * k;
  return hypot(j.v.x, j.v.z);
}

/**
 * (26/12) Sans hâte, il se tient face au jeu (CORPS.calme) : à quelle vitesse son corps veut tourner (rad/s), la balle en r, s'il marche
 * vers hv (null : arrêté). Elle sort de son angle : il se tourne vers elle, jusqu'aux trois quarts. Elle y est : il s'oriente à peine,
 * vers elle, ou de biais vers là où il va ; si c'est derrière lui, il recule (entre les deux, ce qui le tourne le moins).
 */
function tourAuJeu(j, r, hv) {
  const K = C.calme, hb = atan2(r.x - j.p.x, r.z - j.p.z), e = enrouler(hb - j.cap), l = Math.abs(e), pres = j.int?.enFace;
  // (29/12) il vient prendre quelqu'un dans ses bras (it.enFace, rad) : il se tourne vers lui pour de bon, à cet angle près. Resté de biais
  // comme celui qui suit le jeu, il arrivait en crabe, freinait de côté, et plantait son pied sur celui du buteur
  if (pres != null) { j.suitJeu = l > pres; return virage(l > pres ? e - Math.sign(e) * pres : 0, K.cap, K.accCap); }
  if (l > K.sort) j.suitJeu = true; else if (l < K.rentre + 0.07) j.suitJeu = false;
  if (j.suitJeu) return virage(e - Math.sign(e) * K.rentre, K.cap, K.accCap);
  if (hv == null) return virage(e, K.glisse[0], K.accCap);
  const a = enrouler(hv - hb), biais = clamp(a, -K.rentre, K.rentre), d = Math.abs(a);
  return virage(d < K.derriere[0] || (d < K.derriere[1] && Math.abs(e + biais) < l) ? e + biais : e, K.glisse[1], K.accCap);
}

/**
 * La locomotion d'un pas : l'intention devient une vitesse et un cap, dans les limites du corps.
 * balle : le joueur conduit la balle (pénalités).
 */
export function pasCorps(j, dt, balle) {
  // (21/12 : la balle est trop loin de son pied pour tourner ou s'arrêter avec elle, il va d'abord la chercher ; gestes.js
  // chasser, un pas à la fois)
  const va = balle && j.chasse > 0, conduit = balle && j.conduit > 0;
  if (j.chasse > 0) j.chasse--;
  if (j.conduit > 0) j.conduit--;
  if (j.rattrape > 0) j.rattrape--;
  if (!balle) j.suit = 0;
  const autour = j.autour > 0; if (autour) j.autour--;
  const it = va ? j.ch : j.int;
  const vx0 = j.v.x, vz0 = j.v.z;
  j.recup = Math.max(0, j.recup - dt);
  j.plante = Math.max(0, j.plante - dt);
  j.intouchable = Math.max(0, j.intouchable - dt);
  if (j.percee > 0) j.percee = Math.max(0, j.percee - dt);
  if (j.elance > 0 && j.mode === 'loco') j.elance = balle ? Math.max(0, j.elance - dt) : 0; // (le temps court une fois son geste fini)
  if (j.tireF > 0) { j.tireF = Math.max(0, j.tireF - dt); if (j.tireF === 0) j.tirePar = null; }
  if (j.leve > 0) j.leve = Math.max(0, j.leve - dt); // (lot 2) vient de se relever : il se dégage seul des autres
  j.d = Math.max(0, j.d - C.retourDes * dt);
  if (j.heurt > 0) j.heurt = Math.max(0, j.heurt - dt);

  if (j.mode === 'geste' || j.mode === 'sol' || j.mode === 'releve' || j.mode === 'pivot') pasGeste(j, dt);
  else {
    let s = hypot(j.v.x, j.v.z);
    let h = s > 0.05 ? atan2(j.v.x, j.v.z) : j.cap;
    const veut = !!it && !!(it.dx || it.dz) && it.allure > 0.02;
    const vc = veut ? vitesseVoulue(j, it, balle) : 0;
    const accF = 1 - 0.6 * clamp(j.d, 0, 1);
    const aLat = C.aLat * (balle ? C.balleLat : 1) * accF;
    const S = C.souple, K = C.calme, souple = !balle && !j.gardien && !!it?.souple, h0 = h, s0 = s, suivi = j.courbe; let face = null;
    // (26/12) sans hâte, il se tient face au jeu : arrêté, à petits pas ou à reculons (CORPS.calme)
    const calme = souple && !!it.calme && !it.contenir && !it.protege, jeu = j.auJeu = calme && !!it.regard && s < 4.2 && (!veut || it.recule || vc < (j.auJeu ? K.reste : K.part));
    j.courbe = 0;
    if (conduit && !va && j.mode === 'loco' && s > 0.35 && balleIgnore(j, veut ? atan2(it.dx, it.dz) : null)) {
      // (21/12) le stick vient de changer, la balle ne le sait pas encore : ce pas-ci, il court comme au précédent
      // (gestes.js décide au même pas : il va la chercher, ou son pied la tourne)
    } else if (j.mode === 'frein') {
      // freinage planté avant le pivot
      // (22/12 : assez lancé, et le pied d'appel à sa place : le demi-tour en pleine course)
      const volte = j.volte && s >= C.volte.v && !balle, attente = volte ? attenteVolte(j, j.pivotCote ?? 1) : 1;
      if (volte && attente <= C.volte.tol) {
        const cote = j.pivotCote ?? 1, dd = enrouler(j.cible - h), tour = dd * cote > 0 ? dd : dd + cote * TAU;
        const g = lancerGeste(j, cote > 0 ? 'volte_l' : 'volte_r', { taux: (j.frT ?? VIF).volte, type: 'pivot', donnees: { s0: s, h0: h, tour, cible: j.cible, sortie: Math.min(C.pivotSortie, vc || C.pivotSortie) } });
        j.mode = 'pivot'; g.cap0 = h; j.cap = h; j.volte = false;
        s = 0;
      } else s = Math.max(0, s - (j.frT ?? VIF).frein * dt);
      if (j.mode === 'pivot') { /* (sa vitesse est celle du geste, dès le prochain pas) */ } else if (volte) {
        j.v.x = sin(h) * s; j.v.z = cos(h) * s; j.cap = h;
        j.rythme = 0.3; // (il presse son dernier pas pour la prendre)
      } else if (s <= (j.frT ?? VIF).entree) {
        j.v.x = sin(h) * s; j.v.z = cos(h) * s;
        j.cap = h;
        // (21/12) il tourne du côté du pied qu'il plante : le gauche pour tourner à droite (turn180), le droit pour tourner
        // à gauche (son miroir) ; tour : de combien il tourne, vers sa gauche si positif
        const cote = j.pivotCote ?? 1, dd = enrouler(j.cible - h), tour = dd * cote > 0 ? dd : dd + cote * TAU;
        const g = lancerGeste(j, cote < 0 || !CLIPS.turn180_l ? 'turn180' : 'turn180_l', { taux: (j.frT ?? VIF).taux, type: 'pivot', donnees: { s0: s, h0: h, tour, cible: j.cible, sortie: Math.min(C.pivotSortie, vc || C.pivotSortie) } });
        j.mode = 'pivot';
        g.cap0 = h;
      } else {
        j.v.x = sin(h) * s; j.v.z = cos(h) * s; j.cap = h;
        // (ses derniers pas se règlent sur l'appui : au pivot, le pied à planter doit être en l'air, à mi-course)
        const K = j.frT ?? VIF, t = (s - K.entree) / K.frein, x = 0.55 - (j.phase - ((j.pivotCote ?? 1) > 0 ? 0.5 : 0)) - cadence(s, balle) * t, e = x - Math.floor(x + 0.5);
        j.rythme = clamp(e / Math.max(0.05, cadence(s, balle) * t), -0.35, 0.5);
      }
    } else if (j.percee > 0 && j.perceeV > 0) {
      // (22/12) la poussée de la percée (monde.js) : ses jambes y mettent cinq images
      const hp = atan2(j.perceeX, j.perceeZ), om = Math.min(C.lacetMax, (2 * aLat) / Math.max(0.1, s));
      h = s < 0.4 ? hp : h + clamp(enrouler(hp - h), -om * dt, om * dt);
      s = Math.min(j.perceeV, s + ELAN.percee.a * dt);
      if (s >= j.perceeV - 1e-6) j.perceeV = 0;
      j.v.x = sin(h) * s; j.v.z = cos(h) * s;
    } else if (enGarde(j, balle)) {
      // (22/12) face au porteur, bas sur ses jambes : il glisse vers où il veut, d'où qu'il vienne (garde.js)
      j.coupeP = -1;
      s = pasGarde(j, veut ? (autour ? j.autourH : atan2(it.dx, it.dz)) : null, vc, accF, APPUIS.repos, dt);
    } else if (!veut) {
      j.coupeP = -1;
      // (22/12 : le stick lâché, il s'arrête net ; un joueur sans maître, qui regarde le jeu, finit sa course en deux appuis)
      s = Math.max(0, s - Math.min(it?.regard && !balle && !j.gardien ? C.freinIA : balle ? C.frein * porteDe(j).frein : C.frein, souple ? APPUI.mou[0] * s + APPUI.mou[1] : 99) * dt);
      j.v.x = sin(h) * s; j.v.z = cos(h) * s;
    } else {
      // (22/12 : quelqu'un sur son chemin, il le contourne ; contacts.js)
      const hv = autour ? j.autourH : atan2(it.dx, it.dz);
      const delta = enrouler(hv - h);
      const ad = Math.abs(delta), doux = souple && it.doux ? S.doux : 1; // (23/12) sans hâte, il se lance et freine en douceur (sim/ia.js, POSTE)
      const dedos = !balle && !j.gardien && !it.protege && s >= 0.4 && Math.abs(enrouler(h - j.cap)) > DE_DOS;
      if (jeu) {
        // (il marche où il veut, face au jeu : ses jambes freinent et poussent tout droit)
        j.coupeP = -1; if (s < 0.4 && j.immobile > APPUIS.repos) premierPas(j, hv);
        s = repartir(j, hv, vc, accF * doux, dt);
      } else if ((dedos && ad > 0.6) || (calme && s >= 0.4 && ad > 1.9)) { j.coupeP = -1; if (Math.abs(enrouler(hv - j.cap)) < 2.2) face = hv; s = repartir(j, hv, vc, accF, dt); }
      else if (!va && !it.contenir && !it.protege && s > C.pivotVitesse && ad > (150 * Math.PI) / 180) {
        j.mode = 'frein'; j.frT = tourDe(j, balle);
        j.cible = hv;
        // (le temps d'attendre son pied d'appel en freinant, il doit encore être lancé)
        j.volte = !balle && !j.gardien && s >= C.volte.v && !!CLIPS.volte_l && !!CLIPS.volte_r;
        if (j.volte) { j.pivotCote = coteVolte(j, enrouler(hv - h)); j.volte = s - (j.frT.frein * Math.max(0, attenteVolte(j, j.pivotCote))) / (1.3 * cadence(s, balle)) >= C.volte.v; }
        if (!j.volte) j.pivotCote = cotePivot(j, enrouler(hv - h), s, balle);
      } else {
        const porte = balle ? porteDe(j) : TIENT; let vt = vc, freinage = j.gardien ? C.frein : -1;
        if (s < 0.4) {
          h = hv; // au départ arrêté : on part dans la direction voulue
          if (j.immobile > APPUIS.repos && !balle && !j.gardien) premierPas(j, hv);
        } else {
          if (balle || j.gardien || (j.coupeP >= 0 && !j.coupeE && ad < 0.15)) j.coupeP = -1;
          else if (j.coupeP < 0 && s > APPUIS.coupe && ad > APPUIS.angle) { j.coupeP = delta > 0 ? 1 : 0; j.coupeE = 0; }
          if (ad > Math.PI / 2) { vt = Math.min(vc, 0.5 * s); freinage = C.freinPlante * porte.frein; }
          else if (ad > Math.PI / 4) vt = vc * (1 - (0.35 * (ad - Math.PI / 4)) / (Math.PI / 4));
          if (souple) {
            const om = Math.min(S.course, (aLat * (it.vaBalle ? S.vif : calme ? S.lat * K.lat : S.lat)) / Math.max(0.1, s));
            j.courbe = suivi + clamp(virage(delta, om, S.accCourse, arrondir(delta, it)) - suivi, -S.accCourse * dt, S.accCourse * dt);
            h += j.courbe * dt;
          } else {
            const om = Math.min(C.lacetMax, (aLat * porte.cote) / Math.max(0.1, s));
            h += clamp(delta, -om * dt, om * dt);
          }
          // (parti dos à sa course, il se tourne avant de se lancer)
          if (souple && s < 4) { const dos = Math.abs(enrouler(h - j.cap)); if (dos > 0.7) vt *= 1 - 0.75 * Math.min(1, (dos - 0.7) / 1.7); }
        }
        // (correctifs #32, D10 du contrôle du jeu) le premier appui d'un départ arrêté, quand un humain pousse lui-même le
        // stick, pousse fort (2,4 fois l'accélération jusqu'à 1,4 m/s) : le corps bouge de 3 cm dès la 3e image au lieu de la
        // 5e ; l'élan d'ensemble ne change presque pas ; l'IA et les courses automatiques (au-devant d'une passe) gardent le
        // leur
        // (le petit pont passé, il jaillit : sim/pont.js)
        const premier = s < 1.4 && vt > 2 && (it.stickHumain ?? 0) > 0.5 ? 2.4 : j.pont ? 1.7 : 1;
        if (s < vt) s = Math.min(vt, s + C.a0 * doux * porte.pousse * j.k.vif * (j.heurt > 0 ? C.heurt.a : premier) * accF * Math.max(0.15, 1 - s / (1.08 * vt)) * dt);
        else s = Math.max(vt, s - Math.min((freinage < 0 ? ralentir(s, vt, ad) * porte.frein : freinage) * doux, souple ? APPUI.mou[0] * (s - vt) + APPUI.mou[1] : 99) * dt);
        j.v.x = sin(h) * s; j.v.z = cos(h) * s;
      }
    }
    if (souple && j.mode === 'loco') { j.pese = true; peser(j, vx0, vz0, enGarde(j, balle) ? APPUI.garde : calme ? sansHate(it.hate) : it.presse ? APPUI.vif : APPUI.seul, dt); }
    // le cap : face à la course, ou au regard voulu quand on contient, protège ou piétine
    if (j.mode === 'loco') {
      const sp = hypot(j.v.x, j.v.z);
      let capVoulu = j.cap;
      const r = it?.regard;
      // (22/12) il s'arrête et le jeu est ailleurs : il ouvre les hanches vers lui en freinant, et finit de côté sur ses appuis ;
      // avant, il s'arrêtait dans l'axe de sa course, puis pivotait d'un bloc
      // (23/12 : et à petits pas, il reste face au jeu)
      const finit = !jeu && !!r && (sp >= 0.6 || (souple && veut)) && sp < 4.2 && !balle && !j.gardien && !it.contenir && !it.protege && (!veut || vc < (souple ? 2 : 1.6));
      if (it?.protege) capVoulu = j.bq ? j.bq.cap : j.cap; // (22/12) de profil, le corps entre l'autre et la balle (bouclier.js)
      else if (it?.contenir && r) capVoulu = atan2(r.x - j.p.x, r.z - j.p.z);
      else if (souple && veut && !finit) {
        // (23/12) il part : son corps se tourne vers où il va, pas vers ce qui lui reste d'élan ; lancé, il suit sa course
        const hv = autour ? j.autourH : atan2(it.dx, it.dz), u = clamp((sp - 0.8) / 1.6, 0, 1);
        capVoulu = u > 0 ? enrouler(hv + u * enrouler(atan2(j.v.x, j.v.z) - hv)) : hv;
      } else if ((sp < 0.6 || finit) && r) capVoulu = atan2(r.x - j.p.x, r.z - j.p.z);
      else if (sp >= 0.6) {
        capVoulu = atan2(j.v.x, j.v.z);
        // (21/12) il va encore chercher sa balle pour tourner : ses épaules et ses hanches s'ouvrent déjà vers où il ira
        if (va && j.int && (j.int.dx || j.int.dz)) capVoulu = enrouler(capVoulu + clamp(enrouler(atan2(j.int.dx, j.int.dz) - capVoulu), -0.6, 0.6));
      }
      // (22/12) il va frapper : ses pas le mènent à la balle, son corps se tourne déjà vers ce qu'il va faire (gestes.js approcher)
      const tourne = it?.tourne != null && sp < 1.8;
      if (tourne) capVoulu = it.tourne; else if (face != null) capVoulu = face;
      else if (j.ouvre && r && sp < 0.6) capVoulu = enrouler(capVoulu + j.ouvre); // (17/12) le receveur ouvert vers sa suite
      // (22/12) un gardien qui regarde une balle à ses pieds ne tourne pas sur lui-même pour la suivre ; il se tourne à 7 rad/s
      // au plus (il va de côté et en arrière sans se retourner), et sans hâte quand il a la balle en main (it.lacet, gardien.js)
      if (j.gardien && r && it?.contenir && hypot(r.x - j.p.x, r.z - j.p.z) < 0.7) capVoulu = j.cap;
      j.ouvre = 0; // (posé par monde.js à chaque pas de jeu ; jamais gardé d'un pas à l'autre : un tireur de corner restait planté)
      const dc = enrouler(capVoulu - j.cap);
      // en course, le buste suit la course (sinon le pied glisse) ; ailleurs, 6 rad/s au plus
      // (22/12 : arrêté sans balle, il se tourne vers le jeu sans se jeter ; heurté, il reprend d'abord son équilibre)
      const pose = r && sp < 0.6 && !balle && !it.contenir && !it.protege && !(souple && veut);
      const maxc = j.gardien ? it?.lacet ?? C.capGardien : j.heurt > 0 ? C.heurt.cap : tourne ? C.capPlace : it?.protege ? C.capBouclier : finit ? C.capArret : pose ? C.capPlace : sp >= 0.6 && !(it?.contenir || it?.protege) ? Math.max(C.capMax, Math.min(C.lacetMax, aLat / Math.max(0.1, sp)) * 1.5) : C.capMax;
      if (jeu && !tourne) {
        j.capV += clamp(tourAuJeu(j, r, veut ? (autour ? j.autourH : atan2(it.dx, it.dz)) : null) - j.capV, -K.accCap * dt, K.accCap * dt);
        j.cap = enrouler(j.cap + j.capV * dt);
      } else if (souple && !tourne) {
        // (son corps suit sa course : la même courbe, plus ce qu'il lui reste à rattraper ; il freine sa rotation avant d'arriver)
        const suit = sp >= 2 && s0 > 0.4 && !it?.contenir && !it?.protege && !finit ? clamp(enrouler(atan2(j.v.x, j.v.z) - h0) / dt, -S.course, S.course) : 0;
        j.capV += clamp(suit + virage(dc, Math.min(maxc, S.cap), S.accCap) - j.capV, -S.accCap * dt, S.accCap * dt);
        j.cap = enrouler(j.cap + j.capV * dt);
      } else { const av = j.cap; j.cap = enrouler(av + clamp(dc, -maxc * dt, maxc * dt)); j.capV = clamp(enrouler(j.cap - av) / dt, -S.cap, S.cap); }
    } else j.capV = 0;
  } // (un geste en cours : pasGeste)

  j.bloqueT = 0;
  // l'intégration (semi-implicite : vitesse puis position)
  j.p.x += j.v.x * dt; j.p.z += j.v.z * dt;
  // accélérations dans le repère du cap, filtrées (8 Hz) pour le buste et le roulis
  const ax = (j.v.x - vx0) / dt, az = (j.v.z - vz0) / dt;
  const fx = sin(j.cap), fz = cos(j.cap);
  const k = 1 - exp(-dt * 2 * Math.PI * 8 / 2);
  j.aLong += (ax * fx + az * fz - j.aLong) * k;
  j.aLat += (ax * fz - az * fx - j.aLat) * k;
  if (j.pese) j.pese = false; else { j.ax = j.aLong * fx + j.aLat * fz; j.az = j.aLong * fz - j.aLat * fx; }
  // la foulée
  const s = hypot(j.v.x, j.v.z);
  if (j.mode === 'loco' || j.mode === 'frein') {
    // (j.rythme : ses derniers pas réglés sur la balle qui arrive, gestes.js attendreControle ; il ne vaut que pour ce pas)
    // (22/12 : sinon, ce sont les appuis du départ, du freinage ou de la coupe qui la règlent ; j.pasF : la cadence de ce pas, imposée
    // par la touche qui le lance, gestes.js suivreTouche)
    const G = enGarde(j, balle), f = G ? cadenceGarde(s) : cadence(s, balle, s > 0.3 && !balle ? (j.v.x * fx + j.v.z * fz) / s : 1), r = j.rythme ?? 0;
    // (29/12, Bola : « beaucoup plus humaines ») Sa foulée ne change pas de cadence d'un coup : celui qui se met en garde en pleine
    // course passait de 1,6 à 2,8 foulées par seconde en une image, et la jambe en l'air finissait son pas deux fois plus vite, d'un
    // claquement du genou. Elle y vient en CADENCE.suit ; seuls les pas réglés sur une balle (pasF, rythme), ceux du porteur et ceux du
    // gardien restent exacts.
    const veut = (j.pasF > 0 ? j.pasF : r || G || j.gardien || j.mode !== 'loco' ? f * (1 + r) : cadenceAppuis(j, s, f, balle)) + (G && j.gPas > 0 ? presseGarde(j, dt) : 0);
    j.cad = j.pasF > 0 || r || balle || j.gardien || j.mode !== 'loco' || !(j.cad > CADENCE.part) ? veut : j.cad + (veut - j.cad) * (1 - exp(-dt / CADENCE.suit));
    j.phase = (j.phase + dt * j.cad) % 2;
  }
  j.pasF = 0;
  if (j.mode !== 'loco') j.coupeP = -1;
  if (!enGarde(j, balle)) { j.gCote = 0; j.gLat = 0; j.gFrein = 0; j.gPas = 0; }
  j.immobile = s < 0.3 ? j.immobile + dt : 0;
  j.rythme = 0;
}

/** Le raccord d'un geste à la course : au plus long (s), et ceux qui ont le leur. */
const RACCORD = 0.3, SANS_RACCORD = new Set(['chute', 'roulette', 'semelle', 'saut']);
/**
 * (22/12) Un geste qui avance (une frappe, une passe dans la course) prend la vitesse de sa capture sans saut : l'écart avec la
 * course d'avant s'éteint avant le contact, et se rend en route (la jambe d'appui freine plus, puis moins) ; à l'instant du
 * contact, le corps est exactement où la capture l'aurait mis, donc le pied aussi. Avant : de 7,3 à 4,9 m/s en trois images.
 */
function raccorder(g, dt) {
  if (g.rac === undefined) {
    const T = g.impact != null && g.impact > g.debut ? Math.min(RACCORD, (g.impact - g.debut) / g.taux) : 0.16;
    if (SANS_RACCORD.has(g.type) || T < 0.03) g.rac = null;
    else g.rac = { T, t: 0, x: g.vx0 - tmp.x, z: g.vz0 - tmp.z };
  }
  const R = g.rac;
  if (!R || R.t >= R.T) return;
  // (u (1 − u)² : part de l'écart au début, nul au bout)
  const u0 = R.t / R.T; R.t += dt; const u1 = Math.min(1, R.t / R.T), k = (R.T * (u1 * (1 - u1) * (1 - u1) - u0 * (1 - u0) * (1 - u0))) / dt;
  tmp.x += R.x * k; tmp.z += R.z * k;
}

/**
 * Un autre corps devant (contacts.js) : le geste ne le traverse pas ; il s'en approche de moins en moins vite (22/12 : il
 * s'arrêtait dessus, repartait et s'arrêtait encore, soixante fois par seconde).
 */
function retenir(j) {
  if (!(j.bloqueT > 0)) return;
  const B = j.bloque, vn = j.v.x * B.x + j.v.z * B.z - B.v;
  if (vn > 0) { j.v.x -= vn * B.x; j.v.z -= vn * B.z; }
}

/** Avance le geste en cours (et la chute, le relevé, le pivot). */
function pasGeste(j, dt) {
  const g = j.g;
  if (!g) { j.mode = 'loco'; return; }
  g.age += dt;
  // (g.gel : la frappe tenue armée du mode histoire, aventure/balade.js ; le clip ne bouge plus, le corps se plante. En match,
  // un court instant seulement, à l'arrêt : gestes.js pasFrappe)
  if (!g.gel) g.t += dt * g.taux;
  if (g.rm && !g.gel) {
    vitesseRacine(g.nom, g.t, tmp);
    versMonde(g.cap0, tmp.x * g.taux * g.echelle, tmp.z * g.taux * g.echelle, tmp);
    raccorder(g, dt);
    if (g.age < 0.12 && (g.type === 'roulette' || g.type === 'semelle' || g.type === 'saut')) { const f = g.age / 0.12; tmp.x = g.vx0 + (tmp.x - g.vx0) * f; tmp.z = g.vz0 + (tmp.z - g.vz0) * f; }
    j.v.x = tmp.x; j.v.z = tmp.z;
    // une chute (ou un trébuchement) : bornée à la vitesse d'avant le contact (+ 1 m/s), et jamais de réaccélération
    const lim = g.donnees?.vLim;
    if (lim != null) {
      const sv = hypot(j.v.x, j.v.z);
      if (sv > lim) { j.v.x *= lim / sv; j.v.z *= lim / sv; }
      // (le corps qui tombe freine dès le contact : 4 m/s², puis le frottement au sol ; il ne glisse plus en plongeon)
      g.donnees.vLim = Math.max(0, Math.min(lim, sv) - 4 * dt);
    }
    // un autre corps devant (contacts.js) : le geste ne passe pas au travers
    retenir(j);
  } else if (g.donnees?.glisse) {
    // une chute (ou une glissade de tacle) sans root motion : le corps file dans sa direction, freiné de 4 m/s², de
    // 7 m/s² (5 pour la glissade, sur le dos) une fois les hanches au sol ; jamais de réaccélération
    const G = g.donnees.glisse, auSol = hancheDe(g) < (g.type === 'tacle' ? 0.55 : 0.4); // (en tacle, la jambe et la main freinent déjà)
    const R = g.donnees.raccord;
    if (R && g.t < R.T) {
      // (22/12) il se jette : la course tourne et s'allonge vers la glissade en quelques images (sim/tacles.js, lancerGlisse)
      const u = g.t / R.T, k = (1 - u) * (1 - u), a = R.h + R.d * k, v = Math.max(0, g.donnees.v0 - 4 * g.t) + R.dv * k;
      j.v.x = sin(a) * v; j.v.z = cos(a) * v; j.cap = enrouler(R.h + R.dc * k);
      g.donnees.vLim = Math.max(v, g.donnees.v0 - 4 * g.t);
    } else {
      const sv = Math.max(0, Math.min(g.donnees.vLim, hypot(j.v.x, j.v.z)) - (auSol ? (g.type === 'tacle' ? C.freinGlissade : 7) : 4) * dt);
      g.donnees.vLim = sv;
      j.v.x = G.x * sv; j.v.z = G.z * sv;
      if (R) j.cap = R.h;
    }
    // (une chute ne passe pas à travers un corps debout ; la glissade du tacle, elle, passe dessous : ce sont ses
    // jambes qui touchent, contacts.js)
    if (g.type !== 'tacle') retenir(j);
  } else if (g.donnees?.plan) {
    // (22/12) un dribble (figures.js), un coup de pied (frappes.js) ou un tacle debout (tacles.js) dessiné à la main : le corps
    // suit son trajet, écrit avec les pieds et le ballon
    // (la touche encore tenue, à l'arrêt : la jambe attend derrière, le corps finit de se poser ; gestes.js pasFrappe)
    if (g.gel) { const q = Math.max(0, 1 - 14 * dt); j.v.x *= q; j.v.z *= q; }
    else {
      const D = g.donnees, t1 = Math.min(g.t, g.fin), t0 = Math.max(0, t1 - dt * g.taux);
      auPlan(D.plan, t0, fA); auPlan(D.plan, t1, fB);
      versMonde(D.h0, (D.c * (fB.x - fA.x)) / dt, (fB.z - fA.z) / dt, tmp);
      j.v.x = tmp.x; j.v.z = tmp.z;
      const u = Math.min(1, t1 / 0.16);
      j.cap = enrouler(D.h0 + D.c * fB.cap + D.dcap * (1 - u * u * (3 - 2 * u)));
      // (22/12) le ciseau, le retourné, la tête plongeante (reprises.js) : retombé, il est au sol, il glisse, puis il se relève
      if (D.tombe != null && g.t >= D.tombe && j.mode === 'geste') { j.mode = 'sol'; j.solT = 0; j.recup = 3; }
    }
    retenir(j);
  } else if (g.type === 'pivot') {
    // le pivot : l'élan meurt sur l'appui planté devant, le corps se retourne au-dessus, puis repart (21/12 : dans la
    // direction voulue ; le rythme de la capture, dont la racine freine puis repart sans jamais s'arrêter net)
    const u = clamp(g.t / duree(g.nom), 0, 1), s0 = g.donnees.s0, h0 = g.donnees.h0;
    // (la courbe du lacet, lue sur le clip qui tourne à droite, 0 → -π ; son miroir tourne pareil, de l'autre côté)
    const volte = estVolte(g.nom), T = volte ? CLIPS.volte_l.turn : CLIPS.turn180?.turn;
    const part = !T ? u : volte ? echantillon(T, T.length, 1, 0, u, 1) / T[T.length - 1] : -echantillon(T, T.length, 1, 0, u, 1) / Math.PI;
    j.cap = enrouler(g.cap0 + (g.donnees.tour ?? -Math.PI) * part);
    const k = allurePivot(u, volte), s = k > 0 ? s0 * k : -g.donnees.sortie * k, a = k > 0 ? h0 : g.donnees.cible;
    j.v.x = sin(a) * s; j.v.z = cos(a) * s;
  } else {
    // geste sur place (une reprise, un contrôle) : le joueur s'arrête sur ses appuis (bola-app#32 : son propre freinage, freinGeste)
    const s = hypot(j.v.x, j.v.z);
    const fg = C.freinGeste;
    if (s > 0) { const ns = Math.max(0, s - fg * dt); j.v.x *= ns / s; j.v.z *= ns / s; }
  }
  // fin du geste
  const fini = g.t >= g.fin - 1e-6 || (g.finApresImpact != null && g.fait && g.age >= g.impactAge + g.finApresImpact);
  if (j.mode === 'sol' && g.donnees?.F) {
    // (22/12) le tacle glissé : balle prise, il se relève dans l'élan ; manqué, il reste assis un court instant. (Le jeu arrêté
    // pendant la glissade, balle sortie ou but : plus personne ne juge le tacle, il se relève quand même à l'arrêt.)
    if (!g.donnees.fini && g.t > 0.6 && hypot(j.v.x, j.v.z) < 0.4) g.donnees.fini = true;
    if (g.donnees.fini) { j.solT += dt; if (j.solT > (g.donnees.issue === 'prise' ? 0 : g.donnees.rate ? 0.42 : 0.1)) relever(j, g.nom); }
    return;
  }
  if (j.mode === 'sol') {
    const finSol = g.type === 'chute' ? Math.min(g.fin, duree(g.nom)) : duree(g.nom);
    if (g.t >= finSol) {
      // au sol : la pose de fin tenue, frottement 7 m/s² (le root motion est fini), puis le relevé
      g.t = finSol;
      if (g.rm) g.rm = false;
      if (!g.donnees?.glisse) { const sv = hypot(j.v.x, j.v.z); if (sv > 0) { const ns = Math.max(0, sv - 7 * dt); j.v.x *= ns / sv; j.v.z *= ns / sv; } }
      j.solT += dt;
      // (relevé après solChute au sol)
      if (j.solT > C.solChute) relever(j, g.nom);
    }
    return;
  }
  if (j.mode === 'releve') {
    const Rl = g.donnees?.releve;
    if (Rl) {
      // (22/12) dessiné : ce qui lui reste d'élan le porte par-dessus ses appuis ; un corps devant l'arrête
      const v = g.donnees.v0 * courbe(Rl.vitesse, g.t) + (Rl.avance ? courbe(Rl.avance, g.t) : 0);
      j.v.x = sin(j.cap) * v; j.v.z = cos(j.cap) * v;
      retenir(j);
    } else { j.v.x = 0; j.v.z = 0; }
    if (g.t >= (Rl ? g.donnees.debout : (g.donnees?.debout ?? 0.9) * duree(g.nom))) j.recup = Math.min(j.recup, 0.05);
    if (g.t >= g.fin - 1e-6) { if (Rl) j.phase = Rl.phase + (g.donnees.c > 0 ? 0 : 0.5); j.g = null; j.mode = 'loco'; j.leve = 0.5; }
    return;
  }
  if (fini) {
    if (g.type === 'pivot') { finirGeste(j); j.mode = 'loco'; return; }
    finirGeste(j);
  }
}

/** Le joueur peut-il toucher la balle (ni au sol, ni en train de se relever, ni en plein geste qui l'occupe) ? */
export const libre = (j) => (j.mode === 'loco' || j.mode === 'frein') && j.recup <= 0;
