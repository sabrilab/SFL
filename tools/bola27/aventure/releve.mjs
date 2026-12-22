// Le relevé des géomètres, posé sur une ville du mode histoire (22/12/2026, Bola : « on va se concentrer sur la ville de
// Roubaix. Je veux vraiment que tu me la cartographies […] tu regardes la gueule du bâtiment, les façades »).
//
// donnees.py écrit la ville d'après la carte de l'IGN (BOL1). Ce script la reprend et y ajoute ce que la Métropole (MEL) et la
// Ville de Roubaix publient, mètre par mètre, sous Licence Ouverte 2.0 (data.lillemetropole.fr) :
//   RTGE, le relevé topographique : bordures, façades, portes, murs, clôtures, haies ; lampadaires, potelets, feux, panneaux… ;
//   les îlots et les places de parking (OCSMEL), les arbres et leur essence, les passages piétons, les commerces.
// Et le relief au laser de l'IGN (LiDAR HD) : la hauteur des toits, leur pente, la taille des arbres.
//
//   node tools/bola27/aventure/releve.mjs roubaix --cache /tmp/geo [--rues]        (après donnees.py ; --rues refait la chaussée)
//
// Le fichier rendu (BOL2) est décrit en tête de src/lib/jeu/aventure/geo.js, lireVille.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { VILLES, OBJET, CLOTURE, lireVille, rectangle, dedans } from '../../../src/lib/jeu/aventure/geo.js';
import { teinteToit } from '../../../src/lib/jeu/aventure/gouts.js';

const ICI = dirname(fileURLToPath(import.meta.url)), SORTIE = join(ICI, '../../../public/jeu/aventure'), KY = 111240;
const [nom, ...args] = process.argv.slice(2), CACHE = args.includes('--cache') ? args[args.indexOf('--cache') + 1] : '/tmp/geo';
const V = VILLES[nom], D = V.demi, t0 = Date.now(), dit = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), ...a);
const loc = ([lon, lat]) => [(lon - V.lon) * V.kx, -(lat - V.lat) * KY];

// ───────────────────────────────────────────────────────────────── les couches de la Métropole
const WFS = 'https://data.lillemetropole.fr/geoserver/ows?service=WFS&version=2.0.0&request=GetFeature&srsName=CRS:84&outputFormat=application/json';
/** Une couche entière autour de la ville, par morceaux de n objets, gardée en cache. */
function couche(cle, type, n) {
  const dir = join(CACHE, 'mel'), m = 90, b = [V.lon - (D + m) / V.kx, V.lat - (D + m) / KY, V.lon + (D + m) / V.kx, V.lat + (D + m) / KY].map((v) => v.toFixed(5)); mkdirSync(dir, { recursive: true }); const l = [];
  for (let i = 0; ; i += n) {
    const f = join(dir, `${cle}-${i}.json`);
    if (!existsSync(f)) { if (i && readdirSync(dir).some((q) => q.startsWith(`${cle}-`)) && l.length < i) break; execFileSync('curl', ['-s', '-f', '--retry', '3', '-m', '150', '--compressed', `${WFS}&typeNames=${type}&count=${n}&startIndex=${i}&bbox=${b.join(',')},urn:ogc:def:crs:OGC:1.3:CRS84`, '-o', f]); }
    const q = JSON.parse(readFileSync(f, 'utf8')).features; l.push(...q); if (q.length < n) break;
  }
  return l;
}
const lignesDe = (g) => (g.type.startsWith('Multi') ? g.coordinates : [g.coordinates]).map((l) => l.map(loc));
const anneauxDe = (g) => (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]).map((p) => p.map((r) => r.map(loc)));

// ───────────────────────────────────────────────────────────────── la chaussée : une image à 25 cm, inondée depuis l'axe des rues
const E = 4, N = Math.round(2 * D * E), W = N; // pixels par mètre, côté
const px = (v) => Math.floor((v + D) * E);
/** Remplit des anneaux (règle du pair et de l'impair) : f(indice du premier pixel, indice du dernier). */
function remplir(anneaux, f) {
  let z0 = Infinity, z1 = -Infinity; for (const r of anneaux) for (const q of r) { z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  for (let j = Math.max(0, px(z0)); j <= Math.min(N - 1, px(z1)); j++) {
    const z = (j + 0.5) / E - D, X = [];
    for (const r of anneaux) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const [xa, za] = r[k], [xb, zb] = r[i]; if ((za > z) !== (zb > z)) X.push(xa + ((xb - xa) * (z - za)) / (zb - za)); }
    X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) { const a = Math.max(0, Math.ceil((X[i] + D) * E - 0.5)), b = Math.min(N - 1, Math.floor((X[i + 1] + D) * E - 0.5)); if (b >= a) f(j * W + a, j * W + b); }
  }
}
/** Chaque pixel à moins de R mètres du segment : f(indice, distance). */
function ruban(ax, az, bx, bz, R, f) {
  const ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz || 1e-9, i0 = Math.max(0, px(Math.min(ax, bx) - R)), i1 = Math.min(N - 1, px(Math.max(ax, bx) + R)), j0 = Math.max(0, px(Math.min(az, bz) - R)), j1 = Math.min(N - 1, px(Math.max(az, bz) + R));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + 0.5) / E - D - ax, z = (j + 0.5) / E - D - az, t = Math.max(0, Math.min(1, (x * ux + z * uz) / l2)), d = Math.hypot(x - ux * t, z - uz * t); if (d <= R) f(j * W + i, d); }
}
const trait = (l, R, f) => { for (let k = 1; k < l.length; k++) ruban(...l[k - 1], ...l[k], R, f); };
const pastille = (x, z, R, f) => ruban(x, z, x, z, R, f);

function chaussee(points, lignes, sols, routes) {
  const M = new Uint8Array(N * N), B = new Uint8Array(N * N).fill(255); // M : 0 à prendre, 1 chaussée, 2 trottoir, 9 hors de la rue ; B : la distance à la bordure (64 pas par mètre… 255 : loin)
  for (const [t, p] of sols) if (t === 'IL' || t === 'PHILOT') remplir(p, (a, b) => M.fill(9, a, b + 1));
  dit('îlots');
  const PAS = 80; for (const [t, l] of lignes) if (t === 'BO' || t === 'BR' || t === 'CA' || t === 'BH' || t === 'BOB') trait(l, 3, (i, d) => { const v = d * PAS; if (v < B[i]) B[i] = v; });
  // une file de potelets vaut une bordure : on les relie d'un voisin à l'autre
  const POTELETS = new Set(['HID', 'HN5', 'HN6', 'HIF', 'HVP']), pots = points.filter((q) => POTELETS.has(q.t)), cases = new Map(), cle = (a, b) => a * 8192 + b, files0 = [];
  for (const q of pots) { const k = cle(Math.floor((q.x + D) / 3), Math.floor((q.z + D) / 3)); if (!cases.has(k)) cases.set(k, []); cases.get(k).push(q); }
  for (const q of pots) { const a = Math.floor((q.x + D) / 3), b = Math.floor((q.z + D) / 3), l = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of cases.get(cle(a + i, b + j)) ?? []) { const d = Math.hypot(o.x - q.x, o.z - q.z); if (o !== q && d < 2.8) l.push([d, o]); } l.sort((u, v) => u[0] - v[0]); for (const [, o] of l.slice(0, 2)) files0.push([[q.x, q.z], [o.x, o.z]]); }
  for (const l of files0) trait(l, 3, (i, d) => { const v = (d + 0.12) * PAS; if (v < B[i]) B[i] = v; });
  dit('bordures');
  // les graines : l'axe des rues où l'on roule ; le long des façades et sous tout ce qui se plante sur un trottoir
  const files = Array.from({ length: 256 }, () => []), semer = (i, v) => { if (M[i] === 0) { M[i] = v; files[255 - B[i]].push(i); } };
  for (const [t, l] of lignes) if (t === 'FA' || t === 'PO' || t === 'CL' || t === 'HA' || t.startsWith('MU')) trait(l, 0.5, (i) => semer(i, 2));
  const DEBOUT = new Set(['HID', 'HN5', 'HN6', 'HIF', 'HL9', 'HL8', 'HL5', 'HVG', 'HVH', 'HVY', 'HS8', 'HS7', 'HV4', 'HVN', 'HW6', 'HU1', 'HE2', 'HVP', 'HN2', 'HSD']);
  for (const q of points) if (DEBOUT.has(q.t)) pastille(q.x, q.z, 0.35, (i) => semer(i, 2));
  for (const l of files0) trait(l, 0.3, (i) => semer(i, 2));
  for (const r of routes) if (r.roule) trait(r.l, Math.min(1.1, r.w * 0.2), (i) => { if (B[i] > 40) semer(i, 1); });
  dit('graines');
  // l'inondation : on avance d'abord loin des bordures, on ne les touche qu'à la fin (une bordure interrompue ne fuit pas)
  for (let n = 0; n < 256; n++) { const f = files[n]; for (let k = 0; k < f.length; k++) { const i = f[k], v = M[i], x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) { if (j < 0 || j >= M.length || M[j]) continue; M[j] = v; const p = 255 - B[j]; if (p <= n) f.push(j); else files[p].push(j); } } files[n] = null; }
  dit('inondation');
  // là où aucune bordure ne la guide, la limite est lissée ; ailleurs elle reste au centimètre
  const R = 5; for (let tour = 0; tour < 3; tour++) {
    const flips = []; for (let j = R; j < N - R; j++) for (let i = R; i < N - R; i++) { const o = j * W + i; if (B[o] < 26 || M[o] > 2 || (M[o] === M[o - 1] && M[o] === M[o + 1] && M[o] === M[o - W] && M[o] === M[o + W])) continue; let n = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) n += M[o + b * W + a] === 1 ? 1 : -1; if (n > 6 !== (M[o] === 1) && Math.abs(n) > 6) flips.push(o); }
    for (const o of flips) M[o] = M[o] === 1 ? 2 : 1; if (!flips.length) break;
  }
  dit('lissage'); return M;
}

/** Le tour de la chaussée : des anneaux (m), lissés au dixième de pixel, puis simplifiés à eps près. Les miettes sont laissées. */
function contours(M, eps = 0.13, mini = 5) {
  // un flou léger (3 × 3, deux fois) ne se calcule qu'au bord
  const v = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? 0 : M[j * W + i] === 1 ? 1 : 0), P = [1, 4, 6, 4, 1], F = new Map();
  const flou = (i, j) => { const k = (j + 4) * (N + 8) + i + 4; let r = F.get(k); if (r === undefined) { r = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) r += P[a + 2] * P[b + 2] * v(i + a, j + b); r = r / 256 - 0.5; F.set(k, r); } return r; };
  // les carrés de la marche : chaque côté coupé a son numéro (deux par pixel), chaque segment (ux, uz) a la chaussée du côté (-uz, ux)
  const suite = new Map(), P2 = new Map(), cle = (i, j, s) => ((j + 2) * (N + 4) + i + 2) * 2 + s;
  const pt = (i, j, s) => { const k = cle(i, j, s); if (!P2.has(k)) { const a = flou(i, j), b = s ? flou(i, j + 1) : flou(i + 1, j), t = a / (a - b); P2.set(k, s ? [i + 0.5, j + 0.5 + t] : [i + 0.5 + t, j + 0.5]); } return k; };
  for (let j = -1; j < N; j++) for (let i = -1; i < N; i++) {
    if (i > 2 && j > 2 && i < N - 4 && j < N - 4) { const o = j * W + i, a = M[o] === 1; if ((M[o - 2 * W - 2] === 1) === a && (M[o - 2 * W + 3] === 1) === a && (M[o + 3 * W - 2] === 1) === a && (M[o + 3 * W + 3] === 1) === a && (M[o + 1] === 1) === a && (M[o + W] === 1) === a && (M[o - W] === 1) === a && (M[o + 2 * W + 1] === 1) === a && (M[o - 1] === 1) === a && (M[o + 2] === 1) === a) continue; }
    const c = (flou(i, j) > 0 ? 1 : 0) | (flou(i + 1, j) > 0 ? 2 : 0) | (flou(i + 1, j + 1) > 0 ? 4 : 0) | (flou(i, j + 1) > 0 ? 8 : 0); if (c === 0 || c === 15) continue;
    const h = () => pt(i, j, 0), b = () => pt(i, j + 1, 0), g = () => pt(i, j, 1), d = () => pt(i + 1, j, 1), va = (p, q) => suite.set(p, q);
    if (c === 1) va(h(), g()); else if (c === 2) va(d(), h()); else if (c === 3) va(d(), g()); else if (c === 4) va(b(), d()); else if (c === 5) { va(h(), g()); va(b(), d()); } else if (c === 6) va(b(), h()); else if (c === 7) va(b(), g()); else if (c === 8) va(g(), b()); else if (c === 9) va(h(), b()); else if (c === 10) { va(d(), h()); va(g(), b()); } else if (c === 11) va(d(), b()); else if (c === 12) va(g(), d()); else if (c === 13) va(h(), d()); else if (c === 14) va(g(), h());
  }
  const vus = new Set(), R = []; let brut = 0;
  for (const debut of suite.keys()) { if (vus.has(debut)) continue; const r = []; let k = debut; while (k !== undefined && !vus.has(k)) { vus.add(k); const [x, z] = P2.get(k); r.push([x / E - D, z / E - D]); k = suite.get(k); } if (k !== debut || r.length < 8) continue; brut += r.length; let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; if (Math.abs(s) / 2 < mini) continue; R.push(simplifierAnneau(r, eps)); }
  dit(R.length, 'anneaux', brut, 'points bruts,', R.reduce((s, r) => s + r.length, 0), 'gardés'); return R;
}
function simplifier(p, eps) {
  const garde = new Uint8Array(p.length), pile = [[0, p.length - 1]]; garde[0] = garde[p.length - 1] = 1;
  while (pile.length) { const [a, b] = pile.pop(), [ax, az] = p[a], dx = p[b][0] - ax, dz = p[b][1] - az, l = Math.hypot(dx, dz); let m = 0, k = 0; for (let i = a + 1; i < b; i++) { const d = l > 1e-6 ? Math.abs((p[i][0] - ax) * dz - (p[i][1] - az) * dx) / l : Math.hypot(p[i][0] - ax, p[i][1] - az); if (d > m) { m = d; k = i; } } if (m > eps) { garde[k] = 1; pile.push([a, k], [k, b]); } }
  return p.filter((_, i) => garde[i]);
}
function simplifierAnneau(p, eps) { let k = 0, m = 0; p.forEach((q, i) => { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (d > m) { m = d; k = i; } }); return [...simplifier(p.slice(0, k + 1), eps).slice(0, -1), ...simplifier([...p.slice(k), p[0]], eps).slice(0, -1)]; }

// ───────────────────────────────────────────────────────────────── lire
function lire() {
  const xz = (g) => loc(g.type === 'Point' ? g.coordinates : g.coordinates[0]);
  const points = couche('point', 'mel_espacepublic:ta_rtge_point_consultation', 20000).map((g) => { const [x, z] = xz(g.geometry), P = g.properties; return { t: P.code_type, x, z, o: P.orientation, a: P.longueur, b: P.largeur }; });
  const lignes = couche('ligne', 'mel_espacepublic:ta_rtge_lineaire_consultation', 15000).flatMap((g) => lignesDe(g.geometry).map((l) => [g.properties.code_type, l]));
  const sols = couche('sol', 'mel_espacepublic:ocsmel_consultation', 5000).flatMap((g) => anneauxDe(g.geometry).map((p) => [g.properties.code_type, p]));
  const arbres = couche('arbres', 'ville_roubaix:arbres__roubaix_2', 6000).map((g) => { const [x, z] = xz(g.geometry), P = g.properties; return { x, z, genre: P.genre ?? '', espece: P.espece ?? '', age: (P.stade_ontogenique ?? '')[0] ?? '' }; });
  const passages = couche('pieton', 'ville_roubaix:passage_pieton__roubaix_1', 2000).map((g) => { const [x, z] = xz(g.geometry); return { x, z }; });
  const routes = JSON.parse(readFileSync(join(CACHE, 'cache2', `${nom}-troncon_de_route.json`), 'utf8')).filter((g) => g.properties.etat_de_l_objet === 'En service' && !g.properties.fictif).flatMap((g) => { const P = g.properties; return lignesDe(g.geometry).map((l) => ({ l, w: P.largeur_de_chaussee || 5, nature: P.nature, acces: P.acces_vehicule_leger, sol: String(P.position_par_rapport_au_sol ?? '0'), roule: !['Chemin', 'Sentier', 'Escalier', 'Piste cyclable'].includes(P.nature) && P.acces_vehicule_leger !== 'Physiquement impossible' && ['0', '1'].includes(String(P.position_par_rapport_au_sol ?? '0')) })); });
  const commerces = couche('commerce', 'ville_roubaix:commerces__roubaix_1', 2000).map((g) => { const [x, z] = xz(g.geometry), P = g.properties; return { x, z, nom: (P.enseigne ?? '').toUpperCase(), vide: P.etat === 'Vacant', cci: P.activite_regroupe_cci }; });
  const cheminees = couche('cheminee', 'ville_roubaix:cheminee_dusine_1', 100).map((g) => { const [x, z] = xz(g.geometry); return { x, z, nom: g.properties.nom ?? '' }; });
  dit(points.length, 'points', lignes.length, 'lignes', sols.length, 'surfaces', arbres.length, 'arbres', routes.length, 'routes');
  return { points, lignes, sols, arbres, passages, routes, commerces, cheminees };
}

// ───────────────────────────────────────────────────────────────── l'IGN : le relief au laser et la photo aérienne, par tuiles
/** n × n tuiles de p pixels d'une couche de l'IGN, dans le cache (lidar/). */
function tuiles(cle, couche, n, p, format, ext) {
  const dir = join(CACHE, 'lidar'); mkdirSync(dir, { recursive: true });
  return Array.from({ length: n * n }, (_, k) => {
    const i = k % n, j = (k / n) | 0, f = join(dir, `${cle}-${i}-${j}.${ext}`); if (existsSync(f)) return f; const x0 = -D + (2 * D * i) / n, x1 = -D + (2 * D * (i + 1)) / n, z0 = -D + (2 * D * j) / n, z1 = -D + (2 * D * (j + 1)) / n;
    const q = new URLSearchParams({ SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', LAYERS: couche, STYLES: '', CRS: 'EPSG:4326', BBOX: `${V.lat - z1 / KY},${V.lon + x0 / V.kx},${V.lat - z0 / KY},${V.lon + x1 / V.kx}`, WIDTH: p, HEIGHT: p, FORMAT: format }); execFileSync('curl', ['-s', '-f', '--retry', '3', '-m', '150', `https://data.geopf.fr/wms-r/wms?${q}`, '-o', f]); return f;
  });
}
const COUCHE = (c) => `IGNF_LIDAR-HD_${c}_ELEVATION.ELEVATIONGRIDCOVERAGE.WGS84G`, LIDAR = {}; for (const [c, n, p] of [['MNS', 4, 1775], ['MNT', 2, 888]]) LIDAR[c] = { n, p, t: tuiles(c, COUCHE(c), n, p, 'image/x-bil;bits=32', 'bil').map((f) => { const b = readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }) };
function lidar(c, x, z) { const { n, p, t } = LIDAR[c], T = n * p, i = Math.floor(((x + D) / (2 * D)) * T), j = Math.floor(((z + D) / (2 * D)) * T); if (i < 0 || j < 0 || i >= T || j >= T) return NaN; const v = t[((j / p) | 0) * n + ((i / p) | 0)][(j % p) * p + (i % p)]; return v > -50 && v < 400 ? v : NaN; }
const sursol = (x, z) => lidar('MNS', x, z) - lidar('MNT', x, z), mediane = (l) => { l = l.filter((v) => !Number.isNaN(v)).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : NaN; };

// ───────────────────────────────────────────────────────────────── chercher ce qui est le plus près
/** Une grille de segments ([ax, az, bx, bz, …]) : le plus proche de (x, z), à R mètres au plus. */
class Grille {
  constructor(pas = 6) { this.pas = pas; this.c = new Map(); }
  mettre(ax, az, bx, bz, q) { const p = this.pas, s = { ax, az, bx, bz, q }; for (let a = Math.floor(Math.min(ax, bx) / p); a <= Math.floor(Math.max(ax, bx) / p); a++) for (let b = Math.floor(Math.min(az, bz) / p); b <= Math.floor(Math.max(az, bz) / p); b++) { const k = a * 65536 + b; if (!this.c.has(k)) this.c.set(k, []); this.c.get(k).push(s); } }
  *autour(x, z, R) { const p = this.pas, vus = new Set(); for (let a = Math.floor((x - R) / p); a <= Math.floor((x + R) / p); a++) for (let b = Math.floor((z - R) / p); b <= Math.floor((z + R) / p); b++) for (const s of this.c.get(a * 65536 + b) ?? []) if (!vus.has(s)) { vus.add(s); yield s; } }
  pres(x, z, R, bon = null) {
    let m = R, r = null; for (const s of this.autour(x, z, R)) { const ux = s.bx - s.ax, uz = s.bz - s.az, l2 = ux * ux + uz * uz || 1e-9, t = Math.max(0, Math.min(1, ((x - s.ax) * ux + (z - s.az) * uz) / l2)), cx = s.ax + ux * t, cz = s.az + uz * t, d = Math.hypot(x - cx, z - cz); if (d < m && (!bon || bon(s, d))) { m = d; const l = Math.sqrt(l2); r = { d, x: cx, z: cz, ux: ux / l, uz: uz / l, t: t * l, l, q: s.q, s }; } } return r;
  }
}

// ───────────────────────────────────────────────────────────────── les arbres
/** Les essences de Roubaix, rangées par silhouette (ville.js les habille) : 0 on ne sait pas, 1 platane, 2 érable, 3 tilleul, 4 bouleau, 5 chêne, 6 charme et hêtre, 7 fruitiers, 8 feuilles composées, 9 grand conifère, 10 persistant bas, 11 peuplier et saule, 12 feuillage d'or. */
const GENRES = { 1: 'Platanus', 2: 'Acer Liriodendron', 3: 'Tilia Morus Catalpa Paulownia Corylus', 4: 'Betula Alnus', 5: 'Quercus Castanea Nothofagus', 6: 'Carpinus Fagus Ostrya Zelkova Ulmus Celtis', 7: 'Prunus Pyrus Malus Amelanchier Crataegus Sorbus Cornus Magnolia Cercis Mespilus Laburnum Euonymus', 8: 'Aesculus Fraxinus Robinia Gleditsia Sophora Juglans Koelreuteria Ailanthus Pterocarya Gymnocladus Cladastris', 9: 'Pinus Picea Abies Cedrus Pseudotsuga Metasequoia Sequoiadendron Sequoia Larix Taxodium Tsuga Cryptomeria', 10: 'Taxus Ilex Thuja Chamaecyparis Cupressus Juniperus Calocedrus', 11: 'Populus Salix', 12: 'Ginkgo Liquidambar Parrotia Cercidiphyllum' };
const essence = (g) => { const q = g.split(' ')[0]; for (const [k, l] of Object.entries(GENRES)) if (q && l.split(' ').includes(q)) return +k; return 0; };
/** Les arbres : ceux de l'inventaire et du relevé, à leur place ; ceux des jardins, vus par le laser. Leur hauteur et leur couronne viennent du laser. */
function boiser({ arbres, points }, dansBat, M) {
  const L = [], G = new Map(), k5 = (x, z) => Math.floor((x + D) / 5) * 4096 + Math.floor((z + D) / 5), pres = (x, z, r) => { const a = Math.floor((x + D) / 5), b = Math.floor((z + D) / 5); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (const q of G.get((a + i) * 4096 + b + j) ?? []) if (Math.hypot(q.x - x, q.z - z) < r) return q; return null; };
  const poser = (q) => { L.push(q); const k = k5(q.x, q.z); if (!G.has(k)) G.set(k, []); G.get(k).push(q); };
  /** Au laser, autour d'un tronc : la cime la plus haute à r mètres, puis jusqu'où la couronne descend, dans seize directions. */
  const mesurer = (x, z, r) => {
    let h = 0; for (let b = -r; b <= r; b += 0.5) for (let a = -r; a <= r; a += 0.5) if (a * a + b * b <= r * r && !dansBat(x + a, z + b)) { const v = sursol(x + a, z + b); if (v > h && v < 38) h = v; } if (h < 2) return { h, r: 0 };
    const l = []; for (let k = 0; k < 16; k++) { const c = Math.cos(k * 0.3927), s = Math.sin(k * 0.3927); let d = 0.5, bas = h; for (; d < 9; d += 0.5) { const v = sursol(x + c * d, z + s * d); if (!(v > h * 0.38) || v > bas + 1.6 || dansBat(x + c * d, z + s * d)) break; bas = Math.min(bas, v); } l.push(d - 0.25); } l.sort((a, b) => a - b); return { h, r: l[8] };
  };
  const dedansVille = (q) => Math.abs(q.x) < D && Math.abs(q.z) < D, jeune = (q) => { q.h = 3.6 + (Math.abs(q.x * 7.3 + q.z * 3.1) % 1.6); q.r = q.h * 0.24; };
  for (const a of arbres) { if (!dedansVille(a) || dansBat(a.x, a.z) || pres(a.x, a.z, 0.8)) continue; const m = mesurer(a.x, a.z, 1.6), q = { x: a.x, z: a.z, g: essence(a.genre), ...m }; if (q.h < 2.4) jeune(q); poser(q); }
  const n0 = L.length; for (const p of points) if (['HVG', 'HVH', 'HVY'].includes(p.t) && dedansVille(p) && !dansBat(p.x, p.z) && !pres(p.x, p.z, 2.4)) { const m = mesurer(p.x, p.z, 1.6), q = { x: p.x, z: p.z, g: 0, ...m }; if (q.h < 2.4) { if (q.h > 1.2) continue; jeune(q); } poser(q); }
  const n1 = L.length, H = []; // le reste : les cimes, de la plus haute à la plus basse
  for (let z = -D + 2; z < D - 2; z += 1) for (let x = -D + 2; x < D - 2; x += 1) { const v = sursol(x, z); if (!(v > 3.2 && v < 34)) continue; let haut = true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (sursol(x + a, z + b) > v) { haut = false; break; } if (!haut) continue; if ([[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([a, b]) => dansBat(x + a, z + b))) continue; H.push([v, x, z]); }
  H.sort((a, b) => b[0] - a[0]); for (const [v, x, z] of H) { if (M[px(z) * W + px(x)] === 1) continue; const e = Math.max(2.6, Math.min(7, v * 0.42)); if (pres(x, z, e)) continue; let mur = false; for (let k = 0; k < 12 && !mur; k++) for (const d of [1.2, 2, 2.8]) { const X = x + Math.cos(k * 0.5236) * d, Z = z + Math.sin(k * 0.5236) * d; if (dansBat(X, Z) && sursol(X, Z) > v - 1.6) { mur = true; break; } } if (mur) continue; // (un bout de toit qui dépasse de la carte n'est pas un arbre)
    const m = mesurer(x, z, 1); if (m.r < 0.9 || m.r > 8.5 || m.r < v * 0.13) continue; // (un arbre n'est pas lisse : ses hauteurs se dispersent, celles d'un toit s'alignent)
    const l = []; for (let k = 0; k < 12; k++) l.push(sursol(x + Math.cos(k) * m.r * 0.6, z + Math.sin(k) * m.r * 0.6)); const moy = l.reduce((a, b) => a + b, 0) / 12, ec = Math.sqrt(l.reduce((a, b) => a + (b - moy) ** 2, 0) / 12); if (!(ec > 0.28)) continue; poser({ x, z, g: 0, ...m, jardin: true }); }
  dit(L.length, 'arbres :', n0, "de l'inventaire,", n1 - n0, 'du relevé,', L.length - n1, 'au laser'); return L;
}

// ───────────────────────────────────────────────────────────────── le mobilier : { t, x, z, a : l'angle, p : une mesure }
const QUOI = { HL9: 0, HL8: 0, HL5: 0, HL4: 1, HID: 2, HN5: 2, HN6: 2, HIF: 2, HVP: 3, HS8: 4, HSE: 4, HS7: 5, HSF: 5, HV4: 6, HVN: 7, HW6: 8, HU1: 9, HE2: 10, HT2: 10, HD2: 10, HI2: 10, HS2: 10, HG2: 10, HV9: 11, HVZ: 12, HT9: 13, HE9: 13, HIC: 13, HU6: 14, HSD: 15, HSA: 15, HVT: 16, HVU: 16, HA9: 17, HA2: 17, HA1: 18, HAQ: 18, HL6: 19, HLA: 19 };
function meubler({ points }, bord, facade, dansBat, M) {
  const L = [], vus = new Map();
  for (const p of points) {
    const t = QUOI[p.t]; if (t === undefined || Math.abs(p.x) > D || Math.abs(p.z) > D) continue; const k = `${t}|${Math.round(p.x * 2)}|${Math.round(p.z * 2)}`; if (vus.has(k)) continue; vus.set(k, 1); if (t !== 1 && dansBat(p.x, p.z)) continue; const sur = M[px(p.z) * W + px(p.x)] === 1;
    const b = bord.pres(p.x, p.z, 9), q = { t, x: p.x, z: p.z, a: 0, p: 0 }; let nx = 0, nz = 1; if (b) { nx = -b.uz; nz = b.ux; } // (nx, nz) : vers la chaussée (voir contours)
    if (t === 1) { const f = facade.pres(p.x, p.z, 1.6); if (!f) continue; q.x = f.x; q.z = f.z; nx = f.uz; nz = -f.ux; }
    else if (sur && (t === 2 || t === 3 || t === 7 || t === 10 || t === 11)) continue;
    q.a = Math.atan2(nx, nz); if ([6, 9, 10, 12, 16].includes(t) && p.a) { q.a = ((p.o ?? 0) * Math.PI) / 180; if (Math.sin(q.a) * nx + Math.cos(q.a) * nz < 0) q.a += Math.PI; q.p = Math.min(255, Math.round(p.a * 20)); } // (l'angle du relevé : celui de sa longueur, depuis l'est ; il regarde la rue)
    if (t === 0 || t === 19 || t === 13 || t === 14) { let h = 0; for (let i = -1.5; i <= 1.5; i += 0.5) for (let j = -1.5; j <= 1.5; j += 0.5) if (i * i + j * j < 2.4 && !dansBat(p.x + i, p.z + j)) { const v = sursol(p.x + i, p.z + j); if (v > h && v < 14) h = v; } q.p = h > 3 ? h * 16 : 0; }
    if (t === 17 && !b) continue; if ((t === 0 || t === 19) && !b) q.a = (Math.abs(p.x * 3.7 + p.z * 1.9) % 6.28) - 3.14; L.push(q);
  }
  const n = []; for (const q of L) n[q.t] = (n[q.t] ?? 0) + 1; dit(L.length, 'objets :', Object.entries(OBJET).map(([k, v]) => `${n[v] ?? 0} ${k.toLowerCase()}`).join(', ')); return L;
}

// ───────────────────────────────────────────────────────────────── les bâtiments : leur côté rue, leurs portes, leur toit
const cote = (b, k) => { const n = b.p.length / 2, A = [b.p[k * 2], b.p[k * 2 + 1]], B = [b.p[((k + 1) % n) * 2], b.p[((k + 1) % n) * 2 + 1]], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1e-6; return { A, B, l, ux: (B[0] - A[0]) / l, uz: (B[1] - A[1]) / l, nx: (B[1] - A[1]) / l, nz: -(B[0] - A[0]) / l }; };
/** b.rues : un bit par mur qui regarde la rue, même derrière un jardin. */
function regarder(b, M, dansBat) {
  b.rues = 0; let rues = 0; const n = Math.min(32, b.p.length / 2);
  for (let k = 0; k < n; k++) { if (b.mitoyen & (1 << k)) continue; const c = cote(b, k); if (c.l < 1.2) continue; let vue = 0; for (const t of [0.5, 0.22, 0.78]) { const x = c.A[0] + c.ux * c.l * t, z = c.A[1] + c.uz * c.l * t; for (let d = 0.5; d < 16; d += 0.5) { const X = x + c.nx * d, Z = z + c.nz * d, i = px(Z) * W + px(X); if (X < -D || X > D || Z < -D || Z > D) break; if (d > 0.6 && dansBat(X, Z)) break; if (M[i] === 1 || M[i] === 2) { vue++; break; } } } if (vue >= 2) { b.rues |= 1 << k; rues++; } }
  b.rues >>>= 0; return rues;
}
/** Les murs partagés entre plusieurs maisons (les points « mitoyen » du relevé) reçoivent un sommet à chaque limite ; puis chaque bâtiment cherche sa rue. */
function versLaRue(bats, { points }, M, dansBat) {
  const mit = new Grille(4); let coupes = 0, rues = 0; for (const p of points) if (p.t === 'HHM') mit.mettre(p.x, p.z, p.x, p.z, p);
  for (const b of bats) {
    // couper les longs murs aux limites des maisons
    for (let k = b.p.length / 2 - 1; k >= 0; k--) {
      const c = cote(b, k); if (c.l < 7 || b.h > 17) continue; const T = []; for (const s of mit.autour((c.A[0] + c.B[0]) / 2, (c.A[1] + c.B[1]) / 2, c.l / 2 + 1)) { const dx = s.ax - c.A[0], dz = s.az - c.A[1], t = dx * c.ux + dz * c.uz; if (Math.abs(dx * c.nx + dz * c.nz) < 0.9 && t > 2.2 && t < c.l - 2.2) T.push(t); }
      T.sort((x, y) => x - y); const U = []; for (const t of T) if (!U.length || t - U.at(-1) > 2.6) U.push(t); if (!U.length || b.p.length / 2 + U.length > 32) continue;
      const p = [...b.p]; p.splice(k * 2 + 2, 0, ...U.flatMap((t) => [c.A[0] + c.ux * t, c.A[1] + c.uz * t])); b.p = Float32Array.from(p); const bas = b.mitoyen & ((1 << k) - 1), moi = (b.mitoyen >>> k) & 1, haut = k < 31 ? b.mitoyen >>> (k + 1) : 0; let m = bas; for (let i = 0; i <= U.length; i++) if (moi) m |= 1 << (k + i); if (k + 1 + U.length < 32) m |= haut << (k + 1 + U.length); b.mitoyen = m >>> 0; b.lots = true; coupes += U.length;
    }
    rues += regarder(b, M, dansBat);
  }
  dit(rues, 'murs sur la rue,', coupes, 'limites de maisons retrouvées');
}
/** Coupe un bâtiment par une droite : [ce qui est du côté négatif de f, le reste], ou null si la droite le traverse plus d'une fois. Le bord coupé est un mur libre devant, un mur mitoyen derrière. */
function couper(b, f) {
  const n = b.p.length / 2, S = Array.from({ length: n }, (_, k) => { const v = f(b.p[k * 2], b.p[k * 2 + 1]); return Math.abs(v) < 0.02 ? 0.02 : v; }), moi = [[], []], mur = [[], []]; let bords = 0;
  for (let k = 0; k < n; k++) { const j = (k + 1) % n, m = k < 32 && (b.mitoyen >>> k) & 1, c = S[k] < 0 ? 0 : 1; moi[c].push(b.p[k * 2], b.p[k * 2 + 1]); mur[c].push(m); if (S[k] < 0 === S[j] < 0) continue; bords++; const t = S[k] / (S[k] - S[j]), x = b.p[k * 2] + (b.p[j * 2] - b.p[k * 2]) * t, z = b.p[k * 2 + 1] + (b.p[j * 2 + 1] - b.p[k * 2 + 1]) * t; moi[c].push(x, z); mur[c].push(c); moi[1 - c].push(x, z); mur[1 - c].push(m); }
  if (bords !== 2) return null;
  return moi.map((p, c) => { // les sommets trop serrés s'en vont
    const P = [], Q = []; for (let k = 0; k < p.length / 2; k++) { const j = (k + 1) % (p.length / 2); if (Math.hypot(p[j * 2] - p[k * 2], p[j * 2 + 1] - p[k * 2 + 1]) < 0.12 && p.length / 2 - (k - P.length / 2) > 3) continue; P.push(p[k * 2], p[k * 2 + 1]); Q.push(mur[c][k]); }
    let m = 0, a = 0; Q.forEach((v, k) => { if (v && k < 32) m |= 1 << k; }); for (let k = 0, j = P.length / 2 - 1; k < P.length / 2; j = k++) a += P[j * 2] * P[k * 2 + 1] - P[k * 2] * P[j * 2 + 1]; return { ...b, p: Float32Array.from(P), mitoyen: m >>> 0, aire: Math.abs(a) / 2 }; });
}
/** Une maison de rang, au laser : le corps sur la rue, à deux pans, de huit ou neuf mètres de fond ; derrière, une annexe basse au toit plat ; parfois la cour, que la carte a prise avec. Chacune est coupée là où son toit tombe. */
function partager(bats, M, dansBat) {
  const R = []; let corps = 0, cours = 0;
  for (const b of bats) {
    R.push(b); if (b.genre !== 0) continue; let k0 = -1, m = 3.2; for (let k = 0; k < Math.min(32, b.p.length / 2); k++) if (b.rues & (1 << k)) { const l = cote(b, k).l; if (l > m) { m = l; k0 = k; } } if (k0 < 0) continue;
    const c = cote(b, k0), sol = mediane([0.2, 0.5, 0.8].map((t) => lidar('MNT', c.A[0] + c.ux * c.l * t + c.nx, c.A[1] + c.uz * c.l * t + c.nz))), F = Array.from({ length: b.p.length / 2 }, (_, k) => -(b.p[k * 2] - c.A[0]) * c.nx - (b.p[k * 2 + 1] - c.A[1]) * c.nz), fond = Math.max(...F), H = []; if (fond < 9) continue;
    for (let d = 0.25; d < Math.min(30, fond); d += 0.5) { const l = []; for (let t = 0.6; t < c.l - 0.4; t += 0.5) { const x = c.A[0] + c.ux * t - c.nx * d, z = c.A[1] + c.uz * t - c.nz * d; if (dedans(x, z, b.p)) l.push(lidar('MNS', x, z) - sol); } if (!l.length) break; H.push(mediane(l)); }
    let r = 2; for (let i = 3; i < Math.min(15, H.length); i++) if (H[i] > H[r]) r = i; // le faîte, puis la marche la plus haute derrière lui
    let i0 = -1, saut = 1.7; for (let i = Math.max(r + 2, 8); i < Math.min(r + 17, 27, H.length - 3); i++) { const s = H[i] - H[i + 2]; if (s > saut && H[i + 3] < H[i] - 1.5) { saut = s; i0 = i; } } if (i0 < 0 || H[r] < 4.4) continue;
    let d = (i0 + 1.5) * 0.5; const f = F.filter((v) => Math.abs(v - d) < 0.8).sort((u, v) => Math.abs(u - d) - Math.abs(v - d))[0]; if (f !== undefined) d = f; // (un décroché du mur dit la limite mieux que le laser)
    const q = couper(b, (x, z) => -(x - c.A[0]) * c.nx - (z - c.A[1]) * c.nz - d); if (!q || q[0].aire < 14) continue; const [devant, derriere] = q; R.pop(); regarder(devant, M, dansBat); R.push(devant); corps++;
    // la cour : là où le laser touche le sol
    let e = H.findIndex((h, i) => i * 0.5 > d + 0.6 && h < 1.3 && (H[i + 1] ?? 0) < 1.4); if (e >= 0) { const o = couper(derriere, (x, z) => -(x - c.A[0]) * c.nx - (z - c.A[1]) * c.nz - (e * 0.5)); if (o) { cours++; if (e * 0.5 - d > 1.2 && o[0].aire > 4) { regarder(o[0], M, dansBat); R.push(o[0]); } continue; } }
    if (derriere.aire > 4 && fond - d > 1) { regarder(derriere, M, dansBat); R.push(derriere); }
  }
  dit(corps, 'maisons coupées de leur annexe,', cours, 'cours rendues au plein air :', R.length, 'bâtiments'); return R;
}
/** Les portes : les seuils du relevé (un par maison), les garages et les porches (ses lignes), posés sur leur mur ({ k, u, l }). Rend les portails des clôtures, et la grille des murs sur la rue. */
function ouvrir(bats, { lignes, points }) {
  const G = new Grille(6), reste = []; for (const b of bats) for (let k = 0; k < Math.min(32, b.p.length / 2); k++) if (b.rues & (1 << k)) { const c = cote(b, k); G.mettre(...c.A, ...c.B, { b, k, c }); } let larges = 0, seuils = 0;
  for (const [t, l] of lignes) {
    if (t !== 'PO' || l.length < 2) continue; const [ax, az] = l[0], [bx, bz] = l.at(-1), w = Math.hypot(bx - ax, bz - az); if (w < 0.55 || w > 7) continue; const x = (ax + bx) / 2, z = (az + bz) / 2, r = G.pres(x, z, 1.5, (s) => { const c = s.q.c; return Math.abs((bx - ax) * c.ux + (bz - az) * c.uz) > w * 0.9; }); if (!r) { reste.push({ ax, az, bx, bz, w }); continue; }
    const { b, k, c } = r.q, u = (x - c.A[0]) * c.ux + (z - c.A[1]) * c.uz; if (u < w / 2 - 0.4 || u > c.l - w / 2 + 0.4) continue; (b.portes ??= []).push({ k, u: Math.max(w / 2, Math.min(c.l - w / 2, u)), l: w }); larges++;
  }
  for (const p of points) { if (p.t !== 'HHS') continue; const r = G.pres(p.x, p.z, 1.5, (s) => s.q.c.l > 1.3); if (!r) continue; const { b, k, c } = r.q, u = Math.max(0.62, Math.min(c.l - 0.62, (p.x - c.A[0]) * c.ux + (p.z - c.A[1]) * c.uz)); if ((b.portes ?? []).some((q) => q.k === k && Math.abs(q.u - u) < q.l / 2 + 0.55)) continue; (b.portes ??= []).push({ k, u, l: 1 }); seuils++; }
  for (const b of bats) if (b.portes) { b.portes.sort((p, q) => p.k - q.k || p.u - q.u); b.portes = b.portes.filter((p, i, l) => !i || l[i - 1].k !== p.k || p.u - p.l / 2 > l[i - 1].u + l[i - 1].l / 2 + 0.1); }
  dit(seuils, 'portes à leur place,', larges, 'garages et porches,', reste.length, 'portails'); return { reste, G };
}
/** Le métier d'un commerce, dans l'ordre des enseignes du jeu (facades.js, MOTS.nord ; aucune marque) ; 15 : fermé, le rideau baissé ; 16 : une vitrine sans métier. */
const METIERS = [[1, /BOULANG|FOURNIL|PATISS|PAIN\b/], [5, /PHARMAC/], [4, /COIFF|HAIR|BARBER|BARBIER|TIF|BEAUT|ONGLE|NAIL/], [8, /BOUCHER|VIANDE|CHARCUT/], [9, /FLEUR|FLORA/], [10, /PIZZ|NAPOLI|CANALETTO|MAMA/], [2, /FRIT|SNACK|BURGER|KEBAB|TACOS|CHICKEN|GRILL|FOOD|RESTO|RESTAUR/], [11, /LAVERIE|PRESSING|WASH|LAVO/], [12, /LIBRAIR|FURET|LIVRE|PAPET/], [6, /PRESSE|TABAC|LOTO/], [14, /CYCL|V[EÉ]LO|SCOOT/], [7, /EPI|ALIMENT|MARKET|MARCHE|PRIMEUR|PANIER|SHOP|EXOTI|DISCOUNT/], [13, /\bPMU\b|SPORT/], [3, /CAF[EÉ]|BAR\b|BRASS|TAVERN|ESTAMINET|LE ST|TEA|TH[EÉ]/]];
function commercer(bats, commerces, G) {
  let n = 0; for (const q of commerces) { const r = G.pres(q.x, q.z, 9, (s) => s.q.c.l > 2.4 && !(s.q.b.boutiques ?? []).some((o) => o.k === s.q.k)); if (!r) continue; const m = q.vide ? 15 : (METIERS.find(([, e]) => e.test(q.nom))?.[0] ?? ({ 6: 2, 1: 7, 4: 12 }[q.cci] ?? 16)); (r.q.b.boutiques ??= []).push({ k: r.q.k, m }); n++; } dit(n, 'commerces à leur place'); }
/** Le toit vu de la rue : { cor : la corniche, haut : le plus haut des sept premiers mètres, d : à combien de la façade il y est, pres : la part montée dans les deux premiers mètres }. */
function profil(b, sol) {
  let k0 = -1, m = 2.4; for (let k = 0; k < Math.min(32, b.p.length / 2); k++) if (b.rues & (1 << k)) { const l = cote(b, k).l; if (l > m) { m = l; k0 = k; } } if (k0 < 0) return null; const c = cote(b, k0), H = [];
  for (let d = 0.25; d < 8; d += 0.5) { const l = []; for (let t = 0.6; t < c.l - 0.5; t += 0.5) { const x = c.A[0] + c.ux * t - c.nx * d, z = c.A[1] + c.uz * t - c.nz * d; if (dedans(x, z, b.p)) l.push(lidar('MNS', x, z) - sol); } if (l.length < 3) break; H.push(mediane(l)); }
  let i = H.findIndex((h) => h > 2.4); if (i < 0 || i > 3 || H.length < i + 5) return null; if (H[i + 1] - H[i] > 1.5 && i < 2) i++; const cor = H[i], fin = H.slice(i, i + 13), haut = Math.max(...fin), j = fin.findIndex((h) => h > cor + (haut - cor) * 0.86); return { cor, haut, d: Math.max(0.7, Math.min(2.4, j * 0.5)), pres: (Math.max(...fin.slice(0, 5)) - cor) / Math.max(0.1, haut - cor) };
}
/** Le toit, au laser : plat, à deux pans, à un pan, ou à comble brisé ; son sens, son faîte, son égout. */
function couvrir(bats) {
  const n = { plat: 0, deux: 0, un: 0, brisis: 0, rien: 0 }; let ecart = 0;
  for (const b of bats) {
    b.toit = 0; b.dec = 0; const r = rectangle(b.p); if (!r) continue; const sol = mediane(Array.from({ length: b.p.length / 2 }, (_, k) => lidar('MNT', b.p[k * 2], b.p[k * 2 + 1]))), P = []; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let k = 0; k < b.p.length; k += 2) { x0 = Math.min(x0, b.p[k]); x1 = Math.max(x1, b.p[k]); z0 = Math.min(z0, b.p[k + 1]); z1 = Math.max(z1, b.p[k + 1]); }
    const pas = Math.max(0.5, Math.sqrt(((x1 - x0) * (z1 - z0)) / 500)); for (let z = z0 + pas / 2; z < z1; z += pas) for (let x = x0 + pas / 2; x < x1; x += pas) if (dedans(x, z, b.p)) { const h = lidar('MNS', x, z) - sol; if (h > 1.2 && h < 70) P.push([x, z, h]); } if (P.length < 14) { n.rien++; continue; }
    const med = mediane(P.map((q) => q[2])), plat = P.reduce((s, q) => s + Math.min(1.5, Math.abs(q[2] - med)), 0) / P.length; let best = { t: 0, e: plat * 0.80, h: med, f: 0 };
    if (b.genre === 0 || (b.genre === 1 && r.b < 9) || b.genre === 2) for (const dir of [0, 1]) {
      const ux = dir ? -r.uz : r.ux, uz = dir ? r.ux : r.uz, dem = dir ? r.a : r.b; if (dem < 1.4 || dem > 14) continue; const Q = P.map(([x, z, h]) => [-(x - r.x) * uz + (z - r.z) * ux, h]).filter(([v]) => Math.abs(v) < dem - 0.35); if (Q.length < 12) continue;
      // à deux pans : le faîte en c, la même pente des deux côtés ; moindres écarts, en laissant les cheminées
      for (let c = -0.5 * dem; c <= 0.5 * dem + 1e-6; c += dem * 0.125) { let sa = 0, sb = 0, saa = 0, sab = 0, m = 0, ga = 0, gb = 0; for (let tour = 0; tour < 3; tour++) { sa = sb = saa = sab = m = 0; for (const [v, h] of Q) { const a = Math.abs(v - c); if (tour && Math.abs(h - (gb - ga * a)) > 1.1) continue; sa += a; sb += h; saa += a * a; sab += a * h; m++; } const d = m * saa - sa * sa; if (m < 8 || Math.abs(d) < 1e-6) break; ga = -(m * sab - sa * sb) / d; gb = (sb + ga * sa) / m; } if (!(ga > 0.16 && ga < 2.2)) continue; const e = Q.reduce((s, [v, h]) => s + Math.min(1.5, Math.abs(h - (gb - ga * Math.abs(v - c)))), 0) / Q.length + Math.abs(c) / dem * 0.05; if (e < best.e) best = { t: 1, dir, e, h: gb - ga * dem, f: ga * dem, c, dem }; }
      // à un pan
      { let sv = 0, sh = 0, svv = 0, svh = 0; for (const [v, h] of Q) { sv += v; sh += h; svv += v * v; svh += v * h; } const m = Q.length, d = m * svv - sv * sv, g = (m * svh - sv * sh) / (d || 1), o = (sh - g * sv) / m, e = Q.reduce((s, [v, h]) => s + Math.min(1.5, Math.abs(h - o - g * v)), 0) / m + 0.05; if (Math.abs(g) > 0.1 && Math.abs(g) < 1.4 && e < best.e) best = { t: 2, dir, e, h: o - Math.abs(g) * dem, f: 2 * Math.abs(g) * dem, c: Math.sign(g), dem }; }
    }
    // depuis la rue : la corniche, puis ce qui monte derrière (un comble brisé monte presque droit, puis s'arrête)
    const q = profil(b, sol); if (q && b.genre !== 2 && best.e > 0.22 && q.haut - q.cor > 1.5 && q.haut - q.cor < 6 && q.pres > 0.55 && (best.t === 0 || best.f / best.dem > 0.95)) best = { t: 3, h: q.cor, f: q.haut - q.cor, c: q.d, e: 0 };
    else if (q && best.t === 0 && q.cor > 2.4 && med - q.cor > 0.8 && med - q.cor < 4) best.h = Math.max(q.cor, med - 1.2); // (un toit plat en gradins : la façade, elle, s'arrête à sa corniche)
    // l'égout ne descend pas sous le premier étage pour un pan mal lu ; la hauteur de la carte tranche les cas douteux
    if (best.t === 1 && (best.h < 2 || best.f > 7.5)) best = { t: 0, h: med, f: 0, e: plat }; if (best.t === 0 && !(best.h > 2)) continue;
    ecart += Math.abs(best.h - b.h); b.h0 = b.h; b.h = Math.max(2.3, best.h); b.faite = best.t ? best.f : 0; b.toit = best.t | ((best.dir ?? 0) << 2); b.dec = best.t ? best.c : 0; b.lu = true; n[['plat', 'deux', 'un', 'brisis'][best.t]]++;
  }
  dit('toits', JSON.stringify(n), 'écart moyen à la carte', (ecart / bats.length).toFixed(2), 'm');
}

/** La couleur de chaque toit, sur la photo aérienne (43 cm par pixel) : la médiane de ce qui est au soleil, rangée dans une palette (gouts.js, TOITS). */
async function colorer(bats) {
  const n = 4, p = 2048, T = n * p, I = await Promise.all(tuiles('ORTHO', 'ORTHOIMAGERY.ORTHOPHOTOS', n, p, 'image/jpeg', 'jpg').map((f) => sharp(f).removeAlpha().raw().toBuffer())); let lus = 0;
  const lin = Float64Array.from({ length: 256 }, (_, c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)), F = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const lab = (x, z) => { const i = Math.floor(((x + D) / (2 * D)) * T), j = Math.floor(((z + D) / (2 * D)) * T); if (i < 0 || j < 0 || i >= T || j >= T) return null; const q = I[((j / p) | 0) * n + ((i / p) | 0)], o = ((j % p) * p + (i % p)) * 3, r = lin[q[o]], v = lin[q[o + 1]], b = lin[q[o + 2]], y = F(0.2126 * r + 0.7152 * v + 0.0722 * b); return [116 * y - 16, 500 * (F((0.4124 * r + 0.3576 * v + 0.1805 * b) / 0.95047) - y), 200 * (y - F((0.0193 * r + 0.1192 * v + 0.9505 * b) / 1.08883))]; };
  for (const b of bats) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let k = 0; k < b.p.length; k += 2) { x0 = Math.min(x0, b.p[k]); x1 = Math.max(x1, b.p[k]); z0 = Math.min(z0, b.p[k + 1]); z1 = Math.max(z1, b.p[k + 1]); }
    const Q = [], pas = Math.max(0.43, Math.sqrt(((x1 - x0) * (z1 - z0)) / 900)); for (let z = z0 + pas / 2; z < z1; z += pas) for (let x = x0 + pas / 2; x < x1; x += pas) if (dedans(x, z, b.p)) { const c = lab(x, z); if (c) Q.push(c); }
    const pente = ((b.toit ?? 0) & 3) > 0; if (Q.length < 5) { b.couleur = teinteToit([58, 2, 3], pente); continue; }
    Q.sort((u, v) => u[0] - v[0]); const h = Q.slice(Math.floor(Q.length * 0.45), Math.ceil(Q.length * 0.92)); b.couleur = teinteToit([0, 1, 2].map((k) => mediane(h.map((q) => q[k]))), pente); lus++;
  }
  dit(lus, 'toits à leur couleur');
}

/** Un mur mitoyen ne se voit qu'au-dessus du voisin : b.voisins[k], la hauteur du voisin le plus bas contre ce mur (0 : rien contre lui). */
function adosser(bats) {
  const G = new Map(), C = 14, boites = bats.map((b) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let k = 0; k < b.p.length; k += 2) { x0 = Math.min(x0, b.p[k]); x1 = Math.max(x1, b.p[k]); z0 = Math.min(z0, b.p[k + 1]); z1 = Math.max(z1, b.p[k + 1]); } return [x0, x1, z0, z1]; });
  bats.forEach((b, i) => { const [x0, x1, z0, z1] = boites[i]; for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let c = Math.floor(z0 / C); c <= Math.floor(z1 / C); c++) { const k = a * 4096 + c; if (!G.has(k)) G.set(k, []); G.get(k).push(i); } });
  let caches = 0, vus = 0; bats.forEach((b, i) => { b.voisins = []; for (let k = 0; k < Math.min(32, b.p.length / 2); k++) { if (!(b.mitoyen & (1 << k))) continue; const c = cote(b, k); let h = Infinity; for (const t of c.l > 1.5 ? [0.15, 0.5, 0.85] : [0.5]) { const x = c.A[0] + c.ux * c.l * t + c.nx * 0.45, z = c.A[1] + c.uz * c.l * t + c.nz * 0.45; let m = 0; for (const j of G.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) ?? []) if (j !== i) { const [x0, x1, z0, z1] = boites[j]; if (x > x0 && x < x1 && z > z0 && z < z1 && bats[j].h > m && dedans(x, z, bats[j].p)) m = bats[j].h; } h = Math.min(h, m); } b.voisins[k] = h; if (h >= b.h + b.faite * 0.98) caches++; else vus++; } });
  dit(caches, 'murs mitoyens cachés,', vus, 'qui dépassent');
}

// ───────────────────────────────────────────────────────────────── les murs, les clôtures, les haies : { t, h, p }
function clore({ lignes }, portails, G, M) {
  const L = [], T = { CL: 1, HA: 2, PL: 3, BA: 5, PA: 0 }; let ml = [0, 0, 0, 0, 0, 0];
  const hauteur = (p, t) => { const H = []; for (let k = 1; k < p.length; k++) { const l = Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); for (let d = 0.25; d < l; d += 0.7) { const x = p[k - 1][0] + ((p[k][0] - p[k - 1][0]) * d) / l, z = p[k - 1][1] + ((p[k][1] - p[k - 1][1]) * d) / l; let m = 0; for (const [a, b] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) { const v = sursol(x + a, z + b); if (v > m) m = v; } H.push(m); } } H.sort((a, b) => a - b); const m = H[H.length >> 1] ?? 0, [a, b, d] = [[0.7, 3, 1.9], [0.9, 2.4, 1.6], [0.8, 2.8, 1.6], [1.2, 2.4, 1.8], [1.2, 2.4, 1.7], [0.9, 1.2, 1.0]][t]; return m < a || m > b + 0.6 ? d : Math.min(b, m); };
  const ajouter = (p, t) => { p = simplifier(p, 0.12); if (p.length < 2 || p.every(([x, z]) => Math.abs(x) > D || Math.abs(z) > D)) return; let s = 0; for (let k = 1; k < p.length; k++) s += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); if (s < 0.7) return;
    // le long d'un bâtiment, c'est son mur : il est déjà là
    let colle = 0, q = 0; for (let k = 1; k < p.length; k++) for (const e of [0.2, 0.5, 0.8]) { q++; const x = p[k - 1][0] + (p[k][0] - p[k - 1][0]) * e, z = p[k - 1][1] + (p[k][1] - p[k - 1][1]) * e, r = G.pres(x, z, 0.7); if (r) colle++; } if (colle > q * 0.6) return; ml[t] += s; L.push({ t, h: hauteur(p, t), p }); };
  for (const [t, l] of lignes) { const k = t.startsWith('MU') ? 0 : T[t]; if (k !== undefined) ajouter(l, k); } for (const q of portails) if (q.w > 0.7) ajouter([[q.ax, q.az], [q.bx, q.bz]], 4);
  dit(L.length, 'clôtures :', ml.map((v, k) => `${Object.keys(CLOTURE)[k].toLowerCase()} ${(v / 1000).toFixed(1)} km`).join(', ')); return L;
}

// ───────────────────────────────────────────────────────────────── les passages piétons : { x, z, a : le sens de la rue, l : la demi-largeur à traverser }
function traverser({ passages, routes }, M) {
  const G = new Grille(12), L = []; for (const r of routes) if (r.roule) for (let k = 1; k < r.l.length; k++) G.mettre(...r.l[k - 1], ...r.l[k], r); const sur = (x, z) => Math.abs(x) < D && Math.abs(z) < D && M[px(z) * W + px(x)] === 1;
  for (const p of passages) { if (Math.abs(p.x) > D - 4 || Math.abs(p.z) > D - 4) continue; const r = G.pres(p.x, p.z, 14); if (!r) continue; const nx = -r.uz, nz = r.ux; let { x, z } = p; if (!sur(x, z)) { let ok = false; for (let d = 0.5; d < 6 && !ok; d += 0.5) for (const s of [1, -1]) if (!ok && sur(x + nx * d * s, z + nz * d * s)) { x += nx * d * s; z += nz * d * s; ok = true; } if (!ok) continue; } let a = 0, b = 0; while (a < 14 && sur(x + nx * a, z + nz * a)) a += 0.2; while (b < 14 && sur(x - nx * b, z - nz * b)) b += 0.2; if (a + b < 2.6 || a + b > 24) continue; x += (nx * (a - b)) / 2; z += (nz * (a - b)) / 2; if (L.some((q) => Math.hypot(q.x - x, q.z - z) < 3.2)) continue; L.push({ x, z, a: Math.atan2(r.uz, r.ux), l: (a + b) / 2 }); }
  dit(L.length, 'passages piétons'); return L;
}

// ───────────────────────────────────────────────────────────────── écrire (BOL2)
/** Des octets qui s'allongent. Les longueurs sont en seizièmes de mètre ; suite() écrit des écarts en 1 à 3 octets. */
class Ecrit {
  constructor() { this.b = Buffer.alloc(1 << 22); this.o = 0; }
  u8(v) { this.b.writeUInt8(Math.max(0, Math.min(255, Math.round(v))), this.o++); } i8(v) { this.b.writeInt8(Math.max(-127, Math.min(127, Math.round(v))), this.o++); }
  u16(v) { this.b.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(v))), this.o); this.o += 2; } u32(v) { this.b.writeUInt32LE(v >>> 0, this.o); this.o += 4; }
  m(v) { this.b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * 16))), this.o); this.o += 2; }
  angle(a) { this.u8((Math.round((a / (2 * Math.PI)) * 256) % 256 + 256) % 256); }
  ecart(v) { let u = v < 0 ? -2 * v - 1 : 2 * v; while (u > 127) { this.b[this.o++] = (u & 127) | 128; u >>>= 7; } this.b[this.o++] = u; }
  suite(l) { this.u16(l.length); let x = 0, z = 0; for (const p of l) { const a = Math.round(p[0] * 16), b = Math.round(p[1] * 16); this.ecart(a - x); this.ecart(b - z); x = a; z = b; } }
}
function ecrire(v) {
  const e = new Ecrit(), s = {}; let o = 0; const fin = (nom) => { s[nom] = ((e.o - o) / 1024).toFixed(0) + ' Ko'; o = e.o; }; e.u32(0x324c4f42);
  e.u32(v.bats.length); for (const b of v.bats) { const n = b.p.length / 2, P = b.portes ?? [], S = b.boutiques ?? []; e.u8(n); e.u8(b.genre); e.u8(b.mur); e.u8(b.alea * 255); e.u16(b.h * 20); e.u16(b.faite * 20); e.u32(b.mitoyen); e.u32(b.rues ?? 0); e.u8((b.toit ?? 0) | ((b.couleur ?? 0) << 3)); e.i8((b.dec ?? 0) * 10); e.u8(b.teinte ?? 0); e.u8(P.length); e.u8(S.length); for (let k = 0; k < n * 2; k++) e.m(b.p[k]); for (let k = 0; k < Math.min(32, n); k++) if (b.mitoyen & (1 << k)) e.u8(Math.min(255, b.voisins[k] * 5)); for (const p of P) { e.u8(p.k); e.u16(p.u * 100); e.u8(p.l * 36); } for (const q of S) { e.u8(q.k); e.u8(q.m); } } fin('bâtiments');
  e.u32(v.chaussee.length); for (const r of v.chaussee) e.suite(r); fin('chaussée');
  e.u32(v.arbres.length); for (const a of v.arbres) { e.m(a.x); e.m(a.z); e.u8(a.g | (a.jardin ? 128 : 0)); e.u8(a.h * 6); e.u8(a.r * 20); } fin('arbres');
  e.u32(v.objets.length); for (const q of v.objets) { e.m(q.x); e.m(q.z); e.u8(q.t); e.angle(q.a); e.u8(q.p); } fin('objets');
  e.u32(v.clotures.length); for (const c of v.clotures) { e.u8(c.t); e.u8(c.h * 50); e.suite(c.p); } fin('clôtures');
  e.u32(v.passages.length); for (const p of v.passages) { e.m(p.x); e.m(p.z); e.angle(p.a); e.u8(p.l * 16); } fin('passages');
  e.u32(v.routes.length); for (const r of v.routes) { const n = r.p.length / 2; e.u8(n); e.u8(r.rang); e.u8(r.l * 10); e.u8(r.sens); for (let k = 0; k < n * 2; k++) e.m(r.p[k]); } fin('routes');
  e.u32(v.surfaces.length); for (const q of v.surfaces) { const n = q.p.length / 2; e.u8(n); e.u8(q.genre); for (let k = 0; k < n * 2; k++) e.m(q.p[k]); } fin('surfaces');
  e.u32(v.cheminees.length); for (const c of v.cheminees) { e.m(c.x); e.m(c.z); e.u8(c.h * 4); e.u8(c.r * 40); } fin('cheminées'); dit(JSON.stringify(s)); return e.b.subarray(0, e.o);
}

// ───────────────────────────────────────────────────────────────── tout, dans l'ordre
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = join(SORTIE, `${nom}.bin`), carte = join(CACHE, `${nom}-carte.bin`); // la ville de donnees.py est gardée à part : on repart toujours d'elle
  const brut = readFileSync(f); if (brut.readUInt32LE(0) === 0x314c4f42) writeFileSync(carte, brut); const b = readFileSync(carte), ville = lireVille(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), src = lire();
  // la chaussée (une minute) est gardée : --rues la refait
  const fm = join(CACHE, `${nom}-rues.gz`), fc = join(CACHE, `${nom}-rues.json`); let M, anneaux; if (!args.includes('--rues') && existsSync(fm) && existsSync(fc)) { M = new Uint8Array(gunzipSync(readFileSync(fm))); anneaux = JSON.parse(readFileSync(fc, 'utf8')); } else { M = chaussee(src.points, src.lignes, src.sols, src.routes); anneaux = contours(M); writeFileSync(fm, gzipSync(M, { level: 1 })); writeFileSync(fc, JSON.stringify(anneaux)); }
  // « dans un bâtiment » : le même damier que la chaussée, en un octet
  const B = new Uint8Array(N * N); for (const q of ville.bats) { const r = []; for (let k = 0; k < q.p.length; k += 2) r.push([q.p[k], q.p[k + 1]]); remplir([r], (i, j) => B.fill(1, i, j + 1)); } const dansBat = (x, z) => { const i = px(x), j = px(z); return i >= 0 && j >= 0 && i < W && j < N && B[j * W + i] === 1; }; dit('bâtiments');
  const bord = new Grille(6), facade = new Grille(6); for (const r of anneaux) r.forEach((p, i) => { const q = r[(i + 1) % r.length]; bord.mettre(...p, ...q, null); }); for (const q of ville.bats) for (let k = 0; k < q.p.length / 2; k++) { const c = cote(q, k); facade.mettre(...c.A, ...c.B, null); }
  versLaRue(ville.bats, src, M, dansBat); ville.bats = partager(ville.bats, M, dansBat); const { reste, G } = ouvrir(ville.bats, src); commercer(ville.bats, src.commerces, G); couvrir(ville.bats); adosser(ville.bats); await colorer(ville.bats);
  const cheminees = src.cheminees.filter((c) => Math.abs(c.x) < D && Math.abs(c.z) < D).map((c) => { let h = 0; for (let a = -4; a <= 4; a += 0.5) for (let q = -4; q <= 4; q += 0.5) { const v = sursol(c.x + a, c.z + q); if (v > h && v < 80) { h = v; } } return { ...c, h: Math.min(63, h), r: 1.3 }; }).filter((c) => c.h > 12); dit(cheminees.length, "cheminées d'usine :", cheminees.map((c) => c.h.toFixed(0)).join(' '));
  const tout = { bats: ville.bats, chaussee: anneaux, arbres: boiser(src, dansBat, M), objets: meubler(src, bord, facade, dansBat, M), clotures: clore(src, reste, facade, M), passages: traverser(src, M), routes: ville.routes, surfaces: ville.surfaces, cheminees }, sortie = ecrire(tout);
  writeFileSync(f, sortie); dit(`${f} : ${(sortie.length / 1048576).toFixed(2)} Mo`);
}
