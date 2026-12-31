// Le banc des contacts du jeu Bola (21/12, Sabri : « une grosse compréhension du ballon, et de l'impact que chaque pied a
// sur le ballon », « pas de bug de physique bizarre »), sans navigateur : des matchs IA contre IA, image par image, avec le
// vrai animateur de la page sur le squelette des paquets. Il mesure ce que l'œil voit :
//
//   · le pied à la balle : à chaque fois que la balle au sol change de vitesse près d'un joueur de champ (touche, contrôle,
//     passe, frappe), l'espace entre la chaussure et la peau du ballon, à l'image la plus proche ;
//   · la balle qui bouge toute seule : la somme de ses changements de vitesse quand aucun pied n'est à moins de 10 cm d'elle ;
//   · le pied dans la balle : les images où une chaussure (la vraie, rendu/pied.js) ou un tibia y entre de plus de 3 cm, la balle telle
//     qu'elle est affichée (rendu/ballon-choc.js), et pas pendant qu'elle s'écrase dessus ;
//   · le pied qui glisse : la distance parcourue par la semelle pendant qu'elle est au sol, par mètre couru ;
//   · les poses qui sautent : un os qui tourne de plus de 40° en une image.
//
//   npx tsx tools/jeu-banc-contacts.ts                 4 matchs de 60 s (environ 1 min) ; (22/12 : 2 avant, d'un match à l'autre le
//                                                      pied dans la balle va de 0,3 à 2,6 %, deux ne suffisaient pas à le juger)
//   npx tsx tools/jeu-banc-contacts.ts --graines=31    un seul
//   npx tsx tools/jeu-banc-contacts.ts --ballon=1.38   le ballon affiché plus gros (téléphone) ; 1.2 par défaut
//   npx tsx tools/jeu-banc-contacts.ts --mesurer       sans critère (pour comparer une ancienne version)
//   npx tsx tools/jeu-banc-contacts.ts --vives         les passes du tac au tac d'un humain (talon, extérieur, intérieur), que les
//                                                      matchs de l'IA ne montrent pas : à l'arrêt et en course, tout autour (4 s)
//   npx tsx tools/jeu-banc-contacts.ts --pouce --graines=1,2,3,4,5,6    (31/12) le joueur tenu, lui seul, au pouce simulé (tools/jeu-pouce.ts),
//                                                      sur les quatre terrains : combien de fois un de ses os saute (environ 2 min) ;
//                                                      et les coups secs : le pied en l'air qui change de vitesse comme aucun vrai pied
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
import * as Ani from '../src/lib/jeu/rendu/animateur.js';
import * as Eta from '../src/lib/jeu/rendu/etat.js';
import * as Bcl from '../src/lib/jeu/sim/boucle.js';
import * as Cst0 from '../src/lib/jeu/sim/constantes.js';
import { creerChoc } from '../src/lib/jeu/rendu/ballon-choc.js';
import { peauPres } from '../src/lib/jeu/rendu/pied.js';
import { creerPouce } from './jeu-pouce';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { unpak }: Any = Pak;
const { makeRig, bindClip }: Any = Lib;
const { creerMonde, demarrer }: Any = Mon;
const { porteur }: Any = Gst;
const { creerAnimateur }: Any = Ani;
const { etatAnim }: Any = Eta;
const { creerBoucle, avancerPas, joueurInterpole, balleInterpolee }: Any = Bcl;
const Cst: Any = Cst0;
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const graines = (arg('graines') ?? '31,32,33,34').split(',').map(Number);
const kB = Number(arg('ballon') ?? 1.2), trace = arg('trace')?.split(':'), mesurer = process.argv.includes('--mesurer'), detail = process.argv.includes('--detail');
const duree = Number(arg('duree') ?? 60), pouce = process.argv.includes('--pouce'), TERRAINS = ['salle', 'hippodrome', 'futsal', 'plage'];
Clp.chargerMesures(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/mesures.pak')));
const avert = console.warn; console.warn = (...a: unknown[]) => { if (!String(a[0]).startsWith('THREE.')) avert(...a); };
const quantile = (t: number[], q: number) => { const s = [...t].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };

/** Les scènes de --vives : l'allure (m/s), l'angle de la cible (degrés, + à sa gauche), où en est la foulée. */
const SCENES_V = { vitesses: [0, 1.5, 3, 4.5], angles: [180, 150, -150, 120, -120, 90, -90, 70, -70], phases: [0.1, 0.35, 0.6, 0.85] };
const SAUTE = (45 * Math.PI) / 180; // (--pouce : ce que l'œil prend pour un saut)
// (31/12, comparé à de vraies captures) un coup sec : ce qu'un pied en l'air, vu de sa hanche, change de vitesse d'une image à l'autre (m/s²). Dans les
// captures de vrais joueurs qui marchent, trottent, tournent, partent, s'arrêtent, sprintent, une image sur cent dépasse 100 à 230 ; plus, il faut une frappe
const SEC = 230;
let echecs = 0;
function verifier(nom: string, ok: boolean, dit: string) { console.log(`${mesurer ? '     ' : ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${dit}`); if (!ok && !mesurer) echecs++; }

async function principal() {
  await MeshoptDecoder.ready;
  const PAQ: Record<string, Any> = {};
  for (const nom of ['player', 'player2', 'player3', 'player4', 'player5', 'keeper', 'keeper2', 'celeb', 'celeb2']) {
    const f = path.join(RACINE, `public/jeu/anims/${nom}.pak`);
    if (!fs.existsSync(f)) continue; // (une ancienne version n'a pas player4)
    const glb = unpak(new Uint8Array(fs.readFileSync(f)), nom);
    const g: Any = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
    g.scene.updateMatrixWorld(true);
    const index = JSON.parse(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/index.json'), 'utf8'))[nom] ?? {};
    for (const c of g.animations) c.userData = { ...(index[c.name] ?? {}), pack: nom };
    PAQ[nom] = { scene: g.scene, rig: makeRig(g.scene, false), clips: g.animations };
  }
  function creerPerso(gardien: boolean) {
    const corps = PAQ.player.scene.clone(true); corps.scale.setScalar(Clp.HANCHE);
    const racine = new THREE.Group(); racine.add(corps); racine.updateMatrixWorld(true);
    const rig = makeRig(corps, false), mixer = new THREE.AnimationMixer(corps), actions: Record<string, Any> = {};
    for (const p of gardien ? ['keeper', 'keeper2', 'player', 'celeb', 'celeb2'] : ['player', 'player2', 'player3', 'player4', 'player5', 'celeb', 'celeb2']) {
      for (const c of PAQ[p]?.clips ?? []) {
        if (actions[c.name]) continue;
        const b = bindClip(c, PAQ[p].rig, rig), a = mixer.clipAction(b);
        if (!b.userData.loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
        actions[c.name] = a;
      }
    }
    const os: Record<string, Any> = {}; for (const [k, b] of rig.bones) os[k] = b.obj;
    // la semelle de chaque pied, dans le repère du pied au repos : le talon et l'avant, comme rendu/jambes.js
    const S = corps.scale.x, sol0 = (rig.ground ?? 0) * S;
    const pieds = ['left', 'right'].map((c) => {
      const P = rig.bones.get(`${c}foot`), T = rig.bones.get(`${c}toebase`), dx = (T.wp.x - P.wp.x) * S, dz = (T.wp.z - P.wp.z) * S, long = Math.hypot(dx, dz);
      return { os: os[`${c}foot`], genou: os[`${c}leg`], cuisse: os[`${c}upleg`], C: new THREE.Vector3(), inv: P.wq.clone().invert(), f: new THREE.Vector3(dx / long, 0, dz / long), h: Math.max(0.05, P.wp.y * S - sol0), talon: -0.48 * long, avant: 1.03 * long,
        A: new THREE.Vector3(), G: new THREE.Vector3(), q: new THREE.Quaternion(), pts: [new THREE.Vector3(), new THREE.Vector3()], prec: [new THREE.Vector3(0, 9, 0), new THREE.Vector3(0, 9, 0)], sg: c === 'left' ? 1 : -1 };
    });
    return { racine, corps, rig, os, actions, mixer, pieds };
  }
  const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion();
  /** Les pieds d'un joueur tels qu'ils sont affichés : la cheville, le genou, la semelle. */
  const lirePieds = (P: Any) => {
    for (const F of P.pieds) {
      F.os.getWorldPosition(F.A); F.genou.getWorldPosition(F.G); F.os.getWorldQuaternion(F.q).multiply(F.inv);
      for (const [n, s] of [[0, F.talon], [1, F.avant]] as Array<[number, number]>) F.pts[n].copy(F.f).multiplyScalar(s).setY(-F.h).applyQuaternion(F.q).add(F.A);
    }
  };
  const distSeg = (p: Any, a: THREE.Vector3, b: THREE.Vector3) => { v.copy(b).sub(a); const l = v.lengthSq() || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * v.x + (p.y - a.y) * v.y + (p.z - a.z) * v.z) / l)); w.copy(a).addScaledVector(v, t); return Math.hypot(p.x - w.x, p.y - w.y, p.z - w.z); };
  const R = Cst.BALLON.R, RA = R * kB, dy = R * (kB - 1), qi = new THREE.Quaternion(), peau = { x: 0, y: 0, z: 0 };
  /** De la peau d'un ballon (centre c) à la chaussure affichée (m ; négatif : elle est dedans). */
  const soulier = (c: Any, F: Any) => { v.set(c.x, c.y, c.z).sub(F.A).applyQuaternion(qi.copy(F.q).conjugate()); return peauPres(v.x * F.f.x + v.z * F.f.z, v.y, (v.x * F.f.z - v.z * F.f.x) * F.sg, peau) - RA; };
  if (process.argv.includes('--vives')) {
    // ── les passes du tac au tac (sim/gestes.js, passeVive) : un humain, un partenaire à neuf mètres, tout autour ──
    const V = SCENES_V, touche: Record<string, number[]> = {}, dans: Record<string, number[]> = {}; let lancees = 0, scenes = 0, saute = 0, pireSaut = 0;
    for (const vit of V.vitesses) for (const ang of V.angles) for (const phase of V.phases) {
      const M: Any = creerMonde({ graine: 130, presents: [3, 4], humains: [true, false], aides: [1, 0], duree: 60 }); demarrer(M, { intro: false }); scenes++;
      M.controleFixe = [4, null];
      const poser = (j: Any, x: number, z: number, cap: number, vz = 0) => { j.p.x = x; j.p.z = z; j.cap = cap; j.v.x = 0; j.v.z = vz; };
      const j = M.joueurs[4], o = M.joueurs[3], b = M.balle, a = Math.PI + (ang * Math.PI) / 180;
      poser(j, 0, 4, Math.PI, -vit); j.phase = phase; poser(o, Math.sin(a) * 9, 4 + Math.cos(a) * 9 - vit * 0.4, a + Math.PI);
      b.p.x = 0; b.p.y = R; b.p.z = 4 - 0.45; b.v.x = 0; b.v.z = -vit; b.w.x = -vit / R; b.possesseur = 4; b.dernier = 4; b.dernierT = M.t;
      const P = creerPerso(false), A = creerAnimateur(P, { gardien: false, versMonde3: (x: Any, r: Any) => r.set(x.x, x.y ?? 0, x.z) }), cache: Any = {}, I: Any = { x: 0, z: 0, cap: 0 }, bI = { x: 0, y: 0, z: 0 }, bA = { x: 0, y: 0, z: 0 }, bc = creerBoucle(M), qP = new Map<string, THREE.Quaternion>();
      let n = 0, c: Any = null, depuis = 0, sorte = '', e0 = 0, e1 = 9, p0 = 0, ou = '';
      for (let k = 0; k < 75 && depuis < 30; k++) {
        for (let s = 0; s < 2; s++) {
          const x = b.p.x, y = b.p.y, z = b.p.z; n++;
          avancerPas(bc, 1, () => { const q1: Any = { dx: 0, dz: vit > 0 ? -1 : 0, allure: vit > 0 ? Math.min(1, vit / 5.5) : 0, sprint: 0, stickHumain: 1, action: null }; if (n === 24) q1.action = { type: 'passe', commande: 'passe', p: null, humain: true }; return [q1, null]; });
          for (const ev of M.evts) if (ev.type === 'elan' && String(ev.nom).startsWith('vive_')) sorte = ev.nom.slice(5); else if (ev.type === 'passe' && ev.vive) c = { x, y: y + dy, z, pied: j.ct.pied };
          M.evts.length = 0;
        }
        joueurInterpole(bc, 4, I); balleInterpolee(bc, bI); bA.x = bI.x; bA.y = bI.y + dy; bA.z = bI.z;
        P.racine.position.set(I.x, 0, I.z); P.racine.rotation.y = I.cap;
        A.maj(etatAnim(M, j, I, porteur(M), bA, cache, RA, dy), 1 / 60); P.racine.updateMatrixWorld(true); lirePieds(P);
        for (const [kb, bo] of P.rig.bones as Map<string, Any>) { if (kb === 'root' || kb === 'hips') continue; const qp = qP.get(kb); if (qp) { const t = 2 * Math.acos(Math.min(1, Math.abs(qp.dot(bo.obj.quaternion)))); if (sorte && t > pireSaut) pireSaut = t; if (sorte && t > (40 * Math.PI) / 180) saute++; qp.copy(bo.obj.quaternion); } else qP.set(kb, bo.obj.quaternion.clone()); }
        if (!sorte) continue;
        P.pieds.forEach((F: Any, i: number) => { const f = -soulier(bA, F), t = RA + 0.05 - distSeg(bA, F.G, F.A), e = Math.max(f, t); if (e > p0) { p0 = e; ou = `${i === j.ct.pied ? 'pied qui joue' : 'appui'}, ${f > t ? 'chaussure' : 'tibia'}, ${((M.t - j.ct.t) * 1000).toFixed(0)} ms`; } });
        // (l'image du contact, ou celle d'avant : la plus près ; après, le pied traverse l'endroit que la balle vient de quitter)
        const F = P.pieds[j.ct.pied], d = soulier(c ?? { x: j.ct.x, y: j.ct.y + dy, z: j.ct.z }, F);
        if (c && depuis++ === 0) e0 = Math.abs(d) < Math.abs(e1) ? d : e1;
        if (!c) e1 = d;
      }
      if (!sorte || !c) continue;
      lancees++; (touche[sorte] ??= []).push(Math.abs(e0)); (dans[sorte] ??= []).push(p0);
      if (detail) console.log(`  ${sorte.padEnd(9)} ${vit} m/s ${String(ang).padStart(4)}° phase ${phase} : au contact ${(e0 * 100).toFixed(1)} cm, dans la balle ${(p0 * 100).toFixed(1)} cm (${ou})`);
    }
    const cm = (x: number) => (x * 100).toFixed(1).replace('.', ',') + ' cm';
    console.log(`      ${lancees} passes du tac au tac sur ${scenes} scènes : ${Object.entries(touche).map(([n, t]) => `${n} ${t.length}`).join(', ')}`);
    const T = Object.values(touche).flat(), D = Object.values(dans).flat();
    verifier('Le pied à la balle', quantile(T, 0.9) < 0.04, `médiane ${cm(quantile(T, 0.5))}, 90 % sous ${cm(quantile(T, 0.9))}, au pire ${cm(Math.max(...T))}`);
    verifier('Aucun pied dans la balle', quantile(D, 0.9) < 0.05, `au pire de chaque passe : médiane ${cm(quantile(D, 0.5))}, 90 % sous ${cm(quantile(D, 0.9))}, au pire ${cm(Math.max(...D))} (${Object.entries(dans).map(([n, t]) => `${n} ${cm(quantile(t, 0.9))}`).join(', ')})`);
    verifier('Aucune pose ne saute', saute <= lancees * 0.15, `${saute} os à plus de 40° en une image sur ${lancees} passes, au pire ${((pireSaut * 180) / Math.PI).toFixed(0)}°`);
    return;
  }
  const ecarts: Record<string, number[]> = {}, seuls: Any[] = [];
  let vSeul = 0, vTotal = 0, dedans = 0, dedansMax = 0, traverse = 0, images = 0, secondes = 0, glisse = 0, couru = 0, sousSol = 0, sauts = 0, sautMax = 0, sautOu = '';
  const secs = [0, 0], vols = [0, 0]; // (--pouce, les coups secs : le joueur tenu, les autres)
  let sienne = 0, siens = 0, arrets = 0; const siensOu: string[] = []; // (--pouce : les images du joueur tenu, celles où un os saute)
  const dedansEtat: Record<string, number> = {}, glisseEtat: Record<string, number> = {}, sautsOs: Record<string, number> = {};
  for (const graine of graines) {
    const vol: Any = {};
    const M: Any = creerMonde(pouce ? { graine, duree, humains: [true, false], aides: [1, 0], terrain: TERRAINS[graine % 4] } : { graine, duree, humains: [false, false], aides: [0, 0] }), doigt = pouce ? creerPouce(M, graine) : null;
    demarrer(M, { intro: false });
    const persos = M.joueurs.map((j: Any) => creerPerso(j.gardien));
    const terrain = new THREE.Group(); for (const p of persos) terrain.add(p.racine);
    const anims = persos.map((p: Any, i: number) => creerAnimateur(p, { gardien: M.joueurs[i].gardien, rang: i, versMonde3: (a: Any, o: Any) => o.set(a.x, a.y ?? 0, a.z) }));
    const caches: Any[] = M.joueurs.map(() => ({})), interp: Any[] = M.joueurs.map(() => ({ x: 0, z: 0, cap: 0 })), prec: Any[] = M.joueurs.map((j: Any) => ({ x: j.p.x, z: j.p.z }));
    const qPrec: Array<Map<string, THREE.Quaternion>> = M.joueurs.map(() => new Map());
    const bc = creerBoucle(M), bI = { x: 0, y: 0, z: 0 }, bA = { x: 0, y: 0, z: 0 }, choc: Any = creerChoc(), sauts0: boolean[] = [], pas0: number[] = [];
    // les impulsions en attente de leur image suivante : { x, y, z (la balle au contact), dv, type, n, ecart }
    let attente: Any[] = [];
    const dansT: Record<string, number> = {}; // (la dernière image où ce pied-là était à plus de 6 cm dans la balle)
    let evt = '';
    for (let k = 0; k < (duree + 12) * 60 && M.phase !== 'fin'; k++) {
      const nouvelles: Any[] = []; doigt?.image(); if (M.arret) arrets = M.t;
      for (let s = 0; s < 2; s++) {
        const b = M.balle, vx = b.v.x, vy = b.v.y, vz = b.v.z, x = b.p.x, y = b.p.y, z = b.p.z, ph = M.phase, gar = b.garde;
        avancerPas(bc, 1, doigt?.entrees ?? null);
        const evs = detail ? M.evts.map((ev: Any) => ev.type).join('+') : '';
        for (const ev of M.evts) if (ev.type === 'controle' || ev.type === 'passe' || ev.type === 'frappe' || ev.type === 'centre' || ev.type === 'profondeur') evt = ev.type;
        if (ph !== 'jeu' || M.phase !== 'jeu' || gar != null || b.garde != null || y > 0.5) { M.evts.length = 0; evt = ''; continue; }
        if (Math.hypot(b.p.x - x, b.p.z - z) > 0.6) { M.evts.length = 0; evt = ''; continue; } // (replacée)
        if (!evt && vy < -0.4 && b.v.y > vy + 0.4 && y < R + 0.06) { M.evts.length = 0; continue; } // (elle rebondit sur l'herbe : ce n'est pas un pied)
        const dv = Math.hypot(b.v.x - vx, b.v.z - vz) - 0.09;
        const pres = M.joueurs.filter((j: Any) => !j.absent && Math.hypot(j.p.x - x, j.p.z - z) < 1.7);
        const bord = Math.abs(x) > Cst.BX - 0.45 || Math.abs(z) > Cst.LB - 0.45;
        if (dv > 0.03 && !bord && pres.length && !pres.some((j: Any) => j.gardien)) nouvelles.push({ x, y, z, dv, pres: pres.map((j: Any) => j.i), type: evt || (dv > 0.5 ? 'touche' : 'suite'), t: M.t, ecart: Infinity, n: 0, evs });
        M.evts.length = 0; evt = '';
      }
      const p = porteur(M);
      balleInterpolee(bc, bI); bA.x = bI.x; bA.y = bI.y + dy; bA.z = bI.z; choc.retenir(M.balle.ecrase, M.t, RA, bA); bA.y = Math.max(RA, bA.y);
      if (M.phase === 'jeu') { images++; secondes += 1 / 60; }
      for (let i = 0; i < M.joueurs.length; i++) {
        const j = M.joueurs[i]; if (j.absent) continue;
        const I = interp[i], P = persos[i]; joueurInterpole(bc, i, I);
        const pas = Math.hypot(I.x - prec[i].x, I.z - prec[i].z), saut = pas > 0.8; prec[i].x = I.x; prec[i].z = I.z;
        P.racine.position.set(I.x, 0, I.z); P.racine.rotation.y = I.cap; caches[i].saut = saut;
        anims[i].maj(etatAnim(M, j, I, p, bA, caches[i], RA, dy), 1 / 60);
        P.racine.updateMatrixWorld(true);
        lirePieds(P); sauts0[i] = saut; pas0[i] = pas;
      }
      choc.caler(M.balle.ecrase, M.t, RA, bA, persos[M.balle.ecrase?.j ?? -1]); bA.y = Math.max(RA, bA.y);
      const ecrase = choc.forme.plat && choc.forme.k > 0;
      for (let i = 0; i < M.joueurs.length; i++) {
        const j = M.joueurs[i]; if (j.absent) continue;
        const I = interp[i], P = persos[i], saut = sauts0[i], pas = pas0[i];
        if (j.gardien || M.phase !== 'jeu') { qPrec[i].clear(); for (const F of P.pieds) for (let n = 0; n < 2; n++) F.prec[n].copy(F.pts[n]); continue; }
        // le pied qui glisse : le point le plus bas de la semelle, au sol deux images de suite
        const debout = !['tacle', 'chute', 'releve', 'fete'].includes(anims[i].diag.etat);
        if (!saut && debout) {
          couru += pas;
          for (const F of P.pieds) {
            const n = F.pts[0].y < F.pts[1].y ? 0 : 1, y = F.pts[n].y;
            if (y < -0.03) sousSol++;
            if (y < 0.015 && F.prec[n].y < 0.015) { const d = Math.hypot(F.pts[n].x - F.prec[n].x, F.pts[n].z - F.prec[n].z); glisse += d; const J = anims[i].jambes?.pieds?.[P.pieds.indexOf(F)], e = anims[i].diag.etat + (J ? (J.sol ? (J.tourne > 0 ? ' posé tourne' : J.alpha > 0.14 ? ' posé talon levé' : J.alpha < -0.05 ? ' posé talon' : ' posé plat') : J.u < 0.2 ? ' part' : J.u > 0.75 ? ' arrive' : ' en l\'air') : ''); glisseEtat[e] = (glisseEtat[e] ?? 0) + d; }
          }
        }
        // le pied et le tibia dans la balle
        if (!ecrase && Math.hypot(I.x - bA.x, I.z - bA.z) < 1.6 && M.balle.garde == null) for (const F of P.pieds) {
          const e = Math.max(-soulier(bA, F), RA + 0.05 - distSeg(bA, F.G, F.A));
          if (e > 0.06) { const c = i + '/' + P.pieds.indexOf(F); if (!(M.t - (dansT[c] ?? -9) < 0.06)) traverse++; dansT[c] = M.t; }
          if (e > 0.03) { dedans++; dedansMax = Math.max(dedansMax, e); const n = anims[i].diag.etat + ':' + (anims[i].geste ?? ''); dedansEtat[n] = (dedansEtat[n] ?? 0) + 1; if (detail && e > 0.06) console.log(`  dedans ${(e * 100).toFixed(0)}cm ${P.pieds.indexOf(F) ? 'd' : 'g'} ${-soulier(bA, F) > RA + 0.05 - distSeg(bA, F.G, F.A) ? 'pied' : 'tibia'} g${graine} j${i} ${n}${j.g?.donnees?.nom ? `${j.g.donnees.type ?? ''} ${j.g.donnees.nom} à ${j.g.t.toFixed(2)}` : ''} ${M.t.toFixed(2)} y=${bA.y.toFixed(2)} v=${Math.hypot(M.balle.v.x, M.balle.v.z).toFixed(1)}/${Math.hypot(j.v.x, j.v.z).toFixed(1)}${j.ct && Math.abs(j.ct.t - M.t) < 0.2 ? ` ct${(j.ct.t - M.t).toFixed(2)}${'gd'[j.ct.pied]} ${j.ct.surface}` : ''}`); }
        }
        for (const F of P.pieds) for (let n = 0; n < 2; n++) F.prec[n].copy(F.pts[n]);
        // les poses qui sautent
        let pire = 0, os = '';
        for (const [kb, b] of P.rig.bones as Map<string, Any>) {
          if (kb === 'root' || kb === 'hips') continue;
          q.copy(b.obj.quaternion); const qp = qPrec[i].get(kb);
          if (qp) { const a = 2 * Math.acos(Math.min(1, Math.abs(qp.dot(q)))); if (a > pire) { pire = a; os = kb; } qp.copy(q); } else qPrec[i].set(kb, q.clone());
        }
        if (trace && +trace[0] === i && M.t >= +trace[1] && M.t <= +trace[2]) {
          const J = anims[i].jambes, A = anims[i].diag;
          console.log(M.t.toFixed(3), `${A.etat}/${anims[i].geste ?? '-'} v=${Math.hypot(j.v.x, j.v.z).toFixed(2)} φ=${j.phase.toFixed(2)} pire ${os} ${(pire * 180 / Math.PI).toFixed(0)}°`, 'poids', Object.entries(anims[i].poids ?? {}).filter(([, p]: Any) => p > 0.01).map(([n, p]: Any) => `${n}:${p.toFixed(2)}`).join(' '),
            J ? J.pieds.map((F: Any) => `${F.sol ? 'S' : 'a'}${F.u.toFixed(2)} α${(F.alpha * 57.3).toFixed(0)} pl${(F.plie * 57.3).toFixed(0)} w${F.wC.toFixed(2)} off${(F.offT < F.apres ? F.off0.length() * 100 : 0).toFixed(0)} y${(F.out.y * 100).toFixed(0)} L${(100 * F.H.distanceTo(F.out) / (F.lc + F.lt)).toFixed(1)} Lc${(100 * F.H.distanceTo(F.A) / (F.lc + F.lt)).toFixed(1)}`).join(' | ') : '', 'bassin', (A.pose[0] * 100).toFixed(1),
            j.ct ? `ct ${(j.ct.t - M.t).toFixed(3)} ${'gd'[j.ct.pied]} ${j.ct.surface} d=${(100 * Math.hypot(j.ct.x - I.x, j.ct.z - I.z)).toFixed(0)}` : '',
            `balle d=${(100 * Math.hypot(bA.x - I.x, bA.z - I.z)).toFixed(0)} v=${Math.hypot(M.balle.v.x, M.balle.v.z).toFixed(1)} écarts ${P.pieds.map((F: Any) => (100 * soulier(bA, F)).toFixed(0)).join('/')}`);
        }
        // (balle arrêtée, on remplace, on replace : ce sont des coupes)
        if (pouce && M.controle[0] === i && !saut && !M.arret && M.t - arrets > 0.1) { sienne++; if (pire > SAUTE) { siens++; siensOu.push(`${(pire * 180 / Math.PI).toFixed(0)}° ${os} ${anims[i].diag.etat} ${graine}@${M.t.toFixed(2)}`); } }
        if (pouce) for (const p of anims[i].jambes.pieds) {
          const S = (vol[i * 2 + p.i] ??= { n: 0, touche: -9, x1: 0, z1: 0, x2: 0, z2: 0 }), t = M.controle[0] === i ? 0 : 1; if (p.enTouche) S.touche = M.t;
          if (saut || p.sol || j.g || M.arret || M.t - arrets < 0.1 || M.t - S.touche < 0.2) { S.n = 0; continue; } // (un geste, une touche de balle : ce n'est plus sa foulée)
          const x = p.out.x - p.H.x, z = p.out.z - p.H.z; if (S.n >= 2) { vols[t]++; if (Math.hypot(x - 2 * S.x1 + S.x2, z - 2 * S.z1 + S.z2) * 3600 > SEC) secs[t]++; }
          S.x2 = S.x1; S.z2 = S.z1; S.x1 = x; S.z1 = z; S.n++;
        }
        if (!saut && pire > (40 * Math.PI) / 180) { sauts++; sautsOs[os] = (sautsOs[os] ?? 0) + 1; if (pire > sautMax) { sautMax = pire; sautOu = `graine ${graine}, joueur ${i}, ${os}, ${anims[i].diag.etat}/${anims[i].geste ?? '-'} à ${M.t.toFixed(2)} s`; } if (detail) console.log('  saut', (pire * 180 / Math.PI).toFixed(0), os, `g${graine} j${i}`, anims[i].diag.etat, anims[i].geste ?? '-', M.t.toFixed(2)); }
      }
      // les impulsions : le pied le plus proche de la balle au contact, à cette image et à celles d'à côté
      const mesure = (o: Any) => {
        const c = { x: o.x, y: o.y + dy, z: o.z };
        for (const i of o.pres) for (const F of persos[i].pieds) {
          let d = soulier(c, F);
          if (o.y > 0.25) { F.cuisse.getWorldPosition(F.C); d = Math.min(d, distSeg(c, F.G, F.A) - RA - 0.055, distSeg(c, F.C, F.G) - RA - 0.08); } // (plus haut que le pied : le tibia, la cuisse)
          if (d < o.ecart) o.ecart = d;
        }
        o.n++;
      };
      for (const o of attente) mesure(o);
      for (const o of attente) if (o.n >= 3) {
        vTotal += o.dv; if (o.ecart > 0.1) { vSeul += o.dv; if (o.dv > 0.5) seuls.push(o); }
        if (o.type !== 'suite') (ecarts[o.type] ??= []).push(Math.max(0, o.ecart));
      }
      attente = attente.filter((o) => o.n < 3);
      // (l'image d'avant : la pose affichée juste avant ces deux pas est celle de l'image k − 1, mesurée ici avant d'avancer
      // serait plus lourd ; une impulsion est donc comparée aux images k, k + 1 et k + 2)
      for (const o of nouvelles) { mesure(o); attente.push(o); }
    }
  }
  if (pouce) {
    // (31/12) mesuré sur douze matchs : 3,1 fois par minute avant, 1,0 après ; un joueur que l'ordinateur tient : 0,3
    const n = siens / (sienne / 3600);
    verifier('Ton joueur, aucune pose ne saute', sienne > 5000 && n < 2, `tenu ${(sienne / 3600).toFixed(1)} min par un pouce simulé : ${n.toFixed(1)} fois par minute, un os tourne de plus de 45° en une image (2 au plus ; 3,1 avant)${siensOu.length ? ` : ${siensOu.join(' ; ')}` : ''}`);
    const [a, b] = [0, 1].map((t) => (100 * secs[t]) / Math.max(1, vols[t]));
    verifier('Des pieds sans coup sec', vols[0] > 2000 && a < 6 && b < 3, `en l'air, hors d'un geste et de la balle, le pied de ton joueur change de vitesse de plus de ${SEC} m/s² sur ${a.toFixed(1)} % de ses ${vols[0]} images (6 au plus ; 9,5 avant), ceux des autres sur ${b.toFixed(1)} % de ${vols[1]} (3 au plus ; 3,9 avant)`);
    return;
  }
  const cm = (x: number) => (x * 100).toFixed(1).replace('.', ',') + ' cm', tous = Object.values(ecarts).flat();
  for (const [n, t] of Object.entries(ecarts)) console.log(`      ${n.padEnd(11)} ${String(t.length).padStart(4)}  médiane ${cm(quantile(t, 0.5))}, 90 % sous ${cm(quantile(t, 0.9))}, au contact (3 cm) ${((100 * t.filter((x) => x < 0.03).length) / t.length).toFixed(0)} %, à plus de 25 cm ${((100 * t.filter((x) => x > 0.25).length) / t.length).toFixed(0)} %`);
  const part = tous.filter((x) => x < 0.05).length / Math.max(1, tous.length), loin = tous.filter((x) => x > 0.25).length / Math.max(1, tous.length);
  verifier('Le pied à la balle', part > 0.85 && loin < 0.04, `${tous.length} contacts, médiane ${cm(quantile(tous, 0.5))}, ${(part * 100).toFixed(0)} % à moins de 5 cm, ${(loin * 100).toFixed(1)} % à plus de 25 cm`);
  verifier('La balle ne bouge pas toute seule', vSeul / vTotal < 0.06, `${((100 * vSeul) / vTotal).toFixed(1)} % de ses changements de vitesse sans pied à moins de 10 cm (${(vSeul / (secondes / 60)).toFixed(0)} m/s par minute de jeu)`);
  // (30/12) 1 % au lieu de 2, et les moments où un pied la traverse vraiment (plus de 6 cm) : 8 par match avant, 3 ou 4 maintenant ; à juger sur trois
  // matchs au moins (d'une paire à l'autre, de 4 à 7)
  verifier('Aucun pied dans la balle', dedans / images < 0.01, `${((100 * dedans) / images).toFixed(1)} % des images avec un pied ou un tibia à plus de 3 cm dans la balle, au pire ${cm(dedansMax)}`);
  verifier('Rien ne la traverse', traverse / (secondes / 60) < 7, `${(traverse / (secondes / 60)).toFixed(1)} fois par minute de jeu, un pied ou un tibia à plus de 6 cm dans la balle`);
  verifier('Les appuis ne glissent pas', glisse / couru < 0.03, `${((100 * glisse) / couru).toFixed(1)} cm de glisse par mètre couru ; ${sousSol} semelles à plus de 3 cm sous l'herbe`);
  verifier('Aucune pose ne saute', sauts / (secondes / 60) < 60, `${(sauts / (secondes / 60)).toFixed(0)} par minute de jeu (huit joueurs), au pire ${(sautMax * 180 / Math.PI).toFixed(0)}° (${sautOu})`);
  if (detail) {
    console.log('dedans', dedansEtat, 'glisse', Object.fromEntries(Object.entries(glisseEtat).map(([a, b]) => [a, +b.toFixed(1)])), 'sauts', sautsOs);
    for (const o of seuls.sort((a, b) => b.dv - a.dv).slice(0, 25)) console.log(`  seul ${o.type} dv=${o.dv.toFixed(1)} ecart=${(o.ecart * 100).toFixed(0)}cm t=${o.t.toFixed(2)} y=${o.y.toFixed(2)} pres=${o.pres} evts=${o.evs}`);
  }
}
principal().then(() => { if (!mesurer) console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0); });
