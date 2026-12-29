// (25/12, Bola : « les téléphones qui sont pas pro […] il y a du lag ») Ce que coûte la page posée sur le jeu pendant qu'on joue au doigt : les rendus de
// React, le style, la mise en page, la peinture, les calques, les lectures de mise en page. Deux doigts jouent (le stick, les boutons) sur un vrai match,
// à la vraie horloge ; les dessins WebGL sont sautés, sinon le dessin logiciel du cloud cacherait tout.
//
//   BOLA27_CHROMIUM=… node tools/bola27/essais/page.mjs [--port=3957] [--terrain=hippodrome|salle] [--s=10] [--vue=844x390] [--dpr=3] [--graine=7] [--calques] [--muet] [--moment=jeu]
//
// --calques : la liste des calques à l'écran ; --muet : personne ne touche l'écran (ce que la page fait toute seule) ; --moment=jeu|intro|but : ce qu'on
// regarde (l'avant-match depuis « Jouer » ; un but, sa fête et son ralenti).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const O = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const [L, H] = (O.vue ?? '844x390').split('x').map(Number), DUREE = Number(O.s ?? 10);
const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: Number(O.dpr ?? 3), isMobile: true, hasTouch: true, locale: 'fr-FR' });
await ctx.addInitScript(() => {
  const C = window.__page = { rendus: 0, images: 0, lus: {}, ecrits: {}, dessine: true, mini: 0, noeuds: 0, rappels: {}, react: { n: 0, ms: 0, max: 0 }, son: { noeuds: 0, reglages: 0, branches: 0 }, zero() { for (const k of ['rendus', 'images', 'mini', 'noeuds']) C[k] = 0; for (const k of ['lus', 'ecrits', 'rappels']) C[k] = {}; C.react = { n: 0, ms: 0, max: 0 }; C.son.noeuds = C.son.reglages = 0; } };
  // le temps que React prend au fil principal : son ordonnanceur passe par un message
  const om = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage');
  Object.defineProperty(MessagePort.prototype, 'onmessage', { ...om, set(f) { om.set.call(this, f && ((e) => { const a = performance.now(), r0 = C.rendus; f(e); if (C.rendus !== r0) { const d = performance.now() - a; C.react.n++; C.react.ms += d; C.react.max = Math.max(C.react.max, d); } })); } });
  // le son : les nœuds créés, ceux encore branchés, les réglages de volume
  for (const n of ['createGain', 'createOscillator', 'createBufferSource', 'createBiquadFilter', 'createStereoPanner']) { const f = BaseAudioContext.prototype[n]; BaseAudioContext.prototype[n] = function () { C.son.noeuds++; return f.call(this); }; }
  { const c0 = AudioNode.prototype.connect, d0 = AudioNode.prototype.disconnect, vus = new WeakSet(); AudioNode.prototype.connect = function (...a) { if (!vus.has(this)) { vus.add(this); C.son.branches++; } return c0.apply(this, a); }; AudioNode.prototype.disconnect = function (...a) { if (vus.delete(this)) C.son.branches--; return d0.apply(this, a); }; }
  for (const n of ['setTargetAtTime', 'setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) { const f = AudioParam.prototype[n]; AudioParam.prototype[n] = function (...a) { C.son.reglages++; return f.apply(this, a); }; }
  // React annonce chaque rendu posé à ses outils : on est à l'écoute
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { renderers: new Map(), supportsFiber: true, inject: () => 1, onScheduleFiberRoot() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onCommitFiberRoot() { C.rendus++; } };
  for (const n of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) { const f = WebGL2RenderingContext.prototype[n]; WebGL2RenderingContext.prototype[n] = function (...a) { if (C.dessine) return f.apply(this, a); }; }
  // les lectures qui forcent une mise en page
  const lu = (proto, nom) => { const d = Object.getOwnPropertyDescriptor(proto, nom); Object.defineProperty(proto, nom, { ...d, get() { C.lus[nom] = (C.lus[nom] ?? 0) + 1; return d.get.call(this); } }); };
  for (const n of ['clientWidth', 'clientHeight']) lu(Element.prototype, n);
  for (const n of ['offsetWidth', 'offsetHeight', 'offsetTop']) lu(HTMLElement.prototype, n);
  const r = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { C.lus.getBoundingClientRect = (C.lus.getBoundingClientRect ?? 0) + 1; return r.call(this); };
  const cr = CanvasRenderingContext2D.prototype.clearRect; CanvasRenderingContext2D.prototype.clearRect = function (...a) { C.mini++; return cr.apply(this, a); };
  // le temps de chaque rappel d'image : la boucle du jeu, la mini-carte, le reste
  const raf = window.requestAnimationFrame.bind(window), vrai = performance.now.bind(performance);
  window.requestAnimationFrame = (f) => raf((t) => { const a = vrai(); f(t); const n = f.name || '?', R = (C.rappels[n] ??= { n: 0, ms: 0 }); R.n++; R.ms += vrai() - a; });
  raf(function image() { C.images++; raf(image); });
  addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) { C.noeuds++; const e = m.target.nodeType === 1 ? m.target : m.target.parentElement, q = `${e?.localName}.${String(e?.getAttribute('class') ?? '').split(' ').slice(0, 3).join('.')} ${m.type === 'attributes' ? m.attributeName : m.type}`; C.ecrits[q] = (C.ecrits[q] ?? 0) + 1; } }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }));
});
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERREUR', String(e).slice(0, 300)));
await p.goto(`http://localhost:${O.port ?? 3957}/?banc&equipes&graine=7&terrain=${O.terrain ?? 'hippodrome'}&qualite=${O.qualite ?? 'tel'}`, { waitUntil: 'load', timeout: 120000 });
await p.waitForFunction(() => window.__bolaJeu, null, { timeout: 150000, polling: 250 });
await p.waitForTimeout(5000);
const moment = O.moment ?? 'jeu', cdp = await ctx.newCDPSession(p);
await p.evaluate(([g, moment]) => { window.__page.dessine = false; const T = window.__bolaJeu._test; T.camera(null); T.banc.ralenti = moment === 'but'; if (moment !== 'intro') T.lancer(g); }, [Number(O.graine ?? 7), moment]);
if (moment !== 'intro') await p.waitForTimeout(moment === 'but' ? 5000 : 1500);
if (O.calques) {
  let calques = []; cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) calques = e.layers; });
  await cdp.send('DOM.enable'); await cdp.send('DOM.getDocument', { depth: -1, pierce: true }); await cdp.send('LayerTree.enable'); await p.waitForTimeout(700);
  let total = 0;
  for (const c of calques.filter((c) => c.drawsContent)) {
    const { compositingReasons: q } = await cdp.send('LayerTree.compositingReasons', { layerId: c.layerId }).catch(() => ({ compositingReasons: ['?'] }));
    let nom = '?'; try { const { node } = await cdp.send('DOM.describeNode', { backendNodeId: c.backendNodeId }); const i = node.attributes?.indexOf('class') ?? -1; nom = `${node.localName}.${(i >= 0 ? node.attributes[i + 1] : '').slice(0, 60)}`; } catch { /* (un calque sans nœud) */ }
    total += c.width * c.height; console.log(`  ${Math.round(c.width)}×${Math.round(c.height)} peint ${c.paintCount} fois · ${q.join(' | ').slice(0, 90)} · ${nom}`);
  }
  console.log(`  ${calques.filter((c) => c.drawsContent).length} calques dessinés, ${(total / (L * H)).toFixed(2)} écrans`); await cdp.send('LayerTree.disable'); await cdp.send('DOM.disable');
}
// ── deux doigts : le pouce gauche tourne sur le stick ; le droit va d'un bouton à l'autre (tenu 0,3 s, relâché 0,3 s) ──
let joue = true;
const jouer = async () => {
  const x0 = 110, y0 = H * 0.7, doigt = (id, x, y) => ({ id, x, y, radiusX: 8, radiusY: 8, force: 1 });
  let k = 0, bas = null; const envoyer = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const gauche = () => doigt(0, x0 + Math.cos(k * 0.07) * 42, y0 + Math.sin(k * 0.07) * 42);
  await envoyer('touchStart', [doigt(0, x0, y0)]);
  while (joue) {
    k++;
    if (k % 36 === 1) { const b = await p.evaluate((n) => { const l = [...document.querySelectorAll('.jeu-bouton')]; const e = l[n % l.length]; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, k / 36 | 0); if (b && joue) { bas = b; await envoyer('touchStart', [gauche(), doigt(1, b.x, b.y)]); } }
    else if (k % 36 === 19 && bas) { bas = null; await envoyer('touchEnd', [gauche()]); }
    else await envoyer('touchMove', bas ? [gauche(), doigt(1, bas.x + (k % 36) * 0.8, bas.y)] : [gauche()]);
    await new Promise((r) => setTimeout(r, 12));
  }
  await envoyer('touchEnd', []);
};
const main = O.muet || moment !== 'jeu' ? null : jouer();
await p.waitForTimeout(moment === 'jeu' ? 1200 : 100);
const ev = []; cdp.on('Tracing.dataCollected', (d) => ev.push(...d.value));
await cdp.send('Performance.enable'); const mes = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
await p.evaluate(() => window.__page.zero());
const a = await mes();
await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'cc', 'viz'], excludedCategories: ['*'] } });
if (moment === 'intro') await p.evaluate(() => { document.querySelector('[data-menu=jouer]').click(); setTimeout(() => document.querySelector('[data-menu=lancer]').click(), 60); });
// (le ballon file dans la cage des Blancs, le gardien à l'écart : comme apres-but.mjs)
if (moment === 'but') await p.evaluate(() => { const M = window.__bolaJeu._test.monde, b = M.balle, g = M.joueurs[5]; g.p.x = 6; g.p.z = -9; g.v.x = g.v.z = 0; b.possesseur = null; b.garde = null; b.recepteur = null; b.dernier = 4; b.dernierT = M.t; b.p.x = 0.3; b.p.y = 0.4; b.p.z = -13; b.v.x = 0; b.v.y = 1; b.v.z = -15; b.w.x = b.w.y = b.w.z = 0; });
await p.waitForTimeout(DUREE * 1000);
const b = await mes(), c = await p.evaluate(() => { const { rendus, images, lus, ecrits, mini, rappels, react, son } = window.__page; return { rendus, images, lus, ecrits, mini, rappels, react, son, phase: window.__bolaJeu._test.monde.phase, t: window.__bolaJeu._test.monde.t }; });
const fini = new Promise((r) => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await fini;
joue = false; await main; await nav.close();
// ── le bilan ──
const s = b.Timestamp - a.Timestamp, som = {}, fils = new Map();
for (const e of ev) if (e.ph === 'X' && e.dur) { const k = e.name; (som[k] ??= { n: 0, ms: 0 }).n++; som[k].ms += e.dur / 1000; fils.set(k, e.tid); }
const f = (x, d = 2) => +x.toFixed(d), im = c.images;
console.log(`${f(s, 1)} s de jeu, ${im} images (${f(im / s, 0)} par seconde), ${c.phase}, t=${f(c.t, 1)}`);
console.log(`React : ${f(c.rendus / s, 1)} rendus par seconde, ${f(c.react.ms / (c.react.n || 1))} ms chacun, le plus long ${f(c.react.max, 1)} ms`);
console.log(`son : ${f(c.son.noeuds / s, 1)} nœuds créés par seconde, ${c.son.branches} encore branchés ; ${f(c.son.reglages / s, 1)} réglages de volume par seconde`);
console.log(`style : ${f((b.RecalcStyleCount - a.RecalcStyleCount) / im)} par image, ${f((1000 * (b.RecalcStyleDuration - a.RecalcStyleDuration)) / im, 3)} ms ; mise en page : ${f((b.LayoutCount - a.LayoutCount) / im)} par image, ${f((1000 * (b.LayoutDuration - a.LayoutDuration)) / im, 3)} ms`);
console.log('par image (ms) : ' + ['PrePaint', 'Paint', 'Layerize', 'Commit', 'UpdateLayerTree', 'EventDispatch', 'RasterTask', 'HitTest', 'IntersectionObserverController::computeIntersections'].filter((k) => som[k]).map((k) => `${k} ${f(som[k].ms / im, 3)} (${f(som[k].n / im)})`).join(' · '));
const vues = som['Display::DrawAndSwap']?.n || 1; // (une passe de plus : un flou de fond, une ombre par filtre, un mélange ; c'est ce qui coûte à la carte graphique)
console.log(`composition : ${f((som['DirectRenderer::DrawRenderPass']?.n ?? 0) / vues)} passes et ${f((som['SoftwareRenderer::DoDrawQuad']?.n ?? 0) / vues, 1)} morceaux par image montrée`);
console.log(`mini-carte : ${f(c.mini / im)} dessin par image`);
console.log('rappels d\'image : ' + Object.entries(c.rappels).map(([k, r]) => `${k} ${f(r.ms / r.n, 3)} ms × ${f(r.n / im)}`).join(' · '));
console.log('lectures de mise en page par image : ' + (Object.entries(c.lus).map(([k, n]) => `${k} ${f(n / im)}`).join(' · ') || 'aucune'));
console.log('ce qui change dans la page, par seconde :'); for (const [k, n] of Object.entries(c.ecrits).sort((x, y) => y[1] - x[1]).slice(0, 25)) console.log(`  ${f(n / s, 1).toString().padStart(6)}  ${k}`);
if (O.tout) console.log(Object.entries(som).sort((x, y) => y[1].ms - x[1].ms).slice(0, 40).map(([k, r]) => `  ${f(r.ms / im, 3)} ms/image ×${f(r.n / im)} ${k}`).join('\n'));
