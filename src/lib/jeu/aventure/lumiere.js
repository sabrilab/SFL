// La lumière du mode histoire (22/12/2026, Ilyes : « fais une grosse passe […] le glowing aussi »).
//
// Une seule lumière pour toute la ville : les mêmes uniformes (creerLumiere) entrent dans toutes les matières, celles de la
// ville comme celles des corps (eclairer), et rien n'est éclairé deux fois. temps.js dit l'instant, appliquer() le pose.
//
//   le soleil    une lumière directionnelle de three et sa carte d'ombre, autour du joueur. Plus loin, une seconde carte
//                (creerOmbreLoin), bien plus large, qu'on ne redessine que si le soleil ou le joueur a bougé : les longues
//                ombres des maisons traversent la rue jusqu'au bout.
//   les lampes   des centaines, sans une seule lumière de three : elles sont peintes, vues du ciel, dans une petite image
//                qui suit le joueur (creerPres). Chaque matière y lit la lumière qui tombe là où elle est ; la même image
//                porte l'ombre douce au pied des murs, des arbres et des voitures.
//   le ciel      une fonction (cielVers) : la voûte, le brouillard, les vitres et les flaques lisent la même, donc
//                l'horizon et ses reflets se raccordent toujours.
//   les reflets  par temps de pluie, la rue est redessinée à l'envers, en petit (creerReflet) : les flaques la montrent.
import * as THREE from 'three';
import { texBruit, unie } from './matieres.js';

const v3 = () => ({ value: new THREE.Vector3() }), n0 = (v = 0) => ({ value: v });
/** Les uniformes d'une lumière. Tant qu'aucune carte n'est posée, tout est neutre (le décor d'un match s'en contente). */
export function creerLumiere() {
  const noir = unie(0, 0, 0, 0), blanc = unie(255, 255, 255);
  return {
    uSoleil: v3(), uDisque: v3(), uCSoleil: v3(), uZenith: v3(), uHorizon: v3(), uLueur: v3(), uNuit: n0(), uAllume: n0(), uFenetres: n0(), uCouvert: n0(), uPluie: n0(), uMouille: n0(), uT: n0(), uVent: n0(1),
    uBrume: { value: new THREE.Vector2(260, 3600) }, tBruit: { value: texBruit() },
    tPres: { value: noir }, oPres: { value: new THREE.Vector2() }, dPres: n0(1), aPres: n0(),
    tOmbre: { value: blanc }, mOmbre: { value: new THREE.Matrix4() }, aOmbre: n0(), pOmbre: n0(1 / 1024), bOmbre: n0(0.0004),
    tReflet: { value: noir }, mReflet: { value: new THREE.Matrix4() }, aReflet: n0(),
  };
}
const pose3 = (u, a, k = 1) => u.value.set(a[0] * k, a[1] * k, a[2] * k);
/** Pose l'instant A (temps.js, ambiance) : les uniformes, le soleil et le ciel de three. haut : l'altitude de l'œil. */
export function appliquer(U, A, { soleil = null, hemi = null, brouillard = null, haut = 0 } = {}) {
  pose3(U.uSoleil, A.soleil); pose3(U.uDisque, A.disque); pose3(U.uCSoleil, A.couleur, A.force); pose3(U.uZenith, A.zenith); pose3(U.uHorizon, A.horizon); pose3(U.uLueur, A.lueur);
  U.uNuit.value = A.nuit; U.uAllume.value = A.allume; U.uFenetres.value = A.fenetres; U.uCouvert.value = A.couvert; U.uPluie.value = A.pluie; U.uMouille.value = A.mouille;
  U.uBrume.value.set(A.brume[0] + haut * 1.6, A.brume[1] + haut * 5.2);
  if (soleil) { soleil.color.setRGB(...A.couleur); soleil.intensity = A.force; }
  if (hemi) { hemi.color.setRGB(...A.ambiance.couleur); const j = 1 - A.nuit; hemi.groundColor.setRGB(0.1 + 0.3 * j, 0.1 + 0.24 * j, 0.12 + 0.17 * j); hemi.intensity = A.ambiance.force; }
  if (brouillard) { brouillard.color.setRGB(...A.horizon); brouillard.near = U.uBrume.value.x; brouillard.far = U.uBrume.value.y; }
}

/** Ce que toutes les matières savent faire (GLSL). */
export const COMMUN = `
varying vec3 vMo;
uniform vec3 uSoleil, uDisque, uCSoleil, uZenith, uHorizon, uLueur; uniform float uNuit, uAllume, uFenetres, uCouvert, uPluie, uMouille, uT; uniform vec2 uBrume;
uniform sampler2D tBruit, tPres, tReflet; uniform highp sampler2D tOmbre; uniform vec2 oPres; uniform float dPres, aPres, aOmbre, pOmbre, bOmbre, aReflet; uniform mat4 mOmbre, mReflet;
// le ciel dans une direction, sans les nuages ni le disque du soleil
vec3 cielVers(vec3 d) {
  float h = max(d.y, 0.), m = 1. - exp(-h * 3.4), s = max(dot(d, uDisque), 0.);
  vec3 c = mix(uHorizon, uZenith, m);
  return c + uLueur * (pow(s, 4.) * .34 * (1. - m * .75) + pow(s, 26.) * .55);
}
// le brouillard prend la couleur du ciel juste au-dessus de l'horizon, du même côté
vec3 brumeVers(vec3 d) { return cielVers(normalize(vec3(d.x, .02 + clamp(d.y, 0., .1), d.z))); }
// autour du joueur, vu du ciel : rvb la lumière des lampes, a l'ombre douce au pied des choses
vec4 dePres(vec2 p) { vec2 q = (p - oPres) / dPres; float b = aPres * (1. - smoothstep(.84, .98, max(abs(q.x), abs(q.y)))); return b > 0. ? texture2D(tPres, q * vec2(.5, -.5) + .5) * b : vec4(0.); }
// l'ombre des maisons, au-delà de la carte d'ombre de three
float ombreLoin(vec3 p) {
  if (aOmbre < .01) return 1.;
  vec3 c = (mOmbre * vec4(p, 1.)).xyz; float b = 1. - smoothstep(.88, .98, max(abs(c.x), abs(c.y))); if (b <= 0.) return 1.;
  vec3 q = c * .5 + .5; vec2 t = q.xy / pOmbre - .5, f = fract(t), i = (floor(t) + .5) * pOmbre;
  vec4 z = vec4(texture2D(tOmbre, i).r, texture2D(tOmbre, i + vec2(pOmbre, 0.)).r, texture2D(tOmbre, i + vec2(0., pOmbre)).r, texture2D(tOmbre, i + vec2(pOmbre)).r), v = step(vec4(q.z - bOmbre), z);
  return mix(1., mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y), b * aOmbre);
}
`;
const LUMIERES = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= ombreV;');
/** (le banc vérifie que three n'a pas changé ses morceaux de shader) */
export const MORCEAUX = { lumieres: LUMIERES.includes('ombreV'), };

/**
 * Éclaire une matière de three (Lambert ou Standard) avec la lumière U. À appeler après son propre onBeforeCompile : on s'y
 * ajoute. recul : de combien on s'écarte du mur pour lire la lumière des lampes ; ombrage : ce que l'ombre douce du pied des
 * choses en retire ; mur : la lumière des lampes faiblit avec la hauteur ; vernis : le ciel se reflète dessus.
 */
const FAITES = new WeakMap(), COPIES = new WeakMap();
export function eclairer(mat, U, { recul = 0, ombrage = 0, mur = false, vernis = 0 } = {}) {
  if (FAITES.get(mat) === U) return mat; FAITES.set(mat, U);
  const avant = mat.onBeforeCompile, sienne = mat.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? String(avant) : null, cle = mat.customProgramCacheKey;
  mat.onBeforeCompile = function (s, r) {
    avant?.call(mat, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMo;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 moP = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
        moP = instanceMatrix * moP;
        #endif
        vMo = (modelMatrix * moP).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMUN}`)
      .replace('#include <lights_fragment_begin>', `
      vec3 nMo = inverseTransformDirection(normal, viewMatrix); float loinV = 1.;
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      if (receiveShadow) { vec2 aV = abs(vDirectionalShadowCoord[0].xy * 2. - 1.); loinV = smoothstep(.86, .98, max(aV.x, aV.y)); }
      #endif
      float ombreV = loinV > 0. ? mix(1., ombreLoin(vMo), loinV) : 1.;
      ${LUMIERES}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec4 prV = dePres(vMo.xz + nMo.xz * ${recul.toFixed(2)});
        ${ombrage ? `reflectedLight.indirectDiffuse *= 1. - prV.a * ${ombrage.toFixed(2)};` : ''}
        float hV = ${mur ? 'mix(.6, 1., smoothstep(0., 3., vMo.y)) * exp(-max(vMo.y - 5., 0.) * .26)' : 'exp(-max(vMo.y - 5., 0.) * .2)'};
        vec3 lV = prV.rgb * uAllume * hV; reflectedLight.indirectDiffuse += diffuseColor.rgb * lV / (1. + .32 * max(lV.r, max(lV.g, lV.b))); } // (une carrosserie claire sous un réverbère ne brûle pas)
      ${vernis ? `{ vec3 vV = normalize(vMo - cameraPosition), rV = reflect(vV, nMo); float fV = .05 + .95 * pow(1. - clamp(-dot(vV, nMo), 0., 1.), 4.);
        totalEmissiveRadiance += (cielVers(rV) * (rV.y > 0. ? 1. : .25) + dePres(vMo.xz + rV.xz * 5.).rgb * uAllume * .5) * fV * ${typeof vernis === 'string' ? vernis : vernis.toFixed(2)}; }` : ''}`)
      .replace('#include <fog_fragment>', `
      #ifdef USE_FOG
      { vec3 dB = vMo - cameraPosition; float lB = length(dB); gl_FragColor.rgb = mix(gl_FragColor.rgb, brumeVers(dB / lB), smoothstep(uBrume.x, uBrume.y, lB)); }
      #endif`);
  };
  mat.customProgramCacheKey = () => `${sienne ?? cle.call(mat)}|lum2:${recul}:${ombrage}:${mur}:${vernis}`;
  return mat;
}
/** Éclaire tout ce qu'un corps porte, sur des copies : ses matières servent aussi aux matchs, qui ont leur propre lumière. */
export function eclairerCorps(racine, U) {
  let M = COPIES.get(U); if (!M) COPIES.set(U, (M = new Map()));
  const copie = (m) => {
    if (!(m?.isMeshStandardMaterial || m?.isMeshLambertMaterial) || FAITES.get(m) === U) return m; let c = M.get(m); if (c) return c;
    c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; M.set(m, eclairer(c, U)); return c;
  };
  racine.traverse((o) => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(copie) : copie(o.material); });
}

/** L'ombre au pied de chacun, quand le soleil n'en fait pas : une tache douce par personne. maj([{ x, y, z }…], force). */
export function creerPieds(max = 40) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec2 q; varying float a; void main() { q = position.xz * 2.; vec4 p = instanceMatrix * vec4(position, 1.); a = instanceMatrix[1][1]; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, instanceMatrix[3][1], p.z, 1.); }',
    fragmentShader: 'varying vec2 q; varying float a; uniform float k; void main() { float r = length(q); gl_FragColor = vec4(0., 0., 0., (smoothstep(1., .1, r) * .42 + smoothstep(.42, .0, r) * .30) * a * k); }' });
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, max), M = new THREE.Matrix4(); m.frustumCulled = false; m.renderOrder = 1; m.count = 0;
  return { mesh: m, maj(gens, force) { let n = 0; if (force > 0.02) for (const g of gens) { if (n >= max) break; const h = Math.max(0, 1 - g.y / 2.6), e = g.r ?? 1.15; if (h <= 0) continue; M.makeScale(e, h, e).setPosition(g.x, (g.sol ?? 0) + 0.035, g.z); m.setMatrixAt(n++, M); } m.count = n; m.visible = n > 0; mat.uniforms.k.value = force; m.instanceMatrix.needsUpdate = true; }, liberer() { m.geometry.dispose(); mat.dispose(); m.dispose(); } };
}

// ── les cartes qui suivent le joueur ──
const plein = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
/** Un dessin plein écran : toile.passe(renderer, matière, cible). */
export function creerToile() {
  const s = new THREE.Scene(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m = new THREE.Mesh(plein()); m.frustumCulled = false; s.add(m);
  return { passe(renderer, mat, cible) { m.material = mat; renderer.setRenderTarget(cible); renderer.render(s, c); }, liberer() { m.geometry.dispose(); } };
}
export const PLEIN = 'varying vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';

/**
 * L'image de près : demi mètres de côté autour du joueur, un pixel tous les 50 cm. charger() reçoit les bâtiments (des
 * géométries dans le repère de la ville), les lampes ({ x, z, r, c: [r, v, b], nx?, nz? } ; une normale : la lumière ne
 * sort que de ce côté) et les taches (l'ombre au pied des arbres et des voitures : { x, z, r, a }).
 */
export function creerPres(renderer, U, { taille = 512, demi = 128, max = 1400 } = {}) {
  const cible = (type) => new THREE.WebGLRenderTarget(taille, taille, { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const A = cible(THREE.UnsignedByteType), B = cible(THREE.UnsignedByteType), R = cible(THREE.HalfFloatType), T = creerToile(), oeil = new THREE.OrthographicCamera(-demi, demi, demi, -demi, 1, 900), blanc = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, toneMapped: false }), bats = new THREE.Scene(); oeil.up.set(0, 0, -1);
  const flou = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, vertexShader: PLEIN,
    fragmentShader: 'varying vec2 vU; uniform sampler2D t; uniform vec2 d; void main() { float a = texture2D(t, vU).r * .204; a += (texture2D(t, vU + d * 1.407).r + texture2D(t, vU - d * 1.407).r) * .304; a += (texture2D(t, vU + d * 3.294).r + texture2D(t, vU - d * 3.294).r) * .094; gl_FragColor = vec4(a); }' });
  const fond = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, vertexShader: PLEIN, fragmentShader: 'varying vec2 vU; uniform sampler2D t; void main() { gl_FragColor = vec4(0., 0., 0., texture2D(t, vU).r); }' });
  // les lampes et les taches : des carrés ajoutés les uns aux autres
  const geo = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(2, 2); geo.index = p.index; geo.setAttribute('position', p.attributes.position); }
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), aN = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); for (const [k, a] of [['aP', aP], ['aC', aC], ['aN', aN]]) { a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
  const semer = new THREE.ShaderMaterial({ uniforms: { o: { value: new THREE.Vector2() }, d: { value: demi } }, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec4 aP, aC; attribute vec2 aN; uniform vec2 o; uniform float d; varying vec2 vQ; varying vec4 vC; varying vec2 vN; void main() { vQ = position.xy; vC = aC; vN = aN; vec2 p = (aP.xy - o + position.xy * aP.z) / d; gl_Position = vec4(p.x, -p.y, 0., 1.); }',
    fragmentShader: `varying vec2 vQ; varying vec4 vC; varying vec2 vN; void main() { float r2 = dot(vQ, vQ); if (r2 > 1.) discard; float b = 1. - r2;
      float f = b * b / (1. + 7. * r2); if (dot(vN, vN) > .1) { float a = dot(vQ, vN); f = b * b / (1. + 3. * r2) * smoothstep(-.02, .10, a) * (.35 + .65 * a / (sqrt(r2) + .001)); }
      gl_FragColor = vec4(vC.rgb * f, vC.a * smoothstep(1., .25, r2)); }` });
  const quads = new THREE.Mesh(geo, semer); quads.frustumCulled = false; const sq = new THREE.Scene(); sq.add(quads);
  let cases = null, o = { x: 0, z: 0 }, cx = 1e9, cz = 1e9; const cle = (a, b) => (a + 512) * 1024 + b + 512;
  U.dPres.value = demi;
  return {
    texture: R.texture, cible: R, demi,
    charger({ geos, origine, lampes, taches }) {
      for (const m of [...bats.children]) bats.remove(m); o = origine; for (const g of geos) { const m = new THREE.Mesh(g, blanc); m.position.set(o.x, 0, o.z); m.updateMatrixWorld(); m.matrixAutoUpdate = false; bats.add(m); }
      cases = new Map(); const ranger = (q, a) => { const k = cle(Math.floor(q.x / 40), Math.floor(q.z / 40)); if (!cases.has(k)) cases.set(k, []); cases.get(k).push([q, a]); };
      for (const q of lampes) ranger(q, 0); for (const q of taches) ranger(q, q.a); cx = 1e9; U.tPres.value = R.texture;
    },
    vider() { cases = null; U.aPres.value = 0; for (const m of [...bats.children]) bats.remove(m); },
    /** (x, z) dans le monde. Ne redessine que si l'on a assez bougé. */
    maj(x, z, force = false) {
      if (!cases) return; U.aPres.value = 1; if (!force && Math.hypot(x - cx, z - cz) < demi * 0.09) return; const p = (2 * demi) / taille; cx = Math.round(x / p) * p; cz = Math.round(z / p) * p;
      const D = demi + 14, X = cx - o.x, Z = cz - o.z; let n = 0; const P = aP.array, C = aC.array, N = aN.array;
      for (let a = Math.floor((X - D) / 40); a <= Math.floor((X + D) / 40); a++) for (let b = Math.floor((Z - D) / 40); b <= Math.floor((Z + D) / 40); b++) for (const [q, t] of cases.get(cle(a, b)) ?? []) { if (n >= max) break; P[n * 4] = q.x + o.x; P[n * 4 + 1] = q.z + o.z; P[n * 4 + 2] = q.r; const c = q.c; C[n * 4] = c ? c[0] : 0; C[n * 4 + 1] = c ? c[1] : 0; C[n * 4 + 2] = c ? c[2] : 0; C[n * 4 + 3] = t; N[n * 2] = q.nx ?? 0; N[n * 2 + 1] = q.nz ?? 0; n++; }
      geo.instanceCount = n; for (const a of [aP, aC, aN]) a.needsUpdate = true; semer.uniforms.o.value.set(cx, cz);
      const avant = renderer.getRenderTarget(), nettoie = renderer.autoClear, teinte = renderer.getClearColor(new THREE.Color()), clair = renderer.getClearAlpha(); renderer.autoClear = true; renderer.setClearColor(0, 0);
      oeil.position.set(cx, 800, cz); oeil.lookAt(cx, 0, cz); oeil.updateMatrixWorld(); renderer.setRenderTarget(A); renderer.render(bats, oeil);
      flou.uniforms.t.value = A.texture; flou.uniforms.d.value.set(1 / taille, 0); T.passe(renderer, flou, B); flou.uniforms.t.value = B.texture; flou.uniforms.d.value.set(0, 1 / taille); T.passe(renderer, flou, A);
      fond.uniforms.t.value = A.texture; T.passe(renderer, fond, R); renderer.autoClear = false; renderer.setRenderTarget(R); renderer.render(sq, oeil);
      renderer.autoClear = nettoie; renderer.setClearColor(teinte, clair); renderer.setRenderTarget(avant); U.oPres.value.set(cx, cz); U.aPres.value = 1;
    },
    liberer() { for (const c of [A, B, R]) c.dispose(); for (const m of [flou, fond, semer, blanc]) m.dispose(); geo.dispose(); T.liberer(); },
  };
}

/** Les ombres de loin : une carte large, vue du soleil, redessinée quand il a tourné d'un demi-degré ou qu'on a marché. */
export function creerOmbreLoin(renderer, U, { taille = 1024, demi = 190 } = {}) {
  const RECUL = 520, R = new THREE.WebGLRenderTarget(taille, taille, { depthTexture: new THREE.DepthTexture(taille, taille, THREE.UnsignedIntType) }), oeil = new THREE.OrthographicCamera(-demi, demi, demi, -demi, 1, RECUL * 2), scene = new THREE.Scene(), mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.BackSide, fog: false }); let feuilles = null;
  R.texture.minFilter = R.texture.magFilter = THREE.NearestFilter; U.pOmbre.value = 1 / taille; U.bOmbre.value = 0.5 / (RECUL * 2);
  const c = new THREE.Vector3(1e9, 0, 0), d0 = new THREE.Vector3(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), HAUT = new THREE.Vector3(0, 1, 0); let pret = false;
  return {
    texture: R.depthTexture,
    /** objets : les maillages qui font de l'ombre au loin ({ geometry, position }) ou des InstancedMesh, dont on partage les places. */
    charger(objets, origine) {
      for (const m of [...scene.children]) scene.remove(m);
      for (const q of objets) { let m; if (q.isInstancedMesh) { m = new THREE.InstancedMesh(q.geometry, mat, 1); m.instanceMatrix = q.instanceMatrix; m.userData.suit = q; } else m = new THREE.Mesh(q, mat); if (q.material?.alphaTest) m.material = feuilles ??= new THREE.MeshBasicMaterial({ map: q.material.map, alphaTest: 0.5, colorWrite: false, side: THREE.DoubleSide, fog: false }); m.frustumCulled = !q.isInstancedMesh; m.position.set(origine.x, 0, origine.z); m.updateMatrixWorld(); m.matrixAutoUpdate = false; scene.add(m); }
      pret = objets.length > 0; c.x = 1e9; U.tOmbre.value = R.depthTexture;
    },
    vider() { pret = false; U.aOmbre.value = 0; for (const m of [...scene.children]) scene.remove(m); },
    maj(x, z, soleil, force = false) {
      if (!pret) return; U.aOmbre.value = 1; d.fromArray(soleil); if (!force && Math.hypot(x - c.x, z - c.z) < demi * 0.12 && d.dot(d0) > 0.99996) return; c.set(x, 0, z); d0.copy(d);
      a.crossVectors(HAUT, d).normalize(); b.crossVectors(d, a); const e = (2 * demi) / taille, u = Math.round(c.dot(a) / e) * e, v = Math.round(c.dot(b) / e) * e, w = c.dot(d); p.set(0, 0, 0).addScaledVector(a, u).addScaledVector(b, v).addScaledVector(d, w);
      oeil.position.copy(p).addScaledVector(d, RECUL); oeil.up.copy(b); oeil.lookAt(p); oeil.updateMatrixWorld(); U.mOmbre.value.multiplyMatrices(oeil.projectionMatrix, oeil.matrixWorldInverse);
      for (const m of scene.children) if (m.userData.suit) m.count = m.userData.suit.count;
      const avant = renderer.getRenderTarget(); renderer.setRenderTarget(R); renderer.clear(); renderer.render(scene, oeil); renderer.setRenderTarget(avant); U.aOmbre.value = 1;
    },
    liberer() { R.depthTexture.dispose(); R.dispose(); mat.dispose(); },
  };
}

/** Ce que les flaques reflètent : les objets de la couche 1, vus par-dessous le sol, dans une petite image. */
export function creerReflet(renderer, U, { largeur = 400 } = {}) {
  const R = new THREE.WebGLRenderTarget(largeur, largeur / 2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }), oeil = new THREE.PerspectiveCamera(), p = new THREE.Vector3(), v = new THREE.Vector3(), h = new THREE.Vector3(); oeil.layers.set(1); let no = 0;
  const B = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); U.tReflet.value = R.texture;
  return {
    /** force : 0, on ne dessine rien. Une image sur deux suffit. */
    maj(scene, cam, force) {
      U.aReflet.value = force; if (force < 0.02 || no++ % 2) return; cam.updateMatrixWorld(); cam.getWorldPosition(p); cam.getWorldDirection(v).add(p); h.set(0, 1, 0).applyQuaternion(cam.quaternion);
      oeil.position.set(p.x, -p.y, p.z); oeil.up.set(h.x, -h.y, h.z).negate(); oeil.lookAt(v.x, -v.y, v.z); oeil.near = cam.near; oeil.far = Math.min(cam.far, 900); oeil.fov = cam.fov; oeil.aspect = cam.aspect; oeil.updateProjectionMatrix(); oeil.updateMatrixWorld();
      U.mReflet.value.copy(B).multiply(oeil.projectionMatrix).multiply(oeil.matrixWorldInverse); const t = U.tReflet.value; U.tReflet.value = U.tBruit.value; // (une image ne se lit pas pendant qu'on la peint)
      const avant = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(R); renderer.clear(); renderer.render(scene, oeil); renderer.setRenderTarget(avant); renderer.shadowMap.autoUpdate = auto; U.tReflet.value = t;
    },
    taille(l, h2) { const w = Math.min(largeur, l), r = Math.max(2, Math.round((w * h2) / l)); if (R.width !== w || R.height !== r) R.setSize(w, r); },
    liberer() { R.dispose(); },
  };
}
