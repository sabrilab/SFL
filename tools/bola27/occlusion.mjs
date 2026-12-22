// Les creux du footballeur (22/12/2026) : pour chaque sommet du corps et de la tenue, au repos, la part du ciel que le
// corps lui-même cache de près. Sous l'ourlet du short, dans les plis, entre les doigts, au bord des chaussettes, la lumière
// ambiante entre mal : c'est ce qui donne du poids à un personnage (rendu/lumiere.js, l'attribut aOcc).
//
//   node tools/bola27/occlusion.mjs [--url http://localhost:3957] [--rayons 96]
//
// Le corps est lu dans le jeu en marche (il est chiffré dans public/jeu/chars/footballeur.pak), les rayons sont tirés ici.
// La tête et ses cheveux ne comptent pas : une autre tête les remplace. Sortie : public/jeu/chars/footballeur-creux.json, une
// chaîne base64 par pièce, un octet par sommet. À relancer si le corps change.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const URL_JEU = arg("url", "http://localhost:3957"), RAYONS = +arg("rayons", 96), PORTEE = 0.3, SORTIE = new URL("../../public/jeu/chars/footballeur-creux.json", import.meta.url);

const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await (await nav.newContext({ viewport: { width: 320, height: 200 } })).newPage();
await page.goto(`${URL_JEU}/?banc&graine=7&terrain=salle&qualite=leger`, { waitUntil: "load", timeout: 120000 });
await page.waitForFunction(() => window.__bolaJeu, null, { timeout: 150000, polling: 250 });
const pieces = await page.evaluate(async () => {
  const T = window.__bolaJeu._test; T.geler(true); const g = await T.corpsEntier(), out = [];
  g.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return; const { position: P, normal: N, skinIndex: I, skinWeight: W } = o.geometry.attributes, x = o.geometry.index, noms = o.skeleton.bones.map((b) => b.name), p = [], n = [], t = [];
    for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); let w = 0; for (let k = 0; k < 4; k++) if (/head/i.test(noms[I.getComponent(i, k)])) w += W.getComponent(i, k); t.push(w > 0.5 ? 1 : 0); }
    out.push({ nom: o.name, p, n, t, i: Array.from(x.array) });
  });
  return out;
});
await nav.close();

// ── les triangles qui cachent, rangés dans une boîte de boîtes ──
const tris = [];
for (const q of pieces) { if (/hair|eyelash/i.test(q.nom)) continue; for (let k = 0; k < q.i.length; k += 3) { const [a, b, c] = [q.i[k], q.i[k + 1], q.i[k + 2]]; if (q.t[a] && q.t[b] && q.t[c]) continue; tris.push([a, b, c].flatMap((v) => q.p.slice(v * 3, v * 3 + 3))); } }
const milieu = tris.map((t) => [0, 1, 2].map((k) => (t[k] + t[k + 3] + t[k + 6]) / 3));
function batir(ids) {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const i of ids) for (let k = 0; k < 9; k++) { const v = tris[i][k], a = k % 3; if (v < min[a]) min[a] = v; if (v > max[a]) max[a] = v; }
  if (ids.length <= 6) return { min, max, ids };
  const e = [0, 1, 2].map((a) => max[a] - min[a]), axe = e.indexOf(Math.max(...e)); ids.sort((a, b) => milieu[a][axe] - milieu[b][axe]); const m = ids.length >> 1;
  return { min, max, g: batir(ids.slice(0, m)), d: batir(ids.slice(m)) };
}
const arbre = batir(tris.map((_, i) => i));
/** La distance du premier triangle touché (m), ou Infinity au-delà de la portée. */
function toucher(o, d) {
  const inv = d.map((x) => 1 / (Math.abs(x) < 1e-9 ? 1e-9 : x)), pile = [arbre]; let mieux = PORTEE;
  while (pile.length) {
    const n = pile.pop(); let t0 = 0, t1 = mieux;
    for (let a = 0; a < 3; a++) { const u = (n.min[a] - o[a]) * inv[a], v = (n.max[a] - o[a]) * inv[a]; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
    if (t0 > t1) continue; if (!n.ids) { pile.push(n.g, n.d); continue; }
    for (const i of n.ids) {
      const T = tris[i], ex = T[3] - T[0], ey = T[4] - T[1], ez = T[5] - T[2], fx = T[6] - T[0], fy = T[7] - T[1], fz = T[8] - T[2];
      const px = d[1] * fz - d[2] * fy, py = d[2] * fx - d[0] * fz, pz = d[0] * fy - d[1] * fx, det = ex * px + ey * py + ez * pz; if (Math.abs(det) < 1e-12) continue;
      const s = [o[0] - T[0], o[1] - T[1], o[2] - T[2]], u = (s[0] * px + s[1] * py + s[2] * pz) / det; if (u < 0 || u > 1) continue;
      const qx = s[1] * ez - s[2] * ey, qy = s[2] * ex - s[0] * ez, qz = s[0] * ey - s[1] * ex, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue;
      const t = (fx * qx + fy * qy + fz * qz) / det; if (t > 1e-4 && t < mieux) mieux = t;
    }
  }
  return mieux < PORTEE ? mieux : Infinity;
}
// des directions autour de +z, plus serrées vers le haut (le cosinus)
const DIRS = Array.from({ length: RAYONS }, (_, k) => { const u = (k + 0.5) / RAYONS, r = Math.sqrt(u), a = k * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; });

const sortie = {};
for (const q of pieces) {
  if (/hair|eyelash/i.test(q.nom)) continue;
  const n = q.p.length / 3, occ = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (q.t[i]) continue;
    const N = q.n.slice(i * 3, i * 3 + 3), l = Math.hypot(...N) || 1; N.forEach((v, k) => { N[k] = v / l; });
    const A = Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], X = [A[1] * N[2] - A[2] * N[1], A[2] * N[0] - A[0] * N[2], A[0] * N[1] - A[1] * N[0]], lx = Math.hypot(...X); X.forEach((v, k) => { X[k] = v / lx; });
    const Y = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]], o = [0, 1, 2].map((k) => q.p[i * 3 + k] + N[k] * 0.003);
    let s = 0; for (const D of DIRS) { const t = toucher(o, [0, 1, 2].map((k) => X[k] * D[0] + Y[k] * D[1] + N[k] * D[2])); if (t < PORTEE) { const f = 1 - t / PORTEE; s += f * f * (3 - 2 * f); } }
    occ[i] = s / RAYONS;
  }
  // les sommets doublés aux coutures prennent la même valeur ; puis un léger lissage, d'un sommet à ses voisins
  const cles = new Map(), qui = new Int32Array(n); for (let i = 0; i < n; i++) { const c = q.p.slice(i * 3, i * 3 + 3).map((v) => v.toFixed(4)).join(); if (!cles.has(c)) cles.set(c, cles.size); qui[i] = cles.get(c); }
  let S = new Float32Array(cles.size), K = new Float32Array(cles.size); for (let i = 0; i < n; i++) { S[qui[i]] += occ[i]; K[qui[i]]++; } S = S.map((v, i) => v / K[i]);
  for (let passe = 0; passe < 2; passe++) { const s = S.map((v) => v * 2), k = new Float32Array(S.length).fill(2); for (let t = 0; t < q.i.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = qui[q.i[t + a]], v = qui[q.i[t + b]]; s[u] += S[v]; k[u]++; s[v] += S[u]; k[v]++; } S = s.map((v, i) => v / k[i]); }
  const o = Buffer.alloc(n); let m = 0; for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(1, (S[qui[i]] - 0.03) * 1.15)); o[i] = Math.round(v * 255); m += v; }
  sortie[q.nom] = o.toString("base64"); console.log(q.nom, n, "sommets, creux moyen", (m / n).toFixed(3));
}
writeFileSync(SORTIE, JSON.stringify(sortie)); console.log("écrit", SORTIE.pathname);
