// Une ville du mode histoire, en trois dimensions (22/12/2026, Ilyes et Sabri : « on tomberait dans une ville carrément
// faite en 3D […] comme GTA […] des villes comme Roubaix »).
//
// Tout vient des vraies données (geo.js, tools/bola27/aventure/donnees.py) : chaque maison est à sa place, à sa hauteur,
// de son matériau. Le code n'invente que ce que la carte ne dit pas : les briques, les fenêtres, les portes, les tuiles,
// les voitures garées et les réverbères.
//
//   creerSol()      un seul plan pour toute la métropole. Le shader empile les photos aériennes, de la plus large à la plus
//                   fine, puis, sous les pieds, redessine la rue : bitume, bordure, trottoir, herbe (là où la photo est
//                   verte). On passe du ciel à la rue sans couture.
//                   Roubaix a mieux : ses géomètres ont relevé chaque bordure, chaque lampadaire, chaque arbre (geo.js, BOL2 ;
//                   releve.js les pose).
//   monterVille()   les bâtiments (un maillage par carré de 300 m : murs, toits à deux pans, clochers), les arbres, les
//                   terrains de sport, l'eau, et ce qui ne se voit que de près (semis : voitures, réverbères, arbres
//                   pleins), redistribué autour du joueur.
import * as THREE from 'three';
import { lireVille, creerSolide, rectangle, rueProche, dedans, planRues, planChaussee, sensRues, REGIONS, VILLES, SURFACE } from './geo.js';
import { BASE, respirer, alea, toile, image } from './matieres.js';
import { eclairer } from './lumiere.js';
import { tisser, percer, Reliefs } from './couture.js';
import { matiereBatiments } from './facades.js';
import { essences, matiereArbres } from './arbres.js';
import { meubler } from './mobilier.js';
import { relever, degager, Fusion, Ruban } from './releve.js';
import { creerTerrains } from './terrains.js';
import { cacheLeJeu } from './places.js';
import { reserver, monter } from './monuments/index.js';

// ───────────────────────────────────────────────────────────────── les bâtiments
const CARRE = 300; // m
const PAVES = { 'grand-place': 62, afrique: 34 }; // les places pavées de grès, autour de ces missions (m)
// ───────────────────────────────────────────────────────────────── ce qui ne se voit que de près
/** Des objets semés dans la ville, dont seuls les plus proches du joueur sont dessinés (un InstancedMesh rempli à la demande). */
class Semis {
  /** apres : le semis « de près » que celui-ci prolonge au loin ; il ne redessine pas ses objets, et se remplit avec lui. */
  constructor(geo, mat, max, rayon, objets, ombre = true, apres = null) {
    this.apres = apres; this.suite = null; this.pris = new Set(); if (apres) apres.suite = this;
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = ombre; this.mesh.receiveShadow = true;
    this.max = max; this.rayon = rayon; this.cases = new Map(); this.x = 1e9; this.z = 1e9; this.pas = Math.max(6, rayon * 0.08);
    for (const o of objets) { const k = this.cle(Math.floor(o.x / 50), Math.floor(o.z / 50)); if (!this.cases.has(k)) this.cases.set(k, []); this.cases.get(k).push(o); }
  }
  cle(a, b) { return (a + 512) * 1024 + b + 512; }
  maj(x, z, force = false) {
    if (!force && Math.hypot(x - this.x, z - this.z) < this.pas) return; this.x = x; this.z = z;
    const l = [], R = this.rayon; for (let a = Math.floor((x - R) / 50); a <= Math.floor((x + R) / 50); a++) for (let b = Math.floor((z - R) / 50); b <= Math.floor((z + R) / 50); b++) for (const o of this.cases.get(this.cle(a, b)) ?? []) { const d = (o.x - x) ** 2 + (o.z - z) ** 2; if (d < R * R && !this.apres?.pris.has(o)) l.push([d, o]); }
    if (l.length > this.max) l.sort((p, q) => p[0] - q[0]);
    this.pris.clear(); const n = Math.min(this.max, l.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), H = new THREE.Vector3(0, 1, 0), e = new THREE.Vector3(), t = new THREE.Vector3();
    for (let k = 0; k < n; k++) { const o = l[k][1]; this.pris.add(o); q.setFromAxisAngle(H, o.r ?? 0); M.compose(t.set(o.x, o.y ?? 0, o.z), q, e.set(o.ex ?? o.e ?? 1, o.ey ?? o.e ?? 1, o.e ?? 1)); this.mesh.setMatrixAt(k, M); if (o.c) this.mesh.setColorAt(k, o.c); }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.suite?.maj(x, z, true);
  }
}
/** La peinture des rues : les tirets de l'axe (rues passantes à double sens), les passages piétons aux carrefours. Rend des triangles. */
function marquage(routes, passages, releve = null) {
  const P = [], quad = (x, z, ux, uz, a, b) => { const c = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([i, j]) => [x + ux * i - uz * j, z + uz * i + ux * j]); for (const k of [0, 2, 1, 0, 3, 2]) P.push(c[k][0], 0.03, c[k][1]); };
  if (releve) { // une ville relevée : ses vrais passages, et des tirets là où la rue est assez large pour deux files
    const { passages: vrais, bord } = releve, cases = new Map(), cle = (x, z) => `${Math.round(x / 12)},${Math.round(z / 12)}`; for (const q of vrais) { const k = cle(q.x, q.z), l = cases.get(k); if (l) l.push(q); else cases.set(k, [q]); }
    const loin = (x, z) => { const a = Math.round(x / 12), b = Math.round(z / 12); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of cases.get(`${a + i},${b + j}`) ?? []) if (Math.hypot(q.x - x, q.z - z) < 5) return false; return true; };
    for (const q of vrais) { const ux = Math.cos(q.a), uz = Math.sin(q.a), n = Math.max(1, Math.floor((2 * q.l - 0.5) / 1)); for (let k = 0; k <= n; k++) { const e = (k - n / 2) * 1; quad(q.x - uz * e, q.z + ux * e, ux, uz, 1.5, 0.25); } }
    for (const r of routes) { if (r.sens || r.rang > 4 || r.l < 5) continue; let t = 3; for (let k = 2; k < r.p.length; k += 2) { const ax = r.p[k - 2], az = r.p[k - 1], dx = r.p[k] - ax, dz = r.p[k + 1] - az, l = Math.hypot(dx, dz); if (l < 0.3) continue; const ux = dx / l, uz = dz / l; for (; t < l; t += 4.33) { const x = ax + ux * t, z = az + uz * t; if (bord(x, z) < 2.5 || bord(x - uz * 2.4, z + ux * 2.4) < 0 || bord(x + uz * 2.4, z - ux * 2.4) < 0 || bord(x, z) > 7 || !loin(x, z)) continue; quad(x, z, ux, uz, 0.75, 0.06); } t -= l; } }
  } else for (const r of routes) {
    if (r.l < 5 || r.rang > 5) continue; const n = r.p.length / 2; let total = 0; for (let k = 1; k < n; k++) total += Math.hypot(r.p[k * 2] - r.p[k * 2 - 2], r.p[k * 2 + 1] - r.p[k * 2 - 1]);
    let fait = 0;
    for (let k = 1; k < n; k++) {
      const ax = r.p[k * 2 - 2], az = r.p[k * 2 - 1], dx = r.p[k * 2] - ax, dz = r.p[k * 2 + 1] - az, l = Math.hypot(dx, dz); if (l < 0.3) continue; const ux = dx / l, uz = dz / l;
      if (!r.sens && r.rang <= 4) for (let d = 4 - (fait % 4); d < l; d += 4) if (fait + d > 13 && fait + d < total - 13) quad(ax + ux * d, az + uz * d, ux, uz, 0.75, 0.06);
      if (total > 40 && !passages.length) for (const [ou, bout] of [[9 - fait, true], [total - 9 - fait, false]]) if (ou >= 0 && ou < l && bout !== null) for (let e = -r.l / 2 + 0.55; e < r.l / 2 - 0.3; e += 1) quad(ax + ux * ou - uz * e, az + uz * ou + ux * e, ux, uz, 1.3, 0.25);
      fait += l;
    }
  }
  // ailleurs que dans le Nord, les vrais passages (OpenStreetMap), dont les diagonales du grand carrefour de Shibuya
  for (const { p } of passages) {
    let total = 0, reste = 0.5; for (let k = 2; k < p.length; k += 2) total += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
    for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], l = Math.hypot(dx, dz); if (l < 0.05) continue; let d = reste; for (; d < l; d += 0.95) quad(p[k - 2] + (dx / l) * d, p[k - 1] + (dz / l) * d, dx / l, dz / l, 0.24, total > 22 ? 2.8 : 1.8); reste = d - l; }
  }
  return P;
}
/** Cette peinture, usée par les roues, taillée en carrés : on ne dessine que ceux d'autour. */
class Peinture {
  constructor(P, rayon, pas = 150) {
    this.groupe = new THREE.Group(); this.groupe.name = 'peinture'; this.rayon = rayon + pas * 0.7; const cases = new Map(); for (let k = 0; k < P.length; k += 18) { const x = Math.floor(P[k] / pas), z = Math.floor(P[k + 2] / pas), c = `${x},${z}`; let l = cases.get(c); if (!l) cases.set(c, (l = { x: (x + 0.5) * pas, z: (z + 0.5) * pas, P: [] })); for (let i = 0; i < 18; i++) l.P.push(P[k + i]); }
    const mat = new THREE.MeshLambertMaterial({ color: '#b9b7b0', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPe;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPe = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPe;').replace('#include <color_fragment>', 'float use = texture2D(tBruit, vPe / 1.9).r * .55 + texture2D(tBruit, vPe / 9.7).g * .45, grain = texture2D(tBruit, vPe / .37).r; diffuseColor.rgb *= .80 + .24 * grain; diffuseColor.a = (.94 - .30 * grain) * (1. - smoothstep(.56, .80, use + .16 * grain));'); }; mat.customProgramCacheKey = () => 'bola-peinture-v1';
    for (const l of cases.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(l.P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData = l; l.P = null; this.groupe.add(m); }
  }
  maj(x, z, bas) { for (const m of this.groupe.children) m.visible = bas && Math.hypot(m.userData.x - x, m.userData.z - z) < this.rayon; }
}

/** La promenade de Copacabana : un ruban de pavés noirs et blancs, en vagues le long de la mer. */
function promenade(lignes) {
  const [c, x] = toile(512, 256), r = alea(8), P = [], V = [], I = [], L = 11;
  x.fillStyle = '#d9d5ca'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#29292c';
  for (const d of [-256, 0, 256]) { x.beginPath(); for (let k = 0; k <= 64; k++) x.lineTo(k * 8, d + 64 + Math.sin((k / 64) * Math.PI * 2) * 46); for (let k = 64; k >= 0; k--) x.lineTo(k * 8, d + 192 + Math.sin((k / 64) * Math.PI * 2) * 46); x.fill(); }
  for (let j = 0; j < 32; j++) for (let k = 0; k < 64; k++) { x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.13})` : `rgba(255,255,255,${r() * 0.12})`; x.fillRect(k * 8, j * 8, 7, 7); }
  for (const { p } of lignes) {
    let s = 0; const n = p.length / 2, i0 = P.length / 3;
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(dx, dz) || 1; if (k) s += Math.hypot(p[k * 2] - p[k * 2 - 2], p[k * 2 + 1] - p[k * 2 - 1]);
      for (const c2 of [-1, 1]) { P.push(p[k * 2] - (dz / l) * c2 * (L / 2), 0.04, p[k * 2 + 1] + (dx / l) * c2 * (L / 2)); V.push(s / 6.4, c2 < 0 ? 0 : L / 2.75); }
      if (k) { const q = i0 + k * 2; I.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; m.name = 'promenade'; return m;
}

/** Ne garde de la ville que ce qui est à moins de r mètres de (x, z) : le décor d'un match. */
function garder(d, { x, z, r }) {
  const pres = (p) => { for (let k = 0; k < p.length; k += 2) if ((p[k] - x) ** 2 + (p[k + 1] - z) ** 2 < r * r) return true; return false; };
  for (const k of ['bats', 'routes', 'surfaces']) d[k] = d[k].filter((o) => pres(o.p)); for (const k of ['arbres', 'objets', 'passages', 'cheminees']) if (d[k]) d[k] = d[k].filter((a) => (a.x - x) ** 2 + (a.z - z) ** 2 < r * r);
  if (!d.releve) return; d.clotures = d.clotures.filter((o) => pres(o.p)); d.chaussee = d.chaussee.filter((p) => pres(p) || dedans(x, z, p)); // (un îlot plus grand que le décor garde son bord)
}
// Les essences relevées par la ville (releve.mjs) : celles d'arbres.js qui leur ressemblent, avec leurs feuilles et sans.
const GENRES = { 1: [0, 5], 2: [1, 5], 3: [2, 5], 4: [3, 3], 5: [0, 0], 6: [1, 0], 7: [5, 5], 8: [5, 1], 9: [7, 7], 10: [4, 4], 11: [6, 5], 12: [1, 3] }, JARDINS = [2, 5, 4, 3, 5, 0, 5, 7, 1, 2], LARGE = [0.46, 0.45, 0.38, 0.29, 0.46, 0.49, 0.22, 0.31];
/** Monte une ville. autour : { x, z, r }, seulement ce coin-là. fin : l'appareil dessine beaucoup (ordinateur) ; preparer({ donnees, solide }) rend les places à dégager ({ x, z, r }) : ni voiture, ni arbre, ni réverbère ; maisons({ donnees, solide, vitrines, portes }) rend les lieux où l'on entre (maisons.js). Rend { groupe, donnees, solide, maj(x, z, altitude), rue }. */
export async function monterVille(nom, sol, { fin = false, surProgres = () => {}, preparer = null, maisons = null, autour = null } = {}) {
  const v = VILLES[nom], grand = v.demi > 1000;
  const [tampon, tSol] = await Promise.all([
    fetch(`${BASE}${nom}.bin`).then((r) => { if (!r.ok) throw new Error(`${nom} : ${r.status}`); return r.arrayBuffer(); }),
    image(grand && !fin ? `${nom}-sol-tel.webp` : `${nom}-sol.webp`, { aniso: 8 }),
  ]);
  surProgres(0.4);
  const donnees = lireVille(tampon), px = grand ? 4096 : 2560; if (autour) garder(donnees, autour); const connus = reserver(nom, donnees, autour);
  const solide = creerSolide(donnees.bats, donnees.surfaces), sens0 = sensRues(donnees.routes, v.demi, px / 2), { plan, sens } = donnees.releve ? planChaussee(donnees.chaussee, v.demi, px, sens0) : { plan: planRues(donnees.routes, v.demi, px), sens: sens0 };
  // la distance à la bordure (m, positive sur la chaussée), lissée entre les pixels du plan
  const bord = (x, z) => { const u = ((x + v.demi) / (2 * v.demi)) * px - 0.5, w = ((z + v.demi) / (2 * v.demi)) * px - 0.5, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, o = j * px + i; return i < 0 || j < 0 || i + 1 >= px || j + 1 >= px ? -8 : ((plan[o] * (1 - a) + plan[o + 1] * a) * (1 - b) + (plan[o + px] * (1 - a) + plan[o + px + 1] * a) * b - 128) / 16; };
  const places = preparer?.({ donnees, solide, bord: donnees.releve ? bord : null }) ?? [], hors = (x, z) => !places.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < q.r * q.r), cache = cacheLeJeu(places), tPlan = new THREE.DataTexture(plan, px, px, THREE.RedFormat);
  tPlan.magFilter = THREE.LinearFilter; tPlan.minFilter = THREE.LinearMipmapLinearFilter; tPlan.generateMipmaps = true; tPlan.needsUpdate = true; await respirer();
  const tSens = new THREE.DataTexture(sens, px / 2, px / 2, THREE.RedFormat); tSens.needsUpdate = true; sol.poser(nom, { sol: tSol, plan: tPlan, sens: tSens, paves: places.filter((q) => PAVES[q.id]).map((q) => ({ x: q.x, z: q.z, r: PAVES[q.id] })) }); const U = sol.lumiere;
  // la brique est du Nord : ailleurs, des enduits et du béton peint (Rio plus clair que Tokyo)
  if (v.monde !== 'nord') for (const b of donnees.bats) { if (b.mur === 0 || (v.monde === 'rio' && b.mur === 2 && b.alea < 0.7)) b.mur = 1; }
  const groupe = new THREE.Group(); groupe.name = `ville-${nom}`; groupe.position.set(v.x, 0, v.z);
  // la distance au bord de la rue, lue dans le plan ; les grandes rues ont le leur, plus grossier
  const lire = (d, n) => (x, z) => { const i = Math.floor(((x + v.demi) / (2 * v.demi)) * n), j = Math.floor(((z + v.demi) / (2 * v.demi)) * n); return i < 0 || j < 0 || i >= n || j >= n ? -8 : (d[j * n + i] - 128) / 16; };
  const rueA = lire(plan, px), passanteA = lire(planRues(donnees.routes.filter((q) => q.rang <= 3 && q.l > 5), v.demi, 1024), 1024), vitrines = [], portes = [], ctx = { monde: v.monde, rueA, passanteA };
  const mat = eclairer(matiereBatiments(sol.uniformes, v.monde, v.demi), U, { recul: 0.7, ombrage: 0.3, mur: true }), carres = new Map();
  for (const b of donnees.bats) { if (b.monument) continue; const k = `${Math.floor(b.p[0] / CARRE)},${Math.floor(b.p[1] / CARRE)}`; if (!carres.has(k)) carres.set(k, []); carres.get(k).push(b); }
  const geos = []; let fait = 0; for (const l of carres.values()) { const geo = tisser(l, { ...ctx, vitrines, portes }); if (geo.attributes.position.count) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.layers.enable(1); groupe.add(m); geos.push(geo); } if (++fait % 6 === 0) { surProgres(0.4 + (0.5 * fait) / carres.size); await respirer(); } }
  const lieux = await monter(connus, { U, monde: v.monde, fin }); groupe.add(lieux.groupe); geos.push(...lieux.geos);
  // les maisons où l'on entre, choisies une fois les façades cousues : le mur leur fait la place, la rue reste libre devant
  const ouvertes = maisons?.({ donnees, solide, vitrines, portes }) ?? [], magasins = vitrines.filter((q) => !q.prise); for (const q of ouvertes) { const b = q.genre === 'boutique'; if (q.mur) percer(q.mur); places.push({ x: q.x + q.nx * 1.7, z: q.z + q.nz * 1.7, r: b ? 3.6 : 2, porte: q }); }
  const sportifs = creerTerrains(donnees.surfaces, { monde: v.monde, mer: REGIONS[v.monde].mer, U, fin, libre: (x, z) => !solide.hauteur(x, z) }); groupe.add(sportifs.groupe); await respirer();
  // les arbres : chaque essence, pleine de près, simplifiée plus loin
  const r = alea(27), sports = donnees.surfaces.filter((s) => s.genre && s.genre <= SURFACE.PISTE), lignes = (g) => donnees.surfaces.filter((s) => s.genre === g), semis = [], matA = matiereArbres(U, v.monde, { decoupe: fin }), portee = fin ? 460 : 280, PRES = fin ? 80 : 50;
  const especes = essences(v.monde, fin).map((q) => ({ ...q, l: [], c: q.teintes.map((t) => new THREE.Color(t)) })), hauts = especes.filter((q) => q.haut), choisir = (genre) => { if (genre && hauts.length) return hauts[Math.floor(r() * hauts.length)]; let t = r(); for (const q of especes) if ((t -= q.part) < 0) return q; return especes[0]; };
  const releves = donnees.releve && ((a) => { // l'essence, la hauteur et l'ampleur que la ville et le laser ont mesurées ; par quartier, les mêmes sont nus
    const k = Math.floor(alea(Math.round(a.x * 7 + a.z * 13))() * JARDINS.length), nu = alea(Math.floor(a.x / 140) * 61 + Math.floor(a.z / 140) * 17 + a.g)() < 0.34, n = GENRES[a.g]?.[nu ? 1 : 0] ?? JARDINS[k], q = especes[n], h = Math.max(2.2, a.h * (0.95 + r() * 0.1)), t = q.teintes.length;
    return [q, { x: a.x, z: a.z, r: r() * 6.28, e: (h / 1.08) * Math.min(1.55, Math.max(0.62, a.r / (h * LARGE[n]))), ey: h / 1.08, c: q.c[Math.floor(r() * t)].clone().multiplyScalar(0.82 + r() * 0.36), genre: +!!q.haut }]; });
  const arbres = donnees.arbres.filter((a) => !sports.some((s) => dedans(a.x, a.z, s.p)) && hors(a.x, a.z)).map((a) => { if (releves) { const [q, o] = releves(a); if (cache(a.x, a.z, o.e * 0.4)) return null; q.l.push(o); return o; } const q = choisir(a.genre), o = { x: a.x, z: a.z, r: r() * 6.28, e: a.t * q.e * (0.92 + r() * 0.2), c: q.c[Math.floor(r() * q.c.length)].clone().multiplyScalar(0.82 + r() * 0.36), genre: a.genre }; if (cache(a.x, a.z, o.e * 0.4)) return null; q.l.push(o); return o; }).filter(Boolean);
  for (const q of especes) if (q.l.length) { const n = Math.ceil((fin ? 130 : 60) * Math.max(0.3, q.l.length / arbres.length * 1.6)), a = new Semis(q.pres(), matA, n, PRES, q.l), b = new Semis(q.loin(), matA, Math.ceil((fin ? 1300 : 420) * (releves ? 1.35 : 1) * Math.max(0.2, q.l.length / arbres.length * 1.4)), portee, q.l, false, a); semis.push(a, b); }
  // la rue : voitures garées, lampadaires, mobilier (mobilier.js)
  const terrain = (x, z) => sports.some((s) => dedans(x, z, s.p)), cadres = sports.map((s) => rectangle(s.p)).filter(Boolean), contre = (x, z) => cadres.some((t) => { const i = x - t.x, j = z - t.z; return Math.abs(i * t.ux + j * t.uz) < t.a + 3 && Math.abs(j * t.ux - i * t.uz) < t.b + 3; }); let releve = null;
  if (donnees.releve) { donnees.clotures = degager(donnees.clotures, (x, z) => hors(x, z) && !contre(x, z)); releve = relever({ d: donnees, solide, hors, cache, terrain: contre, bord }); solide.clore(donnees.clotures); await respirer(); }
  // les corniches, les appuis, les lucarnes, les murets des cours : autour du joueur seulement
  const reliefs = v.monde === 'nord' ? new Reliefs({ bats: donnees.bats, clotures: donnees.clotures ?? [], ctx, mat, groupe, rayon: fin ? 200 : 95, libre: (x, z) => !ouvertes.some((q) => Math.hypot(q.x - x, q.z - z) < (q.genre === 'boutique' ? 3.9 : 1.15)) }) : null;
  const meubles = meubler({ d: donnees, releve, monde: v.monde, solide, hors, cache, pres: places, vitrines: magasins, portes, fin, U, r, promenade: lignes(SURFACE.PROMENADE), terrain, rueA }), { autos, mats } = meubles;
  solide.garer(autos); solide.planter(arbres, 0.2, 3.2); solide.planter(mats, 0.09, 5); for (const [l, r2, h] of [...meubles.obstacles, ...sportifs.murs]) solide.planter(l, r2, h);
  const peinture = new Peinture(marquage(donnees.routes, lignes(SURFACE.PASSAGE), releve && { passages: donnees.passages, bord }), fin ? 420 : 260); groupe.add(peinture.groupe, meubles.extra); if (lignes(SURFACE.PROMENADE).length) groupe.add(promenade(lignes(SURFACE.PROMENADE)));
  for (const q of meubles.lots) { if (q.vernis) eclairer(q.mat, U, { vernis: q.vernis, ombrage: 0.2 }); const a = new Semis(q.geo, q.mat, q.max, q.rayon, q.l, q.ombre); if (q.lumiere) { a.mesh.receiveShadow = false; a.mesh.renderOrder = 4; } semis.push(a); if (q.loin) semis.push(new Semis(q.loin.geo, q.mat, q.loin.max, q.loin.rayon, q.l, false, a)); }
  if (releve) semis.push(new Fusion(releve.menus, meubles.objets, fin ? 90000 : 42000, fin ? 110 : 60), new Fusion(releve.hautes, meubles.objets, fin ? 24000 : 12000, fin ? 320 : 190), new Ruban(releve.grilles, fin ? 3400 : 1500, fin ? 300 : 160)); // (un seul maillage chacun)
  for (const s of semis) { s.mesh.visible = false; s.mesh.layers.enable(1); groupe.add(s.mesh); }
  groupe.traverse((o) => { for (const m of [].concat(o.material ?? [])) if (m !== mat && (m.isMeshLambertMaterial || m.isMeshStandardMaterial)) eclairer(m, U); });
  surProgres(1);
  return {
    nom, groupe, donnees, solide, bord, autos, lieux: lieux.lieux, ombres: [...geos, ...semis.filter((q) => q.mesh.isInstancedMesh && q.mesh.castShadow).map((q) => q.mesh)], geos,
    // ce qui éclaire et ce qui assombrit le sol, vu du ciel (lumiere.js, creerPres)
    lampes: [...meubles.lampes, ...sportifs.lampes, ...magasins.map((q) => ({ x: q.x + q.nx * 0.2, z: q.z + q.nz * 0.2, r: 5 + Math.min(4, q.l * 0.35), c: [1.15, 0.88, 0.55], nx: q.nx, nz: q.nz })), ...ouvertes.map((q) => ({ x: q.x + q.nx * 0.3, z: q.z + q.nz * 0.3, ...(q.genre === 'boutique' ? { r: 7.5, c: [1.8, 1.55, 1.2] } : { r: 4.6, c: [1.3, 0.95, 0.55] }), nx: q.nx, nz: q.nz }))], maisons: ouvertes, taches: [...arbres.map((q) => ({ x: q.x, z: q.z, r: 1.5 + q.e * 0.12, a: 0.42 })), ...autos.map((q) => ({ x: q.x, z: q.z, r: 2.6, a: 0.8 }))],
    rue: (x, z, l) => rueProche(donnees.routes, x, z, l),
    /** (x, z) dans le repère de la ville ; de haut, les petits objets ne se voient pas. */
    maj(x, z, altitude) { const bas = altitude < 260; peinture.maj(x, z, bas); if (reliefs) { reliefs.voir(bas); if (bas) reliefs.maj(x, z); } for (const s of semis) { s.mesh.visible = bas; if (bas) s.maj(x, z); } sportifs.maj(x, z, bas); lieux.maj(x, z, bas); },
    liberer() { groupe.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); mat.dispose(); lieux.liberer(); },
  };
}
