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
import { creerTeteMaison } from './tete-maison.js';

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
/** La couleur de peau de la tête gardée (têtes « maison », tete-maison.js) : celle du corps s'y accorde. null sinon. */
export const teinteTete3d = (id) => (id ? TETES.get(id)?.userData.teinte ?? null : null);
/** Une copie de la tête gardée (géométrie et matière partagées), ou null. */
export function teteTripoPour(id) {
  const o = id ? TETES.get(id) : null;
  if (!o) return null;
  const c = o.clone();
  c.userData = { kit: true, tripo: true, maison: !!o.userData.maison, dispose: () => {} }; // les copies ne libèrent rien : l'original garde ses ressources
  c.name = 'tete_pate';
  return c;
}

/** Un fichier image (Blob) → une image prête à dessiner. */
const imageDe = (blob) => new Promise((ok, non) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); non(new Error('image')); }; im.src = u; });
/**
 * Prépare une tête gardée et la pose sous son identifiant. contenu : un GLB de Tripo (ArrayBuffer), ou les deux portraits
 * d'une tête « maison » ({ face, profil }, des Blob ; tete-maison.js).
 */
export async function poserTete(id, contenu, apparence = {}, options = {}) {
  if (contenu?.face) {
    const t = await creerTeteMaison(await imageDe(contenu.face), await imageDe(contenu.profil));
    if (!t) throw new Error('kit absent');
    enregistrerTete3d(id, t);
  } else enregistrerTete3d(id, await creerTeteTripo(contenu, apparence, options));
}

// ── le stockage sur l'appareil ──
const BASE = 'bola27', MAGASIN = 'tetes';
const ouvrir = () => new Promise((ok, non) => {
  const r = indexedDB.open(BASE, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
  r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error);
});
/** Garde une tête sur l'appareil : un GLB de Tripo, ou les deux portraits d'une tête « maison ». */
export async function garderGlb(id, octets) {
  const db = await ouvrir();
  await new Promise((ok, non) => { const t = db.transaction(MAGASIN, 'readwrite'); t.objectStore(MAGASIN).put(octets, id); t.oncomplete = ok; t.onerror = () => non(t.error); });
  db.close();
}
/** Les identifiants des têtes gardées sur l'appareil (la plus récente d'abord, d'après l'ordre d'écriture si connu). */
export async function listerGlb() {
  try {
    const db = await ouvrir();
    const v = await new Promise((ok, non) => { const r = db.transaction(MAGASIN).objectStore(MAGASIN).getAllKeys(); r.onsuccess = () => ok(r.result ?? []); r.onerror = () => non(r.error); });
    db.close();
    return v.map(String);
  } catch { return []; }
}
/** La tête gardée (ArrayBuffer, ou { face, profil }) ou null. */
export async function lireGlb(id) {
  try {
    const db = await ouvrir();
    const v = await new Promise((ok, non) => { const r = db.transaction(MAGASIN).objectStore(MAGASIN).get(id); r.onsuccess = () => ok(r.result ?? null); r.onerror = () => non(r.error); });
    db.close();
    return v;
  } catch { return null; }
}

// ── le style : la texture aplatie ──
function aplatir(image, niveau = 1) {
  // (17/12, premier essai sur Zak) des aplats par k-moyennes donnaient un visage en taches : on garde le dessin
  // (yeux, sourcils, bord de barbe, là où la couleur change d'un coup) et on lisse seulement les surfaces (peau,
  // cheveux), puis un peu plus de couleur : la peau nette des jeux, pas le grain de la photo.
  const T = 1024, c = document.createElement('canvas');
  c.width = c.height = T;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, T, T);
  if (!niveau) return c;
  // niveau 2 (« jeu », 17/12 : « il y a pas le côté Fortnite ») : surfaces bien plus lisses, seuls les vrais traits
  // restent, couleurs plus franches
  const J = niveau >= 2, B = J ? 72 : 160;
  const d = g.getImageData(0, 0, T, T), D = d.data;
  const p = document.createElement('canvas'); p.width = p.height = B;
  const gp = p.getContext('2d'); gp.imageSmoothingQuality = 'high'; gp.drawImage(image, 0, 0, B, B);
  const l = document.createElement('canvas'); l.width = l.height = T;
  const gl = l.getContext('2d', { willReadFrequently: true }); gl.imageSmoothingQuality = 'high'; gl.drawImage(p, 0, 0, T, T);
  const L = gl.getImageData(0, 0, T, T).data;
  // « jeu » : la lumière de la photo est cuite dans la texture (ombres sous les yeux, joue sombre). On l'égalise
  // (la couleur divisée par la luminosité très floue du coin), pour que ce soit l'éclairage du jeu qui modèle la tête
  let Q = null, lm = 1;
  if (J) {
    const q = document.createElement('canvas'); q.width = q.height = 20;
    const gq = q.getContext('2d', { willReadFrequently: true }); gq.imageSmoothingQuality = 'high'; gq.drawImage(image, 0, 0, 20, 20);
    const g2 = document.createElement('canvas'); g2.width = g2.height = T;
    const gg2 = g2.getContext('2d', { willReadFrequently: true }); gg2.imageSmoothingQuality = 'high'; gg2.drawImage(q, 0, 0, T, T);
    Q = gg2.getImageData(0, 0, T, T).data;
    let sum = 0, k = 0;
    for (let i = 0; i < Q.length; i += 16) { const y = Q[i] * 0.3 + Q[i + 1] * 0.59 + Q[i + 2] * 0.11; if (y > 25) { sum += y; k++; } }
    lm = k ? sum / k : 128;
  }
  for (let i = 0; i < D.length; i += 4) {
    const e = Math.abs(D[i] - L[i]) + Math.abs(D[i + 1] - L[i + 1]) + Math.abs(D[i + 2] - L[i + 2]);
    const w = J ? Math.min(1, Math.max(0, (e - 34) / 70)) ** 1.5 : Math.min(1, Math.max(0, (e - 18) / 60)); // 0 : surface lisse, 1 : trait
    let r = L[i] + (D[i] - L[i]) * w, v = L[i + 1] + (D[i + 1] - L[i + 1]) * w, bl = L[i + 2] + (D[i + 2] - L[i + 2]) * w;
    const m = (r + v + bl) / 3; // un peu plus de couleur, un peu plus de contraste
    if (Q) { const y = Q[i] * 0.3 + Q[i + 1] * 0.59 + Q[i + 2] * 0.11; const f = Math.min(1.6, Math.max(0.7, (lm / Math.max(20, y)) ** 0.55)); r *= f; v *= f; bl *= f; }
    const sa = J ? 1.2 : 1.08, co = J ? 1.1 : 1.05;
    r = 128 + (m + (r - m) * sa - 128) * co; v = 128 + (m + (v - m) * sa - 128) * co; bl = 128 + (m + (bl - m) * sa - 128) * co;
    D[i] = r; D[i + 1] = v; D[i + 2] = bl;
  }
  g.putImageData(d, 0, 0);
  return c;
}

function lisserForme(geo, passes) {
  const P = geo.attributes.position, n = P.count, I = geo.index.array;
  // les points cousus (même position, UV différentes) sont soudés pour le lissage
  const cle = new Map(), id = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 1e5)},${Math.round(P.getY(i) * 1e5)},${Math.round(P.getZ(i) * 1e5)}`; let v = cle.get(k); if (v === undefined) { v = cle.size; cle.set(k, v); } id[i] = v; }
  const m = cle.size, pos = new Float64Array(m * 3), voisins = Array.from({ length: m }, () => new Set());
  for (let i = 0; i < n; i++) { pos[id[i] * 3] = P.getX(i); pos[id[i] * 3 + 1] = P.getY(i); pos[id[i] * 3 + 2] = P.getZ(i); }
  for (let t = 0; t < I.length; t += 3) { const a = id[I[t]], b = id[I[t + 1]], c = id[I[t + 2]]; voisins[a].add(b).add(c); voisins[b].add(a).add(c); voisins[c].add(a).add(b); }
  const V = voisins.map((x) => Int32Array.from(x)), tmp = new Float64Array(m * 3);
  const pas = (f) => {
    for (let v = 0; v < m; v++) { const nv = V[v]; if (!nv.length) { tmp.set(pos.subarray(v * 3, v * 3 + 3), v * 3); continue; }
      let x = 0, y = 0, z = 0; for (const w of nv) { x += pos[w * 3]; y += pos[w * 3 + 1]; z += pos[w * 3 + 2]; }
      const k = nv.length; tmp[v * 3] = pos[v * 3] + f * (x / k - pos[v * 3]); tmp[v * 3 + 1] = pos[v * 3 + 1] + f * (y / k - pos[v * 3 + 1]); tmp[v * 3 + 2] = pos[v * 3 + 2] + f * (z / k - pos[v * 3 + 2]); }
    pos.set(tmp);
  };
  for (let k = 0; k < passes; k++) { pas(0.5); pas(-0.53); }
  for (let i = 0; i < n; i++) P.setXYZ(i, pos[id[i] * 3], pos[id[i] * 3 + 1], pos[id[i] * 3 + 2]);
}

/**
 * Le GLB de Tripo → la tête de Bola 27 (THREE.Mesh). apparence : sa peau (index PEAUX) donne la teinte du bas du cou,
 * celle de nos corps. style : 'aplats' (par défaut) ou 'photo' (la texture de Tripo telle quelle, pour comparer).
 */
export async function creerTeteTripo(octets, apparence = {}, { style = 'aplats', propre = false } = {}) {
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

  // 0. l'orientation. Tripo pose le visage vers +x (vérifié le 17/12 sur Zak, Ilyes, Jouneid et Sid Ali ; une
  // mesure du nez qui dépasse s'est trompée sur Ilyes, dont la barbe et la nuque sont fortes) : on le tourne vers +z
  geo.computeBoundingBox();
  {
    const angle = -Math.PI / 2;
    geo.rotateY(angle); geo.computeBoundingBox();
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

  // le cou (17/12, 2e version, après le 1er vrai scan de Sabri : cou en dents de scie, bout de capuche derrière la
  // nuque). L'ancienne façon ramenait chaque point du cou de Tripo sur un profil fixe : avec un sweat ou une capuche,
  // le tissu plié devenait des pointes peintes en peau. Maintenant on COUPE et on REMPLACE :
  //   a. tout ce qui est sous la ligne du cou (yC, juste sous le menton) est retiré, ainsi que ce qui dépasse derrière
  //      la nuque sous les yeux (capuche, col) et, en bas, ce qui sort de la largeur d'un cou ;
  //   b. seul le plus grand morceau d'un seul tenant reste (les bouts de tissu détachés partent) ;
  //   c. un cou à nous, lisse, est posé dedans : il part de l'ouverture laissée par la coupe (mesurée, un peu en
  //      retrait) et descend jusqu'à l'ellipse du bas du cou du kit, celle où entrent nos maillots. Il est de la
  //      couleur de la peau, sans rien de la photo.
  const yC = COU_HAUT;
  const yBas = COU_BAS - 0.025; // le cou descend dans le maillot (tête penchée en avant, la nuque ne sort pas du col)
  const I0 = geo.index ? Array.from(geo.index.array) : Array.from({ length: n }, (_, i) => i);
  const hors = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    // sous la ligne du cou : retiré (bien en dessous), ou ramené sur la ligne (juste en dessous) : le bord de la coupe
    // est alors une ligne nette à hauteur fixe, pas des triangles en escalier
    if (y < yC - 0.012) { hors[i] = 1; continue; }
    if (y < yC) P.setY(i, yC);
    // derrière la nuque, sous les yeux : la capuche, le col (le crâne ne va pas plus loin que Z_ARRIERE)
    if (y < Y_YEUX - 0.01 && z < Z_ARRIERE + 0.004) { hors[i] = 1; continue; }
    // sous le menton, ce qui sort d'une largeur de mâchoire : les bords du col, de la capuche
    if (y < Y_MENTON + 0.012 && Math.hypot(x / 0.068, (z - zCible) / 0.1) > 1) hors[i] = 1;
  }
  let tri = [];
  for (let t = 0; t < I0.length; t += 3) if (!hors[I0[t]] && !hors[I0[t + 1]] && !hors[I0[t + 2]]) tri.push(I0[t], I0[t + 1], I0[t + 2]);
  {
    // b. le plus grand morceau d'un seul tenant (points soudés par leur position : les coutures d'UV ne coupent pas)
    const cle = new Map(), id = new Int32Array(n);
    for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`; let v = cle.get(k); if (v === undefined) { v = cle.size; cle.set(k, v); } id[i] = v; }
    const par = Int32Array.from({ length: cle.size }, (_, i) => i);
    const chef = (v) => { while (par[v] !== v) { par[v] = par[par[v]]; v = par[v]; } return v; };
    for (let t = 0; t < tri.length; t += 3) { const a = chef(id[tri[t]]), c = chef(id[tri[t + 1]]), d = chef(id[tri[t + 2]]); par[c] = a; par[chef(d)] = a; }
    const taille = new Map();
    for (let t = 0; t < tri.length; t += 3) { const r = chef(id[tri[t]]); taille.set(r, (taille.get(r) || 0) + 1); }
    let grand = -1, m = 0; for (const [r, k] of taille) if (k > m) { m = k; grand = r; }
    tri = tri.filter((_, k) => chef(id[tri[k - (k % 3)]]) === grand);
  }
  geo.setIndex(tri);
  // c. l'ouverture laissée par la coupe : son rayon, angle par angle, autour de l'axe du cou
  const NA = 48, ouv = new Float32Array(NA);
  const z0 = (COU_BAS_Z + zCible) / 2;
  for (let t = 0; t < tri.length; t++) {
    const i = tri[t], y = P.getY(i); if (y > yC + 0.02) continue;
    const x = P.getX(i), z = P.getZ(i) - z0, k = Math.floor(((Math.atan2(z, x) / (2 * Math.PI)) + 1) * NA) % NA;
    ouv[k] = Math.max(ouv[k], Math.hypot(x, z));
  }
  // les angles sans mesure prennent leurs voisins ; puis bornés à une taille de cou (ni trop maigre, ni la mâchoire)
  for (let pass = 0; pass < NA; pass++) for (let k = 0; k < NA; k++) if (!ouv[k]) ouv[k] = ouv[(k + 1) % NA] || ouv[(k + NA - 1) % NA];
  const lisseOuv = Float32Array.from(ouv, (_, k) => (ouv[(k + NA - 1) % NA] + 2 * ouv[k] + ouv[(k + 1) % NA]) / 4);
  const rx0 = COU_BAS_RX * 1.18, rz0 = COU_BAS_RZ * 1.12;
  const NY = 10;
  const cp = [], cuv = [], ci = [];
  const uvFront = [0, 0];
  for (let j = 0; j <= NY; j++) {
    const u = j / NY, y = (yC + 0.02) + (yBas - (yC + 0.02)) * u, e = lisse(u, 0, 1);
    for (let k = 0; k <= NA; k++) {
      const ang = ((k % NA) + 0.5) / NA * 2 * Math.PI - Math.PI, cs = Math.cos(ang), sn = Math.sin(ang);
      const kk = Math.floor(((ang / (2 * Math.PI)) + 1) * NA) % NA;
      const ell = 1 / Math.hypot(cs / rx0, sn / rz0); // le rayon d'un cou, à cet angle
      const rHaut = Math.max(ell * 0.85, Math.min(ell * 1.05, (lisseOuv[kk] || ell) * 0.95)); // un cou, jamais la largeur de la mâchoire
      const rBas = 1 / Math.hypot(cs / COU_BAS_RX, sn / COU_BAS_RZ);
      const r = rHaut + (rBas - rHaut) * e, zc = z0 + (COU_BAS_Z - z0) * e;
      cp.push(cs * r, y, zc + sn * r); cuv.push(0, 0);
    }
  }
  for (let j = 0; j < NY; j++) for (let k = 0; k < NA; k++) { const a = j * (NA + 1) + k, b2 = a + NA + 1; ci.push(a, a + 1, b2, a + 1, b2 + 1, b2); }
  const neuf = new THREE.BufferGeometry();
  neuf.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  neuf.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2));
  neuf.setIndex(ci);
  // le front : sa peau, lue dans la texture, sert de couleur au cou (les UV du cou pointent dessus)
  let front = -1;
  {
    let zf = -Infinity;
    for (let i = 0; i < n; i++) { const y = P.getY(i); if (Math.abs(P.getX(i)) < 0.015 && Math.abs(y - (Y_YEUX + 0.035)) < 0.012 && P.getZ(i) > zf) { zf = P.getZ(i); front = i; } }
  }
  if (front >= 0) { uvFront[0] = geo.attributes.uv.getX(front); uvFront[1] = geo.attributes.uv.getY(front); }
  for (let k = 0; k < cuv.length; k += 2) { cuv[k] = uvFront[0]; cuv[k + 1] = uvFront[1]; }
  neuf.attributes.uv.copyArray(cuv);
  // la tête (sans les points retirés) et le cou, en un seul maillage
  const teteSeule = geo;
  teteSeule.deleteAttribute('normal');
  const fus = mergeGeometries([teteSeule, neuf], false);
  geo.dispose();
  const G = fus, PP = G.attributes.position, NN = PP.count;
  const cou = new Float32Array(NN); // 0 : la tête ; 1 : le cou à nous (la teinte de nos corps)
  // le haut du cou à nous a la peau du visage, le bas celle de nos corps
  for (let i = n; i < NN; i++) cou[i] = Math.min(1, Math.max(0, (yC + 0.02 - PP.getY(i)) / (yC + 0.02 - yBas)));
  // à notre convention : relevée de LEVER, à l'échelle (hauteur 2 du menton au sommet)
  for (let i = 0; i < NN; i++) PP.setXYZ(i, PP.getX(i) * UNITE, (PP.getY(i) + LEVER) * UNITE, PP.getZ(i) * UNITE);
  // style « jeu » : la forme aussi est lissée (lissage de Taubin, qui ne fait pas fondre le volume) : les mèches
  // et le grain du scan disparaissent, les cheveux deviennent un bloc, le nez et les oreilles restent
  if (style === 'jeu') lisserForme(G, 10);
  PP.needsUpdate = true;
  G.computeVertexNormals();
  G.computeBoundingBox(); G.computeBoundingSphere();

  // 3. le style et la jonction : le bas du cou glisse vers la teinte de nos corps
  const peau = new THREE.Color(PEAUX[Math.max(0, Math.min(PEAUX.length - 1, Math.round(+apparence.peau || 2)))]);
  let map = null, moy = new THREE.Color(1, 1, 1);
  if (carte?.image) {
    const c = aplatir(carte.image, style === 'photo' ? 0 : style === 'jeu' ? 2 : 1), T = c.width, g = c.getContext('2d', { willReadFrequently: true });
        // la couleur du cou : la peau du front, lue dans la texture (les UV du cou pointent sur un point du front)
    if (front >= 0) {
      const px = g.getImageData(Math.max(0, Math.min(T - 3, Math.round(uvFront[0] * T) - 1)), Math.max(0, Math.min(T - 3, Math.round(uvFront[1] * T) - 1)), 3, 3).data;
      let r = 0, v = 0, bl = 0; for (let k = 0; k < px.length; k += 4) { r += px[k]; v += px[k + 1]; bl += px[k + 2]; }
      moy = new THREE.Color().setRGB(r / 9 / 255, v / 9 / 255, bl / 9 / 255, THREE.SRGBColorSpace);
      // un petit carré uni autour de ce point, pour que le cou soit d'une seule couleur
      g.fillStyle = `rgb(${Math.round(r / 9)},${Math.round(v / 9)},${Math.round(bl / 9)})`;
      g.fillRect(Math.round(uvFront[0] * T) - 2, Math.round(uvFront[1] * T) - 2, 5, 5);
    }
    map = new THREE.CanvasTexture(c);
    map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  }
  const vc = new Float32Array(NN * 3), facteur = new THREE.Color(map ? peau.r / Math.max(0.05, moy.r) : 1, map ? peau.g / Math.max(0.05, moy.g) : 1, map ? peau.b / Math.max(0.05, moy.b) : 1);
  for (let i = 0; i < NN; i++) {
    const f = lisse(cou[i], 0.1, 0.85);
    // le cou à nous est un peu plus sombre que le front (il est dans l'ombre du menton)
    const base = map ? (i >= n ? new THREE.Color(0.8, 0.78, 0.76) : new THREE.Color(1, 1, 1)) : peau;
    const c = base.clone().lerp(map ? facteur : peau, f);
    vc[i * 3] = c.r; vc[i * 3 + 1] = c.g; vc[i * 3 + 2] = c.b;
  }
  G.setAttribute('color', new THREE.BufferAttribute(vc, 3));
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.66, metalness: 0, side: THREE.DoubleSide }) // le dedans de la coupe ne laisse pas voir le fond;
  const tete = new THREE.Mesh(G, mat);
  tete.name = 'tete_pate'; tete.castShadow = true; tete.frustumCulled = false;
  tete.userData.kit = true; tete.userData.tripo = true;
  tete.userData.reperes = { tourne, retourner, yMenton, yCou, yHaut, rx0, rz0, ouverture: Array.from(lisseOuv) };
  tete.userData.dispose = () => { G.dispose(); mat.dispose(); if (map) map.dispose(); carte?.dispose?.(); };
  return tete;
}
