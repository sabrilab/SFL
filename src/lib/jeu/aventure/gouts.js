// Le goût des maisons du Nord (22/12/2026, Ilyes : « tu regardes la gueule du bâtiment, les façades »).
//
// Des rangs entiers de Roubaix ont été redressés d'après les photos de rue de la métropole, et regardés maison par maison. Ce qui
// revient : cinq mètres de façade, trois travées, la porte dans l'une d'elles ; des baies hautes, cintrées, cernées de pierre ou de
// peinture ; un soubassement gris jusqu'à l'appui des fenêtres ; un cordon à l'étage ; une frise de brique en dents sous la
// gouttière ; des volets roulants, souvent à demi baissés. Et surtout : un rang est bâti d'un coup, pareil d'un bout à l'autre,
// mais chacun a repeint sa brique, changé sa porte et ses fenêtres.
//
// D'où deux tirages. L'architecture (la même pour tout un rang) et la peinture (à chacun la sienne) : 256 de chaque, décidées ici
// une fois pour toutes. Le dessin au pixel (facades.js) les lit dans une petite texture, une ligne par usage (LIGNE) ; les reliefs
// (couture.js) les lisent telles quelles. Pur : ni three, ni DOM.

const melange = (g) => { let a = (g * 7919 + 1013904223) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const tirer = (r, l) => { let t = r() * l.reduce((s, q) => s + q[q.length - 1], 0); for (const q of l) if ((t -= q[q.length - 1]) < 0) return q; return l[l.length - 1]; };

/** Ce qui couvre un mur : la brique nue, la brique peinte (son relief se voit encore), un enduit. */
export const FINI = { BRIQUE: 0, PEINTE: 1, ENDUIT: 2 };
/** Le tour des baies. */
export const TOUR = { LINTEAU: 0, CADRE: 1, HARPES: 2, ARC: 3 };
export const CORNICHE = { ZINC: 0, BOIS: 1, BRIQUE: 2 };
export const PORTE = { FER: 0, PVC: 1, BOIS: 2, LISSE: 3 };
/** Les lignes de la texture : une couleur chacune, et un nombre dans son alpha. */
export const LIGNE = { MUR: 0, CLAIR: 1, BOIS: 2, VOLET: 3, PORTE: 4, SOCLE: 5, CORNICHE: 6, TEINTE: 7, ARCHI: 8, DECOR: 9, TOIT: 10 };
export const LIGNES = 11;

// (la dernière colonne : combien on en croise)
const MURS = [
  ['#8a6557', 0, 10], ['#7f5c50', 0, 11], ['#715247', 0, 9], ['#685047', 0, 9], ['#5c4b45', 0, 6], ['#7a6557', 0, 6], ['#9a7664', 0, 6], // la brique nue, du rouge au brun violacé
  ['#7b5a55', 1, 8], ['#70534f', 1, 7], ['#dcd9d1', 1, 9], ['#d7ccb6', 1, 5], ['#cfb9aa', 1, 2.5], ['#b6b7b3', 1, 3], ['#8d9294', 1, 2], ['#c5b28b', 1, 1.5], ['#5c5e60', 1, 1], // peinte
  ['#cdc6b4', 2, 4], ['#bbb8b0', 2, 3], ['#dad6cb', 2, 3], ['#baa898', 2, 1.2], ['#a99d89', 0, 1.6],
];
const CLAIRS = { sombre: [['#dbd7cc', 32], ['#cfc6ad', 12], ['#b5afa1', 16], ['#a09b8f', 20], ['#868b8f', 6], ['#4a4c4f', 10], ['#7f97ad', 2]], clair: [['#e8e6df', 30], ['#a29d92', 26], ['#84827c', 14], ['#6e4a3c', 8], ['#55585b', 14], ['#c9b48c', 8]] };
const BOIS = [['#e7e7e3', 60], ['#3d4145', 14], ['#6b4329', 11], ['#d8cdb2', 5], ['#2f4a3c', 3], ['#2f5a80', 4], ['#5a2126', 3]];
const VOLETS = [['#dfddd6', 38], ['#cbbfa6', 10], ['#4b3a34', 13], ['#8c9093', 10], ['#404448', 15], ['#6d4a34', 6]];
const PORTES = [['#6f4327', 16], ['#563521', 12], ['#e4e2dc', 24], ['#3a3d41', 16], ['#22382b', 7], ['#5c1f22', 7], ['#222f4a', 6], ['#232324', 5], ['#a26c2f', 4], ['#83878a', 5]];
const SOCLES = [['#88857c', 30], ['#74726d', 22], ['#4a4b4e', 17], ['#a8a294', 12], ['#5f5b55', 10], ['#c9c4b7', 9]];

const peindre = (g) => {
  const r = melange(g), [mur, fini] = tirer(r, MURS), pale = parseInt(mur.slice(1, 3), 16) > 170, clair = tirer(r, CLAIRS[pale ? 'clair' : 'sombre'])[0], bois = tirer(r, BOIS)[0], volet = r() < 0.2 ? null : tirer(r, VOLETS)[0];
  let porte = tirer(r, PORTES)[0]; if (bois !== '#e7e7e3' && r() < 0.45) porte = bois; const sorte = porte === '#e4e2dc' ? (r() < 0.72 ? PORTE.PVC : PORTE.LISSE) : tirer(r, [[PORTE.FER, 46], [PORTE.BOIS, 34], [PORTE.LISSE, 20]])[0];
  return { mur, fini, clair, bois, volet, porte, sorte, socle: r() < 0.16 ? clair : tirer(r, SOCLES)[0], corniche: r() < 0.55 ? clair : tirer(r, [['#e2dfd6', 40], ['#5b4636', 20], ['#4a4d50', 25], ['#7a8087', 15]])[0] };
};
const batir = (g) => {
  const r = melange(g + 4096), tour = tirer(r, [[TOUR.LINTEAU, 30], [TOUR.CADRE, 27], [TOUR.HARPES, 14], [TOUR.ARC, 29]])[0];
  return { tour, arc: r() < [0.12, 0.8, 0.45, 0.9][tour], socle: r() < 0.55, corniche: tirer(r, [[CORNICHE.ZINC, 40], [CORNICHE.BOIS, 34], [CORNICHE.BRIQUE, 26]])[0], larges: r() < 0.3,
    cordon: r() < 0.68 ? (r() < 0.09 ? 2 : 1) : 0, frise: tirer(r, [[1, 62], [0, 22], [2, 9], [3, 7]])[0], bandes: r() < 0.14 ? 1 : 0, descente: r() < 0.7, oriel: r() < 0.09, gardes: r() < 0.24, lucarne: tirer(r, [[0, 42], [1, 34], [2, 24]])[0] };
};
/** La peinture et l'architecture, par graine (0 à 255). */
export const PEINTURES = Array.from({ length: 256 }, (_, g) => peindre(g));
export const ARCHIS = Array.from({ length: 256 }, (_, g) => batir(g));

/** Les étages d'une façade du Nord, de sa hauteur sous corniche et de leur nombre : { fr : la frise, e0 : le rez-de-chaussée, et : un étage ; bas et haut des baies, au rez-de-chaussée puis à l'étage }. Le shader fait le même calcul (facades.js, étages). */
export function etages(H, nE) {
  const fr = H > 4.6 ? 0.62 : 0.25, e0 = nE > 1 ? Math.min(3.75, ((H - fr) / nE) * 1.1) : H - fr, et = nE > 1 ? (H - fr - e0) / (nE - 1) : 3;
  return { fr, e0, et, bas: Math.min(0.92, e0 * 0.3), haut: Math.min(e0 - 0.48, 3.2), bas1: et * 0.24, haut1: Math.min(et - 0.42, et * 0.24 + 1.95) };
}
/** Combien d'étages sous une corniche : à Roubaix, une maison d'un étage monte à près de huit mètres, comble compris. */
export const niveaux = (H) => (H < 4.7 ? 1 : H < 9.3 ? 2 : H < 12.4 ? 3 : Math.max(4, Math.round((H - 0.6) / 3.15)));
/** La demi-largeur d'une fenêtre dans une travée. */
export const demiBaie = (tr) => Math.min(tr * 0.325, 0.74);

/**
 * Les toits de Roubaix : chacun a été lu sur la photo aérienne de l'IGN (tools/bola27/aventure/releve.mjs, colorer), puis rangé
 * dans l'une de ces teintes (CIE Lab, au soleil) : 32 pour les pentes, 32 pour les toits plats.
 */
export const TOITS = {
  pente: [[54, 21, 16], [65, 15, 19], [56, 15, 13], [71, 10, 17], [62, 11, 14], [52, 12, 9], [44, 15, 6], [68, 7, 12], [57, 10, 10], [49, 10, 6], [61, 7, 9], [55, 6, 6], [49, 6, 5], [43, 8, 2], [62, 3, 6], [32, 8, 0], [54, 3, 4], [48, 5, 1], [74, 0, 5], [41, 4, 0], [48, 2, 2], [60, 0, 2], [36, 5, -3], [67, -1, 2], [89, -2, 2], [46, 1, -3], [54, 0, -2], [37, -8, 5], [77, -3, 0], [24, 4, -8], [38, 2, -6], [66, -3, -3]],
  plat: [[65, 14, 15], [56, 15, 11], [45, 19, 6], [51, 10, 7], [41, 13, 4], [67, 7, 9], [57, 7, 7], [44, 8, 3], [52, 5, 4], [60, 3, 3], [64, -1, 6], [68, 2, 2], [47, 4, 0], [74, -1, 4], [34, 4, -2], [42, 2, 1], [53, 0, 2], [92, -1, 3], [49, -12, 14], [37, -5, 5], [67, -2, 1], [83, -2, 1], [58, 0, -1], [45, 1, -3], [26, 2, -4], [39, 2, -4], [50, 0, -2], [20, 4, -9], [34, 3, -8], [73, -4, -1], [62, -4, -4], [45, -1, -8]],
};
export const MATIERE = { TUILE: 0, ARDOISE: 1, ZINC: 2, GRAVIER: 3, BITUME: 4, BLANC: 5, MOUSSE: 6 };
/** De quoi est fait un toit de cette teinte. */
export const matiereDe = ([L, a, b], pente) => (pente ? (a > 5.5 && a + b > 8 ? MATIERE.TUILE : L < 58 ? MATIERE.ARDOISE : MATIERE.ZINC) : a < -7 ? MATIERE.MOUSSE : a > 9 ? MATIERE.TUILE : L > 79 ? MATIERE.BLANC : L > 62 ? MATIERE.ZINC : L > 47 ? MATIERE.GRAVIER : MATIERE.BITUME);
/** La teinte la plus proche d'une couleur Lab. */
export const teinteToit = ([L, a, b], pente) => { let m = Infinity, k = 0; TOITS[pente ? 'pente' : 'plat'].forEach((c, i) => { const d = (c[0] - L) ** 2 * 0.6 + (c[1] - a) ** 2 * 1.6 + (c[2] - b) ** 2 * 1.2; if (d < m) { m = d; k = i; } }); return k; };
/** Ce que le toit renvoie de lumière, en sRVB : sa teinte au soleil, un peu plus vive (la photo mêle à chaque toit les ombres et ses voisins), et sans le soleil. */
const eteindre = ([L, a, b]) => {
  const y = (L + 16) / 116, F = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787), X = F(y + (a * 1.12) / 500) * 0.95047, Y = F(y), Z = F(y - (b * 1.12) / 200) * 1.08883;
  return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z].map((c) => { c = Math.max(0, Math.min(1, c * 0.6)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); });
};

/** La texture : 256 sur LIGNES, quatre octets par case. teintes : les couleurs lues sur les photos ([[r, v, b, fini]…], la première pour la teinte 1). */
export function table(teintes = []) {
  const D = new Uint8Array(256 * LIGNES * 4), poser = (g, l, c, a) => { const o = (l * 256 + g) * 4, v = parseInt(c.slice(1), 16); D[o] = v >> 16; D[o + 1] = (v >> 8) & 255; D[o + 2] = v & 255; D[o + 3] = a; };
  for (let g = 0; g < 256; g++) {
    const p = PEINTURES[g], a = ARCHIS[g];
    poser(g, LIGNE.MUR, p.mur, p.fini); poser(g, LIGNE.CLAIR, p.clair, 0); poser(g, LIGNE.BOIS, p.bois, 0); poser(g, LIGNE.VOLET, p.volet ?? '#dfddd6', p.volet ? 1 : 0); poser(g, LIGNE.PORTE, p.porte, p.sorte); poser(g, LIGNE.SOCLE, p.socle, 0); poser(g, LIGNE.CORNICHE, p.corniche, 0);
    poser(g, LIGNE.ARCHI, '#000000', a.tour | (a.arc ? 4 : 0) | (a.socle ? 8 : 0) | (a.corniche << 4)); poser(g, LIGNE.DECOR, '#000000', a.cordon | (a.frise << 2) | (a.bandes << 4) | (a.gardes ? 32 : 0));
    if (g < 64) { const c = TOITS[g < 32 ? 'pente' : 'plat'][g & 31]; D.set([...eteindre(c), matiereDe(c, g < 32)], (LIGNE.TOIT * 256 + g) * 4); }
    const t = teintes[g - 1]; if (t) D.set([t[0], t[1], t[2], t[3]], (LIGNE.TEINTE * 256 + g) * 4);
  }
  return D;
}
