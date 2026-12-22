// La couture des bâtiments du mode histoire (22/12/2026, Ilyes : « une grosse passe […] sur les bâtiments », puis « je veux
// vraiment que tu me la cartographies […] tu regardes la gueule du bâtiment, les façades »).
//
// Ici se décide tout ce qui se compte : où un mur se partage en maisons, leurs travées, leurs étages, où sont la porte et le
// garage, quel commerce, quelle forme a le toit. Le reste du jeu peut donc savoir où sont les portes. Le dessin, lui, est au
// pixel (facades.js) : il lit ces nombres sur les sommets.
//
//   tisser()    ce qu'on voit de partout : les murs et les toits, un maillage par carré de ville. Une ville relevée (geo.js,
//               BOL2) donne ses murs sur rue, ses portes, ses commerces, la hauteur du voisin et la forme du toit, lue au
//               laser ; ailleurs, on les déduit de la rue et du plan.
//   Reliefs     ce qui ne compte que de près (corniches, appuis, soubassements, marches, gouttières, lucarnes, souches, et les
//               murets, haies et portails des cours) : cousu à la demande autour du joueur, défait derrière lui.
//
// Un sommet pèse 36 octets : position, normale (4 octets), aF (cm : le long du mur, longueur du mur — 0 pour un toit —, hauteur à
// l'égout, la porte), aG (matériau + 4 × teinte, style, graine de peinture, boutique), aH (travées, étages, drapeaux, 0), aK
// (graine d'architecture, place du garage). Peinture et architecture : gouts.js.
import * as THREE from 'three';
import { rectangle, GENRE, CLOTURE } from './geo.js';
import { PEINTURES, ARCHIS, FINI, CORNICHE, etages, demiBaie, niveaux } from './gouts.js';

export const STYLE = { MAISON: 0, DOS: 1, USINE: 2, IMMEUBLE: 3, BUREAUX: 4, EGLISE: 5, AVEUGLE: 6, VERRE: 7, CLOCHER: 8, BARDAGE: 9, LUCARNE: 10, MURET: 11, HAIE: 12, PLAQUES: 13, PORTAIL: 14, CORNICHE: 15, PIGNON: 16, SOCLE: 17, PIERRE: 18, ZINC: 19, VELUX: 20, MITRON: 21, SOUCHE: 22 };
/** Les drapeaux d'un mur : un garage (sa largeur dans les quatre bits suivants), une porte cochère, un mur de côté. */
export const DRAP = { GARAGE: 1, PORCHE: 32, COTE: 64 };
const S = STYLE, { hypot, min, max, abs, round, floor } = Math, hz = (a, k) => { const v = Math.sin(a * 127.1 + k * 311.7) * 43758.5453; return v - floor(v); };
const hache = (...l) => { let h = 0x811c9dc5; for (const v of l) h = Math.imul(h ^ (v | 0), 0x01000193) ^ (h >>> 13); return (h ^ (h >>> 16)) >>> 0; };
const graines = (f) => PEINTURES.map((p, g) => (f(p.fini) ? g : -1)).filter((g) => g >= 0), ENDUITES = graines((f) => f === FINI.ENDUIT), BRIQUES = graines((f) => f === FINI.BRIQUE);

// ───────────────────────────────────────────────────────────────── ce qu'on décide pour chaque mur
/**
 * Un mur de longueur L du bâtiment b qui n'est pas celui d'une maison du Nord. rue : il donne sur une rue ; passante : une
 * grande. Rend { style, nT, nE, porte (m), boutique, drap }. Les bâtiments hauts n'ont pas la même façade à Roubaix, à Rio et à Tokyo.
 */
export function decider(b, L, rue, passante, monde, aire) {
  const a = b.alea, h = b.h, d = { style: S.DOS, nT: 0, nE: max(1, round(h / 3)), porte: 0, boutique: 0, drap: 0 };
  if (b.genre === GENRE.EGLISE) return { ...d, style: S.EGLISE, nT: floor(L / 4.4), nE: 1 };
  if (L < 1.3) return { ...d, style: S.AVEUGLE };
  const travees = (m) => max(1, round(L / m));
  if (monde === 'nord') {
    if (b.mur === 0 && h >= 5 && aire > 700 && L > 7) return { ...d, style: S.USINE, nT: travees(3.6), nE: max(1, round(h / 4.6)) };
    if (b.mur >= 2 && aire > 1600 && h < 13) return { ...d, style: S.BARDAGE, nT: travees(6), nE: 1 };
    if (h < 5.2) return { ...d, style: rue ? S.BUREAUX : S.DOS, nE: 1, nT: L > 2.4 ? travees(2.6) : 0 };
    d.style = hz(a, 3) < 0.62 || h > 16 ? S.IMMEUBLE : S.BUREAUX; d.nT = L > 2.4 ? travees(d.style === S.IMMEUBLE ? 3.3 : 2.4) : 0; if (!b.toit && rue && L > 5 && hz(a, 5) < (passante ? 0.7 : 0.16)) d.boutique = 1 + floor(hz(a, 6) * 14); return d;
  }
  if (monde === 'rio') {
    d.nE = max(1, round(h / 3.05)); if (h < 9.5) { d.style = rue ? S.MAISON : S.DOS; d.nT = L > 2.4 ? travees(2.7) : 0; if (rue && L > 2.4) d.porte = 0.5 * (L / d.nT); }
    else { d.style = hz(a, 3) < 0.82 ? S.IMMEUBLE : S.BUREAUX; d.nT = L > 2.6 ? travees(d.style === S.IMMEUBLE ? 3.7 : 2.6) : 0; }
    if (rue && L > 4 && hz(a, 5) < (passante ? 0.66 : 0.4)) d.boutique = 1 + floor(hz(a + L * 0.1, 6) * 14); return d;
  }
  d.nE = max(1, round(h / 3.4)); if (h < 8.5 && aire < 160) { d.style = rue ? S.MAISON : S.DOS; d.nT = L > 2.2 ? travees(2.6) : 0; if (rue && L > 2.4) d.porte = 0.5 * (L / d.nT); }
  else if (h > 44) { d.style = hz(a, 3) < 0.6 ? S.VERRE : S.BUREAUX; d.nT = travees(1.6); } else { const q = hz(a, 3); d.style = q < 0.36 ? S.IMMEUBLE : q < 0.8 ? S.BUREAUX : S.VERRE; d.nT = L > 1.8 ? travees(d.style === S.IMMEUBLE ? 3 : 1.9) : 0; }
  if (rue && L > 2.8 && hz(a, 5) < 0.86) d.boutique = 1 + floor(hz(a + L * 0.1, 6) * 14); return d;
}
/** Le garage d'un lot, dans ses drapeaux ; u : son milieu, l : sa largeur. */
const garer = (lot, u, l) => { const demi = min(1.85, max(0.95, l / 2 - 0.05)); lot.drap |= DRAP.GARAGE | (min(15, round((demi - 0.9) / 0.07)) << 1) | (l > 3.15 ? DRAP.PORCHE : 0); lot.gar = min(lot.l - demi - 0.12, max(demi + 0.12, u)); };
export const demiGarage = (drap) => 0.9 + 0.07 * ((drap >> 1) & 15);
/** L'architecture d'un rang : celles qui s'alignent, à la même hauteur, ont été bâties ensemble. */
const rang = (m, H) => hache(round(((Math.atan2(m.B[1] - m.A[1], m.B[0] - m.A[0]) + Math.PI) / Math.PI) * 36), round((m.A[0] * m.nx + m.A[1] * m.nz) / 1.4), floor((m.A[1] * m.nx - m.A[0] * m.nz) / 40), round(H / 1.3)) & 255;

/** Le mur sur rue d'une maison du Nord, partagé en lots, un par porte d'entrée. principal : c'est sa façade, les autres ne sont que des côtés. */
function lotir(b, m, H, principal, passante, graine) {
  const { L } = m, releve = !!b.toit, P = releve ? b.portes.filter((p) => p.k === m.k) : [], entrees = P.filter((p) => p.l < 1.9).map((p) => p.u).sort((a, c) => a - c), garages = P.filter((p) => p.l >= 1.9), trades = releve ? b.boutiques.filter((p) => p.k === m.k).map((p) => p.m) : [];
  const nE = niveaux(H), archi = rang(m, H), A = ARCHIS[archi], coupes = [0]; for (let i = 1; i < entrees.length; i++) { const c = (entrees[i - 1] + entrees[i]) / 2; if (c - coupes[coupes.length - 1] > 2.6 && L - c > 2.6) coupes.push(c); } coupes.push(L);
  return coupes.slice(1).map((u1, i) => {
    const u0 = coupes[i], l = u1 - u0, dans = (u) => u >= u0 && u <= u1, lot = { u0, l, style: S.MAISON, nT: 1, nE, porte: 0, gar: 0, boutique: trades[i] ?? 0, drap: 0, archi, graine: (graine + i * 53) & 255 }, a = lot.graine / 255;
    let porte = entrees.find(dans); if (porte !== undefined) porte -= u0; const g = garages.find((p) => dans(p.u)); if (g) garer(lot, g.u - u0, g.l); else if (!releve && principal && l > 5.4 && hz(a, 9) < 0.22) garer(lot, hz(a, 7) < 0.5 ? 1.45 : l - 1.45, 2.5);
    if (!releve && principal && !lot.boutique && l > 3.2 && H > 4.4 && l < 16 && hz(a, 5) < (passante ? 0.42 : 0.08)) lot.boutique = 1 + floor(hz(a, 6) * 14);
    const cote = !principal && porte === undefined && !lot.boutique; if (cote) lot.drap |= DRAP.COTE;
    let nT = max(1, round(l / (cote ? 2.7 : A.larges ? 2.3 : 1.62))); if (l < 1.5) nT = 0;
    if (porte === undefined && principal && l > 2.3 && !(lot.boutique && l < 5.6)) porte = lot.gar ? (lot.gar < l / 2 ? l - 0.8 : 0.8) : (hz(a, 7) < 0.5 ? 0.5 : nT - 0.5) * (l / nT); // (son seuil n'a pas été relevé : elle a quand même une porte)
    if (porte !== undefined && l > 1.5) {
      porte = min(l - 0.66, max(0.66, porte));
      if (lot.gar) { const e = demiGarage(lot.drap) + 0.72; if (abs(porte - lot.gar) < e) porte = lot.gar < l / 2 ? lot.gar + e : lot.gar - e; if (porte < 0.6 || porte > l - 0.6) porte = 0; }
      else { let best = null; for (const t of [nT, nT + 1, nT - 1]) { const tr = l / t; if (t < 1 || tr < 1.25 || tr > 3.3) continue; const c = (min(t - 1, floor(porte / tr)) + 0.5) * tr, e = abs(porte - c) + (t === nT ? 0 : 0.18); if (!best || e < best.e) best = { e, t, c }; } if (best && best.e < 0.85) { nT = best.t; porte = best.c; } }
    }
    lot.nT = nT; lot.porte = porte || 0; return lot;
  });
}

// ───────────────────────────────────────────────────────────────── un bâtiment, étudié
const aireDe = (p) => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return abs(s) / 2; };
/** Son toit : { sorte, haut(q) : le mur sous le toit au point q ; ux, uz, dem, long, f (la montée), dec, v(q) : à combien du milieu }. */
function toiture(b, P, monde) {
  const r = rectangle(b.p), T = { sorte: 0, r, f: 0, dec: 0, haut: () => b.h }; if (!r) return T; const lu = b.toit && !(b.genre === GENRE.EGLISE && b.toit.sorte !== 1), pose = (dir) => { const ux = dir ? -r.uz : r.ux, uz = dir ? r.ux : r.uz; return { ux, uz, dem: dir ? r.a : r.b, long: dir ? r.b : r.a, v: (q) => -(q[0] - r.x) * uz + (q[1] - r.z) * ux }; };
  if (lu) {
    const { sorte, dir, dec } = b.toit, f = b.faite, o = pose(dir); if (!sorte) return { ...T, ...o };
    if (sorte === 1) return { ...T, ...o, sorte, f, dec, haut: (q) => max(2, b.h + f * (1 - abs(o.v(q) - dec) / o.dem)) };
    if (sorte === 2) return { ...T, ...o, sorte, f, dec, haut: (q) => max(2, b.h + f / 2 + (f / (2 * o.dem)) * dec * o.v(q)) };
    return { ...T, ...o, sorte, f, dec };
  }
  if (b.genre !== GENRE.MAISON && b.genre !== GENRE.EGLISE) return { ...T, ...pose(0) };
  // le faîte : d'un mur mitoyen à l'autre (la rangée de maisons), sinon dans la longueur
  let mu = 0, mv = 0; for (let k = 0; k < P.length; k++) if (k < 32 && b.mitoyen & (1 << k)) { const [x0, z0] = P[k], [x1, z1] = P[(k + 1) % P.length], l = hypot(x1 - x0, z1 - z0), d = abs(((x1 - x0) * r.ux + (z1 - z0) * r.uz) / (l || 1)); if (d > 0.8) mu += l; else if (d < 0.6) mv += l; }
  const o = pose(mu > mv * 1.2 ? 1 : 0), eglise = b.genre === GENRE.EGLISE, f = eglise ? min(12, o.dem * 1.1) : max(1.4, min(b.faite || o.dem * 0.75, o.dem * 1.05, 4.6)), h = b.toit && eglise ? max(4, b.h * 0.72) : b.h;
  return { ...T, ...o, sorte: 1, f, h, haut: (q) => h + f * max(0, 1 - abs(o.v(q)) / o.dem), monde };
}
/** Ce que porte un toit du Nord : { g, k, d } (aG, aK, aH) et f(q), où l'on est dans son rectangle. Une ville sans relevé tire la teinte du sien au sort, parmi les plus courantes. */
const PENTES = [2, 4, 5, 8, 9, 11, 11, 12, 13, 17, 19, 20, 22, 25, 26], PLATS = [9, 10, 11, 13, 13, 16, 20, 21, 22, 23, 25, 26, 29, 30];
function vetir(b, T, graine) {
  const l = T.sorte ? PENTES : PLATS, ic = b.toit ? b.toit.couleur : l[floor(hz(b.alea, 50) * l.length)], g = [b.mur | (ic << 2), T.sorte, graine, b.genre]; if (!T.v) return { g, k: RIEN, d: RIEN, f: () => [0, 0, b.h, 0] };
  const L = min(65535, round(T.long * 20)), W = min(65535, round(T.dem * 20)), r = T.r; return { g, k: [L & 255, L >> 8, W & 255, W >> 8], d: [round((Math.atan2(T.uz, T.ux) / (2 * Math.PI)) * 256 + 256) & 255, 0, T.sorte === 1 ? max(1, min(255, round(((T.dem + T.dec) / (2 * T.dem)) * 255))) : 0, 0], f: (q) => [max(0, (q[0] - r.x) * T.ux + (q[1] - r.z) * T.uz + T.long), 0, b.h, max(0, T.v(q) + T.dem)] };
}
/**
 * Tout ce qu'on sait d'un bâtiment : { b, P (son contour), aire, T (toiture), murs : [{ k, A, B, L, nx, nz, mitoyen, rue, bas (sous
 * le toit du voisin, on ne voit rien), H (l'égout de ce mur), lots, principal }] }. Le même b donne toujours la même étude.
 */
function etudier(b, { monde, rueA, passanteA }) {
  const n = b.p.length / 2, P = Array.from({ length: n }, (_, k) => [b.p[k * 2], b.p[k * 2 + 1]]), aire = aireDe(b.p), T = toiture(b, P, monde), graine = round(b.alea * 255), murs = [], nord = monde === 'nord';
  for (let k = 0; k < n; k++) {
    const A = P[k], B = P[(k + 1) % n], L = hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.05) continue; const bit = k < 32 ? 1 << k : 0, m = { k, A, B, L, nx: (B[1] - A[1]) / L, nz: -(B[0] - A[0]) / L, mitoyen: (b.mitoyen & bit) !== 0, rue: false, passante: false, bas: 0, principal: false, H: min(T.haut(A), T.haut(B)) };
    if (m.mitoyen) m.bas = b.voisins ? b.voisins[k] : 0;
    else if (b.toit) { m.rue = (b.rues & bit) !== 0; if (m.rue && L > 1.8) m.passante = passanteA((A[0] + B[0]) / 2 + m.nx * 3, (A[1] + B[1]) / 2 + m.nz * 3) > -6; }
    else if (L > 1.8) for (const t of [0.5, 0.2, 0.8]) { const x = A[0] + (B[0] - A[0]) * t + m.nx * 3, z = A[1] + (B[1] - A[1]) * t + m.nz * 3; if (rueA(x, z) > -5.2) m.rue = true; if (passanteA(x, z) > -6) m.passante = true; } // (à trois mètres devant, en trois points)
    murs.push(m);
  }
  const petit = b.genre === GENRE.MAISON || (b.genre === GENRE.PLAT && b.h < (b.toit ? 12.5 : 9) && aire < (b.toit ? 340 : 260)), maison = nord && petit && b.genre !== GENRE.EGLISE, poids = (m) => (b.toit ? b.portes.filter((p) => p.k === m.k && p.l < 1.9).length * 100 + b.boutiques.filter((p) => p.k === m.k).length * 60 : 0) + m.L; let premier = null; for (const m of murs) if (m.rue && (!premier || poids(m) > poids(premier))) premier = m; if (premier) premier.principal = true;
  const encre = nord ? (b.mur === 1 ? ENDUITES[graine % ENDUITES.length] : !maison && hz(b.alea, 8) < 0.8 ? BRIQUES[graine % BRIQUES.length] : graine) : graine;
  for (const m of murs) {
    if (m.mitoyen) { m.lots = [{ u0: 0, l: m.L, style: nord ? S.PIGNON : S.AVEUGLE, nT: 0, nE: 1, porte: 0, gar: 0, boutique: 0, drap: 0, archi: 0, graine: encre }]; continue; }
    if (maison && m.rue && (b.h > 3.9 || aire > 90 || b.portes?.some((p) => p.k === m.k && p.l < 1.9))) { m.lots = lotir(b, m, m.H, m.principal, m.passante, encre); continue; }
    const lot = { u0: 0, l: m.L, gar: 0, archi: encre, graine: encre };
    if (maison) { Object.assign(lot, { style: S.DOS, porte: 0, boutique: 0, drap: 0, nE: niveaux(m.H), nT: m.L > (b.h < 3.9 ? 3.4 : 2.6) ? max(1, round(m.L / (3 + hz(b.alea, 2)))) : 0 }); } else Object.assign(lot, decider(b, m.L, m.rue, m.passante, monde, aire));
    if (nord && b.toit && m.rue) { // ce qu'on a relevé sur ce mur
      const P2 = b.portes.filter((p) => p.k === m.k), g = P2.find((p) => p.l >= 1.9), e = P2.filter((p) => p.l < 1.9).sort((p, q) => abs(p.u - m.L / 2) - abs(q.u - m.L / 2))[0], c = b.boutiques.find((p) => p.k === m.k); if (g && m.L > 2.3) garer(lot, g.u, g.l); if (e && m.L > 2.2 && !(lot.gar && abs(e.u - lot.gar) < demiGarage(lot.drap) + 0.9)) lot.porte = min(m.L - 0.8, max(0.8, e.u)); if (c && b.h > 3 && m.L > 2.6) lot.boutique = c.m;
    } else if (maison && m.rue && b.h < 3.9 && m.L > 2.6 && m.L < 8) garer(lot, m.L / 2, 2.5);
    m.lots = [lot];
  }
  return { b, P, aire, T, murs, graine: encre, maison };
}

// ───────────────────────────────────────────────────────────────── le tissu
/** Une pile de tableaux qui grandissent : les sommets et les triangles d'un carré de ville. */
class Etoffe {
  constructor(n = 4096) { this.n = 0; this.m = 0; this.cap(n); }
  cap(n) { const g = (A, T, k) => { const r = new T(n * k); if (A) r.set(A); return r; }; this.max = n; this.P = g(this.P, Float32Array, 3); this.N = g(this.N, Int8Array, 4); this.F = g(this.F, Uint16Array, 4); this.G = g(this.G, Uint8Array, 4); this.H = g(this.H, Uint8Array, 4); this.K = g(this.K, Uint8Array, 4); this.I = g(this.I, Uint32Array, 3); }
  /** Un sommet ; f : [le long, longueur, égout, porte] en mètres ; g, h, k : les octets. */
  v(x, y, z, nx, ny, nz, f, g, h, k = RIEN) {
    if (this.n + 1 >= this.max) this.cap(this.max * 2); const j = this.n++, q = j * 4;
    this.P[j * 3] = x; this.P[j * 3 + 1] = y; this.P[j * 3 + 2] = z; this.N[q] = nx * 127; this.N[q + 1] = ny * 127; this.N[q + 2] = nz * 127;
    for (let i = 0; i < 4; i++) { this.F[q + i] = min(65535, max(0, round(f[i] * 100))); this.G[q + i] = g[i]; this.H[q + i] = h[i]; this.K[q + i] = k[i]; } return j;
  }
  t(a, b, c) { if ((this.m + 1) * 3 > this.I.length) { const r = new Uint32Array(this.I.length * 2); r.set(this.I); this.I = r; } const o = this.m++ * 3; this.I[o] = a; this.I[o + 1] = b; this.I[o + 2] = c; }
  /** Un rectangle (ou un trapèze) debout, de C à D : hauteurs hC et hD, depuis y0 ; u0 : le long du mur entier. */
  pan(C, D, y0, hC, hD, n, u0, f, g, h, k) { const l = hypot(D[0] - C[0], D[1] - C[1]), a = [u0, f[1], f[2], f[3]], b = [u0 + l, f[1], f[2], f[3]], o = this.v(C[0], y0, C[1], n[0], 0, n[1], a, g, h, k); this.v(C[0], hC, C[1], n[0], 0, n[1], a, g, h, k); this.v(D[0], hD, D[1], n[0], 0, n[1], b, g, h, k); this.v(D[0], y0, D[1], n[0], 0, n[1], b, g, h, k); this.t(o, o + 1, o + 2); this.t(o, o + 2, o + 3); return l; }
  /** Un polygone posé sur h(q) ; f : ses mesures, ou de quoi les lire au point q. */
  plan(poly, h, f, g, k = RIEN, d = RIEN) {
    if (poly.length < 3) return; const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []); if (!tris.length) return;
    const Y = poly.map(h); let n = null; for (const [i, j, l] of tris) { const ux = poly[j][0] - poly[i][0], uy = Y[j] - Y[i], uz = poly[j][1] - poly[i][1], wx = poly[l][0] - poly[i][0], wy = Y[l] - Y[i], wz = poly[l][1] - poly[i][1], v = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx], e = hypot(...v); if (e > 1e-3) { n = v.map((q) => q / e); break; } } if (!n) return;
    const s = n[1] < 0 ? -1 : 1, o = this.n; poly.forEach((q, i) => this.v(q[0], Y[i], q[1], n[0] * s, n[1] * s, n[2] * s, typeof f === 'function' ? f(q) : f, g, d, k)); for (const [i, j, l] of tris) if (s < 0) this.t(o + i, o + l, o + j); else this.t(o + i, o + j, o + l);
  }
  /** Une boîte debout (souche, tour) : centre, demi-côtés le long de (ux, uz) et en travers ; dessus : le style de son dessus. */
  tour(x, z, ux, uz, a, b, y0, y1, g, h, { f = null, dessus = null, k = RIEN } = {}) {
    const c = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([i, j]) => [x + ux * i - uz * j, z + uz * i + ux * j]);
    for (let i = 0; i < 4; i++) { const A = c[i], B = c[(i + 1) % 4], L = hypot(B[0] - A[0], B[1] - A[1]); this.pan(A, B, y0, y1, y1, [(B[1] - A[1]) / L, -(B[0] - A[0]) / L], 0, f ?? [0, L, y1, 0], g, h, k); }
    if (dessus) { const o = this.n; for (const q of c) this.v(q[0], y1, q[1], 0, 1, 0, [0, 1, y1, 0], dessus, h, k); this.t(o, o + 2, o + 1); this.t(o, o + 3, o + 2); } return c;
  }
  geometrie() {
    const g = new THREE.BufferGeometry(), n = this.n, c = (A, k, norme = false) => new THREE.BufferAttribute(A.slice(0, n * k), k, norme);
    g.setAttribute('position', c(this.P, 3)); g.setAttribute('normal', c(this.N, 4, true)); g.setAttribute('aF', c(this.F, 4)); g.setAttribute('aG', c(this.G, 4)); g.setAttribute('aH', c(this.H, 4)); g.setAttribute('aK', c(this.K, 4));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(this.I.subarray(0, this.m * 3)) : this.I.slice(0, this.m * 3), 1)); return g;
  }
}
/** Coupe un polygone par la droite a·x + b·z = c ; rend le côté où a·x + b·z ≥ c. */
function couper(p, a, b, c) {
  const r = [];
  for (let i = 0; i < p.length; i++) {
    const P = p[i], Q = p[(i + 1) % p.length], dP = a * P[0] + b * P[1] - c, dQ = a * Q[0] + b * Q[1] - c;
    if (dP >= 0) r.push(P);
    if ((dP > 1e-4 && dQ < -1e-4) || (dP < -1e-4 && dQ > 1e-4)) { const t = dP / (dP - dQ); r.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  return r;
}
const RIEN = [0, 0, 0, 0];
/** Le haut d'un comble brisé : le contour, reculé de d derrière chaque mur sur rue. null : la maison est trop étroite pour un brisis. */
function retrait(P, murs, d) {
  const n = P.length, o = new Array(n).fill(0); for (const m of murs) if (m.rue) o[m.k] = d; const dir = (k) => { const A = P[k], B = P[(k + 1) % n], l = hypot(B[0] - A[0], B[1] - A[1]) || 1; return [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; };
  const Q = P.map((p, k) => {
    const i = (k + n - 1) % n, [ax, az] = dir(i), [bx, bz] = dir(k), oa = o[i], ob = o[k]; if (!oa && !ob) return p; const X = [p[0] - az * oa, p[1] + ax * oa], Y = [p[0] - bz * ob, p[1] + bx * ob], x = ax * bz - az * bx; // (vers l'intérieur : (−uz, ux))
    if (abs(x) < 0.25) return [(X[0] + Y[0]) / 2, (X[1] + Y[1]) / 2]; const t = ((Y[0] - X[0]) * bz - (Y[1] - X[1]) * bx) / x, q = [X[0] + ax * t, X[1] + az * t]; return hypot(q[0] - p[0], q[1] - p[1]) > 3.2 * d ? [(X[0] + Y[0]) / 2, (X[1] + Y[1]) / 2] : q;
  });
  const s = (p) => { let t = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) t += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return t / 2; }, a = s(P), b = s(Q); return a * b > 0 && b / a > 0.3 && b / a < 1.001 ? Q : null;
}

// ───────────────────────────────────────────────────────────────── les murs et les toits
/**
 * Coud les bâtiments d'un carré. rueA(x, z) : à combien l'on est du bord d'une rue (m, positif dessus ; −8 : loin) ;
 * passanteA : la même chose pour les grandes rues. vitrines reçoit { x, z, nx, nz, l, k, h, u } pour chaque boutique, portes
 * { x, z, nx, nz, b } pour chaque porte de maison.
 */
export function tisser(bats, ctx) {
  const E = new Etoffe(), neufs = [], { monde, vitrines = [], portes = [] } = ctx, nord = monde === 'nord';
  for (const b of bats) {
    const q = etudier(b, ctx), { P, T, murs } = q, mt = b.mur + 4 * (b.teinte ?? 0), { g: toit, k: kT, d: dT, f: fT } = nord ? vetir(b, T, q.graine) : { g: [b.mur, T.sorte, q.graine, b.genre], k: RIEN, d: RIEN, f: () => [0, 0, b.h, 0] }; let haut = null;
    if (T.sorte === 3) haut = retrait(P, murs, T.dec); const comble = b.h + T.f * 0.93, cx = T.v && T.sorte === 1 ? T.dec : null;
    for (const m of murs) {
      const { A, B, L, nx, nz } = m, n = [nx, nz], hA = T.haut(A), hB = T.haut(B); let C = null; if (cx !== null) { const dA = T.v(A) - cx, dB = T.v(B) - cx; if (dA * dB < -1e-3) { const t = dA / (dA - dB); C = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; } } // le faîte coupe ce mur : un pignon
      const monte = haut && !m.rue; if (m.mitoyen && !b.voisins && !C) continue; const y0 = m.mitoyen ? max(0, m.bas - 0.35) : 0;
      if (m.mitoyen && b.voisins && m.bas > max(hA, hB, C ? T.haut(C) : 0, monte ? comble : 0) - 0.12) continue; // (le voisin le cache)
      for (const o of m.lots) {
        const p = (u) => (u <= 0.001 ? A : u >= L - 0.001 ? B : [A[0] + ((B[0] - A[0]) / L) * u, A[1] + ((B[1] - A[1]) / L) * u]), H = m.H, f = [0, o.l, H, o.porte], g = [mt, o.style, o.graine, o.boutique], h = [min(255, o.nT), min(255, o.nE), o.drap, 0], k = [o.archi, o.gar ? round((o.gar / o.l) * 255) : 0, 0, 0], a = p(o.u0), z = p(o.u0 + o.l), i0 = E.n;
        const seule = m.lots.length === 1, y = (pt) => T.haut(pt); if (seule && C) { const u = E.pan(a, C, y0, hA, y(C), n, 0, f, g, h, k); E.pan(C, z, y0, y(C), hB, n, u, f, g, h, k); } else E.pan(a, z, y0, max(y0, seule ? hA : y(a)), max(y0, seule ? hB : y(z)), n, 0, f, g, h, k);
        if (monte) { const X = haut[m.k], Y = haut[(m.k + 1) % P.length], i = E.v(A[0], b.h, A[1], nx, 0, nz, [0, L, comble, 0], g, h, k); E.v(X[0], comble, X[1], nx, 0, nz, [0.3, L, comble, 0], g, h, k); E.v(Y[0], comble, Y[1], nx, 0, nz, [L - 0.3, L, comble, 0], g, h, k); E.v(B[0], b.h, B[1], nx, 0, nz, [L, L, comble, 0], g, h, k); E.t(i, i + 1, i + 2); E.t(i, i + 2, i + 3); }
        const maison = o.style === S.MAISON, seuil = { nx, nz, l: o.l, i0, i1: E.n, style: o.style, geo: null }; if (!o.boutique && !(o.porte && maison)) continue; neufs.push(seuil); const A2 = a, w = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
        if (o.boutique) { const [s0, s1] = devanture(o, nord && maison), u = (s0 + s1) / 2; vitrines.push(Object.assign(seuil, { x: A2[0] + w[0] * u, z: A2[1] + w[1] * u, l: s1 - s0, k: o.boutique, h: b.h, u })); }
        else portes.push(Object.assign(seuil, { x: A2[0] + w[0] * o.porte, z: A2[1] + w[1] * o.porte, b }));
      }
      if (haut && m.rue) { const X = haut[m.k], Y = haut[(m.k + 1) % P.length], e = hypot(T.f * 0.93, T.dec), ny = T.dec / e, nh = (T.f * 0.93) / e, f0 = [0, 0, b.h, 0], i = E.v(A[0], b.h, A[1], nx * nh, ny, nz * nh, f0, toit, RIEN); E.v(X[0], comble, X[1], nx * nh, ny, nz * nh, f0, toit, RIEN); E.v(Y[0], comble, Y[1], nx * nh, ny, nz * nh, f0, toit, RIEN); E.v(B[0], b.h, B[1], nx * nh, ny, nz * nh, f0, toit, RIEN); E.t(i, i + 1, i + 2); E.t(i, i + 2, i + 3); } // le brisis
    }
    if (T.sorte === 3) E.plan(haut ?? P, () => (haut ? comble : b.h), fT, [toit[0], nord ? 4 : 0, toit[2], toit[3]], kT, dT);
    else if (T.sorte === 1) { const c = -T.r.x * T.uz + T.r.z * T.ux + T.dec; for (const s of [1, -1]) E.plan(couper(P, -T.uz * s, T.ux * s, c * s), T.haut, fT, toit, kT, dT); } else E.plan(P, T.haut, fT, toit, kT, dT);
    if (b.genre === GENRE.EGLISE && T.r) clocher(E, b, T.r, q.graine);
  }
  const geo = E.geometrie(); for (const q of neufs) q.geo = geo; return geo;
}
/** De où à où va la devanture d'un lot : elle laisse la porte de la maison. */
export const devanture = (o, partage) => (partage && o.porte ? (o.porte > o.l / 2 + 0.02 ? [0, o.porte - 0.7] : [o.porte + 0.7, o.l]) : [0, o.l]);
const CHEZ = 255; // (à la place d'une boutique, dans aG : ici, une vraie porte est posée devant le mur)
/** Ce mur (une entrée de portes ou de vitrines) a une vraie porte, où l'on entre (maisons.js, portes.js) : il lui fait la place. Une vitrine n'en est plus une. */
export function percer({ geo, i0, i1, k, u }) { const { aF, aG } = geo.attributes; for (let i = i0; i < i1; i++) { aG.setW(i, CHEZ); if (k) aF.setW(i, round(u * 100)); } aF.needsUpdate = aG.needsUpdate = true; }
/** Le clocher d'une église : une tour carrée à un bout de la nef, ses abat-sons, une flèche d'ardoise. */
function clocher(E, b, r, a) {
  const s = min(4.2, r.b * 0.55), x = r.x - r.ux * (r.a - s), z = r.z - r.uz * (r.a - s), H = b.h + (b.toit ? 8 : 13), T = H + 15, c = E.tour(x, z, r.ux, r.uz, s, s, 0, H, [b.mur, S.CLOCHER, a, 0], [1, 1, 0, 0]);
  for (let k = 0; k < 4; k++) { const A = c[k], B = c[(k + 1) % 4], L = 2 * s, nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L, f = [0, 0, H, 0], g = [2 | (25 << 2), 1, a, GENRE.EGLISE], o = E.v(A[0], H, A[1], nx * 0.95, 0.3, nz * 0.95, f, g, RIEN); E.v(x, T, z, nx * 0.95, 0.3, nz * 0.95, f, g, RIEN); E.v(B[0], H, B[1], nx * 0.95, 0.3, nz * 0.95, f, g, RIEN); E.t(o, o + 1, o + 2); }
}

// ───────────────────────────────────────────────────────────────── les reliefs
/** Un profilé le long d'un mur, de u0 à u1. coupe : [[en avant du mur, hauteur]…], du haut, contre le mur, au bas ; il est fermé aux deux bouts. */
function profile(E, m, u0, u1, coupe, f, g, h, k) {
  const tx = -m.nz, tz = m.nx, X = (u, d) => m.A[0] + tx * u + m.nx * d, Z = (u, d) => m.A[1] + tz * u + m.nz * d, F = (u) => [max(0, u - f[0]), f[1], f[2], f[3]], a = F(u0), b = F(u1);
  for (let i = 0; i + 1 < coupe.length; i++) { const [d0, y0] = coupe[i], [d1, y1] = coupe[i + 1], l = hypot(d1 - d0, y1 - y0) || 1, nd = -(y1 - y0) / l, ny = (d1 - d0) / l, o = E.v(X(u0, d1), y1, Z(u0, d1), m.nx * nd, ny, m.nz * nd, a, g, h, k); E.v(X(u0, d0), y0, Z(u0, d0), m.nx * nd, ny, m.nz * nd, a, g, h, k); E.v(X(u1, d0), y0, Z(u1, d0), m.nx * nd, ny, m.nz * nd, b, g, h, k); E.v(X(u1, d1), y1, Z(u1, d1), m.nx * nd, ny, m.nz * nd, b, g, h, k); E.t(o, o + 1, o + 2); E.t(o, o + 2, o + 3); }
  for (const s of [-1, 1]) { const u = s < 0 ? u0 : u1, o = E.n; for (const [d, y] of coupe) E.v(X(u, d), y, Z(u, d), tx * s, 0, tz * s, s < 0 ? a : b, g, h, k); for (let i = 1; i + 1 < coupe.length; i++) if (s < 0) E.t(o, o + i, o + i + 1); else E.t(o, o + i + 1, o + i); }
}
/** Un tuyau carré contre un mur : trois faces. */
function tuyau(E, m, u, l, d, y0, y1, g, h, k) {
  const tx = -m.nz, tz = m.nx, q = (a, e) => [m.A[0] + tx * a + m.nx * e, m.A[1] + tz * a + m.nz * e], f = [0, l, y1, 0]; E.pan(q(u, 0), q(u, d), y0, y1, y1, [-tx, -tz], 0, f, g, h, k); E.pan(q(u, d), q(u + l, d), y0, y1, y1, [m.nx, m.nz], 0, f, g, h, k); E.pan(q(u + l, d), q(u + l, 0), y0, y1, y1, [tx, tz], 0, f, g, h, k);
}
const COUPES = {
  [CORNICHE.ZINC]: (H) => [[0, H + 0.03], [0.17, H + 0.02], [0.19, H - 0.11], [0, H - 0.17]],
  [CORNICHE.BOIS]: (H) => [[0, H + 0.05], [0.34, H + 0.02], [0.34, H - 0.10], [0.27, H - 0.17], [0.06, H - 0.36], [0, H - 0.40]],
  [CORNICHE.BRIQUE]: (H) => [[0, H + 0.03], [0.24, H + 0.02], [0.24, H - 0.09], [0.15, H - 0.16], [0.07, H - 0.30], [0, H - 0.42]],
};
/** La façade d'une maison du Nord : corniche, cordon, appuis, soubassement, marche, descente. */
function habiller(E, q, m, o, libre) {
  const A = ARCHIS[o.archi], { fr, e0, et, bas, haut, bas1, haut1 } = etages(m.H, o.nE), tr = o.l / max(1, o.nT), dx = demiBaie(tr), cote = (o.drap & DRAP.COTE) !== 0, mt = q.b.mur + 4 * (q.b.teinte ?? 0), pt = (u) => [m.A[0] - m.nz * u, m.A[1] + m.nx * u];
  const f = [o.u0, o.l, m.H, o.porte], h = [o.nT, o.nE, o.drap, 0], k = [o.archi, 0, 0, 0], G = (style) => [mt, style, o.graine, 0], U = (u) => o.u0 + u, L = o.l, vide = (u) => libre(...pt(U(u))), garage = o.gar ? demiGarage(o.drap) : 0, dev = o.boutique ? devanture(o, true) : null, H = m.H, plat = abs(q.T.haut(m.A) - q.T.haut(m.B)) < 0.4;
  if (L < 1.5 || H < 2.6) return; if (plat) profile(E, m, U(0), U(L), COUPES[A.corniche](H), f, G(S.CORNICHE), h, k); // (un mur-pignon n'a pas de corniche)
  if (A.cordon && o.nE > 1 && !cote) profile(E, m, U(0), U(L), [[0, e0 + 0.06], [0.055, e0 + 0.05], [0.055, e0 - 0.10], [0, e0 - 0.12]], f, G(S.PIERRE), h, k);
  if (plat && A.descente && L > 3) tuyau(E, m, U(o.graine & 1 ? 0.03 : L - 0.12), 0.09, 0.10, 0.05, H - 0.12, G(S.ZINC), h, k);
  // les appuis, sous chaque baie que le dessin ouvre (facades-nord.js : les mêmes règles)
  if (o.nT && !cote) for (let e = 0; e < o.nE; e++) for (let i = 0; i < o.nT; i++) {
    const c = (i + 0.5) * tr, y = e ? e0 + (e - 1) * et + bas1 : bas; if (y > H - 0.6 || (e ? haut1 - bas1 : haut - bas) < 0.6) continue;
    if (!e && (o.boutique || (o.porte && abs(c - o.porte) < dx + 0.72) || (garage && abs(c - o.gar) < garage + dx + 0.26) || !vide(c))) continue;
    profile(E, m, U(c - dx - 0.1), U(c + dx + 0.1), [[0, y + 0.005], [0.085, y - 0.01], [0.085, y - 0.095], [0, y - 0.1]], f, G(S.PIERRE), h, k);
  }
  // le soubassement, coupé aux portes, au garage, à la devanture
  const hs = A.socle ? bas : 0.5, trous = []; if (o.porte) trous.push([o.porte - 0.62, o.porte + 0.62]); if (garage) trous.push([o.gar - garage - 0.12, o.gar + garage + 0.12]); if (dev) trous.push(dev); let u = 0; for (const [a, b] of [...trous.sort((p, r) => p[0] - r[0]), [L, L]]) { if (a - u > 0.25 && vide((a + u) / 2)) profile(E, m, U(u), U(a), [[0, hs], [0.045, hs - 0.03], [0.045, 0]], [o.u0, L, hs, 0], G(S.SOCLE), h, k); u = max(u, b); }
  if (o.porte && vide(o.porte)) profile(E, m, U(o.porte - 0.6), U(o.porte + 0.6), [[0, 0.15], [0.24, 0.145], [0.24, 0]], f, G(S.PIERRE), h, [o.archi, 1, 0, 0]);
  // un oriel : trois pans en avant de l'étage, au-dessus d'une fenêtre
  if (A.oriel && o.nE > 1 && !cote && plat && L > 4.3 && fr > 0.5) {
    const i = o.porte && o.porte < L / 2 ? o.nT - 1 : 0, w = min(1.0, tr * 0.5), c = min(L - w - 0.2, max(w + 0.2, (i + 0.5) * tr)), y0 = e0 + 0.08, y1 = min(H - fr - 0.02, e0 + (o.nE - 1) * et), d = 0.52, q2 = (a, e) => [m.A[0] - m.nz * U(a) + m.nx * e, m.A[1] + m.nx * U(a) + m.nz * e], pts = [q2(c - w, 0), q2(c - w + 0.38, d), q2(c + w - 0.38, d), q2(c + w, 0)], g = [mt, S.MAISON, o.graine, 0];
    for (let j = 0; j < 3; j++) { const a = pts[j], b = pts[j + 1], l = hypot(b[0] - a[0], b[1] - a[1]); E.pan(a, b, y0, y1, y1, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], 0, [0, l, H, 0], g, [j === 1 ? 1 : 0, o.nE, 0, 0], k); }
    for (const [y, s, st] of [[y1, 1, S.ZINC], [y0, -1, S.PIERRE]]) { const o2 = E.n; for (const p of pts) E.v(p[0], y, p[1], 0, s, 0, [0, 1, y, 0], G(st), h, k); if (s > 0) { E.t(o2, o2 + 2, o2 + 1); E.t(o2, o2 + 3, o2 + 2); } else { E.t(o2, o2 + 1, o2 + 2); E.t(o2, o2 + 2, o2 + 3); } }
  }
}
/** Une lucarne sur un pan qui descend vers la rue : sa façade, ses deux joues, et son toit, à deux pans ou plat. w : sa demi-largeur. */
function lucarne(E, { x, z, nx, nz, y, pente, fondMax, w, plat, mt, toit, graine, archi, genre }) {
  const rec = min(0.26, 0.22 / pente + 0.06), y0 = y + pente * rec - 0.05, y1 = y0 + 1.28, y2 = y1 + (plat ? 0.07 : 0.42), fond = min(fondMax, (y1 - y) / pente), fF = min(fondMax, (y2 - y) / pente); if (fond < rec + 0.12) return;
  const tx = -nz, tz = nx, q = (u, d) => [x + tx * u - nx * d, z + tz * u - nz * d], g = [mt, S.LUCARNE, graine, 0], h = [w > 0.9 ? 2 : 1, 1, 0, 0], k = [archi, 0, 0, 0], f = [0, 2 * w, y1, 0], F = [q(-w, rec), q(w, rec)], G = [q(-w, fond), q(w, fond)], M = q(0, rec), N = q(0, fF);
  if (plat) E.pan(F[0], F[1], y0, y1, y1, [nx, nz], 0, f, g, h, k); else { E.pan(F[0], M, y0, y1, y2, [nx, nz], 0, f, g, h, k); E.pan(M, F[1], y0, y2, y1, [nx, nz], w, f, g, h, k); }
  for (const s of [0, 1]) { const m = s ? 1 : -1, j = [mt, S.ZINC, graine, 0], fj = [0, 1, y1, 0], o = E.v(F[s][0], y0, F[s][1], tx * m, 0, tz * m, fj, j, h, k); E.v(F[s][0], y1, F[s][1], tx * m, 0, tz * m, fj, j, h, k); E.v(G[s][0], y1, G[s][1], tx * m, 0, tz * m, fj, j, h, k); if (s) E.t(o, o + 1, o + 2); else E.t(o, o + 2, o + 1);
    if (!plat) { const D = [q(m * (w + 0.12), rec - 0.14), q(0, rec - 0.14), N, q(m * (w + 0.12), fond)], Y = [y1 - 0.06, y2, y2, y1 - 0.06], I = new Map(D.map((p, i) => [p, Y[i]])); E.plan(D, (p) => I.get(p), [0, 0, y1, 0], [toit, 1, graine, genre]); } }
  if (plat) { const c = [q(-w - 0.1, rec - 0.14), q(w + 0.1, rec - 0.14), q(w + 0.1, fF), q(-w - 0.1, fF)], j = [mt, S.ZINC, graine, 0], o = E.n; for (const p of c) E.v(p[0], y2, p[1], 0, 1, 0, [0, 1, y2, 0], j, h, k); E.t(o, o + 2, o + 1); E.t(o, o + 3, o + 2); E.pan(c[0], c[1], y1, y2, y2, [nx, nz], 0, [0, 1, y2, 0], j, h, k); }
}
/** Une fenêtre de toit, posée sur le pan. */
function velux(E, { x, z, nx, nz, y, pente, d, mt, graine }) {
  const l = hypot(1, pente), c = 1 / l, s = pente / l, tx = -nz, tz = nx, n = [nx * s, c, nz * s], q = (u, e) => { const r = d + e * c; return [x + tx * u - nx * r + n[0] * 0.05, y + r * pente + n[1] * 0.05, z + tz * u - nz * r + n[2] * 0.05]; }, g = [mt, S.VELUX, graine, 0], o = E.n;
  for (const [u, e] of [[-0.39, 0], [-0.39, 0.98], [0.39, 0.98], [0.39, 0]]) E.v(...q(u, e), ...n, [u + 0.39, 1 + e, y, 0], g, RIEN); E.t(o, o + 1, o + 2); E.t(o, o + 2, o + 3);
}
/** Le toit d'une maison du Nord : lucarnes, fenêtres de toit, souches et mitrons. */
function coiffer(E, q) {
  const { b, T, murs } = q, toit = vetir(b, T, q.graine).g[0], mt = b.mur + 4 * (b.teinte ?? 0), a = b.alea; if (!q.maison || b.h < 3.6) return; const comble = b.h + T.f * 0.93;
  for (const m of murs) if (m.rue && m.principal && T.sorte && T.sorte !== 2) {
    const pente = T.sorte === 3 ? (T.f * 0.93) / T.dec : T.f / T.dem, vers = T.sorte === 3 ? 1 : abs(m.nx * -T.uz + m.nz * T.ux); if (vers < 0.95 || pente < 0.55 || T.f < 1.6) continue; const fondMax = T.sorte === 3 ? T.dec + 0.9 : T.dem * 0.96;
    for (const o of m.lots) { const A = ARCHIS[o.archi], n = o.l < 2.4 ? 0 : min(A.lucarne, o.l > 4.4 ? 2 : 1), p = (u) => ({ x: m.A[0] - m.nz * (o.u0 + u), z: m.A[1] + m.nx * (o.u0 + u), nx: m.nx, nz: m.nz, y: m.H, pente, mt, toit, graine: o.graine }), plat = (o.archi & 3) > 0, large = plat && n === 1 && o.l > 4 && (o.archi & 12) === 0;
      if (n && (T.sorte === 3 || pente > 0.8)) for (let i = 0; i < n; i++) lucarne(E, { ...p(n === 1 ? o.l / 2 : o.l * (i ? 0.73 : 0.27)), fondMax, w: large ? 1.15 : 0.56, plat, archi: o.archi, genre: b.genre }); else if (hz(o.graine / 255, 21) < 0.6) for (let i = 0; i < (o.l > 4.6 && hz(o.graine / 255, 22) < 0.45 ? 2 : 1); i++) { const h = T.sorte === 3 ? max(0.1, (T.dec * hypot(1, pente) - 1.1) * 0.5) : 0.9; velux(E, { ...p(o.l * (i ? 0.7 : 0.32)), d: h / hypot(1, pente) }); } }
  }
  // les souches, à cheval sur les murs mitoyens
  for (const m of murs) { if (!m.mitoyen || m.L < 4 || hz(a, 30 + m.k) > 0.42) continue; const u = m.L * (0.32 + 0.3 * hz(a, 40 + m.k)), ux = -m.nz, uz = m.nx, x = m.A[0] + ux * u - m.nx * 0.26, z = m.A[1] + uz * u - m.nz * 0.26, y = T.sorte === 3 ? comble : T.haut([x, z]), y1 = max(y + 0.55, (T.sorte === 1 ? b.h + T.f : y) + 0.35 + hz(a, 13) * 0.5), n = 1 + floor(hz(a, 14 + m.k) * 2.6), w = 0.18 + n * 0.17;
    E.tour(x, z, ux, uz, w, 0.24, y - 0.7, y1, [mt, S.SOUCHE, q.graine, 0], RIEN, { dessus: [mt, S.SOUCHE, q.graine, 0] }); for (let i = 0; i < n; i++) { const e = (i - (n - 1) / 2) * 0.34; E.tour(x + ux * e, z + uz * e, ux, uz, 0.10, 0.10, y1, y1 + 0.34, [mt, S.MITRON, q.graine, 0], RIEN, { dessus: [mt, S.MITRON, q.graine, 0] }); } }
}
const FERME = { [CLOTURE.MUR]: [S.MURET, 0.11], [CLOTURE.HAIE]: [S.HAIE, 0.34], [CLOTURE.PALISSADE]: [S.PLAQUES, 0.05], [CLOTURE.PORTAIL]: [S.PORTAIL, 0.035] };
/** Un segment de clôture : deux faces, un dessus, deux bouts. q : { t, h, a: [x, z], b: [x, z], u (depuis son début), l (sa longueur entière), graine }. */
function dresser(E, { t, h, a, b, u, l, graine }) {
  const [style, e] = FERME[t], L = hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return; const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, nx = tz, nz = -tx, p = (q, s) => [q[0] + nx * e * s, q[1] + nz * e * s], g = [0, style, graine, 0], f = [0, max(l, 0.1), h, 0], A = p(a, 1), B = p(b, 1), C = p(b, -1), D = p(a, -1), j = t === CLOTURE.PORTAIL ? 0.06 : 0;
  E.pan(A, B, j, h, h, [nx, nz], u, f, g, RIEN); E.pan(C, D, j, h, h, [-nx, -nz], u, f, g, RIEN); E.pan(D, A, j, h, h, [-tx, -tz], u, f, g, RIEN); E.pan(B, C, j, h, h, [tx, tz], u, f, g, RIEN);
  const o = E.n; for (const [q, w] of [[A, u], [B, u + L], [C, u + L], [D, u]]) E.v(q[0], h, q[1], 0, 1, 0, [w, f[1], h, 0], g, RIEN); E.t(o, o + 2, o + 1); E.t(o, o + 3, o + 2);
}
/** Les reliefs d'une ville du Nord, autour du joueur : un maillage par carré de côté pas, cousu quand on approche, défait quand on s'éloigne. libre(x, z) : faux devant une porte où l'on entre. */
export class Reliefs {
  constructor({ bats, clotures = [], ctx, mat, groupe, rayon, pas = 80, libre = () => true }) {
    Object.assign(this, { ctx, mat, groupe, rayon, pas, libre }); this.cases = new Map(); this.faits = new Map(); const c = (x, z) => { const k = `${floor(x / pas)},${floor(z / pas)}`; let l = this.cases.get(k); if (!l) this.cases.set(k, (l = { x: (floor(x / pas) + 0.5) * pas, z: (floor(z / pas) + 0.5) * pas, bats: [], murs: [] })); return l; };
    for (const b of bats) if (!b.monument) c(b.p[0], b.p[1]).bats.push(b);
    for (const q of clotures) { if (!FERME[q.t] || q.h < 0.2) continue; const g = hache(round(q.p[0] * 3), round(q.p[1] * 3)) & 255; let l = 0, u = 0; for (let k = 2; k < q.p.length; k += 2) l += hypot(q.p[k] - q.p[k - 2], q.p[k + 1] - q.p[k - 1]); for (let k = 2; k < q.p.length; k += 2) { const a = [q.p[k - 2], q.p[k - 1]], b = [q.p[k], q.p[k + 1]]; c((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).murs.push({ t: q.t, h: q.h, a, b, u, l, graine: g }); u += hypot(b[0] - a[0], b[1] - a[1]); } }
  }
  coudre(q) {
    const E = new Etoffe(1024); for (const b of q.bats) { const e = etudier(b, this.ctx); for (const m of e.murs) if (m.rue && !m.mitoyen) for (const o of m.lots) if (o.style === S.MAISON) habiller(E, e, m, o, this.libre); coiffer(E, e); } for (const s of q.murs) dresser(E, s);
    if (!E.m) return null; const g = E.geometrie(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'reliefs'; return m;
  }
  /** (x, z) dans le repère de la ville. Un carré par appel (tous, avec force). */
  maj(x, z, force = false) {
    const R = this.rayon + this.pas * 0.5; let pres = null, d0 = Infinity; const a0 = floor((x - R) / this.pas), a1 = floor((x + R) / this.pas), b0 = floor((z - R) / this.pas), b1 = floor((z + R) / this.pas);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = `${a},${b}`, q = this.cases.get(k); if (!q || this.faits.has(k)) continue; const d = hypot(q.x - x, q.z - z); if (d > R) continue; if (force) this.poser(k, q); else if (d < d0) { d0 = d; pres = k; } }
    if (pres) this.poser(pres, this.cases.get(pres)); else for (const [k, m] of this.faits) { const q = this.cases.get(k); if (hypot(q.x - x, q.z - z) > R + this.pas) { if (m) { this.groupe.remove(m); m.geometry.dispose(); } this.faits.delete(k); break; } }
  }
  poser(k, q) { const m = this.coudre(q); this.faits.set(k, m); if (m) this.groupe.add(m); }
  voir(oui) { for (const m of this.faits.values()) if (m) m.visible = oui; }
  liberer() { for (const m of this.faits.values()) if (m) { this.groupe.remove(m); m.geometry.dispose(); } this.faits.clear(); }
}
