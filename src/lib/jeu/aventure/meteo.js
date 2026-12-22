// La pluie et le vent (22/12/2026, Ilyes : « ajoute des fois de la pluie, change le temps »).
//
//   la pluie       des traits dans une boîte qui suit l'œil, et deux rideaux plus loin, qui ferment la rue ; chacun prend la
//                  lumière de ce qui l'entoure : gris le jour,
//                  orange sous un lampadaire. Des gouttes éclatent par terre, sur la chaussée comme dans les flaques (les
//                  ronds dans l'eau, eux, sont peints dans le sol, sol.js).
//   les feuilles   l'automne de Roubaix, les ginkgos de Tokyo : quelques-unes tombent, plus avec le vent.
//   les parapluies ceux des passants (passants-vue.js dit où sont leurs mains).
//   le bruit       synthétisé ici, comme les autres sons du jeu : un souffle et des milliers de petites gouttes.
//
// temps.js décide quand il pleut. « Réduire les animations » : le sol est mouillé, le ciel gris, rien ne tombe ; pas de son.
import * as THREE from 'three';
import { alea, souder } from './matieres.js';
import { matiereObjets, tuyau } from './mobilier.js';
import { eclairer } from './lumiere.js';

const PRES_V = 'uniform sampler2D tPres; uniform vec2 oPres; uniform float dPres, aPres, uAllume; uniform vec3 uHorizon, uZenith; vec3 lueurEn(vec3 p) { vec2 q = (p.xz - oPres) / dPres; float b = aPres * step(max(abs(q.x), abs(q.y)), .95); return (uHorizon + uZenith) * .5 + (b > 0. ? texture2D(tPres, q * vec2(.5, -.5) + .5).rgb * uAllume * exp(-max(p.y - 4., 0.) * .22) * .72 : vec3(0.)); }';
const lot = (n, r, plus = {}) => { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2), S = Float32Array.from({ length: n * 4 }, r); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n; return Object.assign(g, plus); };

/** U : la lumière (lumiere.js) ; dose : 1, un ordinateur ; 0,5, un téléphone. */
export function creerMeteo(U, { monde = 'nord', fin = false, reduit = false } = {}) {
  const groupe = new THREE.Group(), r = alea(77), oeil = { value: new THREE.Vector3() }, force = { value: 0 }, vent = { value: new THREE.Vector2(1, 0.4) }, uniformes = { ...U, oeil, force, vent }; groupe.name = 'meteo';
  // ── les traits de pluie : une boîte de 26 m autour de l'œil, qui se répète ──
  const traits = new THREE.Mesh(lot(fin ? 5200 : 3000, r), new THREE.ShaderMaterial({ uniforms: uniformes, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec4 aS; uniform vec3 oeil; uniform float force, uT; uniform vec2 vent; varying float vA; varying vec2 vQ; varying vec3 vL; ${PRES_V}
      void main() {
        vec3 B = vec3(24., 13., 24.), v = vec3(vent.x * 1.4, -11.5 - aS.w * 4., vent.y * 1.4), p = aS.xyz * B + v * uT; p = mod(p - oeil + B * .5, B) - B * .5 + oeil; float d = distance(p, oeil), l = .22 + .30 * fract(aS.w * 7.3);
        vec3 f = normalize(v), w = normalize(cross(f, p - oeil)); vec3 q = p + f * position.y * l + w * position.x * (.0012 + .00098 * d); vQ = position.xy; vL = lueurEn(p);
        q.y = max(q.y, .02); vA = step(aS.w, force) * smoothstep(1.2, 3.4, d) * (1. - smoothstep(9., 12., d)) * step(.02, p.y); gl_Position = vA > 0. ? projectionMatrix * viewMatrix * vec4(q, 1.) : vec4(2., 2., 2., 1.); }`,
    fragmentShader: 'varying float vA; varying vec2 vQ; varying vec3 vL; void main() { float a = (1. - vQ.x * vQ.x) * (1. - abs(vQ.y)) * vA; gl_FragColor = vec4(vL * a * .5, 1.); }' })); traits.frustumCulled = false; traits.renderOrder = 6;
  // ── deux rideaux de pluie, à treize et vingt-sept mètres : des filets qui descendent, plus serrés au loin, poussés par le vent ──
  const rideaux = new THREE.Mesh((() => { const l = [[13, 15, 0], [27, 26, 1]].map(([R, H, k]) => { const g = new THREE.CylinderGeometry(R, R, H, 40, 1, true).translate(0, H / 2 - 5, 0); g.setAttribute('aK', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(k), 1)); return g; }), g = new THREE.BufferGeometry(), n0 = l[0].attributes.position.count; for (const a of ['position', 'uv', 'aK']) g.setAttribute(a, new THREE.Float32BufferAttribute([...l[0].attributes[a].array, ...l[1].attributes[a].array], l[0].attributes[a].itemSize)); g.setIndex([...l[0].index.array, ...[...l[1].index.array].map((i) => i + n0)]); return g; })(), new THREE.ShaderMaterial({ uniforms: uniformes, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute float aK; uniform vec3 oeil; varying vec2 vU; varying float vK; varying vec3 vL; ${PRES_V}\n void main() { vec3 p = position + vec3(oeil.x, max(oeil.y - 1.6, 0.), oeil.z); vU = vec2(uv.x, position.y); vK = aK; vL = lueurEn(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform sampler2D tBruit; uniform float uT, force; uniform vec2 vent; varying vec2 vU; varying float vK; varying vec3 vL;
      void main() { float n = mix(980., 1500., vK), v = mix(12.5, 11., vK), y = vU.y + uT * v, x = vU.x * n + vU.y * vent.x * mix(.6, .9, vK); float c = floor(x), h = fract(sin(c * 12.9898 + vK * 31.) * 43758.5453), f = fract(x) - .5, t = fract(y * mix(.16, .10, vK) * (.8 + .4 * h) + h * 17.);
        float a = (1. - smoothstep(.10, .46, abs(f))) * smoothstep(0., .10, t) * (1. - smoothstep(.12, .26, t)) * step(h, .58); gl_FragColor = vec4(vL * a * force * mix(.21, .22, vK) * smoothstep(-5., -2., vU.y) * (1. - smoothstep(7., 14. + 10. * vK, vU.y)), 1.); }` })); rideaux.frustumCulled = false; rideaux.renderOrder = 5;
  // ── les gouttes qui éclatent : une petite couronne, là où la goutte est tombée ──
  const eclats = new THREE.Mesh(lot(fin ? 620 : 320, r), new THREE.ShaderMaterial({ uniforms: uniformes, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec4 aS; uniform vec3 oeil; uniform float force, uT; varying float vT, vA; varying vec2 vQ; varying vec3 vL; ${PRES_V}
      void main() {
        float t = uT * (2.1 + aS.w) + aS.z * 9., n = floor(t); vT = fract(t); vec2 h = fract(sin(vec2(dot(vec2(n, aS.x * 91.), vec2(12.9898, 78.233)), dot(vec2(n, aS.y * 57.), vec2(39.346, 11.135)))) * 43758.5453); float R = 1. + 10. * sqrt(h.x), a = h.y * 6.2832; vec3 p = vec3(oeil.x + cos(a) * R, .015, oeil.z + sin(a) * R);
        // (la place ne bouge pas avec l'œil : elle est arrondie au pas de sa boîte)
        p.xz = floor(p.xz / .37) * .37 + h * .3; float s = .035 + .05 * vT; vec3 dr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 q = p + dr * position.x * s + vec3(0., (position.y * .5 + .5) * s * 1.1, 0.); vQ = position.xy; vL = lueurEn(p + vec3(0., .5, 0.)); vA = step(aS.w, force) * (1. - vT); gl_Position = oeil.y < 60. && vA > 0. ? projectionMatrix * viewMatrix * vec4(q, 1.) : vec4(2., 2., 2., 1.); }`,
    fragmentShader: 'varying float vT, vA; varying vec2 vQ; varying vec3 vL; void main() { vec2 q = vec2(vQ.x, vQ.y * .5 + .5); float a = 0.; for (int k = 0; k < 4; k++) { float e = float(k) * .66 - 1.; vec2 c = vec2(e * (.25 + .7 * vT), .06 + vT * (1.9 - .7 * abs(e)) - 1.35 * vT * vT); a += smoothstep(.17, .03, length((q - c) * vec2(1., .8)) + .06 * vT); } a += smoothstep(.10, .0, abs(q.y - .05)) * smoothstep(.2 + .8 * vT, .1 + .7 * vT, abs(q.x)) * .8; gl_FragColor = vec4(vL * a * vA * .75, 1.); }' })); eclats.frustumCulled = false; eclats.renderOrder = 6;
  // ── les feuilles qui tombent ──
  const FEUILLES = { nord: ['.52, .25, .035', '.36, .11, .025'], tokyo: ['.72, .50, .05', '.60, .36, .04'] }[monde];
  const feuilles = FEUILLES && new THREE.Mesh(lot(fin ? 70 : 34, r), new THREE.ShaderMaterial({ uniforms: { ...uniformes }, transparent: true, side: THREE.DoubleSide, fog: false,
    vertexShader: `attribute vec4 aS; uniform vec3 oeil, uCSoleil; uniform float uT; uniform vec2 vent; varying vec2 vQ; varying vec3 vL; varying float vN, vG; ${PRES_V}
      void main() {
        vec3 B = vec3(34., 8., 34.), v = vec3(vent.x * .9, -.55 - aS.w * .5, vent.y * .9), p = aS.xyz * B + v * uT; p.xz += vec2(sin(uT * (.9 + aS.w) + aS.x * 40.), cos(uT * (.7 + aS.w) + aS.z * 40.)) * .55; p.xz = mod(p.xz - oeil.xz + B.xz * .5, B.xz) - B.xz * .5 + oeil.xz; p.y = mod(p.y, B.y) + .02;
        float a = uT * (1.3 + aS.w * 2.) + aS.y * 20., b = uT * (.9 + aS.x) + aS.z * 20.; vec3 e1 = vec3(cos(a), sin(a) * .7, sin(b) * .5), e2 = normalize(cross(e1, vec3(sin(b), .6, cos(b)))); float d = distance(p, oeil); vec3 q = p + (normalize(e1) * position.x * .062 + e2 * position.y * .040);
        vQ = position.xy; vN = abs(e2.y); vG = aS.w; vL = lueurEn(p) * .8 + uCSoleil * .16 * (.4 + .6 * vN); gl_Position = d > 1.2 && oeil.y < 60. ? projectionMatrix * viewMatrix * vec4(q, 1.) : vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vL; varying float vN, vG; void main() { float w = .8 * (1. - pow(abs(vQ.x), 1.7)); if (abs(vQ.y) > w) discard; gl_FragColor = vec4(mix(vec3(${FEUILLES[0]}), vec3(${FEUILLES[1]}), step(.5, fract(vG * 9.))) * vL * (.8 + .3 * step(0., vQ.y)), 1.); }` })); if (feuilles) { feuilles.frustumCulled = false; groupe.add(feuilles); }
  // ── les parapluies ──
  const para = new THREE.InstancedMesh(parapluie(), eclairer(matiereObjets(), U), 24); para.count = 0; para.frustumCulled = false; para.castShadow = true;
  const TOILES = { nord: ['#17181b', '#1d2740', '#17181b', '#7c1c20', '#23403a', '#3a3d42'], rio: ['#17181b', '#c9a21b', '#1f5a3a', '#7c1c20'], tokyo: ['#c3ccd2', '#c3ccd2', '#17181b', '#1f2a4a', '#c3ccd2', '#8c8a63'] }[monde].map((c) => new THREE.Color(c));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
  groupe.add(rideaux, traits, eclats, para); const bruit = reduit ? null : creerBruit(); let rafale = 0;
  return {
    groupe,
    /** dehors : le joueur est dans la rue (dedans, on n'entend plus que le toit) ; muet : le son du jeu est coupé. */
    maj(cam, dt, A, { dehors = true, abri = !dehors, muet = false } = {}) {
      oeil.value.copy(cam.position); const h = cam.position.y, bas = h < 700, f = reduit || !dehors || !bas ? 0 : A.pluie; force.value = f; rideaux.visible = traits.visible = eclats.visible = f > 0.02; if (feuilles) feuilles.visible = !reduit && dehors && bas && A.pluie < 0.6;
      rafale += dt; const g = 0.75 + 0.25 * Math.sin(rafale * 0.31) + 0.2 * Math.sin(rafale * 0.83 + 1); vent.value.set((0.8 + A.couvert * 0.6 + A.pluie * 0.8) * g, 0.45 * g); U.uVent.value = reduit ? 0 : 0.7 + A.couvert * 0.35 + A.pluie * 0.75; bruit?.regler(muet ? 0 : A.pluie * (h < 900 ? 1 : 0), !abri);
    },
    /** gens : [{ x, y, z (la main qui tient le manche), cap, no, o (0 fermé, 1 ouvert) }]. */
    abriter(gens) { let n = 0; for (const q of gens) { if (n >= 24 || q.o < 0.05) continue; D.set(Math.sin(q.cap) * 0.1, 1, Math.cos(q.cap) * 0.1).normalize(); Q.setFromUnitVectors(H, D); const e = q.o; M.compose(P.set(q.x, q.y, q.z), Q, E.set(e, 0.6 + 0.4 * e, e)); para.setMatrixAt(n, M); para.setColorAt(n, TOILES[q.no % TOILES.length]); n++; } para.count = n; para.visible = n > 0; para.instanceMatrix.needsUpdate = true; if (para.instanceColor) para.instanceColor.needsUpdate = true; },
    liberer() { bruit?.fermer(); for (const m of [rideaux, traits, eclats, feuilles, para]) if (m) { m.geometry.dispose(); m.material.dispose(); } para.dispose(); },
  };
}

/** Un parapluie ouvert, la main à l'origine : huit pans bombés, le dessous sombre, le manche. */
function parapluie() {
  const N = 8, l = [tuyau([0, -0.1, 0], [0, 0.86, 0], 0.011, 0.009, '#2a2c30', 6), tuyau([0, 0.84, 0], [0, 0.93, 0], 0.006, 0.004, '#2a2c30', 5)], R = [[0, 0.86], [0.24, 0.83], [0.44, 0.735], [0.57, 0.6]];
  for (const dessous of [false, true]) { const p = [], c = [], t = dessous ? [0.03, 0.032, 0.036] : [1, 1, 1], pt = (a, k) => { const creux = 1 - 0.045 * (k / 3) * (1 - Math.abs(((a * N) % 1) * 2 - 1)), q = a * Math.PI * 2; return [Math.cos(q) * R[k][0] * creux, R[k][1] - (dessous ? 0.006 : 0), Math.sin(q) * R[k][0] * creux]; };
    for (let i = 0; i < N * 2; i++) for (let k = 0; k < 3; k++) { const a = i / (N * 2), b = (i + 1) / (N * 2), q = [pt(a, k), pt(b, k), pt(b, k + 1), pt(a, k + 1)]; for (const j of dessous ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { p.push(...q[j]); c.push(...t); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); l.push(g); }
  return souder(l);
}

/** Le bruit de la pluie, en boucle ; dedans, étouffé par le toit. Le contexte ne s'ouvre qu'au premier geste où il pleut. */
function creerBruit() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return { regler() {}, fermer() {} };
  let ctx = null, gain = null, toit = null, voulu = 0, dehors = true, dit = -1;
  function ouvrir() {
    if (ctx) { if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {}); return; } if (voulu < 0.02) return;
    try { ctx = new AC(); } catch { return; } const sr = ctx.sampleRate, n = Math.floor(sr * 3.2), b = ctx.createBuffer(2, n, sr), r = alea(31);
    for (let v = 0; v < 2; v++) { const d = b.getChannelData(v); let a = 0, g = 0; for (let k = 0; k < n; k++) { const w = r() * 2 - 1; a += (w - a) * 0.32; g += (w - g) * 0.02; d[k] = (a - g) * 0.16 + g * 0.5; } // le souffle ; puis les gouttes, une à une
      for (let k = 0; k < 900; k++) { const o = Math.floor(r() * n), f = 700 + r() * r() * 5200, v0 = 0.02 + r() * r() * 0.1, m = Math.floor(sr * (0.002 + r() * 0.007)); for (let j = 0; j < m; j++) d[(o + j) % n] += Math.sin((j / sr) * f * 6.283) * v0 * (1 - j / m) ** 2; }
      const F = Math.floor(sr * 0.08); for (let k = 0; k < F; k++) { const u = k / F; d[k] = d[k] * u + d[n - F + k] * (1 - u); } }
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = 3.2 - 0.08; toit = ctx.createBiquadFilter(); toit.type = 'lowpass'; toit.frequency.value = 9000; gain = ctx.createGain(); gain.gain.value = 0; s.connect(toit); toit.connect(gain); gain.connect(ctx.destination); s.start(); dit = -1; ctx.resume().catch(() => {}); regler(voulu, dehors);
  }
  function regler(v, d) { voulu = v; dehors = d; const k = v + (d ? 0 : 10); if (!gain || Math.abs(k - dit) < 0.02) return; dit = k; gain.gain.setTargetAtTime(v * (d ? 0.2 : 0.11), ctx.currentTime, 0.4); toit.frequency.setTargetAtTime(d ? 9000 : 620, ctx.currentTime, 0.15); }
  const GESTES = ['pointerup', 'touchend', 'click', 'keydown']; for (const g of GESTES) addEventListener(g, ouvrir, { passive: true, capture: true }); const cache = () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); }; document.addEventListener('visibilitychange', cache);
  return { regler, fermer() { for (const g of GESTES) removeEventListener(g, ouvrir, { capture: true }); document.removeEventListener('visibilitychange', cache); ctx?.close().catch(() => {}); ctx = gain = null; } };
}
