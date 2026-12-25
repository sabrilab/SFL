// Ce qui est dans le champ (25/12/2026, Bola : « les téléphones qui sont pas pro […] ont du mal à afficher, du coup il y a du lag […] une
// optimisation concrète des triangles […] tout en gardant la qualité la plus haute »)
//
// La caméra de la télé regarde la pelouse d'en haut : à l'image, il n'y a ni ciel, ni horizon, ni piste, ni maisons. Le téléphone les
// calculait quand même, à chaque image : quatre cents arbres, seize cents poteaux de lice, toutes les rues de Marcq, trois triangles sur
// quatre. three n'écarte un objet que tout entier, et chacun de ceux-là fait le tour du terrain : il y en avait toujours un bout dans la
// boule qui l'entoure. Ici, un objet se découpe :
//
//   · couper : un décor cousu d'un seul tenant. Ses triangles sont rangés autour du terrain, quartier par quartier ; à chaque image, on ne
//     dessine que la fenêtre de l'index (drawRange) qui va du premier quartier visible au dernier. Rien n'est renvoyé à la carte graphique.
//   · semer : des exemplaires (InstancedMesh, les arbres). Ceux qu'on voit passent devant ; on ne les renvoie que quand la liste change.
//   · lointain : ce qui n'existe qu'au-dessus de l'horizon (le ciel, la bande de la métropole).
//
// Le choix se fait pour la caméra qui dessine (scene.onBeforeRender) : l'arrivée, une fête, un ralenti voient tout ce qu'ils doivent voir.
// Rien ici ne touche à `visible` : le mode histoire et la réalité augmentée s'en servent pour cacher l'hippodrome.
import * as THREE from 'three';

/** Pour les essais : tout dessiner, comme avant. */
export const champ = { tout: false };

const QUARTIERS = 48, MARGE = 0.3; // (m : le groupe du décor est 12 cm plus bas que ses géométries, et le vent penche les arbres)
const M = new THREE.Matrix4(), F = new THREE.Frustum(), P = new Float64Array(24), coin = new THREE.Vector3(), oeil = new THREE.Vector3();
const JAMAIS = -1e9, TOUJOURS = 1e9;

/** Une boîte (centre, demi-côtés, à la place k de B), d'un cheveu au moins dans l'image. */
function dedans(B, k, plus = 0) {
  for (let i = 0; i < 24; i += 4) {
    const a = P[i], b = P[i + 1], c = P[i + 2];
    if (a * B[k] + b * B[k + 1] + c * B[k + 2] + P[i + 3] < -(Math.abs(a) * B[k + 3] + Math.abs(b) * B[k + 4] + Math.abs(c) * B[k + 5] + plus)) return false;
  }
  return true;
}
/** three demande la boule d'un objet pour savoir s'il est dans l'image : la sienne répond ce qu'on a trouvé ici. */
function repondre(o) { const s = new THREE.Sphere(new THREE.Vector3(), TOUJOURS); o.boundingSphere = s; o.frustumCulled = true; return s; }

export function creerChamp(scene) {
  const coupes = [], semis = [], loins = [], vue = new Float64Array(16); let etaitTout = null;

  /** Range les triangles d'un décor autour du terrain (x, z) ; la coupure de la ronde est derrière la caméra de la télé (z < 0). */
  function couper(o, quartiers = QUARTIERS) {
    if (!o) return o;
    const g = o.geometry, p = g.attributes.position, I = g.index ? g.index.array : Uint32Array.from({ length: p.count }, (_, i) => i), n = I.length / 3, qui = new Uint8Array(n), combien = new Uint32Array(quartiers + 1);
    const bas = new Float64Array(quartiers * 3).fill(Infinity), haut = new Float64Array(quartiers * 3).fill(-Infinity);
    for (let t = 0; t < n; t++) {
      let x = 0, z = 0; for (let k = 0; k < 3; k++) { x += p.getX(I[t * 3 + k]); z += p.getZ(I[t * 3 + k]); }
      const q = qui[t] = Math.min(quartiers - 1, Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 0.5) * quartiers)); combien[q + 1]++;
      for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) { const v = p.getComponent(I[t * 3 + k], c); if (v < bas[q * 3 + c]) bas[q * 3 + c] = v; if (v > haut[q * 3 + c]) haut[q * 3 + c] = v; }
    }
    for (let q = 0; q < quartiers; q++) combien[q + 1] += combien[q];
    const J = new (p.count > 65535 ? Uint32Array : Uint16Array)(I.length), ou = combien.slice(), boites = [], bornes = [];
    for (let t = 0; t < n; t++) { const d = ou[qui[t]]++ * 3; J[d] = I[t * 3]; J[d + 1] = I[t * 3 + 1]; J[d + 2] = I[t * 3 + 2]; }
    for (let q = 0; q < quartiers; q++) if (combien[q + 1] > combien[q]) { bornes.push(combien[q] * 3, combien[q + 1] * 3); for (const s of [1, -1]) for (let c = 0; c < 3; c++) boites.push((haut[q * 3 + c] + s * bas[q * 3 + c]) / 2 + (s < 0 ? MARGE : 0)); }
    g.setIndex(new THREE.BufferAttribute(J, 1)); coupes.push({ o, g, bornes, boites: new Float32Array(boites), boule: repondre(o) }); return o;
  }

  /** Des exemplaires : ceux de la liste, un par un. rayon : ce que mesure la géométrie autour de son pied (part de l'échelle). */
  function semer(im, rayon = 0.62) {
    const n = im.count, m = im.instanceMatrix.array.slice(), c = im.instanceColor?.array.slice(), boites = new Float32Array(n * 6), g = im.geometry; g.computeBoundingBox();
    const h = g.boundingBox.max.y;
    for (let i = 0; i < n; i++) { const e = i * 16, l = Math.hypot(m[e], m[e + 1], m[e + 2]) * rayon + MARGE, y = m[e + 5] * h * 0.5; boites.set([m[e + 12], m[e + 13] + y, m[e + 14], l, y + MARGE, l], i * 6); }
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    semis.push({ im, n, m, c, boites, la: new Uint8Array(n).fill(1), boule: repondre(im) }); return im;
  }
  /** Ce qui ne dépasse du sol qu'à plus de `rayon` mètres du terrain. */
  function lointain(o, rayon) { loins.push({ rayon, boule: repondre(o) }); return o; }

  function trier(renderer, sc, camera) {
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const e = M.elements;
    const tout = champ.tout || (renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate); // (la carte d'ombre du décor se prend du soleil, pas de la caméra)
    let change = tout !== etaitTout; for (let i = 0; i < 16; i++) if (vue[i] !== e[i]) { vue[i] = e[i]; change = true; } if (!change) return; etaitTout = tout;
    F.setFromProjectionMatrix(M, THREE.WebGLCoordinateSystem, camera.reversedDepth); F.planes.forEach(({ normal: v, constant: d }, i) => { P[i * 4] = v.x; P[i * 4 + 1] = v.y; P[i * 4 + 2] = v.z; P[i * 4 + 3] = d; });
    for (const { o, g, bornes, boites, boule } of coupes) {
      if (!o.visible) continue; let a = -1, b = 0;
      if (tout) { a = 0; b = bornes.length / 2 - 1; } else { const n = bornes.length / 2; for (let k = 0; k < n && a < 0; k++) if (dedans(boites, k * 6)) a = k; if (a >= 0) for (b = n - 1; b > a; b--) if (dedans(boites, b * 6)) break; }
      if (a < 0) boule.radius = JAMAIS; else { boule.radius = TOUJOURS; g.setDrawRange(bornes[a * 2], bornes[b * 2 + 1] - bornes[a * 2]); }
    }
    for (const s of semis) {
      const { im, n, m, c, boites, la, boule } = s; if (!im.visible) continue;
      let vus = 0, manque = false; for (let i = 0; i < n; i++) if (tout || dedans(boites, i * 6)) { vus++; if (!la[i]) manque = true; }
      boule.radius = vus ? TOUJOURS : JAMAIS; if (!vus || (!manque && im.count <= vus * 2 + 12)) continue;
      // (un peu plus large que l'image : la liste ne change pas à chaque pas de la caméra)
      let k = 0; for (let i = 0; i < n; i++) if ((la[i] = tout || dedans(boites, i * 6, 9) ? 1 : 0)) { im.instanceMatrix.array.set(m.subarray(i * 16, i * 16 + 16), k * 16); if (c) im.instanceColor.array.set(c.subarray(i * 3, i * 3 + 3), k * 3); k++; }
      im.count = k; for (const [t, l] of [[im.instanceMatrix, 16], [im.instanceColor, 3]]) if (t) { t.clearUpdateRanges(); t.addUpdateRange(0, k * l); t.needsUpdate = true; }
    }
    if (loins.length) {
      // le plus haut que regarde l'image, à ses quatre coins (en part de la distance) : sous le pied de l'horizon, il n'y a que du sol
      let plus = -Infinity; oeil.setFromMatrixPosition(camera.matrixWorld); if (camera.isOrthographicCamera || tout) plus = Infinity;
      else for (let k = 0; k < 4; k++) { coin.set(k & 1 ? 1 : -1, k & 2 ? 1 : -1, 0.5).unproject(camera).sub(oeil); plus = Math.max(plus, coin.y / Math.max(1e-6, Math.hypot(coin.x, coin.z))); }
      for (const { rayon, boule } of loins) boule.radius = plus > -(oeil.y + 0.12) / Math.max(1, rayon - Math.hypot(oeil.x, oeil.z)) - 0.01 ? TOUJOURS : JAMAIS;
    }
  }
  const avant = scene.onBeforeRender; scene.onBeforeRender = function (...a) { avant.apply(this, a); trier(...a); };
  return { couper, semer, lointain };
}

/**
 * Coud des pièces en une seule, triangles et ordre gardés : [{ g ; c, sa couleur, linéaire (sans elle, celle de ses points, à quatre nombres) ;
 * k, l'alpha de cette couleur ; places, une copie par place { x, z, a (l'angle autour de y), c } }]. 28 octets par point.
 */
export function coudre(pieces) {
  const L = pieces.flatMap((q) => (q.places ? q.places.map((l) => ({ g: q.g, k: 1, c: l.c ?? q.c, l })) : [q])); let n = 0, t = 0;
  for (const { g } of L) { n += g.attributes.position.count; t += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Int16Array(n * 4), cou = new Uint16Array(n * 4), I = new Uint32Array(t), ou = new Uint32Array(n); let v = 0, i = 0;
  for (const { g, c, k = 1, l } of L) {
    const p = g.attributes.position.array, q = g.attributes.normal.array, a = c ? null : g.attributes.color.array, m = g.attributes.position.count, co = Math.cos(l?.a ?? 0), si = Math.sin(l?.a ?? 0), x0 = l?.x ?? 0, z0 = l?.z ?? 0;
    const pareil = (d, e) => p[d] === p[e] && p[d + 1] === p[e + 1] && p[d + 2] === p[e + 2] && q[d] === q[e] && q[d + 1] === q[e + 1] && q[d + 2] === q[e + 2];
    for (let s = 0; s < m; s++) {
      // (une façade répète ses coins d'un triangle à l'autre : les six derniers suffisent)
      let deja = -1; if (!g.index) for (let r = s - 1; r >= 0 && r >= s - 6 && deja < 0; r--) if (pareil(r * 3, s * 3)) deja = ou[r];
      if (deja >= 0) { ou[s] = deja; continue; }
      const e = s * 3, f = v * 4; ou[s] = v;
      pos[v * 3] = x0 + p[e] * co + p[e + 2] * si; pos[v * 3 + 1] = p[e + 1]; pos[v * 3 + 2] = z0 - p[e] * si + p[e + 2] * co;
      nor[f] = Math.round((q[e] * co + q[e + 2] * si) * 32767); nor[f + 1] = Math.round(q[e + 1] * 32767); nor[f + 2] = Math.round((q[e + 2] * co - q[e] * si) * 32767);
      cou[f] = (a ? a[s * 4] : c.r) * 65535 + 0.5; cou[f + 1] = (a ? a[s * 4 + 1] : c.g) * 65535 + 0.5; cou[f + 2] = (a ? a[s * 4 + 2] : c.b) * 65535 + 0.5; cou[f + 3] = (a ? a[s * 4 + 3] : k) * 65535; v++;
    }
    if (g.index) for (const x of g.index.array) I[i++] = ou[x]; else for (let s = 0; s < m; s++) I[i++] = ou[s];
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos.slice(0, v * 3), 3)).setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, v * 4), 4, true))
    .setAttribute('color', new THREE.BufferAttribute(cou.slice(0, v * 4), 4, true)).setIndex(new THREE.BufferAttribute(v > 65535 ? I : new Uint16Array(I), 1));
}
