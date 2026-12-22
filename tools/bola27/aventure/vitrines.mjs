// Les vitrines vues de loin (22/12/2026) : l'intérieur de chaque boutique, photographié depuis le trottoir d'en face, à
// travers sa baie. devantures.js colle cette image derrière la vitre tant que la vraie pièce n'est pas montée (au-delà de 55 m).
// L'image garde la lumière telle qu'elle est (rien n'est développé) : le jeu lui applique l'exposition de la rue.
//
//   node tools/bola27/construire.mjs --sans-inter && node tools/bola27/servir.mjs --port 3957 &
//   node tools/bola27/aventure/vitrines.mjs [http://localhost:3957]      → public/jeu/aventure/vitrine-<plan>.webp
//   (CHROME=<chemin> si le navigateur de Playwright n'est pas installé)
//
// À refaire quand une boutique change (pieces/magasins.js, boutique.js).
import { chromium } from 'playwright';
import sharp from 'sharp';

const URL = process.argv[2] ?? 'http://localhost:3957', L = 320, H = 224, FOIS = 3; // (320 × 224 : la baie fait 4 × 2,8 m)
const nav = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await nav.newPage({ viewport: { width: 400, height: 240 } }); await page.goto(`${URL}/?histoire=boutique-bola&banc&temps=jour`); await page.waitForFunction('window.__bolaMonde && window.__bolaMonde._test.ville', null, { timeout: 90000 });
  for (const plan of ['boutique', 'crampons']) {
    const pixels = await page.evaluate(async ({ plan, l, h }) => {
      const t = window.__bolaMonde._test, M = t.vueM, q = M.lieux.find((k) => k.genre === 'boutique' && k.plan === plan), o = t.ville.o, repos = () => new Promise((f) => setTimeout(f, 60)); t.geler(true); t.poserLa(o.x + q.x + q.nx * 8, o.z + q.z + q.nz * 8, 0);
      for (let k = 0; k < 900 && !(q.rayons?.produits.length >= 6); k++) { t.pas(1 / 30); await repos(); }
      const Cam = t.cam.constructor, cam = new Cam((2 * Math.atan(1.4 / 14) * 180) / Math.PI, 4 / 2.8, 0.1, 60), D = 14; cam.position.set(o.x + q.x + q.nx * D, 1.4, o.z + q.z + q.nz * D); cam.lookAt(o.x + q.x, 1.4, o.z + q.z); cam.updateMatrixWorld();
      const u = q.vue.U; u.uJour.value.set(0.6, 0.6, 0.62); u.uCiel.value.set(0.4, 0.4, 0.42); u.uSol.value.set(0.15, 0.15, 0.15); u.uCRayon.value.set(0, 0, 0); u.uForceL.value = 1; u.uOeil.value.set(0, 1.4, D); q.rayons.eclairer(cam);
      let Cible = null; t.scene.traverse((k) => { Cible ??= k.shadow?.map?.constructor ?? null; }); const cible = new Cible(l, h, { type: 1015 }), r = t.renderer, avant = r.shadowMap.autoUpdate, caches = M.piece.children.filter((k) => k.visible && k !== q.vue.groupe && k.isMesh); for (const k of caches) k.visible = false;
      q.vue.groupe.visible = true; r.shadowMap.autoUpdate = false; r.setRenderTarget(cible); r.clear(); r.render(M.piece, cam); const p = new Float32Array(l * h * 4); r.readRenderTargetPixels(cible, 0, 0, l, h, p); r.setRenderTarget(null); r.shadowMap.autoUpdate = avant; q.vue.groupe.visible = false; for (const k of caches) k.visible = true; cible.dispose();
      const s = []; for (let y = h - 1; y >= 0; y--) for (let x = 0; x < l; x++) for (let c = 0; c < 3; c++) s.push(Math.round(Math.min(64, p[(y * l + x) * 4 + c]) * 1000)); return s;
    }, { plan, l: L * FOIS, h: H * FOIS });
    const img = Buffer.alloc(L * H * 3), srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); let clair = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) for (let c = 0; c < 3; c++) { let v = 0; for (let j = 0; j < FOIS; j++) for (let i = 0; i < FOIS; i++) v += Math.min(1.6, pixels[((y * FOIS + j) * L * FOIS + x * FOIS + i) * 3 + c] / 1000); v /= FOIS * FOIS; clair += v; img[(y * L + x) * 3 + c] = Math.round(255 * srgb(Math.min(1, v))); }
    const f = new globalThis.URL(`../../../public/jeu/aventure/vitrine-${plan}.webp`, import.meta.url).pathname, r = await sharp(img, { raw: { width: L, height: H, channels: 3 } }).webp({ quality: 84 }).toFile(f); console.log(`vitrine-${plan}.webp : ${L} × ${H}, ${Math.round(r.size / 1024)} ko, clarté moyenne ${(clair / (L * H * 3)).toFixed(2)}`);
  }
} finally { await nav.close(); }
