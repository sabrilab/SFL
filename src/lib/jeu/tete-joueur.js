// La tête de chaque joueur, prise dans le corps du footballeur (23/12/2026) : le visage, le cou et les yeux du modèle
// d'origine, déformés aux mesures du joueur (tete-visage.js), avec l'image cuite depuis sa photo ; ses cheveux et sa barbe,
// sculptés en mèches franches. Tout garde les os du corps : aucune jonction au cou, la tête tourne et plie avec lui.
import * as THREE from 'three';
import { ZONE, TAILLE, OEIL, COUPES, deformation, coiffure, chevelure, barbe, meches } from './tete-visage.js';
import { modeler, normales, GABARIT } from './silhouette.js';

const TX = (u) => (u - ZONE.u0) / (ZONE.u1 - ZONE.u0), TY = (v) => (((v - ZONE.v0) / (ZONE.v1 - ZONE.v0)) * TAILLE.tete) / TAILLE.h;
let decoupe = null;
/** La tête et les yeux dans la pièce « corps » du modèle : ses sommets, ses triangles ; et le corps sans eux. */
export function decouper(geo) {
  if (decoupe?.de === geo) return decoupe;
  const P = geo.attributes.position, U = geo.attributes.uv, x = geo.index, n = P.count, ou = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), u = U.getX(i), v = U.getY(i); if (py < 1.46 || Math.abs(px) > 0.12) continue;
    if (u > ZONE.u0 && v < ZONE.v1 && !(u > 0.945 && v < 0.07 && py < 1.66)) ou[i] = 1; // la peau : la tête et le cou
    else if (Math.abs(Math.abs(px) - OEIL.x) < 0.0165 && Math.abs(py - OEIL.y) < 0.0165 && pz > 0.05 && v > 0.36) ou[i] = 2; // le globe des yeux
    else ou[i] = 3; // la bouche dedans, la cornée : jamais vues
  }
  const garde = [], reste = [], neuf = new Int32Array(n).fill(-1), de = [];
  for (let t = 0; t < x.count; t += 3) {
    const T = [x.getX(t), x.getX(t + 1), x.getX(t + 2)], z = T.map((i) => ou[i]);
    if (z.every((k) => k === 0)) reste.push(...T);
    else if (z.every((k) => k === 1) || z.every((k) => k === 2)) { if (z[0] === 2 && T.every((i) => P.getZ(i) < 0.075)) continue; for (const i of T) { if (neuf[i] < 0) { neuf[i] = de.length; de.push(i); } garde.push(neuf[i]); } }
  }
  return (decoupe = { de: geo, sommets: de, triangles: garde, oeil: de.map((i) => ou[i] === 2), corps: reste });
}

/** { tete, cheveux } : les géométries d'un joueur. mesures : tools/bola27/tetes/reperes.json ; G : son gabarit (silhouette.js). */
export function geometrieTete(geo, mesures, G = GABARIT) {
  const D = decouper(geo), n = D.sommets.length, A = geo.attributes, def = deformation(mesures, G), o = [0, 0, 0], q = [0, 0, 0], B = new Float32Array(n * 3), base = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3), uv = new Float32Array(n * 2), uv1 = new Float32Array(n * 2), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), N = new Float32Array(n * 3);
  const place = (x, y, z) => { def(x, y, z, o); return modeler(o[0], o[1], o[2], 'cou', G, q); };
  D.sommets.forEach((i, k) => {
    const x = A.position.getX(i), y = A.position.getY(i), z = A.position.getZ(i), u = A.uv.getX(i), v = A.uv.getY(i); B.set([x, y, z], k * 3); N.set([A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)], k * 3);
    if (D.oeil[k]) { const c = x < 0 ? 0 : 1; p.set(place(x, y, z), k * 3); uv[k * 2] = (c * (TAILLE.oeil + 8) + (((x - (c ? 1 : -1) * OEIL.x) / OEIL.r) * 0.5 + 0.5) * TAILLE.oeil) / TAILLE.l; uv[k * 2 + 1] = (TAILLE.tete + (0.5 - ((y - OEIL.y) / OEIL.r) * 0.5) * TAILLE.oeil) / TAILLE.h; }
    else {
      // la barbe : un relief, plus épais au menton
      const b = mesures.barbe ? barbe(x, y, z) * mesures.barbe * (0.7 + 0.5 * meches(x, y, z, [0.008, 0.012, 0.008])) * (0.6 + 0.6 * Math.max(0, z) / 0.12) : 0;
      place(x, y, z); p.set([q[0] + N[k * 3] * b, q[1] + N[k * 3 + 1] * b, q[2] + N[k * 3 + 2] * b], k * 3); uv[k * 2] = TX(u); uv[k * 2 + 1] = TY(v);
    }
    uv1[k * 2] = u; uv1[k * 2 + 1] = v;
    for (let j = 0; j < 4; j++) { si[k * 4 + j] = A.skinIndex.getComponent(i, j); sw[k * 4 + j] = A.skinWeight.getComponent(i, j); }
  });
  base.setAttribute('position', new THREE.BufferAttribute(B, 3));
  const g = new THREE.BufferGeometry(), poser = (h, P, U, U1, I, W) => { h.setAttribute('position', new THREE.BufferAttribute(P, 3)); h.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (U1) h.setAttribute('uv1', new THREE.BufferAttribute(U1, 2)); h.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); h.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return h; };
  // les cheveux : le cuir chevelu, recoupé une fois plus fin, soulevé mèche par mèche
  const T = D.triangles, M = new Float32Array(n); for (let k = 0; k < n; k++) M[k] = D.oeil[k] ? 0 : chevelure(B[k * 3], B[k * 3 + 1], B[k * 3 + 2], mesures);
  const cuir = [], peau = []; for (let t = 0; t < T.length; t += 3) { const a = M[T[t]], b = M[T[t + 1]], c = M[T[t + 2]]; if (a > 0 || b > 0 || c > 0) cuir.push(T[t], T[t + 1], T[t + 2]); if (!(a > 0.995 && b > 0.995 && c > 0.995) || mesures.coupe === 'chauve') peau.push(T[t], T[t + 1], T[t + 2]); }
  poser(g, p, uv, uv1, si, sw); g.setIndex(peau); normales(g, base);
  if (mesures.coupe === 'chauve') return { tete: g, cheveux: null };
  const V = [], vu = new Map(), I = [], pt = (a, b) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; if (!vu.has(k)) { vu.set(k, V.length); V.push([a, b]); } return vu.get(k); };
  for (let t = 0; t < cuir.length; t += 3) { const [a, b, c] = [cuir[t], cuir[t + 1], cuir[t + 2]], A3 = pt(a, a), B3 = pt(b, b), C3 = pt(c, c), ab = pt(a, b), bc = pt(b, c), ca = pt(c, a); I.push(A3, ab, ca, ab, B3, bc, ca, bc, C3, ab, bc, ca); }
  const m = V.length, hp = new Float32Array(m * 3), hb = new Float32Array(m * 3), hu = new Float32Array(m * 2), hi = new Uint8Array(m * 4), hw = new Float32Array(m * 4), S = coiffeur(mesures);
  V.forEach(([a, b], k) => {
    const c = (X, w) => (X[a * 3 + w] + X[b * 3 + w]) / 2, x = c(B, 0), y = c(B, 1), z = c(B, 2); let nx = c(N, 0), ny = c(N, 1), nz = c(N, 2); const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const H = coiffure(x, y, z, mesures), h = H.M > 0.02 ? H.h + 0.0006 : -0.0025, d = S(x, y, z, nx, ny, nz); place(x, y, z); hb.set([x, y, z], k * 3);
    hp.set([q[0] + d[0] * h, q[1] + d[1] * h, q[2] + d[2] * h], k * 3); hu.set([(uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2], k * 2);
    for (let j = 0; j < 4; j++) { hi[k * 4 + j] = si[a * 4 + j]; hw[k * 4 + j] = sw[a * 4 + j]; }
  });
  const hs = new THREE.BufferGeometry(); hs.setAttribute('position', new THREE.BufferAttribute(hb, 3)); const h = poser(new THREE.BufferGeometry(), hp, hu, null, hi, hw); h.setIndex(I); normales(h, hs);
  return { tete: g, cheveux: h };
}
/** Le sens des cheveux : droit hors du crâne pour les boucles, couché vers l'avant ou sur le côté pour les mèches. */
function coiffeur(t) {
  const F = COUPES[t.coupe]?.frange ?? 0, bas = COUPES[t.coupe]?.bas ? 1 : 0;
  const e = t.coupe === 'meche' ? [0.5, 0.35, 0.55] : t.coupe === 'court' ? [0.15, 0.25, 0.4] : t.coupe === 'long' ? [0, -0.6, 0] : [0, 0.25, 0], d = [0, 0, 0];
  return (x, y, z, nx, ny, nz) => { const k = t.coupe === 'long' ? 1 : Math.max(0, ny) + 0.15; d[0] = nx + e[0] * k; d[1] = ny + e[1] * k; d[2] = nz + e[2] * k; if (F && z > 0.06) { const f = F * Math.min(1, (z - 0.06) / 0.03); d[1] -= 0.55 * f; d[2] += 0.5 * f; } if (bas) d[1] -= 0.9 * Math.max(0, Math.min(1, (1.7 - y) / 0.05)); const l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l; return d; };
}
