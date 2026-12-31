// Le banc des fêtes de but à plusieurs (25/12/2026, Bola : « avoir la même structure que lui et même meilleur que lui », « de mocap humain ») :
// un but forcé dans un match de l'IA, la fête qu'on veut voir, et ce que la revue de près a corrigé.
//
//   · une intention vide ne garde rien : l'allure au mètre près et le cap de l'instant d'avant restaient, un partenaire passait toute la fête
//     au pas et le buteur fêtait tourné vers son dernier tir ;
//   · les fêtes à deux ont lieu : le saut dans les bras, sur le dos, la chaussure cirée, la photo ; chacun arrive à sa place et s'y arrête ;
//   · le buteur finit le visage là où la caméra l'attend ;
//   · les battus laissent la place : personne dans les jambes du buteur, ni collé derrière lui dans l'image ;
//   · le second plan montre des visages, et le plan large existe ;
//   · les visages dégagés : aucun bras devant le visage d'un copain, et le poing levé reste au-dessus des têtes ;
//   · l'accolade à quatre, sur de vrais corps : aucun bras dans un tronc qu'il ne tient pas, aucune jambe dans une autre une fois qu'ils sautent,
//     les pieds ne glissent pas ;
//   · des bras possibles : dans la mêlée, aucun poignet cassé, aucun bras vrillé à l'épaule au-delà de ce qu'un vrai corps permet ;
//   · les doigts : une même pose écrite avec l'un ou l'autre signe donne la même main ; fermée à moitié, elle se ferme vers la paume ;
//   · la main tendue (31/12) : après une faute, celui qui l'a fait tomber le relève. Leurs mains se tiennent vraiment, rien sous l'herbe, rien l'un
//     dans l'autre, aucun saut ; personne d'autre devant ; et le coup franc se joue ensuite, l'horloge arrêtée pendant le plan.
//
//   npx tsx tools/jeu-banc-fetes.ts [--partie=jeu|corps] [--detail]      environ une minute
import * as THREE from 'three';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Ia from '../src/lib/jeu/sim/ia.js';
import * as Con from '../src/lib/jeu/sim/contacts.js';
import * as Crp from '../src/lib/jeu/sim/corps.js';
import * as Mai from '../src/lib/jeu/sim/main-tendue.js';
import * as Cam from '../src/lib/jeu/rendu/camera.js';
import * as Doi from '../src/lib/jeu/rendu/doigts.js';
import { charger, creerArticulations, creerPerso, entre, filmer, NOMS, place, segments } from './jeu-corps';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { creerMonde, demarrer, pas }: Any = Mon, { intentionVide }: Any = Ia, { creerDoigts }: Any = Doi, { PLAN2, peutSePoser, secondPlan }: Any = Cam, { faute }: Any = Con, { tomber }: Any = Crp, { MAIN }: Any = Mai;
const detail = process.argv.includes('--detail'), partie = process.argv.find((a) => a.startsWith('--partie='))?.slice(9) ?? 'tout';
const H = Math.hypot, cm = (x: number) => (100 * x).toFixed(1), angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
let echecs = 0;
function verifier(nom: string, ok: boolean, dit: string) { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${dit}`); if (!ok) echecs++; }

/** Qui il est dans la fête : le buteur, ou un copain, où il est autour de lui et ce qu'il fait. */
const qui = (m: Any, i: number) => { const F = m.fete, j = m.joueurs[i], C = F.copains?.find((c: Any) => c.i === i); return i === F.j ? `buteur ${i}` : `copain ${i} (${(C.a * 57.3).toFixed(0)}°, ${j.humeur?.nom ?? '-'})`; };

/** Un match de l'IA de quelques secondes, puis un but de l'attaquant le plus avancé, et la fête `nom`. */
function but(graine: number, nom: string | null) {
  const m = creerMonde({ graine, duree: 120, humains: [false, false], terrain: graine % 2 ? 'hippodrome' : 'salle' });
  demarrer(m, {}); m.feteVoulue = nom;
  // (une balle déjà sortie, ou posée pour un corner, ne marque pas : on attend qu'elle vive)
  for (let k = 0; k < 120 * 9 || ((m.phase !== 'jeu' || m.hors || m.arret || m.avantage) && k < 120 * 40); k++) { pas(m, [null, null]); m.evts.length = 0; }
  const b = m.balle, e = graine % 4 < 2 ? 0 : 1, z = e ? 1 : -1;
  const j = m.joueurs.filter((o: Any) => o.e === e && !o.gardien && !o.absent).sort((p: Any, q: Any) => (q.p.z - p.p.z) * z)[0];
  Object.assign(b, { garde: null, possesseur: null, recepteur: null, tir: null, dernier: j.i, dernierT: m.t });
  b.p.x = 0.9 * ((graine % 3) - 1); b.p.y = 0.5; b.p.z = z * 14.4; b.v.x = 0; b.v.y = 0; b.v.z = z * 14;
  m.passeur = [null, null]; m.passeur[e] = { j: m.joueurs.find((o: Any) => o.e === e && !o.gardien && o !== j).i, t: m.t - 1 };
  return m;
}

/** Les buts de quelques matchs de l'IA, tels qu'ils viennent : ce que font les battus, et ce que montre le second plan de la caméra. */
function battus() {
  let buts = 0, jambes = 0, colle = 0, larges = 0, sans = 0; const visages: number[] = [];
  for (let graine = 1; graine <= 16; graine++) {
    const m = but(graine, null); let F: Any = null, tJ = 0, tC = 0, vu = false;
    for (let k = 0; k < 120 * 9; k++) {
      pas(m, [null, null]); m.evts.length = 0; if (m.fete) F = m.fete; if (m.phase === 'engagement') break;
      if (!F || !m.fete || F.cx === undefined) continue;
      const B = m.joueurs[F.j], ux = B.p.x - F.cx, uz = B.p.z - F.cz, D = H(ux, uz) || 1;
      for (const o of m.joueurs) {
        if (o.absent || o.gardien || o.e === B.e) continue;
        if (F.t > 1.2 && H(o.p.x - B.p.x, o.p.z - B.p.z) < 1) tJ += 1 / 120;
        // (derrière lui, dans l'axe de la caméra, à moins de cinq mètres : on ne voit plus que lui)
        const rx = o.p.x - F.cx, rz = o.p.z - F.cz, u = (rx * ux + rz * uz) / D, l = (Math.abs(rx * uz - rz * ux) / D) * (D / Math.max(0.3, u));
        if (F.etape >= 2 && u > D + 0.2 && u < D + 5 && l < 0.42) tC += 1 / 120;
      }
      if (!vu && F.etape === 3 && F.tE > PLAN2.de && !F.passe && !F.finale) {
        vu = true; const libre = (x: number, z: number, h: number) => peutSePoser(m, F, x, z, h), P = secondPlan(F, libre);
        if (!P) sans++;
        else { const L = [B, ...(F.copains ?? []).filter((C: Any) => C.la).map((C: Any) => m.joueurs[C.i])]; visages.push(L.filter((o: Any) => Math.cos(Math.atan2(P.x - o.p.x, P.z - o.p.z) - o.cap) > 0.2).length / L.length); }
        if (secondPlan({ ...F, nom: 'poing', v: 0.9 }, libre)?.nom === 'loin') larges++;
      }
    }
    if (F) buts++; if (tJ > 0.3) jambes++; if (tC > 0.7) colle++;
  }
  const v = visages.reduce((a, b) => a + b, 0) / Math.max(1, visages.length);
  verifier('Les battus laissent la place', buts >= 14 && jambes <= 1 && colle <= 1, `${buts} buts ; un battu dans les jambes du buteur après 1,2 s : ${jambes} fois (1 au plus) ; collé derrière lui dans l'image plus de 0,7 s : ${colle} fois (1 au plus)`);
  verifier('Le second plan', v > 0.65 && larges >= 0.6 * visages.length && sans <= 3, `${(100 * v).toFixed(0)} % des visages tournés vers la caméra (65 au moins) ; le plan large trouve sa place ${larges} fois sur ${visages.length + sans} ; pas de second plan ${sans} fois (3 au plus)`);
}

function jeu() {
  // ── une intention vide ne garde rien ──
  {
    const neuve = intentionVide(), usee = intentionVide(Object.fromEntries(Object.keys(neuve).map((k) => [k, 7]))), reste = Object.keys(neuve).filter((k) => usee[k] !== neuve[k]);
    verifier('Une intention vide', !reste.length && 'v' in neuve && 'tourne' in neuve, reste.length ? `garde ${reste.join(', ')}` : `${Object.keys(neuve).length} champs remis à zéro, dont l'allure et le cap imposés`);
  }
  battus();
  // ── les fêtes à deux, à trois, à quatre ──
  for (const [nom, plancher, dit] of [['porte', 0.8, 'il saute dans ses bras'], ['surLeDos', 0.6, 'il grimpe sur son dos'], ['cireur', 0.8, 'il lui cire la chaussure'], ['photo', 0.8, 'la photo']] as const) {
    let vus = 0, faites = 0; const ecarts: number[] = [], pasLoin: string[] = [], tourne: number[] = []; let marche = 0;
    // (30/12 : dix-huit buts au lieu de neuf, mêmes bornes. « surLeDos » se fait 78 fois sur 100, sur 54 buts : neuf buts passaient la borne de 60 au hasard, 5 sur 9)
    for (let graine = 1; graine <= 18; graine++) {
      const m = but(graine, nom); let F: Any = null, prevue = false, geste = false; const la = new Map<number, number>(), ici = new Map<number, number>();
      for (let k = 0; k < 120 * 9; k++) {
        pas(m, [null, null]); m.evts.length = 0; if (m.fete) F = m.fete; if (m.phase === 'engagement') break;
        if (!F) continue; if (F.nom === nom) prevue = true; const B = m.joueurs[F.j]; if (B.g?.type === 'fete') geste = true;
        if (F.etape === 3 && F.nom === nom && Math.abs(F.tE - 1.2) < 0.005 && !F.duo) tourne.push(Math.abs(angle(B.cap - F.hf)));
        // (30/12 : à sa place une seconde et demie d'affilée ; celui dont la place bouge d'un mètre y retourne au pas, et y arrive comme la première fois)
        for (const C of F.copains ?? []) if (!C.la) la.delete(C.i); else { la.set(C.i, (la.get(C.i) ?? 0) + 1); const o = m.joueurs[C.i]; if (o.mode === 'loco' && (la.get(C.i) ?? 0) > 180 && H(o.v.x, o.v.z) > 0.3) { if (marche++ % 40 === 0) pasLoin.push(`graine ${graine}, ${F.t.toFixed(2)} s : ${qui(m, C.i)} avance encore à ${H(o.v.x, o.v.z).toFixed(2)} m/s`); } if (C.suit) ici.set(C.i, H(o.p.x - C.suit.x, o.p.z - C.suit.z)); }
      }
      if (!prevue) continue; // (personne pour la faire de ce côté du terrain : la fête est tirée parmi les autres)
      vus++; if (F.nom === nom && geste) faites++; else pasLoin.push(`graine ${graine} : ${F?.nom}`);
      if (F.nom === nom && !F.duo) ecarts.push(...ici.values());
    }
    ecarts.sort((a, b) => a - b); const loin = ecarts[Math.floor(ecarts.length * 0.9)] ?? 0, tors = Math.max(0, ...tourne) * 57.3;
    verifier(`${nom} : ${dit}`, vus >= 5 && faites / vus >= plancher && loin < 0.08 && !marche && tors < 12,
      `${faites} fois sur ${vus} (${Math.round(plancher * 100)} % au moins)${ecarts.length ? ` ; les copains à ${cm(loin)} cm de leur place, neuf sur dix (8 au plus)` : ''}${tourne.length ? ` ; le buteur à ${tors.toFixed(0)}° de la caméra au plus (12)` : ''} ; ${marche} instants au pas une fois arrivés (0)`);
    if (detail) for (const l of pasLoin) console.log(`       ${l}`);
  }
}

// ── de vrais corps : le tronc comme une suite d'ellipses (des capsules grossiraient un bras posé sur une épaule), le reste en capsules ──
const COUPE = [[0, 0.165, 0.12], [0.2, 0.15, 0.108], [0.45, 0.165, 0.122], [0.7, 0.178, 0.125], [0.86, 0.172, 0.1], [0.96, 0.1, 0.075], [1.04, 0.062, 0.062], [1.12, 0.055, 0.055]];
const coupe = (h: number) => { const i = Math.max(1, COUPE.findIndex((c) => h < c[0])), p = COUPE[i - 1], q = COUPE[i], k = Math.min(1, Math.max(0, (h - p[0]) / (q[0] - p[0]))); return [p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; };
const BRAS = [['arm', 'forearm', 0.045], ['forearm', 'hand', 0.036]] as const, JAMBES = [['upleg', 'leg', 0.075], ['leg', 'foot', 0.055]] as const; // (29/12 : le mollet du nouveau corps, plus plein de 5 mm, fil corps abb90f24 ; la cuisse n'a pas bougé)
type V3 = number[]; const moins = (a: V3, b: V3) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], sc = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** De combien (m) le morceau de bras a-b, de rayon r, est dans le tronc de P. */
function dansTronc(a: V3, b: V3, r: number, P: Any) {
  const bas = place(P, 'hips'), h = moins(place(P, 'neck'), bas), L = H(...h), up = h.map((x) => x / L);
  let la = moins(place(P, 'leftarm'), place(P, 'rightarm')); const q = sc(la, up); la = la.map((x, i) => x - q * up[i]); const n = H(...la); la = la.map((x) => x / n);
  const av = [la[1] * up[2] - la[2] * up[1], la[2] * up[0] - la[0] * up[2], la[0] * up[1] - la[1] * up[0]]; let pire = -9;
  for (let k = 0; k <= 8; k++) {
    const w = moins(a.map((x, i) => x + ((b[i] - x) * k) / 8), bas), t = sc(w, up) / L; if (t < -0.05 || t > 1.1) continue;
    const [large, epais] = coupe(t), x = sc(w, la), z = sc(w, av), d = H(x, z), bord = d < 1e-4 ? epais : 1 / H(x / d / large, z / d / epais);
    pire = Math.max(pire, bord + r - d);
  }
  return pire;
}
/** De combien (m) deux segments épais se rentrent dedans. */
function dedans(a: V3, b: V3, r: number, c: V3, d: V3, s: number) {
  const u = moins(b, a), v = moins(d, c), w = moins(a, c), A = sc(u, u), B = sc(u, v), C = sc(v, v), D = sc(u, w), E = sc(v, w), den = A * C - B * B, borne = (x: number) => Math.min(1, Math.max(0, x));
  let k = den > 1e-9 ? borne((B * E - C * D) / den) : 0, t = (B * k + E) / C; if (t < 0) { t = 0; k = borne(-D / A); } else if (t > 1) { t = 1; k = borne((B - D) / A); }
  return r + s - H(...w.map((x, i) => x + u[i] * k - v[i] * t));
}

/** Ce qu'on voit du visage de P, juste devant lui : de 9 à 24 cm du milieu de sa tête, dans l'axe de ses yeux. */
function deFace(P: Any): [V3, V3] {
  const e = P.os.head.matrixWorld.elements, axe = (k: number) => { const n = H(e[k], e[k + 1], e[k + 2]); return [e[k] / n, e[k + 1] / n, e[k + 2] / n]; }, haut = axe(4), devant = axe(8), la = (d: number) => [0, 1, 2].map((i) => e[12 + i] + 0.09 * haut[i] + d * devant[i]);
  return [la(0.09), la(0.24)];
}

/** Le poing (ou la main) de A cache-t-il le visage de B à une caméra posée quelque part en face de lui, à 60° près ? Même s'il en est loin. */
function cache(A: Any, B: Any) {
  const [a, b] = deFace(B), f = moins(b, a), n = H(f[0], f[2]), cap = Math.atan2(f[0] / n, f[2] / n), visage = a.map((x, i) => x - (0.02 * f[i]) / 0.15);
  return ['left', 'right'].some((c) => {
    const co = place(A, `${c}forearm`), po = place(A, `${c}hand`), l = H(...moins(po, co)), bout = po.map((x, i) => x + (0.12 * (x - co[i])) / l);
    return [-60, -45, -30, -15, 0, 15, 30, 45, 60].some((v) => {
      const t = cap + v / 57.3, d = [Math.sin(t), 0.05, Math.cos(t)];
      return [0, 0.5, 1].some((k) => { const w = po.map((x, i) => x + (bout[i] - x) * k - visage[i]), z = sc(w, d); return z > 0 && H(...w.map((x, i) => x - z * d[i])) < 0.105; });
    });
  });
}

async function corps() {
  await charger();
  // ── les doigts ──
  {
    const lire = (signe: number) => {
      const P = creerPerso(); // (la main détendue : chaque phalange pliée de 22°, écrite avec l'un ou l'autre signe)
      for (const c of ['left', 'right']) for (const d of ['index', 'middle', 'ring', 'pinky']) for (let k = 1; k <= 3; k++) {
        const B = P.rig.bones, b = B.get(`${c}hand${d}${k}`), s = B.get(`${c}hand${d}${k + 1}`), axe = s.wp.clone().sub(b.wp).normalize().cross(new THREE.Vector3(0, -1, 0)).normalize().applyQuaternion(b.wq.clone().invert());
        b.obj.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axe, 22 / 57.3)); const q = b.obj.quaternion; if (signe < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      }
      P.racine.updateMatrixWorld(true); const D = creerDoigts(P), B = P.rig.bones; let dos = -9, plie = 0; for (const M of D.etat) for (const o of M.os) plie = Math.max(plie, Math.abs(o.plie));
      ['left', 'right'].forEach((c, i) => { for (const f of [0.25, 0.5, 0.75, 1]) { D.vers(i, f, 0, 0); P.racine.updateMatrixWorld(true);
        const M = B.get(`${c}hand`), o = new THREE.Vector3(), q = new THREE.Quaternion(); M.obj.matrixWorld.decompose(o, q, new THREE.Vector3());
        for (const d of ['index', 'middle', 'ring', 'pinky']) { const b = new THREE.Vector3().setFromMatrixPosition(B.get(`${c}hand${d}4`).obj.matrixWorld).sub(o).applyQuaternion(q.invert()).applyQuaternion(M.wq); q.invert(); dos = Math.max(dos, b.y); } } });
      return { dos, plie: plie * 57.3 };
    };
    const A = lire(1), B = lire(-1);
    verifier('Une main qui se ferme', A.dos < 0.004 && B.dos < 0.004 && Math.max(A.plie, B.plie) < 90, `le bout des doigts au plus près du dos de la main : ${cm(-A.dos)} et ${cm(-B.dos)} cm du côté de la paume, selon le signe de la pose (avant : 6 cm du mauvais côté) ; au repos, pliés de ${Math.max(A.plie, B.plie).toFixed(0)}° au plus`);
  }
  // ── l'accolade à quatre ──
  const N = { images: 0, tronc: 0, jambe: 0, pireT: 0, pireJ: 0, glisse: 0, fetes: 0, la: 0, visage: 0, soi: 0, poing: 0, serre: 0 }, cas: string[] = [], voile: string[] = [], soi: string[] = [];
  const articulations = creerArticulations(), T = { n: 0, poignet: 0, bras: 0, pireP: 0, pireB: 0 }, tordus: { e: number; ou: string }[] = []; // (26/12) les bras, dans la mêlée
  // (26/12 : douze fêtes, pas quatre, une seule faisait pencher le compte ; 30/12 : douze buts différents, et non plus quatre joués trois fois : quand
  // l'un des quatre tombait loin des copains, un quart des images manquait)
  // (30/12, le soir : trente-six buts ; sur douze, un seul saut où deux cuisses se touchent faisait échouer le contrôle, les limites n'ont pas bougé)
  for (let graine = 1; graine <= 36; graine++) {
    const nom = (['volte', 'ciel', 'rage'] as const)[graine % 3];
    const m = but(graine, nom), e = graine % 4 < 2 ? 0 : 1, eux = m.joueurs.filter((o: Any) => o.e === e && !o.gardien && !o.absent).map((o: Any) => o.i), avant = new Map<string, V3>(), chemin = new Map<string, number>();
    let vu = false;
    filmer(m, 8.4, eux, ({ m: M, persos, anims }) => {
      const F = M.fete; if (!F || F.nom !== nom || F.etape < 2) return; const G = [F.j, ...F.copains.filter((C: Any) => C.la).map((C: Any) => C.i)]; if (G.length < 3) return; vu = true; N.images++; N.la = Math.max(N.la, G.length);
      const saute = F.saute != null && F.t - F.saute > 0.6; let masque = '', sien = '';
      /** Une main ou un avant-bras de a, à moins de 9 cm de ce qu'on voit du visage de b. */
      const devant = (a: number, b: number) => ['left', 'right'].some((c) => { const co = place(persos[a], `${c}forearm`), po = place(persos[a], `${c}hand`), n = H(...moins(po, co)); return dedans(a === b ? co.map((x, i) => (x + po[i]) / 2) : co, po.map((x, i) => x + (0.13 * (x - co[i])) / n), 0.09, ...deFace(persos[b]), 0) > 0; }); // (chez soi : à partir du milieu de l'avant-bras)
      for (const a of G) if (a !== F.j && devant(a, a)) sien = `${nom} ${graine}, ${F.t.toFixed(2)} s : ${qui(M, a)}, ${M.joueurs[a].humeur?.nom ?? '-'}`;
      for (const a of G) for (const b of G) {
        if (a === b) continue;
        if (devant(a, b)) masque = `${nom} ${graine}, ${F.t.toFixed(2)} s : ${qui(M, a)} devant le visage de ${qui(M, b)}`;
        for (let i = 0; i < 2; i++) { const c = i ? 'right' : 'left', tenu = anims[a].tientQui?.(i) === persos[b];
          if (!tenu) for (const [x, y, r] of BRAS) { const d = dansTronc(place(persos[a], c + x), place(persos[a], c + y), r, persos[b]); if (d > N.pireT) N.pireT = d; if (d > 0.05) { N.tronc++; cas.push(`${nom} ${graine}, ${F.t.toFixed(2)} s : le ${x === 'arm' ? 'bras' : 'avant-bras'} ${i ? 'droit' : 'gauche'} de ${qui(M, a)} dans ${qui(M, b)}, ${cm(d)} cm`); } } }
        if (saute && a < b) for (const c of ['left', 'right']) for (const d of ['left', 'right']) for (const [x, y, r] of JAMBES) for (const [z, w, s] of JAMBES) { const q = dedans(place(persos[a], c + x), place(persos[a], c + y), r, place(persos[b], d + z), place(persos[b], d + w), s); if (q > N.pireJ) N.pireJ = q; if (q > 0.05) N.jambe++; }
      }
      if (masque) { N.visage++; voile.push(masque); }
      if (sien) { N.soi++; soi.push(sien); }
      for (const a of G) {
        const A = articulations(persos[a]), note = (e: number, max: number, quoi: string) => { if (e <= max) return 0; tordus.push({ e, ou: `${nom} ${graine}, ${F.t.toFixed(2)} s : ${quoi} de ${qui(M, a)}` }); return 1; }; // (ce qui n'est pas un nombre compte aussi)
        for (let i = 0; i < 2; i++) { const o = i ? 'droit' : 'gauche'; T.n++; T.pireP = Math.max(T.pireP, A.poignets[i]); T.pireB = Math.max(T.pireB, A.bras[i]); T.poignet += note(A.poignets[i], 75, `le poignet ${o}`); T.bras += note(A.bras[i], 110, `le bras ${o}`); }
      }
      // (celui qui le tient par le côté et lève le poing : l'autre main, loin de lui, mais entre ses yeux et la caméra)
      for (const C of F.copains) if (C.la && M.joueurs[C.i].humeur?.nom === 'accolade') { N.serre++; if (cache(persos[C.i], persos[F.j])) N.poing++; }
      // (un pied au sol qui avance sans que le corps marche ; 30/12 : chaque fois qu'il se pose, et non plus tous ses appuis bout à bout, 20 cm au plus)
      for (const a of G) for (const c of ['left', 'right']) { const cle = `${a}${c}`, p = place(persos[a], `${c}toebase`), q = avant.get(cle), o = M.joueurs[a]; if (q && p[1] < 0.036 && q[1] < 0.036 && H(o.v.x, o.v.z) < 0.05) { const d = (chemin.get(cle) ?? 0) + H(p[0] - q[0], p[2] - q[2]); chemin.set(cle, d); N.glisse = Math.max(N.glisse, d); } else chemin.delete(cle); avant.set(cle, p); }
    });
    if (vu) N.fetes++;
  }
  verifier("L'accolade à quatre", N.fetes >= 3 && N.la >= 4 && N.tronc / N.images < 0.35 && N.jambe / N.images < 0.05 && N.glisse < 0.1,
    `${N.fetes} fêtes, ${N.images} images ; un bras dans un tronc qu'il ne tient pas de plus de 5 cm : ${N.tronc} fois (35 pour cent images au plus), pire ${cm(N.pireT)} cm ; une jambe dans une autre une fois qu'ils sautent : ${N.jambe} fois (5 pour cent au plus), pire ${cm(N.pireJ)} cm ; un pied posé glisse de ${cm(N.glisse)} cm au plus (10)`);
  if (detail) for (const l of cas.filter((_, i) => i % 9 === 0).slice(0, 14)) console.log(`       ${l}`);
  // (26/12 : dans ces fêtes serrées, un avant-bras barrait la bouche du voisin, tout contre lui)
  verifier('Les visages dégagés', N.visage / N.images <= 0.06, `une main ou un avant-bras devant le visage d'un copain, à moins de 24 cm : ${N.visage} images sur ${N.images} (6 pour cent au plus ; 75 avant)`);
  if (detail) for (const l of voile.filter((_, i) => i % 5 === 0).slice(0, 14)) console.log(`       ${l}`);
  // (26/12, vu sur un film : celui qui saute au cou du buteur par derrière avait la main sur sa propre bouche)
  verifier('Sa propre main', N.soi / N.images <= 0.1, `un copain qui a sa main ou son avant-bras devant son propre visage : ${N.soi} images sur ${N.images} (10 pour cent au plus ; 494 avant)`);
  if (detail) for (const l of soi.filter((_, i) => i % 5 === 0).slice(0, 14)) console.log(`       ${l}`);
  verifier('Des bras possibles', T.n > 3000 && T.poignet / T.n <= 0.01 && T.bras / T.n <= 0.01, `dans la mêlée, un poignet cassé à plus de 75° : ${((100 * T.poignet) / T.n).toFixed(2)} % (1 au plus ; 25 avant), pire ${T.pireP.toFixed(0)}° ; un bras vrillé de plus de 110° à l'épaule : ${((100 * T.bras) / T.n).toFixed(2)} % (1 au plus ; 2,4 avant), pire ${T.pireB.toFixed(0)}°`);
  if (detail) for (const l of tordus.sort((x, y) => y.e - x.e).filter((_, i) => i % 9 === 0).slice(0, 10)) console.log(`       ${l.e.toFixed(0)}° ${l.ou}`);
  verifier('Le poing levé', N.serre > 100 && N.poing / N.serre <= 0.06, `celui qui serre le buteur par le côté : son poing entre les yeux du buteur et une caméra en face de lui, ${N.poing} images sur ${N.serre} (6 pour cent au plus ; 33 avant)`);
}

/** Une faute au hasard du terrain, celui qui l'a reçue couché ; puis le jeu, jusqu'au plan (ou rien, s'il ne vient pas). */
function fauche(g: number) {
  const m = creerMonde({ graine: g, duree: 90, humains: [true, false], aides: [1, 0], terrain: ['salle', 'hippodrome', 'futsal', 'plage'][g % 4] }); demarrer(m, { intro: false }); m.controleFixe = [4, null];
  for (let k = 0; k < 360 || m.phase !== 'jeu' || m.hors || m.arret || m.avantage; k++) { pas(m, null); m.evts.length = 0; }
  const V = m.joueurs[g % 2 ? 6 : 7], F = m.joueurs[g % 3 ? 4 : 3], x = ((g * 37) % 13) - 6, z = ((g * 53) % 19) - 9, b = m.balle;
  Object.assign(V.p, { x, z }); Object.assign(F.p, { x: x + 0.6, z: z + 0.5 }); for (const j of [V, F]) j.v.x = j.v.z = 0;
  Object.assign(b.p, { x: x + 0.3, y: 0.11, z: z + 0.3 }); b.v.x = b.v.y = b.v.z = 0; Object.assign(b, { garde: null, tir: null, possesseur: V.i, dernier: V.i });
  if (!faute(m, F, V, 'tacle')) return m;
  tomber(V, 'croc'); b.dernier = b.possesseur = F.i;
  for (let k = 0; k < 120 * 6 && !m.coupe; k++) { pas(m, null); m.evts.length = 0; }
  return m;
}
/** La semelle de chaque pied : l'os, son repère au repos, l'avant, l'épaisseur sous la cheville, le talon et la pointe (m ; comme jeu-banc-anim.ts). */
const SEMELLES = new WeakMap<Any, Any[]>();
function semelles(P: Any) {
  let L = SEMELLES.get(P); if (L) return L;
  const S = P.corps.scale.x, sol = (P.rig.ground ?? 0) * S;
  L = ['left', 'right'].map((c) => { const A = P.rig.bones.get(`${c}foot`), T = P.rig.bones.get(`${c}toebase`), dx = (T.wp.x - A.wp.x) * S, dz = (T.wp.z - A.wp.z) * S, long = H(dx, dz); return { os: A.obj, inv: A.wq.clone().invert(), f: new THREE.Vector3(dx / long, 0, dz / long), h: Math.max(0.05, A.wp.y * S - sol), bouts: [-0.48 * long, 1.03 * long] }; });
  SEMELLES.set(P, L); return L;
}
/** (31/12) La main tendue, sur de vrais corps : douze fautes, sur les quatre terrains, des deux côtés. */
function mainTendue() {
  const R: Any = { hips: 0.1, head: 0.06, leftarm: 0.05, rightarm: 0.05, leftforearm: 0.04, rightforearm: 0.04, lefthand: 0.02, righthand: 0.02, leftleg: 0.05, rightleg: 0.05 };
  for (const c of ['left', 'right']) for (const n of ['thumb', 'index', 'middle', 'ring', 'pinky']) R[`${c}hand${n}4`] = 0.008;
  const OS = ['spine', 'neck', 'head', 'leftarm', 'rightarm', 'leftforearm', 'rightforearm', 'lefthand', 'righthand', 'leftupleg', 'rightupleg', 'leftleg', 'rightleg', 'leftfoot', 'rightfoot'];
  const art = creerArticulations(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion();
  const W: Any = {}, voir = (quoi: string, v: number, ou: string) => { if (!(v <= (W[quoi]?.v ?? -9))) W[quoi] = { v, ou }; }; let vues = 0, cotes = 0, jouees = 0, horloge = 0, pres = 9, places = 9;
  for (let g = 1; g <= 12; g++) {
    const m = fauche(g), C = m.coupe; if (C?.genre !== 'main') continue;
    vues++; const c = m.joueurs[C.j].g.donnees.c, O = c > 0 ? 'right' : 'left', t0 = m.t, reste = m.reste, avant = new Map<string, THREE.Quaternion>(); cotes |= c > 0 ? 1 : 2; let compte = reste;
    filmer(m, MAIN.avant + MAIN.plan, [C.j, C.avec], ({ m: M, persos }) => {
      const t = M.t - t0; if (!M.coupe || t < MAIN.avant - 0.05) return; const V = persos[C.j], F = persos[C.avec]; compte = M.reste;
      const paume = (P: Any) => { const x = place(P, `${O}hand`), y = place(P, `${O}handmiddle1`); return x.map((u, i) => (u + y[i]) / 2); };
      if (t > 1.08 && t < 2.25) voir('mains', H(...moins(paume(V), paume(F))), `${g}, ${t.toFixed(2)} s`);
      for (const [nom, P] of [['celui qui se relève', V], ["celui qui l'aide", F]] as [string, Any][]) {
        const ou = `${g}, ${t.toFixed(2)} s, ${nom}`;
        for (const k in R) if (P.os[k]) voir('herbe', R[k] - P.os[k].getWorldPosition(a).y, `${ou}, ${k}`);
        for (const S of semelles(P)) { S.os.getWorldPosition(a); S.os.getWorldQuaternion(q).multiply(S.inv); for (const l of S.bouts) voir('herbe', -b.copy(S.f).multiplyScalar(l).setY(-S.h).applyQuaternion(q).add(a).y, `${ou}, semelle`); }
        for (const k of OS) { const o = P.os[k].quaternion, z = avant.get(nom + k); if (z) voir('saut', o.angleTo(z) * 57.3, `${ou}, ${k}`); avant.set(nom + k, (z ?? new THREE.Quaternion()).copy(o)); }
        const A = art(P); for (let i = 0; i < 2; i++) { voir('poignet', A.poignets[i], ou); voir('bras', A.bras[i], ou); }
      }
      // (les deux mains qui se tiennent se touchent : le reste, non)
      const SV = segments(V), SF = segments(F); for (let i = 0; i < SV.length; i++) for (let j = 0; j < SF.length; j++) if (i < 11 || j < 11) voir('corps', entre(SV, i, SF, j), `${g}, ${t.toFixed(2)} s : ${NOMS[i]} dans ${NOMS[j]}`);
      const X = M.joueurs[C.j].p, Y = M.joueurs[C.avec].p; for (const o of M.joueurs) if (o.i !== C.j && o.i !== C.avec && !o.absent) {
        pres = Math.min(pres, H(o.p.x - (X.x + Y.x) / 2, o.p.z - (X.z + Y.z) / 2));
        const ux = (C.fx - C.cx) / MAIN.d, uz = (C.fz - C.cz) / MAIN.d, u = (o.p.x - C.cx) * ux + (o.p.z - C.cz) * uz; if (u > 0.3 && u < MAIN.d) places = Math.min(places, Math.abs((o.p.x - C.cx) * uz - (o.p.z - C.cz) * ux) / u);
      }
    });
    horloge = Math.max(horloge, Math.abs(reste - compte));
    let joue = false; for (let k = 0; k < 120 * 12 && !joue; k++) { pas(m, null); m.evts.length = 0; joue = !m.arret && !m.coupe && m.phase === 'jeu'; } if (joue) jouees++;
  }
  const n = (k: string) => W[k]?.v ?? 99, dit = (k: string, u = 1) => `${(n(k) * u).toFixed(1)} (${W[k]?.ou})`;
  verifier('La main tendue', vues >= 7 && cotes === 3 && n('mains') < 0.1 && n('herbe') < 0.015 && n('corps') < 0.05 && n('saut') < 25 && n('poignet') <= 75 && n('bras') <= 110,
    `${vues} fois sur douze fautes (7 au moins), des deux côtés ; les deux paumes à ${cm(n('mains'))} cm au plus l'une de l'autre tant qu'elles se tiennent (10) ; ${cm(Math.max(0, n('herbe')))} cm sous l'herbe (1,5) ; l'un dans l'autre de ${cm(n('corps'))} cm (5) ; une articulation tourne de ${n('saut').toFixed(0)}° au plus par image (25) ; un poignet plié de ${n('poignet').toFixed(0)}° (75), un bras vrillé de ${n('bras').toFixed(0)}° (110)`);
  if (detail) for (const k of ['mains', 'herbe', 'corps', 'saut', 'poignet', 'bras']) { const deg = k === 'saut' || k === 'poignet' || k === 'bras'; console.log(`       ${k} : ${dit(k, deg ? 1 : 100)} ${deg ? '°' : 'cm'}`); }
  verifier('Seuls à l\'image, puis le coup franc', jouees === vues && horloge < 0.02 && pres > 1.6 && places > 0.5, `le coup franc joué ${jouees} fois sur ${vues} ; l'horloge du match avance de ${horloge.toFixed(2)} s pendant le plan (0) ; le plus proche des autres à ${pres.toFixed(1)} m (1,6 au moins), et devant eux, à ${places > 8 ? 'personne' : `${places.toFixed(2)} m du milieu de l'image par mètre devant la caméra`} (0,5 au moins)`);
}

async function principal() {
  if (partie !== 'corps') jeu();
  if (partie !== 'jeu') { await corps(); mainTendue(); }
  else if (process.argv.includes('--main')) { await charger(); mainTendue(); }
  console.log(echecs ? `${echecs} échec(s)` : 'tout est bon');
  process.exit(echecs ? 1 : 0);
}
void principal();
