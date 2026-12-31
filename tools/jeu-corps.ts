// Les corps du jeu Bola hors du navigateur, pour les bancs qui les regardent (jeu-banc-corps.ts, jeu-banc-fetes.ts) : le squelette, les clips
// et les passes de la page (match.js poserTout : rendu/enjamber.js, rendu/animateur.js, rendu/corps-a-corps.js), sur la simulation, sans rendu.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as Pak from '../src/lib/jeu/pakcodec.js';
import * as Lib from '../src/lib/jeu/library.js';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Gst from '../src/lib/jeu/sim/gestes.js';
import * as Bcl from '../src/lib/jeu/sim/boucle.js';
import * as Ani from '../src/lib/jeu/rendu/animateur.js';
import * as Eta from '../src/lib/jeu/rendu/etat.js';
import * as Enj from '../src/lib/jeu/rendu/enjamber.js';
import * as Cac from '../src/lib/jeu/rendu/corps-a-corps.js';
import { CORPS } from '../src/lib/jeu/rendu/capsules.js';
import { creerVisage } from '../src/lib/jeu/visage-bola.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { unpak }: Any = Pak, { makeRig, bindClip }: Any = Lib, { porteur }: Any = Gst, { creerBoucle, avancer, balleInterpolee, joueurInterpole, couper }: Any = Bcl;
const { creerAnimateur }: Any = Ani, { etatAnim }: Any = Eta, { creerEnjamber }: Any = Enj, { creerCorpsACorps }: Any = Cac;
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), H = Math.hypot;
Clp.chargerMesures(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/mesures.pak')));
const avert = console.warn; console.warn = (...a: unknown[]) => { if (!String(a[0]).startsWith('THREE.')) avert(...a); };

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
/** Les paquets de clips du match : à attendre avant tout le reste. */
export async function charger() { await MeshoptDecoder.ready; for (const n of CAGE) PAQ[n] = await paquet(n); }
export function creerPerso(gardien = false) {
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

export type Vue = { m: Any; k: number; persos: Any[]; anims: Any[]; etats: Any[] };
/** Ce qui coupe l'image dans la page (match.js) : chacun est posé ailleurs, même à un demi-mètre de là, et s'y tient déjà. */
const COUPES = new Set(['engagement', 'corner', 'touche', 'sortieBut', 'installe']);
/** Les corps gardés d'une scène à l'autre : les construire coûte plus cher que les animer. */
const garde: { champ: Any[]; cage: Any[] } = { champ: [], cage: [] };
/** Joue le monde `m` image par image, les corps des joueurs `qui` ; `voir` après chaque image, `apres` chaque pas de jeu. */
export function filmer(m: Any, secondes: number, qui: number[], voir: (v: Vue) => boolean | void, { entrees = null, apres = null, ips = 60, rang = 0 }: { entrees?: Any; apres?: Any; ips?: number; rang?: number } = {}) { // (ips : images par seconde ; un écran à 120, un ralenti)
  let nC = 0, nG = 0;
  const persos = m.joueurs.map((j: Any) => {
    if (j.absent || !qui.includes(j.i)) return null;
    const T = j.gardien ? garde.cage : garde.champ, n = j.gardien ? nG++ : nC++;
    const P = (T[n] ??= creerPerso(j.gardien)); P.mixer.stopAllAction(); P.corps.userData.visage = creerVisage([0.036, 1.654, 0.089]); return P;
  });
  const anims = persos.map((P: Any, i: number) => P && creerAnimateur(P, { gardien: m.joueurs[i].gardien, rang: rang + i, versMonde3: (q: Any, o: Any) => o.set(q.x, q.y ?? 0, q.z) }));
  const caches: Any[] = m.joueurs.map(() => ({})), etats: Any[] = [], I = m.joueurs.map(() => ({ x: 0, z: 0, cap: 0 })), bI = { x: 0, y: 0, z: 0 }, boucle = creerBoucle(m);
  const enjamber = creerEnjamber(), corpsACorps = creerCorpsACorps(), vusE = persos.map((p: Any) => p && { perso: p }), vusC = persos.map((p: Any, i: number) => p && { perso: p, anim: anims[i] }).filter(Boolean);
  for (let k = 0; k < secondes * ips; k++) {
    let coupe = false;
    avancer(boucle, 1 / ips, entrees, 1, () => { if (m.evts.some((v: Any) => COUPES.has(v.type))) coupe = true; m.evts.length = 0; apres?.(m); });
    if (coupe) couper(boucle);
    const p = porteur(m); balleInterpolee(boucle, bI); enjamber.maj(vusE, m.joueurs);
    for (let i = 0; i < persos.length; i++) {
      const P = persos[i]; if (!P) continue;
      joueurInterpole(boucle, i, I[i]); const saut = k > 0 && (coupe || Math.hypot(I[i].x - P.racine.position.x, I[i].z - P.racine.position.z) > 0.8); // (comme match.js : il s'y tient tout de suite)
      caches[i].saut = saut; P.racine.position.set(I[i].x, 0, I[i].z); P.racine.rotation.y = I[i].cap;
      const e = etatAnim(m, m.joueurs[i], I[i], p, bI, caches[i]), h = P.os.hips.matrixWorld.elements;
      if (e.bouclier) e.bouclier.autre = persos[e.bouclier.i];
      if (e.contreDos) e.contreDos.autre = persos[e.contreDos.i];
      if (e.humeur) e.humeur.autre = e.humeur.i != null ? (persos[e.humeur.i] ?? null) : null;
      if (e.humeur?.cotes) for (let q = 0; q < 2; q++) e.humeur.cotes.qui[q] = persos[e.humeur.cotes.i[q]] ?? null;
      if (e.glisse?.i != null) e.glisse.autre = persos[e.glisse.i] ?? null;
      if (e.prend) for (let q = 0; q < 2; q++) e.prend.qui[q] = persos[e.prend.i[q]] ?? null;
      e.enjambe = enjamber.pour(i, h[12], h[14]);
      anims[i].maj(e, 1 / ips); etats[i] = e; if (saut) { e.saut = false; for (let q = 0; q < 3; q++) anims[i].maj(e, 2 / 15); e.saut = true; }
    }
    corpsACorps.maj(vusC, 1 / ips, null);
    if (voir({ m, k, persos, anims, etats }) === false) return;
  }
}

// ── les corps vus comme des capsules (celles des ombres, rendu/capsules.js), un peu moins épaisses que le maillot ──
export const NOMS = ['tronc', 'épaules', 'tête', 'cuisse', 'cuisse', 'tibia', 'tibia', 'pied', 'pied', 'bras', 'bras', 'avant-bras', 'avant-bras'];
const R0 = CORPS.map((c: Any) => c[2] * 0.92), R1 = CORPS.map((c: Any) => c[3] * 0.92), borne = (x: number) => Math.min(1, Math.max(0, x));
export const segments = (P: Any) => CORPS.map((c: Any) => {
  const a = P.os[c[0]].matrixWorld.elements, b = P.os[c[1]].matrixWorld.elements, k = 1 + c[4];
  return [a[12], a[13], a[14], (b[12] - a[12]) * k, (b[13] - a[13]) * k, (b[14] - a[14]) * k];
});
/** De combien la capsule i du corps A entre dans la capsule j du corps B (mètres ; négatif : elles ne se touchent pas). */
export function entre(A: number[][], i: number, B: number[][], j: number) {
  const p = A[i], q = B[j], rx = p[0] - q[0], ry = p[1] - q[1], rz = p[2] - q[2];
  const a = p[3] * p[3] + p[4] * p[4] + p[5] * p[5], e = q[3] * q[3] + q[4] * q[4] + q[5] * q[5], f = q[3] * rx + q[4] * ry + q[5] * rz, c = p[3] * rx + p[4] * ry + p[5] * rz;
  const b = p[3] * q[3] + p[4] * q[4] + p[5] * q[5], den = a * e - b * b;
  let s = den > 1e-9 ? borne((b * f - c * e) / den) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = borne(-c / a); } else if (t > 1) { t = 1; s = borne((b - c) / a); }
  return R0[i] + (R1[i] - R0[i]) * s + R0[j] + (R1[j] - R0[j]) * t - H(rx + p[3] * s - q[3] * t, ry + p[4] * s - q[4] * t, rz + p[5] * s - q[5] * t);
}
/** Où est un os (repère du jeu). */
export const place = (P: Any, n: string): number[] => { const w = P.os[n].matrixWorld.elements; return [w[12], w[13], w[14]]; };

/**
 * (26/12) De combien chaque articulation est tournée depuis la pose de repos du modèle (les bras en croix), en degrés : la tête sur les épaules,
 * chaque poignet plié, chaque bras vrillé sur lui-même à l'épaule, chaque pied sous son genou ; et de combien un tibia entre dans l'autre, en
 * mètres. À créer une fois, après charger().
 */
export function creerArticulations() {
  const DEG = Math.PI / 180, M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), COTES = ['left', 'right'], P0 = creerPerso(false); P0.racine.updateMatrixWorld(true);
  const tour = (o: Any) => new THREE.Quaternion().setFromRotationMatrix(M.extractRotation(o.matrixWorld)), repos: Record<string, THREE.Quaternion> = {};
  const OS = ['spine2', 'head', ...COTES.flatMap((c) => ['arm', 'forearm', 'hand', 'leg', 'foot'].map((n) => c + n))]; for (const n of OS) repos[n] = tour(P0.os[n]).invert();
  const axe = (a: string, b: string) => { const p = place(P0, a), q = place(P0, b); return new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); };
  const BRAS = COTES.map((c) => axe(`${c}arm`, `${c}forearm`)), AVANT = COTES.map((c) => axe(`${c}forearm`, `${c}hand`));
  const vrille = (r: THREE.Quaternion, a: THREE.Vector3) => { const t = 2 * Math.atan2(r.x * a.x + r.y * a.y + r.z * a.z, r.w); return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / DEG; };
  return (P: Any) => {
    const W: Record<string, THREE.Quaternion> = {}; for (const n of OS) W[n] = tour(P.os[n]).multiply(repos[n]);
    const vu = (a: string, b: string) => W[a].clone().invert().multiply(W[b]), S = segments(P);
    return {
      tete: vrille(vu('spine2', 'head'), Y),
      poignets: COTES.map((c, i) => AVANT[i].clone().applyQuaternion(vu(`${c}forearm`, `${c}hand`)).angleTo(AVANT[i]) / DEG),
      bras: COTES.map((c, i) => { const r = vu('spine2', `${c}arm`); return vrille(new THREE.Quaternion().setFromUnitVectors(BRAS[i], BRAS[i].clone().applyQuaternion(r)).invert().multiply(r), BRAS[i]); }),
      pieds: COTES.map((c) => vrille(vu(`${c}leg`, `${c}foot`), Y)),
      tibias: entre(S, 5, S, 6),
    };
  };
}
