// La Condition Publique (Alfred Bouvy, 1901-1902), l'ancien conditionnement de la laine et de la soie, boulevard de
// Beaurepaire. Relevée le 22/12/2026 sur les photos de rue de la ville (Panoramax), l'orthophoto et le LiDAR HD de l'IGN.
//
// Cent mètres d'arcades en briques rouges et crème, posées sur un soubassement de pierre bleue, entre des pavillons à
// fronton rond ; à l'ouest, le grand portail et sa grille. Le mur dépasse du toit : derrière, c'est une prairie.
import { T, Macon } from '../macon.js';

const BR = '#6f4c41', CR = '#a89a81', P = '#b9b2a4', P2 = '#8d887e', BLEU = '#7f7d78', VERT = '#3f4236', CORN = '#57322c', BOIS = '#5b2622', FER = '#1b1a1a', HAUT = 11.95;
const A = [729.5, -168.98], B = [630.2, -170.42], C = [605.2, -151.71], pi = { c: P }, br = { c: BR }, cr = { c: CR };
const bois = { bois: BOIS, e: 0.09, prof: 0.4, ct: P2 };

/** Un panneau de losanges dans son cadre de pierre. */
const losanges = (M, x, y0, y1, l) => { M.boite(x - l / 2, x + l / 2, y0, y1, 0, 0.12, T.PIERRE, pi); M.niveau(1, () => M.rect(x - l / 2 + 0.16, x + l / 2 - 0.16, y0 + 0.14, y1 - 0.14, 0.125, T.MOTIF, { c: '#5a4438', pa: 0, uv: [y0 + 0.14, y1 - y0 - 0.28] })); };
/** Les rangs de briques sombres et claires qui filent d'une pile à l'autre. */
const rangs = (M, a, b, Y, z = 0.012) => M.niveau(1, () => { for (const y of Y) M.rect(a, b, y, y + 0.22, z, T.MOTIF, { c: VERT, pa: 1, uv: [y, 0.22] }); });
/** Un pilier d'arcade : la base, le fût crème, le coussinet, puis le petit pilastre jusqu'à la frise. */
function pilier(M, x, l = 1.25) {
  const w = l / 2; M.boite(x - w - 0.1, x + w + 0.1, 2.0, 2.55, 0, 0.3, T.PIERRE, { ...pi, sans: 'bs' }); M.boite(x - w, x + w, 2.55, 6.1, 0, 0.22, T.BRIQUE, { ...cr, sans: 'bhs' }); M.boite(x - w - 0.08, x + w + 0.08, 6.1, 6.95, 0, 0.32, T.PIERRE, pi); M.moulure([[x - w - 0.3, 0.16], [x + w + 0.3, 0.16]], [[0, 6.95], [0.2, 7.02], [0.26, 7.2], [0, 7.3]], T.PIERRE, { ...pi, ombre: 0 });
  M.niveau(1, () => { M.rect(x - w + 0.18, x + w - 0.18, 6.26, 6.8, 0.33, T.BRIQUE, { c: VERT }); M.boite(x - 0.36, x + 0.36, 9.1, 10.35, 0, 0.16, T.BRIQUE, { ...cr, sans: 'bhs' }); M.boite(x - 0.46, x + 0.46, 10.35, 10.72, 0, 0.26, T.PIERRE, pi); });
}
/** Une travée d'arcade. genre : 0 la croisée rouge, 1 la large vitrine, 2 la porte rouge, 3 la grille du bout. */
function travee(M, x, w, genre) {
  const h = w / 2, bas = genre === 0 ? { x, y: 2.3, l: 1.6, h: 2.45, ...bois, v: [0.5], t: [0.7] } : genre === 1 ? { x, y: 1.5, l: 2.4, h: 3.0, bois: '#8f9294', e: 0.09, prof: 0.35, ct: P2, v: [0.5], t: [0.72], pa: 1 } : genre === 2 ? { x, y: 0.02, l: 2.5, h: 4.5, prof: 0.35, ct: P2, fond: M.porte, cp: '#5c2320', pp: 2 } : { x, y: 0.02, l: 3.3, h: 6.6, haut: 'arc', prof: 1.1, ct: P2, fond: grille };
  const y = 6.3, haut = { x, y, l: 1.6, h: 2.5, haut: 'arc', ...bois, bois: '#2c2b2b', v: 2, t: [0.36, 0.68] }, baies = genre === 3 ? [bas] : [bas, haut];
  M.mur(x - h, x + h, 0, 11.2, 0, T.BRIQUE, { ...br, baies });
  // le soubassement de pierre bleue, ouvert sous les portes et les vitrines
  const o = { c: BLEU, pa: 1, sans: 'bs' }, l = bas.y < 2 ? bas.l / 2 + 0.02 : 0; if (l) { M.boite(x - h, x - l, 0, 2, 0, 0.16, T.PIERRE, o); M.boite(x + l, x + h, 0, 2, 0, 0.16, T.PIERRE, o); if (bas.y > 0.5) M.boite(x - l, x + l, 0, bas.y, 0, 0.16, T.PIERRE, o); } else M.boite(x - h, x + h, 0, 2, 0, 0.16, T.PIERRE, o);
  // la grande arcade crème, sa clef
  M.arc(x, 7.7, 2.17, h - 0.04, 0, 0.18, T.BRIQUE, { ...cr, n: 16 }); for (const s of [-1, 1]) M.boite(x + (s < 0 ? -h + 0.04 : 2.17), x + (s < 0 ? -2.17 : h - 0.04), 7.28, 7.7, 0, 0.18, T.BRIQUE, { ...cr, sans: 'bhs' }); M.boite(x - 0.42, x + 0.42, 9.75, 11.15, 0, 0.36, T.PIERRE, pi); M.niveau(1, () => { M.boite(x - 0.56, x + 0.56, 10.72, 11.15, 0, 0.44, T.PIERRE, pi); M.arc(x, 7.7, 2.05, 2.17, 0, 0.22, T.PIERRE, { ...pi, n: 16 }); });
  if (genre === 3) { M.arc(x, 4.97, 1.65, 2.05, 0, 0.14, T.PIERRE, { alterne: [P, '#53362f'], n: 15 }); M.boite(x - 1.3, x + 1.3, 7.35, 8.6, 0, 0.16, T.PIERRE, pi); return; }
  // la fenêtre haute et son arc, le panneau, la fenêtre basse et ses chaînes
  M.arc(x, 8.0, 0.8, 1.14, 0, 0.13, T.BRIQUE, { ...cr, n: 12 }); for (const s of [-1, 1]) M.boite(x + (s < 0 ? -1.14 : 0.8), x + (s < 0 ? -0.8 : 1.14), 6.2, 8.0, 0, 0.13, T.BRIQUE, { ...cr, sans: 'bhs' }); M.niveau(1, () => M.boite(x - 0.2, x + 0.2, 8.72, 9.35, 0, 0.24, T.PIERRE, pi)); losanges(M, x, 5.2, 6.15, 2.5);
  const lb = bas.l / 2; M.boite(x - lb - 0.3, x + lb + 0.3, bas.y + bas.h, bas.y + bas.h + 0.4, 0, 0.17, T.PIERRE, { c: genre ? BLEU : P }); for (const s of [-1, 1]) if (genre === 0) M.harpe(x + s * lb, 2.05, 4.75, 0, s, T.PIERRE, { ...pi, l: [0.26, 0.42], h: 0.34, e: 0.1 }); else M.boite(x + (s < 0 ? -lb - 0.26 : lb), x + (s < 0 ? -lb : lb + 0.26), 2, bas.y + bas.h, 0, 0.17, T.PIERRE, { c: BLEU, sans: 'bhs' });
  for (const s of [-1, 1]) { const a = s < 0 ? x - h + 0.62 : x + 1.3, b = s < 0 ? x - 1.3 : x + h - 0.62; rangs(M, a, b, [3.4, 5.55]); }
}
/** La grille ouvragée d'un passage, la rue couverte dans l'ombre derrière. */
function grille(M, b, z) { M.face(M.contour(b).map((p) => [...p, z]), T.BRIQUE, { c: '#54362d', k: 0.55 }); const zg = z + 0.62; M.face(M.contour(b).map((p) => [...p, zg]), T.GRILLE, { c: FER, pa: 2 }); M.boite(b.x - b.l / 2, b.x + b.l / 2, 0, 1.55, zg - 0.03, zg + 0.03, T.FER, { c: FER, sans: 'bgds' }); M.niveau(1, () => { const y = b.y + b.h - b.l / 2; M.boite(b.x - b.l / 2, b.x + b.l / 2, y - 0.1, y + 0.1, zg - 0.05, zg + 0.07, T.FER, { c: FER, sans: 'bgd' }); M.boite(b.x - 0.05, b.x + 0.05, 0, y, zg - 0.05, zg + 0.07, T.FER, { c: FER, sans: 'bhs' }); }); }
/** Un fronton rond : la table, la grosse moulure, la voûte de zinc derrière. b : la baie que dessine son dehors. */
function rond(M, b, z, fond, o) {
  M.face(M.contour(b).map((p) => [...p, z]), o.m ?? T.BRIQUE, { c: o.c }); const c = M.jambage(b), e = o.e ?? 0.45; M.cadre(c, [[-e, z], [-e, z + 0.14], [-e * 0.62, z + 0.18], [-e * 0.55, z + 0.32], [-0.06, z + 0.4], [0.1, z + 0.52], [0.16, z + 0.52], [0.16, z + 0.1]], T.PIERRE, { ...pi, bouts: true }); M.cadre(c, [[0.16, z + 0.12], [0.16, fond]], T.ZINC, { c: '#8b9290' }); M.face(M.contour(b, 0.1).map((p) => [...p, fond]).reverse(), T.BRIQUE, { c: '#6f5a4e' });
}
/** Un pavillon : deux piles crème, deux fenêtres, le fronton rond et sa boule. */
function pavillon(M, x, l, f, saillie = 0.35, basse = { x: 0, y: 2.3, l: 1.5, h: 2.5, ...bois, v: [0.5], t: [0.7] }) {
  M.dans(x, 0, saillie, 0, () => {
    const h = l / 2, w = Math.min(1.15, l * 0.24); M.mur(-h, h, 0, 11.3, 0, T.BRIQUE, { ...br, baies: [basse, { x: 0, y: 6.45, l: Math.min(1.5, l - 2 * w - 0.7), h: 2.6, ...bois, v: [0.5], t: [0.62] }] }); M.boite(-h, h, 0, HAUT, -saillie, 0, T.BRIQUE, { ...br, sans: 'fbhs' }); M.boite(-h - 0.08, h + 0.08, 0, 2, -saillie, 0.16, T.PIERRE, { c: BLEU, pa: 1, sans: 'bs' });
    for (const s of [-1, 1]) { const a = s < 0 ? -h : h - w, b = a + w; M.boite(a - 0.06, b + 0.06, 2, 2.55, 0, 0.3, T.PIERRE, { ...pi, sans: 'bs' }); M.boite(a, b, 2.55, 10.2, 0, 0.2, T.BRIQUE, { ...cr, sans: 'bhs' }); M.boite(a - 0.06, b + 0.06, 6.1, 6.95, 0, 0.32, T.PIERRE, pi); M.boite(a - 0.08, b + 0.08, 10.2, 10.85, 0, 0.32, T.PIERRE, pi); M.niveau(1, () => { M.rect(a + 0.16, b - 0.16, 6.26, 6.8, 0.33, T.BRIQUE, { c: VERT }); M.boule((a + b) / 2, 10.5, 0.36, 0.2, T.PIERRE, pi); }); }
    const q = Math.min(2.3, l - 2 * w - 0.1); losanges(M, 0, 5.2, 6.15, q); M.boite(-q / 2, q / 2, 4.8, 5.12, 0, 0.17, T.PIERRE, pi); M.boite(-q / 2, q / 2, 9.05, 9.4, 0, 0.17, T.PIERRE, pi); M.moulure([[-q / 2 - 0.1, 0.02], [q / 2 + 0.1, 0.02]], Macon.corniche(9.4, 0.28, 0.32), T.PIERRE, pi); M.boite(-h + w, h - w, 10.2, 10.85, 0, 0.08, T.BRIQUE, { c: VERT, sans: 'bs' }); M.moulure([[-h, -saillie], [-h, 0], [h, 0], [h, -saillie]], Macon.corniche(11.2, 0.75, 0.42), T.PIERRE, { ...pi, bouts: false });
    const b = { x: 0, y: HAUT, l: l - 0.5, h: f, haut: 'segment', f }; rond(M, b, 0.02, -4.6, { c: '#5c2a25', e: Math.min(0.5, l * 0.1) }); M.boite(-0.42, 0.42, HAUT + f - 0.35, HAUT + f + 0.25, -0.1, 0.62, T.PIERRE, { ...pi, sans: 'bs' }); M.boule(0, HAUT + f + 0.55, 0.25, 0.36, T.PIERRE, pi);
  });
}
/** Une étoffe tendue sur le mur, le nom de la maison répété. */
function etoffe(M, x, l, y0, y1, fond, mot) { M.boite(x - l / 2, x + l / 2, y0, y1, 0.02, 0.1, T.ENDUIT, { c: fond, sans: 'b' }); M.niveau(1, () => { const n = Math.floor((y1 - y0 - 0.4) / 0.86); for (let i = 0; i < n; i++) { const y = y1 - 0.62 - i * 0.86; M.texte('LA CONDITION', x, y, 0.26, 0.115, { c: mot, pas: (l - 0.3) / 0.26 / 12 }); M.texte('PUBLIQUE', x, y - 0.38, 0.26, 0.115, { c: mot, pas: (l - 0.3) / 0.26 / 8 * 0.74 }); } }); }

/** Le grand portail, en avant du mur. */
function portail(M, x) {
  M.feu = 1; M.dans(x, 0, 0.75, 0, () => {
    const b = { x: 0, y: 0.02, l: 4.15, h: 7.3, haut: 'arc', prof: 1.7, ct: P2, fond: grille }, w = 5.15; M.mur(-w, w, 0, 12, 0, T.BRIQUE, { ...br, baies: [b] }); M.boite(-w, w, 0, 13, -0.75, 0, T.BRIQUE, { ...br, sans: 'fbhs' }); for (const s of [-1, 1]) M.boite(s < 0 ? -w - 0.06 : 2.1, s < 0 ? -2.1 : w + 0.06, 0, 2, 0, 0.42, T.PIERRE, { c: BLEU, pa: 1, sans: 'bs' });
    M.arc(0, 5.24, 2.07, 2.78, 0, 0.24, T.PIERRE, { alterne: [P, '#53352e'], n: 17 }); M.niveau(1, () => M.arc(0, 5.24, 2.78, 2.98, 0, 0.32, T.PIERRE, { ...pi, n: 18 })); M.boite(-0.4, 0.4, 7.2, 8.55, 0, 0.5, T.PIERRE, pi); M.niveau(1, () => { M.boite(-0.6, 0.6, 8.3, 8.75, 0, 0.62, T.PIERRE, pi); M.boule(0, 7.95, 0.5, 0.36, T.PIERRE, pi); });
    for (const s of [-1, 1]) {
      const a = s < 0 ? -w + 0.02 : 3.02, c = a + 2.11, m = (a + c) / 2; M.boite(a, c, 2, 4.6, 0, 0.36, T.BRIQUE, { ...cr, sans: 'bhs' }); rangs(M, a, c, [2.7, 3.7], 0.372); M.moulure([[a, 0.3], [c, 0.3]], [[0, 4.6], [0.16, 4.66], [0.3, 4.95], [0.22, 5.25], [0.1, 5.4], [0.26, 5.65], [0.42, 6.05], [0.4, 6.25], [0, 6.42]], T.PIERRE, { ...pi, ombre: 0.4 }); M.boite(a, c, 4.6, 6.4, 0, 0.3, T.PIERRE, { ...pi, sans: 'b' }); M.niveau(1, () => { for (const t of [-1, 1]) M.boule(m + t * 0.78, 6.0, 0.62, 0.34, T.PIERRE, pi); M.boite(m - 0.42, m + 0.42, 4.9, 6.0, 0.4, 0.66, T.PIERRE, pi); });
      // le fût crème, qui se resserre
      const F = (l0, l1, y0, y1, d0, d1, q) => { M.face([[m - l0, y0, d0], [m + l0, y0, d0], [m + l1, y1, d1], [m - l1, y1, d1]], T.BRIQUE, q); M.face([[m - l0, y0, 0], [m - l0, y0, d0], [m - l1, y1, d1], [m - l1, y1, 0]], T.BRIQUE, { ...q, k: 0.82 }); M.face([[m + l0, y0, d0], [m + l0, y0, 0], [m + l1, y1, 0], [m + l1, y1, d1]], T.BRIQUE, { ...q, k: 0.82 }); }; F(0.92, 0.7, 6.4, 10.1, 0.46, 0.34, cr);
      M.boite(m - 0.86, m + 0.86, 10.1, 11.05, 0, 0.46, T.PIERRE, pi); M.niveau(1, () => M.rect(m - 0.5, m + 0.5, 10.3, 10.85, 0.47, T.BRIQUE, { c: CR })); M.boite(m - 0.8, m + 0.8, 11.05, 12, 0, 0.3, T.PIERRE, pi); M.niveau(1, () => { M.boule(m, 11.52, 0.4, 0.36, T.PIERRE, pi); M.boule(m, 11.36, 0.62, 0.17, T.PIERRE, pi); });
    }
    rangs(M, -2.95, 2.95, [8.1, 9.0]);
    // l'inscription, la frise à dés, la corniche
    M.boite(-2.4, 2.4, 9.25, 10.5, 0, 0.16, T.PIERRE, pi); M.niveau(1, () => { M.rect(-2.12, 2.12, 9.46, 10.3, 0.165, T.ENDUIT, { c: '#a89b84' }); M.texte('CONDITION PUBLIQUE', 0, 9.94, 0.24, 0.175, { c: '#5b3024', pas: 0.7 }); M.texte('DES MATIÈRES TEXTILES', 0, 9.56, 0.24, 0.175, { c: '#5b3024', pas: 0.76 }); for (const s of [-1, 1]) M.boite(s * 1.95 - 0.26, s * 1.95 + 0.26, 8.75, 9.25, 0, 0.26, T.PIERRE, pi); });
    M.moulure([[-w, 0], [w, 0]], [[0, 10.62], [0.2, 10.68], [0.24, 10.9], [0, 10.95]], T.PIERRE, { ...pi, ombre: 0 }); M.boite(-3.02, 3.02, 10.95, 12, 0, 0.06, T.BRIQUE, { c: VERT, sans: 'bhs' }); { const n = 9; for (let i = 0; i <= n; i++) { const q = -3 + (6 * i) / n; M.boite(q - 0.15, q + 0.15, 10.95, 12, 0.02, 0.32, T.PIERRE, { ...pi, sans: 'bhs' }); } } M.moulure([[-w - 0.1, -0.75], [-w - 0.1, 0.1], [w + 0.1, 0.1], [w + 0.1, -0.75]], Macon.corniche(11.95, 0.75, 0.62), T.PIERRE, { ...pi, bouts: false }); M.boite(-w + 0.4, w - 0.4, 12.7, 13.05, -5, 0.2, T.PIERRE, { ...pi, sans: 'bs' });
    { const q = { x: 0, y: 13.0, l: 8.1, h: 2.85, haut: 'segment', f: 2.85 }; rond(M, q, 0.02, -5.2, { m: T.ENDUIT, c: '#a99c85', e: 0.72 }); M.niveau(1, () => { for (const [mot, y, h, p] of [['CHAMBRE DE COMMERCE DE ROUBAIX', 14.42, 0.24, 0.5], ['CENTRE DE CONTRÔLE', 14.06, 0.3, 0.6], ['D’ÉTUDE ET DE RECHERCHE', 13.7, 0.3, 0.6], ['POUR L’INDUSTRIE TEXTILE', 13.33, 0.32, 0.66]]) M.texte(mot, 0, y, h, 0.035, { c: '#5b3024', pas: p }); }); }
  }); M.feu = 0;
}
/** La frise de dents, le chéneau rouge et ses demi-lunes, de a à b. */
function couronne(M, a, b, X) { M.boite(a, b, 10.74, 11.2, 0, 0.05, T.BRIQUE, { ...cr, sans: 'bhs' }); M.niveau(1, () => M.rect(a, b, 10.82, 11.05, 0.056, T.MOTIF, { c: '#5f3c32', pa: 1, uv: [10.82, 0.23] })); M.moulure([[a, 0], [b, 0]], [[0, 11.18], [0.12, 11.2], [0.16, 11.42], [0.4, 11.5], [0.46, 11.86], [0.4, HAUT], [-0.5, HAUT]], T.ENDUIT, { c: CORN, ombre: 0.5 }); M.niveau(1, () => { for (const x of X) { M.arc(x, HAUT - 0.04, 0.02, 0.46, -0.05, 0.42, T.PIERRE, { c: '#6b3a30', n: 7, dedans: false }); } }); }

const condition = {
  id: 'condition', nom: 'La Condition Publique', centre: [672, -125], portee: 78,
  remplace: [[690, -140]],
  batir(M) {
    M.facade(A, B, (L) => {
      const pas = 6.18, X = Array.from({ length: 12 }, (_, i) => 2.75 + i * pas).filter((x) => x < 72), genres = [3, 1, 0, 1, 0, 1, 0, 2, 0, 2, 0, 0]; M.boite(-1.2, X[0] - pas / 2 + 0.02, 0, 11.2, -0.6, 0.02, T.BRIQUE, { ...cr, sans: 'bs' }); M.boite(-1.3, X[0] - pas / 2, 0, 2, -0.6, 0.18, T.PIERRE, { c: BLEU, pa: 1, sans: 'bs' }); X.forEach((x, i) => travee(M, x, pas, genres[i])); X.forEach((x) => pilier(M, x - pas / 2)); const f = X.at(-1) + pas / 2; pilier(M, f - 0.3, 1);
      const p1 = f + 3.05, g = 87.7, p2 = L - 2; pavillon(M, p1, 6.1, 2.3); portail(M, g);
      for (const [a, b] of [[p1 + 3.05, g - 5.1], [g + 5.1, p2 - 2]]) { const porte = b - a > 1.2 && a < g, xp = a + 1.0; M.mur(a, b, 0, 11.2, 0, T.BRIQUE, { ...br, baies: porte ? [{ x: xp, y: 0.3, l: 0.95, h: 2.7, haut: 'arc', prof: 0.35, ct: P2, fond: M.porte, cp: '#171413', pp: 1 }] : [] }); M.boite(a, b, 0, porte ? 0.3 : 2, 0, 0.16, T.PIERRE, { c: BLEU, pa: 1, sans: 'bs' }); if (porte) { M.boite(xp + 0.5, b, 0.3, 2, 0, 0.16, T.PIERRE, { c: BLEU, pa: 1, sans: 'bs' }); M.arc(xp, 2.52, 0.48, 0.86, 0, 0.14, T.PIERRE, { alterne: [P, '#53352e'], n: 11 }); } rangs(M, a, b, [3.4, 5.55, 7.9, 9.2]); etoffe(M, (a + b) / 2, Math.min(2.1, b - a - 0.3), 4.0, 10.2, a < g ? '#1d4a78' : '#cfd3d2', a < g ? '#dfe6ea' : '#1d4a78'); }
      pavillon(M, p2, 4, 1.75, 0.35, { x: 0, y: 2.05, l: 1.3, h: 2.7, ...bois, bois: '#1f1d1d', v: [0.5], t: [0.7] });
      couronne(M, -1.2, f + 0.02, X); couronne(M, p1 + 3.05, g - 5.1, []); couronne(M, g + 5.1, p2 - 2, []); M.boite(-1.2, L, 8.4, HAUT - 0.05, -0.55, -0.02, T.BRIQUE, { c: '#6d5648', sans: 'fsg' }); M.boite(-1.2, -1.2, 0, HAUT, -0.6, 0, T.BRIQUE, { ...cr, sans: 'fbhsd' });
    });
    // le côté de la place : quatre arcades, un pavillon au bout, un comble d'ardoise au-dessus
    M.facade(B, C, (L) => {
      const pas = 6.2, X = [0, 1, 2, 3].map((i) => 5.1 + i * pas); M.boite(-0.4, 2.02, 0, 11.2, -0.6, 0.02, T.BRIQUE, { ...cr, sans: 'bs' }); M.boite(-0.5, 2.02, 0, 2, -0.6, 0.18, T.PIERRE, { c: BLEU, pa: 1, sans: 'bs' }); M.boite(26.7, L - 4, 0, 11.2, -0.6, 0.02, T.BRIQUE, { ...br, sans: 'bs' }); M.boite(26.7, L - 4, 0, 2, -0.6, 0.16, T.PIERRE, { c: BLEU, pa: 1, sans: 'bs' }); X.forEach((x, i) => travee(M, x, pas, i ? 0 : 2)); X.forEach((x) => pilier(M, x - pas / 2)); pilier(M, 26.6, 1); pavillon(M, L - 2.1, 4.2, 1.85); couronne(M, -0.4, L - 4.2, X);
      M.comble(1.2, L - 0.4, -9.5, -0.5, [[0, HAUT - 0.3], [0.9, 14.7], [1.3, 15.1]], T.ARDOISE, { c: '#4b5058' }); for (let i = 0; i < 5; i++) M.dans(4.2 + i * 4.9, 12.35, -0.95, 0, () => { M.mur(-0.62, 0.62, 0, 1.95, 0.35, T.ENDUIT, { c: '#c4c1b8', baies: [{ x: 0, y: 0.2, l: 0.86, h: 1.5, prof: 0.1, bois: '#5b2622', v: [0.5], t: [0.65] }] }); M.boite(-0.72, 0.72, 0, 2.08, -0.8, 0.34, T.ZINC, { c: '#70767a', sans: 'fbs' }); });
    });
    // l'arrière : des murs de brique nue, un mur d'enduit à l'est, la prairie sur le toit
    const nu = (M, l, c, h = 8.6, n = Math.round(l / 6.2)) => { M.mur(0, l, 0, h, 0, T.BRIQUE, { c, baies: l > 12 ? Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) * l) / n, y: 2.6, l: 2.2, h: 3.4, haut: 'segment', prof: 0.3, bois: '#c9c6bd', carreaux: [0.55, 0.6] })) : [] }); M.boite(0, l, 0, 0.9, 0, 0.1, T.PIERRE, { c: BLEU, pa: 1, sans: 'bs' }); if (l > 12) for (let i = 0; i <= n; i++) M.boite(Math.max(0, (i * l) / n - 0.3), Math.min(l, (i * l) / n + 0.3), 0, h, 0, 0.16, T.BRIQUE, { c, sans: 'bhs' }); M.boite(0, l, h - 0.5, h + 0.5, -0.35, 0.2, T.BRIQUE, { c: CR }); };
    M.tourner([C, [604.39, -146.92], [607.97, -141.42], [651.93, -74.83]], (m, l) => nu(m, l, '#6d5145')); M.tourner([[651.93, -74.83], [654.43, -76.43], [677.53, -91.54], [678.92, -89.54], [694.82, -99.99], [696.42, -101.38], [692.75, -111.17], [731.04, -134.44]], (m, l) => nu(m, l, '#6f5347'));
    M.facade([731.04, -134.44], [732.02, -168.87], (l) => { M.mur(0, l, 0, 5.6, 0, T.ENDUIT, { c: '#a2988a' }); M.boite(0, l, 5.6, 5.8, -0.3, 0.1, T.PIERRE, { c: P2 }); M.boite(0, l, 5.6, 8.6, -5.2, -5, T.BRIQUE, { c: '#6d5648', sans: 'bs' }); M.boite(l - 0.4, l + 0.2, 0, 5.8, -2, 0, T.ENDUIT, { c: '#a2988a', sans: 'bs' }); });
    M.dalle([[729.4, -168.6], [630.4, -170], [605.6, -151.6], [604.8, -146.9], [608.3, -141.4], [652, -75.2], [677.4, -91.9], [694.6, -100.6], [692.4, -111.3], [725.6, -131.3]], 8.6, T.GRAVIER, { c: '#4b5130' }); M.dalle([[730.9, -168.6], [724.6, -168.6], [725.2, -130.6], [731, -134.4]], 5.5, T.VERRIERE, { c: '#3d4043', pa: 1, uv: [0.45, 0.9] });
    for (const [x0, x1, z] of [[675.5, 697, -165], [677, 710, -158.8], [669, 702.6, -149.4]]) M.boite(x0 - M.x, x1 - M.x, 8.6, 9.6, z - 0.9 - M.z, z + 0.9 - M.z, T.ENDUIT, { c: '#c3c6c5', dessus: T.VERRIERE, sans: 's', uv: [0.4, 0.45] });
  },
};
export default condition;
