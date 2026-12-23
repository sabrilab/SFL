// La tête de chaque joueur, prise dans le corps du footballeur (23/12/2026) : le visage, le cou et les yeux du modèle
// d'origine, déformés aux mesures du joueur (tete-visage.js), avec l'image cuite depuis sa photo ; ses cheveux et sa barbe,
// sculptés en mèches franches. Tout garde les os du corps : aucune jonction au cou, la tête tourne et plie avec lui.
import * as THREE from 'three';
import { ZONE, TAILLE, OEIL, COUPES, deformation, coiffure, chevelure, barbe, releverSourcil } from './tete-visage.js';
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
      let b = mesures.barbe ? barbe(x, y, z) * mesures.barbe * 0.24 * (0.5 + 0.7 * Math.max(0, z) / 0.12) * (y > 1.58 && Math.abs(x) < 0.045 ? 0.55 : 1) : 0;
      // le sourcil : taillé en relief
      b += releverSourcil(mesures.arc, place(x, y, z), N[k * 3 + 2]);
      p.set([q[0] + N[k * 3] * b, q[1] + N[k * 3 + 1] * b, q[2] + N[k * 3 + 2] * b], k * 3); uv[k * 2] = TX(u); uv[k * 2 + 1] = TY(v);
    }
    uv1[k * 2] = u; uv1[k * 2 + 1] = v;
    for (let j = 0; j < 4; j++) { si[k * 4 + j] = A.skinIndex.getComponent(i, j); sw[k * 4 + j] = A.skinWeight.getComponent(i, j); }
  });
  base.setAttribute('position', new THREE.BufferAttribute(B, 3));
  const g = new THREE.BufferGeometry(), poser = (h, P, U, U1, I, W) => { h.setAttribute('position', new THREE.BufferAttribute(P, 3)); h.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (U1) h.setAttribute('uv1', new THREE.BufferAttribute(U1, 2)); h.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); h.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return h; };
  // les cheveux : le cuir chevelu, recoupé une fois plus fin, soulevé mèche par mèche
  const T = D.triangles, M = new Float32Array(n); for (let k = 0; k < n; k++) M[k] = D.oeil[k] ? 0 : chevelure(B[k * 3], B[k * 3 + 1], B[k * 3 + 2], mesures);
  // (là où le dégradé finit, la peau peinte suffit : la calotte passe dessous)
  const dense = (k) => coiffure(B[k * 3], B[k * 3 + 1], B[k * 3 + 2], mesures).d;
  const cuir = [], peau = []; for (let t = 0; t < T.length; t += 3) { const a = M[T[t]], b = M[T[t + 1]], c = M[T[t + 2]]; if ((a > 0 || b > 0 || c > 0) && Math.max(dense(T[t]), dense(T[t + 1]), dense(T[t + 2])) > 0.03) cuir.push(T[t], T[t + 1], T[t + 2]); if (!(a > 0.995 && b > 0.995 && c > 0.995 && Math.min(dense(T[t]), dense(T[t + 1]), dense(T[t + 2])) > 0.75) || mesures.coupe === 'chauve') peau.push(T[t], T[t + 1], T[t + 2]); }
  poser(g, p, uv, uv1, si, sw); g.setIndex(peau); normales(g, base);
  if (mesures.coupe === 'chauve') return { tete: g, cheveux: null };
  return { tete: g, cheveux: coiffer({ B, N, uv, si, sw, cuir, place, q, mesures }) };
}

// ── les cheveux (23/12, les images de Bola : de vraies mèches sculptées, comme en pâte) ──
// Dessous, une calotte lisse posée sur le crâne ; dessus, des mèches une à une : un ruban bombé, large au milieu, pointu au
// bout, qui suit le crâne dans le sens de la coiffure. Une boucle est une mèche courte qui s'enroule.
//   pas : l'écart entre deux mèches ; long, large : leur taille (m) ; leve : ce qu'elles montent ; tour : de combien elles
//   s'enroulent (rad) ; sens : d'où elles vont ; brins : combien de pas le long.
const MECHES = {
  boucles: { pas: 0.0088, long: 0.05, large: 0.0088, leve: 0.0085, tour: 2.0, sens: 'vague' },
  touffe: { pas: 0.012, long: 0.036, large: 0.0088, leve: 0.012, tour: 3.4, sens: 'avant' },
  criniere: { pas: 0.0135, long: 0.05, large: 0.0095, leve: 0.012, tour: 2.8, sens: 'bas' },
  afro: { pas: 0.0105, long: 0.018, large: 0.0078, leve: 0.006, tour: 4, sens: 'hasard' },
  meche: { pas: 0.0145, long: 0.085, large: 0.0135, leve: 0.008, tour: 0.35, sens: 'arriere' },
  court: { pas: 0.0095, long: 0.03, large: 0.0066, leve: 0.004, tour: 0.4, sens: 'avant' },
  long: { pas: 0.013, long: 0.12, large: 0.0095, leve: 0.004, tour: 0.3, sens: 'bas' },
};
const SENS = { vague: (x, y, z, h) => { const a = 2.6 * Math.sin(x * 42 + 0.6) + 2.2 * Math.sin(z * 36 + 1.3) + 1.1 * (h - 0.5); return [Math.cos(a), 0.1, Math.sin(a) + 0.35]; }, arriere: (x, y, z, h) => [0.25 * Math.sign(x) * Math.abs(x) * 10 + (h - 0.5) * 0.25, 0.3, -1], avant: (x, y, z, h) => [(h - 0.5) * 0.7, 0, 1], bas: (x, y, z, h) => [x * 8 + (h - 0.5) * 0.3, -1, z > 0.05 ? 0.4 : -0.5], hasard: (x, y, z, h) => [Math.cos(h * 6.283), Math.sin(h * 12.1), Math.sin(h * 6.283)] };
const alea = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

function coiffer({ B, N, uv, si, sw, cuir, place, q, mesures }) {
  const S = MECHES[mesures.coupe] ?? null, br = [], p = [], u = [], I = [], W = [], col = [], X = [];
  const haut = (x, y, z) => { const H = coiffure(x, y, z, mesures); return { h: H.M > 0.02 ? H.h : -0.0025, H }; };
  const point = (bx, by, bz, d, h, k, c, t = k, b = [bx * 34, bz * 20, 0.37]) => { br.push(b[0], b[1], b[2]); place(bx, by, bz); p.push(q[0] + d[0] * h, q[1] + d[1] * h, q[2] + d[2] * h); u.push(uv[t * 2], uv[t * 2 + 1]); for (let j = 0; j < 4; j++) { I.push(si[k * 4 + j]); W.push(sw[k * 4 + j]); } col.push(c, c, c); return p.length / 3 - 1; };
  // la calotte
  const de = new Map(), dir = coiffeur(mesures);
  for (const k of cuir) { if (!de.has(k)) { const x = B[k * 3], y = B[k * 3 + 1], z = B[k * 3 + 2], { h, H } = haut(x, y, z), plein = Math.min(1, H.d * 2), d = dir(x, y, z, N[k * 3], N[k * 3 + 1], N[k * 3 + 2]); de.set(k, point(x, y, z, d, h > 0 ? h * (S ? 0.62 : 1) * plein - 0.0025 * (1 - Math.min(1, plein / 0.6)) : h, k, S ? 1 - 0.45 * plein : 1, k, S ? undefined : [x * 900, 0.5, 0.37])); } X.push(de.get(k)); }
  const calotte = p.length / 3, source = []; for (const k of de.keys()) source.push(B[k * 3], B[k * 3 + 1], B[k * 3 + 2]);
  // les mèches : semées sur le dessus, à distance les unes des autres
  if (S) {
    const cand = []; let plein = 0, top = -1; for (const k of de.keys()) { if (B[k * 3 + 1] > top) { top = B[k * 3 + 1]; plein = k; } const x = B[k * 3], y = B[k * 3 + 1], z = B[k * 3 + 2], { h, H } = haut(x, y, z); if (H.M > 0.75 && h > (COUPES[mesures.coupe].degrade ? 0.0075 : 0.004)) cand.push([k, h, alea(k)]); }
    // (les plus en avant d'abord : la lisière est pleine)
    cand.sort((a, b) => a[2] - b[2]); const pris = [], P3 = [0, 0, 0], N3 = [0, 0, 0], T3 = [0, 0, 0], K3 = [0, 0, 0]; let pres = 0;
    // le crâne au plus près d'un point : sa surface (moyenne de ses voisins), sa normale
    const coller = (x, y, z) => { let w = 0, best = 9; P3.fill(0); N3.fill(0); for (const k of de.keys()) { const dx = B[k * 3] - x, dy = B[k * 3 + 1] - y, dz = B[k * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; pres = k; } if (d > 4e-4) continue; const v = Math.exp(-d / 4e-5); w += v; for (let j = 0; j < 3; j++) { P3[j] += v * B[k * 3 + j]; N3[j] += v * N[k * 3 + j]; } } if (w < 1e-6) return false; for (let j = 0; j < 3; j++) P3[j] /= w; const l = Math.hypot(...N3) || 1; for (let j = 0; j < 3; j++) N3[j] /= l; const d = (x - P3[0]) * N3[0] + (y - P3[1]) * N3[1] + (z - P3[2]) * N3[2]; P3[0] = x - d * N3[0]; P3[1] = y - d * N3[1]; P3[2] = z - d * N3[2]; return true; };
    const SEG = 11, TR = 8; // (la section est striée : des brins peignés dans la mèche)
    for (const [k, , r] of cand) {
      const x0 = B[k * 3], y0 = B[k * 3 + 1], z0 = B[k * 3 + 2]; if (pris.some((a) => (a[0] - x0) ** 2 + (a[1] - y0) ** 2 + (a[2] - z0) ** 2 < S.pas * S.pas)) continue; pris.push([x0, y0, z0]);
      let x = x0, y = y0, z = z0; const L = S.long * (0.8 + 0.45 * alea(k + 5)), tour = S.tour * (alea(k + 9) < 0.5 ? -1 : 1) * (0.75 + 0.5 * alea(k + 3)), V0 = SENS[S.sens](x0, y0, z0, r), rangs = [];
      let ok = true;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG; if (!coller(x, y, z)) { ok = i > 2; break; }
        // la direction, couchée sur le crâne, tournée de l'enroulement
        const d = V0[0] * N3[0] + V0[1] * N3[1] + V0[2] * N3[2]; for (let j = 0; j < 3; j++) T3[j] = V0[j] - d * N3[j]; let l = Math.hypot(...T3) || 1; for (let j = 0; j < 3; j++) T3[j] /= l;
        const a = tour * (t - 0.2), ca = Math.cos(a), sa = Math.sin(a); K3[0] = N3[1] * T3[2] - N3[2] * T3[1]; K3[1] = N3[2] * T3[0] - N3[0] * T3[2]; K3[2] = N3[0] * T3[1] - N3[1] * T3[0];
        for (let j = 0; j < 3; j++) { const v = T3[j]; T3[j] = v * ca + K3[j] * sa; K3[j] = K3[j] * ca - v * sa; }
        const { h } = haut(P3[0], P3[1], P3[2]), w = S.large * Math.sqrt(Math.max(0.02, Math.sin(Math.PI * Math.min(0.985, 0.14 + 0.85 * t)))) * (0.85 + 0.3 * alea(k + 1)), e = Math.max(h, 0.002) * 0.62 + S.leve * Math.sin(Math.PI * Math.min(1, 0.15 + 0.85 * t)) * (0.7 + 0.6 * alea(k + 2)) - 0.0012, rang = [];
        for (let c = 0; c <= TR; c++) { const b = (Math.PI * c) / TR, cote = Math.cos(b) * w, strie = 0.5 + 0.5 * Math.cos(b * 5 + alea(k) * 6 + t * 1.2), sur = Math.sin(b) * w * (0.56 + 0.05 * strie); rang.push(point(P3[0], P3[1], P3[2], [N3[0] * (e + sur) + K3[0] * cote, N3[1] * (e + sur) + K3[1] * cote, N3[2] * (e + sur) + K3[2] * cote], 1, pres, (0.4 + 0.95 * Math.sin(b) * (0.55 + 0.45 * t)) * (0.72 + 0.42 * strie) + 0.12 * (alea(k + 4) - 0.5), plein, [b, t, alea(k + 7)])); }
        rangs.push(rang); x = P3[0] + (T3[0] * L) / SEG; y = P3[1] + (T3[1] * L) / SEG; z = P3[2] + (T3[2] * L) / SEG;
      }
      if (ok) for (let i = 1; i < rangs.length; i++) for (let c = 0; c < TR; c++) { const a = rangs[i - 1][c], b = rangs[i - 1][c + 1], e = rangs[i][c], f = rangs[i][c + 1]; X.push(a, b, e, b, f, e); }
    }
  }
  const g = new THREE.BufferGeometry(), src = new THREE.BufferGeometry(), sp = new Float32Array(p); sp.set(source.slice(0, calotte * 3)); src.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(u), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setAttribute('aBrin', new THREE.BufferAttribute(new Float32Array(br), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(I), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(W), 4)); g.setIndex(X); return normales(g, src);
}
/** Le sens des cheveux : droit hors du crâne pour les boucles, couché vers l'avant ou sur le côté pour les mèches. */
function coiffeur(t) {
  const F = COUPES[t.coupe]?.frange ?? 0, bas = COUPES[t.coupe]?.bas ? 1 : 0;
  const e = t.coupe === 'meche' ? [0.5, 0.35, 0.55] : t.coupe === 'court' ? [0.15, 0.25, 0.4] : t.coupe === 'long' ? [0, -0.6, 0] : [0, 0.25, 0], d = [0, 0, 0];
  return (x, y, z, nx, ny, nz) => { const k = t.coupe === 'long' ? 1 : Math.max(0, ny) + 0.15; d[0] = nx + e[0] * k; d[1] = ny + e[1] * k; d[2] = nz + e[2] * k; if (F && z > 0.06) { const f = F * Math.min(1, (z - 0.06) / 0.03); d[1] -= 0.55 * f; d[2] += 0.5 * f; } if (bas) d[1] -= 0.9 * Math.max(0, Math.min(1, (1.7 - y) / 0.05)); const l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l; return d; };
}
