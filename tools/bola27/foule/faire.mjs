// La foule du city de Marcq (23/12/2026) : BOLA27_CHROMIUM=<chromium> node tools/bola27/foule/faire.mjs
//   → public/jeu/chars/foule.bin   le corps du spectateur, ses cheveux, ses barbes (sculpter.mjs), sur vingt-deux os
//   → public/jeu/anims/foule.pak   ce qu'il fait (CLIPS), filmé sur le personnage du jeu : ses attentes, ses joies, et les attitudes
//                                  dessinées de rendu/gestuelle.js. Brouillé comme les autres (les mouvements viennent de Mixamo).
// À relancer quand le corps change (joueur.bin, tete.bin, la carrure ou la taille de tête de joueur-sculpte.js) ou quand on touche à CLIPS
// ou à FICHES, PUIS À REGARDER dans un match à Marcq (?terrain=hippodrome) : le 24/12, un ourlet remonté de 4 cm avait ouvert les vestes en
// assiette, et une tête réduite sur son os flottait 15 cm au-dessus du col. Le jeu ne lit que ces deux fichiers (src/lib/jeu/rendu/foule.js) :
// ni corps caché à charger, ni paquet d'animations en plus sur le téléphone.
//
// foule.bin : [u32 taille de l'en-tête][JSON { pièce: { n, t, a: [min xyz], b: [étendue xyz] } }], puis par pièce, chaque bloc calé sur 4
// octets : positions u16×3, normales i8×3, teinte u8×4 (la part de la couleur, /1,6 ; l'ombre), zone u8, os u8×4, poids u8×4, triangles u16×3.
// foule.pak, une fois débrouillé : [u32][JSON { os: [{ nom, pere, t: [xyz], iq: [xyzw], it: [xyz] }], clips: { nom: { n, ips, boucle, haut, de } } }],
// puis des i16 : par image, le bassin (x, y, z au dixième de millimètre) et les rotations locales x, y, z (/32767, w ≥ 0) des vingt-deux os ;
// la colonne, elle, est tournée dans le repère du corps ; un clip « haut » n'a que les treize os du buste.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { pak } from '../../../src/lib/jeu/pakcodec.js';
import { sculpter } from './sculpter.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');

/** Les os gardés : les treize du buste d'abord après le bassin, puis les jambes. Les doigts suivent la main, détendus. */
const OS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'leftshoulder', 'leftarm', 'leftforearm', 'lefthand', 'rightshoulder', 'rightarm', 'rightforearm', 'righthand',
  'leftupleg', 'leftleg', 'leftfoot', 'lefttoebase', 'rightupleg', 'rightleg', 'rightfoot', 'righttoebase'];
/** Ce qu'ils savent faire. base : le clip du dessous, depuis `de` s ; fiche : l'attitude par-dessus, filmée à partir de `lance` s ; haut : le buste seul. */
const CLIPS = {
  attend: { base: 's_attend', ips: 10, boucle: true }, ennui: { base: 's_ennui', ips: 10, boucle: true }, froid: { base: 's_froid', ips: 10, boucle: true }, pose: { base: 's_pose', ips: 10, boucle: true },
  victoire: { base: 'victory', ips: 20 }, poing: { base: 'fist_pump', de: 0.95, duree: 1.55, ips: 20 }, crie: { base: 'cheering', de: 0.9, duree: 1.4, ips: 20 }, // (ces deux-là se lèvent d'un siège : on ne garde que debout)
  croise: { base: 's_attend', fiche: 'croise', haut: true, ips: 10, lance: 2, duree: 8, boucle: true }, hanches: { base: 's_attend', de: 3, fiche: 'souffle', haut: true, ips: 10, lance: 2, duree: 5.77, boucle: true },
  bravo: { base: 's_attend', fiche: 'applaudit', haut: true, ips: 25, lance: 1.29, duree: 1.29, boucle: true }, acclame: { base: 's_attend', fiche: 'acclame', haut: true, ips: 16, duree: 2.8 },
  tete: { base: 's_attend', fiche: 'tete', haut: true, ips: 14, duree: 3 }, ciel: { base: 's_attend', fiche: 'cielRate', haut: true, ips: 14, duree: 2.6 }, proteste: { base: 's_attend', de: 5, fiche: 'proteste', haut: true, ips: 14, duree: 2.4 },
  montre: { base: 's_attend', fiche: 'montre', haut: true, ips: 14, duree: 1.7 }, depit: { base: 's_attend', fiche: 'depit', haut: true, ips: 14, duree: 2.4 }, allez: { base: 's_attend', fiche: 'allez', haut: true, ips: 25, duree: 1.3 },
  parle: { base: 's_attend', de: 7, fiche: 'parle', haut: true, ips: 12, duree: 4.6 },
};

const PAGE = `
import * as THREE from 'three';
import { creerPersonnage } from './src/lib/jeu/personnage.js';
import { creerGestuelle } from './src/lib/jeu/rendu/gestuelle.js';
const DEG = Math.PI / 180, TAU = 2 * Math.PI, NEUTRE = [[0, 14, 4, 22, 8, 0]];
// les attitudes qu'ils sont seuls à avoir (mêmes colonnes que rendu/gestuelle.js)
const FICHES = {
  croise: { // les bras croisés, sur le jeu
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.6, 0, 0, 0, 0, 3, 0]], tete: [[0, 0, 2, 0, 0]], a: [[0, 40, 20, 70, 20, 0], [0.4, 27, 23, 97, 74, 0]], b: [[0, 40, 20, 70, 20, 0], [0.46, 26, 26, 95, 72, 0]],
    mainA: { ou: 'croiseDessus', k: [[0.1, 0], [0.44, 1]] }, mainB: { ou: 'croiseDessous', k: [[0.1, 0], [0.42, 1]] }, doigts: [[0, 0, 0, 0, 0], [0.4, -0.2, 0.3, 0, 0]],
    vie(X, t) { const q = Math.sin(TAU * t / 4), p = Math.sin(TAU * t / 8 + 1); X.tl += 2.2 * p; X.tr += 1.4 * q; X.tt += 0.8 * q; X.hr += 2 * p; },
  },
  proteste: { // quoi, il n'y a rien ? les bras ouverts vers le jeu, deux fois
    tronc: [[0, 0, 0, 0, 0, 5, 0], [0.26, 0, 0, 0, 0, 10, 0], [0.8, 0, 0, 0, 0, 4, 0], [1.05, 0, 0, 0, 0, 9, 0], [2, 0, 0, 0, 0, 3, 0]], tete: [[0, 0, 0, 0, 0], [0.3, 0, -8, 0, 0], [0.8, 0, 0, 0, 0], [1.1, 0, -7, 4, 0], [2, 0, 0, 0, 0]],
    a: [[0, 20, 10, 40, 8, 0], [0.24, 48, 34, 58, -24, 60], [0.55, 52, 28, 50, -26, 70], [0.82, 36, 26, 62, -14, 50], [1.06, 56, 30, 44, -26, 76], [1.5, 50, 26, 52, -24, 70], [2.1, 18, 6, 26, 6, 0]],
    b: [[0, 20, 10, 40, 8, 0], [0.27, 46, 36, 60, -24, 60], [0.57, 50, 29, 52, -26, 70], [0.85, 36, 26, 62, -14, 50], [1.09, 54, 31, 46, -26, 76], [1.5, 48, 26, 54, -24, 70], [2.15, 18, 6, 26, 6, 0]],
    doigts: [[0, 0, 0, 0, 0], [0.2, -0.7, -0.7, 0, 0], [2, 0, 0, 0, 0]],
  },
  parle: { // il raconte l'action au voisin, une main qui accompagne
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.5, 0, 0, 0, 0, 5, -2], [2.4, 0, 0, 0, 0, 3, 2], [4.2, 0, 0, 0, 0, 4, 0]], tete: [[0, 0, 0, 0, 0], [0.8, 0, 4, -4, 0], [1.5, 0, -3, 3, 0], [2.3, 0, 5, 0, 0], [3.1, 0, -2, -3, 0], [4.2, 0, 0, 0, 0]],
    a: [[0, 16, 6, 30, 8, 0], [0.4, 22, 26, 84, -4, 46], [0.8, 26, 34, 66, -16, 60], [1.15, 20, 28, 92, 4, 34], [1.6, 30, 36, 60, -20, 66], [2.05, 22, 26, 88, 0, 40], [2.5, 28, 40, 58, -14, 60], [2.95, 22, 30, 86, 4, 36], [3.5, 26, 32, 70, -10, 56], [4.2, 15, 5, 24, 8, 0]], b: NEUTRE,
    doigts: [[0, 0, 0, 0, 0], [0.4, -0.5, 0.2, 0, 0], [4, 0, 0, 0, 0]],
  },
};
let P = null, G = null; const M = new THREE.Matrix4(), I = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3();
const mat = (k, o) => M.copy(I).multiply(o.matrixWorld).decompose(p, q, e); // (dans le repère du corps)
window.__pretes = async () => {
  P = await creerPersonnage({ modele: 'footballeur', tenue: 'blancs', packs: ['player', 'public', 'celeb'], apparence: { peau: 2, cheveux: 'court' }, nouveau: true, numero: 10 });
  if (!P.corps.userData.visage) throw new Error("ce n'est pas le personnage Bola");
  G = creerGestuelle(P, { fiches: FICHES }); return Object.keys(P.actions);
};
/** Le squelette, debout, les mains détendues : ses os dans l'ordre des pièces, et de quoi passer de la pose de liaison à chacun. */
window.__squelette = (OS) => {
  const debout = P.actions.s_attend; P.mixer.stopAllAction(); debout.reset().play(); debout.time = 2; P.mixer.update(0); P.racine.updateMatrixWorld(true); I.copy(P.racine.matrixWorld).invert(); let B = null; P.corps.traverse((o) => { if (o.isSkinnedMesh && !B) B = o.bindMatrix; });
  const cle = new Map([...P.rig.bones].map(([k, b]) => [b.obj, k])), sk = P.squelette, R = [], taille = (b) => { mat(0, b); return (e.x + e.y + e.z) / 3; }, ech = taille(sk.bones[0]);
  sk.bones.forEach((b, i) => {
    const k = taille(b) / ech; let a = b; while (a && !OS.includes(cle.get(a))) a = a.parent; // (l'os gardé qui le porte)
    const L = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[i], B), l = new THREE.Vector3().setFromMatrixPosition(L).multiplyScalar(ech); // (l'os, rigide et en mètres ; les points, eux, sont agrandis d'autant)
    R.push({ nom: cle.get(b) ?? b.name, ech, k, a: a ? OS.indexOf(cle.get(a)) : 0, W: new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)).toArray(), L: L.setPosition(l).toArray() });
  });
  return R;
};
window.__clip = (C, OS) => {
  const os = OS.map((n) => P.os[n]), act = P.actions[C.base], D = act.getClip().duration, lance = C.lance ?? 0, duree = C.duree ?? D, n = Math.max(2, Math.round(duree * C.ips) + (C.boucle ? 0 : 1)), R = [];
  P.mixer.stopAllAction(); act.reset().play(); G.maj({ humeur: null, vx: 0, vz: 0, phase: 0, saut: false }, 9, { tete: { lacet: 0, tangage: 0 }, libre: 1, pieds: null });
  const poser = (t) => { act.time = (((C.de ?? 0) + t) % D + D) % D; P.mixer.update(0); P.racine.updateMatrixWorld(true); };
  const E = { humeur: null, vx: 0, vz: 0, phase: 0, saut: false }, X = { tete: { lacet: 0, tangage: 0 }, libre: 1, pieds: null }, pas = 1 / 120; let t = 0, pris = 0;
  const lire = () => { I.copy(P.racine.matrixWorld).invert(); R.push(os.flatMap((b, i) => { mat(0, b); return i ? q.toArray() : [...q.toArray(), ...p.toArray()]; })); };
  for (let k = 0; pris < n; k++) {
    t = k * pas; poser(t); if (C.fiche) { E.humeur = { nom: C.fiche, age: t, t0: 1, c: 1, autre: null }; G.maj(E, pas, X); P.racine.updateMatrixWorld(true); }
    if (t + 1e-6 >= lance + pris / C.ips) { lire(); pris++; }
  }
  return R;
};
window.__pret = true;`;
const paquet = (await build({ stdin: { contents: PAGE, resolveDir: RACINE, loader: 'js' }, bundle: true, format: 'esm', write: false, logLevel: 'warning' })).outputFiles[0].text;
const serveur = http.createServer((r, s) => {
  const u = decodeURIComponent(r.url.split('?')[0]);
  if (u === '/' || u === '/page.js') { s.writeHead(200, { 'content-type': u === '/' ? 'text/html' : 'text/javascript' }); s.end(u === '/' ? '<!doctype html><link rel="icon" href="data:,"><script type="module" src="/page.js"></script>' : paquet); return; }
  const f = path.join(RACINE, 'public', path.normalize(u)); if (!f.startsWith(path.join(RACINE, 'public')) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'content-type': f.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); s.end(fs.readFileSync(f));
});
await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await nav.newPage();
page.on('pageerror', (e) => { console.error('ERREUR', e.message); process.exitCode = 1; });
await page.goto(`http://127.0.0.1:${serveur.address().port}/`); await page.waitForFunction(() => window.__pret, null, { timeout: 60000 }); await page.evaluate(() => window.__pretes());
const SQ = await page.evaluate((o) => window.__squelette(o), OS), F = {}; for (const [nom, C] of Object.entries(CLIPS)) F[nom] = await page.evaluate(([c, o]) => window.__clip(c, o), [C, OS]);
await nav.close(); serveur.close();

// ── de quoi calculer, en petit (matrices en colonnes, comme three) ──
const mul = (a, b) => { const r = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k]; return r; };
const inv = (m) => { const r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1]; for (let l = 0; l < 3; l++) r[12 + l] = -(r[l] * m[12] + r[4 + l] * m[13] + r[8 + l] * m[14]); return r; }; // (rigide)
const pt = (m, p) => [0, 1, 2].map((l) => m[l] * p[0] + m[4 + l] * p[1] + m[8 + l] * p[2] + m[12 + l]), dir = (m, p) => [0, 1, 2].map((l) => m[l] * p[0] + m[4 + l] * p[1] + m[8 + l] * p[2]);
const quat = (m) => { const t = m[0] + m[5] + m[10]; let q; if (t > 0) { const s = 2 * Math.sqrt(t + 1); q = [(m[6] - m[9]) / s, (m[8] - m[2]) / s, (m[1] - m[4]) / s, s / 4]; } else { const i = m[0] > m[5] && m[0] > m[10] ? 0 : m[5] > m[10] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, a = (l, c) => m[c * 4 + l], s = 2 * Math.sqrt(1 + a(i, i) - a(j, j) - a(k, k)); q = [0, 0, 0, (a(k, j) - a(j, k)) / s]; q[i] = s / 4; q[j] = (a(j, i) + a(i, j)) / s; q[k] = (a(k, i) + a(i, k)) / s; } const l = Math.hypot(...q); return q.map((v) => v / l); };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const conj = (q) => [-q[0], -q[1], -q[2], q[3]];

// ── les os ──
const PERE = OS.map((n) => ({ hips: -1, spine: 0, spine1: 1, spine2: 2, neck: 3, head: 4, leftshoulder: 3, rightshoulder: 3, leftupleg: 0, rightupleg: 0 })[n] ?? OS.indexOf(n) - 1);
const de = OS.map((n) => SQ.findIndex((b) => b.nom === n)); if (de.includes(-1)) throw new Error('il manque un os : ' + OS[de.indexOf(-1)]);
const squelette = OS.map((nom, i) => { const b = SQ[de[i]], a = i ? SQ[de[PERE[i]]] : null; return { nom, pere: PERE[i], t: a ? pt(mul(inv(a.W), b.W), [0, 0, 0]) : [0, 0, 0], iq: quat(b.L), it: b.L.slice(12, 15) }; });
// (un doigt détendu, collé à sa main : de la pose de liaison à la main, par le doigt. 24/12 : et la tête, que joueur-sculpte.js rapetisse sur
//  son os (TAILLE_TETE) : ses points se resserrent autour de lui, une fois pour toutes ; sans cela, elle flottait 15 cm au-dessus du col)
const echelle = (k) => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
const ECH = SQ[0].ech, colle = SQ.map((b) => { const a = SQ[de[b.a]]; return a === b && Math.abs(b.k - 1) < 1e-4 ? null : mul(inv(a.L), mul(inv(a.W), mul(b.W, mul(echelle(b.k), b.L)))); });

// ── le corps ──
/** Chaque point d'une pièce suit le doigt qui le tient, puis ne dépend plus que de l'os gardé qui le porte. */
const plier = (g) => {
  const P = [], N = [], si = g.si.slice();
  for (let i = 0; i < g.n; i++) {
    const p = g.P.slice(i * 3, i * 3 + 3).map((v) => v * ECH), m = g.N.slice(i * 3, i * 3 + 3), A = [0, 0, 0], B = [0, 0, 0]; let s = 0;
    for (let c = 0; c < 4; c++) { const w = g.sw[i * 4 + c], b = g.si[i * 4 + c]; if (!w) continue; const x = colle[b] ? pt(colle[b], p) : p, y = colle[b] ? dir(colle[b], m) : m; for (let k = 0; k < 3; k++) { A[k] += x[k] * w; B[k] += y[k] * w; } s += w; si[i * 4 + c] = de[SQ[b].a]; }
    const l = Math.hypot(...B) || 1; P.push(...A.map((v) => v / s / ECH)); N.push(...B.map((v) => v / l));
  }
  return { ...g, P, N, si };
};
const PIECES = sculpter(plier), entete = {}, blocs = []; const caler = (L, a) => { const o = Buffer.from(a.buffer, a.byteOffset, a.byteLength); L.push(o, Buffer.alloc((4 - (o.length % 4)) % 4)); }, u8 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
for (const [nom, g] of Object.entries(PIECES)) {
  const P = [], N = [], os = new Uint8Array(g.n * 4), poids = new Uint8Array(g.n * 4);
  for (let i = 0; i < g.n; i++) {
    const p = g.P.slice(i * 3, i * 3 + 3).map((v) => v * ECH), m = g.N.slice(i * 3, i * 3 + 3), A = [0, 0, 0], B = [0, 0, 0], W = new Map();
    for (let c = 0; c < 4; c++) { const w = g.sw[i * 4 + c], b = g.si[i * 4 + c]; if (!w) continue; const x = colle[b] ? pt(colle[b], p) : p, y = colle[b] ? dir(colle[b], m) : m; for (let k = 0; k < 3; k++) { A[k] += x[k] * w; B[k] += y[k] * w; } W.set(SQ[b].a, (W.get(SQ[b].a) ?? 0) + w); }
    const s = [...W.values()].reduce((a, b) => a + b, 0), l = Math.hypot(...B) || 1; P.push(...A.map((v) => v / s)); N.push(...B.map((v) => v / l));
    const L = [...W].sort((a, b) => b[1] - a[1]).slice(0, 4), t = L.reduce((a, b) => a + b[1], 0); let r = 255; L.forEach(([b, w], c) => { os[i * 4 + c] = b; poids[i * 4 + c] = Math.round((w / t) * 255); r -= poids[i * 4 + c]; }); poids[i * 4] += r;
  }
  const a = [0, 1, 2].map((c) => P.reduce((m, v, i) => (i % 3 === c ? Math.min(m, v) : m), Infinity)), b = [0, 1, 2].map((c) => P.reduce((m, v, i) => (i % 3 === c ? Math.max(m, v) : m), -Infinity) - a[c]);
  entete[nom] = { n: g.n, t: g.X.length / 3, a, b };
  caler(blocs, Uint16Array.from(P, (v, i) => Math.round(((v - a[i % 3]) / b[i % 3]) * 65535))); caler(blocs, Int8Array.from(N, (v) => Math.round(v * 127))); caler(blocs, Uint8Array.from(g.T, u8)); caler(blocs, Uint8Array.from(g.Z)); caler(blocs, os); caler(blocs, poids); caler(blocs, Uint16Array.from(g.X));
}
const ecrire = (tete, B) => { let j = Buffer.from(JSON.stringify(tete)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, ' ')]); return Buffer.concat([Buffer.from(Uint32Array.of(j.length).buffer), j, ...B]); };
fs.writeFileSync(path.join(RACINE, 'public/jeu/chars/foule.bin'), ecrire(entete, blocs));

// ── les gestes ──
const HAUT = 13, tetes = {}, data = []; let total = 0; const i16 = (v) => Math.max(-32767, Math.min(32767, Math.round(v)));
for (const [nom, C] of Object.entries(CLIPS)) {
  tetes[nom] = { n: F[nom].length, ips: C.ips, boucle: !!C.boucle, haut: !!C.haut, de: total }; const D = [];
  for (const f of F[nom]) {
    const R = OS.map((_, i) => (i ? f.slice(7 + (i - 1) * 4, 11 + (i - 1) * 4) : f.slice(0, 4))), L = R.map((r, i) => (i < 2 ? r : qmul(conj(R[PERE[i]]), r)));
    if (!C.haut) D.push(...f.slice(4, 7).map((v) => i16(v * 10000)));
    for (let i = C.haut ? 1 : 0; i < (C.haut ? HAUT + 1 : OS.length); i++) { const s = L[i][3] < 0 ? -1 : 1; D.push(...L[i].slice(0, 3).map((v) => i16(v * s * 32767))); }
  }
  data.push(Buffer.from(Int16Array.from(D).buffer)); total += D.length;
}
const arrondi = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(6) : v)));
fs.writeFileSync(path.join(RACINE, 'public/jeu/anims/foule.pak'), pak(ecrire({ os: arrondi(squelette), clips: tetes }, data), 'foule'));
for (const f of ['chars/foule.bin', 'anims/foule.pak']) console.log(f, Math.round(fs.statSync(path.join(RACINE, 'public/jeu', f)).size / 1024), 'ko');
console.log(Object.entries(entete).map(([k, v]) => `${k} ${v.n}/${v.t}`).join(' · ')); console.log(Object.entries(tetes).map(([k, v]) => `${k} ${v.n}`).join(' · '));
