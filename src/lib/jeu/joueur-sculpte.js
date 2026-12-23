// Le joueur sculpté de zéro (23/12/2026, Bola : « t'es en train d'ajuster l'ancien modèle », « inspire-toi bien des images que
// je t'ai envoyées ») : tête, cheveux, mains, jambes, maillot et short viennent de nos propres sculptures
// (tools/bola27/modele/, construire.py). Du modèle d'avant, il ne reste que le squelette (toutes les animations) et les
// crampons. Les sommets sont à la pose de liaison : chaque pixel sait où il est sur le corps, et en déduit sa couleur.
import * as THREE from 'three';
import { KITS, M, chargerLogos } from './maillot.js';
import { eclairer } from './rendu/lumiere.js';

/** La version légère, celle du jeu (tools/bola27/modele/alleger.mjs) : 23 000 sommets au lieu de 460 000. */
export const DOSSIER_JEU = '/jeu/chars/sculpte';
/** Les joueurs qui ont leur tête sculptée (la clé de leur tête, tetes-joueurs.js) ; les autres ont le corps et la tenue, avec leur tête d'avant. */
export const TETES_SCULPTEES = { 'joueur-zakary': { peau: '#c68a5e', poil: '#241812', iris: '#5a3418', coupe: 'boucles', barbe: true } };
/** La tête du joueur de base, modelée dans Blender (tools/bola27/blender/jeu.py) : une seule pour tous, des coupes et une barbe à poser dessus. */
const TETE = DOSSIER_JEU + '/tete.bin';
/** Les épaules du joueur de base : la clavicule s'allonge d'autant (à la pose de liaison : 19 mm de chaque côté). */
const CARRURE = 1.15;

const caches = new Map(), une = (k, f) => { if (!caches.has(k)) caches.set(k, f()); return caches.get(k); };
const lin = (c) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);

async function lire(dossier, fichier = dossier + '/joueur.bin') {
  const b = await (await fetch(fichier)).arrayBuffer(), l = new Uint32Array(b, 0, 1)[0], E = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), G = {};
  if (!Array.isArray(Object.values(E)[0])) { // la version légère : tout en entiers, posé dans l'ordre
    let o = 4 + l; const f = (T, k, N, norme) => { const a = new T(b, o, k * N); o += Math.ceil((k * N * T.BYTES_PER_ELEMENT) / 4) * 4; return new THREE.BufferAttribute(a, N, norme); };
    for (const [nom, { n, t, a, b: e }] of Object.entries(E)) {
      const g = new THREE.BufferGeometry(), p = f(Uint16Array, n, 3).array, P = new Float32Array(n * 3); for (let i = 0; i < P.length; i++) P[i] = a[i % 3] + (p[i] / 65535) * e[i % 3];
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', f(Int8Array, n, 3, true)); if (fichier === TETE) g.setAttribute('aPart', f(Uint8Array, n, 4, true)); else g.setAttribute('aOmbre', f(Uint8Array, n, 1, true)); g.setAttribute('skinIndex', f(Uint8Array, n, 4)); g.setAttribute('skinWeight', f(Uint8Array, n, 4, true)); g.setIndex(new THREE.BufferAttribute(f(Uint16Array, t, 3).array, 1)); G[nom] = g;
    }
    return G;
  }
  for (const [nom, [de, n, t]] of Object.entries(E)) {
    let o = 4 + l + de; const f = (T, k, N) => { const a = new T(b.slice(o, o + k * T.BYTES_PER_ELEMENT)); o += k * T.BYTES_PER_ELEMENT; return new THREE.BufferAttribute(a, N); }, g = new THREE.BufferGeometry();
    g.setAttribute('position', f(Float32Array, n * 3, 3)); g.setAttribute('normal', f(Float32Array, n * 3, 3)); g.setAttribute('aOmbre', f(Float32Array, n, 1)); g.setAttribute('skinIndex', f(Uint8Array, n * 4, 4)); g.setAttribute('skinWeight', f(Float32Array, n * 4, 4)); g.setIndex(f(Uint32Array, t * 3, 1)); G[nom] = g;
  }
  return G;
}
const image = (url) => une(url, async () => { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
const logo = (nom, { l, h, d }) => une('logo-' + nom, () => { const c = document.createElement('canvas'); c.width = l; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d), l, h), 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t; });

const COMMUN = `
varying vec3 vPose, vNPose; varying float vOmbre; float hR = 0.0, brillant = 1.0;
vec3 relief( vec3 N, float h, float face ) { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), a = cross( sy, N ), b = cross( N, sx ); float d = dot( sx, a ) * face; return normalize( abs( d ) * N - sign( d ) * ( dFdx( h ) * a + dFdy( h ) * b ) ); }
float creux( float d, float l ) { return exp( - d * d / ( l * l ) ); }
float net( float d ) { float w = clamp( fwidth( d ) * 0.75, 1e-5, 0.008 ); return smoothstep( - w, w, d ); }
float hash( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
float grain( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( hash( i ), hash( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash( i + vec3( 0, 1, 0 ) ), hash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( hash( i + vec3( 0, 0, 1 ) ), hash( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash( i + vec3( 0, 1, 1 ) ), hash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float proche( float a ) { return smoothstep( 0.0009, 0.0003, a ); }`;
const LOGO = `vec4 poseLogo( sampler2D t, vec2 p, vec2 c, vec2 l ) { vec2 q = vec2( ( p.x - c.x ) / l.x + 0.5, 0.5 - ( p.y - c.y ) / l.y ); vec4 L = texture2D( t, q ); L.a *= step( abs( q.x - 0.5 ), 0.5 ) * step( abs( q.y - 0.5 ), 0.5 ); return L; }
float encolure( vec3 p ) { float ax = abs( p.x ), r = p.y < 1.36 ? 0.5 : ( length( vec2( ax / 0.076, ( p.z + 0.013 ) / ( p.z > - 0.013 ? 0.073 : 0.063 ) ) ) - 1.0 ) * 0.068; return min( r, ( 1.4175 + 1.00 * sqrt( ax * ax + 1e-5 ) - p.y ) / 1.414 + 0.12 * ( 1.0 - smoothstep( - 0.025, 0.015, p.z ) ) ); }`;

const PEAU = `
vec3 c = uPeau; float pr = fwidth( vPose.x ) + fwidth( vPose.y ) + fwidth( vPose.z );
#ifdef TETE
  vec3 cou = uPeau; vec2 a = vec2( ( vPose.x + 0.10 ) / 0.20, ( vPose.y - 1.49 ) / 0.30 ), b = vec2( ( mix( vPose.z, - 0.058 - 0.4 * abs( vPose.x ), smoothstep( - 0.45, - 0.75, vNPose.z ) ) + 0.11 ) / 0.27, a.y );
  float cote = smoothstep( 0.60, 0.80, abs( vNPose.x ) + 0.30 * smoothstep( 0.05, 0.0, vPose.z ) ); cote = max( cote, smoothstep( 0.02, -0.01, vPose.z ) ); cote = min( cote, smoothstep( 0.055, 0.068, abs( vPose.x ) ) + smoothstep( 0.06, 0.03, vPose.z ) );
  c = mix( texture2D( uFace, a ).rgb, texture2D( uCote, b ).rgb, clamp( cote, 0.0, 1.0 ) );
  float oreille = smoothstep( 0.0735, 0.0765, abs( vPose.x ) ) * step( vPose.y, 1.672 ) * step( 1.600, vPose.y ) * smoothstep( 0.012, 0.006, vPose.z - 0.35 * max( vPose.y - 1.64, 0.0 ) - 0.006 * step( vPose.y, 1.625 ) ); c = mix( c, uPeau * vec3( 1.0, 0.80, 0.74 ), oreille );
  float zb = smoothstep( 0.052, 0.084, vPose.z ), li = vPose.y - ( mix( 1.664, 1.7065, zb ) + 0.0035 * creux( abs( vPose.x ) - 0.045, 0.012 ) * zb - 0.004 * creux( vPose.x, 0.02 ) ); // sous les cheveux, le cuir est sombre
  c = mix( c, uPeau * 0.10, smoothstep( 0.0, 0.004, li ) * smoothstep( 1.676, 1.684, vPose.y ) );
  c = mix( uPeau, c, smoothstep( 1.500, 1.530, vPose.y ) * smoothstep( -0.105, -0.095, vPose.z ) );
#else
  c = mix( c, uPeau * vec3( 0.98, 0.78, 0.71 ), 0.55 * smoothstep( 0.745, 0.86, abs( vPose.x ) ) + 0.35 * creux( vPose.y - 0.515, 0.04 ) * step( vPose.y, 0.8 ) + 0.35 * creux( abs( vPose.x ) - 0.462, 0.025 ) );
#endif
#ifndef JEU
c *= 0.94 + 0.12 * grain( vPose * 90.0 ); hR += 0.00007 * ( grain( vPose * 1500.0 ) - 0.5 ) * proche( pr );
#endif
#ifdef TETE
  float noir = smoothstep( 0.45, 0.12, dot( c, vec3( 0.33 ) ) / dot( uPeau, vec3( 0.33 ) ) ) * step( vPose.y, 1.69 ), brin = noir > 0.01 ? grain( vPose * vec3( 1100.0, 260.0, 700.0 ) + 7.0 * grain( vPose * 130.0 ) ) : 0.5;
  c *= mix( 1.0, 0.55 + 0.95 * brin, noir ); hR += 0.00035 * brin * noir * proche( pr * 0.5 );
#endif
float o = clamp( vOmbre, 0.0, 1.0 ); c *= vec3( pow( o, 0.32 ), pow( o, 0.62 ), pow( o, 0.74 ) );
diffuseColor.rgb = c;
#ifndef JEU
  brillant = 0.9 + 0.2 * grain( vPose * 300.0 ); // (le grain de la peau : la sculpture fine seulement, un téléphone ne le montre pas)
#endif
#ifdef TETE
  brillant *= 1.0 + 0.55 * noir;
#endif`;
const CHEVEUX = `
float o = clamp( vOmbre, 0.0, 1.0 ), s = grain( vPose * vec3( 900.0, 260.0, 900.0 ) + 9.0 * grain( vPose * 120.0 ) );
diffuseColor.rgb = uPoil * ( 0.35 + 1.25 * o * o ) * ( 0.65 + 0.7 * s ); hR += 0.00025 * s; brillant = 0.8 + 0.5 * s;`;
const MAILLOT = `
float pX = abs( vPose.x ), pY = vPose.y, dos = step( vPose.z, 0.0 ), pr = fwidth( vPose.x ) + fwidth( pY ) + fwidth( vPose.z ), bE = 0.176 - 0.32 * ( pY - 1.42 );
float manche = step( 1.30, pY ) * smoothstep( 0.0, 0.003, pX - bE ), dC = encolure( vPose ), dM = 0.338 - pX, l = ${(M.rayure * 2).toFixed(4)};
vec3 c = mix( cFond, mix( cFond, cRaie, net( abs( fract( vPose.x / l ) - 0.5 ) * l - l * 0.25 ) ), 1.0 - manche );
c = mix( c, cLis, manche * ( net( dM - 0.013 ) * net( 0.024 - dM ) + net( dM - 0.032 ) * net( 0.043 - dM ) ) );
float col = net( 0.0150 - dC ); c = mix( c, cLis, col );
float cE = creux( pX - bE, 0.0014 ) * step( 1.30, pY ), cC = creux( vPose.z + 0.006, 0.0013 ) * step( pY, 1.33 ) * step( 0.11, pX ), pts = 0.55 + 0.45 * smoothstep( 0.35, 0.65, abs( fract( ( pX + pY + vPose.z ) * 330.0 ) - 0.5 ) * 2.0 );
float cO = creux( pY - 0.9130, 0.0011 ), cS = manche * creux( dM - 0.0115, 0.0011 ), cK = creux( dC - 0.0150, 0.0011 );
float co = max( max( cE, cC ), max( cO, max( cS, cK ) ) ); c *= 1.0 - 0.24 * co - 0.0 * pts;
float serge = 0.0; serge = sin( ( pX + pY ) * 1900.0 ) * proche( pr * 0.45 ); c *= 1.0 + 0.030 * serge; c *= vec3( 0.965, 0.99, 1.03 ); hR += - 0.0006 * co * ( 1.0 - col ) + 0.00003 * serge;
if ( dos < 0.5 && manche < 0.5 ) { vec4 L = poseLogo( uSfl, vPose.xy, vec2( ${M.sfl.x.toFixed(3)}, 1.335 ), uT.xy ); c = mix( c, L.rgb, L.a ); hR += 0.0004 * L.a; L = poseLogo( uBola, vPose.xy, vec2( ${M.bola.x.toFixed(3)}, 1.335 ), uT.zw ); c = mix( c, L.rgb, L.a ); }
if ( uNumOn > 0.5 && dos > 0.5 && manche < 0.5 ) { vec2 n = vec2( 0.5 - vPose.x / uNumY.y, 0.5 - ( pY - uNumY.x ) / uNumY.z ); if ( n.x > 0.0 && n.x < 1.0 && n.y > 0.0 && n.y < 1.0 ) c = mix( c, cNum, texture2D( uNum, n ).a ); }
float o = clamp( vOmbre, 0.0, 1.0 ); c *= vec3( pow( o, 0.9 ), pow( o, 0.92 ), pow( o, 0.85 ) ); if ( ! gl_FrontFacing ) c *= ( pX > 0.29 || pY < 0.93 || dC < 0.03 ) ? 0.35 : 0.72; diffuseColor.rgb = c;`;
const SHORT = `
float pX = abs( vPose.x ), pY = vPose.y, pr = fwidth( vPose.x ) + fwidth( pY ) + fwidth( vPose.z ), pts = 0.55 + 0.45 * smoothstep( 0.35, 0.65, abs( fract( ( pX + pY + vPose.z ) * 330.0 ) - 0.5 ) * 2.0 );
float co = max( max( creux( vPose.z - 0.010, 0.0013 ) * step( 0.13, pX ), creux( vPose.x, 0.0013 ) * smoothstep( 0.74, 0.78, pY ) ), creux( pY - 0.5985, 0.0011 ) + 0.0 * pts ); vec3 c = cFond;
float bord = net( 0.0055 - abs( pX - 0.196 + 0.0 ) ) * 0.0; c *= 1.0 - 0.5 * co; float serge = sin( ( pX + pY ) * 1900.0 ) * proche( pr * 0.45 ); c *= 1.0 + 0.06 * serge; hR += - 0.0006 * co + 0.00003 * serge; c *= mix( 1.0, 0.45, smoothstep( 0.862, 0.892, pY ) );
if ( vPose.z > 0.0 ) { vec4 L = poseLogo( uSfl, vPose.xy, vec2( 0.150, 0.640 ), uT.xy * 0.75 ); c = mix( c, L.rgb, L.a ); hR += 0.0004 * L.a; }
float o = clamp( vOmbre, 0.0, 1.0 ); c *= 0.62 + 0.55 * o; if ( ! gl_FrontFacing ) c *= pY < 0.63 ? 0.3 : 0.9; diffuseColor.rgb = c;`;
const BAS = `
float pr = fwidth( vPose.x ) + fwidth( vPose.y ) + fwidth( vPose.z ), a = atan( vPose.z + 0.02, abs( vPose.x ) - 0.137 ), bande = net( 0.0040 - abs( vPose.y - 0.392 ) ) + net( 0.0040 - abs( vPose.y - 0.378 ) );
vec3 c = mix( cFond, cLis, bande ); float maille = sin( a * 90.0 ); hR += 0.00016 * maille * smoothstep( 0.0016, 0.0005, pr ); c *= 0.95 + 0.05 * maille * proche( pr );
float o = clamp( vOmbre, 0.0, 1.0 ); c *= vec3( pow( o, 0.9 ), pow( o, 0.92 ), pow( o, 0.85 ) ); if ( ! gl_FrontFacing ) c *= 0.4; diffuseColor.rgb = c;`;
const YEUX = `
vec2 q = vec2( ( abs( vPose.x ) - 0.0325 ) * sign( vPose.x ) + 0.0, vPose.y - 1.6492 ); float r = length( q ), a = atan( q.y, q.x ), iris = 0.00655;
vec3 b = mix( vec3( 0.66, 0.62, 0.59 ), vec3( 0.62, 0.36, 0.31 ), 0.75 * smoothstep( 0.0085, 0.0140, abs( q.x ) ) ); float f = 0.5 + 0.5 * sin( a * 38.0 + 5.0 * grain( vec3( a * 6.0, r * 900.0, 1.0 ) ) );
vec3 i = mix( uIris * 0.55, uIris * 1.9, f * smoothstep( 0.0021, 0.0042, r ) * ( 0.55 + 0.6 * smoothstep( 0.002, - 0.005, q.y ) ) ); i *= 1.0 - 0.8 * smoothstep( iris * 0.78, iris, r ); i = mix( vec3( 0.004 ), i, smoothstep( 0.0021, 0.0025, r ) );
b = mix( i, b, smoothstep( iris - 0.0003, iris + 0.0004, r ) ); b *= 0.30 + 0.70 * smoothstep( 0.0050, 0.0005, q.y ); b *= 0.75 + 0.25 * smoothstep( - 0.0055, - 0.0030, q.y ); b += 0.95 * smoothstep( 0.0011, 0.0007, length( q - vec2( 0.0019, 0.0009 ) ) ) + 0.22 * smoothstep( 0.0016, 0.0004, length( q - vec2( - 0.0024, - 0.0022 ) ) );
diffuseColor.rgb = b;`;

// ── la tête du joueur de base : la couleur de chaque point est une part de la peau (ou du poil), l'ombre est dans alpha ──
const PART = `vec3 part = vPart.rgb * vPart.rgb * 1.6; float o = clamp( vPart.a, 0.0, 1.0 );`;
const PEAU_BASE = `${PART}
vec3 c = uPeau * part; float rase = 1.0 - smoothstep( 0.25, 0.60, dot( part, vec3( 0.33 ) ) );
c *= 0.95 + 0.10 * grain( vPose * 80.0 ); c *= vec3( pow( o, 0.45 ), pow( o, 0.80 ), pow( o, 0.92 ) ); diffuseColor.rgb = c; brillant = 1.0 + 0.6 * rase;`;
const POIL_BASE = `${PART}
float brin = grain( vPose * vec3( 1000.0, 170.0, 1000.0 ) + 3.0 * grain( vPose * 90.0 ) ); diffuseColor.rgb = uPoil * part * ( 0.30 + 1.05 * o * o ) * ( 0.55 + 1.0 * brin ); brillant = 0.75 + 0.5 * brin; hR += 0.0003 * brin * proche( ( fwidth( vPose.x ) + fwidth( vPose.y ) + fwidth( vPose.z ) ) * 0.6 );`;
const OEIL_BASE = `${PART}
float blanc = step( 0.5, vPart.b ); diffuseColor.rgb = mix( uIris * part.r, vec3( 1.0, 0.95, 0.91 ) * part.r, blanc ) * ( 0.25 + 0.75 * o );
{ vec2 q = vNPose.xy - vec2( 0.17, 0.17 ); diffuseColor.rgb += 0.9 * smoothstep( 0.075, 0.055, length( q ) ) * step( 0.0, vNPose.z ); }`;

const LUMIERE = { peau: 'peau', cheveux: 'cheveux', yeux: 'oeil' }; // le reste : du tissu
function matiere(genre, code, U, { rugueux, tete = false, base = false, double = false, douceur = 0, jeu = false }) {
  const m = new (jeu ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)({ color: 0xffffff, roughness: rugueux, metalness: 0, side: double ? THREE.DoubleSide : THREE.FrontSide });
  if (douceur && !jeu) { m.sheen = douceur; m.sheenRoughness = 0.45; m.sheenColor = new THREE.Color(genre === 'peau' ? 0xff9a72 : 0xffffff); }
  if (tete) m.defines = { ...m.defines, TETE: '' };
  if (jeu) m.defines = { ...m.defines, JEU: '' };
  if (jeu) eclairer(m, LUMIERE[genre] ?? 'tissu'); // la lumière des stades (rendu/lumiere.js), comme les crampons et les têtes
  const avant = m.onBeforeCompile, cle = jeu ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (s, r) => {
    if (jeu) avant.call(m, s, r);
    Object.assign(s.uniforms, U); const types = Object.entries(U).map(([k, { value: v }]) => `uniform ${v?.isTexture || k === 'uNum' ? 'sampler2D' : v?.isColor || v?.isVector3 ? 'vec3' : v?.isVector4 ? 'vec4' : 'float'} ${k};`).join(' ');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOmbre; varying vec3 vPose, vNPose; varying float vOmbre;' + (base ? ' attribute vec4 aPart; varying vec4 vPart;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvPose = position; vNPose = normal; ' + (base ? 'vPart = aPart; vOmbre = aPart.a;' : 'vOmbre = aOmbre;'));
    s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${types}${base ? ' varying vec4 vPart;' : ''}${COMMUN}${LOGO}`).replace('#include <map_fragment>', code)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif ( hR != 0.0 ) normal = relief( normal, hR, faceDirection );').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( roughness * brillant, 0.05, 1.0 );');
  };
  m.customProgramCacheKey = () => `bola-sculpte-v6:${genre}:${tete}:${base}|${cle}`; return m;
}

/** La sculpture légère, chargée une fois ; à attendre avant de bâtir un joueur (elle échoue : le modèle d'avant). */
export const chargerSculpte = () => une(DOSSIER_JEU, () => Promise.all([lire(DOSSIER_JEU), lire(DOSSIER_JEU, TETE)]).then(([corps, base]) => Object.assign(corps, { base })).catch((e) => { caches.delete(DOSSIER_JEU); throw e; }));

/** Là où une autre tête prend la suite du cou sculpté (m, pose de liaison) : sous le col derrière, dans le V devant. */
const COUPE = 1.482;
/** La gorge et le haut du torse, tout ce qui se voit par le col : la tête sculptée, coupée en travers du cou. */
function gorge(g) {
  const P = g.attributes.position, X = g.index.array, garde = []; for (let t = 0; t < X.length; t += 3) if (Math.min(P.getY(X[t]), P.getY(X[t + 1]), P.getY(X[t + 2])) < COUPE) garde.push(X[t], X[t + 1], X[t + 2]);
  const b = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) b.setAttribute(n, a); b.setIndex(garde);
  // l'ombre du menton est celle de la tête sculptée : elle s'efface vers la coupe, où le cou d'une autre tête prend la suite
  const o = g.attributes.aOmbre, c = o.clone(); for (let i = 0; i < c.count; i++) { const t = Math.min(1, Math.max(0, (P.getY(i) - COUPE + 0.07) / 0.06)); c.setX(i, o.getX(i) + (1 - o.getX(i)) * t); } b.setAttribute('aOmbre', c);
  // (les triangles à cheval sur la coupe rentrent sous le cou de l'autre tête : pas de dents)
  const q = P.clone(); for (let i = 0; i < q.count; i++) if (q.getY(i) > COUPE) q.setXYZ(i, q.getX(i) * 0.8, q.getY(i), -0.006 + (q.getZ(i) + 0.006) * 0.8); b.setAttribute('position', q); return b;
}
/** Le tour du cou à cette coupe, tel que cou.js le lit (au repos) : { r, y, p, nu } ; ANGLES rayons autour de l'axe. */
export function tourDuCou(o, { angles, axe }) {
  const P = o.geometry.attributes.position, X = o.geometry.index.array, v = new THREE.Vector3(), w = new THREE.Vector3(), T = [];
  for (let t = 0; t < X.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = X[t + k], b = X[t + ((k + 1) % 3)], ya = P.getY(a) - COUPE, yb = P.getY(b) - COUPE; if (ya * yb > 0 || ya === yb) continue;
    o.getVertexPosition(a, v).lerp(o.getVertexPosition(b, w), ya / (ya - yb)).applyMatrix4(o.matrixWorld); v.z -= axe; T.push([Math.atan2(v.x, v.z), Math.hypot(v.x, v.z), v.y]);
  }
  T.sort((a, b) => a[0] - b[0]); const r = new Float64Array(angles), y = new Float64Array(angles), n = T.length;
  for (let k = 0; k < angles; k++) { let a = (k / angles) * 2 * Math.PI; if (a > Math.PI) a -= 2 * Math.PI; let j = T.findIndex((p) => p[0] >= a); if (j < 0) j = 0; const B = T[j], A = T[(j + n - 1) % n], e = (B[0] - A[0] + 2 * Math.PI) % (2 * Math.PI) || 1, f = ((a - A[0] + 2 * Math.PI) % (2 * Math.PI)) / e; r[k] = A[1] + (B[1] - A[1]) * f; y[k] = A[2] + (B[2] - A[2]) * f; }
  return { r, y, p: new Float64Array(angles).fill(0.14), nu: true };
}

/**
 * Les pièces du joueur, posées sur le squelette ; les anciennes disparaissent, sauf les crampons. jeu : la version légère,
 * éclairée par le stade ; tete : false, le joueur garde sa tête d'avant (personnage.js la pose sur la gorge).
 */
export async function sculpterJoueur(corps, squelette, { dossier = DOSSIER_JEU, peau, poil = '#241812', iris = '#5a3216', kit, numero, jeu = false, tete = true, coupe = 'boucles', barbe = false }) {
  const G = { ...(await (jeu ? chargerSculpte() : une(dossier, () => lire(dossier)))) }, base = G.base; delete G.base; const f = jeu ? 'webp' : 'png', K = KITS[kit] ?? KITS.noirs, L = await chargerLogos(), b = L.bola[K.logo ?? kit] ?? L.bola.noirs, [uFace, uCote] = tete && !base ? await Promise.all([image(`${dossier}/peau-face.${f}`), image(`${dossier}/peau-cote.${f}`)]) : [];
  let modele = null; corps.traverse((o) => { if (o.isSkinnedMesh) { if (/body/i.test(o.name)) modele = o; if (!/shoe/i.test(o.name)) o.visible = false; } });
  const u = (v) => ({ value: v }), uPeau = u(new THREE.Color(peau)), uSfl = u(logo('sfl', L.sfl)), uT = u(new THREE.Vector4(0.052, (0.052 * L.sfl.h) / L.sfl.l, 0.064, (0.064 * b.h) / b.l));
  const chair = { uPeau, uFace: u(uFace), uCote: u(uCote) }, matiereJ = (a, b, c, o) => matiere(a, b, c, { ...o, jeu });
  const T = {
    ...(tete && { tete: matiereJ('peau', PEAU, chair, { rugueux: 0.58, tete: true, douceur: 0.16 }) }), bras: matiereJ('peau', PEAU, { uPeau }, { rugueux: 0.50, douceur: 0.16 }),
    cheveux: matiereJ('cheveux', CHEVEUX, { uPoil: u(new THREE.Color(poil)) }, { rugueux: 0.62 }),
    maillot: matiereJ('maillot', MAILLOT, { cFond: u(lin(K.fond)), cRaie: u(lin(K.rayure)), cLis: u(lin(K.lisere)), cNum: u(new THREE.Color(K.num)), uSfl, uBola: u(logo('bola-' + (K.logo ?? kit), b)), uT, uNum: u(numero?.toile ?? null), uNumOn: u(numero?.toile ? 1 : 0), uNumY: u(numero?.place ?? new THREE.Vector3(1, 1, 1)) }, { rugueux: 0.56, double: true, douceur: 0.25 }),
    short: matiereJ('short', SHORT, { cFond: u(lin([38, 40, 47])), uSfl, uT }, { rugueux: 0.70, double: true, douceur: 0.30 }), bas: matiereJ('bas', BAS, { cFond: u(lin(K.fond)), cLis: u(lin(K.lisere)) }, { rugueux: 0.8, double: true }),
    yeux: matiereJ('yeux', YEUX, { uIris: u(new THREE.Color(iris)) }, { rugueux: 0.12 }),
  };
  T.jambe = T.gorge = T.bras;
  if (tete && base) { // la tête du joueur de base, sa coupe, sa barbe ; elle descend sous le col, pas besoin de gorge
    delete G.tete; delete G.cheveux; const u2 = { uPoil: u(new THREE.Color(poil)) }, cheveux = matiereJ('cheveux', POIL_BASE, u2, { rugueux: 0.55, base: true });
    G.tete = base.tete; T.tete = matiereJ('peau', PEAU_BASE, { uPeau }, { rugueux: 0.52, base: true, douceur: 0.16 }); G.yeux = base.yeux; T.yeux = matiereJ('yeux', OEIL_BASE, { uIris: u(new THREE.Color(iris)) }, { rugueux: 0.10, base: true });
    for (const n of ['sourcils', 'cils', coupe, barbe && 'barbe']) if (n && base[n]) { G[n] = base[n]; T[n] = cheveux; }
  } else if (tete) G.yeux ??= une(`yeux${jeu}`, () => globes(squelette)); else { G.gorge = une('gorge', () => gorge(G.tete)); delete G.tete; delete G.cheveux; }
  squelette.bones.forEach((b) => { if (jeu && /(Left|Right)Arm$/i.test(b.name)) b.position.multiplyScalar(CARRURE); });
  const pieces = {};
  for (const [nom, g] of Object.entries(G)) { const o = new THREE.SkinnedMesh(g, T[nom]); o.name = 'Bola_' + nom; o.castShadow = nom !== 'yeux'; o.receiveShadow = !jeu; o.frustumCulled = false; o.position.copy(modele.position); o.quaternion.copy(modele.quaternion); o.scale.copy(modele.scale); modele.parent.add(o); o.bind(squelette, modele.bindMatrix); pieces[nom] = o; }
  return pieces;
}
function globes(sq) {
  const os = sq.bones.findIndex((b) => /Head$/i.test(b.name)), P = [], N = [], X = [];
  for (const c of [-1, 1]) { const s = new THREE.SphereGeometry(0.0145, 40, 28), a = P.length / 3, p = s.attributes.position, n = s.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + c * 0.0325, p.getY(i) + 1.6495, p.getZ(i) + 0.0925); N.push(n.getX(i), n.getY(i), n.getZ(i)); } for (const i of s.index.array) X.push(i + a); }
  const n = P.length / 3, g = new THREE.BufferGeometry(), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = os; sw[i * 4] = 1; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aOmbre', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(X); return g;
}
