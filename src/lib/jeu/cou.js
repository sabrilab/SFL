// Le cou (22/12/2026, Bola : « une passe aussi sur le cou, parce que le cou pose encore problème sur les joueurs actuels »).
// Mesuré en coupe, dans le vrai jeu : la tête apportait un cou plus étroit que le col, et posé trop en arrière. Devant, un vide
// de deux centimètres laissait voir le moignon du cou d'origine ; derrière, la nuque sortait par-dessus le col ; et dès que la
// tête se penchait, elle gonflait en boule, son bord du bas à l'air.
//
// Ici, le cou de n'importe quelle tête (kit, maison, Tripo) est remodelé, une fois, sur le col de ce corps-là :
//   · le bord du col est relevé sur le maillot (bordCol), angle par angle ; le cou l'emplit, à deux millimètres près, et descend
//     dessous ; plus haut il rejoint la mâchoire et la nuque telles que la tête les a (faireCou) ;
//   · chaque point dit à quoi il tient : au buste (comme le col), à la nuque, ou à la tête (attribut aCou : x, y) ; la carte
//     graphique le mène avec eux (rendu/materiaux.js plierCou). Le cou tourne et se penche d'un bout à l'autre, sans gonfler ni
//     se pincer, et reste dans le col quoi que fasse la tête ;
//   · en bas, il prend la teinte de peau du corps, celle du V du maillot (aCou.z).
//
// Repères : la tête, 1 = la demi-hauteur de la tête (13 cm), l'origine à la base du crâne, y vers le haut, z vers l'avant ; le
// monde au repos, en mètres, le joueur face à +z.
import * as THREE from 'three';

export const ANGLES = 48, AXE = -0.006; // le bord du col, tous les 7,5° ; l'axe du cou (z, m)
const JEU = 0.003;               // m : entre la peau et le bord du col
const VE = [0.84, 0.95];         // (cosinus) l'ouverture du V : la peau du cou y passe devant le bord et rejoint celle de la poitrine
const CREUX = [0.005, 0.011, 0.026]; // m : le cou se resserre d'autant au-dessus du col (devant et derrière, sur les côtés), sur cette hauteur : il naît de l'épaule, il n'y est pas planté
const NU = [0.056, 0.05];         // m : le cou sculpté quitte les épaules et s'affine à ce rayon, sur cette hauteur
const FOND = 0.05;               // m : ce que le cou descend sous le bord du col
const DESSOUS = [0.12, 0.3, 0.6, 1]; // les rangs de peau ajoutés sous le bord de la tête (parts de cette descente)
const lisse = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; // (a > b : à l'envers)
const mel = (a, b, t) => a + (b - a) * t;
const v = new THREE.Vector3(), n = new THREE.Vector3(), inv = new THREE.Matrix4();

/**
 * Le bord du col d'un maillot (SkinnedMesh, posé au repos) : à chaque angle autour du cou (0 : devant), son rayon, sa hauteur
 * (m) et la pente du tissu dessous (m de rayon par m de descente). C'est la ligne la plus haute du tissu près de l'axe, coupée
 * angle par angle dans ses arêtes.
 */
export function bordCol(maillot) {
  const g = maillot.geometry, x = g.index, m = x ? x.count : g.attributes.position.count, I = (k) => (x ? x.getX(k) : k), pts = new Map();
  const lire = (i) => {
    let p = pts.get(i); if (p) return p;
    maillot.getVertexPosition(i, v).applyMatrix4(maillot.matrixWorld); p = [v.x, v.y, v.z - AXE, Math.hypot(v.x, v.z - AXE)]; pts.set(i, p); return p;
  };
  const r = new Float64Array(ANGLES), y = new Float64Array(ANGLES).fill(-9), coupes = Array.from({ length: ANGLES }, () => []), PAS = (2 * Math.PI) / ANGLES;
  for (let t = 0; t < m; t += 3) for (let k = 0; k < 3; k++) {
    const A = lire(I(t + k)), D = lire(I(t + ((k + 1) % 3))); if (Math.min(A[3], D[3]) > 0.1 || Math.min(A[3], D[3]) < 0.02) continue;
    const a = Math.atan2(A[0], A[2]); let e = Math.atan2(D[0], D[2]) - a; if (e > Math.PI) e -= 2 * Math.PI; if (e < -Math.PI) e += 2 * Math.PI;
    if (Math.abs(e) > 1.2) continue; // (le fond du maillot, fermé sous le cou)
    for (let j = Math.ceil(Math.min(a, a + e) / PAS), fin = Math.max(a, a + e) / PAS; j <= fin; j++) {
      const s = Math.sin(j * PAS), c = Math.cos(j * PAS), p = A[0] * c - A[2] * s, q = D[0] * c - D[2] * s, w = p === q ? 0 : p / (p - q); if (w < 0 || w > 1) continue;
      const R = mel(A[0], D[0], w) * s + mel(A[2], D[2], w) * c, Y = mel(A[1], D[1], w), n = ((j % ANGLES) + ANGLES) % ANGLES;
      coupes[n].push(R, Y); if (Y > y[n]) { y[n] = Y; r[n] = R; }
    }
  }
  // (la pente : du bord au tissu deux centimètres et demi plus bas)
  const p = new Float64Array(ANGLES);
  for (let k = 0; k < ANGLES; k++) { let e = 9; for (let c = 0; c < coupes[k].length; c += 2) { const d = y[k] - coupes[k][c + 1], o = Math.abs(d - 0.025); if (coupes[k][c] > r[k] && d > 0.01 && o < e) { e = o; p[k] = (coupes[k][c] - r[k]) / d; } } }
  // un tour de lissage : le tissu a des plis, pas la peau
  const doux = (T) => T.map((e, k) => 0.5 * e + 0.25 * (T[(k + 1) % ANGLES] + T[(k + ANGLES - 1) % ANGLES]));
  return { r: doux(r), y: doux(y), p: doux(p) };
}
/** Le bord du col à l'angle a : B.r, B.y, B.p. */
const B = { r: 0, y: 0, p: 0 };
function auCol(col, a) {
  const k = ((a / (2 * Math.PI)) * ANGLES + 2 * ANGLES) % ANGLES, i = Math.floor(k), j = (i + 1) % ANGLES, t = k - i;
  B.r = mel(col.r[i], col.r[j], t); B.y = mel(col.y[i], col.y[j], t); B.p = mel(col.p[i], col.p[j], t);
  return B;
}

const cols = new WeakMap();
/**
 * Le maillot dont le col tient au buste : une géométrie neuve, la même pour tous les joueurs. Le col du modèle tenait pour un
 * tiers à l'os de la tête : repliée sous la vraie (taille 0,0001), celle-ci le tirait à elle, et il étranglait le cou, sept
 * centimètres de profondeur pour onze de large ; et il tournait avec la tête, que la peau du cou traversait par endroits.
 */
export function colDuBuste(maillot, nomDe) {
  const g0 = maillot.geometry; if (cols.has(g0)) return cols.get(g0);
  const noms = maillot.skeleton.bones.map(nomDe), buste = noms.indexOf('spine2'), I = g0.attributes.skinIndex, W = g0.attributes.skinWeight, g = g0.clone();
  if (buste < 0) return g0;
  const I1 = I.clone(), W1 = W.clone();
  for (let i = 0; i < I.count; i++) {
    let pris = 0, place = -1; const c = [0, 1, 2, 3];
    for (const k of c) { const n = noms[I.getComponent(i, k)], w = W.getComponent(i, k); if (/^(head|neck)/.test(n) && w > 0) { pris += w; W1.setComponent(i, k, 0); place = k; } }
    if (!pris) continue;
    const deja = c.find((k) => I.getComponent(i, k) === buste && W.getComponent(i, k) > 0);
    if (deja !== undefined) place = deja; else I1.setComponent(i, place, buste);
    W1.setComponent(i, place, W1.getComponent(i, place) + pris);
  }
  g.setAttribute('skinIndex', I1); g.setAttribute('skinWeight', W1);
  cols.set(g0, g); return g;
}

/** Le bord du bas d'une tête (la boucle du cou) : ses arêtes [a, b] ; null s'il n'y en a pas. */
function bordDuBas(g, un, I, m) {
  const P = g.attributes.position, N = P.count, aretes = new Map();
  for (let t = 0; t < m; t += 3) for (let k = 0; k < 3; k++) {
    const a = I(t + k), b = I(t + ((k + 1) % 3)), p = un[a], q = un[b]; if (p === q) continue;
    const c = p < q ? p * N + q : q * N + p, e = aretes.get(c); if (e) e[2]++; else aretes.set(c, [a, b, 1]);
  }
  // un bord : une arête qui n'a qu'un triangle ; celui du cou est la boucle qui passe par le point le plus bas (les autres
  // sont les yeux et la bouche)
  const bords = [...aretes.values()].filter((e) => e[2] === 1), voisins = new Map(); let bas = -1;
  for (const [a, b] of bords) for (const [i, j] of [[un[a], un[b]], [un[b], un[a]]]) { (voisins.get(i) ?? voisins.set(i, []).get(i)).push(j); if (bas < 0 || P.getY(i) < P.getY(bas)) bas = i; }
  if (bas < 0 || P.getY(bas) > -0.05) return null;
  const boucle = new Set([bas]), file = [bas]; while (file.length) for (const j of voisins.get(file.pop())) if (!boucle.has(j)) { boucle.add(j); file.push(j); }
  return bords.filter(([a]) => boucle.has(un[a]));
}

/**
 * La même tête, son cou posé dans ce col ; versMonde : de la tête au monde, au repos. Rend une géométrie neuve (à libérer), ou null
 * si la tête n'a pas de cou.
 */
export function faireCou(g, col, versMonde) {
  const P0 = g.attributes.position, N = P0.count, x = g.index, m = x ? x.count : N, I = (k) => (x ? x.getX(k) : k);
  // les sommets confondus (coutures des UV) n'en font qu'un
  const uns = new Map(), un = new Int32Array(N);
  for (let i = 0; i < N; i++) { const c = `${Math.round(P0.getX(i) * 4e3)},${Math.round(P0.getY(i) * 4e3)},${Math.round(P0.getZ(i) * 4e3)}`; if (!uns.has(c)) uns.set(c, i); un[i] = uns.get(c); }
  const bord = bordDuBas(g, un, I, m); if (!bord) return null;
  const rang = new Map(), soude = new Map(), base = []; for (const [a, b] of bord) for (const i of [a, b]) if (!rang.has(i)) { if (!soude.has(un[i])) soude.set(un[i], base.length); rang.set(i, base.length); base.push(i); }
  const R = DESSOUS.length, total = N + base.length * R, q = new THREE.BufferGeometry();
  for (const [nom, a] of Object.entries(g.attributes)) {
    const T = a.isInterleavedBufferAttribute ? a.data.array.constructor : a.array.constructor, s = a.itemSize, neuf = new THREE.BufferAttribute(new T(total * s), s, a.normalized);
    for (let i = 0; i < N; i++) for (let k = 0; k < s; k++) neuf.setComponent(i, k, a.getComponent(i, k));
    base.forEach((i, j) => { for (let r = 0; r < R; r++) for (let k = 0; k < s; k++) neuf.setComponent(N + j * R + r, k, a.getComponent(i, k)); });
    q.setAttribute(nom, neuf);
  }
  const L = []; for (let k = 0; k < m; k++) L.push(I(k));
  for (const [a, b] of bord) {
    const ja = rang.get(a), jb = rang.get(b); let a0 = a, b0 = b;
    for (let r = 0; r < R; r++) { const a1 = N + ja * R + r, b1 = N + jb * R + r; L.push(b0, a0, a1, b0, a1, b1); a0 = a1; b0 = b1; }
  }
  q.setIndex(L);

  // ── la forme ──
  // un point du cou est entre le bord du col (u = 0) et la limite de la tête (u = 1) : la gorge devant, la mâchoire sur les
  // côtés, la naissance des cheveux derrière
  const P = q.attributes.position, C = new THREE.BufferAttribute(new Float32Array(total * 3), 3), part = new Float32Array(total);
  inv.copy(versMonde).invert();
  const e = v.setFromMatrixScale(versMonde).y, O = new THREE.Vector3().setFromMatrixPosition(versMonde); // (m par unité de tête ; la base du crâne)
  for (let i = 0; i < total; i++) {
    const s = i < N ? i : base[Math.floor((i - N) / R)], sous = i < N ? 0 : DESSOUS[(i - N) % R];
    v.fromBufferAttribute(P0, s).applyMatrix4(versMonde);
    const a = Math.atan2(v.x, v.z - AXE), r0 = Math.hypot(v.x, v.z - AXE), ca = Math.cos(a), K = auCol(col, a);
    const haut = O.y + e * (-0.02 + 0.66 * Math.pow(0.5 - 0.5 * ca, 0.9)), h = Math.max(0.012, haut - K.y);
    // (ce qui avance sous la mâchoire est la tête, si bas que ce soit)
    const menton = lisse(v.z - O.z, 0.2 * e, 0.36 * e) * lisse(ca, 0.3, 0.7);
    let y = v.y, u = (y - K.y) / h;
    if (sous) { y = mel(y, K.y - FOND, sous); u = (y - K.y) / h; } // (les rangs ajoutés finissent la descente, dans le maillot)
    const tete = Math.max(lisse(u, 0.45, 1), menton), moule = 1 - Math.max(lisse(u, 0.4, 1.05), menton);
    part[i] = moule;
    const mt = Math.min(1, Math.max(0, (y - K.y) / (col.nu ? NU[1] : CREUX[2]))), cx = col.nu ? Math.max(0, K.r - NU[0]) : mel(CREUX[1], CREUX[0], ca * ca), // (nu : le cou sculpté monte déjà du col, joueur-sculpte.js ; il se prolonge)
      ve = col.nu ? 1 : lisse(ca, ...VE), f = Math.max(0, K.y - y);
    // au-dessus du col, le cou se creuse ; dessous, il rentre dans le maillot. Dans le V, il coule sur la poitrine d'un rien
    // plus haut qu'elle, et n'y plonge qu'un centimètre et demi plus bas, à la même pente : le raccord ne se voit pas
    const r1 = K.r - cx * mt * (2 - mt) + mel(-JEU - 0.12 * f, 0.001 + Math.min(f, 0.016) * (K.p - 0.14) - Math.max(0, f - 0.016), ve), r = mel(r0, r1, moule);
    if (moule > 0) { v.set(Math.sin(a) * r, y, AXE + ca * r).applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); }
    const buste = (1 - lisse(u, 0.02, 0.6)) * (1 - menton), nuque = Math.max(0, 1 - buste - tete);
    C.setXYZ(i, buste, nuque, (1 - lisse(u, 0.1, 0.75)) * (1 - menton));
  }
  q.setAttribute('aCou', C);

  // ── les normales de ce qui a bougé ──
  const N1 = q.attributes.normal;
  if (N1) {
    const S = new Float64Array(total * 3), A = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), cle = (i) => (i < N ? un[i] : N + soude.get(un[base[Math.floor((i - N) / R)]]) * R + ((i - N) % R));
    for (let t = 0; t < L.length; t += 3) {
      A.fromBufferAttribute(P, L[t]); D.fromBufferAttribute(P, L[t + 1]).sub(A); E.fromBufferAttribute(P, L[t + 2]).sub(A); D.cross(E);
      for (let k = 0; k < 3; k++) { const j = cle(L[t + k]) * 3; S[j] += D.x; S[j + 1] += D.y; S[j + 2] += D.z; }
    }
    for (let i = 0; i < total; i++) {
      if (part[i] <= 0.01) continue; const j = cle(i) * 3; n.set(S[j], S[j + 1], S[j + 2]); if (n.lengthSq() < 1e-14) continue; n.normalize();
      v.fromBufferAttribute(N1, i).lerp(n, lisse(part[i], 0, 0.5)).normalize(); N1.setXYZ(i, v.x, v.y, v.z);
    }
  }
  q.userData = { ...g.userData, cou: true };
  return q;
}
