// Bola 27 : la tête 3D d'un joueur faite par Tripo (15/12/2026, Sabri, vocal : têtes Tripo à partir de la carte ou d'un
// scan où l'on tourne la tête ; « garder les traits » mais « pas un rendu réaliste », style Fortnite / jaquette Bola 27 ;
// « que la tête », le cou est le nôtre ; les visages seulement, corps et tenues restent les nôtres).
//
// Ce que Tripo renvoie (un buste : tête, cou, un peu d'épaules, texture photo) est ramené ici à notre convention, la
// même que tete-kit.js et tete-pate.js : haut de 2 du menton au sommet du crâne, le visage vers +z, l'origine à la base
// du crâne (userData.kit = true : personnage.js le met à l'échelle des têtes du kit).
//   1. le recalage : le sommet, le cou (la tranche la plus étroite sous la tête) et le menton (le point le plus bas du
//      devant du visage au-dessus du cou) sont trouvés sur le maillage ; la tête est mise à la taille des têtes du kit
//      (24 cm du menton au sommet), centrée, le menton au même endroit pour tous ;
//   2. le cou : tout ce qui est sous le menton est ramené sur un cou de profil fixe, qui finit exactement comme celui
//      des têtes du kit (la même ellipse, à la même hauteur) : la jonction avec nos corps est la même pour tous ; les
//      épaules de Tripo sont retirées ;
//   3. le style : la texture photo est aplatie (lissée puis réduite à quelques couleurs franches) et la peau du cou glisse
//      vers la teinte de nos corps (PEAUX) : on garde les traits, pas le grain de la photo ; matière mate « pâte ».
// Le modèle GLB est gardé sur l'appareil (IndexedDB) : Tripo l'efface au bout de 7 jours.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PEAUX } from './tete-pate.js';

// les repères des têtes du kit (tete-kit.js), en mètres depuis l'os de la tête
const Y_MENTON = -0.028, Y_HAUT = 0.212, LEVER = 0.02, UNITE = 2 / (Y_HAUT - Y_MENTON);
const Z_AVANT = 0.133, Z_ARRIERE = -0.106;
// le cou : du dessous du menton au bas du cou du kit, où il entre dans le col de nos tenues
const COU_HAUT = -0.035, COU_BAS = -0.056, COU_BAS_RX = 0.045, COU_BAS_RZ = 0.052, COU_BAS_Z = -0.028;
const lisse = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ── les têtes prêtes, par identifiant (la page les pose avant de lancer le match) ──
const TETES = new Map();
/** Garde une tête prête (objet rendu par creerTeteTripo) sous un identifiant. */
export function enregistrerTete3d(id, objet) { TETES.get(id)?.userData.dispose?.(); TETES.set(id, objet); }
/** Une copie de la tête gardée (géométrie et matière partagées), ou null. */
export function teteTripoPour(id) {
  const o = id ? TETES.get(id) : null;
  if (!o) return null;
  const c = o.clone();
  c.userData = { kit: true, tripo: true, dispose: () => {} }; // les copies ne libèrent rien : l'original garde ses ressources
  c.name = 'tete_pate';
  return c;
}

// ── le stockage sur l'appareil ──
const BASE = 'bola27', MAGASIN = 'tetes';
const ouvrir = () => new Promise((ok, non) => {
  const r = indexedDB.open(BASE, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
  r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error);
});
/** Garde le GLB d'une tête sur l'appareil. */
export async function garderGlb(id, octets) {
  const db = await ouvrir();
  await new Promise((ok, non) => { const t = db.transaction(MAGASIN, 'readwrite'); t.objectStore(MAGASIN).put(octets, id); t.oncomplete = ok; t.onerror = () => non(t.error); });
  db.close();
}
/** Le GLB gardé (ArrayBuffer) ou null. */
export async function lireGlb(id) {
  try {
    const db = await ouvrir();
    const v = await new Promise((ok, non) => { const r = db.transaction(MAGASIN).objectStore(MAGASIN).get(id); r.onsuccess = () => ok(r.result ?? null); r.onerror = () => non(r.error); });
    db.close();
    return v;
  } catch { return null; }
}

// ── le style : la texture aplatie ──
function aplatir(image, nCouleurs = 10) {
  const T = 512, c = document.createElement('canvas');
  c.width = c.height = T;
  const g = c.getContext('2d', { willReadFrequently: true });
  // lissée : réduite puis agrandie (le grain de peau, les pores, le bruit de la photo disparaissent)
  const p = document.createElement('canvas'); p.width = p.height = 128;
  const gp = p.getContext('2d'); gp.imageSmoothingQuality = 'high'; gp.drawImage(image, 0, 0, 128, 128);
  g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, T, T);
  const d = g.getImageData(0, 0, T, T), D = d.data;
  // quelques couleurs franches : k-moyennes sur un échantillon
  const ech = [];
  for (let i = 0; i < D.length; i += 4 * 37) ech.push([D[i], D[i + 1], D[i + 2]]);
  let cen = Array.from({ length: nCouleurs }, (_, k) => ech[Math.floor((k + 0.5) * ech.length / nCouleurs)].slice());
  for (let it = 0; it < 8; it++) {
    const s = cen.map(() => [0, 0, 0, 0]);
    for (const q of ech) { let m = 0, dm = Infinity; cen.forEach((c2, k) => { const e = (q[0] - c2[0]) ** 2 + (q[1] - c2[1]) ** 2 + (q[2] - c2[2]) ** 2; if (e < dm) { dm = e; m = k; } }); s[m][0] += q[0]; s[m][1] += q[1]; s[m][2] += q[2]; s[m][3]++; }
    cen = cen.map((c2, k) => (s[k][3] ? [s[k][0] / s[k][3], s[k][1] / s[k][3], s[k][2] / s[k][3]] : c2));
  }
  // chaque pixel prend la couleur franche la plus proche, mélangée à 25 % de la sienne (les dégradés du modelé restent)
  for (let i = 0; i < D.length; i += 4) {
    let m = 0, dm = Infinity;
    for (let k = 0; k < cen.length; k++) { const e = (D[i] - cen[k][0]) ** 2 + (D[i + 1] - cen[k][1]) ** 2 + (D[i + 2] - cen[k][2]) ** 2; if (e < dm) { dm = e; m = k; } }
    for (let k = 0; k < 3; k++) D[i + k] = cen[m][k] * 0.75 + D[i + k] * 0.25;
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/**
 * Le GLB de Tripo → la tête de Bola 27 (THREE.Mesh). apparence : sa peau (index PEAUX) donne la teinte du bas du cou,
 * celle de nos corps. style : 'aplats' (par défaut) ou 'photo' (la texture de Tripo telle quelle, pour comparer).
 */
export async function creerTeteTripo(octets, apparence = {}, { style = 'aplats' } = {}) {
  const gltf = await new GLTFLoader().parseAsync(octets, '');
  gltf.scene.updateMatrixWorld(true);
  const geos = [];
  let carte = null;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    geos.push(g.index ? g : g); carte ??= o.material?.map ?? null;
  });
  if (!geos.length) throw new Error('modèle vide');
  const geo = geos.length > 1 ? mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false) : geos[0];
  const P = geo.attributes.position, n = P.count;

  // 1. les repères. Tranches horizontales : la largeur (x) de chacune
  geo.computeBoundingBox();
  const b = geo.boundingBox, H = b.max.y - b.min.y, NT = 80;
  const tranche = (y) => Math.max(0, Math.min(NT - 1, Math.floor(((b.max.y - y) / H) * NT)));
  const xmin = new Float32Array(NT).fill(Infinity), xmax = new Float32Array(NT).fill(-Infinity), zmin = new Float32Array(NT).fill(Infinity), zmax = new Float32Array(NT).fill(-Infinity);
  for (let i = 0; i < n; i++) { const t = tranche(P.getY(i)), x = P.getX(i), z = P.getZ(i); if (x < xmin[t]) xmin[t] = x; if (x > xmax[t]) xmax[t] = x; if (z < zmin[t]) zmin[t] = z; if (z > zmax[t]) zmax[t] = z; }
  const larg = (t) => (xmax[t] > xmin[t] ? xmax[t] - xmin[t] : 0);
  // la tranche la plus large dans la moitié du haut (les tempes, les oreilles), puis le cou : la plus étroite en dessous
  let tMax = 0;
  for (let t = 0; t < NT * 0.55; t++) if (larg(t) > larg(tMax)) tMax = t;
  let tCou = Math.min(NT - 1, tMax + 4);
  for (let t = tMax + 4; t < NT * 0.92; t++) { if (larg(t) && larg(t) < larg(tCou)) tCou = t; if (larg(t) > larg(tCou) * 1.6) break; } // les épaules : on s'arrête
  const yCou = b.max.y - ((tCou + 0.5) / NT) * H;
  // le devant : du côté où le nez dépasse (Tripo pose en principe le visage vers +z ; sinon on retourne la tête)
  const tNez = Math.round(tMax + (tCou - tMax) * 0.45);
  const zc = (zmax[tMax] + zmin[tMax]) / 2;
  const retourner = zc - zmin[tNez] > zmax[tNez] - zc + 0.02 * H;
  if (retourner) { geo.rotateY(Math.PI); geo.computeBoundingBox(); }
  // le menton : le point le plus bas du devant (au milieu en x), au-dessus du cou
  const bb = geo.boundingBox, cx = (bb.max.x + bb.min.x) / 2;
  let zAvant = -Infinity;
  for (let i = 0; i < n; i++) if (P.getY(i) > yCou) zAvant = Math.max(zAvant, P.getZ(i));
  let yMenton = Infinity;
  const demiTete = larg(tMax) / 2;
  for (let i = 0; i < n; i++) {
    const y = P.getY(i); if (y < yCou - 0.15 * demiTete) continue;
    if (Math.abs(P.getX(i) - cx) < 0.25 * demiTete && P.getZ(i) > zAvant - 0.45 * demiTete && y < yMenton) yMenton = y;
  }
  if (!Number.isFinite(yMenton)) yMenton = yCou;
  const yHaut = bb.max.y;
  // la tête seule (au-dessus du cou) : son milieu en z
  let za = Infinity, zb = -Infinity;
  for (let i = 0; i < n; i++) if (P.getY(i) > yMenton) { const z = P.getZ(i); if (z < za) za = z; if (z > zb) zb = z; }

  // 2. à la taille et à la place des têtes du kit (en mètres depuis l'os de la tête)
  const s = (Y_HAUT - Y_MENTON) / Math.max(1e-6, yHaut - yMenton);
  const zMil = (za + zb) / 2, zCible = (Z_AVANT + Z_ARRIERE) / 2;
  for (let i = 0; i < n; i++) P.setXYZ(i, (P.getX(i) - cx) * s, Y_MENTON + (P.getY(i) - yMenton) * s, zCible + (P.getZ(i) - zMil) * s);

  // le cou : sous le menton, chaque point glisse vers un cou de profil fixe, qui finit comme celui du kit
  // (la section du cou de Tripo juste sous le menton → l'ellipse du bas du cou du kit) ; plus bas, rien (les épaules)
  const yC = COU_HAUT;
  let rx0 = 0, rz0 = 0, z0 = 0, k0 = 0;
  for (let i = 0; i < n; i++) { const y = P.getY(i); if (Math.abs(y - yC) < 0.006) { rx0 = Math.max(rx0, Math.abs(P.getX(i))); z0 += P.getZ(i); k0++; } }
  z0 = k0 ? z0 / k0 : COU_BAS_Z;
  for (let i = 0; i < n; i++) { const y = P.getY(i); if (Math.abs(y - yC) < 0.006) rz0 = Math.max(rz0, Math.abs(P.getZ(i) - z0)); }
  rx0 = rx0 || COU_BAS_RX * 1.2; rz0 = rz0 || COU_BAS_RZ * 1.2;
  const cou = new Float32Array(n); // 0 : la tête ; 1 : le bas du cou (la teinte de nos corps)
  for (let i = 0; i < n; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (y >= yC) continue;
    // devant le cou (le dessous du menton, la barbe) : laissé tant qu'il est au-dessus de la ligne du cou
    const u = lisse(yC - y, 0, yC - COU_BAS); // 0 en haut du cou, 1 en bas
    const yy = Math.max(COU_BAS, y);
    const ang = Math.atan2((z - z0) / rz0, x / rx0);
    const rx = rx0 + (COU_BAS_RX - rx0) * u, rz = rz0 + (COU_BAS_RZ - rz0) * u, zz = z0 + (COU_BAS_Z - z0) * u;
    // la distance d'origine, ramenée sur le profil (les points du dedans restent dedans)
    const r = Math.min(1, Math.hypot(x / rx0, (z - z0) / rz0));
    const m = lisse(yC - y, 0, 0.008); // une transition douce sur 8 mm
    x = x + (Math.cos(ang) * rx * r - x) * m;
    z = z + (zz + Math.sin(ang) * rz * r - z) * m;
    y = y + (yy - y) * m;
    P.setXYZ(i, x, y, z);
    cou[i] = u;
  }
  // les triangles tout en bas (les épaules ramenées sur le fond du cou) sont retirés
  const idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: n }, (_, i) => i);
  const garde = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], c = idx[t + 1], d = idx[t + 2];
    if (P.getY(a) <= COU_BAS + 1e-4 && P.getY(c) <= COU_BAS + 1e-4 && P.getY(d) <= COU_BAS + 1e-4) continue;
    garde.push(a, c, d);
  }
  geo.setIndex(garde);
  // à notre convention : relevée de LEVER, à l'échelle (hauteur 2 du menton au sommet)
  for (let i = 0; i < n; i++) P.setXYZ(i, P.getX(i) * UNITE, (P.getY(i) + LEVER) * UNITE, P.getZ(i) * UNITE);
  P.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox(); geo.computeBoundingSphere();

  // 3. le style et la jonction : le bas du cou glisse vers la teinte de nos corps
  const peau = new THREE.Color(PEAUX[Math.max(0, Math.min(PEAUX.length - 1, Math.round(+apparence.peau || 2)))]);
  let map = null, moy = new THREE.Color(1, 1, 1);
  if (carte?.image) {
    map = style === 'photo' ? carte : aplatir(carte.image);
    if (style === 'photo') { map.colorSpace = THREE.SRGBColorSpace; }
    // la teinte moyenne de la peau du cou dans la texture (là où le cou commence), pour la ramener vers celle des corps
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(carte.image, 0, 0, 64, 64);
    const D = g.getImageData(0, 0, 64, 64).data, UV = geo.attributes.uv;
    let r = 0, gg = 0, bl = 0, k = 0;
    for (let i = 0; i < n; i++) if (cou[i] > 0.05 && cou[i] < 0.5) {
      const u = Math.max(0, Math.min(63, Math.floor(UV.getX(i) * 64))), v = Math.max(0, Math.min(63, Math.floor(UV.getY(i) * 64))), o = (v * 64 + u) * 4;
      r += D[o]; gg += D[o + 1]; bl += D[o + 2]; k++;
    }
    if (k) moy = new THREE.Color().setRGB(r / k / 255, gg / k / 255, bl / k / 255, THREE.SRGBColorSpace);
  }
  const vc = new Float32Array(n * 3), facteur = new THREE.Color(map ? peau.r / Math.max(0.05, moy.r) : 1, map ? peau.g / Math.max(0.05, moy.g) : 1, map ? peau.b / Math.max(0.05, moy.b) : 1);
  for (let i = 0; i < n; i++) {
    const f = lisse(cou[i], 0.1, 0.85);
    const base = map ? new THREE.Color(1, 1, 1) : peau;
    const c = base.clone().lerp(map ? facteur : peau, f);
    vc[i * 3] = c.r; vc[i * 3 + 1] = c.g; vc[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(vc, 3));
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.66, metalness: 0 });
  const tete = new THREE.Mesh(geo, mat);
  tete.name = 'tete_pate'; tete.castShadow = true; tete.frustumCulled = false;
  tete.userData.kit = true; tete.userData.tripo = true;
  tete.userData.reperes = { retourner, yMenton, yCou, yHaut };
  tete.userData.dispose = () => { geo.dispose(); mat.dispose(); if (map && map !== carte) map.dispose(); };
  return tete;
}
