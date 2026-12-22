// La Piscine (Albert Baert, 1927-1932 ; musée depuis 2001, Jean-Paul Philippon). Relevée le 22/12/2026 sur les photos de
// rue de la ville (Panoramax), l'orthophoto et le LiDAR HD de l'IGN.
//
// Côté rue : l'ancienne filature sous ses sheds de tuiles, puis le portail des bains municipaux, pierre rose, arcs romans et
// loggia. Derrière : la grande nef voûtée du bassin, un soleil de verre à chaque bout, et le cloître autour de son jardin.
import { T, Macon } from '../macon.js';

const S = '#a08a7a', S2 = '#857062', BR = '#6c5042', BR2 = '#73503f', P = '#b7afa1', ZN = '#a4a9ab', TU = '#87503f', FER = '#1d1e1f';
const p = { c: S }, br = { c: BR }, br2 = { c: BR2 }, pi = { c: P };

/** Le portail des bains : x = 0 son axe, z = 0 la rue. */
function portail(M) {
  const w = 3.68, H = 9.1, yb = 3.62, arcs = (x, r, n) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI - (Math.PI * i) / n; return [x + Math.cos(a) * r, yb + Math.sin(a) * r]; }); M.feu = 0.9;
  const loge = [-2, -1, 0, 1, 2].map((i) => ({ x: i * 0.96, y: 6.68, l: 0.7, h: 1.58, haut: 'arc', prof: 0.5, ct: S2, bois: '#3a332d', v: 2, t: [0.25, 0.5], e: 0.05 }));
  M.mur(-w, w, 0, H, 0, T.PIERRE, { ...p, pa: 1, baies: loge, bord: [[-w, 0], [-2.86, 0], ...arcs(-2.46, 0.4, 6), ...arcs(0, 1.38, 14), ...arcs(2.46, 0.4, 6), [2.86, 0], [w, 0], [w, H], [-w, H]] });
  // les trois arcs, leurs rangs de perles
  for (const [x, r, n] of [[0, 1.38, 16], [-2.46, 0.4, 9], [2.46, 0.4, 9]]) { M.arc(x, yb, r, r + 0.24, -0.6, 0.1, T.PIERRE, { ...p, n }); M.niveau(1, () => M.arc(x, yb, r + 0.03, r + 0.15, 0.1, 0.18, T.PIERRE, { alterne: [S, '#5d4c42'], n: n * 3 })); }
  // le porche : ses marches, la porte de bois, l'ombre
  M.rect(-2.9, 2.9, 0, 5.1, -2.7, T.PIERRE, { ...p, k: 0.55 }); M.face([[-2.9, 0, 0], [-2.9, 0, -2.7], [-2.9, 5.1, -2.7], [-2.9, 5.1, 0]], T.PIERRE, { ...p, k: 0.5 }); M.face([[2.9, 0, -2.7], [2.9, 0, 0], [2.9, 5.1, 0], [2.9, 5.1, -2.7]], T.PIERRE, { ...p, k: 0.5 }); M.face([[-2.9, 5.1, -2.7], [2.9, 5.1, -2.7], [2.9, 5.1, 0], [-2.9, 5.1, 0]], T.ENDUIT, { c: '#6d5a4c' });
  { const b = { x: 0, y: 1.3, l: 2.1, h: 3.2, haut: 'arc' }; M.face(M.contour(b).map((q) => [...q, -2.66]), T.VERRE, { q: [0, 2.9, 2.1, 3.2, -2.66], a: 0.31, pa: 2 }); M.boite(-0.98, 0.98, 1.3, 3.45, -2.66, -2.6, T.PORTE, { c: '#4c2b1d', q: [0, 2.37, 1.96, 2.15, -2.6], pa: 0, sans: 'bgdhs' }); M.cadre(M.jambage(b), [[0, -2.66], [0, -2.5], [0.2, -2.46], [0.24, -2.66]], T.PIERRE, p); }
  for (let i = 0; i < 5; i++) M.boite(-1.38, 1.38, 0, 0.26 * (i + 1), -2.7, 0.35 - i * 0.32, T.PIERRE, { c: '#9b958a', sans: 'bs' }); for (const s of [-1, 1]) { M.boite(s * 2.42 - 0.44, s * 2.42 + 0.44, 0, 1.25, -2.6, -0.12, T.PIERRE, { ...p, sans: 'bs' }); M.garde(s * 2.42 - 0.42, s * 2.42 + 0.42, 1.25, 0.95, -0.3, -0.2, { pa: 1, c: FER }); }
  // les colonnes trapues, les piles d'angle, les coussinets cubiques
  for (const s of [-1, 1]) {
    const x = s * 1.72; M.boite(x - 0.4, x + 0.4, 0, 0.95, -0.5, 0.16, T.PIERRE, { ...p, sans: 'bs' }); M.tour(x, -0.14, [[0.38, 0.95], [0.38, 1.08], [0.29, 1.2], [0.27, 1.3], [0.25, 2.72], [0.3, 2.78], [0.3, 2.86], [0.36, 3.05]], T.PIERRE, { ...p, n: 12 }); M.boite(x - 0.38, x + 0.38, 2.98, 3.28, -0.5, 0.2, T.PIERRE, { ...p, sans: 'b' }); M.boite(x - 0.44, x + 0.44, 3.28, 3.5, -0.56, 0.26, T.PIERRE, { ...p, sans: 'b' });
    const a = s < 0 ? -w - 0.04 : 2.86, b = a + 0.86; M.boite(a, b, 0, 0.95, 0, 0.14, T.PIERRE, { ...p, sans: 'bs' }); M.boite(a, b, 2.98, 3.5, 0, 0.16, T.PIERRE, p); M.niveau(1, () => { for (let k = 0; k < 4; k++) { M.boite(a + 0.06 + k * 0.2, a + 0.18 + k * 0.2, 3.04, 3.24, 0.16, 0.2, T.PIERRE, { c: S2, sans: 'b' }); M.boite(x - 0.34 + k * 0.18, x - 0.24 + k * 0.18, 3.02, 3.22, 0.2, 0.24, T.PIERRE, { c: S2, sans: 'b' }); } });
  }
  M.moulure([[-w, 0], [w, 0]], [[0, 5.55], [0.1, 5.58], [0.14, 5.68], [0, 5.76]], T.PIERRE, { ...p, ombre: 0 });
  // la loggia : colonnettes roses, arcs jumeaux, l'appui et ses consoles
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.96; M.tour(x, 0.1, [[0.13, 6.68], [0.13, 6.78], [0.085, 6.84], [0.08, 7.62], [0.1, 7.66], [0.15, 7.82]], T.PIERRE, { c: '#b1938a', n: 8 }); M.boite(x - 0.18, x + 0.18, 7.8, 8.0, -0.05, 0.26, T.PIERRE, { ...p, sans: 'b' }); M.boite(x - 0.09, x + 0.09, 5.86, 6.5, 0, 0.44, T.PIERRE, { ...p, sans: 'b' }); }
  for (const b of loge) { M.arc(b.x, 7.91, 0.35, 0.49, -0.1, 0.16, T.PIERRE, { ...p, n: 9 }); const a = b.x - 0.39, c = b.x + 0.39; M.face([[a, 5.96, 0.06], [c, 5.96, 0.06], [c, 6.5, 0.36], [a, 6.5, 0.36]], T.MOTIF, { c: '#8a6846', pa: 3, uv: [5.9, 0.3] }); } M.boite(-2.66, 2.66, 6.5, 6.68, 0, 0.48, T.PIERRE, { ...p, sans: 'b' });
  M.niveau(1, () => M.texte('BAINS MUNICIPAUX', 0, 8.5, 0.44, 0.03, { c: '#8f5a33', pas: 0.7 }));
  // l'auvent : ses corbeaux, sa frise penchée, les cornes des angles
  const tour = [[-w, -0.8], [-w, 0], [w, 0], [w, -0.8]]; M.moulure(tour, [[0, 9.0], [0.1, 9.02], [0.12, 9.14], [0.3, 9.5], [0.34, 9.56]], T.PIERRE, { ...p, bouts: false, ombre: 0.5 }); M.moulure(tour, [[0.34, 9.56], [0.74, 10.72]], T.MOTIF, { c: '#77604f', pa: 3, uv: [9.5, 0.58], bouts: false, ombre: 0 }); M.moulure(tour, [[0.74, 10.72], [0.86, 10.76], [0.9, 11.05], [0, 11.12]], T.PIERRE, { ...p, bouts: false, ombre: 0 });
  M.modillons(-w, w, 9.06, 0.46, 0.02, 0.34, 0.2, 0.56, T.PIERRE, p); M.niveau(1, () => { for (const s of [-1, 1]) M.tendre([0, 1, 2, 3].map((k) => { const x = s * (w + 0.6 + k * 0.09), y = 11.05 + k * 0.24, e = 0.13 - k * 0.03; return [[x - e, y, 0.7 - e], [x + e, y, 0.7 - e], [x + e, y, 0.7 + e], [x - e, y, 0.7 + e], [x - e, y, 0.7 - e]].map((q) => [q[0], q[1] + (k === 3 ? 0.05 : 0), q[2]]); }).map((a) => (s > 0 ? a : a)), T.PIERRE, p); }); M.feu = 0;
}

/** L'ancienne filature : ses murs, sa bande de zinc, huit sheds de tuiles. */
function filature(M) {
  M.facade([-926.5, -408.4], [-937.5, -365], (L) => {
    const n = 14, B = Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) * L) / n, y: 3.7, l: 1.15, h: 2.0, haut: 'segment', prof: 0.35, bois: '#4a443d', v: [0.5], t: [0.6], pa: 1 })); M.mur(0, L, 0, 7.5, 0, T.BRIQUE, { ...br, baies: B }); M.boite(0, L, 0, 1.5, 0, 0.08, T.ENDUIT, { c: '#77736b', sans: 'bs' });
    for (let i = 0; i <= n; i++) { const x = Math.min(L - 0.3, Math.max(0.3, (i * L) / n)); M.boite(x - 0.3, x + 0.3, 0, 7.1, 0, 0.16, T.BRIQUE, { ...br, sans: 'bhs' }); } for (const b of B) { M.boite(b.x - 0.72, b.x + 0.72, 3.52, 3.7, 0, 0.14, T.PIERRE, pi); M.niveau(1, () => M.arc(b.x, 3.7 + 2.0 - 0.99, 0.98, 1.2, 0, 0.05, T.BRIQUE, { c: '#5c4034', a0: 0.95, a1: 2.19, n: 5, dedans: false })); }
    M.boite(0, L, 7.1, 7.5, 0, 0.2, T.BRIQUE, br); M.face([[-0.1, 7.5, 0.34], [L + 0.1, 7.5, 0.34], [L + 0.1, 8.35, -1.5], [-0.1, 8.35, -1.5]], T.ZINC, { c: ZN }); M.boite(-0.1, L + 0.1, 7.42, 7.5, -0.1, 0.36, T.ZINC, { c: '#6f7577', sans: 'h' });
    const s = 3.2; for (let i = 0; i < 8; i++) { const z = -1.5 - i * s; M.deuxPans(0.2, L - 0.4, z - s, z, 7.5, 1.15, T.TUILE, { c: TU, croupes: [1.0, 0], mp: T.BRIQUE, cp: BR }); if (i === 3) M.niveau(1, () => { for (let k = 0; k < 6; k++) M.boite(4 + k * 6, 5.3 + k * 6, 8.1, 8.72, z - 0.9, z - 0.2, T.VERRIERE, { c: '#b8bdbf', pa: 1, uv: [0.3, 0.35], sans: 'bs' }); }); }
  });
  M.facade([-898.3, -403.6], [-923.9, -410.1], (L) => { const n = 7, B = Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) * L) / n, y: 2.7, l: 1.25, h: 2.7, haut: 'segment', prof: 0.35, bois: '#57524a', v: [0.5], t: [0.62], pa: 1 })); M.mur(0, L, 0, 7.2, 0, T.BRIQUE, { ...br2, baies: B }); M.boite(0, L, 0, 1.1, 0, 0.1, T.ENDUIT, { c: '#77736b', sans: 'bs' }); for (const b of B) { M.boite(b.x - 0.8, b.x + 0.8, 2.5, 2.7, 0, 0.14, T.PIERRE, pi); M.niveau(1, () => M.arc(b.x, 2.7 + 2.7 - 1.08, 1.08, 1.34, 0, 0.06, T.BRIQUE, { c: '#5c4034', a0: 0.95, a1: 2.19, n: 5, dedans: false })); } for (let i = 0; i <= n; i++) { const x = Math.min(L - 0.3, Math.max(0.3, (i * L) / n)); M.boite(x - 0.3, x + 0.3, 0, 6.7, 0, 0.14, T.BRIQUE, { ...br2, sans: 'bhs' }); } M.boite(0, L, 6.7, 7.3, -0.3, 0.22, T.BRIQUE, br2); M.boite(-0.1, L + 0.1, 7.3, 7.48, -0.4, 0.3, T.PIERRE, pi); });
  M.facade([-923.9, -410.1], [-926.5, -408.4], (L) => { M.mur(0, L, 0, 7.4, 0, T.BRIQUE, { ...br2, baies: [{ x: L / 2, y: 2.7, l: 1.2, h: 2.7, haut: 'segment', prof: 0.3, bois: '#57524a', pa: 1 }] }); M.boite(0, L, 7.2, 7.5, -0.3, 0.24, T.PIERRE, pi); }); M.facade([-909.7, -357.9], [-898.3, -403.6], (L) => { M.mur(0, L, 0, 7.5, 0, T.BRIQUE, { ...br, baies: Array.from({ length: 8 }, (_, i) => ({ x: ((i + 0.5) * L) / 8, y: 1.2, l: 2.6, h: 4.4, prof: 0.3, bois: '#3b3d3f', carreaux: [0.65, 1.1] })) }); M.boite(0, L, 7.3, 7.6, -0.3, 0.12, T.ZINC, { c: '#6f7577' }); });
}

/** L'aile de brique de la rue des Champs : la porte cochère, le corps haut, les huit grandes baies. */
function aile(M) {
  M.facade([-948.3, -323], [-961.8, -270.5], (L) => {
    const filets = (a, b, Y, z = 0) => M.niveau(1, () => { for (const y of Y) M.boite(a, b, y, y + 0.09, z, z + 0.09, T.BRIQUE, { c: '#57402f', sans: 'b' }); }), C = '#c9c5ba', a = 8.6, b = 19.6;
    M.mur(0, a, 0, 8.6, 0, T.BRIQUE, { ...br, baies: [{ x: 3.4, y: 0.02, l: 3.6, h: 4.5, haut: 'segment', prof: 0.5, fond: M.porte, cp: '#8f948f', pp: 2 }] }); M.arc(3.4, 4.52 - 3.1, 3.1, 3.5, 0, 0.12, T.BRIQUE, { c: '#7d4a37', a0: 0.95, a1: 2.19, n: 9 }); filets(0, a, [5.4, 5.7, 6.0]); M.boite(0, a, 8.2, 8.7, -0.35, 0.16, T.PIERRE, { c: '#8d877c' }); M.boite(0, a, 6.5, 7.9, 0, 0.07, T.BRIQUE, br2);
    M.dans(0, 0, 0.12, 0, () => { // le corps haut
      const X = [a + 1.9, (a + b) / 2, b - 1.9], B = [...[a + 2.6, b - 2.6].map((x) => ({ x, y: 1.6, l: 1.5, h: 2.7, haut: 'segment', prof: 0.35, bois: '#33302c', v: 3, t: 3 })), ...X.flatMap((x) => [{ x, y: 6.5, l: 1.35, h: 2.3 }, { x, y: 10.4, l: 1.35, h: 2.7 }, { x, y: 14.1, l: 1.35, h: 2.2 }].map((q) => ({ ...q, prof: 0.3, bois: C, v: [0.5], t: [0.66] })))];
      M.mur(a, b, 0, 17.4, 0, T.BRIQUE, { ...br, baies: B }); M.boite(a, b, 0, 17.4, -0.12, 0, T.BRIQUE, { ...br, sans: 'fbhs' }); for (const q of B.slice(2)) { M.boite(q.x - 0.95, q.x + 0.95, q.y + q.h, q.y + q.h + 0.34, 0, 0.1, T.PIERRE, { c: '#c6c0b3' }); M.boite(q.x - 0.85, q.x + 0.85, q.y - 0.18, q.y, 0, 0.14, T.PIERRE, pi); } for (const q of B.slice(0, 2)) M.arc(q.x, q.y + q.h - 1.3, 1.3, 1.66, 0, 0.1, T.PIERRE, { c: '#c6c0b3', a0: 0.95, a1: 2.19, n: 7 });
      M.boite(a, b, 0, 1.1, 0, 0.12, T.PIERRE, { c: '#7f7a70', sans: 'bs' }); filets(a, b, [5.2, 5.5, 5.8, 9.5, 13.5]); M.boite(a, b, 16.75, 17.0, 0, 0.08, T.PIERRE, { c: '#c6c0b3' }); M.moulure([[a, -8], [a, 0], [b, 0], [b, -8]], Macon.corniche(17.3, 0.7, 0.55), T.PIERRE, { c: '#8d877c', bouts: false });
      // il s'enfonce vers l'est : ses flancs, son toit de verre et de tuiles
      const D = 37; M.dans(b, 0, 0, Math.PI / 2, () => M.mur(0, D, 0, 17.4, 0, T.BRIQUE, { ...br, baies: Array.from({ length: 9 }, (_, i) => ({ x: 2.4 + i * 4, y: 11, l: 2.2, h: 4.2, haut: 'segment', prof: 0.3, bois: C, carreaux: [0.55, 0.7] })) })); M.dans(a, 0, -D, -Math.PI / 2, () => M.mur(0, D, 0, 17.4, 0, T.BRIQUE, { ...br, baies: Array.from({ length: 9 }, (_, i) => ({ x: 2.4 + i * 4, y: 11, l: 2.2, h: 4.2, haut: 'segment', prof: 0.3, bois: C, carreaux: [0.55, 0.7] })) })); M.dans(b, 0, -D, Math.PI, () => M.rect(0, b - a, 0, 17.4, 0, T.BRIQUE, br));
      const m = (a + b) / 2; for (const s of [-1, 1]) { const F = [[m + s * 1.2, 19.1, -D + 0.3], [m + s * 1.2, 19.1, -0.6], [m + s * (b - m + 0.2), 17.9, -0.6], [m + s * (b - m + 0.2), 17.9, -D + 0.3]]; M.face(s > 0 ? F : F.reverse(), T.VERRIERE, { c: '#b9bdbe', pa: 1, uv: [0.45, 1.1] }); const G = [[m, 19.9, -D + 0.3], [m, 19.9, -0.6], [m + s * 1.5, 19.0, -0.6], [m + s * 1.5, 19.0, -D + 0.3]]; M.face(s > 0 ? G : G.reverse(), T.TUILE, { c: TU }); } M.face([[a - 0.2, 17.9, -0.55], [b + 0.2, 17.9, -0.55], [m, 19.9, -0.55]], T.BRIQUE, br);
    });
    { // les huit baies, les panneaux aveugles au-dessous
      const n = 8, w = (L - b) / n, B = []; for (let i = 0; i < n; i++) B.push({ x: b + (i + 0.5) * w, y: 6.3, l: 2.3, h: 2.9, haut: 'segment', prof: 0.35, bois: '#d3d0c6', carreaux: [0.46, 0.58] }); M.mur(b, L, 0, 10.3, 0, T.BRIQUE, { ...br2, baies: B }); M.boite(b, L, 0, 1.0, 0, 0.12, T.PIERRE, { c: '#7f7a70', sans: 'bs' }); filets(b, L, [5.1, 5.4, 5.7]);
      for (const q of B) { M.boite(q.x - 1.3, q.x + 1.3, 6.12, 6.3, 0, 0.14, T.PIERRE, pi); M.arc(q.x, q.y + q.h - 2.0, 2.0, 2.34, 0, 0.09, T.PIERRE, { c: '#c6c0b3', a0: 0.95, a1: 2.19, n: 7 }); M.boite(q.x - 0.17, q.x + 0.17, 9.2, 9.72, 0, 0.17, T.PIERRE, { c: '#c6c0b3' }); M.niveau(1, () => { for (const [x0, x1, y0, y1] of [[q.x - 1.7, q.x + 1.7, 4.5, 4.62], [q.x - 1.7, q.x + 1.7, 2.6, 2.72], [q.x - 1.7, q.x - 1.58, 2.72, 4.5], [q.x + 1.58, q.x + 1.7, 2.72, 4.5]]) M.boite(x0, x1, y0, y1, 0, 0.09, T.BRIQUE, { c: '#57402f', sans: 'b' }); }); } for (let i = 0; i < n; i++) M.boite(b + i * w - 0.28, b + i * w + 0.28, 5.8, 10.0, 0, 0.12, T.BRIQUE, { ...br2, sans: 'bhs' }); M.boite(b, L, 9.95, 10.4, -0.3, 0.26, T.BRIQUE, { c: '#5d4538' }); M.deuxPans(b, L, -8.3, 0.2, 10.4, 1.3, T.ARDOISE, { c: '#6f7375', croupes: [0, 2.5] });
      M.dans(L, 0, 0, Math.PI / 2, () => { M.mur(0, 8.2, 0, 10.3, 0, T.BRIQUE, { ...br2, baies: [{ x: 4.1, y: 6.3, l: 2.3, h: 2.9, haut: 'segment', prof: 0.35, bois: '#d3d0c6', carreaux: [0.46, 0.58] }] }); M.boite(0, 8.2, 9.95, 10.4, -0.3, 0.26, T.BRIQUE, { c: '#5d4538' }); M.boite(0, 8.2, 0, 1, 0, 0.12, T.PIERRE, { c: '#7f7a70', sans: 'bs' }); }); M.dans(L, 0, -8.2, Math.PI, () => M.mur(0, L - b, 0, 10.4, 0, T.BRIQUE, { ...br2, baies: Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * w, y: 5.5, l: 2.2, h: 3.2, haut: 'segment', prof: 0.3, bois: '#d3d0c6', carreaux: [0.46, 0.58] })) }));
    }
  });
}

/** Un soleil de verre : le demi-disque, ses rayons, son cadre. (x, y) son centre, r son rayon. */
function soleil(M, x, y, z, r) {
  const n = 18, q = (a, k) => [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, z]; for (let i = 0; i < n; i++) { const a = (Math.PI * i) / n, b = (Math.PI * (i + 1)) / n; M.face([q(a, 0.3), q(a, 0.66), q(b, 0.66), q(b, 0.3)], T.VITRAIL, { c: i % 2 ? '#ffb347' : '#ffe39a', pa: 1, a: i / n }); M.face([q(a, 0.66), q(a, 1), q(b, 1), q(b, 0.66)], T.VITRAIL, { c: i % 2 ? '#ff8f3a' : '#ffd070', pa: 1, a: (i + 0.5) / n }); }
  M.face(Array.from({ length: 13 }, (_, i) => q((Math.PI * i) / 12, 0.3)), T.VITRAIL, { c: '#fff0b8', pa: 1, a: 0.4 }); M.niveau(1, () => { for (let i = 1; i < n; i++) { const a = (Math.PI * i) / n, c = Math.cos(a), s = Math.sin(a), e = 0.05; M.face([[x + c * r * 0.3 + s * e, y + s * r * 0.3 - c * e, z + 0.05], [x + c * r + s * e, y + s * r - c * e, z + 0.05], [x + c * r - s * e, y + s * r + c * e, z + 0.05], [x + c * r * 0.3 - s * e, y + s * r * 0.3 + c * e, z + 0.05]], T.FER, { c: '#40403e' }); } }); M.arc(x, y, r, r + 0.5, z - 0.05, z + 0.3, T.PIERRE, { ...pi, n: 20 }); M.arc(x, y, r * 0.28, r * 0.32, z, z + 0.08, T.FER, { c: '#40403e', n: 12 }); M.boite(x - r - 0.5, x + r + 0.5, y - 0.4, y, z - 0.05, z + 0.34, T.PIERRE, pi);
}
/** La nef du bassin : une voûte d'argent de soixante mètres, un soleil au levant, l'autre au couchant. */
function nef(M) {
  M.facade([-835.6, -330.3], [-858.2, -335], (L) => {
    const D = 64, y = 9.4, v = { x: L / 2, y, l: L, h: 8.2, haut: 'segment', f: 8.2 }, C = M.contour(v, 0, true, 16).slice(1), bout = () => { M.mur(0, L, 0, y, 0, T.BRIQUE, { ...br2, baies: [-2, -1, 0, 1, 2].map((i) => ({ x: L / 2 + i * 3.6, y: 2.4, l: 2, h: 4.6, haut: 'arc', prof: 0.35, bois: '#c9c5ba', carreaux: [0.5, 0.6] })) }); M.face([[0, y, 0], [L, y, 0], ...C.slice(1, -1).map((q) => [...q, 0])], T.BRIQUE, br2); soleil(M, L / 2, y + 0.6, 0.06, 5.6); M.cadre(M.jambage(v), [[-0.7, 0], [-0.7, 0.16], [0, 0.22], [0.12, 0.22], [0.12, -0.5]], T.PIERRE, { ...pi, bouts: true }); };
    bout(); M.dans(L, 0, -D, Math.PI, bout); for (let i = 0; i + 1 < C.length; i++) { const a = C[i], b = C[i + 1]; M.face([[a[0], a[1], 0], [a[0], a[1], -D], [b[0], b[1], -D], [b[0], b[1], 0]], T.ZINC, { c: '#b9bec1' }); }
    for (const s of [0, 1]) M.dans(s ? L : 0, 0, s ? 0 : -D, s ? Math.PI / 2 : -Math.PI / 2, () => { M.mur(0, D, 0, y, 0, T.BRIQUE, { ...br2, baies: Array.from({ length: 12 }, (_, i) => ({ x: ((i + 0.5) * D) / 12, y: 5.4, l: 2.6, h: 2.8, prof: 0.3, bois: '#c9c5ba', carreaux: [0.52, 0.56] })) }); for (let i = 0; i <= 12; i++) M.boite(Math.max(0, (i * D) / 12 - 0.35), Math.min(D, (i * D) / 12 + 0.35), 0, y - 0.4, 0, 0.5, T.BRIQUE, { ...br2, sans: 'bs' }); M.boite(0, D, y - 0.4, y + 0.1, -0.2, 0.6, T.PIERRE, pi); });
    M.niveau(1, () => { for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const x = L / 2 + s * 6.2, z = -6 - i * 8.7; M.boite(x - 0.8, x + 0.8, 14.4, 16.1, z - 1.1, z, T.ZINC, { c: '#585e61', sans: 's', dessus: T.VERRIERE, uv: [0.4, 0.5] }); } });
  });
}
/** Le cloître : quatre ailes sous des verrières claires, le jardin au milieu. */
function cloitre(M) {
  const E = [[-906.6, -330.8], [-922.1, -291.3], [-884.8, -277], [-872.4, -318.8]], I = [[-899.3, -328.6], [-911.8, -299.1], [-887.6, -289.8], [-878, -318.4]], h = 8.7, v = (p, y) => [p[0] - M.x, y, p[1] - M.z];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, m = [0, 1].map((k) => [(E[k ? j : i][0] * 0.45 + I[k ? j : i][0] * 0.55), (E[k ? j : i][1] * 0.45 + I[k ? j : i][1] * 0.55)]); M.face([v(E[i], h), v(E[j], h), v(m[1], h + 1.5), v(m[0], h + 1.5)], T.ZINC, { c: '#a9aeb0' }); M.face([v(I[j], h), v(I[i], h), v(m[0], h + 1.5), v(m[1], h + 1.5)], T.VERRIERE, { c: '#c5c9ca', pa: 1, uv: [0.5, 1.2] }); }
  const mur = (l, c, n) => { M.mur(0, l, 0, h, 0, T.BRIQUE, { c, baies: Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) * l) / n, y: 0.8, l: 2.4, h: 5.2, haut: 'arc', prof: 0.35, bois: '#c9c5ba', carreaux: [0.48, 0.6] })) }); M.moulure([[0, 0], [l, 0]], Macon.corniche(h - 0.45, 0.45, 0.35), T.PIERRE, pi); };
  M.facade(E[0], E[1], (l) => mur(l, BR2, 9)); M.facade(E[1], E[2], (l) => mur(l, BR2, 8)); M.tourner([I[1], I[0], I[3], I[2], I[1]], (_, l) => mur(l, '#7a5848', Math.round(l / 4)));
  M.dalle(I, 0.06, T.GRAVIER, { c: '#5e5a48' }); const k = (a, b) => [I[0][0] * (1 - a) * (1 - b) + I[3][0] * a * (1 - b) + I[1][0] * (1 - a) * b + I[2][0] * a * b, I[0][1] * (1 - a) * (1 - b) + I[3][1] * a * (1 - b) + I[1][1] * (1 - a) * b + I[2][1] * a * b]; M.niveau(1, () => { for (let a = 0; a < 4; a++) for (let b = 0; b < 6; b++) { const P = [[0.08 + a * 0.22, 0.06 + b * 0.155], [0.26 + a * 0.22, 0.06 + b * 0.155], [0.26 + a * 0.22, 0.17 + b * 0.155], [0.08 + a * 0.22, 0.17 + b * 0.155]].map((q) => k(...q)), t = 0.4 + M.hasard() * 0.7, c = ['#2f3d1c', '#3b4a20', '#4a4a26', '#33421f'][(a + b) % 4]; M.dalle(P, t, T.GRAVIER, { c }); M.tourner([...P, P[0]].reverse(), (_, l) => M.rect(0, l, 0, t, 0, T.GRAVIER, { c, k: 0.7 })); } });
}

const piscine = {
  id: 'piscine', nom: 'La Piscine', centre: [-895, -335], portee: 95,
  remplace: [[-917, -385], [-925, -358.5], [-938, -349.5], [-930, -343.6], [-957, -285], [-858, -370], [-894, -357.6], [-840, -360], [-910, -357]],
  batir(M) {
    filature(M); aile(M); nef(M); cloitre(M);
    M.facade([-937.5, -365], [-943.2, -343.9], (L) => {
      // le bloc de panneaux gris, ses fenêtres carrées, l'entrée des ateliers
      const a = 8.55, m = 12.95; M.mur(0, a, 3.9, 8.7, 0, T.ENDUIT, { c: '#8e8b84', baies: [1.3, 3.3, 5.3, 7.3].map((x) => ({ x, y: 5.6, l: 0.8, h: 1.25, prof: 0.2, bois: '#26282a', v: [], t: [], pa: 1 })) }); M.niveau(1, () => { for (let x = 1.42; x < a; x += 1.42) M.rect(x - 0.012, x + 0.012, 3.9, 8.7, 0.006, T.ENDUIT, { c: '#6f6c66' }); for (const y of [5.1, 6.3, 7.5]) M.rect(0, a, y - 0.012, y + 0.012, 0.006, T.ENDUIT, { c: '#6f6c66' }); }); M.boite(0, a, 8.6, 8.85, -0.3, 0.08, T.ZINC, { c: '#4d5254' });
      M.mur(0, a, 0, 3.9, -0.12, T.BRIQUE, { c: '#7b4f40', baies: [{ x: 4.4, y: 0.02, l: 2.2, h: 3.2, prof: 0.4, fond: M.fenetre, bois: '#232527', v: [0.5], t: [0.75], pa: 1 }, { x: 1.7, y: 0.6, l: 2.6, h: 2.7, prof: 0.1, fond: (_, b, z) => M.rect(b.x - b.l / 2, b.x + b.l / 2, b.y, b.y + b.h, z, T.ENDUIT, { c: '#7c4630' }) }, { x: 7.0, y: 0.6, l: 2.4, h: 2.7, prof: 0.1, fond: (_, b, z) => M.rect(b.x - b.l / 2, b.x + b.l / 2, b.y, b.y + b.h, z, T.ENDUIT, { c: '#b9aa8f' }) }] });
      // le portail, entre ses deux piles de brique ; la vieille halle derrière lui
      M.boite(a, a + 0.72, 0, 9, -0.4, 0.02, T.BRIQUE, { ...br, sans: 'bs' }); M.boite(m + 3.66, L - 4.5, 0, 9, -0.4, 0.02, T.BRIQUE, { ...br, sans: 'bs' }); M.dans(m, 0, 0, 0, portail); M.rect(a, L - 4.5, 9, 10.5, -0.6, T.BRIQUE, br);
      { // la halle : un pan d'ardoise sur la rue, puis un toit plat et sa verrière ; au sud, la trace du pignon de la maison voisine
        const e = L - 4.5, P1 = [[0, 0], [26.3, 0], [26.3, 12.1], [4, 12.2], [2.9, 13.2], [0, 10.5]], g3 = { c: '#4c4c49', sans: 'fbgds' };
        M.dans(e, 0, -0.2, Math.PI / 2, () => { M.face(P1.map((q) => [...q, 0]), T.BRIQUE, br); M.rect(26.3, 33.8, 0, 7.6, 0, T.BRIQUE, br); M.moulure([[4, 0], [26.3, 0]], [[0, 12.0], [0.1, 12.02], [0.1, 12.26], [-0.2, 12.28]], T.ZINC, { c: '#7d8385', bouts: true, ombre: 0 }); M.niveau(1, () => M.face([[1.3, 7], [8.4, 7], [5.3, 10.6], [5.2, 11.95], [4.2, 11.95], [4.0, 10.6]].map((q) => [...q, 0.03]), T.ENDUIT, { c: '#a09b90' })); });
        M.dans(a, 0, -34, -Math.PI / 2, () => { M.face(P1.map(([x, y]) => [33.8 - x, y, 0]).reverse(), T.BRIQUE, br); M.rect(0, 7.5, 0, 7.6, 0, T.BRIQUE, br); });
        M.face([[a, 10.5, -0.2], [e, 10.5, -0.2], [e, 13.2, -3.1], [a, 13.2, -3.1]], T.ARDOISE, { c: '#62666a' }); M.face([[e, 12.2, -4.2], [a, 12.2, -4.2], [a, 13.2, -3.1], [e, 13.2, -3.1]], T.ARDOISE, { c: '#62666a' });
        M.boite(a, e, 12.15, 12.2, -26.5, -4.2, T.GRAVIER, g3); M.deuxPans(a + 1.3, e - 1.3, -11.4, -6, 12.2, 2.5, T.VERRIERE, { c: '#b9bdbe', pa: 1, uv: [0.45, 1.1], croupes: [0.7, 0.7] }); M.boite(a, e, 7.55, 7.6, -34, -26.5, T.GRAVIER, g3);
        M.dans(e, 0, -26.5, Math.PI, () => M.rect(0, e - a, 7.6, 12.15, 0, T.BRIQUE, br)); M.dans(e, 0, -34, Math.PI, () => M.rect(0, e - a, 0, 7.6, 0, T.BRIQUE, br));
      }
      // le volume neuf : la brique, la grande vitre au cadre vert
      const g = L - 4.5; M.mur(g, L, 0, 7, 0, T.BRIQUE, { c: '#7d4c3d', baies: [{ x: (g + L) / 2 - 0.1, y: 2.9, l: 3.9, h: 3.85, prof: 0.25, bois: '#2f5a4a', e: 0.12, v: [0.25], t: [], verre: T.VERRE, pa: 2 }] }); M.dans(L, 0, 0, Math.PI / 2, () => { M.mur(0, 5.6, 0, 7, 0, T.BRIQUE, { c: '#7d4c3d', baies: [{ x: 1.1, y: 2.9, l: 1.9, h: 3.85, prof: 0.25, bois: '#2f5a4a', e: 0.12, v: [], t: [], pa: 2 }] }); M.rect(5.6, 29, 0, 7, 0, T.ENDUIT, { c: '#b3b3b0' }); M.boite(0, 29, 6.9, 7.1, -0.3, 0.05, T.ZINC, { c: '#4d5254' }); }); M.boite(g, L, 7, 7.02, -29, 0, T.GRAVIER, { c: '#55544f', sans: 'fbgds' });
      M.boite(0, a, 8.6, 8.62, -30, 0, T.GRAVIER, { c: '#4c4c49', sans: 'fbgds' });
    });
    // la grille de la cour, celle du jardin
    const fer = (A, B, h, mur = 0) => M.facade(A, B, (l) => { if (mur) M.boite(0, l, 0, mur, -0.18, 0.18, T.ENDUIT, { c: '#a59a86', sans: 's' }); M.niveau(1, () => { M.rect(0, l, mur, mur + h, 0, T.GRILLE, { c: FER, pa: 0, uv: [mur, h] }); for (let x = 0; x <= l; x += 2.6) M.boite(x - 0.05, x + 0.05, mur, mur + h + 0.1, -0.05, 0.05, T.FER, { c: FER, sans: 's' }); }); }); fer([-943.2, -343.7], [-945.9, -332.3], 2.5); fer([-862.9, -394.3], [-898.2, -403.4], 2.0, 0.9);
    // les ailes neuves, au nord et à l'est, la salle claire entre les deux
    const bloc = (P, h, c, toit, n = 4.4) => { M.tourner([...P, P[0]], (_, l) => { M.mur(0, l, 0, h, 0, T.BRIQUE, { c, baies: l > 9 ? Array.from({ length: Math.floor(l / n) }, (__, i) => ({ x: ((i + 0.5) * l) / Math.floor(l / n), y: 1.2 + (i % 3) * 1.1, l: 1.5, h: 2.6, prof: 0.3, bois: '#2b2d2f', v: [], t: [], pa: 1 })) : [] }); M.boite(0, l, h - 0.1, h + 0.3, -0.3, 0.06, T.ZINC, { c: '#55595b' }); }); M.dalle(P, h + 0.05, T.GRAVIER, { c: toit }); };
    bloc([[-845.4, -389.9], [-862.6, -394.2], [-871.2, -360], [-857.4, -347]], 9.8, '#6e4a3d', '#4a4b4a'); bloc([[-821.8, -374.5], [-845.2, -388], [-857.2, -346], [-856, -340], [-834, -331.4]], 9.9, '#72503f', '#454748'); bloc([[-859, -346], [-889.4, -355.6], [-900, -353.6], [-905.6, -339.4], [-896, -334.6], [-868, -329]], 12.9, '#8a8278', '#b4b7b6', 6); bloc([[-903.9, -338.8], [-917.4, -342.2], [-920, -316.4], [-912.4, -314.2]], 8.6, '#74503f', '#4a4c4c');
  },
};
export default piscine;
