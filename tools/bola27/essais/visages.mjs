// Des visages de près (23/12) : des apparences très différentes, avec les expressions du jeu (src/lib/jeu/rendu/visage.js), sur une planche.
// À relancer quand la tête change (tete.bin, personnage-bola.js) ou quand on relit LES REPÈRES de src/lib/jeu/visage-bola.js. Ce qu'on y
// cherche : la bouche s'ouvre sur la ligne des lèvres ; bouche fermée, ni dents ni langue ; œil fermé, pas un jour de blanc ; la barbe et
// les sourcils suivent la peau ; au repos, la tête est exactement celle de l'éditeur « Ton joueur ».
//
//   BOLA27_CHROMIUM=<chromium> node tools/bola27/essais/visages.mjs --sortie=/tmp/visages.jpg                  une douzaine de secondes
//   … --expressions=neutre,cri,sourire,effort,ferme      celles de rendu/visage.js, « neutre » et « ferme » (les yeux clos)
//   … --looks='[{"peau":4,"barbe":"pleine"}]'            d'autres apparences (tete-pate.js, SCHEMA_APPARENCE)
//   … --angle=-22 --recul=1.25                           d'où on regarde (degrés, 0 de face), et à combien (m)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const LOOKS = [
  { peau: 5, cheveux: 'degrade', barbe: 'pleine', forme: 'ovale' }, { peau: 0, cheveux: 'ondule', barbe: 'ombre', forme: 'carre' }, { peau: 1, cheveux: 'chauve', barbe: 'courte', forme: 'rond', lunettes: 'rondes' },
  { peau: 4, cheveux: 'locks', barbe: 'bouc', forme: 'losange', lunettes: 'epaisses' }, { peau: 3, cheveux: 'boucle', barbe: 'courte', forme: 'coeur', bouche: 1, levres: 1, nez: 1, regard: -1 }, { peau: 2, cheveux: 'court', forme: 'long', bouche: -1, levres: -1, regard: 1 },
];
const looks = JSON.parse(arg('looks', JSON.stringify(LOOKS))), expressions = arg('expressions', 'neutre,cri,grandSourire,effort,ferme').split(',');
const sortie = path.resolve(arg('sortie', '/tmp/visages.jpg')), angle = +arg('angle', -22), recul = +arg('recul', 1.25);

// ── la page : un joueur du jeu, en pose de repos, sous la lumière de l'éditeur ──
const PAGE = `
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { creerPersonnage } from './src/lib/jeu/personnage.js';
import { EXPRESSIONS } from './src/lib/jeu/rendu/visage.js';
const COTE = 420, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(COTE, COTE);
r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.setClearColor(0xdfe5ea, 1);
const s = new THREE.Scene(); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.25;
s.add(new THREE.HemisphereLight(0xffffff, 0x8a8078, 1.0));
for (const [c, f, ou] of [[0xfff0e0, 2.5, [-2.4, 3.2, 3.6]], [0xcfdcff, 2.4, [2.6, 2.4, -3.2]]]) { const l = new THREE.DirectionalLight(c, f); l.position.set(...ou); s.add(l); }
const cam = new THREE.PerspectiveCamera(16, 1, 0.05, 50), h = new THREE.Vector3(); let P = null;
window.__joueur = async (apparence) => {
  if (P) { P.racine.removeFromParent(); P.liberer(); }
  P = await creerPersonnage({ modele: 'footballeur', tenue: 'blancs', packs: ['player4'], apparence, nouveau: true, numero: 10 });
  P.actions.repos?.play(); P.mixer.setTime(0); P.majTete(); s.add(P.racine); P.racine.updateMatrixWorld(true);
};
window.__photo = (nom, angle, recul) => {
  const F = P.corps.userData.visage, X = nom === 'neutre' ? [] : nom === 'ferme' ? [0, 0, 0, 0, 0, 1, 0.25] : EXPRESSIONS[nom]; if (!X) throw new Error('pas d\\'expression « ' + nom + ' »');
  F.v.fill(0); F.v.set(X); F.travers[0] = F.travers[1] = X.length ? 0.2 : 0; F.maj();
  h.setFromMatrixPosition(P.os.head.matrixWorld); h.y += 0.065; const a = angle * Math.PI / 180;
  cam.position.set(h.x + recul * Math.sin(a), h.y, h.z + recul * Math.cos(a)); cam.lookAt(h); r.render(s, cam); return r.domElement.toDataURL('image/jpeg', 0.92);
};
window.__planche = async (I, c) => {
  const C = document.createElement('canvas'), x = C.getContext('2d'); C.width = c * (COTE + 4) - 4; C.height = Math.ceil(I.length / c) * (COTE + 4) - 4; x.fillStyle = '#fff'; x.fillRect(0, 0, C.width, C.height);
  for (let i = 0; i < I.length; i++) { const m = new Image(); m.src = I[i]; await m.decode(); x.drawImage(m, (i % c) * (COTE + 4), Math.floor(i / c) * (COTE + 4)); }
  return C.toDataURL('image/jpeg', 0.9);
};
window.__pret = true;`;
const paquet = (await build({ stdin: { contents: PAGE, resolveDir: RACINE, loader: 'js' }, bundle: true, format: 'esm', write: false, logLevel: 'warning' })).outputFiles[0].text;
const serveur = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), type = (t) => ({ 'content-type': t });
  if (u === '/') { r.writeHead(200, type('text/html')); r.end('<!doctype html><link rel="icon" href="data:,"><script type="module" src="/page.js"></script>'); return; }
  if (u === '/page.js') { r.writeHead(200, type('text/javascript')); r.end(paquet); return; }
  const f = path.join(RACINE, 'public', path.normalize(u)); if (!f.startsWith(path.join(RACINE, 'public')) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, type({ '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(f)] ?? 'application/octet-stream')); r.end(fs.readFileSync(f));
});
await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));

const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await nav.newPage(), erreurs = [], images = [];
p.on('pageerror', (e) => erreurs.push(e.message.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) erreurs.push(m.text().slice(0, 300)); });
await p.goto(`http://127.0.0.1:${serveur.address().port}/`); await p.waitForFunction(() => window.__pret, null, { timeout: 60000 });
for (const look of looks) {
  await p.evaluate((a) => window.__joueur(a), look);
  for (const x of expressions) images.push(await p.evaluate(([x, a, d]) => window.__photo(x, a, d), [x, angle, recul]));
}
fs.writeFileSync(sortie, Buffer.from((await p.evaluate(([I, c]) => window.__planche(I, c), [images, expressions.length])).split(',')[1], 'base64'));
await nav.close(); serveur.close();
for (const e of erreurs) console.log('ERREUR', e);
console.log(`${sortie} : ${looks.length} joueurs, ${expressions.join(', ')}`);
process.exit(erreurs.length ? 1 : 0);
