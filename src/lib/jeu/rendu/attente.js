// L'attente (24/12/2026, Bola : « regarde un peu tout ce qui est fait par naturel dans le jeu […] s'il manque des trucs à régler »). Un
// joueur arrêté rejouait deux captures, les mêmes pour les dix : les pieds écartés et parallèles, les deux genoux pliés pareil, les bras
// en cintre. Personne n'attend comme ça. Ici, sans clip, par-dessus ces captures :
//
//   · IL EST SUR UNE JAMBE. Le bassin vient au-dessus du pied qui porte, la hanche de ce côté monte, l'autre genou se plie et son pied se
//     pose un peu devant, ouvert ; les épaules penchent de l'autre côté, la tête reste droite. Quelques secondes plus tard, il change de
//     jambe, et une fois sur deux le pied qu'il vient de soulager fait un petit pas.
//   · IL SE MET EN PLACE. Sa course a laissé ses pieds où elle a pu ; il les ramène sous lui, l'un après l'autre. Personne ne lève un pied
//     qui porte : le poids passe d'abord sur l'autre (le bassin est là où les pieds sont posés, jamais l'inverse).
//   · SES BRAS PENDENT, jamais pareils des deux côtés, les coudes un peu pliés.
//   · PRÈS DU JEU, il est prêt à partir : plus bas, sur l'avant des pieds, les avant-bras devant lui, il passe d'un pied sur l'autre.
//   · IL RESPIRE, plus fort quand il est fatigué. Le jeu arrêté, certains sautillent sur place pour rester chauds.
//   · SON PIED LIBRE ne reste pas là : il tape de la pointe derrière lui pour se remettre dans sa chaussure, fait tourner sa cheville, ou
//     secoue sa jambe (PIED).
//
// Chacun à sa façon : la largeur de ses appuis, sa jambe préférée, son rythme et ses bras viennent de sa démarche (rendu/demarche.js) et
// de son numéro. Les pas, eux, sont ceux de rendu/jambes.js (ctx.attente dit quel pied lever) ; ses gestes, de rendu/gestuelle.js.
//
// Rendu seulement : la simulation n'en sait rien.
import * as THREE from 'three';
import { courbe } from '../sim/figures.js';
import { creerPose, poseNeuve } from './pose.js';
import { sautMur } from './mur.js';
import { sauter } from './saut-ensemble.js';

const DEG = Math.PI / 180, TAU = 2 * Math.PI;
const clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const mix = (a, b, k) => a + (b - a) * k;

/** Les réglages (mètres, degrés, secondes) : au repos, puis prêt à partir. */
export const ATTENTE = {
  large: [0.1, 0.165],              // la demi-largeur de ses appuis
  sur: [0.74, 0.46],                // ce qu'il met sur la jambe qui porte (0 : sur les deux, 1 : tout)
  tient: [4.6, 0.8],                // et combien de temps
  jambe: [0.9945, 0.958], soulage: 0.985, // la jambe qui porte, en part de sa longueur ; celle qu'il soulage, au plus
  bascule: 8, tourne: 0.42, contre: 5, // la hanche qui monte, le bassin dans l'axe des pieds (facteur), les épaules à l'opposé
  bassin: [3, 10], buste: [3, 17], recule: [0, 0.035],
  bras: [[11, 3, 22, 8], [18, 5, 46, 0]], // ouvert, devant, coude, dedans
  talon: [0, 7], danse: 15,         // le talon levé ; celui du pied soulagé, en plus, prêt à partir
  pas: { duree: [0.36, 0.2], haut: [0.026, 0.035], ecart: [0.065, 0.1], tour: [20, 30], attend: [0.22, 0.5] }, // un petit pas ; ce qui en demande un
  va: [5, 9],                       // rad/s : le poids passe d'une jambe à l'autre
  serre: { large: 0.088, devant: 0.018, ouvre: 9, place: 13, recul: 0.055, buste: 7 }, // (25/12) dans une accolade : les pieds sous lui ; et à quelle vitesse ils y reviennent en l'air (par s)
  // il sautille : à la seconde, la hauteur, combien de fois, la part du temps au sol
  saute: { f: 2.35, h: 0.042, n: [3, 5], sol: 0.46, plie: 0.05, talon: 13, pointe: 27, bras: [24, 16, 74, 14] },
};

/**
 * Ce que fait son pied libre, l'autre portant tout : d (s) ; v : [t, vers l'extérieur (m), devant (m), la pointe au-dessus de l'herbe (m),
 * le lacet (degrés, + : ouvert), le talon levé (degrés)], par-dessus le chemin de sa place d'avant à celle d'après ; vie : ce qui bat.
 */
const PIED = {
  tape: { // la pointe frappe l'herbe derrière lui, deux fois
    d: 1.02, v: [[0, 0, 0, 0, 0, 0], [0.17, 0.012, -0.1, 0.05, 2, 38], [0.3, 0.012, -0.135, 0, 3, 53], [0.43, 0.012, -0.125, 0.052, 3, 43], [0.56, 0.012, -0.135, 0, 3, 55], [0.69, 0.01, -0.115, 0.045, 2, 38], [0.88, 0.003, -0.03, 0.026, 0, 11], [1.02, 0, 0, 0, 0, 0]],
  },
  cheville: { // sur la pointe, le talon fait des ronds
    d: 1.75, v: [[0, 0, 0, 0, 0, 0], [0.2, 0.025, -0.05, 0.022, 7, 30], [0.34, 0.03, -0.06, 0, 9, 43], [1.4, 0.03, -0.06, 0, 9, 43], [1.58, 0.01, -0.02, 0.022, 3, 16], [1.75, 0, 0, 0, 0, 0]],
    vie(X, t) { const k = lisse((t - 0.32) / 0.2) * (1 - lisse((t - 1.22) / 0.2)), f = TAU * 1.9 * (t - 0.32); X.lacet += 15 * k * Math.sin(f); X.talon += 10 * k * Math.cos(f) - 10 * k; X.dehors += 0.008 * k * Math.sin(f); },
  },
  secoue: { // la jambe devant lui, relâchée, qu'il secoue
    d: 1.3, v: [[0, 0, 0, 0, 0, 0], [0.22, 0.045, 0.1, 0.07, 7, 17], [0.42, 0.05, 0.13, 0.085, 8, 20], [0.86, 0.05, 0.12, 0.08, 8, 20], [1.1, 0.015, 0.03, 0.04, 3, 9], [1.3, 0, 0, 0, 0, 0]],
    vie(X, t) { const k = lisse((t - 0.2) / 0.12) * (1 - lisse((t - 0.86) / 0.16)), f = TAU * 5.6 * t; X.haut += 0.014 * k * Math.sin(f); X.talon += 15 * k * Math.sin(f - 1.1); X.lacet += 9 * k * Math.sin(0.5 * f); X.dehors += 0.012 * k * Math.sin(0.5 * f + 0.8); },
  },
};
const PIEDS = Object.keys(PIED), AVEC = new Set(['hanches', 'souffle', 'uneHanche', 'secoueBras']); // (les gestes des bras qui vont avec)
/** (25/12) Dans les bras les uns des autres : les pieds rapprochés, sous lui. */
const ACCOLE = new Set(['accolade', 'embrasse', 'accoladeDos', 'tape']);

const OS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'leftupleg', 'leftleg', 'leftfoot', 'rightupleg', 'rightleg', 'rightfoot',
  'leftshoulder', 'leftarm', 'leftforearm', 'lefthand', 'rightshoulder', 'rightarm', 'rightforearm', 'righthand'];

/** Un ressort sans rebond, gardé dans R. */
function suivre(R, cle, cible, dt, w) {
  let x = R[cle] ?? cible, y = R[cle + 'V'] ?? 0;
  const n = Math.min(30, Math.ceil(dt * 120)), h = n ? dt / n : 0;
  for (let i = 0; i < n; i++) { y += (w * w * (cible - x) - 2 * w * y) * h; x += y * h; }
  R[cle] = x; R[cle + 'V'] = y;
  return x;
}

/**
 * D : sa démarche (demarcheDe) ; graine : un nombre à lui.
 * maj(e, dt, I) ; e : rendu/etat.js ; I : { k (la part de l'attente dans la pose, 0 → 1), calme (0 : prêt à partir, 1 : au repos), pieds
 * (ceux de rendu/jambes.js : out, sol, u, x, z, lacet, ec, to), arme (le pied qui charge une frappe, ou -1), tete: { lacet, tangage }, amp }.
 * Rend ce que lisent les jambes (ctx.attente), ou null. Les matrices du monde doivent être à jour, et le redevenir après.
 */
export function creerAttente(perso, D, graine = 1) {
  const pose = creerPose(perso), B = perso.rig?.bones; if (!pose || !B.get('leftfoot') || !B.get('rightfoot')) return null;
  let g = Math.imul(graine + 11, 7919) & 0x7fffffff;
  const de = () => { g = (Math.imul(g, 1103515245) + 12345) & 0x7fffffff; return (g >>> 8) / 0x7fffff; }, entre = (a, b) => a + (b - a) * de();
  de(); de();
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), S = perso.corps.scale.x, sol = perso.rig.ground ?? 0;
  const os = OS.map((n) => B.get(n)?.obj).filter(Boolean), hanches = B.get('hips').obj, corps = perso.corps;
  const q0 = os.map(Q), p0 = V(), P = poseNeuve(), RB = Q(), A = V(), pole = V();
  const H0 = B.get('hips').wp;
  const cotes = ['left', 'right'].map((c, i) => {
    const a = B.get(`${c}foot`).wp, h = B.get(`${c}upleg`).wp;
    return { sg: i ? -1 : 1, x0: a.x * S, y0: (a.y - sol) * S, z0: a.z * S, L: pose.jambes[i].l1 + pose.jambes[i].l2, versHanche: V().copy(h).sub(H0).multiplyScalar(S), G: V(), H: V(), but: { x: 0, z: 0, lac: 0, talon: 0 }, au: { x: 0, z: 0, lac: 0, talon: 0 } };
  });
  // ce qui n'est qu'à lui
  const moi = {
    large: clamp(1 + 0.016 * D.ecart + entre(-0.12, 0.12), 0.78, 1.3), sur: clamp(1 - 0.025 * D.balance + entre(-0.16, 0.12), 0.7, 1.15), rythme: entre(0.8, 1.3),
    jambe: de() < 0.62 ? -1 : 1, bouge: entre(0.35, 0.7), pointe: entre(0.02, 0.24), ouvre: entre(5, 12), devant: de() < 0.5 ? 1 : -1, dos: 0.3 * D.buste + entre(-1.5, 2),
    // (deux bras jamais pareils)
    bras: [0, 1].map(() => [entre(-2.5, 3), entre(-5, 6), entre(-8, 13), entre(-3, 7)]), ph: [entre(0, TAU), entre(0, TAU), entre(0, TAU)],
    saute: clamp(0.34 * D.rebond * (D.facon === 'costaud' ? 0.4 : D.facon === 'sprinteur' ? 1.6 : 1), 0, 0.8), // (combien de fois sur dix il sautille, le jeu arrêté)
    pieds: PIEDS.map(() => 0.15 + de() ** 2), souvent: entre(0.35, 0.75),
  };
  // ce que lisent les jambes : quel pied lever (-1 : aucun), en combien de temps, à quelle hauteur ; ses talons ; le saut ; la jambe tendue ;
  // et le chemin écrit d'un pied (i ; x, y, z : sa place, et la pointe au-dessus de l'herbe, m, dans le monde ; lacet, talon : rad)
  const fiche = { i: 0, x: 0, y: 0, z: 0, lacet: 0, talon: 0 }, W = V(), X = { dehors: 0, devant: 0, haut: 0, lacet: 0, talon: 0 };
  const J = { k: 0, mene: false, leve: -1, duree: 0.3, haut: 0.03, talon: [0, 0], saut: 0, place: 0, recule: 0, tendue: 0.99, fiche: null };
  const SE = { w: 0, y: 0, pied: 0, recule: 0, talon: 0, vole: 0, place: 0 }; // (le saut tous ensemble)
  const SM = { w: 0, y: 0, pied: 0, recule: 0, talon: 0, vole: 0 }; // (celui du mur)
  let R = {}, c = 1, tient = 0, patiente = 0, pied = -1, temps = entre(0, 30), saut = null, arretT = 0, prochain = 0;
  let geste = null, calmeT = 0, prochainPied = 0, force = null; // (geste : { F, i, de: {x, z, lacet}, lance })

  /** Le geste du pied libre (PIED), s'il en a un : son chemin à cet instant, dans le monde ; il part de sa place, et finit à celle qu'il veut. */
  function pasFiche(I) {
    const { F, i } = geste, P = I.pieds[i], Q = cotes[i];
    if (geste.lance && P.sol) { geste = null; patiente = 0.25; return null; }
    if (!P.sol) geste.lance = true;
    const u = P.sol ? 0 : clamp(P.u, 0, 1), t = u * F.d, k = lisse(u), v = (n) => courbe(F.v, t, n), D0 = geste.de;
    X.dehors = v(1); X.devant = v(2); X.haut = v(3); X.lacet = v(4); X.talon = v(5); F.vie?.(X, t);
    // (sa place d'après, et l'écart, vus du corps ; le reste, dans le monde)
    W.set(Q.but.x, 0, Q.z0 + Q.but.z).multiplyScalar(1 / S).applyMatrix4(corps.matrixWorld); const x1 = W.x, z1 = W.z;
    W.set(Q.sg, 0, 0).transformDirection(corps.matrixWorld); const lx = W.x, lz = W.z, capC = Math.atan2(-lz * Q.sg, lx * Q.sg);
    fiche.i = i; fiche.x = mix(D0.x, x1, k) + lx * X.dehors - lz * Q.sg * X.devant; fiche.z = mix(D0.z, z1, k) + lz * X.dehors + lx * Q.sg * X.devant; fiche.y = Math.max(0, X.haut);
    const l1 = capC + Q.but.lac; fiche.lacet = D0.lacet + Math.atan2(Math.sin(l1 - D0.lacet), Math.cos(l1 - D0.lacet)) * k + Q.sg * X.lacet * DEG; fiche.talon = Math.max(0, X.talon) * DEG;
    return fiche;
  }

  /** Où il veut ses pieds quand la jambe du côté c porte (repère du corps, m, rad). */
  function placer() {
    const l = ATTENTE.large[0] * moi.large, port = cotes[c > 0 ? 0 : 1], lib = cotes[c > 0 ? 1 : 0], v = de();
    port.but.x = c * 0.72 * l; port.but.z = 0; port.but.lac = c * moi.ouvre * DEG; port.but.talon = 0;
    lib.but.talon = 0;
    if (v < moi.pointe) { lib.but.x = -c * 0.85 * l; lib.but.z = -entre(0.09, 0.14); lib.but.lac = -c * entre(4, 14) * DEG; lib.but.talon = entre(26, 36) * DEG; } // (sur la pointe, un peu derrière)
    else if (v < 0.74) { lib.but.x = -c * 1.25 * l; lib.but.z = entre(0.05, 0.12); lib.but.lac = -c * entre(16, 28) * DEG; }
    else { lib.but.x = -c * 1.5 * l; lib.but.z = entre(-0.02, 0.03); lib.but.lac = -c * entre(13, 24) * DEG; }
  }

  function maj(e, dt, I) {
    const K = ATTENTE, k = I.k, neuf = !(J.k > 0.003);
    const repris = e.saute ? J.recule / k : 0; // (31/12) ce que son saut a fait passer derrière lui à l'image d'avant : ses pieds, pas sa place
    J.k = k; J.leve = -1; J.mene = false; J.saut = J.recule = J.place = 0; J.fiche = null;
    if (k <= 0.003) { J.k = 0; saut = geste = null; arretT = calmeT = 0; return null; }
    temps += dt;
    const a = lisse(1 - I.calme), las = e.las ?? 0, en = (x) => mix(x[0], x[1], a);
    for (let i = 0; i < 2; i++) pose.duMonde(cotes[i].G.copy(I.pieds[i].out));
    const [Ga, Dr] = cotes, F0 = I.pieds[0], F1 = I.pieds[1];
    if (neuf || e.saut) {
      // (il s'arrête : le poids est là où est son corps, entre ses deux pieds ; il ira sur la jambe qui est déjà sous lui)
      const x = Ga.G.x - Dr.G.x, z = Ga.G.z - Dr.G.z, p = clamp(-(Dr.G.x * x + Dr.G.z * z) / Math.max(0.01, x * x + z * z), 0.12, 0.88);
      R = { u: 2 * p - 1 }; c = p > 0.6 ? 1 : p < 0.4 ? -1 : moi.jambe; tient = entre(1.4, 3); patiente = entre(...K.pas.attend); pied = -1; placer(); geste = null; arretT = calmeT = 0; prochain = entre(0.3, 1.8); prochainPied = entre(0.5, 2.4);
    }

    // ── sur quelle jambe, et quel pied bouge ──
    const enLair = !F0.sol ? 0 : !F1.sol ? 1 : -1, mene = !e.balle && I.arme < 0 && !(e.contact && e.contact.tau < 0.3);
    patiente -= dt; tient -= dt;
    if (tient <= 0 && pied < 0 && enLair < 0 && !geste) {
      c = -c; tient = (en(K.tient) * moi.rythme * entre(0.55, 1.5) * (a < 0.5 ? (c === moi.jambe ? 1.3 : 0.7) : 1)) / (1 + 0.3 * las);
      if (de() < moi.bouge) { placer(); patiente = Math.max(patiente, entre(0.35, 0.7) * (1 - 0.6 * a)); }
      else for (let i = 0; i < 2; i++) { const Q = cotes[i]; Q.but.x = Q.G.x - (Q.au.x - Q.but.x); Q.but.z = Q.G.z - Q.z0 - (Q.au.z - Q.but.z); if (!(Q.but.talon > 0) || (i === 0) === (c > 0)) Q.but.talon = 0; } // (ses pieds restent où ils sont)
    }
    // les places de chacun : celles du repos, ou, près du jeu, de part et d'autre, un pied un peu devant
    const lp = K.large[1] * moi.large, Se = K.serre, sr = suivre(R, 'sr', e.saute || ACCOLE.has(e.humeur?.nom) ? 1 : 0, dt, 9);
    for (let i = 0; i < 2; i++) {
      const Q = cotes[i], sg = Q.sg;
      Q.au.x = mix(Q.but.x, sg * lp, a); Q.au.z = mix(Q.but.z, sg * moi.devant * 0.045, a); Q.au.lac = mix(Q.but.lac, sg * 13 * DEG, a); Q.au.talon = Q.but.talon * (1 - a) * (1 - sr);
      if (sr > 0.002) { Q.au.x = mix(Q.au.x, sg * Se.large * moi.large, sr); Q.au.z = mix(Q.au.z, sg * moi.devant * Se.devant - Se.recul, sr); Q.au.lac = mix(Q.au.lac, sg * Se.ouvre * DEG, sr); }
    }
    if (pied >= 0 && !I.pieds[pied].sol) { pied = -1; patiente = entre(0.1, 0.32) * (1 - 0.5 * a); }
    if (sr > 0.3) patiente = Math.min(patiente, 0.05); // (contre un autre : il se met d'aplomb tout de suite)
    if (mene && pied < 0 && enLair < 0 && patiente <= 0 && !saut && !geste && !e.saute && !(e.mur?.frappe >= 0)) {
      const m0 = F0.ec / en(K.pas.ecart) + F0.to / (en(K.pas.tour) * DEG), m1 = F1.ec / en(K.pas.ecart) + F1.to / (en(K.pas.tour) * DEG);
      if (Math.max(m0, m1) > 1) pied = m0 > m1 ? 0 : 1;
    }
    if (!mene) pied = -1;
    // son pied libre : il tape de la pointe, fait tourner sa cheville, secoue sa jambe
    calmeT = I.calme > 0.92 && k > 0.95 ? calmeT + dt : 0;
    if (geste && (k < 0.9 || !mene || (I.calme < 0.8 && !geste.lance))) geste = null; // (le jeu revient, il s'en va : le pas se finit sans fiche)
    if (!geste && mene && pied < 0 && enLair < 0 && !saut && !e.saute && !e.mur && patiente < 0.1 && (force || (calmeT > prochainPied && (!e.humeur || AVEC.has(e.humeur.nom))))) {
      if (force || de() < moi.souvent) {
        let q = de() * moi.pieds.reduce((x, y) => x + y, 0), n = 0; while (n < PIEDS.length - 1 && (q -= moi.pieds[n]) > 0) n++;
        const i = c > 0 ? 1 : 0, P = I.pieds[i]; geste = { F: PIED[force ?? PIEDS[n]], i, de: { x: P.x, z: P.z, lacet: P.lacet }, lance: false }; tient = Math.max(tient, geste.F.d + 0.5);
      }
      force = null; prochainPied = calmeT + entre(2, 6);
    }
    const surLui = e.saute ? 0 : I.arme >= 0 ? (I.arme ? 1 : -1) : enLair >= 0 ? (enLair ? 1 : -1) : pied >= 0 ? (pied ? 1 : -1) : geste ? (geste.i ? 1 : -1) : 0; // (un pied en l'air, ou qui va se lever : tout est sur l'autre)
    // (29/12) dans une accolade, et quand ils sautent ensemble : sur ses deux pieds (sr). Avant, tout son poids allait sur une jambe, une fois sur
    // deux celle du côté de l'autre : son bassin s'en approchait de dix centimètres, celui du buteur de sept, et une cuisse entrait dans l'autre
    const veut = saut || e.saute ? 0 : surLui || c * clamp(en(K.sur) * moi.sur, 0, 0.92) * (e.balle ? 0.7 : 1) * (1 - sr);
    const u = suivre(R, 'u', veut, dt, surLui ? 11 : e.saute ? 14 : en(K.va)) /* (31/12 : au premier saut, son poids est au milieu ; il traînait trois quarts de seconde) */, pG = clamp(0.5 + 0.5 * u, 0, 1), part = [pG, 1 - pG];
    J.mene = mene; if (pied >= 0 && part[pied] < 0.24) J.leve = pied;
    J.duree = en(K.pas.duree) * (1 - 0.35 * sr); J.haut = en(K.pas.haut);
    if (geste) { J.fiche = pasFiche(I); if (J.fiche && part[geste.i] < 0.16 && I.pieds[geste.i].sol) { J.leve = geste.i; J.duree = geste.F.d; } }
    const enPied = suivre(R, 'eq', geste?.lance ? 1 : 0, dt, 9); // (sur une jambe : les bras s'écartent un peu)

    // ── il sautille, le jeu arrêté ──
    arretT = e.mort && I.calme > 0.9 ? arretT + dt : 0;
    if (!saut && arretT > prochain && enLair < 0 && pied < 0 && !geste && !e.humeur && !e.balle && I.amp > 0.6) { if (de() < moi.saute) saut = { t: 0, n: Math.round(entre(...K.saute.n)) }; prochain = arretT + entre(3, 7); }
    let wS = 0, y = 0, sous = 0, vole = 0;
    if (saut) {
      const X = K.saute, T = 1 / X.f, fin = (saut.n + 0.5 * X.sol) * T; saut.t += dt;
      if (e.humeur || !e.mort) saut.n = Math.min(saut.n, Math.ceil(saut.t / T)); // (le jeu reprend : le dernier saut)
      if (saut.t >= fin) { saut = null; tient = Math.max(tient, 0.6); } else {
        const x = (saut.t / T) % 1, v = (x - X.sol) / (1 - X.sol), i = Math.floor(saut.t / T), h = X.h * (i === 0 ? 0.6 : 1);
        wS = lisse(saut.t / (0.7 * T)) * (1 - lisse((saut.t - (saut.n - 0.35) * T) / (0.75 * T)));
        if (v > 0 && i < saut.n) { y = 4 * h * v * (1 - v); vole = Math.min(1, 6 * v * (1 - v)); } else sous = Math.sin(Math.PI * clamp(x / X.sol, 0, 1));
      }
    }
    // (24/12) la fête : tous ensemble, sur la même horloge
    const plie = K.saute.plie, pointe = K.saute.pointe, bas = K.saute.talon;
    // (29/12, le soir) serrés à quatre : celui qui serre le buteur est à 35 cm de lui, face à lui ; ses genoux partaient de 20 cm vers lui à chaque appel et
    // à chaque vol, et entraient dans sa cuisse, pliée elle aussi. (31/12) En l'air, ses jambes se replient donc derrière lui (rendu/saut-ensemble.js) :
    // tendues, comme la veille, ils sautaient comme des piquets.
    let leve = null; if (e.saute && sauter(e.saute, SE).w > 0) { wS = SE.w; y = SE.y; sous = 0; vole = SE.vole; leve = SE.talon; J.place = Se.place * vole; J.recule = SE.recule * k; }
    // (24/12) le mur d'un coup franc : un saut, le bassin et les pieds chacun sa courbe
    if (e.mur?.saut > 0 && sautMur(e.mur.saut, SM).w > 0) { wS = SM.w; y = SM.y; sous = 0; vole = SM.vole; leve = SM.talon; J.recule = SM.recule * k; }
    J.saut = (leve == null ? y : e.mur?.saut > 0 && SM.w > 0 ? SM.pied : SE.pied) * k;

    // ── le bassin : au-dessus de ce qui porte ──
    const lent = Math.sin(0.23 * TAU * temps + moi.ph[0]) + 0.6 * Math.sin(0.37 * TAU * temps + moi.ph[1]), f = (0.27 + 0.22 * las + 0.1 * a) * TAU, souffle = Math.sin(f * temps + moi.ph[2]);
    // (31/12) il saute avec les autres : son bassin va droit à sa place, au-dessus de là où ses pieds vont retomber ; avant, il suivait ses pieds, et
    // le pied du dernier pas de son arrivée, resté à côté, le poussait de dix centimètres dans la cuisse du buteur
    const wE = e.saute ? wS : 0, cx = mix(clamp(part[0] * Ga.G.x + part[1] * Dr.G.x, -0.14, 0.14), 0, wE), cz = mix(clamp(part[0] * (Ga.G.z - Ga.z0) + part[1] * (Dr.G.z - Dr.z0) + repris, -0.14, 0.14), -Se.recul, wE);
    P.x = suivre(R, 'x', cx, dt, 16) + 0.004 * lent; P.z = suivre(R, 'z', cz - en(K.recule), dt, 12) + 0.003 * Math.sin(0.31 * TAU * temps + moi.ph[1]);
    const face = Math.atan2(Dr.G.z - Ga.G.z, Math.max(0.12, Ga.G.x - Dr.G.x));
    P.bl = suivre(R, 'bl', clamp(K.tourne * face, -20 * DEG, 20 * DEG), dt, 8) + 0.8 * DEG * lent; P.bt = (en(K.bassin) + 0.4 * moi.dos) * DEG; P.br = -u * K.bascule * (1 - 0.55 * a) * DEG;
    // (la hauteur : celle que permettent ses jambes. Celle qui porte est presque droite, l'autre plie d'autant)
    pose.orienter(P.bl, P.bt, P.br, RB);
    let hs = 0;
    for (let i = 0; i < 2; i++) {
      const Q = cotes[i]; Q.H.copy(Q.versHanche).applyQuaternion(RB);
      if (!I.pieds[i].sol) continue;
      const r = mix(mix(K.soulage, K.jambe[0], lisse(part[i])), K.jambe[1] - 0.004 * las, a) * Q.L, x = H0.x * S + P.x + Q.H.x - Q.G.x, z = H0.z * S + P.z + Q.H.z - Q.G.z - repris;
      const h = Q.G.y - J.saut + Math.sqrt(Math.max(0.2, r * r - x * x - z * z)) - ((H0.y - sol) * S + Q.H.y);
      hs += Math.exp(-120 * h);
    }
    if (hs > 0 && !(e.saute && wS > 0)) R.but = -Math.log(hs) / 120; // (31/12 : pendant qu'il saute avec les autres, sa hauteur debout ne bouge plus ; le talon qui se lève la relevait, en retard)
    P.h = clamp(suivre(R, 'h', R.but ?? -0.03, dt, 15), -0.2, 0.03) + y - plie * wS * sous + 0.002 * souffle;

    // ── le buste, la tête, les bras ──
    const tr = u * K.contre * (1 - 0.4 * a), tt = en(K.buste) + moi.dos + 5 * las - (0.8 + 1.5 * las) * souffle + 5 * wS + Se.buste * sr;
    P.tl = suivre(R, 'tl', -0.35 * P.bl, dt, 7) + 1.1 * DEG * Math.sin(0.17 * TAU * temps + moi.ph[2]); P.tt = suivre(R, 'tt', tt * DEG, dt, 12); P.tr = suivre(R, 'tr', tr * DEG, dt, 7);
    P.hl = clamp(I.tete.lacet, -62 * DEG, 62 * DEG); P.ht = clamp(I.tete.tangage, -14 * DEG, 30 * DEG) + 3 * DEG * las; P.hr = 0.2 * P.tr;
    for (let i = 0; i < 2; i++) {
      const b = P.bras[i], X = moi.bras[i], sg = cotes[i].sg, r = K.bras[0], v = K.bras[1], s = K.saute.bras, flotte = Math.sin(0.21 * TAU * temps + moi.ph[i]);
      const val = (n) => mix(mix(r[n], v[n], a) + X[n] * (1 - 0.4 * a), s[n], wS);
      // (un bras pend à la verticale, d'où que penche l'épaule ; et il suit le bassin avec un temps de retard)
      b.ouvert = suivre(R, `o${i}`, val(0) * DEG + sg * P.tr + (0.7 * souffle + 0.9 * flotte + 7 * wS * vole + 6 * enPied) * DEG, dt, 9); b.devant = suivre(R, `d${i}`, val(1) * DEG + 0.8 * P.tt + (1.6 * flotte - 6 * wS * vole) * DEG, dt, 8);
      b.coude = suivre(R, `c${i}`, val(2) * DEG + (2 * flotte + 8 * wS * vole) * DEG, dt, 9); b.dedans = suivre(R, `e${i}`, val(3) * DEG, dt, 8);
    }

    for (let i = 0; i < os.length; i++) q0[i].copy(os[i].quaternion);
    p0.copy(hanches.position);
    pose.poser(P);
    for (let i = 0; i < 2; i++) {
      const Q = cotes[i], lac = Q.au.lac;
      pole.set(Math.sin(lac) + 0.12 * Q.sg, 0, Math.cos(lac));
      pose.jambe(i, A.set(Q.au.x, Q.y0 + (e.saute ? J.saut / k : 0), Q.z0 + Q.au.z), pole, lac, 0, 0); // (31/12 : en l'air avec les autres, sa place est sous lui ; la jambe trop courte pour toucher l'herbe la tirait vers sa hanche)
      J.talon[i] = suivre(R, `t${i}`, (en(K.talon) + K.danse * a * lisse((0.5 - part[i]) / 0.3)) * DEG + Q.au.talon * lisse((0.5 - part[i]) / 0.3), dt, 13) * (1 - wS) + (leve ?? bas + (pointe - bas) * vole) * DEG * wS;
    }
    if (k < 0.999) { for (let i = 0; i < os.length; i++) os[i].quaternion.slerp(q0[i], 1 - k); hanches.position.lerp(p0, 1 - k); }
    corps.position.y *= 1 - k;
    return J;
  }
  /** faire(nom) : ce geste du pied, dès qu'il peut (les bancs). */
  return { maj, moi, etat: J, faire: (nom) => { force = nom; } };
}
