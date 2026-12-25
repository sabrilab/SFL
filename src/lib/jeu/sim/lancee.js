// Sur sa lancée (25/12, des matchs joués au pouce à côté de FC Mobile ; Bola : « regarde un peu tout ce qui est pas naturel dans le jeu »).
// La balle passait la ligne et les dix plantaient leurs appuis dans le même dixième de seconde. Au ralenti du but, on regardait une seconde
// entière une image arrêtée, au moment le plus fort du match ; à la mi-temps et au coup de sifflet final, pareil.
//
// Maintenant, le jeu s'arrête, pas les corps : celui qui courait finit sa course. Il lève le pied, passe au trot, puis au pas, et c'est là
// qu'il se retourne vers la balle. Ce que la fête (fete.js), la mi-temps (pause.js) ou la fin du match (final.js) lui demandent passe avant.
//
// Pur : ni three, ni DOM ; les maths de maths.js (en ligne, les deux appareils voient la même chose).
import { BX, CORPS, LB } from './constantes.js';
import { clamp } from './corps.js';
import { contourner } from './ia.js';
import { hypot } from './maths.js';

/**
 * leve : ce qu'il perd chaque seconde (m/s²) ; finit : à cette allure (m/s), il s'arrête sur son dernier appui ; tourne : au-dessous, il se
 * tourne déjà vers la balle ; bord, freine : il s'arrête avant la barrière et la ligne de but (m, m/s²).
 */
export const LANCEE = { leve: 4.2, finit: 0.95, tourne: 2.6, bord: 0.7, freine: 5.5 };

/** Le jeu s'arrête à cet instant : l'allure de chacun. */
export function arreterJeu(m) { m.lancee = { t: m.t, v: m.joueurs.map((j) => hypot(j.v.x, j.v.z)) }; }

/** Où sa lancée le mène, à une part u du chemin qu'il lui reste (1 : là où il s'arrête). */
export function ouIlFinit(j, u, out) {
  const s = hypot(j.v.x, j.v.z), d = j.gardien ? 0 : (u * s) / (2 * LANCEE.leve), bx = BX - LANCEE.bord, bz = LB - 0.25;
  out.x = Math.abs(j.p.x) < bx ? clamp(j.p.x + d * j.v.x, -bx, bx) : j.p.x; out.z = Math.abs(j.p.z) < bz ? clamp(j.p.z + d * j.v.z, -bz, bz) : j.p.z;
  return out;
}

/** Un joueur à qui personne ne demande rien finit sa course (à appeler une fois les intentions posées, juste avant les corps). */
export function surSaLancee(m, j) {
  const L = m.lancee, it = j.int;
  if (!L || it.dx || it.dz || j.gardien || j.absent || j.mode !== 'loco') return;
  const s = hypot(j.v.x, j.v.z); let v = L.v[j.i] - LANCEE.leve * (m.t - L.t);
  if (s < LANCEE.finit || v < LANCEE.finit) return;
  const ux = j.v.x / s, uz = j.v.z / s, reste = (u, p, bord) => (Math.abs(u) > 0.05 ? (bord - Math.sign(u) * p) / Math.abs(u) : 99);
  v = Math.min(v, Math.sqrt(2 * LANCEE.freine * Math.max(0, Math.min(reste(ux, j.p.x, BX - LANCEE.bord), reste(uz, j.p.z, LB - 0.25)))));
  if (v < LANCEE.finit) return;
  it.dx = ux; it.dz = uz; it.allure = Math.min(1, v / CORPS.vTrot); it.sprint = clamp((v - CORPS.vTrot) / (CORPS.vSprint - CORPS.vTrot), 0, 1);
  it.souple = true; if (v > LANCEE.tourne) it.regard = null;
  contourner(m, j, it);
}
