// (25/12, Bola : « les téléphones qui sont pas pro […] ont du mal à afficher, du coup, il y a du lag ») Ce que coûte une image de match :
// appels, triangles, octets envoyés à la carte graphique, et le temps du processeur, partie par partie.
//
//   node tools/bola27/construire.mjs --sans-inter --lisible --sortie /tmp/lisible && node tools/bola27/servir.mjs --dossier /tmp/lisible --port 3957 &
//   BOLA27_CHROMIUM=… node tools/bola27/essais/perf.mjs [--port=3957] [--terrain=hippodrome|salle] [--qualite=] [--images=600] [--gpu] [--profil=f.cpuprofile] [--vue=844x390]
//
// Sans --gpu, les dessins sont comptés mais pas faits : le temps mesuré est celui du JavaScript seul (le cloud n'a pas de carte graphique, son
// dessin logiciel cacherait tout le reste). --profil : où ce temps passe, fonction par fonction.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const O = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const [L, H] = (O.vue ?? '844x390').split('x').map(Number), N = Number(O.images ?? 600), PAS = Number(O.pas ?? 2);
const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const ctx = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: Number(O.dpr ?? 3), isMobile: true, hasTouch: true });
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('ERREUR', String(e)));
await p.addInitScript(() => {
  const C = window.__gl = { sansDessin: false, n: 0, tri: 0, sommets: 0, prog: 0, unif: 0, tampon: 0, octTampon: 0, tex: 0, octTex: 0, cibles: 0, texTotal: 0, parCible: {}, cible: 'ecran', zero() { for (const k of ['n', 'tri', 'sommets', 'prog', 'unif', 'tampon', 'octTampon', 'tex', 'octTex', 'cibles']) C[k] = 0; C.parCible = {}; } };
  const G = WebGL2RenderingContext.prototype, garder = (nom, f) => { const v = G[nom]; G[nom] = function (...a) { return f(v, this, a); }; };
  const noms = new WeakMap(); let k = 0;
  const compte = (mode, n, inst) => { C.n++; const t = mode === 4 ? (n / 3) * inst : mode === 5 || mode === 6 ? (n - 2) * inst : 0; C.tri += t; C.sommets += n * inst; const P = C.parCible[C.cible] ??= [0, 0]; P[0]++; P[1] += t; };
  garder('drawElements', (v, g, a) => { compte(a[0], a[1], 1); if (!C.sansDessin) v.apply(g, a); });
  garder('drawArrays', (v, g, a) => { compte(a[0], a[2], 1); if (!C.sansDessin) v.apply(g, a); });
  garder('drawElementsInstanced', (v, g, a) => { compte(a[0], a[1], a[4]); if (!C.sansDessin) v.apply(g, a); });
  garder('drawArraysInstanced', (v, g, a) => { compte(a[0], a[2], a[3]); if (!C.sansDessin) v.apply(g, a); });
  garder('useProgram', (v, g, a) => { C.prog++; v.apply(g, a); });
  garder('bindFramebuffer', (v, g, a) => { C.cibles++; if (a[1] && !noms.has(a[1])) noms.set(a[1], 'c' + k++); C.cible = a[1] ? noms.get(a[1]) : 'ecran'; v.apply(g, a); });
  for (const u of Object.getOwnPropertyNames(G).filter((n) => /^uniform\d|^uniformM/.test(n))) garder(u, (v, g, a) => { C.unif++; v.apply(g, a); });
  const oct = (x) => (typeof x === 'number' ? x : x?.byteLength ?? 0);
  garder('bufferData', (v, g, a) => { C.tampon++; C.octTampon += oct(a[1]); v.apply(g, a); });
  garder('bufferSubData', (v, g, a) => { C.tampon++; C.octTampon += a[4] ? a[4] * (a[2].BYTES_PER_ELEMENT ?? 1) : oct(a[2]); v.apply(g, a); });
  const tex = (nom) => garder(nom, (v, g, a) => { C.tex++; const d = a[a.length - 1], cle = `${a[4]}x${a[5]} ${d?.constructor?.name}`; (C.envois ??= {})[cle] = (C.envois[cle] ?? 0) + 1; C.octTex += d?.byteLength ?? (typeof a[4] === 'number' && typeof a[5] === 'number' ? a[4] * a[5] * 4 : 0); v.apply(g, a); });
  tex('texSubImage2D'); tex('texImage2D');
  garder('texStorage2D', (v, g, a) => { const [, niveaux, f, l, h] = a, o = { 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x8814: 16, 0x8229: 1, 0x822B: 2 }[f] ?? 4; C.texTotal += l * h * o * (niveaux > 1 ? 4 / 3 : 1); (C.grandes ??= []).push([Math.round((l * h * o * (niveaux > 1 ? 4 / 3 : 1)) / 1024), `${l}x${h} ${f.toString(16)} n${niveaux}`]); v.apply(g, a); });
});
const q = new URLSearchParams({ banc: '', equipes: '', graine: '7', terrain: O.terrain ?? 'hippodrome', ...(O.qualite ? { qualite: O.qualite } : {}) });
const t0 = Date.now();
await p.goto(`http://localhost:${O.port ?? 3957}/?${q}`, { waitUntil: 'load' });
await p.waitForFunction(() => window.__bolaJeu, null, { timeout: 240000, polling: 300 });
console.log(`chargé en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await p.waitForTimeout(Number(O.attente ?? 6000)); // (les remplaçants, les portraits)
const cdp = await ctx.newCDPSession(p);
await p.evaluate(([gpu, q]) => { const T = window.__bolaJeu._test; window.__gl.sansDessin = !gpu; window.__gl.envois = {}; T.geler(true); T.banc.auto = true; if (q != null) T.qualite(+q); T.lancer(7); for (let i = 0; i < 300; i++) T.avancer(2); }, [!!O.gpu, O.niveau ?? null]);
if (O.profil) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
const r = await p.evaluate(([N, PAS]) => {
  const T = window.__bolaJeu._test, C = window.__gl, D = [], tris = [], ns = []; const somme = { prog: 0, unif: 0, tampon: 0, octTampon: 0, tex: 0, octTex: 0 }; let par = {};
  for (let i = 0; i < N; i++) {
    C.zero(); const t = performance.now(); T.avancer(PAS); D.push(performance.now() - t); tris.push(C.tri); ns.push(C.n); for (const k in somme) somme[k] += C[k]; if (i === Math.floor(N / 2)) par = C.parCible;
  }
  const tri = (a) => [...a].sort((x, y) => x - y), q = (a, u) => tri(a)[Math.floor(u * (a.length - 1))], moy = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  for (const k in somme) somme[k] = Math.round(somme[k] / N);
  // la part de la simulation seule, puis celle de la pose sans le dessin
  T.banc.rendu = false; const t1 = performance.now(); for (let i = 0; i < N; i++) T.avancer(PAS); const sansRendu = (performance.now() - t1) / N; T.banc.rendu = true;
  return { image: { moyenne: +moy(D).toFixed(2), mediane: +q(D, 0.5).toFixed(2), p95: +q(D, 0.95).toFixed(2), max: +Math.max(...D).toFixed(1), sansRendu: +sansRendu.toFixed(2) }, appels: q(ns, 0.5), triangles: Math.round(q(tris, 0.5)), trianglesMax: Math.round(Math.max(...tris)), parImage: somme, parCible: Object.fromEntries(Object.entries(par).map(([k, [a, b]]) => [k, `${a} appels, ${Math.round(b)} triangles`])), envois: C.envois, texMo: +(C.texTotal / 1048576).toFixed(0), grandes: (C.grandes ?? []).sort((a, b) => b[0] - a[0]).slice(0, 14).map((x) => `${x[0]} ko ${x[1]}`), qualite: T.qualite(), toile: [document.querySelector('canvas').width, document.querySelector('canvas').height] };
}, [N, PAS]);
if (O.profil) {
  const { profile } = await cdp.send('Profiler.stop'); if (O.profil !== true) writeFileSync(O.profil, JSON.stringify(profile));
  // le temps propre de chaque fonction, et le temps cumulé
  const parId = new Map(profile.nodes.map((n) => [n.id, n])), dt = profile.timeDeltas, propre = new Map(), parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const nom = (n) => `${n.callFrame.functionName || '(anonyme)'}:${n.callFrame.url.split('/').pop().slice(0, 14)}:${n.callFrame.lineNumber + 1}`, S = new Map(), T = new Map(); let total = 0;
  profile.samples.forEach((s, i) => { const d = dt[i] ?? 0; total += d; let n = parId.get(s); S.set(nom(n), (S.get(nom(n)) ?? 0) + d); const vus = new Set(); for (let id = s; id != null; id = parent.get(id)) { const m = nom(parId.get(id)); if (!vus.has(m)) { vus.add(m); T.set(m, (T.get(m) ?? 0) + d); } } });
  const haut = (M, k) => [...M].sort((a, b) => b[1] - a[1]).slice(0, k).map(([m, d]) => `  ${((100 * d) / total).toFixed(1).padStart(5)} %  ${m}`).join('\n');
  console.log(`— temps propre\n${haut(S, 45)}\n— temps cumulé\n${haut(T, 90)}`);
}
console.log(JSON.stringify(r, null, 1));
await nav.close();
