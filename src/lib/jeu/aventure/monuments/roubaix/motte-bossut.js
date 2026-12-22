// La filature Motte-Bossut, aujourd'hui les Archives nationales du monde du travail (1862-1893). Relevée le 22/12/2026 sur
// les photos de rue de la ville (Panoramax) et le LiDAR HD de l'IGN : la tour à 26 m, la cheminée à 37 m, 115 m de long.
//
// Un château de brique : une tour crénelée à huit pans, une cheminée habillée en donjon, une courtine entre les deux ; derrière,
// six étages de fenêtres à trois jours entre des pilastres. Devant, l'auvent et les deux mâts blancs posés en 1993.
import { T, Macon } from '../macon.js';

const BRI = '#684b41', BR2 = '#543a32', P = '#978b7c', BOIS = '#d2d0c8', ARD = '#4b4f55', BLANC = '#dcdcd8', ROUILLE = '#73423a', TUILE = '#7b4335';
const A = [-127.9, -37.1], B = [-118, -19.3], LARGE = 20.4, C = 47.5, FIN = 115, pan = Math.PI / 8;
const jours = (x, y, l, h, haut = 'segment', o = {}) => { const e = l / 3; return [-1, 0, 1].map((k) => ({ x: x + k * e, y, l: e - 0.17, h, haut, f: haut === 'arc' ? undefined : 0.12, prof: 0.28, bois: BOIS, v: [0.5], t: [0.34, 0.68], e: 0.05, ct: BR2, ...o })); };

/** Une tour à pans : ses niches, ses fentes, sa couronne de créneaux. niches : [[y0, y1]…] ; f : [les fentes]. */
function pans(M, x, z, R, bandes, haut, o) {
  const ap = R * Math.cos(pan), l = 2 * R * Math.sin(pan), q = { c: BRI, a: 0.2 };
  for (let i = 0; i < 8; i++) { const a = i * 2 * pan + (o.a ?? 0); if (o.cache?.(a)) continue; M.dans(x + Math.cos(a) * ap, 0, z + Math.sin(a) * ap, Math.PI / 2 - a, () => {
    let y = 0; for (const [y0, y1, fente] of bandes) { const w = l * (o.niche ?? 0.62), k = i % 2 === (o.pair ?? 0), nue = y1 < bandes[bandes.length - 1][1]; if (nue) M.mur(-l / 2, l / 2, y, y1, 0, T.BRIQUE, { ...q, baies: fente && k ? [{ x: 0, y: fente, l: 0.42, h: 1.5, haut: 'arc', prof: 0.25, bois: BOIS, v: [], t: [0.5], e: 0.05, ct: P }] : [] }); else M.mur(-l / 2, l / 2, y, y1, 0, T.BRIQUE, { ...q, baies: [{ x: 0, y: y0, l: w, h: y1 - y0 - 0.5, haut: 'arc', prof: 0.16, ct: BR2, fond: (_, b, zz) => M.mur(-w / 2, w / 2, y0, y1 - 0.5, zz, T.BRIQUE, { ...q, k: 0.86, bord: M.contour(b), baies: fente && k ? [{ x: 0, y: fente, l: 0.42, h: 1.5, haut: 'arc', prof: 0.2, bois: BOIS, v: [], t: [0.5], e: 0.05, ct: P }] : [] }) }] });
      if (!nue) M.niveau(1, () => M.arc(0, y1 - 0.5 - w / 2, w / 2 + 0.02, w / 2 + 0.2, 0, 0.07, T.BRIQUE, { ...q, k: 1.14, n: 8 })); y = y1; M.boite(-l / 2 - 0.05, l / 2 + 0.05, y - 0.14, y + 0.1, 0, 0.13, T.BRIQUE, { ...q, k: 1.1, sans: 'b' }); }
    M.mur(-l / 2, l / 2, y, haut, 0, T.BRIQUE, q);
  }); }
}
/** Une couronne crénelée autour d'une tour, sur ses corbeaux. */
function couronne(M, x, z, R, y, h, s, n, plat) { const q = { c: BRI, a: 0.2 }; M.arceauxRonds(x, z, R * (plat ? Math.cos(pan) : 1), y, plat ? 24 : 16, 0.8, s, T.BRIQUE, { ...q, k: 1.08 }); M.tour(x, z, [[R, y - 0.02], [R + s, y], [R + s, y + h * 0.45]], T.BRIQUE, { ...q, n: plat ? 8 : 16, plat, a0: plat ? pan : 0 }); M.tour(x, z, [[R + s, y + h * 0.45], [0, y + h * 0.46]], T.ZINC, { c: '#6a6f72', n: plat ? 8 : 16 });
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2, r = (plat ? (R + s) * Math.cos(pan) / Math.cos(((((a % (2 * pan)) + 2 * pan) % (2 * pan)) - pan)) : R + s) - 0.3, l = ((2 * Math.PI * r) / n) * 0.34; M.dans(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, Math.PI / 2 - a, () => { M.boite(-l, l, y + h * 0.42, y + h, -0.3, 0.32, T.BRIQUE, { ...q, sans: 's' }); M.niveau(1, () => M.boite(-l - 0.05, l + 0.05, y + h, y + h + 0.13, -0.35, 0.37, T.PIERRE, { c: P, sans: 's' })); }); } }

/** La courtine d'entrée, entre la tour et la cheminée. */
function courtine(M) {
  const q = { c: BRI, a: 0.2 }, b = []; for (const x of [7.75, 11.75]) { b.push(...jours(x, 19.2, 2.0, 1.75, 'arc'), ...jours(x, 15.85, 2.25, 1.95), ...jours(x, 12.25, 2.25, 2.15), ...jours(x, 8.65, 2.3, 2.35), ...jours(x, 5.3, 2.3, 2.2)); }
  M.mur(4.6, 15, 0, 23.4, 0.1, T.BRIQUE, { ...q, baies: [...b, { x: 9.9, y: 0.05, l: 5.2, h: 3.7, prof: 0.6, bois: '#c9cbc8', v: 5, t: [0.7], pa: 2, ct: BR2 }] });
  M.niveau(1, () => { for (const x of [7.75, 11.75]) for (const [y, w] of [[21.1, 1.2], [17.95, 1.35], [14.55, 1.35], [11.15, 1.4], [7.65, 1.4]]) { M.arc(x, y - 1.5, 1.86, 2.1, 0.1, 0.2, T.BRIQUE, { ...q, k: 1.12, a0: 0.96, a1: Math.PI - 0.96, n: 6 }); M.boite(x - w, x + w, y - (y > 20 ? 2.05 : y > 17 ? 2.25 : 2.45), y - (y > 20 ? 1.93 : y > 17 ? 2.12 : 2.32), 0.1, 0.24, T.PIERRE, { c: P, sans: 'b' }); }
    for (const x of [5.7, 9.75, 13.8]) for (const y of [18.4, 14.9, 11.5, 8.1]) M.dans(x, y, 0.1, 0, () => M.face(M.contour({ x: 0, y: -0.17, l: 0.34, h: 0.34, haut: 'rond' }, 0, true, 5).map((p) => [...p, 0.06]), T.ENDUIT, { c: BLANC })); });
  // la bande d'arceaux, les créneaux, le merlon à gradins et sa croix de fer
  M.arceaux(5.2, 14.4, 23.2, 0.36, 0.34, 0.1, 0.24, T.BRIQUE, { ...q, k: 1.05 }); M.boite(4.6, 15, 23.2, 24.1, -0.4, 0.36, T.BRIQUE, { ...q, sans: 's' }); M.creneaux(5.3, 8.3, 24.1, 0.95, -0.3, 0.36, 0.7, 1.12, T.BRIQUE, { ...q, cc: P }); M.creneaux(11.3, 14.4, 24.1, 0.95, -0.3, 0.36, 0.7, 1.12, T.BRIQUE, { ...q, cc: P });
  for (const [w, y] of [[1.35, 24.9], [0.85, 25.7], [0.4, 26.4]]) M.boite(9.8 - w, 9.8 + w, 24, y, -0.3, 0.4, T.BRIQUE, { ...q, sans: 's' }); M.niveau(1, () => { for (const [w, y] of [[1.35, 24.9], [0.85, 25.7], [0.4, 26.4]]) M.boite(9.8 - w - 0.05, 9.8 + w + 0.05, y, y + 0.12, -0.35, 0.45, T.PIERRE, { c: P, sans: 's' }); M.boite(9.77, 9.83, 26.4, 27.5, 0, 0.05, T.FER, { c: '#23211f', sans: '' }); for (const s of [-1, 1]) M.arc(9.8 + s * 0.28, 26.95, 0.2, 0.25, 0, 0.05, T.FER, { c: '#23211f', a0: -1.6, a1: 3.2, n: 8 }); });
}

/** Un long côté : des travées de fenêtres entre des pilastres. l : sa longueur ; n : ses travées ; Y : les étages ; h : le haut du mur ; creneau : crénelé ou droit. */
function cote(M, l, n, Y, h, creneau) {
  const q = { c: BRI, a: 0.2 }, p = l / n, b = []; for (let i = 0; i < n; i++) for (const [y, e] of Y) b.push({ x: (i + 0.5) * p, y, l: p * 0.6, h: e, haut: 'segment', f: 0.32, prof: 0.3, bois: BOIS, carreaux: [0.44, 0.58], e: 0.08, ct: BR2 });
  M.mur(0, l, 0, h, 0, T.BRIQUE, { ...q, baies: b }); M.boite(0, l, 0, 0.8, 0, 0.12, T.PIERRE, { c: P, sans: 'bs', pa: 1 });
  M.niveau(1, () => { for (const w of b) { M.arc(w.x, w.y + w.h - 1.92, 1.95, 2.2, 0, 0.1, T.BRIQUE, { ...q, k: 1.12, a0: 0.83, a1: Math.PI - 0.83, n: 5 }); M.boite(w.x - w.l / 2 - 0.1, w.x + w.l / 2 + 0.1, w.y - 0.14, w.y, 0, 0.16, T.PIERRE, { c: P, sans: 'b' }); } });
  for (let i = 0; i <= n; i++) { const x = Math.min(l - 0.4, Math.max(0.4, i * p)); M.boite(x - 0.42, x + 0.42, 0, h - 0.9, 0, 0.36, T.BRIQUE, { ...q, sans: 'bs' }); if (creneau) { M.boite(x - 0.55, x + 0.55, h - 0.9, h + 1.7, -0.3, 0.5, T.BRIQUE, { ...q, sans: 's' }); M.niveau(1, () => M.boite(x - 0.62, x + 0.62, h + 1.7, h + 1.85, -0.38, 0.58, T.PIERRE, { c: P, sans: '' })); } }
  M.arceaux(0, l, h - 0.1, 0.36, 0.3, 0, 0.22, T.BRIQUE, { ...q, k: 1.05 }); if (creneau) { M.boite(0, l, h, h + 0.6, -0.35, 0.24, T.BRIQUE, { ...q, sans: 's' }); for (let i = 0; i < n; i++) M.creneaux(i * p + 0.75, (i + 1) * p - 0.75, h + 0.6, 0.7, -0.35, 0.24, 0.6, 1.05, T.BRIQUE, { ...q, cc: P }); } else M.moulure([[0, 0], [l, 0]], Macon.corniche(h - 0.1, 0.7, 0.45), T.PIERRE, { c: P });
}

const motteBossut = {
  id: 'motte-bossut', nom: 'Archives du monde du travail', centre: [-86, -46], portee: 80,
  remplace: [[-100, -42], [-126, -28], [-143, -50], [-134, -40], [-133, -22]],
  murs: [{ p: [[-131.4, -31.2], [-126.6, -31.2], [-126.6, -36.5], [-131.4, -36.5]], h: 26 }, { p: [[-123.4, -23.6], [-119.8, -23.6], [-119.8, -20], [-123.4, -20]], h: 37 }, { p: [[-120.4, -15.6], [-114.9, -15.6], [-114.9, -10.1], [-120.4, -10.1]], h: 7 }],
  batir(M) {
    M.facade(A, B, () => {
      const q = { c: BRI, a: 0.2 }, E = [[1.4, 2.9], [5.5, 2.3], [9.05, 2.3], [12.6, 2.2], [16.15, 2.05], [19.6, 1.8]]; courtine(M);
      M.mur(0, 4.8, 0, 23.4, 0, T.BRIQUE, q); M.mur(14.8, LARGE, 0, 23.4, 0, T.BRIQUE, { ...q, baies: [19, 15.4, 11.8, 8.2].map((y) => ({ x: 19.3, y, l: 0.62, h: 2, haut: 'arc', prof: 0.25, bois: BOIS, v: [], t: [0.5], ct: P })) }); M.fronton(17.6, LARGE + 0.2, 23.6, 1.1, -3, 0.15, T.BRIQUE, { ...q, e: 0.25, s: 0.2 });
      pans(M, 1.8, 2.1, 3.95, [[1.2, 8.3, 4.6], [9.3, 13.2, 10.1], [14.2, 17.6, 14.7], [18.6, 23.1, 20]], 23.9, { cache: (a) => Math.sin(a) < -0.8, niche: 0.56 }); couronne(M, 1.8, 2.1, 3.95, 23.9, 2.3, 0.34, 16, true);
      // la cheminée : le donjon à huit pans, son collier, le fût rond, la couronne
      pans(M, 16.35, 1.9, 2.0, [[1.2, 7.9], [8.8, 15.2], [16.1, 22.1]], 22.9, { cache: (a) => Math.sin(a) < -0.8, niche: 0.6 }); couronne(M, 16.35, 1.9, 2.0, 22.9, 1.9, 0.26, 8, true); M.tour(16.35, 1.9, [[1.66, 23.7], [1.6, 26], [1.5, 34.6]], T.BRIQUE, { ...q, n: 18 }); for (const y of [27.5, 30, 32.4]) M.niveau(1, () => M.tour(16.35, 1.9, [[1.56, y], [1.62, y + 0.03], [1.62, y + 0.12], [1.56, y + 0.15]], T.FER, { c: '#4a332b', n: 18 })); couronne(M, 16.35, 1.9, 1.5, 34.7, 2.7, 0.42, 8, false);
      // les longs côtés, la toiture et son lanterneau
      M.dans(LARGE, 0, 0, Math.PI / 2, () => cote(M, C, 11, E, 22.6, true)); M.dans(0, 0, -C, -Math.PI / 2, () => cote(M, C, 11, E, 22.6, true));
      M.boite(0.3, LARGE - 0.3, 22.6, 23.4, -C, -0.3, T.GRAVIER, { c: '#5d5a55', sans: 'fbgds' }); M.boite(6.7, 13.4, 23.3, 25.3, -C, -0.5, T.VERRIERE, { c: '#6f7676', uv: [0.5, 0.95], sans: 'hbs' }); M.deuxPans(6.4, 13.7, -C, -0.4, 25.3, 0.01, T.ARDOISE, { c: ARD }); M.boite(6.4, 13.7, 25.25, 25.7, -C, -0.4, T.ZINC, { c: ARD, sans: 'bs' });
      // le corps en travers, puis la filature du bout, plus haute, sous son toit blanc
      M.dans(0, 0, -C, 0, () => { M.boite(-4.2, 6.6, 0, 27.4, -11, 0, T.BRIQUE, { ...q, sans: 'sgf' }); M.mur(0, 6.6, 0, 27.4, 0, T.BRIQUE, q); M.dans(-4.2, 0, -11, -Math.PI / 2, () => cote(M, 11, 2, [...E, [23.2, 1.9]], 27, false)); M.dans(-4.2, 0, 0, 0, () => M.mur(0, 4.2, 0, 27, 0.02, T.BRIQUE, { ...q, baies: E.map(([y, h]) => ({ x: 2.1, y, l: 1.2, h, haut: 'segment', prof: 0.25, bois: BOIS, ct: BR2 })) })); M.deuxPans(-4.5, 6.9, -11.3, 0.3, 27.5, 2.4, T.TUILE, { c: TUILE, croupes: [3, 3] }); M.boite(6.6, LARGE, 0, 19.5, -11, 0, T.BRIQUE, { ...q, sans: 'fsd', dessus: T.ZINC }); M.dans(LARGE, 0, 0, Math.PI / 2, () => cote(M, 11, 2, E.slice(0, 5), 19.4, false)); });
      const D = FIN - C - 11, F = [[1.3, 3.2], [5.6, 2.9], [9.7, 2.9], [13.8, 2.9], [17.9, 2.9], [22, 2.6]]; M.dans(0, 0, -C - 11, 0, () => { M.dans(LARGE, 0, 0, Math.PI / 2, () => cote(M, D, 13, F, 26.6, false)); M.dans(0, 0, -D, -Math.PI / 2, () => cote(M, D, 13, F, 26.6, false)); M.dans(LARGE, 0, -D, Math.PI, () => cote(M, LARGE, 5, F, 26.6, false)); M.mur(0, LARGE, 18, 26.6, 0, T.BRIQUE, q);
        const t = [0, 1, 2, 3, 4, 5, 6].map((i) => { const u = i / 6; return [u * (LARGE + 0.6) - 0.3, 27.1 + 1.9 * Math.sin(Math.PI * u) ** 0.8]; }); for (let i = 0; i < 6; i++) M.face([[t[i][0], t[i][1], 0.2], [t[i + 1][0], t[i + 1][1], 0.2], [t[i + 1][0], t[i + 1][1], -D - 0.2], [t[i][0], t[i][1], -D - 0.2]], T.ZINC, { c: BLANC }); M.face(t.map((p) => [...p, 0.2]), T.ENDUIT, { c: BLANC }); M.face(t.map((p) => [...p, -D - 0.2]).reverse(), T.ENDUIT, { c: BLANC }); });
      // l'auvent, les deux mâts et leurs traverses
      M.boite(7.2, 13.6, 4.2, 4.55, 0.2, 12.4, T.ENDUIT, { c: BLANC, sans: 'b' }); for (const z of [4.2, 11.8]) for (const x of [7.8, 13]) M.tour(x, z, [[0.09, 0], [0.09, 4.2]], T.FER, { c: BLANC, n: 7 }); M.texte('ARCHIVES NATIONALES DU MONDE DU TRAVAIL', 10.4, 4.24, 0.24, 12.43, { c: '#3a3633', pas: 0.62, feu: 0.6 });
      const tube = (a, b, r) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), u = d.map((v) => v / L), s = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], e = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]], le = Math.hypot(...e), f = e.map((v) => v / le), g = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], an = (p) => Array.from({ length: 7 }, (_, i) => { const w = -(i / 6) * Math.PI * 2; return p.map((v, k) => v + (f[k] * Math.cos(w) + g[k] * Math.sin(w)) * r); }); M.tendre([an(a), an(b)], T.FER, { c: BLANC }); };
      M.feu = 0.8; const G = (t) => [6.4 - 3.6 * t, 4.4 + 24.6 * t, 6.5], H = (t) => [13.2 - 1.4 * t, 29.5 * t, 6.5]; tube(G(0), G(1), 0.17); tube(H(0), H(1), 0.17); for (const [a, b] of [[0.08, 0.22], [0.48, 0.54], [0.86, 0.87]]) tube(G(a), H(b), 0.12); tube([2.6, 0, 6.5], G(0.24), 0.1); tube([11.4, 0, 6.5], H(0.4), 0.1); M.feu = 0;
      M.niveau(1, () => { for (const [a, b] of [[G(0.95), [9.8, 24.6, 0]], [H(0.95), [9.8, 24.6, 0]], [G(0.5), [-4, 4.4, 3]]]) tube(a, b, 0.02); });
      // la grille de fer rouille, ouverte sous l'auvent ; le vieux mur rond
      for (const [x0, x1] of [[-9.6, 6.9], [13.9, 24]]) { M.rect(x0, x1, 0.2, 3, 12.2, T.GRILLE, { c: ROUILLE, pa: 0, uv: [0.2, 2.8] }); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 3) M.boite(x - 0.09, x + 0.09, 0, 3.15, 12.1, 12.3, T.FER, { c: ROUILLE, sans: 's' }); }
      M.tour(26.6, 3.2, [[2.85, 0], [2.85, 5.7], [3.05, 6.0], [3.05, 6.5], [2.4, 6.6]], T.BRIQUE, { ...q, n: 20 }); M.arceauxRonds(26.6, 3.2, 2.85, 5.75, 18, 0.7, 0.16, T.BRIQUE, { ...q, k: 1.08 }); M.tour(26.6, 3.2, [[2.6, 6.55], [0, 6.6]], T.GRAVIER, { c: '#5d5a55', n: 20 }); M.boite(24.9, 26.0, 1, 4.9, 5.7, 5.95, T.ENDUIT, { c: BLANC, sans: '' });
    });
    // l'atelier bas et courbe, le long du boulevard : deux rangs d'arcades aveugles, une frise de corbeaux, l'ardoise
    const K = [[-140.0, -68.2], [-143.8, -55.1], [-145.5, -47.4], [-146.7, -41.0], [-147.7, -34.2], [-140.8, -31.6]], q = { c: '#6e4c41', a: 0.7 }; K.slice(0, -1).forEach((p, i) => M.facade(p, K[i + 1], (l) => {
      const n = Math.max(1, Math.round(l / 2.9)), b = []; for (let k = 0; k < n; k++) for (const [y, h] of [[1.1, 1.7], [4.6, 1.75]]) b.push({ x: ((k + 0.5) * l) / n, y, l: 1.15, h, haut: 'segment', prof: 0.14, ct: BR2, fond: (_, w, z) => M.face(M.contour(w).map((c) => [...c, z]), T.BRIQUE, { c: '#7d5c4f', a: 0.4 }) });
      M.mur(0, l, 0, 7.8, 0, T.BRIQUE, { ...q, baies: b }); M.niveau(1, () => { for (const w of b) M.arc(w.x, w.y + w.h - 0.82, 0.86, 1.1, 0, 0.09, T.BRIQUE, { ...q, k: 1.12, a0: 0.72, a1: Math.PI - 0.72, n: 6 }); }); M.boite(0, l, 3.9, 4.1, 0, 0.12, T.BRIQUE, { ...q, k: 1.1, sans: 'bgd' }); M.arceaux(0, l, 7.6, 0.4, 0.2, 0, 0.18, T.BRIQUE, { ...q, k: 1.06 }); M.moulure([[0, 0], [l, 0]], Macon.corniche(7.6, 0.45, 0.4), T.PIERRE, { c: P });
      if (i === 4) { M.face([[0, 7.8, 0], [l, 7.8, 0], [l - 1.2, 10.1, 0], [4.6, 10.1, 0]], T.BRIQUE, q); return; } M.face([[-0.05, 8.0, 0.35], [l + 0.05, 8.0, 0.35], [l + 0.05, 10.2, -5], [-0.05, 10.2, -5]], T.ARDOISE, { c: ARD }); M.face([[l, 0, -6.2], [0, 0, -6.2], [0, 8, -6.2], [l, 8, -6.2]], T.BRIQUE, q); M.face([[l, 8, -6.2], [0, 8, -6.2], [0, 10.2, -5], [l, 10.2, -5]], T.ARDOISE, { c: ARD });
    }));
  },
};
export default motteBossut;
