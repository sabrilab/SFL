// La matière des intérieurs (22/12/2026) : la toile, la couleur, et la lumière déjà cuite (cuire.mjs), celle du jour et celle
// des lampes, dosées selon l'heure. Le jeu y ajoute ce qui bouge : le reflet de la porte, de la fenêtre et de la lampe sur ce
// qui brille, et le soleil qui entre et se couche sur le parquet. Aucune lumière de three : une pièce coûte une seule matière.
//
// Un plan se charge une fois (chargerPiece) ; chaque maison en tire son maillage (habiller) : les mêmes sommets, la même
// lumière, ses couleurs à elle, et parfois la gauche à droite. uLui : le joueur, quand il y est (w = 1).
import * as THREE from 'three';
import { coudre, lineaire } from './atelier.js';
import { ATLAS, LISIBLES, peindre } from './toiles.js';
import { PLANS } from './plans.js';
import { BASE, respirer, toile } from '../matieres.js';

export const FORCE = 4; // (la même que dans cuire.mjs)
const V = `attribute vec4 aC; attribute vec2 aL, aE; varying vec2 vU, vL, vE; varying vec4 vC; varying vec3 vP, vN;
void main() { vU = uv; vL = aL; vE = aE; vC = aC; vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const F = `uniform sampler2D tToile, tCuit; uniform vec3 uJour, uCiel, uSol, uCRayon, uRayon, uOeil, uLampe, uCLampe; uniform float uForceL, uE, uH; uniform vec4 uTrou[3], uTubes, uLui, uMurs;
varying vec2 vU, vL, vE; varying vec4 vC; varying vec3 vP, vN;
// un rectangle aux bords doux
float cadre(vec2 p, vec4 r, float d) { vec2 a = smoothstep(r.xz - d, r.xz + d, p) * (1. - smoothstep(r.yw - d, r.yw + d, p)); return a.x * a.y; }
void main() {
  // ce qui pend entre l'œil et le joueur s'efface (une lampe, une guirlande) ; les murs et le plafond, jamais
  if (uLui.w > .5 && vP.y > .9 && vP.y < uH && vP.x > uMurs.x && vP.x < uMurs.y && vP.z > uMurs.z && vP.z < uMurs.w) {
    vec3 q = uLui.xyz - uOeil, b = vP - uOeil; float t = dot(b, q) / max(dot(q, q), .01), r = length(b - q * t), R = mix(.98, .42, t / .8);
    if (t > 0. && t < .8 && r < R && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= smoothstep(R - .2, R, r)) discard;
  }
  vec3 a = texture2D(tToile, vU).rgb * vC.rgb, j = texture2D(tCuit, vec2(vL.x * .5, vL.y)).rgb, l = texture2D(tCuit, vec2(vL.x * .5 + .5, vL.y)).rgb; j *= j * ${FORCE.toFixed(1)}; l *= l * ${FORCE.toFixed(1)};
  vec3 e = j * uJour + l * uForceL, n = normalize(vN), v = normalize(vP - uOeil);
  // le soleil qui entre : de ce point vers lui, passe-t-on par une ouverture ?
  float s = dot(n, uRayon); if (uRayon.z > .02 && s > 0.) { vec2 q = vP.xy + uRayon.xy * ((-uE - vP.z) / uRayon.z); float t = 0.; for (int k = 0; k < 3; k++) t += cadre(q, uTrou[k], .02 + .012 * abs(vP.z)); if (vP.z < -uE - .01) e += uCRayon * s * min(t, 1.); }
  vec3 c = a * e + a * (vE.x * uForceL + vE.y * uJour);
  // le reflet : la rue par les ouvertures, la lampe ; d'autant plus net que c'est brillant
  if (vC.a > .01) {
    vec3 r = reflect(v, n); float f = (.04 + .96 * pow(1. - clamp(-dot(v, n), 0., 1.), 5.)) * vC.a, flou = .02 + .5 * (1. - vC.a);
    if (r.z > .02) { float t = (-uE - vP.z) / r.z; vec2 q = vP.xy + r.xy * t; float m = 0.; for (int k = 0; k < 3; k++) m += cadre(q, uTrou[k], flou * (.2 + t * .3)); c += (r.y > .05 ? uCiel : uSol) * min(m, 1.) * f * step(.01, t); }
    vec3 d = uLampe - vP; float k = max(dot(d, r), 0.), w = length(d - r * k), g = .09 + flou * .5 * k; c += uCLampe * uForceL * smoothstep(g, 0., w) * f * (.05 / (g * g + .02)) * min(dot(l, vec3(1.4)), 1.); c += (j * uJour + l * uForceL) * f * .55;
    // (une boutique : trois lignes de lumière au plafond ; x : leur écart, y : leur hauteur, z et w : d'où à où)
    if (uTubes.x > 0. && r.y > .04) { float t = (uTubes.y - vP.y) / r.y, g = .05 + flou * (.12 + .3 * t), m = 0.; vec2 q = vP.xz + r.xz * t; for (int i = -1; i < 2; i++) m += smoothstep(g, 0., abs(q.x - float(i) * uTubes.x)); c += uCLampe * uForceL * m * smoothstep(uTubes.z - g, uTubes.z + g, q.y) * (1. - smoothstep(uTubes.w - g, uTubes.w + g, q.y)) * f * (.42 / g); }
  }
  gl_FragColor = vec4(c, 1.);
}`;

const toiles = new Map(), plans = new Map();
/** Les toiles d'un monde, peintes une fois. */
function toilesDe(monde) {
  if (!toiles.has(monde)) toiles.set(monde, (async () => { const [c, g] = toile(...ATLAS[monde].taille); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); await document.fonts?.load('700 20px Inter').catch(() => {}); await peindre(monde, g, respirer); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; })());
  return toiles.get(monde);
}
/** Un plan, chargé une fois pour toutes : ses sommets, ses toiles, sa lumière. */
export function chargerPiece(id) {
  if (!plans.has(id)) plans.set(id, (async () => {
    const P = PLANS[id], atlas = ATLAS[P.monde], [tT, tC] = await Promise.all([toilesDe(P.monde), new THREE.TextureLoader().loadAsync(`${BASE}piece-${id}.webp`)]); await respirer(); const A = P.f(atlas.toiles); await respirer(); const M = coudre(A, atlas); await respirer();
    tC.flipY = false; tC.colorSpace = THREE.NoColorSpace; tC.generateMipmaps = false; tC.minFilter = tC.magFilter = THREE.LinearFilter; tC.needsUpdate = true;
    const g = new THREE.BufferGeometry(); for (const [nom, l, n] of [['position', M.pos, 3], ['normal', M.nor, 3], ['aC', M.col, 4], ['uv', M.uvT, 2], ['aL', M.uvL, 2], ['aE', M.emi, 2]]) g.setAttribute(nom, new THREE.BufferAttribute(new Float32Array(l), n)); g.setIndex(new THREE.BufferAttribute(M.pos.length / 3 > 65535 ? new Uint32Array(M.idx) : new Uint16Array(M.idx), 1)); g.computeBoundingSphere();
    // les sommets de chaque lot se suivent : de l'indice le plus petit de ses triangles au plus grand
    const lots = M.cartes.map(({ lot, i0, i1 }) => { let a = Infinity, b = -1; for (let k = i0; k < i1; k++) { a = Math.min(a, M.idx[k]); b = Math.max(b, M.idx[k]); } return { lot, a, b }; }).filter((q) => q.b >= q.a && (q.lot.z || LISIBLES.has(q.lot.t)));
    return { id, atelier: A, g, tT, tC, lots };
  })().catch((e) => { plans.delete(id); throw e; }));
  return plans.get(id);
}
/** Le maillage d'une maison : { mesh, atelier, U (ses uniformes), liberer }. m : −1, la gauche à droite ; couleurs : { zone: '#…' }. */
export function habiller({ id, atelier: A, g: base, tT, tC, lots }, { m = 1, couleurs = {} } = {}) {
  const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'aL', 'aE']) g.setAttribute(n, base.attributes[n]); g.setIndex(base.index); g.boundingSphere = base.boundingSphere;
  let aC = base.attributes.aC, uv = base.attributes.uv; const teints = lots.filter((q) => couleurs[q.lot.z]), droits = m < 0 ? lots.filter((q) => LISIBLES.has(q.lot.t)) : [];
  if (teints.length) { aC = aC.clone(); for (const { lot, a, b } of teints) { const c = lineaire(couleurs[lot.z]); for (let k = a; k <= b; k++) aC.setXYZ(k, c[0], c[1], c[2]); } }
  // (retournée, une affiche se lirait à l'envers : sa toile est retournée aussi)
  if (droits.length) { uv = uv.clone(); for (const { a, b } of droits) { let u0 = Infinity, u1 = -Infinity; for (let k = a; k <= b; k++) { const u = uv.getX(k); u0 = Math.min(u0, u); u1 = Math.max(u1, u); } for (let k = a; k <= b; k++) uv.setX(k, u0 + u1 - uv.getX(k)); } }
  g.setAttribute('aC', aC); g.setAttribute('uv', uv);
  const v = (n = 0) => ({ value: n }), t3 = () => ({ value: new THREE.Vector3() }), C = A.cadre, trous = [0, 1, 2].map((k) => { const t = C.trous[k]; return t ? new THREE.Vector4(t.x0, t.x1, t.y0, t.y1) : new THREE.Vector4(99, 99.1, 99, 99.1); }), tubes = C.tubes, L = A.marques.lampe ?? { x: 0, y: tubes ? 99 : 2.2, z: -2.5 };
  const U = { tToile: v(tT), tCuit: v(tC), uJour: t3(), uCiel: t3(), uSol: t3(), uCRayon: t3(), uRayon: t3(), uOeil: t3(), uLampe: { value: new THREE.Vector3(L.x, L.y, L.z) }, uCLampe: { value: tubes ? new THREE.Vector3(1, 0.92, 0.8) : new THREE.Vector3(1, 0.82, 0.6) }, uTubes: { value: tubes ? new THREE.Vector4(tubes.ecart, tubes.h, tubes.z0, tubes.z1) : new THREE.Vector4() }, uForceL: v(1), uE: v(C.porte.e), uTrou: { value: trous }, uLui: { value: new THREE.Vector4() }, uMurs: { value: new THREE.Vector4(C.x0 + 0.3, C.x1 - 0.3, C.z1 + 0.3, C.z0 - 0.3) }, uH: v(C.h - 0.07) };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: V, fragmentShader: F, fog: false }), mesh = new THREE.Mesh(g, mat); mesh.name = `piece-${id}`; mesh.frustumCulled = false; mesh.scale.x = m;
  return { mesh, atelier: A, U, liberer() { mat.dispose(); g.deleteAttribute('position'); g.deleteAttribute('normal'); g.deleteAttribute('aL'); g.deleteAttribute('aE'); g.setIndex(null); if (aC === base.attributes.aC) g.deleteAttribute('aC'); if (uv === base.attributes.uv) g.deleteAttribute('uv'); g.dispose(); } };
}
/** Une pièce, telle que son plan la décrit (tools : la photographier seule). */
export const monterPiece = async (id) => habiller(await chargerPiece(id));
/** Relâche tout ce qui a été chargé (en quittant le mode histoire). */
export async function oublierPieces() { const l = [...plans.values()], t = [...toiles.values()]; plans.clear(); toiles.clear(); for (const p of l) p.then((q) => { q.g.dispose(); q.tC.dispose(); }).catch(() => {}); for (const p of t) p.then((q) => q.dispose()).catch(() => {}); }
