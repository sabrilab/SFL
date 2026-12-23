// Ton avatar de Bola 27 à partir d'une photo (15/12/2026, Sabri, vocal : « se prendre en photo et ça génère
// automatiquement le choix des différents composants pour faire le visage qui se rapproche le plus de la photo »).
//
// Aucune génération, aucune API, aucun modèle téléchargé (règle de Sabri : « un système interne à l'application ») :
// la photo est lue pixel par pixel sur le téléphone, et le résultat est une APPARENCE (tete-pate.js, SCHEMA_APPARENCE),
// le même objet que l'éditeur d'avatar règle à la main. La photo ne quitte pas l'appareil et n'est pas gardée.
//
// Le visage est d'abord posé dans un ovale (GUIDE) : la caméra le montre en direct, une photo de la galerie se cale au
// doigt. On sait ainsi où sont le front, les joues, la bouche et le menton sans détecteur de visage. Ensuite :
//   1. la peau : la couleur des pommettes et du front (le milieu des valeurs, pour écarter reflets et ombres) ;
//   2. le masque de peau : les pixels de la même teinte (chroma proche, luminosité proche) ; il donne le contour du
//      visage : la ligne des cheveux, le menton, la largeur aux tempes, aux pommettes, à la mâchoire → le type de visage ;
//   3. le fond (les coins du haut) et les cheveux : ce qui n'est ni peau ni fond autour du crâne ; leur couleur, leur
//      hauteur au-dessus du front, leur largeur sur les côtés, leur longueur sous les oreilles, leur grain (frisé ou
//      lisse) → la coupe la plus proche dans COIFFURES (DESCRIPTEURS ci-dessous) ;
//   4. la barbe : ce qui est nettement plus foncé que la peau sur la moustache, le menton, la mâchoire et le bas des
//      joues → aucune, ombre, courte, pleine ou bouc ;
//   5. sourcils, lèvres, yeux : l'épaisseur de la bande foncée des sourcils, la hauteur du rouge des lèvres, la teinte de
//      l'iris quand elle est nette (sinon brun).
// Tout ce qui reste incertain garde la valeur du milieu : l'éditeur montre le résultat et on corrige au doigt.
//
// Les listes (peaux, coupes, barbes…) sont lues dans tete-pate.js : quand elles changent, ce fichier suit. Une coupe
// inconnue de DESCRIPTEURS est simplement écartée du choix automatique (elle reste dans l'éditeur).
import { PEAUX, TEINTES_CHEVEUX, COIFFURES, YEUX, BARBES, FORMES, normaliserApparence } from './tete-pate.js';

/** L'ovale où poser le visage, en fractions d'un cadre carré : du haut du front au menton, d'une joue à l'autre. */
export const GUIDE = { cx: 0.5, cy: 0.54, rx: 0.235, ry: 0.31 };
/** La taille de l'analyse (le cadre carré est réduit à N × N). */
export const N = 200;

/**
 * Ce qui décrit chaque coupe pour le choix automatique, de 0 à 1 : [crâne nu, volume au-dessus du front, cheveux sur les
 * côtés, sous les oreilles, grain bouclé ou crépu].
 */
export const DESCRIPTEURS = {
  chauve: [1, 0, 0, 0, 0], rase: [0, 0.12, 0.1, 0, 0.3], court: [0, 0.35, 0.3, 0, 0.2], degrade: [0, 0.55, 0.15, 0, 0.4], meche: [0, 0.75, 0.35, 0.05, 0],
  boucle: [0, 0.75, 0.5, 0.15, 1], frise: [0, 0.85, 0.75, 0.3, 1], afro: [0, 1, 1, 0.3, 1], long: [0, 0.65, 0.9, 1, 0.5], locks: [0, 0.6, 0.8, 0.9, 0.9],
};
const POIDS = [2, 1.4, 1, 1.2, 0.8];
// Les régions lues autour du visage, en coordonnées du guide (a0, a1, b0, b1 ; des deux côtés, sauf false : au milieu)
const REGIONS = {
  pont: [-0.12, 0.12, -0.38, -0.22, false],
  sousoeil: [0.25, 0.65, -0.14, -0.04],
  haut1: [-0.4, 0.4, -1.32, -1.15, false],
  haut2: [-0.4, 0.4, -1.5, -1.32, false],
  haut3: [-0.4, 0.4, -1.7, -1.5, false],
  haut4: [-0.4, 0.4, -1.9, -1.7, false],
  coin: [0.5, 0.85, -1.2, -0.95],
  coin2: [0.7, 1.05, -1.45, -1.15],
  cote1: [0.95, 1.12, -0.85, -0.55],
  cote3: [1.25, 1.6, -0.85, -0.4],
  bas1: [1.05, 1.4, 0.3, 0.7],
  bas2: [1.0, 1.4, 0.7, 1.0],
  cote4: [1.1, 1.5, -0.25, 0.25],
  moust: [-0.3, 0.3, 0.27, 0.38, false],
  bouc: [-0.25, 0.25, 0.72, 0.92, false],
  mach: [0.55, 0.85, 0.45, 0.75],
  joue: [0.6, 0.88, 0.1, 0.3],
};
// (23/12) Du visage lu aux descripteurs : une droite par descripteur (régression), réglée sur des visages dont la coupe et la
// barbe étaient connues. Une ligne : [mesure, moyenne, écart, poids…]. region.l : clarté rapportée à la peau, .p : poils,
// .t : grain, .f : fond.
const COUPE = { base: [0.095, 0.487, 0.35, 0.108, 0.405], de: [
    ['haut1.p', 0.787, 0.303, -0.13, -0.018, 0.006, -0.037, 0.07],
    ['haut1.l', 0.33, 0.278, -0.007, -0.001, 0.016, 0.013, 0.002],
    ['haut1.t', 0.276, 0.125, 0.002, 0.063, 0.026, 0.0, 0.087],
    ['haut2.f', 0.511, 0.4, -0.016, -0.036, -0.033, 0.001, -0.083],
    ['haut2.t', 0.267, 0.173, -0.014, 0.009, 0.004, -0.006, 0.011],
    ['haut3.f', 0.814, 0.282, -0.003, -0.017, -0.03, -0.0, -0.031],
    ['haut4.f', 0.96, 0.109, 0.028, -0.026, -0.007, 0.028, -0.043],
    ['coin.l', 0.434, 0.25, 0.038, -0.06, -0.02, -0.005, -0.046],
    ['coin.t', 0.263, 0.125, 0.039, 0.046, 0.031, 0.015, -0.013],
    ['coin2.f', 0.764, 0.266, -0.011, -0.049, -0.005, 0.001, -0.073],
    ['coin2.t', 0.147, 0.144, -0.061, 0.046, 0.043, 0.04, 0.072],
    ['cote1.f', 0.509, 0.336, -0.0, 0.04, 0.019, -0.002, 0.02],
    ['cote1.t', 0.188, 0.152, -0.007, 0.056, 0.064, 0.083, -0.005],
    ['cote3.f', 0.906, 0.189, 0.022, 0.009, -0.023, -0.001, -0.009],
    ['cote3.t', 0.04, 0.083, -0.019, 0.103, 0.155, 0.146, 0.122],
    ['bas1.p', 0.201, 0.267, 0.017, 0.025, 0.049, 0.072, 0.034],
    ['bas1.f', 0.499, 0.363, -0.021, -0.015, 0.003, 0.018, 0.057],
    ['bas2.f', 0.367, 0.355, 0.041, 0.001, -0.001, 0.024, -0.2],
    ['labc0', 8.021, 8.429, 0.206, -0.07, -0.048, -0.053, 0.05],
    ['grain', 0.467, 0.141, -0.066, 0.054, 0.029, 0.04, -0.01],
    ['bHaut', -1.376, 0.17, -0.051, 0.09, 0.078, 0.049, 0.119],
    ['bCheveux', -0.985, 0.155, 0.002, 0.022, 0.033, -0.034, 0.15],
  ] };
const POILS = { base: [2.024], de: [
    ['bouc.l', 0.448, 0.239, -0.3],
    ['bouc.p', 0.674, 0.295, 0.161],
    ['mach.p', 0.561, 0.247, 0.524],
    ['joue.p', 0.351, 0.2, -0.007],
    ['moust.p', 0.579, 0.197, 0.057],
  ] };
/** Les descripteurs d'un visage ; une mesure hors de l'ordinaire (contre-jour, fond chargé) ne pèse pas plus que 2,5 écarts. */
const deduire = (modele, mesures) => modele.base.map((b, j) => modele.de.reduce((s, [nom, m, e, ...w]) => s + Math.max(-2.5, Math.min(2.5, (mesures[nom] - m) / e)) * w[j], b));

// ── couleurs ──
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** sRGB (0–255) → Lab. */
export function lab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const labHex = (h) => lab(...hex(h));
const moyenneMilieu = (px, q0 = 0.25, q1 = 0.75) => { // la moyenne d'une tranche des valeurs (par clarté) : sans reflets ni ombres
  if (!px.length) return null;
  px.sort((p, q) => p[0] + p[1] + p[2] - (q[0] + q[1] + q[2]));
  const a = Math.floor(px.length * q0), b = Math.max(a + 1, Math.ceil(px.length * q1));
  const s = [0, 0, 0];
  for (let i = a; i < b; i++) for (let k = 0; k < 3; k++) s[k] += px[i][k];
  return s.map((v) => v / (b - a));
};
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));

/**
 * Analyse un visage posé dans GUIDE. image : { data (RGBA), width, height } carré (N × N de préférence) ;
 * carte: true ajoute une image des masques (bancs). Renvoie { apparence, mesures, carte }.
 */
export function analyserVisage(image) {
  const { data, width: W, height: H } = image;
  const S = Math.min(W, H), n = S * S;
  const { cx, cy, rx, ry } = GUIDE;
  // les pixels, en tableaux (le cadre carré en haut à gauche de l'image)
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), L = new Float32Array(n);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, j = (y * W + x) * 4;
    R[i] = data[j]; G[i] = data[j + 1]; B[i] = data[j + 2]; L[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
  }
  const X = (u) => Math.max(0, Math.min(S - 1, Math.round(u * S))), Y = X;
  const rgb = (i) => [R[i], G[i], B[i]];
  // en coordonnées du guide : a = (u − cx) / rx, b = (v − cy) / ry ; le haut du front b = −1, le menton b = 1
  const U = (a) => cx + a * rx, V = (b) => cy + b * ry;
  const boite = (a0, a1, b0, b1, f) => { const x0 = X(U(a0)), x1 = X(U(a1)), y0 = Y(V(b0)), y1 = Y(V(b1)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f(y * S + x); };
  const part = (a0, a1, b0, b1, masque) => { let k = 0, m = 0; boite(a0, a1, b0, b1, (i) => { k++; m += masque[i]; }); return m / (k || 1); };

  // 1. la peau : pommettes, front, arête du nez
  const echP = [];
  for (const [a, b, r] of [[-0.45, 0.02, 0.14], [0.45, 0.02, 0.14], [0, -0.62, 0.12], [0, -0.05, 0.07]]) boite(a - r, a + r, b - r * 0.75, b + r * 0.75, (i) => echP.push(rgb(i)));
  const peauRGB = moyenneMilieu(echP.slice()) ?? [200, 150, 120];
  const peauClaire = moyenneMilieu(echP, 0.5, 0.92) ?? peauRGB; // le côté éclairé : la teinte à choisir
  const Ys = Math.max(20, 0.299 * peauRGB[0] + 0.587 * peauRGB[1] + 0.114 * peauRGB[2]);
  const sp = peauRGB[0] + peauRGB[1] + peauRGB[2] || 1, pr = peauRGB[0] / sp, pg = peauRGB[1] / sp;
  // le grain de chaque pixel : le détail fin (laplacien) autour de lui, rapporté à sa clarté. La peau est lisse, les
  // cheveux et la barbe sont granuleux (sert à ne pas prendre des cheveux châtains pour de la peau)
  const lap = new Float32Array(n), T = new Float32Array(n);
  for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; lap[i] = Math.abs(4 * L[i] - L[i - 1] - L[i + 1] - L[i - S] - L[i + S]); }
  for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
    let a = 0, l = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (y + dy) * S + x + dx; a += lap[j]; l += L[j]; }
    T[y * S + x] = a / (l + 90);
  }
  const peau = new Uint8Array(n), poil = new Uint8Array(n), rouge = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const s = R[i] + G[i] + B[i] || 1, l = L[i] / Ys, dc = Math.hypot(R[i] / s - pr, G[i] / s - pg);
    peau[i] = dc < 0.03 + 0.025 * Math.max(0, 1 - l) && l > 0.58 && l < 1.5 && T[i] < 0.16 ? 1 : 0;
    rouge[i] = R[i] / s - pr > 0.022 && l < 1.05 && l > 0.35 ? 1 : 0;
    poil[i] = (l < 0.72 && !(rouge[i] && T[i] < 0.12)) || (l < 0.88 && T[i] > 0.2) ? 1 : 0;
  }

  // 2. le fond : ce qui se répand depuis le bord du haut et les bords des côtés (au-dessus des épaules) par petits pas
  // de couleur, sans traverser la peau
  // (chaque pixel garde la couleur de sa graine : un dégradé lent ne mène pas du ciel aux cheveux)
  const fond = new Uint8Array(n), origine = new Int32Array(n), pile = [];
  const graine = (i) => { if (!fond[i] && !peau[i]) { fond[i] = 1; origine[i] = i; pile.push(i); } };
  for (let x = 0; x < S; x++) graine(x);
  for (let y = 0; y < Y(V(0.2)); y++) { graine(y * S); graine(y * S + S - 1); }
  while (pile.length) {
    const i = pile.pop(), x = i % S, y = (i / S) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < S - 1 ? i + 1 : -1, y > 0 ? i - S : -1, y < S - 1 ? i + S : -1]) {
      if (j < 0 || fond[j] || peau[j]) continue;
      const o = origine[i];
      if (Math.abs(R[j] - R[i]) + Math.abs(G[j] - G[i]) + Math.abs(B[j] - B[i]) < 24 && Math.abs(R[j] - R[o]) + Math.abs(G[j] - G[o]) + Math.abs(B[j] - B[o]) < 70) { fond[j] = 1; origine[j] = o; pile.push(j); }
    }
  }
  // le fond ne descend pas dans l'ovale du visage
  boite(-0.8, 0.8, -0.8, 1, (i) => { fond[i] = 0; });

  // 3. la ligne des cheveux : on monte du front (au-dessus des sourcils) jusqu'à la première rangée surtout foncée ou
  // granuleuse ; un crâne rasé ou chauve n'en a pas avant le fond
  const commeCheveu = new Uint8Array(n);
  for (let i = 0; i < n; i++) commeCheveu[i] = !peau[i] && !fond[i] && (L[i] < 0.65 * Ys || T[i] > 0.2) ? 1 : 0;
  let bCheveux = -0.72;
  for (let b = -0.72; b > -1.7; b -= 1 / (S * ry)) { if (V(b) < 0 || part(-0.25, 0.25, b, b, commeCheveu) > 0.5 || part(-0.25, 0.25, b, b, fond) > 0.5) break; bCheveux = b; }
  // 4. les cheveux : leur couleur juste au-dessus de cette ligne, puis tout ce qui leur ressemble, d'un seul tenant
  const bande = [];
  let nb = 0;
  boite(-0.3, 0.3, bCheveux - 0.16, bCheveux - 0.03, (i) => { nb++; if (!peau[i] && !fond[i]) bande.push(rgb(i)); });
  const ratioBande = bande.length / (nb || 1);
  const cheveuxRGB = moyenneMilieu(bande.slice(), 0.15, 0.7) ?? [30, 25, 20];
  const Yc = 0.299 * cheveuxRGB[0] + 0.587 * cheveuxRGB[1] + 0.114 * cheveuxRGB[2];
  const cheveu = new Uint8Array(n);
  const tete = (x, y) => { const a = (x / S - cx) / rx, b = (y / S - cy) / ry; return (a / 1.95) ** 2 + ((b + 0.15) / 1.75) ** 2 <= 1 && b < 1.05 && !((a / 0.82) ** 2 + (b / 0.95) ** 2 < 1 && b > bCheveux + 0.12); };
  const semble = (i) => !peau[i] && !fond[i] && (Math.hypot(R[i] - cheveuxRGB[0], G[i] - cheveuxRGB[1], B[i] - cheveuxRGB[2]) < 50 + 0.4 * Yc || L[i] < Math.min(Ys * 0.5, Yc + 18));
  if (ratioBande > 0.2) {
    boite(-0.3, 0.3, bCheveux - 0.16, bCheveux - 0.03, (i) => { if (semble(i)) { cheveu[i] = 1; pile.push(i); } });
    while (pile.length) {
      const i = pile.pop(), x = i % S, y = (i / S) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < S - 1 ? i + 1 : -1, y > 0 ? i - S : -1, y < S - 1 ? i + S : -1]) {
        if (j < 0 || cheveu[j] || !tete(j % S, (j / S) | 0) || !semble(j)) continue;
        cheveu[j] = 1; pile.push(j);
      }
    }
  }
  // la couleur, recalculée sur la masse des cheveux au-dessus du front (la part foncée : sans les reflets)
  const masse = [];
  boite(-0.9, 0.9, bCheveux - 1, bCheveux - 0.02, (i) => { if (cheveu[i]) masse.push(rgb(i)); });
  if (masse.length > 40) { const m = moyenneMilieu(masse, 0.1, 0.6); for (let k = 0; k < 3; k++) cheveuxRGB[k] = m[k]; }
  const proche = new Uint8Array(n); // les cheveux de la couleur des cheveux (pas un arbre derrière)
  for (let i = 0; i < n; i++) proche[i] = cheveu[i] && Math.hypot(R[i] - cheveuxRGB[0], G[i] - cheveuxRGB[1], B[i] - cheveuxRGB[2]) < 50 + 0.4 * Yc ? 1 : 0;
  // le haut de la tête : la plus haute rangée de cheveux au milieu
  let bHaut = bCheveux;
  for (let b = bCheveux; b > -3; b -= 1 / (S * ry)) { if (V(b) < 0) break; if (part(-0.3, 0.3, b, b, cheveu) > 0.3) bHaut = b; else if (b < bCheveux - 0.25) break; }
  // le grain : l'énergie du détail fin (laplacien) dans la masse des cheveux, rapportée à leur clarté
  let e = 0, ne = 0;
  for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
    const i = y * S + x; if (!cheveu[i] || !cheveu[i - 1] || !cheveu[i + 1] || !cheveu[i - S] || !cheveu[i + S]) continue;
    e += Math.abs(4 * L[i] - L[i - 1] - L[i + 1] - L[i - S] - L[i + S]); ne++;
  }
  const grain = ne > 30 ? e / ne / (Yc * 0.35 + 12) : 0;

  // les régions, puis la coupe la plus proche
  const mesures = { labc0: lab(...cheveuxRGB)[0], grain, bHaut, bCheveux };
  for (const [nom, [a0, a1, b0, b1, deux = true]] of Object.entries(REGIONS)) {
    let k = 0, l = 0, p = 0, t = 0, f = 0;
    for (const [u, v] of deux ? [[-a1, -a0], [a0, a1]] : [[a0, a1]]) boite(u, v, b0, b1, (i) => { k++; l += L[i] / Ys; p += poil[i]; t += T[i]; f += fond[i]; });
    k ||= 1; mesures[nom + '.l'] = l / k; mesures[nom + '.p'] = p / k; mesures[nom + '.t'] = t / k; mesures[nom + '.f'] = f / k;
  }
  const lu = deduire(COUPE, mesures);
  let cheveux = COIFFURES[1] ?? COIFFURES[0], meilleur = Infinity;
  for (const c of COIFFURES) {
    if (!DESCRIPTEURS[c]) continue;
    const d = DESCRIPTEURS[c].reduce((s, v, j) => s + (POIDS[j] * (v - lu[j])) ** 2, 0);
    if (d < meilleur) { meilleur = d; cheveux = c; }
  }
  // (23/12) ce que les droites confondent, départagé par une mesure franche (vu sur 42 visages) : l'afro demande un vrai volume ;
  // presque rien au-dessus du front, c'est rasé ; des cheveux bouclés haut sur le front sont courts, bas sur le front une frange
  if (cheveux === 'afro' && lu[1] < 1.4) cheveux = 'frise';
  if (cheveux === 'court' && lu[1] < 0.39 && lu[0] < 0.3) cheveux = 'rase';
  if ((cheveux === 'boucle' || cheveux === 'degrade') && bCheveux < -1.1) cheveux = 'court';
  if (['boucle', 'degrade', 'frise'].includes(cheveux) && bCheveux > -1.02 && lu[2] < 0.75 && lu[4] < 0.89) cheveux = 'frange';
  // une frange descend bas sur le front : sinon, c'est court ou relevé
  if (cheveux === 'frange' && bCheveux < -0.86) cheveux = lu[1] > 0.55 ? 'releve' : 'court';
  // de la masse aux joues, sous les oreilles et sur les épaules : des cheveux longs
  if (mesures['bas1.p'] > 0.9 && mesures['bas2.p'] > 0.8 && mesures['cote4.p'] > 0.65) cheveux = 'long';
  // (23/12, le soir) les coupes ajoutées, réglées sur une dizaine de photos seulement : le joueur peut toujours changer. Les coins du
  // front nus sous des cheveux courts : dégarni. Une masse lisse : la raie, le rideau si le front s'ouvre des deux côtés, ou les épis
  const coin = mesures['coin.p'], coin2 = mesures['coin2.p'];
  if ((cheveux === 'rase' || cheveux === 'court') && coin < 0.55 && mesures['haut1.p'] > 0.85) cheveux = 'degarni';
  else if (cheveux === 'meche') cheveux = coin2 > 0.4 ? 'epi' : coin < 0.6 ? 'rideau' : 'raie';
  else if (cheveux === 'releve' && lu[4] > 0.65) cheveux = 'toupet';
  else if (cheveux === 'long' && lu[1] < 0.6) cheveux = 'milong';
  // la teinte : les photos éclaircissent les cheveux (reflets du ciel) ; le gris seulement sans couleur du tout
  let teinteCheveux = 0;
  if (cheveux !== 'chauve' || bande.length > 10) {
    const [l, a, b] = lab(...cheveuxRGB), c = Math.hypot(a, b);
    const gris = TEINTES_CHEVEUX.findIndex((h) => { const [, a2, b2] = labHex(h); return Math.hypot(a2, b2) < 4; });
    if (gris >= 0 && c < 7 && l > 45) teinteCheveux = gris;
    else if (l > 14) { let d = Infinity; TEINTES_CHEVEUX.forEach((h, k) => { if (k === gris) return; const [l2, a2, b2] = labHex(h); const q = 1.5 * (l * 0.82 - l2) ** 2 + (a - a2) ** 2 + (b - b2) ** 2; if (q < d) { d = q; teinteCheveux = k; } }); }
  }

  // 5. la barbe : nettement plus foncé que la peau, hors des lèvres
  const poils = deduire(POILS, mesures)[0];
  let barbe = poils > 1.9 && mesures['mach.l'] < 0.385 ? 'pleine' : poils > 1.7 ? 'courte' : poils > 0.72 ? 'ombre' : 'aucune';
  if (mesures['moust.p'] > 0.4 && mesures['mach.p'] < 0.52) barbe = mesures['bouc.p'] > 0.55 ? 'bouc' : 'moustache'; // du poil sous le nez, pas sur la mâchoire
  if (!BARBES.includes(barbe)) barbe = BARBES[0];

  // 6. sourcils, lèvres, yeux
  let rangs = 0;
  for (let y = Y(V(-0.65)); y <= Y(V(-0.3)); y++) { let k = 0, m = 0; for (let x = X(U(-0.65)); x <= X(U(-0.2)); x++) { k++; m += L[y * S + x] < 0.7 * Ys ? 1 : 0; } if (m / k > 0.35) rangs++; }
  const sourcils = 0.5 * clamp((rangs / (2 * ry * S) - 0.04) / 0.03);
  let rangsL = 0;
  for (let y = Y(V(0.32)); y <= Y(V(0.68)); y++) { let k = 0, m = 0; for (let x = X(U(-0.2)); x <= X(U(0.2)); x++) { k++; m += rouge[y * S + x]; } if (m / k > 0.5) rangsL++; }
  const levres = 0.5 * clamp((rangsL / (2 * ry * S) - 0.06) / 0.035);
  const iris = [];
  for (const s of [-1, 1]) boite(s * 0.42 - 0.12, s * 0.42 + 0.12, -0.36, -0.24, (i) => { if (L[i] < Ys * 0.75 && L[i] > 18) iris.push(rgb(i)); });
  // les photos éclaircissent : la clarté est lue sur l'échelle des visages connus, pas sur celle des teintes du jeu
  const clarte = lab(...peauClaire)[0], indexPeau = Math.min(PEAUX.length - 1, [80, 71.5, 63, 56, 48].filter((v) => clarte < v).length);
  // des lunettes : une monture traverse le nez entre les yeux et passe sous les yeux ; plus elle est marquée, plus elle est épaisse
  const monture = Math.min(mesures['pont.t'] / 0.2, mesures['sousoeil.p'] / 0.17);
  const lunettes = monture < 1 ? 'aucune' : mesures['sousoeil.p'] > 0.45 ? 'epaisses' : mesures['pont.t'] > 0.3 ? 'fines' : 'rondes';
  let yeux = indexPeau >= 3 ? 0 : 1;
  if (iris.length > 6) {
    const [l, a, b] = lab(...moyenneMilieu(iris));
    if (l > 30 && b < 3 && a < 4) yeux = Math.min(YEUX.length - 1, Math.hypot(a, b) < 5 ? 5 : 4); // bleu ou gris
    else if (l > 28 && a < 0 && b > 2) yeux = Math.min(YEUX.length - 1, 3); // vert
  }

  // 7. le contour : la largeur du visage (peau, ou barbe sur le bas) aux tempes, aux pommettes, à la mâchoire, au menton
  const visage = new Uint8Array(n);
  for (let i = 0; i < n; i++) visage[i] = peau[i] || (poil[i] && !fond[i] && (i / S) / S > V(0.1)) || rouge[i] ? 1 : 0;
  const largeur = (b) => { // la tache d'un seul tenant autour de l'axe, en rx (les trous de moins de 5 % sont franchis)
    const y = Y(V(b)), saut = Math.max(2, Math.round(0.05 * S)), lim = X(U(1.45)) - X(U(0));
    let g = 0, d = 0;
    for (const [s, set] of [[-1, (k) => { g = k; }], [1, (k) => { d = k; }]]) { let trou = 0; for (let k = 0; k <= lim; k++) { const x = X(cx) + s * k; if (x < 0 || x >= S) break; if (visage[y * S + x]) { set(k); trou = 0; } else if (++trou > saut) break; } }
    return (g + d) / (S * rx);
  };
  const moy = (bs) => bs.reduce((s, b) => s + largeur(b), 0) / bs.length;
  const wFront = moy([-0.65, -0.55]), wPom = Math.max(moy([-0.2, -0.1]), moy([0, 0.1])), wJoue = moy([0.3, 0.4]), wMach = moy([0.65, 0.72]), wMenton = moy([0.86, 0.9]);
  const hauteur = (1 - bCheveux) / 2; // en ry (le menton : le bas du guide)
  const rapport = (hauteur * 2 * ry) / Math.max(0.1, wPom * rx);
  const rJ = wMach / Math.max(0.3, wPom), rM = wMenton / Math.max(0.3, wPom), rF = wFront / Math.max(0.3, wPom);
  const CIBLES = {
    ovale: [1.38, 0.8, 0.55, 0.9], rond: [1.2, 0.88, 0.66, 0.92], carre: [1.3, 0.94, 0.74, 0.95],
    long: [1.56, 0.8, 0.55, 0.88], coeur: [1.36, 0.72, 0.45, 0.98], losange: [1.38, 0.75, 0.5, 0.8],
  };
  const plausible = wPom > 1.3 && wPom < 2.4 && rJ > 0.5 && rJ < 1.15 && rM < 1 && rF > 0.5 && rF < 1.2;
  let forme = FORMES[0], dF = plausible ? Infinity : -1;
  for (const f of FORMES) {
    const c = CIBLES[f]; if (!c) continue;
    const d = ((rapport - c[0]) / 0.14) ** 2 + ((rJ - c[1]) / 0.08) ** 2 + ((rM - c[2]) / 0.12) ** 2 + ((rF - c[3]) / 0.1) ** 2;
    if (d < dF) { dF = d; forme = f; }
  }
  const apparence = normaliserApparence({
    peau: indexPeau, forme,
    joues: plausible ? clamp((wJoue / wPom - 0.88) / 0.08) : 0, machoire: plausible ? clamp((rJ - 0.8) / 0.1) : 0, menton: plausible ? clamp((rM - 0.55) / 0.15) : 0,
    nez: 0, sourcils, levres, yeux, oreilles: 0, cheveux, teinteCheveux, barbe, lunettes, taille: 0, carrure: 0,
  });

  let carte = null;
  if (image.carte) { // pour les bancs : peau en vert, fond en bleu, cheveux en rouge, poils foncés en jaune, lignes du visage
    carte = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) {
      const c = peau[i] ? [40, 200, 60] : fond[i] ? [40, 80, 220] : cheveu[i] ? [220, 40, 40] : poil[i] ? [230, 210, 30] : [R[i] * 0.3, G[i] * 0.3, B[i] * 0.3];
      carte[i * 4] = c[0]; carte[i * 4 + 1] = c[1]; carte[i * 4 + 2] = c[2]; carte[i * 4 + 3] = 255;
    }
    for (const [b, c] of [[bCheveux, [255, 255, 255]], [bHaut, [255, 0, 255]], [-1.2, [0, 255, 255]]]) {
      const y = Y(V(b)); for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; carte[i] = c[0]; carte[i + 1] = c[1]; carte[i + 2] = c[2]; }
    }
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  return {
    apparence, carte,
    mesures: { peau: peauClaire.map(Math.round), cheveux: cheveuxRGB.map(Math.round), coupe: lu.map(r2), regions: mesures, poils: r2(poils), monture: r2(monture), clarte: r2(clarte),
      visage: { lignecheveux: r2(bCheveux), rapport: r2(rapport), front: r2(rF), machoire: r2(rJ), menton: r2(rM), pommettes: r2(wPom) } },
  };
}

/**
 * Place un visage dans GUIDE sans aide : la plus grande tache de peau au centre de la photo. Sert de point de départ
 * pour une photo de la galerie (on corrige ensuite au doigt). image : { data, width, height } réduite (~160 px).
 * Renvoie { x, y, taille } : le cadre carré, en fractions de la largeur (x, taille) et de la hauteur (y) de la photo.
 */
export function cadrerAuto(image) {
  const { data, width: W, height: H } = image;
  const peau = new Uint8Array(W * H);
  const colonnes = new Float32Array(W), lignes = new Float32Array(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, R = data[i], G = data[i + 1], B = data[i + 2];
    const Y = 0.299 * R + 0.587 * G + 0.114 * B, Cb = 128 - 0.168736 * R - 0.331264 * G + 0.5 * B, Cr = 128 + 0.5 * R - 0.418688 * G - 0.081312 * B;
    if (Cr > 135 && Cr < 178 && Cb > 77 && Cb < 130 && Y > 35 && R > G && G > B * 0.85) {
      const w = Math.exp(-(((x / W - 0.5) / 0.3) ** 2)) * Math.exp(-(((y / H - 0.4) / 0.35) ** 2));
      peau[y * W + x] = 1; colonnes[x] += w; lignes[y] += w;
    }
  }
  // le centre : la colonne et la ligne les plus chargées ; la taille : l'étendue de peau franche autour
  let bx = W / 2, by = H / 2, m = -1;
  for (let x = 0; x < W; x++) if (colonnes[x] > m) { m = colonnes[x]; bx = x; }
  m = -1;
  for (let y = 0; y < H; y++) if (lignes[y] > m) { m = lignes[y]; by = y; }
  let g = bx, d = bx;
  while (g > 0 && peau[by * W + g - 1] | peau[by * W + g - 2]) g--;
  while (d < W - 1 && peau[by * W + d + 1] | peau[by * W + d + 2]) d++;
  let h = by, b = by;
  const colonne = (y) => { let n = 0; for (let x = g; x <= d; x++) n += peau[y * W + x]; return n / Math.max(1, d - g + 1); };
  while (h > 0 && colonne(h - 1) > 0.3) h--;
  while (b < H - 1 && colonne(b + 1) > 0.3) b++;
  // la taille vient de la largeur seule (la hauteur de peau compte souvent le cou) ; le front en haut de l'ovale
  const largeurVisage = Math.max(4, d - g);
  const taillePx = largeurVisage / (2 * GUIDE.rx * 0.95);
  const cxPx = (g + d) / 2, cyPx = h - 0.04 * taillePx + GUIDE.ry * taillePx;
  return affiner(image, peau, { x: cxPx - GUIDE.cx * taillePx, y: cyPx - GUIDE.cy * taillePx, taille: taillePx });
}
// Le visage moyen, en 14 × 16 carreaux (la moitié gauche, l'autre est son miroir) : clair au front et aux pommettes, sombre aux
// yeux et à la bouche. Une moyenne de beaucoup de visages, celui de personne ; de 0 (sombre) à z (clair).
const MOYEN = ['9dgkopp', 'egilprr', 'jhimqst', 'ofbabip', 'pfcacdl', 'ogeekik', 'rmpqpil', 'rmpsoin', 'olnqleh', 'lkkmidd', 'ihhecdg', 'ieefhgh', 'idbchhf', 'ig99cfg', 'ijb7667', 'gleb743'].map((l) => [...l].map((c) => parseInt(c, 36))).map((l) => [...l, ...l.slice().reverse()]);
const MX = 14, MY = 16;
/** (23/12) Cale le cadre sur le visage lui-même : là où la photo ressemble le plus au visage moyen, sur de la peau. */
function affiner(image, peau, c0) {
  const { data, width: W, height: H } = image, L1 = W + 1, I = new Float64Array(L1 * (H + 1)), Q = new Float64Array(L1 * (H + 1)); // les sommes, pour lire une boîte d'un coup
  for (let y = 0; y < H; y++) { let l = 0, q = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; l += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; q += peau[y * W + x]; I[(y + 1) * L1 + x + 1] = I[y * L1 + x + 1] + l; Q[(y + 1) * L1 + x + 1] = Q[y * L1 + x + 1] + q; } }
  const { cx, cy, rx, ry } = GUIDE, plat = MOYEN.flat(), mm = plat.reduce((a, b) => a + b, 0) / plat.length, em = Math.sqrt(plat.reduce((a, b) => a + (b - mm) ** 2, 0)), v = new Float64Array(MX * MY);
  const boite = (T, x0, y0, x1, y1) => (T[y1 * L1 + x1] - T[y0 * L1 + x1] - T[y1 * L1 + x0] + T[y0 * L1 + x0]) / ((x1 - x0) * (y1 - y0));
  const note = (c) => {
    const gx = c.x + (cx - 0.85 * rx) * c.taille, gy = c.y + (cy - 0.85 * ry) * c.taille, px = (1.7 * rx * c.taille) / MX, py = (1.8 * ry * c.taille) / MY;
    if (gx < 0 || gy < 0 || gx + px * MX > W || gy + py * MY > H) return -9;
    let s = 0, s2 = 0, k = 0;
    for (let j = 0; j < MY; j++) { const y0 = Math.floor(gy + j * py), y1 = Math.max(y0 + 1, Math.floor(gy + (j + 1) * py)); for (let i = 0; i < MX; i++) { const x0 = Math.floor(gx + i * px), x1 = Math.max(x0 + 1, Math.floor(gx + (i + 1) * px)); const l = (v[j * MX + i] = boite(I, x0, y0, x1, y1)); s += l; s2 += l * l; k += l * plat[j * MX + i]; } }
    const n = MX * MY, e = Math.sqrt(Math.max(1, s2 - (s * s) / n)), x0 = Math.floor(gx), y0 = Math.floor(gy);
    return (k - s * mm) / (e * em) + 0.35 * boite(Q, x0, y0, Math.ceil(gx + px * MX), Math.floor(gy + py * MY * 0.6));
  };
  let mieux = c0, n = -Infinity;
  const essai = (c, k) => { const q = note(c) - k; if (q > n) { n = q; mieux = c; } };
  // partout où un visage peut être (de 13 à 70 % de la largeur), puis de plus près autour du meilleur
  const parcourir = (x0, x1, y0, y1, t0, t1, pas, k) => {
    for (let t = t0; t <= t1; t *= k) for (let x = x0; x <= x1; x += pas * t) for (let y = y0; y <= y1; y += pas * t) essai({ x: x - cx * t, y: y - cy * t, taille: t }, -0.2 * Math.log(t / W) + 0.2 * ((x / W - 0.5) ** 2 + (y / H - 0.42) ** 2));
  };
  parcourir(0.2 * W, 0.8 * W, 0.15 * H, 0.75 * H, W * 0.28, W * 1.5, 0.035, 1.09);
  const m = mieux, mx = m.x + cx * m.taille, my = m.y + cy * m.taille, d = 0.03 * m.taille;
  parcourir(mx - d, mx + d, my - d, my + d, m.taille * 0.93, m.taille * 1.08, 0.01, 1.03);
  return { x: mieux.x / W, y: mieux.y / H, taille: mieux.taille / W };
}

/**
 * Dans le navigateur : l'apparence d'une image (HTMLImageElement, HTMLVideoElement ou canvas) et du cadre carré où
 * le visage est dans GUIDE ({ x, y, taille } en pixels de la source ; miroir : la photo est retournée comme un selfie).
 */
export function apparenceDepuisSource(source, cadre) {
  // réduite par moitiés successives : une photo de 12 Mpx ramenée d'un coup à 200 px donnerait un grain qui n'est pas
  // le sien (et les cheveux lisses passeraient pour frisés)
  let src = source, sx = cadre.x, sy = cadre.y, t = cadre.taille;
  while (t > N * 2.5) {
    const m = document.createElement('canvas'), d = Math.round(t / 2);
    m.width = m.height = d;
    const gm = m.getContext('2d');
    gm.imageSmoothingQuality = 'high';
    gm.drawImage(src, sx, sy, t, t, 0, 0, d, d);
    src = m; sx = 0; sy = 0; t = d;
  }
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, sx, sy, t, t, 0, 0, N, N);
  return analyserVisage(g.getImageData(0, 0, N, N));
}

export { PEAUX, TEINTES_CHEVEUX, COIFFURES, YEUX, BARBES, FORMES };
