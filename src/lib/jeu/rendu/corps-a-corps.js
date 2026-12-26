// Un corps contre l'autre (23/12/2026, Bola : « une grosse passe globale de naturalité, d'humain ») : quand deux joueurs se
// touchent, la main de l'un se pose sur l'autre au lieu d'y entrer. La simulation garde leurs axes à 66 cm, mais un bras ne
// savait rien de celui d'en face : l'avant-bras du porteur qui protège sa balle passait 15 cm dans le torse du défenseur, un
// tiers de seconde durant, et cela se voyait au ralenti.
//
// Une fois tous les corps posés (captures, couches, jambes), chaque bras est comparé aux joueurs tout près, faits des mêmes
// capsules que leurs ombres (rendu/capsules.js) ; le tronc y est deux capsules côte à côte, un torse est plus large qu'épais :
//   · l'avant-bras ou la main dedans : le poignet recule droit devant le corps touché, le coude plie ;
//   · le haut du bras dedans : tout le bras tourne à l'épaule ;
//   · deux bras l'un dans l'autre : chacun fait la moitié du chemin.
// L'écart se compte sur la pose d'avant lui, il ne se mord donc pas la queue ; il arrive en une image ou deux et repart plus
// lentement (rien ne claque). Une main qui touche s'enfonce de TOUCHE : elle s'appuie, elle ne flotte pas devant le maillot.
//
// (24/12) Les têtes aussi : au duel, dans un ballon disputé en l'air ou quand l'un trébuche, un crâne entrait dans celui d'en face,
// ou dans son épaule (jusqu'à 18 cm, un quart de seconde). Le dos et la nuque plient, avant les bras : à deux têtes, chacun fait la
// moitié du chemin ; contre un torse, la tête le fait seule. L'écart naît un peu avant le contact, il n'y a pas de choc à l'image.
//
// (26/12) Et les visages : dans une accolade, l'avant-bras d'un copain barrait la bouche de celui d'à côté, tout contre lui (une image de
// fête sur seize). Un bras ne reste pas devant un visage : il passe sous le menton, ou par-dessus le front s'il en vient.
import * as THREE from 'three';
import { CORPS } from './capsules.js';
import { ik2, tournerMonde } from './animateur.js';

const PRES = 1.5;       // m : entre deux bassins, au-delà, aucun bras n'arrive à l'autre
const TOUCHE = 0.015;   // m : ce qu'une main garde d'appui dans le maillot
const LARGE = 0.055, EPAIS = 0.8; // le tronc : deux capsules à LARGE de chaque côté de la colonne, à EPAIS de leur rayon
const LOIN = 0.28;      // m : le plus qu'un poignet (ou un coude) recule
const VA = 55, REVIENT = 9; // par seconde : la vitesse à laquelle l'écart arrive, et s'en va
const TENU = 0.2;       // un bras qui tient l'autre (une accolade) : la part de l'écart qu'il garde contre lui (25/12 : contre lui seul)
const APPUI = 0.02;      // m : ce qu'elle s'enfonce dans le maillot de celui qu'il tient
const CRANE = { haut: 0.1, r: 0.098, mou: 0.035, loin: 0.17, va: 40, revient: 7 }; // une tête : son milieu au-dessus de son os (m), son rayon, ce qu'elle voit venir, le plus qu'elle s'écarte, à quelle vitesse (par s)
const VISAGE = { haut: 0.08, de: 0.05, a: 0.21, r: 0.082, force: 1.35, loin: 0.3 }; // (26/12) devant un visage : son milieu au-dessus de l'os de la tête, ce qui doit rester libre devant lui (de, à), et autour de cet axe (m) ; le coude suit le poignet et l'avant-bras bascule : il en faut un peu plus (force)
const PLIE = [['spine', 0.35], ['spine2', 0.3], ['neck', 0.35]]; // ce que chaque os du dos en prend
// les places dans CORPS : tronc, épaules, tête, cuisses ; puis, par côté, le bras et l'avant-bras
const TRONC = 0, EPAULES = 1, OBSTACLES = [EPAULES, 2, 3, 4], BRAS = [[9, 11], [10, 12]], COTES = ['left', 'right'];

const part = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
// ce que rend proches : la distance, la part sur chaque segment, et du second vers le premier
const K = { d: 0, s: 0, t: 0, x: 0, y: 0, z: 0 };
/** Les points les plus proches de deux segments (Ericson) : A[a..a+5] et B[b..b+5], le second décalé de (ox, oy, oz). */
function proches(A, a, B, b, ox = 0, oy = 0, oz = 0) {
  const ax = A[a + 3] - A[a], ay = A[a + 4] - A[a + 1], az = A[a + 5] - A[a + 2], bx = B[b + 3] - B[b], by = B[b + 4] - B[b + 1], bz = B[b + 5] - B[b + 2];
  const rx = A[a] - B[b] - ox, ry = A[a + 1] - B[b + 1] - oy, rz = A[a + 2] - B[b + 2] - oz;
  const aa = ax * ax + ay * ay + az * az || 1e-9, bb = bx * bx + by * by + bz * bz || 1e-9, ab = ax * bx + ay * by + az * bz;
  const f = bx * rx + by * ry + bz * rz, c = ax * rx + ay * ry + az * rz, den = aa * bb - ab * ab;
  let s = den > 1e-9 ? part((ab * f - c * bb) / den) : 0, t = (ab * s + f) / bb;
  if (t < 0) { t = 0; s = part(-c / aa); } else if (t > 1) { t = 1; s = part((ab - c) / aa); }
  K.x = rx + ax * s - bx * t; K.y = ry + ay * s - by * t; K.z = rz + az * s - bz * t; K.s = s; K.t = t; K.d = Math.hypot(K.x, K.y, K.z);
}

export function creerCorpsACorps() {
  const V = () => new THREE.Vector3(), corps = new WeakMap(), axe = V(), cible = V(), u = V(), d = V(), n = V(), w = V();
  const neuf = () => ({ S: new Float64Array(CORPS.length * 6), lu: 0, l: [0, 0, 0], F: new Float64Array(6), haut: V(), teteV: V(), tete: V(), bras: COTES.map((_, c) => ({ c, mainV: V(), coudeV: V(), main: V(), coude: V(), visM: V(), visC: V(), sens: 0, vu: 0, pm: 0, pc: 0, k: 1, kt: 1, qui: null, pres: 9, vers: V() })) });
  let tour = 0;
  /** Où sont ses capsules (monde), relues une fois par image. */
  function lire(v) {
    let C = corps.get(v.perso); if (!C) corps.set(v.perso, (C = neuf()));
    if (C.lu === tour) return C;
    C.lu = tour; const { os } = v.perso, S = C.S;
    for (let i = 0; i < CORPS.length; i++) {
      const [de, a, , , plus] = CORPS[i], p = os[de].matrixWorld.elements, q = os[a].matrixWorld.elements;
      for (let k = 0; k < 3; k++) { const x = p[12 + k], y = q[12 + k]; S[i * 6 + k] = x; S[i * 6 + 3 + k] = y + (y - x) * plus; }
    }
    const e = EPAULES * 6, x = S[e] - S[e + 3], y = S[e + 1] - S[e + 4], z = S[e + 2] - S[e + 5], n = LARGE / (Math.hypot(x, y, z) || 1);
    C.l[0] = x * n; C.l[1] = y * n; C.l[2] = z * n; C.teteV.set(0, 0, 0);
    const T = os.head.matrixWorld.elements, h = C.haut.set(T[4], T[5], T[6]).normalize(), f = 1 / (Math.hypot(T[8], T[9], T[10]) || 1);
    for (let k = 0; k < 3; k++) { const m = T[12 + k] + h.getComponent(k) * VISAGE.haut, a = T[8 + k] * f; C.F[k] = m + a * VISAGE.de; C.F[3 + k] = m + a * VISAGE.a; }
    for (const B of C.bras) { B.mainV.set(0, 0, 0); B.coudeV.set(0, 0, 0); B.visM.set(0, 0, 0); B.visC.set(0, 0, 0); B.pm = B.pc = 0; B.kt = 1 - (1 - TENU) * (v.anim?.tient?.(B.c) ?? 0); B.qui = v.anim?.tientQui?.(B.c) ?? null; B.pres = 9; }
    return C;
  }
  const rayon = (i, t) => CORPS[i][2] + (CORPS[i][3] - CORPS[i][2]) * t;
  /**
   * Ce que le morceau i d'un bras (B, au corps A) trouve sur son chemin : il retient le pire. moitie : l'autre bras bouge aussi.
   * Il sort par où il est entré : du côté de sa propre épaule. (Par le plus court, une main au milieu du torse sortait dans le dos.)
   */
  function retenir(A, B, i, avantBras, ray, moitie) {
    const R = rayon(i, K.s) + ray - TOUCHE;
    if (B.appui && avantBras && moitie === 1 && K.d - R < B.pres) { B.pres = K.d - R; B.vers.set(K.x, K.y, K.z).normalize(); } // (celui qu'il tient : où il est, contre cette main)
    if (K.d >= R) return;
    n.set(K.x, K.y, K.z);
    if (moitie === 1) { const e = EPAULES * 6 + (B.c ? 3 : 0), S = A.S, h = i * 6; w.set(S[e] - S[h] - (S[h + 3] - S[h]) * K.s + K.x, 0, S[e + 2] - S[h + 2] - (S[h + 5] - S[h + 2]) * K.s + K.z); const l = w.length(); if (l > 1e-3) n.addScaledVector(w, (0.8 * R) / l); }
    const l = n.length(); if (l < 1e-4) return; n.multiplyScalar(1 / l);
    const p = K.x * n.x + K.y * n.y + K.z * n.z, pen = (Math.sqrt(p * p + R * R - K.d * K.d) - p) * moitie * B.k;
    if (avantBras && pen > B.pm) { B.pm = pen; B.mainV.copy(n).multiplyScalar(Math.min(LOIN, pen / Math.min(1, Math.max(0.45, K.s * 1.45)))); }
    if (!avantBras && K.s > 0.3 && pen > B.pc) { B.pc = pen; B.coudeV.copy(n).multiplyScalar(Math.min(LOIN, pen / K.s)); }
  }
  /** (26/12) Le morceau i d'un bras (B, au corps A) devant le visage de O : il descend, ou remonte s'il y est venu par le haut ; il garde ce sens tant qu'il y est. */
  function devant(A, B, i, avantBras, O) {
    proches(A.S, i * 6, O.F, 0); const R = rayon(i, K.s) + VISAGE.r; if (K.d >= R) return;
    const y = K.x * O.haut.x + K.y * O.haut.y + K.z * O.haut.z; if (!B.sens) B.sens = y > 0.035 ? 1 : -1; B.vu = tour;
    const p = y * B.sens, e = Math.min(VISAGE.loin, (VISAGE.force * (Math.sqrt(p * p + R * R - K.d * K.d) - p)) / Math.min(1, Math.max(0.45, avantBras ? K.s * 1.45 : K.s))), v = avantBras ? B.visM : B.visC;
    if (e * e > v.lengthSq()) v.copy(O.haut).multiplyScalar(e * B.sens);
  }
  // ce qu'il faut encore pour ne plus se toucher, sans angle : zéro à mou près, puis de plus en plus, puis tout
  const doux = (x) => { const m = CRANE.mou; return x <= -m ? 0 : x >= m ? x : (x + m) * (x + m) / (4 * m); };
  /** Le milieu de sa tête (monde). */
  const crane = (v, out) => { const e = v.perso.os.head.matrixWorld.elements; return out.set(e[4], e[5], e[6]).setLength(CRANE.haut).add(d.set(e[12], e[13], e[14])); };
  /** La tête de A, son milieu en P, contre le torse et les épaules de O : le pire des trois, et par où elle sort (du côté de son propre cou). */
  function teteContre(A, P, O) {
    let pire = 0; const S = A.S, q = OBSTACLES[1] * 6; TT[0] = P.x; TT[1] = P.y; TT[2] = P.z; TT[3] = P.x; TT[4] = P.y + 1e-3; TT[5] = P.z;
    for (let g = -1; g < 2; g++) {
      if (g) proches(TT, 0, O.S, TRONC, O.l[0] * g, O.l[1] * g, O.l[2] * g); else proches(TT, 0, O.S, EPAULES * 6);
      const e = doux(CRANE.r + (g ? rayon(TRONC, K.t) * EPAIS : rayon(EPAULES, K.t)) - K.d); if (e <= pire) continue;
      pire = e; w.set(S[q] - P.x + K.x, 0, S[q + 2] - P.z + K.z); const l = w.length(); n.set(K.x, K.y * 0.4, K.z).normalize(); if (l > 1e-3) n.addScaledVector(w, 0.8 / l); n.normalize();
    }
    if (pire > 0) A.teteV.addScaledVector(n, pire);
  }
  /**
   * Les deux bras de A contre le corps de O (qui : son personnage). (25/12) Un bras ne s'appuie que sur celui qu'il tient : dans une accolade à
   * quatre, il traversait la poitrine de celui d'à côté, de part en part. Des autres, il s'écarte.
   */
  function contre(A, O, qui) {
    for (let c = 0; c < 2; c++) { const B = A.bras[c]; B.appui = !!B.qui && B.qui === qui; B.k = B.qui && !B.appui ? 1 : B.kt; }
    for (let c = 0; c < 2; c++) for (let q = 0; q < 2; q++) {
      const i = BRAS[c][q], B = A.bras[c]; devant(A, B, i, q === 1, O);
      for (let g = -1; g < 2; g += 2) { proches(A.S, i * 6, O.S, TRONC, O.l[0] * g, O.l[1] * g, O.l[2] * g); retenir(A, B, i, q === 1, rayon(TRONC, K.t) * EPAIS, 1); }
      for (const o of OBSTACLES) { proches(A.S, i * 6, O.S, o * 6); retenir(A, B, i, q === 1, rayon(o, K.t), 1); }
      for (const [h, f] of BRAS) { proches(A.S, i * 6, O.S, h * 6); retenir(A, B, i, q === 1, rayon(h, K.t), 0.5); proches(A.S, i * 6, O.S, f * 6); retenir(A, B, i, q === 1, rayon(f, K.t), 0.5); }
    }
  }
  const suivre = (x, vers, dt, net, va = VA, revient = REVIENT) => { const k = net ? 1 : 1 - Math.exp(-dt * (vers.lengthSq() > x.lengthSq() ? va : revient)); x.lerp(vers, k); return x.lengthSq() > 1e-6; };
  const TT = new Float64Array(6), PA = V(), PB = V();

  let fige = null;
  /** Tous ceux qui sont assez près l'un de l'autre, deux à deux. */
  function paires(vus, f) {
    for (let i = 0; i < vus.length; i++) {
      if (!vus[i].perso.racine.visible) continue;
      const p = vus[i].perso.os.hips.matrixWorld.elements;
      for (let j = i + 1; j < vus.length; j++) {
        if (!vus[j].perso.racine.visible) continue;
        const q = vus[j].perso.os.hips.matrixWorld.elements, x = p[12] - q[12], z = p[14] - q[14];
        if (x * x + z * z <= PRES * PRES && !(fige && fige(i) < 0 && fige(j) < 0)) f(vus[i], vus[j]);
      }
    }
  }
  /** Deux têtes l'une contre l'autre, et chacune contre le torse de l'autre. */
  function tetes(a, b) {
    const A = lire(a), B = lire(b); crane(a, PA); crane(b, PB); n.subVectors(PA, PB); const l = n.length();
    if (l > 1e-4 && l < 2 * CRANE.r + CRANE.mou) { const e = doux(2 * CRANE.r - l) * 0.5; n.y *= 0.3; n.normalize(); A.teteV.addScaledVector(n, e); B.teteV.addScaledVector(n, -e); }
    teteContre(A, PA, B); teteContre(B, PB, A);
  }
  /** Son dos et sa nuque plient : sa tête s'en va de C.tete, ses pieds et ses hanches ne bougent pas. */
  function plier(v, C) {
    const { os } = v.perso;
    for (const [nom, part] of PLIE) {
      const o = os[nom]; if (!o) continue;
      crane(v, u).sub(d.setFromMatrixPosition(o.matrixWorld)); axe.crossVectors(u, C.tete); const l = u.length(), f = axe.length();
      if (f > 1e-6 && l > 0.05) { tournerMonde(o, axe.multiplyScalar(1 / f), Math.min(0.35, part * f / (l * l))); o.updateMatrixWorld(true); }
    }
  }

  /**
   * vus : [{ perso, … }], tous posés ; dt : s ; saute(i) : il vient d'être placé ailleurs (l'écart se prend net). Les os touchés sont à jour
   * dans le monde au retour. pas(i) : ce que ce corps a vu passer depuis sa dernière pose (s) ; négatif, il garde la sienne à cette image
   * (25/12, rendu/cadence.js) : on ne le touche pas.
   */
  function maj(vus, dt, saute = null, pas = null) {
    fige = pas;
    // les têtes d'abord : le dos plie, les bras le suivent
    tour++; paires(vus, tetes);
    for (let i = 0; i < vus.length; i++) {
      const C = corps.get(vus[i].perso), h = pas ? pas(i) : dt; if (!C || h < 0) continue;
      if (C.lu !== tour) C.teteV.set(0, 0, 0); else if (C.teteV.length() > CRANE.loin) C.teteV.setLength(CRANE.loin);
      if (suivre(C.tete, C.teteV, h, !!saute?.(i) || h <= 0, CRANE.va, CRANE.revient)) plier(vus[i], C);
    }
    // puis les bras, sur ces corps-là
    tour++; paires(vus, (a, b) => { const A = lire(a), B = lire(b); contre(A, B, b.perso); contre(B, A, a.perso); });
    for (let i = 0; i < vus.length; i++) {
      const { perso } = vus[i], C = corps.get(perso), h = pas ? pas(i) : dt; if (!C || h < 0) continue;
      const la = C.lu === tour, net = !!saute?.(i) || h <= 0;
      for (let c = 0; c < 2; c++) {
        const B = C.bras[c], ha = perso.os[`${COTES[c]}arm`], av = perso.os[`${COTES[c]}forearm`], ma = perso.os[`${COTES[c]}hand`];
        if (!la) { B.mainV.set(0, 0, 0); B.coudeV.set(0, 0, 0); } else { B.mainV.add(B.visM); B.coudeV.add(B.visC); }
        if (B.vu !== tour) B.sens = 0;
        if (suivre(B.coude, B.coudeV, h, net)) {
          // (le coude part de coude : tout le bras tourne à l'épaule)
          u.setFromMatrixPosition(av.matrixWorld).sub(d.setFromMatrixPosition(ha.matrixWorld)); axe.crossVectors(u, B.coude);
          const l = u.length(), f = axe.length(); if (f > 1e-6 && l > 1e-3) { tournerMonde(ha, axe.multiplyScalar(1 / f), Math.min(0.9, f / (l * l))); ha.updateMatrixWorld(true); }
        }
        // (25/12) repoussée par un autre, sa main glisse le long de celui qu'il tient, elle n'entre pas dans son dos
        if (la && B.qui && B.pres < 9) { const q = B.pres + B.mainV.dot(B.vers); if (q < -APPUI) B.mainV.addScaledVector(B.vers, -APPUI - q); }
        if (suivre(B.main, B.mainV, h, net)) ik2(ha, av, ma, cible.setFromMatrixPosition(ma.matrixWorld).add(B.main));
      }
    }
  }
  return { maj };
}
