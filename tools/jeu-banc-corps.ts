// Le banc des corps du jeu Bola (23/12/2026, Bola : « une grosse passe globale de naturalité, d'humain, de mocap humain »), sans
// navigateur ni rendu : les corps tels que l'image les montre, squelette, clips et passes de la page (match.js poserTout :
// rendu/enjamber.js, rendu/animateur.js, rendu/corps-a-corps.js), sur la simulation. Il surveille ce que la revue de près du 23/12 a
// corrigé, et que les autres bancs ne voyaient pas : ils mesuraient chaque joueur seul.
//
//   · les os à jour : la pose finie, plus aucune matrice en retard. Les ombres, les marques et le ballon lisent ces matrices ; en
//     retard, l'ombre d'un pied tombait à 13 cm du pied, et le joueur avait l'air de flotter ;
//   · debout, au repos : les deux talons au sol (l'accueil, les arrêts de jeu) ;
//   · les corps qui se touchent, dans des matchs : treize capsules par joueur, combien d'images où l'un entre dans l'autre ;
//   · un joueur couché sur le chemin : celui qui marche en fait le tour, celui qui court passe par-dessus ;
//   · l'accolade du but : les mains du buteur sur le dos du partenaire, pas dans le vide ;
//   · les visages (rendu/visage.js) : ils clignent, leurs yeux sont sur ce qu'ils regardent, rien n'y saute ; le buteur crie, l'autre camp non.
//
//   npx tsx tools/jeu-banc-corps.ts            environ 20 s
//   npx tsx tools/jeu-banc-corps.ts --detail   et les pires cas, un par un
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as Pak from '../src/lib/jeu/pakcodec.js';
import * as Lib from '../src/lib/jeu/library.js';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Gst from '../src/lib/jeu/sim/gestes.js';
import * as Crp from '../src/lib/jeu/sim/corps.js';
import * as Bcl from '../src/lib/jeu/sim/boucle.js';
import * as Ani from '../src/lib/jeu/rendu/animateur.js';
import * as Eta from '../src/lib/jeu/rendu/etat.js';
import * as Enj from '../src/lib/jeu/rendu/enjamber.js';
import * as Cac from '../src/lib/jeu/rendu/corps-a-corps.js';
import { CORPS } from '../src/lib/jeu/rendu/capsules.js';
import { creerVisage } from '../src/lib/jeu/visage-bola.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { unpak }: Any = Pak, { makeRig, bindClip }: Any = Lib, { creerMonde, demarrer, pas }: Any = Mon, { porteur }: Any = Gst;
const { tomber }: Any = Crp, { creerBoucle, avancer, balleInterpolee, joueurInterpole }: Any = Bcl;
const { creerAnimateur }: Any = Ani, { etatAnim }: Any = Eta, { creerEnjamber }: Any = Enj, { creerCorpsACorps }: Any = Cac;
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), detail = process.argv.includes('--detail');
const GRAINES = (process.argv.find((a) => a.startsWith('--graines='))?.slice(10) ?? '1,4,7,10').split(',').map(Number); // (les matchs regardés pour les corps qui se touchent)
Clp.chargerMesures(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/mesures.pak')));
const avert = console.warn; console.warn = (...a: unknown[]) => { if (!String(a[0]).startsWith('THREE.')) avert(...a); };
const DEG = Math.PI / 180, H = Math.hypot, cm = (x: number) => (100 * x).toFixed(1);
let echecs = 0;
function verifier(nom: string, ok: boolean, dit: string) { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${dit}`); if (!ok) echecs++; }

// ── les corps, comme dans la page ──
const CHAMP = ['player', 'player2', 'player3', 'player4', 'player5', 'celeb', 'celeb2'], CAGE = ['keeper', 'keeper2', ...CHAMP], PAQ: Record<string, Any> = {};
async function paquet(nom: string) {
  const glb = unpak(new Uint8Array(fs.readFileSync(path.join(RACINE, `public/jeu/anims/${nom}.pak`))), nom);
  const g: Any = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
  g.scene.updateMatrixWorld(true);
  const index = JSON.parse(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/index.json'), 'utf8'))[nom] ?? {};
  for (const c of g.animations) c.userData = { ...(index[c.name] ?? {}), pack: nom };
  return { scene: g.scene, rig: makeRig(g.scene, false), clips: g.animations };
}
function creerPerso(gardien: boolean) {
  const corps = PAQ.player.scene.clone(true); corps.scale.setScalar(Clp.HANCHE);
  const racine = new THREE.Group(); racine.add(corps); racine.updateMatrixWorld(true);
  const rig = makeRig(corps, false), mixer = new THREE.AnimationMixer(corps), actions: Record<string, Any> = {};
  for (const p of gardien ? CAGE : CHAMP) for (const c of PAQ[p].clips) {
    if (actions[c.name]) continue;
    const b = bindClip(c, PAQ[p].rig, rig), a = mixer.clipAction(b);
    if (!b.userData.loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    actions[c.name] = a;
  }
  const os: Record<string, Any> = {}; for (const [k, b] of rig.bones) os[k] = b.obj;
  return { racine, corps, rig, mixer, actions, os };
}

type Vue = { m: Any; k: number; persos: Any[]; anims: Any[]; etats: Any[] };
/** Les corps gardés d'une scène à l'autre : les construire coûte plus cher que les animer. */
const garde: { champ: Any[]; cage: Any[] } = { champ: [], cage: [] };
/** Joue le monde `m` image par image, les corps des joueurs `qui` ; `voir` après chaque image, `apres` chaque pas de jeu. */
function filmer(m: Any, secondes: number, qui: number[], voir: (v: Vue) => boolean | void, { entrees = null, apres = null }: { entrees?: Any; apres?: Any } = {}) {
  let nC = 0, nG = 0;
  const persos = m.joueurs.map((j: Any) => {
    if (j.absent || !qui.includes(j.i)) return null;
    const T = j.gardien ? garde.cage : garde.champ, n = j.gardien ? nG++ : nC++;
    const P = (T[n] ??= creerPerso(j.gardien)); P.mixer.stopAllAction(); P.corps.userData.visage = creerVisage([0.036, 1.654, 0.089]); return P;
  });
  const anims = persos.map((P: Any, i: number) => P && creerAnimateur(P, { gardien: m.joueurs[i].gardien, versMonde3: (q: Any, o: Any) => o.set(q.x, q.y ?? 0, q.z) }));
  const caches: Any[] = m.joueurs.map(() => ({})), etats: Any[] = [], I = m.joueurs.map(() => ({ x: 0, z: 0, cap: 0 })), bI = { x: 0, y: 0, z: 0 }, boucle = creerBoucle(m);
  const enjamber = creerEnjamber(), corpsACorps = creerCorpsACorps(), vusE = persos.map((p: Any) => p && { perso: p }), vusC = persos.map((p: Any, i: number) => p && { perso: p, anim: anims[i] }).filter(Boolean);
  for (let k = 0; k < secondes * 60; k++) {
    avancer(boucle, 1 / 60, entrees, 1, () => { m.evts.length = 0; apres?.(m); });
    const p = porteur(m); balleInterpolee(boucle, bI); enjamber.maj(vusE, m.joueurs);
    for (let i = 0; i < persos.length; i++) {
      const P = persos[i]; if (!P) continue;
      joueurInterpole(boucle, i, I[i]); P.racine.position.set(I[i].x, 0, I[i].z); P.racine.rotation.y = I[i].cap;
      const e = etatAnim(m, m.joueurs[i], I[i], p, bI, caches[i]), h = P.os.hips.matrixWorld.elements;
      if (e.bouclier) e.bouclier.autre = persos[e.bouclier.i];
      if (e.contreDos) e.contreDos.autre = persos[e.contreDos.i];
      if (e.humeur) e.humeur.autre = e.humeur.i != null ? (persos[e.humeur.i] ?? null) : null;
      if (e.prend) for (let q = 0; q < 2; q++) e.prend.qui[q] = persos[e.prend.i[q]] ?? null;
      e.enjambe = enjamber.pour(i, h[12], h[14]);
      anims[i].maj(e, 1 / 60); etats[i] = e;
    }
    corpsACorps.maj(vusC, 1 / 60, null);
    if (voir({ m, k, persos, anims, etats }) === false) return;
  }
}

// ── les corps vus comme des capsules (celles des ombres, rendu/capsules.js), un peu moins épaisses que le maillot ──
const NOMS = ['tronc', 'épaules', 'tête', 'cuisse', 'cuisse', 'tibia', 'tibia', 'pied', 'pied', 'bras', 'bras', 'avant-bras', 'avant-bras'];
const R0 = CORPS.map((c: Any) => c[2] * 0.92), R1 = CORPS.map((c: Any) => c[3] * 0.92), borne = (x: number) => Math.min(1, Math.max(0, x));
const segments = (P: Any) => CORPS.map((c: Any) => {
  const a = P.os[c[0]].matrixWorld.elements, b = P.os[c[1]].matrixWorld.elements, k = 1 + c[4];
  return [a[12], a[13], a[14], (b[12] - a[12]) * k, (b[13] - a[13]) * k, (b[14] - a[14]) * k];
});
/** De combien la capsule i du corps A entre dans la capsule j du corps B (mètres ; négatif : elles ne se touchent pas). */
function entre(A: number[][], i: number, B: number[][], j: number) {
  const p = A[i], q = B[j], rx = p[0] - q[0], ry = p[1] - q[1], rz = p[2] - q[2];
  const a = p[3] * p[3] + p[4] * p[4] + p[5] * p[5], e = q[3] * q[3] + q[4] * q[4] + q[5] * q[5], f = q[3] * rx + q[4] * ry + q[5] * rz, c = p[3] * rx + p[4] * ry + p[5] * rz;
  const b = p[3] * q[3] + p[4] * q[4] + p[5] * q[5], den = a * e - b * b;
  let s = den > 1e-9 ? borne((b * f - c * e) / den) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = borne(-c / a); } else if (t > 1) { t = 1; s = borne((b - c) / a); }
  return R0[i] + (R1[i] - R0[i]) * s + R0[j] + (R1[j] - R0[j]) * t - H(rx + p[3] * s - q[3] * t, ry + p[4] * s - q[4] * t, rz + p[5] * s - q[5] * t);
}

/** L'angle entre l'axe des yeux d'un joueur et ce qu'il regarde, et entre sa tête et ce point (degrés). */
const qT = new THREE.Quaternion(), vT = new THREE.Vector3(), vO = new THREE.Vector3(), vC = new THREE.Vector3(), mT = new THREE.Matrix4();
function regardDe(P: Any, e: Any) {
  const T = P.rig.bones.get('head'), f = P.corps.userData.visage.v; T.obj.updateWorldMatrix(true, false);
  qT.setFromRotationMatrix(mT.extractRotation(T.obj.matrixWorld)).multiply(T.wq.clone().invert());
  vO.setFromMatrixPosition(T.obj.matrixWorld).add(vT.set(0, 0.106, 0.09).applyQuaternion(qT)); vC.set(e.regard.x, e.regard.y ?? 0, e.regard.z).sub(vO);
  const tete = vT.set(0, 0, 1).applyQuaternion(qT).angleTo(vC) / DEG;
  vT.set(Math.sin(f[7]) * Math.cos(f[8]), Math.sin(f[8]), Math.cos(f[7]) * Math.cos(f[8])).applyQuaternion(qT); return { yeux: vT.angleTo(vC) / DEG, tete };
}

async function principal() {
await MeshoptDecoder.ready;
for (const n of CAGE) PAQ[n] = await paquet(n);

// ── les os à jour, et les corps qui se touchent, dans deux matchs de l'IA ──
const V = { images: 0, clins: 0, ferme: new Map<Any, boolean>(), yeux: [] as number[], tetes: [] as number[], saut: 0, ouSaut: '', bouche: 0, calmes: 0, mal: 0, avant: new Map<Any, number[]>() };
{
  let images = 0, dedans = 0, gros = 0, retard = 0, pireRetard = 0, osVus = 0; const cas: { t: number; n: number; max: number; ou: string }[] = [];
  for (const graine of GRAINES) {
    const m = creerMonde({ graine, humains: [false, false], duree: 180 }), cours: Record<number, Any> = {}; demarrer(m, { intro: false });
    V.avant.clear();
    filmer(m, 22, [1, 2, 3, 4, 6, 7, 8, 9], ({ k, persos, etats }) => {
      if (m.phase !== 'jeu') { V.avant.clear(); return; } // (le visage d'avant un but ne se compare pas à celui du coup d'envoi)
      images++;
      persos.forEach((P: Any, i: number) => {
        if (!P) return; const f: Float32Array = P.corps.userData.visage.v, e = etats[i], ferme = f[5] > 0.8; V.images++;
        if (ferme && !V.ferme.get(P)) V.clins++; V.ferme.set(P, ferme);
        if (![...f].every(Number.isFinite) || f[0] < 0 || f[0] > 0.32 || Math.abs(f[1]) > 1 || f[5] > 1 || Math.abs(f[7]) > 0.5 || Math.abs(f[8]) > 0.4) V.mal++;
        const av = V.avant.get(P); if (av && !e.saut) { const S = [0, 1, 2, 3, 4].map((q) => Math.abs(f[q] - av[q]) / (q ? 1.5 : 0.27)), n = S.indexOf(Math.max(...S)); if (S[n] > V.saut) { V.saut = S[n]; V.ouSaut = `graine ${graine}, ${m.t.toFixed(2)} s, joueur ${i}, trait ${n} : ${av[n].toFixed(2)} → ${f[n].toFixed(2)}${e.geste ? `, geste ${e.geste.type ?? e.geste.nom ?? '?'}` : ''}${e.humeur ? ', humeur' : ''}`; } } V.avant.set(P, [...f]);
        if (e.regard && k % 3 === 0) { const r = regardDe(P, e); if (r.tete < 24) { V.yeux.push(r.yeux); V.tetes.push(r.tete); } }
        if (!e.geste && !e.humeur && H(e.vx, e.vz) < 1.5) { V.calmes++; if (f[0] > 0.05) V.bouche++; }
      });
      if (k % 7 === 0) for (const P of persos) {
        if (!P) continue;
        const avant = Object.values(P.os).map((o: Any) => [o.matrixWorld.elements[12], o.matrixWorld.elements[13], o.matrixWorld.elements[14]]); P.racine.updateMatrixWorld(true);
        Object.values(P.os).forEach((o: Any, n) => { const w = o.matrixWorld.elements, d = H(w[12] - avant[n][0], w[13] - avant[n][1], w[14] - avant[n][2]); osVus++; if (!(d <= 0.001)) { retard++; pireRetard = Math.max(pireRetard, d); } }); // (à l'envers : un os qui n'est pas un nombre compte aussi)
      }
      const S = persos.map((P: Any) => P && segments(P)); let pire = 0;
      for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
        const a = m.joueurs[i], b = m.joueurs[j]; if (!S[i] || !S[j] || H(a.p.x - b.p.x, a.p.z - b.p.z) > 1.7) continue;
        let max = 0, ou = '';
        for (let x = 0; x < CORPS.length; x++) for (let y = 0; y < CORPS.length; y++) { const d = entre(S[i], x, S[j], y); if (d > max) { max = d; ou = `${NOMS[x]} de ${i} dans ${NOMS[y]} de ${j}`; } }
        const q = i * 10 + j;
        if (max > 0.05) { const C = (cours[q] ??= { t: m.t, n: 0, max: 0, ou: '' }); C.n++; if (max > C.max) { C.max = max; C.ou = `graine ${graine} ${ou}`; } } else if (cours[q]) { cas.push(cours[q]); delete cours[q]; }
        pire = Math.max(pire, max);
      }
      if (pire > 0.05) dedans++; if (pire > 0.1) gros++;
    });
    for (const q in cours) cas.push(cours[q]);
  }
  cas.sort((a, b) => b.max - a.max);
  verifier('Les os à jour', retard === 0, `${osVus} os relus après la pose, ${retard} en retard${retard ? `, jusqu'à ${cm(pireRetard)} cm` : ''} (0 voulu ; 23 714 avant, jusqu'à 1,4 m)`);
  verifier('Les corps qui se touchent', dedans / images <= 0.02 && gros / images <= 0.005, `${images} images de match : l'un entre de plus de 5 cm dans l'autre ${((100 * dedans) / images).toFixed(1)} % du temps (2 au plus ; 2,4 avant), de plus de 10 cm ${((100 * gros) / images).toFixed(1)} % (0,5 au plus ; 0,6 avant) ; ${((3600 * cas.length) / images).toFixed(1)} fois par minute (17,7 avant)`);
  if (detail) for (const c of cas.slice(0, 12)) console.log(`       ${c.t.toFixed(2)} s, ${c.n} images, ${cm(c.max)} cm : ${c.ou}`);
}
{
  const med = (L: number[], q = 0.5) => [...L].sort((a, b) => a - b)[Math.floor(q * (L.length - 1))] ?? 99, clins = (3600 * V.clins) / V.images;
  verifier('Les visages', V.mal === 0 && clins >= 8 && clins <= 30 && med(V.yeux) < 2.5 && med(V.yeux, 0.9) < 6 && V.saut < 0.3 && V.bouche / V.calmes < 0.12,
    `${clins.toFixed(0)} clignements par minute (8 à 30) ; les yeux à ${med(V.yeux).toFixed(1)}° de ce qu'ils regardent, 9 fois sur 10 à moins de ${med(V.yeux, 0.9).toFixed(1)}° (2,5 et 6 au plus ; la tête, elle, à ${med(V.tetes).toFixed(0)}°) ; d'une image à l'autre, un trait bouge au plus de ${(100 * V.saut).toFixed(0)} % de sa course (30) ; au calme, la bouche ouverte ${((100 * V.bouche) / V.calmes).toFixed(0)} % du temps (12 au plus) ; ${V.mal} hors bornes (0)`);
  if (detail) console.log(`       le trait qui bouge le plus : ${V.ouSaut}`);
}

// ── debout, au repos : les talons au sol ──
{
  const m = creerMonde({ graine: 5, humains: [true, false], presents: [0, 4, 5, 6] }); m.controleFixe = [4, null]; demarrer(m, { intro: false }); m.phase = 'jeu';
  const j = m.joueurs[4]; j.p.x = 6; j.p.z = 4; j.v.x = j.v.z = 0; const leves: number[] = [];
  filmer(m, 4, [4], ({ k, anims }) => { if (k >= 90) leves.push(...anims[4].jambes.pieds.map((P: Any) => P.alpha / DEG)); }, { entrees: () => [{ dx: 0, dz: 0, allure: 0, sprint: 0 }, null], apres: () => { const b = m.balle; b.p.x = -7; b.p.z = -10; b.v.x = b.v.y = b.v.z = 0; b.possesseur = b.garde = null; } });
  const pire = Math.max(...leves.map(Math.abs));
  verifier('Debout au repos', pire < 3, `les talons d'un joueur qui ne bouge pas : levés de ${pire.toFixed(1)}° au plus en 2,5 s (3° au plus ; 17° avant)`);
}

// ── un joueur couché sur le chemin ──
{
  const bilan: string[] = []; let ok = true;
  for (const [nom, allure, sprint, plafond] of [['marche', 0.2, 0, 2], ['course', 0.75, 0, 5]] as [string, number, number, number][]) {
    let passages = 0, touches = 0, pire = 0, images = 0;
    for (const angle of [90, 50, 0]) for (const ou of [-0.35, 0.5]) {
      const m = creerMonde({ graine: 5, humains: [true, false], presents: [0, 4, 5, 6] }); m.controleFixe = [4, null]; demarrer(m, { intro: false }); m.phase = 'jeu';
      const couche = m.joueurs[6], o = m.joueurs[4], dx = Math.sin(angle * DEG), dz = Math.cos(angle * DEG), loin = nom === 'marche' ? 2.6 : 5.5;
      couche.p.x = couche.p.z = 0; couche.v.x = couche.v.z = 0; couche.cap = 0; tomber(couche, 'arriere');
      o.p.x = -dx * loin; o.p.z = ou - dz * loin; o.cap = angle * DEG; o.v.x = o.v.z = 0;
      let max = 0;
      filmer(m, 5, [4, 6], ({ persos }) => {
        const le = o.p.x * dx + (o.p.z - ou) * dz; if (le > 2.2) return false; if (le < -1.6) return;
        const A = segments(persos[4]), B = segments(persos[6]); let d = 0;
        for (const x of [3, 4, 5, 6, 7, 8]) for (let y = 0; y < CORPS.length; y++) d = Math.max(d, entre(A, x, B, y));
        if (d > 0.03) images++; max = Math.max(max, d);
      }, {
        entrees: () => [{ dx, dz, allure, sprint }, null],
        // (il reste couché, et le ballon loin de là)
        apres: () => { couche.solT = 0; if (couche.mode === 'sol') { couche.p.x = couche.p.z = 0; couche.v.x = couche.v.z = 0; } const b = m.balle; b.p.x = 7; b.p.z = -10; b.v.x = b.v.y = b.v.z = 0; b.possesseur = b.garde = null; },
      });
      passages++; if (max > 0.055) touches++; pire = Math.max(pire, max); if (detail) console.log(`       ${nom}, ${angle}°, à ${ou} m : ${cm(max)} cm`);
    }
    if (touches > plafond || images / passages > 6) ok = false;
    bilan.push(`${nom} : ${touches}/${passages} passages touchent la jambe de plus de 5,5 cm (${plafond} au plus), ${(images / passages).toFixed(1)} images chacun (6 au plus), pire ${cm(pire)} cm`);
  }
  verifier('Un joueur couché', ok, `${bilan.join(' ; ')} (avant : 53 images à la marche, 15 à la course)`);
}

// ── l'accolade du but : les poignets du buteur chez le partenaire (sa gauche, devant, haut, du milieu de ses épaules) ──
{
  const place = (P: Any, n: string) => { const w = P.os[n].matrixWorld.elements; return [w[12], w[13], w[14]]; }; const mains: { la: number; av: number; ht: number; dit: string }[] = [], axes: number[] = [];
  const dansLeVide = (q: { av: number; ht: number }) => q.av > 0.02 || q.av < -0.24 || q.ht < -0.12 || q.ht > 0.24; // (ni sur leur dos, ni sur leur nuque)
  const fete = { cris: [] as number[], sourire: 1, battu: -1, vus: 0 }; // le cri de chaque buteur, leur sourire le plus faible une fois partis, le visage le moins triste des battus
  // (24/12 : deux buts par geste ; sur un seul, tout tenait à qui venait l'entourer ; 25/12 : les deux premières graines, à partir de 41, où l'on marque)
  for (const nom of ['poing', 'bras']) for (let graine = 41, vus = 0; vus < 2 && graine < 50; graine++) {
    const m = creerMonde({ graine, humains: [false, false], duree: 180 }); m.feteVoulue = nom; demarrer(m, { intro: false });
    for (let i = 0; i < 60000 && !(m.phase === 'but' && m.fete); i++) { pas(m); m.evts.length = 0; }
    if (!m.fete) continue;
    vus++;
    const b = m.fete.j, eux = m.joueurs.filter((j: Any) => j.e === m.joueurs[b].e && !j.gardien && !j.absent).map((j: Any) => j.i), battu = m.joueurs.find((j: Any) => j.e !== m.joueurs[b].e && !j.gardien && !j.absent).i;
    let cri = 0; fete.vus++;
    filmer(m, 9, [...eux, battu], ({ k, persos, anims }) => {
      if (!m.fete) return false;
      const f = persos[b].corps.userData.visage.v, t = m.fete.t; if (t < 2.5) cri = Math.max(cri, f[0]); if (t > 0.9 && t < 4) { fete.sourire = Math.min(fete.sourire, f[1]); fete.battu = Math.max(fete.battu, persos[battu].corps.userData.visage.v[1]); }
      if (k % 6 || m.fete.t < 2.8) return;
      const pres: { la: number; av: number; ht: number; dit: string }[][] = [[], []];
      for (const C of m.fete.copains ?? []) {
        if (!C.la) continue;
        const Q = persos[C.i], G = place(Q, 'leftarm'), D = place(Q, 'rightarm'), l = [G[0] - D[0], G[2] - D[2]], n = H(l[0], l[1]); l[0] /= n; l[1] /= n;
        axes.push(H(m.joueurs[C.i].p.x - m.joueurs[b].p.x, m.joueurs[C.i].p.z - m.joueurs[b].p.z));
        ['left', 'right'].forEach((c, i) => {
          if (anims[b].tient(i) < 0.95) return;
          const w = place(persos[b], `${c}hand`), x = w[0] - (G[0] + D[0]) / 2, z = w[2] - (G[2] + D[2]) / 2, la = x * l[0] + z * l[1], av = -x * l[1] + z * l[0];
          // (la main tenue est celle du côté de ce partenaire)
          if (H(la, av) < 0.45) pres[i].push({ la, av, ht: w[1] - (G[1] + D[1]) / 2, dit: `${nom}, graine ${graine}, ${m.fete.t.toFixed(2)} s, partenaire ${C.i}` });
        });
      }
      // (24/12 : à trois autour de lui, sa main est à moins de 45 cm de deux d'entre eux, dans le dos d'un seul : c'est celui-là qu'elle tient)
      for (const P of pres) if (P.length) mains.push(P.find((q) => !dansLeVide(q)) ?? P.reduce((p, q) => (H(q.la, q.av) < H(p.la, p.av) ? q : p)));
    });
    fete.cris.push(cri);
  }
  const vide = mains.filter(dansLeVide), axe = axes.sort((a, b) => a - b)[axes.length >> 1];
  verifier("L'accolade du but", mains.length >= 10 && vide.length / mains.length <= 0.1 && axe < 0.58, `${mains.length} poignets du buteur relevés sur ses partenaires, ${vide.length} hors de leur dos ou de leur nuque (un sur dix au plus) ; les corps à ${cm(axe)} cm d'axe en axe (58 au plus ; avant, 22 poignets sur 35 dans le vide, à 66 cm)`);
  // (24/12 : ses cris sont tirés au sort, rendu/visage.js, joie ; un sur quatre peut être coupé court, aucun ne garde la bouche fermée)
  fete.cris.sort((a, b) => a - b);
  verifier('Le visage du but', fete.vus === 4 && fete.cris[1] > 0.2 && fete.cris[0] > 0.1 && fete.sourire > 0.25 && fete.battu < 0.1, `${fete.vus} buteurs : la mâchoire ouverte de ${fete.cris.map((c) => (c / DEG).toFixed(0)).join(', ')}° quand ils crient (11° au moins, sauf un), jamais sans sourire (${fete.sourire.toFixed(2)}, 0,25 au moins) ; celui qui l'encaisse ne sourit pas (${fete.battu.toFixed(2)}, 0,10 au plus)`);
  if (detail) for (const q of vide.slice(0, 8)) console.log(`       ${q.dit} : à sa gauche ${cm(q.la)}, devant ${cm(q.av)}, haut ${cm(q.ht)}`);
}

console.log(echecs ? `${echecs} échec(s)` : 'tout est bon');
process.exit(echecs ? 1 : 0);
}
void principal();
