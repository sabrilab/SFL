// Le banc du ralenti (31/12, lot 63 ; Bola, le 21/12 : « pas d'angle mort où on a l'impression d'avoir un bug de physique bizarre »), sans navigateur : des
// matchs au pouce simulé (tools/jeu-pouce.ts), sur les quatre terrains, avec le vrai animateur, regardés à 166 images par seconde de jeu, comme un but
// revu au ralenti. À 60 images par seconde, un pied qui saute de 15 cm et revient se perd entre deux images ; au ralenti, on ne voit que lui.
//
//   · un pied qui saute : vu du bassin, il va à plus de SAUTE m/s sur une image. Dans les captures de vrais joueurs, un pied qui frappe ne dépasse pas
//     20 m/s, un pied qui court 13. Deux images de suite, ou les deux au même endroit : un seul saut ;
//   · la force d'un pied en l'air : ce dont sa vitesse change d'une image à l'autre, 999 images sur 1 000 (pour comparer deux versions, sans critère).
//
//   npx tsx tools/jeu-banc-ralenti.ts                      quatre matchs de vingt secondes, un par terrain (environ 45 s)
//   npx tsx tools/jeu-banc-ralenti.ts --graines=5,6,7,8    d'autres ; --duree=20 --ips=166 --detail (chaque saut : match, instant, joueur, geste)
import { charger, filmer } from './jeu-corps';
import { creerPouce } from './jeu-pouce';
import { creerMonde, demarrer } from '../src/lib/jeu/sim/monde.js';

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
const graines = (arg('graines') ?? '1,2,3,4').split(',').map(Number), duree = Number(arg('duree') ?? 20), ips = Number(arg('ips') ?? 166), detail = process.argv.includes('--detail');
const TERRAINS = ['salle', 'hippodrome', 'futsal', 'plage'], CHAMP = [1, 2, 3, 4, 6, 7, 8, 9];
/** m/s, vu du bassin : aucun vrai pied n'y va. */
const SAUTE = 22;
/** Combien de sauts par minute de match, les huit joueurs de champ ensemble, au plus. */
const PLUS = 6;

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

async function principal() {
  await charger();
  const sauts: { g: number; i: number; k: number; t: number; t1: number; max: number; dit: string }[] = [], forces: number[] = []; let images = 0;
  for (const graine of graines) {
    const m: Any = creerMonde({ graine, duree: 60, humains: [true, false], aides: [1, 0], terrain: TERRAINS[graine % 4] as Any }), doigt = creerPouce(m, graine);
    demarrer(m, { intro: false });
    const avant: (number[][] | null)[] = m.joueurs.map(() => null), allure: (number[] | null)[][] = m.joueurs.map(() => [null, null]);
    filmer(m, duree, CHAMP, ({ persos, etats, anims }: Any) => {
      doigt.image(); images++;
      persos.forEach((P: Any, i: number) => {
        if (!P) return;
        const h = P.os.hips.matrixWorld.elements, q = ['leftfoot', 'rightfoot'].map((o) => { const w = P.os[o].matrixWorld.elements; return [w[12] - h[12], w[13] - h[13], w[14] - h[14]]; }), a = avant[i], e = etats[i];
        avant[i] = e.saut ? null : q; if (!a || e.saut) { allure[i] = [null, null]; return; }
        for (let k = 0; k < 2; k++) {
          const d = [0, 1, 2].map((n) => (q[k][n] - a[k][n]) * ips), v = Math.hypot(d[0], d[1], d[2]), w = allure[i][k]; allure[i][k] = d;
          if (w && !anims[i].jambes.pieds[k].sol) forces.push(Math.hypot(d[0] - w[0], d[1] - w[1], d[2] - w[2]) * ips);
          if (!(v > SAUTE)) continue;
          const S = sauts.find((x) => x.g === graine && x.i === i && x.k === k && m.t - x.t1 < 0.06);
          if (S) { S.t1 = m.t; S.max = Math.max(S.max, v); } else sauts.push({ g: graine, i, k, t: m.t, t1: m.t, max: v, dit: e.geste?.nom ?? 'course' });
        }
      });
    }, { entrees: doigt.entrees, ips });
  }
  const minutes = images / ips / 60, n = sauts.length / minutes, pire = sauts.reduce((x, y) => Math.max(x, y.max), 0); forces.sort((a, b) => a - b);
  if (detail) for (const x of sauts) console.log(`      ${x.g}@${x.t.toFixed(2)} joueur ${x.i}, pied ${x.k ? 'droit' : 'gauche'}, ${x.max.toFixed(0)} m/s, ${x.dit}`);
  console.log(`      force d'un pied en l'air, 999 images sur 1 000 sous ${(forces[Math.floor(0.999 * (forces.length - 1))] ?? 0).toFixed(0)} m/s² (1 900 avant le lot 63)`);
  const ok = minutes > 0.5 && n <= PLUS;
  console.log(`${ok ? 'ok   ' : 'ÉCHEC'} Au ralenti, aucun pied ne saute : ${sauts.length} fois en ${minutes.toFixed(1)} min de match, un pied à plus de ${SAUTE} m/s sur une image, ${n.toFixed(1)} par minute (${PLUS} au plus ; 11 avant)${sauts.length ? ` ; au pire ${pire.toFixed(0)} m/s` : ''}`);
  console.log(ok ? 'tout est bon' : '1 échec(s)');
  process.exit(ok ? 0 : 1);
}
principal();
