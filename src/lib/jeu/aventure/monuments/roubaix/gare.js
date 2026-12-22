// La gare de Roubaix, place de la Gare (Sidney Dunnett, 1888). Relevée le 22/12/2026 sur les photos de rue de la ville
// (Panoramax) et le LiDAR HD de l'IGN : 53 m de façade, le pignon de verre à 17,3 m, les pavillons à 20,4 m, l'horloge à 23 m.
//
// Au milieu, la halle : sept travées de fer vert-de-gris et de petits carreaux sous un pignon, la marquise et ses consoles,
// sept arcades de pierre dessous. De chaque côté un lien vitré, puis un pavillon de brique et de pierre à trois lucarnes.
import { T, Macon } from '../macon.js';

const P = '#b9ae99', P2 = '#978d7b', FER = '#8a9b95', FER2 = '#64726f', BRI = '#6c4036', ARD = '#4f545b', ZN = '#878d8f', BOIS = '#c3bfb1', LANT = '#b5b3a8', NOIR = '#1e2021';
const A = [-1179.1, -656.1], B = [-1157.2, -704.4], L = 53.03, XC = L / 2, PAS = 3.03, PAV = 11.4;
/** Le dessous des arbalétriers : la hauteur du pignon à x de l'axe. */
const pente = (x) => 17.3 - (4.85 * Math.abs(x)) / 10.75;

/** Une façade de pavillon : la brique tenue par des harpes de pierre. l : sa largeur ; n : ses travées ; riche : les frontons, le balcon. */
function mur(M, l, n, riche) {
  const o = { c: P }, b = [], h = [], m = 1.0, p = (l - 2 * m) / n; for (let i = 0; i < n; i++) { const x = m + (i + 0.5) * p; b.push({ x, y: 1.4, l: 1.22, h: 3.35, haut: 'segment', prof: 0.32, bois: BOIS, t: [0.7], ct: P2 }); h.push({ x, y: 6.35, l: 1.22, h: 3.3, prof: 0.32, bois: BOIS, t: [0.72], ct: P2 }); }
  M.mur(0, l, 0, 12, 0, T.BRIQUE, { c: BRI, a: 0.35, baies: [...b, ...h] }); M.boite(-0.1, l + 0.1, 0, 0.95, -0.2, 0.16, T.PIERRE, { ...o, pa: 1, c: P2, sans: 'bs' });
  for (const s of [1, -1]) M.harpe(s > 0 ? -0.06 : l + 0.06, 0.95, 11.2, 0, s, T.PIERRE, { ...o, l: [0.8, 1.16], h: 0.4, e: 0.1 }); for (let i = 1; i < n; i++) for (const [y0, y1] of [[0.95, 5.2], [6.2, 11.2]]) M.harpe(m + i * p, y0, y1, 0, 0, T.PIERRE, { ...o, l: [0.52, 0.86], h: 0.4, e: 0.08 });
  for (const q of [...b, ...h]) { const bas = q.haut ? 0.95 : 6.2; for (const s of [-1, 1]) M.harpe(q.x + s * 0.61, bas, q.y + q.h - (q.haut ? 0.2 : 0), 0, s, T.PIERRE, { ...o, l: [0.36, 0.6], h: 0.4, e: 0.09 }); }
  for (const q of b) { M.arc(q.x, 3.62, 1.06, 1.5, 0, 0.13, T.PIERRE, { ...o, a0: 0.95, a1: Math.PI - 0.95, n: 6 }); M.boite(q.x - 0.2, q.x + 0.2, 4.6, 5.3, 0, 0.24, T.PIERRE, { ...o, sans: 'b' }); M.boite(q.x - 0.95, q.x + 0.95, 0.95, 1.4, 0, 0.14, T.PIERRE, { ...o, sans: 'b' }); }
  M.boite(-0.05, l + 0.05, 5.15, 5.5, 0, 0.12, T.PIERRE, { ...o, sans: 'bhs' }); M.moulure([[-0.05, -0.3], [-0.05, 0.1], [l + 0.05, 0.1], [l + 0.05, -0.3]], Macon.corniche(5.5, 0.62, 0.3), T.PIERRE, o);
  for (const q of h) { M.boite(q.x - 0.95, q.x + 0.95, 9.65, 10.35, 0, 0.12, T.PIERRE, { ...o, sans: 'b' }); M.niveau(1, () => { M.moulure([[q.x - 1, 0], [q.x - 1, 0.12], [q.x + 1, 0.12], [q.x + 1, 0]], Macon.corniche(10.35, 0.36, 0.3), T.PIERRE, o); for (const s of [-1, 1]) M.boite(q.x + s * 0.78 - 0.12, q.x + s * 0.78 + 0.12, 9.7, 10.35, 0.1, 0.36, T.PIERRE, { ...o, sans: 'b' }); }); M.garde(q.x - 0.62, q.x + 0.62, 6.35, 0.86, 0, 0.22, { pa: 1 }); }
  // la frise, la corniche, le parapet
  M.boite(-0.04, l + 0.04, 11.15, 11.75, 0, 0.1, T.PIERRE, { ...o, sans: 'bhs' }); M.niveau(1, () => { for (let i = 0; i <= n; i++) { const x = m + i * p; for (const d of [-0.16, 0.16]) M.boite(x + d - 0.09, x + d + 0.09, 10.7, 11.75, 0.08, 0.5, T.PIERRE, { ...o, sans: 'bh' }); } });
  M.moulure([[-0.05, -0.8], [-0.05, 0.08], [l + 0.05, 0.08], [l + 0.05, -0.8]], Macon.corniche(11.7, 0.9, 0.85), T.PIERRE, { ...o, noir: 0.45 }); M.modillons(0.1, l - 0.1, 11.85, 0.26, 0.08, 0.6, 0.2, 0.62, T.PIERRE, o); M.boite(0, l, 12.55, 13.35, -0.6, -0.05, T.PIERRE, { ...o, sans: 's' }); M.boite(-0.06, l + 0.06, 13.3, 13.45, -0.68, 0.03, T.PIERRE, { ...o, sans: '' });
  if (riche) for (const q of h) M.dans(q.x, 12.55, -0.35, 0, () => { // une lucarne de pierre, son fronton
    M.mur(-0.98, 0.98, 0, 2.75, 0.2, T.PIERRE, { ...o, baies: [{ x: 0, y: 0.5, l: 0.98, h: 1.9, prof: 0.28, bois: BOIS, t: [0.7], ct: P2 }] }); M.boite(-0.98, 0.98, 0, 2.75, -2.4, 0.2, T.PIERRE, { ...o, sans: 'fbs' }); for (const s of [-1, 1]) M.boite(s * 0.8 - 0.17, s * 0.8 + 0.17, 0.4, 2.7, 0.2, 0.34, T.PIERRE, { ...o, sans: 'b' });
    M.fronton(-1.1, 1.1, 2.95, 0.95, -0.1, 0.34, T.PIERRE, { ...o, e: 0.2, s: 0.22 }); for (const c of [-1, 1]) { const F = [[c * 1.2, 2.9, 0.4], [c * 1.2, 2.9, -3.2], [0, 4.0, -3.2], [0, 4.0, 0.4]]; M.face(c > 0 ? F : F.reverse(), T.ZINC, { c: ZN }); }
  });
}

/** Un pavillon, de son coin gauche. dehors : -1 le lien est à sa droite, 1 à sa gauche. */
function pavillon(M, x, dehors) {
  const D = 22; M.dans(x, 0, 0, 0, () => {
    mur(M, PAV, 3, true); M.dans(PAV, 0, 0, Math.PI / 2, () => mur(M, D, 6, false)); M.dans(0, 0, -D, -Math.PI / 2, () => mur(M, D, 6, false)); M.dans(PAV, 0, -D, Math.PI, () => mur(M, PAV, 3, false));
    M.comble(0.35, PAV - 0.35, -D + 0.35, -0.35, [[0, 13.2], [0.2, 13.5], [2.55, 19.7], [2.6, 20.05], [2.45, 20.1], [2.45, 20.35]], T.ARDOISE, { c: ARD, cd: ZN }); M.niveau(1, () => { for (const c of [[2.8, -2.8], [PAV - 2.8, -2.8], [2.8, 2.8 - D], [PAV - 2.8, 2.8 - D]]) M.epi(c[0], 20.3, c[1], 0.9, T.ZINC, { c: ZN }); });
    // les lucarnes des flancs, la souche de brique au bord du lien
    for (const z of [-5.4, -11, -16.6]) for (const s of [-1, 1]) M.dans(s > 0 ? PAV - 0.9 : 0.9, 13.3, z, (s * Math.PI) / 2, () => { M.mur(-0.8, 0.8, 0, 2.1, 0, T.ZINC, { c: ZN, baies: [{ x: 0, y: 0.35, l: 0.95, h: 1.4, prof: 0.15, bois: BOIS, t: [] }] }); M.boite(-0.8, 0.8, 0, 2.1, -1.8, 0, T.ZINC, { c: ZN, sans: 'fbs' }); M.fronton(-0.9, 0.9, 2.2, 0.6, -1.8, 0.05, T.ZINC, { c: ZN, e: 0.12, s: 0.12 }); });
    const c = dehors < 0 ? PAV + 0.75 : -0.75; M.boite(c - 0.62, c + 0.62, 6.5, 17.3, -9.4, -7.9, T.BRIQUE, { c: BRI, sans: 's' }); M.boite(c - 0.75, c + 0.75, 16.7, 17.2, -9.55, -7.75, T.PIERRE, { c: P2, sans: '' }); M.niveau(1, () => { for (const d of [-0.3, 0.3]) M.tour(c + d, -8.65, [[0.17, 17.2], [0.15, 18]], T.TUILE, { c: '#7d4a37', n: 7 }); });
  });
}

/** Une travée de fer : les petits carreaux, l'arc, les croisillons au-dessus. x : son milieu (l'axe de la gare est à 0). */
function travee(M, x, haut) {
  const d = PAS / 2, z = -0.45, g = 0.27, H = (u) => pente(u) - 0.42, C = [[x - d, 6.6], [x + d, 6.6], [x + d, H(x + d)], ...(x === 0 ? [[0, H(0)]] : []), [x - d, H(x - d)]]; M.face(C.map((p) => [...p, z]), T.VERRIERE, { c: FER2, q: [x, 6.6, 0.498, 0.86, z] });
  const o = { c: FER }, b = { x, y: 7.25, l: PAS - 2 * g, h: haut - 7.25, haut: 'arc' }, r = b.l / 2, yc = haut - r; M.arc(x, yc, r - 0.07, r + 0.06, z, -0.1, T.FER, { ...o, n: 14 }); M.boite(x - d, x + d, 7.13, 7.27, z, -0.08, T.FER, { ...o, sans: 'bgd' }); M.boite(x - d, x + d, 6.55, 6.68, z, -0.05, T.FER, { ...o, sans: 'bgd' });
  M.face([[x - d, 6.68, -0.16], [x + d, 6.68, -0.16], [x + d, 7.13, -0.16], [x - d, 7.13, -0.16]], T.GRILLE, { c: FER, pa: 3, uv: [0.3, 0] }); M.niveau(1, () => { for (const s of [-1, 1]) M.boite(x + s * (r - 0.0) - 0.05, x + s * r + 0.05, 7.25, yc, z, -0.12, T.FER, { ...o, sans: 'bhs' }); });
  // les écoinçons : ce qui reste entre l'arc et l'arbalétrier, en croisillons
  for (const s of [-1, 1]) { const K = 7, E = []; for (let i = 0; i <= K; i++) { const a = (Math.PI / 2) * (i / K); E.push([x + s * Math.cos(a) * (r + 0.06), yc + Math.sin(a) * (r + 0.06)]); } const F = [[x + s * (d - 0.1), yc], [x + s * (d - 0.1), pente(x + s * d) - 1.05], [x, pente(x) - 1.05]], top = [...E].reverse(), poly = [F[0], F[1], F[2], ...top].map((p) => [...p, -0.2]); M.face(s > 0 ? poly : poly.reverse(), T.GRILLE, { c: FER, pa: 3, uv: [0.95, 0] }); }
}

/** Le pignon de verre et ses arcades : x compte depuis l'axe. */
function halle(M) {
  const o = { c: P }, f = { c: FER };
  for (let k = -3; k <= 3; k++) travee(M, k * PAS, [15.35, 13.95, 12.4, 10.95][Math.abs(k)]);
  // les poteaux à croisillons
  for (let k = -4; k < 4; k++) { const x = (k + 0.5) * PAS, y = pente(x) - 0.4; for (const s of [-1, 1]) M.boite(x + s * 0.21 - 0.045, x + s * 0.21 + 0.045, 6.4, y, -0.45, 0.02, T.FER, { ...f, sans: 'bhs' }); M.rect(x - 0.2, x + 0.2, 6.4, y, -0.06, T.GRILLE, { c: FER, pa: 3, uv: [0.42, 0] }); }
  // les arbalétriers : deux membrures, leurs croisillons ; puis la rive de zinc, ses modillons, le masque de pierre à la pointe
  for (const s of [-1, 1]) { const e = 10.75, q = (u, d, z) => [s * u, pente(u) + d, z], bande = (a, b, z, m, c) => { const F = [q(0, a, z), q(e, a, z), q(e, b, z), q(0, b, z)]; M.face(s > 0 ? F : F.reverse(), m, c); }; bande(-0.52, -0.38, 0.0, T.FER, f); bande(-1.2, -1.06, -0.05, T.FER, f); bande(-1.08, -0.5, -0.1, T.GRILLE, { c: FER, pa: 3, uv: [0.5, 0] });
    M.niveau(2, () => { for (let i = 1; i < 12; i++) { const u = (i / 12) * e; M.boite(s * u - 0.1, s * u + 0.1, pente(u) - 0.36, pente(u) - 0.02, 0, 0.72, T.PIERRE, o); } }); }
  M.cadre([[11.1, 12.32], [0, 17.36], [-11.1, 12.32]], [[-0.4, -0.3], [-0.4, 0.12], [-0.1, 0.2], [0.02, 0.78], [0.3, 0.86], [0.42, 0.86], [0.42, -0.6]], T.PIERRE, { c: '#b9b7ab', bouts: true });
  M.boite(-0.62, 0.62, 15.7, 17.9, 0, 0.95, T.PIERRE, { ...o, sans: 'b' }); M.rect(-0.55, 0.55, 15.8, 17.3, 0.97, T.RELIEF, { ...o, uv: [15.8, 1.5] }); M.boule(0, 16.9, 0.95, 0.46, T.PIERRE, o); M.boite(-0.85, 0.85, 17.7, 18.05, -0.4, 1.05, T.PIERRE, { ...o, sans: '' });
  // le toit de la halle, son pignon arrière vitré
  for (const s of [-1, 1]) { const F = [[s * 11.1, 12.7, 0.6], [s * 11.1, 12.7, -22.4], [0, 17.75, -22.4], [0, 17.75, 0.6]]; M.face(s > 0 ? F : F.reverse(), T.ZINC, { c: '#7b8183' }); const G = [[s * 6.4, 15.0, -2.5], [s * 6.4, 15.0, -20.5], [s * 1.6, 17.18, -20.5], [s * 1.6, 17.18, -2.5]]; M.face(s > 0 ? G : G.reverse(), T.VERRIERE, { c: '#6d7678', uv: [0.5, 1.1], pa: 1 }); }
  M.dans(0, 0, -22, Math.PI, () => { M.face([[-10.9, 6, 0], [10.9, 6, 0], [10.9, 12.6, 0], [0, 17.6, 0], [-10.9, 12.6, 0]], T.VERRIERE, { c: FER2, uv: [0.5, 0.86] }); M.mur(-12.3, 12.3, 0, 6, 0.1, T.BRIQUE, { c: BRI, baies: [-9, -6, -3, 0, 3, 6, 9].map((x) => ({ x, y: 0.1, l: 2, h: 4.4, haut: 'arc', prof: 0.4, bois: NOIR, ct: P2 })) }); });
  // le soubassement : sept arcades de pierre entre des piles à refends
  const b = [-3, -2, -1, 0, 1, 2, 3].map((k) => ({ x: k * PAS, y: 0.05, l: 2.16, h: 4.72, haut: 'segment', f: 0.72, prof: 0.75, bois: NOIR, e: 0.09, v: k % 2 ? [0.5] : [0.25, 0.75], t: [0.56, 0.74], verre: T.VERRE, pa: 2, ct: P2 })); M.mur(-10.75, 10.75, 0, 6.5, 0, T.PIERRE, { ...o, pa: 1, baies: b });
  M.niveau(1, () => { for (const q of b) { M.cadre(M.jambage(q), [[0, 0], [0, 0.1], [0.24, 0.1], [0.24, 0]], T.PIERRE, o); M.boite(q.x - 0.2, q.x + 0.2, 4.5, 5.3, 0, 0.3, T.PIERRE, { ...o, sans: 'b' }); } }); for (let k = -4; k < 4; k++) M.boite((k + 0.5) * PAS - 0.3, (k + 0.5) * PAS + 0.3, 0, 1.0, 0, 0.14, T.PIERRE, { ...o, c: P2, sans: 'bs' });
  M.boite(-10.75, 10.75, 6.2, 6.55, 0, 0.3, T.PIERRE, { ...o, sans: 'bs' });
}

/** Le lien entre la halle et un pavillon : sa pile de pierre, sa porte, sa grande fenêtre de fer. x compte depuis l'axe, à droite. */
function lien(M) {
  const o = { c: P }, a = 10.75, b = 12.35, c = XC - PAV;
  M.boite(a, b, 0, 12.2, -1.6, 0.3, T.PIERRE, { ...o, pa: 2, sans: 'bs' }); M.moulure([[a, -1], [a, 0.3], [b, 0.3], [b, -1]], Macon.corniche(5.6, 0.5, 0.26), T.PIERRE, o); M.moulure([[a - 0.1, -1.2], [a - 0.1, 0.35], [b + 0.05, 0.35], [b + 0.05, -1.2]], Macon.corniche(11.9, 0.85, 0.5), T.PIERRE, o); M.boite(a + 0.1, b - 0.1, 12.7, 13.3, -1.5, 0.3, T.PIERRE, { ...o, sans: 's' });
  M.mur(b, c, 0, 6.5, -0.2, T.PIERRE, { ...o, pa: 1, baies: [{ x: (b + c) / 2, y: 0.05, l: 1.95, h: 4.4, haut: 'segment', f: 0.7, prof: 0.5, bois: '#8d8a80', v: [0.5], t: [0.62], ct: P2 }] }); M.arc((b + c) / 2, 3.35, 1.32, 1.7, -0.2, 0.0, T.PIERRE, { ...o, a0: 0.72, a1: Math.PI - 0.72, n: 8 });
  const x = (b + c) / 2, l = c - b, r = l / 2 - 0.36; M.rect(b, c, 6.5, 11.6, -0.6, T.VERRIERE, { c: FER2, q: [x, 6.5, 0.46, 0.86, -0.6] }); M.arc(x, 9.75, r - 0.06, r + 0.07, -0.6, -0.25, T.FER, { c: FER, n: 12 }); for (const s of [-1, 1]) { M.boite(x + s * (l / 2 - 0.05) - 0.06, x + s * (l / 2 - 0.05) + 0.06, 6.5, 11.6, -0.6, -0.15, T.FER, { c: FER, sans: 'bhs' }); M.boite(x + s * r - 0.05, x + s * r + 0.05, 6.5, 9.75, -0.6, -0.2, T.FER, { c: FER, sans: 'bhs' }); M.rect(Math.min(x + s * r, x + s * (l / 2)), Math.max(x + s * r, x + s * (l / 2)), 6.5, 11.5, -0.24, T.GRILLE, { c: FER, pa: 3, uv: [0.42, 0] }); }
  M.rect(b, c, 11.0, 11.55, -0.22, T.GRILLE, { c: FER, pa: 3, uv: [0.45, 0] }); M.boite(b, c, 10.88, 11.0, -0.6, -0.15, T.FER, { c: FER, sans: 'bgd' }); M.boite(b, c, 6.5, 7.1, -0.6, -0.1, T.PIERRE, { ...o, sans: 'bgds' }); M.moulure([[b, -0.15], [c, -0.15]], Macon.corniche(11.5, 0.75, 0.42), T.PIERRE, { ...o, c: '#b9b7ab' });
  M.boite(b - 1, c, 0, 6.7, -22, -0.7, T.BRIQUE, { c: BRI, sans: 'fgds', dessus: T.ZINC }); M.boite(b - 1.6, b - 1.2, 6, 12.6, -22, -1, T.BRIQUE, { c: BRI, sans: 'fbgs' });
}

/** La marquise : une nappe de fer sur ses consoles, d'un pavillon à l'autre, le nom de la gare à son bord. */
function marquise(M) {
  const x = XC - PAV + 0.9, P1 = 4.1, o = { c: '#59605f' }; M.face([[-x, 6.12, 0], [-x, 6.12, P1 - 1.6], [1.4 - x, 6.12, P1], [x - 1.4, 6.12, P1], [x, 6.12, P1 - 1.6], [x, 6.12, 0]].map((p) => p), T.ZINC, { c: '#7b8182' }); M.face([[-x, 5.84, 0], [-x, 5.84, P1 - 1.6], [1.4 - x, 5.84, P1], [x - 1.4, 5.84, P1], [x, 5.84, P1 - 1.6], [x, 5.84, 0]].reverse(), T.FER, { c: '#8f8a7c' });
  M.moulure([[-x, 0], [-x, P1 - 1.6], [1.4 - x, P1], [x - 1.4, P1], [x, P1 - 1.6], [x, 0]], [[-0.02, 5.8], [0.03, 5.8], [0.05, 5.98], [0.12, 6.1], [0.12, 6.2], [-0.02, 6.22]], T.FER, { ...o, ombre: 0 });
  for (let k = -4; k < 4; k++) M.dans((k + 0.5) * PAS, 0, 0.05, -Math.PI / 2, () => { M.arc(2.3, 3.5, 2.18, 2.28, -0.06, 0.06, T.FER, { c: '#6b6a60', a0: Math.PI / 2, a1: Math.PI, n: 7 }); M.niveau(1, () => { M.boite(0, 3.6, 5.66, 5.84, -0.05, 0.05, T.FER, { c: '#6b6a60', sans: '' }); M.arc(0.95, 4.9, 0.42, 0.5, -0.04, 0.04, T.FER, { c: '#6b6a60', a0: 0, a1: Math.PI * 1.6, n: 9 }); M.arc(2.3, 5.35, 0.2, 0.26, -0.04, 0.04, T.FER, { c: '#6b6a60', a0: 0, a1: Math.PI * 1.7, n: 7 }); }); });
  M.ombre([[-x, 4.0, 0.36], [x, 4.0, 0.36], [x, 5.84, 0.36], [-x, 5.84, 0.36]], [0, 0, 1, 1], 0.6); M.texte('GARE DE ROUBAIX', -0.6, 4.98, 0.66, P1 + 0.05, { c: '#ece8dc', feu: 1, pas: 0.86 }); M.niveau(1, () => M.boite(-6.4, 5.2, 4.9, 4.94, P1, P1 + 0.04, T.FER, { c: '#6b6a60', sans: '' }));
}

/** Le clocheton de l'horloge, à cheval sur la pointe du pignon. */
function lanterne(M) {
  M.dans(0, 0, -2.3, 0, () => {
    const o = { c: LANT, feu: 1 }, k = Math.SQRT2, a = { ...o, plat: true, n: 4, a0: Math.PI / 4 }, z = { ...a, c: '#a3a8a6' }; M.feu = 1;
    M.tour(0, 0, [[2.7 * k, 15.4], [2.55 * k, 16.6], [2.05 * k, 17.6], [1.72 * k, 18.6], [1.6 * k, 19.3]], T.ZINC, z);
    // l'étage à corbeaux
    M.tour(0, 0, [[1.55 * k, 19.25], [1.55 * k, 20.1]], T.PIERRE, a); M.tour(0, 0, [[1.56 * k, 20.1], [2.0 * k, 20.35], [2.02 * k, 20.75], [1.72 * k, 20.85], [1.5 * k, 21.2], [1.42 * k, 21.3]], T.PIERRE, a); for (let i = 0; i < 4; i++) M.dans(0, 0, 0, (i * Math.PI) / 2, () => {
      M.niveau(1, () => { for (const x of [-1.25, -0.62, 0, 0.62, 1.25]) M.boite(x - 0.13, x + 0.13, 19.5, 20.2, 1.5, 1.92, T.PIERRE, { ...o, sans: 'bh' }); });
      // l'étage du cadran
      M.boite(-1.3, 1.3, 21.2, 25.2, 1.0, 1.3, T.PIERRE, { ...o, sans: 'bsh' }); M.rect(-0.95, 0.95, 21.35, 22.15, 1.33, T.RELIEF, { ...o, uv: [21.35, 0.8] }); for (const s of [-1, 1]) M.boite(s * 1.24 - 0.2, s * 1.24 + 0.2, 21.2, 25.1, 1.1, 1.46, T.PIERRE, { ...o, sans: 'bsh' });
      const c = { x: 0, y: 22.42, l: 1.6, h: 1.6, haut: 'rond' }; M.face(M.contour(c, 0, true, 11).map((p) => [...p, 1.34]), T.CADRAN, { q: [0, 23.22, 1.6, 1.6, 1.34] }); M.cadre(M.contour(c, 0, true, 11), [[-0.04, 1.3], [-0.04, 1.44], [0.12, 1.5], [0.2, 1.34]], T.PIERRE, { ...o, ferme: true }); M.boite(-0.9, 0.9, 24.25, 24.55, 1.3, 1.5, T.PIERRE, { ...o, sans: 'b' }); M.arc(0, 24.05, 0.75, 1.0, 1.28, 1.52, T.PIERRE, { ...o, a0: 0.5, a1: Math.PI - 0.5, n: 6 });
      M.niveau(1, () => { for (const s of [-1, 1]) M.boite(s * 1.62 - 0.14, s * 1.62 + 0.14, 25.0, 26.35, 1.48, 1.76, T.PIERRE, { ...o, sans: 's' }); }); });
    M.tour(0, 0, [[1.4 * k, 25.05], [1.75 * k, 25.35], [1.78 * k, 25.75], [1.5 * k, 25.85], [1.36 * k, 26.2]], T.PIERRE, a);
    // le dôme d'écailles, le lanternon, la flèche
    M.tour(0, 0, [[1.42, 26.1], [1.62, 26.5], [1.6, 27.1], [1.36, 27.8], [0.95, 28.35], [0.5, 28.65]], T.ARDOISE, { c: '#8b918f', n: 12, feu: 1 }); M.tour(0, 0, [[0.55, 28.6], [0.6, 28.75], [0.36, 28.9], [0.34, 29.5], [0.52, 29.62], [0.3, 29.95], [0.1, 30.4], [0.04, 31.9], [0, 32]], T.ZINC, { c: '#8f9693', n: 8, feu: 1 }); M.niveau(1, () => { M.boite(-0.45, 0.45, 31.0, 31.06, -0.03, 0.03, T.FER, { c: NOIR, sans: '' }); M.boite(-0.03, 0.03, 31.0, 31.06, -0.45, 0.45, T.FER, { c: NOIR, sans: '' }); }); M.feu = 0;
  });
}

/** Une aile basse, de brique, à baies cintrées. (x0, x1) dans la façade ; elle est dix mètres en arrière. */
function annexe(M, x0, x1) {
  const l = x1 - x0, n = Math.round(l / 3.9), o = { c: P }, face = (w, k) => { const b = Array.from({ length: k }, (_, i) => ({ x: ((i + 0.5) * w) / k, y: 1.25, l: 1.35, h: 2.75, haut: 'segment', prof: 0.3, bois: '#d5d2c7', t: [0.7], ct: P2 })); M.mur(0, w, 0, 5.6, 0, T.BRIQUE, { c: BRI, a: 0.6, baies: b }); M.boite(0, w, 0, 0.7, 0, 0.12, T.PIERRE, { ...o, c: P2, sans: 'bs' }); for (const q of b) { M.arc(q.x, 2.85, 1.25, 1.62, 0, 0.1, T.PIERRE, { ...o, a0: 0.95, a1: Math.PI - 0.95, n: 6 }); for (const s of [-1, 1]) M.harpe(q.x + s * 0.68, 1.05, 3.75, 0, s, T.PIERRE, { ...o, l: [0.24, 0.44], h: 0.38, e: 0.07 }); M.boite(q.x - 0.95, q.x + 0.95, 1.0, 1.25, 0, 0.16, T.PIERRE, { ...o, sans: 'b' }); } for (let i = 0; i <= k; i++) { const x = Math.max(0.3, Math.min(w - 0.3, (i * w) / k)); M.boite(x - 0.3, x + 0.3, 0.7, 5.0, 0, 0.14, T.BRIQUE, { c: BRI, sans: 'bhs' }); } M.moulure([[-0.02, 0.05], [w + 0.02, 0.05]], Macon.corniche(5.0, 0.62, 0.42), T.PIERRE, o); };
  M.dans(x0, 0, -10, 0, () => { face(l, n); M.dans(l, 0, 0, Math.PI / 2, () => face(12.6, 3)); M.dans(0, 0, -12.6, -Math.PI / 2, () => face(12.6, 3)); M.dans(l, 0, -12.6, Math.PI, () => face(l, n)); M.deuxPans(-0.3, l + 0.3, -12.9, 0.3, 5.6, 3.3, T.ZINC, { c: '#aeb3b3', croupes: [4.5, 4.5] }); });
}

const gare = {
  id: 'gare', nom: 'Gare de Roubaix', centre: [-1174, -684], portee: 75,
  remplace: [[-1177.2, -684.4]],
  batir(M) {
    M.facade(A, B, () => {
      pavillon(M, 0, -1); pavillon(M, L - PAV, 1); M.dans(XC, 0, 0, 0, () => { halle(M); marquise(M); lanterne(M); }); M.miroir(XC, () => lien(M)); annexe(M, -36, -0.05); annexe(M, L + 0.05, 66);
      // le quai : son abri de fer, tout le long
      M.boite(-36, 66, 5.35, 5.6, -27.2, -22.7, T.ZINC, { c: '#a4a9a8', sans: '' }); M.niveau(1, () => { for (let x = -34; x < 66; x += 6) M.tour(x, -26.4, [[0.12, 0], [0.09, 4.6], [0.3, 5.35]], T.FER, { c: FER2, n: 6 }); });
    });
  },
};
export default gare;
