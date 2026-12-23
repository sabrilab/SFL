// Le visage de chaque joueur sur la tête d'origine du footballeur (23/12/2026, Bola : « c'est la tête qui fait encore moche »,
// « partir de cette tête qu'on va déformer pour faire les différents joueurs […] et mettre un autre texturing »).
//
// La tête du modèle (Ch38) tenait déjà au corps, cou compris, avec de vraies oreilles et une vraie bouche : elle était repliée
// sous une tête posée dessus. Elle revient, et ce fichier en fait celle de chacun, sans rien générer ni payer :
//   - deformer() : le visage prend les mesures lues sur la photo du studio (yeux, sourcils, nez, bouche, menton, largeurs) ;
//   - cuire() : sa peau, dans le dépliage de la tête. De face, la photo, débarrassée de l'ombre du studio ; sur les côtés, le
//     bord du visage prolongé jusqu'à l'oreille ; derrière, la peau d'origine à la teinte du joueur.
// Rien ici ne touche au DOM ni à three : la cuisson se fait hors du jeu (tools/bola27/tetes/), et pourra se faire sur
// l'appareil pour une photo prise dans le jeu.

/** La zone de la tête dans la planche d'origine du corps, et celle de la nouvelle image (une bande pour les yeux dessous). */
export const ZONE = { u0: 0.503, v0: 0, u1: 0.998, v1: 0.322 };
export const TAILLE = { l: 768, h: 576, tete: 500, oeil: 72 };
/** Les yeux (le centre de l'œil gauche du modèle, son demi-côté dessiné), en mètres. */
export const OEIL = { x: 0.0322, y: 1.6497, r: 0.0165 };

/** Les repères de la tête d'origine, en mètres. */
const BASE = { cou: 1.497, menton: 1.529, levre: 1.566, bouche: 1.5795, nez: 1.603, yeux: 1.6495, sourcil: 1.6695, haut: 1.722, sommet: 1.764, mb: 0.027, aile: 0.0185, oeil: 0.077, joue: 0.068, nezLarge: 0.073 };
const RECUL = 1.7; // la distance de l'appareil (m) : le nez vient vers lui, les oreilles s'en éloignent
const PLAN = 0.083; // le plan des pupilles (z)

const borne = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mele = (a, b, t) => a + (b - a) * t;

/** Une courbe qui passe par des points et ne revient jamais en arrière (Fritsch-Carlson) ; droite au-delà des bouts. */
function courbe(X, Y) {
  const n = X.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= X[0]) return Y[0] + (x - X[0]); if (x >= X[n - 1]) return Y[n - 1] + (x - X[n - 1]);
    let i = 0; while (x > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/**
 * La déformation d'un joueur : (x, y, z) de la tête d'origine → la sienne, écrit dans out. `t` : ses mesures en centimètres
 * (tools/bola27/tetes/reperes.json), lues sur sa photo mise à l'échelle de la tête par l'écart des yeux.
 */
export function deformation(t, style = null) {
  const c = (v, b) => (v == null ? b : v / 100), B = BASE;
  const fy = courbe([B.cou, B.menton, B.levre, B.bouche, B.nez, B.yeux, B.sourcil, B.haut, B.sommet],
    [B.cou, c(t.menton, B.menton), c(t.levre, B.levre), c(t.bouche, B.bouche), c(t.nez, B.nez), B.yeux, c(t.sourcil, B.sourcil), B.haut, B.sommet]);
  // (les bords du visage sont plus loin de l'appareil que les yeux : un peu plus larges qu'ils n'ont l'air)
  const loin = 1 + 0.075 / RECUL, rO = borne(((t.od - t.og) / 200) * loin / B.oeil, 0.9, 1.1), rJ = borne(((t.jd - t.jg) / 200) * loin / B.joue, 0.86, 1.14);
  const N = [
    [1.545, courbe([0, 0.055], [0, 0.055 * rJ])],
    [B.bouche, courbe([0, B.mb, B.joue], [0, c(t.mb, B.mb), B.joue * rJ])],
    [1.608, courbe([0, B.aile, B.nezLarge], [0, c(t.aile, B.aile), (B.nezLarge * (rJ + rO)) / 2])],
    [B.yeux, courbe([0, 0.0325, B.oeil], [0, 0.0325, B.oeil * rO])],
    [1.7, courbe([0, 0.07], [0, 0.07 * rO])],
  ];
  return (x, y, z, out) => {
    const ax = Math.abs(x), devant = doux(-0.02, 0.045, z);
    let i = 0; while (i < N.length - 2 && y > N[i + 1][0]) i++;
    const f = doux(N[i][0], N[i + 1][0], y), nx = mele(N[i][1](ax), N[i + 1][1](ax), f);
    out[0] = Math.sign(x) * mele(ax, nx, doux(1.497, 1.54, y) * (1 - 0.8 * doux(1.72, 1.764, y)));
    out[1] = mele(y, fy(y), devant); out[2] = z; return style ? styliser(out, style) : out;
  };
}

// ── les cheveux et la barbe, sculptés ──
const hacher = (i, j, k, s) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683) + Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Des mèches : une cellule par mèche, 1 au milieu, 0 au creux entre deux ; `e` : leur taille (m) dans chaque sens. */
export function meches(x, y, z, e) {
  const X = x / e[0], Y = y / e[1], Z = z / e[2], i0 = Math.floor(X), j0 = Math.floor(Y), k0 = Math.floor(Z); let d1 = 9, d2 = 9;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const a = i0 + i, b = j0 + j, c = k0 + k, d = Math.hypot(a + hacher(a, b, c, 1) - X, b + hacher(a, b, c, 2) - Y, c + hacher(a, b, c, 3) - Z);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return borne((d2 - d1) * 1.6);
}
/** Les coiffures : hauteur sur le dessus et sur les côtés (m), taille des mèches, élan vers l'avant, et le bas dégradé ou non. */
export const COUPES = {
  ras: { haut: 0.004, cote: 0.002, grain: [0.006, 0.006, 0.006], relief: 0.2, degrade: 0.5 },
  court: { haut: 0.013, cote: 0.004, grain: [0.011, 0.02, 0.022], relief: 0.6, degrade: 0.7 },
  boucles: { haut: 0.021, cote: 0.005, grain: [0.0135, 0.0135, 0.0135], relief: 1, degrade: 1 },
  touffe: { haut: 0.05, cote: 0.016, grain: [0.017, 0.017, 0.017], relief: 0.9, degrade: 0.4, frange: 1 },
  criniere: { haut: 0.04, cote: 0.042, grain: [0.018, 0.024, 0.018], relief: 0.9, degrade: 0, frange: 0.8, bas: 1 },
  meche: { haut: 0.027, cote: 0.006, grain: [0.012, 0.03, 0.04], relief: 0.7, degrade: 0.8 },
  afro: { haut: 0.045, cote: 0.03, grain: [0.015, 0.015, 0.015], relief: 0.45, degrade: 0.2 },
  long: { haut: 0.02, cote: 0.016, grain: [0.013, 0.06, 0.02], relief: 0.6, degrade: 0 },
  chauve: { haut: 0, cote: 0, grain: [0.01, 0.01, 0.01], relief: 0, degrade: 1 },
};
const LIGNE = courbe([0, 30, 42, 52, 60, 67, 78, 90, 100, 112, 125, 140, 180], [0, -0.003, -0.009, -0.021, -0.045, -0.076, -0.069, -0.067, -0.075, -0.1, -0.125, -0.145, -0.153]);
/** La part de cheveux en un point du crâne d'origine (0 à la lisière, 1 dedans) ; racine : la hauteur du front (cm). */
export function chevelure(x, y, z, t) {
  const f = (Math.atan2(Math.abs(x), z - 0.01) * 180) / Math.PI, r = ((t.racine ?? 172) / 100 - 1.722) * (1 - doux(35, 62, f));
  const oreille = doux(0.08, 0.084, Math.abs(x)) * doux(1.669, 1.664, y) * doux(0.035, 0.025, z); // l'oreille reste dehors
  return doux(-0.002, 0.007, y - (1.722 + r + LIGNE(f))) * (COUPES[t.coupe]?.bas ? 1 : 1 - oreille);
}
/** Le volume d'une coiffure en un point : { h : l'épaisseur (m), m : la mèche (0 au creux, 1 au milieu), d : la densité }. */
export function coiffure(x, y, z, t) {
  const S = COUPES[t.coupe] ?? COUPES.court, M = chevelure(x, y, z, t), haut = doux(1.685, 1.735, y + 0.25 * Math.max(0, z - 0.05)), m = meches(x + z * 0.3, y, z, S.grain);
  const h = mele(S.cote, S.haut * (t.volume ?? 1), haut) * (1 - S.relief * 0.55 * (1 - m)) * doux(0.05, 1, M) * mele(0.45, 1, doux(0.0, 0.022, y - 1.7 - ((t.racine ?? 172) / 100 - 1.722) + 0.6 * Math.max(0, 0.09 - z)));
  return { h, m, d: M * mele(1 - 0.75 * S.degrade * (1 - doux(1.6, 1.69, y)), 1, haut) * (t.coupe === 'chauve' ? 0.16 * doux(1.74, 1.69, y) : 1), M };
}
/** La part de barbe en un point de la tête d'origine : la mâchoire, le menton, la moustache ; ni les lèvres, ni les pommettes. */
export function barbe(x, y, z) {
  const ax = Math.abs(x), haut = mele(1.592, 1.603, doux(0.045, 0.07, ax)) + 0.024 * doux(0.05, 0.012, z) * doux(0.055, 0.072, ax), bas = mele(1.519, 1.562, doux(0.1, -0.005, z));
  const zone = doux(haut + 0.007, haut - 0.014, y) * doux(bas - 0.007, bas + 0.006, y) * doux(mele(-0.01, 0.006, doux(1.565, 1.6, y)), mele(0.004, 0.016, doux(1.565, 1.6, y)), z) * (1 - doux(0.069, 0.073, ax) * doux(1.588, 1.594, y));
  const levres = 1 - doux(1.25, 0.85, Math.hypot(ax / 0.031, (y - 1.5775) / 0.0145)), joue = 1 - doux(1.1, 0.8, Math.hypot((ax - 0.043) / 0.02, (y - 1.603) / 0.03));
  return zone * levres * joue;
}

/** Le dessin du jeu, par-dessus la ressemblance : les yeux plus grands, la mâchoire taillée, l'arcade marquée. */
function styliser(o, g) {
  const s = Math.sign(o[0]), ax = Math.abs(o[0]), y = o[1], z = o[2], devant = doux(0.02, 0.07, z);
  const dx = ax - 0.0325, dy = y - 1.6495, d = Math.hypot(dx, dy * 1.15), k = (0.17 + 0.16 * (g.trait ?? 0)) * (1 - doux(0.012, 0.03, d)) * devant;
  let nx = ax + dx * k, ny = y + dy * k, nz = z;
  nz += 0.0022 * doux(1.657, 1.667, y) * doux(1.688, 1.676, y) * devant; // l'arcade
  const m = doux(1.6, 1.558, y) * doux(1.515, 1.545, y) * doux(0.02, 0.05, ax); nx *= 1 + (0.045 + 0.075 * g.gras - 0.02 * g.fin) * m; // la mâchoire
  nx *= 1 + 0.07 * g.gras * doux(1.55, 1.59, y) * doux(1.66, 1.62, y); // les joues
  nz += 0.004 * doux(0.03, 0.008, ax) * doux(1.555, 1.54, y) * devant; // le menton
  o[0] = s * nx; o[1] = ny; o[2] = nz; return o;
}

/** Le lissage d'une image à un canal (trois passages de moyenne), poids compris : `val` et `pds` sont modifiés. */
function lisser(val, pds, l, h, r) {
  const tmp = new Float32Array(Math.max(l, h));
  const passe = (a, n, pas, debut) => { let s = 0; for (let i = -r; i <= r; i++) s += a[debut + borne(i, 0, n - 1) * pas]; for (let i = 0; i < n; i++) { tmp[i] = s / (2 * r + 1); s += a[debut + borne(i + r + 1, 0, n - 1) * pas] - a[debut + borne(i - r, 0, n - 1) * pas]; } for (let i = 0; i < n; i++) a[debut + i * pas] = tmp[i]; };
  for (const a of [val, pds]) for (let k = 0; k < 3; k++) { for (let y = 0; y < h; y++) passe(a, l, 1, y * l); for (let x = 0; x < l; x++) passe(a, h, l, x); }
  for (let i = 0; i < val.length; i++) val[i] = pds[i] > 1e-4 ? val[i] / pds[i] : 0;
}

const G = { l: 200, h: 300, pas: 0.001, y0: 1.8 }; // le visage redressé : un point par millimètre
/**
 * La photo redressée dans le repère de la tête : lire(x, y, out) rend sa couleur (0-1) au point x, y (mètres) du plan des yeux,
 * l'ombre du studio enlevée (la moitié claire et la moitié sombre du visage se rejoignent).
 */
export function lirePhoto(photo, yeux) {
  const [ax, ay, bx, by] = yeux, mx = (ax + bx) / 2, my = (ay + by) / 2, dx = (bx - ax) / 0.065, dy = (by - ay) / 0.065, { data, l, h } = photo, n = data.length / (l * h);
  const brut = (x, y, out) => {
    const e = 1.6495 - y, px = borne(mx + x * dx - e * dy, 0, l - 1.001), py = borne(my + x * dy + e * dx, 0, h - 1.001), i = px | 0, j = py | 0, u = px - i, v = py - j, o = (j * l + i) * n;
    for (let k = 0; k < 3; k++) out[k] = ((data[o + k] * (1 - u) + data[o + n + k] * u) * (1 - v) + (data[o + l * n + k] * (1 - u) + data[o + l * n + n + k] * u) * v) / 255;
    return out;
  };
  const C = [0, 0, 0], N = G.l * G.h, lum = new Float32Array(N), pds = new Float32Array(N), L0 = new Float32Array(N), D = new Float32Array(N);
  const pour = (f) => { for (let j = 0; j < G.h; j++) for (let i = 0; i < G.l; i++) f(j * G.l + i, (i - G.l / 2 + 0.5) * G.pas, G.y0 - j * G.pas); };
  pour((k, x, y) => { brut(x, y, C); L0[k] = Math.log(0.3 * C[0] + 0.59 * C[1] + 0.11 * C[2] + 0.03); D[k] = (x / 0.068) ** 2 + ((y - 1.63) / 0.105) ** 2 < 1 ? 1 : 0; pds[k] = D[k]; lum[k] = D[k] * L0[k]; });
  // 1. la moitié claire et la moitié sombre se rejoignent
  lisser(lum, pds, G.l, G.h, 13);
  // (une joue restée dans le noir n'a plus de couleur à éclaircir : elle prend le reflet de l'autre)
  const gain = new Float32Array(N), reflet = new Float32Array(N); pour((k, x) => { const b = k - Math.round(x / G.pas - 0.5) * 2 - 1; reflet[k] = pds[k] > 1e-4 && pds[b] > 1e-4 ? doux(0.3, 0.75, lum[b] - lum[k]) : 0; gain[k] = pds[k] > 1e-4 && pds[b] > 1e-4 ? borne(lum[b] - lum[k], -1.1, 1.1) / 2 : 0; });
  // 2. sur la peau seule (ni barbe, ni sourcils, ni cheveux), les grandes ombres et les reflets des projecteurs s'effacent
  const milieu = []; pour((k, x, y) => { if (Math.abs(x) < 0.05 && y > 1.605 && y < 1.69 && (Math.abs(y - 1.6555) > 0.018)) milieu.push(L0[k] + gain[k]); });
  milieu.sort((a, b) => a - b); const ton = milieu[Math.floor(milieu.length * 0.55)];
  pour((k) => { const v = L0[k] + gain[k], p = D[k] * doux(ton - 0.75, ton - 0.35, v); pds[k] = p + D[k] * 1e-3; lum[k] = pds[k] * (p > 0 ? v : ton); });
  lisser(lum, pds, G.l, G.h, 9);
  pour((k) => { if (pds[k] > 1e-5) gain[k] += borne(ton - lum[k], -1.2, 0.8) * 0.72 * Math.min(1, pds[k] * 6); });
  const teinte = Math.exp(ton), R = [0, 0, 0];
  lisser(reflet, pds.fill(1), G.l, G.h, 5);
  return (x, y, out) => {
    brut(x, y, out); const i = borne(Math.round(x / G.pas + G.l / 2 - 0.5), 0, G.l - 1), j = borne(Math.round((G.y0 - y) / G.pas), 0, G.h - 1), k = Math.exp(gain[j * G.l + i]);
    const m = reflet[j * G.l + i], k2 = m > 0.01 ? Math.exp(gain[j * G.l + G.l - 1 - i]) : 0; if (m > 0.01) brut(-x, y, R);
    for (let c = 0; c < 3; c++) out[c] = mele(out[c] * k, R[c] * k2, m);
    // (un reflet de projecteur : ramené juste au-dessus de la peau)
    const L = 0.3 * out[0] + 0.59 * out[1] + 0.11 * out[2], haut = teinte * 1.12; if (L > haut) { const r = (haut + (L - haut) * 0.22) / L; for (let c = 0; c < 3; c++) out[c] *= r; }
    for (let c = 0; c < 3; c++) out[c] = Math.min(1, out[c]); return out;
  };
}

/** Le coup de pinceau (filtre de Kuwahara) : chaque point prend la moyenne du coin le plus calme autour de lui. La peau devient lisse et franche, les traits gardent leur bord. */
function peindreAPlat(data, l, h, r, part) {
  const L = l + 1, S = new Float64Array(L * (h + 1) * 4);
  for (let y = 0; y < h; y++) { const s = [0, 0, 0, 0]; for (let x = 0; x < l; x++) { const o = (y * l + x) * 3, a = data[o], b = data[o + 1], c = data[o + 2], g = 0.3 * a + 0.59 * b + 0.11 * c; s[0] += a; s[1] += b; s[2] += c; s[3] += g * g; for (let k = 0; k < 4; k++) S[((y + 1) * L + x + 1) * 4 + k] = S[(y * L + x + 1) * 4 + k] + s[k]; } }
  const out = new Uint8ClampedArray(l * h * 3), v = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    let mV = Infinity, m = [0, 0, 0];
    for (const [dx, dy] of [[-r, -r], [0, -r], [-r, 0], [0, 0]]) {
      const x0 = borne(x + dx, 0, l - 1), y0 = borne(y + dy, 0, h - 1), x1 = borne(x + dx + r + 1, 1, l), y1 = borne(y + dy + r + 1, 1, h), n = (x1 - x0) * (y1 - y0);
      for (let k = 0; k < 4; k++) v[k] = (S[(y1 * L + x1) * 4 + k] - S[(y0 * L + x1) * 4 + k] - S[(y1 * L + x0) * 4 + k] + S[(y0 * L + x0) * 4 + k]) / n;
      const g = 0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2], q = v[3] - g * g; if (q < mV) { mV = q; m = [v[0], v[1], v[2]]; }
    }
    const o = (y * l + x) * 3, g = 0.3 * m[0] + 0.59 * m[1] + 0.11 * m[2]; for (let c = 0; c < 3; c++) out[o + c] = mele(data[o + c], g + (m[c] - g) * 1.05, part);
  }
  data.set(out);
}

/** Les points du dépliage, une fois pour toutes les têtes : pour chaque texel, son triangle et sa place dedans. `T` : { p, n, uv, ix } de la tête seule. */
export function deplier(T) {
  const { l, tete: h } = TAILLE, tri = new Int32Array(l * h).fill(-1), bar = new Float32Array(l * h * 2), { uv, ix } = T;
  const U = (i) => ((uv[i * 2] - ZONE.u0) / (ZONE.u1 - ZONE.u0)) * l, V = (i) => ((uv[i * 2 + 1] - ZONE.v0) / (ZONE.v1 - ZONE.v0)) * h;
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]], ax = U(a), ay = V(a), bx = U(b), by = V(b), cx = U(c), cy = V(c), D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy)) - 1); y <= Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - 1); x <= Math.min(l - 1, Math.ceil(Math.max(ax, bx, cx)) + 1); x++) {
      const px = x + 0.5, py = y + 0.5, wa = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / D, wb = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / D, m = Math.min(wa, wb, 1 - wa - wb), k = y * l + x;
      if (m >= -1e-4 || (tri[k] < 0 && m > -0.35)) { tri[k] = t; bar[k * 2] = wa; bar[k * 2 + 1] = wb; }
    }
  }
  return { tri, bar };
}

/**
 * Cuit l'image d'un joueur : { data (RVB), l, h, peau, cheveux }. T : la tête seule (et ses normales), plan : deplier(T),
 * atlas : la planche d'origine { data, l, h }, photo : { data, l, h }, yeux : ses pupilles sur la photo, t : ses mesures.
 */
export function cuire({ T, plan, atlas, photo, yeux, t }) {
  const { l, h, tete, oeil } = TAILLE, lire = lirePhoto(photo, yeux), def = deformation(t), P = [0, 0, 0], C = [0, 0, 0], E = [0, 0, 0], A = [0, 0, 0], data = new Uint8ClampedArray(l * h * 3);
  const n = atlas.data.length / (atlas.l * atlas.h);
  // la peau du joueur : la couleur la plus courante des pommettes et du front (sans la barbe, ni les reflets)
  const tons = [[], [], []]; for (const [x0, x1, y0, y1] of [[0.028, 0.05, 1.608, 1.628], [-0.05, -0.028, 1.608, 1.628], [-0.025, 0.025, 1.68, 1.692]]) for (let y = y0; y < y1; y += 0.0015) for (let x = x0; x < x1; x += 0.0015) { lire(x, y, C); for (let k = 0; k < 3; k++) tons[k].push(C[k]); }
  const peau = tons.map((a) => a.sort((x, y) => x - y)[Math.floor(a.length * 0.5)]);
  const Lp = 0.3 * peau[0] + 0.59 * peau[1] + 0.11 * peau[2], PEAU0 = [0.755, 0.6, 0.505]; // la peau de la planche d'origine, au même endroit
  const decale = courbe([1.529, 1.5795, 1.608, 1.6495], [t.xb ?? 0, t.xb ?? 0, t.xnez ?? 0, 0].map((v) => v / 100));
  const vers = (x, y, z, out) => { // un point de sa tête → la photo
    const f = RECUL / (RECUL + PLAN - z), d = y > 1.6495 ? 0 : (y < 1.529 ? (t.xb ?? 0) / 100 : decale(y)) * (1 - doux(0.03, 0.06, Math.abs(x)));
    return lire(x * f + d, 1.6495 + (y - 1.6495) * f, out);
  };
  // le bord du visage, à chaque hauteur : sa couleur moyenne (jamais plus sombre que la peau à l'ombre)
  const bord = []; for (let j = 0; j < 300; j++) { const y = 1.5 + j * 0.001, s = [0, 0, 0]; let m = 0; for (const c of [-1, 1]) for (let k = 0; k < 8; k++) { lire(c * (0.043 + k * 0.001), y, C); for (let q = 0; q < 3; q++) s[q] += C[q]; m++; } bord.push(s.map((v, q) => borne(v / m, peau[q] * 0.8, peau[q] * 1.12))); }
  for (let pas = 0; pas < 3; pas++) for (let q = 0; q < 3; q++) { const v = bord.map((b) => b[q]); for (let j = 0; j < 300; j++) { let s = 0, m = 0; for (let k = -10; k <= 10; k++) if (v[j + k] != null) { s += v[j + k]; m++; } bord[j][q] = s / m; } }
  // la barbe et les cheveux : leur couleur, et la force de la barbe, lues sur la photo
  const sombre = (x0, x1, y0, y1, part) => { const L = []; for (let y = y0; y < y1; y += 0.0012) for (let x = x0; x < x1; x += 0.0012) { lire(x, y, C); L.push([C[0], C[1], C[2]]); } L.sort((u, v) => u[0] + u[1] + u[2] - v[0] - v[1] - v[2]); return L[Math.floor(L.length * part)]; };
  const som = (c) => c[0] + c[1] + c[2], r0 = (t.racine ?? 172) / 100, men0 = (t.menton ?? 153) / 100, cheveux = t.cheveux ?? (t.coupe === 'chauve' ? sombre(-0.02, 0.02, men0 + 0.002, men0 + 0.016, 0.4) : sombre(-0.03, 0.03, r0 + 0.004, r0 + 0.018, 0.45)), poils = sombre(-0.02, 0.02, men0 + 0.002, men0 + 0.016, 0.4);
  const force = borne((0.86 - som(poils) / som(peau)) / 0.42);
  const frange = COUPES[t.coupe]?.frange ? 1 : 0, { p, n: nn, ix } = T, { tri, bar } = plan;
  for (let y = 0; y < tete; y++) for (let x = 0; x < l; x++) {
    const k = y * l + x, o = k * 3, q = tri[k];
    const au = (ZONE.u0 + ((x + 0.5) / l) * (ZONE.u1 - ZONE.u0)) * atlas.l - 0.5, av = (ZONE.v0 + ((y + 0.5) / tete) * (ZONE.v1 - ZONE.v0)) * atlas.h - 0.5, ai = borne(au | 0, 0, atlas.l - 2), aj = borne(av | 0, 0, atlas.h - 2), fu = au - ai, fv = av - aj, ao = (aj * atlas.l + ai) * n;
    for (let c = 0; c < 3; c++) A[c] = ((atlas.data[ao + c] * (1 - fu) + atlas.data[ao + n + c] * fu) * (1 - fv) + (atlas.data[ao + atlas.l * n + c] * (1 - fu) + atlas.data[ao + atlas.l * n + n + c] * fu) * fv) / 255;
    if (q < 0) { for (let c = 0; c < 3; c++) data[o + c] = peau[c] * 255; continue; }
    const i0 = ix[q] * 3, i1 = ix[q + 1] * 3, i2 = ix[q + 2] * 3, wa = bar[k * 2], wb = bar[k * 2 + 1], wc = 1 - wa - wb, mix = (a, c) => a[i0 + c] * wa + a[i1 + c] * wb + a[i2 + c] * wc;
    const bx = mix(p, 0), by = mix(p, 1), bz = mix(p, 2), nz = mix(nn, 2), ny = mix(nn, 1), ax = Math.abs(bx); def(bx, by, bz, P);
    // la peau d'origine à sa teinte (les oreilles, le cou) ; sous les cheveux et la barbe de la planche, la peau unie
    const oreille = ax > 0.071 && by < 1.665 && by > 1.592 && bz < 0.03, uni = oreille ? 1 - doux(0.1, 0.24, A[0]) : 1 - doux(0.45, 0.62, A[0]) * doux(1.56, 1.5, by) * 0.6;
    // (près de l'œil et du front, la teinte du bord de la photo : elle rejoint la peau en allant vers l'oreille)
    const bd = bord[borne(Math.round((Math.min(P[1], r0 - 0.012) - 1.5) * 1000), 100, 299)], vb = doux(-0.01, 0.05, bz) * doux(1.59, 1.62, by) * 0.8;
    for (let c = 0; c < 3; c++) { const g = mele(borne(A[c] / PEAU0[c], 0.3, 1.2), 0.97, uni); E[c] = mele(peau[c], bd[c], vb) * Math.pow(g, 0.7); }
    // la barbe hors de la photo : sous la mâchoire et jusqu'à l'oreille ; et la patte
    const mB = meches(bx, by, bz, [0.006, 0.008, 0.006]), patte = doux(0.008, 0.016, bz) * doux(0.046, 0.03, bz) * doux(0.058, 0.068, ax) * doux(0.081, 0.077, ax) * doux(1.59, 1.605, by) * doux(1.668, 1.655, by);
    const B = Math.max(barbe(bx, by, bz), patte * 0.85) * force; for (let c = 0; c < 3; c++) E[c] = mele(E[c], poils[c] * (0.75 + 0.45 * mB), B * 0.92);
    // de face, la photo ; ses bords, brûlés par les projecteurs, restent dehors
    const bordX = mele(0.063, 0.052, doux(1.585, 1.62, by)); let face = doux(0.3, 0.62, nz) * doux(0.02, 0.05, bz) * (1 - doux(-0.2, -0.62, ny) * (by < 1.55 ? 1 : 0)) * doux(1.514, 1.532, by) * doux(bordX + 0.008, bordX - 0.014, Math.abs(P[0]));
    face *= 1 - 0.9 * frange * doux(1.673, 1.682, P[1]); // (les boucles de la photo, tombées sur le front : celles de la coiffure les remplacent)
    if (face > 0) { vers(P[0], P[1], P[2], C); const L = 0.3 * C[0] + 0.59 * C[1] + 0.11 * C[2], u = 0.38 * doux(0.45, 0.8, L / Lp); for (let c = 0; c < 3; c++) E[c] = mele(E[c], mele(C[c], (peau[c] * L) / Lp, u), face); }
    // les cheveux : leur couleur, sombre entre les mèches, claire dessus ; un dégradé laisse voir la peau
    const H = coiffure(bx, by, bz, t), mF = H.d > 0 ? meches(bx, by * 0.6, bz * 0.5, [0.003, 0.012, 0.012]) : 0; if (H.d > 0) for (let c = 0; c < 3; c++) E[c] = mele(E[c], Math.min(1, cheveux[c] * (0.72 + 0.36 * H.m + 0.28 * mF) + 0.012 * mF), H.d);
    for (let c = 0; c < 3; c++) data[o + c] = E[c] * 255;
  }
  peindreAPlat(data, l, tete, 3, 0.7);
  // les yeux : la photo elle-même, sur le globe (les paupières et l'œil s'accordent toujours)
  for (let j = 0; j < h - tete; j++) for (let i = 0; i < l; i++) {
    const cote = i < oeil + 4 ? -1 : 1, x0 = cote < 0 ? 0 : oeil + 8, fx = borne((i - x0 + 0.5) / oeil), fy = borne((j + 0.5) / oeil);
    vers(cote * OEIL.x + (fx - 0.5) * 2 * OEIL.r, OEIL.y - (fy - 0.5) * 2 * OEIL.r, PLAN + 0.004, C);
    for (let c = 0; c < 3; c++) data[((tete + j) * l + i) * 3 + c] = C[c] * 255;
  }
  return { data, l, h, peau, cheveux, poils, force };
}
