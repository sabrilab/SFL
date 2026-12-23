// (23/12) Après un but : la page entière range bien son habillage. Deux buts de suite, l'un après l'autre, sur l'horloge
// du film (rien n'est dessiné, une vingtaine de secondes) : pendant la fête, le bandeau du buteur ; pendant le ralenti,
// « Ralenti » et plus de bandeau ; au coup d'envoi, plus rien de tout cela sur l'image. Écrit après un vrai défaut : le
// bandeau du premier but et le premier volet avaient la même clé dans la page, React en oubliait un, et la carte du
// buteur restait sur le stick jusqu'à la fin du match.
//
//   BOLA27_PORT=3957 BOLA27_CHROMIUM=<chromium> node tools/bola27/essais/apres-but.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const TIC = 1000 / 60;
const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  let t = 1000, q = [], lie = true;
  const vrai = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (lie ? raf(f) : q.push(f));
  performance.now = () => (lie ? vrai() : t);
  window.__tic = (ms) => { t += ms; const p = q; q = []; for (const f of p) f(t); };
  window.__main = () => { t = vrai(); lie = false; };
});
const p = await ctx.newPage(), erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message.slice(0, 200)));
await p.goto(`http://127.0.0.1:${process.env.BOLA27_PORT ?? 3957}/?banc&graine=7&qualite=leger`, { waitUntil: 'load', timeout: 120000 });
await p.waitForFunction(() => window.__bolaJeu, null, { timeout: 150000, polling: 250 });
await p.evaluate(() => window.__main());
await p.evaluate(() => {
  const T = window.__bolaJeu._test;
  T.geler(true); T.camera(null); T.lancer(7);
  T.banc.ralenti = true; T.banc.auto = false; T.banc.rendu = false;
  T.geler(false);
});

// un pas du film, puis la page se redessine (React passe par un message)
const pas = (n) => p.evaluate(async ({ n, TIC }) => {
  for (let i = 0; i < n; i++) window.__tic(TIC);
  await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  const T = window.__bolaJeu._test, combien = (s) => document.querySelectorAll(s).length;
  return { phase: T.monde.phase, ralenti: T.ralenti?.etat === 'lecture', bandeau: combien('.dif-tiers'), marque: combien('.dif-tag-ralenti'), volet: combien('.dif-volet') };
}, { n, TIC });
const attendre = async (quoi, max) => { let e; for (let k = 0; k < max; k++) { e = await pas(6); if (quoi(e)) return e; } throw new Error(`jamais arrivé : ${quoi}, ${JSON.stringify(e)}`); };

const rates = [];
const verifier = (nom, ok, e) => { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} · ${JSON.stringify(e)}`); if (!ok) rates.push(nom); };
for (const but of [1, 2]) {
  await attendre((e) => e.phase === 'jeu', 200);
  // le ballon file dans la cage des Blancs, le gardien à l'écart, touché en dernier par le joueur 4
  await p.evaluate(() => {
    const M = window.__bolaJeu._test.monde, b = M.balle, g = M.joueurs[5];
    g.p.x = 6; g.p.z = -9; g.v.x = g.v.z = 0;
    b.possesseur = null; b.garde = null; b.recepteur = null; b.dernier = 4; b.dernierT = M.t;
    b.p.x = 0.3; b.p.y = 0.4; b.p.z = -13; b.v.x = 0; b.v.y = 1; b.v.z = -15; b.w.x = b.w.y = b.w.z = 0;
  });
  await attendre((e) => e.phase === 'but', 40);
  verifier(`but ${but}, la fête : le bandeau du buteur est là`, (await pas(60)).bandeau === 1, await pas(1));
  await attendre((e) => e.ralenti, 90);
  let e = await pas(40);
  verifier(`but ${but}, le ralenti : « Ralenti », et plus de bandeau`, e.marque === 1 && e.bandeau === 0, e);
  await attendre((x) => !x.ralenti, 260);
  e = await pas(90);
  verifier(`but ${but}, le jeu reprend : plus rien de la télé sur l'image`, e.marque === 0 && e.bandeau === 0, e);
}
verifier('aucune erreur dans la page', !erreurs.length, erreurs);
await nav.close();
process.exit(rates.length ? 1 : 0);
