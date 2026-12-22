// Cuit la lumière des intérieurs du mode histoire de Bola 27 (22/12/2026) : pour chaque point de chaque surface d'une pièce
// (src/lib/jeu/aventure/pieces/plans.js), on suit les rayons, d'une surface à l'autre, jusqu'aux lampes et jusqu'au jour qui
// entre par la porte et les fenêtres. Le résultat est une image par pièce, lue telle quelle par le jeu :
//
//   public/jeu/aventure/piece-<id>.webp   à gauche la lumière du jour, à droite celle des lampes ; la racine de l'éclairement
//                                         divisé par FORCE (matiere.js relit : v × v × FORCE)
//   public/jeu/aventure/pieces.json       pour chaque pièce, sa signature (si le plan a changé depuis, le banc le dit) et ses
//                                         sondes : tous les 60 cm, à hauteur de poitrine, la lumière qui vient de chaque
//                                         côté. C'est elle qui éclaire le joueur quand il est dedans (sondes.js la relit)
//
//   node tools/bola27/aventure/cuire.mjs [--essai] [--sondes] [pièce…]
//   (sans nom : toutes ; --essai : vite, avec du grain ; --sondes : seulement les sondes, l'image reste celle d'avant)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { PLANS } from '../../../src/lib/jeu/aventure/pieces/plans.js';
import { ATLAS } from '../../../src/lib/jeu/aventure/pieces/toiles.js';
import { coudre, signature, pointDe, lineaire, LARGE } from '../../../src/lib/jeu/aventure/pieces/atelier.js';
import { COTES, SONDE, grille } from '../../../src/lib/jeu/aventure/pieces/sondes.js';

// PLAFOND : ce qu'un rebond peut recevoir d'une lampe (sans lui, un rayon qui frôle une ampoule laisse un point blanc)
const FORCE = 4, PLAFOND = 5, SORTIE = new URL('../../../public/jeu/aventure/', import.meta.url);

// ── les triangles, dans un arbre de boîtes ──
function arbre(M, atlas) {
  const n = M.idx.length / 3, P = new Float64Array(n * 9), N = new Float32Array(n * 3), C = new Float32Array(n * 3), passe = new Uint8Array(n), ordre = new Uint32Array(n), G = new Float32Array(n * 3);
  for (const q of M.cartes) { const t = q.lot.t ? lineaire(atlas.toiles[q.lot.t].teinte) : [1, 1, 1]; for (let k = q.i0 / 3; k < q.i1 / 3; k++) { passe[k] = q.lot.passe ? 1 : 0; for (let d = 0; d < 3; d++) C[k * 3 + d] = Math.min(0.9, q.lot.c[d] * t[d]); } }
  for (let k = 0; k < n; k++) {
    ordre[k] = k; for (let v = 0; v < 3; v++) for (let d = 0; d < 3; d++) { const x = M.pos[M.idx[k * 3 + v] * 3 + d]; P[k * 9 + v * 3 + d] = x; G[k * 3 + d] += x / 3; }
    const a = k * 9, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; N[k * 3] = nx / l; N[k * 3 + 1] = ny / l; N[k * 3 + 2] = nz / l;
  }
  const B = [], F = [], bornes = (a, b) => { const q = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = a; i < b; i++) for (let v = 0; v < 3; v++) for (let d = 0; d < 3; d++) { const x = P[ordre[i] * 9 + v * 3 + d]; if (x < q[d]) q[d] = x; if (x > q[d + 3]) q[d + 3] = x; } return q; };
  // chaque nœud : sa boîte, puis (premier, nombre) d'une feuille ou (fils droit, −1 − l'axe de sa coupe)
  const batir = (a, b) => {
    const no = B.length / 6, q = bornes(a, b); B.push(...q); F.push(a, b - a); if (b - a <= 4) return no;
    let g0 = [1e9, 1e9, 1e9], g1 = [-1e9, -1e9, -1e9]; for (let i = a; i < b; i++) for (let d = 0; d < 3; d++) { const x = G[ordre[i] * 3 + d]; g0[d] = Math.min(g0[d], x); g1[d] = Math.max(g1[d], x); }
    let mieux = { c: Infinity }; for (let d = 0; d < 3; d++) { const w = g1[d] - g0[d]; if (w < 1e-6) continue; const K = 12, nb = new Uint32Array(K), bx = Array.from({ length: K }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let i = a; i < b; i++) { const t = ordre[i], k = Math.min(K - 1, Math.floor(((G[t * 3 + d] - g0[d]) / w) * K)); nb[k]++; for (let v = 0; v < 3; v++) for (let e = 0; e < 3; e++) { const x = P[t * 9 + v * 3 + e]; if (x < bx[k][e]) bx[k][e] = x; if (x > bx[k][e + 3]) bx[k][e + 3] = x; } }
      const aire = (l) => { const m = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const o of l) for (let e = 0; e < 3; e++) { m[e] = Math.min(m[e], o[e]); m[e + 3] = Math.max(m[e + 3], o[e + 3]); } const u = m[3] - m[0], v = m[4] - m[1], z = m[5] - m[2]; return u < 0 ? 0 : u * v + v * z + z * u; };
      for (let k = 1; k < K; k++) { let na = 0; for (let i = 0; i < k; i++) na += nb[i]; if (!na || na === b - a) continue; const c = aire(bx.slice(0, k)) * na + aire(bx.slice(k)) * (b - a - na); if (c < mieux.c) mieux = { c, d, s: g0[d] + (w * k) / K }; } }
    if (mieux.c === Infinity) return no; let i = a, j = b - 1; while (i <= j) { if (G[ordre[i] * 3 + mieux.d] < mieux.s) i++; else { const t = ordre[i]; ordre[i] = ordre[j]; ordre[j] = t; j--; } } if (i === a || i === b) return no;
    batir(a, i); const droit = batir(i, b); F[no * 2] = droit; F[no * 2 + 1] = -1 - mieux.d; return no;
  };
  batir(0, n); const bo = Float64Array.from(B), fi = Int32Array.from(F), pile = new Int32Array(64), T = new Float64Array(n * 9); for (let i = 0; i < n; i++) T.set(P.subarray(ordre[i] * 9, ordre[i] * 9 + 9), i * 9);
  const pa = Uint8Array.from(ordre, (t) => passe[t]); let touche = 0;
  /** Le premier triangle touché, son rang (−1 : rien). un : n'importe lequel suffit. La distance est dans arbre.d. */
  function rayon(ox, oy, oz, dx, dy, dz, max, un) {
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0, no = 0, best = -1; pile[sp++] = 0;
    while (sp) {
      no = pile[--sp]; const b = no * 6; let t0 = (bo[b] - ox) * ix, t1 = (bo[b + 3] - ox) * ix, m; if (t0 > t1) { m = t0; t0 = t1; t1 = m; } let a = (bo[b + 1] - oy) * iy, c = (bo[b + 4] - oy) * iy; if (a > c) { m = a; a = c; c = m; } if (a > t0) t0 = a; if (c < t1) t1 = c; a = (bo[b + 2] - oz) * iz; c = (bo[b + 5] - oz) * iz; if (a > c) { m = a; a = c; c = m; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1 || t1 < 0 || t0 > max) continue;
      const nb = fi[no * 2 + 1]; if (nb < 0) { if ((nb === -1 ? dx : nb === -2 ? dy : dz) > 0) { pile[sp++] = fi[no * 2]; pile[sp++] = no + 1; } else { pile[sp++] = no + 1; pile[sp++] = fi[no * 2]; } continue; }
      for (let i = fi[no * 2], e = i + nb; i < e; i++) {
        if (pa[i]) continue; const k = i * 9, ax = T[k], ay = T[k + 1], az = T[k + 2], ux = T[k + 3] - ax, uy = T[k + 4] - ay, uz = T[k + 5] - az, vx = T[k + 6] - ax, vy = T[k + 7] - ay, vz = T[k + 8] - az, px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (det > -1e-12 && det < 1e-12) continue;
        const inv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue; const t = (vx * qx + vy * qy + vz * qz) * inv; if (t > 1e-5 && t < max) { max = t; best = i; if (un) return i; }
      }
    }
    touche = max; return best;
  }
  return { rayon, get d() { return touche; }, normale: (i, o) => { const t = ordre[i] * 3; o[0] = N[t]; o[1] = N[t + 1]; o[2] = N[t + 2]; }, couleur: (i, o) => { const t = ordre[i] * 3; o[0] = C[t]; o[1] = C[t + 1]; o[2] = C[t + 2]; }, n };
}

// ── la lumière d'une part des cartes ──
function cuire(id, essai, part, parts, sondes) {
  const plan = PLANS[id], atlas = ATLAS[plan.monde], A = plan.f(atlas.toiles), M = coudre(A, atlas), R = arbre(M, atlas), L = A.lampes, trous = A.cadre.trous, W = LARGE, H = M.haut, sortie = new Float32Array(W * H * 6); let g = 0x9e3779b9 ^ (part * 7919 + 1); const al = () => { g = (Math.imul(g ^ (g >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; return g / 4294967296; };
  const E = new Float64Array(6), n = [0, 0, 0], c = [0, 0, 0], RAC = essai ? 5 : 12, SAUTS = essai ? 2 : 5, lisse = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, ciel = (dy) => (dy < 0 ? 0.3 : 0.4 + 0.6 * lisse(0.3, 0.62, dy));
  /** Ce que reçoit (x, y, z), de normale (a, b, e), en droite ligne ; ajouté à E, pesé par k. tout : chaque lampe, sinon une seule, tirée au sort selon ce qu'elle donnerait. */
  const poids = new Float64Array(L.length), vises = L.map(() => [0, 0, 0, 0]);
  function direct(x, y, z, a, b, e, k, tout) {
    // le jour, par chaque percement ; un rayon de rebond peut aussi sortir par là : les deux tirages se partagent (l'heuristique
    // de l'équilibre), sans quoi le bord des portes grésille
    for (const t of trous) {
      const aire = (t.x1 - t.x0) * (t.y1 - t.y0), qx = t.x0 + al() * (t.x1 - t.x0) - x, qy = t.y0 + al() * (t.y1 - t.y0) - y, qz = 0.02 - z; if (qz < 1e-3) continue; const d2 = qx * qx + qy * qy + qz * qz, d = Math.sqrt(d2), co = (qx * a + qy * b + qz * e) / d; if (co <= 0) continue;
      const p1 = (d2 * d) / (qz * aire), p2 = co / Math.PI, w = (p2 * ciel(qy / d)) / (p1 + p2); if (w < 1e-6 || R.rayon(x, y, z, qx / d, qy / d, qz / d, d - 0.01, true) >= 0) continue; E[0] += w * k[0]; E[1] += w * k[1]; E[2] += w * k[2];
    }
    let somme = 0; for (let i = 0; i < L.length; i++) {
      const l = L[i], v3 = vises[i]; let qx, qy, qz, d2, d, w; if (l.p) { let u, v, s, r2; do { u = al() * 2 - 1; v = al() * 2 - 1; s = al() * 2 - 1; r2 = u * u + v * v + s * s; } while (r2 > 1); qx = l.p[0] + u * l.r - x; qy = l.p[1] + v * l.r - y; qz = l.p[2] + s * l.r - z; d2 = qx * qx + qy * qy + qz * qz; d = Math.sqrt(d2); w = (qx * a + qy * b + qz * e) / d / (d2 + 0.03); if (l.cone) w *= lisse(l.cone[3] - 0.22, l.cone[3] + 0.22, -(qx * l.cone[0] + qy * l.cone[1] + qz * l.cone[2]) / d); } else { const u = al(), v = al(); qx = l.O[0] + l.U[0] * u + l.V[0] * v - x; qy = l.O[1] + l.U[1] * u + l.V[1] * v - y; qz = l.O[2] + l.U[2] * u + l.V[2] * v - z; d2 = qx * qx + qy * qy + qz * qz; d = Math.sqrt(d2); const c2 = -(qx * l.n[0] + qy * l.n[1] + qz * l.n[2]) / d; w = c2 <= 0 ? 0 : ((qx * a + qy * b + qz * e) / d) * c2 * l.aire / (Math.PI * (d2 + 0.02)); }
      poids[i] = w > 1e-5 ? w * (l.c[0] + l.c[1] + l.c[2]) : 0; somme += poids[i]; v3[0] = qx / d; v3[1] = qy / d; v3[2] = qz / d; v3[3] = d - (l.p ? l.r : 0.02);
      if (tout && poids[i] && R.rayon(x, y, z, v3[0], v3[1], v3[2], v3[3], true) < 0) { E[3] += w * l.c[0] * k[0]; E[4] += w * l.c[1] * k[1]; E[5] += w * l.c[2] * k[2]; }
    }
    if (tout || !somme) return; let t = al() * somme, i = 0; while (i < L.length - 1 && t > poids[i]) t -= poids[i++]; const l = L[i], v = vises[i]; if (!poids[i] || R.rayon(x, y, z, v[0], v[1], v[2], v[3], true) >= 0) return; const w = Math.min(1, PLAFOND / somme) * (somme / (l.c[0] + l.c[1] + l.c[2])); E[3] += w * l.c[0] * k[0]; E[4] += w * l.c[1] * k[1]; E[5] += w * l.c[2] * k[2];
  }
  /** Le rayon de rebond (dx, dy, dz) est sorti par un percement : sa part du jour. co : son cosinus au départ. */
  function dehors(x, y, z, dx, dy, dz, co, k) { if (dz <= 1e-4) return; const u = (0.02 - z) / dz, qx = x + dx * u, qy = y + dy * u; for (const t of trous) if (qx > t.x0 && qx < t.x1 && qy > t.y0 && qy < t.y1) { const p1 = (u * u) / (dz * (t.x1 - t.x0) * (t.y1 - t.y0)), p2 = co / Math.PI, w = (ciel(dy) * p2) / (p1 + p2); E[0] += w * k[0]; E[1] += w * k[1]; E[2] += w * k[2]; return; } }
  /** Un point (x, y, z), de normale (nx, ny, nz) : ce qu'il reçoit tout droit, puis par un rayon qui rebondit ; ajouté à E. */
  function suivre(x, y, z, nx, ny, nz, u1, u2) {
    const k = [1, 1, 1]; direct(x, y, z, nx, ny, nz, k, true);
    for (let s = 0; s < SAUTS; s++) {
      const r = Math.sqrt(u1), f = u2 * 2 * Math.PI, sg = nz >= 0 ? 1 : -1, a1 = -1 / (sg + nz), b1 = nx * ny * a1, cx = r * Math.cos(f), cy = r * Math.sin(f), cz = Math.sqrt(Math.max(0, 1 - u1)), dx = (1 + sg * nx * nx * a1) * cx + b1 * cy + nx * cz, dy = sg * b1 * cx + (sg + ny * ny * a1) * cy + ny * cz, dz = -sg * nx * cx - ny * cy + nz * cz, t = R.rayon(x, y, z, dx, dy, dz, 60, false); if (t < 0) { dehors(x, y, z, dx, dy, dz, cz, k); break; }
      R.normale(t, n); if (n[0] * dx + n[1] * dy + n[2] * dz > 0) break; const d = R.d; R.couleur(t, c); k[0] *= c[0]; k[1] *= c[1]; k[2] *= c[2]; x += dx * d + n[0] * 0.004; y += dy * d + n[1] * 0.004; z += dz * d + n[2] * 0.004; nx = n[0]; ny = n[1]; nz = n[2]; if (s > 0) { const vie = Math.min(0.95, Math.max(k[0], k[1], k[2]) * 1.6); if (al() > vie) break; k[0] /= vie; k[1] /= vie; k[2] /= vie; } direct(x, y, z, nx, ny, nz, k, false); u1 = al(); u2 = al();
    }
  }
  if (sondes) { // les sondes : le même calcul, pour un petit carré tenu en l'air, tourné vers chacun des six côtés
    const G = grille(A), r = new Float32Array(G.length * 36), T = essai ? 12 : 48;
    G.forEach((q, i) => { if (!q || i % parts !== part) return; for (let c = 0; c < 6; c++) { const n = COTES[c]; E.fill(0); for (let a = 0; a < T; a++) for (let b = 0; b < T; b++) suivre(q.x, SONDE.y, q.z, n[0], n[1], n[2], (a + al()) / T, (b + al()) / T); for (let d = 0; d < 6; d++) r[i * 36 + c * 6 + d] = E[d] / (T * T); } });
    return r;
  }
  M.cartes.forEach((q, rang) => {
    if (rang % parts !== part) return; const { lot, w, h } = q, mu = Math.min(0.25, 0.012 / lot.lu), mv = Math.min(0.25, 0.012 / lot.lv);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      E.fill(0); let vus = 0; for (let a = 0; a < RAC; a++) for (let b = 0; b < RAC; b++) {
        const u = Math.max(mu, Math.min(1 - mu, (i + al() - 0.5) / (w - 1))), v = Math.max(mv, Math.min(1 - mv, (j + al() - 0.5) / (h - 1))), p = pointDe(lot, u, v);
        suivre(p[0] + p[3] * 0.004, p[1] + p[4] * 0.004, p[2] + p[5] * 0.004, p[3], p[4], p[5], (a + al()) / RAC, (b + al()) / RAC); vus++;
      }
      const o = ((q.y + j) * W + q.x + i) * 6; for (let d = 0; d < 6; d++) sortie[o + d] = E[d] / vus;
    }
  });
  return sortie;
}

if (!isMainThread) { const { id, essai, part, parts, sondes } = workerData, s = cuire(id, essai, part, parts, sondes); parentPort.postMessage(s, [s.buffer]); } else {
  const { default: sharp } = await import('sharp'), args = process.argv.slice(2), essai = args.includes('--essai'), noms = args.filter((a) => !a.startsWith('--')), ici = fileURLToPath(import.meta.url), J = new URL('pieces.json', SORTIE), signatures = existsSync(J) ? JSON.parse(readFileSync(J, 'utf8')) : {}, seules = args.includes('--sondes');
  const parts = Math.max(1, cpus().length), lancer = (id, sondes) => Promise.all(Array.from({ length: parts }, (_, part) => new Promise((ok, non) => { const w = new Worker(ici, { workerData: { id, essai, part, parts, sondes } }); w.once('message', ok); w.once('error', non); }))).then((L) => { const E = new Float32Array(L[0].length); for (const s of L) for (let k = 0; k < E.length; k++) E[k] += s[k]; return E; });
  for (const id of noms.length ? noms : Object.keys(PLANS)) {
    const t0 = Date.now(), plan = PLANS[id], atlas = ATLAS[plan.monde], M = coudre(plan.f(atlas.toiles), atlas), W = LARGE, H = M.haut, S = await lancer(id, true), v = Buffer.from(S.map((e) => Math.round(255 * Math.sqrt(Math.min(1, e / FORCE))))).toString('base64');
    if (seules) { if (signatures[id]?.signature !== signature(M)) throw new Error(`${id} : le plan a changé depuis sa cuisson, la refaire en entier`); signatures[id].sondes = v; console.log(`${id} : ${S.length / 36} sondes, ${((Date.now() - t0) / 1000).toFixed(1)} s`); continue; }
    const E = await lancer(id, false);
    // un léger lissage dans chaque carte, qui respecte les bords d'ombre ; puis les cartes débordent d'un point sur le vide
    const doux = E.slice(), pris = new Uint8Array(W * H);
    for (const q of M.cartes) for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) { const o = ((q.y + j) * W + q.x + i) * 6; pris[o / 6] = 1; for (const b of [0, 3]) { const m = E[o + b] + E[o + b + 1] + E[o + b + 2]; let p = 0; const s = [0, 0, 0]; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= q.w || c >= q.h) continue; const e = ((q.y + c) * W + q.x + a) * 6 + b, v = E[e] + E[e + 1] + E[e + 2], w = Math.exp(-(di * di + dj * dj) / 2.4 - ((v - m) / (0.05 + 0.16 * (v + m))) ** 2); p += w; for (let d = 0; d < 3; d++) s[d] += E[e + d] * w; } for (let d = 0; d < 3; d++) doux[o + b + d] = s[d] / p; } }
    const im = Buffer.alloc(W * 2 * H * 3); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let o = y * W + x; if (!pris[o]) { for (const [a, b] of [[-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1]]) { const k = (y + b) * W + x + a; if (x + a >= 0 && x + a < W && y + b >= 0 && y + b < H && pris[k]) { o = k; break; } } } for (let d = 0; d < 6; d++) im[(y * W * 2 + x + (d > 2 ? W : 0)) * 3 + (d % 3)] = Math.round(255 * Math.sqrt(Math.min(1, doux[o * 6 + d] / FORCE))); }
    const w = await sharp(im, { raw: { width: W * 2, height: H, channels: 3 } }).webp({ quality: 88, smartSubsample: true, effort: 6 }).toFile(fileURLToPath(new URL(`piece-${id}.webp`, SORTIE)));
    signatures[id] = { signature: signature(M), sondes: v }; console.log(`${id} : ${M.idx.length / 3} triangles, ${M.pos.length / 3} sommets, lumière ${W} × ${H}, ${(w.size / 1024).toFixed(0)} ko, ${((Date.now() - t0) / 1000).toFixed(1)} s${essai ? ' (essai)' : ''}`);
  }
  writeFileSync(J, JSON.stringify(signatures, null, 1) + '\n');
}
