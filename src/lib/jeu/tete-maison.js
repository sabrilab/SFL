// Bola 27 : la tête « maison » (22/12/2026, Sabri, vocal : « si on crée un modèle nous-mêmes qui, à partir de l'image,
// repère et puisse faire approximativement le visage, qui soit reconnaissable quand même » ; ce qui n'allait pas avec
// Tripo : « ça manque de cohérence, surtout au niveau de la jonction, au niveau du cou »).
//
// Toutes les têtes sont LE MÊME maillage : la tête du kit Quaternius (CC0), cou compris, d'un seul tenant. Rien n'est
// généré en 3D : on lit deux images de la tête (de face et de profil gauche, fond gris uni, le portrait que dessine
// déjà l'app) et on règle notre tête dessus.
//   1. les repères : la silhouette des deux images (largeur, front, nez, menton, nuque, volume des cheveux), rangée par
//      rangée ; les yeux, le nez et la bouche sont à une place connue, parce que nos portraits ont toujours le même
//      cadrage (CADRE) ;
//   2. la forme : le maillage du kit, subdivisé une fois, est poussé jusqu'à ces silhouettes ; le cou n'y touche pas : il
//      est celui de tête en tête, à la mesure du col de nos corps ;
//   3. la couleur : les deux images sont projetées sur la tête et cuites dans UNE texture (plus une carte de relief pour
//      les boucles et la barbe). La lumière du portrait est égalisée : c'est celle du jeu qui éclaire. Le cou finit dans
//      la teinte de peau rendue par userData.teinte, à donner aussi au corps.
//
// Même convention que tete-kit.js : 2 de haut du menton au sommet, le visage vers +z, l'origine à la base du crâne.
import * as THREE from 'three';
import { chargerKit } from './tete-kit.js';

const LEVER = 0.024, UNITE = 2 / 0.24; // comme tete-kit.js
/** Le cadrage de nos portraits, pour une image de 1024 : l'axe du visage, la ligne des yeux, le bout du nez de profil. */
export const CADRE = { cx: 512, yeux: 437, nez: 202, pxParCm: 28.8 };
// la profondeur des traits : le visage de nos portraits tourne plus vite vers les tempes que celui du kit, et l'oreille est
// plus en arrière. [profondeur sur le kit, profondeur sur le portrait], en centimètres, lue sur les repères du profil
// (bout du nez, lèvres, œil, queue du sourcil, devant et derrière de l'oreille, nuque)
const PROF = [[-8.9, -8.4], [-1.4, -4.3], [2.2, -0.3], [7.4, 5.3], [9.6, 8.1], [11.2, 10.8], [12.6, 12.6]];
const BOUCLES = [8, 14]; // la variation de lumière dans les cheveux : ras, puis très bouclés
const PROF_OEIL = -1.2;
const profondeur = (z) => { let i = 0; while (i < PROF.length - 2 && z > PROF[i + 1][0]) i++; const [a, b] = [PROF[i], PROF[i + 1]]; return a[1] + ((z - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); };
const Y_YEUX = 9.6, Z_NEZ = 12.55; // les mêmes repères sur le kit, en centimètres depuis l'os de la tête

const NEZ_Y = 548; // la rangée du bout du nez, une fois les yeux à leur place
const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
const lisse = (v, a, b) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mel = (a, b, t) => a + (b - a) * t;

// ── les images ──
function lire(image, T = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = T;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(image, 0, 0, T, T);
  return g.getImageData(0, 0, T, T).data;
}

/** La silhouette, rangée par rangée : le premier et le dernier point qui ne sont pas le fond (−1 : rangée vide). */
function silhouette(D, T) {
  const fond = [0, 0, 0]; let n = 0;
  for (let y = 4; y < 40; y += 3) for (const x of [6, 14, 22, T - 23, T - 15, T - 7]) { const o = (y * T + x) * 4; fond[0] += D[o]; fond[1] += D[o + 1]; fond[2] += D[o + 2]; n++; }
  for (let k = 0; k < 3; k++) fond[k] /= n;
  const plein = (x, y) => { const o = (y * T + x) * 4; return Math.abs(D[o] - fond[0]) + Math.abs(D[o + 1] - fond[1]) + Math.abs(D[o + 2] - fond[2]) > 48; };
  const g = new Float32Array(T).fill(-1), d = new Float32Array(T).fill(-1);
  for (let y = 0; y < T; y++) {
    // cinq points de suite : une mèche isolée ou un grain du fond ne comptent pas
    for (let x = 2, s = 0; x < T - 2; x++) { s = plein(x, y) ? s + 1 : 0; if (s === 5) { g[y] = x - 4; break; } }
    for (let x = T - 3, s = 0; x > 2; x--) { s = plein(x, y) ? s + 1 : 0; if (s === 5) { d[y] = x + 4; break; } }
  }
  let haut = 0; while (haut < T && g[haut] < 0) haut++;
  const adoucir = (a) => { const r = a.slice(); for (let y = haut; y < T; y++) { let s = 0, k = 0; for (let j = -6; j <= 6; j++) { const v = a[borne(y + j, haut, T - 1)]; if (v >= 0) { s += v; k++; } } if (k) r[y] = s / k; } return r; };
  return { g: adoucir(g), d: adoucir(d), haut };
}

const lum = (D, o) => 0.3 * D[o] + 0.59 * D[o + 1] + 0.11 * D[o + 2];
/** L'image redessinée : agrandie de e, puis décalée ; le fond prolonge le sien. miroir : retournée d'abord. */
function redessiner(image, e, dx, dy, miroir = false, T = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = T;
  const g = c.getContext('2d', { willReadFrequently: true }), D = lire(image, T);
  g.fillStyle = `rgb(${D[24 * T * 4 + 40]},${D[24 * T * 4 + 41]},${D[24 * T * 4 + 42]})`; g.fillRect(0, 0, T, T);
  g.imageSmoothingQuality = 'high'; g.setTransform(miroir ? -e : e, 0, 0, e, miroir ? T * e + dx : dx, dy); g.drawImage(image, 0, 0, T, T);
  return c;
}

/**
 * Remet les deux portraits au cadrage de CADRE : une génération d'image n'est jamais cadrée tout à fait pareil. La face
 * d'après les deux iris (un disque sombre entre deux blancs), le profil d'après le sommet et le bout du nez, retourné s'il
 * regarde à droite. Rend { face, profil } (canvas), ou une erreur si on ne trouve pas un visage : l'appelant se replie.
 */
export function cadrer(face, profil) {
  const T = 1024;
  // la face, à peu près : le sommet et la plus grande largeur (les oreilles)
  let D = lire(face, T), s = silhouette(D, T), y0 = -1, W = 0;
  for (let y = s.haut; y < T * 0.72; y++) if (s.g[y] >= 0 && s.d[y] - s.g[y] > W) { W = s.d[y] - s.g[y]; y0 = y; }
  if (y0 < 0 || W < 200 || W > 900 || s.haut < 2) throw new Error('visage introuvable');
  let e = 504 / W, dx = CADRE.cx - ((s.g[y0] + s.d[y0]) / 2) * e, dy = 90 - s.haut * e;
  if (Math.abs(e - 1) < 0.02) e = 1;
  let c = redessiner(face, e, dx, dy); D = lire(c, T);
  const moy = (x, y, r) => { let a = 0, k = 0; for (let j = -r; j <= r; j += 3) for (let i = -r; i <= r; i += 3) { if (i * i + j * j > r * r) continue; a += lum(D, ((y + j) * T + x + i) * 4); k++; } return a / k; };
  const iris = (x, y) => (moy(x - 27, y + 3, 6) + moy(x + 27, y + 3, 6)) / 2 - moy(x, y, 11);
  let m = -1, ou = null;
  for (const [pas, z] of [[4, null], [1, 5]]) {
    const o = ou ?? [CADRE.cx, 440, 98], b = z ? [z, z, z] : [28, 84, 20];
    for (let y = o[1] - b[1]; y <= o[1] + b[1]; y += pas) for (let d = o[2] - b[2]; d <= o[2] + b[2]; d += pas) for (let x = o[0] - b[0]; x <= o[0] + b[0]; x += pas) { const q = iris(x - d, y) + iris(x + d, y); if (q > m) { m = q; ou = [x, y, d]; } }
  }
  m /= 2;
  if (m < 18) throw new Error('yeux introuvables');
  // le milieu de chaque iris, en largeur : le centre de ses points sombres (la recherche ci-dessus est à quelques points)
  const milieuIris = (x) => { for (let p = 0; p < 4; p++) { let a = 0, q = 0; for (let j = -12; j <= 12; j++) for (let i = -24; i <= 24; i++) { const w = Math.max(0, 75 - lum(D, ((ou[1] + j) * T + Math.round(x) + i) * 4)); a += w * i; q += w; } if (q) x += a / q; } return x; };
  const ig = milieuIris(ou[0] - ou[2]), id = milieuIris(ou[0] + ou[2]);
  if (Math.abs(ig - ou[0] + ou[2]) < 24 && Math.abs(id - ou[0] - ou[2]) < 24) { ou[0] = (ig + id) / 2; ou[2] = (id - ig) / 2; }
  const k = 98 / ou[2];
  dx = CADRE.cx - (ou[0] - dx) * k; dy = CADRE.yeux + 6 - (ou[1] - dy) * k; // (la mesure tombe 6 points sous le milieu de l’œil, paupière oblige) e *= k;
  c = redessiner(face, e, dx, dy); const hautF = silhouette(lire(c, T), T).haut;
  // le profil : de quel côté est la peau du visage ?
  D = lire(profil, T); s = silhouette(D, T);
  let g = 0, d = 0;
  for (let y = s.haut + 150; y < s.haut + 480; y += 4) { if (s.g[y] < 0) continue; const l = s.d[y] - s.g[y]; for (let x = s.g[y] | 0; x < s.d[y]; x += 4) { const o = (y * T + x) * 4, p = lum(D, o) > 105 && D[o] - D[o + 2] > 25; if (p) { if (x < s.g[y] + l * 0.3) g++; else if (x > s.d[y] - l * 0.3) d++; } } }
  const miroir = d > g * 1.15;
  if (miroir) { profil = redessiner(profil, 1, 0, 0, true); D = lire(profil, T); s = silhouette(D, T); }
  let nx = T, ny = 0; for (let y = s.haut + 250; y < Math.min(T, s.haut + 620); y++) if (s.g[y] >= 0 && s.g[y] < nx) { nx = s.g[y]; ny = y; }
  let ep = (NEZ_Y - hautF) / (ny - s.haut);
  if (!(ep > 0.6 && ep < 1.6)) throw new Error('profil introuvable');
  if (Math.abs(ep - 1) < 0.035) ep = 1;
  const pr = redessiner(profil, ep, CADRE.nez - nx * ep, NEZ_Y - ny * ep);
  return { face: c, profil: pr, mesures: { e: +e.toFixed(3), dx: Math.round(dx), dy: Math.round(dy), yeux: Math.round(m), miroir, ep: +ep.toFixed(3), nx: Math.round(nx), ny } };
}

/** Le fond qu'on voit entre les mèches, et le contour clair des cheveux : remplacés par la couleur des cheveux. */
function boucher(D, S, T, yBas) {
  const v = [[], [], []];
  for (let y = S.haut + 25; y < S.haut + 90; y += 4) for (let x = 420; x < 600; x += 4) { const o = (y * T + x) * 4; for (let c = 0; c < 3; c++) v[c].push(D[o + c]); }
  const poil = v.map((q) => q.sort((a, b) => a - b)[q.length >> 1]);
  for (let y = 0; y < yBas; y++) for (let x = 0; x < T; x++) {
    const o = (y * T + x) * 4, l = Math.min(D[o], D[o + 1], D[o + 2]); if (l < 135 || D[o] - D[o + 2] > 30) continue; // gris clair : ni peau, ni poils
    for (let c = 0; c < 3; c++) D[o + c] = poil[c];
  }
}

/** La lumière du portrait (un côté du visage plus sombre que l'autre) égalisée, à basse fréquence seulement. */
function egaliser(D, T, axe) {
  // par canal : le reflet bleuté des bords du visage part aussi
  const B = 32, pas = T / B, m = new Float32Array(B * B * 3), k = new Float32Array(B * B);
  for (let y = 0; y < T; y += 2) for (let x = 0; x < T; x += 2) {
    const o = (y * T + x) * 4, l = 0.3 * D[o] + 0.59 * D[o + 1] + 0.11 * D[o + 2];
    if (l < 70 || D[o] - D[o + 2] < 18) continue; // la peau seulement : ni les poils, ni le fond
    const b = ((y / pas) | 0) * B + ((x / pas) | 0); m[b * 3] += D[o]; m[b * 3 + 1] += D[o + 1]; m[b * 3 + 2] += D[o + 2]; k[b]++;
  }
  const moy = [0, 0, 0]; let n = 0; for (let i = 0; i < B * B; i++) { for (let c = 0; c < 3; c++) moy[c] += m[i * 3 + c]; n += k[i]; } for (let c = 0; c < 3; c++) moy[c] /= n || 1;
  const cartes = moy.map((mo, c) => {
    let G = new Float32Array(B * B); for (let i = 0; i < B * B; i++) G[i] = (m[i * 3 + c] + mo * 20) / (k[i] + 20);
    for (let p = 0; p < 2; p++) { const R = G.slice(); for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { let s = 0, q = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= B || Y >= B) continue; s += G[Y * B + X]; q++; } R[y * B + x] = s / q; } G = R; }
    return G;
  });
  const lireG = (G, x, y) => { const X = borne(x / pas - 0.5, 0, B - 1.001), Y = borne(y / pas - 0.5, 0, B - 1.001), i = X | 0, j = Y | 0, a = X - i, b = Y - j; return mel(mel(G[j * B + i], G[j * B + i + 1], a), mel(G[(j + 1) * B + i], G[(j + 1) * B + i + 1], a), b); };
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const o = (y * T + x) * 4;
    for (let c = 0; c < 3; c++) { const G = cartes[c], ici = lireG(G, x, y), la = axe && Math.abs(x - axe) > 4 ? (ici + lireG(G, 2 * axe - x, y)) / 2 : ici; D[o + c] = borne((D[o + c] * mel(la, moy[c], axe ? mel(0.25, 0.8, lisse(Math.abs(x - axe), 40, 150)) : 0.7)) / ici, 0, 255); }
  }
}

// ── le maillage de base (une fois pour toutes les têtes) ──
let BASE = null, tete_ecart = 0;
/**
 * Tête et yeux du kit en centimètres, points soudés pour la forme, un dépliage à nous (les îlots du kit rangés pour ne
 * remplir que cette texture), subdivisé une fois en suivant la courbure (pas de facettes).
 */
function base(kit) {
  if (BASE) return BASE;
  const { tete, yeux } = kit.pieces;
  const P = [], N = [], UV = [], IL = [], IX = [];
  // les îlots du dépliage du kit : les triangles reliés par leurs indices
  const nT = tete.p.length / 3, par = Int32Array.from({ length: nT }, (_, i) => i);
  const chef = (v) => { while (par[v] !== v) { par[v] = par[par[v]]; v = par[v]; } return v; };
  for (let t = 0; t < tete.ix.length; t += 3) { const a = chef(tete.ix[t]); par[chef(tete.ix[t + 1])] = a; par[chef(tete.ix[t + 2])] = a; }
  const boites = new Map();
  for (let i = 0; i < nT; i++) {
    const r = chef(i); let b = boites.get(r); if (!b) { b = { u0: 9, v0: 9, u1: -9, v1: -9, n: 0, x: 0, xm: 0, id: boites.size }; boites.set(r, b); }
    const u = tete.uv[i * 2], v = tete.uv[i * 2 + 1];
    b.u0 = Math.min(b.u0, u); b.u1 = Math.max(b.u1, u); b.v0 = Math.min(b.v0, v); b.v1 = Math.max(b.v1, v); b.n++; b.x += tete.p[i * 3]; b.xm = Math.max(b.xm, Math.abs(tete.p[i * 3]));
  }
  const iles = [...boites.values()].sort((a, b) => (b.u1 - b.u0) * (b.v1 - b.v0) - (a.u1 - a.u0) * (a.v1 - a.v0));
  for (let i = 0; i < nT; i++) {
    P.push(tete.p[i * 3] * 100, tete.p[i * 3 + 1] * 100, tete.p[i * 3 + 2] * 100); N.push(tete.nm[i * 3], tete.nm[i * 3 + 1], tete.nm[i * 3 + 2]);
    UV.push(tete.uv[i * 2], tete.uv[i * 2 + 1]); IL.push(iles.indexOf(boites.get(chef(i))));
  }
  IX.push(...tete.ix);
  for (let i = 0; i < yeux.p.length / 3; i++) { P.push(yeux.p[i * 3] * 100, yeux.p[i * 3 + 1] * 100, yeux.p[i * 3 + 2] * 100); N.push(yeux.nm[i * 3], yeux.nm[i * 3 + 1], yeux.nm[i * 3 + 2]); UV.push(0, 0); IL.push(-1); }
  for (const i of yeux.ix) IX.push(i + nT);
  // le rangement dans notre texture : [u0, v0, u1, v1] de chaque îlot (le visage, le cou, les deux côtés du crâne, le
  // dedans de la bouche), puis les deux yeux, à plat
  const PLACE = [[0.01, 0.01, 0.66, 0.83], [0.01, 0.86, 0.3, 0.99], [0.68, 0.01, 0.99, 0.49], [0.68, 0.51, 0.99, 0.99], [0.31, 0.86, 0.34, 0.99]];
  for (let i = 0; i < nT; i++) {
    const b = iles[IL[i]], q = PLACE[IL[i]] ?? PLACE[4];
    UV[i * 2] = mel(q[0], q[2], (UV[i * 2] - b.u0) / (b.u1 - b.u0)); UV[i * 2 + 1] = mel(q[1], q[3], (UV[i * 2 + 1] - b.v0) / (b.v1 - b.v0));
  }
  for (let i = nT; i < P.length / 3; i++) { const x = P[i * 3], g = x < 0 ? 0 : 1; UV[i * 2] = 0.355 + g * 0.155 + 0.145 * borne((Math.abs(x) - 1.6) / 3.6, 0, 1); UV[i * 2 + 1] = 0.86 + 0.13 * borne((11.6 - P[i * 3 + 1]) / 3.6, 0, 1); }
  // une subdivision : le milieu de chaque arête, bombé d'après les deux normales
  const mil = new Map(), T2 = [];
  const milieu = (a, b) => {
    const k = a < b ? a * 65536 + b : b * 65536 + a; let m = mil.get(k); if (m !== undefined) return m;
    const e = [0, 1, 2].map((c) => P[b * 3 + c] - P[a * 3 + c]), na = N.slice(a * 3, a * 3 + 3), nb = N.slice(b * 3, b * 3 + 3);
    const ea = e[0] * na[0] + e[1] * na[1] + e[2] * na[2], eb = e[0] * nb[0] + e[1] * nb[1] + e[2] * nb[2];
    m = P.length / 3; mil.set(k, m);
    const nn = [0, 1, 2].map((c) => na[c] + nb[c]), l = Math.hypot(...nn) || 1;
    for (let c = 0; c < 3; c++) { P.push((P[a * 3 + c] + P[b * 3 + c]) / 2 + (eb * nb[c] - ea * na[c]) / 8); N.push(nn[c] / l); }
    UV.push((UV[a * 2] + UV[b * 2]) / 2, (UV[a * 2 + 1] + UV[b * 2 + 1]) / 2); IL.push(IL[a]);
    return m;
  };
  for (let t = 0; t < IX.length; t += 3) { const [a, b, c] = [IX[t], IX[t + 1], IX[t + 2]], d = milieu(a, b), e = milieu(b, c), f = milieu(c, a); T2.push(a, d, f, d, b, e, f, e, c, d, e, f); }
  // le crâne une deuxième fois, là où il y aura des cheveux : seules les longues arêtes du haut sont coupées, et chaque
  // triangle suit ses arêtes coupées (pas de fente entre les zones)
  const coupe = (a, b) => (IL[a] >= 0 && P[a * 3 + 1] > 11.5 && P[b * 3 + 1] > 11.5 && (P[a * 3 + 2] < 8.6 || P[a * 3 + 1] > 15.5) && Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) > 0.75 ? milieu(a, b) : -1);
  let permis = null; // les seuls points où couper (null : tous)
  const pointu = (a, b) => { if (a > b) [a, b] = [b, a]; return permis && !permis.has(mil.get(a * 65536 + b)) ? -1 : coupe(a, b); };
  const couper = (T) => {
    const T3 = [];
    for (let t = 0; t < T.length; t += 3) {
      let [a, b, c] = [T[t], T[t + 1], T[t + 2]], d = pointu(a, b), e = pointu(b, c), f = pointu(c, a);
      const nb = (d >= 0) + (e >= 0) + (f >= 0);
      if (!nb) { T3.push(a, b, c); continue; }
      if (nb === 3) { T3.push(a, d, f, d, b, e, f, e, c, d, e, f); continue; }
      while (nb === 1 ? d < 0 : f >= 0) [a, b, c, d, e, f] = [b, c, a, e, f, d]; // une coupe : sur ab ; deux : sur ab et bc
      if (nb === 1) T3.push(a, d, c, d, b, c); else T3.push(d, b, e, a, d, e, a, e, c);
    }
    return T3;
  };
  const fin = couper(couper(T2));
  // (22/12) la liste montrée en jeu : les triangles du kit, le crâne coupé en plus (les boucles), sur des points de la fine
  // seulement (un point à elle n'aurait pas de normale). La fine ne sert qu'à former et à peindre la tête : trois fois moins
  // de triangles à l'écran.
  permis = new Set(fin);
  const LEGER = couper(couper(IX));
  // les points cousus (même place, dépliage différent) : un seul numéro pour les normales
  const cles = new Map(), soude = new Int32Array(P.length / 3);
  for (let i = 0; i < soude.length; i++) { const k = `${Math.round(P[i * 3] * 2e3)},${Math.round(P[i * 3 + 1] * 2e3)},${Math.round(P[i * 3 + 2] * 2e3)},${IL[i] < 0}`; let v = cles.get(k); if (v === undefined) { v = cles.size; cles.set(k, v); } soude[i] = v; }
  // les oreilles : ce qui dépasse sur les côtés, entre la mâchoire et la tempe
  const oreille = new Float32Array(P.length / 3);
  for (let i = 0; i < oreille.length; i++) { const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2]; if (IL[i] >= 0 && y > 4.6 && y < 11.8 && z > -1.9 && z < 2.6) oreille[i] = lisse(x, 6.9, 7.5); }
  // les silhouettes du kit, tous les demi-centimètres : demi-largeur (sans les oreilles), avant, arrière
  const K = { y0: -6, pas: 0.5, w: [], a: [], r: [] };
  for (let y = K.y0; y <= 21.5; y += K.pas) {
    let w = 0, a = -99, r = 99;
    for (let t = 0; t < fin.length; t += 3) for (let k = 0; k < 3; k++) {
      const i = fin[t + k], j = fin[t + ((k + 1) % 3)], yi = P[i * 3 + 1], yj = P[j * 3 + 1]; if (IL[i] < 0 || yi > y || yj <= y) continue;
      const f = (y - yi) / (yj - yi), x = Math.abs(mel(P[i * 3], P[j * 3], f)), z = mel(P[i * 3 + 2], P[j * 3 + 2], f);
      if (Math.max(oreille[i], oreille[j]) < 0.3) w = Math.max(w, x); a = Math.max(a, z); r = Math.min(r, z);
    }
    K.w.push(w); K.a.push(a); K.r.push(r);
  }
  BASE = { P: Float32Array.from(P), N: Float32Array.from(N), UV: Float32Array.from(UV), IL: Int8Array.from(IL), IX: Uint16Array.from(fin), LEGER: Uint16Array.from(LEGER), soude, nS: cles.size, oreille, K };
  return BASE;
}
const lireK = (K, t, y) => { const v = borne((y - K.y0) / K.pas, 0, t.length - 1.001), i = v | 0; return mel(t[i], t[i + 1], v - i); };

function normales(B, P) {
  const S = new Float32Array(B.nS * 3), N = new Float32Array(P.length), I = B.IX;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const i of [I[t], I[t + 1], I[t + 2]]) { const s = B.soude[i] * 3; S[s] += x; S[s + 1] += y; S[s + 2] += z; }
  }
  for (let i = 0; i < N.length / 3; i++) { const s = B.soude[i] * 3, l = Math.hypot(S[s], S[s + 1], S[s + 2]) || 1; N[i * 3] = S[s] / l; N[i * 3 + 1] = S[s + 1] / l; N[i * 3 + 2] = S[s + 2] / l; }
  return N;
}

/**
 * La tête d'un joueur d'après ses deux images (déjà chargées : HTMLImageElement, ImageBitmap ou canvas), la face et le
 * profil gauche, cadrées comme nos portraits. Rend un THREE.Mesh prêt pour personnage.js (userData.kit = true), avec
 * userData.teinte, la couleur de sa peau. null si le kit manque.
 */
export async function creerTeteMaison(face, profil, { taille = 1024 } = {}) {
  const kit = await chargerKit();
  if (!kit) return null;
  const cadre = cadrer(face, profil);
  face = cadre.face; profil = cadre.profil;
  const B = base(kit), T = 1024, C = CADRE, e = C.pxParCm;
  const F = lire(face, T), R = lire(profil, T), sF = silhouette(F, T), sR = silhouette(R, T);
  const versY = (y) => C.yeux - (y - Y_YEUX) * e, versX = (x) => C.cx + x * e, versZ = (z) => C.nez + (Z_NEZ - z) * e; // cm → pixel
  for (const [D, S2] of [[F, sF], [R, sR]]) boucher(D, S2, T, versY(16.8));
  egaliser(F, T, C.cx); egaliser(R, T, 0);

  // 1. les silhouettes du portrait, en centimètres
  const rang = (a, y) => { const v = borne(versY(y), 0, T - 1.001), i = v | 0; return a[i] < 0 || a[i + 1] < 0 ? -1 : mel(a[i], a[i + 1], v - i); };
  const demi = (y) => { const g = rang(sF.g, y), d = rang(sF.d, y); return g < 0 ? 0 : (d - g) / 2 / e; };
  const HO = 11.3, BO = 4.2, wH = demi(HO), wB = demi(BO); // au-dessus et au-dessous des oreilles
  const largeur = (y) => (y > BO && y < HO ? mel(wB, wH, (y - BO) / (HO - BO)) : demi(y));
  const avant = (y) => { const g = rang(sR.g, y); return g < 0 ? null : Z_NEZ - (g - C.nez) / e; };
  const arriere = (y) => { const d = rang(sR.d, y); return d < 0 ? null : Z_NEZ - (d - C.nez) / e; };
  const sommet = Y_YEUX + (C.yeux - (sF.haut + sR.haut) / 2) / e, KS = 21.03;

  const wK = lireK(B.K, B.K.w, 9.5), kOr = borne((demi(9.4) - largeur(9.4)) / (9.06 - wK), 0.6, 1.1); // les oreilles : ce qui dépasse, comme sur la face

  // le crâne et les cheveux, au-dessus du front : la silhouette vue comme un éventail autour d'un centre (0, Y0, Z0), de
  // face et de profil ; pour chaque direction, le rapport entre le portrait et le kit
  const Y0 = 12.5, Z0 = 0.5, NR = 40;
  const rayon = (dedans, dy, dh) => { for (let r = 15; r > 4; r -= 0.05) if (dedans(Y0 + dy * r, dh * r)) return r; return 4; };
  const eventail = (portrait, duKit, tour) => {
    let v = Float32Array.from({ length: NR + 1 }, (_, i) => { const a = (i / NR) * tour, c = Math.cos(a), h = Math.sin(a); return borne(rayon(portrait, h, c) / rayon(duKit, h, c), 0.85, 1.4); });
    for (let p = 0; p < 3; p++) v = v.map((q, i) => (v[Math.max(0, i - 1)] + 2 * q + v[Math.min(NR, i + 1)]) / 4);
    return (a) => { const t = borne((a / tour) * NR, 0, NR - 0.001), i = t | 0; return mel(v[i], v[i + 1], t - i); };
  };
  const { K } = B, kDans = (y) => y < KS - 0.05;
  const evP = eventail((y, h) => { const A = avant(y), R2 = arriere(y); return y < sommet && A !== null && R2 !== null && h + Z0 < A && h + Z0 > R2; }, (y, h) => kDans(y) && h + Z0 < profondeur(lireK(K, K.a, y)) && h + Z0 > profondeur(lireK(K, K.r, y)), Math.PI);
  const evF = eventail((y, h) => y < sommet && h < largeur(y), (y, h) => kDans(y) && h < lireK(K, K.w, y), Math.PI / 2);

  // 2. la forme
  const n = B.P.length / 3, P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let x = B.P[i * 3], y = B.P[i * 3 + 1], z = B.P[i * 3 + 2]; const o = B.oreille[i], ky = y; const kz = z;
    if (B.IL[i] >= 0) {
      const w = lireK(K, K.w, ky), vis = lisse(ky, -1.5, 3);
      const vz = (v) => mel(v, profondeur(v), vis), a = vz(lireK(K, K.a, ky)), r = vz(lireK(K, K.r, ky)), zc = -1;
      z = vz(z);
      y -= 0.75 * o; // l'oreille, un peu plus bas
      const bas = lisse(ky, -2.6, 1.2), haut = 0;
      const crane = lisse(ky, Y0 - 0.5, Y0 + 2), x1 = x, y1 = y, z1 = z;
      // la largeur : la silhouette seulement, les traits du milieu du visage ne bougent pas
      const cible = ky > 2.4 ? largeur(y) : largeur(2.4) * (w / lireK(K, K.w, 2.4));
      const f = w > 0.5 && cible > 0 ? borne(cible / w, 0.8, 1.35) : 1, s = lisse(Math.abs(x) / Math.max(w, 0.1), 0.45, 0.95);
      if (o > 0.01) x = Math.sign(x) * (w * mel(1, f, bas) + (Math.abs(x) - w) * kOr); else x *= 1 + (f - 1) * s * bas;
      // la profondeur : le front, le nez, la bouche et le menton devant ; le crâne et la nuque derrière
      if (z > zc) { const A = ky > -1.8 ? avant(y) : null; if (A !== null && a > zc + 1) { const t = (z - zc) / (a - zc); z += borne(A - a, -1.2, 2.2) * lisse(t, 0.55, 1) * (1 - lisse(Math.abs(x), 1.5, 5.5)) * lisse(ky, -2.2, -0.6); } }
      else { const A = arriere(y), g = lisse(ky, 3.2, 7); if (A !== null && r < zc - 1) { const t = (z - zc) / (r - zc); z += borne(A - r, -2.5, 1.5) * t * g; } }
      if (crane > 0) {
        const dy = Math.max(0, y1 - Y0), dz = z1 - Z0, r2 = x1 * x1 + dy * dy + dz * dz || 1;
        const rp = evP(Math.atan2(dy, dz)), rf = evF(Math.atan2(dy, Math.abs(x1)));
        const e2 = (x1 * x1 * rf + dz * dz * rp + (dy * dy * (rf + rp)) / 2) / r2;
        x = mel(x, x1 * e2, crane); y = mel(y, Y0 + (y1 - Y0) * e2, crane); z = mel(z, Z0 + dz * e2, crane);
      }
    }
    else z += PROF_OEIL; // l'œil affleure les paupières : il est peint avec elles, il ne doit pas glisser dessous
    // le cou : le même pour toutes les têtes, à la mesure du col de nos corps (la règle de tete-kit.js)
    const y0 = mel(1, 5, lisse(-kz, -3, 1));
    if (y < y0 && B.IL[i] >= 0 && !o) { const q = 1 - 0.46 * lisse(y0 - y, 0, y0 + 5) * (1 - 0.3 * lisse(z, -2, 5)); x *= q; z = -0.4 + (z + 0.4) * q; if (y < -3) y = -3 - 5 * (1 - Math.exp(-(-3 - y) / 5)); }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
  }
  let N = normales(B, P);

  // 3. la couleur, cuite dans notre dépliage
  // la peau : le milieu du front
  const pr = [[], [], []];
  for (let y = 285; y < 345; y += 3) for (let x = 440; x < 584; x += 3) { const q = (y * T + x) * 4; for (let k = 0; k < 3; k++) pr[k].push(F[q + k]); }
  const peau = pr.map((v) => v.sort((a, b) => a - b)[v.length >> 1]);
  const S = taille, img = new Float32Array(S * S * 3), rel = new Float32Array(S * S), plein = new Uint8Array(S * S);
  const prendre = (D, x, y, out) => { x = borne(x, 0, T - 1.001); y = borne(y, 0, T - 1.001); const i = x | 0, j = y | 0, a = x - i, b = y - j, q = (j * T + i) * 4, u = q + 4, v = q + T * 4, w = v + 4;
    for (let k = 0; k < 3; k++) out[k] = (D[q + k] * (1 - a) + D[u + k] * a) * (1 - b) + (D[v + k] * (1 - a) + D[w + k] * a) * b; };
  // vers le milieu de la nuque : jusqu'au bord de l'image, puis retour (un aller-retour plutôt qu'un étirement)
  const nuque = (t) => (t < 0.55 ? mel(-4.8, -7.5, t / 0.55) : mel(-7.5, -6.3, (t - 0.55) / 0.45));
  const cf = [0, 0, 0], cp = [0, 0, 0], YC = 10.5, ZC = 1.5, L0 = 0.62;
  const colorier = (x, y, z, nx, ny, nz, ile, o, out) => {
    // de face
    let py = versY(y - (Math.abs(x) < 4 ? 0.24 * lisse(y, 0.6, 1.6) * lisse(-y, -4, -3) : 0)), px = versX(x), j = borne(Math.round(py), 0, T - 1), m = 9;
    if (sF.g[j] >= 0) px = borne(px, sF.g[j] + m, sF.d[j] - m);
    prendre(F, px, Math.max(py, sF.haut + m), cf);
    const hs = lisse(y, 14.5, 16.5); // au-dessus du front, la face suit la ligne des cheveux plus loin sur les côtés
    let wf = ile < 0 ? 1 : lisse(nz, mel(0.5, 0.2, hs), mel(0.78, 0.45, hs)) * (1 - o);
    // le milieu du visage vient toujours de la face, même ses dessous (narines, lèvres, paupières) : le profil n'y montre
    // que son bord
    if (ile >= 0 && y > -2 && y < 12) wf = Math.max(wf, (1 - lisse(Math.abs(x), 4.5, 5.6)) * lisse(z, 4, 6));
    if (wf < 1) {
      // de profil. Vers l'arrière et le dessus du crâne, la surface tourne le dos à l'image : le point est ramené vers
      // l'intérieur (la texture s'enroule au lieu de s'étirer en rayures)
      let zz = z;
      if (ile > 0 && y < 14 && z < -0.8) {
        // derrière l'oreille : ni l'oreille peinte sur le crâne (l'image repart en miroir), ni le bord de l'image (la
        // nuque s'enroule d'après l'angle)
        const g = lisse(-y, -14, -11.5) * (1 - o), a = Math.atan2(-z, Math.abs(x)), a0 = 0.62;
        if (z > -4.8) { if (y < 11) zz = mel(z, -4.8 - (z + 4.8) * 0.5, g * lisse(-z, 0.8, 1.6) * lisse(y, 3, 4.4) * lisse(-y, -11, -10.4)); }
        else zz = mel(z, nuque(borne((a - a0) / (Math.PI / 2 - a0), 0, 1)), g * lisse(-z, 4.8, 6.2));
      }
      let dy = y - YC, dz = zz - ZC; const d = Math.hypot(x, dy, dz) || 1, si = Math.hypot(dy, dz) / d;
      if (si > L0 && (dz < 0 || dy > 0)) { const ph = Math.asin(Math.min(1, si)), p0 = Math.asin(L0), u = (ph - p0) / (Math.PI / 2 - p0), f = (u < 0.5 ? mel(L0, 0.86, u * 2) : mel(0.86, 0.74, u * 2 - 1)) / si; const g = Math.max(lisse(-dz, 0, 2) * lisse(y, 10.8, 13), lisse(dy, 6.6, 9)); dy *= mel(1, f, g); dz *= mel(1, f, g); }
      py = versY(dy + YC); px = versZ(dz + ZC); j = borne(Math.round(py), 0, T - 1);
      py = Math.max(py, sR.haut + m); j = borne(Math.round(py), 0, T - 1);
      if (sR.g[j] >= 0) px = borne(px, sR.g[j] + m, sR.d[j] - 26); // 26 : le liseré clair de l'arrière du crâne reste dehors
      prendre(R, px, py, cp);
    }
    for (let k = 0; k < 3; k++) out[k] = mel(cp[k], cf[k], wf);
    // l'arrière du crâne : les reflets gris des mèches, répétés par l'enroulement, font des taches ; on les éteint
    if (ile >= 0 && y > 10.5 && z < 2) { const l = 0.3 * out[0] + 0.59 * out[1] + 0.11 * out[2], g = lisse(-z, -2, 1) * lisse(y, 10.5, 13.5) * lisse(out[2] - out[0], -60, -25) * (1 - o), c = l > 52 ? mel(1, (52 + (l - 52) * 0.25) / l, g) : 1; for (let k = 0; k < 3; k++) out[k] *= c; }
    if (o > 0 && ile > 0) { const f = o * lisse(-nz, -0.1, 0.3); for (let k = 0; k < 3; k++) out[k] = mel(out[k], peau[k] * 0.92, f); } // l'arrière de l'oreille : la peau
    if (y > 0.8 && y < 3.2 && nz > 0.2) { const f = lisse(-Math.abs(x), -3.1, -2.4) * lisse(y, 0.8, 1.3) * lisse(-y, -3.2, -2.6) * lisse(out[0] - out[1], 35, 60); out[0] *= 1 - 0.1 * f; out[1] *= 1 - 0.1 * f; out[2] *= 1 - 0.12 * f; }
    if (ile > 0 && z < -0.8 && y < 8) { const f = lisse(z, -5.4, -3.6) * lisse(-y, -7.8, -5) * (1 - o); for (let k = 0; k < 3; k++) out[k] = mel(out[k], peau[k] * 0.9, f); } // sous l'oreille, derrière : la peau
    if (ile === 4) { out[0] = 74; out[1] = 34; out[2] = 30; } // le dedans de la bouche
    // le cou : la peau unie, un peu d'ombre sous la mâchoire
    if (ile >= 0) {
      const c = Math.max(ile === 1 ? lisse(-y, -4, -0.8) * (1 - lisse(z, 3.5, 6)) : 0, lisse(-y, 0.4, 2.6) * (1 - lisse(z, 4.6, 6.2)), lisse(-y, 2.4, 3.4)), om = mel(0.74, 1, Math.max(lisse(-y, 1.5, 5), lisse(-z, -3, 1)));
      for (let k = 0; k < 3; k++) out[k] = mel(out[k], peau[k] * om, c);
    }
  };
  const A = [0, 0, 0], I = B.IX, U = B.UV;
  // le volume des cheveux : les boucles claires ressortent, les creux sombres rentrent ; rien sur des cheveux ras (leur
  // couleur varie peu). Mesuré une fois par point soudé.
  {
    const L = new Float32Array(B.nS).fill(-1); let m = 0, m2 = 0, k = 0;
    for (let i = 0; i < n; i++) {
      const v = B.soude[i]; if (L[v] >= 0 || B.IL[i] < 0 || P[i * 3 + 1] < 12.5) continue;
      let l = 0; for (const [dx, dy] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) { colorier(P[i * 3] + dx, P[i * 3 + 1] + dy, P[i * 3 + 2] + dx, N[i * 3], N[i * 3 + 1], N[i * 3 + 2], B.IL[i], 0, A); l += (0.3 * A[0] + 0.59 * A[1] + 0.11 * A[2]) / 5; }
      if (l < 88) { L[v] = l; m += l; m2 += l * l; k++; }
    }
    m /= k || 1; const ecart = Math.sqrt(Math.max(1, m2 / (k || 1) - m * m));
    let ru = 0, kr = 0; const lumF = (x, y) => { const q = (y * T + x) * 4; return 0.3 * F[q] + 0.59 * F[q + 1] + 0.11 * F[q + 2]; };
    for (let y = sF.haut + 20; y < 205; y += 3) for (let x = 400; x < 624; x += 3) { const l = lumF(x, y), l2 = lumF(x + 9, y), l3 = lumF(x, y + 9); if (l < 95 && l2 < 110 && l3 < 110) { ru += Math.abs(l - l2) + Math.abs(l - l3); kr += 2; } }
    ru /= kr || 1; tete_ecart = ru; const amp = 0.42 * lisse(ru, BOUCLES[0], BOUCLES[1]);
    if (amp > 0.01) { for (let i = 0; i < n; i++) { const l = L[B.soude[i]]; if (l < 0 || B.IL[i] < 0) continue; const h = amp * borne((l - m) / (ecart * 1.6), -1, 1) + amp * 0.35; for (let c = 0; c < 3; c++) P[i * 3 + c] += N[i * 3 + c] * h; } N = normales(B, P); }
  }
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2], ile = B.IL[a];
    const x0 = U[a * 2] * S, y0 = U[a * 2 + 1] * S, x1 = U[b * 2] * S, y1 = U[b * 2 + 1] * S, x2 = U[c * 2] * S, y2 = U[c * 2 + 1] * S;
    const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(det) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(S - 1, Math.ceil(Math.max(y0, y1, y2))); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(S - 1, Math.ceil(Math.max(x0, x1, x2))); x++) {
      const qx = x + 0.5 - x0, qy = y + 0.5 - y0, v = (qx * (y2 - y0) - (x2 - x0) * qy) / det, w = ((x1 - x0) * qy - qx * (y1 - y0)) / det, u = 1 - v - w;
      if (u < -0.02 || v < -0.02 || w < -0.02) continue;
      const m3 = (V, k) => V[a * 3 + k] * u + V[b * 3 + k] * v + V[c * 3 + k] * w;
      const o = B.oreille[a] * u + B.oreille[b] * v + B.oreille[c] * w, k = y * S + x;
      let nx = m3(N, 0), ny = m3(N, 1), nz = m3(N, 2); const l = Math.hypot(nx, ny, nz) || 1;
      colorier(m3(P, 0), m3(P, 1), m3(P, 2), nx / l, ny / l, nz / l, ile, o, A);
      img[k * 3] = A[0]; img[k * 3 + 1] = A[1]; img[k * 3 + 2] = A[2]; plein[k] = 1;
      // le relief : seulement là où il y a des poils (sombre), pas sur la peau ni les yeux
      const lum = 0.3 * A[0] + 0.59 * A[1] + 0.11 * A[2]; rel[k] = ile < 0 ? 0 : Math.min(lum, 95) / 95;
    }
  }
  // le débord : les bords des îlots prolongés de six points, sinon le fond se voit aux coutures
  for (let p = 0; p < 6; p++) { const av = plein.slice(); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const k = y * S + x; if (av[k]) continue; for (const q of [k - 1, k + 1, k - S, k + S]) if (av[q]) { img[k * 3] = img[q * 3]; img[k * 3 + 1] = img[q * 3 + 1]; img[k * 3 + 2] = img[q * 3 + 2]; rel[k] = rel[q]; plein[k] = 1; break; } } }
  const toile = (remplir) => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), d = g.createImageData(S, S); for (let k = 0; k < S * S; k++) { remplir(d.data, k * 4, k); d.data[k * 4 + 3] = 255; } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t; };
  // l'albédo : le portrait est déjà éclairé, on rend un peu de densité et de couleur
  const dense = (v) => { const g = (v[0] + v[1] + v[2]) / 3; return v.map((c) => borne((g + (c - g) * 1.2) * 0.87, 0, 255)); };
  const map = toile((D, o, k) => { const v = dense(plein[k] ? [img[k * 3], img[k * 3 + 1], img[k * 3 + 2]] : peau); D[o] = v[0]; D[o + 1] = v[1]; D[o + 2] = v[2]; });
  const tp = dense(peau); map.colorSpace = THREE.SRGBColorSpace;
  const relief = toile((D, o, k) => {
    const x = k % S, y = (k / S) | 0, g = 2.2; let dx = 0, dy = 0;
    if (x > 0 && y > 0 && x < S - 1 && y < S - 1 && plein[k - 1] && plein[k + 1] && plein[k - S] && plein[k + S]) { dx = (rel[k + 1] - rel[k - 1]) * g; dy = (rel[k + S] - rel[k - S]) * g; }
    const l = Math.hypot(dx, dy, 1); D[o] = 127.5 - (dx / l) * 127.5; D[o + 1] = 127.5 - (dy / l) * 127.5; D[o + 2] = 127.5 + 127.5 / l;
  });

  const geo = new THREE.BufferGeometry(), Q = new Float32Array(P.length);
  for (let i = 0; i < n; i++) { Q[i * 3] = (P[i * 3] / 100) * UNITE; Q[i * 3 + 1] = (P[i * 3 + 1] / 100 + LEVER) * UNITE; Q[i * 3 + 2] = (P[i * 3 + 2] / 100) * UNITE; }
  geo.setAttribute('position', new THREE.BufferAttribute(Q, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U.slice(), 2)); geo.setIndex(new THREE.BufferAttribute(B.LEGER.slice(), 1));
  const mat = new THREE.MeshStandardMaterial({ map, normalMap: relief, roughness: 0.6, metalness: 0 });
  const tete = new THREE.Mesh(geo, mat);
  tete.castShadow = true; tete.name = 'tete_pate';
  tete.userData = { kit: true, maison: true, mesures: cadre.mesures, boucles: tete_ecart, teinte: new THREE.Color().setRGB(tp[0] / 255, tp[1] / 255, tp[2] / 255, THREE.SRGBColorSpace), dispose: () => { geo.dispose(); map.dispose(); relief.dispose(); mat.dispose(); } };
  return tete;
}
