// (25/12, la passe des téléphones) Deux versions du jeu, les mêmes images : le même match, à la même graine et aux mêmes instants (l'horloge et le
// hasard sont tenus), pour voir au pixel ce qu'un allégement a changé.
//
//   BOLA27_CHROMIUM=… node tools/bola27/essais/pareil.mjs <base> <dossier> [--terrain=hippodrome|salle] [--graine=7] [--t=3,9,16,31] [--qualite=tel] [--vue=844x390] [--dpr=1.5] [--niveau=]
//   python3 tools/bola27/essais/pareil.py <dossier A> <dossier B> <sortie.png>   (l'écart de chaque image, et la planche avant / après / écart × 8)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base, dossier, ...reste] = process.argv.slice(2), O = Object.fromEntries(reste.map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const [L, H] = (O.vue ?? '844x390').split('x').map(Number), terrain = O.terrain ?? 'hippodrome', instants = (O.t ?? '3,9,16,31').split(',').map(Number);
mkdirSync(dossier, { recursive: true });
const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: Number(O.dpr ?? 1.5), locale: 'fr-FR' });
await ctx.addInitScript('let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; window.__graine = (g) => { s = g; };');
await ctx.addInitScript(() => {
  let t = 1000, q = [], lie = true; const vrai = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (lie ? raf(f) : q.push(f)); performance.now = () => (lie ? (t = vrai()) : t);
  window.__tenir = () => { lie = false; t = 1e6; }; window.__tic = (dt) => { t += dt; const l = q; q = []; for (const f of l) f(t); };
  window.__peindre = true; const P = WebGL2RenderingContext.prototype;
  for (const n of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) { const f = P[n]; P[n] = function (...a) { if (window.__peindre) return f.apply(this, a); }; }
});
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERREUR', String(e).slice(0, 300)));
await p.goto(`${base}/?banc&equipes&graine=7&terrain=${terrain}&qualite=${O.qualite ?? 'tel'}`, { waitUntil: 'load', timeout: 120000 });
await p.waitForFunction(() => window.__bolaJeu, null, { timeout: 150000, polling: 250 });
await p.waitForTimeout(5000);
await p.evaluate(([g, n]) => { window.__tenir(); const T = window.__bolaJeu._test; T.camera(null); T.geler(true); T.banc.auto = true; T.banc.ralenti = false; T.banc.rendu = true; if (n != null) T.qualite(+n); window.__peindre = false; window.__graine(7); T.lancer(g); T.geler(false); }, [Number(O.graine ?? 7), O.niveau ?? null]);
for (const t of instants) {
  const url = await p.evaluate((t) => { const T = window.__bolaJeu._test; let n = 0; window.__peindre = false; while (T.monde.t < t && n++ < 20000) window.__tic(1000 / 60); window.__peindre = true; window.__tic(1000 / 60); window.__tic(1000 / 60); return document.querySelector('canvas').toDataURL('image/png'); }, t);
  writeFileSync(`${dossier}/${terrain}-${String(t).padStart(5, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await nav.close();
