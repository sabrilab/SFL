// Le banc des corps du jeu Bola (23/12/2026, Bola : « une grosse passe globale de naturalité, d'humain, de mocap humain »), sans
// navigateur ni rendu : les corps tels que l'image les montre, squelette, clips et passes de la page (match.js poserTout :
// rendu/enjamber.js, rendu/animateur.js, rendu/corps-a-corps.js), sur la simulation. Il surveille ce que la revue de près du 23/12 a
// corrigé, et que les autres bancs ne voyaient pas : ils mesuraient chaque joueur seul.
//
//   · les os à jour : la pose finie, plus aucune matrice en retard. Les ombres, les marques et le ballon lisent ces matrices ; en
//     retard, l'ombre d'un pied tombait à 13 cm du pied, et le joueur avait l'air de flotter ;
//   · debout, au repos : les deux talons au sol (l'accueil, les arrêts de jeu) ;
//   · marcher : la jambe qui porte presque tendue, celle qui s'en va se plie sans claquer ; courir : la jambe qui pousse ne claque pas droite ;
//   · les corps qui se touchent, dans des matchs : treize capsules par joueur, combien d'images où l'un entre dans l'autre ;
//   · la garde du gardien : les genoux d'un vrai gardien, le poids sur l'avant des pieds ;
//   · un joueur couché sur le chemin : celui qui marche en fait le tour, celui qui court passe par-dessus ;
//   · l'accolade du but : les mains du buteur sur le dos du partenaire, pas dans le vide ;
//   · le genou suit la vitesse : au petit trot le pied passe bas, à la course il remonte sous la fesse, comme chez de vrais coureurs ;
//   · repartir en trottinant : debout, pas accroupi comme un sprinteur dans ses appuis ;
//   · les à-coups : d'une image à l'autre, la tête, le bassin, les mains et les genoux ne changent pas de vitesse comme dans aucune capture ;
//   · un corps possible : la tête et la cheville ne tournent pas au-delà de ce que permet une articulation, et une jambe ne passe pas à
//     travers l'autre ;
//   · le pas d'élan : avant une passe ou une frappe, le joueur a un pied dans l'herbe ; il ne plane pas ;
//   · les visages (rendu/visage.js) : ils clignent, leurs yeux sont sur ce qu'ils regardent, rien n'y saute ; le buteur crie, l'autre camp non.
//   · courir droit (30/12) : sans la balle, un joueur lancé ne pousse pas d'un côté puis de l'autre, à gauche, à droite, sans raison ;
//   · virer d'un bloc (31/12) : dans une course en rond, le buste penche avec les jambes, la tête de la moitié.
//
//   npx tsx tools/jeu-banc-corps.ts            environ 20 s
//   npx tsx tools/jeu-banc-corps.ts --detail   et les pires cas, un par un
import * as THREE from 'three';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Crp from '../src/lib/jeu/sim/corps.js';
import { CORPS } from '../src/lib/jeu/rendu/capsules.js';
import { charger, creerArticulations, entre, filmer, NOMS, place, segments } from './jeu-corps';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { creerMonde, demarrer, pas }: Any = Mon, { tomber }: Any = Crp;
const detail = process.argv.includes('--detail');
const GRAINES = (process.argv.find((a) => a.startsWith('--graines='))?.slice(10) ?? '1,4,7,10,2,5,8,11').split(',').map(Number); // (les matchs regardés pour les corps qui se touchent ; 30/12 : huit au lieu de quatre. Les tremblements, 5 par minute au plus, y vont de 3,8 à 5,1 d'un groupe de quatre à l'autre)
const DEG = Math.PI / 180, H = Math.hypot, cm = (x: number) => (100 * x).toFixed(1);
let echecs = 0;
function verifier(nom: string, ok: boolean, dit: string) { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${dit}`); if (!ok) echecs++; }

/** L'angle entre l'axe des yeux d'un joueur et ce qu'il regarde, et entre sa tête et ce point (degrés). */
const qT = new THREE.Quaternion(), vT = new THREE.Vector3(), vO = new THREE.Vector3(), vC = new THREE.Vector3(), mT = new THREE.Matrix4();
function regardDe(P: Any, e: Any) {
  const T = P.rig.bones.get('head'), f = P.corps.userData.visage.v; T.obj.updateWorldMatrix(true, false);
  qT.setFromRotationMatrix(mT.extractRotation(T.obj.matrixWorld)).multiply(T.wq.clone().invert());
  vO.setFromMatrixPosition(T.obj.matrixWorld).add(vT.set(0, 0.106, 0.09).applyQuaternion(qT)); vC.set(e.regard.x, e.regard.y ?? 0, e.regard.z).sub(vO);
  const tete = vT.set(0, 0, 1).applyQuaternion(qT).angleTo(vC) / DEG;
  vT.set(Math.sin(f[7]) * Math.cos(f[8]), Math.sin(f[8]), Math.cos(f[7]) * Math.cos(f[8])).applyQuaternion(qT); return { yeux: vT.angleTo(vC) / DEG, tete };
}

/** Le genou d'une jambe, plié (degrés, 0 = tendu). */
function genouDe(P: Any, cote: string) {
  const [a, g, f] = ['upleg', 'leg', 'foot'].map((n) => place(P, cote + n)), u = a.map((x, q) => x - g[q]), w = f.map((x, q) => x - g[q]);
  return 180 - Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (H(u[0], u[1], u[2]) * H(w[0], w[1], w[2]))))) / DEG;
}

/** Où tombe son poids, devant ses chevilles (m) : la part de chaque morceau du corps (Winter), vue de profil. */
const PARTS = [['hips', 'neck', 0.497, 0.45], ['neck', 'head', 0.081, 0], ['leftupleg', 'leftleg', 0.1, 0.567], ['rightupleg', 'rightleg', 0.1, 0.567], ['leftleg', 'leftfoot', 0.0465, 0.567], ['rightleg', 'rightfoot', 0.0465, 0.567],
  ['leftarm', 'leftforearm', 0.028, 0.564], ['rightarm', 'rightforearm', 0.028, 0.564], ['leftforearm', 'lefthand', 0.022, 0.32], ['rightforearm', 'righthand', 0.022, 0.32], ['leftfoot', 'lefttoebase', 0.0145, 0.5], ['rightfoot', 'righttoebase', 0.0145, 0.5]] as const;
function poidsDevant(P: Any, cap: number) {
  const s = Math.sin(cap), c = Math.cos(cap), av = (n: string) => { const v = place(P, n); return v[0] * s + v[2] * c; };
  let x = 0, k = 0; for (const [a, b, m, q] of PARTS) { x += m * (q * av(a) + (1 - q) * av(b)); k += m; }
  return x / k - (av('leftfoot') + av('rightfoot')) / 2;
}

/**
 * (26/12, la revue d'un match entier) Ce qu'un vrai corps ne peut pas faire (creerArticulations, jeu-corps.ts), et une jambe dans l'autre. max :
 * ce qu'une articulation permet, avec la marge d'un mouvement vif, en degrés ou en mètres ; part : le pourcentage d'images qu'on laisse passer ;
 * avant : ce qu'il était. Les poignets et les bras vrillés se jugent dans les accolades (jeu-banc-fetes.ts), ici il n'y en a pas.
 */
const POSSIBLE = [
  { nom: 'la tête à plus de 80° des épaules', max: 80, part: 0.2, avant: 1.9, n: 0, trop: 0, ou: [] as { e: number; ou: string }[] },
  { nom: 'un pied tordu de plus de 55° sous le genou', max: 55, part: 0.12, avant: 0.05, n: 0, trop: 0, ou: [] },
  { nom: 'un tibia dans l\'autre de plus de 4 cm', max: 0.04, part: 1, avant: 1.9, n: 0, trop: 0, ou: [] }, // (29/12 : 1 % au plus, 0,9 avant. Mesuré le même jour sur ces quatre matchs : 0,84 % avec la version en ligne, 0,84 puis 0,92 % avec la force d'un homme selon la règle de défense essayée, le pire à 10,5 cm partout. Le même défaut, des matchs différents : la borne collait à la mesure.)
];

async function principal() {
await charger();
const articulations = creerArticulations();

// ── les os à jour, et les corps qui se touchent, dans deux matchs de l'IA ──
const ALLURES = [{ de: 2.2, a: 2.8, vrai: 94, L: [] as number[] }, { de: 3.2, a: 3.8, vrai: 109, L: [] as number[] }, { de: 4.2, a: 4.8, vrai: 119, L: [] as number[] }]; // (le genou le plus plié, mesuré sur 28 coureurs : Fukuchi, PeerJ, 2017)
const departs: { bas: number; quand: string }[] = [];
const POSES: number[] = []; // (26/12) à chaque pied posé, sans ballon ni geste : où en est la foulée (0 : c'est là que la capture le pose ; −0,25 : un quart de foulée trop tôt)
// (26/12) les à-coups : la part des images où une articulation change de vitesse comme dans aucune capture de mouvement (m/s² ; le genou, autour du bassin)
const CHOCS = [{ nom: 'la tête', os: ['head'], max: 75, part: 1, avant: 1.7, bassin: false }, { nom: 'le bassin', os: ['hips'], max: 60, part: 0.4, avant: 0.8, bassin: false },
  { nom: 'les mains', os: ['lefthand', 'righthand'], max: 220, part: 0.38, avant: 0.45, bassin: false }, { nom: 'les genoux', os: ['leftleg', 'rightleg'], max: 330, part: 0.65, avant: 0.85, bassin: true }].map((c) => ({ ...c, n: 0, trop: 0 }));
// (26/12) ce qui tremble : une articulation qui repart en sens inverse à chaque image, quatre fois de suite au moins, de plus de 5 mm
const TREMBLE = { os: ['hips', 'head', 'lefthand', 'righthand', 'leftleg', 'rightleg', 'leftfoot', 'rightfoot'], images: 0, fois: 0, ou: '' };
// (31/12) chaque pied posé : de combien le genou se plie en une image, au plus, dans le dixième de seconde qui suit (°)
const POSE = { images: 0, n: 0, claque: 0, pire: 0, raide: 0, ou: '' };
const ELANS: { vide: number; ou: string }[] = []; // (26/12) avant chaque passe et chaque frappe : le plus long temps sans aucun pied dans l'herbe (s)
const V = { images: 0, clins: 0, ferme: new Map<Any, boolean>(), yeux: [] as number[], tetes: [] as number[], saut: 0, ouSaut: '', bouche: 0, calmes: 0, mal: 0, avant: new Map<Any, number[]>() };
{
  let images = 0, dedans = 0, gros = 0, retard = 0, pireRetard = 0, osVus = 0; const cas: { t: number; n: number; max: number; ou: string }[] = [];
  for (const graine of GRAINES) {
    const m = creerMonde({ graine, humains: [false, false], duree: 180 }), cours: Record<number, Any> = {}; demarrer(m, { intro: false });
    V.avant.clear(); const S0 = m.joueurs.map(() => ({ arret: 0, t0: -1, bas: 9, court: false })), S1 = m.joueurs.map(() => ({ tenus: [false, false], lance: 0 }));
    const S2: number[][][][][] = m.joueurs.map(() => []), S3 = m.joueurs.map(() => ({ p: [] as number[][][], suite: TREMBLE.os.map(() => 0) })); let racines: (number[] | null)[] = [];
    const S4: { vide: number; G: Any; e: (typeof ELANS)[number] | null }[] = m.joueurs.map(() => ({ vide: 0, G: null, e: null }));
    const S5 = m.joueurs.map(() => [0, 1].map(() => ({ g: [] as number[], sol: true, n: -1, pli: 0 })));
    const oublier5 = () => { for (const L of S5) for (const e of L) { e.g.length = 0; e.sol = true; e.n = -1; } };
    filmer(m, 22, [1, 2, 3, 4, 6, 7, 8, 9], ({ k, persos, anims, etats }) => {
      if (m.phase !== 'jeu') { V.avant.clear(); for (const L of S2) L.length = 0; for (const T of S3) T.p.length = 0; oublier5(); return; } // (le visage d'avant un but ne se compare pas à celui du coup d'envoi)
      images++;
      persos.forEach((P: Any, i: number) => {
        if (!P) return; const f: Float32Array = P.corps.userData.visage.v, e = etats[i], ferme = f[5] > 0.8; V.images++;
        if (ferme && !V.ferme.get(P)) V.clins++; V.ferme.set(P, ferme);
        if (![...f].every(Number.isFinite) || f[0] < 0 || f[0] > 0.32 || Math.abs(f[1]) > 1 || f[5] > 1 || Math.abs(f[7]) > 0.5 || Math.abs(f[8]) > 0.4) V.mal++;
        const av = V.avant.get(P); if (av && !e.saut) { const S = [0, 1, 2, 3, 4].map((q) => Math.abs(f[q] - av[q]) / (q ? 1.5 : 0.27)), n = S.indexOf(Math.max(...S)); if (S[n] > V.saut) { V.saut = S[n]; V.ouSaut = `graine ${graine}, ${m.t.toFixed(2)} s, joueur ${i}, trait ${n} : ${av[n].toFixed(2)} → ${f[n].toFixed(2)}${e.geste ? `, geste ${e.geste.type ?? e.geste.nom ?? '?'}` : ''}${e.humeur ? ', humeur' : ''}`; } } V.avant.set(P, [...f]);
        if (e.regard && k % 3 === 0) { const r = regardDe(P, e); if (r.tete < 24) { V.yeux.push(r.yeux); V.tetes.push(r.tete); } }
        if (!e.geste && !e.humeur && H(e.vx, e.vz) < 1.5) { V.calmes++; if (f[0] > 0.05) V.bouche++; }
      });
      // (un corner, un renvoi : l'image coupe et tout le monde est ailleurs ; ce n'est pas un à-coup)
      const R = persos.map((P: Any) => P && [P.racine.position.x, P.racine.position.z, P.racine.rotation.y]);
      if (R.filter((r: Any, i: number) => r && racines[i] && (H(r[0] - racines[i]![0], r[1] - racines[i]![1]) > 0.35 || Math.abs(Math.sin((r[2] - racines[i]![2]) / 2)) > 0.34)).length >= 2) { oublier5(); for (const L of S2) L.length = 0; for (const T of S3) T.p.length = 0; }
      racines = R;
      persos.forEach((P: Any, i: number) => {
        if (!P) return; const L = S2[i], b = place(P, 'hips'); if (etats[i].saut) L.length = 0;
        L.push(CHOCS.map((c) => c.os.map((o) => { const p = place(P, o); return c.bassin ? p.map((x, q) => x - b[q]) : p; }))); if (L.length > 3) L.shift(); if (L.length < 3) return;
        CHOCS.forEach((c, n) => c.os.forEach((_, o) => { c.n++; if (!(H(...[0, 1, 2].map((q) => L[2][n][o][q] - 2 * L[1][n][o][q] + L[0][n][o][q])) * 3600 <= c.max)) c.trop++; }));
      });
      persos.forEach((P: Any, i: number) => {
        if (!P) return; POSE.images++;
        S5[i].forEach((e: { g: number[]; sol: boolean; n: number; pli: number }, q: number) => {
          if (etats[i].saut) { e.g.length = 0; e.sol = true; e.n = -1; return; }
          const [h, k, a] = ['upleg', 'leg', 'foot'].map((o) => place(P, (q ? 'right' : 'left') + o)), u = h.map((x, n) => x - k[n]), v = a.map((x, n) => x - k[n]), sol = !!anims[i].jambes.pieds[q].sol;
          e.g.push(Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / H(...u) / H(...v)))) / DEG); if (e.g.length > 3) e.g.shift();
          if (sol && !e.sol && e.g.length > 1) { e.n = 0; e.pli = 0; POSE.n++; if (Math.max(...e.g) > 170 && H(m.joueurs[i].v.x, m.joueurs[i].v.z) > 2.5) POSE.raide++; }
          if (e.n >= 0) { const pli = e.g[e.g.length - 2] - e.g[e.g.length - 1]; if (pli > e.pli) { if (pli > 20 && e.pli <= 20) POSE.claque++; e.pli = pli; if (pli > POSE.pire) { POSE.pire = pli; POSE.ou = `graine ${graine}, ${m.t.toFixed(2)} s, joueur ${i}`; } } if (++e.n > 6 || !sol) e.n = -1; }
          e.sol = sol;
        });
      });
      persos.forEach((P: Any, i: number) => {
        if (!P) return; const T = S3[i], p = T.p; TREMBLE.images++; if (etats[i].saut) p.length = 0; p.push(TREMBLE.os.map((o) => place(P, o))); if (p.length > 4) p.shift();
        if (p.length < 4) { T.suite.fill(0); return; }
        TREMBLE.os.forEach((o, n) => {
          const a = [0, 1].map((k0) => [0, 1, 2].map((q) => p[k0 + 2][n][q] - 2 * p[k0 + 1][n][q] + p[k0][n][q])), l = a.map((x) => H(...x)), sens = a[0][0] * a[1][0] + a[0][1] * a[1][1] + a[0][2] * a[1][2];
          // (une accélération qui alterne vaut deux fois le va-et-vient)
          T.suite[n] = Math.min(l[0], l[1]) > 0.01 && sens < -0.7 * l[0] * l[1] ? T.suite[n] + 1 : 0;
          if (T.suite[n] === 4) { TREMBLE.fois++; TREMBLE.ou += ` ${o} (graine ${graine}, ${m.t.toFixed(2)} s, joueur ${i})`; }
        });
      });
      if (k % 7 === 0) for (const P of persos) {
        if (!P) continue;
        const avant = Object.values(P.os).map((o: Any) => [o.matrixWorld.elements[12], o.matrixWorld.elements[13], o.matrixWorld.elements[14]]); P.racine.updateMatrixWorld(true);
        Object.values(P.os).forEach((o: Any, n) => { const w = o.matrixWorld.elements, d = H(w[12] - avant[n][0], w[13] - avant[n][1], w[14] - avant[n][2]); osVus++; if (!(d <= 0.001)) { retard++; pireRetard = Math.max(pireRetard, d); } }); // (à l'envers : un os qui n'est pas un nombre compte aussi)
      }
      persos.forEach((P: Any, i: number) => {
        if (!P) return; const j = m.joueurs[i], S = S1[i], tenus = anims[i].diag.tenus;
        S.lance = !etats[i].saut && !j.g && j.mode === 'loco' && m.balle.possesseur !== i && !j.int?.contenir && H(j.v.x, j.v.z) > 0.6 ? S.lance + 1 / 60 : 0;
        for (const p of [0, 1]) { if (S.lance > 0.6 && tenus[p] && !S.tenus[p]) { const x = j.phase - 0.5 * p; POSES.push(x - Math.round(x)); } S.tenus[p] = tenus[p]; }
      });
      persos.forEach((P: Any, i: number) => {
        if (!P) return; const G = m.joueurs[i].g, S = S4[i]; S.vide = anims[i].jambes.pieds.some((q: Any) => q.sol) ? 0 : S.vide + 1 / 60;
        if (!G || !/^tir_/.test(G.nom) || G.t > (G.impact ?? 0)) return;
        if (S.G !== G) { S.G = G; ELANS.push((S.e = { vide: 0, ou: `graine ${graine}, ${m.t.toFixed(2)} s, joueur ${i} (${G.nom})` })); }
        S.e!.vide = Math.max(S.e!.vide, S.vide);
      });
      persos.forEach((P: Any, i: number) => {
        const j = m.joueurs[i], D = S0[i]; if (!P) return; if (etats[i].saut || j.g || j.mode !== 'loco' || m.balle.possesseur === i) { D.t0 = -1; D.arret = 0; return; }
        const v = H(j.v.x, j.v.z), droit = v > 1 && (j.v.x * Math.sin(j.cap) + j.v.z * Math.cos(j.cap)) / v > 0.95 && Math.abs(j.aLong ?? 0) < 1.2 && Math.abs(j.aLat ?? 0) < 2.5, A = droit ? ALLURES.find((q) => v >= q.de && v <= q.a) : null;
        if (A) for (const c of ['left', 'right']) A.L.push(genouDe(P, c));
        const it = j.int, veut = !it || !(it.dx || it.dz) ? 0 : it.v > 0 ? it.v : 5 * it.allure + 2.8 * it.sprint; // (m/s)
        if (v < 0.3 && D.t0 < 0) { D.arret += 1 / 60; return; }
        if (D.t0 < 0) { if (D.arret > 0.25) { D.t0 = m.t; D.bas = 9; D.court = false; } D.arret = 0; if (D.t0 < 0) return; }
        if (m.t - D.t0 < 0.8) { D.bas = Math.min(D.bas, place(P, 'hips')[1]); if (veut > 5.2) D.court = true; return; }
        if (!D.court && v > 1.5) departs.push({ bas: D.bas, quand: `graine ${graine}, ${D.t0.toFixed(1)} s, joueur ${i}` }); D.t0 = -1;
      });
      if (k % 2 === 0) persos.forEach((P: Any, i: number) => {
        if (!P) return; const A = articulations(P);
        // (à l'envers : ce qui n'est pas un nombre compte aussi)
        [[A.tete], A.pieds, [A.tibias]].forEach((L, n) => { const C = POSSIBLE[n]; for (const e of L) { C.n++; if (!(e <= C.max)) { C.trop++; C.ou.push({ e, ou: `graine ${graine}, ${m.t.toFixed(2)} s, joueur ${i} (${m.joueurs[i].g?.nom ?? m.joueurs[i].humeur?.nom ?? m.joueurs[i].mode})` }); } } });
      });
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
  const taux = (A: (typeof POSSIBLE)[number]) => (100 * A.trop) / A.n;
  verifier('Un corps possible', POSSIBLE.every((A) => A.n > 5000 && taux(A) <= A.part), POSSIBLE.map((A) => `${A.nom} : ${taux(A).toFixed(2)} % (${A.part} au plus ; ${A.avant} avant)`).join(' ; '));
  if (detail) for (const C of POSSIBLE) for (const c of C.ou.sort((a, b) => b.e - a.e).slice(0, 4)) console.log(`       ${C.nom} : ${C.max < 1 ? `${cm(c.e)} cm` : `${c.e.toFixed(0)}°`}, ${c.ou}`);
  verifier('Les à-coups', CHOCS.every((c) => c.n > 5000 && (100 * c.trop) / c.n <= c.part), `d'une image à l'autre, une vitesse qui change comme chez personne : ${CHOCS.map((c) => `${c.nom} ${((100 * c.trop) / c.n).toFixed(2)} % des images (${c.part} au plus ; ${c.avant} avant)`).join(', ')}`);
  { const planent = ELANS.filter((x) => x.vide > 0.26).sort((a, b) => b.vide - a.vide), part = planent.length / ELANS.length;
    verifier('Le pas d\'élan', ELANS.length >= 25 && part <= 0.1, `${ELANS.length} passes et frappes : avant le contact, aucun pied dans l'herbe pendant plus d'un quart de seconde ${planent.length} fois (une sur dix au plus ; une sur quatre avant)`);
    if (detail) for (const x of planent.slice(0, 6)) console.log(`       ${x.vide.toFixed(2)} s, ${x.ou}`); }
  { const minutes = POSE.images / 3600; // (31/12 ; les captures de vrais coureurs : 6 à 7° au milieu, 17 au plus)
    verifier('Se poser sans claquer', POSE.n > 500 && POSE.claque / minutes <= 4, `${POSE.n} pieds posés : le genou se plie de plus de 20° en une image ${(POSE.claque / minutes).toFixed(1)} fois par minute et par joueur (4 au plus ; 11,7 avant : la jambe arrivait raide), pire ${POSE.pire.toFixed(0)}° (${POSE.ou}) ; ${(100 * POSE.raide / POSE.n).toFixed(1)} % posés le genou à plus de 170° en courant`); }
  { const minutes = TREMBLE.images / 3600; if (detail) console.log(`       ce qui tremble :${TREMBLE.ou}`);
    verifier('Les tremblements', minutes > 5 && TREMBLE.fois / minutes <= 2.5, `une articulation qui va et vient à chaque image, quatre fois de suite : ${(TREMBLE.fois / minutes).toFixed(1)} par minute et par joueur (2,5 au plus ; 4,4 le 30/12 : le genou d'une jambe presque tendue ; 15 avant : le talon d'un joueur qui freine)`); }
}
{
  const med = (L: number[], q = 0.5) => [...L].sort((a, b) => a - b)[Math.floor(q * (L.length - 1))] ?? 99, clins = (3600 * V.clins) / V.images;
  verifier('Les visages', V.mal === 0 && clins >= 8 && clins <= 30 && med(V.yeux) < 2.5 && med(V.yeux, 0.9) < 6 && V.saut < 0.3 && V.bouche / V.calmes < 0.12,
    `${clins.toFixed(0)} clignements par minute (8 à 30) ; les yeux à ${med(V.yeux).toFixed(1)}° de ce qu'ils regardent, 9 fois sur 10 à moins de ${med(V.yeux, 0.9).toFixed(1)}° (2,5 et 6 au plus ; la tête, elle, à ${med(V.tetes).toFixed(0)}°) ; d'une image à l'autre, un trait bouge au plus de ${(100 * V.saut).toFixed(0)} % de sa course (30) ; au calme, la bouche ouverte ${((100 * V.bouche) / V.calmes).toFixed(0)} % du temps (12 au plus) ; ${V.mal} hors bornes (0)`);
  if (detail) console.log(`       le trait qui bouge le plus : ${V.ouSaut}`);
}

{
  const haut = (L: number[], q: number) => [...L].sort((a, b) => a - b)[Math.floor(q * (L.length - 1))] ?? 999, G = ALLURES.map((A) => haut(A.L, 0.95));
  // (29/12, le soir) il fallait plus de 200 poses par allure. L'ordinateur, à la force d'un homme, court moins souvent à fond tout droit : 92 poses vers
  // 4,5 m/s sur ces quatre matchs (520 et 340 aux deux autres allures). 80 suffisent à lire le pli le plus fort ; l'écart permis ne change pas.
  verifier('Le genou suit la vitesse', ALLURES.every((A, i) => A.L.length > 80 && Math.abs(G[i] - A.vrai) <= 12) && G[2] - G[0] >= 12,
    `au plus plié ${ALLURES.map((A, i) => `${G[i].toFixed(0)}° vers ${((A.de + A.a) / 2).toFixed(1)} m/s (${A.vrai} chez un vrai coureur)`).join(', ')} ; 12° d'écart au plus (123, 124, 125 avant)`);
  const bas = haut(departs.map((d) => d.bas), 0.5);
  // (29/12) le seuil était 86 cm, pris sur l'ancien moteur, qui ne s'asseyait presque pas. Mesuré sur les vraies captures : un coureur qui pousse de 2,5 à
  // 3,5 m/s² tient son bassin 12 cm sous sa hauteur debout (de 9 à 14 ; 9 captures), 15 cm de 3,5 à 4,5 m/s² ; le départ arrêté de la capture
  // « turn_to_running » descend à 76 cm. Les nôtres poussent de 2,4 à 4,6 m/s² (sim/corps.js, APPUI.calme) : 78 au moins
  // (29/12, le soir : 3 départs au moins, 6 avant. Celui que rien ne presse s'arrête moins souvent tout à fait, et repart souvent en marchant : 5 puis 3 départs arrêtés sur ces quatre matchs selon la règle de défense essayée, le bassin à 83,7 puis 87,9 cm. Le nombre ne sert qu'à ne pas juger sur rien ; la hauteur exigée ne change pas.)
  verifier('Repartir en trottinant', departs.length >= 3 && bas >= 0.78 && bas < 1, `${departs.length} départs sans courir : le bassin descend à ${cm(bas)} cm, la moitié du temps (78 au moins, 82 chez un vrai coureur ; debout, 94)`);
  const part = (oui: (x: number) => boolean) => (100 * POSES.filter(oui).length) / Math.max(1, POSES.length), juste = part((x) => Math.abs(x) < 0.12), rate = part((x) => Math.abs(x) > 0.2);
  verifier('Les pas dans le rythme', POSES.length > 300 && juste >= 82 && rate <= 5, `${POSES.length} pieds posés sans ballon : ${juste.toFixed(0)} % quand la foulée les pose (82 au moins ; 71 avant), ${rate.toFixed(1)} % à plus d'un cinquième de foulée (5 au plus ; 13 avant)`);
  if (detail) for (const d of departs.sort((a, b) => a.bas - b.bas).slice(0, 8)) console.log(`       ${d.quand} : ${cm(d.bas)} cm`);
}

// ── debout, au repos : les talons au sol ──
{
  // (31/12) sept hommes (rang) : le premier garde les deux talons au sol ; d'autres attendent un pied sur la pointe (rendu/attente.js, pointe), et c'est
  // voulu : leur pied d'appui, lui, est à plat. Le résultat dépendait du nombre de corps créés avant celui-là
  const pires: number[] = [];
  for (let h = 0; h < 7; h++) {
    const m = creerMonde({ graine: 5, humains: [true, false], presents: [0, 4, 5, 6] }); m.controleFixe = [4, null]; demarrer(m, { intro: false }); m.phase = 'jeu';
    const j = m.joueurs[4]; j.p.x = 6; j.p.z = 4; j.v.x = j.v.z = 0; let pire = 0;
    filmer(m, 4, [4], ({ k, anims }) => { if (k >= 90) { const T = anims[4].jambes.pieds.map((P: Any) => Math.abs(P.alpha / DEG)); pire = Math.max(pire, h ? Math.min(...T) : Math.max(...T)); } }, { rang: h * 10, entrees: () => [{ dx: 0, dz: 0, allure: 0, sprint: 0 }, null], apres: () => { const b = m.balle; b.p.x = -7; b.p.z = -10; b.v.x = b.v.y = b.v.z = 0; b.possesseur = b.garde = null; } });
    pires.push(pire);
  }
  const autres = Math.max(...pires.slice(1));
  verifier('Debout au repos', pires[0] < 3 && autres < 3, `les talons d'un joueur qui ne bouge pas : levés de ${pires[0].toFixed(1)}° au plus en 2,5 s (3° au plus ; 17° avant) ; le pied d'appui de six autres hommes : ${autres.toFixed(1)}°`);
}

// ── marcher : la jambe qui porte est presque tendue, celle qui s'en va se plie d'un trait ──
{
  const appui: number[] = [], bassin: number[] = []; let coups = 0, departsPied = 0, pireCoup = 0;
  for (const v of [1, 1.4, 1.8]) {
    const m = creerMonde({ graine: 5, humains: [true, false], presents: [0, 4, 5, 6] }); m.controleFixe = [4, null]; demarrer(m, { intro: false }); m.phase = 'jeu';
    const j = m.joueurs[4]; j.p.x = -4; j.p.z = 13; j.cap = Math.PI; j.v.x = j.v.z = 0;
    const G: number[][] = [[], []], air: boolean[][] = [[], []];
    filmer(m, 8, [4], ({ k, persos, anims }) => {
      if (k < 90) return; const P = persos[4], h = place(P, 'hips'); bassin.push(h[1]);
      ['left', 'right'].forEach((c, i) => {
        const g = genouDe(P, c), Q = anims[4].jambes.pieds[i]; G[i].push(g); air[i].push(!Q.sol);
        if (Q.sol && Math.abs(place(P, `${c}foot`)[2] - h[2]) < 0.06) appui.push(g); // (il marche vers -z : la cheville sous le bassin, c'est le milieu de l'appui)
      });
    }, { entrees: () => [{ dx: 0, dz: -1, allure: v / 5, sprint: 0 }, null], apres: () => { const b = m.balle; b.p.x = 7; b.p.z = -14; b.v.x = b.v.y = b.v.z = 0; b.possesseur = b.garde = null; m.phase = 'jeu'; m.arret = m.hors = null; } });
    // (un pied s'en va : des 6 images d'avant aux 6 d'après, son genou ne se retend pas)
    for (let i = 0; i < 2; i++) for (let k = 6; k < G[i].length - 6; k++) if (air[i][k] && !air[i][k - 1]) {
      let haut = 0, coup = 0; for (let q = k - 6; q < k + 6; q++) { haut = Math.max(haut, G[i][q]); coup = Math.max(coup, haut - G[i][q]); }
      departsPied++; if (coup > 6) coups++; pireCoup = Math.max(pireCoup, coup);
    }
  }
  const med = (L: number[]) => [...L].sort((a, b) => a - b)[L.length >> 1] ?? 99;
  verifier('Marcher', appui.length > 100 && med(appui) <= 20 && departsPied >= 20 && coups <= 1 && med(bassin) >= 0.925,
    `à 1, 1,4 et 1,8 m/s : le genou qui porte plié de ${med(appui).toFixed(0)}° (20 au plus ; 29 avant), le bassin à ${cm(med(bassin))} cm (92,5 au moins) ; ${coups} pied sur ${departsPied} s'en va d'un genou qui se retend de plus de 6° (1 au plus), pire ${pireCoup.toFixed(0)}°`);
}

// ── courir : la jambe qui pousse ne claque pas ──
{
  const plis: number[] = []; let pire = 0;
  for (const v of [2.6, 3.6, 5, 7]) {
    const m = creerMonde({ graine: 5, humains: [true, false], presents: [0, 4, 5, 6] }); m.controleFixe = [4, null]; demarrer(m, { intro: false }); m.phase = 'jeu';
    const j = m.joueurs[4]; j.p.x = -4; j.p.z = 13; j.cap = Math.PI; j.v.x = j.v.z = 0; const G: number[][] = [[], []], air: boolean[][] = [[], []];
    filmer(m, 8, [4], ({ k, persos, anims }) => {
      if (j.p.z < -13) return false; if (k < 75) return;
      ['left', 'right'].forEach((c, i) => { G[i].push(genouDe(persos[4], c)); air[i].push(!anims[4].jambes.pieds[i].sol); });
    }, { entrees: () => [{ dx: 0, dz: -1, allure: Math.min(1, v / 5), sprint: Math.max(0, (v - 5) / 2.8) }, null], apres: () => { const b = m.balle; b.p.x = 7; b.p.z = -14; b.v.x = b.v.y = b.v.z = 0; b.possesseur = b.garde = null; m.phase = 'jeu'; m.arret = m.hors = null; } });
    // (le genou le plus tendu, de deux images avant que le pied ne quitte l'herbe à deux après ; de combien il bouge d'une image à l'autre)
    for (let i = 0; i < 2; i++) for (let k = 3; k < G[i].length - 3; k++) if (air[i][k] && !air[i][k - 1]) {
      const L = G[i].slice(k - 3, k + 3); plis.push(Math.min(...L.slice(1))); for (let q = 1; q < L.length; q++) pire = Math.max(pire, Math.abs(L[q] - L[q - 1]));
    }
  }
  plis.sort((a, b) => a - b); const bas = plis[Math.floor(0.05 * plis.length)] ?? 0, med = plis[plis.length >> 1] ?? 0;
  verifier('Courir', plis.length >= 30 && med >= 18 && bas >= 11 && pire <= 22,
    `${plis.length} poussées de 2,6 à 7 m/s : le genou garde ${med.toFixed(0)}° quand le pied s'en va (18 au moins ; 5 avant : la jambe claquait droite), ${bas.toFixed(0)}° dans le pire cas sur vingt (11 au moins) ; ${pire.toFixed(0)}° au plus d'une image à l'autre (22 au plus ; 29 avant)`);
}

// ── la garde du gardien : debout sur ses jambes, pas assis ──
{
  const G: number[] = [], D: number[] = [], S: number[] = [];
  // (30/12 : quatre matchs au lieu de deux ; sur deux, « une fois sur dix » changeait de 2,4 à 0,9 cm d'une version à l'autre, sur huit de 2,9 à 2,4)
  for (const graine of [5, 6, 7, 8]) {
    const m = creerMonde({ graine, humains: [false, false], duree: 120 }); demarrer(m, { intro: false });
    filmer(m, 24, [0, 5], ({ m: M, persos }) => {
      if (M.phase !== 'jeu' || M.arret || M.hors) return;
      for (const i of [0, 5]) {
        const j = M.joueurs[i], b = M.balle; if (j.mode !== 'loco' || b.garde === i || b.possesseur === i || H(b.p.x - j.p.x, b.p.z - j.p.z) > 9) continue;
        const P = persos[i], h = place(P, 'hips'), n = place(P, 'neck'), s = Math.sin(j.cap), c = Math.cos(j.cap);
        G.push((genouDe(P, 'left') + genouDe(P, 'right')) / 2); D.push(poidsDevant(P, j.cap)); S.push(Math.atan2((n[0] - h[0]) * s + (n[2] - h[2]) * c, n[1] - h[1]) / DEG);
      }
    });
  }
  const q = (L: number[], u = 0.5) => [...L].sort((a, b) => a - b)[Math.floor(u * (L.length - 1))] ?? 99;
  // (dix gardiens de haut niveau, dans la garde qu'ils choisissent : 58° de genou, trois degrés d'erreur sur la moyenne ; Ibrahim et coll., 2020, PMC7739625)
  verifier('La garde du gardien', G.length > 200 && q(G) >= 48 && q(G) <= 64 && q(D) >= 0.05 && q(D, 0.1) >= 0.01,
    `${G.length} images, la balle à moins de 9 m : les genoux pliés de ${q(G).toFixed(0)}° (de 48 à 64 ; 68 avant, 58 chez de vrais gardiens), le buste penché de ${q(S).toFixed(0)}° ; son poids tombe ${cm(q(D))} cm devant ses chevilles (5 au moins ; 2 avant : il était assis), ${cm(q(D, 0.1))} une fois sur dix (1 au moins)`);
}

// ── un joueur couché sur le chemin ── (31/12 : quatre hommes au lieu d'un, toujours les mêmes ; avec la graine 1 seulement, il ne dépend pas des matchs)
if (GRAINES.includes(1)) {
  const bilan: string[] = []; let ok = true;
  // (29/12) quatre distances de départ au lieu d'une. D'un départ à l'autre les pieds ne tombent pas au même endroit du corps couché, et un seul
  // départ faisait passer le compte de 2 à 4 passages sur 6 sans que l'enjambée ait changé. Les mêmes parts qu'avant : un tiers des passages à la
  // marche, cinq sixièmes à la course (mesuré ce jour-là sur 24 passages : 2 et 15 avec les jambes en ligne, 8 et 16 avec la foulée d'un homme)
  for (const [nom, allure, sprint, part] of [['marche', 0.2, 0, 1 / 3], ['course', 0.75, 0, 5 / 6]] as [string, number, number, number][]) {
    let passages = 0, touches = 0, pire = 0, images = 0;
    for (const homme of [0, 1, 2, 3]) for (const plus of [0, 0.15, 0.3, 0.45]) for (const angle of [90, 50, 0]) for (const ou of [-0.35, 0.5]) {
      const m = creerMonde({ graine: 5, humains: [true, false], presents: [0, 4, 5, 6] }); m.controleFixe = [4, null]; demarrer(m, { intro: false }); m.phase = 'jeu';
      const couche = m.joueurs[6], o = m.joueurs[4], dx = Math.sin(angle * DEG), dz = Math.cos(angle * DEG), loin = (nom === 'marche' ? 2.6 : 5.5) + plus;
      couche.p.x = couche.p.z = 0; couche.v.x = couche.v.z = 0; couche.cap = 0; tomber(couche, 'arriere');
      o.p.x = -dx * loin; o.p.z = ou - dz * loin; o.cap = angle * DEG; o.v.x = o.v.z = 0;
      let max = 0;
      filmer(m, 5, [4, 6], ({ persos }) => {
        const le = o.p.x * dx + (o.p.z - ou) * dz; if (le > 2.2) return false; if (le < -1.6) return;
        const A = segments(persos[4]), B = segments(persos[6]); let d = 0;
        for (const x of [3, 4, 5, 6, 7, 8]) for (let y = 0; y < CORPS.length; y++) d = Math.max(d, entre(A, x, B, y));
        if (d > 0.03) images++; max = Math.max(max, d);
      }, {
        rang: homme * 4, entrees: () => [{ dx, dz, allure, sprint }, null],
        // (il reste couché, et le ballon loin de là)
        apres: () => { couche.solT = 0; if (couche.mode === 'sol') { couche.p.x = couche.p.z = 0; couche.v.x = couche.v.z = 0; } const b = m.balle; b.p.x = 7; b.p.z = -10; b.v.x = b.v.y = b.v.z = 0; b.possesseur = b.garde = null; },
      });
      passages++; if (max > 0.055) touches++; pire = Math.max(pire, max); if (detail) console.log(`       ${nom}, ${angle}°, à ${ou} m, parti de ${loin.toFixed(2)} m : ${cm(max)} cm`);
    }
    const plafond = Math.round(part * passages);
    if (touches > plafond || images / passages > 6) ok = false;
    bilan.push(`${nom} : ${touches}/${passages} passages touchent la jambe de plus de 5,5 cm (${plafond} au plus), ${(images / passages).toFixed(1)} images chacun (6 au plus), pire ${cm(pire)} cm`);
  }
  verifier('Un joueur couché', ok, `${bilan.join(' ; ')} (avant : 53 images à la marche, 15 à la course)`);
}

// ── l'accolade du but : les poignets du buteur chez le partenaire (sa gauche, devant, haut, du milieu de ses épaules) ──
{
  const mains: { la: number; av: number; ht: number; dit: string }[] = [], axes: number[] = [];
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

// ── (30/12, le soir) courir droit : lancé, sans la balle, il pousse fort d'un côté (2,5 m/s² : son corps penche de 14°), puis de l'autre en moins de 0,9 s ──
{
  let min = 0, zig = 0; const k = 1 - Math.exp(-1 / 120 / 0.08);
  for (const graine of [401, 402, 403, 404, 405, 406]) {
    const m = creerMonde({ graine, duree: 150 }), V = m.joueurs.map(() => ({ la: false, vx: 0, vz: 0, ax: 0, az: 0, sg: 0, t: -9 })); demarrer(m);
    for (let i = 0; i < 90 * 120; i++) {
      pas(m); m.evts.length = 0;
      for (const j of m.joueurs) {
        if (j.gardien || j.absent) continue; const v = V[j.i];
        if (!v.la || j.mode !== 'loco' || m.balle.possesseur === j.i) { v.la = true; v.vx = j.v.x; v.vz = j.v.z; v.ax = v.az = v.sg = 0; continue; }
        v.ax += ((j.v.x - v.vx) * 120 - v.ax) * k; v.az += ((j.v.z - v.vz) * 120 - v.az) * k; v.vx = j.v.x; v.vz = j.v.z;
        const s = H(v.vx, v.vz); if (s < 3) { v.sg = 0; continue; }
        const cote = (v.ax * v.vz - v.az * v.vx) / s, sg = cote > 2.5 ? 1 : cote < -2.5 ? -1 : 0; min += 1 / 7200;
        if (sg) { if (v.sg && sg !== v.sg && m.t - v.t < 0.9) zig++; v.sg = sg; v.t = m.t; }
      }
    }
  }
  verifier('Courir droit', min > 10 && zig / min <= 19, `${min.toFixed(0)} minutes de course lancée, sans la balle : il pousse d'un côté puis de l'autre ${(zig / min).toFixed(1)} fois par minute (19 au plus ; 22 avant)`);
}

// ── (31/12) virer d'un bloc : le stick tourne, le joueur tenu court en rond. Un vrai coureur penche tout entier de l'angle d'équilibre (captures de
//    course en courbe, 4 à 5 m/s² de côté : appuis, buste et tête à 24°) ; le nôtre ne partait que des jambes, comme un patineur ──
{
  const R: { eq: number; b: number; t: number }[] = [];
  for (const [w, sprint] of [[0.9, 1], [-0.9, 1], [1.1, 0], [-1.1, 0], [0.6, 1], [-0.6, 1]]) {
    const m = creerMonde({ graine: 5, duree: 60, humains: [true, false], aides: [1, 0] }); demarrer(m, { intro: false }); m.controleFixe = [1, null]; m.phase = 'jeu'; m.phaseT = 0;
    for (const q of m.joueurs) { q.v.x = q.v.z = 0; if (q.i !== 1 && !q.gardien) q.absent = true; }
    const j = m.joueurs[1], b = m.balle; j.p.x = -5 * Math.sign(w); j.p.z = 0; j.cap = 0; b.p.x = 8.4; b.p.z = -14.6; b.v.x = b.v.y = b.v.z = 0; b.possesseur = b.recepteur = null; // (la balle au loin, personne d'autre)
    let n = 0, eq = 0, bu = 0, te = 0, vx = 0, vz = 0, a = 0; const t0 = m.t;
    filmer(m, 3.2, [1], ({ persos }) => {
      const v = H(j.v.x, j.v.z), s = Math.sign(w), lx = (s * j.v.z) / v, lz = (-s * j.v.x) / v, at = ((j.v.x - vx) * lx + (j.v.z - vz) * lz) * 60; vx = j.v.x; vz = j.v.z;
      if (m.t - t0 < 1.4) return;
      const P = persos[1], h = place(P, 'hips'), c = place(P, 'neck'), e = P.os.head.matrixWorld.elements, l = H(e[4], e[5], e[6]);
      n++; eq += Math.atan(at / 9.81); bu += Math.atan2((c[0] - h[0]) * lx + (c[2] - h[2]) * lz, c[1] - h[1]); te += Math.atan2((e[4] * lx + e[6] * lz) / l, e[5] / l);
    }, { entrees: () => { a = w * Math.max(0, m.t - t0 - 0.5); return [{ dx: Math.sin(a), dz: Math.cos(a), allure: 1, sprint, action: null }, null]; } });
    R.push({ eq: eq / n / DEG, b: bu / n / DEG, t: te / n / DEG });
  }
  const part = R.map((r) => r.b / r.eq), tete = R.map((r) => r.t / r.b), pire = Math.min(...part), moy = tete.reduce((x, y) => x + y, 0) / tete.length;
  verifier("Virer d'un bloc", pire >= 0.65 && Math.max(...part) <= 1.1 && moy >= 0.42 && moy <= 0.85, `équilibre ${R.map((r) => r.eq.toFixed(0)).join(', ')}° : le buste penche de ${R.map((r) => r.b.toFixed(0)).join(', ')}° (65 % au moins ; 44 avant), la tête de ${(100 * moy).toFixed(0)} % de ce que fait le buste (42 à 85 ; 30 avant)`);
}

console.log(echecs ? `${echecs} échec(s)` : 'tout est bon');
process.exit(echecs ? 1 : 0);
}
void principal();
