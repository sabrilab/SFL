// (25/12) Le vrai jeu sur un écran bridé à 30 images par seconde (l'économie d'énergie d'iOS), l'horloge tenue : que devient l'image au bout d'une
// minute ? node tools/bola27/essais/bride.mjs <base> [hz=30] [secondes=60] [image.png]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base, hz = '30', secondes = '60', image] = process.argv.slice(2);
const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'fr-FR' });
await ctx.addInitScript(() => {
  let t = 1000, q = [], lie = true, s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; const vrai = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (lie ? raf(f) : q.push(f)); performance.now = () => (lie ? (t = vrai()) : t);
  window.__tenir = () => { lie = false; t = 1e6; }; window.__tic = (dt) => { t += dt; const l = q; q = []; for (const f of l) f(t); };
  window.__peindre = true; window.__images = 0; const P = WebGL2RenderingContext.prototype;
  for (const n of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) { const f = P[n]; P[n] = function (...a) { window.__dessine = true; if (window.__peindre) return f.apply(this, a); }; }
});
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERREUR', String(e).slice(0, 300)));
await p.goto(`${base}/?banc&equipes&graine=7&terrain=hippodrome&mesure`, { waitUntil: 'load', timeout: 120000 });
await p.waitForFunction(() => window.__bolaJeu, null, { timeout: 150000, polling: 250 });
await p.evaluate(() => { window.__bolaJeu._test.geler(true); window.__tenir(); }); await p.waitForTimeout(700);
const r = await p.evaluate(([hz, sec]) => {
  const T = window.__bolaJeu._test; T.camera(null); T.geler(true); T.banc.auto = true; T.banc.ralenti = false; T.banc.rendu = true; window.__peindre = false; T.lancer(7); T.geler(false);
  let dessinees = 0; const N = Math.round(hz * sec), jalons = [];
  for (let i = 0; i < N; i++) { window.__dessine = false; window.__tic(1000 / hz); if (i > N * 0.7 && window.__dessine) dessinees++; if (i % Math.round(hz * 5) === 0) { const c = document.querySelector('canvas'); jalons.push(`${Math.round(i / hz)} s : ${c.width}×${c.height}`); } }
  window.__peindre = true; for (let k = 0; k < 3; k++) { window.__dessine = false; window.__tic(1000 / hz); if (window.__dessine) break; } // (l'ancienne règle saute une image sur deux)
  return { qualite: T.qualite(), ips: +(dessinees / (N * 0.3 / hz)).toFixed(1), jalons, image: document.querySelector('canvas').toDataURL('image/png'), mesure: document.querySelector('pre')?.textContent };
}, [+hz, +secondes]);
const { image: u, ...reste } = r; console.log(JSON.stringify(reste, null, 1)); if (image) writeFileSync(image, Buffer.from(u.split(',')[1], 'base64'));
await nav.close();
