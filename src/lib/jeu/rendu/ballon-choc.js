// La forme du ballon (23/12, Bola : « une grosse passe de chantier sur le ballon, pour qu'il soit cohérent, quand on tire, qu'il prend une
// forme »). Filmé de près, un ballon frappé n'est plus rond : il s'aplatit sur le pied, y reste un centième de seconde pendant que le pied
// l'accompagne, repart un peu ovale, et redevient rond en deux ou trois ondulations. Dans la simulation, le contact est un instant ; ce
// fichier en fait le film, à partir de b.ecrase (sim/ballon.js : d'où il est poussé, à quelle force, quand).
//
//   · creerChoc    à l'instant t : l'écrasement (0 à 30 %), et où est l'image du ballon. Tant que dure le contact, il est contre la
//                  chaussure telle qu'elle est dessinée (rendu/pied.js), ni vide ni pied dedans, et part avec elle ; le retard qu'il a
//                  pris sur la simulation, il le rattrape en 0,06 s ;
//   · creerPeau    la déformation elle-même : une face plate du côté du choc, le tour qui gonfle (le volume gardé), puis un ovale. Les
//                  sommets et leurs normales sont écrits au processeur, seulement tant que le ballon n'est pas rond ;
//   · creerTrace   la course du ballon à chaque pas (1/120 s), pour les ralentis : entre deux images du tampon, le ballon quittait le pied avant
//                  que le pied n'arrive, et rebondissait devant le poteau sans le toucher.
//
// En vol, le ballon reste rond (17/12 : pas d'étirement de dessin animé).
import * as THREE from 'three';
import { BALLON, PAS } from '../sim/constantes.js';
import { entreDeuxPas } from '../sim/boucle.js';
import { peauPres, toucheEn } from './pied.js';

// le contact dure 16 ms sur un pied (il pousse), 10 ms sur ce qui ne bouge pas ; il repart ovale (30 % de l'écrasement), ondule à 24 Hz et
// s'amortit en 0,03 s. Un vrai ballon ondule plus vite : à 60 images par seconde, on n'en verrait qu'un scintillement.
const PIED = 0.016, DUR = 0.01, REND = 0.3, ONDE = 0.042, AMORTI = 0.032, RATTRAPE = 0.06, ACCOMPAGNE = 0.7, FIN = 0.24;
const AVANT = 0.05;  // s : au ralenti, sur combien se répartit l'attente du ballon avant un pied (creerTrace)
const PORTEE = 0.12; // m : un pied dessiné plus loin que ça du ballon n'est pas celui qui l'a touché

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), qA = Q(), A = V(), e = V(), o = V(), d = V(), v = V();

/** Les deux pieds d'un joueur : l'os, son repos, et le repère du pied à plat (rendu/jambes.js, creerJambes). */
const paires = new WeakMap();
function piedsDe(perso) {
  let L = paires.get(perso); if (L) return L;
  L = [];
  for (const [i, c] of ['left', 'right'].entries()) {
    const P = perso.rig?.bones.get(`${c}foot`), T = perso.rig?.bones.get(`${c}toebase`); if (!P || !T) continue;
    const a = Math.atan2(T.wp.x - P.wp.x, T.wp.z - P.wp.z);
    L.push({ os: P.obj, inv: P.wq.clone().invert(), sg: i ? -1 : 1, f: V().set(Math.sin(a), 0, Math.cos(a)), l: V().set(Math.cos(a), 0, -Math.sin(a)) });
  }
  paires.set(perso, L);
  return L;
}

/**
 * u s après le contact, la simulation a fait voler le ballon pendant u + E.vole ; c, son centre affiché, est ramené là où il en serait après
 * w s de ce vol (l'endroit du choc à w = 0 ; posé sur l'herbe, son centre affiché est à son rayon r).
 */
function retarder(E, u, w, r, c) {
  const k = 1 - w / Math.max(1e-6, u + E.vole);
  c.x += (E.px - c.x) * k; c.y += (E.py + r - BALLON.R - c.y) * k; c.z += (E.pz - c.z) * k;
}

/**
 * Le ballon pendant un choc. À chaque image : retenir, avant de poser les joueurs ; caler, une fois qu'ils le sont. c : le centre du ballon
 * affiché, d'abord là où la simulation le met ; les deux le déplacent. forme : { k, plat, x, y, z }, ce que lit creerPeau (l'écrasement, et
 * l'axe : de ce qui l'écrase vers le ballon).
 */
export function creerChoc() {
  const forme = { k: 0, plat: 0, x: 0, y: 1, z: 0 }, ici = { x: 0, y: 0, z: 0 }, colle = { E: null, u: 0, x: 0, y: 0, z: 0 };
  return {
    forme,
    /** E : le choc (sim/ballon.js, ecraser) ; t : l'instant montré ; r : le rayon affiché. */
    retenir(E, t, r, c) {
      forme.k = 0; forme.plat = 0; ici.x = c.x; ici.y = c.y; ici.z = c.z;
      if (!E) return;
      const u = t - E.t; if (u < 0 || u > FIN) return;
      const D = E.fixe ? DUR : PIED, marge = E.fixe && E.y < 0.7 ? r - BALLON.R : 0;
      forme.x = E.x; forme.y = E.y; forme.z = E.z;
      if (u < D) {
        forme.k = E.a * Math.sin((Math.PI * u) / D); forme.plat = 1;
        // (contre un mur, seul ce qui l'en éloigne est retenu ; contre un pied, qui le renvoie ailleurs, tout son chemin)
        const l = marge - (E.fixe ? E.vb * u : 0) - 2 * r * forme.k; if (!E.fixe) retarder(E, u, ACCOMPAGNE * u, r, c);
        c.x += E.x * l; c.y += E.y * l; c.z += E.z * l; return;
      }
      const w = u - D, reste = Math.exp(-w / RATTRAPE); forme.k = -REND * E.a * Math.sin((2 * Math.PI * w) / ONDE) * Math.exp(-w / AMORTI);
      if (colle.E === E) { const l = Math.exp((colle.u - u) / RATTRAPE); c.x += colle.x * l; c.y += colle.y * l; c.z += colle.z * l; }
      else if (!E.fixe) retarder(E, u, u + E.vole - ((1 - ACCOMPAGNE) * D + E.vole) * reste, r, c);
      else { const l = (marge - E.vb * D) * reste; c.x += E.x * l; c.y += E.y * l; c.z += E.z * l; }
    },
    /**
     * perso : celui qui vient de toucher le ballon ; il se cale contre son pied, s'il y est. Aucune image pendant le contact (il dure 16 ms) :
     * la première qui le suit part de la chaussure, elle aussi.
     */
    caler(E, t, r, c, perso) {
      if (!E || E.fixe || !perso) return;
      const parti = t - E.t - PIED; if (parti < -PIED || (parti >= 0 && (colle.E === E || parti > PIED))) return;
      const l = parti < 0 ? 2 * r * forme.k : 0, jour = Math.max(0, parti) * (1 - ACCOMPAGNE) * E.vb; let mieux = PORTEE, avance = 0;
      c.x += E.x * l; c.y += E.y * l; c.z += E.z * l; // (rond, à l'endroit où il touche)
      for (const P of piedsDe(perso)) {
        P.os.updateWorldMatrix(true, false);
        mA.copy(perso.racine.parent.matrixWorld).invert().multiply(P.os.matrixWorld).decompose(A, qA, v);
        qA.multiply(P.inv); mB.makeRotationFromQuaternion(qA).transpose(); // (le pied à plat → le jeu, et retour)
        o.set(c.x, c.y, c.z).sub(A).applyMatrix4(mB); d.set(E.x, E.y, E.z).applyMatrix4(mB);
        const x = o.dot(P.f), z = o.dot(P.l) * P.sg, dx = d.dot(P.f), dz = d.dot(P.l) * P.sg, s = toucheEn(x, o.y, z, dx, d.y, dz, r);
        if (Math.abs(s) >= mieux) continue;
        mieux = Math.abs(s);
        // (juste contre lui, puis enfoncé de l'écrasement, droit sur le point qui touche)
        const h = peauPres(x + dx * s, o.y + d.y * s, z + dz * s, v) || 1;
        e.copy(P.f).multiplyScalar(x + dx * s - v.x).addScaledVector(P.l, (z + dz * s - v.z) * P.sg); e.y = o.y + d.y * s - v.y;
        e.multiplyScalar(1 / h).applyQuaternion(qA);
        forme.x = e.x; forme.y = e.y; forme.z = e.z; avance = s + jour;
      }
      c.x += E.x * avance - forme.x * l; c.y += E.y * avance - forme.y * l; c.z += E.z * avance - forme.z * l;
      if (mieux >= PORTEE) return;
      colle.E = E; colle.u = t - E.t; colle.x = c.x - ici.x; colle.y = c.y - ici.y; colle.z = c.z - ici.z;
    },
  };
}

const q = Q(), n = V();
/** La peau d'un ballon (une sphère) : maj(forme, rotation) la déforme ; la rotation est celle du ballon, dans le repère du jeu. */
export function creerPeau(geometrie) {
  const P = geometrie.attributes.position, N = geometrie.attributes.normal, p0 = P.array.slice(), n0 = N.array.slice(), nb = P.count, R = geometrie.parameters.radius;
  P.setUsage(THREE.DynamicDrawUsage); N.setUsage(THREE.DynamicDrawUsage);
  let rond = true;
  return {
    maj(forme, rotation) {
      const k = forme.k;
      if (Math.abs(k) < 0.004) {
        if (!rond) { P.array.set(p0); N.array.set(n0); P.needsUpdate = N.needsUpdate = true; rond = true; }
        return;
      }
      rond = false;
      n.set(forme.x, forme.y, forme.z).applyQuaternion(q.copy(rotation).invert());
      const X = P.array, B = N.array, plat = forme.plat && k > 0;
      // le long de n, s va de −1 (le côté du choc) à 1 : s devient S(s), le tour est gonflé de G(s). plat : la face coupée à b, l'arête
      // arrondie sur w ; sinon, un ellipsoïde
      const b = 2 * k - 1, w2 = 0.36 * k * k, c = 0.225 * k;
      for (let i = 0; i < nb * 3; i += 3) {
        const x = p0[i] / R, y = p0[i + 1] / R, z = p0[i + 2] / R, s = x * n.x + y * n.y + z * n.z;
        let S, dS, G, dG;
        if (plat) { const h = Math.sqrt((s - b) * (s - b) + w2); S = 0.5 * (s + b + h); dS = 0.5 * (1 + (s - b) / h); G = 1 + c * (1 - s); dG = -c; }
        else { S = s * (1 - k); dS = 1 - k; G = 1 + 0.5 * k; dG = 0; }
        const ox = x - s * n.x, oy = y - s * n.y, oz = z - s * n.z; // (de l'axe vers le point)
        X[i] = R * (S * n.x + G * ox); X[i + 1] = R * (S * n.y + G * oy); X[i + 2] = R * (S * n.z + G * oz);
        const a = G * s - dG * (1 - s * s); let nx = a * n.x + dS * ox, ny = a * n.y + dS * oy, nz = a * n.z + dS * oz;
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        B[i] = nx; B[i + 1] = ny; B[i + 2] = nz;
      }
      P.needsUpdate = N.needsUpdate = true;
    },
  };
}

/** La course du ballon, pas après pas, sur les dernières secondes. */
export function creerTrace(secondes) {
  const cap = Math.ceil(secondes / PAS) + 4, D = new Float64Array(cap * 4), C = new Array(cap).fill(null);
  let debut = 0, nb = 0;
  const id = (k) => (debut + k) % cap;
  return {
    vider() { debut = 0; nb = 0; },
    /** après un pas de la simulation (sim/boucle.js) */
    noter(m) {
      if (nb && m.t <= D[id(nb - 1) * 4]) { debut = 0; nb = 0; } // (un nouveau match)
      let k; if (nb < cap) k = id(nb++); else { k = debut; debut = (debut + 1) % cap; }
      const p = m.balle.p, i = k * 4; D[i] = m.t; D[i + 1] = p.x; D[i + 2] = p.y; D[i + 3] = p.z; C[k] = m.balle.ecrase;
    },
    /** à l'instant t : sa place dans out (x, y, z) et le choc en cours ; undefined si la trace ne va pas jusque-là */
    lire(t, out) {
      if (nb < 2 || t < D[id(0) * 4] || t > D[id(nb - 1) * 4]) return undefined;
      let lo = 0, hi = nb - 1;
      while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (D[id(mi) * 4] <= t) lo = mi; else hi = mi; }
      const a = id(lo), b = id(hi), E = C[b] && C[b].t <= t ? C[b] : C[a];
      // (un pied va le toucher : il l'attend un pas là où il le prend ; au ralenti, ce pas dure deux images : l'attente se répartit sur ce qui précède)
      let s = t; for (let k = hi; k < nb && D[id(k) * 4] < t + AVANT; k++) { const F = C[id(k)]; if (F && F.vole && F.t > t) { s = t - F.vole * Math.max(0, 1 - (F.t - t) / AVANT); break; } }
      while (lo > 0 && D[id(lo) * 4] > s) { lo--; hi--; }
      const i = id(lo) * 4, j = id(hi) * 4;
      entreDeuxPas(D[i + 1], D[i + 2], D[i + 3], D[j + 1], D[j + 2], D[j + 3], D[i], D[j], C[id(hi)], s, out);
      if (out.y < BALLON.R) out.y = BALLON.R;
      return E;
    },
  };
}
