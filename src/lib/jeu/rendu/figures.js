// Un dribble dessiné à la main, à l'écran (22/12, Sabri : « la roulette, j'ai l'impression qu'elle vient d'une animation
// préfaite […] que toi tu la fasses »). La fiche (sim/figures.js) a déjà servi à la simulation : le corps suit son trajet, le ballon
// roule d'un pied à l'autre. Ici, elle donne tout le reste de la pose, sans aucun clip :
//
//   · les pieds (creerPiedsFigure) : chaque pied enchaîne ses appuis et ses contacts dans l'ordre de la fiche. Posé, il est planté
//     dans l'herbe, il se déroule avant de partir. En l'air, il va d'un point au suivant sur une seule courbe lisse (une spline : pas
//     d'à-coup de vitesse ni d'accélération), par les passages écrits, qui sont donnés autour du ballon tel qu'il roule vraiment.
//     Au contact, la bonne surface est contre la peau du ballon, au pas près où la simulation le touche ; la semelle reste dessus
//     et le ballon roule dessous ;
//   · la jambe qui frappe (rendu/frappes.js) : une passe ou une frappe est dessinée en angles de hanche et de genou, pas en chemin de
//     pied ; l'autre pied, l'appui, suit sa fiche comme dans un dribble ;
//   · le haut du corps (creerCorpsFigure) : bassin, dos, épaules, bras et tête par leurs angles (rendu/pose.js), les courbes de la fiche
//     plus ce qu'un corps fait tout seul : les bras à l'opposé des jambes, le bassin qui suit la jambe qui avance, les bras qui
//     s'ouvrent quand on tourne, le buste qui part en retard, le regard sur le ballon puis vers la sortie ;
//   · (26/12) l'appui d'une passe ou d'une frappe : il fait le tour de la balle au lieu de la traverser (enLAir), il a le temps de redescendre
//     quand il était encore haut (descendre), et il pivote sous un corps qui tourne (pivoter) ;
//   · (26/12) le pas d'élan : le pied qui va frapper allait se poser quand le geste commence ; il se pose, il pousse, et il part derrière
//     (elan). L'appui déjà dans l'herbe finit de pousser avant de refaire son pas (pousser). Avant, le joueur planait un quart de seconde
//     avant une passe ou une frappe sur quatre ;
//   · (31/12, lot 63) la fiche change d'avis en route (le stick tourne juste avant la touche, la balle file) : le pied y va peu à peu, à la vitesse
//     qu'il a, au lieu de sauter sur le nouveau chemin (raccorder, viserFin) ; et un pied encore haut quand vient son appui descend (descendre).
//
// Repères : la simulation écrit dans celui du jeu ; versMonde3 (une rotation) mène au monde affiché, où les jambes sont posées.
import * as THREE from 'three';
import { allureFigure, courbe, auPlan, vuDuCorps, duDepart, lacetFigure, parDessous } from '../sim/figures.js';
import { BALLON, G as PESANTEUR } from '../sim/constantes.js';
import { guider } from '../sim/dribbles.js';
import { enfonce, FICHES as PRISES, MOU } from '../sim/controles.js';
import { sortie } from './pied.js';
import { creerPose, poseNeuve } from './pose.js';
import { creerJambeTir, enroule } from './frappes.js';

const ARMER = [0.12, 0.15]; // s : du pied d'élan qui quitte l'herbe au contact, au moins (le moins : une remise, toute la fiche en un quart de seconde)
const REFAIRE = 0.14;    // s : le dernier pas de l'appui, de l'herbe à l'herbe, au moins
const AVANT = 5;         // (31/12) pas de 6 cm : de combien ce dernier appui se pose plus en avant pour porter vraiment, au plus
const POUSSE = 0.42;     // m : de la hanche au pied qui pousse derrière elle, au plus
const DEG = Math.PI / 180, TOUR = 2 * Math.PI;
const clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/**
 * (31/12, lot 63) Ce qui empêche un pied de sauter quand sa fiche change d'avis (raccorder, viserFin) : la vitesse (m/s) et la rotation (rad/s) qu'il y
 * met au plus ; à combien de temps du contact (s) il ne change plus de côté, à combien de rad/s il peut encore tourner, et de m/s² ajuster sa vitesse.
 */
const SANS_SAUT = { vite: 8, tourne: 26, decide: 0.06, vire: 4, force: 40 }, Q5 = new Float64Array(5);
/** L'angle a, au tour près, le plus proche de ref. */
const pres = (a, ref) => a + TOUR * Math.round((ref - a) / TOUR);

const SUITE = 0.24;      // s : après la fin de la fiche, le pied en l'air se pose (la course le reprend en vol)
const DEROULE = 27 * DEG; // le talon levé quand un pied quitte le sol
const PIVOTE = 45 * DEG; // (26/12) de combien le corps tourne au-dessus d'un pied posé avant de l'emmener
const FROTTE = BALLON.muRoule * PESANTEUR; // m/s² : ce que l'herbe prend au ballon qui roule
const PORTEE = 0.43;     // m : du pied posé à sa hanche, vus de dessus, au plus (au-delà la jambe se tend et le pied décolle)
const PORTEE_APPUI = 0.38; // m : la même, pour l'appui d'un coup de pied (le genou encore plié : il porte tout le corps)
const PLI = 0.3;           // m : de la hanche à la cheville, au plus court (le genou plié à 140°)
const VOL = 0.22;        // s : sans aucun pied au sol plus longtemps que ça, il rebondit sur celui qui vient de partir
const RATE = 0.35;       // m : de la balle à l'endroit où ce pied la prenait ; plus loin, il l'a manquée (31/12)
const RATE_HAUT = 0.2;   // et en hauteur : une balle à 82 cm passe au-dessus d'un tacle debout, le pied n'y monte pas de 37 cm en une image
const BAISSE = 0.13;     // m : ce que le bassin rend à une jambe trop courte pour la balle (une fente : jambes.js, PAS.fente)

// ─────────────────────────────────────────── les pieds ────────────────────────────────────────────
/** Ce que fait le pied d'un rôle (S ou O), dans l'ordre : ses appuis et ses contacts. Une fois par fiche (et chaque fois qu'elle est récrite : F.n). */
const FILS = new WeakMap();
function filDe(F, role) {
  let c = FILS.get(F); if (!c || c.n !== F.n) FILS.set(F, (c = { n: F.n }));
  if (c[role]) return c[role];
  const L = [];
  for (const A of F.appuis?.[role] ?? []) L.push({ sol: true, t0: A[0], t1: A[1] >= 9 ? Infinity : A[1], A, T: null, k: -1 });
  F.touches.forEach((T, k) => { if (T.pied === role || T.pince) L.push({ sol: false, t0: T.t, t1: T.t + Math.max(T.tient ?? 0, 0.022), A: null, T, k }); });
  L.sort((a, b) => a.t0 - b.t0);
  // le pied qui finit la fiche en l'air vise l'endroit où la course le posera ensuite
  if (!L.length || L[L.length - 1].t1 < Infinity) L.push({ sol: true, t0: F.duree + SUITE, t1: Infinity, A: [0, 9, role === 'S' ? 0.1 : -0.1, 0.22, 0], T: null, k: -1 });
  return (c[role] = L);
}

// une spline cubique C2 à bouts donnés (valeurs V aux instants T, vitesses m0 et mn aux deux bouts), lue à l'instant t
const sA = new Float64Array(12), sB = new Float64Array(12), sM = new Float64Array(12);
function spline(n, T, W, m0, mn, t) {
  sM[0] = m0; sM[n - 1] = mn;
  if (n > 2) {
    // les vitesses aux points intermédiaires : l'accélération se raccorde (système tridiagonal)
    let c = 0, d = m0;
    for (let i = 1; i < n - 1; i++) {
      const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], a = 1 / h0, b = 2 * (1 / h0 + 1 / h1), e = 1 / h1;
      let r = 3 * ((W[i] - W[i - 1]) / (h0 * h0) + (W[i + 1] - W[i]) / (h1 * h1));
      if (i === 1) r -= a * m0;
      if (i === n - 2) r -= e * mn;
      const den = b - (i === 1 ? 0 : a * c);
      c = i === n - 2 ? 0 : e / den; d = (r - (i === 1 ? 0 : a * d)) / den;
      sA[i] = c; sB[i] = d;
    }
    for (let i = n - 2; i > 0; i--) sM[i] = sB[i] - (i === n - 2 ? 0 : sA[i] * sM[i + 1]);
  }
  let i = 1; while (i < n - 1 && t > T[i]) i++;
  const h = T[i] - T[i - 1], u = clamp((t - T[i - 1]) / h, 0, 1), u2 = u * u, u3 = u2 * u;
  return W[i - 1] * (2 * u3 - 3 * u2 + 1) + h * sM[i - 1] * (u3 - 2 * u2 + u) + W[i] * (3 * u2 - 2 * u3) + h * sM[i] * (u3 - u2);
}

/**
 * Les deux pieds pendant une figure. commencer(D, t) au premier instant ; maj(o, dt) à chaque image, appelé par rendu/jambes.js :
 * o = { pieds, H et longueurs de jambe à jour, y0, ballon (centre affiché, monde), rayon, et les outils du pied : bas, lire, orienter,
 * poseContact, planter }. Il écrit P.sol, P.lc0, P.tc0 (posé) ou P.out, P.qOut, P.lv, P.tv (en l'air, au ballon).
 */
export function creerPiedsFigure(versMonde3) {
  const V = () => new THREE.Vector3();
  const noeud = () => ({ t: 0, x: 0, z: 0, h: 0, l: 0, g: 0, vx: 0, vz: 0, vh: 0, vl: 0, vg: 0 });
  const etats = [0, 1].map(() => ({ fil: null, role: 1, passages: [], i: 0, mode: 'sol', n0: noeud(), fin: noeud(), fige: [], pose: 0, ec: 0, l0: 0, dx: 0, dz: 1, c0: V(), roule: 0, ex: 0, ez: 0, bord: 0, tour: 0, large: 0, contact: null, prec: noeud(), ici: noeud(), manque: 0, loin: false, saute: false }));
  const C = [0, 1].map(() => ({ pied: 0, tau: 0, surface: 'avant', d: V(), b: V(), avant: 0.1, apres: 0.1, manque: 0 }));
  const but = { A: V(), q: new THREE.Quaternion(), lacet: 0, tangage: 0 }, L = { lacet: 0, tangage: 0 }, qi = new THREE.Quaternion();
  const a = V(), b = V(), v = V(), v2 = V(), v3 = V(), vk = V(), o0 = V(), h0 = V(), h1 = V(), eC = { x: 0, z: 0, cap: 0 }, eB = { x: 0, z: 0 }, eG = { x: 0, y: 0, z: 0 };
  versMonde3(o0.set(0, 0, 1), o0); const K = Math.atan2(o0.x, o0.z); // du cap du jeu à celui du monde affiché
  const T_ = new Float64Array(12), Xs = new Float64Array(12), Zs = new Float64Array(12), Ls = new Float64Array(12), Gs = new Float64Array(12), Hs = new Float64Array(12), TH = new Float64Array(12), TG = new Float64Array(12);
  let D = null, F = null, t = 0, fig = null, o = null, lu = null;
  const ecart = { x: 0, z: 0 }; // le corps affiché, par rapport à son trajet (un autre joueur le retient)

  const capCourse = (u) => { auPlan(D.plan, u, eC); return K + D.h0 + D.c * eC.cap; };
  const capCorps = (u) => capCourse(u) + lacetFigure(F, D.c, u);
  /** Un point vu du corps à l'instant u (fiche) → monde affiché, au sol. */
  function duCorps(u, x, z, out) {
    vuDuCorps(D.plan, u, x, z, eB); duDepart(D, eB.x, eB.z, eB);
    return versMonde3(out.set(eB.x + ecart.x, 0, eB.z + ecart.z), out);
  }
  /** La vitesse que la touche k donne au ballon (monde affiché). */
  function vitesseApres(k, out) {
    const T = F.touches[k], te = T.t + (T.tient ?? 0);
    if (F.ctl && D.sx != null) return versMonde3(out.set(D.sx, 0, D.sz), out);
    if (D.dit === k && fig.ct) return versMonde3(out.set(fig.ct.vx, 0, fig.ct.vz), out);
    // (23/12 : roulé le long de l'autre jambe, ou levé : devant lui, un peu plus vite que lui)
    if (T.guide || T.leve) { const h = capCourse(T.t), q = T.guide ? 1 : Math.max(T.leve.mini ?? 1.9, D.s0 + 0.4); return out.set(Math.sin(h) * q, 0, Math.cos(h) * q); }
    if (F.tir) { duCorps(T.t, 0, 0, v3); return duCorps(T.t, Math.sin(F.cap), Math.cos(F.cap), out).sub(v3).multiplyScalar(8); } // (pas encore annoncé : vers la cible)
    if (T.v) { const h = capCourse(te), f = T.v[0] * allureFigure(D.s0) + T.v[2], l = D.c * T.v[1]; return out.set(Math.sin(h) * f + Math.cos(h) * l, 0, Math.cos(h) * f - Math.sin(h) * l); }
    duCorps(T.t, T.ici[0], T.ici[1], v3); duCorps(T.va[0], T.va[1], T.va[2], out);
    return out.sub(v3).multiplyScalar(1 / Math.max(0.05, T.va[0] - te));
  }
  /** (23/12) À l'instant u, le ballon est-il parti en l'air pour de bon (un sombrero, un arc-en-ciel) ? Il ne gêne plus aucun pied. */
  const envole = (u) => D.envol != null || F.touches.some((T) => (T.leve || T.monte) && u > T.t + (T.tient ?? 0));
  /** Où sera le ballon à l'instant u : il roule, et chaque touche d'ici là le renvoie comme la fiche le dit. */
  function ballonA(u, out) {
    let t0 = t; out.copy(o.ballon); versMonde3(v.set(fig.v.x, 0, fig.v.z), v);
    for (let k = D.k; k < F.touches.length; k++) {
      const T = F.touches[k], te = T.t + (T.tient ?? 0);
      if (T.t >= u || D.feinte != null) break; // (une feinte de frappe : personne ne la touche)
      if (T.guide) { // (23/12) entre le pied et l'autre jambe : le chemin est écrit, depuis l'endroit où le pied l'a pris (sim/dribbles.js, guider)
        const n = T.guide[T.guide.length - 1][0], w = Math.min(u - T.t, n);
        if (t < T.t || !D.guide) { const l = capCourse(T.t), x = D.c * courbe(T.guide, w, 1), z = courbe(T.guide, w, 3); avancer(v, Math.max(0, T.t - t0), out); out.x += Math.cos(l) * x + Math.sin(l) * z; out.z += Math.cos(l) * z - Math.sin(l) * x; }
        else { guider(D, T, w, eG); versMonde3(out.set(eG.x, 0, eG.z), out); }
        if (T.pince) { duCorps(T.va[0], T.va[1], T.va[2], v); v.sub(out).setY(0).multiplyScalar(1 / Math.max(0.05, T.va[0] - T.t - n)); } else v.set(0, 0, 0); // (lâché, il roule vers la touche d'après)
        out.y = o.y0 + courbe(T.guide, w, 2) + fig.dy; t0 = T.t + w;
        if (w < n) return out;
        continue;
      }
      if (T.t > t) { duCorps(T.t, T.ici[0], T.ici[1], out); t0 = T.t; }
      vitesseApres(k, v2);
      const h = Math.max(0, Math.min(u, te) - t0);
      if (F.ctl && T.tient) {
        // (30/12) un contrôle : le pied cède, la balle ne garde qu'une part de sa vitesse d'arrivée, et s'amortit (sim/gestes.js, pasPrise). On la
        // croyait 20 cm plus loin vers lui qu'elle n'allait, et la jambe d'appui se posait dans son vrai chemin
        const K = D.tenu; if (K) versMonde3(vk.set(K.x0, 0, K.z0), vk); else { const mou = PRISES[D.type]?.mou ?? MOU; vk.copy(v2).addScaledVector(v, mou).addScaledVector(v2, -mou); }
        const s0 = (t0 - T.t) / T.tient, s1 = s0 + h / T.tient, e = (enfonce(Math.min(1, s1)) - enfonce(clamp(s0, 0, 1))) * T.tient;
        out.addScaledVector(v2, h).addScaledVector(vk, e).addScaledVector(v2, -e); v.copy(v2); t0 = Math.max(t0, Math.min(u, te));
        continue;
      }
      out.addScaledVector(v, 0.5 * h).addScaledVector(v2, 0.5 * h); v.copy(v2); t0 = Math.max(t0, Math.min(u, te));
    }
    avancer(v, Math.max(0, u - t0), out); out.y = o.y0 + o.rayon;
    return out;
  }
  /** Le ballon roule h s de plus, à la vitesse w. */
  function avancer(w, h, out) {
    const s = Math.hypot(w.x, w.z), h2 = Math.min(h, s / FROTTE);
    if (s > 0.01) out.addScaledVector(w, h2 - (0.5 * FROTTE * h2 * h2) / s);
  }

  /** La pose du pied P qui touche le ballon (centre c), pour le contact S. Remplit N (sans les vitesses). */
  function noeudContact(Z, P, S, c, dx, dz, u, N) {
    const semelle = S.T.surface === 'semelle', cap = capCorps(u);
    let s = null;
    if (semelle) {
      // le ballon roule sous la semelle : elle avance sur lui deux fois plus vite qu'il ne roule ; arrêté net, il glisse dessous
      const f = cap + P.sg * 6 * DEG, d = Z.mode === 'balle' ? (c.x - Z.c0.x) * Math.sin(f) + (c.z - Z.c0.z) * Math.cos(f) : 0;
      s = clamp(Z.s0 - d * Z.roule, 0.015, 0.185);
    }
    o.poseContact(P, S.T.surface, c, dx, dz, o.rayon, cap, but, semelle ? cap + P.sg * 6 * DEG : null, s);
    // (jamais plus loin que la jambe : le bassin descend de quelques centimètres, le pied s'arrête là)
    v.copy(but.A).sub(P.H); const lm = (P.lc + P.lt) * 0.995 + BAISSE, dd = v.length();
    // (22/12 : et de combien elle sera trop courte, la hanche là où elle sera au contact. Le bassin descend avant que le pied y soit :
    // il partait au moment du choc, la jambe déjà tendue à fond, et la balle arrivait dans le soulier ou à dix centimètres de lui)
    Z.manque = 0;
    if (Z.mode === 'air' && !F.tir) { duCorps(t, 0, 0, v3); duCorps(u, 0, 0, o0); Z.manque = Math.hypot(v.x - o0.x + v3.x, v.y, v.z - o0.z + v3.z) - (P.lc + P.lt) * 0.985; }
    Z.loin = Math.hypot(v.x, v.y + o.bassin, v.z) > P.lc + P.lt + 0.03; // (même fendu, il n'y est pas)
    if (Math.abs(u - t) < 0.02 && dd > lm) but.A.copy(P.H).addScaledVector(v, lm / dd);
    N.t = u; N.x = but.A.x; N.z = but.A.z; N.l = pres(but.lacet, cap); N.g = but.tangage;
    const h = o.bas(P, but.A, but.q) - o.y0; N.h = Math.max(0.008, h);
    // (23/12) glissé sous elle pour la lever, il ne passe pas sous l'herbe : il reste dessus, et il recule de ce qu'il prendrait à la balle
    // (vus du pied : le ballon, et vers où il s'en écarte)
    if (parDessous(S.T) && !S.T.pince) {
      v3.copy(c).sub(but.A); v3.y -= N.h - h; v3.applyQuaternion(qi.copy(but.q).conjugate()); v.set(dx, 0, dz).applyQuaternion(qi);
      const rec = sortie(v3.dot(P.f), v3.y, v3.dot(P.l) * P.sg, v.dot(P.f), v.y, v.dot(P.l) * P.sg, o.rayon); N.x -= dx * rec; N.z -= dz * rec;
    }
    return N;
  }

  /** Le pied quitte le sol, ou le ballon : la courbe part de la pose affichée, avec sa vitesse. */
  function decoller(Z, P, dt, neuf) {
    const n = Z.n0; o.lire(P, P.qOut, L);
    n.t = t - dt; n.x = P.out.x - P.hx; n.z = P.out.z - P.hz; n.h = Math.max(0, o.bas(P, P.out, P.qOut) - o.y0); n.g = L.tangage;
    // (31/12 : l'écart des deux jambes et celui du ballon, rendu/jambes.js, s'ajoutent encore après : comptés dans son départ, ils l'étaient deux fois)
    if (P.part) { n.x -= P.ecarte.x; n.z -= P.ecarte.z; n.h = Math.max(0, n.h - P.ecarte.y); }
    n.l = pres(L.lacet, capCorps(n.t));
    if (Z.mode === 'sol' && !neuf) { n.vx = n.vz = n.vl = 0; n.vh = 0.45; n.vg = 2.2; }
    else if (neuf) { n.vx = P.vb.x; n.vz = P.vb.z; n.vh = P.sol ? 0.45 : clamp(P.vb.y, -2.5, 2.5); n.vl = 0; n.vg = 0; }
    else { const q = Z.prec; n.vx = clamp(q.vx, -8, 8); n.vz = clamp(q.vz, -8, 8); n.vh = clamp(q.vh, -1.5, 2); n.vl = clamp(q.vl, -9, 9); n.vg = clamp(q.vg, -9, 9); }
    Z.mode = 'air'; Z.fige.length = 0; Z.ex = Z.ez = 0; Z.bord = Z.tour = Z.large = 0; P.sol = false; P.u = 0; P.tAir = 0; P.alpha = 0; P.petit = false;
  }

  /**
   * L'appui qui vient laisse passer le ballon : si le ballon, tel qu'il roulera pendant que ce pied sera posé, vient dans le soulier,
   * le pied se pose un peu plus loin (9 cm au plus, 24 dans un tacle debout). L'écart se fixe avant la pose.
   */
  function ecarter(Z, P, S, N) {
    if (F.tir) { aCote(Z, S, N); return; }
    if (D.perdu == null && (N.t - t > 0.045 || !Z.bord) && !envole(N.t)) {
      const fin = Math.min(S.t1, N.t + 0.42), besoin = Math.sqrt(Math.max(0, (o.rayon + 0.042) ** 2 - (o.rayon - 0.042) ** 2)) + 0.01;
      let pire = 0, px = 0, pz = 0;
      const l1 = S.A[5] == null ? null : pres(capCourse(Math.min(S.t1, F.duree)) + D.c * S.A[5] * DEG, capCorps(Math.min(S.t1, F.duree)));
      for (let u = N.t; u <= fin; u += 0.045) {
        ballonA(u, b);
        const l = (l1 == null ? N.l : N.l + (l1 - N.l) * lisse((u - N.t) / Math.max(0.05, S.t1 - N.t))) + P.eps, fx = Math.sin(l), fz = Math.cos(l);
        const s = clamp((b.x - N.x) * fx + (b.z - N.z) * fz, -0.045, 0.2), dx = N.x + fx * s - b.x, dz = N.z + fz * s - b.z, d = Math.hypot(dx, dz) || 1e-3;
        if (besoin - d > pire) { pire = besoin - d; px = dx / d; pz = dz / d; }
      }
      // (23/12 : un tacle debout dont la balle n'est pas partie, l'autre la tient de son côté : le pied reste contre elle, il se pose avant)
      const m = Math.min(pire, D.commande === 'recuperer' ? 0.24 : 0.09);
      const k = Z.bord ? 0.35 : 1; Z.bord = 1; // (d'un coup au départ du pas, puis en douceur)
      Z.ex += (px * m - Z.ex) * k; Z.ez += (pz * m - Z.ez) * k;
    }
    N.x += Z.ex; N.z += Z.ez;
  }

  /**
   * (22/12) L'appui d'une passe ou d'une frappe : la balle roule encore là où ce pied va se poser quand il descend. Il se pose à côté de
   * son chemin, du côté le plus proche (17 cm plus loin au plus), pas dans la trace qu'elle vient de quitter : il la traversait en
   * descendant. Le côté se choisit une fois, il ne change que s'il y gagne huit centimètres.
   */
  function aCote(Z, S, N) {
    if (D.perdu == null && D.feinte == null && N.t - t > 0.045) {
      const T = F.touches[0].t, R1 = o.rayon + 0.042, fx = Math.sin(N.l), fz = Math.cos(N.l);
      ballonA(N.t, b); const s = Math.hypot(v.x, v.z), nx = v.z / (s || 1), nz = -v.x / (s || 1); let g = 0, d = 0; // (ce qu'il faut vers la gauche de son chemin, vers la droite)
      if (s > 0.6) for (let u = Math.max(t, N.t - 0.09); u <= T; u += 0.015) {
        ballonA(u, b);
        const q = clamp((b.x - N.x) * fx + (b.z - N.z) * fz, -0.045, 0.2), dx = N.x + fx * q - b.x, dz = N.z + fz * q - b.z;
        const h = o.rayon - 0.042 - 1.8 * Math.max(0, N.t - u), besoin = R1 * R1 - h * h + 0.003, d2 = dx * dx + dz * dz;
        if (d2 < besoin) { const pr = dx * nx + dz * nz, r = Math.sqrt(pr * pr + besoin - d2); g = Math.max(g, r - pr); d = Math.max(d, r + pr); }
      }
      const k = Z.bord ? 0.35 : 1; // (d'un coup au départ du pas, puis en douceur)
      if (!Z.bord || (Z.bord > 0 ? g - d : d - g) > 0.08) Z.bord = g < d ? 1 : -1;
      const m = Z.bord * Math.min(Z.bord > 0 ? g : d, 0.17); Z.ex += (nx * m - Z.ex) * k; Z.ez += (nz * m - Z.ez) * k;
    }
    N.x += Z.ex; N.z += Z.ez;
  }

  // (22/12) les places essayées autour de celle de la fiche : là, puis trois cercles
  const PLACES = [[0, 0, 0]]; for (const r of [0.06, 0.12, 0.18]) for (let k = 0; k < 12; k++) PLACES.push([r * Math.cos((k * Math.PI) / 6), r * Math.sin((k * Math.PI) / 6), r]);
  const chX = new Float64Array(24), chZ = new Float64Array(24), chK = new Float64Array(24);
  /** Le chemin de la balle de l'instant u0 à u1 (chX, chZ), et où en est le pas qui se pose en uP (chK : 1, posé). Renvoie le nombre de points. */
  function chemin(u0, u1, uP) {
    const n = Math.min(24, Math.max(2, Math.ceil((u1 - u0) / 0.03) + 1));
    for (let i = 0; i < n; i++) { const u = u0 + ((u1 - u0) * i) / (n - 1); ballonA(u, b); chX[i] = b.x; chZ[i] = b.z; chK[i] = u >= uP ? 1 : clamp((u - t) / Math.max(0.02, uP - t), 0, 1); }
    return n;
  }
  /** Ce qu'un soulier (cheville x, z, lacet l) et son tibia prennent à la balle au pire du chemin (m). x0, z0 : d'où vient le pas. */
  function prend(n, x, z, l, x0 = x, z0 = z) {
    const fx = Math.sin(l), fz = Math.cos(l), R = o.rayon, R1 = Math.sqrt((R + 0.042) ** 2 - (R - 0.042) ** 2) + 0.012, R2 = R + 0.062; let pire = 0;
    for (let i = 0; i < n; i++) {
      const k = chK[i], dx = chX[i] - x0 - (x - x0) * k, dz = chZ[i] - z0 - (z - z0) * k, s = clamp(dx * fx + dz * fz, -0.045, 0.2);
      pire = Math.max(pire, R1 - Math.hypot(dx - fx * s, dz - fz * s), R2 - Math.hypot(dx - fx * 0.03, dz - fz * 0.03));
    }
    return pire;
  }
  /**
   * (22/12) Un contrôle : le pied qui se pose, l'appui ou celui qui vient de la prendre, laisse à la balle la place de passer, avant,
   * pendant et après le contact, le soulier comme le tibia. Il essaie sa place, puis tout autour (18 cm au plus), et garde la moins
   * gênante des plus proches, à portée de sa hanche et de son côté du corps. Il change d'avis en douceur.
   */
  function degager(Z, P, S, N) {
    if (D.perdu == null && N.t - t > 0.03) {
      const T = F.touches[0], tT = T.t + (T.tient ?? 0), passe = Z.role > 0 || N.t > tT, n = chemin(passe ? Math.max(t, tT + 0.02, N.t - 0.08) : Math.max(t, N.t - 0.03), Math.min(S.t1, N.t + 0.42, Math.max(F.duree, N.t) + 0.1), N.t);
      const w = Math.max(N.t, T.t); duCorps(w, Z.role * 0.09, 0, h0); duCorps(w, 0, 0, h1);
      const cap = capCourse(w), lx = D.c * Math.cos(cap) * Z.role, lz = -D.c * Math.sin(cap) * Z.role; // (vers son côté)
      let bon = Infinity, k0 = 0;
      for (let k = 0; k < PLACES.length; k++) {
        const q = PLACES[k], x = N.x + q[0], z = N.z + q[1], pr = prend(n, x, z, N.l, P.out.x, P.out.z);
        const loin = Math.max(0, Math.hypot(x - h0.x, z - h0.z) - PORTEE_APPUI), croise = Math.max(0, 0.02 - ((x - h1.x) * lx + (z - h1.z) * lz));
        const cout = (q[2] / 0.11) ** 2 + (pr / 0.022) ** 2 + (loin / 0.04) ** 2 + (croise / 0.05) ** 2 - (Z.bord === k + 1 ? 0.5 : 0);
        if (cout < bon) { bon = cout; k0 = k; }
      }
      // (30/12, lot 51) à la fin du pas il ne change plus de place : le changement se fait en douceur, et coupé en route il posait le pied entre deux
      // bonnes places, dans la balle (7 cm, une passe forte venue de côté)
      if (Z.bord && N.t - t < 0.1) k0 = Z.bord - 1;
      const k = Z.bord ? 0.35 : 1; Z.bord = k0 + 1; // (d'un coup au départ du pas, puis en douceur)
      Z.ex += (PLACES[k0][0] - Z.ex) * k; Z.ez += (PLACES[k0][1] - Z.ez) * k;
    }
    N.x += Z.ex; N.z += Z.ez;
  }
  /**
   * Un contrôle, sur un pied déjà posé, dans les jambes de la balle : il a le temps, il refait un petit pas à côté de son chemin (l'autre
   * porte en attendant, puis va la chercher). C'est ce que fait un joueur qui voit venir la passe.
   */
  function replacer(i) {
    const Z = etats[i], P = o.pieds[i], A = etats[1 - i], T = F.touches[0].t, S = Z.fil[Z.i];
    if (Z.mode !== 'sol' || A.mode !== 'sol' || !S?.sol || T - t < 0.17) return;
    chK.fill(1); const n = chemin(t + 0.05, Math.min(S.t1, T + 0.3), t);
    if (prend(n, P.x, P.z, P.lacet) < 0.035) return;
    const tp = Math.min(T - 0.075, t + 0.17);
    Z.fil = Z.fil.slice(); Z.fil[Z.i] = { ...S, t0: tp, monde: [P.x, P.z] };
    const B = A.fil[A.i]; if (B?.sol && B.t1 < tp) { A.fil = A.fil.slice(); A.fil[A.i] = { ...B, t1: tp }; }
    Z.pose = 0; decoller(Z, P, 0, true);
  }

  /**
   * L'appui S, posé en p à l'instant u, reste à portée de jambe tout le temps où il porte : la fiche est écrite pour une allure ;
   * à l'arrêt, le corps ne vient pas au-dessus d'un pied posé loin devant. On le rapproche du milieu du chemin de sa hanche.
   */
  function rapprocher(Z, S, u, p) {
    duCorps(u, Z.role * 0.09, 0, h0); duCorps(Math.min(S.t1, u + 0.36, F.ctl ? Infinity : F.duree), Z.role * 0.09, 0, h1); // (un contrôle : son trajet est écrit au-delà)
    const chemin = Math.hypot(h1.x - h0.x, h1.z - h0.z) / 2, mx = (h0.x + h1.x) / 2, mz = (h0.z + h1.z) / 2, d = Math.hypot(p.x - mx, p.z - mz);
    const k = Math.min(1, Math.max(0.14, Math.sqrt(Math.max(0, PORTEE * PORTEE - chemin * chemin))) / (d || 1));
    p.x = mx + (p.x - mx) * k; p.z = mz + (p.z - mz) * k;
  }

  /** Un coup de pied : l'appui, à portée de sa hanche quand il se pose, et surtout au contact. */
  function aPortee(Z, u, p) {
    for (const w of [u, F.touches[0].t]) {
      if (w < u) continue;
      duCorps(w, Z.role * 0.09, 0, h0); const d = Math.hypot(p.x - h0.x, p.z - h0.z);
      if (d > PORTEE_APPUI) { p.x = h0.x + (p.x - h0.x) * PORTEE_APPUI / d; p.z = h0.z + (p.z - h0.z) * PORTEE_APPUI / d; }
    }
  }

  /**
   * Un coup de pied, sur un pied déjà posé (« garde ») : la simulation ne connaît que la foulée, pas l'endroit exact de ce pied. S'il
   * sera hors de portée au contact (il vient de se tourner, de toucher la balle, le corps s'en va), il refait un pas, vif, à côté de
   * la balle, pendant que l'autre porte. Rend vrai s'il part.
   */
  function repas(Z, P, dt) {
    const T = F.touches[0].t, S = Z.fil[0]; duCorps(T, Z.role * 0.09, 0, h0);
    if (P.sol && (Math.hypot(P.x - h0.x, P.z - h0.z) < PORTEE_APPUI + 0.03 || T - t < 0.15)) return false;
    const tp = Math.max(t + (P.sol ? 0.1 : 0.05), Math.min(T - 0.08, t + (P.sol ? 0.2 : 0.085)));
    Z.fil = Z.fil.slice(); Z.fil[0] = { ...S, t0: tp, A: [tp, S.t1, S.A[2], S.A[3], S.A[4], 0, T] }; Z.i = 0; Z.pose = 0;
    Z.mode = P.sol ? 'sol' : 'air'; decoller(Z, P, dt, true);
    return true;
  }

  /**
   * (26/12) L'appui d'une passe ou d'une frappe, encore haut quand le geste commence, ou qui monte : il lui faut le temps de redescendre
   * (il tombait de 30 cm en une image). Il se pose plus tard que la fiche ne le dit, jamais après le contact.
   */
  function descendre(Z, S) {
    if (!F.tir) {
      // (31/12) la fiche d'un geste, ou d'un contrôle récrit : lui aussi a le temps de redescendre, et d'aller là où il se pose
      // (vu du corps, qui avance : en plein sprint, le pied fait deux mètres dans l'herbe, un seul autour de sa hanche)
      // et depuis là où il est : la fiche d'un contrôle se récrit pendant qu'il est en route (relire)
      const n = Z.prec.t > Math.max(0, Z.n0.t) + 1e-6 && t - Z.prec.t < 0.05 ? Z.prec : Z.n0, a = 160, v = Math.max(0, n.vh), h = Math.max(0, n.h);
      const N = viserFin(Z, o.pieds[etats.indexOf(Z)], S), bas = (4 * v + Math.sqrt(16 * v * v + 24 * a * h)) / (2 * a);
      duCorps(t, 0, 0, h0); duCorps(Math.max(S.t0, t + bas), 0, 0, h1); const d = Math.hypot(N.x - n.x - (h1.x - h0.x), N.z - n.z - (h1.z - h0.z));
      const tp = Math.min(t + Math.max(bas, d / 7.5), S.t1 - 0.05); if (tp > Math.max(S.t0, Z.pose)) Z.pose = tp;
      return;
    }
    if (Z.role > 0) return;
    const n = Z.n0, a = 200, v = Math.max(0, n.vh), h = Math.max(0, n.h), vaut = (4 * v + Math.sqrt(16 * v * v + 24 * a * h)) / (2 * a);
    const tp = Math.min(t + vaut, F.touches[0].t - 0.04, S.t1 - 0.1); if (tp > Math.max(S.t0, Z.pose)) Z.pose = tp;
  }
  /** (26/12) Jusqu'à quand un pied posé là peut porter et pousser : sa hanche n'est pas trop loin devant lui (u0 : dès quand il porte ; fin : au plus tard). */
  function porteJusque(role, x, z, u0, fin) {
    let u = u0;
    for (; u < fin; u += 0.01) {
      duCorps(u, role * 0.09, 0, h0); duCorps(u + 0.02, role * 0.09, 0, h1); const dx = h0.x - x, dz = h0.z - z;
      if (dx * dx + dz * dz > POUSSE * POUSSE && dx * (h1.x - h0.x) + dz * (h1.z - h0.z) > 0) break;
    }
    return Math.min(u, fin);
  }
  /** (26/12) De P.out à (x, z), posé de tp à fin : ce pied ne rencontre pas la balle (h : la hauteur de sa semelle ; fx, fz : sa pointe). Il peut la frôler : la jambe s'écarte (rendu/jambes.js, degager). */
  function libre(P, x, z, h, tp, fin, fx, fz) {
    for (let k = 0; k <= 6; k++) {
      const w = Math.min(1, k / 4), u = k < 5 ? t + (tp - t) * w : tp + ((fin - tp) * (k - 4)) / 2, px = P.out.x + (x - P.out.x) * w, pz = P.out.z + (z - P.out.z) * w, hu = h * (1 - w * w) + 0.042 - o.rayon;
      ballonA(u, b); const q = clamp((b.x - px) * fx + (b.z - pz) * fz, -0.045, 0.2), dx = px + fx * q - b.x, dz = pz + fz * q - b.z;
      if (dx * dx + dz * dz < (o.rayon + 0.005) ** 2 - hu * hu) return false;
    }
    return true;
  }
  /**
   * (26/12) Le pied qui va frapper allait se poser quand le geste commence : il finit son pas, il pousse, puis il part derrière. Il passait
   * à huit centimètres de l'herbe sans la toucher : une fois sur trois, le joueur planait un quart de seconde avant sa frappe.
   */
  function elan(Z, P, dt) {
    const S = Z.fil[0], h = Math.max(0, o.bas(P, P.out, P.qOut) - o.y0), vh = clamp(P.vb.y, 0, 1), a = 120;
    if (!S?.sol || h > 0.26 + 0.02 * clamp(-P.vb.y, 0, 3)) return false; // (31/12 : plus haut s'il redescend vite, il y sera)
    const vol = clamp((4 * vh + Math.sqrt(16 * vh * vh + 24 * a * h)) / (2 * a), 0.03, 0.13), tp = t + vol, T = F.touches[0].t, fin = T - clamp(T * 0.5, ARMER[0], ARMER[1]);
    const l = capCorps(tp) + P.eps, fx = Math.sin(l), fz = Math.cos(l), x0 = P.out.x + P.vb.x * vol * 0.5, z0 = P.out.z + P.vb.z * vol * 0.5;
    // (31/12) posé là, sa hanche serait parfois déjà trop loin devant : ce pas était perdu, il planait. Il se pose un peu plus en avant, là où il va
    duCorps(tp, Z.role * 0.09, 0, h0); duCorps(tp + 0.02, Z.role * 0.09, 0, h1); const dx = h1.x - h0.x, dz = h1.z - h0.z, pas = 0.06 / (Math.hypot(dx, dz) || 1);
    let x = 0, z = 0, t1 = tp;
    for (let k = 0; k <= AVANT && t1 - tp < 0.06; k++) {
      const xk = x0 + k * pas * dx, zk = z0 + k * pas * dz, q = PLACES.find((c) => libre(P, xk + c[0], zk + c[1], h, tp, fin, fx, fz)); if (!q) break; // (la balle est sous lui)
      const tk = porteJusque(Z.role, xk + q[0], zk + q[1], tp, fin); if (tk > t1) { t1 = tk; x = xk + q[0]; z = zk + q[1]; }
    }
    if (t1 - tp < 0.04) return false;
    Z.fil = Z.fil.slice(); Z.fil[0] = { ...S, t0: tp, t1, monde: [x, z], elan: true }; Z.mode = 'air'; decoller(Z, P, dt, true); Z.n0.vh = Math.min(Z.n0.vh, 1);
    return true;
  }
  /** (26/12) L'appui est déjà dans l'herbe, et la fiche le veut plus loin : il finit de pousser, puis il fait ce pas. Il s'en arrachait à la première image, à peine posé. */
  function pousser(Z, P) {
    const t1 = porteJusque(Z.role, P.x, P.z, t, Z.fil[Z.i].t0 - REFAIRE); if (t1 - t < 0.012) return false;
    Z.fil = Z.fil.slice(); Z.fil.splice(Z.i, 0, { sol: true, t0: t, t1, A: [t, t1, Z.role * 0.1, 0, 0], T: null, k: -1 });
    Z.mode = 'sol'; Z.pose = t; Z.l0 = pres(P.lacet, capCorps(t));
    return true;
  }
  /** Quand ce pied portera-t-il ? */
  function porteA(Z) {
    if (Z.mode === 'sol') return t;
    for (let k = Z.i; k < Z.fil.length; k++) if (Z.fil[k].sol) return Math.max(Z.fil[k].t0, k === Z.i ? Z.pose : 0);
    return Infinity;
  }
  /**
   * Il vient de quitter le sol, et la fiche ne remet de pied dans l'herbe que bien plus tard (la foulée l'a pris au bout de son
   * appui) : un corps ne plane pas, il rebondit sur ce pied, un petit saut d'appui, et repart. `vite` : dans combien de temps il se repose.
   */
  function rebondir(i, vite = 0.13) {
    const Z = etats[i], A = etats[1 - i], S = Z.fil[Z.i];
    if (!S || !A.fil || A.mode === 'sol' || Math.min(porteA(Z), porteA(A)) - t < VOL) return;
    const t0 = t + vite, t1 = Math.min(t0 + 0.17, S.t0 - 0.15);
    if (t1 - t0 < 0.05) return;
    Z.fil = Z.fil.slice(); Z.fil.splice(Z.i, 0, { sol: true, t0, t1, A: [t0, t1, Z.role * 0.1, 0, 0], T: null, k: -1 });
  }

  /** Le contact S, à l'instant u : où sera le centre du ballon (b), vers où il part (Z.dx, Z.dz) et à quelle vitesse (v2). */
  function auContact(Z, P, S, u) {
    const T = S.T; let dx, dz;
    if (T.pince) { // (30/12) serré entre les deux pieds : chacun le pousse vers l'autre, d'un bout à l'autre du saut
      if (D.dit === S.k && fig.ct) versMonde3(b.set(fig.ct.x, fig.ct.y + fig.dy, fig.ct.z), b); else ballonA(u, b);
      const l = capCourse(u), s = -Z.role * D.c; Z.dx = Math.cos(l) * s; Z.dz = -Math.sin(l) * s; return;
    }
    if (D.dit === S.k && fig.ct) {
      // annoncé (ou déjà joué : l'image affichée a un pas ou deux de retard) : la simulation suit le ballon, l'endroit est exact
      const c = fig.ct; versMonde3(b.set(c.x, c.y + fig.dy, c.z), b); versMonde3(v2.set(c.dx, 0, c.dz), v2); dx = v2.x; dz = v2.z;
      versMonde3(v2.set(c.vx, 0, c.vz), v2);
      // (la vitesse du pied le long de ce choc : la balle part un quart plus vite que lui ; celle qui arrive à sa rencontre l'aide)
      if (F.tir && t < u) { versMonde3(v.set(fig.v.x, 0, fig.v.z), v); Z.vp = Math.max(0, Math.max(D.vb ?? 0, v2.length()) + 0.3 * (v.x * dx + v.z * dz)) / 1.25; }
    } else {
      ballonA(u, b); const vx = v.x, vz = v.z; vitesseApres(S.k, v2);
      if (F.air) b.y = o.y0 + D.y + fig.dy; else if (T.y) b.y = o.y0 + T.y + fig.dy;
      if (parDessous(T)) { const l = v2.length() || 1; Z.dx = v2.x / l; Z.dz = v2.z / l; return; } // (pris par-dessous)
      if (D.type === 'volee') { duCorps(u, 0, 0, v3); duCorps(u, 0, 1, v); Z.dx = v.x - v3.x; Z.dz = v.z - v3.z; return; } // (prise par-dessous, face à elle)
      const l = Math.hypot(v2.x - vx, v2.z - vz) || 1; dx = (v2.x - vx) / l; dz = (v2.z - vz) / l;
    }
    // (30/12) le talon qui le laisse à l'autre pied est devant lui, à peine de son côté : à petite allure la balle roule déjà au pas, et ce que la
    // touche y change ne dit plus où il est (il passait de l'autre côté du ballon, et la cuisse tournait de 48° en une image pour en revenir)
    if (T.surface === 'talon' && !F.tir) {
      const l = capCourse(u), fx = Math.sin(l), fz = Math.cos(l), q = D.c * (T.pied === 'S' ? -0.5 : 0.5);
      if (dx * fx + dz * fz > -0.866) { dx = -0.866 * fx + q * fz; dz = -0.866 * fz - q * fx; }
    }
    // (le ballon n'est plus là : le pied fait quand même son geste, là où il devait être)
    if (D.perdu != null || Math.hypot(b.x - P.H.x, b.z - P.H.z) > (F.portee ?? 1.25)) { o0.copy(v2); duCorps(u, T.ici[0], T.ici[1], b).setY(F.air ? o.y0 + D.y + fig.dy : o.y0 + o.rayon); v2.copy(o0); }
    Z.dx = dx; Z.dz = dz;
  }

  /** Le bout de la courbe : l'appui ou le contact qui vient. */
  function viserFin(Z, P, S) {
    const N = Z.fin;
    if (S.sol) {
      const A = S.A, u = Math.max(S.t0, Z.pose);
      if (S.monde) a.set(S.monde[0], 0, S.monde[1]);
      else if (A[8] === 'balle') { ballonA(A[6], a); const l = capCourse(A[6]), x = D.c * A[2]; a.x += Math.cos(l) * x + Math.sin(l) * A[3]; a.z += Math.cos(l) * A[3] - Math.sin(l) * x; }
      else duCorps(A[6] ?? u, A[2], A[3], a);
      if (A[8] === 'balle') { /* (23/12) planté juste devant elle, le talon contre elle : ni rapproché, ni écarté */ } else if (!F.tir) rapprocher(Z, S, u, a); else if (!S.elan) aPortee(Z, u, a);
      N.t = u; N.x = a.x; N.z = a.z; N.h = 0; N.l = pres(capCourse(u) + D.c * A[4] * DEG, capCorps(u)); N.g = ((A[7] ?? A[3]) > 0.24 ? -7 : 8) * DEG;
      N.vx = N.vz = N.vl = 0; N.vh = -0.55; N.vg = 0;
      if (F.air || A[8] === 'balle' || S.elan) return N; // (elle passe au-dessus ; un pas d'élan se pose derrière elle)
      if (F.ctl) degager(Z, P, S, N); else ecarter(Z, P, S, N);
      return N;
    }
    const T = S.T, u = Math.max(S.t0, t + 0.004), dx0 = Z.dx, dz0 = Z.dz, memes = Z.visD === D && Z.visK === S.k;
    auContact(Z, P, S, u); Z.visD = D; Z.visK = S.k; // (la fiche se récrit : la même touche, pas le même objet)
    if (memes && S.t0 - t < SANS_SAUT.decide && D.dit === S.k && !T.pince && !F.tir) {
      // (31/12) si près du contact, il ne passe plus de l'autre côté de la balle : il la touche d'où il arrivait
      const dW = Math.max(0, t - Z.tv), q = SANS_SAUT.vire * dW, a0 = Math.atan2(dx0, dz0), a1 = a0 + clamp(pres(Math.atan2(Z.dx, Z.dz), a0) - a0, -q, q), m = SANS_SAUT.force * dW, ex = v2.x - Z.ax, ez = v2.z - Z.az, e = Math.hypot(ex, ez), k = e > m ? m / e : 1;
      Z.dx = Math.sin(a1); Z.dz = Math.cos(a1); v2.x = Z.ax + ex * k; v2.z = Z.az + ez * k;
    }
    Z.tv = t; Z.ax = v2.x; Z.az = v2.z;
    const dx = Z.dx, dz = Z.dz, ax = v2.x, az = v2.z;
    Z.s0 = 0.125;
    noeudContact(Z, P, S, b, dx, dz, u, N);
    if (T.surface === 'semelle') { versMonde3(v.set(fig.v.x, 0, fig.v.z), v); N.vx = v.x * 0.8; N.vz = v.z * 0.8; N.vh = -0.5; } // elle se pose dessus, à sa vitesse
    else { N.vx = ax * 0.85; N.vz = az * 0.85; N.vh = F.air ? -0.7 : parDessous(T) ? 1.2 : 0; } // (en l'air : il redescend déjà avec elle ; pour la lever, il monte)
    N.vl = N.vg = 0;
    return N;
  }

  /**
   * (31/12) Le chemin d'un pied en l'air est refait à chaque image, jusqu'à une fin qui peut changer d'un coup : il change de direction au stick juste avant
   * de toucher la balle, le contrôle se récrit, la balle est déviée. Le pied sautait alors sur le nouveau chemin, jusqu'à 36 cm en une image. Ce que la
   * nouvelle courbe (val : la voie c à l'instant u) donnait aux deux images d'avant dit de combien elle a sauté, et à quelle vitesse ; cet écart s'efface
   * jusqu'au bout du pas (fin), sans dépasser SANS_SAUT.vite. Q5 : x, z, lacet, hauteur, tangage ; ce qu'on lit, puis ce qu'on montre.
   */
  function raccorder(Z, cle, val, fin) {
    const R = (Z.rac ??= { cle: -1, t: 0, t0: 0, n: 0, a: new Float64Array(5), b: new Float64Array(5), o: new Float64Array(5) }), W = R.t, dW = t - W;
    if (R.cle !== cle || !(dW > 0) || dW > 0.05) R.n = 0;
    const r = Math.max(fin - W, 1e-3), u = Math.min(1, dW / r), m = 1 - u;
    for (let c = 0; c < 5; c++) {
      let q = 0;
      if (R.n > 0) {
        const o = R.a[c] - val(c, W), v = R.n > 1 ? (o - (R.b[c] - val(c, R.t0))) / (W - R.t0) : 0, lim = (c === 2 || c === 4 ? SANS_SAUT.tourne : SANS_SAUT.vite) * dW;
        q = o + clamp((1 + 2 * u) * m * m * o + u * m * m * r * v - o, -lim, lim);
      }
      R.o[c] = q; Q5[c] += q;
    }
    R.b.set(R.a); R.t0 = R.t; R.a.set(Q5); R.t = t; R.cle = cle; R.n++;
  }
  /** Au contact, ce qu'il en reste : il finit d'arriver, il ne saute pas les derniers centimètres. */
  function finirDArriver(Z) {
    const R = Z.rac, dW = R ? t - R.t : 0; if (!R || !R.n || !(dW > 0) || dW > 0.05) { if (R) R.n = 0; return; }
    for (let c = 0; c < 5; c++) { const lim = (c === 2 || c === 4 ? SANS_SAUT.tourne : SANS_SAUT.vite) * dW; R.o[c] = Math.sign(R.o[c]) * Math.max(0, Math.abs(R.o[c]) - lim); Q5[c] += R.o[c]; }
    R.a.set(Q5); R.t = t;
  }

  /** Un pied en l'air, à l'instant t, sur la courbe qui passe par les points de la fiche. */
  function enLAir(Z, P, S, dt) {
    const n0 = Z.n0, fin = viserFin(Z, P, S);
    let n = 0;
    const mettre = (tt, x, z, l) => { T_[n] = tt; Xs[n] = x; Zs[n] = z; Ls[n] = l; n++; };
    let nh = 0; const hauteur = (tt, h) => { TH[nh] = tt; Hs[nh++] = h; };
    let ng = 0; const tangage = (tt, g) => { TG[ng] = tt; Gs[ng++] = g; };
    mettre(n0.t, n0.x, n0.z, n0.l); hauteur(n0.t, n0.h); tangage(n0.t, n0.g);
    let passe = 0;
    for (let k = 0; k < Z.passages.length; k++) {
      const p = Z.passages[k];
      if (p[0] < n0.t + 0.018 || p[0] > fin.t - 0.018) continue;
      const Q = (Z.fige[k] ??= { x: 0, z: 0, l: 0 });
      if (p[0] > t - dt * 0.5 || Q.l === 0) {
        // (le passage est devant : il suit le ballon ; derrière, il ne bouge plus)
        const cap = capCourse(p[0]), sn = Math.sin(cap), cs = Math.cos(cap), x = D.c * p[1];
        if (p[4] === 'balle' && D.perdu == null) { ballonA(p[0], a); a.x += cs * x + sn * p[2]; a.z += -sn * x + cs * p[2]; }
        else duCorps(p[0], p[1], p[2] + (p[4] === 'balle' ? 0.4 : 0), a);
        Q.x = a.x; Q.z = a.z; Q.l = pres(cap + D.c * (p[5] ?? 0) * DEG, capCorps(p[0]));
      }
      mettre(p[0], Q.x, Q.z, Q.l); hauteur(p[0], p[3]); tangage(p[0], (p[6] ?? 10) * DEG); passe++;
    }
    const d = Math.hypot(fin.x - n0.x, fin.z - n0.z), T = fin.t - n0.t;
    if (!passe) {
      // sans passage écrit : il se lève d'autant plus qu'il va loin, la pointe pend, puis se redresse pour se poser
      // (26/12 : le dernier pas avant une passe ou une frappe reste bas s'il est vif, et un pied qui descendait déjà, ou qui vient de haut, ne remonte pas)
      let leve = clamp(0.05 + 0.1 * d, 0.055, 0.17); if (F.tir) leve = Math.min(leve, 6 * T * T) * clamp(1 + n0.vh / 0.8, 0, 1) * clamp(1 - n0.h / 0.4, 0.15, 1);
      const hm = Math.max(n0.h, fin.h) * 0.55 + leve;
      if (T > 0.07) { if (Math.min(n0.h, fin.h) < 0.12) hauteur(n0.t + 0.44 * T, hm); tangage(n0.t + 0.38 * T, clamp(14 + 24 * d, 14, 34) * DEG); }
    }
    mettre(fin.t, fin.x, fin.z, fin.l); hauteur(fin.t, fin.h); tangage(fin.t, fin.g);
    // (les vitesses des bouts ne dépassent pas ce que la courbe peut rendre dans le temps qu'elle a)
    let x = spline(n, T_, Xs, n0.vx, fin.vx, t), z = spline(n, T_, Zs, n0.vz, fin.vz, t), l = spline(n, T_, Ls, n0.vl, fin.vl, t);
    // (26/12 : son élan ne l'emmène pas plus de cinq centimètres au-dessus de là où il était ; un talon de sprinteur montait jusqu'à la hanche)
    const vh0 = F.tir && Z.role < 0 ? Math.min(n0.vh, 0.34 / Math.max(0.05, T)) : n0.vh;
    let h = Math.max(0, spline(nh, TH, Hs, vh0, fin.vh, t)), g = spline(ng, TG, Gs, n0.vg, fin.vg, t);
    const val = (c, u) => (c === 0 ? spline(n, T_, Xs, n0.vx, fin.vx, u) : c === 1 ? spline(n, T_, Zs, n0.vz, fin.vz, u) : c === 2 ? spline(n, T_, Ls, n0.vl, fin.vl, u) : c === 3 ? Math.max(0, spline(nh, TH, Hs, vh0, fin.vh, u)) : spline(ng, TG, Gs, n0.vg, fin.vg, u));
    Q5[0] = x; Q5[1] = z; Q5[2] = l; Q5[3] = h; Q5[4] = g; raccorder(Z, n0.t, val, fin.t);
    x = Q5[0]; z = Q5[1]; l = Q5[2]; h = Math.max(0, Q5[3]); g = Q5[4];
    if (F.tir && S.sol && Z.role < 0 && !passe && d > 0.08 && T > 0.05 && D.perdu == null) {
      // (26/12) L'appui d'un coup de pied qui va se poser de l'autre côté de la balle : il en fait le tour. Il allait tout droit, et elle le
      // repoussait de 20 cm en une image. Le côté se choisit une fois.
      const ux = (fin.x - n0.x) / d, uz = (fin.z - n0.z) / d;
      if (fin.t - t > 0.03) {
        let a1 = 0, a2 = 0;
        for (let k = 1; k < 10; k++) {
          const w = k / 10, u = n0.t + w * T; if (u < t - 0.02) continue;
          const xu = spline(n, T_, Xs, n0.vx, fin.vx, u), zu = spline(n, T_, Zs, n0.vz, fin.vz, u), lu1 = spline(n, T_, Ls, n0.vl, fin.vl, u) + P.eps, hu = Math.max(0, spline(nh, TH, Hs, vh0, fin.vh, u)) + 0.042 - o.rayon;
          const r2 = (o.rayon + 0.052) ** 2 - hu * hu; if (r2 <= 0) continue;
          ballonA(u, b); const fx = Math.sin(lu1), fz = Math.cos(lu1), q = clamp((b.x - xu) * fx + (b.z - zu) * fz, -0.045, 0.2), dx = xu + fx * q - b.x, dz = zu + fz * q - b.z, d2 = dx * dx + dz * dz;
          if (d2 < r2) { const pr = dx * uz - dz * ux, r = Math.sqrt(pr * pr + r2 - d2), cl = Math.max(0.25, 16 * w * w * (1 - w) * (1 - w)); a1 = Math.max(a1, (r - pr) / cl); a2 = Math.max(a2, (r + pr) / cl); }
        }
        if (!Z.tour && a1 + a2 > 0) Z.tour = a1 < a2 ? 1 : -1;
        const m = Z.tour * Math.min(Z.tour > 0 ? a1 : a2, 0.3); Z.large += (m - Z.large) * (Z.large === 0 ? 1 : 1 - Math.exp(-26 * dt));
      }
      const w = clamp((t - n0.t) / T, 0, 1), cl = 16 * w * w * (1 - w) * (1 - w); x += uz * Z.large * cl; z -= ux * Z.large * cl;
    }
    poser(P, x, z, h, l, g);
    // (22/12) un genou ne se plie pas à plus de 140° : le talon qui passe sous la fesse passe plus bas. Au sprint, il frôlait la hanche, et
    // la cuisse tournait de 48° en une image
    const dh = Math.hypot(P.out.x - P.H.x, P.out.z - P.H.z); if (dh < PLI) P.out.y = Math.min(P.out.y, P.H.y - Math.sqrt(PLI * PLI - dh * dh));
  }
  /** Le pied à cet endroit : sa cheville (x, z), la semelle à h de l'herbe, son lacet et son tangage. */
  function poser(P, x, z, h, l, g) {
    P.lv = l; P.tv = g; P.lc0 = l; P.tc0 = g;
    o.orienter(P, l, g, P.qOut); P.out.set(x, 0, z); P.out.y = o.y0 + h - o.bas(P, P.out, P.qOut);
  }

  // ── la jambe qui frappe (rendu/frappes.js) ──
  const frappe = creerJambeTir({
    capCorps: (u) => capCorps(u), duCorps: (u, x, z, out) => duCorps(u, x, z, out),
    vitesseCorps(u, out) { duCorps(u - 0.01, 0, 0, h0); return duCorps(u + 0.01, 0, 0, out).sub(h0).multiplyScalar(50); },
    /** (22/12) La pose du corps (rendu/frappes.js, creerCorpsTir) : ce que le bassin a encore à descendre d'ici le contact (m) ; et ce que la jambe lui demande en plus. */
    descend: () => (fig.hc ?? 0) - (fig.hn ?? fig.hc ?? 0), asseoir(y) { fig.assise = y; },
    /** Le ballon au contact : son centre (E.c), la direction où il part (E.dx, E.dz). */
    contactA(i, u, E) { const Z = etats[i]; auContact(Z, o.pieds[i], Z.touche, u); E.c.copy(b); E.dx = Z.dx; E.dz = Z.dz; E.vp = Z.vp ?? null; E.vb = D.dit === Z.touche.k && fig.ct ? Math.hypot(fig.ct.vx, fig.ct.vz) : null; },
  });
  /** Elle quitte l'herbe à son heure (plus tôt si le corps s'en va trop loin), puis tout le geste est à elle, jusqu'au bout de la fiche. */
  function partir(i, dt) {
    o.rendreEcart(o.pieds[i]); // (31/12) il part de là où on le voit
    const Z = etats[i], P = o.pieds[i], t0 = Math.max(-0.02, t - dt);
    P.sol = false; P.u = 0; P.tAir = 0; P.alpha = 0; P.petit = false; Z.mode = 'tir'; Z.i = Z.fil.length - 1; Z.ex = Z.ez = 0;
    frappe.partir(i, P, F, t0, F.touches[0].t, o);
  }
  /**
   * (26/12) Le corps a tourné de plus de 45° au-dessus d'un pied posé : ce pied pivote avec lui, sur l'avant de la semelle, et il y reste.
   * Sur un piqué ou un centre donné en se retournant, le pied d'appui regardait à 150° de son genou.
   */
  function pivoter(Z, P, reste) {
    const tw = P.lc0 - pres(capCorps(t), P.lc0), trop = Math.abs(tw) - PIVOTE; if (!(trop > 0)) return;
    P.lc0 -= Math.sign(tw) * trop; if (reste) Z.l0 = P.lc0;
  }
  function piedTir(i, dt) {
    const Z = etats[i], P = o.pieds[i], T = F.touches[0].t;
    P.veutTouche = false; P.wC = 0; Z.contact = null;
    if (Z.mode === 'sol') {
      const S = Z.fil[0], ec = Math.hypot(P.H.x - P.x, P.H.z - P.z), loin = P.manque2 > (ec > Z.ec ? 0.045 : 0.1); Z.ec = ec;
      if (t < S.t1 && !(loin && t > Z.pose + 0.03)) {
        P.lc0 = Z.l0; pivoter(Z, P, true); const r = Math.min(0.1, 0.6 * Math.max(0.02, S.t1 - Z.pose)); P.tc0 = Math.max(P.alpha, DEROULE * lisse((t - (S.t1 - r)) / r));
        return;
      }
      partir(i, dt);
    }
    frappe.maj(i, P, F, t, T, o);
    if (Math.abs(t - T) < 0.14) {
      const c = C[i]; c.pied = i; c.tau = Math.max(0, T - t); c.surface = F.touches[0].surface; c.d.set(Z.dx, 0, Z.dz); c.b.copy(frappe.etats[i].c);
      Z.contact = c; P.veutTouche = t < T;
    }
  }

  /** (22/12) Un contrôle, récrit au contact (sim/controles.js, ecrirePas) : chaque pied finit ce qu'il fait, et lit la suite neuve. */
  function relire(Z, P, dt) {
    const S = Z.fil[Z.i], L = filDe(F, Z.role > 0 ? 'S' : 'O');
    let k = L.findIndex((x) => (S.sol ? x.A === S.A : x.k === S.k && !x.sol)); const suit = k < 0;
    if (suit) k = L.findIndex((x) => x.sol && x.t1 > t + 0.02);
    Z.fil = L; Z.i = k < 0 ? L.length - 1 : k;
    if (Z.mode === 'sol') { Z.l0 = pres(P.lacet, capCorps(t)); Z.pose = t; } // (il pivote de là où il en est)
    else if (Z.mode === 'air' && suit) decoller(Z, P, dt, false); // (il va ailleurs : la courbe repart de sa pose, avec sa vitesse)
    if (Z.mode === 'air' && Z.fil[Z.i].sol) { Z.pose = 0; descendre(Z, Z.fil[Z.i]); } // (31/12 : l'appui récrit a peut-être déjà commencé ; il tombait dans l'herbe de 30 cm en une image)
  }

  function pied(i, dt) {
    const Z = etats[i], P = o.pieds[i];
    if (F.tir && Z.role === 1 && !Z.retenu && Z.mode !== 'air') { // (en l'air : il finit son pas d'élan)
      if (D.feinte == null || t < D.feinte || Z.mode !== 'tir') { piedTir(i, dt); return; }
      // (22/12) la feinte : la jambe se retient, le pied redescend à côté de la balle, du côté libre, et se pose, un pas
      const T = F.touches[0], u = Math.max(t + 0.1, T.t + 0.07);
      Z.fil = [{ sol: true, t0: u, t1: Infinity, A: [u, Infinity, T.ici[0] + 0.2, T.ici[1] - 0.04, 4, 0, T.t], T: null, k: -1 }];
      Z.i = 0; Z.pose = 0; Z.retenu = true; Z.contact = null; decoller(Z, P, dt, true);
    }
    // ce qui a changé depuis l'image d'avant (un pied très rapide peut passer deux étapes)
    for (let tours = 0; tours < 4; tours++) {
      const fil = Z.fil, S = fil[Z.i];
      if (Z.mode === 'sol') {
        // il part à l'heure ; plus tôt si le corps s'en va déjà trop loin (il arrive sur lui : la jambe est tendue, elle attend)
        const ec = Math.hypot(P.H.x - P.x, P.H.z - P.z), loin = P.manque2 > (ec > Z.ec ? 0.045 : 0.1);
        Z.ec = ec;
        if (t < S.t1 && !(loin && t > Z.pose + 0.05 && Z.i < fil.length - 1)) break;
        Z.i++; Z.pose = 0; decoller(Z, P, dt, false); rebondir(i);
      } else if (Z.mode === 'air') {
        if (t < Math.max(S.t0, Z.pose) - 1e-6) break;
        if (F.tir && S.sol) {
          // (26/12) il est encore au-dessus de l'herbe, la balle ou son élan l'ont retenu : le pas d'élan est perdu, la jambe arme d'où elle est ;
          // l'appui, lui, prend le temps de descendre. Ils tombaient dans l'herbe en une image.
          const reste = o.bas(P, P.out, P.qOut) - o.y0;
          // (31/12 : il redescend vite, il manque deux images : il finit de descendre)
          if (S.elan) {
            if (reste > 0.05 && P.vb.y < -0.8 && t < S.t0 + 0.035 && S.t1 - t > 0.06) { Z.pose = t + dt; break; }
            if (reste > 0.05) { partir(i, dt); piedTir(i, dt); return; }
          } else if (Z.role < 0 && reste > 0.05 && t < Math.min(S.t0 + 0.06, F.touches[0].t - 0.03)) { Z.pose = t + dt; break; }
        }
        const dx0 = Z.dx, dz0 = Z.dz, vise = !S.sol && Z.visD === D && Z.visK === S.k, N = viserFin(Z, P, S);
        if (S.sol) {
          // il se pose là où la courbe finit (à 12 m/s au plus : un corps retenu ne le fait pas sauter)
          const dx = N.x - P.out.x, dz = N.z - P.out.z, dd = Math.hypot(dx, dz), m = Math.min(1, (12 * dt + 0.02) / (dd || 1));
          poser(P, P.out.x + dx * m, P.out.z + dz * m, 0, N.l, N.g);
          o.planter(P, o.y0); Z.mode = 'sol'; Z.pose = t; Z.l0 = N.l;
        } else {
          // au contact : le ballon roule sous la semelle qui le tire, presque pas sous celle qui l'arrête
          // (31/12) la balle vient d'être touchée : ce que ce choc y change ne se lit plus, le pied reste du côté d'où il arrivait (il sautait de l'autre)
          if (vise && D.dit !== S.k && !S.T.pince) { Z.dx = dx0; Z.dz = dz0; }
          // (31/12) elle n'est plus là où il la prenait (un tacle trop tard) : il finit son geste, il ne saute pas jusqu'à elle
          Z.rate = Math.hypot(o.ballon.x - b.x, o.ballon.z - b.z) > RATE || Math.abs(o.ballon.y - b.y) > RATE_HAUT; if (Z.rate) noeudContact(Z, P, S, b, Z.dx, Z.dz, Math.max(S.t0, t + 0.004), Z.fin);
          Z.mode = 'balle'; Z.c0.copy(o.ballon); versMonde3(v.set(fig.v.x, 0, fig.v.z), v); vitesseApres(S.k, v2);
          Z.roule = v2.length() > 0.8 * v.length() ? 0.8 : v.dot(v2) < 0 ? 0.5 : 0.12;
        }
      } else {
        // (22/12 : une balle qui part hors de portée de la jambe : le pied la lâche, il ne reste pas planté dedans)
        if (t < S.t1 - 1e-6 && !Z.loin) break;
        Z.i++; Z.pose = 0; Z.loin = false; decoller(Z, P, dt, false);
      }
    }
    const S = Z.fil[Z.i];
    Z.contact = null; P.veutTouche = false; P.wC = 0;
    if (Z.mode === 'sol') {
      // posé : il tourne sur l'avant du pied si la fiche le demande, et se déroule avant de partir
      const u = S.t1 === Infinity ? lisse((t - Z.pose) / Math.max(0.05, F.duree - Z.pose)) : lisse((t - Z.pose) / Math.max(0.05, S.t1 - Z.pose));
      const l1 = S.A[5] == null ? Z.l0 : pres(capCourse(Math.min(S.t1, F.duree)) + D.c * S.A[5] * DEG, capCorps(Math.min(S.t1, F.duree)));
      P.lc0 = Z.l0 + (l1 - Z.l0) * u;
      pivoter(Z, P, S.A[5] == null);
      const r = Math.min(0.12, 0.5 * (S.t1 - Z.pose));
      P.tc0 = S.t1 === Infinity ? 0 : DEROULE * lisse((t - (S.t1 - r)) / r);
      // (la jambe qui frappe emmène le corps : le talon du pied d'appui se lève, il finit sur l'avant du pied)
      if (F.tir && Z.role === -1) P.tc0 = Math.max(P.tc0, 36 * DEG * Math.max(0, Math.min(1, enroule(F.tir)) - 0.14) * lisse((t - F.touches[0].t - 0.01) / 0.11) * (1 - lisse((t - F.duree + 0.09) / 0.12)));
    } else if (Z.mode === 'air') enLAir(Z, P, S, dt);
    else {
      const N = Z.fin;
      if (D.perdu == null && !Z.rate) { b.copy(o.ballon); if (Math.hypot(b.x - P.H.x, b.z - P.H.z) < (F.portee ?? 1.25)) noeudContact(Z, P, S, b, Z.dx, Z.dz, t, N); }
      Q5[0] = N.x; Q5[1] = N.z; Q5[2] = N.l; Q5[3] = N.h; Q5[4] = N.g; finirDArriver(Z); poser(P, Q5[0], Q5[1], Math.max(0, Q5[3]), Q5[2], Q5[4]);
      P.wC = 1;
    }
    if (Z.mode !== 'sol') {
      // sa vitesse, pour ce qui suit
      const q = Z.prec, e = dt > 0 && q.t > 0 && t - q.t < 0.05 ? 1 / Math.max(1e-3, t - q.t) : 0, k = 0.6;
      q.vx += ((P.out.x - q.x) * e - q.vx) * k; q.vz += ((P.out.z - q.z) * e - q.vz) * k; const h = o.bas(P, P.out, P.qOut) - o.y0; q.vh += ((h - q.h) * e - q.vh) * k;
      q.vl += ((P.lv - q.l) * e - q.vl) * k; q.vg += ((P.tv - q.g) * e - q.vg) * k;
      q.t = t; q.x = P.out.x; q.z = P.out.z; q.h = h; q.l = P.lv; q.g = P.tv;
    } else Z.prec.t = 0;
    // le contact, présent ou qui vient : la jambe sait qu'elle va au ballon
    const N = S && !S.sol ? S : null;
    // (26/12 : une semelle passe par-dessus la balle, elle s'y prend plus tôt ; à l'entrée d'une roulette, le pied qui arrivait bas la traversait)
    if (N && (Z.mode === 'balle' || (Z.mode === 'air' && N.t0 - t < (N.T.surface === 'semelle' ? 0.2 : 0.14)))) {
      const c = C[i]; c.pied = i; c.manque = Z.mode === 'air' ? Z.manque : 0; c.tau = Z.mode === 'balle' ? 0 : N.t0 - t; c.surface = N.T.surface; c.d.set(Z.dx, 0, Z.dz); c.b.copy(b);
      Z.contact = c; P.veutTouche = true;
    }
  }

  return {
    etats,
    contact: (i) => etats[i].contact,
    /** (22/12) Une passe ou une frappe (pas un dribble) : ses pieds enjambent la balle, ils n'en font pas le tour. */
    tir: () => !!F.tir,
    /** (26/12) Une passe ou une frappe qui s'arme : combien de temps avant le contact (s ; 0 : pas une frappe, ou elle est partie). */
    avant: () => (F.tir ? Math.max(0, F.touches[0].t - t) : 0),
    /** Ce pied est celui qui frappe, et il a quitté l'herbe. */
    auTir: (i) => etats[i].mode === 'tir',
    /** (22/12) Dans combien de temps ce pied en l'air se pose, d'après la fiche (s) : la foulée qui reprend la main finit le même pas. */
    vol: (i) => { const Z = etats[i]; return Z.mode === 'air' && Z.fil?.[Z.i]?.sol ? Math.max(0, Z.fin.t - t) : null; },
    /** Ce pied va au ballon ou en vient : rien ne l'en écarte (le ballon frappé part plus vite que lui). */
    auBallon: (i) => etats[i].mode === 'balle' || (etats[i].mode === 'tir' && t > F.touches[0].t - 0.07 && t < F.touches[0].t + 0.12),
    /** Le premier instant : qui est posé, qui est en l'air, d'après la vraie foulée. */
    commencer(D1) { D = D1; F = D.F; lu = F.n; frappe.commencer(); for (const Z of etats) { Z.fil = null; Z.contact = null; } },
    /** fig : { D, t, v (vitesse du ballon, jeu), ct (contact annoncé), dy, pos (le corps affiché, jeu) }. */
    maj(fig1, o1, dt) {
      fig = fig1; o = o1; t = fig.t;
      auPlan(D.plan, t, eC); duDepart(D, eC.x, eC.z, eB); ecart.x = fig.pos.x - eB.x; ecart.z = fig.pos.z - eB.z;
      let neufs = false; const recrite = lu !== F.n; lu = F.n;
      for (let i = 0; i < 2; i++) {
        const Z = etats[i], P = o.pieds[i];
        if (Z.fil) { if (recrite) relire(Z, P, dt); continue; }
        neufs = true;
        const role = (i === 0) === (D.c > 0) ? 'S' : 'O';
        Z.fil = filDe(F, role); Z.role = role === 'S' ? 1 : -1; Z.passages = F.passages?.[role] ?? []; Z.i = 0; Z.pose = 0; Z.prec.t = 0; Z.fige.length = 0; Z.s0 = 0.125; Z.roule = 0; Z.retenu = false; Z.saute = false;
        if (F.tir && role === 'S') {
          Z.touche = Z.fil.find((x) => !x.sol); Z.ec = 0;
          if (P.sol) { Z.mode = 'sol'; Z.pose = t; Z.l0 = pres(P.lacet, capCorps(t)); } else if (!elan(Z, P, dt)) partir(i, dt);
          continue;
        }
        if (F.tir && F.garde && repas(Z, P, dt)) continue;
        while (Z.i < Z.fil.length - 1 && Z.fil[Z.i].t1 <= t + 0.02) Z.i++;
        const S = Z.fil[Z.i];
        if (S.sol && S.t0 <= t) {
          if (P.sol) { Z.mode = 'sol'; Z.pose = t; Z.l0 = pres(P.lacet, capCorps(t)); }
          else {
            // la fiche le voulait posé, il est encore en l'air : un petit pas d'ajustement, tout de suite (ou jamais, si elle le relève)
            Z.mode = 'air'; decoller(Z, P, dt, true);
            if (S.t1 - t < 0.13 && Z.i < Z.fil.length - 1) { Z.i++; Z.saute = true; } else { Z.pose = t + clamp(0.35 * (S.t1 - t), 0.05, 0.085); descendre(Z, S); }
          }
        } else if (F.tir && S.sol && P.sol && pousser(Z, P)) continue;
        else { Z.mode = P.sol ? 'sol' : 'air'; decoller(Z, P, dt, true); if (S.sol && Z.mode === 'air') descendre(Z, S); }
      }
      if (F.ctl && !F.air && neufs) replacer(D.c > 0 ? 1 : 0);
      // (24/12) les deux en l'air, et la fiche n'en repose aucun avant longtemps : celui qu'elle voulait encore posé finit son pas
      if (neufs) for (let i = 0; i < 2; i++) if (etats[i].saute) { etats[i].saute = false; rebondir(i, 0.06); }
      pied(0, dt); pied(1, dt);
    },
  };
}

// ─────────────────────────────────────────── le haut du corps ──────────────────────────────────────
// (un dribbleur est bas : le bassin 9 cm sous sa hauteur debout, le buste sur le ballon, les coudes ouverts)
const BASE = { h: -0.09, bassin: 13 * DEG, ouvert: 31, devant: -16, coude: 84, dedans: 24 };
const AMPLE = { haut: 1.25, penche: 1.45, roulis: 1.4, epaules: 1 };
/** Au-delà de 45°, un bras s'ouvre de moins en moins : 72° au plus. */
const ouvrir = (x) => (x < 45 ? x : 45 + 27 * (1 - Math.exp(-(x - 45) / 27)));
const piste = (K, t, c = 1) => (K ? courbe(K, t, c) : 0);

/** Un ressort amorti critique, par sous-pas de 1/120 s. */
function suivre(R, cle, cible, dt, w) {
  let x = R[cle] ?? cible, y = R[cle + 'V'] ?? 0;
  const n = Math.min(30, Math.ceil(dt * 120)), h = n ? dt / n : 0;
  for (let i = 0; i < n; i++) { y += (w * w * (cible - x) - 2 * w * y) * h; x += y * h; }
  R[cle] = x; R[cle + 'V'] = y;
  return x;
}

const PAUME = 0.05, BOUT = 0.15; // m : le poignet au-dessus de l'herbe, la main à plat ; appuyée du bout des doigts

/** La pose du haut du corps pendant une figure : maj(fig, m, dt) → les os, du bassin aux mains. */
export function creerCorpsFigure(perso, versMonde3) {
  const pose = creerPose(perso);
  if (!pose) return null;
  const P = poseNeuve(), V = () => new THREE.Vector3(), M = V(), pole = V(), doigts = V(), paume = V(), milieu = V(), qMain = new THREE.Quaternion(), qDos = new THREE.Quaternion(), eM = { x: 0, z: 0 };
  let R = {};
  /**
   * (23/12) Une main dans l'herbe (F.main : { pied : de quel côté, t : [elle part, elle est posée, elle repart, elle est rendue], x, z :
   * où, vu du corps quand elle s'y pose, bout : du bout des doigts }) : l'appui a glissé (sim/elimine.js), il se rattrape. Elle ne bouge
   * pas tant qu'elle porte.
   */
  function appuyer(fig) {
    const { F, c } = fig.D, m = F.main, t = fig.t, k = lisse((t - m.t[0]) / (m.t[1] - m.t[0])) * (1 - lisse((t - m.t[2]) / (m.t[3] - m.t[2])));
    if (k < 0.002) return;
    const s = m.pied === 'S' ? c : -c, i = s > 0 ? 0 : 1; // (i : 0, la gauche ; s : son côté, + à gauche)
    vuDuCorps(fig.D.plan, m.t[1], m.x, m.z, eM); duDepart(fig.D, eM.x, eM.z, eM);
    versMonde3(M.set(eM.x, m.bout ? BOUT : PAUME, eM.z), M); pose.duMonde(M);
    pole.set(s * 0.8, 0.3, -0.5);
    if (m.bout) pose.main(i, M, pole, pose.mainVers(i, doigts.set(s * 0.2, -0.93, 0.3), paume.set(-s * 0.35, -0.25, -0.9), qMain), k);
    else pose.main(i, M, pole, s * 34 * DEG, k);
  }
  /**
   * (24/12) Les deux mains dans le dos (F.dos : [elles partent, elles y sont, elles repartent, elles sont rendues]) : l'une dans l'autre,
   * au creux des reins, les paumes dehors, les coudes derrière. Un défenseur qui se jette devant une frappe les cache (sim/contre.js).
   */
  function derriere(F, t) {
    const T = F.dos, k = lisse((t - T[0]) / (T[1] - T[0])) * (1 - lisse((t - T[2]) / (T[3] - T[2])));
    if (k < 0.002) return;
    pose.orienter(P.tl, P.tt, P.tr, qDos); milieu.copy(pose.lieu('leftarm', M)).add(pose.lieu('rightarm', pole)).multiplyScalar(0.5);
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1;
      M.set(s * 0.035, -0.375, i ? -0.2 : -0.168).applyQuaternion(qDos).add(milieu);
      doigts.set(-s * 0.86, -0.42, 0.04).applyQuaternion(qDos); paume.set(-s * 0.1, 0.1, -1).applyQuaternion(qDos);
      pose.main(i, M, pole.set(s * 0.85, 0.12, -0.55).applyQuaternion(qDos), pose.mainVers(i, doigts, paume, qMain), k);
    }
  }
  return {
    pose, P,
    commencer() { R = {}; },
    /**
     * fig : { D, t } ; m : { pg, pd (les pieds vus du corps affiché : x à sa gauche, z devant), tete (où il regarde : lacet et tangage,
     * vus du corps), amp }.
     */
    maj(fig, m, dt) {
      const { F, c } = fig.D, t = fig.t, amp = m.amp ?? 1;
      // le bassin suit la jambe qui avance, les épaules vont contre
      const pas = clamp((m.pg.z - m.pd.z) / 0.55, -1, 1), large = 0.5 * (m.pg.x + m.pd.x);
      const tourne = Math.abs(piste(F.lacet, t + 0.02) - piste(F.lacet, t - 0.02)) / 0.04 * DEG; // rad/s
      const fin = lisse((t - F.duree + 0.26) / 0.26); // les bras reviennent à la course avant la fin
      P.h = BASE.h + suivre(R, 'h', AMPLE.haut * piste(F.haut, t), dt, 30);
      P.x = 0; P.z = 0;
      const tourneB = c * piste(F.tourneB, t) * DEG, roulis = AMPLE.roulis * c * piste(F.roulis, t) * DEG * amp, penche = AMPLE.penche * (piste(F.penche, t) || 9) * DEG;
      P.bl = suivre(R, 'bl', -9 * DEG * pas, dt, 22);
      P.bt = suivre(R, 'bt', BASE.bassin + (F.bassin ?? 0.3) * (penche - 13 * DEG), dt, 20); // (F.bassin : 0.3, le dos se plie ; plus, c'est aux hanches)
      P.br = suivre(R, 'br', 0.3 * roulis, dt, 20);
      P.tl = suivre(R, 'tl', AMPLE.epaules * c * piste(F.epaules, t) * DEG * amp + 9 * DEG * pas, dt, 17);
      P.tt = suivre(R, 'tt', penche + 3 * DEG, dt, 18);
      P.tr = suivre(R, 'tr', roulis, dt, 17);
      // la tête : droite, tournée vers ce qu'il regarde (70° du thorax au plus)
      // (24/12) F.detourne : la balle lui arrive dessus à trente mètres par seconde, il rentre la tête et la tourne de l'autre côté
      const fuit = piste(F.detourne, t), vif = 11 + 13 * fuit;
      P.hl = P.tl + suivre(R, 'hl', clamp(m.tete.lacet + (-c * 40 * DEG + P.tl - m.tete.lacet) * fuit - P.tl, -70 * DEG, 70 * DEG), dt, vif);
      P.ht = suivre(R, 'ht', clamp(m.tete.tangage + (P.tt + 12 * DEG - m.tete.tangage) * fuit, Math.min(-10, F.leve ?? 0) * DEG, Math.max(42, F.baisse ?? 0) * DEG), dt, vif);
      P.hr = 0.25 * P.tr - c * 7 * DEG * fuit;
      for (let i = 0; i < 2; i++) {
        const b = P.bras[i], sg = i ? -1 : 1, B = F.bras?.[(i === 0) === (c > 0) ? 'S' : 'O'];
        // à l'opposé des jambes ; il s'ouvre quand on tourne, quand le buste penche de l'autre côté, quand la jambe d'en face s'écarte
        const contre = clamp((i ? 1 : -1) * (m.pg.z - m.pd.z) / 0.5, -1, 1) * 36;
        const eq = 30 * clamp((-sg * P.tr) / (20 * DEG), -0.35, 1) + 20 * clamp((-sg * large) / 0.3, 0, 1);
        b.ouvert = suivre(R, `o${i}`, ouvrir(BASE.ouvert - 11 * fin + eq * (1 - 0.6 * fin) + 16 * Math.min(1, tourne / 8) + piste(B, t, 1)) * DEG, dt, 14);
        b.devant = suivre(R, `d${i}`, (BASE.devant + contre + piste(B, t, 2)) * DEG, dt, 14);
        // (le coude se ferme quand le bras avance, s'ouvre quand il part en arrière)
        b.coude = suivre(R, `c${i}`, (BASE.coude + 14 * fin + 0.35 * contre - 10 * Math.min(1, tourne / 8) + piste(B, t, 3)) * DEG, dt, 14);
        b.dedans = BASE.dedans * DEG;
      }
      pose.poser(P);
      if (F.main && versMonde3) appuyer(fig);
      if (F.dos) derriere(F, t);
      return tourneB;
    },
  };
}
