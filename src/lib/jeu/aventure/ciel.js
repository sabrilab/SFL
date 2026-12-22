// Le ciel du mode histoire (22/12/2026) : la voûte (un dimanche de décembre, vers 15 h, soleil bas au sud-ouest), la
// couche de nuages qu'on traverse en tombant, le vent, la colonne de lumière de chaque mission, la voile de parachute.
import * as THREE from 'three';
import { texBruit, toile, alea } from './ville.js';

export const SOLEIL = new THREE.Vector3(-0.56, 0.66, 0.72).normalize(); // plus haut qu'en vrai : les rues ne sont pas toutes à l'ombre
export const HORIZON = new THREE.Color('#d9dcd8'), ZENITH = new THREE.Color('#4d87bd');
export const NUAGES_Y = 3300;

export function creerVoute() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { tB: { value: texBruit() }, uS: { value: SOLEIL }, uH: { value: HORIZON }, uZ: { value: ZENITH }, uA: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D tB; uniform vec3 uS, uH, uZ; uniform float uA;
      void main() { vec3 d = normalize(vD); float h = max(d.y, 0.); vec3 c = mix(uH, uZ, 1. - exp(-h * 3.6)); // (pente douce à l'horizon : le sol y fond sans trait) c = mix(c, uZ * .62, uA * smoothstep(.1, .9, h) * .7);
        float s = max(dot(d, uS), 0.); c += vec3(1., .78, .48) * (pow(s, 6.) * .22 + pow(s, 48.) * .4 + smoothstep(.9993, .9997, s) * 6.);
        vec2 p = d.xz / (d.y + .16); float n = texture2D(tB, p * .045 + .1).g * .55 + texture2D(tB, p * .13).g * .3 + texture2D(tB, p * .41).g * .15;
        float k = smoothstep(.5, .74, n) * smoothstep(.015, .2, d.y) * (1. - uA); c = mix(c, mix(vec3(.80, .81, .84), vec3(1.05, 1., .93), smoothstep(.5, .85, n) * .5 + s * .5), k * .8);
        gl_FragColor = vec4(c, 1.); // (sans la courbe de tons : le brouillard du sol n'y passe pas non plus, l'horizon se raccorde)
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), mat); m.frustumCulled = false; m.renderOrder = -10; m.name = 'voute';
  return { mesh: m, maj(cam) { m.position.copy(cam.position); m.scale.setScalar(cam.far * 0.9); mat.uniforms.uA.value = THREE.MathUtils.smoothstep(cam.position.y, 2500, 7500); } };
}

/** La couche de nuages : de grandes touffes douces tournées vers la caméra. */
export function creerNuages(cx, cz, nombre = 70) {
  const [c, g] = toile(256, 256), r = alea(5);
  for (let k = 0; k < 90; k++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * 78, x = 128 + Math.cos(a) * d * 1.15, y = 140 + Math.sin(a) * d * 0.62, t = 18 + r() * 34; const q = g.createRadialGradient(x, y, 0, x, y, t); const b = 226 + Math.round(29 * (1 - (y - 70) / 150)); q.addColorStop(0, `rgba(${b},${b},${Math.min(255, b + 4)},.30)`); q.addColorStop(1, `rgba(${b},${b},${b},0)`); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const n = nombre, P = new Float32Array(n * 3), T = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 9000 + 350; P.set([cx + Math.cos(a) * d, NUAGES_Y + (r() - 0.5) * 420, cz + Math.sin(a) * d], k * 3); T.set([700 + r() * 1300, r() * 6.28], k * 2); }
  const geo = new THREE.InstancedBufferGeometry(); geo.index = new THREE.PlaneGeometry(1, 1).index; geo.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position); geo.setAttribute('uv', new THREE.PlaneGeometry(1, 1).attributes.uv);
  geo.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 3)); geo.setAttribute('iT', new THREE.InstancedBufferAttribute(T, 2)); geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: tex }, uO: { value: 1 } },
    vertexShader: 'attribute vec3 iP; attribute vec2 iT; varying vec2 vU; varying float vD; void main() { vU = uv; float a = sin(iT.y * 3.) * .25; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * vec2(iT.x, iT.x * .62); vec4 m = viewMatrix * vec4(iP, 1.); vD = -m.z; m.xy += q; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform sampler2D t; uniform float uO; varying vec2 vU; varying float vD; void main() { vec4 c = texture2D(t, vU); c.a *= uO * smoothstep(40., 520., vD) * (1. - smoothstep(7000., 14000., vD)) * .92; if (c.a < .004) discard; gl_FragColor = vec4(c.rgb * 1.02, c.a);\n#include <colorspace_fragment>\n}' });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 4;
  return { mesh: m, maj(y) { m.visible = y > 900; mat.uniforms.uO.value = THREE.MathUtils.smoothstep(y, 900, 1700); }, liberer() { geo.dispose(); mat.dispose(); tex.dispose(); } };
}

/** Le vent de la chute : des filets blancs qui remontent autour du joueur. */
export function creerVent(n = 46) {
  const geo = new THREE.BufferGeometry(), P = new Float32Array(n * 6), r = alea(3), l = Array.from({ length: n }, () => ({ a: r() * 6.28, d: 2.2 + r() * 7, h: r() * 26, v: 0.7 + r() * 0.6 }));
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); const mat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }), m = new THREE.LineSegments(geo, mat); m.frustumCulled = false;
  return { mesh: m, maj(pos, dt, force) { mat.opacity = 0.34 * force; m.visible = force > 0.02; if (!m.visible) return; m.position.copy(pos); l.forEach((q, k) => { q.h = (q.h + dt * 62 * q.v) % 26; const x = Math.cos(q.a) * q.d, z = Math.sin(q.a) * q.d, y = q.h - 13; P.set([x, y, z, x, y + 1.6 * q.v, z], k * 6); }); geo.attributes.position.needsUpdate = true; } };
}

/** La colonne de lumière d'une mission, plantée à sa place. */
export function creerColonne(couleur, or = false) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(couleur) }, o: { value: 1 }, t: { value: 0 } },
    vertexShader: 'varying vec2 vU; varying vec3 vN, vV; void main() { vU = uv; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); vV = normalize(p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 vU; varying vec3 vN, vV; uniform vec3 c; uniform float o, t; void main() { float f = pow(abs(dot(vN, vV)), 1.6), h = pow(1. - vU.y, 1.5); float a = o * f * h * (${or ? '.75' : '.5'} + .12 * sin(vU.y * 60. - t * 4.)); gl_FragColor = vec4(c, a);\n#include <colorspace_fragment>\n}` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; return m;
}

/** La voile : sept caissons noirs et blancs, le logo BOLA au milieu, ses suspentes. Attachée au-dessus du joueur. */
export async function creerVoile() {
  const [c, g] = toile(1024, 384); g.fillStyle = '#101012'; g.fillRect(0, 0, 1024, 384); g.fillStyle = '#f3f2ee'; g.fillRect(0, 0, 146, 384); g.fillRect(878, 0, 146, 384); g.fillStyle = '#ff7a3c'; g.fillRect(146, 0, 16, 384); g.fillRect(862, 0, 16, 384);
  try { const im = new Image(); im.src = '/jeu/plateau/logo-blanc.svg'; await im.decode(); const w = 440, h = (w * im.naturalHeight) / im.naturalWidth; g.save(); g.translate(512, 192); g.scale(-1, 1); /* (vue de derrière, la gauche du joueur est à gauche) */ g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); } catch { /* sans logo, la voile reste noire et blanche */ }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const N = 28, M = 8, P = [], U = [], I = [], forme = (u, v, bas) => { const a = (u - 0.5) * 2.0, x = Math.sin(a) * 3.6, y = Math.cos(a) * 3.6 - 3.6, cell = Math.abs(Math.sin(u * Math.PI * 7)), z = (0.5 - v) * 2.3, prof = Math.sin(Math.min(1, v * 1.25 + 0.12) * Math.PI) * 0.34; return [x, y + (bas ? -0.04 : prof * (0.62 + 0.38 * cell)) - v * 0.32, z]; };
  for (const bas of [0, 1]) for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { P.push(...forme(i / N, j / M, bas)); U.push(i / N, 1 - j / M); }
  const k = (N + 1) * (M + 1); for (const b of [0, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = b * k + i * (M + 1) + j, d = a + M + 1; I.push(a, a + 1, d, d, a + 1, d + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const grp = new THREE.Group(), toileM = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); toileM.castShadow = true; grp.add(toileM);
  const L = []; for (const u of [0.04, 0.2, 0.36, 0.64, 0.8, 0.96]) for (const v of [0.12, 0.8]) { const p = forme(u, v, 1), s = u < 0.5 ? -1 : 1; L.push(...p, s * 0.24, -4.05, 0.06); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); grp.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#e8e6e0', transparent: true, opacity: 0.7 }))); grp.visible = false;
  return grp;
}
