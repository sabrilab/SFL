// Le banc de la défense devant une frappe et sous un centre (24/12, lot 26, Bola : « un jeu triple A, avec des animations similaires à FC
// Mobile et à FIFA 27 »), sans navigateur ni rendu : la simulation seule.
//
//   · une frappe part devant un défenseur : sur la route ou presque, il se jette et la contre ; loin d'elle, il reste debout ; et la balle
//     contrée repart autrement, elle ne traverse personne ;
//   · un centre : son homme est pris quand la balle arrive ; le défenseur la dispute (il la sort, ou il monte avec lui) ; deux joueurs
//     de la même équipe ne sautent jamais au même ballon ;
//   · en match : une frappe sur cinq environ est contrée, et on ne se jette presque jamais pour rien.
//
//   npx tsx tools/jeu-banc-defense.ts                 environ 40 s
//   npx tsx tools/jeu-banc-defense.ts --graines=1,2   les graines des matchs (1, 7 et 13 par défaut)
import fs from 'node:fs';
import path from 'node:path';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Gst from '../src/lib/jeu/sim/gestes.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { creerMonde, demarrer, pas }: Any = Mon;
const { rouler }: Any = Gst;
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const graines = (process.argv.find((a) => a.startsWith('--graines='))?.slice(10) ?? '1,7,13').split(',').map(Number);
Clp.chargerMesures(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/mesures.pak')));
const H = Math.hypot, f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '—'), pct = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0} %`;
const quantile = (t: number[], p: number) => { const s = [...t].sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))] : NaN; };
let echecs = 0;
function verifier(nom: string, ok: boolean, dit: string) { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${dit}`); if (!ok) echecs++; }
const poser = (j: Any, x: number, z: number, cap: number) => { j.p.x = x; j.p.z = z; j.cap = cap; j.v.x = j.v.z = 0; j.mode = 'loco'; j.g = null; };
const balleA = (m: Any, x: number, z: number, p: number) => { const b = m.balle; b.p.x = x; b.p.y = 0.11; b.p.z = z; b.v.x = b.v.y = b.v.z = 0; rouler(b); b.possesseur = b.dernier = p; b.dernierT = m.t; b.garde = b.tir = b.recepteur = null; };
/** Un petit monde : quelques joueurs, les Noirs à la main du banc (celui qui a la balle), les Blancs à l'IA. */
function scene(graine: number, presents: number[], qui: number, force: number) {
  const m: Any = creerMonde({ graine, humains: [true, false], presents }); demarrer(m, { intro: false });
  m.phase = 'jeu'; m.controleFixe = [qui, null]; m.force = [1, force];
  poser(m.joueurs[0], 0, 14, Math.PI); return m;
}
const main = (action: Any = null) => [{ dx: 0, dz: 0, allure: 0, sprint: 0, action }, null];

// ── une frappe devant lui ──
{
  const pres = { n: 0, jette: 0, touche: 0 }, loin = { n: 0, jette: 0 }, noms: Record<string, number> = {}; let devie = 0, tout = 0, gestes = 0;
  for (const lat of [-3.4, -2.8, -0.6, -0.3, 0.05, 0.3, 0.6, 2.8, 3.4]) for (const y of [0.4, 1.2, 2.4]) for (let g = 1; g <= 5; g++) {
    const m = scene(g, [0, 4, 5, 7], 4, 1.2), dist = 2.1 + 0.2 * (g % 4), L = H(0.08, 12), ux = -0.08 / L, uz = -12 / L, C = Math.abs(lat) < 1 ? pres : loin;
    poser(m.joueurs[4], -0.05, -2.4, Math.PI); balleA(m, 0.08, -3, 4); poser(m.joueurs[7], 0.08 + ux * dist + lat * uz, -3 + uz * dist + lat * ux, 0); poser(m.joueurs[5], 0.2, -14.3, 0);
    let jette = false, touche = false, v0: number[] = [0, 0, 0]; C.n++;
    for (let i = 1; i <= 110; i++) {
      const b = m.balle; if (!touche) v0 = [b.v.x, b.v.y, b.v.z];
      pas(m, main(i === 10 ? { type: 'frappe', p: 0.5, x: 0, y } : null));
      for (const e of m.evts) {
        if (e.type === 'jette') { jette = true; noms[e.nom] = (noms[e.nom] ?? 0) + 1; gestes++; }
        if (e.type === 'contre' && e.j === 7 && !touche) {
          touche = true; tout++; const a = H(...(v0 as [number, number, number])), k = H(b.v.x, b.v.y, b.v.z), cos = (v0[0] * b.v.x + v0[1] * b.v.y + v0[2] * b.v.z) / (a * k || 1);
          if (k < 0.85 * a || cos < 0.98) devie++;
        }
      }
      m.evts.length = 0;
    }
    if (jette) C.jette++; if (touche && C === pres) pres.touche++;
  }
  verifier('Une frappe sur lui', pres.jette / pres.n >= 0.8 && pres.touche / pres.n >= 0.6, `${pres.n} frappes à moins de 60 cm de lui, à deux mètres et demi : il se jette ${pct(pres.jette, pres.n)}, il la contre ${pct(pres.touche, pres.n)} (${Object.entries(noms).map(([n, k]) => `${n} ${pct(k, gestes)}`).join(', ')})`);
  verifier('Loin de lui', loin.jette / loin.n <= 0.1, `${loin.n} frappes à presque trois mètres de lui : il se jette ${pct(loin.jette, loin.n)}`);
  verifier('La balle contrée repart autrement', tout > 30 && devie >= 0.9 * tout, `${devie} sur ${tout} (les autres : à peine effleurée)`);
}

// ── un centre ──
{
  const ecarts: number[] = []; let n = 0, tetes = 0, dispute = 0, deux = 0;
  for (let g = 61; g <= 65; g++) for (const rx of [-0.4, 0.4, 1.2]) for (const rz of [-9.6, -10.6]) for (const [dx, dz] of [[-0.9, -1.9], [0.9, -1.9], [0, -2.6]]) {
    const m = scene(g, [0, 1, 4, 5, 7, 8], 1, 1.2); poser(m.joueurs[1], -6.5, -9.5, Math.PI / 2); balleA(m, -6.05, -9.5, 1);
    poser(m.joueurs[4], rx, rz, Math.PI); poser(m.joueurs[5], 0, -14.2, 0); poser(m.joueurs[7], rx + dx, rz + dz, 0); poser(m.joueurs[8], 3.5, -9, 0);
    let genre = '', duel = false, double = false; n++;
    for (let i = 1; i <= 260; i++) {
      pas(m, main(i === 12 ? { type: 'centre', haut: true, p: 0.8, cible: 4 } : null)); const b = m.balle, H0 = m._haute;
      if (H0?.ok) genre = H0.genre;
      for (const e of m.evts) if (e.type === 'duelTete') duel = true; m.evts.length = 0;
      const sautent = m.joueurs.filter((j: Any) => !j.absent && !j.gardien && j.g?.donnees?.rep && !j.g.fait);
      for (const j of sautent) if (sautent.some((o: Any) => o !== j && o.e === j.e)) double = true;
      if (b.dernier !== 1) {
        const J = m.joueurs[b.dernier]; if (J.gardien) break;
        ecarts.push(Math.min(...[7, 8].map((i) => H(m.joueurs[i].p.x - m.joueurs[4].p.x, m.joueurs[i].p.z - m.joueurs[4].p.z))));
        if (genre === 'tete' || J.e === 1) { tetes++; if (duel || J.e === 1) dispute++; }
        break;
      }
    }
    if (double) deux++;
  }
  verifier("L'homme est pris", ecarts.length > 0.8 * n && quantile(ecarts, 0.5) <= 1.35, `${n} centres : le défenseur le plus proche est à ${f2(quantile(ecarts, 0.1))} | ${f2(quantile(ecarts, 0.5))} | ${f2(quantile(ecarts, 0.9))} m de lui quand on la touche (10 | 50 | 90 %)`);
  verifier('Le ballon haut est disputé', dispute / tetes >= 0.4, `${pct(dispute, tetes)} de ${tetes} ballons de la tête : il la sort, ou il monte avec lui`);
  verifier("« J'ai ! »", deux === 0, `${deux} centre(s) où deux joueurs de la même équipe y vont ensemble`);
}

// ── en match ──
{
  let tirs = 0, contres = 0, jets = 0, vains = 0, duels = 0;
  for (const g of graines) {
    const m: Any = creerMonde({ graine: g, duree: 150, humains: [false, false] }); demarrer(m, { intro: false }); const J: Any[] = [];
    for (let i = 0; i < 26000 && m.phase !== 'fin'; i++) {
      pas(m);
      for (const e of m.evts) {
        if (e.type === 'jette') { jets++; J.push({ de: e.de, t: m.t, vu: false }); }
        if (e.type === 'frappe') { tirs++; for (const x of J) if (x.de === e.j && m.t - x.t < 0.7) x.vu = true; }
        if (e.type === 'contre') contres++;
        if (e.type === 'duelTete') duels++;
      }
      m.evts.length = 0;
    }
    vains += J.filter((x) => !x.vu).length;
  }
  verifier('En match', tirs > 0 && contres / tirs >= 0.06 && contres / tirs <= 0.38 && vains <= 0.25 * jets + 1, `${graines.length} matchs, ${tirs} frappes : ${pct(contres, tirs)} contrées ; ${jets} se sont jetés, ${vains} pour rien ; ${duels} duels de la tête`);
}

if (echecs) { console.log(`\n${echecs} critère(s) manqué(s)`); process.exit(1); }
console.log('\nTous les critères de la défense sont tenus.');
