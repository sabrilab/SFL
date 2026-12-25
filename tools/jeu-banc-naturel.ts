// Le banc de ce qui ne faisait pas naturel (25/12, lot 31, Bola : « regarde un peu tout ce qui est fait par naturel dans le jeu […] s'il manque
// des trucs à régler »), sans navigateur ni rendu : la simulation seule. Ce qu'on a vu en jouant de vrais matchs au pouce, au format téléphone :
//
//   · le gardien laisse la balle à son défenseur devant le but : il se décale, il n'est plus sur ses talons, et ne se baisse pas sur la passe ;
//   · le gardien d'en face a la balle dans les mains : celui qu'on tient, même poussé droit sur elle, le laisse relancer ;
//   · un corner : le tireur va droit au ballon, même si un adversaire est sur son chemin, et contourne la caméra d'un gros plan ;
//   · un tacle debout gagné : celui qui vient de perdre la balle ne la reprend pas aussitôt, et les deux corps se séparent ;
//   · deux joueurs ne courent pas collés l'un à l'autre, loin de la balle, sans rien se disputer.
//
//   npx tsx tools/jeu-banc-naturel.ts                 environ 60 s
//   npx tsx tools/jeu-banc-naturel.ts --graines=1,2   les graines des matchs (1, 7, 13 et 21 par défaut)
import fs from 'node:fs';
import path from 'node:path';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import { intentionVide, pasIA } from '../src/lib/jeu/sim/ia.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { creerMonde, demarrer, pas }: Any = Mon;
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const graines = (process.argv.find((a) => a.startsWith('--graines='))?.slice(10) ?? '1,7,13,21').split(',').map(Number);
Clp.chargerMesures(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/mesures.pak')));
const H = Math.hypot, DT = 1 / 120, f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '—'), pct = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0} %`;
const quantile = (t: number[], p: number) => { const s = [...t].sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))] : NaN; };
let echecs = 0;
function verifier(nom: string, ok: boolean, dit: string) { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${dit}`); if (!ok) echecs++; }
const loinDe = (a: Any, b: Any) => H(a.p.x - b.p.x, a.p.z - b.p.z);
const placer = (j: Any, x: number, z: number, cap: number, vx = 0, vz = 0) => { j.p.x = x; j.p.z = z; j.cap = cap; j.v.x = vx; j.v.z = vz; };
const lancer = (b: Any, x: number, y: number, z: number, vx: number, vy: number, vz: number) => { b.p.x = x; b.p.y = y; b.p.z = z; b.v.x = vx; b.v.y = vy; b.v.z = vz; b.possesseur = b.recepteur = b.garde = b.tir = null; };
function scene(graine: number, humain: boolean, presents?: number[]) {
  const m: Any = creerMonde({ graine, duree: 60, presents, humains: [humain, false], aides: [humain ? 1 : 0, 0] }); demarrer(m, { intro: false });
  m.phase = 'jeu'; m.phaseT = 0; return m;
}
/** Le pouce : le stick poussé à fond vers (dx, dz). */
const pousse = (dx: number, dz: number) => { const d = H(dx, dz) || 1, it: Any = intentionVide({}); it.dx = dx / d; it.dz = dz / d; it.allure = it.stickHumain = 1; return it; };

// ── la passe en retrait au défenseur, à deux pas de son but : le gardien se décale ──
{
  const pres: number[] = [];
  for (const s of [1, -1]) for (let g = 1; g <= 10; g++) {
    const m = scene(300 + g, false, [0, 2, 3, 4, 6, 7]), J = m.joueurs, X = s * (1.1 + 0.2 * (g % 5)), Z = 13.2 - 0.25 * (g % 3), x0 = s * 6.2, z0 = 8.6 - 0.4 * (g % 4), L = H(X - x0, Z - z0), ux = (X - x0) / L, uz = (Z - z0) / L;
    placer(J[2], X, Z, Math.atan2(-ux, -uz)); placer(J[3], x0, z0, Math.atan2(ux, uz)); placer(J[0], 0.35 * s, 14.1, Math.PI); placer(J[4], -s * 5, 3, Math.PI);
    placer(J[6], X - s * 1.5, Z - 6.5, 0, 0, 3); placer(J[7], x0 - s, z0 - 3, 0, 0, 2.5);
    lancer(m.balle, x0 + ux * 0.9, 0.11, z0 + uz * 0.9, ux * 9.5, 0, uz * 9.5); m.balle.dernier = 3; m.balle.dernierT = m.t; m.balle.recepteur = 2;
    let d = 9; for (let k = 0; k < 288; k++) { pas(m, [null, null]); m.evts.length = 0; const q = m.balle.possesseur ?? m.balle.recepteur; if (q === 2) d = Math.min(d, loinDe(J[0], J[2])); }
    pres.push(d);
  }
  verifier('Le gardien laisse la balle à son défenseur', quantile(pres, 0.1) >= 1.2, `${pres.length} passes en retrait devant le but : au plus près de lui ${f2(quantile(pres, 0.5))} m, 1 sur 10 à moins de ${f2(quantile(pres, 0.1))}`);
  // la même, forte et droit vers le but : ce n'est pas une balle détournée, il ne se baisse pas dessus ; et elle n'entre pas
  let baisse = 0, buts = 0; const n = 30;
  for (let g = 1; g <= n; g++) {
    const m = scene(900 + g, false, [0, 1, 2, 4, 6, 7]), J = m.joueurs, s = g % 2 ? 1 : -1, X = s * (0.4 + 0.25 * (g % 5)), Z = 13.7 - 0.2 * (g % 4), x0 = s * (2.6 - 0.9 * (g % 6)), z0 = 7 - 0.4 * (g % 3), L = H(X - x0, Z - z0), ux = (X - x0) / L, uz = (Z - z0) / L, v = 7.5 + 1.1 * (g % 4);
    placer(J[2], X, Z, Math.atan2(-ux, -uz)); placer(J[1], x0 - ux, z0 - uz, Math.atan2(ux, uz)); placer(J[0], 0.4 * s * ((g % 3) - 1), 14, Math.PI); placer(J[4], -s * 5, 3, Math.PI); placer(J[6], x0 - 2 * s, z0 - 2, 0, 0, 2.5); placer(J[7], s * 4, 9, 0, -s, 1);
    lancer(m.balle, x0, 0.11, z0, ux * v, 0, uz * v); m.balle.dernier = 1; m.balle.dernierT = m.t; m.balle.recepteur = 2;
    let vu = false; for (let k = 0; k < 300 && m.phase === 'jeu'; k++) { pas(m, [null, null]); buts += m.evts.filter((e: Any) => e.type === 'but').length; m.evts.length = 0; const q = m.balle.possesseur ?? m.balle.recepteur; if (q === 2 && J[0].g) vu = true; }
    if (vu) baisse++;
  }
  verifier('Une passe à son défenseur n\'est pas un tir', baisse <= 0.05 * n && buts === 0, `${n} passes fortes vers le but : il se baisse dessus ${baisse} fois ; ${buts} dans son propre but`);
}

// ── le gardien d'en face a la balle dans les mains, le stick est poussé droit sur elle ──
{
  const pres: number[] = []; let parties = 0;
  for (let g = 1; g <= 8; g++) {
    const m = scene(500 + g, true), J = m.joueurs, b = m.balle, s = g % 2 ? 1 : -1; m.controle[0] = 2;
    const P = [[0, 13.5], [-4.5, -4], [s * (3.2 + 0.3 * (g % 3)), -10.2 + 0.4 * (g % 4)], [5.5, -3], [0.5, 2.5], [0.2 * s, -13.7], [-5, -6.5], [5.8, -7.5], [-1, -1.5], [2.5, 3.5]];
    P.forEach(([x, z], i) => placer(J[i], x, z, i < 5 ? Math.PI : 0)); J[2].v.x = -s * 3; J[2].v.z = -3; J[2].cap = Math.atan2(-s, -1);
    lancer(b, J[5].p.x, 1.12, J[5].p.z + 0.3, 0, 0, 0); b.dernier = b.garde = 5; b.dernierT = m.t; J[5].tenue = { cle: 'poitrine', x: 0, y: 0, z: 0, t: 1 }; J[5].attente = 2.2;
    let d = 9; for (let k = 0; k < 480 && b.garde === 5; k++) { const j = J[m.controle[0]]; pas(m, [pousse(b.p.x - j.p.x, b.p.z - j.p.z), null]); m.evts.length = 0; if (b.garde === 5) d = Math.min(d, loinDe(J[m.controle[0]], J[5])); }
    if (b.garde == null) parties++; pres.push(d);
  }
  verifier('Le gardien d\'en face relance en paix', Math.min(...pres) >= 1.6 && parties === pres.length, `${pres.length} fois, le pouce poussé droit sur lui : jamais à moins de ${f2(Math.min(...pres))} m ; il relance ${parties} fois sur ${pres.length}`);
}

// ── le corner : la balle sort, le tireur est à trois mètres, un adversaire juste devant lui ──
{
  const chemin: number[] = [], attente: number[] = [];
  for (let g = 1; g <= 12; g++) {
    const m = scene(400 + g, false), J = m.joueurs;
    const P = [[1.4, 13.5], [-0.4, 9.5], [2.3, 6.6], [-3.3, 2.4], [5.6, 12.3], [0.3, -12.6], [1.6, 9.6], [-5.5, 7.7], [5.2, 11.4], [6.1, 4.1]];
    P.forEach(([x, z], i) => placer(J[i], x + 0.12 * (((g * (i + 1)) % 5) - 2), z + 0.1 * (((g * (i + 3)) % 5) - 2), i < 5 ? Math.PI : 0)); J[4].v.x = 1.6; J[4].v.z = 1.4; J[4].cap = 0.85; J[8].v.x = J[8].v.z = 1; J[8].cap = 0.8;
    lancer(m.balle, 6.4, 0.3, 14.1, 5, 1, 5); m.balle.dernier = 4; m.balle.dernierT = m.t;
    let A: Any = null, x = 0, z = 0, l = 0, d0 = 0, t0 = 0;
    for (let k = 0; k < 1200 && A?.pret == null; k++) {
      pas(m, [null, null]); m.evts.length = 0; if (!m.arret) continue; const T = J[m.arret.tireur];
      if (!A) { A = m.arret; d0 = H(T.p.x - A.x, T.p.z - A.z); t0 = m.t; } else l += H(T.p.x - x, T.p.z - z);
      x = T.p.x; z = T.p.z;
    }
    if (A?.genre === 'corner' && A.pret != null) { chemin.push(l - d0); attente.push(A.pret - t0); }
  }
  verifier('Le tireur va droit au ballon', chemin.length >= 10 && quantile(chemin, 0.9) <= 4 && quantile(attente, 0.9) <= 3.2, `${chemin.length} corners : il marche ${f2(quantile(chemin, 0.5))} m de plus que la distance au ballon (il passe derrière lui), 9 sur 10 moins de ${f2(quantile(chemin, 0.9))} ; prêt en ${f2(quantile(attente, 0.5))} s, 9 sur 10 en ${f2(quantile(attente, 0.9))}`);
}

// ── en match : les Noirs tenus par une main toute simple (elle court à la balle, et prend à moins de 1,3 m) ──
{
  const tacles: Any[] = [], colles: number[] = [], tireurs: number[] = []; let duree = 0, mains = 0, contre = 0;
  for (const g of graines) {
    const m: Any = creerMonde({ graine: g, duree: 150, humains: [true, false], aides: [1, 0] }); demarrer(m, { intro: false }); const b = m.balle, J = m.joueurs, E = new Map<number, Any>(); let T: Any = null, rep = 0, A: Any = null, tA = 0, vu = false;
    for (let i = 0; i < 260 * 120 && m.phase !== 'fin'; i++) {
      const j = J[m.controle[0]]; let it: Any = intentionVide({});
      if (!j.gardien && m.phase === 'jeu' && !m.hors && !m.arret) {
        pasIA(m, j); it = { ...j.int }; it.stickHumain = it.allure; const p = b.possesseur != null ? J[b.possesseur] : null, R = b.recepteur != null ? J[b.recepteur] : null;
        if (b.garde === 5) it = pousse(b.p.x - j.p.x, b.p.z - j.p.z);
        else if (p && p.e === 1 && !p.gardien) { const d = loinDe(p, j); it = pousse(p.p.x - j.p.x, p.p.z - j.p.z); it.sprint = d > 2.5 ? 1 : 0; if (d < 1.3 && m.t > rep) { rep = m.t + 0.5; it.action = { type: 'tacle', glisse: false, commande: 'recuperer' }; } }
        else if (!p && b.garde == null && b.p.y < 1.2 && (!R || R.e === 1) && H(b.p.x - j.p.x, b.p.z - j.p.z) < 4) { it = pousse(b.p.x + b.v.x * 0.2 - j.p.x, b.p.z + b.v.z * 0.2 - j.p.z); it.sprint = H(b.p.x - j.p.x, b.p.z - j.p.z) > 1.5 ? 1 : 0; }
      }
      const avant = b.possesseur; pas(m, [it, null]);
      for (const e of m.evts) if (e.type === 'tacleBalle' && e.debout && avant != null && J[avant].e !== J[e.j].e) { T = { t: m.t, j: e.j, p: avant, colle: 0, repris: false }; tacles.push(T); }
      m.evts.length = 0;
      if (T && (m.t - T.t > 1.2 || m.phase !== 'jeu' || m.hors || m.arret)) T = null;
      if (T) { if (loinDe(J[T.j], J[T.p]) < 0.72) T.colle += DT; if (b.possesseur === T.p && m.t - T.t < 0.8) T.repris = true; if (b.possesseur != null && b.possesseur !== T.j) T = null; }
      if (m.arret && m.arret !== A) { A = m.arret; tA = m.t; vu = false; } else if (A && m.arret === A && A.pret != null && !vu) { vu = true; if (A.genre === 'corner') tireurs.push(A.pret - tA); }
      if (m.phase !== 'jeu' || m.hors || m.arret) { E.clear(); continue; }
      duree += DT;
      if (b.garde != null) { const k = J[b.garde], q = J[m.controle[0]]; if (k.e === 1 && !q.gardien) { mains += DT; if (loinDe(k, q) < 0.9) contre += DT; } }
      for (let a = 1; a < 5; a++) for (let c = 6; c < 10; c++) {
        const p = J[a], q = J[c], loin = b.possesseur !== a && b.possesseur !== c && H(p.p.x - b.p.x, p.p.z - b.p.z) > 2.5 && H(q.p.x - b.p.x, q.p.z - b.p.z) > 2.5;
        const oui = loin && loinDe(p, q) < 0.8 && H(p.v.x, p.v.z) > 1.2 && H(q.v.x, q.v.z) > 1.2 && p.mode !== 'sol' && q.mode !== 'sol', k = a * 10 + c, x = E.get(k);
        if (oui) { if (x) { x.n++; x.vu = m.t; } else E.set(k, { n: 1, vu: m.t }); } else if (x && m.t - x.vu > 0.15) { if (x.n * DT > 0.7) colles.push(x.n * DT); E.delete(k); }
      }
    }
  }
  const n = tacles.length, repris = tacles.filter((t) => t.repris).length, M = graines.length;
  verifier('Le tacle debout gagné', n >= 12 && repris <= 0.05 * n + 1 && quantile(tacles.map((t) => t.colle), 0.5) <= 0.35, `${M} matchs, ${n} tacles : ${repris} fois la balle est reprise aussitôt par celui qui vient de la perdre ; les deux corps se touchent ${f2(quantile(tacles.map((t) => t.colle), 0.5))} s`);
  verifier('Personne ne court collé pour rien', colles.length <= 1.5 * M, `${f2(duree / 60)} min : ${colles.length} fois plus de 0,7 s, la plus longue ${f2(Math.max(0, ...colles))} s`);
  verifier('Contre le gardien qui tient la balle', mains > 5 && contre <= 0.08 * mains, `${f2(mains)} s le pouce poussé vers lui, ${pct(contre, mains)} à moins de 90 cm`);
  verifier('L\'attente au corner', tireurs.length > 0 && quantile(tireurs, 0.9) <= 4.2, `${tireurs.length} corners : prêt en ${f2(quantile(tireurs, 0.5))} s, 9 sur 10 en ${f2(quantile(tireurs, 0.9))}`);
}

if (echecs) { console.log(`\n${echecs} critère(s) manqué(s)`); process.exit(1); }
console.log('\nTous les critères du naturel sont tenus.');
