// Les gestes de balle : conduite par touches, contrôle orienté, passes, lobs, frappes et finesse (bola-app#23).
//
// (bola-app#32, lot A) La balle du porteur est AIMANTÉE au pied (« le stick dirige d'abord la balle, le joueur suit ») :
// « avoir la balle » veut dire être le dernier à l'avoir touchée et la tenir à portée (balle.possesseur) ; elle est
// ramenée chaque pas, par un ressort, à un point devant un pied, dans la direction du stick (pasConduite), et ne se perd
// que sur un tacle, une récupération au pied, un geste raté ou une touche voulue (passe, frappe, gestes). Avant (#23 à
// #27), des touches de pied à chaque appui la faisaient partir devant ; elles ne restent que pour le rendu (toucheT).
// Toute action d'un humain part à l'appui : (22/12) au sol, son coup de pied est le pas d'après (frappes.js), dessiné à la main :
// il part au premier moment où ce pied tombe juste, 0,2 à 0,35 s en général, la balle roule librement jusqu'au pied, et la jauge
// règle la puissance, le stick la visée jusqu'au contact (avant : 0,13 s après l'appui, la balle tirée vers le pied). Tant que la
// touche est tenue, il court et conduit ; arrêté, sa jambe s'arme et attend le doigt (pasDemande, armer). Les passes au sol sont
// dosées sur la distance (vitessePasse) ; le receveur vient au-devant (ia.js auDevant) et la balle lui vient au pied (monde.js).
//   · (22/12) la passe du tac au tac (passeVive), comme au five : la cible est courte et dans son dos ou sur son côté, il ne se retourne
//     pas pour la servir ; du talon, de l'extérieur ou de l'intérieur du pied, en 0,1 à 0,2 s, sans quitter sa course (garderCourse).
//     Ce n'est pas un geste à part : une touche de conduite (programmer) qui part vers le coéquipier (donnerVif).
//   · contrôle orienté (à portée : 0,35 m du pied prévu, de la cuisse ou du buste ; une balle qui vient de changer de
//     camp ne se reprend pas avant 0,25 s) : la qualité q baisse avec la vitesse d'arrivée, l'angle de rotation, la pression, le
//     déséquilibre et la surface (pied, cuisse, poitrine, tête) ; la balle sortante mêle la sortie voulue (q) et le
//     rebond sur la surface (1 − q). Une passe à 22 m/s prise de travers rebondit sur le pied.
//   · passes et frappes : en l'air (22/12 : au sol, frappes.js), le geste (clip et rythme) est choisi pour que l'impact tombe dans 0,22 s, le joueur règle
//     ses derniers pas pour amener le pied à la balle, et à l'impact la balle part de là où elle est, si le pied est
//     à moins de 0,30 m d'elle (sinon frappe effleurée ou manquée, journalisée). Puissance = jauge (0..1) ; erreur à
//     graine σ = 0,6° + 5° p² + 4° pression + 3° v/7,4 + 4° angle/90° ; l'aide (pouce, manette) corrige la
//     direction d'une passe, jamais sa force.
//   · (bola-app#26, lot 2) l'effet suit le pied : l'intérieur du pied droit (finesse) enroule vers la gauche de la
//     course (ω_y > 0), celui du gauche vers la droite ; l'extérieur (exterieur) fait l'inverse ; la visée de ces
//     frappes est corrigée par l'intégrateur (traînée, Magnus) pour que la courbe finisse sur la cible. Un contrôle
//     raté (q < 0,35) part vraiment : la balle repart de la surface avec 40 à 70 % de sa vitesse, dans la réflexion,
//     et le contrôleur lancé trébuche sous 0,15. Un joueur qui a demandé une frappe ne contrôle pas la balle aérienne
//     qui arrive : il la reprend de volée ou de la tête. Les deux dernières passes sont gardées (m.passes) : la
//     remise du receveur au passeur, reprise par lui, est un une-deux (m.stats.uneDeux).
import { PAS, G, BALLON, JEU, CORPS, BUT_DL, BUT_H, butDe, sens, LB, LX, BX, BZ, ELAN } from './constantes.js';
import { piedLoco, lancerGeste, finirGeste, impactDe, libre, clamp, enrouler, duree, trebucher, cadence, balleIgnore, taper, ARRETE, corpsApres, cotePivot, premierPasBalle, porteDe, prochainsPas, ralentir, tourDe } from './corps.js';
import { BOUCLIER } from './bouclier.js';
import { annoncer, arrivee, avancee, phasePied, surfaceControle, surfacePour, tempsPhase, BOUT, RC } from './foulee.js';
import { balleApres, cheminSol, copierBalle, creerBalle, hauteurApres, predire, vitesseSol } from './ballon.js';
import { CLIPS } from './clips.js';
import { acos, atan2, cos, hypot, sin } from './maths.js';
import { commandeDe, gesteDe } from './gestes-commandes.js';
import { capFrappe, choisirTir, PORTEE_JAMBE, recalerTir, rejoindreTir, TIRS, tracerTir } from './frappes.js';
import { enfonce, FICHES, MOU, choisirPrise, corpsPrise, PORTEE_PRISE, recalerPrise, suitePrise, TEMPS_PRISE, tracerPrise } from './controles.js';
import { choisirAir, TEMPS_AIR, tracerAir } from './aeriens.js';
import { parDessus, quiVise, servicePasse } from './vision.js';
import { couloirLibre } from './ia.js';
import { donner } from './appels.js';
import { battu, longerBattu } from './elimine.js';
import { aLaLigne, hauteurMur, hauteurParDessus, parLeMur, viserMur } from './mur.js';
import { choisirFrappe, gardienDe, PIQUE, RAS, tenueEnJeu, tracerPique, vitesseTir } from './tir-choix.js';
import { LIEUX } from './lieux.js';
import { choisirReprise, estTete, finitAuSol, recalerReprise, rejoindreVol, REPRISES, tracerReprise, volDe } from './reprises.js';

export { balleApres, hauteurApres };
const R = BALLON.R;
/** (bola-app#26, lot 2) les gestes qui visent le but : frappe, finesse (intérieur brossé), extérieur, piqué */
export const estFrappe = (type) => type === 'frappe' || type === 'finesse' || type === 'lobFrappe' || type === 'exterieur';
const DEG = Math.PI / 180;
const f0 = { x: 0, y: 0, z: 0 }, f1 = { x: 0, y: 0, z: 0 };

/** La distance (au sol) du pied prévu le plus proche au centre du ballon, et ce pied (0 ou 1). */
export function piedProche(j, b, balle) {
  piedLoco(j, balle, 0, f0); piedLoco(j, balle, 1, f1);
  const d0 = hypot(b.p.x - f0.x, b.p.z - f0.z), d1 = hypot(b.p.x - f1.x, b.p.z - f1.z);
  return d0 <= d1 ? { d: d0, pied: 0 } : { d: d1, pied: 1 };
}

/** La balle roule sans glisser dans la direction de sa vitesse (rotation de roulement). */
export function rouler(b) {
  b.w.z = -b.v.x / R; b.w.x = b.v.z / R;
}

/** L'adversaire le plus proche de j, et sa distance. */
export function adversaireProche(m, j, tous = false) {
  let best = null, bd = Infinity;
  for (const o of m.joueurs) {
    // (25/12 : ni celui qu'il vient d'éliminer ou à qui il a pris la balle ; l'ordinateur la protégeait une seconde contre un homme battu)
    if (o.absent || o.e === j.e || o.mode === 'sol' || (!tous && battu(o))) continue;
    const d = hypot(o.p.x - j.p.x, o.p.z - j.p.z);
    if (d < bd) { bd = d; best = o; }
  }
  return { o: best, d: bd };
}
const pression = (m, j) => (adversaireProche(m, j).d < 1.2 ? 1 : 0);

/** (25/12) Une passe part : la dernière de son équipe. Le buteur va fêter avec celui qui l'a servi (sim/fete-duo.js). */
function passeDe(m, j) { const P = ((m.passeur ??= [null, null])[j.e] ??= { j: -1, t: 0 }); P.j = j.i; P.t = m.t; }

/** Le porteur : le dernier à avoir contrôlé la balle, tant qu'elle reste à sa portée de course. */
export function porteur(m) {
  const b = m.balle;
  if (m.arret) return m.joueurs[m.arret.tireur]; // (23/12 : la balle arrêtée est à son tireur, d'où qu'il vienne)
  if (b.garde != null) return null;
  const j = b.possesseur != null ? m.joueurs[b.possesseur] : null;
  if (!j) return null;
  const d = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  if (d > 5 || m.t - b.dernierT > 2.2 || j.mode === 'sol') { b.possesseur = null; return null; }
  return j;
}

function toucher(m, j, { possede = true } = {}) {
  const b = m.balle;
  b.dernier = j.i; b.dernierT = m.t;
  // (24/12 : elle vient d'arriver à lui, elle ne sait pas où il veut aller ; il va à elle avant de tourner. Il se retournait sans elle)
  if (possede && b.possesseur !== j.i) { j.conduit = 1; j.cdU = null; j.cdPrevu = null; }
  if (possede) b.possesseur = j.i;
  b.tir = null;
  if (b.recepteur != null && b.recepteur !== j.i) b.recepteur = null;
  if (b.recepteur === j.i) b.recepteur = null;
}

// ── la conduite ──

// ── la conduite par touches (15/12) ──
const KI = (BALLON.masse * R * R) / BALLON.inertie;
/** Le chemin d'une balle poussée à v0 au sol, t s après, avec une part k de rotation de roulement (elle glisse, puis roule). */
function cheminTouche(v0, t, k) {
  // (l'air compte aussi : à 8 m/s, 1,5 m/s² de plus)
  const air = (0.5 * BALLON.air * BALLON.cdBas * BALLON.section * v0 * v0) / BALLON.masse;
  const aS = (BALLON.muGlisse + BALLON.muRoule) * G + air, aR = BALLON.muRoule * G + air * 0.6;
  const ts = ((1 - k) * v0) / ((1 + KI) * BALLON.muGlisse * G);
  if (t <= ts) return Math.max(0, v0 * t - 0.5 * aS * t * t);
  const d1 = v0 * ts - 0.5 * aS * ts * ts, v1 = Math.max(0, v0 - aS * ts), tr = Math.min(t - ts, v1 / aR);
  return d1 + v1 * tr - 0.5 * aR * tr * tr;
}
/** La vitesse à donner pour que la balle ait fait D m dans T s. */
export function vitesseTouche(D, T, k) {
  if (D <= 0) return 0;
  let a = 0, b = 16;
  for (let i = 0; i < 14; i++) { const c = (a + b) / 2; if (cheminTouche(c, T, k) < D) a = c; else b = c; }
  return (a + b) / 2;
}
const pB0 = { x: 0, z: 0 }, pC0 = { x: 0, z: 0 };
/** Où sera la balle (au sol) dans h s, par rapport au joueur qui garde sa vitesse (ou finit son demi-tour) : devant / de côté dans le repère (fa, ga). */
function balleDans(b, j, h, fa, ga, out) {
  balleApres(b, h, pB0); corpsApres(j, h, pC0);
  const rx = pB0.x - pC0.x, rz = pB0.z - pC0.z;
  out.x = rx * fa + rz * ga; out.z = rx * ga - rz * fa;
  return out;
}
/** Où sera la balle (monde) dans h s, et à quelle distance du corps de j à cet instant. */
export function rencontre(b, j, h, out) {
  balleApres(b, h, pB0); corpsApres(j, h, pC0);
  out.x = pB0.x; out.z = pB0.z; out.y = hauteurApres(b, h); out.d = hypot(pB0.x - pC0.x, pB0.z - pC0.z);
  return out;
}
const pr1 = { x: 0, z: 0 }, pr2 = { x: 0, z: 0 }, prP = { x: 0, z: 0 }, prR = { x: 0, y: 0, z: 0, d: 0 }, choixP = { pied: 0, dans: 0 };

/**
 * (24/12) Une touche sur cinq se faisait avec la jambe opposée : la balle était à sa droite, le pied gauche allait la chercher de l'autre
 * côté, croisé devant l'autre jambe (« pas de bug de physique bizarre »). Le pied peut passer l'axe de son corps de libre m ; au-delà,
 * chaque mètre coûte prix s d'attente, donc c'est l'autre qui la prend, un pas plus tard : max s au plus, pour que le virage reste vif, sauf
 * s'il la croisait de plus de trop m ; pied : la limite d'une touche en pleine foulée ; loin : elle est au plus à tant devant lui au contact (m).
 */
const CROISE = { libre: 0.2, prix: 3, max: 0.1, trop: 0.28, pied: 0.22, loin: 0.5 };
/** Combien de temps il préfère attendre l'autre pied (s), quand celui-ci passerait l'axe de x m. */
const attente = (x) => Math.min(CROISE.max, CROISE.prix * Math.max(0, x - CROISE.libre)) + CROISE.prix * Math.max(0, x - CROISE.trop);
/** Le cap de son corps dans t s, vu de l'axe de sa course (h) : il s'ouvre déjà vers où il veut aller (hu), 34° au plus (corps.js). */
function ouvert(j, h, hu, t) {
  const e = enrouler(j.cap - h), v = hu == null ? 0 : clamp(enrouler(hu - h), -0.6, 0.6);
  return clamp(e + clamp(v - e, -CORPS.capMax * t, CORPS.capMax * t), -0.7, 0.7);
}
/** De combien le pied (sg : 1 gauche, -1 droit) est à côté d'une balle qu'il pousse vers sa gauche de l, au contact ; rien s'il la prend de la semelle, dessus (f0, l0 : devant et à gauche, au moment où il choisit ; surfacePour, foulee.js). */
const contre = (f0, l0, l, sg) => (f0 < -0.8 || (f0 < -0.3 && l0 * sg > 0) || (f0 < 0 && Math.abs(l0) <= 0.42) ? 0 : 0.15 * l);
/**
 * Le pied qui peut aller à la balle le plus vite, et dans combien de temps (s) : en course, celui qui est en l'air ; arrêté,
 * celui du côté de la balle, par un petit pas. (hx, hz) : l'axe de la course (les pieds avancent le long de cet axe) ;
 * (ix, iz) : où il veut envoyer la balle ; à peu près à égalité, l'intérieur du pied d'en face plutôt que l'extérieur ;
 * hu : le cap qu'il demande, s'il tourne ; quand : dans combien de temps il la touche, si l'instant est déjà donné (elle retombe).
 */
function piedPour(j, b, s, hx, hz, out, ix = 0, iz = 0, hu = null, quand = -1) {
  const cad = cadence(s, true), lat = ix * hz - iz * hx, dr = ix * hx + iz * hz, hc = s > 0.9 ? atan2(hx, hz) : j.cap, ce = cos(j.cap - hc), se = sin(j.cap - hc); // (> 0 : vers sa gauche)
  let mieux = Infinity;
  for (let p = 0; p < 2; p++) {
    const sg = p === 0 ? 1 : -1, x = phasePied(j.phase, p);
    // (21/12) arrêté ou presque : un petit pas vers la balle ; en course, le temps que ce pied passe devant, le pas pressé
    // d'un tiers au plus (reglerPas) : une jambe qui quitte le sol derrière lui n'est pas devant en un dixième de seconde
    const t = s < 0.9 ? 0.14 : x > 0.78 && x < 0.955 ? 0.055 : Math.max(0.06, (0.75 * (0.84 - x - Math.floor(0.84 - x))) / cad);
    balleDans(b, j, quand >= 0 ? quand : t, hx, hz, prP); // (quand : l'instant est donné, la balle retombe ; le pied qui n'y sera pas coûte son retard)
    // (la balle de son côté, à 10 cm de l'axe : sa place ; au-delà, la jambe croise ou s'écarte)
    // (24/12 : vu de son corps au contact, qui s'ouvre déjà vers où il va ; et jamais loin de l'autre côté de l'axe : la jambe s'y croiserait)
    const o = s > 0.9 ? ouvert(j, hc, hu, t) : 0, co = cos(o), si = sin(o), z = prP.z * co - Math.min(prP.x, CROISE.loin) * si, l = lat * co - dr * si, l0 = lat * ce - dr * se, f0 = dr * ce + lat * se;
    const c = (quand >= 0 ? Math.max(0, t - quand) : t) + 0.4 * Math.max(0, Math.abs(z - sg * 0.1) - 0.1) + 0.05 * Math.max(0, l * sg) + attente(-sg * (z - contre(f0, l0, l, sg)));
    if (c < mieux) { mieux = c; out.pied = p; out.dans = t; }
  }
  return out;
}

/**
 * Il règle ses pas : dans t s, un pied doit passer devant (la balle y sera). La cadence change de 22 % au plus (lim ;
 * j.rythme, corps.js) ; le pied le moins loin de la bonne phase, plutôt celui du côté de la balle (cote > 0 : à gauche) ;
 * seul : ce pied-là, déjà annoncé. Rend ce pied.
 * (22/12) Lancé, il les presse, il ne les retient presque pas : de petits pas vifs, comme en vrai ; un pas retenu de 40 % à 5,5 m/s
 * faisait planer les deux jambes un quart de seconde.
 */
function reglerPas(j, t, s, balle, cote, seul = -1, lim = 0.22) {
  const cad = cadence(s, balle);
  let mieux = Infinity, ecart = 0, pied = 0;
  for (let p = 0; p < 2; p++) {
    if (seul >= 0 && p !== seul) continue;
    let e = 0.84 - phasePied(j.phase, p) - cad * t; e -= Math.floor(e + 0.5);
    const c = (e < 0 && s > 3 ? 1.5 : 1) * Math.abs(e) + ((p === 0) === (cote > 0) ? 0 : 0.6 * Math.min(0.25, Math.abs(cote)));
    if (c < mieux) { mieux = c; ecart = e; pied = p; }
  }
  j.rythme = clamp(ecart / Math.max(0.05, cad * t), -lim * clamp((5.2 - s) / 3, 0.35, 1), lim);
  return pied;
}

const qC = { x: 0, z: 0, h: 0, s: 0 };
/** Où sera le joueur dans T s, s'il court vers (ux, uz) à vW, balle au pied : les limites de corps.js (pasCorps), en six pas. */
function corpsDans(j, T, ux, uz, vW, out) {
  let s = hypot(j.v.x, j.v.z), x = j.p.x, z = j.p.z, h = s > 0.05 ? atan2(j.v.x, j.v.z) : atan2(ux, uz);
  const hv = atan2(ux, uz), dt = T / 6, K = porteDe(j);
  for (let i = 0; i < 6; i++) {
    const delta = enrouler(hv - h), ad = Math.abs(delta);
    let vt = vW;
    if (s < 0.4) h = hv;
    else {
      if (ad > Math.PI / 2) vt = Math.min(vW, 0.5 * s);
      else if (ad > Math.PI / 4) vt = vW * (1 - (0.35 * (ad - Math.PI / 4)) / (Math.PI / 4));
      const om = Math.min(CORPS.lacetMax, (CORPS.aLat * CORPS.balleLat * K.cote) / Math.max(0.1, s));
      h += clamp(delta, -om * dt, om * dt);
    }
    s = s < vt ? Math.min(vt, s + CORPS.a0 * K.pousse * Math.max(0.15, 1 - s / (1.08 * vt)) * dt) : Math.max(vt, s - ralentir(s, vt, ad) * K.frein * dt);
    x += sin(h) * s * dt; z += cos(h) * s * dt;
  }
  out.x = x; out.z = z; out.h = h; out.s = s;
  return out;
}

/**
 * (21/12) La balle est trop loin pour son pied : avant de tourner ou de s'arrêter, il va jusqu'à elle (corps.js lit j.ch à
 * la place du stick, un pas à la fois). (ux, uz) : où il voudra l'envoyer ; il l'aborde un peu du côté opposé. Une balle qui
 * file plus vite que lui freine un peu plus dans l'herbe (5 m/s²) : l'attente reste sous un quart de seconde.
 */
export function chasser(m, j, ux, uz, s, d, veut) {
  const b = m.balle, C = JEU.conduite, H = (j.ch ??= { dx: 0, dz: 0, allure: 1, sprint: 0, v: 0, regard: null, contenir: false, protege: false });
  balleApres(b, 0.15, pB0);
  let rx = pB0.x - j.p.x, rz = pB0.z - j.p.z, L = hypot(rx, rz) || 1; rx /= L; rz /= L;
  if (veut) {
    const al = ux * rx + uz * rz;
    rx = pB0.x - 0.18 * (ux - al * rx) - j.p.x; rz = pB0.z - 0.18 * (uz - al * rz) - j.p.z; L = hypot(rx, rz) || 1; rx /= L; rz /= L;
  }
  const bs = hypot(b.v.x, b.v.z);
  // (pour repartir dans l'autre sens, il n'accélère pas vers elle plus qu'il ne faut)
  const demi = veut && ux * j.v.x + uz * j.v.z < -0.5 * s;
  H.dx = rx; H.dz = rz; H.v = Math.min(CORPS.vSprintBalle * 1.12, demi ? Math.max(bs + 0.4, Math.min(s, 2.6)) + 3 * Math.max(0, d - 0.6) : bs + 1.8 + 5 * Math.max(0, d - 0.5)); H.regard = b.p;
  j.chasse = 1;
  if (d > C.jambe && bs > s - 0.4 && b.p.y < R + 0.05) { const k = Math.max(0, 1 - (C.retient * PAS) / bs); b.v.x *= k; b.v.z *= k; b.w.x *= k; b.w.z *= k; }
}

/** Une touche annoncée qui n'aura pas lieu (une passe demandée, la balle partie ailleurs) : le pied reprend sa foulée. */
export function annulerTouche(m, j) {
  if (j.cdPrevu == null) return;
  j.cdPrevu = null; j.toucheT = m.t - 9;
  if (j.ct && j.ct.t > m.t) j.ct.t = -9;
}

/**
 * Une touche est annoncée : le pied y va. La balle est prédite à l'instant du contact, tenue à jour (un choc en route ne
 * laisse pas le pied frapper dans le vide) ; faux si la touche n'aura pas lieu.
 */
function suivreTouche(m, j, s) {
  const b = m.balle, C = JEU.conduite, h = j.cdPrevu - m.t;
  balleDans(b, j, h, 0, 1, pr1);
  const D = hypot(pr1.x, pr1.z), bx = pB0.x, bz = pB0.z;
  if (D > C.portee || m.t - j.cdDebut > 0.45) { annulerTouche(m, j); return false; }
  // (encore trop loin : la touche attend que le corps y soit)
  if (D > C.jambe + 0.03 && h < 2.5 * PAS) { j.cdPrevu += PAS; j.toucheT = j.cdPrevu; j.ct.t = j.cdPrevu; }
  j.ct.x = bx; j.ct.y = b.p.y; j.ct.z = bz;
  // (le pied annoncé passe devant à cet instant : le pas se presse ou se retient)
  // (22/12 : arrêté, c'est la touche qui lance le premier pas : le pied va à la balle, la pousse et se pose devant)
  if (s <= 0.9 && j.cdRaison === 'depart') j.pasF = clamp((0.86 - phasePied(j.phase, j.cdPied)) / Math.max(h, PAS), 0, 3.4);
  else if (s > 0.9 && j.cdRaison !== 'pied') reglerPas(j, Math.max(h, PAS), s, true, 0, j.cdPied, 0.5);
  // (la jambe tendue : il se fend, le bassin va vers elle)
  if (D > 0.56) { const k = Math.min(C.fente, (D - 0.56) / Math.max(h, 0.04)) * PAS / D; j.p.x += pr1.z * k; j.p.z += pr1.x * k; }
  return true;
}

const choixT = { pied: 0, dans: 0 };
/**
 * (22/12) Une touche voulue (crochet, semelle, talonnade, petit pont, touche longue, balle levée), programmée : le corps
 * réagit tout de suite, la balle part quand le pied y est, de min à max s après. Avant, elle partait au moment même de la
 * commande, le pied encore derrière. (dx, dz), unitaire : où le pied la pousse ; pied : lequel (-1 : celui qui y est le plus
 * vite) ; a : ce que monde.js (jouerTouche) lira à l'instant du contact.
 */
export function programmer(m, j, type, dx, dz, a, { min = 0.055, max = 0.15, pied = -1, surface = null, dans = -1 } = {}) {
  const b = m.balle, s = hypot(j.v.x, j.v.z), hx = s > 0.6 ? j.v.x / s : sin(j.cap), hz = s > 0.6 ? j.v.z / s : cos(j.cap);
  annulerTouche(m, j);
  piedPour(j, b, s, hx, hz, choixT, dx, dz, null, dans);
  const p = pied >= 0 ? pied : choixT.pied, h = dans >= 0 ? dans : clamp(choixT.dans, min, max);
  balleDans(b, j, h, 0, 1, pr1);
  annoncer(j, m.t + h, p, surface ?? surfacePour(j, p, dx, dz, sin(j.cap), cos(j.cap)), pB0.x, hauteurApres(b, h), pB0.z, dx, dz, b.v.x, b.v.z);
  j.tp = { type, t: m.t + h, t0: m.t, pied: p, a }; j.toucheT = j.tp.t;
  return j.tp;
}
/** Le pas d'une touche programmée : vrai à l'instant du contact ; avant, le corps et le pied vont à la balle. */
export function pasProgramme(m, j) {
  const T = j.tp, b = m.balle, h = T.t - m.t, C = JEU.conduite;
  balleDans(b, j, Math.max(0, h), 0, 1, pr1);
  const D = hypot(pr1.x, pr1.z), geste = !!j.g;
  if (D > C.portee + 0.1) { annulerTouche(m, j); j.tp = null; return false; }
  if (T.type === 'passeVive') {
    const spec = T.a.spec; publierVisee(m, j, spec, viser(m, j, spec, true)); // (sa charge et sa visée : pasDemande, au même pas)
    // (la touche encore tenue : elle se charge, comme les autres passes)
    if (spec.charge && spec.tenu && h < 0.03) { annulerTouche(m, j); if (j.ct) j.ct.t = -9; j.tp = null; j.demande = { spec, t0: m.t, tient: T.a.tient, elan: true, tenue: true }; return false; }
  }
  if (h <= 1e-9) return true;
  // (encore trop loin de la jambe : la touche attend que le corps y soit, un tiers de seconde au plus)
  if (D > C.jambe + 0.03 && h < 2.5 * PAS && m.t - T.t0 < 0.33) { T.t += PAS; j.toucheT = T.t; }
  j.ct.t = T.t; j.ct.x = pB0.x; j.ct.y = hauteurApres(b, h); j.ct.z = pB0.z;
  const s = hypot(j.v.x, j.v.z);
  if (!geste && s > 0.9) reglerPas(j, Math.max(h, PAS), s, true, 0, T.pied, 0.6);
  if (T.a?.talon && !geste) seFendre(j, T, h, pr1.z, pr1.x);
  // (la jambe tendue, il se fend)
  else if (!geste && D > 0.56) { const k = Math.min(C.fente, (D - 0.56) / Math.max(h, 0.04)) * PAS / D; j.p.x += pr1.z * k; j.p.z += pr1.x * k; }
  return false;
}
/** Dans combien de temps la balle en l'air repassera sous la hauteur y en redescendant (s) ; 0 si elle est déjà dessous et n'y montera pas. */
function tempsDescente(b, y) {
  const d = b.v.y * b.v.y + 2 * G * (b.p.y - y);
  return d < 0 ? 0 : Math.max(0, (b.v.y + Math.sqrt(d)) / G);
}
const POSE = 0.2; // (à quelle hauteur le pied la prend, m)
/**
 * (22/12) Sa balle est en l'air (un contrôle de la poitrine, une balle levée, un rebond) : il va dessous et la pose du pied
 * quand elle retombe (poserPied). Avant, elle rebondissait deux fois devant lui, personne dessus, et il courait à côté.
 * Vrai tant qu'elle est en l'air ; le corps suit (suivreChute), le pied part 0,3 s avant.
 */
export function amortir(m, j) {
  const b = m.balle;
  if (b.p.y <= R + 0.14 || m.t < (j.horsAimant ?? -9) || !(libre(j) || j.g?.type === 'controle')) return false;
  const h = tempsDescente(b, POSE);
  if (h > 1.2) return false;
  j.chuteT = m.t; // (24/12 : il ne la conduit pas, il court sous elle, suivreChute ; il gardait son pas, tout droit, et la laissait rebondir au loin)
  if (h > 0.3) return true;
  const V = j.veut, va = V?.t === m.t && V.a > 0.05, ux = va ? V.dx : sin(j.cap), uz = va ? V.dz : cos(j.cap);
  balleDans(b, j, h, 0, 1, pr1);
  if (hypot(pr1.x, pr1.z) > JEU.conduite.jambe + 0.2) return true; // (trop loin : elle rebondira, il y va)
  programmer(m, j, 'amorti', ux, uz, {}, { dans: h, surface: b.p.y > 0.5 || (va && hypot(j.v.x, j.v.z) > 1.5) ? 'interieur' : 'semelle' }); // (de haut : l'intérieur, au ras du sol ; la jambe qui montait mettre la semelle dessus la traversait)
  return true;
}
/** Où il veut aller, avant les courses automatiques (au-devant d'une passe, sous une balle qui retombe) : le stick, pour un humain. */
export function noterVeut(m, j, it) {
  const V = (j.veut ??= { dx: 0, dz: 0, a: 0, s: 0, t: -9 });
  if (V.t !== m.t) { V.dx = it.dx ?? 0; V.dz = it.dz ?? 0; V.a = it.dx || it.dz ? it.allure ?? 0 : 0; V.s = it.sprint ?? 0; V.t = m.t; }
  return V;
}
/** Sa balle retombe devant lui, jusqu'à ce que son pied la prenne (amortir). */
export const retombe = (m, j) => m.balle.possesseur === j.i && (m.t - (j.chuteT ?? -9) < 1.5 * PAS || j.tp?.type === 'amorti');
const vS = { x: 0, z: 0 };
/**
 * (24/12) Sa balle est encore à hauteur de ses genoux, de ses cuisses ou de sa poitrine : il ne marche pas dedans, il la laisse descendre devant
 * lui ou il tourne autour. V : la vitesse qu'il voudrait, ou la sienne ; ce qui le mène dans la balle en est ôté, de max m/s au plus.
 */
export function laisserTomber(j, b, V, max = 9) {
  if (b.p.y < 0.35 || b.p.y > 1.75) return;
  const x = b.p.x - j.p.x, z = b.p.z - j.p.z, D = hypot(x, z); if (D > 1.2 || D < 1e-6) return;
  const vers = (V.x * x + V.z * z) / D, elle = (b.v.x * x + b.v.z * z) / D, trop = vers - Math.max(-1, elle + (D - 0.3) / 0.12);
  if (trop > 0) { const q = Math.min(trop, max); V.x -= (x / D) * q; V.z -= (z / D) * q; }
}
/** Le corps va là où sa balle retombe, un pas derrière elle dans le sens de sa suite (le stick) ; vrai s'il la suit. */
export function suivreChute(m, j, it) {
  const b = m.balle, V = noterVeut(m, j, it);
  if (!retombe(m, j)) return false; // (24/12 : le pied déjà parti, le corps suit encore ; il s'arrêtait un tiers de seconde trop tôt)
  const h = Math.max(0.1, tempsDescente(b, POSE)), va = V.a > 0.05, ux = va ? V.dx : sin(j.cap), uz = va ? V.dz : cos(j.cap);
  const dx = b.p.x + b.v.x * h - ux * 0.48 - j.p.x, dz = b.p.z + b.v.z * h - uz * 0.48 - j.p.z, d = hypot(dx, dz), v = Math.min(d / h, 5.5);
  it.regard = b.p; it.sprint = 0; it.vaBalle = true;
  vS.x = d > 1e-6 ? (dx / d) * v : 0; vS.z = d > 1e-6 ? (dz / d) * v : 0; laisserTomber(j, b, vS);
  const w = hypot(vS.x, vS.z);
  if (d < 0.06 || w < 0.15) { it.dx = 0; it.dz = 0; it.allure = 0; return true; }
  it.dx = vS.x / w; it.dz = vS.z / w; it.allure = Math.min(1, w / CORPS.vTrot);
  // (elle retombe derrière lui, tout près : il recule sous elle, sans se retourner)
  if (d < 0.7 && it.dx * sin(j.cap) + it.dz * cos(j.cap) < 0) it.contenir = true;
  return true;
}
/** Le pied prend la balle qui retombe : devant sa course, ou arrêtée net s'il ne demande rien. */
export function poserPied(m, j, T) {
  const b = m.balle, V = j.veut, va = V?.t >= m.t - 2 * PAS && V.a > 0.05, h = va ? atan2(V.dx, V.dz) : j.cap;
  const v = va ? clamp(j.v.x * sin(h) + j.v.z * cos(h) + 1, 1, 6) : 0.1;
  b.v.x = sin(h) * v; b.v.z = cos(h) * v; b.v.y = 0;
  if (va && aDesLignes(m) && !sansAide(m, j)) { garderDedans(b, b.v.x, b.v.z, 0.35, 1, 0, Math.sign(butDe(j.e))); b.v.x = eD.x; b.v.z = eD.z; } // (25/12 : près d'une ligne, comme ses autres touches)
  rouler(b);
  j.cdT = m.t; j.cdU = va ? h : ARRETE; j.cdSuite = m.t + 0.3; j.cdPrevu = null;
  m.ev('pousse', { j: j.i, v: hypot(b.v.x - j.v.x, b.v.z - j.v.z), pied: T.pied, raison: 'amorti', surface: j.ct?.surface ?? 'interieur' });
}

/** Le contact a eu lieu : la balle vient de prendre sa vitesse, le pied l'accompagne. */
export function marquerTouche(m, j, pied, vx, vz, surface = j.ct?.surface ?? 'avant') {
  const b = m.balle;
  annoncer(j, m.t, pied, surface, b.p.x, b.p.y, b.p.z, j.ct?.dx ?? sin(j.cap), j.ct?.dz ?? cos(j.cap), vx, vz);
  j.toucheT = m.t;
}

/**
 * (22/12) La conduite serrée : un adversaire arrive devant lui (dans C.serre.h s il sera à moins de C.serre.de m), il raccourcit ses
 * touches et garde la balle dans ses pas, prête pour une passe ou un crochet. 0 : le champ est libre, il la pousse ; 1 : à chaque
 * foulée. (Compté sur 24 matchs : poussée un mètre devant lui, l'adversaire y était avant son pied, et la passe demandée se perdait.)
 */
function serrer(m, j, ux, uz) {
  const S = JEU.conduite.serre; let k = 0;
  for (const o of m.joueurs) {
    if (o.e === j.e || o.absent || o.mode === 'sol') continue;
    const x = o.p.x - j.p.x + (o.v.x - j.v.x) * S.h, z = o.p.z - j.p.z + (o.v.z - j.v.z) * S.h, av = x * ux + z * uz;
    // (24/12 : à sa hauteur, il ne la lui prend pas devant lui ; c'est celui qui arrive de face qu'il craint)
    if (av > -0.5) k = Math.max(k, clamp((S.de - hypot(av, S.cote * (x * uz - z * ux))) / S.sur, 0, 1) * clamp((av + 0.5) / 1.2, 0, 1));
  }
  return k;
}

const PAS_A_VENIR = Array.from({ length: 6 }, () => ({ t: 0, pied: 0, x: 0, z: 0, h: 0, s: 0 })), poussee = { x: 0, z: 1, T: 0.3, roule: 0 };
/**
 * (24/12, Bola : « la poussée du ballon […] quand on accélère avec le ballon. Tu vois, si ça fait bien naturel ») La touche en ligne droite :
 * il pousse la balle pour la retrouver au pied quelques pas plus loin (POUSSEE), là où ses pas le mèneront (corps.js prochainsPas). Elle
 * roule déjà : le pied lui donne de la vitesse, il n'arrête pas sa rotation ; elle prend de l'avance, glisse un instant, roule, et il
 * revient sur elle. Rend la vitesse de la balle ; poussee : sa direction, quand il la reprendra (T, s), et comme elle roule.
 */
function pousserDevant(m, j, ux, uz, s, hu, raison) {
  const b = m.balle, it = j.int, C = JEU.conduite, P = C.poussee, serre = serrer(m, j, ux, uz), sprint = (it.sprint ?? 0) > 0.5;
  const n = prochainsPas(j, it, hu, 0.88, P.tMax, PAS_A_VENIR);
  // (le pied qui touche finit de passer devant : ce n'est pas encore le pas suivant)
  let n0 = 0; while (n0 < n - 1 && PAS_A_VENIR[n0].t < 0.13) n0++;
  // combien de pas d'ici la touche suivante : deux ; trois tant qu'il accélère, la longue poussée derrière laquelle il se lance. Une fois
  // lancé, elle reste à 80 cm devant lui au plus : à trois pas, elle prenait un mètre, et le stick tourné ou relâché attendait 0,15 s de
  // plus qu'il la rejoigne. Un adversaire arrive en face, ou le but est tout près : un pas de moins
  let k = raison === 'sort' || raison === 'sous' ? 1 : !sprint ? (serre > 0.66 ? 1 : 2) : serre > 0.66 || s > P.lance || hypot(j.p.x, butDe(1 - j.e) - j.p.z) < P.but ? 2 : 3;
  const garde = sprint ? P.roule[1] : P.roule[0], roulait = Math.max(0, R * (b.w.x * uz - b.w.z * ux));
  let v0 = s + 1;
  poussee.x = ux; poussee.z = uz; poussee.T = 0.3; poussee.roule = roulait * garde; poussee.s = 0;
  for (k = Math.min(k, n - n0); k >= 1; k--) {
    const q = PAS_A_VENIR[n0 + k - 1], ch = sin(q.h), cz = cos(q.h), pres = avancee(0.88, q.s) + BOUT + RC - 0.03, lat = (q.pied === 0 ? 1 : -1) * C.lat;
    const dx = q.x + ch * pres + cz * lat - b.p.x, dz = q.z + cz * pres - ch * lat - b.p.z, D = hypot(dx, dz);
    if (dx * ux + dz * uz < 0.05) { v0 = Math.max(0, s - 2); poussee.x = ux; poussee.z = uz; poussee.T = q.t; continue; }
    // (le pied qui la pousse retient un peu sa rotation ; partie de rien, il la fait rouler)
    const roule = Math.max(roulait * garde, (P.rien * D) / q.t);
    poussee.x = dx / D; poussee.z = dz / D; poussee.T = q.t; poussee.roule = roule; poussee.s = q.s;
    v0 = vitesseSol(D, q.t + PAS, roule); // (elle avance déjà pendant ce pas-ci, le corps a fini le sien)
    // jusqu'où prendra-t-elle de l'avance ? Trop : il la reprendra un pas plus tôt
    let loin = 0;
    for (let i = n0; i < n0 + k; i++) { const w = PAS_A_VENIR[i], c = cheminSol(v0, roule, w.t + PAS); loin = Math.max(loin, (b.p.x + poussee.x * c - w.x) * ux + (b.p.z + poussee.z * c - w.z) * uz); }
    if (loin <= P.loin + (P.serre - P.loin) * serre || k === 1) break;
  }
  return v0;
}

/** Un joueur tenu à la main, sans les aides : la balle va où il la pousse, dehors s'il le faut. */
const sansAide = (m, j) => m.humains[j.e] && m.controle[j.e] === j.i && m.aides[j.e] < 1;
/** Des lignes à ne pas passer : sur un terrain, pas dans la rue (des murs) ni en ville (aventure/balade.js : un monde sans terrain, à des centaines de mètres du centre). */
const aDesLignes = (m) => Object.hasOwn(LIEUX, m.terrain);
const eD = { x: 0, z: 0 };
/**
 * (24/12, « trop de sorties de terrain ») Près d'une ligne, sa touche est plus courte : quand il reprendra la balle (dans T s, un peu plus :
 * lui aussi ralentit vers la ligne), elle sera encore dedans ; déjà sur la ligne, il la ramène. Poussée comme en plein champ, elle sortait un
 * mètre devant lui, sans personne autour. Devant le but de l'autre, rien : elle y entre. Devant le sien (chez : de quel côté il est), c'est une
 * ligne comme les autres (25/12 : revenu à toutes jambes, il la contrôlait dans son propre filet). Écrit dans eD la vitesse qu'il lui donne.
 */
function garderDedans(b, vx, vz, T, rot, vol = 0, chez = 0) {
  eD.x = vx; eD.z = vz;
  const v = hypot(vx, vz); if (v < 0.05) return;
  const c = vol + cheminSol(v, rot * v, T + 0.3) / v, x = (LX - 0.12 - Math.abs(b.p.x)) / c, z = (LB - 0.12 - Math.abs(b.p.z)) / c;
  if (vx * Math.sign(b.p.x) > x) eD.x = Math.sign(b.p.x) * Math.max(x, -1.5);
  if (vz * Math.sign(b.p.z) > z && (Math.abs(b.p.x) > BUT_DL - 0.15 || Math.sign(b.p.z) === chez)) eD.z = Math.sign(b.p.z) * Math.max(z, -1.5);
}
/**
 * Un contrôle qu'il tient, même un peu long, ne sort pas tout seul non plus : il la rabat le long de la ligne. vy : ce qu'elle monte encore,
 * quand elle quitte la cuisse, la poitrine ou la tête ; elle ne freine qu'une fois retombée.
 */
function controlerDedans(m, j, vx, vz, vy) {
  const b = m.balle;
  if (!aDesLignes(m) || sansAide(m, j)) { eD.x = vx; eD.z = vz; }
  else garderDedans(b, vx, vz, 0.3, 1, b.p.y > 0.45 ? (vy + Math.sqrt(vy * vy + 2 * G * (b.p.y - 0.3))) / G : 0, Math.sign(butDe(j.e)));
}

/** (31/12) Des lignes, et un joueur qu'on aide à ne pas les passer (l'ordinateur, ou les aides d'un humain). */
export const aideAuxLignes = (m, j) => aDesLignes(m) && !sansAide(m, j);
/** (31/12) La dernière touche d'un geste, près d'une ligne : elle ne sort pas toute seule dans les T s qui viennent, elle file le long. v : sa vitesse, corrigée. */
export function sortirDedans(m, j, v, T) {
  if (!aideAuxLignes(m, j)) return;
  garderDedans(m.balle, v.x, v.z, T, 1, 0, Math.sign(butDe(j.e))); v.x = eD.x; v.z = eD.z;
}

/**
 * (15/12, le chantier du ballon ; 21/12, la touche est au pied) La conduite par touches. Le joueur ne tient pas la balle :
 * il la pousse du pied, elle part un peu plus vite que lui, glisse, se met à rouler, ralentit, il la rattrape et la
 * repousse. Entre deux touches elle n'obéit qu'à ballon.js.
 *
 * (21/12, Sabri : « l'impact que chaque pied a sur le ballon ») Une touche a lieu quand un pied arrive sur la balle, pas
 * quand la balle est « à portée » : en course, le pied en l'air passe devant le corps juste avant de se poser ; s'il
 * croise la balle dans les C.vue s qui viennent, la touche est pour lui, à cet instant (sim/foulee.js). Hors de ce
 * croisement, il ne la touche que s'il le faut : le stick a tourné ou s'est relâché (« tourne », « frein »), elle s'écarte
 * (« sort »), elle est sous lui (« sous »), il démarre, il s'arrête ; c'est alors le pied qui peut y être le plus vite.
 * Chaque touche est annoncée (j.ct) : le rendu y mène le pied, la bonne surface contre la balle. Et chaque touche vise la
 * suivante : la balle est poussée pour se trouver devant un pied, là où le corps sera à l'instant où ce pied repassera.
 *
 * Un virage, un demi-tour, un arrêt : c'est la balle qui tourne d'abord. Tant qu'elle ne le « sait » pas (j.cdU : la
 * direction voulue à la dernière touche), le corps continue vers elle (chasser) ; à moins de C.jambe, la touche la tourne
 * ou l'arrête, et le corps suit. Avant, elle changeait de direction à 0,9 m du pied.
 */
function conduireParTouches(m, j, ux, uz, s, d) {
  const b = m.balle, it = j.int, C = JEU.conduite;
  // (it.cherche : il va chercher sa balle pour l'arrêter, stick au repos, monde.js ; il ne la conduit pas)
  const hu = atan2(ux, uz), veut = (it?.allure ?? 0) > 0.05 && !!(it.dx || it.dz) && !it.cherche;
  j.aimA = hu;
  if (b.p.y > R + 0.14) { annulerTouche(m, j); return false; }
  const depuis = m.t - (j.cdT ?? -9);
  // la balle sait-elle où il veut aller ?
  j.conduit = 1;
  const change = balleIgnore(j, veut ? hu : null) && (veut || s > 0.35);
  // l'axe de la course : la vitesse, sinon la direction voulue
  const hx = s > 0.6 ? j.v.x / s : ux, hz = s > 0.6 ? j.v.z / s : uz;
  if (depuis < C.min) { if (change) chasser(m, j, ux, uz, s, d, veut); return false; }
  const bs = hypot(b.v.x, b.v.z), pres = C.pres + C.presV * s;

  // ── une touche est annoncée : le pied y va ──
  // (24/12 : la semelle venait l'arrêter, et il veut repartir : ce n'est plus la bonne touche. Au sortir de chaque contrôle, l'ordinateur la
  // lançait devant lui, à 7 m/s, d'une semelle posée dessus)
  if (j.cdPrevu != null && veut && (j.cdRaison === 'frein' || j.cdRaison === 'arret')) annulerTouche(m, j);
  if (j.cdPrevu != null && m.t < j.cdPrevu - 1e-9) {
    if (!suivreTouche(m, j, s)) return false;
    if (change) chasser(m, j, ux, uz, s, d, veut);
    return false;
  }

  // ── pas encore : un pied va-t-il croiser la balle, ou faut-il aller la chercher ? ──
  if (j.cdPrevu == null) {
    let raison = null, pied = -1, dans = 0;
    // en plein demi-tour, le corps se retourne au-dessus de l'appui planté et la balle passe à côté de lui ; quand il
    // repart, le pied qui vient de pousser s'élance et l'emmène
    if (j.mode === 'frein' && !change && d < 2) return false;
    if (j.mode === 'pivot' && j.g && veut && !change) {
      const reste = (j.g.fin - j.g.t) / j.g.taux + C.relance;
      if (reste > 0.2) return false;
      balleDans(b, j, reste, 0, 1, pr1);
      if (hypot(pr1.x, pr1.z) < C.jambe + 0.1) { pied = (j.g.donnees?.tour ?? -1) < 0 ? 0 : 1; dans = reste; raison = 'relance'; }
    }
    if (pied < 0 && veut && s > 1) {
      // un pied qui passe devant croise-t-il la balle ?
      const cad = cadence(s, true), kx = ux * (s + 1.4) - b.v.x, kz = uz * (s + 1.4) - b.v.z, kL = hypot(kx, kz) || 1, kl = (kx * hz - kz * hx) / kL, kd = (kx * hx + kz * hz) / kL, hc = atan2(hx, hz), ce = cos(j.cap - hc), se = sin(j.cap - hc), k0 = kd * ce + kl * se, kl0 = kl * ce - kd * se;
      for (let h = 0.034; h <= C.vue && pied < 0; h += 1 / 60) {
        balleDans(b, j, h, hx, hz, pr1);
        if (pr1.x > 1.2 || pr1.x < 0.05) continue;
        const o = ouvert(j, hc, change ? hu : null, h), zC = pr1.z * cos(o) - pr1.x * sin(o), kg = kl * cos(o) - kd * sin(o);
        for (let p = 0; p < 2; p++) {
          let x = phasePied(j.phase, p) + cad * h; x -= Math.floor(x);
          if (x < 0.76 || x > 0.985) continue;
          const bout = avancee(x, s) + BOUT;
          if (pr1.x - RC <= bout && Math.abs(pr1.z - (p === 0 ? 0.1 : -0.1)) < C.largeur && (p === 0 ? contre(k0, kl0, kg, 1) - zC : zC - contre(k0, kl0, kg, -1)) < CROISE.pied) { pied = p; dans = h; raison = 'pied'; break; }
        }
      }
    }
    if (pied < 0 && veut && s > 1 && !change) {
      // aucun ne passe maintenant : dans combien de temps l'aura-t-il rattrapée ? Il règle ses pas dessus ; et si elle
      // devait finir sous lui avant qu'un pied ne passe, il la joue tout de suite, d'un pas pressé
      let t = -1;
      for (let h = 0.04; h < 0.62 && t < 0; h += 0.04) { balleDans(b, j, h, hx, hz, pr1); if (pr1.x < 0.54) t = h; }
      if (t > 0.05) reglerPas(j, t, s, true, pr1.z);
      if (t >= 0 && t < 0.13) {
        balleDans(b, j, Math.min(tempsPhase(j, 0, 0.8, s), tempsPhase(j, 1, 0.8, s)), hx, hz, pr2);
        if (pr2.x < 0.22 && Math.abs(pr1.z) < 0.4) raison = 'presse';
      }
    }
    if (pied < 0) {
      if (raison) { /* le pas pressé */ } else if (!veut) {
        if (change) raison = 'frein';
        else if (bs >= 0.3 && (s < 0.35 || depuis > 0.3) && balleDans(b, j, 0.12, ux, uz, pr1) && hypot(pr1.x, pr1.z) < C.jambe) raison = 'arret';
      } else if (change) raison = s < 1.2 && bs < 0.6 ? 'depart' : 'tourne';
      else if (m.t > (j.cdSuite ?? -9) - 0.04) {
        // (la touche suivante était prévue, aucun pied ne l'a trouvée : elle est de côté, sous lui, ou morte)
        const p1 = balleDans(b, j, 0.05, ux, uz, pr1), p3 = balleDans(b, j, 0.22, ux, uz, pr2);
        if (Math.abs(p3.z) > C.zoneLat) raison = 'sort';
        else if (p1.x < pres - 0.2) raison = 'sous';
        else if (bs < 0.35 && s < 1.2 && depuis > 0.3) raison = 'depart';
        else if (p3.x > C.portee) raison = 'loin';
      }
      if (!raison) return false;
      // où il veut l'envoyer : la vitesse voulue moins celle de la balle
      const vp = raison === 'frein' || raison === 'arret' ? 0 : s + 1;
      let ix = ux * vp - b.v.x, iz = uz * vp - b.v.z; const iL = hypot(ix, iz) || 1; ix /= iL; iz /= iL;
      // (un demi-tour lancé : il la freine d'abord, droit devant, son corps ne s'ouvre qu'après ; il ne laisse pas passer un pas)
      const demi = s > CORPS.pivotVitesse && Math.abs(enrouler(hu - atan2(hx, hz))) > (150 * Math.PI) / 180;
      piedPour(j, b, s, hx, hz, choixP, ix, iz, change && !demi ? hu : null); pied = choixP.pied; dans = choixP.dans;
      if (raison === 'arret') dans = Math.max(dans, 0.13);
      // (hors de portée de la jambe à cet instant : il va d'abord jusqu'à elle)
      balleDans(b, j, dans, hx, hz, pr1);
      // (en allant vers elle, il gagne encore une dizaine de centimètres : la jambe s'élance tout de suite ; 22/12 : pour la
      // pousser de côté, le pied doit passer à côté d'elle, il lui faut être plus près)
      const long = !veut || ix * sin(j.cap) + iz * cos(j.cap) > 0.3 ? C.jambe : C.tour + 0.04;
      if (hypot(pr1.x, pr1.z) > long + 0.6 * C.fente * dans + (change ? 0.7 * dans : 0) || pr1.x < -0.35) { chasser(m, j, ux, uz, s, d, veut); return false; }
    }
    j.cdPrevu = m.t + dans; j.cdDebut = m.t; j.cdPied = pied; j.cdRaison = raison; j.toucheT = j.cdPrevu;
    if (raison === 'depart') premierPasBalle(j, pied);
    if (change) chasser(m, j, ux, uz, s, d, veut);
    // (le pied est du côté opposé à l'impulsion : la vitesse voulue moins celle de la balle ; pour la retenir ou la
    // ramener, il ne peut pas être devant elle : la semelle, dessus)
    const vp = !veut ? 0 : s + (raison === 'pied' ? 1.4 : 0.6);
    let ix = ux * vp - b.v.x, iz = uz * vp - b.v.z; const iL = hypot(ix, iz);
    if (iL > 0.3) { ix /= iL; iz /= iL; } else { ix = ux; iz = uz; }
    balleDans(b, j, dans, 0, 1, pr1);
    // (le cap qu'il aura au contact : après un demi-tour, celui de sa nouvelle course ; une balle qui rebondit ne se joue pas de la
    // semelle ; et de côté, au bout de la jambe, le pied n'en fait pas le tour : il la pousse du dessus)
    const cC = raison === 'relance' ? hu : j.cap;
    let surf = !veut ? 'semelle' : surfacePour(j, pied, ix, iz, sin(cC), cos(cC));
    if (surf === 'semelle' && b.p.y > 0.2) surf = 'interieur';
    if ((surf === 'exterieur' || surf === 'interieur') && hypot(pr1.x, pr1.z) > C.tour && ix * sin(cC) + iz * cos(cC) > 0.3) surf = 'avant';
    annoncer(j, j.cdPrevu, pied, surf, pB0.x, b.p.y, pB0.z, ix, iz, b.v.x, b.v.z);
    return false;
  }

  // ── le contact ──
  const raison = j.cdRaison, pied = j.cdPied;
  j.cdPrevu = null;
  if (d > C.portee) return false;
  let vx = 0, vz = 0, rot = C.rot, T = 0.3; j.cdV = 0;
  const ang = s > 0.6 ? enrouler(hu - atan2(j.v.x, j.v.z)) : 0;
  if (veut && raison !== 'relance' && Math.abs(ang) > (150 * Math.PI) / 180 && s > CORPS.pivotVitesse) {
    // il fait demi-tour sur ses appuis (corps.js : frein jusqu'à pivotEntree, puis pivot) : quand il sera retourné, elle
    // doit être devant lui, un peu de côté, là où son corps s'arrête ; lancé, il l'arrête ; moins vite, il la ramène
    // (21/12 : à l'instant où le pied qui a poussé repasse devant, C.relance s après le pivot ; à 20 cm de l'axe, du côté de
    // ce pied : elle passe à côté des jambes pendant qu'il tourne)
    const Q = tourDe(j, true), vE = Math.min(s, Q.entree), tour = duree('turn180') / Q.taux, tF = (s - vE) / Q.frein;
    const df = (s * s - vE * vE) / (2 * Q.frein) + (vE * CORPS.pivotMort * tour) / 2;
    const vS = Math.min(CORPS.pivotSortie, (it.sprint ?? 0) > 0.5 ? CORPS.vSprintBalle : Math.max(CORPS.vMarche, CORPS.vTrot * Math.min(1, it.allure) * CORPS.balleV));
    const repart = vS * (0.4167 * (1 - CORPS.pivotMort) * tour + C.relance) + 0.47;
    const co = cotePivot(j, enrouler(hu - atan2(j.v.x, j.v.z)), s, true) < 0 ? 0.2 : -0.2;
    T = tF + tour + C.relance;
    const dx = j.p.x + hx * df + ux * repart + uz * co - b.p.x, dz = j.p.z + hz * df + uz * repart - ux * co - b.p.z, D = hypot(dx, dz);
    const v0 = Math.min(vitesseTouche(D, T, 0), 4.5);
    if (D > 0.04) { vx = (dx / D) * v0; vz = (dz / D) * v0; }
    rot = 0;
  } else if (!veut) {
    // il s'arrête : elle doit être, à la fin, devant l'endroit où il s'arrêtera
    if (s >= 0.35) {
      const net = CORPS.frein * porteDe(j).frein, df = (s * s) / (2 * net);
      T = Math.max(0.14, s / net);
      const dx = j.p.x + hx * (df + C.pres) - b.p.x, dz = j.p.z + hz * (df + C.pres) - b.p.z, D = hypot(dx, dz);
      let v0 = Math.min(vitesseTouche(D, T, 0), s + 1.5);
      // (22/12) à petite allure, elle meurt là où il la veut : trop vive, elle continuait jusque sous lui
      if (s < 2.5) v0 = Math.min(v0, Math.sqrt(8.4 * D));
      if (D > 0.04) { vx = (dx / D) * v0; vz = (dz / D) * v0; }
      rot = 0;
    }
  } else if (j.mode === 'loco' && (raison === 'relance' || Math.abs(ang) < 0.35)) {
    const v0 = pousserDevant(m, j, ux, uz, s, hu, raison);
    T = poussee.T; vx = poussee.x * v0; vz = poussee.z * v0; rot = v0 > 0.05 ? Math.min(1, poussee.roule / v0) : 1; j.cdV = poussee.s;
  } else {
    // il tourne (ou il freine, il finit de se retourner) : la touche suivante est pour un pied qui passera devant ; en virage, quand le
    // corps aura presque fini de tourner, un quart à une demi-seconde plus tard
    const tourne = raison !== 'relance' && Math.abs(ang) > 0.35;
    const vW = (it.sprint ?? 0) > 0.5 ? CORPS.vSprintBalle : Math.max(CORPS.vMarche, CORPS.vTrot * Math.min(1, it.allure) * CORPS.balleV);
    const vm = Math.max(0.8, (s + vW) / 2), pas = 0.5 / cadence(vm, true);
    let T0 = raison === 'relance' ? 0.3 : 0.24;
    if (tourne) for (T0 = 0.22; T0 < 0.56; T0 += 0.04) { corpsDans(j, T0, ux, uz, vW, qC); if (Math.abs(enrouler(hu - qC.h)) < 0.45) break; }
    let suivant = 1 - pied; T = T0;
    if (vm > 1.2) {
      let mieux = Infinity;
      for (let p = 0; p < 2; p++) {
        const t1p = tempsPhase(j, p, 0.88, vm), tour = 2 * pas;
        for (let n = 0; n < 3; n++) {
          const t = t1p + n * tour; if (t < (tourne ? T0 - 0.06 : 0.15)) continue;
          const e = Math.abs(t - T0); if (e < mieux) { mieux = e; T = t; suivant = p; }
        }
      }
    }
    T = Math.min(T, C.tMax);
    // où il sera dans T s, et vers où il courra : la balle devant le bout de ce pied, à cet instant
    corpsDans(j, T, ux, uz, vW, qC);
    const ch = sin(qC.h), cz = cos(qC.h), co = suivant === 0 ? 1 : -1;
    const presT = (avancee(0.88, qC.s) + BOUT + RC - 0.03) * 0.92, lat = co * C.lat;
    const dx = qC.x + ch * presT + cz * lat - b.p.x, dz = qC.z + cz * presT - ch * lat - b.p.z, D = hypot(dx, dz);
    if (dx * ux + dz * uz < 0.05 && !tourne) {
      // elle est déjà plus loin que là où il la veut : il la retient
      const v0 = Math.max(0, s - 2);
      vx = ux * v0; vz = uz * v0;
    } else {
      const v0 = vitesseTouche(D, T, rot);
      vx = (dx / (D || 1)) * v0; vz = (dz / (D || 1)) * v0; j.cdV = qC.s;
    }
    // (pas plus de C.dv m/s d'écart avec lui : une touche, pas une frappe ; sous lui, d'un pas pressé, C.dvSous)
    const ox = vx - j.v.x, oz = vz - j.v.z, o = hypot(ox, oz), oMax = raison === 'sous' || raison === 'presse' ? C.dvSous : C.dv;
    if (o > oMax) { vx = j.v.x + (ox / o) * oMax; vz = j.v.z + (oz / o) * oMax; }
  }
  if (aDesLignes(m) && !sansAide(m, j)) { garderDedans(b, vx, vz, T, rot, 0, Math.sign(butDe(j.e))); vx = eD.x; vz = eD.z; }
  b.v.x = vx; b.v.z = vz; if (b.p.y < R + 0.03) b.v.y = Math.min(b.v.y, 0);
  b.w.x = (vz / R) * rot; b.w.z = (-vx / R) * rot; b.w.y = 0;
  const surface = j.ct?.surface ?? 'avant';
  annoncer(j, m.t, pied, surface, b.p.x, b.p.y, b.p.z, j.ct?.dx ?? ux, j.ct?.dz ?? uz, vx, vz);
  j.cdT = m.t; j.toucheT = m.t; j.cdSuite = m.t + T; j.cdU = veut ? hu : ARRETE;
  m.ev('pousse', { j: j.i, v: hypot(vx - j.v.x, vz - j.v.z), pied, raison, surface });
  return true;
}

/**
 * (22/12) Protéger : de profil (bouclier.js), la balle de l'autre côté du corps, à BOUCLIER.balle m, sur le pied éloigné, tenue là
 * par de petites touches de la semelle ou du pied, une tous les cinquièmes de seconde au plus ; tant que rien ne se passe, il la fait
 * rouler sous sa semelle, d'avant en arrière. Elle passe d'un côté à l'autre du corps par
 * étapes, autour de lui, pas à travers ses jambes. (Avant, un ressort l'y aspirait, jusqu'à 10 m/s en une image.)
 * (ux, uz) : du défenseur vers lui.
 */
function protegerParTouches(m, j, ux, uz, s, d) {
  const b = m.balle, C = JEU.conduite, garde = BOUCLIER.balle, B = j.bq, loin = B ? (B.c > 0 ? 1 : 0) : -1, place = !!B && Math.abs(enrouler(j.cap - B.cap)) < 0.7;
  j.conduit = 1; j.aimA = atan2(ux, uz) + (place ? BOUCLIER.roule * B.c * (Math.floor((m.t - B.t) / BOUCLIER.temps) % 2 ? -1 : 1) : 0);
  if (b.p.y > R + 0.14) { annulerTouche(m, j); return; }
  if (j.cdPrevu != null && m.t < j.cdPrevu - 1e-9) { suivreTouche(m, j, s); return; }
  // sa place : dans l'axe, ou un tiers de tour plus loin si elle est de l'autre côté du corps
  const rx = b.p.x - j.p.x, rz = b.p.z - j.p.z, a0 = d > 0.1 ? atan2(rx, rz) : j.aimA, a = a0 + clamp(enrouler(j.aimA - a0), -1.3, 1.3), sa = sin(a), ca = cos(a);
  if (j.cdPrevu == null) {
    if (m.t - (j.cdT ?? -9) < 0.2) return;
    balleDans(b, j, 0.12, sa, ca, pr1);
    const zone = place ? 0.03 : 0.12, ex = pr1.x - garde, ez = pr1.z - clamp(pr1.z, -zone, zone);
    if (hypot(ex, ez) < (place ? 0.07 : 0.15) && hypot(b.v.x - j.v.x, b.v.z - j.v.z) < 0.8) return;
    if (hypot(pr1.x, pr1.z) > C.jambe + 0.12) { chasser(m, j, ux, uz, s, d, false); return; }
    // (l'impulsion : de là où elle va vers sa place)
    let ix = -ex * sa * 3 - ez * ca * 3 - (b.v.x - j.v.x), iz = -ex * ca * 3 + ez * sa * 3 - (b.v.z - j.v.z); const iL = hypot(ix, iz) || 1; ix /= iL; iz /= iL;
    piedPour(j, b, s, s > 0.6 ? j.v.x / s : sin(j.cap), s > 0.6 ? j.v.z / s : cos(j.cap), choixP, ix, iz);
    // (de profil : le pied éloigné ; 24/12 : sauf si elle est encore de l'autre côté de lui, la jambe s'y croiserait : l'autre pied la fait passer)
    if (place && (loin ? 1 : -1) * (rx * cos(j.cap) - rz * sin(j.cap)) < CROISE.libre) choixP.pied = loin;
    j.cdPied = choixP.pied; j.cdPrevu = m.t + clamp(choixP.dans, 0.1, 0.18); j.cdDebut = m.t; j.cdRaison = 'protege'; j.toucheT = j.cdPrevu;
    balleDans(b, j, j.cdPrevu - m.t, 0, 1, pr1);
    annoncer(j, j.cdPrevu, j.cdPied, place && hypot(b.v.x - j.v.x, b.v.z - j.v.z) < 1 ? 'semelle' : surfacePour(j, j.cdPied, ix, iz, sin(j.cap), cos(j.cap)), pB0.x, b.p.y, pB0.z, ix, iz, b.v.x, b.v.z);
    return;
  }
  // le contact
  j.cdPrevu = null;
  if (d > C.portee) return;
  const T = 0.34, co = j.cdPied === 0 ? 0.08 : -0.08;
  const dx = j.p.x + j.v.x * T + sa * garde + ca * co - b.p.x, dz = j.p.z + j.v.z * T + ca * garde - sa * co - b.p.z, D = hypot(dx, dz), v0 = Math.min(vitesseTouche(D, T, 0), s + 2.5);
  b.v.x = D > 0.03 ? (dx / D) * v0 : 0; b.v.z = D > 0.03 ? (dz / D) * v0 : 0; b.v.y = 0;
  b.w.x = b.w.y = b.w.z = 0;
  j.cdT = m.t; j.cdU = null; j.cdSuite = m.t + T;
  marquerTouche(m, j, j.cdPied, b.v.x, b.v.z);
  m.ev('pousse', { j: j.i, v: hypot(b.v.x - j.v.x, b.v.z - j.v.z), pied: j.cdPied, raison: 'protege', surface: j.ct.surface });
}

/**
 * La balle du porteur, à chaque pas : la direction voulue (le stick, sinon la course, sinon le cap ; en protégeant, à
 * l'opposé du défenseur le plus proche), puis la conduite par touches (15/12, 21/12) ou la protection (22/12). Entre deux
 * touches, la balle n'obéit qu'à ballon.js ; elle ne se perd que si on la prend (tacle, récupération au pied), ou par un geste
 * raté ou une touche qui l'envoie (passe, frappe, gestes : monde.js).
 */
export function pasConduite(m, j) {
  const b = m.balle, it = j.int, A = JEU.aimant;
  j.suit = 0;
  // (correctifs #32) l'amorti de la prise sur ○ (gestePrise) tient aussi la balle : avant, l'aimant s'arrêtait pendant le
  // geste et la balle « prise » s'en allait
  const prise = j.g?.type === 'controle' && !!j.g.donnees?.prise;
  if (b.p.y > 0.45 || !(libre(j) || j.mode === 'frein' || j.mode === 'pivot' || prise)) return;
  const rx = b.p.x - j.p.x, rz = b.p.z - j.p.z, d = hypot(rx, rz), s = hypot(j.v.x, j.v.z);
  // (25/12) il vient de la prendre à un autre, du bout du pied (tacles.js, SORTIE) : il court d'abord à elle, où que pointe le stick
  if (m.t < (j.court ?? -9)) {
    if (d > 0.52) { chasser(m, j, rx / d, rz / d, s, d, false); longerBattu(m, j, j.ch, true); return; }
    j.court = -9;
  }
  if (d > A.rayon) { j.aimA = null; suivre(m, j); return; }
  let ux, uz;
  if (it?.protege) {
    const { o } = adversaireProche(m, j);
    if (o) { const ox = j.p.x - o.p.x, oz = j.p.z - o.p.z, L = hypot(ox, oz) || 1; ux = ox / L; uz = oz / L; } else { ux = sin(j.cap); uz = cos(j.cap); }
  } else {
    if ((it?.allure ?? 0) > 0.05 && (it.dx || it.dz)) { const L = hypot(it.dx, it.dz) || 1; ux = it.dx / L; uz = it.dz / L; }
    else if (s > 0.5) { ux = j.v.x / s; uz = j.v.z / s; }
    // (correctifs #32, D14) arrêté sans stick, la balle reste où elle est (le point ne suit plus le cap : le joueur arrêté
    // regarde la balle, son cap tournait vers elle et la faisait tourner autour de lui à 1 m/s sans fin)
    else if (j.aimA != null) { ux = sin(j.aimA); uz = cos(j.aimA); }
    else { ux = sin(j.cap); uz = cos(j.cap); }
  }
  // (après une touche voulue — crochet, sombrero, jonglage — la balle file où le geste l'a mise)
  // (22/12 : mais son corps la suit ; le stick retourné à cet instant, il se plantait et la laissait filer)
  if (m.t < (j.horsAimant ?? -9)) { if (d > 0.4 && !it?.protege) j.conduit = 1; return; }
  if (it?.protege) protegerParTouches(m, j, ux, uz, s, d); else { conduireParTouches(m, j, ux, uz, s, d); suivre(m, j); }
  b.dernier = j.i; b.dernierT = m.t; b.possesseur = j.i;
  if (b.recepteur === j.i) b.recepteur = null;
}

/**
 * (24/12, Bola : « la poussée du ballon […] quand on accélère avec le ballon ») Il vient de la pousser devant lui : jusqu'à la touche suivante,
 * il court à l'allure pour laquelle il l'a poussée (j.cdV), même s'il veut déjà ralentir, et plus vite qu'elle si elle le distance. Avant, à la
 * fin d'une accélération ou d'un appel, il se mettait à trottiner et la regardait filer deux mètres devant lui, une seconde et demie.
 * (Il s'arrête ou il tourne : c'est chasser.) Écrit j.suit, l'allure qu'il ne quitte pas (corps.js, vitesseVoulue).
 */
function suivre(m, j) {
  const b = m.balle, it = j.int;
  if (b.p.y > 0.45 || !((it?.allure ?? 0) > 0.05) || it.cherche || j.cdPrevu != null) return;
  const L = hypot(it.dx, it.dz); if (!L) return;
  const ux = it.dx / L, uz = it.dz / L, av = (b.p.x - j.p.x) * ux + (b.p.z - j.p.z) * uz;
  if (av < 0.6) return;
  j.suit = Math.max(m.t < (j.cdSuite ?? -9) + 0.1 ? j.cdV ?? 0 : 0, av > 1 ? b.v.x * ux + b.v.z * uz + 1.5 * (av - 0.8) : 0);
}

/** (lot A) La balle est-elle aimantée au pied de j (porteur, au sol, à portée de l'aimant) ? */
export function aimantee(m, j) {
  const b = m.balle;
  return b.possesseur === j.i && b.garde == null && b.p.y < 0.45 && hypot(b.p.x - j.p.x, b.p.z - j.p.z) < JEU.aimant.rayon;
}

// ── le contrôle ──
/**
 * (21/12) Le pied qui contrôle une balle au sol dans h s : celui qui a été annoncé, sinon, en course, celui qui est en l'air,
 * arrêté celui du côté de la balle.
 */
function piedControle(m, j, b, s) {
  if (j.ct && j.ctControle === b.dernierT && Math.abs(j.ct.t - m.t) < 0.2) return j.ct.pied;
  // (un amorti déjà lancé, pasAnticipation : son pied est en l'air, l'autre porte)
  const pg = j.g?.type === 'amorti' ? CLIPS[j.g.nom]?.piedImpact?.pied : null;
  if (pg) return pg === 'g' ? 0 : 1;
  if (s < 1.2) return (b.p.x - j.p.x) * cos(j.cap) - (b.p.z - j.p.z) * sin(j.cap) > 0 ? 0 : 1;
  return piedPour(j, b, s, j.v.x / s, j.v.z / s, choixP).pied;
}
/**
 * (21/12) La balle au sol qui vient à lui : dans combien de temps elle sera à son pied (0 : maintenant ; -1 : elle ne vient
 * pas). D'ici là, comme on fait tous sans y penser, il règle ses derniers pas pour qu'un pied soit en l'air, devant, quand
 * elle arrive (la cadence change de 22 % au plus, 40 % à la fin). À moins de 0,24 s, ce pied est annoncé : le rendu l'y mène, intérieur
 * ouvert vers la balle. Le contrôle attend que la balle soit au pied ; avant, elle changeait de direction toute seule
 * jusqu'à 1,2 m de lui.
 */
export function attendreControle(m, j) {
  const b = m.balle, t = arrivee(b, j, JEU.controleA);
  if (t <= 1.01 * PAS) return t < 0 ? -1 : 0;
  if (t > 0.6 || (j.g && j.g.type !== 'amorti')) return t;
  // (22/12 : au plus près, elle passera hors de sa jambe : ni ses pas ni son pied ne sont pour elle. Un pied sur sept partait frapper
  // dans le vide, vers une balle à deux mètres)
  // (ni si elle vient d'être levée et lui passe au-dessus : la jambe montait la chercher à deux mètres de haut)
  if (rencontre(b, j, t, prR).d > JEU.controleA + 0.3 || hauteurApres(b, t) > 0.55) { oublierControle(m, j); return t; }
  const s = hypot(j.v.x, j.v.z), k = t < 0.3 && j.ctControle === b.dernierT;
  let pied = k ? j.ct.pied : -1;
  if (s > 1 && !j.g) pied = reglerPas(j, t, s, false, (b.p.x + b.v.x * t - j.p.x - j.v.x * t) * cos(j.cap) - (b.p.z + b.v.z * t - j.p.z - j.v.z * t) * sin(j.cap), pied, t < 0.3 ? 0.4 : 0.22);
  if (t < 0.24) {
    if (pied < 0) pied = piedControle(m, j, b, s);
    const L = hypot(b.v.x - j.v.x, b.v.z - j.v.z) || 1, dx = (j.v.x - b.v.x) / L, dz = (j.v.z - b.v.z) / L;
    const surf = k ? j.ct.surface : surfaceControle(j, pied, dx, dz, sin(j.cap), cos(j.cap));
    annoncer(j, m.t + t, pied, surf, b.p.x + b.v.x * t, hauteurApres(b, t), b.p.z + b.v.z * t, dx, dz, b.v.x * 0.3, b.v.z * 0.3);
    j.ctControle = b.dernierT; j.ctN = j.ct.n; j.toucheT = m.t + t;
  }
  return t;
}
/** (22/12) Le pied annoncé pour une balle qui arrivait reprend sa foulée : un autre vient de la dévier, ou elle passera trop loin. */
function oublierControle(m, j) {
  const c = j.ct;
  if (c && c.t > m.t && j.ctN === c.n) { c.t = -9; j.toucheT = m.t - 9; }
}
/** Les pieds annoncés pour une balle qu'un autre a jouée entre-temps. */
export function oublierControles(m) {
  for (const j of m.joueurs) if (j.ctN != null && j.ctControle !== m.balle.dernierT) { oublierControle(m, j); j.ctN = null; }
}
/**
 * (17/12, la grosse passe) Le porteur arme une frappe ou une passe (geste lancé, balle pas encore partie) : au doigt,
 * deux à quatre tirs par match étaient perdus là, un adversaire qui passait à côté ramassait la balle pendant l'armé
 * comme une balle libre. Elle reste au porteur : pour la lui prendre, il faut un tacle ou un contre, comme en course.
 */
const armeBalle = (p) => p.mode === 'geste' && !!p.g && !p.g.fait && (estFrappe(p.g.type) || p.g.type === 'passe');
/**
 * (22/12) Il va jouer la balle : sa passe ou sa frappe est demandée (il règle son pas), attend la fin d'un geste, ou est armée.
 * Le pied part maintenant quand il peut vraiment être à la balle, donc un peu plus tard qu'avant ; sans cette garde, une passe
 * sur deux d'un humain était ramassée entre l'appui et le coup de pied.
 */
export const vaJouer = (p) => !!p.demande || !!p.file || armeBalle(p) || p.tp?.type === 'passeVive';

/** (22/12) Une balle en l'air sur la cuisse, la poitrine ou la tête : devant l'axe du corps (m), et du ballon à cet endroit (m). */
const CORPS_AIR = { cuisse: { devant: 0.26, pres: 0.17, loin: 0.42 }, poitrine: { devant: 0.1, pres: 0.2, loin: 0.36 }, tete: { devant: 0.1, pres: 0.2, loin: 0.34 } };
/**
 * (22/12) Une balle en l'air se prend quand elle touche le corps. Avant, elle s'arrêtait net à 50 ou 70 cm de lui. Vrai s'il
 * faut l'attendre encore (elle s'approche) ou s'il ne peut pas la toucher (elle passe trop loin).
 */
function attendreAir(j, b, surface) {
  const S = CORPS_AIR[surface], cx = b.p.x - j.p.x - sin(j.cap) * S.devant, cz = b.p.z - j.p.z - cos(j.cap) * S.devant, d = hypot(cx, cz);
  if (d <= S.pres) return false;
  return cx * (b.v.x - j.v.x) + cz * (b.v.z - j.v.z) < -0.02 || d > S.loin;
}

const rTete = { x: 0, y: 0, z: 0, o: -1 };
/** (22/12) La tête d'un joueur serré : à un partenaire à moins de 9 m, du côté où il la veut, retombant à ses pieds ; null s'il n'y en a pas. */
function remiseTete(m, j, ux, uz, v) {
  const b = m.balle;
  let mieux = 0.55, o = null;
  for (const k of m.joueurs) {
    if (k.e !== j.e || k === j || k.absent || k.gardien || k.mode === 'sol' || k.mode === 'releve') continue;
    const x = k.p.x + k.v.x * 0.5 - b.p.x, z = k.p.z + k.v.z * 0.5 - b.p.z, d = hypot(x, z);
    if (d < 2.5 || d > 9) continue;
    const c = (x * ux + z * uz) / d - (pression(m, k) ? 0.25 : 0);
    if (c > mieux) { mieux = c; o = k; }
  }
  if (!o) return null;
  const x = o.p.x + o.v.x * 0.5 - b.p.x, z = o.p.z + o.v.z * 0.5 - b.p.z, d = hypot(x, z), t = d / v;
  rTete.x = (x / d) * v; rTete.z = (z / d) * v; rTete.y = Math.min(4, (0.3 - b.p.y) / t + 0.5 * G * t); rTete.o = o.i;
  return rTete;
}

/** Peut-il contrôler la balle libre si elle vient à lui (les refus qui ne dépendent pas de la portée) ? */
export function peutControler(m, j, contact = false, haut = 2) {
  const b = m.balle;
  // (un amorti lancé d'avance, pasAnticipation, attend la balle : il peut la contrôler)
  if (!(libre(j) || (j.g?.type === 'amorti' && j.recup <= 0)) || b.garde != null) return false;
  if (b.dernier === j.i && (m.t - b.dernierT < 0.3 || m.t < (j.leveT ?? -9))) return false; // (23/12 : levée par-dessus l'autre, il la laisse redescendre)
  if (b.possesseur === j.i) return false;
  const pos = b.possesseur != null ? m.joueurs[b.possesseur] : null;
  // la balle d'un porteur qui la conduit de près : c'est l'affaire du tacle, pas d'un contrôle
  // (pour la lui prendre, il faut un tacle ; une balle poussée loin devant, elle, se prend)
  // (bola-app#32 : la balle aimantée d'un porteur, jusqu'à 1 m de lui, ne se prend qu'au tacle ou à la récupération au pied)
  // (22/12 : sauf s'il est déjà dessus et le porteur loin derrière elle : il courait avec la balle dans les jambes, toujours
  // « à l'autre »)
  if (pos && pos !== j && pos.e !== j.e) {
    const dp = hypot(pos.p.x - b.p.x, pos.p.z - b.p.z), dessus = dp > 0.65 && hypot(j.p.x - b.p.x, j.p.z - b.p.z) < 0.3;
    if ((dp < JEU.aimant.garde && !dessus && (pos.mode === 'loco' || pos.mode === 'frein' || pos.mode === 'pivot')) || (vaJouer(pos) && dp < JEU.aimant.gardeArme)) return false;
  }
  // une balle qui vient de changer de pied ne change pas de nouveau tout de suite (plus de possession en ping-pong)
  if (b.dernier != null && m.joueurs[b.dernier].e !== j.e && m.t - b.dernierT < 0.25) return false;
  if (pos && pos !== j && pos.e === j.e && hypot(pos.p.x - b.p.x, pos.p.z - b.p.z) < 1.2) return false;
  if (b.p.y > haut) return false;
  // (24/12) en l'air, dans le mur d'un coup franc : elle passe sous ses pieds ou elle le heurte (contacts.js), il ne la prend pas. Une fois sur
  // trois, la frappe au ras du sol lui restait dans le pied, trente centimètres plus bas
  if (m.mur?.t0 != null && hauteurMur(m, j) > 0.05) return false;
  // (bola-app#26, lot 2) il a demandé une reprise : la balle aérienne se frappe, elle ne se contrôle pas
  if (j.demande && b.p.y > 0.35 && !contact) return false;
  // (après un coup franc, les adversaires ne la touchent pas tant qu'elle n'est pas jouée)
  if (m.ecart?.e === j.e) return false;
  return true;
}
/**
 * La qualité d'un contrôle, de 0 (elle lui rebondit dessus) à 1 (elle va exactement où il veut) : la vitesse de la balle vue de lui (vin),
 * de combien il la tourne (rot), un adversaire sur lui (pr), son équilibre, son caractère, l'aide.
 */
function qualiteControle(m, j, vin, rot, pr, surface, contact, aimant, vise) {
  const b = m.balle;
  let q = (contact ? 1 - 0.15 * clamp((vin - 10) / 8, 0, 1) : 1) - Math.max(0, vin - 7) / 20 - 0.35 * (rot / Math.PI) - 0.2 * pr - 0.3 * j.d - (surface !== 'pied' ? 0.1 : 0) + 0.15 * (j.aide ?? 0) + j.k.controle
    // (lot A) le receveur visé d'une passe la contrôle mieux : il est venu au-devant, il l'attendait
    // (jusqu'à 7 m/s ; plus rien au-delà de 14 m/s : une passe trop appuyée reste dure à contrôler)
    + (b.recepteur === j.i ? 0.25 * clamp((14 - vin) / 7, 0, 1) : 0) + (aimant ? 0.2 : 0);
  q = clamp(q, 0, 1);
  // (17/12 soir, « que les passes soient réussies le plus souvent ») la passe qui lui est destinée, sous JEU.receveur.vMax :
  // un contrôle propre (q au moins JEU.receveur.q), la balle ne lui rebondit plus dessus
  if (vise && vin < JEU.receveur.vMax && surface !== 'tete') q = Math.max(q, JEU.receveur.q);
  return q;
}
/** (le une-deux : la passe de j à X, puis la remise de X à j, reprise par j dans les 4,5 s) */
function compterUneDeux(m, j) {
  const [p1, p2] = m.passes;
  if (p1 && p2 && !p2.compte && p1.de === j.i && p2.de === p1.a && p2.a === j.i && m.t - p1.t < 4.5) {
    p2.compte = true; m.stats.uneDeux++; m.ev('uneDeux', { j: j.i, o: p1.a });
  }
}
/**
 * Un joueur qui veut la balle et l'a à portée la contrôle (ou la rate). Renvoie vrai s'il l'a touchée.
 */
export function pasControle(m, j, contact = false, aimant = false) {
  const b = m.balle;
  if (!peutControler(m, j, contact)) return false;
  // la portée se mesure depuis la surface qui touche : le pied prévu le plus proche, la cuisse (0,15 m devant le
  // corps), le buste ou la tête (l'axe du corps)
  let dh;
  if (b.p.y < 0.35) dh = piedProche(j, b, false).d;
  else if (b.p.y < 0.95) dh = hypot(b.p.x - j.p.x - sin(j.cap) * 0.15, b.p.z - j.p.z - cos(j.cap) * 0.15);
  else dh = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  // (contact : la balle vient de heurter ses jambes ou son buste, contacts.js ; il la contrôle de là, moins bien)
  if (contact) dh = Math.min(dh, 0.3);
  // (lot A) la prise aimantée d'une balle libre : elle vient au pied (monde.js choisit qui, à 1,2 m au plus)
  if (aimant) dh = Math.min(dh, 0.3);
  // (17/12 soir) celui que la passe vise la prend d'un peu plus loin (JEU.receveur.portee)
  const vise = b.recepteur === j.i && b.dernier != null && m.joueurs[b.dernier].e === j.e;
  if (dh > JEU.porteeControle + (vise ? JEU.receveur.portee : 0)) return false;
  const vrx = b.v.x - j.v.x, vry = b.v.y, vrz = b.v.z - j.v.z;
  const vin = hypot(vrx, vry, vrz);
  const surface = b.p.y < 0.35 ? 'pied' : b.p.y < 0.95 ? 'cuisse' : b.p.y < 1.45 ? 'poitrine' : 'tete';
  if (!contact && surface !== 'pied' && attendreAir(j, b, surface)) return false;
  // la balle s'éloigne déjà du joueur : rien
  if (!aimant && (b.p.x - j.p.x) * vrx + (b.p.z - j.p.z) * vrz > 0.2 && vin > 1.5 && dh > 0.3) return false;
  const it = j.int ?? {};
  const pr = pression(m, j);
  // la sortie voulue : le stick (sinon vers l'avant du jeu)
  // (22/12 : le stick lui-même ; pendant sa course automatique au-devant de la passe, elle repartait vers le passeur)
  const V = noterVeut(m, j, it);
  let ux = V.dx, uz = V.dz;
  if (!(ux || uz) || V.a < 0.03) { ux = 0; uz = sens(j.e); }
  // (25/12 : l'ordinateur court vers la balle, souvent vers son propre but ; de la tête, c'est là qu'il la remettait. Il l'envoie où il veut jouer)
  if (surface === 'tete' && !(m.humains[j.e] && m.controle[j.e] === j.i)) { suiteDe(m, j, VP); ux = sin(VP.h); uz = cos(VP.h); }
  const L = hypot(ux, uz) || 1; ux /= L; uz /= L;
  const sj = hypot(j.v.x, j.v.z);
  // (22/12) poussée selon ce que sa course lui donne déjà dans cette direction : lancée à contre-course à la vitesse de sa
  // course (4 m/s dans son dos), la balle lui échappait le temps qu'il se retourne ; un contrôle qui tourne se fait court
  // (22/12) en l'air, elle met un tiers à une demi-seconde à retomber, et le geste le freine : elle part doucement, juste
  // devant lui ; sans stick, elle lui tombe au pied
  const su = j.v.x * ux + j.v.z * uz, allant = V.a > 0.05 && !!(V.dx || V.dz);
  const vs = surface !== 'pied' ? (allant || sj > 1.5 ? clamp(0.55 * Math.max(0, su) + 0.7, 0.7, 2.6) : 0.3) : sj < 0.8 ? 0.5 : clamp(su + 1, 0.8, sj + 1);
  const bh = hypot(b.v.x, b.v.z);
  const rot = bh > 0.5 ? Math.abs(enrouler(atan2(ux, uz) - atan2(b.v.x, b.v.z))) : 0;
  const q = qualiteControle(m, j, vin, rot, pr, surface, contact, aimant, vise);
  const rng = m.rng.touches;
  // le rebond sur la surface : la vitesse relative réfléchie (la normale fait face à la balle), amortie
  const ep = { pied: 0.35, cuisse: 0.45, poitrine: 0.3, tete: 0.6 }[surface];
  const bruit = (1 - q) * 0.25;
  const rfx = -vrx * ep + rng.normal() * bruit * vin * 0.3, rfz = -vrz * ep + rng.normal() * bruit * vin * 0.3;
  // (la cuisse ne relève presque plus la balle, la poitrine la laisse tomber : elle retombe sous la gravité)
  const rfy = surface === 'poitrine' ? 0 : Math.abs(vry) * ep * 0.5 + (surface === 'cuisse' ? 0.15 : 0);
  let ox, oy, oz, remise = null;
  // (22/12) la tête : seul, celui pour qui elle est l'amortit et elle tombe devant lui ; serré, il la remet à un partenaire
  const tete = surface === 'tete' && (pr > 0 || !(vise || (m.humains[j.e] && m.controle[j.e] === j.i)));
  if (tete) {
    // une tête : la balle repart vers où il veut, à 0,55 de sa vitesse, un peu levée
    const sv = 0.55 * vin + 2;
    remise = remiseTete(m, j, ux, uz, clamp(sv, 4.5, 8));
    if (remise) { ox = q * remise.x + (1 - q) * rfx; oz = q * remise.z + (1 - q) * rfz; oy = remise.y; }
    else { ox = q * ux * sv + (1 - q) * rfx + j.v.x * 0.3; oz = q * uz * sv + (1 - q) * rfz + j.v.z * 0.3; oy = 1.2 + rng.u() * 1.5; }
  } else {
    ox = q * (ux * vs) + (1 - q) * rfx + j.v.x * (1 - q);
    oz = q * (uz * vs) + (1 - q) * rfz + j.v.z * (1 - q);
    oy = (1 - q) * rfy;
  }
  let rate = false;
  if (q < 0.35 && vin > 4) {
    // (bola-app#26, lot 2) le contrôle raté part vraiment : la balle repart de la surface, dans la réflexion de sa
    // vitesse relative (bruitée), avec 40 % (q = 0,35) à 70 % (q = 0) de cette vitesse
    const part = 0.4 + 0.3 * (0.35 - q) / 0.35;
    let rx = -vrx, rz = -vrz;
    const rl = hypot(rx, rz) || 1;
    const dev = rng.normal() * 0.45;
    const c = cos(dev), sn = sin(dev);
    const dx = (rx / rl) * c + (rz / rl) * sn, dz = -(rx / rl) * sn + (rz / rl) * c;
    const sv = part * vin;
    ox = j.v.x + dx * sv; oz = j.v.z + dz * sv; oy = surface === 'pied' ? 0.3 + rng.u() * 0.8 : Math.abs(vry) * 0.3 + 0.5;
    rate = true;
  } else if (!remise) {
    controlerDedans(m, j, ox, oz, oy); ox = eD.x; oz = eD.z;
    // (24/12 : amortie de la tête, de la poitrine ou de la cuisse, elle retombe du côté d'où elle vient, pas à travers lui)
    if (surface !== 'pied' && !tete) {
      const x = b.p.x - j.p.x, z = b.p.z - j.p.z, D = hypot(x, z), nx = D > 0.12 ? x / D : sin(j.cap), nz = D > 0.12 ? z / D : cos(j.cap), w = (ox - j.v.x) * nx + (oz - j.v.z) * nz;
      if (w < 0.8) { ox += nx * (0.8 - w); oz += nz * (0.8 - w); }
      // (25/12 : lancé vers son propre but, c'est dans son filet qu'il la faisait retomber, devant lui : elle tombe à côté)
      const chez = Math.sign(butDe(j.e));
      if (oz * chez > 0.5 && aDesLignes(m) && !sansAide(m, j)) {
        controlerDedans(m, j, ox, oz, oy);
        if ((oz - eD.z) * chez > 0.4) { const c = Math.sign(Math.abs(b.p.x) > 0.4 ? b.p.x : ox || 1); ox = c * clamp(ox * c, 1.8, 3); oz = eD.z; }
      }
    }
  }
  const bvx = b.v.x, bvz = b.v.z, b0T = b.dernierT;
  if (surface === 'poitrine' || surface === 'cuisse') taper(m, j, bvx - ox, b.v.y - oy, bvz - oz, b); // (31/12 : rien ne l'avait préparée, il l'encaisse)
  b.v.x = ox; b.v.y = oy; b.v.z = oz;
  if (b.p.y < R + 0.02 && oy <= 0) rouler(b); else { b.w.x *= 0.3; b.w.y *= 0.3; b.w.z *= 0.3; }
  if (rate || q < 0.5) remise = null;
  // (24/12 : une tête qui l'envoie à plusieurs mètres, c'est un dégagement ; elle restait « à lui », personne n'y allait)
  const ecart = hypot(ox - j.v.x, oz - j.v.z), possede = !rate && !remise && (q >= 0.35 || ecart < 3) && !(tete && ecart > 3);
  j.controleQ = q; j.controleT = m.t;
  // (lancé, raté de très peu : il trébuche sur la balle qui part)
  if (rate && q < 0.15 && sj > 5) { trebucher(j); m.ev('trebuche', { j: j.i }); }
  const etaitTir = b.tir;
  toucher(m, j, { possede });
  if (!possede) b.possesseur = null;
  if (remise) { b.recepteur = remise.o; j.recup = Math.max(j.recup, 0.2); }
  j.toucheT = m.t;
  // (21/12) son contrôle l'a déjà envoyée où il va : pas de seconde touche un dixième de seconde plus tard pour « tourner »
  if (possede && surface === 'pied' && !rate) { j.cdT = m.t; j.cdU = atan2(ux, uz); j.cdSuite = m.t + 0.3; j.cdPrevu = null; }

  // l'animation (bola-app#26) : chaque surface a son geste, au pied qui touche (côté de la balle) ; un amorti déjà
  // lancé par l'anticipation (pasAnticipation) continue, calé pour que son contact tombe maintenant
  let clip = null;
  const piedC = surface === 'pied' || (surface === 'cuisse' && b.p.y < 0.6) ? piedControle(m, j, b, sj) : null;
  if (piedC != null) {
    // l'impulsion du pied : ce qui sort moins ce qui arrive
    const ix = ox - bvx, iz = oz - bvz, iL = hypot(ix, iz), dx = iL > 0.3 ? ix / iL : sin(j.cap), dz = iL > 0.3 ? iz / iL : cos(j.cap);
    const surf = j.ct && j.ctControle === b0T && Math.abs(j.ct.t - m.t) < 0.2 ? j.ct.surface : surfaceControle(j, piedC, dx, dz, sin(j.cap), cos(j.cap));
    annoncer(j, m.t, piedC, surf, b.p.x, b.p.y, b.p.z, dx, dz, ox, oz);
    j.ctControle = null;
  }
  // (lot 2) un amorti anticipé qui ne va plus : la balle arrive de l'autre côté, ou le joueur a été poussé et court
  // (plus de 1,6 m/s) : il est repris par le geste juste
  if (j.g?.type === 'amorti') {
    const ga = (b.p.x - j.p.x) * cos(j.cap) - (b.p.z - j.p.z) * sin(j.cap) > 0;
    const pa = j.g.nom === 'chest' ? null : CLIPS[j.g.nom]?.piedImpact?.pied; // (la poitrine : d'aucun côté)
    if (sj > 1.6 || (pa && (pa === 'g') !== ga && Math.abs((b.p.x - j.p.x) * cos(j.cap) - (b.p.z - j.p.z) * sin(j.cap)) > 0.05)) { j.g = null; j.mode = 'loco'; }
  }
  if (j.g?.type !== 'amorti') {
    const c = clipControle(j, b, surface, sj, vin, possede, piedC);
    if (c) { clip = c.nom; lancerGeste(j, c.nom, { depuis: Math.max(0, c.impact - 0.06) / duree(c.nom), taux: c.taux, fin: Math.min(duree(c.nom), c.impact + c.apres), type: 'controle', donnees: { surface } }); }
  } else { clip = j.g.nom; j.g.type = 'controle'; j.g.donnees = { ...j.g.donnees, surface }; }
  m.ev('controle', { j: j.i, q, vin, surface, possede, rate, tir: !!etaitTir, clip, sj, gauche: (b.p.x - j.p.x) * cos(j.cap) - (b.p.z - j.p.z) * sin(j.cap) > 0 });
  if (possede) compterUneDeux(m, j);
  return true;
}


// ── les gestes du contrôle (bola-app#26) ──
/**
 * Le clip d'un contrôle : au pied, l'amorti sur place (trap) quand le joueur est presque arrêté, la réception en
 * course (receive) sur une balle forte en courant, rien (la course continue) sinon ; pied levé (stall) pour une balle
 * entre 0,35 et 0,7 m ; la cuisse (knee) de 0,7 à 0,95 m ; la poitrine (chest, la cambrure de header_soccerball) ;
 * la tête debout (head_std). Le clip est celui du pied (ou de la cuisse) du côté de la balle. impact : l'instant du
 * contact dans le clip (s), apres : ce que la simulation en joue après (s de clip : 0,25 à 0,3, le joueur rejoue
 * vite ; le rendu laisse le clip finir pendant son fondu vers la course).
 */
export function clipControle(j, b, surface, sj, vin, possede = true, pied0 = null) {
  const fx = sin(j.cap), fz = cos(j.cap);
  const gauche = pied0 != null ? pied0 === 0 : (b.p.x - j.p.x) * fz - (b.p.z - j.p.z) * fx > 0; // la balle à gauche du joueur (ou le pied annoncé)
  const cote = (base, piedDuBase) => {
    // base touche du pied piedDuBase (« g » ou « d ») ; son miroir est base_l (ou l'inverse)
    const veut = gauche ? 'g' : 'd';
    const alt = base.endsWith('_l') ? base.slice(0, -2) : base + '_l';
    return veut === piedDuBase || !CLIPS[alt] ? base : alt;
  };
  const pied = (n) => CLIPS[n]?.piedImpact?.pied ?? 'd';
  const imp = (n) => impactDe(n);
  let nom = null, taux = 1.2, apres = 0.5;
  // (une balle presque arrêtée à ses pieds, l'engagement : elle se prend sans geste)
  if (vin < 2.5 && surface === 'pied') return null;
  if (surface === 'pied') {
    if (b.p.y > 0.22 && sj < 2.5) { nom = cote('stall', pied('stall')); apres = 0.3; }
    else if (sj < 1.6) { nom = cote('trap', pied('trap')); taux = 1.25; apres = 0.25; }
    else if (sj < 2 && vin > 7 && possede) return { nom: 'receive', impact: 3 / 30, taux: 1.3, apres: 0.55 };
  } else if (surface === 'cuisse') {
    nom = b.p.y < 0.7 && sj < 2.5 ? cote('stall', pied('stall')) : cote('knee', pied('knee'));
    taux = 1.4; apres = 0.25;
  } else if (surface === 'poitrine') {
    // (aeriea) l'amorti de la poitrine : la cambrure de header_soccerball (chest) ; à défaut, trap et la couche du rendu
    if (CLIPS.chest) { nom = 'chest'; taux = 1.1; apres = 0.3; } else { nom = cote('trap', pied('trap')); taux = 1.2; apres = 0.3; }
  }
  else if (surface === 'tete') { nom = 'head_std'; taux = 1.5; apres = 0.3; }
  if (!nom || !CLIPS[nom]) return null;
  return { nom, impact: imp(nom), taux, apres };
}

/**
 * (bola-app#32, lot A2) La prise d'une balle libre sur ○ par un humain : un geste à voir, l'amorti du pied (trap) du côté de
 * la balle, joué vite (0,2 s) ; il se coupe comme tout contrôle dès qu'une autre touche arrive. Lancé (plus de 3,5 m/s)
 * la course continue, le pied va à la balle (rendu). Rien si un contrôle est déjà joué.
 */
export function gestePrise(m, j) {
  const b = m.balle;
  if (j.g || hypot(j.v.x, j.v.z) > 3.5) return;
  const c = clipControle(j, b, 'pied', 0, 9, true);
  if (!c) return;
  lancerGeste(j, c.nom, { depuis: Math.max(0, c.impact - 0.1) / duree(c.nom), taux: 1.5, fin: Math.min(duree(c.nom), c.impact + 0.2), type: 'controle', donnees: { surface: 'pied', prise: true } });
  m.ev('prise', { j: j.i, clip: c.nom });
}

/**
 * (correctifs #32, D1 du contrôle du code, D3 du contrôle du jeu) La prise aimantée d'une balle libre : ○ d'un humain (à
 * 1,2 m au plus, la balle vient à lui), ou l'IA à la portée du pied (JEU.aimant.priseIA). Le joueur devient le porteur
 * et pasConduite ramène la balle au pied (écart de vitesse borné juste après la prise : elle roule vers lui, elle n'est
 * pas aspirée). Avant : pasControle donnait à la balle la sortie d'un contrôle orienté (3 à 4 m/s vers l'avant) pendant
 * que l'amorti plantait le joueur ; la balle « prise » finissait à 2,3-2,8 m. L'amorti du pied (gestePrise) n'est lancé
 * qu'à l'arrivée de la balle (monde.js, à 0,6 m), pour que son contact tombe sur elle.
 */
export function prendreBalle(m, j) {
  const b = m.balle;
  if (!libre(j) || b.garde != null || b.possesseur === j.i) return false;
  if (b.dernier != null && b.dernier !== j.i && m.joueurs[b.dernier].e !== j.e && m.t - b.dernierT < 0.25) return false;
  if (m.ecart?.e === j.e) return false;
  const vin = hypot(b.v.x - j.v.x, b.v.z - j.v.z), sj = hypot(j.v.x, j.v.z);
  const gauche = (b.p.x - j.p.x) * cos(j.cap) - (b.p.z - j.p.z) * sin(j.cap) > 0;
  toucher(m, j);
  j.aimA = null; j.controleQ = 1; j.controleT = m.t;
  m.ev('controle', { j: j.i, q: 1, vin, surface: 'pied', possede: true, rate: false, tir: false, clip: null, sj, gauche, prise: true });
  compterUneDeux(m, j);
  return true;
}

// ── la prise au pied, dessinée (22/12, controles.js) ──
const VP = { stop: true, h: 0, v: 0, sprint: false }, GP = { p: 0, x: 0, z: 0 }, qB = { x: 0, z: 0, cap: 0 }, oP = { x: 0, z: 0 }, vP = { x: 0, z: 0 };
/** Il prend la balle d'un contrôle dessiné : son pied y va, ou vient de la toucher. */
export const enPrise = (j) => j.g?.type === 'controle' && !!j.g.donnees?.ctl;

/**
 * Ce qu'il veut faire de la balle qui arrive (out : stop, h : le cap, v : l'allure) : le stick d'un humain, et rien, c'est l'arrêter ;
 * pour l'IA, sa course de porteur : vers le but, loin de celui qui la presse, et jamais droit dans ses jambes.
 */
function suiteDe(m, j, out, h = 0) {
  if (m.humains[j.e] && m.controle[j.e] === j.i) {
    const V = noterVeut(m, j, j.int ?? {});
    out.stop = V.a < 0.06 || !(V.dx || V.dz); out.sprint = !out.stop && V.s > 0.5;
    // (23/12) stick au repos, mais lancé : il ne plante pas ses appuis pour l'arrêter net, il la prend dans sa foulée, puis ralentit
    // (sa vitesse au début du geste : le même choix du premier appui jusqu'au bout)
    const E = enPrise(j) ? j.g.donnees.elan : null, s = E ? E.v : hypot(j.v.x, j.v.z);
    if (out.stop && s > 2.2 && j.aide) { out.stop = false; out.h = E ? E.h : atan2(j.v.x, j.v.z); out.v = 0.72 * s; longerLigne(m, j, out, h); return out; }
    out.h = out.stop ? j.cap : atan2(V.dx, V.dz);
    out.v = out.stop ? 0 : clamp((V.a * CORPS.vTrot + V.s * (CORPS.vSprint - CORPS.vTrot)) * CORPS.balleV, 1.2, CORPS.vSprintBalle);
    if (!out.stop && j.aide) longerLigne(m, j, out, h);
    return out;
  }
  const { o, d } = adversaireProche(m, j);
  let cx = clamp(-j.p.x * 0.2, -3, 3);
  if (o && d < 3.5) cx = j.p.x + Math.sign(j.p.x - o.p.x || 1) * 4;
  if (Math.abs(j.p.x) > BX - 2.2) cx = Math.sign(j.p.x) * (BX - 5);
  let ux = cx - j.p.x, uz = butDe(1 - j.e) - j.p.z; const L = hypot(ux, uz) || 1; ux /= L; uz /= L;
  if (o && d < 2.6 && d > 1e-6) {
    const ox = (o.p.x - j.p.x) / d, oz = (o.p.z - j.p.z) / d;
    if (ux * ox + uz * oz > 0.45) { const s = -oz * ux + ox * uz < 0 ? -1 : 1; ux = -oz * s - 0.3 * ox; uz = ox * s - 0.3 * oz; }
  }
  out.stop = false; out.sprint = false; out.h = atan2(ux, uz); out.v = 4.8;
  longerLigne(m, j, out, h);
  return out;
}

/**
 * Près d'une ligne, la sortie se couche le long : le contrôle ne met pas la balle dehors tout seul (courir vers une balle qui file en
 * touche, c'est vouloir la garder). h : dans combien de temps il la touche. (24/12 : la ligne peinte, pas la barrière un mètre derrière)
 */
function longerLigne(m, j, out, h) {
  balleApres(m.balle, h, pB0);
  const mur = m.terrain === 'rue', L = 0.42 * out.v + 0.7, sx = Math.sign(pB0.x) || 1, sz = Math.sign(pB0.z) || 1; let s = sin(out.h), k = cos(out.h);
  // (la part de sa sortie qu'il peut mettre vers la ligne ; à moins de 25 cm d'elle, aucune : il rentre un peu)
  const part = (reste) => clamp(reste / L, -0.3, 1);
  const mx = part((mur ? BX - 0.35 : LX - 0.25) - Math.abs(pB0.x)), mz = Math.abs(pB0.x) < BUT_DL - 0.2 && sz !== Math.sign(butDe(j.e)) ? 1 : part((mur ? BZ - 0.35 : LB - 0.25) - Math.abs(pB0.z));
  if (s * sx <= mx && k * sz <= mz) return;
  // (droit sur la ligne : du côté du but d'en face)
  if (s * sx > mx) { s = sx * mx; k = Math.sign(Math.abs(k) > 0.12 ? k : butDe(1 - j.e) - pB0.z) * Math.sqrt(1 - mx * mx); }
  if (k * sz > mz) { k = sz * mz; const c = Math.sign(s || -sx) * Math.sqrt(1 - mz * mz); s = c * sx > mx ? sx * mx : c; }
  const n = hypot(s, k), v = out.v * Math.max(0.45, s * sin(out.h) + k * cos(out.h));
  if (n < 0.25) { out.v = 1.2; return; }
  out.h = atan2(s, k); out.v = Math.max(1.2, Math.min(v, out.v * n));
}

/** Cette balle qui retombe, a-t-il envie de la cueillir du pied plutôt que de la poitrine ou de la cuisse ? Tiré une fois pour chaque balle. */
export const envieDuPied = (b, j) => (Math.abs(Math.round(b.dernierT * 120) * 104729 + j.i * 7919) % 997) / 997 < 0.45;
/** Au-delà, aucune prise ne tient vraiment : la balle lui arrive dessus et il s'arrange (pasControle). */
const SEUIL_PRISE = 5.2;
/**
 * La balle au sol qui arrive : dès qu'une prise tient, un tiers de seconde avant le contact au plus, le geste part (controles.js). Rend vrai
 * s'il part.
 */
function lancerPrise(m, j) {
  const b = m.balle, { o, d } = adversaireProche(m, j);
  suiteDe(m, j, VP, 0.25);
  GP.p = o ? clamp((1.9 - d) / 1.1, 0, 1) : 0; if (o && d > 1e-6) { GP.x = (o.p.x - j.p.x) / d; GP.z = (o.p.z - j.p.z) / d; }
  // (la semelle, le geste du futsal : de temps en temps, tirée une fois pour chaque balle qui arrive)
  const tire = (Math.abs(Math.round(b.dernierT * 120) * 7919 + j.i * 104729) % 997) / 997, gout = tire < (VP.stop ? 0.5 : 0.22) ? 0.9 : 0;
  let C = choisirPrise(j, b, VP, GP, gout);
  // (elle vole : la poitrine, la cuisse, le pied qui monte la chercher, sim/aeriens.js)
  const A = b.p.y > 0.4 || b.v.y > 1 ? choisirAir(j, b, VP, envieDuPied(b, j) ? 0.7 : 0) : null, air = !!A && (!C || A.cout < C.cout);
  if (air) C = A;
  // (il attend le dernier moment pour choisir ; une balle qui se traîne jusqu'à lui, elle, est déjà là)
  if (!C || C.cout > SEUIL_PRISE || (C.T > (air ? TEMPS_AIR : TEMPS_PRISE).part && (air || arrivee(b, j, 0.62) > 0.12))) return false;
  const D = air ? tracerAir(j, C, VP) : tracerPrise(j, C, VP);
  D.elan = { v: hypot(j.v.x, j.v.z), h: atan2(j.v.x, j.v.z) };
  D.b0 = b.dernierT; D.stop = VP.stop; D.vers = VP.h; D.dit = 0; D.cout = C.cout;
  // (un adversaire sur lui, vu de lui : le bras de ce côté-là le tient, rendu/controles.js)
  if (GP.p > 0.05) D.gene = { p: GP.p, lat: GP.x * cos(D.h0) - GP.z * sin(D.h0), av: GP.x * sin(D.h0) + GP.z * cos(D.h0) };
  lancerGeste(j, 'prise_' + C.type, { type: 'controle', fin: D.F.duree, impact: D.F.T, donnees: D });
  balleApres(b, D.F.T, pB0); balleApres(b, D.F.T + 0.02, pC0); D.ix = (pC0.x - pB0.x) / 0.02; D.iz = (pC0.z - pB0.z) / 0.02;
  sortiePrise(j, D, D.F.T, 0, VP, oP); D.vs = hypot(oP.x, oP.z); D.biais = VP.stop || D.vs < 0.3 ? 0 : enrouler(atan2(oP.x, oP.z) - VP.h);
  annoncerPrise(m, j, true);
  return true;
}

/**
 * La vitesse à donner à la balle au contact (à l'instant t du geste ; retard : ce qu'il reste avant) : pour qu'elle soit devant son pied,
 * là où son corps sera quand l'autre pied passera ; à l'arrêt, qu'elle meure devant lui.
 */
function sortiePrise(j, D, t, retard, V, out) {
  if (D.air) return sortieAir(j, D, t, retard, V, out);
  const b = pB0, T2 = V.stop ? 0.5 : V.sprint ? 0.5 : 0.42, c = D.c;
  // (où est la balle au contact, et où sera le corps T2 plus tard)
  corpsPrise(j, D, t - retard, retard, qB); const h0 = qB.cap, ici = D.F.touches[0].ici, s0 = sin(h0), k0 = cos(h0);
  b.x = qB.x + c * ici[0] * k0 + ici[1] * s0; b.z = qB.z - c * ici[0] * s0 + ici[1] * k0;
  corpsPrise(j, D, t - retard, retard + T2, qB);
  if (V.stop) {
    const s = sin(qB.cap), k = cos(qB.cap), x = qB.x + 0.38 * s + 0.1 * c * k - b.x, z = qB.z + 0.38 * k - 0.1 * c * s - b.z, d = hypot(x, z);
    const v = d > 0.06 ? Math.min(vitesseTouche(d, T2, 1), 2.6) : 0;
    out.x = d > 0 ? (x / d) * v : 0; out.z = d > 0 ? (z / d) * v : 0;
    return out;
  }
  const s = sin(V.h), k = cos(V.h), va = Math.max(0.8, vitesseA(D, t + T2)), devant = avancee(0.88, va) + BOUT + RC - 0.03;
  const x = qB.x + s * devant - c * k * 0.08 - b.x, z = qB.z + k * devant + c * s * 0.08 - b.z, d = hypot(x, z), v = Math.min(vitesseTouche(d, T2 - 0.02, 1), 8.2);
  out.x = (x / (d || 1)) * v; out.z = (z / (d || 1)) * v;
  if (d > 0.05) contourner(j, D, t, retard, T2, b, v, out);
  return out;
}
/** Prise en l'air : elle retombe devant lui, un pied plus loin que là où son corps sera quand elle arrivera à hauteur de ce pied. */
function sortieAir(j, D, t, retard, V, out) {
  const S = FICHES[D.type], c = D.c, ici = D.F.touches[0].ici, y1 = Math.max(POSE, D.y - (D.jambe ? 0.16 : 0.03)), tc = S.tient + (S.vy + Math.sqrt(S.vy * S.vy + 2 * G * (y1 - POSE))) / G;
  corpsPrise(j, D, t - retard, retard, qB); const s0 = sin(qB.cap), k0 = cos(qB.cap), rx = c * ici[0] * k0 + ici[1] * s0, rz = -c * ici[0] * s0 + ici[1] * k0, x0 = qB.x + rx, z0 = qB.z + rz, h0 = qB.cap;
  corpsPrise(j, D, t - retard, retard + tc, qB);
  // (30/12 : le pied levé cède avec elle, elle vient déjà de 10 cm vers lui ; sans le compter, elle retombait trop près)
  const d1 = V.stop ? 0.54 : 0.56, en = D.jambe ? 0.5 * (S.mou ?? MOU) * S.tient : 0, fx = qB.x, fz = qB.z, h = aCoteDeLui(j, D, t, retard, x0, z0, V.stop ? qB.cap : V.h, d1, tc, enrouler(qB.cap - h0)), x = fx + sin(h) * d1 + c * cos(h) * 0.07 - x0 - en * D.ix, z = fz + cos(h) * d1 - c * sin(h) * 0.07 - z0 - en * D.iz, d = hypot(x, z), v = Math.min(d / Math.max(0.12, tc - en), V.stop ? 1.6 : 5.2);
  out.x = (x / (d || 1)) * v; out.z = (z / (d || 1)) * v;
  return out;
}
/**
 * (24/12) Prise de la poitrine, de la cuisse ou du pied levé, elle retombe à côté de lui, jamais à travers : il veut repartir dans son dos, la
 * balle est devant lui, elle le traversait pendant qu'il se retournait. Elle va de (x0, z0) à d m de lui, dans la direction h, T s plus tard ;
 * on la ramène du côté où il tourne (tour) jusqu'à ce que son vol évite le corps qui bouge, et c'est lui qui tourne autour. t : l'instant du
 * geste où elle part, dans retard s. Rend la direction.
 */
const corpsVol = Array.from({ length: 9 }, () => ({ x: 0, z: 0, cap: 0 }));
function aCoteDeLui(j, D, t, retard, x0, z0, h, d, T, tour) {
  const N = corpsVol.length; for (let i = 0; i < N; i++) corpsPrise(j, D, t - retard, retard + (T * (i + 1)) / N, corpsVol[i]);
  corpsPrise(j, D, t - retard, retard, qB); const rx = x0 - qB.x, rz = z0 - qB.z, F = corpsVol[N - 1], lim = Math.min(hypot(rx, rz), 0.28) - 0.02, hr = atan2(rx, rz), e = enrouler(hr - h);
  const c = Math.abs(tour) > 0.3 && Math.abs(e) > 1.6 ? -Math.sign(tour) : Math.sign(e) || 1; let mieux = -1, bon = hr;
  // (30/12) le pied levé cède avec elle : elle s'enfonce de 10 cm vers lui avant de repartir. On la croyait partir de l'endroit où il la touche,
  // et elle lui passait dans le tibia
  const S = FICHES[D.type], tient = S.tient, mou = D.jambe ? S.mou ?? MOU : 0, en = 0.5 * mou * tient;
  for (let k = 0; k < 40; k++) {
    const a = h + c * 0.08 * k, vx = (F.x + sin(a) * d - x0 - en * D.ix) / (T - en), vz = (F.z + cos(a) * d - z0 - en * D.iz) / (T - en); let pres = 9;
    for (let i = 0; i < N; i++) {
      const u = (T * (i + 1)) / N, w = tient * mou * enfonce(Math.min(1, u / tient));
      pres = Math.min(pres, hypot(x0 + vx * u + w * (D.ix - vx) - corpsVol[i].x, z0 + vz * u + w * (D.iz - vz) - corpsVol[i].z));
    }
    if (pres >= lim) return a;
    if (pres > mieux) { mieux = pres; bon = a; }
  }
  return bon;
}
/**
 * La balle ne repart pas à travers lui : ni dans sa jambe d'appui, qui ne bouge pas, ni dans son corps, qui se retourne et s'en va. Elle
 * passe à côté, du plus petit angle qu'il faut (56° au plus). (30/12) D.ix, D.iz : sa vitesse d'arrivée. Le pied cède, elle s'enfonce avec
 * lui avant de repartir (controles.js, enfonce) : son chemin part de là, pas de l'endroit où il la touche.
 */
function contourner(j, D, t, retard, T2, b, v, out) {
  const c = D.c, A = D.F.appuis.O[0], s0 = sin(D.h0), k0 = cos(D.h0), en = 0.5 * (FICHES[D.type].mou ?? MOU) * D.F.touches[0].tient;
  corpsPrise(j, D, t - retard, retard, qB); const x0 = qB.x, z0 = qB.z; corpsPrise(j, D, t - retard, retard + T2, qB);
  const vx = (qB.x - x0) / T2, vz = (qB.z - z0) / T2, ax = x0 + c * A[2] * k0 + A[3] * s0 - b.x, az = z0 - c * A[2] * s0 + A[3] * k0 - b.z, h = atan2(out.x, out.z);
  let bon = Infinity, hb = h;
  for (let n = -7; n <= 7; n++) {
    const a = h + n * 0.14, dx = sin(a) * v, dz = cos(a) * v; let cout = 0.045 * n * n;
    // (la jambe d'appui, un quart de seconde ; puis le corps, vu de lui)
    const ex = en * (D.ix - dx), ez = en * (D.iz - dz), e2 = ex * ex + ez * ez, bx = ax - ex, bz = az - ez; let u = clamp((ax * ex + az * ez) / (e2 || 1), 0, 1); const g0 = hypot(ax - ex * u, az - ez * u);
    u = clamp((bx * dx + bz * dz) / (v * v || 1), 0, 0.25); let g = Math.max(0, 0.22 - Math.min(g0, hypot(bx - dx * u, bz - dz * u))); cout += (g * g) / 0.0025;
    const rx = b.x + ex - x0, rz = b.z + ez - z0, wx = dx - vx, wz = dz - vz, w2 = wx * wx + wz * wz; u = clamp(-(rx * wx + rz * wz) / (w2 || 1), 0, T2); g = Math.max(0, 0.27 - hypot(rx + wx * u, rz + wz * u)); if (u > 0) cout += (g * g) / 0.004;
    if (cout < bon - 1e-9) { bon = cout; hb = a; }
  }
  out.x = sin(hb) * v; out.z = cos(hb) * v;
}
/** L'allure du trajet écrit, à l'instant t du geste. */
function vitesseA(D, t) {
  const P = D.plan, i = Math.max(1, Math.min(P.n, Math.round(t / PAS)));
  return hypot(P.x[i] - P.x[i - 1], P.z[i] - P.z[i - 1]) / PAS;
}

/** Le pied va à la balle : où elle sera, d'où il la pousse, et à quelle vitesse il recule déjà avec elle. */
function annoncerPrise(m, j, neuf) {
  const b = m.balle, g = j.g, D = g.donnees, T0 = D.F.touches[0], h = Math.max(0, D.F.T - g.t), pied = D.pied;
  balleApres(b, h, pB0); balleApres(b, h + 0.02, pC0); const ix = (pC0.x - pB0.x) / 0.02, iz = (pC0.z - pB0.z) / 0.02;
  if (D.stop) { oP.x = 0.3 * j.v.x; oP.z = 0.3 * j.v.z; } else { const a = D.vers + D.biais; oP.x = sin(a) * D.vs; oP.z = cos(a) * D.vs; }
  D.sx = oP.x; D.sz = oP.z; // (ce qu'elle fera une fois amortie : le rendu y pense pour poser ses pieds)
  if (D.air && !D.jambe) { j.toucheT = m.t + h; return; } // (sur la poitrine ou la cuisse : aucun pied n'y va)
  const mou = FICHES[D.type].mou ?? MOU, vx = oP.x + mou * (ix - oP.x), vz = oP.z + mou * (iz - oP.z);
  let dx = oP.x - ix, dz = oP.z - iz; const L = hypot(dx, dz) || 1; dx /= L; dz /= L;
  if (D.type === 'volee') { dx = sin(D.h0); dz = cos(D.h0); } // (prise par-dessous, face à elle)
  if (neuf || !j.ct) { annoncer(j, m.t + h, pied, T0.surface, pB0.x, hauteurApres(b, h), pB0.z, dx, dz, vx, vz); j.ct.tient = T0.tient; }
  else { const c = j.ct; c.t = m.t + h; c.pied = pied; c.surface = T0.surface; c.x = pB0.x; c.y = hauteurApres(b, h); c.z = pB0.z; c.dx = dx; c.dz = dz; c.vx = vx; c.vz = vz; }
  j.toucheT = m.t + h; j.ctControle = b.dernierT; j.ctN = j.ct.n;
}

/** Chaque pas : ceux vers qui la balle arrive au sol préparent leur prise (avant les boucles de monde.js, balle libre). */
/** Il achève une frappe, une passe ou un demi-tour, et la balle lui revient (un contre, une déviation) : son corps est libre de la prendre. */
function acheve(g) {
  if (g.type === 'pivot') { const u = g.t / duree(g.nom); return u < 0.15 || u > 0.55; }
  return !!g.fait && !!g.donnees?.plan && (estFrappe(g.type) || g.type === 'passe') && g.t > g.impact + 0.12;
}
/** La passe d'un partenaire à un autre : il la laisse passer, sauf si elle lui arrive dans les jambes. */
export const pasPourLui = (m, j) => {
  const r = m.balle.recepteur;
  if (r == null || r === j.i || m.joueurs[r].e !== j.e) return false;
  const t = arrivee(m.balle, j, 0.62);
  return t < 0 || rencontre(m.balle, j, t, prR).d > 0.4;
};
export function preparerPrises(m) {
  const b = m.balle;
  if (b.garde != null || b.possesseur != null || b.p.y > 3.4) return;
  const vb = hypot(b.v.x, b.v.z), R1 = b.recepteur != null ? m.joueurs[b.recepteur] : null;
  let tot = Infinity; // (quand elle sera au pied du premier qui la prend)
  for (const j of m.joueurs) if (enPrise(j) && !j.g.donnees.fait) tot = Math.min(tot, j.g.donnees.F.T - j.g.t);
  for (const j of m.joueurs) {
    if (j.absent || j.gardien || (j.g && !acheve(j.g)) || (j.demande && !j.demande.tenue) || j.file || j.int?.action || j.tp) continue;
    const pourLui = R1 === j;
    if (j.pont?.file) continue; // (31/12 : la balle qu'il vient de pousser devant lui, il la reprend dans sa course ; monde.js)
    if (Math.abs(b.p.x - j.p.x) > 8 || Math.abs(b.p.z - j.p.z) > 8) continue;
    // (une balle lente, sans destinataire, il va dessus et la conduit ; à l'arrêt, il la laisse venir et la prend)
    if (!pourLui && (hypot(b.v.x - j.v.x, b.v.z - j.v.z) < (hypot(j.v.x, j.v.z) < 1.2 ? 2.2 : vb < 5.5 ? 5.5 : 4) || pasPourLui(m, j))) continue;
    const t = arrivee(b, j, 0.62);
    if (t < 0 || t > TEMPS_AIR.tard || t > tot + 0.02) continue;
    if (!pourLui && R1 && !enPrise(R1)) { const tr = arrivee(b, R1, 0.62); if (tr >= 0 && tr < t) continue; }
    if (rencontre(b, j, t, prR).d > 1.25) continue;
    const g = j.g, mode = j.mode;
    if (g) { j.g = null; j.mode = 'loco'; }
    if (peutControler(m, j, false, 3.4) && lancerPrise(m, j)) tot = Math.min(tot, j.g.donnees.F.T);
    else if (g) { j.g = g; j.mode = mode; }
  }
}

/**
 * La passe arrive et le stick lui tourne le dos : il veut partir avec elle. Il se met sur son chemin et la laisse venir (la prise,
 * plus haut, le retournera avec) ; déjà lancé dans ce sens, il continue de courir et s'aligne sur elle. Vrai s'il s'en occupe.
 */
export function laisserVenir(m, j, it) {
  const b = m.balle, v = hypot(b.v.x, b.v.z);
  if (v < 1.5 || b.p.y > 0.6 || !(it.dx || it.dz)) return false;
  // (pas encore parti, il l'attend de plus loin : lancé, il devait se retourner vers elle un instant après)
  const ta = arrivee(b, j, 0.62), lance = j.v.x * it.dx + j.v.z * it.dz > 2.2;
  if (ta < 0 || ta > (lance ? 0.75 : 1.1)) return false;
  const ux = b.v.x / v, uz = b.v.z / v, l = (j.p.x - b.p.x) * ux + (j.p.z - b.p.z) * uz, ox = b.p.x + ux * l - j.p.x, oz = b.p.z + uz * l - j.p.z, o = hypot(ox, oz);
  j.int.vaBalle = true;
  if (lance) {
    if (o > 0.15) { const x = it.dx + 1.3 * ox, z = it.dz + 1.3 * oz, n = hypot(x, z) || 1; j.int.dx = x / n; j.int.dz = z / n; }
    return true;
  }
  // (une passe qui meurt avant lui : il fait un pas vers elle)
  const x = ox - ux * Math.max(0, 4.2 - v) * 0.5, z = oz - uz * Math.max(0, 4.2 - v) * 0.5, n = hypot(x, z);
  j.int.allure = n > 0.16 ? clamp(n / Math.max(0.15, ta) / CORPS.vTrot, 0, v < 4.2 ? 0.5 : 1) : 0; j.int.sprint = 0; j.int.regard = b.p;
  if (n > 1e-6) { j.int.dx = x / n; j.int.dz = z / n; }
  return true;
}

/** Il ne l'aura pas : un autre l'a jouée avant lui, elle passe trop loin, ou il doit la jouer autrement ; il reprend sa course. */
export function lacherPrise(m, j) {
  if (j.ct && j.ct.t > m.t) j.ct.t = -9;
  j.toucheT = Math.min(j.toucheT ?? -9, m.t); j.ctN = null; j.ctControle = null;
  finirGeste(j);
}

/** Le pas d'un contrôle dessiné : la balle roule librement jusqu'au pied, s'amortit dessus, et repart vers le stick. */
export function pasPrise(m, j) {
  const g = j.g, D = g.donnees, F = D.F, b = m.balle, t = g.t, h = F.T - t;
  if (!D.fait) {
    if (b.garde != null || b.dernierT !== D.b0 || b.possesseur != null || m.phase !== 'jeu') { lacherPrise(m, j); return; }
    if (h > PAS / 2) {
      const d = recalerPrise(j, g, b);
      if ((h < 0.16 && d > PORTEE_PRISE + 0.12) || (D.air ? Math.abs(hauteurApres(b, h) - D.y) > 0.16 : hauteurApres(b, h) > 0.45)) { lacherPrise(m, j); return; }
      suiteDe(m, j, VP, h);
      const change = VP.stop !== D.stop || (!VP.stop && Math.abs(enrouler(VP.h - D.vers)) > 0.6);
      // (le stick a tourné, il a encore le temps : un autre pied, une autre surface ; sinon la même prise, un peu plus loin)
      if (change && h > 0.15 && m.t - (j.priseT ?? -9) > 0.08) {
        j.priseT = m.t; const avant = j.g; j.g = null; j.mode = 'loco';
        if (!lancerPrise(m, j)) { j.g = avant; j.mode = 'geste'; }
        else return;
      }
      if (!VP.stop) D.vers = VP.h;
      D.stop = VP.stop;
      annoncerPrise(m, j, false);
      return;
    }
    toucherPrise(m, j, g, D, t);
    if (!D.fait) return;
  }
  if (D.tenu) {
    if (b.dernier !== j.i || b.garde != null) { D.tenu = null; D.k = 1; D.perdu = m.t; return; }
    const K = D.tenu, u = clamp((t - K.t0 + PAS) / K.dure, 0, 1), k = u * u * (3 - 2 * u);
    b.v.x = K.x0 + (K.x1 - K.x0) * k; b.v.z = K.z0 + (K.z1 - K.z0) * k; if (D.air) b.v.y = K.y0 + (K.y1 - K.y0) * k; else if (b.p.y < R + 0.03) b.v.y = Math.max(0, b.v.y);
    if (!D.air) rouler(b); if (F.touches[0].surface === 'semelle') b.w.y = 0;
    j.toucheT = m.t; if (!D.air || D.jambe) { const c = j.ct; c.x = b.p.x; c.y = b.p.y; c.z = b.p.z; c.t = m.t; c.vx = b.v.x; c.vz = b.v.z; }
    b.dernierT = m.t; j.cdT = m.t;
    if (u < 1) return;
    b.v.x = K.x1; b.v.z = K.z1; if (D.air) b.v.y = K.y1; else rouler(b); D.tenu = null; D.k = 1;
    return;
  }
  // le pied s'est reposé : s'il veut déjà autre chose, il le fait
  if (t > F.T + F.touches[0].tient + 0.07 && b.possesseur === j.i) { suiteDe(m, j, VP); if (balleIgnore(j, VP.stop ? null : VP.h)) finirGeste(j); }
}

/** Le contact d'un contrôle dessiné : la qualité dit si la balle va où il veut, ou lui échappe. */
function toucherPrise(m, j, g, D, t) {
  const b = m.balle, F = D.F, T0 = F.touches[0], dist = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  if (dist > PORTEE_PRISE || (D.air ? Math.abs(b.p.y - D.y) > 0.2 : b.p.y > 0.5)) { lacherPrise(m, j); return; }
  suiteDe(m, j, VP);
  const bvx = b.v.x, bvz = b.v.z, vrx = bvx - j.v.x, vry = b.v.y, vrz = bvz - j.v.z, vin = hypot(vrx, vry, vrz), sj = hypot(j.v.x, j.v.z);
  const vise = b.recepteur === j.i && b.dernier != null && m.joueurs[b.dernier].e === j.e;
  g.fin = suitePrise(j, D, t, VP); D.stop = VP.stop; if (!VP.stop) D.vers = VP.h;
  T0.ici[0] = D.c * ((b.p.x - j.p.x) * cos(j.cap) - (b.p.z - j.p.z) * sin(j.cap)); T0.ici[1] = (b.p.x - j.p.x) * sin(j.cap) + (b.p.z - j.p.z) * cos(j.cap);
  D.ix = bvx; D.iz = bvz; sortiePrise(j, D, t, 0, VP, oP);
  // (une surface ne pousse que de son côté : si le stick a tourné au dernier moment, la balle part où ce pied peut l'envoyer)
  const S = FICHES[D.type], corps = S.corps ?? 'pied', mou = S.mou ?? MOU; let ix = oP.x - bvx, iz = oP.z - bvz, iL = hypot(ix, iz);
  if (S.pousse && iL > 1) {
    const a = -D.c * enrouler(atan2(ix, iz) - j.cap) * (180 / Math.PI), lo = S.pousse[0] - 22, hi = S.pousse[1] + 22;
    if (a < lo || a > hi) {
      const x = Math.abs(enrouler(((a - lo) * Math.PI) / 180)) < Math.abs(enrouler(((a - hi) * Math.PI) / 180)) ? lo : hi, ha = j.cap - D.c * x * (Math.PI / 180), n = iL * Math.max(0.35, cos(((a - x) * Math.PI) / 180));
      ix = sin(ha) * n; iz = cos(ha) * n; iL = n; oP.x = bvx + ix; oP.z = bvz + iz;
    }
  }
  const bh = hypot(bvx, bvz), rot = VP.stop || bh < 0.5 ? 0 : Math.abs(enrouler(atan2(oP.x, oP.z) - atan2(bvx, bvz)));
  const q = qualiteControle(m, j, vin, rot, pression(m, j), corps, false, vise && !D.air, vise), rng = m.rng.touches, bruit = (1 - q) * 0.25;
  const rfx = -vrx * 0.35 + rng.normal() * bruit * vin * 0.3, rfz = -vrz * 0.35 + rng.normal() * bruit * vin * 0.3;
  let ox = q * oP.x + (1 - q) * (rfx + j.v.x), oz = q * oP.z + (1 - q) * (rfz + j.v.z), oy = D.air ? S.vy : (1 - q) * (Math.abs(vry) * 0.175), rate = false;
  if (q < 0.35 && vin > 4) {
    // (comme pasControle : elle lui rebondit dessus)
    const part = 0.4 + 0.3 * (0.35 - q) / 0.35, L = hypot(vrx, vrz) || 1, dev = rng.normal() * 0.45, c = cos(dev), sn = sin(dev), sv = part * vin;
    ox = j.v.x + ((-vrx / L) * c + (-vrz / L) * sn) * sv; oz = j.v.z + (-(-vrx / L) * sn + (-vrz / L) * c) * sv; oy = D.air && !D.jambe ? Math.abs(vry) * 0.3 + 0.5 : 0.3 + rng.u() * 0.8; rate = true;
  } else { controlerDedans(m, j, ox, oz, oy); ox = eD.x; oz = eD.z; }
  const possede = !rate && (q >= 0.35 || hypot(ox - j.v.x, oz - j.v.z) < 3), etaitTir = b.tir;
  j.controleQ = q; j.controleT = m.t;
  if (rate && q < 0.15 && sj > 5) { trebucher(j); m.ev('trebuche', { j: j.i }); }
  toucher(m, j, { possede });
  if (!possede) b.possesseur = null;
  D.fait = true; g.fait = true; g.impactAge = g.age; D.sx = ox; D.sz = oz;
  const dv = hypot(ox - bvx, oz - bvz) || 1;
  if (rate) { b.v.x = ox; b.v.z = oz; b.v.y = oy; b.w.x *= 0.3; b.w.y *= 0.3; b.w.z *= 0.3; D.k = 1; vP.x = ox; vP.z = oz; g.fin = Math.min(g.fin, t + 0.1); } // (il court après)
  else {
    vP.x = ox + mou * (bvx - ox); vP.z = oz + mou * (bvz - oz); const y0 = D.air ? oy + mou * (vry - oy) : oy; b.v.y = y0;
    D.tenu = { x0: vP.x, z0: vP.z, y0, x1: ox, z1: oz, y1: oy, t0: t, dure: Math.max(PAS, T0.tient) };
  }
  if (!D.air || D.jambe) { const c = j.ct; c.t = m.t; c.x = b.p.x; c.y = b.p.y; c.z = b.p.z; c.dx = D.type === 'volee' ? sin(D.h0) : (ox - bvx) / dv; c.dz = D.type === 'volee' ? cos(D.h0) : (oz - bvz) / dv; c.vx = vP.x; c.vz = vP.z; c.surface = T0.surface; c.pied = D.pied; }
  j.toucheT = m.t; j.ctControle = null; j.ctN = null;
  if (possede && !D.air) { j.cdT = m.t; j.cdU = VP.stop ? ARRETE : VP.h; j.cdSuite = m.t + (VP.stop ? 0.5 : 0.36); j.cdPrevu = null; }
  m.ev('controle', { j: j.i, q, vin, surface: corps, possede, rate, tir: !!etaitTir, clip: 'prise_' + D.type, pied: D.pied, sj, cote: D.c * T0.ici[0], gauche: D.c * T0.ici[0] > 0 });
  if (possede) compterUneDeux(m, j);
}

/**
 * L'anticipation du contrôle : le receveur d'une passe, presque arrêté, lance son amorti avant que la balle n'arrive,
 * pour que le contact du clip tombe à son arrivée (le pied s'avance, la poitrine s'ouvre) ; la balle est prédite
 * (sans hasard) toutes les 0,05 s. S'il ne la touche pas, l'amorti finit seul et la course reprend.
 */
export function pasAnticipation(m, j) {
  const b = m.balle;
  if (b.recepteur !== j.i || !libre(j) || b.garde != null || j.gardien || (j.demande && !j.demande.tenue) || m.t < (j.leveT ?? -9)) return;
  const sj = hypot(j.v.x, j.v.z);
  if (sj > 1.6 || m.t < (j.anticipeT ?? 0)) return;
  j.anticipeT = m.t + 0.05;
  const bv = hypot(b.v.x, b.v.y, b.v.z);
  if (bv < 2) return;
  const r = predire(b, (q) => hypot(q.p.x - j.p.x, q.p.z - j.p.z) < (q.p.y < 0.35 ? JEU.controleA : 0.36), 1.2);
  if (!r) return;
  const surface = r.p.y < 0.35 ? 'pied' : r.p.y < 0.95 ? 'cuisse' : r.p.y < 1.45 ? 'poitrine' : 'tete';
  // (22/12 : au sol, c'est la prise dessinée, lancerPrise)
  if (surface === 'pied' && r.p.y < 0.24) return;
  // (la balle prédite, placée au point de contact, pour choisir le côté)
  const q = { p: r.p };
  const c = clipControle(j, q, surface, sj, hypot(r.v.x, r.v.y, r.v.z), true);
  if (!c || c.nom === 'receive') return;
  const avance = (c.impact - Math.max(0, c.impact - 0.35)) / c.taux; // l'amorti part 0,35 s de clip avant le contact
  if (r.t > avance + 0.02) return;
  const depuis = Math.max(0, c.impact - r.t * c.taux);
  lancerGeste(j, c.nom, { depuis: depuis / duree(c.nom), taux: c.taux, fin: Math.min(duree(c.nom), c.impact + c.apres), type: 'amorti', donnees: { surface } });
  m.ev('amorti', { j: j.i, nom: c.nom, dans: r.t });
}

// ── passes et frappes ──
/** Le partenaire dans la direction (dx, dz), au cône d'aide près ; sinon le meilleur devant. */
export function choisirPartenaire(m, j, dx, dz, cone = Math.PI, pres = 0) {
  let best = null, score = -Infinity;
  const L = hypot(dx, dz) || 1;
  for (const o of m.joueurs) {
    if (o.absent || o.e !== j.e || o === j || o.gardien) continue;
    const ox = o.p.x - j.p.x, oz = o.p.z - j.p.z, d = hypot(ox, oz) || 1;
    const al = (ox * dx + oz * dz) / (d * L);
    if (acos(clamp(al, -1, 1)) > cone) continue;
    let gene = 0, libreO = 9;
    for (const a of m.joueurs) {
      if (a.absent || a.e === j.e) continue;
      const t = clamp(((a.p.x - j.p.x) * ox + (a.p.z - j.p.z) * oz) / (d * d), 0, 1);
      const px = j.p.x + ox * t - a.p.x, pz = j.p.z + oz * t - a.p.z;
      if (hypot(px, pz) < 1.3) gene += 0.8;
      if (!a.gardien) libreO = Math.min(libreO, hypot(a.p.x - o.p.x, a.p.z - o.p.z));
    }
    // (lot 2) un receveur démarqué vaut mieux (jusqu'à +0,4 à 3 m de tout adversaire)
    // (22/12 ; pres : la relance du gardien ne va pas à celui qui est contre lui, à moins de pres m)
    const s = al * 1.4 - d * 0.03 - gene + (oz * sens(j.e) > 0 ? 0.25 : 0) + 0.4 * Math.min(libreO, 3) / 3 - (d < pres ? 3 : 0);
    if (s > score) { score = s; best = o; }
  }
  return best;
}

/** Le coéquipier sur lequel le stick est posé (à moins de 12°, à 22 m au plus) : le plus aligné ; sinon null. */
export function partenaireVise(m, j, dx, dz, cone = (12 * Math.PI) / 180) {
  const L = hypot(dx, dz);
  if (L < 1e-6) return null;
  let best = null, ba = cone;
  for (const o of m.joueurs) {
    if (o.absent || o.e !== j.e || o === j || o.gardien) continue;
    const ox = o.p.x - j.p.x, oz = o.p.z - j.p.z, d = hypot(ox, oz);
    if (d < 1 || d > 22) continue;
    const an = acos(clamp((ox * dx + oz * dz) / (d * L), -1, 1));
    if (an < ba) { ba = an; best = o; }
  }
  return best;
}

/**
 * Demande un geste de balle au joueur j. spec : { type: 'passe' | 'lob' | 'profondeur' | 'frappe' | 'finesse' |
 * 'lobFrappe', p (0..1), dx, dz (la direction visée, stick), cible (index d'un partenaire, facultatif) }.
 * La demande attend que le pied puisse arriver à la balle (1,3 s au plus ; 1,8 s si la touche est tenue ; (22/12) celle d'un humain
 * reprend du temps quand la balle lui arrive) : pendant ce temps, le joueur règle sa course sur le point de frappe (pasDemande) ;
 * puis le geste part.
 */
export function demanderFrappe(m, j, spec) {
  const b = m.balle;
  if (!libre(j) || b.garde != null) return false;
  const d = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  // (bola-app#26 : une balle aérienne se reprend de volée ou de la tête, jusqu'à 2,2 m)
  // (lot 2 : une balle en l'air qui arrive se demande de plus loin, 6 m : le temps de régler la reprise)
  // (25/12 : plus haute que 2,6 m, si elle retombe à portée dans moins de 0,8 s. Un ballon lobé descend si raide qu'il l'amortissait déjà de la tête quand
  // l'appui était enfin écouté : on demandait une tête au but, il la contrôlait)
  // (25/12, vite : l'ordinateur, pressé, la jouera de première ; il le sait avant qu'elle soit là, ia.js dePremiere)
  if (d > ((b.p.y > 0.5 && b.garde == null) || spec.vite ? 6 : 3.5) || (b.p.y > 2.6 && (b.v.y + Math.sqrt(b.v.y * b.v.y + 19.6 * (b.p.y - 2.2))) / 9.8 > 0.8)) return false;
  if (j.demande && !j.aide) return true; // l'IA ne relance pas une demande en cours
  j.demande = { spec, t0: j.demande?.t0 ?? m.t };
  return true;
}

/**
 * Une demande en attente. Tant que la touche est tenue, balle au pied, il continue de courir et de la conduire, la tête levée
 * (22/12 : avant, il armait à l'appui et restait figé, la jambe en l'air, jusqu'au relâché). Ensuite, le geste part dès qu'un
 * pied tombe juste (frappes.js choisirTir) ; en attendant, il règle sa course sur la balle.
 */
export function pasDemande(m, j) {
  const dm = j.demande;
  if (j.int) j.int.tourne = null;
  j.arme = null;
  // (22/12 : le stick d'abord, sa course ensuite. Lu après, tant que le doigt n'était pas levé, il montrait sa course : une passe sur sept,
  // demandée sous pression, partait devant lui et pas vers le coéquipier visé)
  if (j.vif) { if (j.tp?.type === 'passeVive') syncCharge(m, j, j.tp.a.spec); garderCourse(m, j); }
  if (!dm) return;
  const b = m.balle, spec = dm.spec, p = porteur(m), prise = p && p.e !== j.e && p !== j;
  // (22/12) la balle qu'il voulait frapper vient d'arriver à lui : il a de nouveau le temps de se tourner et de la frapper. Contrôlée
  // au passage, elle file encore : sa demande tient tant qu'il court après (2 s au plus)
  if (spec.humain && p === j) {
    const neuve = dm.prise == null; dm.prise ??= m.t;
    if (neuve || (m.t - dm.prise < 2 && hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 0.7)) dm.t0 = Math.max(dm.t0, m.t - 0.4);
  }
  // (tenue pendant un contrôle, un demi-tour, un geste : elle attend qu'il ait fini, la visée reste affichée)
  if (dm.tenue && !libre(j) && j.mode !== 'sol' && j.mode !== 'releve' && b.garde == null && !prise) {
    syncCharge(m, j, spec); dm.t0 = m.t;
    if (spec.humain) publierVisee(m, j, spec, viser(m, j, spec, true));
    if (spec.tenu) return;
  }
  // (22/12 : l'IA finit son demi-tour, puis frappe ; sa demande n'est pas perdue pour autant)
  if (j.mode === 'pivot' && !spec.humain && !j.aide && b.garde == null && !prise && m.t - dm.t0 < 1.5) return;
  // (une charge tenue peut attendre la balle plus longtemps : 1,8 s)
  if (!libre(j) || b.garde != null || prise || m.t - dm.t0 > (spec.charge ? 1.8 : 1.3)) {
    // (22/12) l'appui d'un humain au moment où son corps part en demi-tour, ou où la balle qu'il voulait frapper en l'air lui arrive
    // dessus et qu'il la contrôle : il attend en file, il n'est pas perdu
    if (spec.humain && (j.mode === 'pivot' || j.g?.type === 'controle' || (dm.tenue && j.mode !== 'sol' && j.mode !== 'releve')) && b.garde == null && (p === j || p == null) && !j.file) j.file = { a: spec, t: m.t };
    j.demande = null; j.vise = null; return;
  }
  syncCharge(m, j, spec);
  resoudreR2(b, spec);
  const cible = viser(m, j, spec, true);
  if (spec.humain) publierVisee(m, j, spec, cible);
  const auSol = b.p.y < 0.45 && b.v.y < 1.5;
  if (auSol && spec.charge && spec.tenu && !spec.acro) {
    dm.tient ??= m.t;
    // (22/12) une passe, un centre : l'élan part dès l'appui, au bon moment ; si la touche est encore tenue quand la jambe doit fondre
    // sur la balle, elle se repose et il continue de courir (pasFrappe). Attendre le relâché, c'était un dixième de seconde de retard.
    // Arrêté, une frappe aussi : sa jambe part derrière, et elle y attend (armer).
    const arret = p === j && hypot(j.v.x, j.v.z) < LENT && hypot(b.v.x, b.v.z) < LENT;
    const tot = !dm.elan && p === j && (arret || !estFrappe(spec.type)) && m.t - dm.tient < 0.05;
    if (tot) { dm.tourne = false; dm.tenue = false; frapperAuSol(m, j, dm, cible, true); return; }
    if (m.t - dm.tient < JEU.tenue) {
      dm.tenue = true; dm.t0 = m.t;
      if (arret && armer(m, j, dm, cible)) return;
      // (22/12) la balle est encore hors de portée de sa jambe : il court après, à fond. Avant, il se plaçait tout de suite, elle filait
      // devant lui, et il bondissait dessus quand la touche se levait
      const it = j.int, x = b.p.x - j.p.x, z = b.p.z - j.p.z, s = hypot(j.v.x, j.v.z);
      if (p === j && (s > LENT ? x * j.v.x + z * j.v.z > 0.66 * s : hypot(x, z) > 0.6)) {
        if (s <= LENT) { const l = hypot(x, z); it.dx = x / l; it.dz = z / l; }
        it.allure = Math.max(it.allure ?? 0, Math.min(1, Math.max(s, hypot(b.v.x, b.v.z) + 1.5) / CORPS.vTrot)); return;
      }
      it.sprint = Math.min(it.sprint ?? 0, 0.25); it.allure = Math.min(it.allure ?? 0, 0.9);
      return;
    }
    spec.tenu = false; spec.lache = true; // (au bout du compte, elle part toute seule)
  }
  dm.tenue = false; dm.tourne = false;
  // (demandée en l'air, retombée depuis : une demi-volée, la frappe sèche à ras de terre)
  if (auSol && spec.acro) { spec.acro = false; spec.ras = true; spec.y = 0.15; spec.commande = 'ras'; }
  // (22/12) une balle en l'air : la reprise dessinée, selon la façon dont elle arrive (reprises.js) ; un petit rebond se frappe comme au sol
  if (auSol || !reprendre(m, j, dm, cible)) frapperAuSol(m, j, dm, cible, p === j);
}

const RJ = { x: 0, z: 0, t: 0, v: 0 };
/** L'enroulée se fait de l'extérieur de l'autre pied s'il est prêt au moins tant avant (s). */
const TRIVELA = 0.1;
/** De quel côté du but est le poteau visé (−1 ou 1). */
const dehorsDe = (j, cible) => Math.sign(cible.x || j.p.x || 1);
/**
 * (22/12) Une balle au sol, à lui ou qui lui arrive : le coup de pied part au premier moment où il tombe bien (frappes.js) ;
 * sinon, un pas vers l'endroit où il la frappera.
 */
function frapperAuSol(m, j, dm, cible, sienne) {
  const b = m.balle, spec = dm.spec, commande = commandeDe(spec), att = m.t - dm.t0;
  if (sienne && passeVive(m, j, dm, cible, true)) return;
  // (la touche encore tenue : assez de temps pour que le doigt se lève avant que la jambe parte. L'élan déjà pris : elle part plus vite.)
  // (24/12) devant un mur, le pied pour lequel il s'est placé, à gauche ou à droite de la balle (arrets.js). Avant, une fois sur deux, l'autre :
  // il enjambait la balle pour la prendre du gauche.
  // (24/12) et l'enroulée que le jeu choisit, le pied dont l'intérieur la fait tourner du bon côté (lancer)
  const A = m.arret, enroule = !A && spec.auto && spec.type === 'finesse' ? (sens(j.e) * dehorsDe(j, cible) < 0 ? 1 : 0) : null;
  const seul = A?.axe != null && A.tireur === j.i ? (A.c > 0 ? 1 : 0) : enroule;
  const essai = (geste, pied) => choisirTir(j, b, cible, geste, !!spec.humain || !!spec.vite, att, spec.tenu ? CHARGE + 0.125 : 0, dm.pied, clamp((1.5 - adversaireProche(m, j).d) / 0.7, 0, 1), pied);
  let C = essai(commande, seul), geste = commande;
  // (24/12) l'autre pied est prêt bien avant : il la prend de l'extérieur, la trivela, et elle tourne du même côté. Attendre le bon pied coûtait jusqu'à
  // un demi-pas : trente images entre l'appui et la balle, au lieu de vingt et une. (choisirTir rend toujours le même objet : on le refait.)
  if (enroule != null) {
    const T = C.ok ? C.T : Infinity; C = essai('exterieur', 1 - enroule);
    if (C.ok && C.T < T - TRIVELA) geste = 'exterieur'; else C = essai(commande, seul);
  }
  // (30/12, lot 52) le pointu n'est pas prêt : la frappe à ras de terre qui part tout de suite vaut mieux que celle qu'on attend
  if (spec.pointu) {
    const T = C.ok ? C.T : Infinity; C = essai('ras', seul);
    if (C.ok && C.T < T) { spec.pointu = false; spec.ras = true; spec.commande = geste = 'ras'; } else C = essai(commande, seul);
  }
  if (C.ok) {
    spec.commande ??= commande;
    const D = lancerTir(m, j, C, geste, spec); D.aimant = sienne; D.tient = dm.tient;
    // (cote : où sera la balle quand il la frappera, à sa gauche si > 0)
    m.ev('elan', { j: j.i, nom: j.g.nom, pied: C.pied, cote: D.c * D.F.touches[0].ici[0], y: b.p.y, aerien: false, geste: spec.type, commande: spec.commande });
    return;
  }
  if (sienne && passeVive(m, j, dm, cible, false)) return;
  if (att > 1.2 && !j.aide) { j.demande = null; return; }
  if (!sienne) {
    // une balle qui n'est pas à lui : le point de frappe hors du terrain (collée à un panneau), l'IA renonce
    if (!rejoindreTir(j, b, cible, commande, RJ)) { RJ.x = C.x; RJ.z = C.z; RJ.t = C.T; }
    if ((Math.abs(RJ.x) > BX - 0.3 || Math.abs(RJ.z) > BZ - 0.3) && !j.aide) { j.demande = null; j.decision = 0.8; return; }
    approcher(j, RJ.x, RJ.z, RJ.t, C.hc, false);
  } else dm.tourne = approcher(j, C.x, C.z, C.T, C.hc, hypot(b.p.x - j.p.x, b.p.z - j.p.z) < 1.1);
}

/**
 * La passe du tac au tac : jusqu'où (m), et à partir de quel angle entre son corps et la cible (rad) le talon, puis l'extérieur ou
 * l'intérieur, y suffisent. Le talon : la balle à « devant » m de lui au contact, et « libre » m entre son chemin et la jambe d'appui.
 */
const VIVE = { loin: 9.5, dos: 2.27, cote: 1.05, devant: 0.3, libre: 0.23 };
const pA = { l: 0, x: 0, z: 0 };
/** La balle, en (ex, ez) du corps, repart vers (dx, dz) : à combien de la jambe d'appui passe-t-elle (l), et de quel côté s'écarter (x, z). */
function placeAppui(cap, pied, ex, ez, dx, dz) {
  const s = sin(cap), c = cos(cap), S = pied === 0 ? -1 : 1, k = S * (dx * s + dz * c) < 0 ? -1 : 1;
  pA.x = dz * k; pA.z = -dx * k; pA.l = (0.09 * S * c - ex) * pA.x + (-0.09 * S * s - ez) * pA.z;
  return pA;
}
/**
 * Pendant un talon, un pas vif : la balle, en (ex, ez) du corps à l'instant du contact, doit être juste devant lui (sinon la jambe
 * tendue n'en fait pas le tour), et repartir à côté de sa jambe d'appui, pas au travers.
 */
function seFendre(j, T, h, ex, ez) {
  const s = sin(j.cap), c = cos(j.cap), g = clamp(ex * c - ez * s, -0.2, 0.2);
  let x = ex - VIVE.devant * s - g * c, z = ez - VIVE.devant * c + g * s; // (ce que le corps avance)
  const A = placeAppui(j.cap, T.pied, ex - x, ez - z, T.a.dx, T.a.dz), m = clamp(VIVE.libre + (hypot(j.v.x, j.v.z) > 1 ? 0.06 : 0) - A.l, 0, 0.22); // (en course, les pieds se posent plus près de l'axe)
  x += A.x * m; z += A.z * m;
  const L = hypot(x, z); if (L < 1e-4) return;
  const k = Math.min(JEU.conduite.fente, L / Math.max(0.6 * h, 0.03)) * PAS / L; j.p.x += x * k; j.p.z += z * k;
}
/**
 * (22/12) La passe du tac au tac, celle du five : la cible est dans son dos, la balle devant lui, il la donne du talon ; elle est sur
 * le côté, l'extérieur ou l'intérieur du pied l'y envoie au passage, sans tourner le corps. Le pied y va comme pour une touche de
 * balle (programmer), la course ne s'arrête pas. Avant, il se retournait d'abord : une demi-seconde. net : seulement le talon,
 * franchement dos à la cible (préféré à un demi-tour) ; sinon, dès que rien d'autre ne part tout de suite. Vrai si elle est lancée.
 */
function passeVive(m, j, dm, cible, net) {
  const b = m.balle, spec = dm.spec;
  if (!(spec.humain || spec.vite) || spec.type !== 'passe' || spec.puissante || spec.lobe || spec.leve || b.p.y > R + 0.08 || m.arret) return false;
  const dx = cible.x - b.p.x, dz = cible.z - b.p.z, L = hypot(dx, dz);
  if (L > VIVE.loin || L < 1.2) return false;
  const rx = b.p.x - j.p.x, rz = b.p.z - j.p.z, s = sin(j.cap), c = cos(j.cap), av = rx * s + rz * c, g = rx * c - rz * s, a = enrouler(atan2(dx, dz) - j.cap), A = Math.abs(a);
  if (hypot(rx, rz) > 0.78 || A < VIVE.cote) return false;
  const dos = A > VIVE.dos;
  if (dos ? av < 0.18 || Math.abs(g) > 0.34 : net || av < 0.05) return false;
  // (le talon : du pied qui laisse la balle passer le plus loin de l'autre jambe)
  const ex = VIVE.devant * s + clamp(g, -0.2, 0.2) * c, ez = VIVE.devant * c - clamp(g, -0.2, 0.2) * s, ux = dx / L, uz = dz / L;
  const pied = dos ? (placeAppui(j.cap, 0, ex, ez, ux, uz).l + (g > 0 ? 0.04 : -0.04) > placeAppui(j.cap, 1, ex, ez, ux, uz).l ? 0 : 1) : (Math.abs(g) < 0.1 ? a : g) > 0 ? 0 : 1;
  const surface = dos ? 'talon' : (pied === 0) === (a > 0) ? 'exterieur' : 'interieur';
  j.demande = null;
  // (le talon passe d'abord devant la balle : il lui faut un peu plus de temps, surtout arrêté, où c'est un petit saut d'appui)
  const s0 = hypot(j.v.x, j.v.z), lent = s0 < 1.5;
  programmer(m, j, 'passeVive', ux, uz, { spec, tient: dm.tient, talon: dos, dx: ux, dz: uz }, { min: dos ? (lent ? 0.18 : 0.13) : 0.1, max: dos ? (lent ? 0.23 : 0.2) : 0.18, surface, pied });
  j.ct.vif = true; j.vif = { cap: j.cap, dx: s0 > 0.6 ? j.v.x / s0 : 0, dz: s0 > 0.6 ? j.v.z / s0 : 0, s: s0, fin: 9e9 };
  spec.commande ??= commandeDe(spec);
  m.ev('elan', { j: j.i, nom: 'vive_' + surface, pied, cote: g, y: b.p.y, aerien: false, geste: spec.type, commande: spec.commande });
  return true;
}
/**
 * Pendant une passe du tac au tac, et un dixième de seconde après, il garde sa course et son cap : le stick montre à qui il la donne,
 * pas où il court. En tournant déjà, il laissait la balle derrière lui, et son pied la cherchait de travers.
 */
function garderCourse(m, j) {
  const V = j.vif, it = j.int;
  if (m.t > V.fin || j.mode !== 'loco' || (V.fin > 1e9 && j.tp?.type !== 'passeVive')) { j.vif = null; return; }
  if (!it) return;
  it.dx = V.dx; it.dz = V.dz; it.tourne = V.cap; it.regard = null;
  it.allure = V.dx || V.dz ? clamp(V.s / CORPS.vTrot, 0.15, 1) : 0; it.sprint = clamp((V.s - CORPS.vTrot) / (CORPS.vSprint - CORPS.vTrot), 0, 1);
}
/** Le contact d'une passe du tac au tac (monde.js, jouerTouche) : elle part comme une autre passe, et file à côté de ses jambes. */
export function donnerVif(m, j, T) {
  const spec = T.a.spec, cible = viser(m, j, spec, false);
  if (spec.charge) spec.p = spec.bref || spec.pCharge == null ? null : spec.pCharge;
  j.vise = null; j.ouvertT = m.t + 0.45;
  if (j.vif) j.vif.fin = m.t + 0.1;
  lancer(m, j, spec, cible, false, T.pied);
  passeDe(m, j);
  m.ev('passe', { j: j.i, p: spec.p, portee: 0.1, effleure: false, vive: true });
}

/**
 * (22/12) Arrêté, la touche tenue : il prend son élan. Un pied derrière, prêt (rendu : jambes.js, arme), il se tourne vers où il
 * vise et ne quitte plus ses appuis. Faux si la balle n'est pas à sa place : il va d'abord la chercher.
 */
function armer(m, j, dm, cible) {
  const it = j.int, C = choisirTir(j, m.balle, cible, commandeDe(dm.spec), true, 0, 0, dm.pied);
  if (hypot(C.x - j.p.x, C.z - j.p.z) > 0.45) return false;
  dm.pied = j.arme = C.pied; it.allure = 0; it.sprint = 0; it.tourne = C.hc; it.regard = null;
  return true;
}

/** Le coup de pied choisi (C : choisirTir) part : son trajet, et le geste qui le suit. Renvoie ses données. */
function lancerTir(m, j, C, commande, spec) {
  const t1 = j.demande?.t1; j.demande = null; annulerTouche(m, j);
  const D = tracerTir(j, C, commande, spec), F = D.F;
  D.t0 = m.t; D.t1 = t1;
  lancerGeste(j, 'tir_' + commande, { type: 'frappe', fin: F.duree, finApresImpact: F.duree - F.T, impact: F.T, donnees: D });
  return D;
}

/** Une passe dont la touche est encore tenue si près du contact (s) se charge : la jambe ne descend pas. */
const CHARGE = 0.085;
/** Arrêté ou presque (m/s) : la jambe armée peut attendre le doigt, tant de temps après l'appui (s) ; ensuite le pied se pose derrière. */
const LENT = 1.2, ATTEND = 0.28;
/** Une feinte : la jambe se retient tant de temps avant l'heure du contact (s), et le geste finit tant après. */
const RETENIR = [0.08, 0.16];
/**
 * (lot 3, redessinée le 22/12) La feinte de frappe : le grand armé d'une vraie frappe, le corps qui se jette dedans, et la jambe se
 * retient au dernier moment ; le pied se pose à côté de la balle, un pas, et il repart avec elle. Un élan déjà lancé devient cette
 * feinte. Renvoie s'il feinte. (rendu/figures.js : D.feinte, l'instant où la jambe se retient.)
 */
export function feindreTir(m, j) {
  let g = j.g;
  if (!(g && g.type === 'frappe' && !g.fait && g.donnees.tir)) {
    const b = m.balle, spec = { type: 'frappe', commande: 'feinteFrappe' }, but = viser(m, j, spec, true);
    // (vers le but s'il est devant lui, sinon droit devant)
    if (Math.abs(enrouler(atan2(but.x - b.p.x, but.z - b.p.z) - j.cap)) > 1.1) { but.x = b.p.x + sin(j.cap) * 10; but.z = b.p.z + cos(j.cap) * 10; }
    const C = choisirTir(j, b, but, 'frappe', true, 1);
    if (!C.ok) return false;
    lancerTir(m, j, C, 'frappe', spec); g = j.g;
  }
  g.fait = true; g.type = 'feinteFrappe'; g.finApresImpact = null; g.fin = g.impact + RETENIR[1];
  g.donnees.feinte = Math.max(g.t, g.impact - RETENIR[0]);
  j.demande = null; j.vise = null; if (j.ct) j.ct.t = -9;
  return true;
}

/**
 * (22/12) En attendant de pouvoir frapper, il fait ce que ferait un joueur. La balle est à ses pieds (pied) et doit partir dans son dos :
 * il tourne avec elle, jusqu'au cap d'où il pourra la donner. Sinon, il va là où son corps doit être (x, z), à l'allure qui l'y mène
 * dans T s, et il se tourne déjà comme il le sera au contact. Renvoie s'il tourne avec elle (il la conduit encore : conduitEncore).
 */
function approcher(j, x, z, T, hc, pied) {
  const it = j.int, s = hypot(j.v.x, j.v.z), hv = s > 0.3 ? atan2(j.v.x, j.v.z) : j.cap;
  const dx = x - j.p.x, dz = z - j.p.z, L = hypot(dx, dz) || 1, vm = L / Math.max(0.15, T), v = Math.max(vm + 0.6 * Math.max(0, vm - s), Math.min(Math.sqrt(14 * L), 3.4)); // (le temps de prendre son allure : il vise un peu plus)
  orienter(j, hc, dx, dz, L);
  if (pied && s > 1.4 && Math.abs(enrouler(hc - hv)) > 0.8) { it.dx = sin(hc); it.dz = cos(hc); it.allure = 0.55; it.sprint = 0; return true; }
  it.dx = dx / L; it.dz = dz / L; it.allure = clamp(v / CORPS.vTrot, 0.15, 1); it.sprint = clamp((v - CORPS.vTrot) / (CORPS.vSprint - CORPS.vTrot), 0, 1);
  j.rattrape = 2; // (24/12 : il ne la conduit plus, il court dessus ; un pas à la fois, corps.js)
  return false;
}
/**
 * (22/12) Pendant qu'il se place, son corps se tourne déjà vers ce qu'il va faire (hc). Mais si la balle file dans son dos, il court
 * d'abord après elle : face au but, il reculait à petits pas et ne la rattrapait jamais.
 */
function orienter(j, hc, dx, dz, L) {
  j.int.tourne = L > 0.9 && dx * sin(hc) + dz * cos(hc) < 0.35 * L ? null : hc; j.int.regard = null;
}
/** (22/12) Une demande en attente pendant laquelle il conduit encore sa balle : la touche est tenue, ou il tourne vers sa cible. */
export const conduitEncore = (dm) => !!(dm.tenue || dm.tourne);

/** L'élan d'un coup de pied au sol : il se recale sur la balle, et son pied y va (rendu/frappes.js). */
function pasTir(m, j, cible) {
  const g = j.g, b = m.balle, D = g.donnees, reste = g.impact - g.t;
  const d = recalerTir(j, g, b), S = TIRS[D.nom]?.surface ?? 'coudepied';
  balleApres(b, reste, pB0);
  const hc = atan2(cible.x - pB0.x, cible.z - pB0.z), hx = sin(hc), hz = cos(hc);
  // (22/12) un adversaire vient de la lui prendre, ou le retient, ou elle a été déviée : son pied n'y sera pas. Avant que la jambe ne
  // parte, il s'en rend compte et garde sa course (la demande d'un humain attend encore) ; plus tard, il frappe dans le vide.
  const prise = D.perdue || (b.dernier !== j.i && b.dernierT > D.t0 && b.possesseur != null && b.possesseur !== j.i);
  if (reste > 0.1 && (prise || (reste < 0.19 && D.manque > PORTEE_JAMBE + 0.12 && m.t - (D.t1 ?? D.t0) < 1.2))) {
    if (j.ct) j.ct.t = -9;
    j.vise = null; finirGeste(j);
    if (!prise && (D.spec.humain || j.aide)) j.demande = { spec: D.spec, t0: m.t - 0.2, t1: D.t1 ?? D.t0, prise: m.t };
    return;
  }
  if (reste < 0.1 && d > PORTEE_JAMBE + POINTE + 3 * reste) { if (j.ct) j.ct.t = -9; return; }
  // (la vitesse du pied va avec celle que la balle va prendre : une passe de cinq mètres n'est pas une frappe)
  const loin = hypot(cible.x - pB0.x, cible.z - pB0.z), vh = (D.vb = vitesseDepart(m, D.spec, loin)) * (enLair(D.spec) ? cos(angleVol(D.spec, loin)) : 1);
  annoncer(j, m.t + reste, D.pied, S, pB0.x, Math.max(R, hauteurApres(b, reste)), pB0.z, hx, hz, hx * vh, hz * vh);
  D.dit = 0;
}

/** Quand on regarde de nouveau ce que la balle permet (en pas de jeu) : souvent dès qu'elle est proche, sinon de temps en temps. */
const REGARDE = [2, 6];
/**
 * (22/12, Bola : « en fonction de comment on reçoit le ballon, faire une belle reprise de volée, ou bien un ciseau, ou bien même la tête »)
 * La reprise d'une balle en l'air : la meilleure (reprises.js) part à son heure ; en attendant, il va là où son corps doit être. Renvoie
 * faux si la balle est si basse qu'elle se frappe comme au sol.
 */
function reprendre(m, j, dm, cible) {
  const b = m.balle, spec = dm.spec, V = volDe(m, dm);
  // (24/12) un défenseur qui veut la prendre avant un autre (spec.avant : l'heure de l'autre) : trop tard, il renonce (sim/centres.js)
  if (spec.avant != null && (spec.touche !== b.dernierT || spec.avant < m.t + 0.12)) { j.demande = null; return true; }
  dm.envie ??= m.rng.frappes.u();
  let C = null;
  if (!((dm.pas = (dm.pas ?? 0) - 1) > 0)) {
    C = choisirReprise(j, V, cible, spec, { humain: !!spec.humain, envie: dm.envie, avant: dm.rep, t: m.t, force: spec.force, tMax: spec.avant != null ? spec.avant - m.t : undefined, autour: m.joueurs });
    if (C && C.ok) {
      lancerReprise(m, j, C, dm);
      m.stats.aeriens++;
      m.ev('elan', { j: j.i, nom: j.g.nom, pied: C.pied, cote: C.c * C.qx, y: C.by, aerien: true, geste: spec.type, commande: spec.commande ?? null });
      return true;
    }
    dm.rep = C ? { type: C.type, c: C.c, x: C.x, z: C.z, hc: C.hc, T: C.T, t: m.t + C.T } : null;
    dm.pas = C && C.T < 0.75 ? REGARDE[0] : REGARDE[1];
  }
  const A = dm.rep;
  if (A) { sePlacer(j, A.x, A.z, A.t - m.t, A.hc, REPRISES[A.type].elan); return true; }
  if (spec.avant != null) { j.demande = null; return true; }
  // rien ne tombe juste : un petit rebond se frappe comme au sol ; sinon il court dessous
  let haut = 0; for (let i = V.i; i < V.n && i < V.i + 30; i++) haut = Math.max(haut, V.y[i]);
  if (haut < 0.42) return false;
  rejoindreVol(j, V, RJ);
  if (Math.abs(RJ.x) > BX + 0.5 || Math.abs(RJ.z) > BZ + 0.5) { if (!j.aide) { j.demande = null; j.decision = 0.8; return true; } }
  sePlacer(j, RJ.x, RJ.z, RJ.t, atan2(b.p.x - j.p.x, b.p.z - j.p.z));
  return true;
}
/**
 * Il se place sous la balle, en (x, z), pour dans T s : en pas chassés, déjà tourné comme il le sera (hc), tant que ça suffit ; sinon il
 * court, et garde de quoi se tourner. (Il courait à fond jusqu'au point, le dos à la balle ; il le dépassait, et la course recommençait.)
 * elan : pour se jeter, il lui faut de la vitesse (m/s) : il garde un bon mètre de champ, puis part d'un coup.
 */
function sePlacer(j, x, z, T, hc, elan = 0) {
  const it = j.int, dx = x - j.p.x, dz = z - j.p.z, L = hypot(dx, dz) || 1, calme = (1.2 * L) / Math.max(0.15, T) + 0.1;
  const v = L < 0.05 ? 0
    : elan ? (T > 0.62 ? clamp((L - 1.3) / (T - 0.54), 0, CORPS.vCourse) : clamp((L - 0.95) / Math.max(0.08, T - 0.34), elan, CORPS.vCourse))
    : calme < 2.3 ? Math.min(calme, 1.75) : Math.min(Math.sqrt(13 * L), (1.15 * L) / Math.max(0.15, T - 0.28), CORPS.vSprint);
  it.tourne = hc; it.regard = null;
  it.dx = dx / L; it.dz = dz / L; it.allure = Math.min(1, v / CORPS.vTrot); it.sprint = clamp((v - CORPS.vTrot) / (CORPS.vSprint - CORPS.vTrot), 0, 1);
}
/** La reprise choisie part : son trajet, et le geste qui le suit. */
export function lancerReprise(m, j, C, dm) {
  const spec = dm.spec; j.demande = null; annulerTouche(m, j);
  const D = tracerReprise(j, C, spec);
  D.t0 = m.t; D.t1 = dm.t1; D.envie = dm.envie;
  spec.commande ??= commandeDe(spec);
  // (debout, il rend la main peu après ; le ciseau, le retourné, la tête plongeante vont au bout de leur chute : corps.js)
  lancerGeste(j, 'rep_' + C.type, { type: 'frappe', fin: D.duree, finApresImpact: finitAuSol(C.type) ? null : D.duree - D.T, impact: D.T, donnees: D });
  return D;
}
/** L'élan d'une reprise : le corps se recale tant qu'il a un pied au sol, la jambe ou la tête va chercher le reste (reprises.js). */
function pasReprise(m, j, cible) {
  const g = j.g, b = m.balle, D = g.donnees, reste = g.impact - g.t;
  D.manque = recalerReprise(j, g, b);
  D.hb = atan2(cible.x - D.bx, cible.z - D.bz);
  // un autre l'a touchée, elle n'arrivera pas là : tant qu'il a ses deux pieds au sol, il garde sa course, et la demande d'un humain attend
  const prise = b.dernier !== j.i && b.dernierT > D.t0 && b.possesseur != null && b.possesseur !== j.i;
  if (reste > D.saut + 0.1 && (prise || D.manque > 0.25) && m.t - (D.t1 ?? D.t0) < 1.2 && D.dispute == null) {
    j.vise = null; finirGeste(j);
    if (!prise && (D.spec.humain || j.aide)) j.demande = { spec: D.spec, t0: m.t - 0.2, t1: D.t1 ?? D.t0, envie: D.envie };
  }
}

const SURFACES_FRAPPE = { interieur: 'interieur', coudepied: 'coudepied', exterieur: 'exterieur', sous: 'sous', dessous: 'sous', pointe: 'pointe' };
/** La surface du pied qui frappe, selon la commande (gestes-commandes.js). */
const surfaceFrappe = (spec) => SURFACES_FRAPPE[gesteDe(commandeDe(spec)).surface] ?? 'coudepied';

/**
 * Pendant l'élan d'une frappe : le joueur règle ses derniers pas pour amener le pied à la balle, et tourne vers la
 * cible ; à l'impact, la balle part (ou la frappe est manquée).
 */
export function pasFrappe(m, j) {
  const g = j.g;
  if (!g || g.type !== 'frappe' || g.fait) return;
  const spec = g.donnees.spec, tir = !!g.donnees.tir;
  syncCharge(m, j, spec);
  // (bola-app#32, lot A) la charge d'une reprise en l'air : la balle n'attend pas, le coup part à son heure avec la puissance
  // du moment (22/12 ; avant, l'élan restait armé, le joueur figé, et la balle passait)
  if (spec.charge && spec.tenu && g.t >= g.impact - JEU.arme * g.taux) { spec.tenu = false; spec.lache = true; }
  const reste = (g.impact - g.t) / g.taux;
  const cible = viser(m, j, spec, true);
  if (spec.humain) publierVisee(m, j, spec, cible);
  g.gel = false;
  if (tir && spec.tenu && reste <= CHARGE) {
    // (arrêté, la jambe est en haut de son armé : elle y attend un court instant, le doigt se lève presque toujours avant)
    if (m.t - g.donnees.tient < ATTEND && hypot(j.v.x, j.v.z) < LENT) { g.gel = true; pasTir(m, j, cible); return; }
    // (elle se charge pour de bon : la jambe se repose, il continue, elle partira au relâché)
    if (j.ct) j.ct.t = -9;
    j.demande = { spec, t0: m.t, tient: g.donnees.tient, elan: true, tenue: true, pied: g.donnees.pied };
    finirGeste(j); return;
  }
  if (reste > 1e-6) { if (tir) pasTir(m, j, cible); else pasReprise(m, j, cible); return; }
  frapper(m, j, cible);
}

/** Au bout de la jambe tendue, ce que gagne la pointe du pied (m). */
const POINTE = 0.1;
/** L'impact : le pied est à la balle, elle part ; ou il ne l'est pas, et la frappe est manquée ou effleurée. */
function frapper(m, j, cible) {
  const g = j.g, b = m.balle, D = g.donnees, spec = D.spec;
  g.fait = true; g.impactAge = g.age;
  j.vise = null;
  // (lot A) la puissance d'une charge : celle du relâché ; un appui bref, la puissance juste (lancer)
  if (spec.charge) spec.p = spec.bref || spec.pCharge == null ? null : spec.pCharge;
  if (!estFrappe(spec.type)) viser(m, j, spec, false);
  let portee;
  if (D.perdue) portee = 9; // (un adversaire vient de la lui prendre du pied, contacts.js)
  // (22/12) au sol : la jambe va la chercher là où elle est, jusqu'où elle peut aller ; bousculé pendant l'élan, il touche encore
  // la balle que son pied atteint à l'écran, au bout de la jambe il ne la joue plus que de la pointe (bout : moins fort, moins juste) ;
  // au-delà, le pied ne la vise plus (l'annonce est retirée) et la frappe est manquée
  else if (D.tir) { const d = hypot(b.p.x - j.p.x, b.p.z - j.p.z); portee = b.p.y > 0.6 || d > PORTEE_JAMBE + POINTE ? 9 : 0.1; D.k = portee > 0.6 ? 0 : 1; D.bout = clamp((d - PORTEE_JAMBE) / POINTE, 0, 1); }
  // (22/12) en l'air : la jambe (ou la tête) va jusqu'à sa portée (reprises.js) ; un peu plus loin, il l'effleure ; au-delà, il passe à côté
  else { D.manque = recalerReprise(j, g, b); portee = D.manque > 0 ? JEU.porteeFrappe + 0.01 + 2.5 * D.manque : 0.1; }
  if (D.tir && portee <= 0.6) { const L = hypot(cible.x - b.p.x, cible.z - b.p.z) || 1, ux = (cible.x - b.p.x) / L, uz = (cible.z - b.p.z) / L; annoncer(j, m.t, g.donnees.pied, surfaceFrappe(spec), b.p.x, b.p.y, b.p.z, ux, uz, ux * 5, uz * 5); }
  if (D.dispute != null && (b.dernierT > D.t0 || portee > JEU.porteeFrappe)) return; // (24/12 : il a sauté avec l'autre, qui l'a touchée ; sim/centres.js)
  // (en l'air, un adversaire vient de la jouer à l'instant, juste avant lui : elle est partie)
  if (!D.tir && b.dernier !== j.i && b.dernier != null && m.t - b.dernierT < 0.06 && m.joueurs[b.dernier].e !== j.e) return;
  m.journal?.('impact', j.i, portee, g.nom, hypot(j.v.x, j.v.z), m.t - (g.donnees.t0 ?? 0));
  m.stats.impacts.push(portee);
  if (portee > 0.6) { m.ev('rate', { j: j.i, portee }); return; }
  const effleure = portee > JEU.porteeFrappe;
  lancer(m, j, spec, cible, effleure, g.donnees.pied);
  // (22/12, Bola : « la jambe, elle soit pas toujours toute droite en tirant ») le contact dit à quelle vitesse la balle part vraiment.
  // Il disait 5 m/s pour tous : la jambe, qui ne doit pas la rattraper (rendu/frappes.js), s'arrêtait net juste après, à vingt
  // centimètres de l'herbe ; aucune frappe n'avait d'accompagnement
  if (D.tir && j.ct) { j.ct.vx = b.v.x; j.ct.vz = b.v.z; }
  // (la reprise : vers où elle part vraiment, pour le front et le cou-de-pied qu'on dessine)
  D.part = [b.v.x, b.v.y, b.v.z];
  if (!estFrappe(spec.type)) passeDe(m, j);
  m.ev(estFrappe(spec.type) ? 'frappe' : 'passe', { j: j.i, p: spec.p, portee, effleure });
}

/** Le point visé (x, y, z) d'une demande : le partenaire et sa course, ou le but. */
/**
 * (17/12, la grosse passe) Le coéquipier qu'une passe au sol trouverait si le porteur appuyait maintenant : la même
 * règle que viser (le coéquipier visé au stick d'abord, sinon le mieux noté dans le cône d'aide). La vue le montre
 * avant la passe, pour qu'on sache à qui on va donner. Ne change rien au monde.
 */
export function ciblePasse(m, j) {
  const it = j.int, A = m.arret?.tireur === j.i ? m.arret : null;
  if (A?.places) return servirCorner(m);
  const pousse = A ? !!A.montre : it && hypot(it.dx ?? 0, it.dz ?? 0) > 0.2;
  const dx = A ? A.montre?.x ?? A.ux : pousse ? it.dx : sin(j.cap), dz = A ? A.montre?.z ?? A.uz : pousse ? it.dz : cos(j.cap);
  return (j.aide > 0 ? quiVise(m, j, dx, dz, j.aide, !pousse, null, A?.vue) : choisirPartenaire(m, j, dx, dz, Math.PI / 3)) ?? choisirPartenaire(m, j, dx, dz) ?? null;
}

function viser(m, j, spec, provisoire) {
  const b = m.balle;
  const out = spec._cible ?? (spec._cible = { x: 0, y: 0, z: 0, t: 0 });
  if (estFrappe(spec.type)) {
    const zb = butDe(1 - j.e);
    out.x = spec.x ?? 0; out.z = zb; out.y = spec.y ?? 0.8;
    return out;
  }
  let o = spec.cible != null ? m.joueurs[spec.cible] : null;
  if (!o && m.arret?.places) { o = servirCorner(m); spec._qui = o?.i ?? null; if (o && !provisoire) spec.cible = o.i; }
  if (!o) {
    // (23/12, Bola : « une réelle compréhension des passes ») un humain : celui que son stick désigne le mieux et qui peut la recevoir
    // (vision.js). Une fois choisi, il ne change pas pour un rien pendant l'élan.
    const pousse = spec.dx != null && spec.dz != null;
    if (j.aide > 0) { o = quiVise(m, j, pousse ? spec.dx : sin(j.cap), pousse ? spec.dz : cos(j.cap), j.aide, !pousse || !!spec.repos, spec._qui, m.arret?.tireur === j.i ? m.arret.vue : null); spec._qui = o?.i ?? null; }
    o = o ?? choisirPartenaire(m, j, spec.dx ?? sin(j.cap), spec.dz ?? cos(j.cap), Math.PI / 3) ?? choisirPartenaire(m, j, spec.dx ?? 0, spec.dz ?? sens(j.e));
    if (o && !provisoire) spec.cible = o.i;
  }
  if (!o) { out.x = b.p.x + (spec.dx ?? 0) * 10; out.z = b.p.z + (spec.dz ?? sens(j.e)) * 10; out.y = 0; return out; }
  const d0 = hypot(o.p.x - b.p.x, o.p.z - b.p.z);
  // (23/12) au sol, elle est servie : dans sa course, du bon côté de son défenseur, à la force qui l'y mène quand il y est (vision.js)
  if (auPied(m, j, spec, o)) {
    const S = servicePasse(m, j, spec, o, !provisoire);
    // (la ligne est fermée, un adversaire l'attend : elle part par-dessus lui. Décidé avant que la jambe parte)
    if (S && spec.humain && spec.type === 'passe' && !spec.puissante && (!m.arret || m.mur) && j.g?.donnees?.spec !== spec) {
      const P = S.avance < FERMEE ? parDessus(m, j, o) : null;
      spec.leve = !!P && P.avance > OUVERTE && P.avance > S.avance + 0.15;
    }
    if (spec.leve) { const P = parDessus(m, j, o); if (P) { spec.angle = P.angle; out.x = P.x; out.z = P.z; out.y = 0; out.t = P.t; return out; } }
    else if (S) { out.x = S.x; out.z = S.z; out.y = 0; out.t = S.dans; return out; }
  }
  let t;
  if (enLair(spec)) {
    // (22/12) une balle en l'air est servie là où le receveur sera quand elle retombe. Avant, on comptait la moitié de son
    // vol (0,7 s au lieu de 1,4 s sur 8 m) : elle tombait dans le dos d'un receveur lancé
    t = tempsVol(spec, d0);
    for (let k = 0; k < 2; k++) t = clamp(tempsVol(spec, hypot(o.p.x + o.v.x * t - b.p.x, o.p.z + o.v.z * t - b.p.z)), 0.3, 1.7);
  } else t = clamp(d0 / Math.max(5, vitessePasse(spec, d0) * 0.85), 0.2, 2);
  out.x = o.p.x + o.v.x * t; out.z = o.p.z + o.v.z * t;
  // (23/12) au corner, elle est mise là où il attaque sa place, pas là où il l'attend
  const Q = m.arret?.places?.[o.i];
  if (Q) { out.x = Q.x; out.z = Q.z; }
  if (spec.type === 'profondeur') { const fwd = 4 + 6 * (spec.p ?? 0); out.z += sens(o.e) * fwd * 0.8; out.x += (o.v.x / (hypot(o.v.x, o.v.z) || 1)) * fwd * 0.2; }
  // (14/12, sorties de terrain) la passe vise dans l'aire de jeu, à 80 cm des lignes au moins
  out.x = clamp(out.x, -BX + 1.8, BX - 1.8); out.z = clamp(out.z, -LB + 0.8, LB - 0.8);
  out.y = 0; out.t = t;
  return out;
}

/**
 * (25/12, « une réelle compréhension des passes ») À qui va un corner : une seule règle, pour la flèche qu'on voit et pour tous les boutons. Celui qui a la
 * flèche : le plus libre (arrets.js, plusLibre), ou celui que le stick a montré (montrer). Avant, un centre sur deux partait à un autre.
 */
const servirCorner = (m) => m.joueurs[m.arret.qui] ?? null;

/** (23/12) Une passe au sol, d'une balle au sol, à un partenaire qui joue (le corner a ses places) : vision.js la sert. */
const auPied = (m, j, spec, o) => (spec.type === 'passe' || spec.type === 'profondeur') && !spec.lobe && !m.arret?.places?.[o.i] && m.balle.p.y < 0.5 && !(j.g?.donnees?.rep);
/** L'avance (s) sous laquelle une ligne au sol est fermée, et celle qu'il faut là où elle retombe pour la lever. */
const FERMEE = 0.09, OUVERTE = 0.06;
/** Une passe qui quitte le sol : le centre, la passe lobée, la profondeur lobée, et la passe levée par-dessus un adversaire. */
const enLair = (spec) => spec.type === 'centre' || spec.type === 'lob' || !!spec.lobe || !!spec.leve;
/** (22/12) L'angle de départ (rad) d'une passe en l'air pour une distance d (m). */
function angleVol(spec, d) {
  if (spec.type === 'centre') return (spec.tendu ? clamp(14 + d * 0.3, 14, 20) : spec.haut ? clamp(40 + d * 0.5, 40, 52) : clamp(24 + d * 0.6, 24, 34)) * DEG;
  if (spec.leve && spec.angle) return spec.angle;
  return clamp(42 + 13 * (d / 25), 42, 55) * DEG;
}
/** (22/12) Son temps de vol (s), sans l'air : un centre arrive à hauteur de tête, un lob retombe au sol. */
function tempsVol(spec, d) {
  const h = spec.type === 'centre' ? (spec.tendu ? 1.1 : 1.4) : 0;
  return Math.sqrt(Math.max(0.05, 2 * (d * Math.tan(angleVol(spec, d)) - h)) / G);
}
/** (25/12) Le temps (s) que met une passe ou un centre à aller à d m. */
export const dureeVol = (spec, d) => (enLair(spec) ? tempsVol(spec, d) : d / Math.max(5, vitessePasse(spec, d) * 0.85));
/** (22/12) La part de la distance visée que couvre une passe lobée, selon la jauge : au receveur, un peu avant ou un peu après. */
const longueurLob = (p) => 0.8 + 0.4 * p;

/**
 * (24/12) Du bord, le premier poteau couvre son propre coin : viser à 35 cm de lui, comme de face, c'était viser le poteau. Le point de la ligne le plus
 * proche de lui où la balle passe encore, à cinq centimètres près, quand elle arrive dans la direction (ux, uz) ; x inchangé s'il est déjà plus loin.
 */
function auRas(x, b, ux, uz) {
  if (x * b.p.x <= 0 || Math.abs(x) > BUT_DL) return x;
  const bord = BUT_DL - (BALLON.poteauR + BALLON.R + 0.05) * Math.min(12, hypot(ux, uz) / Math.max(1e-3, Math.abs(uz)));
  return Math.abs(x) > bord ? Math.sign(x) * Math.max(0, bord) : x;
}

/** Le départ de la balle. */
function lancer(m, j, spec, cible, effleure, pied = 1) {
  const b = m.balle, rng = m.rng.frappes;
  clBrosse = 0;
  // (lot A) un appui bref d'un humain : pas de puissance, la puissance juste de la commande
  const p = spec.leve ? 0.5 : clamp(spec.p ?? puissanceJuste(spec), 0, 1);
  const s = hypot(j.v.x, j.v.z);
  const pr = pression(m, j);
  const hx = cible.x - b.p.x, hz = cible.z - b.p.z, dist = hypot(hx, hz) || 1;
  let h = atan2(hx, hz);
  // (22/12) le corps mal placé : ce qui lui manque pour envoyer la balle là, de cette surface de ce pied (capFrappe) ; un corps
  // ouvert comme il faut ne coûte aucune précision
  // (22/12 : une reprise en l'air est tournée comme il faut, reprises.js)
  const rep = REPRISES[j.g?.donnees?.rep] ?? null, tete = !!rep && estTete(rep.nom);
  const angleCorps = rep ? 0 : Math.abs(enrouler(capFrappe(j.cap, h, pied, surfaceFrappe(spec)) - j.cap));
  const aide = j.aide ?? 0;
  let vx, vy, vz, w = null;
  const frappe = estFrappe(spec.type);
  if (!frappe) {
    // (lot A : une passe d'humain part où il vise, l'aide de la manette ou du pouce tient la direction à 0,3 près ;
    // avant : 1 − 0,5 × aide)
    let sig = (1 + 3 * p * p + 3 * pr + 2 * (s / CORPS.vSprint)) * DEG * (spec.humain ? 1 - 0.7 * clamp(aide * 2, 0, 1) : 1 - 0.5 * aide) * j.k.passe;
    h += rng.normal() * sig;
    if (spec.type === 'centre') {
      // (bola-app#26, lot 2) le centre : plus tendu qu'un lob (24 à 34°), il arrive à hauteur de tête (1,5 m) sur le
      // receveur, pour une reprise de volée ou de la tête ; v0 cherché sur l'intégrateur (traînée, léger rétro-effet)
      // (lot A) le centre tendu (R1 + □) : 14 à 20°, plus vite, à 1,2 m sur le receveur ; le centre lobé (L1 + □) : en cloche
      const th = angleVol(spec, dist);
      const hRec = spec.tendu ? 1.2 : 1.5;
      const w0 = { x: -cos(h) * 10, y: 0, z: sin(h) * 10 };
      let a = 6, c = 24;
      for (let k = 0; k < 12; k++) {
        const v0 = (a + c) / 2;
        const q = essai(b, sin(h) * v0 * cos(th), v0 * sin(th), cos(h) * v0 * cos(th), w0);
        const r = predire(q, (x) => hypot(x.p.x - b.p.x, x.p.z - b.p.z) >= dist || (x.v.y < 0 && x.p.y < 0.3), 2.5);
        const ok = r && hypot(r.p.x - b.p.x, r.p.z - b.p.z) >= dist - 0.05;
        if (!ok || r.p.y < hRec) a = v0; else c = v0;
      }
      const v0 = (a + c) / 2;
      vx = sin(h) * v0 * cos(th); vz = cos(h) * v0 * cos(th); vy = v0 * sin(th);
      w = w0;
    } else if (spec.leve) {
      // (23/12) par-dessus celui qui ferme la ligne, pas plus haut qu'il ne faut : elle y arrive plus vite qu'un lob
      const th = angleVol(spec, dist), v0 = chercherLob(b, h, th, dist);
      vx = sin(h) * v0 * cos(th); vz = cos(h) * v0 * cos(th); vy = v0 * sin(th);
      w = { x: -cos(h) * 20, y: 0, z: sin(h) * 20 };
    } else if (spec.type === 'lob' || spec.lobe) {
      // un vrai lob : 42 à 55° selon la distance (65° au plus), un sommet d'au moins 2,5 m, et 2,3 m au-dessus de
      // l'adversaire le plus proche sur la ligne (à moins de 5 m)
      let th = angleVol(spec, dist);
      const voulu = dist * longueurLob(p);
      let v0 = chercherLob(b, h, th, voulu);
      // l'adversaire le plus proche sur la ligne, à moins de 5 m : la balle doit y passer à 2,3 m au moins
      let xo = 0;
      for (const o of m.joueurs) {
        if (o.absent || o.e === j.e || o.mode === 'sol') continue;
        const rx = o.p.x - b.p.x, rz = o.p.z - b.p.z, along = rx * sin(h) + rz * cos(h), lat = Math.abs(rx * cos(h) - rz * sin(h));
        if (along > 0.5 && along < 5 && lat < 1.2 && (!xo || along < xo)) xo = along;
      }
      for (let k = 0; k < 6; k++) {
        // (le sommet et la hauteur au-dessus de l'adversaire sont prédits avec l'intégrateur : traînée et rétro-effet)
        let q = essai(b, sin(h) * v0 * cos(th), v0 * sin(th), cos(h) * v0 * cos(th), { x: -cos(h) * 20, y: 0, z: sin(h) * 20 });
        const sommet = predire(q, (x) => x.v.y <= 0, 3);
        let haut = !sommet || sommet.p.y >= 2.5;
        if (haut && xo) {
          q = essai(b, sin(h) * v0 * cos(th), v0 * sin(th), cos(h) * v0 * cos(th), { x: -cos(h) * 20, y: 0, z: sin(h) * 20 });
          const r = predire(q, (x) => hypot(x.p.x - b.p.x, x.p.z - b.p.z) >= xo, 2);
          haut = !r || r.p.y >= 2.3;
        }
        if (haut || th >= 65 * DEG) break;
        th = Math.min(65 * DEG, th + 4 * DEG); v0 = chercherLob(b, h, th, voulu);
      }
      vx = sin(h) * v0 * cos(th); vz = cos(h) * v0 * cos(th); vy = v0 * sin(th);
      w = { x: -cos(h) * 20, y: 0, z: sin(h) * 20 }; // rétro-effet
    } else {
      // (lot A) dosée sur la distance (humains, appui bref), ou à la jauge autour de cette dose ; l'IA donne v0
      const S = spec._service?.ok ? spec._service : null;
      let v0 = S ? S.v0 : vitessePasse(spec, dist);
      if (tete) v0 = Math.min(v0, 11.5); // (de la tête, elle ne part pas plus vite)
      if (!S || S.avance < 0.1) h = ouvrirCouloir(m, j, b, h, dist, v0);
      vx = sin(h) * v0; vz = cos(h) * v0; vy = 0;
    }
  } else {
    const finesse = spec.type === 'finesse', ext = spec.type === 'exterieur', brosse = finesse || ext;
    // (lot 2) une tête part bien moins fort qu'une frappe du pied (8 à 15 m/s), une volée un peu moins, et moins juste : reprises.js
    let v0 = vitesseTir(spec.type, p, !!m.arret, tenueEnJeu(m, spec));
    if (tete) v0 = 8 + 7 * p; if (rep) v0 *= rep.force;
    v0 *= j.k.frappe; // (22/12 : son tir à lui, caractere.js ; et sa précision, plus bas)
    // (lot A) R2 + ○ au sol : la frappe forte à ras de terre, plus sèche
    if (spec.ras && !rep) v0 += RAS;
    // (l'élan) la frappe surpuissante : armée à fond, deux crans de jauge ; elle part plus vite et plus droite
    const sur = ELAN.actif && !tete && spec.type !== 'lobFrappe' && p >= ELAN.frappe.seuil && (m.elan?.[j.e] ?? 0) >= ELAN.frappe.cout;
    if (sur) { v0 = Math.min(BALLON.vMax, v0 * ELAN.frappe.v); m.elan[j.e] -= ELAN.frappe.cout; m.ev('surpuissance', { j: j.i, e: j.e }); }
    let cx = auRas(cible.x, b, cible.x - b.p.x, cible.z - b.p.z);
    let wy = 0;
    if (brosse) {
      // (bola-app#26, lot 2) l'effet suit le pied : l'intérieur du droit (ou l'extérieur du gauche) enroule vers la
      // gauche de la course (ω_y > 0 : Magnus ω × v vers la gauche), l'intérieur du gauche (ou l'extérieur du droit)
      // vers la droite ; la visée est ensuite corrigée pour que la courbe finisse sur la cible
      const sc = (finesse ? 1 : -1) * (pied === 0 ? -1 : 1);
      wy = sc * (finesse ? 45 + 25 * p : 34 + 18 * p);
      // (15/12) l'enroulée visée au doigt : l'effet est plus marqué (on voit la courbe) et il ramène toujours la balle
      // vers le poteau visé depuis l'extérieur du but, quel que soit le pied
      // (24/12) depuis l'extérieur du poteau visé, justement : elle tournait selon le côté d'où il tirait. Vers le premier poteau, elle partait donc
      // au large du second et revenait droit sur le gardien : 17 buts sur 100, 45 maintenant. (Le coup franc, lui, contourne son mur.)
      if (spec.auto && finesse) { wy = (m.arret ? Math.sign(j.p.x || 1) : -dehorsDe(j, cible)) * sens(j.e) * Math.abs(wy) * JEU.viseeTir.effet; clBrosse = JEU.viseeTir.portance; }
      // (24/12) presque sur la ligne de but, elle n'a plus la place de faire le tour : la courbe la sortirait avant le poteau ; il l'enroule moins
      wy *= clamp(Math.abs(cible.z - b.p.z) / (0.42 * dist), 0.15, 1);
    }
    const yv = spec.type === 'lobFrappe' ? 2.2 : (spec.y ?? clamp(0.25 + ((1.6 - 0.25) * (p - 0.3)) / 0.6, 0.15, 2.6) + (p > (aide ? JEU.aideHumain.tropCharge : 0.88) ? (p - (aide ? JEU.aideHumain.tropCharge : 0.88)) * (aide ? 2.64 / (1 - JEU.aideHumain.tropCharge) : 22) : 0)); // (aidé : la jauge pleine monte autant, mais elle ne commence à monter qu'à tropCharge)
    // (lot A : trop chargée, au-delà de 88 % de la jauge, elle monte au-dessus de la barre ; avant : au-delà de 95 %)
    let sig = (0.6 + 5 * p * p + 4 * pr + 3 * (s / CORPS.vSprint) + 4 * (Math.min(angleCorps, Math.PI / 2) / (Math.PI / 2))) * DEG;
    if (finesse) sig *= 0.5; else if (ext) sig *= 0.8;
    // (23/12, mesuré sur les corners : une volée de près entrait deux fois sur trois) reprise en l'air, elle est plus dure à cadrer un
    // défenseur contre lui, ou quand la balle arrive fort (au-delà de 9 m/s), et l'IA la cadre moins bien
    if (rep) sig += rep.erreur + (5 * pr + 6 * clamp((hypot(b.v.x, b.v.y, b.v.z) - 9) / 6, 0, 1.2) + (spec.humain ? 0 : 3)) * DEG;
    if (sur) sig *= ELAN.frappe.erreur;
    if (m.arret) sig *= JEU.coupFranc.calme; // (24/12 : la balle posée, personne sur lui, il a le temps)
    sig *= (1 - JEU.aideHumain.tir * aide) * j.k.visee; // (17/12 soir : 0,3 avant ; « que les tirs soient mieux gérables »)
    // (lot A, profondeur technique) la frappe parfaite : un second appui à 0,07 s de l'impact ; raté : plus d'erreur
    if (spec.timing === 'parfait') sig /= 2.5; else if (spec.timing === 'rate') sig *= 1.6;
    const bruitH = rng.normal() * sig;
    h = atan2(cx - b.p.x, cible.z - b.p.z);
    const dh = hypot(cx - b.p.x, cible.z - b.p.z);
    // la hauteur à la ligne : un premier jet sous gravité, puis deux corrections par l'intégrateur (traînée, effet) ;
    // (une frappe brossée : la direction aussi, jusqu'à ce que la courbe finisse sur la cible)
    let t = dh / (v0 * 0.92);
    let vyv = (yv - b.p.y + 0.5 * G * t * t) / t;
    if (spec.type === 'lobFrappe') { vyv = Math.min(9, vyv + 4); }
    const nk = spec.type === 'lobFrappe' ? 0 : brosse ? 6 : 2;
    for (let k = 0; k < nk; k++) {
      const vh = Math.sqrt(Math.max(1, v0 * v0 - vyv * vyv));
      const q = essai(b, sin(h) * vh, vyv, cos(h) * vh, { x: -cos(h) * 8, y: wy, z: sin(h) * 8 });
      const r = aLaLigne(q, cible.z, Math.sign(cible.z - b.p.z), predire); // (24/12 : un poteau ou la barre sur la première idée arrêtait le calcul)
      if (!r) break;
      if (brosse) cx = auRas(cible.x, b, r.vx, r.vz);
      if (k > 1 && Math.abs(r.x - cx) < 0.02 && Math.abs(r.y - yv) < 0.03) break;
      vyv += ((yv - r.y) / Math.max(0.2, r.t)) * 0.9;
      // (24/12 : elle divisait par le cosinus au lieu de le multiplier ; de face, rien ne se voyait ; à 45° du but, la frappe enroulée passait
      // à deux mètres du poteau visé. x = bx + tan h·(cz − bz) : pour passer dx plus loin, tourner de dx·cos²h/(cz − bz))
      if (brosse) h = enrouler(h - ((r.x - cx) * cos(h) * cos(h)) / (cible.z - b.p.z));
    }
    h += bruitH;
    w = { x: -cos(h) * 8, y: wy, z: sin(h) * 8 };
    vyv += rng.normal() * sig * v0 * 0.4;
    const vh = Math.sqrt(Math.max(1, v0 * v0 - vyv * vyv));
    vx = sin(h) * vh; vz = cos(h) * vh; vy = vyv;
    // (24/12) le piqué : par-dessus les mains du gardien, et il retombe sous la barre (sim/tir-choix.js). Avant, la formule d'une frappe, sans
    // correction : à 80 km/h, trois mètres au-dessus du but ou dans ses bras
    if (spec.type === 'lobFrappe' && !rep) {
      const q = tracerPique(b, sin(h), cos(h), dh, gardienDe(m, j.e), PIQUE.ligne, essai, predire);
      vx = sin(h) * q.vh; vz = cos(h) * q.vh; vy = q.vy + rng.normal() * sig * PIQUE.v * 0.4; w = { x: -cos(h) * 20, y: 0, z: sin(h) * 20 };
    }
    // (24/12) un coup franc, le mur sur sa route : elle passe par-dessus et retombe où il vise (sim/mur.js) ; trop chargée, au-dessus de la barre
    if (m.mur && m.arret && spec.ras) vy = Math.min(vy, 0.35); // (elle ne quitte pas l'herbe : sous leurs pieds, s'ils sautent)
    else if (m.mur && m.arret && !rep) {
      const trop = Math.max(0, p - (aide ? JEU.aideHumain.tropCharge : 0.88)), y = spec.y ?? hauteurParDessus(p) + 9 * trop;
      const M = parLeMur(m, b, { x: vx, y: vy, z: vz, w }, cx, cible.z, y, wy ? Math.sign(wy) : pied === 0 ? -1 : 1, essaiMur, predire);
      if (M) {
        h = M.h + bruitH; vx = sin(h) * M.vh; vz = cos(h) * M.vh; vy = M.vy + rng.normal() * sig * hypot(M.vh, M.vy) * 0.4; w = M.w; clBrosse = M.cl;
      }
    }
  }
  if (effleure) {
    const dev = (rng.u() * 2 - 1) * 25 * DEG, c = cos(dev), sn = sin(dev);
    const nx = vx * c + vz * sn, nz = -vx * sn + vz * c;
    vx = nx * 0.4; vz = nz * 0.4; vy *= 0.3;
  }
  // (au bout de la jambe, de la pointe : un quart de moins, à neuf degrés près)
  const bout = j.g?.donnees?.bout ?? 0;
  if (bout > 0) {
    const dev = (rng.u() * 2 - 1) * 9 * DEG * bout, c = cos(dev), sn = sin(dev), k = 1 - 0.25 * bout, nx = vx * c + vz * sn;
    vz = (-vx * sn + vz * c) * k; vx = nx * k; vy *= k;
  }
  const n = hypot(vx, vy, vz);
  if (n > BALLON.vMax) { vx *= BALLON.vMax / n; vy *= BALLON.vMax / n; vz *= BALLON.vMax / n; }
  b.v.x = vx; b.v.y = vy; b.v.z = vz;
  if (w) { b.w.x = w.x; b.w.y = w.y; b.w.z = w.z; } else rouler(b);
  b.cl = clBrosse;
  b.dernier = j.i; b.dernierT = m.t; b.possesseur = null;
  b.recepteur = !frappe && spec.cible != null ? spec.cible : null;
  // (23/12) le receveur sait où elle lui est servie (vision.js, rencontrer)
  { const S = spec._service; b.service = !frappe && !spec.leve && S?.ok && b.recepteur === S.i ? { i: S.i, x: S.x, z: S.z, b: m.t } : null; }
  // (et le pouce est encore poussé vers lui, comme pour la passe : ce n'est pas un ordre pour le receveur, monde.js)
  if (spec.humain && b.recepteur != null && spec.dx != null) m.joueurs[b.recepteur].pouce = { dx: spec.dx, dz: spec.dz, t: m.t };
  // (les deux dernières passes, pour le une-deux)
  if (!frappe) donner(m, j, spec); // (il la donne et il va, appels.js)
  if (!frappe && spec.cible != null) { m.passes.push({ de: j.i, a: spec.cible, t: m.t }); if (m.passes.length > 2) m.passes.shift(); }
  b.tir = frappe ? { e: j.e, t0: m.t, j: j.i } : null;
  if (frappe) m.tirVu = { e: j.e, t0: m.t, j: j.i, x: b.p.x, z: b.p.z }; // (23/12) b.tir s'éteint à l'arrêt ; celle-ci reste (coupe.js)
  j.recup = 0.3;
  m.stats[frappe ? 'tirs' : 'passes']++;
}

/**
 * (22/12, parties jouées au doigt : une passe perdue sur trois finissait dans les jambes d'un adversaire planté sur la ligne, à
 * moins d'un mètre du pied) la passe trouve le couloir : le pied l'ouvre de quelques degrés, du côté où elle passe, tant que
 * son receveur n'a pas plus d'un pas et demi à faire pour aller la chercher. Rien ne change quand la ligne est libre.
 */
function ouvrirCouloir(m, j, b, h, dist, v0) {
  const C = JEU.couloir;
  const gene = (a) => {
    const sx = sin(a), sz = cos(a);
    let g = 0;
    for (const o of m.joueurs) {
      if (o.absent || o.e === j.e || o.mode === 'sol' || o.gardien) continue;
      let rx = o.p.x - b.p.x, rz = o.p.z - b.p.z;
      const t = clamp((rx * sx + rz * sz) / v0, 0, 0.8);
      rx += o.v.x * t; rz += o.v.z * t;
      const long = rx * sx + rz * sz;
      if (long < 0.05 || long > dist - 0.6) continue;
      // (ce qu'il couvre : son corps, puis sa jambe s'il a le temps de la tendre)
      const couvre = C.corps + C.jambe * clamp((t - C.reaction) / 0.2, 0, 1);
      const lat = Math.abs(rx * sz - rz * sx);
      if (lat < couvre) g += (couvre - lat) / couvre;
    }
    return g;
  };
  let mieux = h, note = gene(h);
  if (note <= 0) return h;
  // (collé à la balle, dans l'axe : elle partirait dans ses tibias, une passe sur treize ; il l'ouvre davantage, jusqu'à passer à côté
  // de lui, et son receveur fait un pas de plus)
  const colle = m.joueurs.some((o) => {
    if (o.absent || o.e === j.e || o.mode === 'sol' || o.gardien) return false;
    const x = o.p.x - b.p.x, z = o.p.z - b.p.z, l = x * sin(h) + z * cos(h);
    return l > 0 && l < 0.6 && Math.abs(x * cos(h) - z * sin(h)) < 0.27;
  });
  const max = Math.min(C.angle * (colle ? 2.5 : 1), C.pas * (colle ? 2.2 : 1) / Math.max(1, dist));
  for (let k = 1; k <= 4; k++) for (const c of [1, -1]) {
    const a = h + (c * k * max) / 4, n = gene(a) + 0.06 * k;
    if (n < note - 0.02) { note = n; mieux = a; }
  }
  return mieux;
}

const essaiB = { p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 }, garde: null, sol: false };
let clBrosse = 0; // la portance de la frappe en cours de réglage (0 : le plafond ordinaire de la balle)
function essai(b, vx, vy, vz, w) {
  essaiB.p.x = b.p.x; essaiB.p.y = Math.max(R + 0.005, b.p.y); essaiB.p.z = b.p.z;
  essaiB.v.x = vx; essaiB.v.y = vy; essaiB.v.z = vz;
  essaiB.w.x = w.x; essaiB.w.y = w.y; essaiB.w.z = w.z;
  essaiB.cl = clBrosse;
  return essaiB;
}

/** (24/12) La même, avec sa portance à elle (sim/mur.js : par-dessus un mur). */
function essaiMur(b, vx, vy, vz, w, cl) { const q = essai(b, vx, vy, vz, w); if (cl) q.cl = cl; return q; }

const SANS_HASARD = { normal: () => 0, u: () => 0.5, entre: (a, b) => (a + b) / 2 }, apercuB = creerBalle();
/** Le même monde pour une frappe d'essai : une autre balle, pas de hasard, et rien de ce qu'elle note ne reste. */
const mondeEssai = (m, b) => Object.assign(Object.create(m), { balle: b, rng: { frappes: SANS_HASARD }, ev() {}, elan: [...(m.elan ?? [0, 0])], stats: { tirs: 0, passes: 0 }, passes: [], tirVu: null });
/**
 * (24/12) La frappe d'une balle arrêtée telle qu'elle partirait maintenant, sans le hasard du pied : la vue dessine sa course pendant qu'un humain
 * vise (rendu/visee.js). Le jeu n'en sait rien : une autre balle, un autre hasard, des copies. out : ses points { x, y, z }, de la balle à la ligne
 * de but, un tous les `pas` ; rend leur nombre.
 */
export function apercuTir(m, j, spec, pied, out, pas = 4) {
  const cl = clBrosse, b = copierBalle(m.balle, apercuB), zb = butDe(1 - j.e), v = Math.sign(zb - b.p.z);
  const s = { ...spec, _cible: null, p: spec.bref || spec.pCharge == null ? null : spec.pCharge };
  lancer(mondeEssai(m, b), Object.create(j), s, viser(m, j, s, true), false, pied);
  let n = 0, k = 0;
  const noter = (q) => { const o = out[n++]; o.x = q.p.x; o.y = q.p.y; o.z = q.p.z; };
  noter(b);
  // (jusqu'à la ligne ; un poteau, la barre : elle s'arrête là)
  predire(b, (q) => { const fini = (zb - q.p.z) * v <= 0.02 || q.v.z * v <= 0 || n >= out.length - 1; if (fini || ++k % pas === 0) noter(q); return fini; }, 2);
  clBrosse = cl;
  return n;
}
/** (25/12) La même, pour un corner : de la balle à celui à qui il va, là où il la reprend. */
export function apercuCentre(m, j, spec, pied, out, pas = 4) {
  // (sans receveur : le vrai ne doit pas croire qu'elle part)
  const cl = clBrosse, b = copierBalle(m.balle, apercuB), s = { ...spec, _cible: null, cible: null, dx: null, dz: null, p: spec.bref || spec.pCharge == null ? null : spec.pCharge };
  const C = viser(m, j, s, true), x = b.p.x, z = b.p.z, D = hypot(C.x - x, C.z - z);
  lancer(mondeEssai(m, b), Object.create(j), s, C, false, pied);
  let n = 0, k = 0;
  const noter = (q) => { const o = out[n++]; o.x = q.p.x; o.y = q.p.y; o.z = q.p.z; };
  noter(b);
  predire(b, (q) => { const fini = hypot(q.p.x - x, q.p.z - z) >= D || n >= out.length - 1; if (fini || ++k % pas === 0) noter(q); return fini; }, 2.5);
  clBrosse = cl;
  return n;
}

/** v0 d'un lob qui retombe à la distance voulue (dichotomie sur l'intégrateur, traînée comprise). */
function chercherLob(b, h, th, voulu) {
  let a = 3, c = 26;
  const w = { x: -cos(h) * 20, y: 0, z: sin(h) * 20 };
  for (let k = 0; k < 12; k++) {
    const v0 = (a + c) / 2;
    const q = essai(b, sin(h) * v0 * cos(th), v0 * sin(th), cos(h) * v0 * cos(th), w);
    let monte = false;
    const r = predire(q, (x) => { if (x.v.y > 0) monte = true; return monte && x.p.y <= R + 0.02; }, 3);
    const dd = r ? hypot(r.p.x - b.p.x, r.p.z - b.p.z) : 99;
    if (dd < voulu) a = v0; else c = v0;
  }
  return (a + c) / 2;
}

// ── (bola-app#32, lot A) les commandes chargées des humains ──
/** La puissance juste d'un appui bref (jauge 0..1), selon la commande. */
export function puissanceJuste(spec) {
  if (spec.juste != null) return spec.juste; // (celle que le jeu a choisie avec le geste : frappeAuto)
  if (spec.ras || spec.pointu) return 0.8;
  if (spec.acro) return 0.6;
  if (spec.type === 'finesse' || spec.type === 'exterieur') return 0.6;
  if (spec.type === 'lobFrappe') return 0.45;
  if (estFrappe(spec.type)) return 0.55;
  return 0.3;
}
/**
 * La vitesse de départ d'une passe au sol (m/s) pour une distance d (m) : celle que donne l'IA (spec.v0) ; sinon dosée
 * pour arriver à 7,5 m/s (appui bref), ou réglée par la jauge de 0,6 à 1,6 fois cette dose (une passe trop douce
 * s'intercepte, trop forte se contrôle mal) ; la passe puissante 1,4 fois, 14 m/s au moins.
 */
export function vitessePasse(spec, d) {
  if (spec.v0 != null) return spec.v0;
  if (spec.p == null || spec.humain) {
    const juste = Math.sqrt(JEU.passeArrivee * JEU.passeArrivee + 2 * JEU.passeRoule * Math.max(0, d));
    let v = spec.p == null ? juste : juste * (JEU.passeDose[0] + JEU.passeDose[1] * clamp(spec.p, 0, 1));
    if (spec.puissante) v = Math.max(v * JEU.passePuissante, 14);
    return Math.min(v, 26);
  }
  return JEU.passeV0[0] + JEU.passeV0[1] * spec.p;
}
/** (22/12) À quelle vitesse la balle va partir, à peu près, pour une cible à d m (m/s) : le pied arrive dessus avec la sienne (rendu). */
function vitesseDepart(m, spec, d) {
  if (enLair(spec)) return Math.sqrt((1.1 * G * d) / Math.max(0.3, sin(2 * angleVol(spec, d))));
  if (!estFrappe(spec.type)) return spec._service?.ok ? spec._service.v0 : vitessePasse(spec, d);
  const p = clamp((!spec.charge ? spec.p : spec.bref || spec.tenu ? null : spec.pCharge) ?? puissanceJuste(spec), 0, 1);
  if (spec.type === 'lobFrappe') return PIQUE.v;
  return vitesseTir(spec.type, p, !!m.arret, tenueEnJeu(m, spec) && !spec.tenu) + (spec.ras ? RAS : 0);
}
/** La charge d'un humain suit son intention : touche tenue, puissance, visée au stick ; figée au relâché. */
function syncCharge(m, j, spec) {
  if (!spec.charge || spec.lache) return;
  const it = j.int;
  spec.tenu = !!it?.tenir;
  if (it?.puissance != null) spec.pCharge = it.puissance;
  spec.bref = !!it?.bref;
  // (correctifs #32, D8 du contrôle du jeu) le stick ne vise que pendant que la touche est tenue : relâchée, la direction
  // lue à l'appui (ou au relâché) reste, même si la passe part plus tard (en file derrière un geste) ; avant, la passe
  // partait vers le stick du moment, à 55° de celui de l'appui
  if (spec.tenu && it?.viseAuto && it.viseX != null && estFrappe(spec.type)) {
    // (15/12) la visée au doigt depuis le bouton Tir : le côté du but, et la frappe que la situation appelle
    // (la balle posée : sim/mur.js choisit, par-dessus, dessous ou tendue ; en l'air : la reprise)
    spec.x = it.viseX; spec.doigt = true; if (m.arret) spec.auto = true; else if (m.balle.p.y < 0.45) frappeAuto(m, j, spec, 0, 0, it.viseX);
  } else if (spec.tenu && it && (it.allure ?? 0) > 0.3 && (it.dx || it.dz)) {
    if (estFrappe(spec.type)) { if (it.viseX != null && !spec.doigt) { spec.x = it.viseX; spec.stick = null; } }
    else { spec.dx = it.dx; spec.dz = it.dz; }
  }
  // (le piqué que le jeu a choisi se reprend aussi : le gardien a pu reculer entre-temps)
  if (spec.humain && j.aide > 0 && !spec.doigt && !m.arret && estFrappe(spec.type) && (spec.type !== 'lobFrappe' || spec.auto)) viserLeCoin(m, j, spec);
  if (!spec.tenu) spec.lache = true;
}
/**
 * (15/12, Sabri : « selon l'angle dans lequel on est et qu'on a envie de tirer, il faut que le jeu comprenne qu'on a
 * envie de faire une enroulée » ; 24/12, « que les tirs soient mieux gérables et plus satisfaisants ») La frappe d'un humain choisit son
 * geste : à ras de terre, enroulée, tendue, en force, ou piquée par-dessus le gardien, celle qui le bat d'ici (sim/tir-choix.js). cote : le côté
 * voulu (0 : au jeu de choisir) ; X : le coin, à tant de l'axe ; vise : visée du doigt, à cet endroit-là. Seule la frappe simple change (pas le
 * piqué, l'extérieur ni la volée demandés par une combinaison), et plus du tout une fois l'élan pris : la jambe a déjà choisi.
 */
function frappeAuto(m, j, spec, cote, X, vise = null) {
  if (!spec.auto && spec.type !== 'frappe') return;
  if (spec.r2 || spec.acro) return;
  spec.auto = true;
  const bref = spec.bref || spec.pCharge == null || (spec.tenu && spec.pCharge < JEU.bref / JEU.jauge), elan = j.g?.donnees?.spec === spec && !j.g.fait;
  const q = choisirFrappe(m, j, bref ? null : clamp(spec.pCharge, 0, 1), cote, X, vise, elan ? spec.commande : null);
  if (!q.nom) return;
  spec.type = q.nom === 'finesse' ? 'finesse' : q.nom === 'pique' ? 'lobFrappe' : 'frappe'; spec.ras = q.nom === 'ras'; spec.pointu = q.nom === 'pointu';
  if (!elan) spec.commande = q.nom; // (trop chargée en plein élan, la balle s'envole, la jambe finit le geste qu'elle a commencé)
  spec.x = q.x; spec.y = q.y ?? undefined; spec.juste = bref ? q.p : null; spec.cote = Math.sign(q.x);
}
/** (24/12) De quel côté le gardien laisse le plus de place à la frappe de j, vu de la balle (m, positif : les x positifs) ; x : le coin visé, à tant de l'axe. */
export function coinOuvert(m, j, x) {
  const zb = butDe(1 - j.e), b = m.balle.p, k = m.joueurs.find((o) => o.gardien && !o.absent && o.e !== j.e);
  if (!k) return 0;
  const de = (q) => { const dx = q - b.x, dz = zb - b.z; return Math.abs((k.p.x - b.x) * dz - (k.p.z - b.z) * dx) / (hypot(dx, dz) || 1); };
  return de(x) - de(-x);
}
/**
 * (24/12) Un humain frappe sans viser du doigt : le jeu comprend quel coin il veut. Son stick dit de quel côté ; droit au but ou lâché, c'est celui
 * que le gardien laisse le plus ouvert, vu de la balle. Avant, la balle partait où pointait sa course, presque au milieu, sur lui : 0 à 3 % de
 * buts, seul face à lui à neuf mètres. La frappe est celle que la situation appelle (frappeAuto), comme au doigt. Aides coupées : où il pointe.
 */
function viserLeCoin(m, j, spec) {
  spec.stick ??= spec.x ?? 0;
  const V = JEU.viseeTir, X = BUT_DL - V.coin, zb = butDe(1 - j.e), b = m.balle.p;
  // (droit au but : ce que le stick donnerait s'il le visait ; il choisit un côté dès qu'il s'en écarte)
  const e = spec.stick === 0 ? 0 : spec.stick - ((BUT_DL - 0.35) * -b.x) / (hypot(b.x, zb - b.z) || 1);
  let c = Math.abs(e) > V.stick ? Math.sign(e) : 0;
  // (au sol, le geste et le côté se choisissent ensemble. Sans viser, le coin se referme avec la distance : de loin, choisir son côté paie)
  const L = V.libre, libre = L[0] + (L[1] - L[0]) * clamp((hypot(b.x, zb - b.z) - L[2]) / (L[3] - L[2]), 0, 1);
  if (b.y < 0.45 && (spec.auto || spec.type === 'frappe') && !spec.r2 && !spec.acro) { frappeAuto(m, j, spec, c, BUT_DL - (c ? V.coin : libre)); return; }
  if (!c) { const g = coinOuvert(m, j, X), loin = b.x > 0 ? -1 : 1; c = Math.abs(g) < 0.12 ? spec.cote ?? loin : Math.sign(g); }
  spec.cote = c; spec.x = c * X;
}
/** R2 + ○ : forte à ras de terre si la balle est au sol, acrobatique si elle est en l'air (décidé une fois). */
function resoudreR2(b, spec) {
  if (!spec.r2 || spec.r2Fait) return;
  spec.r2Fait = true;
  if (b.p.y > 0.45 || b.v.y > 1.5) { spec.acro = true; spec.commande = 'acrobatique'; }
  else { spec.ras = true; spec.y = 0.15; spec.commande = 'ras'; }
}
/**
 * (23/12) La balle arrêtée (A : m.arret, sim/arrets.js) : la touche tenue charge, la visée suit le stick, et tout se fige au relâché. Au
 * corner, le but est sur la même ligne que la balle : la frappe devient un centre tendu, la profondeur une passe.
 */
export function chargerArret(m, j, spec, A) {
  if (A.genre === 'corner' && estFrappe(spec.type)) {
    const haut = spec.type === 'lobFrappe';
    Object.assign(spec, { type: 'centre', haut, tendu: !haut, commande: haut ? 'centreLobe' : 'centreTendu', ras: false, r2: false, auto: false, x: undefined, y: undefined });
  } else if (A.genre === 'corner' && (spec.auSol || spec.type === 'profondeur' || (spec.type === 'passe' && !spec.lobe))) {
    // (25/12) une passe : au sol à celui de l'entrée de la surface, si le chemin est libre ; sinon en l'air. Au sol dans la surface, six sur sept
    // étaient prises en route
    spec.auSol = true; const Q = A.places[A.qui], sol = Q?.n === 2 && couloirLibre(m, A.e, A.x, A.z, Q.x, Q.z, spec.type === 'centre' ? 1 : 0.8);
    Object.assign(spec, sol ? { type: 'passe', puissante: false, commande: 'passe', lobe: false } : { type: 'centre', haut: false, tendu: false, commande: 'centre', lobe: false });
  }
  if (spec.lache) return;
  spec.tient ??= m.t;
  syncCharge(m, j, spec);
  if (m.mur && estFrappe(spec.type) && spec.type !== 'lobFrappe') viserMur(m, spec, !!j.int?.viseAuto);
  if (spec.tenu && A.pret != null && m.t - Math.max(spec.tient, A.pret) > JEU.tenue) { spec.tenu = false; spec.lache = true; }
  if (!estFrappe(spec.type)) { spec.dx = A.montre?.x ?? A.ux; spec.dz = A.montre?.z ?? A.uz; spec.repos = !A.montre; }
  publierVisee(m, j, spec, viser(m, j, spec, true));
}
/** Pour le rendu : où part la balle d'une charge en cours (la flèche) et la jauge. */
function publierVisee(m, j, spec, cible) {
  if (!spec.charge || (spec.lache && !spec.tenu && j.vise?.fige)) return;
  const V = (j.vise ??= { x: 0, z: 0, p: 0, fige: false, haut: false });
  V.x = cible.x; V.z = cible.z; V.p = spec.pCharge ?? 0; V.fige = !!spec.lache;
  // (22/12) une passe en l'air qu'on charge : l'endroit où elle retombera, que la vue montre déjà au sol
  V.haut = enLair(spec);
  if (V.haut && spec.type !== 'centre' && !spec.leve) { const b = m.balle, k = longueurLob(spec.lache && spec.bref ? puissanceJuste(spec) : V.p); V.x = b.p.x + (cible.x - b.p.x) * k; V.z = b.p.z + (cible.z - b.p.z) * k; }
}

export { LB, BUT_DL, BUT_H, PAS };
