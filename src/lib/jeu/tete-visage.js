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
export const TAILLE = { l: 2048, h: 1536, tete: 1334, oeil: 192 };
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
  return { h, m, d: M * mele(1 - S.degrade * (1 - doux(1.615, 1.7, y)), 1, haut) * (t.coupe === 'chauve' ? 0.16 * doux(1.74, 1.69, y) : 1), M };
}
/** Le dessin des lèvres : la hauteur (m) de celle du haut et de celle du bas à une distance du milieu ; leur jonction. */
const BOUCHE = 0.0262;
function levres(ax) {
  const u = borne(1 - (ax / BOUCHE) ** 2);
  return { u, fil: 1.5792 - 0.0006 * doux(0.015, 0.026, ax), hl: 0.0084 * Math.pow(u, 0.85) * (1 - 0.24 * Math.exp(-((ax / 0.0035) ** 2)) + 0.08 * Math.exp(-(((ax - 0.007) / 0.004) ** 2))), bl: 0.0116 * Math.pow(u, 0.62) };
}
/** La part de barbe en un point de la tête d'origine : le collier le long de la mâchoire, le bouc, la moustache qui les rejoint. */
export function barbe(x, y, z) {
  const ax = Math.abs(x), devant = doux(0.05, 0.07, z);
  // le collier : du menton à l'oreille, son bord du haut descend droit de la patte vers la bouche
  const haut = mele(1.571, 1.598, doux(0.03, 0.072, ax)) + 0.03 * doux(0.05, 0.02, z) * doux(0.055, 0.07, ax), bas = mele(1.519, 1.553, doux(0.1, 0.012, z));
  const collier = doux(haut + 0.007, haut - 0.006, y) * doux(bas - 0.005, bas + 0.004, y) * doux(mele(0.012, 0.018, doux(1.56, 1.6, y)), mele(0.016, 0.022, doux(1.56, 1.6, y)), z);
  // autour de la bouche : la moustache, ses coins qui tombent, le bouc
  const e = Math.hypot(ax / 0.043, (y - 1.5775) / (y > 1.5775 ? 0.0168 : 0.026)), L = levres(ax), hors = y > L.fil ? y - L.fil - L.hl : L.fil - y - L.bl; // un anneau : dehors rond, dedans la bouche
  const anneau = doux(1.1, 0.78, e) * mele(1, 0.72, doux(0.004, 0, ax) * doux(1.584, 1.589, y)) * doux(-0.0002, 0.0013, hors + 0.004 * doux(BOUCHE - 0.001, BOUCHE + 0.002, ax)) * (y > L.fil ? 1 : doux(0.014, 0.0205, ax)), bouc = doux(0.011, 0.006, ax) * doux(1.5672, 1.5655, y) * doux(1.54, 1.55, y);
  const lobe = 1 - doux(0.0725, 0.0745, ax) * doux(1.572, 1.577, y); // (le lobe de l'oreille)
  return Math.max(collier * lobe, devant * Math.max(anneau, bouc));
}

/** Le relief d'un sourcil (m) en un point déjà déformé ; arc : [hauteur, pente, creux, épaisseur], lu sur la photo (cuire). */
export function releverSourcil(arc, P, nz) {
  if (!arc || nz < 0.2 || P[2] < 0.04) return 0; const f = RECUL / (RECUL + PLAN - P[2]), x = Math.abs(P[0] * f), y = 1.6495 + (P[1] - 1.6495) * f; if (x < 0.007 || x > 0.06) return 0;
  const d = Math.abs(y - arc[0] - arc[1] * (x - 0.034) - arc[2] * (x - 0.034) ** 2) / ((arc[3] / 2) * mele(1, 0.35, doux(0.036, 0.057, x))); return 0.0016 * doux(1.35, 0.5, d) * doux(0.008, 0.013, x) * doux(0.06, 0.05, x);
}
/** Le dessin du jeu, par-dessus la ressemblance : les yeux plus grands, la mâchoire taillée, l'arcade marquée. */
function styliser(o, g) {
  const s = Math.sign(o[0]), ax = Math.abs(o[0]), y = o[1], z = o[2], devant = doux(0.02, 0.07, z);
  const dx = ax - 0.0325, dy = y - 1.6495, d = Math.hypot(dx, dy * 1.15), k = (0.2 + 0.14 * (g.trait ?? 0)) * (1 - doux(0.012, 0.03, d)) * devant;
  let nx = ax + dx * k, ny = y + dy * k, nz = z;
  nz += 0.0046 * doux(1.657, 1.667, y) * doux(1.69, 1.676, y) * devant; // l'arcade
  nz += 0.0025 * doux(0.011, 0.004, ax) * doux(1.6, 1.61, y) * doux(1.665, 1.65, y) * devant; if (y > 1.61) nx *= 1 - 0.1 * doux(0.014, 0.006, ax) * doux(1.61, 1.625, y) * doux(1.655, 1.645, y) * devant; // l'arête du nez
  nx *= 1 + 0.03 * doux(1.6, 1.622, y) * doux(1.65, 1.632, y) * doux(0.035, 0.055, ax) - 0.02 * doux(1.572, 1.587, y) * doux(1.612, 1.597, y) * doux(0.03, 0.05, ax) * (1 - 0.8 * g.gras) * devant; // la pommette, et le creux dessous
  nx *= 1 + (0.03 + 0.035 * g.gras - 0.02 * g.fin) * doux(1.585, 1.562, y) * doux(1.525, 1.548, y) * doux(0.03, 0.055, ax) - 0.05 * doux(1.56, 1.54, y) * doux(1.505, 1.53, y) * doux(0.02, 0.04, z); // l'angle de la mâchoire, le menton plus étroit
  nx *= 1 + 0.03 * g.gras * doux(1.55, 1.59, y) * doux(1.66, 1.62, y); // les joues
  nz += 0.0045 * doux(0.03, 0.01, ax) * doux(1.558, 1.543, y) * devant; // le menton
  ny += 0.0028 * doux(0.013, 0.028, ax) * doux(0.045, 0.034, ax) * doux(1.56, 1.572, y) * doux(1.595, 1.582, y) * devant; // le coin des lèvres, un rien relevé
  // les volumes : les lèvres pleines et le creux dessous, la pommette qui avance, l'orbite, le pli de la paupière, l'aile du nez, la tempe
  const g2 = (cx, cy, rx, ry) => Math.exp(-(((ax - cx) / rx) ** 2) - ((y - cy) / ry) ** 2) * devant;
  nz += 0.0026 * g2(0, 1.5705, 0.016, 0.0045) + 0.0018 * g2(0.006, 1.5835, 0.013, 0.0032) - 0.0024 * g2(0, 1.558, 0.016, 0.005) - 0.0009 * g2(0, 1.593, 0.0028, 0.007) + 0.0032 * g2(0.047, 1.624, 0.014, 0.01) - 0.0004 * g2(0.046, 1.594, 0.015, 0.016) - 0.0034 * g2(0.0185, 1.657, 0.006, 0.008) + 0.0013 * g2(0.034, 1.6565, 0.014, 0.0024) - 0.0014 * g2(0.034, 1.6612, 0.015, 0.0022) + 0.0012 * g2(0.034, 1.6405, 0.012, 0.003) + 0.0016 * g2(0, 1.61, 0.007, 0.007);
  nx += 0.0022 * g2(0.054, 1.624, 0.014, 0.01) - 0.0018 * doux(0.05, 0.062, ax) * Math.exp(-(((y - 1.69) / 0.016) ** 2));
  // le cou : les deux cordes qui descendent de l'oreille au sternum, le creux entre elles
  if (y < 1.57 && z > -0.03) { const l = 0.01 + (y - 1.455) * 0.52, v = doux(1.445, 1.465, y) * doux(1.565, 1.53, y), r = 0.0042 * Math.exp(-(((ax - l) / 0.0085) ** 2)) * v; nz += r - 0.003 * Math.exp(-((ax / 0.009) ** 2)) * doux(1.49, 1.462, y) * doux(1.44, 1.45, y); nx += r * 0.4; }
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

// ── le visage peint (23/12, les images de Bola : « comme ça le joueur ») : rien de la photo n'est collé. On y lit les couleurs
// (peau, cheveux, barbe, yeux) et la forme des sourcils ; le visage est dessiné, à bords francs, sur les traits du modèle, que
// la déformation a déjà mis à leur place. ──
/** L'ouverture de l'œil gauche du modèle : [x, haut, bas]. */
const FENTE = [[0.0207, 1.6477, 1.6472], [0.0227, 1.65, 1.6455], [0.0258, 1.6516, 1.645], [0.0288, 1.6525, 1.6445], [0.0333, 1.653, 1.644], [0.0378, 1.6525, 1.6445], [0.0408, 1.6515, 1.645], [0.0437, 1.65, 1.646], [0.046, 1.6476, 1.6472]];
const lireFente = (x, k) => { const n = FENTE.length; if (x <= FENTE[0][0]) return FENTE[0][k]; if (x >= FENTE[n - 1][0]) return FENTE[n - 1][k]; let i = 0; while (x > FENTE[i + 1][0]) i++; return mele(FENTE[i][k], FENTE[i + 1][k], (x - FENTE[i][0]) / (FENTE[i + 1][0] - FENTE[i][0])); };
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

/** Les sourcils lus sur la photo : leur milieu et leur épaisseur (m) selon la distance au nez, les deux côtés ensemble, lissés. */
function sourcils(lire, Lp, t) {
  const C = [0, 0, 0], y0 = (t.sourcil ?? 167) / 100, X = [], Y = [], E = [];
  for (let x = 0.012; x <= 0.056; x += 0.002) {
    let s = 0, sy = 0; for (const c of [-1, 1]) for (let y = y0 - 0.011; y <= y0 + 0.012; y += 0.0006) { lire(c * x, y, C); const v = doux(0.72, 0.42, lum(C) / Lp) * doux(0.014, 0.008, Math.abs(y - y0)); s += v; sy += v * y; }
    if (s > 2) { X.push(x); Y.push(sy / s); E.push((s * 0.0006) / 2); }
  }
  // une parabole passe par les milieux ; l'épaisseur, la leur, un peu plus franche
  if (X.length < 6) return { arc: [y0 + 0.003, -0.05, -9, 0.0055], milieu: (x) => y0 + 0.004 * doux(0.012, 0.04, x) - 0.006 * doux(0.042, 0.058, x), epais: 0.0055 };
  const S = Array.from({ length: 5 }, (_, k) => X.reduce((a, x) => a + (x - 0.034) ** k, 0)), T = [0, 1, 2].map((k) => X.reduce((a, x, i) => a + Y[i] * (x - 0.034) ** k, 0));
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const M = [0, 1, 2].map((r) => [S[r], S[r + 1], S[r + 2]]), D = det(M), K = [0, 1, 2].map((c) => det(M.map((l, r) => l.map((v, k) => (k === c ? T[r] : v)))) / D);
  const tri = [...E].sort((a, b) => a - b);
  const ep = borne(tri[Math.floor(tri.length * 0.6)] * 1.1, 0.005, 0.0074);
  return { arc: [K[0], K[1], borne(K[2], -14, 0), ep], milieu: (x) => K[0] + K[1] * (x - 0.034) + borne(K[2], -14, 0) * (x - 0.034) ** 2, epais: borne(tri[Math.floor(tri.length * 0.6)] * 1.1, 0.005, 0.0074) };
}

/**
 * Peint l'image d'un joueur : { data (RVB), l, h, peau, cheveux }. T : la tête seule (ses normales, et ao : son ombre propre
 * par sommet), plan : deplier(T), photo : { data, l, h }, yeux : ses pupilles sur la photo, t : ses mesures.
 */
export function cuire({ T, plan, photo, yeux, t }) {
  const { l, h, tete, oeil } = TAILLE, lire = lirePhoto(photo, yeux), def = deformation(t), P = [0, 0, 0], C = [0, 0, 0], E = [0, 0, 0], data = new Uint8ClampedArray(l * h * 3);
  // la peau : la couleur la plus courante des pommettes et du front, un peu plus chaude et pleine que sous le flash
  const tons = [[], [], []]; for (const [x0, x1, y0, y1] of [[0.028, 0.05, 1.608, 1.628], [-0.05, -0.028, 1.608, 1.628], [-0.025, 0.025, 1.68, 1.692]]) for (let y = y0; y < y1; y += 0.0015) for (let x = x0; x < x1; x += 0.0015) { lire(x, y, C); for (let k = 0; k < 3; k++) tons[k].push(C[k]); }
  const lue = tons.map((a) => a.sort((x, y) => x - y)[Math.floor(a.length * 0.5)]), Lp = lum(lue), peau = lue.map((c, k) => borne((Lp + (c - Lp) * 1.2) * mele([0.93, 0.95, 0.96][k], [0.98, 0.92, 0.88][k], doux(0.3, 0.5, Lp)), 0.03, 0.9));
  const sombre = (x0, x1, y0, y1, part) => { const L = []; for (let y = y0; y < y1; y += 0.0012) for (let x = x0; x < x1; x += 0.0012) { lire(x, y, C); L.push([C[0], C[1], C[2]]); } L.sort((u, v) => u[0] + u[1] + u[2] - v[0] - v[1] - v[2]); return L[Math.floor(L.length * part)]; };
  const som = (c) => c[0] + c[1] + c[2], r0 = (t.racine ?? 172) / 100, men0 = (t.menton ?? 153) / 100, cheveux = t.cheveux ?? (t.coupe === 'chauve' ? sombre(-0.02, 0.02, men0 + 0.002, men0 + 0.016, 0.4) : sombre(-0.03, 0.03, r0 + 0.004, r0 + 0.018, 0.45)), poils = sombre(-0.02, 0.02, men0 + 0.002, men0 + 0.016, 0.4);
  const force = t.barbe ? 1 : borne((0.86 - som(poils) / som(lue)) / 0.42) * 0.45, brun = poils.map((c, k) => mele(c, peau[k] * [0.3, 0.24, 0.2][k], 0.3)); // (une barbe d'un jour : une ombre)
  const S = sourcils(lire, Lp, t), noirS = cheveux.map((c, k) => Math.min(c, peau[k] * 0.42) * 0.9 + 0.01);
  // l'iris : ce que la photo montre autour de la pupille, éclairci
  const ir = [0, 0, 0]; for (const c of [-1, 1]) for (const [dx, dy] of [[-0.0035, -0.001], [0.0035, -0.001], [0, -0.0035]]) { lire(c * 0.0325 + dx, 1.6495 + dy, C); for (let k = 0; k < 3; k++) ir[k] += C[k] / 6; }
  const Li = lum(ir), iris = ir.map((c, k) => borne((Li + (c - Li) * 1.05) * 1.1 + [0.075, 0.05, 0.028][k], 0.04, 0.5));
  const { p, n: nn, ix, ao } = T, { tri, bar } = plan, frange = COUPES[t.coupe]?.frange ? 1 : 0;
  const vers = (c, part) => { for (let k = 0; k < 3; k++) E[k] = mele(E[k], c[k], part); };
  for (let y = 0; y < tete; y++) for (let x = 0; x < l; x++) {
    const k = y * l + x, o = k * 3, q = tri[k]; if (q < 0) { for (let c = 0; c < 3; c++) data[o + c] = peau[c] * 255; continue; }
    const i0 = ix[q] * 3, i1 = ix[q + 1] * 3, i2 = ix[q + 2] * 3, wa = bar[k * 2], wb = bar[k * 2 + 1], wc = 1 - wa - wb, mix = (a, c) => a[i0 + c] * wa + a[i1 + c] * wb + a[i2 + c] * wc;
    const bx = mix(p, 0), by = mix(p, 1), bz = mix(p, 2), nz = mix(nn, 2), ax = Math.abs(bx), devant = doux(0.045, 0.07, bz); def(bx, by, bz, P);
    const occ = ao ? ao[ix[q]] * wa + ao[ix[q + 1]] * wb + ao[ix[q + 2]] * wc : 1, tache = (cx, cy, r) => Math.exp(-(((ax - cx) / r) ** 2 + ((by - cy) / r) ** 2)) * devant;
    // la peau : unie, plus rose aux joues, au nez et aux oreilles, l'ombre chaude dans les creux
    for (let c = 0; c < 3; c++) E[c] = peau[c];
    const rose = 0.16 * tache(0.043, 1.612, 0.02) + 0.26 * tache(0, 1.607, 0.012) + 0.3 * doux(0.07, 0.078, ax) * doux(1.59, 1.6, by) * doux(1.67, 1.662, by) * doux(0.035, 0.02, bz); for (let c = 0; c < 3; c++) E[c] *= 1 - rose * [0.05, 0.3, 0.32][c];
    for (let c = 0; c < 3; c++) E[c] *= Math.pow(borne(occ * 1.12, 0.05, 1), [0.85, 1.15, 1.25][c]);
    // le modelé peint : le creux des orbites, sous la pommette, les tempes, sous la mâchoire ; l'arête du nez et la pommette prennent le jour
    const creuxV = 0.62 * Math.exp(-(((ax - 0.021) / 0.009) ** 2) - ((by - 1.6585) / 0.009) ** 2) * devant + 0.42 * Math.exp(-(((ax - 0.034) / 0.018) ** 2) - ((by - 1.661) / 0.006) ** 2) * devant + 0.05 * Math.exp(-(((ax - 0.055 - (by - 1.6) * 0.5) / 0.012) ** 2) - ((by - 1.597) / 0.016) ** 2) + 0.16 * doux(0.055, 0.07, ax) * doux(1.655, 1.68, by) + 0.2 * doux(1.553, 1.53, by) * doux(1.485, 1.525, by) + 0.16 * Math.exp(-(((ax - 0.0135) / 0.004) ** 2) - ((by - 1.628) / 0.018) ** 2) * devant;
    for (let c = 0; c < 3; c++) E[c] *= 1 - creuxV * [0.42, 0.56, 0.6][c];
    const jour = 0.13 * Math.exp(-((ax / 0.0045) ** 2)) * doux(1.605, 1.615, by) * doux(1.665, 1.655, by) * devant + 0.1 * tache(0.045, 1.627, 0.011) + 0.06 * tache(0, 1.69, 0.025); for (let c = 0; c < 3; c++) E[c] *= 1 + jour;
    // les lèvres
    const mb = BOUCHE, { u, fil, hl, bl } = levres(ax);
    if (devant > 0 && ax < mb) {
      const enHaut = by > fil, d = enHaut ? (by - fil) / hl : (fil - by) / bl, L = doux(1.04, 0.94, d) * doux(0, 0.12, u); // un bord franc
      vers(enHaut ? peau.map((c, k) => c * mele([0.8, 0.6, 0.58][k], [0.9, 0.72, 0.7][k], d)) : peau.map((c, k) => c * mele([0.86, 0.64, 0.62][k], [0.98, 0.78, 0.76][k], Math.exp(-(((d - 0.45) / 0.3) ** 2)))), L * 0.92);
      vers(peau.map((c, k) => c * [0.36, 0.17, 0.15][k]), 0.85 * doux(0.0011, 0.0004, Math.abs(by - fil)) * doux(0, 0.1, u));
    }
    // la paupière : le trait des cils, le pli
    if (devant > 0 && ax > 0.018 && ax < 0.05) {
      const hf = lireFente(ax, 1), bf = lireFente(ax, 2), dh = by - hf, bout = doux(0.0195, 0.024, ax) * doux(0.0495, 0.0465, ax);
      vers(peau.map((c, k) => c * [0.62, 0.45, 0.42][k]), 0.55 * bout * doux(0.0012, 0.0003, Math.abs(dh - 0.0048 - 0.0012 * doux(0.03, 0.045, ax))));
      if (dh > -0.004) vers([0.05, 0.03, 0.028], bout * doux(mele(0.0012, 0.0022, doux(0.025, 0.044, ax)) + 0.0004, mele(0.0012, 0.0022, doux(0.025, 0.044, ax)) - 0.0002, dh) * doux(-0.0045, -0.0035, by - bf - 0.004));
      vers(peau.map((c, k) => c * [0.6, 0.38, 0.36][k]), 0.6 * bout * doux(0.0011, 0.0002, Math.abs(by - bf + 0.0003)));
    }
    // les sourcils : pleins, taillés
    const f = RECUL / (RECUL + PLAN - P[2]), fx = Math.abs(P[0] * f), fy = 1.6495 + (P[1] - 1.6495) * f;
    if (devant > 0 && fx > 0.007 && fx < 0.062 && nz > 0) {
      const m = S.milieu(fx), e = (S.epais / 2) * mele(0.92, 1.12, doux(0.012, 0.024, fx)) * mele(1, 0.28, doux(0.036, 0.057, fx)), d = Math.abs(fy - m) - e, dans = doux(0.0007, -0.0003, d) * doux(0.0098, 0.0112, fx - (fy - m) * 0.25) * doux(0.0585, 0.056, fx);
      vers(noirS.map((c, k) => mele(c, peau[k] * [0.32, 0.21, 0.15][k], 0.62) * (0.8 + 0.4 * doux(-e, e, fy - m)) * (0.72 + 0.6 * meches(P[0] - fy * 0.8 * Math.sign(P[0]), fy, 0, [0.0016, 0.006, 1]))), dans);
    }
    // la barbe : un aplat au bord net, un peu de grain ; plus claire dessus
    const mB = meches(bx, by, bz, [0.0045, 0.009, 0.0045]), patte = doux(0.018, 0.022, bz) * doux(0.04, 0.036, bz) * doux(0.06, 0.063, ax) * doux(0.079, 0.076, ax) * doux(1.588, 1.592, by) * doux(1.672, 1.66, by) * (t.barbe ? 1 : 0);
    const B = Math.max(barbe(bx, by, bz), patte); if (B > 0) {
      // des poils courts, couchés vers le bas ; la peau se devine au bord et sur la joue
      const poil = meches(bx + bz * 0.6, by + ax * 0.4, bz, [0.0011, 0.0052, 0.0016]), bord = doux(0.1, 0.95, B), c0 = t.barbe ? poils.map((c, k) => mele(c, peau[k] * [0.34, 0.22, 0.17][k], 0.45)) : brun;
      vers(c0.map((c) => c * (0.62 + 0.75 * poil) * (0.9 + 0.2 * mB)), (t.barbe ? 0.95 : force) * bord * mele(1, 0.55 + 0.45 * poil, doux(1, 0.55, B)));
    }
    // les cheveux : la lisière nette, le dégradé doux sur les côtés
    const H = coiffure(bx, by, bz, t); if (H.d > 0) { const net = doux(0.25, 0.6, H.M), dens = net * borne(H.d / Math.max(H.M, 0.05)); vers(cheveux.map((c) => Math.min(1, c * 0.95 + 0.012)), dens * (t.coupe === 'chauve' ? 0.6 : 1)); }
    if (frange && P[1] > r0 - 0.03) vers(peau.map((c, k) => c * [0.7, 0.55, 0.5][k]), 0.35 * doux(r0 - 0.022, r0 - 0.002, P[1]) * devant * (1 - H.M)); // l'ombre de la frange
    for (let c = 0; c < 3; c++) data[o + c] = borne(E[c]) * 255;
  }
  // les yeux : dessinés
  for (let j = 0; j < h - tete; j++) for (let i = 0; i < l; i++) {
    const cote = i < oeil + 4 ? -1 : 1, x0 = cote < 0 ? 0 : oeil + 8, X = (borne((i - x0 + 0.5) / oeil) - 0.5) * 2 * OEIL.r, Y = -(borne((j + 0.5) / oeil) - 0.5) * 2 * OEIL.r, y = Y + 0.0002, d = Math.hypot(X, y);
    for (let c = 0; c < 3; c++) E[c] = [0.8, 0.76, 0.73][c] * mele(1, [0.86, 0.74, 0.72][c], doux(0.006, 0.013, Math.abs(X)));
    const di = doux(0.0068, 0.0062, d); vers(iris.map((c) => c * mele(0.55, 1.5, doux(0.004, -0.005, y)) * (0.9 + 0.2 * meches(Math.atan2(y, X) * 4, 0, 0, [0.35, 1, 1]))), di);
    vers(iris.map((c) => c * 0.22), di * doux(0.0049, 0.0063, d)); vers([0.012, 0.01, 0.012], doux(0.0032, 0.0027, d));
    for (let c = 0; c < 3; c++) E[c] *= mele(1, 0.42, doux(-0.0005, 0.0038, Y)); // l'ombre de la paupière
    vers([1, 1, 1], 0.95 * doux(0.0014, 0.0009, Math.hypot(X - 0.0019, Y - 0.0013))); vers([1, 1, 1], 0.35 * doux(0.0009, 0.0004, Math.hypot(X + 0.0019, Y + 0.0023)));
    for (let c = 0; c < 3; c++) data[((tete + j) * l + i) * 3 + c] = borne(E[c]) * 255;
  }
  return { data, l, h, peau, cheveux, poils, force, arc: S.arc };
}
