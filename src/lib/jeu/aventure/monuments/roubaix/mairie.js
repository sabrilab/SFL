// L'hôtel de ville de Roubaix, sur la Grand-Place (Victor Laloux, 1911). Relevé le 22/12/2026 sur les photos de rue de la
// ville (Panoramax) et le LiDAR HD de l'IGN : 52,5 m de façade, l'attique à 23,6 m, le campanile à 52 m.
//
// Le corps central : trois travées de chaque côté d'un grand arc, l'horloge dans la niche, des colonnes baguées, la frise
// des métiers du textile, un comble d'ardoise et ses lucarnes à capuchon. Deux ailes en retrait, avec leur fronton.
import { T, Macon } from '../macon.js';

const P = '#d3cabb', P2 = '#bdb4a5', P3 = '#b3aa9b', ARD = '#565c63', PLOMB = '#6f7a82', BOIS = '#e4e1d8', NOIR = '#191a1c', BRI = '#7c463c', DORE = '#b98a35';
const Y = { sol: 2.1, bas: 7.85, base: 8.75, col: 17.3, arch: 17.85, frise: 18.95, corn: 20.1, attique: 23.6, faite: 34.4 };
const FACE = [[-397.2, -191.5], [-449.1, -183.6]], BAGUES = [[9.35, 9.9], [10.15, 10.7], [10.95, 11.5]];
const corniche = Macon.corniche;

/** Une fenêtre du grand étage : balcon doré, chambranle à consoles, fronton. */
function fenetreNoble(M, x, z, courbe) {
  const o = { c: P }; M.niveau(1, () => {
    M.cadre(M.jambage({ x, y: 11.35, l: 2.15, h: 3.75 }), [[0, z], [0, z + 0.14], [0.34, z + 0.14], [0.34, z]], T.PIERRE, o);
    for (const s of [-1, 1]) M.boite(x + s * 1.62 - 0.2, x + s * 1.62 + 0.2, 14.5, 15.65, z, z + 0.42, T.PIERRE, { ...o, sans: 'b' });
    if (courbe) { M.arc(x, 14.4, 2.0, 2.32, z, z + 0.62, T.PIERRE, { ...o, a0: Math.PI / 4.6, a1: Math.PI * (1 - 1 / 4.6), n: 9 }); M.boite(x - 1.9, x + 1.9, 15.6, 15.82, z, z + 0.55, T.PIERRE, o); } else M.fronton(x - 1.8, x + 1.8, 15.8, 0.9, z, z + 0.28, T.PIERRE, { ...o, e: 0.22, s: 0.34 });
    M.ombre([[x - 1.9, 15.1, z + 0.02], [x + 1.9, 15.1, z + 0.02], [x + 1.9, 15.6, z + 0.02], [x - 1.9, 15.6, z + 0.02]], [0, 0, 1, 1]);
    M.boule(x, 16.2, z + 0.42, 0.34, T.PIERRE, o); M.boite(x - 1.6, x + 1.6, 11.05, 11.35, z, z + 0.86, T.PIERRE, o); for (const s of [-1, 1]) M.boite(x + s * 1.2 - 0.17, x + s * 1.2 + 0.17, 10.45, 11.05, z, z + 0.62, T.PIERRE, { ...o, sans: 'bh' });
  });
  M.garde(x - 1.52, x + 1.52, 11.35, 0.86, z, z + 0.8, { pa: 1 }); M.niveau(2, () => { for (const d of [-0.9, 0, 0.9]) M.boule(x + d, 11.75, z + 0.84, 0.13, T.OR, { c: DORE }); });
}
const vitres = (x, y, l, h, o = {}) => ({ x, y, l, h, prof: 0.42, bois: BOIS, ct: P2, ...o });
/** L'entablement et l'attique le long d'un chemin (le corps et ses ressauts). */
function entablement(M, en, o) { M.moulure(en, [[-0.5, Y.col], [0, Y.col], [0.05, Y.arch - 0.14], [0.14, Y.arch - 0.1], [0.14, Y.arch], [-0.02, Y.arch], [-0.02, Y.frise]], T.PIERRE, { ...o, ombre: 0 }); M.moulure(en, corniche(Y.frise, Y.corn - Y.frise, 0.95), T.PIERRE, { ...o, ombre: 0.9, noir: 0.42 }); }

/** Le demi-corps, à droite de l'axe : x compte depuis l'axe. */
function demi(M) {
  const o = { c: P, feu: 0.9 }, W = [9, 14.4, 19.8], bossage = { ...o, pa: 2 }; M.feu = 0.9;
  // le mur du bas, à refends, et ses baies ; celui de l'étage
  const bas = [{ ...vitres(9, Y.sol, 2.1, 4.25), fond: M.porte, pp: 1, cp: NOIR, prof: 0.55 }];
  for (const x of W.slice(1)) for (const s of [-0.76, 0.76]) { bas.push(vitres(x + s, 4.4, 0.86, 2.15, { haut: 'arc', v: [], t: [0.62] })); bas.push({ x: x + s, y: 1.6, l: 0.8, h: 0.5, prof: 0.3, fond: M.noir, ct: P2 }); }
  bas.push({ x: 9, y: 7.3, l: 1.95, h: 1.42, haut: 'rond', prof: 0.35, bois: '#3a4043', v: [], t: [], ct: P2 }); M.mur(6.4, 26.25, 0, 8.4, 0.25, T.PIERRE, { ...bossage, baies: bas, bord: [[6.4, 0], [26.25, 0], [26.25, 8.4], [10.9, 8.4], [10.9, 9.7], [7.1, 9.7], [7.1, 8.4], [6.4, 8.4]] });
  const haut = []; for (const x of W) { haut.push(vitres(x, 11.35, 2.15, 3.75, { v: [0.2, 0.42, 0.58, 0.8], t: [0.74] })); if (x > 9) for (const s of [-0.77, 0.77]) haut.push(vitres(x + s, 8.45, 0.96, 1.55, { t: [] })); }
  M.face([[6.4, 8.4, 0.25], [26.25, 8.4, 0.25], [26.25, 8.4, 0], [6.4, 8.4, 0]], T.PIERRE, o); M.mur(6.4, 26.25, 7.2, Y.corn, 0, T.PIERRE, { ...o, pa: 1, baies: haut });
  // la porte de côté : l'œil-de-bœuf dans son arc, qui coupe la corniche basse
  M.boite(7.1, 10.9, 8.4, 9.7, 0, 0.25, T.PIERRE, { ...o, sans: 'bfs' }); M.rect(7.95, 10.05, 6.45, 7.05, 0.28, T.RELIEF, { ...o, uv: [6.45, 0.6] });
  M.arc(9, 7.85, 1.32, 1.8, 0.28, 0.62, T.PIERRE, { ...o, a0: -0.12, a1: Math.PI + 0.12, n: 14 }); M.boite(8.72, 9.28, 9.2, 10.3, 0.1, 0.8, T.PIERRE, o);
  // les piédestaux à refends sous les colonnes, le bandeau qui court
  const pied = (a, b, z) => { M.boite(a, b, 0, Y.bas, 0, z, T.PIERRE, { ...bossage, sans: 'bhs' }); M.rect(a + 0.1, b - 0.1, 6.85, 7.65, z + 0.02, T.RELIEF, { ...o, uv: [6.85, 0.8] }); };
  pied(11.1, 13.0, 1.15); pied(16.55, 18.45, 1.15); pied(22.2, 26.5, 1.15);
  const bandeau = (c, bouts) => M.moulure(c, corniche(Y.bas, 0.9, 0.36), T.PIERRE, { ...o, bouts, ombre: 0.4 });
  bandeau([[6.4, 0.25], [7.2, 0.25]], true); bandeau([[10.8, 0.25], [11.1, 0.25], [11.1, 1.15], [13, 1.15], [13, 0.25], [16.55, 0.25], [16.55, 1.15], [18.45, 1.15], [18.45, 0.25], [22.2, 0.25], [22.2, 1.15], [26.5, 1.15], [26.5, -0.4]], true);
  for (const x of W) fenetreNoble(M, x, 0, false);
  // les colonnes et l'entablement
  for (const x of [12.05, 17.5, 23.2, 24.75]) M.colonne(x, 0.62, Y.base, Y.col, 0.5, T.PIERRE, { ...o, bagues: BAGUES });
  entablement(M, [[6.4, 0.5], [11.35, 0.5], [11.35, 1.25], [12.75, 1.25], [12.75, 0.5], [16.8, 0.5], [16.8, 1.25], [18.2, 1.25], [18.2, 0.5], [22.45, 0.5], [22.45, 1.25], [26.25, 1.25], [26.25, -0.4]], o);
  M.modillons(6.6, 22.3, Y.frise + 0.14, 0.42, 0.5, 0.62, 0.3, 0.92, T.PIERRE, o); M.modillons(22.6, 26.1, Y.frise + 0.14, 0.42, 1.25, 0.62, 0.3, 0.92, T.PIERRE, o);
  // l'attique : la frise des métiers entre des dés, puis la tablette
  M.boite(6.4, 26.25, Y.corn, Y.attique - 0.5, -1, 0.35, T.PIERRE, { ...o, sans: 'bsh' }); for (const [a, b] of [[7.0, 11.2], [13.1, 16.6], [18.5, 22.1]]) M.rect(a, b, 20.5, 22.75, 0.38, T.RELIEF, { ...o, uv: [20.5, 2.25] });
  for (const [a, b] of [[11.3, 12.8], [16.75, 18.25], [22.5, 26.25]]) M.boite(a, b, Y.corn, Y.attique - 0.4, 0, 0.75, T.PIERRE, { ...o, sans: 'bsh' });
  M.moulure([[6.4, 0.35], [11.3, 0.35], [11.3, 0.75], [12.8, 0.75], [12.8, 0.35], [16.75, 0.35], [16.75, 0.75], [18.25, 0.75], [18.25, 0.35], [22.5, 0.35], [22.5, 0.75], [26.25, 0.75], [26.25, -1.4]], corniche(Y.attique - 0.7, 0.7, 0.34), T.PIERRE, o); M.boite(6.4, 26.25, Y.attique - 0.02, Y.attique, -2, 0.7, T.PIERRE, { ...o, sans: 'fbgds' });
  for (const x of [12.05, 17.5]) { M.boite(x - 0.55, x + 0.55, Y.attique, 24.3, -0.4, 0.55, T.PIERRE, { ...o, sans: 's' }); M.vase(x, 24.3, 0.1, 1.15, T.PIERRE, o); }
  M.boite(22.9, 25.5, Y.attique, 24.2, -1.2, 0.6, T.PIERRE, { ...o, sans: 's' }); M.statue(24.2, 24.2, -0.3, 2.3, T.PIERRE, { ...o, assise: true, bras: [0.02, 0.1] });
  // un trophée adossé au corps central
  M.boite(6.4, 10.7, Y.attique, 25.1, -0.9, 0.2, T.PIERRE, { ...o, sans: 'bs' }); M.moulure([[6.4, 0.2], [10.7, 0.2], [10.7, -0.9]], corniche(25.1, 0.45, 0.3), T.PIERRE, o); M.boule(8.95, 24.5, 0.2, 0.62, T.PIERRE, o); M.boite(8.1, 9.8, 25.5, 26.2, -0.7, 0.1, T.PIERRE, { ...o, sans: 's' }); M.statue(8.95, 26.2, -0.4, 2.2, T.PIERRE, { ...o, assise: true, bras: [0.1, 0.1] });
  M.niveau(1, () => { for (const x of [12.05, 17.5]) { M.boite(x - 0.05, x + 0.05, 6.0, 7.2, 1.15, 1.5, T.FER, { c: NOIR }); M.tour(x, 1.75, [[0.05, 6.8], [0.2, 6.6], [0.26, 6.0], [0.17, 5.35], [0.06, 5.2]], T.VERRIERE, { n: 6, plat: true, uv: [0.2, 0.4] }); M.tour(x, 1.75, [[0.3, 6.58], [0.12, 6.9], [0.02, 7.22]], T.FER, { n: 6, c: NOIR, plat: true }); } });
}

/** L'avant-corps : la porte, la niche et son horloge, le grand arc, le couronnement. */
function centre(M) {
  const o = { c: P, feu: 1 }, r = 3.58, yc = 20.7, X = 6.5; M.feu = 1;
  M.mur(-X, X, 0, 9, 0.9, T.PIERRE, { ...o, pa: 2, baies: [{ x: 0, y: Y.sol, l: 3.6, h: 7.3, haut: 'arc', prof: 0.9, fond: M.porte, pp: 1, cp: NOIR, ct: P2 }] });
  M.arc(0, 7.6, 1.84, 2.95, 0.85, 1.3, T.PIERRE, { ...o, n: 16 }); M.boite(-0.42, 0.42, 9.2, 10.7, 0.8, 1.65, T.PIERRE, o); M.boule(0, 10.1, 1.62, 0.34, T.PIERRE, o);
  M.miroir(0, () => { M.boite(3.05, 6.25, 0, Y.bas, 0.6, 2.05, T.PIERRE, { ...o, pa: 2, sans: 'bhs' }); M.rect(3.2, 6.1, 6.85, 7.65, 2.07, T.RELIEF, { ...o, uv: [6.85, 0.8] }); M.face([[X, 0, 0.9], [X, 0, -0.2], [X, 29, -0.2], [X, 29, 0.9]], T.PIERRE, { ...o, pa: 1, k: 0.85 }); });
  M.miroir(0, () => M.moulure([[2.95, 0.9], [3.05, 0.9], [3.05, 2.05], [6.25, 2.05], [6.25, 0.9], [X, 0.9], [X, 0]], corniche(Y.bas, 0.9, 0.36), T.PIERRE, { ...o, ombre: 0.4 }));
  // la niche : son mur du fond, la grande fenêtre, l'horloge, les écoinçons
  M.mur(-X, X, 9, 25.4, 0.9, T.PIERRE, { ...o, pa: 1, baies: [{ x: 0, y: 9.02, l: 2 * r, h: yc + r - 9.02, haut: 'arc', prof: 1.7, ct: P2, fond: (_, b, z) => {
    M.mur(-r, r, 9, yc + r, z, T.PIERRE, { c: P2, k: 0.9, pa: 1, bord: M.contour(b, 0, true, 18), baies: [{ x: 0, y: 11.9, l: 3.5, h: 6.8, haut: 'arc', prof: 0.35, bois: BOIS, v: [0.2, 0.4, 0.6, 0.8], t: [0.3, 0.72], e: 0.1, ct: P2 }] });
    M.niveau(1, () => { const g = { x: 0, y: 11.9, l: 3.5, h: 6.8, haut: 'arc' }; M.cadre(M.jambage(g), [[0, z], [0, z + 0.2], [0.22, z + 0.26], [0.5, z + 0.26], [0.6, z]], T.PIERRE, o); M.arc(0, 16.95, 2.5, 3.0, z, z + 0.42, T.PIERRE, { ...o, a0: 0.35, a1: Math.PI - 0.35, n: 16 }); M.boite(-0.35, 0.35, 18.6, 20.4, z, z + 0.6, T.PIERRE, o); M.rect(-3.2, 3.2, 19.9, 21.9, z + 0.03, T.RELIEF, { c: P2, k: 0.9, uv: [19.9, 2] }); });
    M.face(M.contour({ x: 0, y: 21.65, l: 1.84, h: 1.84, haut: 'rond' }, 0, true, 12).map((p) => [...p, z + 0.34]), T.CADRAN, { q: [0, 22.57, 1.84, 1.84, z + 0.34] }); M.cadre(M.contour({ x: 0, y: 21.65, l: 1.84, h: 1.84, haut: 'rond' }, 0, true, 12), [[-0.04, z + 0.3], [-0.04, z + 0.42], [0.12, z + 0.46], [0.3, z + 0.3], [0.34, z]], T.PIERRE, { ...o, ferme: true });
    M.ombre([[-r, 20, z + 0.05], [r, 20, z + 0.05], [r, yc + r, z + 0.05], [-r, yc + r, z + 0.05]], [0, 0, 1, 1], 0.35); for (const c of [-1, 1]) M.ombre(c > 0 ? [[r - 1.5, 9, z + 0.04], [r, 9, z + 0.04], [r, 22, z + 0.04], [r - 1.5, 22, z + 0.04]] : [[-r, 9, z + 0.04], [1.5 - r, 9, z + 0.04], [1.5 - r, 22, z + 0.04], [-r, 22, z + 0.04]], c > 0 ? [0, 1, 1, 0] : [1, 0, 0, 1], 0.45);
  } }] });
  M.boite(-2.5, 2.5, 11.55, 11.9, -0.8, 0.95, T.PIERRE, o); M.garde(-2.4, 2.4, 11.9, 1, -0.8, 0.88, { pa: 1 }); M.niveau(2, () => { for (const d of [-1.8, -0.6, 0.6, 1.8]) M.boule(d, 12.35, 0.92, 0.15, T.OR, { c: DORE }); });
  // les trois drapeaux du balcon : la France au milieu
  M.niveau(1, () => { for (const [x, m] of [[-0.95, 1], [0, 0], [0.95, 2]]) { M.boite(x - 0.03, x + 0.03, 12.6, 15.7, 0.9, 0.96, T.FER, { c: '#c8b98c' }); M.drapeau(x + 0.03, 14.4, 0.96, 1.5, 1, m); } });
  // le grand ordre : deux colonnes de chaque côté, et le même entablement que le corps
  M.miroir(0, () => {
    for (const x of [3.87, 5.47]) M.colonne(x, 1.42, Y.base, Y.col, 0.55, T.PIERRE, { ...o, bagues: BAGUES, mur: 0.9 });
    entablement(M, [[r + 0.02, -0.6], [r + 0.02, 0.9], [3.0, 0.9], [3.0, 2.1], [6.35, 2.1], [6.35, 0.9], [X, 0.9], [X, 0.5]].slice(2), o); M.modillons(3.2, 6.25, Y.frise + 0.14, 0.42, 2.1, 0.62, 0.3, 0.85, T.PIERRE, o); M.boite(3.0, 6.4, 20.05, 20.12, 0.9, 2.5, T.PIERRE, { ...o, sans: 'bgds' });
    // les figures assises au départ de l'arc
    M.boite(4.75, 6.4, 20.1, 21.3, 0.9, 2.2, T.PIERRE, { ...o, sans: 'bs' }); M.statue(5.6, 21.3, 1.5, 3.3, T.PIERRE, { ...o, assise: true, bras: [0.1, 0.02] });
  });
  // l'arc et ses caissons
  M.arc(0, yc, r, r + 0.3, 0.6, 2.15, T.PIERRE, { ...o, n: 24 }); M.arc(0, yc, r + 0.3, r + 0.72, 0.6, 1.85, T.PIERRE, { ...o, k: 0.8, n: 24, dedans: false }); M.arc(0, yc, r + 0.72, r + 1.0, 0.6, 2.3, T.PIERRE, { ...o, n: 24 }); M.miroir(0, () => M.boite(r, r + 1, 20.1, yc, 0.6, 2.15, T.PIERRE, { ...o, sans: 'bs' }));
  M.niveau(2, () => { for (let i = 0; i < 25; i++) { const a = (Math.PI * (i + 0.5)) / 25; M.dans(Math.cos(a) * (r + 0.5), yc + Math.sin(a) * (r + 0.5), 1.8, 0, () => M.boite(-0.15, 0.15, -0.15, 0.15, 0, 0.42, T.PIERRE, o)); } });
  // le couronnement : les figures debout, les armes, la corniche, le fronton
  M.boite(-X, X, 25.4, 29, -2.4, 0.9, T.PIERRE, { ...o, sans: 's', pa: 1 }); M.boite(-X, X, 23.4, 25.4, -2.4, -0.1, T.PIERRE, { ...o, sans: 'fs' }); M.rect(-3.9, 3.9, 25.3, 28.9, 0.94, T.RELIEF, { ...o, uv: [25.3, 3.6] }); M.boite(-1.2, 1.2, 25.3, 29, 0.9, 1.45, T.PIERRE, { ...o, sans: 'b' }); M.boule(0, 27.4, 1.4, 0.95, T.PIERRE, o); M.boule(0, 25.1, 1.9, 0.62, T.PIERRE, o);
  M.miroir(0, () => { M.statue(2.3, 25.2, 1.25, 3.6, T.PIERRE, { ...o, bras: [0.1, 0.02] }); M.boite(4.2, 4.8, 25, 29, 0.9, 1.35, T.PIERRE, { ...o, sans: 'bsh' }); M.boite(5.7, 6.35, 25, 29, 0.9, 1.35, T.PIERRE, { ...o, sans: 'bsh' }); });
  M.moulure([[-X, -2.4], [-X, 1.2], [X, 1.2], [X, -2.4]], corniche(29, 0.75, 0.65), T.PIERRE, o); M.face([[-X, 29.75, 1.2], [X, 29.75, 1.2], [X, 29.75, -2.4], [-X, 29.75, -2.4]], T.PIERRE, o);
  M.boite(-4.5, 4.5, 29.7, 31.6, -2.2, 0.7, T.PIERRE, { ...o, sans: 's' }); M.rect(-3.3, 3.3, 29.9, 31.5, 0.74, T.RELIEF, { ...o, uv: [29.9, 1.6] }); M.miroir(0, () => { M.boite(3.5, 4.45, 29.7, 31.6, 0.7, 1.05, T.PIERRE, { ...o, sans: 'bsh' }); M.boite(4.9, 6.2, 29.7, 30.2, -0.6, 0.8, T.PIERRE, { ...o, sans: 's' }); M.statue(5.55, 30.2, 0.1, 1.9, T.PIERRE, { ...o, assise: true }); M.epi(4.2, 31.9, 0.3, 1.1, T.PIERRE, o); });
  M.moulure([[-4.5, -2.2], [-4.5, 0.95], [4.5, 0.95], [4.5, -2.2]], corniche(31.6, 0.4, 0.4), T.PIERRE, o); M.fronton(-4.5, 4.5, 32, 1.6, -2.2, 0.9, T.PIERRE, { ...o, e: 0.4, s: 0.4, mt: T.RELIEF, base: true, uv: [32, 1.6] }); M.statue(0, 33.5, 0.3, 1.5, T.PIERRE, { ...o, assise: true }); for (const c of [-1, 1]) M.face(c > 0 ? [[4.5, 32, 0.9], [4.5, 32, -2.2], [0, 33.6, -2.2], [0, 33.6, 0.9]] : [[-4.5, 32, -2.2], [-4.5, 32, 0.9], [0, 33.6, 0.9], [0, 33.6, -2.2]], T.ZINC, { c: PLOMB });
}

/** Le campanile, à cheval sur le faîte : la jupe d'ardoise, la lanterne à colonnes jumelles et ses clochetons, le dôme, le lanternon, la flèche. */
function campanile(M, z) {
  const o = { c: PLOMB, feu: 0.9, k: 0.92 }, H = 12, pan = Math.PI / 8; M.feu = 0.9;
  M.tour(0, z, [[4.6, 29], [4.55, 34.6], [4.35, 35.2], [4.0, 38.2], [4.25, 38.5], [4.25, 38.95]], T.ZINC, { ...o, c: '#5a646c', n: 8, plat: true, a0: pan }); M.tour(0, z, [[4.25, 38.95], [0, 39]], T.ZINC, { ...o, n: 8, plat: true, a0: pan });
  // la lanterne : huit arcades à jour, une colonne de chaque côté de l'angle, un clocheton dessus
  const R = 3.55, cote = 2 * R * Math.sin(pan), ap = R * Math.cos(pan); for (let i = 0; i < 8; i++) {
    const a = i * 2 * pan; M.dans(Math.cos(a) * ap, 0, z + Math.sin(a) * ap, Math.PI / 2 - a, () => {
      M.mur(-cote / 2, cote / 2, 39, 44, 0.05, T.ZINC, { ...o, baies: [{ x: 0, y: 39.7, l: cote * 0.56, h: 3.5, haut: 'arc', prof: 0.4, fond: () => {}, ct: '#3c444b' }] }); M.dans(0, 0, -0.35, Math.PI, () => M.mur(-cote / 2, cote / 2, 39, 44, 0, T.ZINC, { ...o, k: 0.35, baies: [{ x: 0, y: 39.7, l: cote * 0.56, h: 3.5, haut: 'arc', prof: 0.02, fond: () => {} }] }));
      M.niveau(1, () => { M.cadre(M.jambage({ x: 0, y: 39.7, l: cote * 0.56, h: 3.5, haut: 'arc' }), [[0, 0.05], [0, 0.18], [0.16, 0.18], [0.16, 0.05]], T.ZINC, o); M.garde(-cote * 0.28, cote * 0.28, 39.7, 0.8, 0, 0.02, { c: '#3f474e' }); }); M.fronton(-cote * 0.36, cote * 0.36, 44.5, 0.75, -0.3, 0.42, T.ZINC, { ...o, e: 0.14, s: 0.16 });
    });
    const b = a + pan, X = Math.cos(b), Z = Math.sin(b); for (const d of [-0.115, 0.115]) M.colonne(Math.cos(b + d) * (R + 0.3), z + Math.sin(b + d) * (R + 0.3), 39, 43.5, 0.2, T.ZINC, { ...o, n: 7, mur: false }); M.boite(X * (R + 0.3) - 0.36, X * (R + 0.3) + 0.36, 43.5, 44.7, z + Z * (R + 0.3) - 0.36, z + Z * (R + 0.3) + 0.36, T.ZINC, { ...o, sans: '' });
    M.niveau(1, () => M.tour(X * (R + 0.25), z + Z * (R + 0.25), [[0.34, 44.7], [0.4, 45], [0.2, 45.4], [0.14, 46.2], [0.05, 47.6], [0, 48]], T.ZINC, { ...o, n: 6, plat: true }));
  }
  M.tour(0, z, [[R, 43.7], [R + 0.28, 43.9], [R + 0.28, 44.2], [R + 0.62, 44.45], [R + 0.62, 44.7], [2.95, 44.85], [2.9, 45.3], [2.75, 46.4], [2.3, 47.6], [1.85, 48.3], [2.0, 48.45], [2.0, 48.75], [1.55, 48.8]], T.ZINC, { ...o, n: 8, plat: true, a0: pan });
  // le lanternon, la flèche
  M.tour(0, z, [[1.55, 48.8], [1.55, 49.3]], T.ZINC, { ...o, n: 8, plat: true, a0: pan }); for (let i = 0; i < 8; i++) { const a = pan + i * 2 * pan; M.tour(Math.cos(a) * 1.18, z + Math.sin(a) * 1.18, [[0.16, 49.3], [0.13, 51.4]], T.ZINC, { ...o, n: 5 }); } M.tour(0, z, [[0.7, 49.3], [0.7, 51.4]], T.ENDUIT, { c: '#2a2f34', n: 6 });
  M.tour(0, z, [[1.3, 51.3], [1.65, 51.55], [1.65, 51.8], [1.2, 52.1], [0.98, 52.9], [0.8, 54.2], [0.42, 56.2], [0.16, 57.4], [0.05, 58.4], [0, 58.6]], T.ZINC, { ...o, n: 8, plat: true, a0: pan }); M.boule(0, 57.5, z, 0.24, T.OR, { c: DORE }); void H;
}

/** Une lucarne : la petite fenêtre blanche sous son grand capuchon d'ardoise, l'épi de zinc. e : son échelle. */
function lucarne(M, x, y, z, e = 1) {
  M.dans(x, y, z, 0, () => { const o = { c: '#4b5259' }; M.boite(-0.66, 0.66, -0.6, 1.6, -2.6, 0, T.ZINC, { ...o, sans: 'bf' }); M.mur(-0.66, 0.66, -0.6, 1.6, 0, T.ZINC, { c: '#5a6268', baies: [{ x: 0, y: 0.1, l: 0.92, h: 1.25, prof: 0.14, bois: '#d3d7d2', v: [0.33, 0.67], t: [0.33, 0.67], e: 0.06 }] });
    M.tour(0, -0.45, [[0.8, 1.45], [1.3, 1.12], [1.3, 1.22], [1.08, 1.75], [0.86, 2.5], [0.5, 3.1], [0.22, 3.4]], T.ARDOISE, { c: '#4d535a', n: 8, plat: true, a0: Math.PI / 8 }); M.epi(0, 3.3, -0.45, 1.9, T.ZINC, { c: '#98a0a4', l: 0.7 }); }, { e });
}

/** Un flanc du corps principal : la même ordonnance, en pilastres. l : sa longueur. */
function flanc(M, l) {
  const o = { c: P, feu: 0.5 }; M.feu = 0.5; const n = 3, p = (l - 3) / n, bas = [], haut = []; for (let i = 0; i < n; i++) { const x = 1.5 + (i + 0.5) * p; for (const s of [-0.76, 0.76]) { bas.push(vitres(x + s, 4.4, 0.86, 2.15, { haut: 'arc', v: [], t: [0.62] })); haut.push(vitres(x + s, 8.45, 0.96, 1.55, { t: [] })); } haut.push(vitres(x, 11.35, 2.15, 3.75, { v: [0.2, 0.42, 0.58, 0.8], t: [0.74] })); fenetreNoble(M, x, 0, i % 2 > 0); }
  M.mur(-1.15, l + 1.15, 0, 8.4, 0.25, T.PIERRE, { ...o, pa: 2, baies: bas }); M.mur(0, l, 8.4, Y.corn, 0, T.PIERRE, { ...o, pa: 1, baies: haut }); M.moulure([[0, 0.25], [l, 0.25]], corniche(Y.bas, 0.9, 0.36), T.PIERRE, { ...o, ombre: 0.4 }); for (let i = 0; i <= n; i++) { const x = 1.5 + i * p; M.boite(x - 0.5, x + 0.5, Y.base, Y.col, 0, 0.35, T.PIERRE, { ...o, sans: 'bsh' }); M.boite(x - 0.65, x + 0.65, Y.col - 1, Y.col, 0, 0.5, T.PIERRE, { ...o, sans: 'bh' }); }
  entablement(M, [[0, 0.4], [l, 0.4]], o); M.modillons(0.3, l - 0.3, Y.frise + 0.14, 0.42, 0.4, 0.62, 0.3, 0.92, T.PIERRE, o); M.boite(0, l, Y.corn, Y.attique - 0.5, -1, 0.35, T.PIERRE, { ...o, sans: 'bsh', pa: 1 }); M.moulure([[0, 0.35], [l, 0.35]], corniche(Y.attique - 0.7, 0.7, 0.34), T.PIERRE, o); M.boite(0, l, Y.attique - 0.02, Y.attique, -2, 0.6, T.PIERRE, { ...o, sans: 'fbgds' });
}

/** Une aile, d'après ses quatre coins (nord-est, nord-ouest, sud-ouest, sud-est). est : elle donne sur l'avenue à l'est ; sinon sur la rue à l'ouest. */
function aile(M, [NE, NO, SO, SE], est) {
  const g = { c: P3, feu: 0.6 }, H = 15.6;
  M.facade(NE, NO, (l) => {
    M.feu = 0.6; const p = l / 3, b = [], h = []; for (let i = 0; i < 3; i++) { const x = (i + 0.5) * p; b.push({ x, y: 0.4, l: 2.5, h: 5.8, haut: 'arc', prof: 0.7, bois: '#6f7f84', v: [0.33, 0.67], t: [0.62], ct: P3 }); h.push({ x, y: 8.3, l: 1.9, h: 3.9, prof: 0.4, bois: BOIS, v: [0.25, 0.5, 0.75], t: [0.72], ct: P3 }); }
    M.mur(-0.2, l + 0.2, 0, 7.2, 0.2, T.PIERRE, { ...g, pa: 2, baies: b }); M.mur(0, l, 7.2, H, 0, T.PIERRE, { ...g, pa: 1, baies: h }); for (const q of b) M.arc(q.x, 4.95, 1.27, 1.75, 0.15, 0.42, T.PIERRE, { ...g, n: 12 }); M.moulure([[-0.2, -0.6], [-0.2, 0.35], [l + 0.2, 0.35], [l + 0.2, -0.6]], corniche(6.9, 0.6, 0.45), T.PIERRE, g);
    for (const x of [0.75, p, 2 * p, l - 0.75]) { M.boite(x - 0.6, x + 0.6, 0, 6.9, 0.2, 0.7, T.PIERRE, { ...g, pa: 2, sans: 'bsh' }); M.colonne(x, 0.5, 7.5, 13.7, 0.42, T.PIERRE, { ...g, bagues: [[8.3, 8.8], [9.1, 9.6]] }); }
    M.moulure([[0, -0.6], [0, 0.75], [l, 0.75], [l, -0.6]], [[-0.7, 13.7], [0, 13.7], [0.1, 14.2], [0, 14.25], [0, 14.8]], T.PIERRE, { ...g, ombre: 0 }); M.moulure([[0, -0.6], [0, 0.75], [l, 0.75], [l, -0.6]], corniche(14.8, 0.85, 0.7), T.PIERRE, g); M.modillons(0.3, l - 0.3, 14.9, 0.3, 0.75, 0.45, 0.25, 0.75, T.PIERRE, g);
    M.fronton(0.1, l - 0.1, H, 3.2, -1.5, 0.75, T.PIERRE, { ...g, e: 0.5, s: 0.5, mt: T.RELIEF, base: true, uv: [H, 3.2] }); for (const c of [-1, 1]) M.face(c > 0 ? [[l + 0.1, H, 0.7], [l + 0.1, H, -3], [l / 2, H + 3.4, -3], [l / 2, H + 3.4, 0.7]] : [[-0.1, H, -3], [-0.1, H, 0.7], [l / 2, H + 3.4, 0.7], [l / 2, H + 3.4, -3]], T.ZINC, { c: PLOMB });
    for (const q of h) { M.niveau(1, () => { M.cadre(M.jambage(q), [[0, 0], [0, 0.12], [0.28, 0.12], [0.28, 0]], T.PIERRE, g); M.boite(q.x - 1.4, q.x + 1.4, 12.5, 12.8, 0, 0.35, T.PIERRE, g); }); M.garde(q.x - 1.25, q.x + 1.25, 7.6, 0.85, 0, 0.5, { pa: 1 }); }
    M.comble(0.2, l - 0.2, -61.2, -0.6, [[0, 15.7], [2.2, 19.9], [3.2, 20.9], [7.2, 22.6]], T.ARDOISE, { c: ARD }); M.comble(1.6, l - 1.6, -36.5, -25.5, [[-0.9, 16.4], [0.6, 21], [1.9, 25], [3.2, 27.4], [4.6, 28.6]], T.ARDOISE, { c: ARD }); M.epi(l / 2, 28.5, -31, 2.4, T.ZINC, { c: '#98a0a4' }); for (const [x, z] of [[1.3, -2.2], [l - 1.3, -20], [1.3, -44]]) { M.boite(x - 0.8, x + 0.8, 17, 21.9, z - 0.5, z + 0.5, T.PIERRE, { ...g, sans: 's' }); M.niveau(1, () => { for (const d of [-0.4, 0.05, 0.5]) M.tour(x + d - 0.05, z, [[0.16, 21.9], [0.13, 22.5]], T.TUILE, { c: '#9a5a40', n: 6 }); }); }
  });
  // la rue : un rez à refends, un balcon filant, la brique entre des chaînes de pierre, des lucarnes de pierre
  const long = (A, B, riche) => M.facade(A, B, (l) => {
    M.feu = riche ? 0.35 : 0; const n = Math.round(l / 3.5), p = l / n, b = [], h = [], e = [], c = { c: riche ? '#b5a896' : P3 };
    for (let i = 0; i < n; i++) { const x = (i + 0.5) * p; b.push({ x, y: 2, l: 1.55, h: 2.6, prof: 0.35, bois: BOIS, t: [0.7], ct: P3 }); b.push({ x, y: 5.3, l: 1.4, h: 1.2, prof: 0.35, haut: 'segment', bois: BOIS, t: [], ct: P3 }); h.push({ x, y: 7.8, l: 1.5, h: 3.7, prof: 0.35, bois: BOIS, t: [0.72], ct: P }); e.push({ x, y: 13.3, l: 1.2, h: 1.4, prof: 0.3, bois: BOIS, t: [], ct: P }); }
    M.mur(-0.2, l + 0.2, 0, 7.3, 0.15, T.PIERRE, { ...c, pa: 2, baies: b }); M.mur(0, l, 7.3, 15.2, 0, riche ? T.BRIQUE : T.PIERRE, { c: riche ? BRI : P3, pa: riche ? 0 : 1, a: 0.3, baies: [...h, ...e] }); M.moulure([[-0.2, 0.15], [l + 0.2, 0.15]], corniche(6.9, 0.5, 0.4), T.PIERRE, c); M.moulure([[0, 0.1], [l, 0.1]], corniche(15, 0.85, 0.75), T.PIERRE, c); M.modillons(0.2, l - 0.2, 15.1, 0.28, 0.1, 0.5, 0.22, 0.7, T.PIERRE, c);
    if (!riche) return; for (let i = 0; i <= n; i++) { const x = Math.max(0.32, Math.min(l - 0.32, i * p)); M.boite(x - 0.3, x + 0.3, 7.3, 15, 0, 0.12, T.PIERRE, { ...c, pa: 1, sans: 'bsh' }); }
    M.boite(-0.2, l + 0.2, 7.25, 7.5, 0, 0.95, T.PIERRE, c); M.ombre([[0, 6.2, 0.18], [l, 6.2, 0.18], [l, 7.25, 0.18], [0, 7.25, 0.18]], [0, 0, 1, 1], 0.5); M.garde(0.1, l - 0.1, 7.5, 0.9, 0.1, 0.9, { pa: 1 });
    // les harpes de pierre autour des baies, le fronton cintré à cartouche
    M.niveau(1, () => { for (const q of h) { M.cadre(M.jambage(q), [[0, 0], [0, 0.16], [0.3, 0.16], [0.3, 0]], T.PIERRE, c); for (let k = 0; k < 8; k++) for (const s of [-1, 1]) if (k % 2) M.boite(q.x + s * 1.2 - 0.18, q.x + s * 1.2 + 0.18, 7.7 + k * 0.46, 8.14 + k * 0.46, 0, 0.1, T.PIERRE, { ...c, sans: 'bsh' }); M.arc(q.x, 11.05, 1.2, 1.5, 0, 0.6, T.PIERRE, { ...c, a0: 0.55, a1: Math.PI - 0.55, n: 7 }); M.boite(q.x - 1.3, q.x + 1.3, 11.5, 11.7, 0, 0.5, T.PIERRE, c); M.boule(q.x, 12.1, 0.2, 0.42, T.PIERRE, c); M.ombre([[q.x - 1.2, 10.9, 0.18], [q.x + 1.2, 10.9, 0.18], [q.x + 1.2, 11.5, 0.18], [q.x - 1.2, 11.5, 0.18]], [0, 0, 1, 1], 0.5); } for (const q of e) M.cadre(M.contour(q, 0), [[0, 0], [0, 0.1], [0.2, 0.1], [0.2, 0]], T.PIERRE, { ...c, ferme: true }); });
    for (let i = 0; i < n; i++) M.dans((i + 0.5) * p, 15.9, -0.5, 0, () => { M.mur(-0.8, 0.8, 0, 2, 0, T.PIERRE, { ...c, baies: [{ x: 0, y: 0.35, l: 0.95, h: 1.3, prof: 0.2, bois: BOIS, t: [], haut: 'segment' }] }); M.boite(-0.8, 0.8, 0, 2, -2.2, 0, T.ZINC, { c: ARD, sans: 'fbs' }); M.arc(0, 1.35, 0.85, 1.1, -0.4, 0.2, T.PIERRE, { ...c, a0: 0.55, a1: Math.PI - 0.55, n: 6 }); M.face([[-0.9, 1.95, 0.1], [0.9, 1.95, 0.1], [0, 2.4, 0.1]], T.PIERRE, c); });
  });
  long(SE, NE, est); long(NO, SO, !est); long(SO, SE, false);
}

const mairie = {
  id: 'mairie', nom: 'Hôtel de ville', centre: [-420, -160], portee: 60,
  /** Les bâtiments de la carte que ce monument remplace : un point dans chacun. */
  remplace: [[-420, -175], [-380, -155], [-457, -145]],
  /** Le perron : quatorze marches de 36 m, qu'on monte. */
  marches: { A: [-405.4, -190.3], B: [-441, -184.8], n: 14, haut: Y.sol, palier: 3.3, pas: 0.38 },
  batir(M) {
    M.facade(...FACE, (l) => {
      const x = l / 2, F = -8.6; M.miroir(x, () => demi(M)); M.dans(x, 0, 0, 0, () => { centre(M); campanile(M, F); });
      const n = 14; for (let i = 0; i < n; i++) { const h = (Y.sol * (i + 1)) / n; M.boite(x - 18, x + 18, h - Y.sol / n, h, 0.2, 8.6 - i * 0.38, T.PIERRE, { c: '#8f8a82', sans: 'bs', pa: 0 }); }
      // le grand comble, ses lucarnes sur l'axe des fenêtres, la crête de fer, deux épis de pierre
      M.comble(0.4, l - 0.4, 2 * F + 1.9, -1.9, [[0, 23.3], [0.35, 23.9], [6.0, 33.7], [6.35, 34.1], [6.55, Y.faite]], T.ARDOISE, { c: ARD, cd: PLOMB }); M.niveau(1, () => M.garde(7, l - 7, Y.faite, 0.7, F, F + 0.05, { c: '#59626a' }));
      M.miroir(x, () => { for (const a of [9.2, 14.7, 20.2]) lucarne(M, a, 24.7, -2.35, 1.12); for (const a of [11.7, 15.4, 18.8]) M.niveau(1, () => M.dans(a, 31, -6.1, 0, () => M.fronton(-0.5, 0.5, 0, 0.8, -1.4, 0, T.ZINC, { c: '#4b5259', e: 0.12, s: 0.2, ct: '#14171a' }))); M.epi(19.5, Y.faite - 0.2, F, 3, T.PIERRE, { c: P }); });
      // les flancs, chacun sa grosse lucarne ; derrière, les salles et la verrière
      M.dans(l, 0, 0, Math.PI / 2, () => { flanc(M, 17); lucarne(M, 8.6, 24.6, -2, 1.75); }); M.dans(0, 0, -17, -Math.PI / 2, () => { flanc(M, 17); lucarne(M, 8.4, 24.6, -2, 1.75); });
      const o = { c: P3 }, V = { bois: BOIS, prof: 0.3 }; M.feu = 0; M.boite(1, l - 1, 0, 23.6, -34, -13, T.PIERRE, { ...o, pa: 1, sans: 'fs', dessus: T.ZINC }); M.boite(17.5, l - 17.5, 23.6, 28.2, -36, -13, T.PIERRE, { ...o, sans: 'fsb' }); M.deuxPans(17.5, l - 17.5, -36, -13, 28.2, 2.6, T.VERRIERE, { uv: [0.35, 0.6], c: '#7f8a8c', mp: T.PIERRE, cp: P3, croupes: [4, 4] });
      M.dans(l - 5, 0, -51, Math.PI, () => { const w = l - 10, b = []; for (let i = 0; i < 9; i++) for (const [y, h] of [[2.2, 3.4], [7.6, 3.8], [13.2, 3]]) b.push({ x: (i + 0.5) * (w / 9), y, l: 1.7, h, ...V, t: [0.7] }); M.mur(0, w, 0, 18.4, 0, T.PIERRE, { ...o, pa: 1, baies: b }); M.moulure([[0, -15], [0, 0], [w, 0], [w, -15]], corniche(17.8, 0.8, 0.6), T.PIERRE, o); M.boite(0, w, 0, 18.4, -17, 0, T.PIERRE, { ...o, pa: 1, sans: 'fsbh' }); M.comble(0, w, -17, 0, [[0, 18.5], [2.2, 22.2], [3, 22.7]], T.ARDOISE, { c: ARD }); });
    });
    aile(M, [[-376.3, -188.1], [-391.2, -185.9], [-382.1, -125], [-367.3, -127.2]], true);
    aile(M, [[-452.2, -177.1], [-466.6, -174.9], [-457.6, -114.2], [-443.2, -116.4]], false);
    // les mâts, de chaque côté du perron
    M.niveau(1, () => { for (const [x, z] of [[-393.5, -196.5], [-450.5, -188.5]]) M.dans(x - M.x, 0, z - M.z, Math.PI + 0.15, () => { [1, 0, 2].forEach((m, i) => M.dans((i - 1) * 4, 0, 0, Math.PI, () => M.mat(0, 0, 12, m, { l: 3.4 }))); }); });
    // les porches qui relient les ailes au corps
    for (const [A, B] of [[[-391.2, -184.4], [-395.3, -183.8]], [[-448.6, -178.4], [-452.4, -177.8]]]) M.facade(A, B, (l) => { M.mur(0, l, 0, 7.4, 0, T.PIERRE, { c: P3, pa: 2, baies: [{ x: l / 2, y: 0, l: 2.6, h: 4.9, haut: 'arc', prof: 1.4, fond: M.noir, ct: P3 }] }); M.moulure([[0, 0], [l, 0]], corniche(6.8, 0.6, 0.4), T.PIERRE, { c: P3 }); M.boite(0, l, 7.35, 7.4, -3, 0, T.PIERRE, { c: P3, sans: 'fbgds' }); M.balustrade(0, l, 7.4, 0.9, 0.2, T.PIERRE, { c: P3 }); });
  },
};
export default mairie;
