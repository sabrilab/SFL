// Le corps d'un défenseur en garde (22/12, Bola : « atteindre un niveau FIFA », « t'inspirer vraiment de FIFA Volta dans la
// dynamique et le rig »). Avant, face au porteur, il rejouait une capture de pas chassés debout, les pieds l'un contre l'autre ou
// croisés, les bras devant lui comme un boxeur. Ici, sans clip :
//
//   · bas sur ses jambes, les hanches en arrière, le buste penché, les yeux sur la balle ; les pieds plus larges que les épaules, un
//     devant l'autre, sur l'avant du pied : prêt à partir ;
//   · de profil : le bassin s'ouvre du côté où il va (ouv), l'autre pied devant ; quand le porteur change de côté, ses hanches
//     tournent avec lui ;
//   · des pas glissés : le pied du côté où il va s'écarte, l'autre pousse puis revient sans le rejoindre (sim/garde.js pour le
//     rythme, rendu/jambes.js pour les pas : ctx.garde) ; le bassin descend quand les pieds s'écartent et remonte quand ils se
//     rapprochent ;
//   · le buste penche vers où il pousse ; les bras, ouverts, l'équilibrent, celui du pied avant devant, et balancent avec ses pas
//     comme dans de vraies captures de pas chassés (31/12, GARDE_CORPS.bras) ;
//   · (26/12) celui qui protège sa balle : l'autre collé à lui, sa main descend de la poitrine à la hanche, sans tordre l'épaule.
//
// Le poids de la garde (k) monte en un sixième de seconde ; la pose s'écrit par-dessus celle de la course et s'y mélange, os par os.
import * as THREE from 'three';
import { cadenceGarde, decalageGarde } from '../sim/garde.js';
import { partAuSol, volMax } from './jambes.js';
import { creerPose, poseNeuve } from './pose.js';

const DEG = Math.PI / 180, G = 9.81, TAU = 2 * Math.PI;
const clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** Un ressort sans rebond, gardé dans R. */
function suivre(R, cle, cible, dt, w) {
  let x = R[cle] ?? cible, y = R[cle + 'V'] ?? 0;
  const n = Math.min(30, Math.ceil(dt * 120)), h = n ? dt / n : 0;
  for (let i = 0; i < n; i++) { y += (w * w * (cible - x) - 2 * w * y) * h; x += y * h; }
  R[cle] = x; R[cle + 'V'] = y;
  return x;
}

const T0 = new THREE.Vector3(), T1 = new THREE.Vector3(), sur = { T: new THREE.Vector3(), u: new THREE.Vector3(), d: new THREE.Vector3(), q: new THREE.Quaternion() }, mP = new THREE.Matrix4();
/**
 * (23/12) Le torse de l'autre tel qu'il est dessiné, à cette part du chemin de son bassin à son cou : vu de perso (m : sa gauche, le haut, devant ;
 * capV, son cap affiché). Penché, il a la poitrine à vingt centimètres de l'aplomb de ses pieds : la main la visait là, et y entrait.
 */
function torseDe(autre, perso, capV, part, out) {
  const o = autre?.os, pere = perso.racine?.parent; if (!o?.hips || !o.neck) return null;
  T0.setFromMatrixPosition(o.hips.matrixWorld).lerp(T1.setFromMatrixPosition(o.neck.matrixWorld), part);
  if (pere) T0.applyMatrix4(mP.copy(pere.matrixWorld).invert());
  T0.sub(perso.racine.position);
  const s = Math.sin(capV), c = Math.cos(capV);
  return out.set(T0.x * c - T0.z * s, T0.y, T0.x * s + T0.z * c);
}
const PAUME = { torse: 0.125, epais: 0.03, long: 0.085 }; // m : du milieu du torse au maillot ; de l'axe de la main à la paume ; du poignet au milieu de la paume
/** Sa main i posée à plat sur ce torse, les doigts vers le haut et le dehors : le poignet dans M, l'orientation rendue (sur.q). ep : son épaule. */
function paumeSur(pose, i, T, ep, M) {
  const { u, d, q } = sur, sg = i ? -1 : 1;
  u.copy(T).sub(ep); u.y = 0; u.normalize();
  d.set(sg * u.z * 0.5 + u.x * 0.12, 0.8, -sg * u.x * 0.5 + u.z * 0.12).normalize();
  M.copy(T).addScaledVector(u, -(PAUME.torse + PAUME.epais * pose.tailleMain)).addScaledVector(d, -PAUME.long * pose.tailleMain);
  return pose.mainVers(i, d, u, q);
}

/** Les réglages (mètres, degrés). */
export const GARDE_CORPS = {
  vite: [4.3, 5.6],                 // m/s : au-delà, il court encore ; la garde vient quand il a freiné
  monte: 13, rend: 17,              // rad/s : elle vient, elle s'en va
  // le bassin sous sa hauteur debout, le buste et le bassin penchés, les hanches en arrière (25/12, à côté de FC Mobile : 11,8 cm, il défendait
  // accroupi, le genou à 57° ; 9 cm, et il se relève de `suit` m quand il court à côté du porteur)
  bas: 0.09, buste: 27, bassin: 15, recule: 0.055, suit: [0.022, 2.2, 3.8],
  ouvre: 27, epaules: 11,           // le bassin et les épaules, tournés du côté où il va
  large: 0.225, etage: 0.085,       // la demi-largeur des appuis, et de combien un pied est devant, l'autre derrière
  pied: 17, piedOuv: 21,            // les pieds ouverts ; celui de derrière regarde où il va
  talon: 19,                        // le pied sur l'avant (jambes.js en retire 7°)
  appui: 0.1,                       // et de combien il va plus loin que sa place pour prendre un freinage
  // (31/12) ses bras (degrés) : ouverts (de loin, puis en plus de tout près), devant, pliés, l'avant-bras vers le dedans ; ce que ses pas y mettent (balancés
  // d'avant en arrière, écartés, pliés, le buste avec eux), en entier à `vite` m/s, `retard` s après le pied ; jetés du côté d'où il part (de côté, d'avant en arrière) ; et jamais plus ouverts que `max`
  bras: { ouvert: [32, 18], devant: 8, coude: [64, 20], dedans: -4, balance: 15, ecarte: 7, plie: 10, buste: 9, vite: 2.4, retard: 0.05, jette: [18, 9], max: 78 },
  main: { haut: 1.16, torse: 0.13, part: 0.66, bras: [0.44, 0.7] }, // dans le dos d'un porteur qui protège : sa main sur lui, à cette hauteur, à tant de son axe ; et la portée du bras
  // un petit pont (sim/pont.js) : ses pieds s'écartent de tant, il tombe sur ses jambes, se plie et la cherche entre ses pieds, les bras écartés
  pont: { large: 0.17, bas: 0.055, buste: 27, tete: 46, bras: 34, ferme: 0.1 },
  // (24/12) un centre arrive (sim/centres.js) : il se redresse de tant (0 à 1), lève la tête jusque-là, ouvre les bras, les pieds plus serrés : prêt à sauter
  haute: { droit: 0.62, buste: 7, leve: 40, bras: 15, coude: 12, large: 0.035 },
};

const OS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'leftupleg', 'leftleg', 'rightupleg', 'rightleg',
  'leftshoulder', 'leftarm', 'leftforearm', 'lefthand', 'rightshoulder', 'rightarm', 'rightforearm', 'righthand'];

/**
 * Les pas glissés de la garde et de la protection (sim/garde.js pour leur rythme), tels que les jambes les lisent (J, ctx.garde) :
 * maj(e, sin, cos) du cap affiché. Reste à dire : k, large, etage, lacet, talon.
 */
function creerPasGlisses() {
  const V = { l: 0, f: 0, wl: 0, wf: 0, T: 0 }; // sa vitesse, celle qu'il veut (vues de lui), et le temps qu'il met à la rejoindre
  const J = {
    k: 0, r: 0.5, D: [0.6, 0.6], pas: [0, 0], porte: [0, 0], dl: 0, df: 1, large: 0, etage: [0, 0], lacet: [0, 0], talon: 0, appui: [0, 0], ol: 0, of: 0,
    /** Où sera le corps dans t secondes, vu d'ici (ol vers sa gauche, of vers l'avant) : il rejoint la vitesse qu'il veut, puis la garde. */
    va(t) {
      const { l, f, wl, wf, T } = V, k = T > 1e-3 ? (Math.min(t, T) ** 2) / (2 * T) + Math.max(0, t - T) : t;
      J.ol = l * t + (wl - l) * k; J.of = f * t + (wf - f) * k;
    },
  };
  function maj(e, sv, cv) {
    const s = Math.hypot(e.vx, e.vz), vl = e.vx * cv - e.vz * sv, vf = e.vx * sv + e.vz * cv;
    if (s > 0.12) { J.dl = vl / s; J.df = vf / s; }
    const f = Math.max(0.6, cadenceGarde(s)); J.r = decalageGarde(e.gLat);
    V.l = vl; V.f = vf; V.wl = e.gx * cv - e.gz * sv; V.wf = e.gx * sv + e.gz * cv; V.T = Math.hypot(V.wl - vl, V.wf - vf) / Math.max(4, e.ga);
    const D = partAuSol(s), g2 = e.gLat * e.gLat, traine = clamp(0.5 + 0.12 * g2 - volMax(s) * f, D, 0.66), freine = lisse((s - (V.wl * vl + V.wf * vf) / Math.max(0.3, s) - 0.5) / 2.5);
    for (let i = 0; i < 2; i++) {
      const c = i ? -1 : 1, suit = Math.max(0, -c * e.gLat) ** 2;
      J.D[i] = D + (traine - D) * suit; J.pas[i] = ((s * J.D[i]) / f) * lisse(s / 0.5);
      J.porte[i] = Math.min(0.3, J.D[i] / f); J.appui[i] = GARDE_CORPS.appui * freine * Math.max(0, c * J.dl); // (celui qui prend le freinage se pose plus loin)
    }
  }
  return { J, maj };
}

/**
 * maj(e, dt, I) ; e : rendu/etat.js (garde : 0, ou de quel cœur il la tient, 1 tout près de la balle) ; I : { capV, al, at
 * (l'accélération vers l'avant et vers sa gauche), libre (0 : un geste l'occupe), net (la pose d'avant est déjà dans l'inertie),
 * devantD (le pied droit est devant), tete: { lacet, tangage } } → ce que lisent les jambes, ou null.
 */
export function creerCorpsGarde(perso) {
  const pose = creerPose(perso); if (!pose) return null;
  const os = OS.map((n) => perso.rig.bones.get(n)?.obj).filter(Boolean), hanches = perso.rig.bones.get('hips').obj, corps = perso.corps;
  const q0 = os.map(() => new THREE.Quaternion()), p0 = new THREE.Vector3(), P = poseNeuve(), M = new THREE.Vector3(), ep = new THREE.Vector3(), pole = new THREE.Vector3();
  const pas = creerPasGlisses(), J = pas.J;
  let R = {}, cote = 0, temps = Math.random() * 9;
  const etat = { k: 0, ouv: 0 };
  function maj(e, dt, I) {
    const K = GARDE_CORPS, s = Math.hypot(e.vx, e.vz), Po = e.ponte && !e.saut ? e.ponte : null, tp = Po ? Po.tp : 0;
    // (le petit pont : ses jambes s'ouvrent avant que la balle y soit, se referment trop tard ; il se plie dessus, puis se redresse et se tourne)
    const wP = Po ? lisse(Po.age / 0.07) * (1 - lisse((Po.age - tp - 0.4) / 0.3)) * I.libre : 0, ouvre = Po ? lisse(Po.age / Math.max(0.09, 0.85 * tp)) * (1 - lisse((Po.age - tp - K.pont.ferme) / 0.24)) : 0;
    const plie = Po ? lisse((Po.age - 0.45 * tp) / 0.17) * (1 - lisse((Po.age - tp - 0.3) / 0.3)) : 0;
    const veut = Math.max(wP, e.garde > 0 && !e.saut ? (1 - lisse((s - K.vite[0]) / (K.vite[1] - K.vite[0]))) * I.libre : 0);
    if (I.net) { R.k = veut; R.kV = 0; }
    const neuf = !((R.k ?? 0) > 0.002);
    if (neuf && veut <= 0) { etat.k = R.k = 0; R.kV = 0; return null; }
    if (neuf) { const k = R.k ?? 0; R = { k, kV: 0 }; cote = 0; }
    const k = etat.k = clamp(suivre(R, 'k', veut, dt, veut > (R.k ?? 0) ? K.monte : K.rend), 0, 1);
    if (k <= 0.002) return null;
    temps += dt;
    const T = suivre(R, 'T', e.garde || (R.T ?? 1), dt, 5), U = suivre(R, 'U', e.haute ?? 0, dt, 9), bas = 1 - K.haute.droit * U; // (U : la balle est en l'air)

    // ── les pas, et d'où il va, vu de lui : vers sa gauche (dl), vers l'avant (df) ──
    pas.maj(e, Math.sin(I.capV), Math.cos(I.capV));
    const { dl, df, r } = J, lat = suivre(R, 'lat', dl * lisse(s / 0.8), dt, 15), l2 = lat * lat, va = lisse(s / 0.9);
    // le côté où il est ouvert : celui où il va ; il n'en change que s'il y va vraiment (sim/garde.js)
    if (e.gCote) cote = e.gCote; else if (!cote) cote = I.devantD ? 1 : -1;
    const ouv = etat.ouv = suivre(R, 'ouv', cote, dt, 10.5);

    J.k = k; J.talon = K.talon * DEG * (1 - 0.6 * ouvre); J.large = (K.large - 0.05 * (1 - T)) - K.haute.large * U - 0.035 * (1 - l2) * Math.min(1, s / 2.5) + K.pont.large * ouvre;
    for (let i = 0; i < 2; i++) { const c = i ? -1 : 1; J.etage[i] = -c * ouv * K.etage * (1 - ouvre); J.lacet[i] = (c * K.pied + ouv * K.piedOuv) * DEG; }

    // ── le corps ──
    // (au plus haut quand le pied qui suit se pose près de l'autre ; droit devant ou en arrière, à chaque pas)
    const ph = e.phase, danse = 0.016 * va * l2 * Math.cos(TAU * (ph - (lat > 0 ? r : 0))) + 0.008 * va * (1 - l2) * Math.cos(2 * TAU * (ph - 0.12));
    const calme = 1 - va, souffle = Math.sin(temps * 2.1), balance = Math.sin(temps * 1.17 + 1) * calme;
    const penL = 0.36 * Math.atan2(I.at, G), penF = clamp(0.26 * Math.atan2(I.al, G), -7 * DEG, 9 * DEG);
    P.h = suivre(R, 'h', -(0.038 + (K.bas - 0.038) * T) * bas + 0.012 * va + K.suit[0] * lisse((s - K.suit[1]) / (K.suit[2] - K.suit[1])), dt, 16) + danse + 0.004 * souffle * calme;
    P.x = suivre(R, 'x', 0.022 * balance + 0.03 * clamp(I.at / 10, -1, 1), dt, 11); P.z = suivre(R, 'z', -K.recule * T * bas, dt, 12);
    P.bl = ouv * K.ouvre * DEG; P.bt = suivre(R, 'bt', (6 + (K.bassin - 6) * T) * bas * DEG + 0.4 * penF, dt, 13); P.br = suivre(R, 'br', clamp(0.45 * penL, -9 * DEG, 9 * DEG), dt, 13);
    P.tl = ouv * K.epaules * DEG + suivre(R, 'tl', 4 * DEG * lat * va, dt, 10); P.tt = suivre(R, 'tt', (8 + (K.buste - 8) * T - 3 * clamp(-df, 0, 1) * va + (K.haute.buste - 8 - (K.buste - 8) * T) * U) * DEG + penF, dt, 13) + 1.2 * DEG * souffle * calme;
    P.tr = suivre(R, 'tr', clamp(penL, -15 * DEG, 15 * DEG), dt, 11);
    P.hl = suivre(R, 'hl', clamp(I.tete.lacet, -62 * DEG, 62 * DEG), dt, 14); P.ht = suivre(R, 'ht', clamp(I.tete.tangage, (-8 - (K.haute.leve - 8) * U) * DEG, 30 * DEG), dt, 11); P.hr = 0.25 * P.tr;
    if (Po) {
      // (elle est sous lui, puis derrière : ses yeux la suivent entre ses pieds, et il se tourne du côté par où l'autre s'en va)
      P.h -= K.pont.bas * ouvre; P.tt += K.pont.buste * DEG * plie; P.bt += 6 * DEG * plie;
      P.ht += (K.pont.tete * DEG - P.ht) * plie; P.hl += (Po.l * 24 * DEG * lisse((Po.age - tp) / 0.3) - P.hl) * Math.max(plie, lisse((Po.age - tp + 0.05) / 0.1) * wP);
    }
    // (31/12) Ses bras vivent avec ses pas (K.bras). À côté de vraies captures de pas chassés, les siens bougeaient deux fois moins : la main, vue de
    // l'épaule, 0,5 m/s au lieu de 1, le bras balancé de 18° au lieu de 40 à 68 (le balancement passait par le ressort qui les tient, qui en mangeait
    // plus de la moitié). De côté, comme dans les captures : les pieds écartés, le bras du côté où il va est devant et l'autre derrière ; les pieds
    // rapprochés, l'inverse ; le coude se plie quand le bras passe devant. Droit devant ou en arrière, chaque bras balance avec le pied d'en face.
    const B = K.bras, vite = lisse(s / B.vite), phB = ph - B.retard * Math.max(0.6, cadenceGarde(s)), serre = Math.cos(TAU * (phB - (lat > 0 ? r : 0)));
    for (let i = 0; i < 2; i++) {
      const A = P.bras[i], c = i ? -1 : 1, av = -c * ouv; // (+1 : le bras du pied avant)
      const bal = -c * lat * serre + (1 - l2) * Math.sin(TAU * (phB - (i ? 0 : 0.5))); // (de -1, derrière, à 1, devant)
      const ecarte = B.ouvert[0] + B.ouvert[1] * T + B.jette[0] * clamp((-c * P.tr) / (14 * DEG), -0.4, 1);
      A.ouvert = suivre(R, `o${i}`, Math.min(B.max, ecarte + K.pont.bras * ouvre + K.haute.bras * U) * DEG, dt, 15) - B.ecarte * vite * l2 * serre * DEG;
      A.devant = suivre(R, `d${i}`, (B.devant + 13 * av - B.jette[1] * clamp(I.al / 8, -1, 1)) * DEG, dt, 12) + B.balance * vite * bal * DEG;
      A.coude = suivre(R, `c${i}`, (B.coude[0] + B.coude[1] * T - 7 * av + K.haute.coude * U) * DEG, dt, 12) + B.plie * vite * bal * DEG;
      A.dedans = suivre(R, `e${i}`, (B.dedans + 8 * av) * DEG, dt, 12);
    }
    P.tl += 0.5 * B.buste * vite * lat * serre * DEG; // (l'épaule suit son bras)

    // la pose de la course, puis la sienne, mélangées
    for (let i = 0; i < os.length; i++) q0[i].copy(os[i].quaternion);
    p0.copy(hanches.position);
    pose.poser(P);
    // dans le dos d'un porteur qui protège sa balle : une main sur lui, le coude dehors
    const D = e.contreDos, wD = suivre(R, 'md', D ? 1 : 0, dt, D ? 11 : 16);
    if (D) {
      const sv = Math.sin(I.capV), cv = Math.cos(I.capV), dx = D.x - e.pos.x, dz = D.z - e.pos.z, dd = Math.hypot(dx, dz) || 1, t = K.main.torse;
      const x = dx - (t * dx) / dd - 0.06 * Math.sin(D.cap), z = dz - (t * dz) / dd - 0.06 * Math.cos(D.cap);
      if (!(R.dosL != null) || wD < 0.05) R.dosI = D.c > 0 ? 1 : 0; // (la main du côté de l'épaule libre du porteur : l'autre bras reste ouvert du côté de la balle)
      R.dosL = x * cv - z * sv; R.dosF = x * sv + z * cv;
    }
    if (wD > 0.01 && R.dosL != null) {
      const i = R.dosI, sg = i ? -1 : 1, T = D?.autre ? torseDe(D.autre, perso, I.capV, K.main.part, sur.T) : null;
      M.set(R.dosL + sg * 0.05, K.main.haut, R.dosF); pose.lieu(i ? 'rightarm' : 'leftarm', ep);
      const lac = T ? paumeSur(pose, i, T, ep, M) : Math.atan2(R.dosL, R.dosF);
      pose.main(i, M, pole.set(sg * 0.9, -0.35, -0.2), lac, wD * (1 - lisse((M.distanceTo(ep) - K.main.bras[0]) / (K.main.bras[1] - K.main.bras[0]))));
    }
    if (k < 0.999) { for (let i = 0; i < os.length; i++) os[i].quaternion.slerp(q0[i], 1 - k); hanches.position.lerp(p0, 1 - k); }
    corps.rotation.x *= 1 - k; corps.rotation.z *= 1 - k; corps.position.y *= 1 - k; corps.position.z *= 1 - k;
    return J;
  }
  return { maj, etat };
}

// ── corps contre corps ──
/** L'épaule contre l'épaule et le bousculé (degrés, mètres, secondes). */
export const EPAULE_CORPS = {
  monte: 15, rend: 8,               // rad/s : il se met contre l'autre, il s'en défait
  jambes: 2.6, penche: 7, vrille: 9, avance: 13, // ce que ses jambes poussent (m/s²) et le corps penché vers l'autre (rendu/animateur.js le borne à la place qu'il y a) ; l'épaule de contact devant ; le buste en avant
  // le bras de contact, plié et serré : celui qui a l'épaule devant tient l'autre derrière son coude, l'autre passe le sien devant
  coude: { ouvert: 15, devant: -34, plie: 96, dedans: 8 }, barre: { ouvert: 17, devant: 34, plie: 92, dedans: -4 },
  libre: { ouvert: 54, devant: 4, plie: 60, dedans: 12 }, balance: 15, // l'autre bras, écarté, qui balance encore avec la course
  // bousculé : tout le corps part, les bras se jettent, puis il se redresse
  pousse: 0.075, revient: 0.5, corps: 10, buste: 21, tourne: 15, bas: 0.05, bras: [98, 62], tient: 0.5, // (ses bras restent en l'air tant de secondes)
};
const HAUT = ['spine', 'spine1', 'spine2', 'neck', 'head', 'leftshoulder', 'leftarm', 'leftforearm', 'lefthand', 'rightshoulder', 'rightarm', 'rightforearm', 'righthand'];

/** L'enveloppe d'un bousculé : 0 → 1 en EPAULE_CORPS.pousse s, puis il revient, en dépassant un peu (-0,2), et c'est fini. */
export function envBouscule(t) {
  const K = EPAULE_CORPS;
  if (t < 0) return 0;
  if (t < K.pousse) return Math.sin((Math.PI / 2) * (t / K.pousse));
  const u = (t - K.pousse) / K.revient;
  return u >= 1.7 ? 0 : Math.exp(-3.1 * u) * Math.cos(2.7 * u) * (1 - lisse((u - 1.2) / 0.5));
}

/**
 * Le haut du corps d'un joueur en contact, par-dessus sa course : maj(e, dt, I) ; I : comme la garde. Rend { k (son poids), part (ce que
 * prend son buste de la place entre les deux), penche (rad, le corps entier, vers sa gauche), bas (m) } ; le corps entier est tourné par
 * rendu/animateur.js, avant.
 */
export function creerCorpsContact(perso) {
  const pose = creerPose(perso); if (!pose) return null;
  const os = HAUT.map((n) => perso.rig.bones.get(n)?.obj).filter(Boolean), dos = os.filter((o) => HAUT.indexOf([...perso.rig.bones].find(([, b]) => b.obj === o)?.[0]) < 3);
  const tous = OS.map((n) => perso.rig.bones.get(n)?.obj).filter(Boolean), hanches = perso.rig.bones.get('hips').obj, q0 = tous.map(() => new THREE.Quaternion()), p0 = new THREE.Vector3(), q1 = new THREE.Quaternion(), P = poseNeuve();
  let R = {}, c = 1, dev = 1;
  const S = { k: 0, part: 0.5, pousse: 0, penche: 0, bas: 0, bousc: 0, bras: 0 };
  /** Avant la pose : ce que le corps entier doit faire (animateur.js). capV : le cap affiché. */
  function corps(e, capV, dt, libre) {
    const K = EPAULE_CORPS, E = e.epaule;
    const kE = S.k = clamp(suivre(R, 'e', E ? libre : 0, dt, E ? K.monte : e.bousc ? 3 * K.rend : K.rend), 0, 1);
    if (E) { if (!(R.pris)) { c = E.c; dev = E.av >= 0 ? 1 : -1; } R.pris = true; if (Math.abs(E.av) > 0.12) dev = Math.sign(E.av); } else if (kE < 0.05) R.pris = false;
    const q = suivre(R, 'q', E ? clamp(E.q, -1, 1) : 0, dt, 9);
    S.part = 0.5 + 0.42 * q; S.pousse = c * K.jambes * (1 + 0.4 * q);
    const B = e.bousc; let env = 0, cote = 0;
    if (B) { env = envBouscule(B.age) * (0.55 + 0.45 * B.f) * libre; cote = B.x * Math.cos(capV) - B.z * Math.sin(capV); S.cote = cote; }
    S.bousc = env; S.bras = B ? lisse(B.age / 0.09) * (1 - lisse((B.age - 0.2) / (K.tient - 0.2))) * (0.6 + 0.4 * B.f) * libre : 0;
    S.penche = (c * K.penche * kE * (1 + 0.35 * q) * (1 - Math.min(1, 1.6 * Math.abs(env))) + K.corps * env * cote) * DEG; S.bas = K.bas * Math.max(0, env) + 0.018 * kE;
    return S;
  }
  function maj(e, dt, I) {
    const K = EPAULE_CORPS, kE = S.k, env = S.bousc, aE = Math.max(Math.abs(env), S.bras), k = Math.max(kE, Math.min(1, aE * 1.6));
    if (I.net) R = { e: R.e, eV: 0 };
    if (k < 0.004) return null;
    const cote = S.cote ?? 0, sg = cote >= 0 ? 1 : -1, wB = clamp(aE * 1.6, 0, 1), wE = kE * (1 - wB), ph = e.phase * Math.PI * 2;
    // le thorax : l'épaule de contact devant, penché dans la course ; bousculé, il part avec l'épaule qui a pris
    P.bl = P.bt = P.br = 0; P.h = P.x = P.z = 0;
    P.tl = (-c * K.vrille * wE + sg * K.tourne * env * Math.abs(cote)) * DEG;
    P.tt = (K.avance + 5 * aE) * DEG; P.tr = (c * 3 * wE + cote * K.buste * env) * DEG;
    P.hl = suivre(R, 'hl', clamp(I.tete.lacet, -60 * DEG, 60 * DEG), dt, 13); P.ht = suivre(R, 'ht', clamp(I.tete.tangage, -8 * DEG, 28 * DEG), dt, 11); P.hr = -0.25 * P.tr - 0.4 * S.penche;
    for (let i = 0; i < 2; i++) {
      const A = P.bras[i], s = i ? -1 : 1, contact = s === c, N = contact ? (dev > 0 ? K.coude : K.barre) : K.libre, bal = Math.sin(ph + (i ? 0 : Math.PI)) * (contact ? 0.45 : 1) * K.balance;
      const vers = s === sg ? 0 : 1, oB = K.bras[vers], dB = vers ? -14 : 16; // (bousculé : le bras du côté où il part monte le plus)
      const m = (a, b) => (a * wE + b * wB) / Math.max(1e-3, wE + wB);
      A.ouvert = suivre(R, `o${i}`, m(N.ouvert, oB * (0.55 + 0.45 * aE)) * DEG, dt, 19); A.devant = suivre(R, `d${i}`, m(N.devant + bal, dB + 0.4 * bal) * DEG, dt, 17);
      A.coude = suivre(R, `c${i}`, m(N.plie, vers ? 62 : 44) * DEG, dt, 17); A.dedans = suivre(R, `t${i}`, m(N.dedans, 6) * DEG, dt, 15);
    }
    for (let i = 0; i < tous.length; i++) q0[i].copy(tous[i].quaternion);
    p0.copy(hanches.position);
    pose.poser(P);
    hanches.position.copy(p0);
    // (le bassin et les jambes restent ceux de la course ; le dos en garde un peu, les bras presque rien)
    for (let i = 0; i < tous.length; i++) {
      const o = tous[i], w = os.includes(o) ? (dos.includes(o) ? 0.62 : 0.93) * k : 0;
      q1.copy(o.quaternion); o.quaternion.copy(q0[i]); if (w > 0) o.quaternion.slerp(q1, w);
    }
    return S;
  }
  return { corps, maj, etat: S };
}

// ── la protection de balle ──
/** De profil, entre l'autre et sa balle (sim/bouclier.js) : degrés, mètres, rad/s. c : 1 quand l'autre est à sa gauche. */
export const BOUCLIER_CORPS = {
  monte: 12, rend: 15,
  bas: 0.105, recule: 0.045, vers: 0.05, // le bassin sous sa hauteur debout, en arrière, et vers l'autre
  bassin: 12, buste: 24, couche: 8, vrille: 12, // le bassin et le buste penchés, couché sur l'autre, l'épaule proche en arrière
  large: 0.245, etage: 0.075, pied: 13, talon: 6, // les appuis : larges, le pied éloigné (la balle) devant
  proche: { ouvert: 58, devant: -26, coude: 74, dedans: 4 }, // le bras qui tient l'autre, avant de le trouver…
  loin: { ouvert: 47, devant: 12, coude: 66, dedans: 10 },   // … et celui qui équilibre
  main: [0.48, 0.74], haut: 1.13, torse: 0.17, part: 0.7, hanche: 0.05, pres: [0.3, 0.52], // à cette distance de l'épaule, sa main se pose sur sa poitrine, à tant de son axe
  coup: 1.35, dure: 0.55, cou: 62, // tous les tant, un coup d'œil par-dessus l'épaule
};

/** maj(e, dt, I) → ce que lisent les jambes (comme la garde), ou null. */
export function creerCorpsBouclier(perso) {
  const pose = creerPose(perso); if (!pose) return null;
  const os = OS.map((n) => perso.rig.bones.get(n)?.obj).filter(Boolean), hanches = perso.rig.bones.get('hips').obj, corps = perso.corps;
  const q0 = os.map(() => new THREE.Quaternion()), p0 = new THREE.Vector3(), P = poseNeuve(), M = new THREE.Vector3(), ep = new THREE.Vector3(), pole = new THREE.Vector3();
  const pas = creerPasGlisses(), J = pas.J;
  let R = {}, c = 1, temps = Math.random() * 9;
  const etat = { k: 0, main: 0 };
  function maj(e, dt, I) {
    const K = BOUCLIER_CORPS, B = e.bouclier, veut = B && !e.saut ? I.libre : 0;
    if (I.net) { R.k = veut; R.kV = 0; }
    const neuf = !((R.k ?? 0) > 0.002);
    if (neuf && veut <= 0) { etat.k = R.k = 0; R.kV = 0; return null; }
    if (neuf) { R = { k: R.k ?? 0, kV: 0 }; c = B.c; }
    const k = etat.k = clamp(suivre(R, 'k', veut, dt, veut > (R.k ?? 0) ? K.monte : K.rend), 0, 1);
    if (k <= 0.002) return null;
    temps += dt;
    if (B) c = B.c;
    const cc = suivre(R, 'c', c, dt, 11), sv = Math.sin(I.capV), cv = Math.cos(I.capV);
    // l'autre, vu de lui (m : vers sa gauche, vers l'avant), et ce qu'il le serre
    let ol = 0.9 * c, of = -0.75, D = 1.2;
    if (B) { const dx = B.x - e.pos.x, dz = B.z - e.pos.z; ol = dx * cv - dz * sv; of = dx * sv + dz * cv; D = Math.hypot(dx, dz); }
    const serre = suivre(R, 'serre', B ? lisse((1.25 - D) / 0.5) : 0, dt, 9);
    // ── les pas : larges, glissés (ceux de la garde), le pied éloigné devant ──
    pas.maj(e, sv, cv); J.k = k; J.large = K.large; J.talon = K.talon * DEG;
    for (let i = 0; i < 2; i++) { const g = i ? -1 : 1, proche = g * cc; J.etage[i] = -proche * K.etage; J.lacet[i] = (g * K.pied + cc * 9 * (proche > 0 ? 1 : 0.4)) * DEG; }
    // ── le corps ──
    const souffle = Math.sin(temps * 2.4), pousse = Math.sin(temps * 3.7) * 0.5 + 0.5;
    P.h = suivre(R, 'h', -(K.bas + 0.02 * serre), dt, 13) + 0.004 * souffle;
    P.x = suivre(R, 'x', cc * K.vers * (0.6 + 0.4 * serre), dt, 11) + cc * 0.008 * pousse * serre; P.z = suivre(R, 'z', -K.recule, dt, 11);
    P.bl = cc * 6 * DEG; P.bt = suivre(R, 'bt', K.bassin * DEG, dt, 12); P.br = suivre(R, 'br', cc * 3 * DEG, dt, 11);
    P.tl = cc * K.vrille * DEG; P.tt = suivre(R, 'tt', K.buste * DEG, dt, 12) + 0.8 * DEG * souffle; P.tr = suivre(R, 'tr', cc * K.couche * (0.5 + 0.5 * serre) * DEG, dt, 10);
    // la tête : sur la balle ; par moments, un coup d'œil à l'autre par-dessus l'épaule
    const g = (temps % K.coup) / K.dure, oeil = suivre(R, 'oeil', g < 1 && B ? 1 : 0, dt, 12), la = clamp(Math.atan2(ol, of), -K.cou * DEG * 1.3, K.cou * DEG * 1.3);
    P.hl = suivre(R, 'hl', clamp(I.tete.lacet, -60 * DEG, 60 * DEG) * (1 - oeil) + (c > 0 ? Math.max(la, 30 * DEG) : Math.min(la, -30 * DEG)) * oeil, dt, 14);
    P.ht = suivre(R, 'ht', clamp(I.tete.tangage, 0, 30 * DEG) * (1 - oeil) + 6 * DEG * oeil, dt, 12); P.hr = 0.2 * P.tr;
    for (let i = 0; i < 2; i++) {
      const A = P.bras[i], N = (i ? -1 : 1) === c ? K.proche : K.loin;
      A.ouvert = suivre(R, `o${i}`, (N.ouvert + 3 * souffle) * DEG, dt, 13); A.devant = suivre(R, `d${i}`, N.devant * DEG, dt, 12);
      A.coude = suivre(R, `c${i}`, N.coude * DEG, dt, 12); A.dedans = suivre(R, `e${i}`, N.dedans * DEG, dt, 12);
    }
    for (let i = 0; i < os.length; i++) q0[i].copy(os[i].quaternion);
    p0.copy(hanches.position);
    pose.poser(P);
    // la main du côté de l'autre le trouve : sur sa poitrine, le coude levé vers l'arrière
    const i = c > 0 ? 0 : 1; pose.lieu(i ? 'rightarm' : 'leftarm', ep);
    M.set(ol - (ol / D) * K.torse, K.haut, of - (of / D) * K.torse);
    // (26/12 : collé à lui, sa main va plus bas, sur la hanche ; restée sur la poitrine, à 25 cm de son épaule, elle repliait le bras en aile, le coude en l'air)
    let Lui = B?.autre ? torseDe(B.autre, perso, I.capV, K.part, sur.T) : null;
    if (Lui) { const pres = lisse((K.pres[1] - Math.hypot(Lui.x - ep.x, Lui.z - ep.z)) / (K.pres[1] - K.pres[0])); if (pres > 0) Lui = torseDe(B.autre, perso, I.capV, K.part + (K.hanche - K.part) * pres, sur.T); }
    const lac = Lui ? paumeSur(pose, i, Lui, ep, M) : Math.atan2(ol, of) + c * 25 * DEG;
    const L = M.distanceTo(ep), w = etat.main = suivre(R, `m${i}`, B ? 1 - lisse((L - K.main[0]) / (K.main[1] - K.main[0])) : 0, dt, 13);
    R[`m${1 - i}`] = R[`m${1 - i}V`] = 0;
    // (26/12 : l'autre derrière lui, la main derrière l'épaule : le coude dehors, un peu en arrière lui aussi ; il restait devant, et le bras se tordait de 150° à l'épaule)
    if (w > 0.01) pose.main(i, M, Lui ? pole.set(c * 0.8, -0.1, 0.5 - lisse((ep.z + 0.07 - M.z) / 0.16)) : pole.set(c * 0.7, 0.35, 0.35), lac, w);
    if (k < 0.999) { for (let n = 0; n < os.length; n++) os[n].quaternion.slerp(q0[n], 1 - k); hanches.position.lerp(p0, 1 - k); }
    corps.rotation.x *= 1 - k; corps.rotation.z *= 1 - k; corps.position.y *= 1 - k; corps.position.z *= 1 - k;
    return J;
  }
  return { maj, etat };
}
