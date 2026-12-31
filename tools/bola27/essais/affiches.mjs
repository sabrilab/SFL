// Les affiches des maps (29/12) : l'image plein écran du choix de la map, du chargement et de l'accueil (public/jeu/menu/<map>.webp en largeur,
// <map>-p.webp tenu droit). Prises dans le jeu : on laisse jouer l'IA sans dessiner, on s'arrête quand le porteur court vers la caméra, le beau
// côté du lieu dans son dos, et on photographie.
//   node essais/affiches.mjs --t=plage --port=3957 [--vue=640x360] [--dpr=1] [--n=8] [--graine=7] [--pas=812,1440] [--recul=5] [--haut=1.2] [--cote=0] --out=/tmp/plage
// Les quatre en place (31/12, sim/ de 4c152eec, joueurs de 6559cc58), --graine=11 --qualite=ultra --png, en largeur --vue=1600x900, tenu droit --vue=900x1600,
// la vignette --vue=960x720 (à part : le ballon y finit au-dessus du nom écrit en bas, et un téléphone tenu droit n'en montre que la moitié du milieu) :
//   salle 11117       en largeur --recul=5.1 --haut=0.7 --vise=-0.95,1.36 --cote=-0.4 ; tenu droit --recul=5.4 --haut=0.9 --vise=-0.55,0.04 --cote=-0.8
//                     vignette --recul=5.4 --haut=0.75 --vise=-0.48,1.12 --cote=-0.9
//   hippodrome 13390  en largeur --recul=4.5 --haut=0.95 --vise=-0.8,1.2 --cote=0.7 ; tenu droit --recul=4.8 --haut=0.95 --vise=-0.1,0.07 --cote=0.75
//                     vignette --recul=5.0 --haut=0.95 --vise=-0.05,0.82 --cote=0.7
//   futsal 21609      en largeur --recul=4.6 --haut=0.95 --vise=-0.8,1.15 --cote=0 ; tenu droit --recul=5.0 --haut=0.95 --vise=-0.55,0.04 --cote=0
//                     vignette --recul=4.9 --haut=0.95 --vise=-0.32,0.86 --cote=0
//   plage 1398        en largeur --recul=4.8 --haut=1.42 --vise=-0.36,1.2 --cote=0.5 ; tenu droit --recul=5.3 --haut=1.42 --vise=-0.55,0.03 --cote=1.1
//                     vignette --recul=5.0 --haut=1.42 --vise=-0.2,0.85 --cote=0.8
// (Futsal 17444, essayé et rejeté : le porteur longe la rambarde, la caméra recule derrière, et la rambarde effacée trace une ligne en travers des maillots.)
// (Marcq : au-delà de --cote=0.9, la caméra passe la barrière. --vise : plus petit, le second nombre remonte les joueurs dans l'image.)
// Ce que le menu fait de l'image (menu.tsx, `Affiche`) : en largeur object-position 50% 72% puis un zoom lent jusqu'à 1,07 ; sur un téléphone couché les
// 13 % du haut sortent donc de l'écran. Un repère haut (l'enseigne BOLA) doit commencer sous 18 % de la hauteur : baisser la caméra (--haut) le fait
// descendre derrière le joueur sans que lui bouge ; --cote glisse le fond par rapport au porteur (une enseigne coupée par le bord revient dans le cadre).
// L'affiche de la map choisie est aussi le fond de l'accueil, sans titre pour cacher le coin gauche : rien de coupé par le bord (un joueur à terre y
// traînait), porteur vers 62 à 68 % de la largeur.
// Tenu droit, un téléphone rogne 9 % de chaque côté (390×844 dans du 900×1600) : joueurs et enseigne entre 10 et 90 % de la largeur, rien en haut à gauche (le bouton retour).
// Tenu droit, le grand titre commence à 55 % de la hauteur : le ballon finit au-dessus (jamais derrière un titre). Regarder aussi qu'aucun joueur ne soit caché
// derrière un autre (dix pas de simulation avant ou après suffisent souvent). Un porteur différent par map autant que possible (la console donne `j`).
// Sans --pas : n moments trouvés, leur pas de simulation écrit dans la console. Avec : ces moments-là, en grand.
// Des PNG aux fichiers (Pillow, RGB, method=6) : <map>.webp qualité 80 ; <map>-p.webp 78 ; la vignette <map>-v.webp : 960×720 réduite à
// 720×540 en LANCZOS, qualité 76. Les instants sont ceux
// d'un match rejoué : si sim/ change, en chercher d'autres (sans --pas, --n=36 couvre le match ; au-delà du pas 26000 le match est fini).
// deux.webp (la tuile « À deux ») ne vient pas d'ici : page ?terrain=salle&banc&equipes&qualite=plein en 1800×620, Math.random semé à 11 comme ci-dessous,
// window.__bolaJeu.vitrine({ equipe: 0, pote: true }), 2,5 s, interface cachée, capture ; puis recadrage (128, 78, 968, 600), 640×398, qualité 78 (le pied sur le ballon : le ballon à droite du titre de la tuile, jamais derrière).
// À refaire toutes les treize quand les corps, la tête, les maillots ou un décor changent (29/12 : tête à 0,84 ; 30/12 : têtes plus étroites, puis plus courtes).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const O = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.length ? v.join('=') : true]; }));
// ce qu'on veut derrière lui (une direction, repère du plateau : x, z)
const FOND = { salle: [-1, 0.25], hippodrome: [-1, 0.45], futsal: [-0.35, 1], plage: [-1, 0.3] };
(async () => {
  const [L, H] = (O.vue || '640x360').split('x').map(Number), t = O.t || 'salle';
  const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: Number(O.dpr || 1), locale: 'fr-FR' })).newPage();
  p.on('pageerror', (e) => console.log('ERREUR', String(e).slice(0, 400)));
  // (les équipes sont tirées au sort : le même tirage à chaque fois, sinon un pas noté ne redonne pas la même image)
  await p.addInitScript((g) => { let s = g; Math.random = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }; }, Number(O.graine || 7));
  await p.goto(`http://127.0.0.1:${O.port || 3957}/?terrain=${t}&banc&equipes${O.qualite ? `&qualite=${O.qualite}` : ''}`, { waitUntil: 'load' });
  await p.waitForFunction(() => !!window.__bolaJeu, null, { timeout: 150000, polling: 200 });
  await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas){visibility:hidden!important} canvas{visibility:visible!important}' });
  const fond = (O.fond ? O.fond.split(',').map(Number) : FOND[t]);
  await p.evaluate((g) => { const T = window.__bolaJeu._test; T.banc.auto = true; T.lancer(g); T.geler(true); T.banc.rendu = false; }, Number(O.graine || 7));
  const voulus = O.pas ? O.pas.split(',').map(Number) : null, n = voulus ? voulus.length : Number(O.n || 8);
  for (let k = 0; k < n; k++) {
    const r = await p.evaluate(({ fond, voulu, recul, haut, cote, vise }) => {
      const T = window.__bolaJeu._test, l = Math.hypot(...fond), D = { x: -fond[1] / l, z: fond[0] / l };
      T.camera(null); T.banc.rendu = false;
      let s = 0, j = null, pas = T.monde.pas;
      for (let i = 0; i < 6000; i++) {
        pas = T.avancer(voulu ? Math.min(6, Math.max(1, voulu - 1 - T.monde.pas)) : 6);
        const M = T.monde, q = M.balle.possesseur; j = q != null ? M.joueurs[q] : null;
        if (voulu) { if (pas >= voulu - 1) break; continue; }
        if (!j || M.phase !== 'jeu' || (window.__dernier && pas - window.__dernier < 150)) continue;
        const v = Math.hypot(j.v.x, j.v.z), face = -(Math.sin(j.cap) * D.x + Math.cos(j.cap) * D.z);
        // un adversaire à moins de trois mètres : un duel, pas un footing
        const duel = M.joueurs.some((o) => o.e !== j.e && Math.hypot(o.p.x - j.p.x, o.p.z - j.p.z) < 2.8);
        s = face; if (v > 3 && face > 0.55 && face < 0.97 && duel && Math.abs(j.p.x) < 11) break;
      }
      window.__dernier = pas;
      if (!j) j = T.monde.joueurs.reduce((a, b) => (Math.hypot(b.p.x - T.b.p.x, b.p.z - T.b.p.z) < Math.hypot(a.p.x - T.b.p.x, a.p.z - T.b.p.z) ? b : a));
      const P = { x: -D.z, z: D.x }, x = j.p.x, z = j.p.z;
      T.camera([x - D.x * recul + P.x * cote, haut, z - D.z * recul + P.z * cote], [x + P.x * vise[0], vise[1], z + P.z * vise[0]], recul + 2.5);
      T.banc.rendu = true; pas = T.avancer(1);
      return { pas, s: +s.toFixed(2), j: j.i };
    }, { fond, voulu: voulus?.[k] ?? null, recul: Number(O.recul || 5), haut: Number(O.haut || 1.15), cote: Number(O.cote || 0), vise: (O.vise || '0,1.15').split(',').map(Number) });
    await p.waitForTimeout(150);
    console.log(k, JSON.stringify(r));
    await p.screenshot(O.png ? { path: `${O.out}-${k}.png` } : { path: `${O.out}-${k}.jpg`, type: 'jpeg', quality: 90 });
  }
  await nav.close();
})();
