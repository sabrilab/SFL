// Ce qu'on trouve chez les gens, à l'écran (22/12/2026) : le trésor de la maison, posé à sa place ; une étoile sur ce qu'on
// n'a pas encore fouillé ; les pièces qui jaillissent d'un tiroir. Tout vit dans la scène des pièces (maisons-vue.js) et prend
// la lumière de l'endroit (pieces/sondes.js). Les règles sont dans collection.js, les formes dans pieces/tresors.js.
import * as THREE from 'three';
import { modeler } from './pieces/tresors.js';
import { TRESORS } from './collection.js';
import { ajuster, cube } from './pieces/sondes.js';

const V = 'attribute vec4 aC; attribute vec2 aE; varying vec4 vC; varying float vE; varying vec3 vN, vP; void main() { vC = aC; vE = aE.x; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }';
// (uVoile : la photo de l'album, tirée hors de l'écran : elle fait elle-même son étalonnage)
const F = `uniform vec3 uHaut, uBas, uDir, uCouleur, uOeil; uniform float uAppel, uPhoto; varying vec4 vC; varying float vE; varying vec3 vN, vP;
void main() {
  vec3 n = normalize(vN), v = normalize(uOeil - vP), h = normalize(uDir + v), r = reflect(-v, n); float f = pow(1. - clamp(dot(n, v), 0., 1.), 5.), metal = step(.85, vC.a), b = vC.a;
  vec3 e = mix(uBas, uHaut, n.y * .5 + .5) + uCouleur * max(dot(n, uDir), 0.), ciel = mix(uBas, uHaut, smoothstep(-.35, .6, r.y)) + uCouleur * .5 * pow(max(dot(r, uDir), 0.), 5.), t = mix(vec3(1.), vC.rgb, metal);
  vec3 c = vC.rgb * e * (1. - .62 * metal) + vC.rgb * vE * 1.6; c += t * ciel * (mix(.04, .62, metal) + .8 * f * b) * smoothstep(0., .5, b); c += t * uCouleur * pow(max(dot(n, h), 0.), mix(9., 120., b)) * mix(.05, 1.5, b * b);
  c += uAppel * vec3(1., .78, .42) * pow(1. - clamp(dot(n, v), 0., 1.), 2.2);
  if (uPhoto > .5) { c *= 1.1; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
  gl_FragColor = vec4(c, 1.);
}`;
const formes = new Map();
function forme(id) {
  if (!formes.has(id)) { const M = modeler(id), g = new THREE.BufferGeometry(); for (const [nom, l, n] of [['position', M.pos, 3], ['normal', M.nor, 3], ['aC', M.col, 4], ['aE', M.emi, 2]]) g.setAttribute(nom, new THREE.BufferAttribute(new Float32Array(l), n)); g.setIndex(M.idx); g.computeBoundingSphere(); formes.set(id, g); }
  return formes.get(id);
}
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const matiere = () => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, uniforms: { uHaut: v3(1, 1, 1), uBas: v3(0.3, 0.3, 0.3), uDir: v3(0, 1, 0), uCouleur: v3(1, 1, 1), uOeil: v3(), uAppel: { value: 0 }, uPhoto: { value: 0 } } });

/** Les photos de l'album : { id: data URL }, sur fond transparent. Tirées une fois, avec le moteur du jeu. */
let photos = null;
export function photographier(renderer, taille = 200) {
  if (photos) return photos; const l = Object.values(TRESORS).flat(), n = 6, m = Math.ceil(l.length / n), cible = new THREE.WebGLRenderTarget(n * taille, m * taille, { samples: 4 }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 5), mat = matiere(), U = mat.uniforms, B = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(), avant = renderer.getRenderTarget(), a0 = renderer.autoClear, k0 = renderer.getClearColor(new THREE.Color()), o0 = renderer.getClearAlpha();
  U.uPhoto.value = 1; U.uHaut.value.set(0.92, 0.95, 1.02); U.uBas.value.set(0.42, 0.38, 0.34); U.uDir.value.set(-0.48, 0.66, 0.58).normalize(); U.uCouleur.value.set(1.25, 1.18, 1.06); renderer.autoClear = false; renderer.setClearColor(0x000000, 0); cible.scissorTest = false; renderer.setRenderTarget(cible); renderer.clear();
  l.forEach(({ id }, k) => { const g = forme(id), q = new THREE.Mesh(g, mat); g.computeBoundingBox(); B.copy(g.boundingBox); B.getCenter(c); B.getSize(s); scene.add(q); const d = (Math.max(s.x, s.y) * 0.5 + s.z * 0.12) / Math.tan(THREE.MathUtils.degToRad(10)) * 1.12; const haut = id === 'ramen' ? 0.62 : id === 'pave' ? 0.3 : 0.16; cam.position.set(c.x + d * 0.2, c.y + d * haut, c.z + d); cam.lookAt(c); cam.updateMatrixWorld(); U.uOeil.value.copy(cam.position); const x = (k % n) * taille, y = Math.floor(k / n) * taille; cible.viewport.set(x, y, taille, taille); cible.scissor.set(x, y, taille, taille); cible.scissorTest = true; renderer.setRenderTarget(cible); renderer.render(scene, cam); scene.remove(q); });
  const px = new Uint8Array(n * m * taille * taille * 4); renderer.readRenderTargetPixels(cible, 0, 0, n * taille, m * taille, px); renderer.setRenderTarget(avant); renderer.autoClear = a0; renderer.setClearColor(k0, o0); cible.dispose(); mat.dispose();
  const toile = document.createElement('canvas'), x = toile.getContext('2d'); toile.width = toile.height = taille; photos = {}; const W = n * taille;
  l.forEach(({ id }, k) => { const im = x.createImageData(taille, taille), x0 = (k % n) * taille, y0 = Math.floor(k / n) * taille; for (let j = 0; j < taille; j++) for (let i = 0; i < taille; i++) { const a = ((y0 + taille - 1 - j) * W + x0 + i) * 4, b = (j * taille + i) * 4, al = px[a + 3] || 1; for (let c2 = 0; c2 < 3; c2++) im.data[b + c2] = Math.min(255, (px[a + c2] * 255) / al); im.data[b + 3] = px[a + 3]; } x.putImageData(im, 0, 0); photos[id] = toile.toDataURL('image/webp', 0.9); });
  return photos;
}
