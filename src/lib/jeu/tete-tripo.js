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
const Y_YEUX = 0.098, Y_MENTON = -0.028, Y_HAUT = 0.212, LEVER = 0.02, UNITE = 2 / (Y_HAUT - Y_MENTON);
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
function aplatir(image, lisser = true) {
  // (17/12, premier essai sur Zak) des aplats par k-moyennes donnaient un visage en taches : on garde le dessin
  // (yeux, sourcils, bord de barbe, là où la couleur change d'un coup) et on lisse seulement les surfaces (peau,
  // cheveux), puis un peu plus de couleur : la peau nette des jeux, pas le grain de la photo.
  const T = 1024, c = document.createElement('canvas');
  c.width = c.height = T;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, T, T);
  if (!lisser) return c;
  const d = g.getImageData(0, 0, T, T), D = d.data;
  const p = document.createElement('canvas'); p.width = p.height = 160;
  const gp = p.getContext('2d'); gp.imageSmoothingQuality = 'high'; gp.drawImage(image, 0, 0, 160, 160);
  const l = document.createElement('canvas'); l.width = l.height = T;
  const gl = l.getContext('2d', { willReadFrequently: true }); gl.imageSmoothingQuality = 'high'; gl.drawImage(p, 0, 0, T, T);
  const L = gl.getImageData(0, 0, T, T).data;
  for (let i = 0; i < D.length; i += 4) {
    const e = Math.abs(D[i] - L[i]) + Math.abs(D[i + 1] - L[i + 1]) + Math.abs(D[i + 2] - L[i + 2]);
    const w = Math.min(1, Math.max(0, (e - 18) / 60)); // 0 : surface lisse, 1 : trait
    let r = L[i] + (D[i] - L[i]) * w, v = L[i + 1] + (D[i + 1] - L[i + 1]) * w, bl = L[i + 2] + (D[i + 2] - L[i + 2]) * w;
    const m = (r + v + bl) / 3; // un peu plus de couleur, un peu plus de contraste
    r = 128 + (m + (r - m) * 1.08 - 128) * 1.05; v = 128 + (m + (v - m) * 1.08 - 128) * 1.05; bl = 128 + (m + (bl - m) * 1.08 - 128) * 1.05;
    D[i] = r; D[i + 1] = v; D[i + 2] = bl;
  }
  g.putImageData(d, 0, 0);
  return c;
}

/**
 * Le GLB de Tripo → la tête de Bola 27 (THREE.Mesh). apparence : sa peau (index PEAUX) donne la teinte du bas du cou,
 * celle de nos corps. style : 'aplats' (par défaut) ou 'photo' (la texture de Tripo telle quelle, pour comparer).
 */
export async function creerTeteTripo(octets, apparence = {}, { style = 'aplats' } = {}) {
  // un ArrayBuffer (fetch, IndexedDB) ou une vue Uint8Array : GLTFLoader ne lit que le premier
  const tampon = ArrayBuffer.isView(octets) ? octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength) : octets;
  const gltf = await new GLTFLoader().parseAsync(tampon, '');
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

  // 0. l'orientation. Tripo ne pose pas toujours le visage vers +z (le 17/12, sur Zak, il regardait vers +x) :
  // l'axe des épaules est le plus long en bas du buste ; le devant est le côté de l'autre axe où le nez dépasse
  // le plus du milieu du crâne, à mi-hauteur de la tête.
  geo.computeBoundingBox();
  {
    const b0 = geo.boundingBox, H0 = b0.max.y - b0.min.y;
    const bande = (y0, y1) => { const r = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, sx: 0, sz: 0, k: 0 };
      for (let i = 0; i < n; i++) { const y = P.getY(i); if (y < y0 || y > y1) continue; const x = P.getX(i), z = P.getZ(i);
        r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.z0 = Math.min(r.z0, z); r.z1 = Math.max(r.z1, z); r.sx += x; r.sz += z; r.k++; }
      return r; };
    const bas = bande(b0.min.y, b0.min.y + 0.12 * H0);
    const epaulesX = bas.k && (bas.x1 - bas.x0) >= (bas.z1 - bas.z0);
    const crane = bande(b0.max.y - 0.2 * H0, b0.max.y), visage = bande(b0.max.y - 0.5 * H0, b0.max.y - 0.3 * H0);
    let angle = 0;
    if (epaulesX) { const c = (crane.z0 + crane.z1) / 2; angle = visage.z1 - c >= c - visage.z0 ? 0 : Math.PI; }
    else { const c = (crane.x0 + crane.x1) / 2; angle = visage.x1 - c >= c - visage.x0 ? -Math.PI / 2 : Math.PI / 2; }
    if (angle) { geo.rotateY(angle); geo.computeBoundingBox(); }
    var tourne = angle;
  }
  // 1. les repères. Tranches horizontales : la largeur (x) de chacune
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
  const retourner = zc - zmin[tNez] > zmax[tNez] - zc + 0.02 * H; // contrôle seulement (l'orientation est faite plus haut)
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
  // la nuque : le col de dos de la photo fait une bosse au-dessus du cou ; derrière la tête, sous la ligne du menton,
  // on la ramène doucement sur le profil du cou
  for (let i = 0; i < n; i++) {
    const y = P.getY(i), z = P.getZ(i);
    if (y >= Y_MENTON + 0.03 || y < yC || z >= zCible) continue;
    const m = lisse(Y_MENTON + 0.03 - y, 0, 0.03) * lisse(zCible - z, 0, 0.02);
    const x = P.getX(i), ang = Math.atan2((z - z0) / rz0, x / rx0), r = Math.min(1, Math.hypot(x / rx0, (z - z0) / rz0));
    P.setXYZ(i, x + (Math.cos(ang) * rx0 * r - x) * m, y, z + (z0 + Math.sin(ang) * rz0 * r - z) * m);
  }
  // le bas du cou et la nuque sous la ligne du menton seront repeints de la peau du front (sinon le col du maillot
  // de la photo reste peint dessus) : on note ces points, et l'endroit du front dans la texture
  const peindre = new Uint8Array(n);
  let front = -1;
  {
    let zf = -Infinity;
    for (let i = 0; i < n; i++) { const y = P.getY(i); if (Math.abs(P.getX(i)) < 0.015 && Math.abs(y - (Y_YEUX + 0.035)) < 0.012 && P.getZ(i) > zf) { zf = P.getZ(i); front = i; } }
    for (let i = 0; i < n; i++) if (cou[i] > 0.12 || (P.getY(i) < Y_MENTON + 0.04 && P.getZ(i) < zCible)) peindre[i] = 1;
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
    const c = aplatir(carte.image, style !== 'photo'), T = c.width, g = c.getContext('2d', { willReadFrequently: true });
    const UV = geo.attributes.uv, I = geo.index.array;
    // la peau du front, lue dans la texture, puis peinte sur chaque triangle du cou et de la nuque (un peu débordée :
    // pas de liseré du col au bord)
    if (front >= 0) {
      const px = g.getImageData(Math.max(0, Math.min(T - 3, Math.round(UV.getX(front) * T) - 1)), Math.max(0, Math.min(T - 3, Math.round(UV.getY(front) * T) - 1)), 3, 3).data;
      let r = 0, v = 0, bl = 0; for (let k = 0; k < px.length; k += 4) { r += px[k]; v += px[k + 1]; bl += px[k + 2]; }
      moy = new THREE.Color().setRGB(r / 9 / 255, v / 9 / 255, bl / 9 / 255, THREE.SRGBColorSpace);
      g.fillStyle = g.strokeStyle = `rgb(${Math.round(r / 9)},${Math.round(v / 9)},${Math.round(bl / 9)})`;
      g.lineWidth = 3; g.lineJoin = 'round';
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], b2 = I[t + 1], d = I[t + 2];
        if (!(peindre[a] || peindre[b2] || peindre[d])) continue;
        g.beginPath(); g.moveTo(UV.getX(a) * T, UV.getY(a) * T); g.lineTo(UV.getX(b2) * T, UV.getY(b2) * T); g.lineTo(UV.getX(d) * T, UV.getY(d) * T); g.closePath(); g.fill(); g.stroke();
      }
    }
    map = new THREE.CanvasTexture(c);
    map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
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
  tete.userData.reperes = { tourne, retourner, yMenton, yCou, yHaut };
  tete.userData.dispose = () => { geo.dispose(); mat.dispose(); if (map) map.dispose(); carte?.dispose?.(); };
  return tete;
}
