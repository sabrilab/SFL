// (25/12, Bola : « il y a du lag. Surtout quand on joue en réseau ») Les images longues : un match entier d'IA contre IA (l'arrivée, le coup d'envoi, les
// buts, les fêtes, les ralentis, les corners, les changements, la mi-temps, la fin), image par image, et ce qui s'est passé dans celles qui traînent.
// Une image de 40 ms de temps en temps se voit plus qu'une moyenne un peu haute ; à deux en ligne, elle fait aussi attendre l'autre.
//
//   node tools/bola27/construire.mjs --sans-inter --lisible --sortie /tmp/lisible && node tools/bola27/servir.mjs --dossier /tmp/lisible --port 3957 &
//   BOLA27_CHROMIUM=… node tools/bola27/essais/accoups.mjs [--port=3957] [--terrain=hippodrome|salle] [--graine=7] [--passes=2] [--seuil=2.5] [--secondes=600] [--qualite=tel]
//                          [--profil] (où passe le temps des images longues, fonction par fonction) [--allocations] (les octets demandés, par fonction) [--json=f.json]
//
// L'horloge et le hasard sont tenus : les mêmes images à chaque passe. Une image n'est dite longue que si elle l'est à toutes les passes (le reste est la
// machine, ou le ramasse-miettes, compté à part). Les dessins sont comptés, pas faits : c'est le temps du processeur, et ce qui part vers la carte
// graphique (programmes liés, textures et tampons créés ou renvoyés). Après le coup d'envoi, « programmes liés » et « textures créées » doivent rester à 0.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const O = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const [L, H] = (O.vue ?? '844x390').split('x').map(Number), SEUIL = Number(O.seuil ?? 2.5), PASSES = Number(O.passes ?? (O.profil || O.allocations ? 1 : 2)), S = Number(O.secondes ?? 600);
const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

function dansLaPage() {
  let t = 1000, q = [], lie = true, h = 7; const vrai = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  Math.random = () => (h = (h * 16807) % 2147483647) / 2147483647;
  window.requestAnimationFrame = (f) => (lie ? raf(f) : q.push(f)); performance.now = () => (lie ? (t = vrai()) : t);
  const G = window.__acc = { vrai, peindre: false, I: null, neuf: () => ({ prog: [], tex: {}, texN: 0, texO: 0, texMs: 0, cree: [], mip: 0, tampon: 0, tamponO: 0, tamponsN: 0, toile: 0, url: 0 }),
    tenir() { lie = false; t = 1e6; h = 7; G.I = G.neuf(); }, tic(dt) { t += dt; const l = q; q = []; for (const f of l) f(t); } };
  G.I = G.neuf();
  const P = WebGL2RenderingContext.prototype, garder = (nom, f, C = P) => { const v = C[nom]; C[nom] = function (...a) { return f(v, this, a); }; };
  for (const n of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) garder(n, (v, g, a) => { if (G.peindre) v.apply(g, a); });
  const noms = new WeakMap(), prog = new WeakMap();
  garder('shaderSource', (v, g, a) => { noms.set(a[0], (/#define SHADER_NAME (.*)/.exec(a[1])?.[1] ?? '') + (/#define SHADER_TYPE (.*)/.exec(a[1]) ? ' ' + /#define SHADER_TYPE (.*)/.exec(a[1])[1] : '')); v.apply(g, a); });
  garder('attachShader', (v, g, a) => { if (!prog.has(a[0])) prog.set(a[0], noms.get(a[1])); v.apply(g, a); });
  garder('linkProgram', (v, g, a) => { G.I.prog.push(prog.get(a[0]) || '?'); v.apply(g, a); });
  const oct = (x) => (typeof x === 'number' ? x : x?.byteLength ?? 0);
  garder('bufferData', (v, g, a) => { G.I.tamponsN++; G.I.tamponO += oct(a[1]); v.apply(g, a); });
  garder('bufferSubData', (v, g, a) => { G.I.tampon++; G.I.tamponO += a[4] ? a[4] * (a[2].BYTES_PER_ELEMENT ?? 1) : oct(a[2]); v.apply(g, a); });
  for (const n of ['texSubImage2D', 'texImage2D']) garder(n, (v, g, a) => {
    const d = a[a.length - 1], court = a.length < 8, l = court ? d?.width : a[n === 'texImage2D' ? 3 : 4], e = court ? d?.height : a[n === 'texImage2D' ? 4 : 5], cle = `${l}x${e} ${d?.constructor?.name?.replace('HTML', '').replace('Element', '') ?? ''}`;
    G.I.tex[cle] = (G.I.tex[cle] ?? 0) + 1; G.I.texN++; G.I.texO += d?.byteLength ?? (l || 0) * (e || 0) * 4; const t0 = vrai(); v.apply(g, a); G.I.texMs += vrai() - t0;
  });
  garder('texStorage2D', (v, g, a) => { G.I.cree.push(`${a[3]}x${a[4]}`); v.apply(g, a); });
  garder('generateMipmap', (v, g, a) => { G.I.mip++; v.apply(g, a); });
  garder('fillText', (v, g, a) => { G.I.toile++; v.apply(g, a); }, CanvasRenderingContext2D.prototype);
  garder('toDataURL', (v, g, a) => { G.I.url++; return v.apply(g, a); }, HTMLCanvasElement.prototype);
}

/** Une passe : la page neuve, le salon, puis le match entier. Rend une ligne par image. */
async function passe() {
  const ctx = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: Number(O.dpr ?? 3), isMobile: true, hasTouch: true, locale: 'fr-FR' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERREUR', String(e).slice(0, 300)));
  await p.addInitScript(dansLaPage);
  const t0 = Date.now();
  await p.goto(`http://localhost:${O.port ?? 3957}/?banc&equipes&graine=${O.graine ?? 7}&terrain=${O.terrain ?? 'hippodrome'}&qualite=${O.qualite ?? 'tel'}`, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__bolaJeu, null, { timeout: 240000, polling: 100 });
  const charge = (Date.now() - t0) / 1000;
  await p.waitForTimeout(Number(O.attente ?? 7000)); // (le salon : les remplaçants, les portraits)
  const salon = await p.evaluate(() => { const I = window.__acc.I; return { programmes: I.prog.length, textures: I.cree.length, vus: window.__bolaJeu._test.vus.length }; });
  const cdp = await ctx.newCDPSession(p), traces = [];
  // (le temps que le processeur a vraiment passé sur chaque image, pas celui de la montre : la machine fait autre chose en même temps)
  cdp.on('Tracing.dataCollected', ({ value }) => { for (const e of value) if (e.name === 'ThreadControllerImpl::RunTask' || /^(Minor|Major)GC$/.test(e.name) || e.name === 'accoups') traces.push(e); });
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: ['toplevel', 'v8', 'devtools.timeline', 'blink.user_timing'] } });
  await p.evaluate((n) => { const J = window.__bolaJeu, A = window.__acc; if (n != null) J._test.qualite(+n); performance.mark('accoups'); A.marque = A.vrai(); A.tenir(); J.demo(); A.D = []; }, O.niveau ?? null);
  if (O.profil) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start'); await p.evaluate(() => { window.__repere = function __repereAccoups() { const a = window.__acc.vrai(); while (window.__acc.vrai() - a < 8); return a; }; window.__acc.repere = window.__repere(); }); }
  if (O.allocations) { await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); }
  // (par tranches, pour que la commande donne signe de vie ; entre deux images, la page rend la main : ses propres rendus et ses promesses comptent aussi)
  let fini = false;
  while (!fini) {
    fini = await p.evaluate(async (max) => {
      const A = window.__acc, T = window.__bolaJeu._test, C = new MessageChannel(); let suite = null; C.port1.onmessage = () => suite?.();
      const rendreLaMain = () => new Promise((r) => { suite = r; C.port2.postMessage(0); });
      for (let n = 0; n < 1500; n++) {
        const M = T.monde, evts = []; if (!M.__acc) { M.__acc = true; const f = M.ev; if (f) M.ev = function (type, ...a) { (A.E ?? []).push(type); return f.call(this, type, ...a); }; }
        A.E = evts; A.I = A.neuf(); const a = A.vrai(); A.tic(1000 / 60); const b = A.vrai(); await rendreLaMain(); const c = A.vrai(), I = A.I;
        if (I.prog.length) I.prog = T.plateau.renderer.info.programs.slice(-I.prog.length).map((P) => `${P.name || P.type} « ${P.cacheKey.split(',').slice(-1)[0].slice(0, 90)} »`);
        A.D.push({ de: a, ms: b - a, page: c - b, ph: T.etat.ralenti ? 'ralenti' : T.etat.coupe ? 'coupe' : T.etat.phase, t: T.monde.t, evts, ...I });
        if (T.etat.phase === 'fin') A.fin = (A.fin ?? 0) + 1;
        if (A.fin > 240 || A.D.length >= max * 60) return true;
      }
      return false;
    }, S);
  }
  const D = await p.evaluate(() => window.__acc.D), repere = await p.evaluate(() => window.__acc.repere ?? 0);
  let profil = null, allocations = null;
  { const fin = new Promise((r) => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await fin; }
  {
    const m = traces.find((e) => e.name === 'accoups'), dec = m.ts / 1000 - (await p.evaluate(() => window.__acc.marque)), T = traces.filter((e) => e.pid === m.pid && e.tid === m.tid && e.ph === 'X').sort((x, y) => x.ts - y.ts);
    for (const d of D) { d.cpu = 0; d.gc = 0; }
    for (const e of T) { const t = (e.ts + e.dur) / 1000 - dec; let a = 0, b = D.length; while (a < b) { const k = (a + b) >> 1; if (D[k].de <= t) a = k + 1; else b = k; } if (a) { if (e.name === 'accoups') continue; if (/GC$/.test(e.name)) { D[a - 1].gc += (e.tdur ?? e.dur) / 1000; } else D[a - 1].cpu += (e.tdur ?? e.dur) / 1000; } }
  }
  if (O.profil) profil = (await cdp.send('Profiler.stop')).profile;
  if (O.allocations) allocations = (await cdp.send('HeapProfiler.stopSampling')).profile;
  await ctx.close();
  return { D, repere, profil, allocations, charge, salon };
}

const R = []; for (let k = 0; k < PASSES; k++) { const r = await passe(); r.D.pop(); R.push(r); } // (la dernière image porte aussi la fin de la mesure)
await nav.close();
const n = Math.min(...R.map((r) => r.D.length)), A = R[0].D.slice(0, n), tri = (a) => [...a].sort((x, y) => x - y), q = (a, u) => tri(a)[Math.floor(u * (a.length - 1))];
// (l'arrivée dure parfois une image de plus : les passes se calent sur le coup d'envoi)
const envoi = R.map((r) => Math.max(0, r.D.findIndex((d) => d.ph === 'jeu'))), dans = (k, i) => R[k].D[i - envoi[0] + envoi[k]];
if (R.some((_, k) => A.some((d, i) => i >= envoi[0] && dans(k, i) && Math.abs(dans(k, i).t - d.t) > 1e-6))) console.log('(les passes ne racontent pas le même match : les minimums ne valent rien)');
const ms = A.map((_, i) => Math.min(...R.map((_, k) => dans(k, i)?.cpu ?? Infinity))), med = q(ms, 0.5);
const quoi = (d) => [d.prog.length && `programmes liés ${d.prog.length} (${[...new Set(d.prog)].join(', ')})`, d.cree.length && `textures créées ${d.cree.length} (${[...new Set(d.cree)].join(', ')})`, d.tamponsN && `tampons créés ${d.tamponsN}`,
  d.texO > 2e5 && `textures envoyées ${(d.texO / 1048576).toFixed(1)} Mo en ${d.texMs.toFixed(1)} ms (${Object.entries(d.tex).filter(([c]) => { const [l, h] = c.split(' ')[0].split('x'); return l * h > 6e4; }).map(([c, k]) => `${c} ×${k}`).join(', ')})`,
  d.mip && `mipmaps ${d.mip}`, d.toile && `texte peint ${d.toile}`, d.url && 'photo', d.evts.length && `[${[...new Set(d.evts)].join(' ')}]`].filter(Boolean).join(' ; ');
console.log(`${O.terrain ?? 'hippodrome'} : chargé en ${R.map((r) => r.charge.toFixed(1)).join(' et ')} s ; au salon, ${R[0].salon.programmes} programmes, ${R[0].salon.textures} textures`);
console.log(`${n} images, ${A.at(-1).t.toFixed(0)} s de match (${A.at(-1).ph}) ; médiane ${med.toFixed(2)} ms, 95 % sous ${q(ms, 0.95).toFixed(1)}, 99 % sous ${q(ms, 0.99).toFixed(1)}, 99,9 % sous ${q(ms, 0.999).toFixed(1)}, la pire ${Math.max(...ms).toFixed(1)}`);
const som = (f) => A.reduce((s, d) => s + f(d), 0);
console.log(`pendant le match : ${som((d) => d.prog.length)} programmes liés, ${som((d) => d.cree.length)} textures créées, ${som((d) => d.tamponsN)} tampons créés, ${som((d) => d.url)} photos ; par image ${(som((d) => d.texO) / n / 1024).toFixed(0)} ko de textures (${(som((d) => d.texN) / n).toFixed(1)} envois), ${(som((d) => d.tamponO) / n / 1024).toFixed(0)} ko de tampons, ${(som((d) => d.mip) / n).toFixed(2)} mipmaps`);
const envois = {}; for (const d of A) for (const [c, k] of Object.entries(d.tex)) envois[c] = (envois[c] ?? 0) + k;
const poids = (c) => { const [l, h] = c.split(' ')[0].split('x'); return l * h * 4; };
console.log('les plus gros envois de textures : ' + Object.entries(envois).sort((a, b) => poids(b[0]) * b[1] - poids(a[0]) * a[1]).slice(0, 8).map(([c, k]) => `${c} ×${k} (${((poids(c) * k) / n / 1024).toFixed(1)} ko par image)`).join(', '));
const parPhase = {}; A.forEach((d, i) => (parPhase[d.ph] ??= []).push(ms[i])); console.log('par phase : ' + Object.entries(parPhase).map(([p, l]) => `${p} ${l.length} images, médiane ${q(l, 0.5).toFixed(1)}, pire ${Math.max(...l).toFixed(1)}`).join(' ; '));
console.log(`ramasse-miettes : ${som((d) => d.gc).toFixed(0)} ms en tout, dans ${A.filter((d) => d.gc > 0).length} images ; plus de 3 ms : ${A.filter((d) => d.gc > 3).length} images ; la pire ${Math.max(...A.map((d) => d.gc)).toFixed(1)} ms`);
// (ce qui revient à chaque fois : le coût de l'image d'un événement, rapporté à celles qui l'entourent)
const ici = (i) => q(ms.slice(Math.max(0, i - 30), i + 31), 0.5), parEvt = {}; A.forEach((d, i) => { for (const e of new Set(d.evts)) (parEvt[e] ??= []).push(ms[i] / ici(i)); if (i && Math.ceil(d.t) !== Math.ceil(A[i - 1].t)) (parEvt['(une seconde passe)'] ??= []).push(ms[i] / ici(i)); });
console.log('par événement (fois l\'image ordinaire autour) : ' + Object.entries(parEvt).map(([e, l]) => [e, q(l, 0.5), l.length]).filter(([e, f]) => f > 1.25 || e[0] === '(').sort((a, b) => b[1] - a[1]).map(([e, f, k]) => `${e} ×${f.toFixed(1)} (${k})`).join(', '));
const longues = ms.map((v, i) => [v, i]).filter(([v]) => v > SEUIL * med);
console.log(`\n${longues.length} images longues (plus de ${SEUIL} fois la médiane), ${(longues.length / (n / 3600)).toFixed(1)} par minute :`);

// où est passé le temps de chacune
let ouDe = null;
if (O.profil) {
  const P = R[0].profil, par = new Map(P.nodes.map((x) => [x.id, x])), pere = new Map(); for (const x of P.nodes) for (const c of x.children ?? []) pere.set(c, x.id);
  const temps = []; { let t = P.startTime; for (const d of P.timeDeltas) { t += d; temps.push(t); } }
  const i0 = P.samples.findIndex((id) => { for (let x = id; x != null; x = pere.get(x)) if (par.get(x).callFrame.functionName === '__repereAccoups') return true; return false; });
  const decal = temps[i0] - R[0].repere * 1000;
  const nom = (x) => `${x.callFrame.functionName || '(anonyme)'}:${x.callFrame.lineNumber + 1}`, place = (t) => { let a = 0, b = temps.length; while (a < b) { const m = (a + b) >> 1; if (temps[m] < t) a = m + 1; else b = m; } return a; };
  ouDe = (d) => {
    const de = d.de * 1000 + decal, a = de + (d.ms + d.page) * 1000, propre = new Map(), cumul = new Map();
    for (let i = place(de); i < temps.length && temps[i] < a; i++) { const dt = P.timeDeltas[i], id = P.samples[i], f = nom(par.get(id)); propre.set(f, (propre.get(f) ?? 0) + dt); const vus = new Set(); for (let x = id; x != null; x = pere.get(x)) { const m = nom(par.get(x)); if (!vus.has(m) && !/^\((root|program|anon)/.test(m)) { vus.add(m); cumul.set(m, (cumul.get(m) ?? 0) + dt); } } }
    const haut = (M, k) => [...M].sort((x, y) => y[1] - x[1]).slice(0, k).map(([m, v]) => `${m} ${(v / 1000).toFixed(1)}`).join(', ');
    return `propre : ${haut(propre, 6)}\n        cumulé : ${haut(cumul, 16)}`;
  };
}
for (const [v, i] of longues.sort((a, b) => b[0] - a[0]).slice(0, Number(O.lignes ?? 60))) { const d = A[i], o = ouDe?.(d); console.log(`  ${v.toFixed(1).padStart(6)} ms  image ${String(i).padStart(5)}, ${d.t.toFixed(1)} s, ${d.ph}${d.page > d.ms ? ' (entre deux images)' : ''} : ${quoi(d) || '—'}${d.gc > 0.5 ? ` ; ramasse-miettes ${d.gc.toFixed(1)} ms` : ''}${o ? `\n        ${o}` : ''}`); }
if (O.allocations) {
  const F = new Map(); let tout = 0; const lire = (x) => { const s = x.selfSize; if (s) { const c = x.callFrame, k = `${c.functionName || '(anonyme)'}:${c.url.split('/').pop().slice(0, 18)}:${c.lineNumber + 1}`; F.set(k, (F.get(k) ?? 0) + s); tout += s; } for (const c of x.children ?? []) lire(c); }; lire(R[0].allocations.head);
  console.log(`\nallocations : ${(tout / n / 1024).toFixed(1)} ko par image ; par fonction (octets par image) :`);
  for (const [k, s] of [...F].sort((a, b) => b[1] - a[1]).slice(0, 60)) console.log(`  ${(s / n).toFixed(0).padStart(7)}  ${k}`);
}
if (O.json) writeFileSync(O.json, JSON.stringify({ ms, A }));
