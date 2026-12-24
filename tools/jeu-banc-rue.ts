// Le banc du terrain de rue (22/12/2026, « le gameplay, il doit être unifié partout »), sans navigateur : le un contre un du
// mode histoire joué par le moteur du match (sim/monde.js, terrain: 'rue' ; sim/duel.js).
//
//   · des duels entre deux joueurs de l'IA, au premier à trois buts, à plusieurs niveaux : personne ni la balle ne sort des
//     murs, aucun nombre fou, un vainqueur en un temps raisonnable, des gestes et des tacles des deux côtés, et le plus fort
//     gagne plus souvent ;
//   · un humain d'essai (il va au but, dribble, tire quand la fenêtre est ouverte) contre chaque niveau : le niveau se sent ;
//   · un match de rue et un match à cinq avancés tour à tour, dans la même page : chacun garde l'empreinte qu'il a tout seul
//     (la taille du terrain est reposée à chaque pas).
//
//   npx tsx tools/jeu-banc-rue.ts [--duels=12]        ~1 min (le niveau est mesuré sur 150 duels par force)
import fs from 'node:fs';
import path from 'node:path';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Gst from '../src/lib/jeu/sim/gestes.js';
import * as Duel from '../src/lib/jeu/sim/duel.js';
import * as Cst0 from '../src/lib/jeu/sim/constantes.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { creerMonde, demarrer, pas, empreinte }: Any = Mon;
const { porteur }: Any = Gst;
const { fenetre }: Any = Duel;
const Cst: Any = Cst0;
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
(Clp as Any).chargerMesures(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/mesures.pak')));
const N = Number(process.argv.find((a) => a.startsWith('--duels='))?.slice(8) ?? 12);
let echecs = 0;
const verifier = (nom: string, ok: boolean, detail: string) => { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${detail}`); if (!ok) echecs++; };

type Bilan = { t: number; score: [number, number]; hors: number; fous: number; ev: Record<string, number>; collee: number; libre: number; pas: number; possession: [number, number] };
/** Un duel jusqu'au bout (240 s au plus). humain : une fonction qui donne l'intention du joueur 4, ou null pour l'IA. */
function duel(graine: number, force: number, humain: ((m: Any) => Any) | null = null): Bilan {
  const m = creerMonde({ graine, duree: 240, humains: [!!humain, false], aides: [humain ? 1 : 0, 0], terrain: 'rue', force, premier: 3 });
  demarrer(m, { intro: false });
  const B: Bilan = { t: 0, score: m.score, hors: 0, fous: 0, ev: {}, collee: 0, libre: 0, pas: 0, possession: [0, 0] };
  const js = m.joueurs.filter((j: Any) => !j.absent);
  while (m.phase !== 'fin' && m.t < 420) {
    pas(m, humain ? [humain(m), null] : null);
    for (const e of m.evts) B.ev[e.type] = (B.ev[e.type] ?? 0) + 1;
    m.evts.length = 0;
    const b = m.balle, p = porteur(m);
    for (const q of [b, ...js]) if (![q.p.x, q.p.z, q.v.x, q.v.z].every(Number.isFinite)) B.fous++;
    if (Math.abs(b.p.x) > Cst.BX + 0.01 || Math.abs(b.p.z) > Cst.BZ + 0.01 || b.dehors) B.hors++;
    for (const j of js) if (Math.abs(j.p.x) > Cst.BX + 0.01 || Math.abs(j.p.z) > Cst.BZ + 0.01) B.hors++;
    if (m.phase === 'jeu') { B.pas++; if (p) B.possession[p.e as 0 | 1]++; else B.libre++; }
  }
  B.t = m.t; return B;
}

// ── l'IA contre l'IA ──
const somme = { t: [] as number[], hors: 0, fous: 0, ev: {} as Record<string, number>, fini: 0, buts: [0, 0], libre: 0, pas: 0 };
for (let g = 1; g <= N; g++) {
  const B = duel(g, 1);
  somme.t.push(B.t); somme.hors += B.hors; somme.fous += B.fous; somme.fini += Math.max(...B.score) >= 3 ? 1 : 0;
  somme.buts[0] += B.score[0]; somme.buts[1] += B.score[1]; somme.libre += B.libre; somme.pas += B.pas;
  for (const [k, v] of Object.entries(B.ev)) somme.ev[k] = (somme.ev[k] ?? 0) + v;
}
const moy = (l: number[]) => l.reduce((a, x) => a + x, 0) / (l.length || 1);
console.log(`     ${N} duels à égalité : ${moy(somme.t).toFixed(0)} s en moyenne (${Math.min(...somme.t).toFixed(0)} à ${Math.max(...somme.t).toFixed(0)}), buts ${somme.buts.join(' à ')}`);
console.log(`     par duel : ${Object.entries(somme.ev).sort((a, b) => b[1] - a[1]).slice(0, 26).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(', ')}`);
verifier('Rien ne sort des murs', somme.hors === 0, `${somme.hors} pas hors du terrain`);
verifier('Aucun nombre fou', somme.fous === 0, `${somme.fous}`);
verifier('Un vainqueur à trois buts', somme.fini >= N * 0.8, `${somme.fini} duels sur ${N}`);
verifier('Un duel dure le temps qu’il faut', moy(somme.t) > 25 && moy(somme.t) < 170, `${moy(somme.t).toFixed(0)} s en moyenne`);
verifier('Les deux marquent', Math.min(...somme.buts) > Math.max(...somme.buts) * 0.45, somme.buts.join(' à '));
verifier('Ni touche, ni corner, ni coup franc', !somme.ev.hors && !somme.ev.coupFranc && !somme.ev.touche, 'aucun');

// ── le niveau se sent ──
/**
 * Un joueur d'essai : il va au but, passe le défenseur d'un crochet, tire quand la fenêtre est ouverte ; il réagit en 0,25 s et
 * tacle une fois par seconde au plus, comme un pouce (22/12 : un tacle toutes les 0,25 s effaçait le niveau d'en face).
 */
function essai() {
  let revoir = 0, dir = { dx: 0, dz: -1 }, dribble = -9, tacle = -9;
  return (m: Any) => {
    const j = m.joueurs[4], o = m.joueurs[9], b = m.balle, p = porteur(m);
    const it: Any = { dx: dir.dx, dz: dir.dz, allure: 1, sprint: 0, action: null };
    if (m.t < revoir) return it;
    revoir = m.t + 0.25;
    const vers = (x: number, z: number) => { const dx = x - j.p.x, dz = z - j.p.z, L = Math.hypot(dx, dz) || 1; dir = { dx: dx / L, dz: dz / L }; it.dx = dir.dx; it.dz = dir.dz; };
    const zb = Cst.butDe(1), d = Math.hypot(o.p.x - j.p.x, o.p.z - j.p.z);
    if (p === j) {
      const f = fenetre(m, j, o.mode === 'sol' ? null : o);
      if (Math.abs(zb - j.p.z) < 9 && f.marge > 0.1 && Math.cos(j.cap) < -0.2) it.action = { type: 'frappe', ras: true, p: 0.45, x: f.x, y: 0.15, humain: true };
      else if (d < 2.4 && (o.p.z - j.p.z) < 0 && m.t - dribble > 1.6) { dribble = m.t; const c = j.p.x > 0 ? -1 : 1; it.action = { type: 'crochet', dx: c, dz: -0.4 }; vers(j.p.x + c * 2, j.p.z - 1.5); }
      else vers(0, zb);
    } else if (p) { vers(b.p.x * 0.8, b.p.z + (Cst.butDe(0) - b.p.z) * 0.12); if (d < 1.4 && m.t - tacle > 1) { tacle = m.t; it.action = { type: 'tacle', glisse: false }; } }
    else vers(b.p.x + b.v.x * 0.25, b.p.z + b.v.z * 0.25);
    return it;
  };
}
// (22/12 : 60 duels par niveau ; sur 12, une cinquantaine de buts, la part des buts bougeait de ±0,09 d'un tirage à l'autre ; 24/12 : 150,
// ±0,025, et un écart de 0,06 au moins : à 60, il passait ou non selon le tirage)
const NIVEAUX = Math.max(150, N / 2);
const parNiveau = [0.75, 1, 1.45].map((force) => {
  let pour = 0, contre = 0;
  for (let g = 1; g <= NIVEAUX; g++) { const B = duel(100 + g, force, essai()); pour += B.score[0]; contre += B.score[1]; if (B.hors || B.fous) echecs++; }
  return { force, part: pour / (pour + contre || 1), pour, contre };
});
verifier('Le niveau se sent', parNiveau[0].part > parNiveau[2].part + 0.06, parNiveau.map((x) => `force ${x.force} : ${x.pour} à ${x.contre}`).join(' ; '));

// ── deux terrains dans la même page ──
{
  const cree = (terrain: string | null) => { const m = creerMonde({ graine: 7, duree: 60, humains: [false, false], aides: [0, 0], terrain }); demarrer(m, { intro: false }); return m; };
  const seul = (terrain: string | null) => { const m = cree(terrain); for (let i = 0; i < 2400; i++) pas(m); return empreinte(m); };
  const a = seul(null), r = seul('rue'), A = cree(null), R = cree('rue');
  for (let i = 0; i < 2400; i++) { pas(A); pas(R); }
  verifier('Deux terrains dans la même page', empreinte(A) === a && empreinte(R) === r, `match ${a}, rue ${r}`);
}
console.log(echecs ? `\n${echecs} échec(s)` : '\nTout passe.');
process.exit(echecs ? 1 : 0);
