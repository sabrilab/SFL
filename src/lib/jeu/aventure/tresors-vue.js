// Ce qu'on trouve chez les gens, à l'écran (22/12/2026) : le trésor de la maison, posé à sa place ; une étoile sur ce qu'on
// n'a pas encore fouillé ; les pièces qui jaillissent d'un tiroir. Tout vit dans la scène des pièces (maisons-vue.js) et prend
// la lumière de l'endroit (pieces/sondes.js). Les règles sont dans collection.js, les formes dans pieces/tresors.js.
import * as THREE from 'three';
import { modeler } from './pieces/tresors.js';
import { lineaire } from './pieces/atelier.js';
import { TRESORS } from './collection.js';
import { ajuster, cube } from './pieces/sondes.js';

const V = `attribute vec4 aC; attribute vec2 aE; varying vec4 vC; varying float vE; varying vec3 vN, vP;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  vC = aC; vE = aE.x; vec4 w = m * vec4(position, 1.); vP = w.xyz; vN = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * w;
}`;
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


// ── dans les pièces ──
const PIECES = 16, borne = (v, a, b) => Math.max(a, Math.min(b, v)), doux = (u) => u * u * (3 - 2 * u);
/** Une pièce du jeu : un petit palet d'or, avec sa marque en creux. */
function formePiece() {
  const g = new THREE.LatheGeometry([[0, 0.006], [0.031, 0.006], [0.034, 0.0095], [0.042, 0.0095], [0.045, 0.006], [0.045, -0.006], [0.042, -0.0095], [0.034, -0.0095], [0.031, -0.006], [0, -0.006]].reverse().map((p) => new THREE.Vector2(...p)), 22), n = g.attributes.position.count, c = lineaire('#eab64a'), C = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) C.set([...c, 0.92], k * 4); g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); g.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g;
}
/** L'étoile de ce qui reste à trouver : quatre branches, qui battent doucement ; un peu devant le meuble, jamais dedans. */
const matEtoile = (uT, uH) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, uH },
  vertexShader: `attribute vec2 aK; uniform float uT, uH; varying float vA;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.); float b = .5 + .5 * sin(uT * 2.7 + aK.x * 6.283); vA = min(aK.y, 1.) * (.5 + .5 * b); p.xyz *= 1. - min(.3, .28 * length(p.xyz)) / max(length(p.xyz), .01);
  gl_Position = projectionMatrix * p; gl_PointSize = aK.y < .01 ? 0. : uH * projectionMatrix[1][1] * (.22 + .07 * b) * aK.y / max(.35, -p.z);
}`,
  fragmentShader: `varying float vA;
void main() {
  vec2 p = abs(gl_PointCoord * 2. - 1.); float r = length(p), e = pow(max(0., 1. - p.x), 3.) * exp(-p.y * 17.) + pow(max(0., 1. - p.y), 3.) * exp(-p.x * 17.) + .5 * exp(-r * r * 26.);
  gl_FragColor = vec4(vec3(1., .84, .5) * e * smoothstep(1., .55, r) * vA * 2.4, 1.);
}` });

/** Ce qu'il reste à trouver dans les maisons montées. reste(q) : { endroits, tresor } (collection.js). Chaque maison a son groupe g, posé à sa porte (maisons-vue.js). */
export function creerVueTresors({ reduit = false, reste }) {
  const uT = { value: 0.6 }, uH = { value: 200 }, vues = new Map(), C = cube(), O = { haut: [0, 0, 0], bas: [0, 0, 0], dir: [0, 1, 0], couleur: [0, 0, 0] }, J = [0, 0, 0], a = new THREE.Vector3(), b = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
  const etoile = matEtoile(uT, uH), gOmbre = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ombre = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; void main() { gl_FragColor = vec4(0., 0., 0., .6 * pow(max(0., 1. - length(vU)), 1.5)); }' });
  const gPiece = formePiece(), or = matiere(), pieces = new THREE.InstancedMesh(gPiece, or, PIECES); pieces.frustumCulled = false; pieces.visible = false; let gerbe = null;

  function monter(q, g) {
    const F = q.atelier.fouilles, c = q.atelier.marques.collection, m = q.m, n = F.length + 1, P = new Float32Array(n * 3), K = new Float32Array(n * 2), geo = new THREE.BufferGeometry(), t = { q, g, voulu: new Array(n).fill(0), K, mesh: null, pose: null, envol: null, c };
    F.forEach((f, k) => { P.set([f.ox * m, f.y, f.oz], k * 3); K[k * 2] = (k * 0.37) % 1; }); K[F.length * 2] = 0.8;
    const id = q.tresor; if (id && c) {
      const f = forme(id), B = f.boundingBox ?? (f.computeBoundingBox(), f.boundingBox); t.mesh = new THREE.Mesh(f, matiere()); t.mesh.name = `tresor-${id}`; t.mesh.position.set(c.x * m, c.y, c.z); t.mesh.rotation.y = c.ry * m; P.set([c.x * m, c.y + B.max.y * 0.94, c.z], F.length * 3);
      t.pose = new THREE.Mesh(gOmbre, ombre); t.pose.position.set(c.x * m, c.y + 0.004, c.z); t.pose.rotation.y = c.ry * m; t.pose.scale.set((B.max.x - B.min.x) * 1.5, 1, (B.max.z - B.min.z) * 1.7); g.add(t.mesh, t.pose);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); t.attr = new THREE.BufferAttribute(K, 2); t.attr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aK', t.attr); t.points = new THREE.Points(geo, etoile); t.points.frustumCulled = false; t.points.renderOrder = 6; g.add(t.points); vues.set(q, t); regler(q); t.voulu.forEach((v, k) => { K[k * 2 + 1] = v; });
  }
  function demonter(q) { const t = vues.get(q); if (!t) return; vues.delete(q); if (gerbe?.t0 === t) { gerbe = null; pieces.visible = false; } if (pieces.parent === t.g) pieces.removeFromParent(); t.points.geometry.dispose(); t.points.removeFromParent(); t.mesh?.material.dispose(); t.mesh?.removeFromParent(); t.pose?.removeFromParent(); }
  /** Relit ce qu'il reste chez q. */
  function regler(q) {
    const t = vues.get(q); if (!t) return; const R = reste(q), F = q.atelier.fouilles; F.forEach((f, k) => { t.voulu[k] = R.endroits.includes(f.id) ? 1 : 0; }); t.voulu[F.length] = R.tresor && t.mesh ? 0.8 : 0; if (t.mesh && !t.envol) t.mesh.visible = t.pose.visible = !!R.tresor;
  }
  /** La lumière de la pièce, à la place (x, z) de son plan, sur une matière. */
  function eclairerA(q, x, z, u, cam) {
    const L = q.vue.U; ajuster(q.vue.lire(x, z, L.uJour.value.toArray(J), L.uForceL.value, C), O); const dx = O.dir[0] * q.m, dz = O.dir[2];
    u.uHaut.value.fromArray(O.haut); u.uBas.value.fromArray(O.bas); u.uCouleur.value.fromArray(O.couleur); u.uDir.value.set(dx * q.nz + dz * q.nx, O.dir[1], -dx * q.nx + dz * q.nz); u.uOeil.value.copy(cam.position);
  }
  function eclairer(q, cam) { const t = vues.get(q); if (!t) return; if (t.mesh?.visible) { eclairerA(q, t.c.x, t.c.z, t.mesh.material.uniforms, cam); t.mesh.material.uniforms.uAppel.value = t.envol ? 0.5 : 0.22 + (reduit ? 0.1 : 0.16 * (1 + Math.sin(uT.value * 2.7))); } if (gerbe?.t0 === t) eclairerA(q, gerbe.f.ox, gerbe.f.oz, or.uniforms, cam); }

  /** Un endroit vidé : ses pièces jaillissent ; un artefact, son étoile grossit et vient au joueur. n : combien de pièces. */
  function jaillir(q, f, n) {
    const t = vues.get(q); if (!t || reduit) return; const m = q.m, nb = Math.min(PIECES, n), k = q.atelier.fouilles.indexOf(f), v = []; for (let i = 0; i < nb; i++) { const h = ((i * 0.618) % 1) - 0.5, d = ((i * 0.377) % 1) - 0.5; v.push([h * 2.1, 2.1 + 1.1 * ((i * 0.753) % 1), d * 1.5]); }
    gerbe = { t0: t, t: 0, f, v, x: f.ox * m, y: f.y + 0.05, z: f.oz, k, grand: n === 0 }; t.g.add(pieces); pieces.visible = nb > 0; pieces.count = nb;
  }
  /** Le trésor quitte sa place et vient dans la main. */
  function envoler(q) { const t = vues.get(q); if (!t?.mesh) return; t.envol = { u: 0, x: t.mesh.position.x, y: t.mesh.position.y, z: t.mesh.position.z }; t.mesh.visible = true; t.pose.visible = false; if (reduit) t.envol.u = 0.98; }

  /** Une image. main : la main du joueur ; coeur : sa poitrine (dans le monde). */
  function maj(dt, main, coeur) {
    if (!reduit) uT.value += dt;
    for (const t of vues.values()) {
      let change = false; t.voulu.forEach((v, k) => { const i = k * 2 + 1, x = t.K[i], y = x + borne(v - x, -dt * 3.2, dt * 3.2); if (y !== x) { t.K[i] = y; change = true; } }); if (change) t.attr.needsUpdate = true;
      const e = t.envol; if (e) { e.u = Math.min(1, e.u + dt / 0.46); const f = doux(e.u); t.g.worldToLocal(a.copy(main)); t.mesh.position.set(e.x + (a.x - e.x) * f, e.y + (a.y - e.y) * f + Math.sin(Math.PI * e.u) * 0.14, e.z + (a.z - e.z) * f); t.mesh.scale.setScalar(1 - 0.62 * f); t.mesh.rotation.y += dt * 5; if (e.u >= 1) { t.envol = null; t.mesh.visible = false; t.mesh.scale.setScalar(1); } }
    }
    if (!gerbe) return; const G = gerbe, n = G.v.length; G.t += dt; G.t0.g.worldToLocal(b.copy(coeur)); let encore = false;
    for (let i = 0; i < n; i++) {
      const s = G.t - i * 0.018, u = borne((s - 0.36) / 0.4, 0, 1), f = doux(u), v = G.v[i]; if (u < 1) encore = true; const x = G.x + v[0] * Math.max(0, s), y = G.y + v[1] * Math.max(0, s) - 4.6 * Math.max(0, s) ** 2, z = G.z + v[2] * Math.max(0, s);
      M.compose(a.set(x + (b.x - x) * f, y + (b.y - y) * f, z + (b.z - z) * f), Q.setFromEuler(E.set(s * 11 + i, s * 8 + i * 2, i)), S.setScalar(s > 0 && u < 1 ? 1 - 0.55 * f : 0.0001)); pieces.setMatrixAt(i, M);
    }
    if (n) pieces.instanceMatrix.needsUpdate = true;
    if (G.grand && G.t < 0.9) { const u = borne((G.t - 0.3) / 0.5, 0, 1), f = doux(u), p = G.t0.points.geometry.attributes.position; encore = true; p.setXYZ(G.k, G.x + (b.x - G.x) * f, G.y + 0.4 * Math.sin(Math.min(1, G.t / 0.3) * Math.PI * 0.5) * (1 - f) + (b.y - G.y) * f, G.z + (b.z - G.z) * f); p.needsUpdate = true; G.t0.K[G.k * 2 + 1] = 2.6 * Math.min(1, G.t / 0.18) * (1 - u); G.t0.attr.needsUpdate = true; }
    if (!encore) { if (G.grand) { const f = G.f, p = G.t0.points.geometry.attributes.position; p.setXYZ(G.k, f.ox * G.t0.q.m, f.y, f.oz); p.needsUpdate = true; } pieces.visible = false; gerbe = null; }
  }
  return { monter, demonter, regler, reglerTout() { for (const q of vues.keys()) regler(q); }, eclairer, jaillir, envoler, maj, hauteur(h) { uH.value = h / 2; }, vues, liberer() { for (const q of [...vues.keys()]) demonter(q); etoile.dispose(); ombre.dispose(); gOmbre.dispose(); gPiece.dispose(); or.dispose(); pieces.dispose(); for (const g of formes.values()) g.dispose(); formes.clear(); } };
}
