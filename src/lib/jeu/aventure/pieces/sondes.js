// Les sondes (22/12/2026) : ce qui éclaire le joueur quand il est dans une pièce. La lumière des murs et des meubles est cuite
// dans une image (cuire.mjs) ; un corps, lui, bouge : tous les 60 cm, à hauteur de poitrine, on a donc aussi noté ce qui
// arrive de chaque côté, le jour et les lampes à part. Là où il se tient, on lit les quatre sondes voisines, et l'on en tire
// ce que three sait faire : un ciel (une couleur d'en haut, une d'en bas) et une lumière d'un côté. Près de la porte, le jour
// lui tombe sur l'épaule ; sous la lampe, ses cheveux prennent sa couleur.
//
// Pur : ni three, ni DOM (cuire.mjs les calcule, le banc les relit).
export const SONDE = { pas: 0.6, y: 1.05, bord: 0.3 }, FORCE = 4;
export const COTES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** La grille d'une pièce : combien de sondes, où est la première, et de combien elles sont espacées. */
export function mesure({ cadre: C }) {
  const X0 = C.x0 + SONDE.bord, X1 = C.x1 - SONDE.bord, Z0 = C.z1 + SONDE.bord, Z1 = -C.porte.e - 0.1, nx = Math.max(2, Math.ceil((X1 - X0) / SONDE.pas) + 1), nz = Math.max(2, Math.ceil((Z1 - Z0) / SONDE.pas) + 1);
  return { nx, nz, X0, Z0, dx: (X1 - X0) / (nx - 1), dz: (Z1 - Z0) / (nz - 1) };
}
/** Les sondes, rangée par rangée : { x, z }, ou null là où un meuble haut prend la place. */
export function grille(A) {
  const { nx, nz, X0, Z0, dx, dz } = mesure(A);
  return Array.from({ length: nx * nz }, (_, i) => { const x = X0 + (i % nx) * dx, z = Z0 + Math.floor(i / nx) * dz; return A.genes.some((g) => g.h > SONDE.y - 0.1 && Math.abs(x - g.x) < g.a + 0.04 && Math.abs(z - g.z) < g.b + 0.04) ? null : { x, z }; });
}

/** Relit les sondes d'une pièce (pieces.json, en base 64). Rend lire(x, z, jour, lampes, cube) : cube[côté][r, v, b]. */
export function lireSondes(A, texte) {
  const m = mesure(A), brut = atob(texte), G = grille(A), n = G.length, V = new Float32Array(n * 36); for (let k = 0; k < V.length; k++) { const v = brut.charCodeAt(k) / 255; V[k] = v * v * FORCE; }
  // (une sonde prise dans un meuble : la plus proche qui ne l'est pas)
  G.forEach((q, i) => { if (q) return; let b = -1, d = 1e9; for (let k = 0; k < n; k++) if (G[k]) { const l = Math.hypot((k % m.nx) - (i % m.nx), Math.floor(k / m.nx) - Math.floor(i / m.nx)); if (l < d) { d = l; b = k; } } if (b >= 0) V.copyWithin(i * 36, b * 36, b * 36 + 36); });
  return (x, z, jour, lampes, cube) => {
    const u = Math.max(0, Math.min(m.nx - 1.001, (x - m.X0) / m.dx)), w = Math.max(0, Math.min(m.nz - 1.001, (z - m.Z0) / m.dz)), i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j;
    for (let c = 0; c < 6; c++) for (let d = 0; d < 3; d++) { let s = 0; for (const [k, p] of [[j * m.nx + i, (1 - a) * (1 - b)], [j * m.nx + i + 1, a * (1 - b)], [(j + 1) * m.nx + i, (1 - a) * b], [(j + 1) * m.nx + i + 1, a * b]]) { const o = k * 36 + c * 6 + d; s += p * (V[o] * jour[d] + V[o + 3] * lampes); } cube[c][d] = s; }
    return cube;
  };
}
export const cube = () => COTES.map(() => [0, 0, 0]);

/** Le ciel et la lumière d'un côté qui donnent à peu près ce cube : { haut, bas, dir, couleur }, en rouge, vert, bleu linéaires. */
export function ajuster(C, o) {
  const cl = (q) => q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11, v = [cl(C[0]) - cl(C[1]), cl(C[2]) - cl(C[3]), cl(C[4]) - cl(C[5])], s = Math.hypot(...v) || 1e-6, d = v.map((k) => k / s);
  let t = 0; for (let k = 0; k < 3; k++) { let q = 0; for (let a = 0; a < 3; a++) q += Math.abs(d[a]) * (C[a * 2 + (d[a] > 0 ? 0 : 1)][k] - C[a * 2 + (d[a] > 0 ? 1 : 0)][k]); o.couleur[k] = Math.max(0, q); o.dir[k] = d[k]; t += o.couleur[k]; }
  // (ce que la lumière d'un côté ne donne pas revient au ciel : au mieux entre le haut, le bas et la moyenne des quatre côtés)
  if (t < 1e-5) o.couleur.fill(0);
  for (let k = 0; k < 3; k++) { const r = COTES.map((n, c) => Math.max(0, C[c][k] - o.couleur[k] * Math.max(0, n[0] * d[0] + n[1] * d[1] + n[2] * d[2]))), h = r[2], b = r[3], m = (r[0] + r[1] + r[4] + r[5]) / 4, p = (h + b + 4 * m) / 3, q = h - b; o.haut[k] = Math.max(0, (p + q) / 2); o.bas[k] = Math.max(0, (p - q) / 2); }
  return o;
}
