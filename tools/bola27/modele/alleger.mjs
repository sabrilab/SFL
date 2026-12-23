// Allège un joueur construit (construire.py) pour le téléphone : node alleger.mjs <dossier du joueur.bin> <dossier de sortie>
// Réduction par erreur quadrique : une arête se replie sur l'un de ses deux bouts, jamais entre les deux. Chaque sommet gardé
// conserve donc sa normale, son ombre et ses os d'origine : la lumière reste celle du modèle fin.
// Sortie, joueur.bin : [u32 taille de l'en-tête][JSON { pièce: { n, t, a: [min xyz], b: [étendue xyz] } }], puis par pièce :
// positions u16×3, normales i8×3, ombre u8, os u8×4, poids u8×4, triangles u16×3 (chaque bloc calé sur 4 octets).
import fs from 'node:fs';

const CIBLES = { tete: 4600, cheveux: 3200, bras: 3600, jambe: 800, bas: 900, maillot: 3600, short: 1200, crampons: 2600 };
const [, , source, sortie] = process.argv;
const b = fs.readFileSync(source + '/joueur.bin'), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const l = new Uint32Array(buf, 0, 1)[0], E = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, l)));

function lire([de, n, t]) {
  let o = 4 + l + de; const f = (T, k) => { const a = new T(buf.slice(o, o + k * T.BYTES_PER_ELEMENT)); o += k * T.BYTES_PER_ELEMENT; return a; };
  return { n, P: f(Float32Array, n * 3), N: f(Float32Array, n * 3), ao: f(Float32Array, n), si: f(Uint8Array, n * 4), sw: f(Float32Array, n * 4), X: f(Uint32Array, t * 3) };
}

/** Un tas binaire d'arêtes [coût, de, vers, version de, version vers]. */
class Tas {
  constructor() { this.a = []; }
  mettre(e) { const a = this.a; let i = a.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= e[0]) break; a[i] = a[p]; i = p; } a[i] = e; }
  prendre() { const a = this.a, r = a[0], e = a.pop(); if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= e[0]) break; a[i] = a[c]; i = c; } a[i] = e; } return r; }
}

function reduire({ n, P, N, ao, si, sw, X }, cible) {
  const Q = new Float64Array(n * 10), T = Array.from({ length: n }, () => new Set()), F = [], mort = new Uint8Array(n), version = new Uint32Array(n);
  const plan = (i, a, b, c, d, k) => { const q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (let j = 0; j < 10; j++) Q[i * 10 + j] += q[j] * k; };
  const normale = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  const bords = new Map();
  for (let t = 0; t < X.length; t += 3) {
    const f = [X[t], X[t + 1], X[t + 2]]; if (f[0] === f[1] || f[1] === f[2] || f[0] === f[2]) continue;
    const m = normale(...f), s = Math.hypot(...m); if (s < 1e-14) continue; const k = F.push(f) - 1, [a, b, c] = m.map((v) => v / s), d = -(a * P[f[0] * 3] + b * P[f[0] * 3 + 1] + c * P[f[0] * 3 + 2]);
    for (const i of f) { T[i].add(k); plan(i, a, b, c, d, s); }
    for (let e = 0; e < 3; e++) { const i = f[e], j = f[(e + 1) % 3], c2 = i < j ? i * n + j : j * n + i; bords.set(c2, bords.has(c2) ? null : [i, j, a, b, c]); }
  }
  // un bord libre (ourlet, encolure, poignet) ne recule pas : un plan dressé le long de l'arête
  const libre = new Uint8Array(n);
  for (const v of bords.values()) if (v) { const [i, j, a, b, c] = v, ex = P[j * 3] - P[i * 3], ey = P[j * 3 + 1] - P[i * 3 + 1], ez = P[j * 3 + 2] - P[i * 3 + 2]; let x = ey * c - ez * b, y = ez * a - ex * c, z = ex * b - ey * a; const s = Math.hypot(x, y, z) || 1; x /= s; y /= s; z /= s; const d = -(x * P[i * 3] + y * P[i * 3 + 1] + z * P[i * 3 + 2]), k = 40 * (ex * ex + ey * ey + ez * ez); plan(i, x, y, z, d, k); plan(j, x, y, z, d, k); libre[i] = libre[j] = 1; }
  bords.clear();
  const cout = (i, j) => { const q = (k) => Q[i * 10 + k] + Q[j * 10 + k], x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2]; const e = q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9);
    const dn = 1 - (N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2]), d2 = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2 + (P[i * 3 + 2] - z) ** 2; return Math.max(e, 0) + 1e-3 * d2 * d2 + 2e-3 * dn * d2 + (libre[i] && !libre[j] ? 1 : 0); };
  const tas = new Tas(), voisins = (i) => { const v = new Set(); for (const k of T[i]) for (const j of F[k]) if (j !== i) v.add(j); return v; };
  const pousser = (i, j) => { const a = cout(i, j), b = cout(j, i); tas.mettre(a <= b ? [a, i, j, version[i], version[j]] : [b, j, i, version[j], version[i]]); };
  let reste = 0; for (let i = 0; i < n; i++) { if (!T[i].size) { mort[i] = 1; continue; } reste++; for (const j of voisins(i)) if (i < j) pousser(i, j); }
  while (reste > cible && tas.a.length) {
    const [, i, j, vi, vj] = tas.prendre(); if (mort[i] || mort[j] || version[i] !== vi || version[j] !== vj) continue;
    const A = voisins(i), B = voisins(j); let communs = 0; for (const v of A) if (B.has(v)) communs++; if (communs > 2) continue; // la surface resterait pincée
    let bon = true; for (const k of T[i]) { const f = F[k]; if (f.includes(j)) continue; const a = normale(...f), c = normale(...f.map((v) => (v === i ? j : v))), s = Math.hypot(...a) * Math.hypot(...c); if (s < 1e-18 || (a[0] * c[0] + a[1] * c[1] + a[2] * c[2]) / s < 0.25) { bon = false; break; } }
    if (!bon) continue;
    for (const k of T[i]) { const f = F[k]; if (f.includes(j)) { for (const v of f) if (v !== i) T[v].delete(k); F[k] = null; } else { F[k] = f.map((v) => (v === i ? j : v)); T[j].add(k); } }
    T[i].clear(); mort[i] = 1; reste--; for (let k = 0; k < 10; k++) Q[j * 10 + k] += Q[i * 10 + k]; version[j]++;
    for (const v of voisins(j)) pousser(j, v);
  }
  const neuf = new Int32Array(n).fill(-1); let m = 0; const Y = []; for (const f of F) if (f) for (const v of f) { if (neuf[v] < 0) neuf[v] = m++; Y.push(neuf[v]); }
  const garde = (S, k, R) => { for (let i = 0; i < n; i++) if (neuf[i] >= 0) for (let c = 0; c < k; c++) R[neuf[i] * k + c] = S[i * k + c]; return R; };
  return { n: m, P: garde(P, 3, new Float32Array(m * 3)), N: garde(N, 3, new Float32Array(m * 3)), ao: garde(ao, 1, new Float32Array(m)), si: garde(si, 4, new Uint8Array(m * 4)), sw: garde(sw, 4, new Float32Array(m * 4)), X: Y };
}

/** Des retouches que seul le jeu demande, sur le modèle fin : la manche repassée derrière l'épaule, le bras rentré sous l'ourlet. */
function retoucher(nom, g) {
  const { n, P, N, ao, X } = g, pas = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (nom === 'bras') for (let i = 0; i < n; i++) { const k = 0.0065 * pas(Math.abs(P[i * 3]), 0.392, 0.332); for (let c = 0; c < 3; c++) P[i * 3 + c] -= N[i * 3 + c] * k; }
  if (nom === 'maillot') {
    const poids = new Float32Array(n), S = new Float32Array(n * 7), V = new Float32Array(n); for (let i = 0; i < n; i++) { const x = Math.abs(P[i * 3]); poids[i] = pas(x, 0.165, 0.19) * pas(x, 0.325, 0.30); }
    for (let tour = 0; tour < 60; tour++) {
      S.fill(0); V.fill(0);
      for (let t = 0; t < X.length; t += 3) for (let e = 0; e < 3; e++) { const a = X[t + e], b = X[t + ((e + 1) % 3)]; for (const [i, j] of [[a, b], [b, a]]) { if (!poids[i]) continue; V[i]++; for (let c = 0; c < 3; c++) { S[i * 7 + c] += P[j * 3 + c]; S[i * 7 + 3 + c] += N[j * 3 + c]; } S[i * 7 + 6] += ao[j]; } }
      const k = tour % 2 ? -0.53 : 0.5; // (Taubin : le tissu se lisse sans rétrécir)
      for (let i = 0; i < n; i++) if (V[i]) { const w = poids[i]; for (let c = 0; c < 3; c++) { P[i * 3 + c] += w * k * (S[i * 7 + c] / V[i] - P[i * 3 + c]); N[i * 3 + c] += w * 0.5 * (S[i * 7 + 3 + c] / V[i] - N[i * 3 + c]); } ao[i] += w * 0.5 * (S[i * 7 + 6] / V[i] - ao[i]); const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) N[i * 3 + c] /= l; }
    }
    // (24/12) les poids lissés de proche en proche : pris point par point au modèle d'avant, ils faisaient des dents au bord du col et des bandes
    const B = [...new Set(g.si)], ou = new Map(B.map((b, i) => [b, i])), m = B.length; let W = new Float32Array(n * m), W2 = new Float32Array(n * m); for (let i = 0; i < n * 4; i++) W[((i >> 2) * m) + ou.get(g.si[i])] += g.sw[i];
    for (let tour = 0; tour < 60; tour++) {
      W2.fill(0); V.fill(0); for (let t = 0; t < X.length; t += 3) for (let e = 0; e < 3; e++) { const i = X[t + e], j = X[t + ((e + 1) % 3)]; V[i]++; V[j]++; for (let c = 0; c < m; c++) { W2[i * m + c] += W[j * m + c]; W2[j * m + c] += W[i * m + c]; } }
      for (let i = 0; i < n; i++) for (let c = 0; c < m; c++) W2[i * m + c] = 0.5 * W[i * m + c] + 0.5 * (V[i] ? W2[i * m + c] / V[i] : W[i * m + c]); [W, W2] = [W2, W];
    }
    for (let i = 0; i < n; i++) { const w = Array.from(W.subarray(i * m, i * m + m), (v, c) => [v, B[c]]).sort((x, y) => y[0] - x[0]).slice(0, 4), t = w.reduce((x, y) => x + y[0], 0); w.forEach(([v, b], c) => { g.sw[i * 4 + c] = v / t; g.si[i * 4 + c] = b; }); }
    // (24/12) la manche ne suit que l'os du bras, sans grains de poids : ses bandes restent droites quand le bras tombe
    for (let i = 0; i < n; i++) { const k = pas(Math.abs(P[i * 3]), 0.17, 0.255); let m = 0, r = 1; for (let c = 1; c < 4; c++) if (g.sw[i * 4 + c] > g.sw[i * 4 + m]) m = c; for (let c = 0; c < 4; c++) if (c !== m) r -= g.sw[i * 4 + c] *= 1 - k; g.sw[i * 4 + m] = r; }
  }
  return g;
}

const entete = {}, blocs = []; const caler = (a) => { const o = Buffer.from(a.buffer, a.byteOffset, a.byteLength); blocs.push(o, Buffer.alloc((4 - (o.length % 4)) % 4)); };
for (const [nom, ou] of Object.entries(E)) {
  const g = reduire(retoucher(nom, lire(ou)), CIBLES[nom] ?? 3000), a = [0, 1, 2].map((c) => { let m = Infinity; for (let i = c; i < g.P.length; i += 3) m = Math.min(m, g.P[i]); return m; }), e = [0, 1, 2].map((c) => { let m = -Infinity; for (let i = c; i < g.P.length; i += 3) m = Math.max(m, g.P[i]); return m - a[c]; });
  if (g.n > 65535) throw new Error(nom + ' : trop de sommets');
  entete[nom] = { n: g.n, t: g.X.length / 3, a, b: e }; const arr = (T, S, f) => Uint8Array === T || T ? T.from(S, f) : null;
  caler(arr(Uint16Array, g.P, (v, i) => Math.round(((v - a[i % 3]) / e[i % 3]) * 65535))); caler(arr(Int8Array, g.N, (v) => Math.round(v * 127))); caler(arr(Uint8Array, g.ao, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255))); caler(g.si);
  const w = new Uint8Array(g.n * 4); for (let i = 0; i < g.n; i++) { let r = 255, k = 0; for (let c = 0; c < 4; c++) { w[i * 4 + c] = Math.round(g.sw[i * 4 + c] * 255); r -= w[i * 4 + c]; if (g.sw[i * 4 + c] > g.sw[i * 4 + k]) k = c; } w[i * 4 + k] += r; } caler(w); caler(Uint16Array.from(g.X));
  console.log(nom, ou[1], '→', g.n, 'sommets,', g.X.length / 3, 'triangles');
}
let j = Buffer.from(JSON.stringify(entete)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, ' ')]); fs.mkdirSync(sortie, { recursive: true });
fs.writeFileSync(sortie + '/joueur.bin', Buffer.concat([Buffer.from(Uint32Array.of(j.length).buffer), j, ...blocs]));
