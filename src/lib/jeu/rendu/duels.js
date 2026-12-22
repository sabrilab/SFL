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
//   · le buste penche vers où il pousse ; les bras, bas et ouverts, l'équilibrent, celui du pied avant devant.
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

/** Les réglages (mètres, degrés). */
export const GARDE_CORPS = {
  vite: [4.3, 5.6],                 // m/s : au-delà, il court encore ; la garde vient quand il a freiné
  monte: 13, rend: 17,              // rad/s : elle vient, elle s'en va
  bas: 0.118, buste: 27, bassin: 15, recule: 0.055, // le bassin sous sa hauteur debout, le buste et le bassin penchés, les hanches en arrière
  ouvre: 27, epaules: 11,           // le bassin et les épaules, tournés du côté où il va
  large: 0.225, etage: 0.085,       // la demi-largeur des appuis, et de combien un pied est devant, l'autre derrière
  pied: 17, piedOuv: 21,            // les pieds ouverts ; celui de derrière regarde où il va
  talon: 19,                        // le pied sur l'avant (jambes.js en retire 7°)
  appui: 0.1,                       // et de combien il va plus loin que sa place pour prendre un freinage
};

const OS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'leftupleg', 'leftleg', 'rightupleg', 'rightleg',
  'leftshoulder', 'leftarm', 'leftforearm', 'lefthand', 'rightshoulder', 'rightarm', 'rightforearm', 'righthand'];

/**
 * maj(e, dt, I) ; e : rendu/etat.js (garde : 0, ou de quel cœur il la tient, 1 tout près de la balle) ; I : { capV, al, at
 * (l'accélération vers l'avant et vers sa gauche), libre (0 : un geste l'occupe), net (la pose d'avant est déjà dans l'inertie),
 * devantD (le pied droit est devant), tete: { lacet, tangage } } → ce que lisent les jambes, ou null.
 */
export function creerCorpsGarde(perso) {
  const pose = creerPose(perso); if (!pose) return null;
  const os = OS.map((n) => perso.rig.bones.get(n)?.obj).filter(Boolean), hanches = perso.rig.bones.get('hips').obj, corps = perso.corps;
  const q0 = os.map(() => new THREE.Quaternion()), p0 = new THREE.Vector3(), P = poseNeuve();
  const V = { l: 0, f: 0, wl: 0, wf: 0, T: 0 }; // sa vitesse, celle qu'il veut (vues de lui), et le temps qu'il met à la rejoindre
  const J = {
    k: 0, r: 0.5, D: [0.6, 0.6], pas: [0, 0], porte: [0, 0], dl: 0, df: 0, large: 0, etage: [0, 0], lacet: [0, 0], talon: 0, appui: [0, 0], ol: 0, of: 0,
    /** Où sera le corps dans t secondes, vu d'ici (ol vers sa gauche, of vers l'avant) : il rejoint la vitesse qu'il veut, puis la garde. */
    va(t) {
      const { l, f, wl, wf, T } = V, k = T > 1e-3 ? (Math.min(t, T) ** 2) / (2 * T) + Math.max(0, t - T) : t;
      J.ol = l * t + (wl - l) * k; J.of = f * t + (wf - f) * k;
    },
  };
  let R = {}, cote = 0, dl = 0, df = 1, temps = Math.random() * 9;
  const etat = { k: 0, ouv: 0 };
  function maj(e, dt, I) {
    const K = GARDE_CORPS, s = Math.hypot(e.vx, e.vz), veut = e.garde > 0 && !e.saut ? (1 - lisse((s - K.vite[0]) / (K.vite[1] - K.vite[0]))) * I.libre : 0;
    if (I.net) { R.k = veut; R.kV = 0; }
    const neuf = !((R.k ?? 0) > 0.002);
    if (neuf && veut <= 0) { etat.k = R.k = 0; R.kV = 0; return null; }
    if (neuf) { const k = R.k ?? 0; R = { k, kV: 0 }; cote = 0; }
    const k = etat.k = clamp(suivre(R, 'k', veut, dt, veut > (R.k ?? 0) ? K.monte : K.rend), 0, 1);
    if (k <= 0.002) return null;
    temps += dt;
    const T = suivre(R, 'T', e.garde || (R.T ?? 1), dt, 5);

    // d'où il va, vu de lui : vers sa gauche (vl), vers l'avant (vf)
    const sv = Math.sin(I.capV), cv = Math.cos(I.capV), vl = e.vx * cv - e.vz * sv, vf = e.vx * sv + e.vz * cv;
    if (s > 0.12) { dl = vl / s; df = vf / s; }
    const lat = suivre(R, 'lat', dl * lisse(s / 0.8), dt, 15), l2 = lat * lat, va = lisse(s / 0.9), f = Math.max(0.6, cadenceGarde(s)), r = decalageGarde(e.gLat);
    V.l = vl; V.f = vf; V.wl = e.gx * cv - e.gz * sv; V.wf = e.gx * sv + e.gz * cv; V.T = Math.hypot(V.wl - vl, V.wf - vf) / Math.max(4, e.ga);
    // le côté où il est ouvert : celui où il va ; il n'en change que s'il y va vraiment (sim/garde.js)
    if (e.gCote) cote = e.gCote; else if (!cote) cote = I.devantD ? 1 : -1;
    const ouv = etat.ouv = suivre(R, 'ouv', cote, dt, 10.5);

    // ── les pas ──
    const D = partAuSol(s), g2 = e.gLat * e.gLat, traine = clamp(0.5 + 0.12 * g2 - volMax(s) * f, D, 0.66), freine = lisse((s - (V.wl * vl + V.wf * vf) / Math.max(0.3, s) - 0.5) / 2.5);
    J.k = k; J.r = r; J.dl = dl; J.df = df; J.talon = K.talon * DEG;
    J.large = (K.large - 0.05 * (1 - T)) - 0.035 * (1 - l2) * Math.min(1, s / 2.5);
    for (let i = 0; i < 2; i++) {
      const c = i ? -1 : 1, suit = Math.max(0, -c * e.gLat) ** 2;
      J.D[i] = D + (traine - D) * suit; J.pas[i] = ((s * J.D[i]) / f) * lisse(s / 0.5);
      J.porte[i] = Math.min(0.3, J.D[i] / f); J.appui[i] = K.appui * freine * Math.max(0, c * dl); // (celui qui prend le freinage se pose plus loin)
      J.etage[i] = -c * ouv * K.etage; J.lacet[i] = (c * K.pied + ouv * K.piedOuv) * DEG;
    }

    // ── le corps ──
    // (au plus haut quand le pied qui suit se pose près de l'autre ; droit devant ou en arrière, à chaque pas)
    const ph = e.phase, danse = 0.016 * va * l2 * Math.cos(TAU * (ph - (lat > 0 ? r : 0))) + 0.008 * va * (1 - l2) * Math.cos(2 * TAU * (ph - 0.12));
    const calme = 1 - va, souffle = Math.sin(temps * 2.1), balance = Math.sin(temps * 1.17 + 1) * calme;
    const penL = 0.36 * Math.atan2(I.at, G), penF = clamp(0.26 * Math.atan2(I.al, G), -7 * DEG, 9 * DEG);
    P.h = suivre(R, 'h', -(0.045 + (K.bas - 0.045) * T) + 0.012 * va, dt, 16) + danse + 0.004 * souffle * calme;
    P.x = suivre(R, 'x', 0.022 * balance + 0.03 * clamp(I.at / 10, -1, 1), dt, 11); P.z = suivre(R, 'z', -K.recule * T, dt, 12);
    P.bl = ouv * K.ouvre * DEG; P.bt = suivre(R, 'bt', (6 + (K.bassin - 6) * T) * DEG + 0.4 * penF, dt, 13); P.br = suivre(R, 'br', clamp(0.45 * penL, -9 * DEG, 9 * DEG), dt, 13);
    P.tl = ouv * K.epaules * DEG + suivre(R, 'tl', 4 * DEG * lat * va, dt, 10); P.tt = suivre(R, 'tt', (11 + (K.buste - 11) * T - 3 * clamp(-df, 0, 1) * va) * DEG + penF, dt, 13) + 1.2 * DEG * souffle * calme;
    P.tr = suivre(R, 'tr', clamp(penL, -15 * DEG, 15 * DEG), dt, 11);
    P.hl = suivre(R, 'hl', clamp(I.tete.lacet, -62 * DEG, 62 * DEG), dt, 14); P.ht = suivre(R, 'ht', clamp(I.tete.tangage, -8 * DEG, 30 * DEG), dt, 11); P.hr = 0.25 * P.tr;
    for (let i = 0; i < 2; i++) {
      const A = P.bras[i], c = i ? -1 : 1, av = -c * ouv; // (+1 : le bras du pied avant)
      const ouvre = 24 + 16 * T + 5 * va * Math.cos(TAU * (ph - (lat > 0 ? r : 0)) + Math.PI) * l2 + 12 * clamp((-c * P.tr) / (14 * DEG), -0.4, 1);
      const pas = 9 * va * (1 - l2) * Math.sin(TAU * (ph - (i ? 0 : 0.5)));
      A.ouvert = suivre(R, `o${i}`, ouvre * DEG, dt, 15); A.devant = suivre(R, `d${i}`, (1 + 13 * av + pas) * DEG, dt, 12);
      A.coude = suivre(R, `c${i}`, (54 + 8 * T - 7 * av) * DEG, dt, 12); A.dedans = suivre(R, `e${i}`, (12 + 8 * av) * DEG, dt, 12);
    }

    // la pose de la course, puis la sienne, mélangées
    for (let i = 0; i < os.length; i++) q0[i].copy(os[i].quaternion);
    p0.copy(hanches.position);
    pose.poser(P);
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
  pousse: 2.6, penche: 7, vrille: 9, avance: 13, // ce que ses jambes poussent (m/s²) et le corps penché vers l'autre (rendu/animateur.js le borne à la place qu'il y a) ; l'épaule de contact devant ; le buste en avant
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
    S.part = 0.5 + 0.42 * q; S.pousse = c * K.pousse * (1 + 0.4 * q);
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
