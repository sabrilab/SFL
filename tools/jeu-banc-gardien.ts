// Le banc du gardien (23/12, Bola : « une grosse passe sur le gardien ») : npx tsx tools/jeu-banc-gardien.ts [--long]
// Des frappes au hasard d'une graine, de 5 à 14 m, sur un gardien seul dans son but : ce qu'il arrête, ce qu'il laisse entrer, par quel
// geste, à combien ses gants sont de la balle quand elle les touche ; ses appuis avant la frappe ; le temps qu'il met à être debout.
import fs from 'node:fs';
import path from 'node:path';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Par from '../src/lib/jeu/sim/gardien-parades.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
(Clp as Any).chargerMesures(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'public/jeu/anims/mesures.pak')));
const { creerMonde, demarrer, pas }: Any = Mon;
const { corpsNeuf, corpsParade }: Any = Par;

let echecs = 0;
const verifier = (nom: string, ok: boolean, detail: string) => { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${detail}`); if (!ok) echecs++; };
const pc = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0} %`;
let g = 12345; const u = () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; };
const med = (T: number[]) => (T.length ? [...T].sort((a, b) => a - b)[T.length >> 1] : NaN);

/** Une frappe de (x, z) vers (tx, ty) dans le but des Blancs (z = -15), à v m/s ; ce qu'il en fait. */
function frappe(graine: number, d: number, a: number, tx: number, ty: number, v: number) {
  const m: Any = creerMonde({ graine, humains: [false, false], aides: [0, 0], presents: [4, 5] });
  demarrer(m, { intro: false });
  const k = m.joueurs[5], j = m.joueurs[4], b = m.balle, x = d * Math.sin(a), z = -15 + d * Math.cos(a);
  const poser = () => { j.p.x = x * 1.08; j.p.z = z + 0.7; j.v.x = j.v.z = 0; j.cap = Math.PI; b.p.x = x; b.p.y = 0.11; b.p.z = z; b.v.x = b.v.y = b.v.z = 0; b.w.x = b.w.y = b.w.z = 0; b.possesseur = 4; b.dernier = 4; b.dernierT = m.t; m.evts.length = 0; };
  for (let i = 0; i < 150; i++) { pas(m, [null, null]); poser(); }
  // (la vitesse qui l'y mène : la pesanteur et un peu d'air)
  const L = Math.hypot(tx - x, -15 - z), T = L / v * (1 + 0.012 * L);
  b.v.x = ((tx - x) / L) * v; b.v.z = ((-15 - z) / L) * v; b.v.y = (ty - 0.11) / T + 4.905 * T; if (ty < 0.3) b.v.y = 0.5;
  b.possesseur = null; b.tir = { e: 0, t0: m.t, j: 4 }; j.p.z = 6;
  const R: Any = { but: false, arret: false, capte: false, geste: 'rien', reagit: null, dist: null, debout: null, une: null, l: null }, t0 = m.t, x0 = k.p.x;
  let p0 = { ...b.p };
  for (let i = 0; i < 330; i++) {
    p0 = { ...b.p }; const D0 = k.g?.donnees?.parade, t = k.g?.t, kp = { ...k.p }, cap = k.cap;
    pas(m, [null, null]); j.p.z = 6; j.p.x = 5;
    if (R.reagit == null && (k.charge || k.g)) R.reagit = m.t - t0;
    if (R.geste === 'rien' && k.g?.donnees?.parade) { const D = k.g.donnees.parade; R.geste = k.g.type === 'battu' ? 'battu' : D.nom; R.une = D.une; R.l = D.L; R.T = D.T; }
    for (const e of m.evts) {
      if (e.type === 'but') { R.but ||= !R.capte && m.t - t0 < 1.2; }
      if ((e.type === 'parade' || (e.type === 'capte' && e.tir)) && !R.arret) {
        R.arret = true; R.capte = e.type === 'capte'; R.doigts = e.doigts;
        if (D0) { const o = corpsNeuf(); corpsParade(D0, t + 1 / 120, o); const s = Math.sin(cap), c = Math.cos(cap); let best = 9;
          for (const q of [o.mS, o.mO, o.m]) for (let w = 0; w <= 1; w += 0.1) { const X = kp.x + q.x * D0.c * c + q.z * s, Z = kp.z - q.x * D0.c * s + q.z * c; best = Math.min(best, Math.hypot(X - p0.x - (b.p.x - p0.x) * w, q.y - p0.y - (b.p.y - p0.y) * w, Z - p0.z - (b.p.z - p0.z) * w)); }
          R.dist = best; }
      }
    }
    m.evts.length = 0;
    if (R.geste !== 'rien' && R.debout == null && !k.g) R.debout = m.t - t0;
    if (R.but && i > 60) break;
  }
  R.dx = k.p.x - x0;
  return R;
}

const N = process.argv.includes('--long') ? 1200 : 420, T: Any[] = []; let dehors = 0;
for (let i = 0; i < N; i++) {
  const d = 5 + 9 * u(), a = (u() - 0.5) * 1.5, coin = u() < 0.55, tx = coin ? (u() < 0.5 ? -1 : 1) * (1.05 + 0.33 * u()) : (u() - 0.5) * 2, ty = u() < 0.45 ? 0.12 + 0.3 * u() : 0.4 + 1.4 * u(), v = 15 + 8 * u();
  const r = frappe(100 + i, d, a, tx, ty, v); if (!r.but && !r.arret) { dehors++; continue; } // (elle est passée à côté)
  T.push({ d, a, coin, tx, ty, v, ...r });
}
const bilan = (nom: string, F: Any[]) => console.log(`  ${nom.padEnd(26)} ${String(F.length).padStart(4)} tirs   arrêtés ${pc(F.filter((r) => !r.but).length, F.length).padStart(5)}   captés ${pc(F.filter((r) => r.capte).length, F.length).padStart(5)}`);
console.log(`  (${dehors} tirs hors du cadre, oubliés)`); bilan('tout', T); bilan('de 5 à 7 m', T.filter((r) => r.d < 7)); bilan('de 7 à 10 m', T.filter((r) => r.d >= 7 && r.d < 10)); bilan('de 10 à 14 m', T.filter((r) => r.d >= 10));
bilan('dans les coins', T.filter((r) => r.coin)); bilan('au milieu', T.filter((r) => !r.coin)); bilan('hauts (plus de 1,2 m)', T.filter((r) => r.ty > 1.2)); bilan('au ras du sol', T.filter((r) => r.ty < 0.42));
const G: Any = {}; for (const r of T) (G[r.geste + (r.une ? ' ' + r.une : '')] ??= []).push(r);
for (const n in G) { const F = G[n]; console.log(`  ${n.padEnd(14)} ${String(F.length).padStart(4)}   arrêtés ${pc(F.filter((r: Any) => !r.but).length, F.length).padStart(5)}   captés ${pc(F.filter((r: Any) => r.capte).length, F.length).padStart(5)}   debout à ${med(F.map((r: Any) => r.debout).filter(Boolean)).toFixed(2)} s   T ${med(F.map((r: Any) => r.T ?? 0)).toFixed(2)}`); }
const D = T.filter((r) => r.dist != null).map((r) => r.dist), A = T.filter((r) => r.arret);
verifier('il bouge vite', med(T.map((r) => r.reagit ?? 9)) < 0.2, `premier mouvement ${med(T.map((r) => r.reagit ?? 9)).toFixed(2)} s après la frappe (la moitié des tirs)`);
verifier('ses gants sont sur la balle', D.filter((x) => x < 0.3).length > 0.8 * A.length, `à moins de 30 cm d'un gant sur ${pc(D.filter((x) => x < 0.3).length, A.length)} des arrêts`);
verifier('il fait un geste', T.filter((r) => r.geste !== 'rien').length > 0.93 * T.length, `sur ${pc(T.filter((r) => r.geste !== 'rien').length, T.length)} des tirs`);
const s = T.filter((r) => !r.but).length / T.length;
verifier('ni mur ni passoire', s > 0.6 && s < 0.93, `${Math.round(100 * s)} % des tirs cadrés arrêtés`);

// ── (24/12) seul face à lui ── un humain court au but, le stick vers le but, et frappe entre 5 et 11 m sans viser du doigt ; il marquait 5 fois sur 100
function percee(graine: number): string {
  const m: Any = creerMonde({ graine, humains: [true, false], aides: [1, 0], presents: [4, 5] }); demarrer(m, { intro: false }); m.controleFixe = [4, null];
  const j = m.joueurs[4], k = m.joueurs[5], b = m.balle, x = -7 + 14 * u(), z = -2 + 2 * u(), d = 5 + 6 * u(), tient = u() < 0.4 ? 0.08 : 0.2 + 0.5 * u(), c = Math.atan2(-x, -15 - z);
  j.p.x = x; j.p.z = z; j.cap = c; b.p.x = x + 0.5 * Math.sin(c); b.p.z = z + 0.5 * Math.cos(c); b.p.y = 0.11; b.possesseur = b.dernier = 4; k.p.x = 0; k.p.z = -13.5; m.evts.length = 0;
  let t0: number | null = null, tir: number | null = null;
  for (let i = 0; i < 900; i++) {
    const L = Math.hypot(j.p.x, 15 + j.p.z) || 1, it: Any = { dx: -j.p.x / L, dz: (-15 - j.p.z) / L, allure: 1, sprint: 0.4, stickHumain: 1, action: null }, X = it.dx * 1.15;
    if (t0 == null && L < d) { t0 = m.t; it.action = { type: 'frappe', commande: 'frappe', charge: true, x: X, p: null }; }
    if (t0 != null) { const p = m.t - t0; it.viseX = X; it.tenir = p < tient; it.puissance = Math.min(1, Math.min(p, tient) / 0.9); it.bref = tient < 0.15; }
    pas(m, [it, null]); if (b.tir) tir ??= m.t;
    for (const e of m.evts) { if (e.type === 'but') return 'but'; if (tir != null && (e.type === 'parade' || e.type === 'capte')) return 'arret'; }
    m.evts.length = 0; if (tir != null && m.t > tir + 1.5) return 'dehors';
  }
  return 'rien';
}
const Q: Any = { but: 0, arret: 0, dehors: 0, rien: 0 }; for (let i = 0; i < 400; i++) Q[percee(3000 + 3 * i)]++;
const tq = Q.but + Q.arret + Q.dehors;
// (24/12, la nuit : la frappe est choisie d'après lui, sim/tir-choix.js : un sur deux ; 28 % avant)
verifier('seul face à lui, sans viser', Q.but > 0.3 * tq && Q.but < 0.6 * tq, `${pc(Q.but, tq)} de buts, ${pc(Q.arret, tq)} d'arrêts, ${pc(Q.dehors, tq)} à côté ou sur le poteau (${tq} tirs)`);
if (echecs) process.exitCode = 1;
