// Le ciel du mode histoire (22/12/2026) : la voûte (sa couleur vient de lumiere.js, l'heure et la météo de temps.js), la
// couche de nuages qu'on traverse en tombant, le vent, la colonne de lumière de chaque mission, la voile de parachute.
import * as THREE from 'three';
import { toile, alea } from './matieres.js';
import { COMMUN } from './lumiere.js';

export const NUAGES_Y = 3300;

/** La voûte, sous la lumière U : le ciel, ses nuages éclairés par un bord, le soleil, la lune et ses étoiles. */
export function creerVoute(U) {
  const alt = { value: 0 }, mat = new THREE.ShaderMaterial({
    // (elle regarde la profondeur : par une porte ouverte, c'est la pièce qu'on voit, pas le ciel)
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { ...U, uAlt: alt },
    vertexShader: 'varying vec3 vMo; void main() { vMo = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${COMMUN} uniform float uAlt;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float amas(vec2 p) { return texture2D(tBruit, p * .055 + uT * vec2(.00055, .0002)).g * .56 + texture2D(tBruit, p * .19 + uT * vec2(.0011, .0006)).g * .29 + texture2D(tBruit, p * .61 + uT * .0014).g * .15; }
      void main() {
        vec3 d = normalize(vMo), c = cielVers(d); float h = max(d.y, 0.), s = max(dot(d, uDisque), 0.), clair = 1. - uCouvert * .96;
        c = mix(c, c * .62, uAlt * smoothstep(.1, .9, h) * .7);
        // les étoiles, puis la lune
        if (uNuit > .05 && d.y > 0.) { vec3 q = d * 210.; vec2 i = floor(q.xz / (1. + d.y * .4) + q.y * 1.7), f = fract(q.xz / (1. + d.y * .4) + q.y * 1.7) - .5; float e = h1(i); c += vec3(.8, .88, 1.) * step(.985, e) * smoothstep(.22, .0, length(f - (vec2(h1(i + 3.), h1(i + 7.)) - .5) * .5)) * (.35 + .65 * h1(i + 11.)) * uNuit * clair * smoothstep(.02, .3, d.y) * 1.5;
          float m = dot(d, uSoleil); vec3 t = normalize(cross(uSoleil, vec3(0., 1., 0.))), b = cross(t, uSoleil); vec2 l = vec2(dot(d, t), dot(d, b)) / .034; float r = length(l), mer = texture2D(tBruit, l * .07 + .3).g;
          c += (vec3(.86, .92, 1.) * smoothstep(1., .94, r) * step(0., m) * (.75 + mer * .7) * 2.2 + vec3(.30, .42, .72) * pow(max(m, 0.), 90.) * .5) * uNuit * clair; }
        // le disque du soleil et son éclat
        c += (uCSoleil * .10 + uLueur * .4) * (smoothstep(.9994, .9997, s) * 34. + pow(s, 900.) * 5.) * step(-.03, d.y) * clair * clair;
        // les nuages : éclairés du côté du soleil, sombres dessous ; plus il y en a, plus ils se rejoignent
        vec2 p = d.xz / (d.y + .14); float n = amas(p), bas = mix(.60, .10, uCouvert), k = smoothstep(bas, bas + .26, n) * smoothstep(.0, .16, d.y) * (1. - uAlt);
        if (k > .001) { vec2 v = uDisque.xz / (abs(uDisque.y) + .35); float g = clamp((n - amas(p + v * .55)) * 3.2 + .5, 0., 1.), jour = 1. - uNuit;
          vec3 ombre = mix(uHorizon, uZenith, .42) * mix(.82, .60, uCouvert), feu = uHorizon * 1.02 + uLueur * (.22 + .9 * pow(s, 3.)) + uCSoleil * .055 * jour;
          vec3 nue = mix(ombre, mix(feu, uHorizon * 1.04, uCouvert * .8), g * mix(1., .55, uCouvert)); c = mix(c, nue, k * mix(.86, .97, uCouvert)); }
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), mat); m.frustumCulled = false; m.renderOrder = -10; m.name = 'voute'; m.layers.enable(1);
  return { mesh: m, maj(cam) { m.position.copy(cam.position); m.scale.setScalar(cam.far * 0.9); alt.value = THREE.MathUtils.smoothstep(cam.position.y, 2500, 7500); } };
}

/** La couche de nuages : de grandes touffes douces tournées vers la caméra. */
export function creerNuages(cx, cz, nombre = 70, U = null) {
  const [c, g] = toile(256, 256), r = alea(5);
  for (let k = 0; k < 90; k++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * 78, x = 128 + Math.cos(a) * d * 1.15, y = 140 + Math.sin(a) * d * 0.62, t = 18 + r() * 34; const q = g.createRadialGradient(x, y, 0, x, y, t); const b = 226 + Math.round(29 * (1 - (y - 70) / 150)); q.addColorStop(0, `rgba(${b},${b},${Math.min(255, b + 4)},.30)`); q.addColorStop(1, `rgba(${b},${b},${b},0)`); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const n = nombre, P = new Float32Array(n * 3), T = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 9000 + 350; P.set([cx + Math.cos(a) * d, NUAGES_Y + (r() - 0.5) * 420, cz + Math.sin(a) * d], k * 3); T.set([700 + r() * 1300, r() * 6.28], k * 2); }
  const geo = new THREE.InstancedBufferGeometry(); geo.index = new THREE.PlaneGeometry(1, 1).index; geo.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position); geo.setAttribute('uv', new THREE.PlaneGeometry(1, 1).attributes.uv);
  geo.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 3)); geo.setAttribute('iT', new THREE.InstancedBufferAttribute(T, 2)); geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: tex }, uO: { value: 1 }, uHorizon: U.uHorizon, uCSoleil: U.uCSoleil, uLueur: U.uLueur },
    vertexShader: 'attribute vec3 iP; attribute vec2 iT; varying vec2 vU; varying float vD; void main() { vU = uv; float a = sin(iT.y * 3.) * .25; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * vec2(iT.x, iT.x * .62); vec4 m = viewMatrix * vec4(iP, 1.); vD = -m.z; m.xy += q; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform sampler2D t; uniform float uO; uniform vec3 uHorizon, uCSoleil, uLueur; varying vec2 vU; varying float vD; void main() { vec4 c = texture2D(t, vU); c.a *= uO * smoothstep(40., 520., vD) * (1. - smoothstep(7000., 14000., vD)) * .92; if (c.a < .004) discard; gl_FragColor = vec4(c.rgb * (uHorizon * .92 + uCSoleil * .06 + uLueur * .16), c.a); }' });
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
export function creerColonne(couleur, or = false, U = null) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(couleur) }, o: { value: 1 }, t: { value: 0 }, uNuit: U?.uNuit ?? { value: 0 } },
    vertexShader: 'varying vec2 vU; varying vec3 vN, vV; void main() { vU = uv; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); vV = normalize(p.xyz); gl_Position = projectionMatrix * p; }',
    // un cœur fin et un halo large, qui s'effacent en montant ; la nuit, moins fort
    fragmentShader: `varying vec2 vU; varying vec3 vN, vV; uniform vec3 c; uniform float o, t, uNuit; void main() { float b = abs(dot(vN, vV)), h = 1. - vU.y; float a = o * (pow(b, 7.) * .50 * pow(h, 2.4) + pow(b, 1.9) * .20 * pow(h, 1.2)) * (.93 + .07 * sin(t * 1.7)) * mix(1., .5, uNuit) * ${or ? '1.5' : '1.'}; gl_FragColor = vec4(c * 1.4, a); }` });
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
