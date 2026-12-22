// Les murs d'un intérieur (22/12/2026) : le sol, le plafond, les pans percés de leur porte et de leurs fenêtres. Le repère est
// celui de la porte (atelier.js). Pur.
const E = 0.3;
/** Le percement d'une maison : la porte, l'épaisseur du mur. */
export const PORTE = { l: 1.24, h: 2.2, e: E };

/**
 * Les murs : le sol, le plafond, quatre murs ; la porte et les fenêtres percées dans celui de la rue, avec leurs
 * tableaux. sol, murs, plafond : des options de surface ; bas : le soubassement ({ h, …options }) ; plinthe : sa couleur.
 */
export function murs(A, { x0, x1, p, h, sol, mur, fond = mur, plafond = { c: '#f3efe6' }, fenetres = [], porte = PORTE, bas = null, plinthe = '#e9e4d8', corniche = '#f3efe6', seuil = { c: '#8f8a80', t: 'enduit' } }) {
  const e = porte.e, z0 = -e, z1 = -e - p, l = x1 - x0, trous = [{ x0: -porte.l / 2, x1: porte.l / 2, y0: 0, y1: porte.h }, ...fenetres].sort((a, b) => a.x0 - b.x0);
  A.plat([x0, 0, z0], [l, 0, 0], [0, 0, z1 - z0], { d: 1.35, ...sol }); A.plat([x0, h, z1], [l, 0, 0], [0, 0, p], { d: 0.7, ...plafond });
  // un pan de mur, en deux : le soubassement et le reste ; O, U : son pied, sa longueur (il regarde U × haut)
  const pan = (O, U, y0, y1, o) => { if (y1 - y0 < 0.01 || Math.hypot(...U) < 0.01) return; if (bas && y0 < bas.h) { const m = Math.min(y1, bas.h); A.plat([O[0], y0, O[2]], U, [0, m - y0, 0], { ...bas }); y0 = m; } if (y1 > y0 + 0.01) A.plat([O[0], y0, O[2]], U, [0, y1 - y0, 0], o); };
  pan([x0, 0, z0], [0, 0, -p], 0, h, mur); pan([x1, 0, z1], [0, 0, p], 0, h, mur); pan([x0, 0, z1], [l, 0, 0], 0, h, fond);
  // le mur de la rue, vu de la pièce, autour des trous
  let x = x1; for (const t of [...trous].reverse()) { pan([x, 0, z0], [t.x1 - x, 0, 0], 0, h, mur); pan([t.x1, 0, z0], [t.x0 - t.x1, 0, 0], 0, t.y0, mur); pan([t.x1, 0, z0], [t.x0 - t.x1, 0, 0], t.y1, h, mur); x = t.x0; } pan([x, 0, z0], [x0 - x, 0, 0], 0, h, mur);
  for (const t of trous) { const o = { c: plafond.c, d: 1 }, H = t.y1 - t.y0; A.plat([t.x0, t.y0, 0], [0, 0, -e], [0, H, 0], o); A.plat([t.x1, t.y0, -e], [0, 0, e], [0, H, 0], o); A.plat([t.x0, t.y1, -e], [t.x1 - t.x0, 0, 0], [0, 0, e], o); A.plat([t.x0, t.y0, 0], [t.x1 - t.x0, 0, 0], [0, 0, -e], t.y0 ? o : { b: 0.2, ...seuil }); }
  // la plinthe et la corniche font le tour
  const tour = (y, hh, ep, c, trou) => { const o = { c, d: 0.7, b: 0.2 }; A.boite(x0 + ep / 2, y, (z0 + z1) / 2, ep, hh, p, { ...o, sans: 'gbfr' }); A.boite(x1 - ep / 2, y, (z0 + z1) / 2, ep, hh, p, { ...o, sans: 'dbfr' }); A.boite((x0 + x1) / 2, y, z1 + ep / 2, l, hh, ep, { ...o, sans: 'fbgd' }); if (trou) { for (const [a, b] of [[x0, -porte.l / 2 - 0.07], [porte.l / 2 + 0.07, x1]]) if (b - a > 0.02) A.boite((a + b) / 2, y, z0 - ep / 2, b - a, hh, ep, { ...o, sans: 'rbgd' }); } else A.boite((x0 + x1) / 2, y, z0 - ep / 2, l, hh, ep, { ...o, sans: 'rbgd' }); };
  if (plinthe) tour(0, 0.11, 0.016, plinthe, true); if (corniche) { const o = { c: corniche, d: 0.6 }; for (const [O, U] of [[[x0, h - 0.09, z0], [0, 0, -p]], [[x1, h - 0.09, z1], [0, 0, p]], [[x0, h - 0.09, z1], [l, 0, 0]], [[x1, h - 0.09, z0], [-l, 0, 0]]]) { const k = Math.hypot(...U), n = [U[2] / -k, 0, U[0] / k].map((v) => v * 0.09); A.plat(O, U, [n[0], 0.09, n[2]], o); } }
  if (bas) { const y = bas.h - 0.012, c = bas.lisse ?? plinthe; tour(y, 0.035, 0.022, c, true); }
  // la porte : son chambranle côté pièce, le battant ouvert contre le mur
  const ch = { c: porte.c2 ?? '#f1eee6', b: 0.25, d: 0.7 }, a = porte.l / 2; for (const s of [-1, 1]) A.boite(s * (a + 0.035), 0, z0 - 0.012, 0.07, porte.h + 0.07, 0.024, { ...ch, sans: 'rb' }); A.boite(0, porte.h, z0 - 0.012, porte.l, 0.07, 0.024, { ...ch, sans: 'rgd' });
  Object.assign(A, { cadre: { x0, x1, z0, z1, h, porte, trous } });
}
