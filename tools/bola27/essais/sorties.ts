// (14/12) Les sorties de terrain, mesurées sur des matchs IA contre IA : npx tsx tools/bola27/essais/sorties.ts [graines]
// (15/12) TERRAIN=hippodrome : le city de l'hippodrome de Marcq (barrières basses, la balle passe par-dessus).
// Chaque sortie (touche, corner, sortie de but) doit rendre la balle en jeu, dans les lignes, en moins de 8 s.
import fs from 'node:fs';
import { creerMonde, demarrer, pas, empreinte } from '../../../src/lib/jeu/sim/monde.js';
import * as C from '../../../src/lib/jeu/sim/clips.js';
(C as any).chargerMesures(fs.readFileSync(new URL('../../../public/jeu/anims/mesures.pak', import.meta.url)));
const graines = (process.argv[2] ?? '7,11,23,31,5,42').split(',').map(Number);
let rouge = 0;
for (const g of graines) {
  const m: any = creerMonde({ graine: g, humains: [false, false], terrain: (process.env.TERRAIN ?? null) as any });
  let attente: any = null, pire = 0, dehors = 0, pardessus = 0, loin = 0;
  const e0 = m.ev;
  m.ev = (t: string, d: any) => {
    if (t === 'hors') attente = { t: m.t, genre: d.genre };
    if (attente && (t === 'reprise' || t === 'relance')) {
      pire = Math.max(pire, m.t - attente.t);
      const b = m.balle.p; if (Math.abs(b.x) > 9.11 || Math.abs(b.z) > 15.11) dehors++;
      attente = null;
    }
    return e0(t, d);
  };
  demarrer(m, { intro: false });
  let n = 0, mort = 0, bloque = 0;
  while (m.phase !== 'fin' && n < 200000) { const avant = m.balle.dehors; pas(m); n++; if (m.balle.dehors && !avant) pardessus++; loin = Math.max(loin, Math.abs(m.balle.p.x) - 10, Math.abs(m.balle.p.z) - 16); if (!Number.isFinite(m.balle.p.x + m.balle.p.y + m.balle.p.z)) { bloque++; break; } if (m.hors || m.arret) mort++; if (attente && m.t - attente.t > 8) { bloque++; attente = null; } }
  const ok = bloque === 0 && dehors === 0;
  if (!ok) rouge++;
  console.log(ok ? 'ok   ' : 'ÉCHEC', 'graine', g, m.score.join('-'), '; touches', m.stats.touches, 'corners', m.stats.corners, 'sorties de but', m.stats.sortiesBut, 'coups francs', m.stats.coupsFrancs,
    '; remise en jeu la plus longue', pire.toFixed(1), 's ; temps mort', (mort / 120).toFixed(0), 's sur', (n / 120).toFixed(0), '; restées bloquées', bloque, '; reprises hors des lignes', dehors, ...(m.terrain === 'hippodrome' ? ['; par-dessus la barrière', pardessus, '; le plus loin', loin.toFixed(1), 'm'] : []), ';', empreinte(m));
}
console.log(rouge ? 'sorties : ROUGE' : 'sorties : tout est vert');
