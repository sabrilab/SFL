// L'animation des joueurs calée sur la simulation (bola-app#23, graphe d'animation de bola-app#26) : le corps suit ce
// que la simulation a décidé, au lieu de l'inverse. Rien ici ne change une position de jeu.
//
//   · Graphe d'états (rendu/graphe.js) : locomotion, départ, arrêt, demi-tour sur place, gestes de la simulation
//     (passes, frappes, contrôles, tacles, chutes, relevés, pivots, célébrations, arrêts du gardien). Chaque clip est
//     une couche dont le poids va vers sa cible à la vitesse du fondu choisi par le graphe (FONDUS, entrée ; sortie
//     vers la course calée sur l'appui du pied, dureeSortie) ; une couche qui sort continue à son rythme pendant son
//     fondu (le geste finit, il ne se fige pas), et deux couches du même clip (contrôle après contrôle) passent par
//     un double du clip : jamais de pose qui saute, sauf quand la racine saute (fin de plongeon).
//   · Locomotion : un mélange de clips synchronisé sur la vitesse réelle. Tous les cycles (idle, jog, run, sprint au-delà
//     de 6 m/s, drib, back, strafe_l, strafe_r) sont posés au temps que
//     donne la phase de foulée de la simulation (φ, corps.js), calée pour chaque clip sur l'appui de son pied gauche :
//     le pied d'appui ne saute jamais d'un clip à l'autre, et la cadence suit la vitesse sans borne. (22/12) Tant qu'il pousse,
//     et lancé à fond, un joueur de champ joue la capture d'un départ de sprint (start, paquet player5), redressée avec l'allure.
//   · (22/12) L'élan (rendu/elan.js) : de combien le corps penche, s'assied et ouvre les bras quand il part, freine, coupe sa
//     course ou se fait heurter ; l'arrêt d'un joueur lancé est une vraie capture (stop, stop_r), dont le pied se plante là où le
//     corps finira ; le demi-tour en pleine course aussi (volte_l, volte_r).
//   · Couches procédurales, filtrées (ressorts amortis, aucun bruit) : buste penché à l'accélération et plus bas en
//     sprint, en arrière au freinage et au contrôle de la poitrine (18°), relevé (assis, 48°) pendant le tacle glissé, roulis dans les virages, au déséquilibre et
//     vers l'adversaire dans un duel d'épaule, tête et cou vers la balle (60° au plus) ; le coup reçu (hit_l / hit_r,
//     clip additif du haut du corps, du côté d'où vient la poussée, au poids du déséquilibre) ; le contrôle de la
//     poitrine et la feinte de frappe en course sont des clips (paquet player2). « Réduire les animations » divise ces
//     amplitudes par deux.
//   · Les dribbles (22/12, Sabri : « la roulette, j'ai l'impression qu'elle vient d'une animation préfaite ») n'ont pas de
//     clip : tout le corps, des appuis au regard, est lu dans la fiche du geste (sim/figures.js, rendu/figures.js, pose.js).
//   · Les jambes d'un joueur de champ sont à rendu/jambes.js (pas posés dans le monde, déroulé, contact avec la balle). Ce qui suit
//     ne vaut que sans elles, et pour le gardien. Pieds verrouillés : pendant un appui (table des appuis de sim/clips.js), le
//     pied est tenu à sa place au sol par une IK à deux os (cuisse, tibia ; le genou reste dans son plan), correction
//     plafonnée à 8 cm et relâchée en 60 ms ; le bassin descend (6 cm au plus) quand un pied tenu serait hors de
//     portée, au lieu de tendre la jambe ; presque à l'arrêt, les deux pieds tiennent leur place (25 cm) et ne sont
//     reposés que par un vrai pas. Pendant une touche de balle, le pied le plus proche va au contact (IK, 30 cm au
//     plus).
//   · Le gardien (23/12) : sa garde, ses parades, la balle contre lui et ses réactions sont dessinées de la tête aux doigts
//     (rendu/gardien-corps.js, d'après sim/gardien-parades.js ; ancrerGardien, majGardien). Des captures ne lui restent que la course,
//     le relevé d'un plongeon (k_low) et les deux relances (k_throw, k_kick). Aucune semelle sous l'herbe (semellesAuSol).
//   · L'amortisseur (26/12, rendu/amorti.js) : après toutes les couches, le haut du corps d'un joueur de champ ne change pas de vitesse
//     plus sèchement qu'un vrai ; ce qui dépasse se rend en un quart de seconde. Les poids des clips passent deux filtres, pas un.
//   · La démarche (23/12, rendu/demarche.js) : la capture de course est la même pour tous, ce qu'il en fait est à lui (ses bras, ses
//     épaules, son dos, sa tête, ses genoux), d'après sa carte, sa taille et son nom.
import * as THREE from 'three';
import { AMORTI, creerAmorti } from './amorti.js';
import { CLIPS } from '../sim/clips.js';
import { creerGraphe, fondu, dureeSortie, enAppui, partCycle, vitessePhase } from './graphe.js';
import { boneKey } from '../library.js';
import { GESTES } from '../sim/gestes-commandes.js';
import { creerJambes } from './jambes.js';
import { accelererOs } from './os.js';
import { creerMelange } from './melange.js';
import { creerPiedsFigure, creerCorpsFigure } from './figures.js';
import { creerCorpsTir, styleTir } from './frappes.js';
import { creerCorpsControle } from './controles.js';
import { creerCorpsBouclier, creerCorpsContact, creerCorpsGarde } from './duels.js';
import { creerEncaisse } from './encaisse.js';
import { creerAuSol } from './au-sol.js';
import { creerCorpsGardien } from './gardien-corps.js';
import { creerCorpsGlisse } from './glissade.js';
import { creerCorpsReflexe } from './reflexes.js';
import { creerCorpsReprise } from './reprises.js';
import { CALME, creerDoigts } from './doigts.js';
import { creerGestuelle } from './gestuelle.js';
import { creerYeux, baisser } from './yeux.js';
import { creerExpression } from './visage.js';
import { creerDemarche, demarcheDe } from './demarche.js';
import { creerAttente } from './attente.js';
import { creerCorpsFete } from './fetes.js';
import { CHOC, PENTES, appuiDepart, creerChoc, elanCorps, forceAllure, penche, EQUILIBRE } from './elan.js';
import { courbe, lacetFigure } from '../sim/figures.js';

// (21/12) les allures du joueur de champ, de l'arrêt au sprint : deux attentes (pret, repos), la marche, le trot, l'allure
// moyenne, la course, le sprint, la conduite de balle, et les pas de côté et en arrière (paquets player et player4)
// (22/12) et « start », la capture d'un départ de sprint : tant qu'il pousse, et lancé à fond, redressée (poserLoco)
// (26/12) … de la part que demande l'allure qu'il veut (m/s) : rien pour se décaler d'un pas, DEPART.trot pour partir en trottinant, tout au
// sprint. Au premier trot, il partait couché comme un sprinteur, le bassin quinze centimètres trop bas
const DEPART = { trot: 0.25, va: [1.6, 3.4], court: [4.4, 6.4] };
const departDe = (v) => bande(v, DEPART.va[0], DEPART.va[1]) * (DEPART.trot + (1 - DEPART.trot) * bande(v, DEPART.court[0], DEPART.court[1]));
const LOCO = ['pret', 'repos', 'marche', 'trot', 'allure', 'run', 'sprint', 'start', 'drib', 'recule', 'back', 'strafe_l', 'strafe_r'];
const ATTENTES = new Set(['idle', 'k_idle', 'pret', 'repos']);
// (25/12, à côté de FC Mobile) ce que chaque capture garde de trop bas (m) : le bassin d'un homme qui se déplace sans forcer est à 1 ou 2 cm
// d'une jambe tendue ; 5 cm plus bas, son genou plie de 41° et il court « assis »
// (31/12, lot 66) … sauf au trot : là, le bassin de vrais coureurs filmés est 2 à 4 cm plus bas que le nôtre. Trop haut, la jambe arrivait au bout de sa longueur
// avant l'herbe et le pied revenait se poser sous lui ; 1,4 cm de moins, et il se pose devant sa hanche, comme eux
const HAUSSE = { marche: 0.012, trot: -0.014, allure: -0.014, start: 0.02, drib: 0.012, run: 0.014, sprint: 0.014, recule: 0.012, back: 0.032, strafe_l: 0.018 };
const bande = (x, a, b) => { const u = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return u * u * (3 - 2 * u); };
// les gestes dont le corps quitte ses appuis (au sol, en l'air, en fête) : les jambes suivent la capture
const YEUX_LIBRES = new Set(['loco', 'pivot', 'arret', 'frein']); // (là, la capture ne dit rien de la tête : elle est à ses yeux)
const HORS_APPUIS = new Set(['chute', 'tacle', 'sol', 'releve', 'fete', 'gardien']);
const CLIPS_LIBRES = /^(volley|bicycle|slide|saut|trip)/; // (22/12 : plus le trébuchement, ses pas se posent)
const clamp = THREE.MathUtils.clamp;
const DEG = Math.PI / 180;
/**
 * (26/12) Ses hanches vont où il court (hanches, plus bas). part : de l'écart entre sa course et son cap ; max (rad). Il court à reculons quand
 * il va à plus de recule de son cap, et se remet à l'endroit à moins de avance (rad), si ça dure (tient, s) ; il passe de l'un à l'autre en
 * bascule (s). ressort (rad/s).
 */
const HANCHES = { part: 0.85, max: 75 * DEG, recule: 135 * DEG, avance: 100 * DEG, tient: 0.15, bascule: 0.35, ressort: 20 };

// un ressort amorti critique (aucun dépassement, aucun tremblement), intégré par sous-pas de 1/120 s au plus : stable
// quel que soit le temps d'une image (une image lente ne le fait jamais diverger)
const VITESSE = {}; // (25/12 : le nom de la vitesse de chaque ressort, fait une fois)
function ressort(etat, cle, cible, dt, w = 14) {
  const cleV = VITESSE[cle] ??= cle + 'V'; let x = etat[cle] ?? cible, v = etat[cleV] ?? 0;
  const k = w * w, c = 2 * w;
  const n = Math.min(30, Math.ceil(dt * 120));
  const h = n ? Math.min(dt, 0.25) / n : 0;
  for (let i = 0; i < n; i++) { v += (k * (cible - x) - c * v) * h; x += v * h; }
  etat[cle] = x; etat[cleV] = v;
  return x;
}

// (bola-app#32, lot A2) la couche « geste de commande » : la surface du pied qui frappe, en cibles au contact — l'angle du
// pied par rapport à la direction de la frappe (lacet, + : pointe vers l'extérieur de la jambe ; l'intérieur du pied face à
// la balle, c'est la pointe tournée de 75° vers l'extérieur) et son tangage (− : pointe vers le bas ; au repos ≈ −32°) —
// et l'endroit du milieu du pied au contact, par rapport à la balle (recul derrière elle, décalage vers l'extérieur de la
// jambe, hauteur). Le rendu mesure la pose du clip et tourne la hanche et le pied de ce qui manque (rendu adaptatif :
// les clips n'ont pas tous la même pose au contact).
const SURFACES = {
  interieur: { lacet: 75, tangage: -30, recul: 0.13, cote: 0.05, y: 0.08 },
  exterieur: { lacet: -35, tangage: -50, recul: 0.15, cote: -0.04, y: 0.09 },
  coudepied: { lacet: 5, tangage: -72, recul: 0.15, cote: 0, y: 0.11 },
  sous: { lacet: 25, tangage: -42, recul: 0.16, cote: 0, y: 0.06 },
  dessous: { lacet: 0, tangage: -8, recul: 0.14, cote: 0, y: 0.04 },
  pointe: { lacet: 0, tangage: -58, recul: 0.2, cote: 0, y: 0.07 },
};
const AERIEN = /^(head|header|volley|bicycle)/;
const BUSTE_MAX = 62 * Math.PI / 180;
const lisse = (x) => { const u = x < 0 ? 0 : x > 1 ? 1 : x; return u * u * (3 - 2 * u); };
const angle = (a) => { let d = a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/**
 * L'orientation d'un pied (repère du monde), stable même pointe tendue vers le bas : son avant horizontal (le plan qui
 * contient le tibia et le pied, coupé par l'horizontale, du talon vers la pointe) et son tangage. genou, cheville,
 * orteil : positions des os. Écrit out.x, out.z (avant horizontal unitaire) et rend le tangage (rad, − : pointe en bas).
 * prec (facultatif, {x, z}) : l'orientation de l'image d'avant, tenue à jour, pour le pied tendu dans l'axe du tibia.
 */
const _f = new THREE.Vector3(), _s = new THREE.Vector3(), _l = new THREE.Vector3(), _h = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0);
export function orientationPied(genou, cheville, orteil, out, prec = null) {
  _f.copy(orteil).sub(cheville).normalize();
  _s.copy(cheville).sub(genou).normalize();
  _l.crossVectors(_s, _f);
  const n = _l.length();
  if (n < 1e-4) { const L = Math.hypot(_f.x, _f.z) || 1; out.x = _f.x / L; out.z = _f.z / L; } else {
    _h.crossVectors(_l.multiplyScalar(1 / n), _u);
    const sg = _h.dot(_f) - _h.dot(_s) >= 0 ? 1 : -1;
    const L = Math.hypot(_h.x, _h.z) || 1;
    out.x = (sg * _h.x) / L; out.z = (sg * _h.z) / L;
  }
  // (le pied tendu dans l'axe du tibia — cou-de-pied — : le plan tibia-pied n'est plus défini et son sens peut basculer
  // d'une image à l'autre ; avec prec, l'orientation de l'image d'avant, le sens est gardé et elle la reprend d'autant
  // plus que le pied s'aligne : plus de bascule de 100° au contact)
  if (prec && (prec.x || prec.z)) {
    if (n < 0.5 && out.x * prec.x + out.z * prec.z < 0) { out.x = -out.x; out.z = -out.z; }
    const w = n <= 0.15 ? 0 : n >= 0.4 ? 1 : (n - 0.15) / 0.25;
    const x = prec.x * (1 - w) + out.x * w, z = prec.z * (1 - w) + out.z * w, L = Math.hypot(x, z) || 1;
    out.x = x / L; out.z = z / L;
  }
  if (prec) { prec.x = out.x; prec.z = out.z; }
  return Math.atan2(_f.y, Math.hypot(_f.x, _f.z));
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vt = new THREE.Vector3(), ax = new THREE.Vector3(), ax2 = new THREE.Vector3();

/** Tourne un os d'un angle autour d'un axe du monde (passant par l'os). */
export function tournerMonde(os, axe, angle) {
  if (!angle) return;
  os.getWorldQuaternion(qa);
  ax.copy(axe).applyQuaternion(qb.copy(qa).invert()).normalize();
  os.quaternion.multiply(qc.setFromAxisAngle(ax, angle));
}

const I = { ac: new THREE.Vector3(), ab: new THREE.Vector3(), ba: new THREE.Vector3(), bc: new THREE.Vector3(), at: new THREE.Vector3(), axe0: new THREE.Vector3(), axe2: new THREE.Vector3(), cible: new THREE.Vector3() };
/** IK à deux os (Holden) : place l'extrémité `bout` de la chaîne haut → milieu → bout sur la cible (monde). */
export function ik2(haut, milieu, bout, cible0) {
  const cible = I.cible.copy(cible0);
  haut.getWorldPosition(va); milieu.getWorldPosition(vb); bout.getWorldPosition(vc);
  const lab = va.distanceTo(vb), lcb = vb.distanceTo(vc);
  const lat = clamp(vt.copy(cible).sub(va).length(), 0.01, lab + lcb - 0.005);
  const ac = I.ac.copy(vc).sub(va), ab = I.ab.copy(vb).sub(va), ba = I.ba.copy(va).sub(vb), bc = I.bc.copy(vc).sub(vb);
  const ang = (u, v) => Math.acos(clamp(u.dot(v) / (u.length() * v.length() || 1), -1, 1));
  const acab0 = ang(ac, ab), babc0 = ang(ba, bc);
  const acab1 = Math.acos(clamp((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat), -1, 1));
  const babc1 = Math.acos(clamp((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb), -1, 1));
  ax2.crossVectors(ac, ab);
  if (ax2.lengthSq() < 1e-10) return;
  ax2.normalize();
  const axe0 = I.axe0.copy(ax2);
  tournerMonde(haut, axe0, acab1 - acab0);
  haut.updateMatrixWorld(true);
  tournerMonde(milieu, axe0, babc1 - babc0);
  milieu.updateMatrixWorld(true);
  bout.getWorldPosition(vc); haut.getWorldPosition(va);
  const ac2 = I.ac.copy(vc).sub(va), at2 = I.at.copy(cible).sub(va);
  const axe2 = I.axe2.crossVectors(ac2, at2);
  if (axe2.lengthSq() > 1e-10) { tournerMonde(haut, axe2.normalize(), ang(ac2, at2)); haut.updateMatrixWorld(true); }
}

// le haut du corps, pour le coup reçu additif (hit_l, hit_r)
const HAUT = /^(spine\d?|neck|head|(left|right)(shoulder|arm|forearm|hand))$/;

let numero = 0; // (chaque animateur a le sien : son décalage de respiration)

/**
 * L'animateur d'un joueur. perso : creerPersonnage (personnage.js) ; gardien : bool ; reduit : mouvement réduit.
 * fiches : des attitudes à lui, en plus de celles de rendu/gestuelle.js (les signes de l'arbitre).
 * demarche : sa façon de courir (demarcheDe, demarche.js) ; sans elle, il en tire une de son numéro.
 * maj(e, dt) avec e = l'état d'animation (rendu/etat.js : vitesse, cap, phase, geste { nom, t, type, taux, surface },
 * appui, touche, choc, figure, balle…) ; versMonde3(jeu → monde three) pour la tête, la balle et les pieds.
 * diag : ce que le banc d'animation mesure (état du graphe, appuis tenus, couches).
 */
export function creerAnimateur(perso, { gardien = false, reduit = false, versMonde3, demarche = null, fiches = null, rang = numero++ } = {}) { // (rang : les bancs le donnent, pour revoir le même homme quel que soit l'ordre des films)
  const { actions, mixer, os, corps, racine } = perso;
  const pose = accelererOs(corps, racine);
  const noms = LOCO.filter((n) => actions[n]);
  for (const n of Object.keys(actions)) { const a = actions[n]; a.stop(); a.enabled = true; a.setEffectiveTimeScale(0); a.setEffectiveWeight(0); }
  // (25/12) le mélange des clips, le même que celui de three, d'un trait (melange.js) ; sinon, le sien
  let melange = creerMelange(corps), libres = null;
  const jouer = (a) => { a.play(); if (melange && !melange.ajouter(a)) melange = null; libres = null; };
  for (const n of noms) jouer(actions[n]);
  const graphe = creerGraphe({ pas: true });
  // (21/12) les jambes d'un joueur de champ : des pas posés dans le monde, le pied à la balle (rendu/jambes.js)
  const jambes = creerJambes(perso);
  // (22/12) les dribbles dessinés à la main : aucun clip, les pieds et le haut du corps viennent de leur fiche
  const dessin = jambes && versMonde3 ? { corps: creerCorpsFigure(perso, versMonde3), tir: creerCorpsTir(perso), controle: creerCorpsControle(perso), garde: creerCorpsGarde(perso), contact: creerCorpsContact(perso), bouclier: creerCorpsBouclier(perso), pieds: creerPiedsFigure(versMonde3), glisse: null } : null;
  if (dessin?.corps && !gardien) dessin.reflexe = creerCorpsReflexe(perso, dessin.corps.pose); // une balle qui passe tout près : la jambe tendue, ou l'épaule tournée
  if (dessin?.corps && !gardien) dessin.encaisse = creerEncaisse(perso, dessin.corps.pose); // (31/12) la balle qui le tape
  if (dessin?.corps) dessin.glisse = creerCorpsGlisse(dessin.corps.pose); // le tacle glissé, sur la hanche, et son relevé
  if (dessin?.glisse) dessin.reprise = creerCorpsReprise(dessin.corps.pose); // la volée, le ciseau, le retourné, la tête
  if (dessin?.glisse) dessin.fete = creerCorpsFete(dessin.corps.pose); // les fins de course d'un buteur : sur les genoux, le saut retourné, le poing au ciel
  const doigts = versMonde3 && !gardien ? creerDoigts(perso, { calme: CALME }) : null;
  const gestuelle = doigts ? creerGestuelle(perso, { fiches }) : null, montreG = new THREE.Vector3(); // (23/12) la joie, le dépit : ce que disent ses bras et sa tête
  // (23/12) le gardien : sa garde et ses parades sont dessinées aussi ; ses relevés et ses relances sont des captures
  if (gardien && dessin?.corps) dessin.gardien = creerCorpsGardien(perso, dessin.corps.pose);
  corps.rotation.order = 'YXZ'; // le lacet du corps, puis son inclinaison
  // les doubles des clips (un contrôle qui suit un contrôle : deux couches du même clip, fondues l'une dans l'autre)
  const doubles = {};
  const actionLibre = (nom, prise) => {
    if (!prise.has(actions[nom])) return actions[nom];
    if (!doubles[nom]) { const a = mixer.clipAction(actions[nom].getClip().clone()); if (!actions[nom].getClip().userData?.loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } a.enabled = true; doubles[nom] = a; }
    return doubles[nom];
  };
  // le coup reçu : hit_l / hit_r additifs, haut du corps seulement, référence = leur première image
  const coups = {};
  for (const n of ['hit_l', 'hit_r']) {
    if (!actions[n]) continue;
    const c = actions[n].getClip().clone();
    c.tracks = c.tracks.filter((t) => HAUT.test(boneKey(t.name.slice(0, t.name.lastIndexOf('.')))));
    THREE.AnimationUtils.makeClipAdditive(c, 0, c, 30);
    const a = mixer.clipAction(c);
    a.blendMode = THREE.AdditiveAnimationBlendMode; a.enabled = true; jouer(a); a.setEffectiveTimeScale(0); a.setEffectiveWeight(0);
    coups[n] = a;
  }
  const etat = {};
  const amp = reduit ? 0.5 : 1;
  const pieds = [
    { haut: os.leftupleg, milieu: os.leftleg, bout: os.leftfoot, lock: null, mix: 0, cible: new THREE.Vector3(), verrou: new THREE.Vector3() },
    { haut: os.rightupleg, milieu: os.rightleg, bout: os.rightfoot, lock: null, mix: 0, cible: new THREE.Vector3(), verrou: new THREE.Vector3() },
  ];
  const bras = [
    { haut: os.leftarm, milieu: os.leftforearm, bout: os.lefthand },
    { haut: os.rightarm, milieu: os.rightforearm, bout: os.righthand },
  ];
  // les os que les couches procédurales retouchent (buste, cou, tête, IK des jambes et des bras)
  const retouches = (jambes ? [...perso.rig.bones].filter(([n]) => n !== 'root').map(([, b]) => b.obj)
    : [os.spine, os.spine1, os.neck, os.head, os.leftupleg, os.leftleg, os.rightupleg, os.rightleg, os.leftarm, os.leftforearm, os.rightarm, os.rightforearm, os.lefthand, os.righthand]).filter(Boolean);
  const posesMixer = retouches.map((o) => o.quaternion.clone()), hanchesMixer = os.hips ? os.hips.position.clone() : null;
  // la longueur des jambes (cuisse + tibia), au repos : le bassin descend quand un pied tenu serait plus loin
  racine.updateMatrixWorld(true);
  for (const P of pieds) if (P.haut && P.milieu && P.bout) { P.haut.getWorldPosition(va); P.milieu.getWorldPosition(vb); P.bout.getWorldPosition(vc); P.longueur = va.distanceTo(vb) + vb.distanceTo(vc); }
  const lateral = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0), avant = new THREE.Vector3(), cible = new THREE.Vector3(), bal = new THREE.Vector3(), tmpv = new THREE.Vector3();
  // les couches de clips : { a, nom, poids, cible, duree, t, taux, cat }
  const couches = [];
  const prises = new Set();
  let active = null, catPrec = 'loco';
  const diag = { etat: 'loco', tenus: [false, false], couches: 0, sortie: null, appuiLoco: [false, false], pose: [0, 0] };
  let dom = null;

  // (correctifs #26 : objets gardés d'une image à l'autre, aucune allocation par image)
  const w = {}, wl = {}, wm = {}, domT = { nom: '', u: 0, w: 0 }, retourLoco = { dom: null, s: 0, start: 0 };
  // (chaque joueur respire à son rythme : dix attentes jamais ensemble)
  const allure = jambes && versMonde3 ? creerDemarche(perso, demarche ?? demarcheDe({ graine: 1 + rang, taille: perso.taille ?? 1 })) : null; // (23/12) chacun la sienne
  const attente = allure && !gardien ? creerAttente(perso, allure.D, 3 + rang * 5) : null, infosAt = { k: 0, calme: 0, pieds: jambes?.pieds ?? null, arme: -1, tete: null, amp }; // (24/12) et sa façon d'attendre
  const yeux = jambes && versMonde3 ? creerYeux(perso, 1 + rang * 7) : null; // (23/12) le visage sur ce qu'il regarde (le gardien aussi, quand il court)
  const visage = jambes && versMonde3 ? creerExpression(perso, 5 + rang * 11, versMonde3) : null; // (23/12) et ce que dit son visage
  const vuD = { regard: { x: 0, y: 0, z: 0 }, pos: null, balle: false, vient: true, saut: false }; // (ce que vise un geste dessiné)
  const infosA = { k: 0, w, s: 0, phase: 0, balle: 0, las: 0, amp, t: 0, dt: 0, saut: false };
  const decalage = (rang * 2.39) % 9, rythme = 0.92 + ((rang * 0.618) % 1) * 0.16;
  // (21/12) le cap affiché : le corps ne pivote pas d'un bloc à 12 rad/s ; il suit le cap de la simulation comme un ressort
  // amorti qui connaît sa vitesse (aucun retard dans un virage tenu), à 9,5 rad/s au plus
  let capV = null, capVV = 0, capP = 0, capPV = 0;
  /**
   * (26/12) Ses hanches vont où il court (ou à l'opposé, s'il recule), ses épaules et ses yeux restent au jeu. De combien les tourner (rad,
   * + vers sa gauche). Avant, il allait en crabe, les pieds très écartés, les genoux pliés ; d'abord pour celui qui se replace au pas, puis,
   * le même jour, pour tout joueur libre de ses pas (HANCHES) : filant de côté, ses jambes se passaient au travers. Pas pour celui qui garde
   * (duels.js), qui protège sa balle ou qui fait un geste ; ni pour le gardien, qui se déplace à petits pas face à la balle.
   */
  function hanches(e, dt) {
    const v = Math.hypot(e.vx, e.vz), D = HANCHES, libre = v >= 0.3 && (e.auJeu || (!gardien && e.mode === 'loco' && !e.geste && !e.garde && !e.bouclier));
    const a = libre ? angle(Math.atan2(e.vx, e.vz) - e.cap) : 0, m = Math.abs(a);
    if (v < 0.3) etat.arriere = false;
    // (à l'endroit ou à reculons : il change de façon de courir quand ça dure, et en deux ou trois pas)
    etat.tArr = libre && (etat.arriere ? m < D.avance : m > D.recule) ? (etat.tArr ?? 0) + dt : 0;
    if (etat.tArr > D.tient) { etat.arriere = !etat.arriere; etat.tArr = 0; }
    etat.kArr = clamp((etat.kArr ?? 0) + (etat.arriere ? dt : -dt) / D.bascule, 0, 1);
    if (!libre) return 0;
    const av = clamp(D.part * a, -D.max, D.max), re = clamp(D.part * angle(a + Math.PI), -D.max, D.max);
    return (av + (re - av) * lisse(etat.kArr)) * bande(v, 0.3, e.auJeu ? 0.8 : 1);
  }
  function majCap(e, dt, om = 17, vmax = 9.5) {
    if (capV == null || e.saut || dt <= 0) { if (capV == null || e.saut) { capV = e.cap; capVV = capPV = 0; } capP = e.cap; return; }
    // (26/12 : la vitesse qu'il connaît est celle du cap visé, hanches comprises ; celle du cap seul poussait le bassin où la course n'allait pas)
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, vers = e.cap + ressort(etat, 'hq', hanches(e, dt), dt, HANCHES.ressort), v = angle(vers - capP) / dt; capP = vers;
    capPV += (clamp(v, -vmax, vmax) - capPV) * (1 - Math.exp(-dt / 0.05));
    for (let i = 0; i < n; i++) {
      const d = angle(vers - capV);
      capVV = clamp(capVV + (om * om * d + 2 * om * (capPV - capVV)) * h, -vmax, vmax);
      capV = angle(capV + capVV * h);
    }
  }
  function poserLoco(e, total, wLoco, dt = 0) {
    // (bola-app#32, lot A2) la vitesse qui choisit les cycles ne change pas de plus de 30 m/s² (le freinage le plus fort
    // d'un joueur est de 16 m/s², il passe tel quel) : un choc qui casse la course en une image (5 → 1,4 m/s) ne fait plus
    // sauter les jambes de la course au trot (86° en 1/60 s) ; la cadence, elle, suit la phase de la simulation
    // (21/12, joueur de champ : l'allure change en 0,1 s, pas en deux images ; un arrêt net passait du trot à la marche en
    // 1/30 s et l'avant-bras tournait de 100° ; ses pas, eux, sont posés dans le monde : rien ne glisse pour autant)
    const lim = jambes ? 1e3 : 30 * Math.max(dt, 1e-3), kv = jambes && !e.saut ? 1 - Math.exp(-dt / 0.045) : 1;
    const vx = (etat.lvx = (etat.lvx ?? e.vx) + clamp((e.vx - (etat.lvx ?? e.vx)) * kv, -lim, lim));
    const vz = (etat.lvz = (etat.lvz ?? e.vz) + clamp((e.vz - (etat.lvz ?? e.vz)) * kv, -lim, lim));
    const s = Math.hypot(vx, vz);
    // vitesse dans le repère du joueur (x = sa gauche, z = devant)
    // (le cap affiché : un corps qui se retourne passe par des pas de côté et en arrière)
    const capL = capV ?? e.cap, cs = Math.cos(capL), sn = Math.sin(capL);
    const lx = vx * cs - vz * sn, lz = vx * sn + vz * cs;
    for (const n of noms) w[n] = 0;
    {
      const fw = s > 0.05 ? Math.max(0, lz / s) : 1, bk = s > 0.05 ? Math.max(0, -lz / s) : 0;
      const lf = s > 0.05 ? Math.max(0, lx / s) : 0, rt = s > 0.05 ? Math.max(0, -lx / s) : 0;
      const q = fw * fw + bk * bk + lf * lf + rt * rt || 1;
      // sous 0,95 m/s, la marche se mêle à l'attente (des pas plus petits, à la cadence de la foulée)
      const marche0 = clamp(s / 0.95, 0, 1);
      // (22/12) il pousse : la capture du départ, buste engagé, genoux hauts, bras qui tirent, dès le premier pas et tant que
      // la poussée dure, balle au pied aussi (il part avec elle comme sans elle, un peu moins couché) ; « run » et « sprint »
      // sont la même capture : au-delà de 6 m/s, c'est elle aussi, redressée (elanCorps)
      const wB = bande(etat.wb ?? 0, 0, 1) * (1 - bande(s, 4.4, 5.4));
      // (25/12) … s'il veut courir : pour se replacer d'un mètre, il marche
      const pousse = 'start' in w ? clamp(((e.aLong ?? 0) - 2.2 - 0.8 * wB) / 3.4, 0, 1) * (1 - 0.2 * wB) * (e.veut == null ? 1 : departDe(Math.max(s, e.veut))) : 0;
      const marche = Math.max(marche0, pousse * clamp(s / 0.3, 0, 1)), av0 = (fw * fw / q) * marche;
      // la conduite de balle a son allure (genoux plus hauts, buste droit, bras ouverts), de 1,6 à 4,4 m/s
      etat.wb = clamp((etat.wb ?? 0) + (e.balle ? dt : -dt) / 0.25, 0, 1);
      const c = bande(s, 1.55, 2.15), t = bande(s, 2.6, 4), r = bande(s, 4.5, 5.4), p = 'start' in w || 'sprint' in w ? bande(s, 6, 7) : 0;
      const dep = 'start' in w ? Math.max(pousse, r * p) : 0, av = av0 * (1 - dep);
      const milieu = c * (1 - r), bal = bande(etat.wb, 0, 1) * (1 - bande(s, 4, 4.7));
      w.marche = av * (1 - c); w.trot = av * milieu * (1 - t) * (1 - bal); w.allure = av * milieu * t * (1 - bal);
      w.drib = av * milieu * bal; w.run = av * r * (1 - p);
      if ('start' in w) w.start = av0 * dep; else if ('sprint' in w) w.sprint = av * r * p;
      // (25/12) à reculons, il marche, puis il trottine
      const ar = (bk * bk / q) * marche, tr = 'recule' in w ? bande(s, 1.3, 2.1) : 1;
      w.back = ar * tr; if ('recule' in w) w.recule = ar * (1 - tr);
      w.strafe_l = (lf * lf / q) * marche; w.strafe_r = (rt * rt / q) * marche; etat.dep = pousse;
      // l'attente : prêt à partir près du jeu, au repos loin de lui ou jeu arrêté
      etat.wr = clamp((etat.wr ?? 0) + clamp((e.calme ?? 0) - (etat.wr ?? 0), -dt / 0.8, dt / 0.8), 0, 1);
      w.pret = (1 - marche) * (1 - etat.wr); w.repos = (1 - marche) * etat.wr;
    }
    if (jambes) {
      // (26/12) deux fois de suite : un poids ne part plus d'un coup (la poussée du départ s'arrête en un pas de calcul, et la tête, qui y était
      // 30 cm plus en avant, repartait à 3,5 m/s d'une image à l'autre)
      const kp = e.saut || dt <= 0 || etat.net ? 1 : 1 - Math.exp(-dt / 0.06); let tot = 0;
      for (const n of noms) { const v = w[n]; wm[n] = (wm[n] ?? v) + (v - (wm[n] ?? v)) * kp; tot += wl[n] = (wl[n] ?? wm[n]) + (wm[n] - (wl[n] ?? wm[n])) * kp; }
      for (const n of noms) w[n] = wl[n] / (tot || 1);
    }
    let d = null, dw = -1;
    for (const n of noms) {
      const a = actions[n], cl = CLIPS[n];
      const dur = a.getClip().duration;
      const u = ATTENTES.has(n) ? (((total * rythme + decalage) % dur) / dur) : partCycle(n, e.phase);
      a.time = u * dur;
      a.setEffectiveWeight(w[n] * wLoco);
      if (w[n] > dw && cl?.appuis && !ATTENTES.has(n)) { dw = w[n]; domT.nom = n; domT.u = u; domT.w = w[n]; d = domT; }
    }
    retourLoco.dom = d; retourLoco.s = s; retourLoco.start = w.start ?? 0;
    return retourLoco;
  }

  /** Les couches : l'active va vers 1, les autres vers 0 à la vitesse de leur fondu ; leur somme ne dépasse pas 1. */
  function majCouches(e, dt) {
    const r = graphe.maj(e, dt);
    diag.tGraphe = r.clip?.t ?? null;
    const cat = r.etat;
    const clip = r.clip && actions[r.clip.nom] ? r.clip : null;
    if (clip) {
      const neuf = !active || active.nom !== clip.nom || clip.t + 1e-6 < active.t - 0.05;
      if (neuf) {
        // (22/12) un geste qui emporte tout le corps (ciseau, retourné, tacle) : pas de fondu, l'inertie (retenirPose)
        const emporte = !e.saut && (e.geste?.net || (CLIPS_LIBRES.test(clip.nom) && !(active && CLIPS_LIBRES.test(active.nom)) && !HORS_APPUIS.has(catPrec)));
        if (emporte) retenirPose();
        const d = e.saut || emporte ? 0 : fondu(catPrec, cat);
        if (active) { active.cible = 0; active.duree = d; }
        prises.clear(); for (const c of couches) if (c.poids > 0 || c.cible > 0) prises.add(c.a);
        const a = actionLibre(clip.nom, prises);
        // (la même action qui sortait : elle reprend sa place, sans repartir de zéro)
        let c = couches.find((x) => x.a === a);
        if (!c) { c = { a, nom: clip.nom, poids: 0, cible: 1, duree: d, t: clip.t, taux: 1, cat }; couches.push(c); jouer(a); a.setEffectiveTimeScale(0); }
        c.cible = 1; c.duree = d; c.cat = cat; c.t = clip.t;
        if (e.saut) { for (const x of couches) x.poids = x === c ? 1 : 0; }
        active = c;
      }
      if (dt > 0) active.taux = e.geste?.taux ?? Math.max(0, (clip.t - active.t) / dt);
      active.t = clip.t; active.cat = cat;
    } else if (active) {
      // la sortie : vers la course, calée sur l'appui ; sinon le fondu de la table
      let d = fondu(catPrec, cat);
      if (cat === 'loco') {
        const sor = dureeSortie(active.nom, active.t, dom?.nom, e.phase, vitessePhase(Math.hypot(e.vx, e.vz), e.balle));
        d = sor.duree; diag.sortie = { nom: active.nom, pied: sor.pied, duree: d, reste: d, trouve: sor.trouve, cycle: dom?.nom };
      }
      active.cible = 0; active.duree = e.saut ? 0 : d;
      if (e.saut) active.poids = 0;
      active = null;
    }
    catPrec = cat;
    diag.etat = cat;
    let W = 0;
    for (let i = couches.length - 1; i >= 0; i--) {
      const c = couches[i];
      const dur = c.a.getClip().duration, boucle = c.a.getClip().userData?.loop;
      if (c !== active) c.t += c.taux * dt; // (la couche qui sort finit son geste à son rythme)
      const pas = c.duree > 0 ? dt / c.duree : 1;
      c.poids = c.cible > c.poids ? Math.min(c.cible, c.poids + pas) : Math.max(c.cible, c.poids - pas);
      if (c.poids <= 0 && c.cible <= 0) { c.a.setEffectiveWeight(0); couches.splice(i, 1); continue; }
      c.a.time = boucle ? c.t % dur : Math.min(Math.max(0, c.t), dur - 1e-4);
    }
    // l'active garde son poids ; les couches qui sortent se partagent le reste (la somme ne dépasse jamais 1)
    const wa = active ? active.poids : 0;
    let reste = 0; for (const c of couches) if (c !== active) reste += c.poids;
    const k = reste > 1 - wa ? (1 - wa) / reste : 1;
    for (const c of couches) { const p = c === active ? c.poids : c.poids * k; c.a.setEffectiveWeight(p); W += p; }
    diag.couches = couches.length; diag.enFondu = couches.some((c) => c.poids > 0.02 && c.poids < 0.98); if (diag.avecNoms) diag.noms = couches.map((c) => `${c.nom}:${c.poids.toFixed(2)}@${c.t.toFixed(2)}`);
    if (diag.sortie) { diag.sortie.reste -= dt; }
    return Math.min(1, W);
  }

  // ── (bola-app#32, lot A2) la couche « geste de commande » ──
  const cmd = { P: null, S: null, commande: null, nom: null, pied: 1, envB: 0, envJ: 0, envS: 0, avantContact: true, precPied: [{ x: 0, z: 0 }, { x: 0, z: 0 }], diag: { hanche: 0, pied: 0, ik: 0, suivi: 0, buste: 0, roulis: 0 } };
  /**
   * La posture du geste en cours, ou de celui qui sort (sa couche continue pendant son fondu de sortie), et ses
   * enveloppes : buste (monte pendant l'élan, tenu au contact, rendu), jambe (autour du contact), suivi (après). null
   * s'il n'y a pas de geste de commande.
   */
  function posture(e, Wg) {
    const G = e.geste;
    let t, w, fait;
    if (G && G.commande && !gardien && !e.fig && (G.type === 'frappe' || G.type === 'tacleDebout') && GESTES[G.commande] && G.commande !== 'acrobatique' && !AERIEN.test(G.nom)) {
      if (cmd.nom !== G.nom || cmd.ti !== (G.impact ?? 0)) for (const q of cmd.precPied) q.x = q.z = 0;
      cmd.P = GESTES[G.commande]; cmd.S = SURFACES[cmd.P.surface] ?? SURFACES.coudepied; cmd.commande = G.commande; cmd.nom = G.nom;
      cmd.pied = G.pied ?? (CLIPS[G.nom]?.piedImpact?.pied === 'g' ? 0 : 1);
      cmd.taux = Math.max(0.3, G.taux || 1); cmd.ti = G.impact ?? 0; cmd.t0 = Math.min(G.debut ?? 0, cmd.ti - 0.02);
      t = G.t; w = Wg; fait = G.fait;
    } else if (cmd.nom) {
      // le geste a rendu la main : sa couche sort, la posture la suit jusqu'au bout du fondu
      const c = couches.find((x) => x.nom === cmd.nom && x !== active);
      if (!c || c.poids <= 0.01 || (G && G.nom !== cmd.nom)) { cmd.nom = null; return null; }
      t = c.t; w = c.poids; fait = true;
    } else return null;
    const apres = (t - cmd.ti) / cmd.taux; // s de jeu depuis le contact (< 0 avant)
    const montee = lisse((t - cmd.t0) / Math.max(0.02, cmd.ti - cmd.t0));
    const envB = apres < 0 ? montee : apres < 0.15 ? 1 : lisse(1 - (apres - 0.15) / 0.3);
    const envJ = apres < 0 ? lisse(1 + apres / 0.14) : apres < 0.04 ? 1 : lisse(1 - (apres - 0.04) / 0.16);
    const envS = apres < 0 ? 0 : lisse(apres / 0.05) * lisse(1 - (apres - 0.4) / 0.2);
    const k = clamp(w, 0, 1);
    cmd.envB = envB * k; cmd.envJ = envJ * k; cmd.envS = envS * k; cmd.avantContact = !fait && apres < 0.02;
    return cmd;
  }
  /** Le buste vers sa cible (tangage + en avant ; roulis + du côté opposé au pied qui frappe), à la part k. */
  function busteCommande(C, k) {
    if (!os.hips || !os.spine || !(os.spine2 || os.neck)) return;
    const sgP = C.pied === 1 ? 1 : -1;
    let totT = 0, totR = 0;
    // (trois passes : le dos tourne à ses vertèbres, au-dessus des hanches, la pente mesurée des hanches au haut du dos
    // ne suit qu'une part de la rotation ; la cible est atteinte à 1° près)
    for (let it = 0; it < 3; it++) {
      os.hips.getWorldPosition(va); (os.spine2 ?? os.neck).getWorldPosition(vb);
      vb.sub(va);
      const tg = Math.atan2(vb.dot(avant), vb.y), rl = Math.atan2(vb.dot(lateral), vb.y) * sgP;
      // (correctifs #32, D5 du contrôle du jeu : jusqu'à 62° ; la frappe en course, au contact, a le dos penché de 38° en
      // arrière, et 40° ne suffisaient pas à mettre le buste au-dessus de la balle : passe, puissante, ras de terre et
      // profondeur en course finissaient tous à 0-1°)
      const dT = clamp(C.P.buste * DEG * k + tg * (1 - k) - tg, -BUSTE_MAX - totT, BUSTE_MAX - totT);
      const dR = clamp((C.P.roulis ?? 0) * DEG * k + rl * (1 - k) - rl, -25 * DEG - totR, 25 * DEG - totR);
      if (Math.abs(dT) < 0.004 && Math.abs(dR) < 0.004) break;
      tournerMonde(os.spine, lateral, dT * 0.5); tournerMonde(os.spine, avant, -dR * sgP * 0.5);
      if (os.spine1) { tournerMonde(os.spine1, lateral, dT * 0.5); tournerMonde(os.spine1, avant, -dR * sgP * 0.5); }
      racine.updateMatrixWorld(true);
      totT += dT; totR += dR;
    }
    cmd.diag.buste = totT; cmd.diag.roulis = totR;
  }
  const kd = new THREE.Vector3(), cote3 = new THREE.Vector3(), mil = new THREE.Vector3(), cheville = new THREE.Vector3(), orteil = new THREE.Vector3(), genou = new THREE.Vector3(), cibleJ = new THREE.Vector3(), axeP = new THREE.Vector3();
  const avP = { x: 0, z: 0 };
  function jambeCommande(C, e) {
    const L = pieds[C.pied];
    const orteilOs = C.pied === 1 ? os.righttoebase : os.lefttoebase;
    if (!L?.haut || !L.milieu || !L.bout || !orteilOs) return;
    const k = C.envJ * (reduit ? 0.6 : 1);
    const sg = C.pied === 1 ? -1 : 1; // vers l'extérieur de la jambe : sa droite (−) pour la jambe droite, sa gauche (+) pour la gauche
    // 1. le lacet du pied : la hanche tourne autour de la verticale de ce qui manque (le genou et le pied suivent)
    L.milieu.getWorldPosition(genou); L.bout.getWorldPosition(cheville); orteilOs.getWorldPosition(orteil);
    orientationPied(genou, cheville, orteil, avP, C.precPied[C.pied]);
    const lacet = Math.atan2(avP.x * avant.z - avP.z * avant.x, avP.x * avant.x + avP.z * avant.z) * sg; // + : vers l'extérieur
    // (22/12) le joueur de champ : son pied est orienté à la balle par ses jambes (rendu/jambes.js), la hanche n'aide que de
    // 28° ; et l'écart s'efface quand il approche du demi-tour (la jambe levée, la pointe vers le haut : son cap ne veut plus
    // rien dire). Avant, la jambe qui accompagne une passe changeait de côté en une image, 76 cm
    const dl = angle(C.S.lacet * DEG - lacet), hl = (jambes ? 28 : 80) * DEG;
    const ah = clamp(dl, -hl, hl) * k * lisse((160 * DEG - Math.abs(dl)) / (50 * DEG));
    if (Math.abs(ah) > 1e-4) { tournerMonde(L.haut, haut, sg * ah); racine.updateMatrixWorld(true); }
    cmd.diag.hanche = ah;
    // 2. le pied sur la balle, avant le contact (le milieu du pied derrière la balle, du côté de la surface)
    let ik = 0;
    if (C.avantContact && e.boule && versMonde3 && !jambes) {
      const bw = versMonde3(e.boule, bal);
      kd.copy(avant); cote3.copy(lateral).multiplyScalar(sg);
      L.bout.getWorldPosition(cheville); orteilOs.getWorldPosition(orteil);
      mil.copy(cheville).add(orteil).multiplyScalar(0.5);
      cibleJ.copy(bw).addScaledVector(kd, -C.S.recul).addScaledVector(cote3, C.S.cote);
      cibleJ.y = Math.max(C.S.y, bw.y - 0.06);
      vt.copy(cibleJ).sub(mil);
      const Lc = vt.length();
      if (Lc > 0.25) vt.multiplyScalar(0.25 / Lc);
      ik = Math.min(Lc, 0.25) * k;
      if (Lc > 0.004) { cibleJ.copy(cheville).addScaledVector(vt, k); ik2(L.haut, L.milieu, L.bout, cibleJ); racine.updateMatrixWorld(true); }
    }
    cmd.diag.ik = ik;
    // 3. le tangage du pied : pointe tendue (cou-de-pied), à plat (intérieur), relevée (sous la balle)
    L.milieu.getWorldPosition(genou); L.bout.getWorldPosition(cheville); orteilOs.getWorldPosition(orteil);
    const tp = orientationPied(genou, cheville, orteil, avP, C.precPied[C.pied]);
    const dp = clamp(C.S.tangage * DEG - tp, -70 * DEG, 70 * DEG) * k;
    if (Math.abs(dp) > 1e-4) { axeP.set(avP.x, 0, avP.z).cross(haut).normalize(); tournerMonde(L.bout, axeP, dp); }
    cmd.diag.pied = dp;
  }
  /** Le suivi : après le contact, le pied ne remonte pas au-dessus de P.suivi (ras de terre, piqué, passes). */
  function suiviCommande(C) {
    const L = pieds[C.pied];
    let su = 0;
    if (L?.haut && C.P.suivi != null && C.envS > 0.001) {
      L.bout.getWorldPosition(cheville);
      const exces = cheville.y - C.P.suivi;
      if (exces > 0.01) {
        su = Math.min(exces, 0.8) * C.envS;
        cibleJ.copy(cheville); cibleJ.y -= su;
        ik2(L.haut, L.milieu, L.bout, cibleJ); racine.updateMatrixWorld(true);
      }
    }
    cmd.diag.suivi = su;
  }

  // ── (bola-app#32, lot A2) le gardien au sol ──
  // les semelles : sur le vrai corps, le bas de la chaussure à la pose de liaison (72 sommets par pied au plus) ;
  // sur le squelette nu des bancs, l'orteil (1,7 cm au-dessus de la semelle) ou la cheville (8 cm)
  const semelles = [[], []];
  let chaussures = null;
  if (gardien) {
    corps.traverse((o) => { if (!chaussures && o.isSkinnedMesh && /shoe|boot|crampon/i.test(o.name)) chaussures = o; });
    if (chaussures?.geometry?.attributes?.skinIndex && chaussures.skeleton) {
      racine.updateMatrixWorld(true);
      const idx = chaussures.geometry.attributes.skinIndex, wt = chaussures.geometry.attributes.skinWeight;
      const cles = chaussures.skeleton.bones.map((b) => boneKey(b.name));
      const tous = [[], []];
      for (let i = 0; i < idx.count; i++) {
        let best = -1, bw = 0;
        for (let k = 0; k < 4; k++) if (wt.getComponent(i, k) > bw) { bw = wt.getComponent(i, k); best = idx.getComponent(i, k); }
        const c = /^left/.test(cles[best] ?? '') ? 0 : /^right/.test(cles[best] ?? '') ? 1 : -1;
        if (c < 0) continue;
        chaussures.getVertexPosition(i, va); va.applyMatrix4(chaussures.matrixWorld);
        tous[c].push([i, va.x, va.y, va.z]);
      }
      // (le bas de la chaussure, jusqu'à 6 cm de la semelle : crampons, bout et talon, qui touchent le gazon quand le pied
      // pointe ou se relève ; un quadrillage 8 × 3 sous le pied, et dans chaque case le sommet le plus bas, le plus en
      // avant et le plus en arrière : 72 sommets par pied au plus, répartis sur tout le contour)
      for (let c = 0; c < 2; c++) {
        const lo = Math.min(...tous[c].map((x) => x[2]));
        const bas = tous[c].filter((x) => x[2] < lo + 0.06);
        const bx = [Math.min(...bas.map((x) => x[1])), Math.max(...bas.map((x) => x[1]))];
        const bz = [Math.min(...bas.map((x) => x[3])), Math.max(...bas.map((x) => x[3]))];
        const cases = new Map();
        for (const x of bas) {
          const kx = Math.min(2, Math.floor((3 * (x[1] - bx[0])) / (bx[1] - bx[0] + 1e-6)));
          const kz = Math.min(7, Math.floor((8 * (x[3] - bz[0])) / (bz[1] - bz[0] + 1e-6)));
          const k = kz * 3 + kx, b = cases.get(k);
          if (!b) { cases.set(k, [x, x, x]); continue; }
          if (x[2] < b[0][2]) b[0] = x;
          if (x[3] > b[1][3]) b[1] = x;
          if (x[3] < b[2][3]) b[2] = x;
        }
        const vus = new Set();
        for (const b of cases.values()) for (const x of b) if (!vus.has(x[0])) { vus.add(x[0]); semelles[c].push(x[0]); }
      }
      if (!semelles[0].length || !semelles[1].length) chaussures = null;
      // (25/12) chaque point, vu d'avance de chacun des os qui le portent : [poids, x, y, z, matrice de l'os]… ; il n'en faut que la hauteur
      else for (let c = 0; c < 2; c++) semelles[c] = semelles[c].map((i) => {
        const l = [];
        for (let k = 0; k < 4; k++) {
          const g = wt.getComponent(i, k), n = idx.getComponent(i, k); if (!g) continue;
          THREE.Mesh.prototype.getVertexPosition.call(chaussures, i, va); va.applyMatrix4(chaussures.bindMatrix).applyMatrix4(chaussures.skeleton.boneInverses[n]);
          l.push(g, va.x, va.y, va.z, chaussures.skeleton.bones[n].matrixWorld.elements);
        }
        return l;
      });
    } else chaussures = null;
  }
  const vS = new THREE.Vector3();
  // (correctifs #32, D8 du contrôle du code) les semelles sont mesurées une fois par pose : le skinning de 72 sommets par
  // pied, en JS, était refait 7 fois par image (0,24 ms par gardien et par image, 5 fois un joueur de champ). Le cache
  // suit le corps qui monte ou descend (corps.position.y : une translation) ; une IK de jambe ou une nouvelle image
  // l'invalide (semVersion++).
  const semC = [0, 0], semV = [-1, -1], semY = [0, 0];
  let semVersion = 0;
  /** La hauteur (m, monde) du point le plus bas de la semelle du pied c. */
  function semelle(c) {
    if (chaussures) {
      if (semV[c] === semVersion) return semC[c] + (corps.position.y - semY[c]);
      let lo = Infinity;
      const S = semelles[c];
      for (let n = 0; n < S.length; n++) { const l = S[n]; let y = 0; for (let k = 0; k < l.length; k += 5) { const m = l[k + 4]; y += l[k] * (m[1] * l[k + 1] + m[5] * l[k + 2] + m[9] * l[k + 3] + m[13]); } if (y < lo) lo = y; }
      semC[c] = lo; semV[c] = semVersion; semY[c] = corps.position.y;
      return lo;
    }
    const orteilC = c ? os.righttoebase : os.lefttoebase, pied = c ? os.rightfoot : os.leftfoot;
    if (!orteilC || !pied) return 0;
    orteilC.getWorldPosition(vS); const a = vS.y - 0.017;
    pied.getWorldPosition(vS); return Math.min(a, vS.y - 0.08);
  }
  /** Le point le plus bas du corps couché (bassin, tête, mains, genoux, semelles), pour qu'il ne passe pas sous le gazon. */
  function corpsBas(lo) {
    let b = lo;
    const t = (o, r) => { if (o) { o.getWorldPosition(vS); b = Math.min(b, vS.y - r); } };
    t(os.hips, 0.12); t(os.head, 0.12); t(os.lefthand, 0.04); t(os.righthand, 0.04); t(os.leftleg, 0.06); t(os.rightleg, 0.06);
    return b;
  }
  let decalG = 0;
  const surHerbe = jambes ? creerAuSol(perso, jambes.sous) : null; // (31/12) un corps qui tombe, couché, qui se relève : rien sous l'herbe
  const solG = { debout: true, y: 0, sem: [0, 0], vit: [0, 0], prec: [new THREE.Vector3(), new THREE.Vector3()], diag: { debout: true, bas: 0, haut: 0, pose: 0 } };
  function ancrerGardien(e, dt) {
    const G = e.geste;
    const auSol = e.mode === 'sol' || !!(G && (G.type === 'plongeon' || G.type === 'battu' || (G.type === 'arret' && /k_low|k_block|k_high|k_dive|k_miss/.test(G.nom))));
    racine.updateMatrixWorld(true); semVersion++;
    const y0 = racine.position.y;
    const s0 = semelle(0) - y0, s1 = semelle(1) - y0, lo = Math.min(s0, s1);
    let y;
    if (!auSol) {
      // (debout : la semelle la plus basse à 3 mm du gazon, sans saut : 8 cm par image au plus)
      // (au sortir d'un plongeon, le corps a déjà sauté de couché à debout : le recalage suit tout de suite ; (30/12) à la première image d'un geste
      // que l'inertie enchaîne aussi : l'écart se mesure sur la hauteur où il va, sinon il décollait de 11 cm en trois images au début d'un lancer)
      const cible = clamp(0.003 - lo, -0.3, 0.2), pas = Math.max(0.08, dt * 4.8);
      y = solG.debout && !elanP.neuf ? solG.y + clamp(cible - solG.y, -pas, pas) : cible;
    } else y = Math.max(solG.y - dt * 0.6, clamp(0.02 - corpsBas(lo), 0, 0.4));
    solG.y = y; solG.debout = !auSol;
    corps.position.y = y;
    racine.updateMatrixWorld(true);
    solG.diag.debout = !auSol;
  }
  /** (23/12) Le gardien, sa pose finie : aucune semelle sous l'herbe ; debout (pose : vrai), la plus basse posée dessus (l'élan d'un geste à l'autre l'en décollait). */
  function semellesAuSol(pose) {
    racine.updateMatrixWorld(true); semVersion++;
    const y0 = racine.position.y, s = [semelle(0) - y0, semelle(1) - y0], bas = s[0] < s[1] ? 0 : 1;
    for (let c = 0; c < 2; c++) {
      const P = pieds[c], dy = s[c] < -0.003 ? -s[c] : pose && c === bas && s[c] > 0.006 && s[c] < 0.16 ? 0.003 - s[c] : 0;
      if (!dy || !P.haut || !P.milieu || !P.bout) continue;
      P.bout.getWorldPosition(cible); cible.y += dy; P.bout.getWorldQuaternion(qSol);
      ik2(P.haut, P.milieu, P.bout, cible);
      // (le pied garde son orientation : seule la jambe se plie)
      P.bout.quaternion.copy(P.milieu.getWorldQuaternion(qSol2).invert().multiply(qSol)); P.bout.updateMatrixWorld(true); semVersion++;
    }
  }
  const qSol = new THREE.Quaternion(), qSol2 = new THREE.Quaternion();
  let total = 0;

  // ── (21/12) le joueur de champ : le corps entier s'incline comme un corps qui pousse, freine et vire ──
  const ctx = { W: 0, loco: w, phase: 0, vitesse: 0, genou: allure?.D.genou ?? 1, a: new THREE.Vector3(), eq: new THREE.Vector3(), eqK: 0, dir: new THREE.Vector3(0, 0, 1), geste: null, libre: 1, saut: false, balle: new THREE.Vector3(), rayon: 0, contact: null };
  const coupMonde = { t0: 0, age: 0, f: 0, d: new THREE.Vector3() };
  const contactMonde = { pied: 0, tau: 0, avant: 0.1, apres: 0.13, surface: 'avant', vif: false, b: new THREE.Vector3(), d: new THREE.Vector3(), v: new THREE.Vector3() };
  const appuisGeste = {
    jeu: Math.PI, // de combien le corps peut tourner au-dessus d'un pied planté (demi-tour lancé : 6°, puis le pied tourne avec lui)
    u: () => clamp(active.t / active.a.getClip().duration, 0, 1),
    appui: (p) => enAppui(active.nom, appuisGeste.u(), p),
    // le temps (s de jeu) avant que ce pied ne se repose dans le clip
    reste(p) {
      const iv = CLIPS[active.nom]?.appuis?.[p], u = appuisGeste.u(), dur = active.a.getClip().duration;
      let r = Infinity; for (const [a] of iv ?? []) if (a > u) r = Math.min(r, a - u);
      return r === Infinity ? 0.35 : (r * dur) / Math.max(0.2, active.taux || 1);
    },
  };
  // (22/12) le garde-fou des poses : d'une image à l'autre, aucun os du haut du corps ne tourne plus vite qu'un bras lancé à
  // pleine vitesse (1 300°/s) ; un enchaînement de gestes qui ferait claquer une épaule ou la nuque se rattrape en deux images
  const gardes = [...(perso.rig?.bones ?? [])].filter(([n]) => !/hips|root|leg|foot|toe/.test(n)).map(([, b]) => ({ o: b.obj, q: new THREE.Quaternion(), ok: false }));
  function garderPose(saut, dt) {
    const lim = 1300 * DEG * dt, c0 = Math.cos(Math.min(1.5, lim / 2));
    for (let i = 0; i < gardes.length; i++) {
      const g = gardes[i], q = g.o.quaternion;
      if (g.ok && !saut && dt > 0) { const d = Math.abs(g.q.dot(q)); if (d < c0) q.copy(g.q.slerp(q, lim / (2 * Math.acos(Math.min(1, d))))); }
      g.q.copy(q); g.ok = true;
    }
  }
  // (22/12) l'inertie : quand un geste emporte tout le corps, son clip prend la main à l'instant, et l'écart avec la pose
  // affichée juste avant (hanches comprises, dans le monde) se résorbe en 0,15 s. Le fondu mélangeait deux corps tournés dos
  // à dos (le retourné commence dos au but, la course face à lui) : une image avec les jambes à l'envers
  const INERTIE = 0.15;
  // (31/12, lot 64) un geste dessiné finit (une passe, une frappe, un contrôle, un dribble) et rien ne le suit : le buste et les bras, lancés, reviennent à la
  // course à cette vitesse au plus (rad/s), en tant de temps au plus (s). En 0,15 s, un bras finissait loin derrière et repartait d'un coup sec à 700°/s ;
  // après une vraie passe, il met trois dixièmes de seconde à revenir.
  const RETOUR = { vite: 320 * DEG, max: 0.42, os: /^spine|shoulder$|arm$|hand$/ };
  const tous = jambes ? [...perso.rig.bones].filter(([n]) => n !== 'root').map(([n, b]) => ({ o: b.obj, n, p: new THREE.Quaternion(), e: new THREE.Quaternion(), d: INERTIE })) : [];
  const elanP = { age: Infinity, neuf: false, doux: false, max: INERTIE, corpsQ: new THREE.Quaternion(), corpsP: new THREE.Vector3(), hp: new THREE.Vector3(), he: new THREE.Vector3() };
  const iQ = new THREE.Quaternion(), iQ2 = new THREE.Quaternion(), iQ3 = new THREE.Quaternion(), iV = new THREE.Vector3(), UN = new THREE.Quaternion();
  /** La pose affichée à l'image d'avant (les os la portent encore) ; le corps, tel qu'il était tourné dans le monde. */
  function retenirPose() {
    for (const T of tous) T.p.copy(T.o.quaternion);
    if (os.hips) elanP.hp.copy(os.hips.position);
    elanP.corpsQ.copy(etat.affQ ?? racine.quaternion); elanP.corpsP.copy(etat.affP ?? corps.position);
    elanP.age = 0; elanP.neuf = true; elanP.doux = false; amorti?.retenir();
  }
  /** L'écart entre la pose d'avant et celle du geste, mesuré à sa première image, puis rendu en INERTIE s (le buste et les bras, après un geste : RETOUR). */
  function resorber(dt) {
    if (elanP.age > elanP.max) return;
    if (elanP.neuf) {
      elanP.neuf = false; elanP.max = INERTIE;
      iQ.copy(racine.quaternion).multiply(corps.quaternion).invert();
      iQ2.copy(iQ).multiply(elanP.corpsQ); // le corps d'hier, vu de celui d'aujourd'hui
      for (const T of tous) {
        T.e.copy(T.p); if (T.n === 'hips') T.e.premultiply(iQ2);
        T.e.multiply(iQ3.copy(T.o.quaternion).invert()); if (T.e.w < 0) T.e.set(-T.e.x, -T.e.y, -T.e.z, -T.e.w);
        T.d = elanP.doux && RETOUR.os.test(T.n) ? clamp((3 * Math.acos(Math.min(1, T.e.w))) / RETOUR.vite, INERTIE, RETOUR.max) : INERTIE; elanP.max = Math.max(elanP.max, T.d); // (lisse va, au plus fort, une fois et demie sa vitesse moyenne)
      }
      if (os.hips) {
        const S = corps.scale.x;
        elanP.he.copy(elanP.hp).multiplyScalar(S).applyQuaternion(elanP.corpsQ).add(elanP.corpsP).sub(iV.copy(corps.position).applyQuaternion(racine.quaternion));
        elanP.he.applyQuaternion(iQ).multiplyScalar(1 / S).sub(os.hips.position);
      }
    }
    elanP.age += dt;
    for (const T of tous) { const k = 1 - lisse(clamp(elanP.age / T.d, 0, 1)); if (k > 0) T.o.quaternion.premultiply(iQ.copy(UN).slerp(T.e, k)); }
    if (os.hips) os.hips.position.addScaledVector(elanP.he, 1 - lisse(clamp(elanP.age / INERTIE, 0, 1)));
  }
  const tanh = Math.tanh, equil = { x: 0, z: 0, k: 0 }, elanE = {}, suiteV = new THREE.Vector3(), heurt = creerChoc();
  // (26/12) d'une façon de bouger à l'autre, le haut du corps ne change plus de vitesse en une image (rendu/amorti.js) ; le gardien a ses gestes à lui
  const amorti = jambes && os.hips && !gardien ? creerAmorti({ racine, corps, os }) : null; diag.amorti = amorti?.diag;
  /** Le corps qui dessine cette fiche : un coup de pied, un contrôle, ou un dribble. */
  const corpsDe = (D) => (D.tir ? dessin.tir : D.ctl ? dessin.controle : dessin.corps);
  /** Un dribble dessiné commence, change ou finit : la pose affichée se résorbe dans la nouvelle (retenirPose), sans fondu. */
  function changerDessin(FG) {
    retenirPose(); elanP.doux = !FG && !gardien && !!etat.dessin && !etat.auSol; etat.auSol = !!FG && (FG === dessin.gl || FG === dessin.kg);
    etat.dessin = FG ? FG.D : null;
    for (const c of couches) { c.poids = c.cible = 0; }
    active = null; etat.ar = etat.arV = 0; ctx.arme = null;
    if (FG && FG === dessin.kg) { piedsAffiches(FG.pos); dessin.gardien.commencer(piedsR); }
    else if (FG && FG === dessin.gl) { if (FG.D.fete || (FG.D.rep && !FG.D.releve)) etat.reprise = null; else dessin.glisse.commencer(); }
    else if (FG) { corpsDe(FG.D).commencer(); dessin.pieds.commencer(FG.D); } else { capPV = capVV = clamp(etat.vDessin ?? 0, -9.5, 9.5); capP = null; }
  }
  function majChamp(e, dt) {
    total += dt; ctx.tend = null;
    const GL = dessin?.glisse && !e.saut ? e.glisse : null, FG = dessin?.corps && !e.saut ? GL ?? e.fig : null;
    if (dessin) dessin.gl = GL;
    etat.net = false;
    const KG = dessin?.gardien ? e.corpsG : null;
    if (KG) { if (etat.dessin !== KG) { dessin.kg = KG; changerDessin(KG); etat.dessin = KG; } } else {
      if (etat.dessin && etat.dessin === dessin?.kg) dessin.gardien.lacher();
      if ((FG ? FG.D : null) !== (etat.dessin ?? null)) { etat.net = !FG; changerDessin(FG); }
    }
    if (GL || KG) { capV = e.cap; capP = e.cap; etat.vDessin = 0; } else if (FG) {
      const { F, c } = FG.D, cv = e.cap + lacetFigure(F, c, FG.t) + (F.tourneB ? c * courbe(F.tourneB, FG.t) * DEG : 0);
      if (capV != null && dt > 0) etat.vDessin = angle(cv - capV) / dt;
      capV = cv; capP = e.cap;
    } else { if (capP == null) { capP = e.cap; capV = angle(capV); } if (Math.hypot(e.vx, e.vz) < 0.7 && !e.geste) majCap(e, dt, 13, 7); else majCap(e, dt); }
    const W = majCouches(e, dt), lo = poserLoco(e, total, 1 - W, dt);
    dom = lo.dom;
    const s = lo.s, G = e.geste;
    poserCoups(e, W);
    corps.position.set(0, 0, 0);
    if (melange) {
      // (les os qu'aucun clip ne tient, les doigts surtout, repartent de leur pose à eux)
      libres ??= retouches.map((o, i) => i).filter((i) => !melange.tenus(retouches[i]));
      for (let i = 0; i < libres.length; i++) retouches[libres[i]].quaternion.copy(posesMixer[libres[i]]);
      melange.poser();
    } else {
      for (let i = 0; i < retouches.length; i++) retouches[i].quaternion.copy(posesMixer[i]);
      if (hanchesMixer) os.hips.position.copy(hanchesMixer);
      mixer.update(0);
      for (let i = 0; i < retouches.length; i++) posesMixer[i].copy(retouches[i].quaternion);
      if (hanchesMixer) hanchesMixer.copy(os.hips.position);
    }
    if (KG) { majGardien(e, dt, KG); return; }
    if (GL) { majGlisse(e, dt, GL); return; }
    if (FG) { majDessin(e, dt, FG); return; }

    // l'accélération, dans le repère du cap affiché : al vers l'avant, at vers sa gauche
    const sc = Math.sin(e.cap), cc = Math.cos(e.cap), sv = Math.sin(capV), cv = Math.cos(capV);
    let ax = (e.aLong ?? 0) * sc + (e.aLat ?? 0) * cc, az = (e.aLong ?? 0) * cc - (e.aLat ?? 0) * sc, at = ax * cv - az * sv;
    const al = ax * sv + az * cv;
    const kG = 1 - 0.75 * W, debout = !HORS_APPUIS.has(diag.etat) && !(active && CLIPS_LIBRES.test(active.nom));
    // (22/12) heurté : son buste continue où il allait (av vers l'avant, cote vers sa gauche), ses bras s'ouvrent, ses genoux plient
    heurt.maj(e.vx, e.vz, dt, !!e.saut || !debout, e.heurte);
    const hAv = (heurt.x * sv + heurt.z * cv) * kG, hCote = (heurt.x * cv - heurt.z * sv) * kG, hM = Math.hypot(hAv, hCote);
    // (22/12) épaule contre épaule (rendu/duels.js) : ses jambes poussent vers l'autre, ses pieds se posent à l'opposé, son corps
    // s'appuie sur lui ; bousculé, il part d'un bloc
    const Ct = dessin?.contact ? dessin.contact.corps(e, capV, dt, debout ? 1 - W : 0) : null;
    const En = dessin?.encaisse ? dessin.encaisse.corps(e, capV, dt, debout ? (1 - W) * (e.geste ? 0.4 : 1) : 0) : null; // (31/12) la balle vient de le taper (en plein geste, à peine)
    if (Ct && Ct.k > 0.001) { const d = (Ct.pousse - at) * Ct.k; at += d; ax += d * cv; az -= d * sv; }
    // le corps entier bascule autour de ses appuis : vers l'avant pour pousser, en arrière pour freiner, dans le virage
    const kD = debout ? 1 : 0;
    // (22/12 : d'un tiers à la moitié de l'angle d'équilibre, atan(a / g) ; le reste est pris par les pieds et le bassin, elan.js)
    // (bousculé, son pied le rattrape et le ramène, mais son buste, lui, ne se rejette pas aussitôt sur celui qui vient de le pousser)
    let aC = al, tC = at; const Bo = e.bousc;
    if (Bo && Bo.age < 0.7) { const bt = Bo.x * cv - Bo.z * sv, bv = Bo.x * sv + Bo.z * cv, r = -(at * bt + al * bv); if (r > 0) { const f = 0.8 * r * (1 - lisse((Bo.age - 0.35) / 0.35)); tC += bt * f; aC += bv * f; } }
    const wS = lo.start * (1 - W), vA = e.veut == null ? 9 : Math.max(s, e.veut, etat.vP ?? 0), E = elanCorps(aC, tC, wS, bande(s, 2.8, 4.6), elanE, forceAllure(vA), gardien);
    const bascule = ressort(etat, 'bA', E.bascule * kG * kD, dt, 13);
    const roule = ressort(etat, 'bR', E.roule * kG * kD, dt, gardien ? 13 : 16);
    // le buste, au-dessus : il s'engage au départ, se replie vers l'avant quand les jambes freinent
    const dosV = ressort(etat, 'bD', E.dos * kG * kD, dt, 11);
    const redresse0 = ressort(etat, 'rd', E.redresse * kD, dt, 12);
    let poitrine = 0;
    if (G && G.surface === 'poitrine' && G.impact != null && G.nom !== 'chest') { const x = (G.t - G.impact) / 0.3; poitrine = -18 * DEG * Math.exp(-x * x * 2); }
    let choc = 0; const A = e.appui;
    if (A && A.age < 0.35) choc = -(A.x * cv - A.z * sv) * 13 * DEG * clamp(A.f, 0, 1) * (1 - A.age / 0.35);
    choc = ressort(etat, 'bC', choc, dt, 12);
    // (24/12) l'appel d'un petit pont : tout le haut du corps part d'un côté, l'épaule basse, comme s'il y allait, et revient d'un coup de l'autre
    const Ap = e.appel, fe = Ap || etat.fe ? ressort(etat, 'fe', Ap && debout ? Ap.c * (Ap.age < 0.14 ? 1 : Ap.age < 0.34 ? -0.45 : 0) : 0, dt, 24) * (1 - W) : 0;
    if (Ct) choc = choc * (1 - Ct.k) - Ct.penche;
    if (elanP.neuf) etat.lacetSol = 0; // (l'inertie tient déjà l'écart de cap)
    corps.rotation.y = debout ? angle(capV - e.cap) : (etat.lacetSol = (etat.lacetSol ?? 0) * Math.exp(-dt / 0.06));
    if (debout) etat.lacetSol = corps.rotation.y;
    corps.rotation.x = bascule * amp;
    corps.rotation.z = (roule + choc - 7 * DEG * fe) * amp;
    // (29/12) il se penche autour de ses hanches : elles restent où la partie les met, ses pieds partent de l'autre côté (elan.js, EQUILIBRE)
    const kP = EQUILIBRE.tient * EQUILIBRE.pivot;
    // (22/12) au contact d'un autre joueur, le buste ne se penche que de la place qu'il y a entre eux : les épaules se
    // touchent, les corps ne se traversent plus (chacun poussait vers l'autre de 17°, les bassins l'un dans l'autre)
    {
      const V = debout ? e.voisin : null, HE = 1.35 - kP, penDos = 0.45 * Math.sin(dosV * amp);
      const g = -HE * Math.sin(corps.rotation.z), f = HE * Math.sin(corps.rotation.x) + penDos;
      let trop = 0, ng = 0, nf = 0;
      if (V) { ng = V.nx * cv - V.nz * sv; nf = V.nx * sv + V.nz * cv; trop = Math.max(0, g * ng + f * nf - Math.max(0, V.libre * (Ct ? Ct.part : 0.5))); }
      const rg = ressort(etat, 'vg', trop * ng, dt, 14), rf = ressort(etat, 'vf', trop * nf, dt, 14);
      if (Math.abs(rg) > 1e-3) corps.rotation.z = -Math.asin(clamp((g - rg) / HE, -0.5, 0.5));
      if (Math.abs(rf) > 1e-3) corps.rotation.x = Math.asin(clamp((f - rf - penDos) / HE, -0.5, 0.5));
    }
    // (les appuis forts se prennent genoux pliés : le corps se tasse jusqu'à 6 cm)
    // (et il se ramasse quand un dribble se prépare)
    const tasse = ressort(etat, 'ts', Math.max(E.assis, e.prepa ? 0.04 : 0, 0.07 * Math.abs(fe), e.arme != null ? 0.045 : 0, CHOC.genoux * hM, Ct ? Ct.bas : 0, En ? En.bas : 0) * kG * kD, dt, 13);
    corps.position.y = 0.07 * redresse0 - tasse + kP * (1 - Math.cos(corps.rotation.x) * Math.cos(corps.rotation.z));
    if (jambes && debout) { let h = 0; for (const n in HAUSSE) h += (w[n] ?? 0) * HAUSSE[n]; corps.position.y += h * (1 - W) * (1 - clamp(tasse / 0.05, 0, 1)); }
    if (gardien && diag.etat === 'gardien') {
      // (23/12) le relevé du gardien : la capture se déplace, la simulation aussi ; le bassin reste à l'aplomb de la sienne
      if (e.releveG && os.hips) { racine.updateMatrixWorld(true); racine.worldToLocal(tmpv.setFromMatrixPosition(os.hips.matrixWorld)); corps.position.x -= tmpv.x; decalG = tmpv.z; corps.position.z -= tmpv.z; } else decalG = 0;
      ancrerGardien(e, dt);
    } else { decalG = 0; solG.y = 0; }
    // (22/12) arrêté, il charge sa frappe : un pied derrière (jambes.js), le poids sur l'autre, l'épaule du même côté en arrière, le
    // bras d'en face devant ; tout le corps est prêt à partir
    if (e.arme != null) etat.armeP = e.arme;
    const kA = ressort(etat, 'ar', e.arme != null && debout ? 1 : 0, dt, 11) * (1 - W), cA = etat.armeP === 0 ? 1 : -1;
    corps.position.z = 0.05 * kA - decalG;
    {
      const { x, y, z } = corps.rotation, a = kP * Math.sin(z), b = kP * Math.cos(z);
      corps.position.x += a * Math.cos(y); corps.position.z -= b * Math.sin(x) + a * Math.sin(y) * Math.cos(x);
    }
    if (En && (En.px || En.pz)) { const y = corps.rotation.y; corps.position.x += En.px * Math.cos(y) + En.pz * Math.sin(y); corps.position.z += En.pz * Math.cos(y) - En.px * Math.sin(y); } // (son bassin part avec la balle, ses pieds restent)
    if (kA > 0.002) { (ctx.arme ??= { pied: 0, k: 0 }).pied = etat.armeP; ctx.arme.k = kA; } else ctx.arme = null;
    // (22/12) la passe du tac au tac : tout le corps la donne. Du talon, il se penche sur la balle, l'épaule du même côté part devant ;
    // de l'extérieur ou de l'intérieur, il se couche à l'opposé de la balle et s'ouvre vers elle ; les bras s'écartent
    const Kv = e.contact?.vif ? e.contact : null;
    if (Kv) { etat.vfC = Kv.pied === 0 ? 1 : -1; etat.vfT = Kv.surface === 'talon' ? 1 : 0; const l = Kv.d.x * cv - Kv.d.z * sv; etat.vfL = l > 0 ? 1 : -1; }
    const kV = ressort(etat, 'tac', Kv && debout && Kv.tau < 0.13 ? 1 : 0, dt, 17) * kG, cV = etat.vfC ?? 1, tV = etat.vfT ?? 0, lV = etat.vfL ?? 1;
    if (kV > 0.002) corps.rotation.z += lV * (1 - tV) * 5 * DEG * kV * amp;
    // le repère du corps affiché, dans le monde
    avant.set(Math.sin(capV), 0, Math.cos(capV)); if (versMonde3) versMonde3(avant, avant);
    lateral.crossVectors(haut, avant).normalize();
    racine.updateMatrixWorld(true);
    // (24/12) arrêté, il attend : sur une jambe, à sa façon (rendu/attente.js), à la place des deux captures
    ctx.attente = null;
    if (attente) {
      const A = infosAt; A.k = debout ? (w.pret + w.repos) * (1 - W) : 0; A.calme = etat.wr ?? 0; A.arme = kA > 0.05 ? etat.armeP : -1; A.tete = infosG.tete;
      if ((ctx.attente = attente.maj(e, dt, A))) racine.updateMatrixWorld(true);
    }
    // (23/12) sa démarche, sur la capture de course, avant tout ce que le jeu demande à son corps
    if (allure) {
      const D = infosA; D.k = debout ? 1 - W : 0; D.s = s; D.phase = e.phase; D.balle = bande(etat.wb ?? 0, 0, 1); D.las = e.las ?? 0; D.pousse = lo.start; D.t = total; D.dt = dt; D.saut = !!e.saut;
      corps.position.y += allure.maj(D);
    }
    // (22/12) la capture du départ, relevée une fois lancé : le bassin d'abord (les genoux montent, le pied se pose devant), puis le dos
    if (redresse0 > 0.002 && os.hips) {
      tournerMonde(os.hips, lateral, -redresse0 * 0.6); os.hips.updateMatrixWorld(true);
      for (const o of [os.spine, os.spine1]) if (o) tournerMonde(o, lateral, -redresse0 * 0.2);
    }
    // (23/12) ce qu'il regarde (yeux.js) : la nuque et la tête s'y posent plus bas, le buste s'ouvre un peu pour les aider
    const Vu = yeux ? yeux.viser(e, capV, s, dt, 1.6 * (perso.taille ?? 1)) : null, kY = !Vu || !debout ? 0 : YEUX_LIBRES.has(diag.etat) ? 1 : 1 - W, ouvre = Vu ? Vu.epaules * kY * amp : 0;
    // les épaules devancent le bassin dans un demi-tour ; (26/12) pas quand il regarde de l'autre côté : elles restent ouvertes vers ce qu'il suit
    let devance = debout ? clamp(angle(e.cap - capV), -50 * DEG, 50 * DEG) * kG : 0;
    if (Vu && devance * Vu.lacet < 0) devance *= 1 - 0.85 * lisse(Math.abs(Vu.lacet) / (60 * DEG)) * kY;
    const dos = dosV * amp + poitrine * amp + clamp(hAv, -0.45, 0.7) * amp, flanc = clamp(hCote + 0.3 * fe, -0.5, 0.5) * amp, feinte = 0.3 * fe * amp;
    for (const o of [os.spine, os.spine1]) if (o) { tournerMonde(o, lateral, dos * 0.5); if (Math.abs(flanc) > 0.005) tournerMonde(o, avant, -flanc * 0.5); if (Math.abs(devance) > 0.01) tournerMonde(o, haut, devance * 0.3); if (Math.abs(ouvre + feinte) > 0.005) tournerMonde(o, haut, (ouvre + feinte) * 0.5); if (kA > 0.002) { tournerMonde(o, lateral, 4 * DEG * kA); tournerMonde(o, haut, cA * 8 * DEG * kA); } if (kV > 0.002) { tournerMonde(o, lateral, (tV ? 8 : 2) * DEG * kV * amp); tournerMonde(o, haut, (tV ? -cV * 9 : lV * 8) * DEG * kV * amp); } }
    // (25/12) un demi-tour, un arrêt, un départ : son buste ne se couche pas au ras du sol, son bassin descend selon sa vitesse (elan.js)
    const bB = debout && (!G || G.type === 'pivot') ? 1 : 0, bP = debout && (diag.etat === 'pivot' || diag.etat === 'arret') ? 1 : 0, vers = (x, b) => clamp((x ?? b) + clamp(b - (x ?? b), -dt / 0.12, dt / 0.05), 0, 1);
    etat.kB = vers(etat.kB, bB); etat.kP = vers(etat.kP, bP); etat.kD2 = clamp((etat.kD2 ?? 0) + (bB && G && /^volte/.test(G.nom) ? dt / 0.05 : -dt / 0.35), 0, 1); // (kD2 : un demi-tour en pleine course, et ses premiers pas)
    etat.vP = e.saut ? s : Math.max(s, (etat.vP ?? 0) - 4 * dt);
    ctx.leve = etat.kP; ctx.lance = etat.vP;
    ctx.droit = debout ? (1 - W) * (1 - bande(etat.wb ?? 0, 0, 1)) * (1 - kA) * (1 - clamp(tasse / 0.05, 0, 1)) : 0; // (26/12 : en marchant, sans la balle, il se tient droit sur ses jambes ; jambes.js, MARCHEUR)
    if (etat.kB > 0.01) relever(etat.kB, etat.kD2);
    // (31/12 : la balle qui le tape le plie pour de bon : après ce qui le tient droit)
    if (En && (En.dos || En.flanc || En.vrille)) { racine.updateMatrixWorld(true); for (const [o, k] of [[os.spine, 0.35], [os.spine1, 0.35], [os.spine2, 0.3]]) if (o) { tournerMonde(o, lateral, En.dos * k); tournerMonde(o, avant, -En.flanc * k); tournerMonde(o, haut, En.vrille * k); o.updateMatrixWorld(true); } }
    const Cg = posture(e, W);
    if (Cg) {
      const k = Cg.envB * amp;
      racine.updateMatrixWorld(true);
      busteCommande(Cg, k);
      if (Cg.P.regard && os.head) tournerMonde(os.head, lateral, -12 * DEG * k);
      if (Cg.P.bras) { const b = Cg.pied === 1 ? os.leftarm : os.rightarm; if (b) tournerMonde(b, avant, (Cg.pied === 1 ? 1 : -1) * Cg.P.bras * DEG * k); }
    }
    diag.cmd = Cg ? Cg.commande : null;
    // la tête : elle suit la balle des yeux (de côté, et vers le bas de près) et reste droite quand le corps s'incline
    let lacet = 0, bas = 0;
    if (e.regard && e.pos) {
      const dx = e.regard.x - e.pos.x, dz = e.regard.z - e.pos.z, D = Math.hypot(dx, dz);
      lacet = clamp(angle(Math.atan2(dx, dz) - capV), -65 * DEG, 65 * DEG) * clamp(D / 0.5, 0.2, 1);
      bas = clamp(Math.atan2(1.55 - (e.regard.y ?? 0), Math.max(0.5, D)) - 14 * DEG, -20 * DEG, 30 * DEG) * (e.balle ? 0.62 : 1);
    }
    infosG.tete.lacet = Vu ? Vu.lacet : lacet; infosG.tete.tangage = Vu ? Vu.tangage : bas; infosG.libre = debout ? 1 - W : 0; // (ce que lisent la garde, le bouclier et la gestuelle)
    // (le joueur de champ : cet angle ajouté ne sert plus que par-dessus la capture d'un geste, ou au sol ; le reste, ses yeux)
    const kT = !debout ? 0.2 : Vu ? 0.45 * W : 1 - W * 0.55;
    lacet = ressort(etat, 'lc', lacet * amp * kT, dt, 8); bas = ressort(etat, 'lb', bas * amp * kT, dt, 8);
    const redresse = -(corps.rotation.x + dos * 0.8) * 0.55 * kT, penche = -corps.rotation.z * 0.6 * kT;
    // (22/12) le lacet se prend surtout en haut du cou : la base reste dans le col
    for (const [o, kl] of [[os.neck, 0.25], [os.head, 0.75]]) if (o) { tournerMonde(o, lateral, (bas + redresse) * 0.5); tournerMonde(o, avant, penche * 0.5); tournerMonde(o, haut, lacet * kl); }
    if (kY > 0.002) yeux.poser(0.92 * kY, avant, (gardien ? 0.25 * corps.rotation.z : 0) + (allure ? allure.D.nuque * DEG : 0), allure ? (0.6 * allure.D.tete + 4 * (e.las ?? 0)) * DEG : 0, gardien ? 0 : PENTES.tete * corps.rotation.z);
    if (En && (En.nuque || En.nuqueC)) for (const o of [os.neck, os.head]) if (o) { tournerMonde(o, lateral, 0.5 * En.nuque * amp); tournerMonde(o, avant, -0.5 * En.nuqueC * amp); }
    // les bras s'écartent pour l'équilibre : celui de l'extérieur dans un virage, les deux au freinage
    const bg = ressort(etat, 'bg', E.gauche * kG * kD, dt, 11), bd = ressort(etat, 'bd', E.droite * kG * kD, dt, 11);
    const bH = Math.min(0.75, CHOC.bras * hM + 0.4 * Math.abs(fe));
    if (os.leftarm && bg + bH > 0.01) tournerMonde(os.leftarm, avant, (bg + bH) * amp);
    if (os.rightarm && bd + bH > 0.01) tournerMonde(os.rightarm, avant, -(bd + bH) * amp);
    if (kA > 0.002) {
      const face = cA > 0 ? os.rightarm : os.leftarm, meme = cA > 0 ? os.leftarm : os.rightarm;
      if (face) { tournerMonde(face, avant, -cA * 24 * DEG * kA); tournerMonde(face, lateral, -16 * DEG * kA); }
      if (meme) { tournerMonde(meme, avant, cA * 14 * DEG * kA); tournerMonde(meme, lateral, 20 * DEG * kA); }
      if (!Vu) for (const o of [os.neck, os.head]) if (o) tournerMonde(o, haut, -cA * 6 * DEG * kA);
    }
    if (kV > 0.002) {
      const face = cV > 0 ? os.rightarm : os.leftarm, meme = cV > 0 ? os.leftarm : os.rightarm;
      if (face) { tournerMonde(face, avant, -cV * (tV ? 26 : 30) * DEG * kV * amp); tournerMonde(face, lateral, (tV ? 16 : -6) * DEG * kV * amp); }
      if (meme) { tournerMonde(meme, avant, cV * (tV ? 12 : 20) * DEG * kV * amp); tournerMonde(meme, lateral, (tV ? -18 : 10) * DEG * kV * amp); }
    }
    racine.updateMatrixWorld(true);
    allure?.poings(); // (24/12) le dos et la tête ont fini : ses poings restent sous le menton
    if (Cg) { if (Cg.envJ > 0.001) jambeCommande(Cg, e); suiviCommande(Cg); }
    // (22/12) en garde, face au porteur : toute la pose est à lui (rendu/duels.js)
    ctx.garde = null; ctx.enjambe = e.enjambe ?? null;
    if (dessin?.garde) {
      const I = infosG, [A, B] = jambes.pieds;
      I.capV = capV; I.al = al; I.at = at; I.net = etat.net;
      I.devantD = (B.out.x - A.out.x) * avant.x + (B.out.z - A.out.z) * avant.z > 0;
      ctx.garde = dessin.garde.maj(e, dt, I);
      const Bq = dessin.bouclier?.maj(e, dt, I); if (Bq && !(ctx.garde?.k > Bq.k)) ctx.garde = Bq; // (de profil, il protège sa balle)
      if (ctx.garde) racine.updateMatrixWorld(true);
      if (dessin.contact?.maj(e, dt, I)) racine.updateMatrixWorld(true);
      if (dessin.encaisse?.maj()) racine.updateMatrixWorld(true);
      parler(e, dt, I);
      // (23/12) la balle lui échappe de peu, ou lui arrive dessus (rendu/reflexes.js)
      const Rx = dessin.reflexe?.maj(e, dt, I);
      if (Rx) { racine.updateMatrixWorld(true); if (Rx.k > 0.01) { versMonde3(Rx.p, (Rx.v ??= new THREE.Vector3())); ctx.tend = Rx; } }
    }
    if (elanP.neuf && !etat.net) ctx.libreT = 0; // (les jambes aussi : leur pose d'avant est dans l'inertie)
    resorber(dt);
    garderPose(!!e.saut, dt);
    amorti?.maj(dt, !!e.saut, 1 + (AMORTI.geste - 1) * W);
    if (gardien && diag.etat === 'gardien' && !e.releveG && e.geste?.type === 'relance') semellesAuSol(e.geste.nom !== 'k_kick' || elanP.age <= INERTIE);
    else if (gardien && elanP.age <= INERTIE) semellesAuSol(false);
    (etat.affQ ??= new THREE.Quaternion()).copy(racine.quaternion).multiply(corps.quaternion); (etat.affP ??= new THREE.Vector3()).copy(corps.position).applyQuaternion(racine.quaternion);

    // les jambes
    const lib = debout ? 1 : 0;
    ctx.libre = e.saut ? lib : clamp((ctx.libreT ?? lib) + clamp(lib - (ctx.libreT ?? lib), -dt / 0.1, dt / 0.16), 0, 1); ctx.libreT = ctx.libre;
    ctx.geste = active && W > 0.5 ? appuisGeste : null; appuisGeste.jeu = (diag.etat === 'pivot' ? 6 : diag.etat === 'arret' ? 20 : 180) * DEG;
    ctx.figure = null; ctx.pousse = clamp((etat.dep ?? 0) * (1 - W), 0, 1); ctx.appuiMin = appuiDepart(s);
    // (22/12) l'arrêt : le pied qui va se planter vise l'endroit où le corps finira sa course
    const Ar = diag.etat === 'arret' && ctx.geste ? graphe.arret : null;
    if (Ar?.nom) { ctx.suite = suiteV.set(Ar.dx * Ar.suite, 0, Ar.dz * Ar.suite); if (versMonde3) versMonde3(ctx.suite, ctx.suite); } else ctx.suite = null;
    { const w = EQUILIBRE.ressort; equil.x = ressort(etat, 'qx', ax, dt, w); equil.z = ressort(etat, 'qz', az, dt, w); equil.k = debout ? 1 - W : 0; }
    poserJambes(e, dt, W, ax, az);
    if (gardien) tenirBallon(e, dt); // (sa relance et sa course sont des captures : ses gants restent sur la balle qu'il tient)
  }
  /**
   * (31/12) Ce que ces deux-là ajoutent passe après l'amortisseur, donc sans garde-fou : le bras gauche de ton joueur, tendu à fond pour laisser passer une
   * balle, se repliait de 47 à 58° en une image. Comme le reste du haut du corps (garderPose), aucun os d'un bras ne tourne plus vite que BRAS_MAX.
   */
  const BRAS_MAX = 900 * DEG, suiviB = bras.map(() => ({ q: [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()], ok: false, tard: false }));
  function freinerBras(e, dt) {
    const lim = BRAS_MAX * dt, c0 = Math.cos(Math.min(1.5, lim / 2)), actif = (etat.tireW ?? 0) > 0.01;
    for (let i = 0; i < 2; i++) {
      const S = suiviB[i], A = bras[i], suit = S.ok && !e.saut && dt > 0 && (S.tard || actif || (i ? etat.eb1 : etat.eb0) > 1e-3); S.tard = false;
      for (let k = 0; k < 3; k++) {
        const o = k ? (k > 1 ? A.bout : A.milieu) : A.haut, q = S.q[k]; if (!o) continue;
        if (suit) { const d = Math.abs(q.dot(o.quaternion)); if (d < c0) { o.quaternion.copy(q.slerp(o.quaternion, lim / (2 * Math.acos(Math.min(1, d))))); S.tard = true; } }
        q.copy(o.quaternion);
      }
      S.ok = true; if (S.tard) A.haut.updateMatrixWorld(true);
    }
  }
  const boulePrec = new THREE.Vector3(), bouleV = new THREE.Vector3(), mainP = new THREE.Vector3(), brasU = [new THREE.Vector3(), new THREE.Vector3()];
  /**
   * (22/12) Une balle qui retombe devant lui (la poitrine, la cuisse, une balle levée) : les mains et les avant-bras lui laissent la
   * place, un peu avant qu'elle ne passe à leur hauteur. Ils la traversaient en revenant à la course.
   */
  function ecarterBras(e, dt) {
    const R = ctx.rayon, B = ctx.balle, pres = R > 0 && !e.saut && !gardien && B.y > 0.55 && B.y < 1.9 && Math.hypot(B.x - racine.position.x, B.z - racine.position.z) < 1;
    if (pres && dt > 0) { if (etat.boulePres) { bouleV.copy(B).sub(boulePrec).multiplyScalar(1 / dt); if (bouleV.lengthSq() > 400) bouleV.set(0, 0, 0); } else bouleV.set(0, 0, 0); }
    if (pres) boulePrec.copy(B);
    etat.boulePres = pres;
    if (!pres && !((etat.eb0 ?? 0) > 1e-3) && !((etat.eb1 ?? 0) > 1e-3)) return;
    if (pres) racine.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const A = bras[i], sg = i ? -1 : 1; let trop = 0;
      if (!A.haut || !A.milieu || !A.bout) continue;
      if (pres) {
        A.bout.getWorldPosition(mainP); A.milieu.getWorldPosition(cible);
        for (let k = 0; k < 6; k++) {
          // la main (un peu plus loin que le poignet), puis le milieu de l'avant-bras ; maintenant, puis dans 0,05 et 0,1 s
          const u = k % 2 ? 0.5 : 1.35, h = 0.05 * (k >> 1), x = cible.x + (mainP.x - cible.x) * u, y = cible.y + (mainP.y - cible.y) * u, z = cible.z + (mainP.z - cible.z) * u;
          const dx = x - B.x - bouleV.x * h, dy = y - B.y - bouleV.y * h, dz = z - B.z - bouleV.z * h, r = R + (k % 2 ? 0.075 : 0.1), h2 = r * r - dy * dy;
          if (h2 <= 0) continue;
          // (de combien l'écarter sur le côté pour qu'elle passe)
          const l = (dx * lateral.x + dz * lateral.z) * sg, f = dx * avant.x + dz * avant.z, w2 = h2 - f * f;
          if (w2 > 0) trop = Math.max(trop, (Math.sqrt(w2) - l) / u);
        }
      }
      const d = ressort(etat, `eb${i}`, Math.min(trop, 0.3), dt, 60);
      if (d < 1e-3) continue;
      A.bout.getWorldPosition(mainP); brasU[i].copy(lateral).multiplyScalar(sg * d);
      ik2(A.haut, A.milieu, A.bout, mainP.add(brasU[i]));
    }
  }
  const axeB = new THREE.Vector3();
  /** Le buste trop couché se relève (elan.js, penche) : le bas du dos en prend la moitié, le milieu le reste. */
  function relever(k, demi) {
    if (!os.hips || !os.neck || !os.spine || !os.spine1) return;
    racine.updateMatrixWorld(true);
    const h = os.hips.matrixWorld.elements, n = os.neck.matrixWorld.elements, x = n[12] - h[12], z = n[14] - h[14], l = Math.hypot(x, z), a = Math.atan2(l, n[13] - h[13]), t = (a - penche(a, demi)) * k;
    if (t < 0.003 || l < 1e-4) return;
    axeB.set(z / l, 0, -x / l);
    for (const o of [os.spine, os.spine1]) { tournerMonde(o, axeB, -0.55 * t); o.updateMatrixWorld(true); }
  }
  /** Les jambes, puis ce qui les suit : le maillot qu'on tire, la tête à part. ax, az : l'accélération (jeu). */
  function poserJambes(e, dt, W, ax, az) {
    ctx.W = W; ctx.phase = e.phase; ctx.vitesse = Math.hypot(e.vx, e.vz); ctx.saut = !!e.saut;
    ctx.a.set(ax, 0, az); if (versMonde3) versMonde3(ctx.a, ctx.a);
    ctx.eq.set(equil.x, 0, equil.z); if (versMonde3) versMonde3(ctx.eq, ctx.eq); ctx.eqK = equil.k;
    if (ctx.vitesse > 0.2) { ctx.dir.set(e.vx / ctx.vitesse, 0, e.vz / ctx.vitesse); if (versMonde3) versMonde3(ctx.dir, ctx.dir); }
    ctx.rayon = e.rayon ?? 0; if (e.boule && versMonde3) versMonde3(e.boule, ctx.balle);
    const Tc = e.tape; // (31/12) la balle vient de lui taper la jambe : le pied en l'air part avec elle (jambes.js, cogner)
    if (Tc && Tc.y < 0.75 && versMonde3) { const K = (ctx.coup = coupMonde); K.t0 = Tc.t0; K.age = Tc.age; K.f = 0.3 + 0.7 * Tc.f; versMonde3(K.d.set(Tc.x, 0, Tc.z), K.d); } else ctx.coup = null;
    const Kt = e.contact;
    if (Kt && versMonde3) {
      const K = contactMonde;
      K.pied = Kt.pied; K.tau = Kt.tau; K.avant = Kt.avant; K.apres = Kt.apres; K.surface = Kt.surface; K.vif = !!Kt.vif;
      versMonde3(Kt.b, K.b); versMonde3(Kt.d, K.d); versMonde3(Kt.v, K.v);
      ctx.contact = K;
    } else ctx.contact = null;
    ctx.cap = Math.atan2(avant.x, avant.z); ctx.arriere = !!etat.arriere; // (le corps affiché, dans le monde ; ses hanches courent à reculons)
    racine.updateMatrixWorld(true);
    jambes.maj(ctx, dt);
    diag.tenus[0] = jambes.diag.tenus[0]; diag.tenus[1] = jambes.diag.tenus[1]; diag.pose[0] = jambes.diag.bassin;
    diag.lent = !jambes.etat.bouge && W < 0.05; diag.dom = dom?.nom ?? null;
    diag.appuiLoco[0] = diag.tenus[0]; diag.appuiLoco[1] = diag.tenus[1];
    ecarterBras(e, dt);
    tirerMaillot(e, dt);
    freinerBras(e, dt);
    // (31/12) il tombe, il se relève : rien sous l'herbe (le gardien : renversé seulement ; ses plongeons ont leur propre sol, gardien-corps.js)
    if (surHerbe && (e.mode === 'sol' || e.mode === 'releve') && (!gardien || /^(trip|fall|getup)/.test(e.geste?.nom ?? ''))) { if (e.mode === 'releve') surHerbe.poser(total, false); surHerbe.maj(total, dt); }
    else if (surHerbe && e.glisse?.D?.fete === 'seReleve') surHerbe.maj(total, dt); // (la main tendue : il part d'assis, une main posée derrière lui)
    else if (surHerbe) surHerbe.poser(total, true); // (il vient de se relever : la fin de ce qui le séparait de l'herbe)
    if (perso.majTete) perso.majTete();
  }
  const infosG = { capV: 0, al: 0, at: 0, libre: 0, net: false, devantD: false, tete: { lacet: 0, tangage: 0 } };
  const tetD = { lacet: 0, tangage: 0 }, infosD = { pg: { x: 0, z: 0 }, pd: { x: 0, z: 0 }, tete: tetD, amp: 1 };
  /**
   * (22/12) Un dribble dessiné à la main : le bassin, le dos, les bras et la tête par leurs angles, les pieds par leur fiche
   * (rendu/figures.js). Il ne reste des clips que les doigts.
   */
  function majDessin(e, dt, FG) {
    const { F, c, h0, out } = FG.D;
    const sc = Math.sin(e.cap), cc = Math.cos(e.cap), sv = Math.sin(capV), cv = Math.cos(capV);
    const ax = (e.aLong ?? 0) * sc + (e.aLat ?? 0) * cc, az = (e.aLong ?? 0) * cc - (e.aLat ?? 0) * sc;
    const al = ax * sv + az * cv, at = ax * cv - az * sv;
    // le corps entier penche un peu vers où il pousse (la fiche écrit déjà l'essentiel)
    const bascule = ressort(etat, 'bA', 7 * DEG * tanh(al / 10), dt, 10), roule = ressort(etat, 'bR', -9 * DEG * tanh(at / 12), dt, 10);
    corps.rotation.y = capV - e.cap; corps.rotation.x = bascule * amp; corps.rotation.z = roule * amp;
    etat.lacetSol = angle(corps.rotation.y);
    corps.position.set(F.ecart ? c * courbe(F.ecart, FG.t) : 0, 0, 0);
    avant.set(sv, 0, cv); if (versMonde3) versMonde3(avant, avant);
    lateral.crossVectors(haut, avant).normalize();
    racine.updateMatrixWorld(true);
    // ses pieds, vus de lui
    for (let i = 0; i < 2; i++) {
      const P = jambes.pieds[i], q = i ? infosD.pd : infosD.pg, m = racine.matrixWorld.elements, dx = P.out.x - m[12], dz = P.out.z - m[14];
      q.x = dx * lateral.x + dz * lateral.z; q.z = dx * avant.x + dz * avant.z;
    }
    // le regard : le ballon, puis la sortie dès qu'il l'a bien au pied
    const T = F.touches[F.touches.length - 1], quitte = F.regard ?? T.t + 0.04; // (23/12 : aucune touche, le défenseur qu'on dribble : il ne la quitte pas des yeux)
    let dx, dz, y = 0;
    // (un coup de pied : la balle, avant et après, elle part là où il l'envoie ; en profondeur, d'abord celui qui court)
    const tir = FG.D.tir, versLa = tir ? styleTir(F.tir).regard && FG.t < T.t - 0.12 : FG.t >= quitte;
    if (!versLa && e.regard) { dx = e.regard.x - e.pos.x; dz = e.regard.z - e.pos.z; y = e.regard.y ?? 0; }
    else { const h = FG.D.ctl ? FG.D.vers : h0 + c * (tir ? F.cap : out); dx = Math.sin(h) * 5; dz = Math.cos(h) * 5; y = 0.9; }
    const Dd = Math.hypot(dx, dz);
    if (yeux) {
      const R = vuD.regard; R.x = e.pos.x + dx; R.y = y; R.z = e.pos.z + dz; vuD.pos = e.pos; vuD.saut = e.saut;
      const Vu = yeux.viser(vuD, capV, 0, dt, 1.6 * (perso.taille ?? 1)); tetD.lacet = Vu.lacet; tetD.tangage = Vu.tangage; // (les mêmes yeux qu'en courant : ils ne sautent pas d'un geste à l'autre)
    } else { tetD.lacet = Dd > 0.12 ? angle(Math.atan2(dx, dz) - capV) * clamp(Dd / 0.5, 0.25, 1) : 0; tetD.tangage = baisser(y, Dd); }
    tetD.tangage = clamp(tetD.tangage, (F.air ? -30 : F.leve ?? -8) * DEG, (F.baisse ?? 34) * DEG); // (en l'air, il lève les yeux vers elle ; 23/12 : F.leve, F.baisse, le défenseur qui la voit lui passer au-dessus, ou entre les jambes)
    infosD.amp = amp;
    corpsDe(FG.D).maj(FG, infosD, dt);
    racine.updateMatrixWorld(true);
    resorber(dt);
    garderPose(!!e.saut, dt);
    amorti?.maj(dt, !!e.saut, AMORTI.geste);
    (etat.affQ ??= new THREE.Quaternion()).copy(racine.quaternion).multiply(corps.quaternion); (etat.affP ??= new THREE.Vector3()).copy(corps.position).applyQuaternion(racine.quaternion);
    ctx.libre = ctx.libreT = 1; ctx.geste = null; ctx.figure = dessin.pieds; ctx.fig = FG; ctx.suite = null; ctx.pousse = 0;
    poserJambes(e, dt, 0, ax, az);
  }

  /** (23/12) Ce qu'il dit de ses bras et de sa tête, par-dessus ses pas (rendu/gestuelle.js), doigts compris. */
  function parler(e, dt, I) {
    if (!gestuelle) return;
    I.pieds = jambes ? [jambes.pieds[0].out, jambes.pieds[1].out] : null;
    I.vers = e.humeur?.vers ? versMonde3(e.humeur.vers, montreG) : null; // (ce qu'il montre du bras)
    const S = gestuelle.maj(e, dt, I), k = gestuelle.prendre(e.prend, dt);
    const repos = allure ? allure.main(Math.hypot(e.vx, e.vz), 1 - (S ? S.k : 0)) : 0; // (ses mains, quand elles ne disent rien : demarche.js)
    for (let i = 0; i < 2; i++) { // (une forme à deux mains, un cœur, se défait dès que l'une des deux part vers un copain)
      const p = gestuelle.prise(i); doigts.vers(i, ((S ? S.doigts[i] : 0) + repos) * (1 - p) - 0.25 * p, (S ? S.index[i] : 0) * (1 - p), dt, S?.forme, S?.formeDe != null && S.formeDe !== i ? 0 : (S?.formeK ?? 0) * (1 - Math.max(p, gestuelle.prise(1 - i))));
    }
    if (S || k > 0) racine.updateMatrixWorld(true);
  }

  const piedsR = [0, 1].map(() => ({ x: 0, y: 0, z: 0, y0: 0, lacet: 0, tangage: 0, sol: false }));
  /** Où sont ses pieds, tels qu'affichés à l'image d'avant (repère du jeu ; le corps en pos) : une reprise dessinée part de là. */
  function piedsAffiches(pos) {
    racine.updateMatrixWorld(true); const m = racine.matrixWorld.elements, sn = Math.sin(pos.cap), cs = Math.cos(pos.cap);
    for (let i = 0; i < 2; i++) {
      const P = jambes.pieds[i], q = piedsR[i], dx = P.out.x - m[12], dz = P.out.z - m[14], l = dx * lateral.x + dz * lateral.z, f = dx * avant.x + dz * avant.z;
      q.x = pos.x + l * cs + f * sn; q.z = pos.z - l * sn + f * cs; q.y = P.out.y - m[13]; q.y0 = P.h;
      tmpv.copy(P.f).applyQuaternion(P.qOut); q.lacet = pos.cap + Math.atan2(tmpv.dot(lateral), tmpv.dot(avant)); q.tangage = -Math.asin(clamp(tmpv.y, -1, 1));
      q.sol = P.sol || q.y < P.h + 0.03;
    }
  }

  /** (23/12) Le gardien : sa garde ou sa parade, tout le corps (rendu/gardien-corps.js) ; ses gants sur la balle qu'il tient. */
  function majGardien(e, dt, K) {
    corps.rotation.set(0, 0, 0); etat.lacetSol = 0;
    avant.set(Math.sin(e.cap), 0, Math.cos(e.cap)); if (versMonde3) versMonde3(avant, avant);
    lateral.crossVectors(haut, avant).normalize();
    if (e.saut) { dessin.gardien.replacer(K.pos); elanP.age = Infinity; }
    dessin.gardien.maj(K, dt);
    if (yeux) yeux.viser(e, e.cap, 0, dt); // (ils suivent aussi : sa course les reprendra là)
    racine.updateMatrixWorld(true);
    resorber(dt);
    semellesAuSol(false);
    garderPose(!!e.saut, dt);
    (etat.affQ ??= new THREE.Quaternion()).copy(racine.quaternion).multiply(corps.quaternion); (etat.affP ??= new THREE.Vector3()).copy(corps.position).applyQuaternion(racine.quaternion);
    ctx.libre = ctx.libreT = 0; ctx.geste = null; ctx.figure = null; ctx.suite = null; ctx.pousse = 0; ctx.garde = null;
    poserJambes(e, dt, 1, 0, 0);
    tenirBallon(e, dt);
  }
  /** (22/12) Le tacle glissé et son relevé, dessinés à la main (rendu/glissade.js) : tout le corps vient de la fiche, jambes comprises. */
  function majGlisse(e, dt, GL) {
    corps.rotation.set(0, 0, 0); etat.lacetSol = 0;
    avant.set(Math.sin(e.cap), 0, Math.cos(e.cap)); if (versMonde3) versMonde3(avant, avant);
    lateral.crossVectors(haut, avant).normalize();
    // le regard : la balle
    const dx = (e.regard?.x ?? 0) - e.pos.x, dz = (e.regard?.z ?? 0) - e.pos.z, Dd = Math.hypot(dx, dz);
    if (yeux) yeux.viser(e, e.cap, 0, dt); // (ils suivent aussi : la course les reprendra là)
    GL.tete.lacet = Dd > 0.2 ? clamp(angle(Math.atan2(dx, dz) - e.cap), -70 * DEG, 70 * DEG) : 0;
    GL.tete.tangage = clamp(Math.atan2(0.75 - (e.regard?.y ?? 0), Math.max(0.6, Dd)), -5 * DEG, 40 * DEG);
    if (GL.D.fete || (GL.D.rep && !GL.D.releve)) {
      // (la volée, le ciseau, le retourné, la tête, rendu/reprises.js, et la fête, rendu/fetes.js : ses pieds partent d'où ils sont)
      const corpsD = GL.D.fete ? dessin.fete : dessin.reprise;
      if (etat.reprise !== GL.D) { etat.reprise = GL.D; piedsAffiches(e.pos); corpsD.commencer(GL, piedsR); }
      corpsD.maj(GL);
      if (GL.D.fete && gestuelle) { gestuelle.prendre(e.prend, dt); for (let i = 0; i < 2; i++) { const p = gestuelle.prise(i); doigts.vers(i, corpsD.mains[i] * (1 - p) - 0.25 * p, 0, dt, corpsD.forme(), corpsD.formes[i] * (1 - p)); } }
    } else dessin.glisse.maj(GL);
    racine.updateMatrixWorld(true);
    resorber(dt);
    garderPose(!!e.saut, dt);
    amorti?.maj(dt, !!e.saut, AMORTI.geste, false); // (tout le corps est écrit, jambes comprises : la pose reste, son élan se retient)
    (etat.affQ ??= new THREE.Quaternion()).copy(racine.quaternion).multiply(corps.quaternion); (etat.affP ??= new THREE.Vector3()).copy(corps.position).applyQuaternion(racine.quaternion);
    ctx.libre = ctx.libreT = 0; ctx.geste = null; ctx.figure = null; ctx.suite = null; ctx.pousse = 0;
    poserJambes(e, dt, 1, 0, 0);
  }

  /** le coup reçu : additif, du côté d'où vient la poussée (poussé vers sa droite : touché à gauche) */
  function poserCoups(e, W) {
    for (const n in coups) coups[n].setEffectiveWeight(0);
    const C = e.choc;
    if (!C || gardien || !(coups.hit_l || coups.hit_r)) return;
    const gx = Math.cos(e.cap), gz = -Math.sin(e.cap); // la gauche du joueur (jeu)
    const n = C.x * gx + C.z * gz < 0 ? 'hit_l' : 'hit_r';
    const a = coups[n] ?? coups.hit_l ?? coups.hit_r;
    const env = clamp(C.age / 0.06, 0, 1) * clamp(1 - (C.age - 0.3) / 0.5, 0, 1);
    a.time = Math.min(a.getClip().duration - 1e-4, C.age * 1.25);
    a.setEffectiveWeight(clamp(C.f * 1.4, 0.25, 1) * env * amp * (1 - W * 0.6));
  }

  function tirerMaillot(e, dt) {
    // (bola-app#26, lot 2) le tirage de maillot : la main la plus proche tend vers le dos du porteur (0,45 m au plus
    // de sa place dans le clip), avec un fondu de 0,15 s à l'entrée et à la sortie
    etat.tireW = clamp((etat.tireW ?? 0) + (e.tire ? dt : -dt) / 0.15, 0, 1);
    if (e.tire) { etat.tireDer ??= { x: 0, y: 0, z: 0 }; etat.tireDer.x = e.tire.x; etat.tireDer.y = e.tire.y; etat.tireDer.z = e.tire.z; }
    if (etat.tireW > 0.01 && etat.tireDer && versMonde3 && !gardien) {
      const bw = versMonde3(etat.tireDer, bal);
      let best = null, bd = Infinity;
      for (const B of bras) { if (!B.haut || !B.milieu || !B.bout) continue; B.bout.getWorldPosition(cible); const d = cible.distanceTo(bw); if (d < bd) { bd = d; best = B; } }
      if (best) {
        best.bout.getWorldPosition(cible);
        tmpv.copy(bw).sub(cible);
        const Lt = tmpv.length();
        if (Lt > 0.45) tmpv.multiplyScalar(0.45 / Lt);
        ik2(best.haut, best.milieu, best.bout, cible.add(tmpv.multiplyScalar(etat.tireW)));
      }
    }
  }

  const maj = (e, dt) => { pose.ouvrir(); try { majChamp(e, dt); visage?.maj(e, dt); } finally { pose.fermer(); } }; // (le visage en dernier : ses yeux partent de là où la tête est vraiment)

  // (22/12) les mains du gardien sur la balle qu'il tient : la paume contre la balle, les doigts autour. Les deux au repos,
  // la droite pendant le lancer, la gauche qui la tend au pied (sim/gardien.js : mainsSurBalle). La paume (n) et les doigts
  // (f) de chaque main, dans le repère de son os ; le creux de la paume est à 8,5 cm du poignet.
  const GANTS = [
    { B: bras[0], cote: 1, nom: 'gauche', w: 0, n: new THREE.Vector3(-0.104, 0.085, 0.991), f: new THREE.Vector3(0.127, 0.99, -0.065), d: new THREE.Vector3(), q: new THREE.Quaternion() },
    { B: bras[1], cote: -1, nom: 'droite', w: 0, n: new THREE.Vector3(0.089, 0.083, 0.993), f: new THREE.Vector3(-0.116, 0.991, -0.066), d: new THREE.Vector3(), q: new THREE.Quaternion() },
  ];
  const mB = new THREE.Matrix4(), mM = new THREE.Matrix4(), gN = new THREE.Vector3(), gF = new THREE.Vector3(), gL = new THREE.Vector3(), gP = new THREE.Vector3(), gD = new THREE.Vector3(), gQ = new THREE.Quaternion(), gQ2 = new THREE.Quaternion();
  const PAUME = 0.085 * (os.lefthand?.scale.x ?? 1); // (à la taille de ses mains)
  function tenirBallon(e, dt) {
    const qui = e.mains, bw = e.boule && versMonde3 ? versMonde3(e.boule, bal) : null;
    if (!bw) return;
    mainsSur(e, dt, qui, bw);
    // (23/12) la main qui quitte la balle retourne au clip sans claquer : le même garde-fou que le reste du corps (garderPose, qui passe
    // avant elle) ; l'avant-bras gauche se dépliait de 85° en une image au début d'un lancer
    const lim = 1300 * DEG * dt, c0 = Math.cos(Math.min(1.5, lim / 2));
    for (const G of GANTS) for (let i = 0; i < 3; i++) {
      const o = i ? (i > 1 ? G.B.bout : G.B.milieu) : G.B.haut, q = G.av[i]; if (!o) continue;
      if (G.ok && !e.saut && dt > 0) { const d = Math.abs(q.dot(o.quaternion)); if (d < c0) { o.quaternion.copy(q.slerp(o.quaternion, lim / (2 * Math.acos(Math.min(1, d))))); o.updateMatrixWorld(true); } }
      q.copy(o.quaternion); if (i === 2) G.ok = true;
    }
  }
  for (const G of GANTS) { G.av = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]; G.ok = false; }
  function mainsSur(e, dt, qui, bw) {
    const r = (e.rayon ?? 0.11) + 0.012;
    for (const G of GANTS) {
      // (pendant un arrêt : à mesure que la balle arrive ; lâchée : la main la quitte en 0,1 s, là où le clip la mène)
      const veut = qui === 'deux' || qui === G.nom, but = veut ? 1 : e.approche ?? 0;
      G.w = G.w < but ? Math.min(but, G.w + dt / 0.09) : Math.max(but, G.w - dt / 0.12);
      if (e.saut) G.w = but;
      const { haut: h0, milieu, bout } = G.B;
      if (G.w <= 0 || !h0 || !milieu || !bout) continue;
      const k = lisse(G.w);
      bout.getWorldPosition(gP); bout.getWorldQuaternion(gQ);
      gF.copy(G.f).applyQuaternion(gQ); gN.copy(G.n).applyQuaternion(gQ);
      // d'où la paume vient sur la balle : de là où le clip la met ; à deux mains debout, de chaque côté et un peu devant
      gD.copy(gP).addScaledVector(gF, PAUME).sub(bw);
      if (gD.lengthSq() < 1e-5) gD.copy(gN).negate();
      gD.normalize();
      if (qui !== 'gauche' && qui !== 'droite') {
        const debout = clamp((bw.y - racine.position.y - 0.6) / 0.35, 0, 1) * (e.geste && e.geste.type !== 'relance' ? 0.35 : 1);
        gL.copy(lateral).multiplyScalar(G.cote * 0.9).addScaledVector(avant, 0.34).addScaledVector(haut, -0.26).normalize();
        gD.lerp(gL, debout).normalize();
      }
      if (G.d.lengthSq() < 0.5 || G.w < 0.05) G.d.copy(gD); else G.d.lerp(gD, 1 - Math.exp(-dt / 0.05)).normalize();
      // les doigts : ceux du clip, à plat sur la balle ; au repos, vers l'avant et vers le haut
      if (qui === 'deux' && !e.geste) gF.lerp(gL.copy(avant).multiplyScalar(0.62).addScaledVector(haut, 0.7).addScaledVector(lateral, -G.cote * 0.3), 0.85);
      gF.addScaledVector(G.d, -gF.dot(G.d)).normalize();
      gN.copy(G.d).negate(); gL.crossVectors(gN, gF);
      mM.makeBasis(gN, gF, gL);
      gL.crossVectors(G.n, G.f); mB.makeBasis(G.n, gD.copy(G.f).addScaledVector(G.n, -G.f.dot(G.n)).normalize(), gL.normalize());
      gQ2.setFromRotationMatrix(mM.multiply(mB.transpose()));
      // (du ballon serré au lancer, ou d'un plongeon à la marche : la main tourne sur la balle à 14 rad/s au plus, dans le
      // repère du corps ; elle se retournait d'un coup, de 120°)
      gQ2.premultiply(qa.copy(racine.quaternion).multiply(corps.quaternion).invert());
      if (G.w < 0.05 || e.saut) G.q.copy(gQ2); else G.q.rotateTowards(gQ2, dt * 14);
      gQ2.copy(G.q).premultiply(corps.quaternion).premultiply(racine.quaternion);
      gF.copy(G.f).applyQuaternion(gQ2);
      // le poignet : la paume posée sur la balle, moins la longueur de la main ; 45 cm de correction au plus
      vt.copy(bw).addScaledVector(G.d, r).addScaledVector(gF, -PAUME).sub(gP);
      const L = vt.length(); if (L > 0.45) vt.multiplyScalar(0.45 / L);
      ik2(h0, milieu, bout, cible.copy(gP).addScaledVector(vt, k));
      // (les os des bras portent la carrure : leur échelle n'est pas la même dans les trois axes, d'où les normalisations)
      bout.getWorldQuaternion(gQ).normalize().slerp(gQ2, k);
      bout.parent.getWorldQuaternion(qa);
      bout.quaternion.copy(qa.normalize().invert().multiply(gQ)).normalize();
      bout.updateMatrixWorld(true);
    }
  }

  diag.commande = cmd.diag; diag.sol = solG.diag;
  return { maj, diag, jambes, doigts, poids: w, demarche: allure?.D ?? null, attente, tient: (i) => Math.max(gestuelle?.tient(i) ?? 0, etat.reprise?.fete ? dessin.fete?.tient(i) ?? 0 : 0), tientQui: (i) => (etat.reprise?.fete && (dessin.fete?.tient(i) ?? 0) > 0 ? dessin.fete.avec() : gestuelle?.tientQui(i) ?? null), get geste() { return active?.nom ?? null; }, get etat() { return diag.etat; } };
}
