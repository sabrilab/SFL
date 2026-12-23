// Le maillot et le short du nouveau modèle, cousus au pixel (23/12/2026, les images de Bola : « comme ça le joueur ») : un
// tissu satiné presque sans plis, un col et des bords en relief, de vraies coutures. La coupe reste celle du maillot de la
// ligue (maillot.js) : col en V, rayures ton sur ton, deux bandes aux manches, SFL et BOLA, le nom et le numéro au dos.
//
// Rien n'est peint dans une image : chaque pixel sait où il est sur le vêtement (sa place à la pose de liaison), et en déduit
// sa couleur et son relief. De près comme de loin, les bords restent nets.
import * as THREE from 'three';
import { KITS, M, chargerLogos } from './maillot.js';

const lin = (c) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
const toiles = new Map();
async function toileLogo(nom, faire) { if (!toiles.has(nom)) { const { l, h, d } = await faire(); const c = document.createElement('canvas'); c.width = l; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d), l, h), 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; toiles.set(nom, t); } return toiles.get(nom); }

const RELIEF = `
vec3 relief( vec3 N, float h, float face ) { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), a = cross( sy, N ), b = cross( N, sx ); float d = dot( sx, a ) * face; return normalize( abs( d ) * N - sign( d ) * ( dFdx( h ) * a + dFdy( h ) * b ) ); }
float creux( float d, float l ) { return exp( - d * d / ( l * l ) ); }
float net( float d ) { float w = clamp( fwidth( d ) * 0.75, 1e-5, 0.008 ); return smoothstep( - w, w, d ); }
varying vec3 vPose; varying float vCol; float hTissu = 0.0;`;

// les plis du tissu : [x, y] → [x, y], hauteur (mm), largeur (mm), flèche (mm) ; ils partent des aisselles, se tassent à la taille
const PLIS = [
  [0.165, 1.335, 0.055, 1.255, 2.6, 11, 9], [0.172, 1.29, 0.075, 1.17, 3.4, 12, 12], [0.17, 1.235, 0.1, 1.09, 2.6, 13, 8], [-0.165, 1.34, -0.07, 1.27, 2.4, 10, 8], [-0.172, 1.3, -0.06, 1.2, 3.2, 13, 12], [-0.168, 1.225, -0.085, 1.12, 2.8, 12, 9],
  [0.165, 1.12, 0.045, 1.06, 3.2, 12, -10], [0.16, 1.065, 0.0, 1.015, 3, 14, -12], [-0.165, 1.13, -0.03, 1.075, 3.2, 13, -11], [-0.16, 1.05, -0.045, 0.995, 2.6, 11, -8], [0.15, 1.0, 0.035, 0.955, 2.2, 12, -6],
];
const PLIS_SHORT = [
  [0.02, 0.785, 0.15, 0.735, 4.2, 12, 8], [0.025, 0.765, 0.165, 0.67, 3.8, 13, 10], [0.04, 0.73, 0.12, 0.615, 3, 12, 8], [0.215, 0.62, 0.195, 0.77, 3, 13, -8], [0.09, 0.6, 0.1, 0.72, 2.4, 12, 6], [0.07, 0.93, 0.105, 0.82, 2.6, 11, 6], [0.15, 0.93, 0.165, 0.8, 2.6, 12, -7],
];
const plisGlsl = (L) => L.map(([a, b, c, d, h, l, f]) => `h += unPli( q, vec4( ${[a, b, c, d].map((v) => v.toFixed(4)).join(', ')} ), vec3( ${[h / 1000, l / 1000, f / 1000].map((v) => v.toFixed(5)).join(', ')} ) );`).join(' ');
const UN_PLI = `
float unPli( vec2 p, vec4 s, vec3 f ) { vec2 d = s.zw - s.xy, q = p - s.xy; float L = length( d ), t = dot( q, d ) / ( L * L ), u = clamp( t, 0.0, 1.0 ), e = dot( q, vec2( - d.y, d.x ) ) / L - f.z * sin( 3.1416 * u ), g = f.y * ( 0.55 + 0.75 * u ); e = e > 0.0 ? e / ( g * 1.5 ) : e / ( g * 0.8 ); return f.x * exp( - e * e ) * smoothstep( 0.0, 0.3, t ) * smoothstep( 1.0, 0.45, t ); }
`;
const PLI = `${UN_PLI}
// (au creux des reins, le dos passe devant l'axe)
float zBuste( vec3 p ) { return p.z - 0.08 * exp( - pow( ( p.y - 1.09 ) / 0.13, 2.0 ) ) * smoothstep( 0.15, 0.09, abs( p.x ) ); }
float plisTissu( vec3 p ) { p.z = zBuste( p ); vec2 q = vec2( p.z > 0.0 ? p.x : - p.x * 0.96, p.y ); float h = 0.0; ${plisGlsl(PLIS)} return h; }`;
const PLI_SHORT = `${UN_PLI}
float plisShort( vec3 p ) { vec2 q = vec2( abs( p.x ), p.y + ( p.x > 0.0 ? 0.0 : 0.012 ) + ( p.z > 0.0 ? 0.0 : 0.02 ) ); float h = 0.0; ${plisGlsl(PLIS_SHORT)} return h; }`;

const MAILLOT = `
float pX = abs( vPose.x ), pY = vPose.y; float zB = zBuste( vPose ), dos = step( zB, 0.0 );
float manche = smoothstep( 0.0, 0.004, pX - ( 0.186 - 0.35 * ( pY - 1.42 ) * step( pY, 1.42 ) ) );
vec3 cT = mix( cFond, mix( cFond, cRaie, net( abs( fract( vPose.x / ${(M.rayure * 2).toFixed(4)} ) - 0.5 ) * ${(M.rayure * 2).toFixed(4)} - ${(M.rayure / 2).toFixed(4)} ) ), 1.0 - manche );
float dM = ${M.manche.toFixed(3)} - pX, relB = 0.0;
float b1 = net( dM - 0.011 ) * net( 0.023 - dM ) + net( dM - 0.032 ) * net( 0.044 - dM ); cT = mix( cT, cLis, b1 );
// le col : la bande suit l'encolure, en V devant
float dV = ( pY - ( ${M.vPointe.toFixed(3)} + ${((M.vBord[1] - M.vPointe) / M.vBord[0]).toFixed(4)} * pX ) ) / ${Math.hypot(1, (M.vBord[1] - M.vPointe) / M.vBord[0]).toFixed(4)} + ( 1.0 - smoothstep( 0.0, 0.006, pX ) ) * 0.0015;
float V = ( 1.0 - dos ) * step( pX, 0.1 );
float dC = max( V > 0.5 ? dV : - 1.0, pX < 0.17 && pY > 1.4 ? 0.0105 - vCol : - 1.0 ); float col = ! gl_FrontFacing && pY > 1.42 && pX < 0.15 ? 1.0 : net( dC ); cT = mix( cT, cLis, col );
partPeau = V * net( dV - 0.0135 );
// les coutures : l'emmanchure, le côté, l'ourlet du bas et des manches
float cE = creux( pX - ( 0.186 - 0.35 * ( pY - 1.42 ) * step( pY, 1.42 ) ), 0.0016 ) * step( 1.2, pY ), cC = creux( vPose.z + 0.012, 0.0014 ) * step( pX, 0.2 ) * step( pY, 1.27 ) * step( 0.118, pX ), cO = creux( pY - uBas - 0.02, 0.0011 ), cS = creux( dM - 0.0475, 0.0011 );
float couture = max( max( cE, cC ), max( cO, cS ) ) * ( 1.0 - col );
hTissu = 0.00006 * sin( vPose.x * 2600.0 ) * sin( pY * 2600.0 ) * smoothstep( 0.0007, 0.0003, fwidth( pY ) + fwidth( vPose.x ) ) + 0.0019 * smoothstep( - 0.0012, 0.0022, dC ) * ( 1.0 - V * smoothstep( 0.0118, 0.0145, dV ) ) - 0.0011 * couture + 0.0007 * smoothstep( 0.02, 0.018, pY - uBas ) + 0.0007 * smoothstep( 0.0475, 0.0455, dM );
cT *= 1.0 - 0.4 * couture - 0.35 * creux( dC, 0.0012 ) * ( 1.0 - partPeau );
if ( manche < 0.99 ) { float hp = plisTissu( vPose ) * ( 1.0 - manche ) * smoothstep( 0.0, 0.03, abs( zB ) ); hTissu += 1.9 * hp; cT *= vec3( 0.93, 0.935, 0.95 ) + 0.09 * smoothstep( 0.0002, 0.003, hp ); }
if ( zB > 0.0 && manche < 0.5 ) {
  vec2 q = vec2( ( vPose.x - ${M.sfl.x.toFixed(3)} ) / ${M.sfl.l.toFixed(3)} + 0.5, 0.5 - ( pY - ${M.poitrine.toFixed(3)} ) / uTailles.x ); vec4 L = texture2D( uSfl, q ); float dq = step( abs( q.x - 0.5 ), 0.5 ) * step( abs( q.y - 0.5 ), 0.5 ); cT = mix( cT, L.rgb, L.a * dq ); hTissu += 0.0005 * L.a * dq;
  q = vec2( ( vPose.x - ${M.bola.x.toFixed(3)} ) / ${M.bola.l.toFixed(3)} + 0.5, 0.5 - ( pY - ${M.poitrine.toFixed(3)} ) / uTailles.y ); L = texture2D( uBola, q ); dq = step( abs( q.x - 0.5 ), 0.5 ) * step( abs( q.y - 0.5 ), 0.5 ); cT = mix( cT, L.rgb, L.a * dq );
}
if ( uNumOn > 0.5 && dos > 0.5 && manche < 0.5 ) { vec2 n = vec2( 0.5 - vPose.x / uNumY.y, 0.5 - ( pY - uNumY.x ) / uNumY.z ); if ( n.x > 0.0 && n.x < 1.0 && n.y > 0.0 && n.y < 1.0 ) cT = mix( cT, cNum, texture2D( uNum, n ).a ); }
cT = mix( cT, uPeau * ( 1.0 - 0.45 * smoothstep( 0.008, 0.0, V * dV - 0.0135 ) ), partPeau );
if ( ! gl_FrontFacing ) { cT = mix( cT, cFond, partPeau ) * mix( 1.0, 0.4, smoothstep( 0.045, 0.07, pY - uBas ) ); partPeau = 0.0; }
diffuseColor.rgb = cT;`;

const SHORT = `
float pX = abs( vPose.x ), pY = vPose.y;
float cO = creux( pY - uBas - 0.02, 0.0012 ), cC = creux( vPose.z - 0.005, 0.0014 ) * step( 0.13, pX ), cM = creux( vPose.x, 0.0013 ) * smoothstep( 0.76, 0.79, pY );
float couture = max( cO, max( cC, cM ) ); hTissu = - 0.0012 * couture + 0.0008 * smoothstep( 0.02, 0.018, pY - uBas );
float cD = creux( pY - uBas - 0.026, 0.0009 ), hp = plisShort( vPose ) * smoothstep( 0.0, 0.03, abs( vPose.z ) ); hTissu += 1.7 * hp - 0.0008 * cD;
diffuseColor.rgb = cFond * ( 1.0 - 0.45 * max( couture, cD ) ) * ( 0.88 + 0.5 * smoothstep( 0.0, 0.004, hp ) );
if ( vPose.z > 0.0 ) { vec2 q = vec2( ( vPose.x - 0.14 ) / 0.045 + 0.5, 0.5 - ( pY - uBas - 0.066 ) / uTailles.x ); vec4 L = texture2D( uSfl, q ); float dq = step( abs( q.x - 0.5 ), 0.5 ) * step( abs( q.y - 0.5 ), 0.5 ); diffuseColor.rgb = mix( diffuseColor.rgb, L.rgb, L.a * dq ); hTissu += 0.0005 * L.a * dq; } if ( ! gl_FrontFacing ) diffuseColor.rgb *= 0.45;`;

/** Coud une pièce : la matière (à ce joueur seul) reçoit ses couleurs et son relief. genre : maillot ou short ; bas : la hauteur de son ourlet. */
async function coudre(m, genre, { kit, peau, numero, bas }) {
  const K = KITS[kit] ?? KITS.noirs, U = { cFond: { value: genre === 'short' ? lin([34, 34, 37]) : lin(K.fond) }, uBas: { value: bas } };
  if (genre === 'short') { const { sfl } = await chargerLogos(); Object.assign(U, { uSfl: { value: await toileLogo('sfl', () => sfl) }, uTailles: { value: new THREE.Vector2((0.045 * sfl.h) / sfl.l, 1) } }); }
  if (genre === 'maillot') {
    const L = await chargerLogos(), b = L.bola[K.logo ?? kit] ?? L.bola.noirs;
    Object.assign(U, { cRaie: { value: lin(K.rayure) }, cLis: { value: lin(K.lisere) }, cNum: { value: new THREE.Color(K.num) }, uPeau: { value: peau }, uSfl: { value: await toileLogo('sfl', () => L.sfl) }, uBola: { value: await toileLogo('bola-' + (K.logo ?? kit), () => b) },
      uTailles: { value: new THREE.Vector2((M.sfl.l * L.sfl.h) / L.sfl.l, (M.bola.l * b.h) / b.l) }, uNum: { value: numero?.toile ?? null }, uNumOn: { value: numero?.toile ? 1 : 0 }, uNumY: { value: numero?.place ?? new THREE.Vector3(1, 1, 1) } });
  }
  m.map = m.normalMap = m.roughnessMap = m.metalnessMap = m.aoMap = null; m.color.set(0xffffff); m.roughness = genre === 'short' ? 0.74 : 0.6; m.alphaTest = 0; m.transparent = false; m.side = THREE.DoubleSide;
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (s, r) => {
    avant?.call(m, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPose; attribute float aCol; varying vec3 vPose; varying float vCol;').replace('#include <begin_vertex>', `#include <begin_vertex>\n\tvPose = aPose; vCol = aCol;${genre === 'maillot' ? '\n\tif ( aPose.y > 1.4 ) transformed += normalize( vec3( aPose.x, 0.0, aPose.z + 0.02 ) + 1e-5 ) * 0.005 * smoothstep( 0.03, 0.004, aCol ); // le col se tient, décollé du cou' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\nuniform vec3 cFond; uniform float uBas;${genre === 'maillot' ? ' uniform vec3 cRaie, cLis, cNum, uPeau, uNumY; uniform vec2 uTailles; uniform sampler2D uSfl, uBola, uNum; uniform float uNumOn;' : ''}${RELIEF}${genre === 'maillot' ? PLI : ' uniform sampler2D uSfl; uniform vec2 uTailles;' + PLI_SHORT}`)
      .replace('#include <map_fragment>', genre === 'maillot' ? MAILLOT : SHORT)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = relief( normal, hTissu, faceDirection );');
  };
  m.customProgramCacheKey = () => `${cle}|bola-couture-v8:${genre}`; m.needsUpdate = true; return m;
}

/** Ce que la couture lit : la place de chaque point à la pose de liaison, et sa distance à l'encolure. */
function poser(g, source) {
  const P = source.attributes.position, n = P.count, A = new Float32Array(n * 3), C = new Float32Array(n).fill(1), U = source.attributes.uv, x = source.index;
  for (let i = 0; i < n; i++) { A[i * 3] = P.getX(i); A[i * 3 + 1] = P.getY(i); A[i * 3 + 2] = P.getZ(i); }
  // l'encolure : le bord que la petite bande intérieure du col partage avec le maillot (comme maillot.js)
  const cle = (k) => [0, 1, 2].map((c) => Math.round(P.getComponent(k, c) * 5000)).join(), dehors = new Set(), dedans = [];
  for (let t = 0; t < x.count; t += 3) { const v = [x.getX(t), x.getX(t + 1), x.getX(t + 2)], m = (f) => (f(v[0]) + f(v[1]) + f(v[2])) / 3; if (m((k) => P.getY(k)) < 1.4) continue; if (m((k) => U.getX(k)) < 0.1 && m((k) => U.getY(k)) > 0.93 && m((k) => P.getY(k)) > 1.44) dedans.push(v); else for (const k of v) dehors.add(cle(k)); }
  const S = []; for (const v of dedans) for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3]; if (dehors.has(cle(a)) && dehors.has(cle(b))) S.push([a, b].map((k) => [P.getX(k), P.getY(k), P.getZ(k)])); }
  if (S.length) for (let i = 0; i < n; i++) { if (A[i * 3 + 1] < 1.4 || Math.abs(A[i * 3]) > 0.2) continue; let d = 1, dessus = 0; for (const [a, b] of S) { const e = [0, 1, 2].map((c) => b[c] - a[c]), q = [0, 1, 2].map((c) => A[i * 3 + c] - a[c]), l = e[0] * e[0] + e[1] * e[1] + e[2] * e[2] || 1, t = Math.min(1, Math.max(0, (q[0] * e[0] + q[1] * e[1] + q[2] * e[2]) / l)); const l1 = Math.hypot(q[0] - e[0] * t, q[1] - e[1] * t, q[2] - e[2] * t); if (l1 < d) { d = l1; dessus = q[1] - e[1] * t; } } C[i] = dessus > 0.001 && d < 0.04 && Math.abs(A[i * 3]) < 0.1 ? Math.min(d, 0.003) : d; }
  for (const v of dedans) for (const k of v) C[k] = Math.min(C[k], 0.003); // (la doublure du col a sa couleur)
  g.setAttribute('aPose', new THREE.BufferAttribute(A, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 1));
  let bas = 9; for (let i = 0; i < n; i++) if (Math.abs(A[i * 3]) < 0.25) bas = Math.min(bas, A[i * 3 + 1]); return bas;
}

/** Habille un joueur : vets { maillot, short } (ses SkinnedMesh), sources (leurs géométries d'origine). */
export async function coudreTenue(vets, sources, { kit, peau, numero }) {
  for (const genre of ['maillot', 'short']) {
    const o = vets[genre]; if (!o) continue; const bas = poser(o.geometry, sources[genre]);
    const m = o.material.clone(); m.defines = { ...o.material.defines }; m.onBeforeRender = o.material.onBeforeRender; if (vets.base?.[genre]) { m.onBeforeCompile = vets.base[genre].onBeforeCompile; m.customProgramCacheKey = vets.base[genre].customProgramCacheKey; }
    o.material = await coudre(m, genre, { kit, peau, numero, bas });
  }
}
