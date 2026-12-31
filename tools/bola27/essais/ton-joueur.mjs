// « Ton joueur » seul (rendu de src/lib/jeu/avatar-apercu.js), sur le noir de la page, dans une boîte de la taille de l'app : pour juger la lumière, le sol et la pose
// sans passer par l'écran. Le nom choisit l'attitude (attitudeDe, pose-repos.js) : b debout, x bras croisés, p mains sur les hanches, f une main ; a : debout, en miroir.
//   node tools/bola27/essais/ton-joueur.mjs . /tmp/tj corps,buste,tete b/x/p/f 400x390      (DPR=3 par défaut ; tenu droit : 390x420)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const [RACINE, OUT, plans, noms = 'x', dim = '400x390'] = process.argv.slice(2), [w, h] = dim.split('x').map(Number);
const req = createRequire(RACINE + '/package.json'), { build } = req('esbuild'), { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const PAGE = `import { creerApercu } from './src/lib/jeu/avatar-apercu.js'; let A = null, d = null;
window.__ap = (nom, plan) => new Promise((ok) => { if (A) { A.detruire(); d.remove(); } d = document.createElement('div'); d.style.cssText = 'position:relative;width:${w}px;height:${h}px'; document.body.append(d); A = creerApercu(d, { reduit: true, surPret: () => setTimeout(ok, 900) }); A.cadrer(plan); A.montrer({ peau: 2, cheveux: 'court', forme: 'ovale', nom }); });
window.__cadre = (p) => A.cadrer(p); window.__pret = true;`;
const paquet = (await build({ stdin: { contents: PAGE, resolveDir: RACINE, loader: 'js' }, bundle: true, format: 'esm', write: false, logLevel: 'warning' })).outputFiles[0].text;
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><body style="margin:0;background:#000"><link rel="icon" href="data:,"><script type="module" src="/page.js"></script>'); } if (u === '/page.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(paquet); }
  const f = path.join(RACINE, 'public', path.normalize(u)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DPR || 3) })).newPage();
p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 400))); p.on('console', (m) => { if (/THREE.*rror|glsl|aperçu/i.test(m.text())) console.log(m.text().slice(0, 1500)); });
await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => window.__pret, null, { timeout: 60000 });
for (const n of noms.split('/')) { let i = 0; for (const c of plans.split(',')) { await p.evaluate(([n, c, i]) => i ? new Promise((ok) => { window.__cadre(c); setTimeout(ok, 900); }) : window.__ap(n, c), [n, c, i++]); await p.screenshot({ path: `${OUT}_${n}_${c}.png` }); } }
await nav.close(); srv.close();
