// (29/12) Deux versions du jeu, le même match, les mêmes instants, les mêmes gros plans : pour juger un corps, une tenue ou un geste de près.
//
//   node tools/bola27/construire.mjs --sans-inter --lisible --sortie /tmp/apres && node tools/bola27/servir.mjs --dossier /tmp/apres --port 3957 &
//   BOLA27_CHROMIUM=… node tools/bola27/essais/gros-plans.mjs http://127.0.0.1:3957 <dossier> <plans.json> [hippodrome|salle] [graine]
//
// plans.json : [{ n, t, j, a, d, h, v }] par t croissant ; n : le nom de l'image, t : l'instant du match (s), j : le numéro du joueur (0 à 9), a : l'angle
// autour de lui (0 devant, 180 derrière), d : la distance, h et v : la hauteur de la caméra et du point visé ; ou { n, t, pos, reg } pour un plan fixe.
import { createRequire } from 'node:module'; import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); const [base, dossier, plans, terrain = 'hippodrome', graine = '7'] = process.argv.slice(2);
mkdirSync(dossier, { recursive: true }); const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: 700, height: 520 }, deviceScaleFactor: 1.5, locale: 'fr-FR' });
await ctx.addInitScript('let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; window.__graine = (g) => { s = g; };');
await ctx.addInitScript(() => { let t = 1000, q = [], lie = true; const vrai = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (lie ? raf(f) : q.push(f)); performance.now = () => (lie ? (t = vrai()) : t);
  window.__tenir = () => { lie = false; t = 1e6; }; window.__tic = (dt) => { t += dt; const l = q; q = []; for (const f of l) f(t); };
  window.__peindre = true; const P = WebGL2RenderingContext.prototype; for (const n of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) { const f = P[n]; P[n] = function (...a) { if (window.__peindre) return f.apply(this, a); }; } });
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERREUR', String(e).slice(0, 300))); p.on('console', (m) => { if (/THREE.*rror|glsl|shader/i.test(m.text())) console.log(m.text().slice(0, 600)); });
await p.goto(`${base}/?banc&equipes&graine=${graine}&terrain=${terrain}&qualite=${process.env.Q ?? 'haute'}`, { waitUntil: 'load', timeout: 120000 }); await p.waitForFunction(() => window.__bolaJeu, null, { timeout: 90000, polling: 200 }); await p.waitForTimeout(3500);
await p.evaluate((g) => { window.__tenir(); const T = window.__bolaJeu._test; T.camera(null); T.geler(true); T.banc.auto = true; T.banc.ralenti = false; T.banc.rendu = true; window.__peindre = false; window.__graine(7); T.lancer(g); T.geler(false); }, Number(graine));
const L = JSON.parse(readFileSync(plans)); 
for (const V of L) { const u = await p.evaluate((V) => { const T = window.__bolaJeu._test; let n = 0; window.__peindre = false; T.camera(null); while (T.monde.t < V.t && n++ < 20000) window.__tic(1000 / 60);
    const j = V.pos ? { p: {} } : T.joueurs[V.j], c = (j.cap ?? 0) + (V.a ?? 0) * Math.PI / 180, d = V.d ?? 4;
    if (V.pos) T.camera(V.pos, V.reg); else T.camera([j.p.x + d * Math.sin(c), V.h ?? 1.1, j.p.z + d * Math.cos(c)], [j.p.x, V.v ?? 0.95, j.p.z]);
    window.__peindre = true; window.__tic(0.01); window.__tic(0.01); const s = document.querySelector('canvas').toDataURL('image/png'); return s; }, V); writeFileSync(`${dossier}/${V.n}.png`, Buffer.from(u.split(',')[1], 'base64')); }
await nav.close();
