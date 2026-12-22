// Le banc des corps au un contre un (22/12/2026) : node tools/bola27/aventure/banc-corps.mjs [--url http://127.0.0.1:3957]
// Les trois un contre un du mode histoire, joués par un pouce écrit d'avance dans un vrai navigateur, le jeu arrêté entre deux
// pas : à chaque pas, sauf au sol ou en sautant par-dessus un tacle, le joueur garde un pied près du sol. Les nombres du moteur ne suffisent pas à le dire :
// tout le 22/12, la règle était juste et les jambes, elles, partaient à l'horizontale à chaque dribble et à chaque frappe (la cage
// est à deux kilomètres de l'origine, voir duel-vue.js). Les os sont donc lus sur le corps tel qu'il est dessiné, pieds posés.
//   Il faut le jeu construit et servi (construire.mjs, puis servir.mjs), ou en ligne. Une minute, les trois à la fois.
//   BOLA27_CHROMIUM : le navigateur, si celui de Playwright n'est pas là (dans le cloud : /opt/pw-browsers/chromium).
import { chromium } from 'playwright';

const k = process.argv.indexOf('--url'), URL_JEU = (k > 0 ? process.argv[k + 1] : 'http://127.0.0.1:3957').replace(/\/$/, '');
const DUELS = ['barbieux', 'rio-duel', 'tokyo-duel'], SECONDES = 20, HAUT = 0.45, PART = 0.01; // (m : le pied le plus bas ; une frappe bien suivie monte à 0,4, un dribble parfois à peine plus ; le 22/12, un pas sur six)
const navigateur = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function jouer(id) {
  const page = await (await navigateur.newContext({ viewport: { width: 200, height: 112 }, isMobile: true, hasTouch: true })).newPage(), erreurs = []; page.setDefaultTimeout(90000); page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto(`${URL_JEU}/?histoire=${id}&banc&temps=jour`); await page.waitForFunction(() => window.__bolaMonde?._test?.ville?.nom);
  await page.evaluate((id) => { const W = window.__bolaMonde._test; W.geler(true); W.avancer(6, 1 / 30); W.pres(id, 0); W.avancer(4, 1 / 30); window.__bolaMonde.agir(); }, id);
  await page.getByText('Le défier', { exact: true }).evaluate((e) => e.click()); await page.waitForFunction(() => window.__bolaMonde._test.jeu?.regle?.M);
  const r = await page.evaluate(([secondes, haut]) => {
    const W = window.__bolaMonde._test, D = W.jeu.regle, M = D.M, T = W.jeu.manette.tactile, moi = M.joueurs[4], lui = M.joueurs[9], corps = W.moi.racine, pieds = []; corps.traverse((o) => { if (/(Left|Right)Foot$/i.test(o.name)) pieds.push(o); });
    let t = 0, tir = 0, dribble = 0, n = 0, pire = 0, quand = ''; const mal = {}, gestes = new Set(), tenir = (k, v) => { T.tenus[k] = v ? 1 : 0; };
    while (!D.fini && t < secondes) {
      // le pouce : il va à la balle, puis vers le but en évitant l'autre ; un dribble devant lui, la frappe de près
      t += 1 / 60; const b = M.balle.p, attaque = D.phase === 'attaque', dx = lui.p.x - moi.p.x, dz = lui.p.z - moi.p.z, d = Math.hypot(dx, dz); let x = b.x - moi.p.x, z = b.z - moi.p.z; if (attaque) { x = -moi.p.x * 0.3 + (d < 3 && dz < 0 ? (dx > 0 ? -1.4 : 1.4) : 0); z = -1; }
      const l = Math.hypot(x, z) || 1; T.stick.x = x / l; T.stick.y = z / l; T.utilise = true; T.vu = performance.now(); if (attaque && d < 2.4 && dz < 0 && t > dribble) { T.dribble.n++; dribble = t + 1.6; }
      if (attaque && !tir && (moi.p.z < -3.5 || (moi.p.z < 0 && (dz > 0 || Math.abs(dx) > 1.3)))) { tenir(1, true); tir = t + 0.14; } if (tir && t > tir) { tenir(1, false); if (t > tir + 0.6) tir = 0; } tenir(7, !attaque || d > 3); tenir(0, !attaque);
      W.pas(1 / 60); if (moi.g) gestes.add(moi.g.nom); if (moi.mode === 'sol' || moi.mode === 'releve' || moi.g?.nom === 'saut') continue;
      corps.updateMatrixWorld(true); const bas = Math.min(...pieds.map((o) => o.matrixWorld.elements[13])); n++; if (bas > haut) { const g = moi.g?.nom ?? moi.mode; mal[g] = (mal[g] ?? 0) + 1; } if (bas > pire) { pire = bas; quand = `${moi.g?.nom ?? moi.mode}, à ${t.toFixed(1)} s`; }
    }
    return { n, pire, quand, mal, pieds: pieds.length, gestes: gestes.size };
  }, [SECONDES, HAUT]);
  await page.close(); return { id, ...r, erreurs };
}

let rates = 0;
for (const r of await Promise.all(DUELS.map(jouer))) {
  const trop = Object.values(r.mal).reduce((a, b) => a + b, 0), bon = r.pieds === 2 && r.n > 300 && r.gestes > 1 && !r.erreurs.length && trop <= r.n * PART; if (!bon) rates++;
  console.log(bon ? 'bon ' : 'RATÉ', `${r.id} : ${r.n} pas, ${r.gestes} gestes ; le pied le plus bas monte à ${r.pire.toFixed(2)} m (${r.quand})${trop ? ` ; ${trop} pas au-dessus de ${HAUT} m ${JSON.stringify(r.mal)}` : ''}`, r.erreurs.join(' ; '));
}
await navigateur.close(); process.exit(rates ? 1 : 0);
