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
import * as THREE from 'three';
import { CORPS } from './capsules.js';
import { ik2, tournerMonde } from './animateur.js';

const PRES = 1.5;       // m : entre deux bassins, au-delà, aucun bras n'arrive à l'autre
const TOUCHE = 0.015;   // m : ce qu'une main garde d'appui dans le maillot
const LARGE = 0.055, EPAIS = 0.8; // le tronc : deux capsules à LARGE de chaque côté de la colonne, à EPAIS de leur rayon
const LOIN = 0.28;      // m : le plus qu'un poignet (ou un coude) recule
const VA = 55, REVIENT = 9; // par seconde : la vitesse à laquelle l'écart arrive, et s'en va
const TENU = 0.2;       // un bras qui tient l'autre (une accolade) : la part de l'écart qu'il garde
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
  const neuf = () => ({ S: new Float64Array(CORPS.length * 6), lu: 0, l: [0, 0, 0], bras: COTES.map((_, c) => ({ c, mainV: V(), coudeV: V(), main: V(), coude: V(), pm: 0, pc: 0, k: 1 })) });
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
    C.l[0] = x * n; C.l[1] = y * n; C.l[2] = z * n;
    for (const B of C.bras) { B.mainV.set(0, 0, 0); B.coudeV.set(0, 0, 0); B.pm = B.pc = 0; B.k = 1 - (1 - TENU) * (v.anim?.tient?.(B.c) ?? 0); }
    return C;
  }
  const rayon = (i, t) => CORPS[i][2] + (CORPS[i][3] - CORPS[i][2]) * t;
  /**
   * Ce que le morceau i d'un bras (B, au corps A) trouve sur son chemin : il retient le pire. moitie : l'autre bras bouge aussi.
   * Il sort par où il est entré : du côté de sa propre épaule. (Par le plus court, une main au milieu du torse sortait dans le dos.)
   */
  function retenir(A, B, i, avantBras, ray, moitie) {
    const R = rayon(i, K.s) + ray - TOUCHE; if (K.d >= R) return;
    n.set(K.x, K.y, K.z);
    if (moitie === 1) { const e = EPAULES * 6 + (B.c ? 3 : 0), S = A.S, h = i * 6; w.set(S[e] - S[h] - (S[h + 3] - S[h]) * K.s + K.x, 0, S[e + 2] - S[h + 2] - (S[h + 5] - S[h + 2]) * K.s + K.z); const l = w.length(); if (l > 1e-3) n.addScaledVector(w, (0.8 * R) / l); }
    const l = n.length(); if (l < 1e-4) return; n.multiplyScalar(1 / l);
    const p = K.x * n.x + K.y * n.y + K.z * n.z, pen = (Math.sqrt(p * p + R * R - K.d * K.d) - p) * moitie * B.k;
    if (avantBras && pen > B.pm) { B.pm = pen; B.mainV.copy(n).multiplyScalar(Math.min(LOIN, pen / Math.min(1, Math.max(0.45, K.s * 1.45)))); }
    if (!avantBras && K.s > 0.3 && pen > B.pc) { B.pc = pen; B.coudeV.copy(n).multiplyScalar(Math.min(LOIN, pen / K.s)); }
  }
  /** Les deux bras de A contre le corps de O. */
  function contre(A, O) {
    for (let c = 0; c < 2; c++) for (let q = 0; q < 2; q++) {
      const i = BRAS[c][q], B = A.bras[c];
      for (let g = -1; g < 2; g += 2) { proches(A.S, i * 6, O.S, TRONC, O.l[0] * g, O.l[1] * g, O.l[2] * g); retenir(A, B, i, q === 1, rayon(TRONC, K.t) * EPAIS, 1); }
      for (const o of OBSTACLES) { proches(A.S, i * 6, O.S, o * 6); retenir(A, B, i, q === 1, rayon(o, K.t), 1); }
      for (const [h, f] of BRAS) { proches(A.S, i * 6, O.S, h * 6); retenir(A, B, i, q === 1, rayon(h, K.t), 0.5); proches(A.S, i * 6, O.S, f * 6); retenir(A, B, i, q === 1, rayon(f, K.t), 0.5); }
    }
  }
  const suivre = (x, vers, dt, net) => { const k = net ? 1 : 1 - Math.exp(-dt * (vers.lengthSq() > x.lengthSq() ? VA : REVIENT)); x.lerp(vers, k); return x.lengthSq() > 1e-6; };

  /**
   * vus : [{ perso, … }], tous posés ; dt : s ; saute(i) : il vient d'être placé ailleurs (l'écart se prend net). Les os touchés sont à jour
   * dans le monde au retour.
   */
  function maj(vus, dt, saute = null) {
    tour++;
    for (let i = 0; i < vus.length; i++) {
      if (!vus[i].perso.racine.visible) continue;
      const p = vus[i].perso.os.hips.matrixWorld.elements;
      for (let j = i + 1; j < vus.length; j++) {
        if (!vus[j].perso.racine.visible) continue;
        const q = vus[j].perso.os.hips.matrixWorld.elements, x = p[12] - q[12], z = p[14] - q[14];
        if (x * x + z * z > PRES * PRES) continue;
        const A = lire(vus[i]), B = lire(vus[j]); contre(A, B); contre(B, A);
      }
    }
    for (let i = 0; i < vus.length; i++) {
      const { perso } = vus[i], C = corps.get(perso); if (!C) continue;
      const la = C.lu === tour, net = !!saute?.(i) || dt <= 0;
      for (let c = 0; c < 2; c++) {
        const B = C.bras[c], ha = perso.os[`${COTES[c]}arm`], av = perso.os[`${COTES[c]}forearm`], ma = perso.os[`${COTES[c]}hand`];
        if (!la) { B.mainV.set(0, 0, 0); B.coudeV.set(0, 0, 0); }
        if (suivre(B.coude, B.coudeV, dt, net)) {
          // (le coude part de coude : tout le bras tourne à l'épaule)
          u.setFromMatrixPosition(av.matrixWorld).sub(d.setFromMatrixPosition(ha.matrixWorld)); axe.crossVectors(u, B.coude);
          const l = u.length(), f = axe.length(); if (f > 1e-6 && l > 1e-3) { tournerMonde(ha, axe.multiplyScalar(1 / f), Math.min(0.9, f / (l * l))); ha.updateMatrixWorld(true); }
        }
        if (suivre(B.main, B.mainV, dt, net)) ik2(ha, av, ma, cible.setFromMatrixPosition(ma.matrixWorld).add(B.main));
      }
    }
  }
  return { maj };
}
