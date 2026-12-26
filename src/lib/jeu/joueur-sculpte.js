// Le joueur sculpté de zéro (23/12/2026, Bola : « t'es en train d'ajuster l'ancien modèle », « inspire-toi bien des images que
// je t'ai envoyées ») : tête, cheveux, mains, jambes, maillot et short viennent de nos propres sculptures
// (tools/bola27/modele/, construire.py). Du modèle d'avant, il ne reste que le squelette (toutes les
// animations). Les sommets sont à la pose de liaison : chaque pixel sait où il est sur le corps, et en déduit sa couleur.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { KITS, M, chargerLogos } from './maillot.js';
import { eclairer } from './rendu/lumiere.js';
import { BORD_COL, airDePres, reglages, teteBola, auGabarit, epaules } from './personnage-bola.js';
import { SUITE_PEAU, SUITE_YEUX, animerTete, brancherVisage, creerVisage } from './visage-bola.js';

/** La version légère, celle du jeu (tools/bola27/modele/alleger.mjs) : 23 000 sommets au lieu de 460 000. */
export const DOSSIER_JEU = '/jeu/chars/sculpte';
/** La tête du personnage Bola, modelée dans Blender (tools/bola27/blender/jeu.py) : une seule pour tous, avec ses coupes, ses barbes et ses lunettes ; personnage-bola.js en fait quelqu'un. */
const TETE = DOSSIER_JEU + '/tete.bin';
/** Les épaules du personnage : la clavicule s'allonge d'autant, et l'épaule tombe (m) : la ligne descend du cou au bras, comme sous un vrai maillot. */
const CARRURE = 0.92, EPAULE = 0.006;
/** (23/12, « encore caricatural ») la tête, un peu plus petite sur le corps : un adulte, comme sur ses images. L'os la porte : traits, cheveux et expressions suivent. */
const TAILLE_TETE = 0.95, TAILLE_MAIN = 0.86, COU = 0.006; // (24/12) mesurée sur ses images en pied : un peu plus de sept têtes dans la hauteur ; elle monte de 8 mm : on voit le cou, le menton reste près du col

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
varying vec3 vPose, vNPose; varying float vOmbre, vCol; float hR = 0.0, brillant = 1.0, mateB = 0.0;
vec2 penteR = vec2( 0.0 ); // une pente donnée à la main, là où hR ferait une marche (les mèches de la barbe)
vec3 relief( vec3 N, float h, float face ) { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), a = cross( sy, N ), b = cross( N, sx ); float d = dot( sx, a ) * face; return normalize( abs( d ) * N - sign( d ) * ( ( dFdx( h ) + penteR.x ) * a + ( dFdy( h ) + penteR.y ) * b ) ); }
float creux( float d, float l ) { return exp( - d * d / ( l * l ) ); }
float net( float d ) { float w = clamp( fwidth( d ) * 0.75, 1e-5, 0.008 ); return smoothstep( - w, w, d ); }
float hash( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
// (25/12) uPixel : ce qu'un pixel couvre à un mètre de la caméra (rendu/lumiere.js). Là où il fait plus d'un centimètre (le match vu de la télé), un
// grain de peau ou un poil n'est plus qu'un hasard d'un pixel à l'autre : sa moyenne, sans ses huit tirages
uniform float uPixel;
float grain( vec3 p ) { if ( uPixel * vViewPosition.z > 0.0105 ) return 0.5; vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( hash( i ), hash( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash( i + vec3( 0, 1, 0 ) ), hash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( hash( i + vec3( 0, 0, 1 ) ), hash( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash( i + vec3( 0, 1, 1 ) ), hash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
// (24/12) la peau n'est plus lisse : des pores et un grain fin de près, des marbrures très douces, le sang aux joues et au nez, le front et le nez plus brillants
float pores( vec3 q ) { float a = grain( q * 1150.0 ), b = grain( q * vec3( 620.0, 460.0, 620.0 ) + 7.0 ); return 0.6 * smoothstep( 0.42, 0.95, a ) + 0.4 * b; }
vec3 marbre( vec3 q ) { float a = grain( q * 62.0 ) - 0.5, b = grain( q * 150.0 + 3.0 ) - 0.5; return 1.0 + a * vec3( 0.075, 0.150, 0.175 ) + b * vec3( 0.045, 0.080, 0.085 ); }
float proche( float a ) { return smoothstep( 0.0009, 0.0003, a ); }
// (24/12) les poils de la barbe : couchés vers le menton, par petites touffes ; 0 : le creux, 1 : le brin. De loin, une masse unie.
float brinB( vec3 q ) { float a = 0.075 * atan( q.x, q.z + 0.010 ) + 0.42 * q.y * sign( q.x ) * smoothstep( 0.006, 0.030, abs( q.x ) ), t = grain( vec3( a * 330.0, q.y * 75.0, 7.0 ) ); a += 0.0016 * ( t - 0.5 );
  float f = 0.30 * t + 0.42 * grain( vec3( a * 1050.0, q.y * 120.0, 4.0 ) ) + 0.28 * grain( vec3( a * 2100.0, q.y * 210.0, 2.0 ) ); return mix( 0.5, smoothstep( 0.24, 0.76, f ), smoothstep( 0.0014, 0.0005, fwidth( q.y ) + fwidth( a ) ) ); }
// (24/12, « barbes en bloc ») la barbe pleine en mèches : des lames qui tombent et se recouvrent comme des tuiles, rangée sur rangée.
// x : la hauteur (0 au creux, 1 sur l'arête), y : le travers de la mèche (-1..1), z : de la racine (0) à la pointe (1)
vec3 mecheB( vec3 q, float e, out float a ) { a = 0.082 * atan( q.x, q.z + 0.006 ); float l = 0.052 - q.y + 0.75 * smoothstep( 0.004, - 0.016, q.y ) * ( 0.076 - q.z ); a *= 1.0 + 3.0 * max( 0.0, l - 0.03 ) * step( 0.012, abs( a ) ); a += 0.0011 * sin( l * 190.0 + 5.0 * sin( a * 70.0 ) ) + 0.0011 * ( grain( vec3( a * 1400.0, l * 130.0, 3.0 ) ) - 0.5 );
  vec3 r = vec3( 0.0, 1.0, 1.0 ); float H = 0.0112 * e, L = 0.0064 * e;
  for ( int i = 0; i < 3; i ++ ) { float n = floor( l / H ) - 2.0 + float( i ), dec = 0.5 * mod( n, 2.0 ) + 0.13 * sin( n * 7.3 ), c = floor( a / L + dec ), h = fract( sin( c * 37.7 + n * 91.3 ) * 437.5 ), t = ( l - n * H - 0.0050 * ( h - 0.5 ) ) / ( H * 2.35 ), u = 2.0 * ( fract( a / L + dec ) - 0.5 ) + 0.45 * ( h - 0.5 ) * t, w = 1.12 * sqrt( clamp( 1.0 - pow( clamp( ( t - 0.35 ) / 0.65, 0.0, 1.0 ), 1.7 ), 0.0, 1.0 ) );
    if ( t > 0.0 && t < 1.0 && abs( u ) < w ) { float k = u / w; r = vec3( ( 1.0 - k * k ) * ( 0.35 + 0.65 * smoothstep( 0.0, 0.6, t ) ), k, t ); break; } }
  return r; }
// un pli de tissu, de a vers b, un peu arqué : le creux sombre (+) et sa crête claire (-) au-dessus
float pli( vec2 p, vec2 a, vec2 b, float l, float arc ) { vec2 d = b - a; float L = length( d ), t = dot( p - a, d ) / ( L * L ), s = dot( p - a, vec2( - d.y, d.x ) / L ) - arc * 4.0 * t * ( 1.0 - t ), k = smoothstep( 0.0, 0.25, t ) * smoothstep( 1.0, 0.45, t ); l *= 0.7 + 0.8 * t; return k * ( creux( s, l ) - 0.65 * creux( s - 1.9 * l, 1.2 * l ) ); }`;
/** La distance au bord de l'encolure (m), positive sur le tissu. */
const ENCOLURE = `float encolure( vec3 p ) { float ax = abs( p.x ), r = p.y < 1.36 ? 0.5 : ( length( vec2( ax / 0.076, ( p.z + 0.013 ) / ( p.z > - 0.013 ? 0.073 : 0.063 ) ) ) - 1.0 ) * 0.068; float v = ( 1.4175 + 1.00 * sqrt( ax * ax + 1e-5 ) + 0.026 * smoothstep( - 0.013, 0.022, p.z ) * max( 0.0, 1.0 - length( vec2( ax, 0.003 ) ) / ( 0.068 * 0.85 ) ) - p.y ) / 1.414 + 0.12 * ( 1.0 - smoothstep( - 0.040, 0.022, p.z ) ), h = clamp( 0.5 + 0.5 * ( v - r ) / 0.030, 0.0, 1.0 ); return p.y < 1.36 ? min( r, v ) : mix( v, r, h ) - 0.0085 * h * ( 1.0 - h ); }`;
const LOGO = `vec4 poseLogo( sampler2D t, vec2 p, vec2 c, vec2 l ) { vec2 q = vec2( ( p.x - c.x ) / l.x + 0.5, 0.5 - ( p.y - c.y ) / l.y ); vec4 L = texture2D( t, q ); L.a *= step( abs( q.x - 0.5 ), 0.5 ) * step( abs( q.y - 0.5 ), 0.5 ); return L; }
${ENCOLURE}
float bordCol( vec3 p ) { // la distance au bord du col, suivi en courbe (BORD_COL) : la bande a la même largeur partout
  if ( p.y < 1.36 || abs( p.x ) > 0.17 ) return 0.5; vec3 B[ ${BORD_COL.length} ] = vec3[ ${BORD_COL.length} ]( ${BORD_COL.map((b) => `vec3( ${b.map((v) => v.toFixed(4)).join(', ')} )`).join(', ')} ); p.x = abs( p.x ); float m = 1.0;
  for ( int i = 1; i < ${BORD_COL.length}; i ++ ) { vec3 d = B[ i ] - B[ i - 1 ], e = p - B[ i - 1 ]; e -= d * clamp( dot( e, d ) / dot( d, d ), 0.0, 1.0 ); m = min( m, dot( e, e ) ); } return sqrt( m ); }`;

const PEAU = `
#ifndef TETE
if ( vPose.y > 1.2 && abs( vPose.x ) < 0.3725 ) discard; // (sous la manche non plus)
if ( vPose.y < 0.4855 && vPose.y > 0.16 ) discard; // (sous la chaussette, pas de peau : elle ne perce jamais, genou plié compris)
#endif
float brillantM = 1.0; vec3 c = uPeau; float pr = fwidth( vPose.x ) + fwidth( vPose.y ) + fwidth( vPose.z );
#ifdef TETE
  vec3 cou = uPeau; vec2 a = vec2( ( vPose.x + 0.10 ) / 0.20, ( vPose.y - 1.49 ) / 0.30 ), b = vec2( ( mix( vPose.z, - 0.058 - 0.4 * abs( vPose.x ), smoothstep( - 0.45, - 0.75, vNPose.z ) ) + 0.11 ) / 0.27, a.y );
  float cote = smoothstep( 0.60, 0.80, abs( vNPose.x ) + 0.30 * smoothstep( 0.05, 0.0, vPose.z ) ); cote = max( cote, smoothstep( 0.02, -0.01, vPose.z ) ); cote = min( cote, smoothstep( 0.055, 0.068, abs( vPose.x ) ) + smoothstep( 0.06, 0.03, vPose.z ) );
  c = mix( texture2D( uFace, a ).rgb, texture2D( uCote, b ).rgb, clamp( cote, 0.0, 1.0 ) );
  float oreille = smoothstep( 0.0735, 0.0765, abs( vPose.x ) ) * step( vPose.y, 1.672 ) * step( 1.600, vPose.y ) * smoothstep( 0.012, 0.006, vPose.z - 0.35 * max( vPose.y - 1.64, 0.0 ) - 0.006 * step( vPose.y, 1.625 ) ); c = mix( c, uPeau * vec3( 1.0, 0.80, 0.74 ), oreille );
  float zb = smoothstep( 0.052, 0.084, vPose.z ), li = vPose.y - ( mix( 1.664, 1.7065, zb ) + 0.0035 * creux( abs( vPose.x ) - 0.045, 0.012 ) * zb - 0.004 * creux( vPose.x, 0.02 ) ); // sous les cheveux, le cuir est sombre
  c = mix( c, uPeau * 0.10, smoothstep( 0.0, 0.004, li ) * smoothstep( 1.676, 1.684, vPose.y ) );
  c = mix( uPeau, c, smoothstep( 1.500, 1.530, vPose.y ) * smoothstep( -0.105, -0.095, vPose.z ) );
#else
  c = mix( c, uPeau * vec3( 0.98, 0.84, 0.79 ), 0.55 * smoothstep( 0.745, 0.86, abs( vPose.x ) ) + 0.35 * creux( vPose.y - 0.515, 0.04 ) * step( vPose.y, 0.8 ) + 0.35 * creux( abs( vPose.x ) - 0.462, 0.025 ) );
  // (24/12) les mains, là où elles sont sculptées (tools/bola27/modele/corps.py, DOIGTS) : l'ombre entre les doigts, le pli des phalanges, l'ongle
  if ( abs( vPose.x ) > 0.755 && vPose.y > 1.2 ) { float X = abs( vPose.x ), Z = vPose.z, dos = smoothstep( 0.15, 0.6, vNPose.y ), pli = 0.0, ongle = 0.0, bordO = 0.0, fd = smoothstep( 0.783, 0.806, X );
    float entre = max( creux( Z - 0.0015 - 0.06 * ( X - 0.80 ), 0.0030 ), max( creux( Z + 0.0235, 0.0030 ), creux( Z + 0.0468, 0.0028 ) ) ) * fd;
    #define DOIGT( zd, a, b, o ) { float l = smoothstep( 0.0115, 0.0075, abs( Z - zd ) ); pli += l * ( 0.9 * creux( X - a, 0.0030 ) + 0.9 * creux( X - b, 0.0026 ) ); float e = length( vec2( ( X - o ) / 0.0062, ( Z - zd ) / 0.0064 ) ), n = smoothstep( 0.30, 0.55, dot( vNPose, vec3( 0.54 * sign( vPose.x ), 0.84, 0.0 ) ) ); ongle += n * smoothstep( 1.05, 0.90, e ); bordO += n * creux( e - 1.08, 0.16 ); }
    DOIGT( 0.0195, 0.822, 0.849, 0.8680 ) DOIGT( -0.0095, 0.831, 0.861, 0.8820 ) DOIGT( -0.0345, 0.826, 0.853, 0.8720 ) DOIGT( -0.0582, 0.813, 0.834, 0.8490 )
    { float e = length( vec2( ( X - 0.7890 ) / 0.0075, ( vPose.y - 1.3690 ) / 0.0078 ) ), n = smoothstep( 0.40, 0.65, dot( vNPose, normalize( vec3( 0.25 * sign( vPose.x ), 0.50, 0.83 ) ) ) ); ongle += n * smoothstep( 1.05, 0.90, e ); bordO += n * creux( e - 1.08, 0.16 ); }
    c *= 1.0 - vec3( 0.62, 1.0, 1.06 ) * min( 0.7, 0.55 * entre + 0.13 * pli * dos + 0.16 * bordO + 0.22 * smoothstep( 0.1, -0.7, vNPose.y ) ); c = mix( c, uPeau * vec3( 1.20, 1.10, 1.08 ) + 0.07, 0.90 * clamp( ongle, 0.0, 1.0 ) ); brillantM = mix( 1.0, 0.62, clamp( ongle, 0.0, 1.0 ) );
    c = mix( c, c * vec3( 1.06, 0.88, 0.84 ), dos * creux( X - 0.792, 0.010 ) * 0.7 ); hR -= 0.0010 * entre + 0.0004 * pli * dos + 0.0004 * bordO; }
  // les muscles peints : le sillon du biceps, le pli du coude, le long de l'avant-bras ; le dessous du bras plus sombre
  { float X = abs( vPose.x ), an = atan( vPose.y - 1.419, vPose.z + 0.037 ), br = step( 1.2, vPose.y ), ht = smoothstep( 0.31, 0.34, X ) * smoothstep( 0.470, 0.405, X ), av = smoothstep( 0.445, 0.505, X ) * smoothstep( 0.66, 0.58, X );
    float s = ht * ( 0.20 * creux( an - 1.45, 0.30 ) + 0.22 * creux( an + 1.05, 0.40 ) ) + av * ( 0.18 * creux( an - 1.70 - 1.2 * ( X - 0.52 ), 0.20 ) + 0.16 * creux( an + 0.55, 0.28 ) ) + 0.13 * creux( X - 0.464 + 0.020 * abs( an - 0.10 ), 0.0110 ) * creux( an - 0.10, 0.95 ) + 0.20 * creux( an - 0.62 + 3.6 * ( X - 0.462 ), 0.20 ) * smoothstep( 0.455, 0.480, X ) * smoothstep( 0.640, 0.560, X ) + 0.13 * creux( X - 0.462, 0.026 ) * creux( an - 1.5, 0.5 ) + 0.16 * smoothstep( 0.365, 0.325, X ); // (24/12, à côté de ses images) le pli du coude en V, le long muscle de l'avant-bras, l'ombre de la manche sur le bras
    s += 0.24 * smoothstep( 0.25, -0.95, sin( an ) ) + 0.12 * smoothstep( 0.35, -0.9, cos( an ) ); // le dessous, tourné vers le corps quand le bras tombe, et l'arrière
    { float jy = vPose.y, jb = step( jy, 0.9 ), dx = X - mix( 0.129, 0.107, smoothstep( 0.43, 0.72, jy ) ); c *= 1.0 - jb * ( 0.20 * smoothstep( 0.005, -0.050, dx ) + 0.12 * smoothstep( 0.0, -0.05, vPose.z ) + 0.12 * smoothstep( 0.60, 0.70, jy ) + 0.30 * creux( jy - 0.503, 0.012 ) * smoothstep( 0.0, 0.03, vPose.z ) - 0.10 * creux( jy - 0.540, 0.030 ) * creux( dx, 0.026 ) * smoothstep( 0.0, 0.03, vPose.z ) + 0.0 * creux( jy - 0.470, 0.016 ) * smoothstep( 0.0, 0.03, vPose.z ) + 0.24 * creux( abs( dx ) - 0.031, 0.009 ) * creux( jy - 0.53, 0.05 ) * smoothstep( 0.0, 0.03, vPose.z ) ) * vec3( 0.88, 1.0, 1.01 );
      // (26/12, jury 43 : « les genoux presque lisses ») la rotule, un galet qui prend le jour, son ombre dessous et de côté ; au-dessus, les deux gouttes du quadriceps
      float dv = jb * smoothstep( 0.0, 0.03, vPose.z ); vec2 rk = vec2( dx / 0.0330, ( jy - 0.543 ) / 0.0330 ); float r2 = length( rk ), rot = exp( - 1.6 * r2 * r2 ), an2 = creux( r2 - 1.15, 0.36 ) * smoothstep( 0.30, -0.80, rk.y ), gt = creux( abs( dx ) - 0.024, 0.0105 ) * creux( jy - 0.584, 0.018 ), val = creux( dx, 0.0075 ) * creux( jy - 0.592, 0.022 );
      c *= 1.0 + dv * ( 0.11 * rot + 0.06 * gt - vec3( 0.17, 0.22, 0.24 ) * an2 - vec3( 0.12, 0.16, 0.17 ) * val ); c = mix( c, c * vec3( 1.05, 0.93, 0.90 ), dv * 0.8 * rot ); hR += dv * ( 0.0030 * rot + 0.0012 * gt - 0.0008 * val ); } // le dedans des jambes, le dessous du genou
    c *= 1.0 - br * 0.52 * smoothstep( 0.362, 0.334, X ) * vec3( 0.86, 1.0, 1.03 ); hR -= 0.0085 * br * s; c *= mix( vec3( 1.0 ), vec3( 0.965, 0.950, 0.940 ), br * smoothstep( 0.30, 0.36, X ) ); c *= 1.0 - br * min( 1.35 * s, 0.36 ) * vec3( 0.96, 1.0, 0.97 ); c *= 1.0 + 0.24 * br * ( ht * creux( an - 0.55, 0.45 ) + av * creux( an - 0.75, 0.40 ) ); } // (24/12) la peau des bras aussi chaude que le visage, le dessus du muscle pris par la lumière
#endif
#ifndef JEU
c *= 0.94 + 0.12 * grain( vPose * 90.0 ); hR += 0.00007 * ( grain( vPose * 1500.0 ) - 0.5 ) * proche( pr );
#endif
#ifdef TETE
  float noir = smoothstep( 0.45, 0.12, dot( c, vec3( 0.33 ) ) / dot( uPeau, vec3( 0.33 ) ) ) * step( vPose.y, 1.69 ), brin = noir > 0.01 ? grain( vPose * vec3( 1100.0, 260.0, 700.0 ) + 7.0 * grain( vPose * 130.0 ) ) : 0.5;
  c *= mix( 1.0, 0.55 + 0.95 * brin, noir ); hR += 0.00035 * brin * noir * proche( pr * 0.5 );
#endif
{ float po = pores( vPose ), vu = proche( pr * 0.6 ); c *= marbre( vPose * 0.7 ) * ( 1.0 - 0.09 * vu * po ); hR -= 0.00010 * po * vu; }
float o = clamp( vOmbre, 0.0, 1.0 ); c *= vec3( pow( o, 0.42 ), pow( o, 0.58 ), pow( o, 0.63 ) );
diffuseColor.rgb = c; brillant = brillantM;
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
float manche = step( 1.30, pY ) * smoothstep( 0.0, 0.003, pX - bE ), dC = vCol > 4.0 ? 0.5 : vCol * 0.1 + bordCol( vPose ), dM = 0.374 - pX, l = ${(M.rayure * 2).toFixed(4)};
vec3 c = mix( cFond, mix( cFond, cRaie, net( abs( fract( vPose.x / l ) - 0.5 ) * l - l * 0.25 ) ), 1.0 - manche );
c = mix( c, cLis, manche * ( net( dM - 0.013 ) * net( 0.024 - dM ) + net( dM - 0.032 ) * net( 0.043 - dM ) ) );
float col = max( net( 0.0135 - dC ), ( endroit() ? 0.0 : 1.0 ) * step( 1.36, pY ) * ( 1.0 - manche ) ); c = mix( c, cLis, col ); float croise = col * creux( vPose.x + 0.004 - 0.55 * ( pY - 1.40 ), 0.0016 ) * step( vPose.z, 1.0 ) * step( 0.0, vPose.z ) * smoothstep( 0.022, 0.010, pX ); c *= 1.0 - 0.62 * croise; c += col * vec3( 0.016, 0.0165, 0.019 ) * step( cLis.g, 0.2 ) * smoothstep( 0.0125, 0.004, abs( dC - 0.0045 ) * 3.0 ); hR += col * ( 0.00010 * sin( dC * 5200.0 ) * proche( pr * 1.2 ) - 0.0005 * croise ); // (l'envers du col est de la couleur du col)
float cE = creux( pX - bE, 0.0014 ) * step( 1.30, pY ), cC = creux( vPose.z + 0.006, 0.0013 ) * step( pY, 1.33 ) * step( 0.11, pX ), pts = 0.55 + 0.45 * smoothstep( 0.35, 0.65, abs( fract( ( pX + pY + vPose.z ) * 330.0 ) - 0.5 ) * 2.0 );
float cO = creux( pY - 0.9500, 0.0011 ), cS = manche * creux( dM - 0.0115, 0.0011 ), cK = creux( dC - 0.0150, 0.0011 );
float co = max( max( 0.60 * cE, cC ), max( cO, max( cS, cK ) ) ); c *= 1.0 - ( 0.30 + 0.12 * pts ) * co;
float serge = 0.0; serge = sin( ( pX + pY ) * 1900.0 ) * proche( pr * 0.45 ); c *= 1.0 + 0.030 * serge; c *= vec3( 0.965, 0.99, 1.03 ); hR += - 0.0006 * co * ( 1.0 - col ) * proche( pr * 0.30 ) + 0.00003 * serge; { float ourM = manche * smoothstep( 0.0128, 0.0092, dM ), ourB = smoothstep( 0.9515, 0.9475, pY ); hR += 0.0011 * max( ourM, ourB ); c *= 1.0 - 0.20 * manche * creux( dM - 0.0138, 0.0030 ) - 0.16 * ( 1.0 - manche ) * creux( pY - 0.9530, 0.0034 ); c *= 1.0 - 0.22 * max( manche * smoothstep( 0.0016, 0.0002, dM ), 0.0 ); } // (24/12) les ourlets : une bande épaisse, son ombre au-dessus
if ( dos < 0.5 && manche < 0.5 ) { vec4 L = poseLogo( uSfl, vPose.xy, vec2( ${M.sfl.x.toFixed(3)}, 1.335 ), uT.xy ); c = mix( c, L.rgb, L.a ); L = poseLogo( uBola, vPose.xy, vec2( ${M.bola.x.toFixed(3)}, 1.335 ), uT.zw ); c = mix( c, L.rgb, L.a ); }
if ( uNumOn > 0.5 && dos > 0.5 && manche < 0.5 ) { vec2 n = vec2( 0.5 - vPose.x / uNumY.y, 0.5 - ( pY - uNumY.x ) / uNumY.z ); if ( n.x > 0.0 && n.x < 1.0 && n.y > 0.0 && n.y < 1.0 ) c = mix( c, cNum, texture2D( uNum, n ).a ); }
// le modelé peint, comme sur ses images : les flancs et le dessous des bras plus sombres, le creux sous les pectoraux
float modele = 0.42 * smoothstep( 0.075, 0.165, pX ) * ( 1.0 - smoothstep( 1.33, 1.42, pY ) ) + 0.20 * creux( pY - 1.225 + 0.35 * abs( pX - 0.075 ), 0.034 ) * step( vPose.z, 1.0 ) * ( 1.0 - dos ) * smoothstep( 0.15, 0.10, pX ) + 0.15 * creux( pX, 0.022 ) * creux( pY - 1.30, 0.075 ) * ( 1.0 - dos ) + 0.28 * manche * smoothstep( 1.425, 1.365, pY ) + 0.10 * smoothstep( 1.08, 0.93, pY );
// (24/12) les plis : ils partent de l'aisselle vers la poitrine, et de la taille vers le ventre ; pas les mêmes à gauche et à droite
{ vec2 q = vec2( pX, pY ); float g = step( 0.0, vPose.x ), f = 0.0; if ( manche < 0.5 ) {
  f += 0.80 * pli( q, vec2( 0.176, 1.330 ), vec2( 0.082, 1.232 - 0.014 * g ), 0.0095, 0.010 ) + 0.55 * pli( q, vec2( 0.172, 1.286 ), vec2( 0.112 + 0.008 * g, 1.120 ), 0.0105, 0.008 );
  // (26/12, le jury : « de petites stries horizontales répétées ») deux grands plis traversent le ventre, de la hanche vers le milieu : pas les mêmes des deux côtés
  { vec2 t = vPose.xy; f += smoothstep( 0.0, 0.035, vPose.z ) * ( 0.66 * pli( t, vec2( 0.160, 1.120 ), vec2( -0.050, 0.992 ), 0.0150, -0.016 ) + 0.52 * pli( t, vec2( -0.162, 1.064 ), vec2( -0.018, 0.968 ), 0.0125, -0.010 ) + 0.40 * pli( t, vec2( -0.150, 1.250 ), vec2( -0.030, 1.105 ), 0.0140, 0.014 ) ) + smoothstep( 0.0, - 0.035, vPose.z ) * ( 0.60 * pli( t, vec2( 0.150, 1.330 ), vec2( 0.010, 1.080 ), 0.0150, 0.014 ) + 0.55 * pli( t, vec2( -0.158, 1.090 ), vec2( 0.040, 0.985 ), 0.0140, -0.014 ) ); }
  // (24/12) le maillot est ample : il tombe de la poitrine à l'ourlet en deux longs plis, et tire un peu de l'épaule vers le col
  f += ( 0.50 - 0.30 * g ) * pli( q, vec2( 0.132, 1.225 ), vec2( 0.070 + 0.050 * g, 1.010 - 0.030 * g ), 0.0150, 0.016 ) + 0.5 * pli( q, vec2( 0.158, 1.392 ), vec2( 0.092, 1.350 - 0.010 * g ), 0.0065, 0.005 );
  } else f += 0.7 * pli( vec2( pX, vPose.z ), vec2( 0.215, 0.030 ), vec2( 0.305, -0.020 - 0.012 * g ), 0.0060, 0.004 ) + 0.6 * pli( vec2( pX, vPose.z ), vec2( 0.225, -0.070 ), vec2( 0.310, -0.040 ), 0.0060, -0.004 );
  f *= 1.0 - col; c *= 1.0 - ( f > 0.0 ? 0.36 : 0.16 ) * f * vec3( 1.0, 0.97, 0.90 ); hR -= 0.0032 * f; float sombre = 1.0 - step( 0.2, cFond.g ); c = mix( c, c * 2.5 + vec3( 0.0130, 0.0137, 0.0160 ), sombre * ( 1.0 - col ) ); c += sombre * vec3( 0.016, 0.0175, 0.021 ) * max( 0.0, - f ) + sombre * vec3( 0.011, 0.012, 0.0145 ) * smoothstep( 0.13, 0.02, abs( pX - 0.075 ) ) * smoothstep( 1.20, 1.36, pY ); }
modele -= 0.04 * smoothstep( 0.075, 0.02, length( vec2( ( pX - 0.082 ) * 0.9, pY - 1.315 ) ) ) * ( 1.0 - dos ) * ( 1.0 - manche ); c *= ( 1.0 - modele * vec3( 1.0, 0.96, 0.88 ) ) * mix( 1.0, 0.93, step( 0.4, cFond.g ) );
float o = clamp( vOmbre, 0.0, 1.0 ); c *= vec3( pow( o, 1.25 ), pow( o, 1.25 ), pow( o, 1.12 ) ); if ( ! endroit() ) c *= ( pX > 0.29 || pY < 0.967 || dC < 0.03 ) ? 0.35 : 0.72; diffuseColor.rgb = c;`;
const SHORT = `
float vOmbreS = vOmbre; float pX = abs( vPose.x ), pY = vPose.y, pr = fwidth( vPose.x ) + fwidth( pY ) + fwidth( vPose.z ), pts = 0.55 + 0.45 * smoothstep( 0.35, 0.65, abs( fract( ( pX + pY + vPose.z ) * 330.0 ) - 0.5 ) * 2.0 );
float co = max( max( creux( vPose.z - 0.010, 0.0013 ) * step( 0.13, pX ), creux( vPose.x, 0.0013 ) * smoothstep( 0.81, 0.85, pY ) ), creux( pY - 0.6235, 0.0011 ) + 0.0 * pts ); vec3 c = cFond;
float bord = net( 0.0055 - abs( pX - 0.196 + 0.0 ) ) * 0.0; c *= 1.0 - 0.5 * co; float serge = sin( ( pX + pY ) * 1900.0 ) * proche( pr * 0.45 ); c *= 1.0 + 0.06 * serge; hR += - 0.0006 * co * proche( pr * 0.30 ) + 0.00003 * serge; c *= mix( 1.0, 0.45, smoothstep( 0.899, 0.929, pY ) );
if ( vPose.z > 0.0 ) { vec4 L = poseLogo( uSfl, vPose.xy, vec2( 0.150, 0.668 ), uT.xy * 0.75 ); c = mix( c, L.rgb, L.a ); }
// (24/12) les plis partent de l'entrejambe vers les hanches et tombent le long de la cuisse ; devant, plus d'ombre ronde sous le ventre
{ vec2 q = vec2( pX, pY ); float g = step( 0.0, vPose.x ), av = smoothstep( -0.01, 0.03, vPose.z ), f = 0.0;
  // (26/12, jury 28 : « des taches symétriques, identiques sur tous ») chaque jambe a ses plis : de grands plis en éventail depuis l'entrejambe d'un côté, une cassure sous la hanche de l'autre
  float a1 = av * ( 0.62 * pli( q, vec2( 0.026, 0.768 ), vec2( 0.150, 0.838 ), 0.0092, 0.012 ) + 0.55 * pli( q, vec2( 0.040, 0.742 ), vec2( 0.162, 0.762 ), 0.0085, 0.010 ) + 0.42 * pli( q, vec2( 0.118, 0.735 ), vec2( 0.104, 0.632 ), 0.0100, -0.008 ) );
  float a0 = av * ( 0.58 * pli( q, vec2( 0.034, 0.756 ), vec2( 0.138, 0.796 ), 0.0088, -0.009 ) + 0.60 * pli( q, vec2( 0.172, 0.846 ), vec2( 0.112, 0.700 ), 0.0105, -0.014 ) + 0.40 * pli( q, vec2( 0.070, 0.720 ), vec2( 0.082, 0.630 ), 0.0085, 0.006 ) );
  f += mix( a0, a1, g );
  float noirS = 1.0 - step( 0.2, cFond.g ); c += noirS * vec3( 0.017, 0.0185, 0.022 ) * max( 0.0, - f ) + noirS * av * vec3( 0.0060, 0.0066, 0.0082 ) * smoothstep( 0.060, 0.0, abs( pX - 0.100 ) ) * smoothstep( 0.62, 0.74, pY ); // (24/12) le tissu noir garde ses volumes, comme le maillot
  c *= 1.0 - ( f > 0.0 ? 0.40 : 0.42 * ( 1.0 - noirS ) ) * f; hR -= 0.0030 * f; vOmbreS = mix( vOmbre, max( vOmbre, 0.92 ), 0.95 * av * smoothstep( 0.70, 0.76, pY ) ); }
float o = clamp( vOmbreS, 0.0, 1.0 ); c *= 0.62 + 0.55 * o; if ( ! endroit() ) c *= pY < 0.655 ? 0.45 : 0.6; diffuseColor.rgb = c;`;
const BAS = `
if ( vPose.y < 0.0880 ) discard; // (dans le crampon, la chaussette ne perce jamais)
float pr = fwidth( vPose.x ) + fwidth( vPose.y ) + fwidth( vPose.z ), a = atan( vPose.z + 0.02, abs( vPose.x ) - 0.137 ), bande = net( 0.0040 - abs( vPose.y - 0.440 ) ) + net( 0.0040 - abs( vPose.y - 0.425 ) );
vec3 c = mix( cFond, cLis, bande ); float maille = sin( a * 90.0 ); hR += 0.00016 * maille * smoothstep( 0.0016, 0.0005, pr ); c *= 0.95 + 0.05 * maille * proche( pr );
// (24/12, à côté de ses images) le protège-tibia se devine sous la chaussette, le revers est côtelé, le tissu se tasse un peu à la cheville
{ float q = ( vPose.y - 0.1194 ) / 0.3999, xc = 0.1461 - 0.0210 * q, av = smoothstep( 0.0, 0.016, vPose.z + 0.038 - 0.036 * q ); vec2 b = abs( vec2( abs( vPose.x ) - xc, vPose.y - 0.262 ) ) - vec2( 0.0270 + 0.030 * ( vPose.y - 0.262 ), 0.098 ) + 0.016;
  float d = length( max( b, 0.0 ) ) + min( max( b.x, b.y ), 0.0 ) - 0.016, plaque = smoothstep( 0.0030, - 0.0030, d ) * av, bordP = creux( d - 0.0012, 0.0026 ) * av;
  float cote = smoothstep( 0.4465, 0.4480, vPose.y ), gorge = creux( vPose.y - 0.4472, 0.0013 ), tasse = 0.0; { float y = vPose.y - 0.006 * sin( a * 2.0 + 1.0 ); tasse = ( creux( y - 0.142, 0.0030 ) + 0.7 * creux( y - 0.157, 0.0034 ) + 0.45 * creux( y - 0.174, 0.0036 ) ) * ( 0.55 + 0.45 * sin( a * 3.0 + 0.7 ) ); }
  hR += 0.0016 * plaque - 0.0011 * tasse - 0.0008 * gorge + 0.00026 * cote * maille * smoothstep( 0.0014, 0.0005, pr ); c *= 1.0 - vec3( 1.0, 0.97, 0.90 ) * ( 0.17 * bordP + 0.16 * tasse + 0.20 * gorge + 0.05 * cote * ( 0.5 - 0.5 * maille ) ); c *= 1.0 + 0.03 * plaque; }
float o = clamp( vOmbre, 0.0, 1.0 ); c *= vec3( pow( o, 0.9 ), pow( o, 0.92 ), pow( o, 0.85 ) ); c += 0.022 * ( 1.0 - c ); if ( ! gl_FrontFacing ) c *= 0.4; diffuseColor.rgb = c;`;
// (23/12, Bola : « des crampons stylés, avec le logo Bola ») la tige unie, le logo sur le côté du dehors, la semelle et les lacets à part
const CRAMPONS = `
float pX = abs( vPose.x ), z = vPose.z, y = vPose.y, pr = fwidth( z ) + fwidth( y ); vec3 c = cFond;
float semelle = net( 0.0207 - y + 0.0065 * smoothstep( 0.085, 0.160, z ) + 0.0015 * smoothstep( 0.02, 0.08, - z ) ), axe = 0.147 + 0.17 * max( z - 0.02, 0.0 ) - 0.006 * smoothstep( 0.03, 0.075, y );
float dx = pX - axe, lacet = net( 0.0150 - abs( dx ) ) * max( net( 0.0018 - abs( fract( ( z - 0.022 - dx * 0.467 ) / 0.014 + 0.5 ) - 0.5 ) * 0.014 ), net( 0.0018 - abs( fract( ( z - 0.022 + dx * 0.467 ) / 0.014 + 0.5 ) - 0.5 ) * 0.014 ) ) * step( 0.013, z ) * step( z, 0.086 ) * step( 0.04, y );
// (25/12, le jury) la languette en creux sous les lacets, son bord cousu, les œillets, et une pièce plus claire du laçage au talon
float langue = smoothstep( 0.0135, 0.0125, abs( dx ) ) * step( 0.012, z ) * step( 0.04, y ), piece = smoothstep( - 0.0012, 0.0012, y - 0.030 - 0.022 * smoothstep( 0.075, - 0.02, z ) ) * smoothstep( 0.0012, - 0.0012, y - 0.066 - 0.10 * max( z, - 0.03 ) ) * smoothstep( 0.092, 0.088, z ) * smoothstep( 0.020, 0.0212, abs( dx ) + step( z, 0.0 ) );
c *= 1.0 - 0.45 * langue; c += 0.030 * piece; hR += 0.0007 * piece - 0.0006 * creux( abs( dx ) - 0.0195, 0.0010 ) * step( 0.012, z ) * step( z, 0.092 ) * step( 0.04, y );
{ float oe = length( vec2( abs( dx ) - 0.0163, ( fract( ( z - 0.015 ) / 0.014 + 0.5 ) - 0.5 ) * 0.014 ) ); c = mix( c, cLis * 0.55, net( 0.0014 - oe ) * step( 0.012, z ) * step( z, 0.088 ) * step( 0.04, y ) ); }
c = mix( c, cLis, max( lacet, semelle ) ); c = mix( c, cFond, semelle * net( 0.0084 - y ) );
float talon = net( - 0.076 - z ) * net( y - 0.047 ) * net( 0.066 - y ); c = mix( c, cLis, talon );
hR += - 0.0005 * creux( z + 0.022 + 0.35 * ( y - 0.05 ), 0.0011 ) - 0.0005 * creux( z - 0.118 + 0.4 * ( pX - axe ) * ( pX - axe ) / 0.03, 0.0012 );
if ( vNPose.x * sign( vPose.x ) > 0.15 && semelle < 0.5 ) { vec2 q = vec2( - sign( vPose.x ) * ( z - 0.050 ), y - 0.0435 + 0.14 * ( z - 0.05 ) ); vec4 L = poseLogo( uBola, q, vec2( 0.0 ), uT.zw * 1.22 ); c = mix( c, L.rgb, L.a ); }
float o = clamp( vOmbre, 0.0, 1.0 ); c *= vec3( pow( o, 0.85 ) ); diffuseColor.rgb = c; brillant = mix( 1.0, 1.6, max( lacet, semelle ) );`;
const YEUX = `
vec2 q = vec2( ( abs( vPose.x ) - 0.0325 ) * sign( vPose.x ) + 0.0, vPose.y - 1.6492 ); float r = length( q ), a = atan( q.y, q.x ), iris = 0.00700;
vec3 b = mix( vec3( 0.66, 0.62, 0.59 ), vec3( 0.62, 0.36, 0.31 ), 0.75 * smoothstep( 0.0085, 0.0140, abs( q.x ) ) ); float f = 0.5 + 0.5 * sin( a * 38.0 + 5.0 * grain( vec3( a * 6.0, r * 900.0, 1.0 ) ) );
vec3 i = mix( uIris * 0.55, uIris * 1.9, f * smoothstep( 0.0021, 0.0042, r ) * ( 0.55 + 0.6 * smoothstep( 0.002, - 0.005, q.y ) ) ); i *= 1.0 - 0.8 * smoothstep( iris * 0.78, iris, r ); i = mix( vec3( 0.004 ), i, smoothstep( 0.0021, 0.0025, r ) );
b = mix( i, b, smoothstep( iris - 0.0003, iris + 0.0004, r ) ); b *= 0.30 + 0.70 * smoothstep( 0.0050, 0.0005, q.y ); b *= 0.75 + 0.25 * smoothstep( - 0.0055, - 0.0030, q.y ); b += 0.95 * smoothstep( 0.0011, 0.0007, length( q - vec2( 0.0019, 0.0009 ) ) ) + 0.22 * smoothstep( 0.0016, 0.0004, length( q - vec2( - 0.0024, - 0.0022 ) ) );
diffuseColor.rgb = b;`;

// ── la tête du joueur de base : la couleur de chaque point est une part de la peau (ou du poil), l'ombre est dans alpha ──
const PART = `vec3 part = vPart.rgb * vPart.rgb * 1.6; float o = clamp( vPart.a, 0.0, 1.0 );`;
// (23/12, Bola : « c'est encore un peu cubique ») la ligne des cheveux, le dégradé et le bord de la barbe se calculent au pixel, à la place
// du point sur la tête d'avant ses traits (vRepos) : ligne() et zone_barbe() de tools/bola27/blender/cheveux.py. Ni escalier, ni masque.
const POILS = `
float ligneC( vec3 q ) { float X = abs( q.x ), k; float y = mix( 0.1600 + 0.004 * smoothstep( 0.0, 0.03, X ) - 0.006 * smoothstep( 0.045, 0.06, X ), 0.1330 - 0.060 * smoothstep( 0.052, 0.030, q.z ), smoothstep( 0.076, 0.050, q.z ) );
  y = mix( y, 0.1095, smoothstep( 0.022, 0.010, q.z ) ); return mix( y, 0.030, smoothstep( -0.022, -0.066, q.z ) ); } // (elle contourne l'oreille puis descend droit vers la nuque)
float rasC( vec3 q, float plein ) { float recul = step( 1.5, plein ); plein = min( plein, 1.0 ); q.y -= recul * ( 0.0075 + 0.0190 * smoothstep( 0.014, 0.040, abs( q.x ) ) * smoothstep( 0.066, 0.052, abs( q.x ) ) ) * smoothstep( 0.030, 0.062, q.z ); float l = mix( 0.0062, 0.0036, smoothstep( 0.045, 0.062, q.z ) ) + 0.0062 * plein + 0.0140 * smoothstep( -0.020, -0.042, q.z ), a = smoothstep( 0.012, 0.060, - q.z ), t = mix( smoothstep( - l, l, q.y - ligneC( q ) ), smoothstep( 0.012, 0.070, q.y ), a ), d = mix( smoothstep( 0.066, 0.124, q.y ), smoothstep( 0.02, 0.13, q.y ), a );
  t *= 1.0 - smoothstep( 0.0765, 0.0785, abs( q.x ) ) * smoothstep( 0.128, 0.122, q.y ) * smoothstep( -0.046, -0.038, q.z ) * smoothstep( 0.024, 0.016, q.z ); // le dégradé descend jusqu'à l'oreille, jamais dessus
  return t * mix( 0.42 - 0.12 * a + 0.56 * d, 0.45 + 0.52 * mix( smoothstep( 0.0, 0.026, q.y - ligneC( q ) ), 1.0, a ), plein ) * mix( 1.0, mix( 0.52, 1.0, smoothstep( 0.062, 0.138, q.y ) ), plein ); } // (tondu : le dégradé, plus clair vers l'oreille et la nuque)
float seg( float x, float a, float b, float u, float v ) { return x < a || x >= b ? 0.0 : mix( u, v, ( x - a ) / ( b - a ) ); }
// (uJoue : la ligne de la barbe sur la joue de chacun, + plus haut)
float zoneB( vec3 q ) { float X = abs( q.x ), haut = seg( X, 0.0, 0.012, 0.0425, 0.0418 ) + seg( X, 0.012, 0.026, 0.0418, 0.0380 ) + seg( X, 0.026, 0.034, 0.0380, 0.0345 ) + seg( X, 0.034, 0.046, 0.0345, 0.0345 ) + seg( X, 0.046, 0.060, 0.0345, 0.0490 ) + seg( X, 0.060, 0.070, 0.0470, 0.105 ) + seg( X, 0.070, 0.080, 0.105, 0.135 ) + step( 0.080, X ) * 0.135;
  { float zq = clamp( ( 0.076 - q.z ) / 0.040, 0.0, 1.0 ); haut = mix( haut, 0.0315 + 0.046 * zq * zq * zq, smoothstep( 0.040, 0.050, X ) ) + uJoue * smoothstep( 0.028, 0.044, X ) * ( 1.0 - zq ); } // sur le côté, une seule courbe du coin de la bouche à la patte
  float bas = q.z < 0.02 ? mix( 0.02, -0.012, clamp( ( q.z + 0.02 ) / 0.04, 0.0, 1.0 ) ) : mix( -0.012, -0.030, clamp( ( q.z - 0.02 ) / 0.04, 0.0, 1.0 ) );
  float k = smoothstep( -0.0010 - 0.0050 * smoothstep( 0.028, 0.045, X ), 0.0036 + 0.0300 * smoothstep( 0.028, 0.045, X ), haut - q.y + 0.0050 * ( grain( q * vec3( 1900.0, 700.0, 1900.0 ) ) - 0.5 ) ) * smoothstep( -0.002, 0.010, q.y - bas ) * smoothstep( 0.010, 0.022, q.z ), w = ( q.y - 0.0232 ) / ( q.y > 0.0232 ? 0.0082 : 0.0096 ), u = q.x / 0.0246;
  k *= smoothstep( 0.90, 1.20, u * u + w * w ); float e = 0.017 + 0.015 * smoothstep( -0.012, 0.055, q.y ); k *= smoothstep( e - 0.002, e + 0.012, q.z ); { vec2 f = vec2( ( X - 0.0165 ) / 0.0090, ( q.y - 0.0078 ) / 0.0046 ); k *= ( 0.95 + 0.05 * smoothstep( 0.10, 1.30, dot( f, f ) ) ) * ( 1.0 - 0.25 * smoothstep( 0.028, 0.031, q.y ) * step( X, 0.030 ) ); }
  return k * clamp( smoothstep( 0.0, 0.002, 0.0425 - q.y ) + step( 0.03, X ), 0.0, 1.0 ); }`;
// (23/12, passe 4) la peau peinte comme sur ses images : pommettes chaudes, creux sous la pommette, pli du sourire, orbites, tempes, cou.
// Les repères sont ceux du kit (vRepos), avant les traits du joueur : la peinture suit donc chaque visage.
const TEINT = `
float trait2( vec2 p, vec2 a, vec2 b, float l ) { vec2 d = b - a; float t = clamp( dot( p - a, d ) / dot( d, d ), 0.0, 1.0 ); return creux( length( p - a - d * t ), l ) * ( 0.35 + 0.65 * sin( 3.1416 * ( 0.12 + 0.76 * t ) ) ); }
float tache( vec2 p, vec2 o, vec2 r ) { vec2 d = ( p - o ) / r; return exp( - dot( d, d ) ); }
vec3 teint( vec3 q, inout float h ) { vec2 p = vec2( abs( q.x ), q.y ); float av = smoothstep( 0.015, 0.045, q.z ), cou = smoothstep( -0.024, -0.044, q.y );
  float joue = tache( p, vec2( 0.045, 0.066 ), vec2( 0.017, 0.013 ) ), creuse = trait2( p, vec2( 0.066, 0.064 ), vec2( 0.041, 0.034 ), 0.0085 ), pli = trait2( p, vec2( 0.0185, 0.0560 ), vec2( 0.0325, 0.0300 ), 0.0024 );
  float nez = tache( p, vec2( 0.0, 0.053 ), vec2( 0.017, 0.010 ) ), orbite = tache( p, vec2( 0.0220, 0.1045 ), vec2( 0.0085, 0.0085 ) ), cerne = trait2( p, vec2( 0.0235, 0.0885 ), vec2( 0.0440, 0.0870 ), 0.0040 ), tempe = tache( p, vec2( 0.0680, 0.118 ), vec2( 0.012, 0.022 ) );
  vec3 k = vec3( 1.0 ); k = mix( k, vec3( 1.10, 0.86, 0.86 ), av * min( 1.0, 0.26 * joue + 0.52 * nez ) ); k *= 1.0 - av * ( 0.06 * creuse * vec3( 0.90, 1.0, 1.02 ) + 0.02 * pli * vec3( 0.7, 1.0, 1.0 ) + 0.22 * orbite * vec3( 0.7, 1.0, 0.95 ) + 0.08 * cerne * vec3( 0.7, 1.0, 0.9 ) + 0.02 * tempe );
  // (24/12, à côté de ses images) les plans du visage : l'arête du nez et ses ailes, le dessous du nez et de la lèvre, le tour du visage dans l'ombre
  float flanc = trait2( p, vec2( 0.0125, 0.1000 ), vec2( 0.0150, 0.0600 ), 0.0052 ), aile = trait2( p, vec2( 0.0170, 0.0610 ), vec2( 0.0185, 0.0515 ), 0.0022 ), arete = creux( q.x, 0.0040 ) * smoothstep( 0.052, 0.062, q.y ) * smoothstep( 0.108, 0.096, q.y );
  float sousNez = tache( p, vec2( 0.0, 0.0440 ), vec2( 0.0130, 0.0036 ) ), sousLevre = tache( p, vec2( 0.0, 0.0105 ), vec2( 0.0150, 0.0034 ) ), tour = smoothstep( 0.046, 0.071, p.x ) * smoothstep( -0.030, 0.0, q.y ), pomme = trait2( p, vec2( 0.034, 0.0660 ), vec2( 0.062, 0.0760 ), 0.0075 ), sousPomme = trait2( p, vec2( 0.040, 0.0340 ), vec2( 0.066, 0.0560 ), 0.0095 );
  k *= 1.0 - av * ( 0.12 * flanc + 0.16 * aile + 0.10 * sousNez + 0.11 * sousLevre ) * vec3( 0.74, 1.0, 1.06 ); k *= 1.0 - 0.10 * av * tour * vec3( 0.96, 1.0, 1.0 ); /* (le tour du visage : une ombre neutre, plus de tache orangée sur la joue) */ k *= 1.0 + 0.03 * av * arete; k *= 1.0 - 0.05 * av * sousPomme * vec3( 0.90, 1.0, 1.02 ); k *= 1.0 + 0.02 * av * pomme; /* (26/12, jury 55 : « une couture » sur la joue) trois rehauts s'empilaient au même endroit */ k = mix( k, vec3( 1.03 ), 0.60 * smoothstep( 2.2, 6.0, vViewPosition.z ) ); // (26/12, le jury : « vieillis » en match) de loin, les creux s'allègent
 
  float corde = trait2( p, vec2( 0.056, -0.020 ), vec2( 0.012, -0.112 ), 0.0075 ) * cou * smoothstep( -0.02, 0.0, q.z ) * smoothstep( -0.046, -0.074, p.y ), bord = trait2( p, vec2( 0.044, -0.026 ), vec2( 0.000, -0.108 ), 0.0100 ) * cou * smoothstep( -0.02, 0.0, q.z ) * smoothstep( -0.046, -0.078, p.y ) /* (26/12, le jury : des ombres sales sous la joue) il commence sous la mâchoire, jamais dessus */;
  k *= 1.0 - 0.30 * bord * vec3( 0.8, 1.0, 1.0 ); k *= 1.0 - 0.46 * smoothstep( -0.022, -0.050, q.y + 0.50 * max( p.x - 0.026, 0.0 ) ) * smoothstep( 0.066, 0.040, p.x ) * ( 1.0 - 0.80 * smoothstep( -0.052, -0.118, q.y ) ) * smoothstep( -0.050, 0.010, q.z ) * vec3( 0.76, 1.0, 1.05 ); /* l'ombre de la mâchoire sur le cou : la tête se détache ; de profil, elle remonte jusque sous l'oreille */ { float dm = q.y - ( 0.020 - 0.054 * pow( clamp( ( q.z + 0.016 ) / 0.090, 0.0, 1.0 ), 0.80 ) ); k *= 1.0 - 0.27 * smoothstep( 0.006, -0.014, dm ) * ( 1.0 - smoothstep( 0.012, 0.050, - dm ) ) * smoothstep( -0.052, -0.022, q.z ) * smoothstep( 0.056, 0.030, q.z ) * smoothstep( 0.030, 0.044, p.x ) * vec3( 0.76, 1.0, 1.05 ); } k *= 1.0 + 0.16 * corde; h += av * ( - 0.0001 * pli - 0.0009 * creuse ) + 0.0034 * corde; return k; }`;
const PEAU_BASE = `${PART}
{ float nu = smoothstep( 0.0, -0.040, vRepos.y ) * smoothstep( 0.0, -0.028, vRepos.z ); part = mix( part, vec3( 0.98, 0.96, 0.95 ), nu ); o = mix( o, 1.0, 0.75 * nu ); } // (24/12) la nuque : sans les taches des deux rigoles
if ( vPose.y < 1.50 && encolure( vPose ) > mix( 0.002, 0.030, smoothstep( - 0.010, 0.030, vPose.z ) ) ) discard; // (sous le maillot, pas de peau : elle ne perce jamais, tête tournée comprise)
#define LUMV( px, py ) dot( ( texture2D( uVisage, vec2( ( ( px ) + 0.08 ) / 0.16, ( ( py ) + 0.045 ) / 0.2 ), 2.0 ).rgb + texture2D( uVisage, vec2( ( 0.08 - ( px ) ) / 0.16, ( ( py ) + 0.045 ) / 0.2 ), 2.0 ).rgb ) / 0.72, vec3( 0.30, 0.59, 0.11 ) )
float zPhoto = 1.0, pat = 1.0, poilP = 0.0; vec3 c = uPeau * part; { float levre = 1.0 - smoothstep( 0.62, 0.80, part.g / max( part.r, 0.001 ) ); float fv = 0.0;
  // (24/12, passe 15) la bouche en une seule forme : sous la fente, la lèvre du bas est pleine au milieu et s'éteint aux coins ; la barbe commence pile à son bord. dl : moins de 1, dans les lèvres
  float dl; { float X = abs( vRepos.x ), k = min( 1.0, X / 0.0258 ), fe = 0.0235 + 0.0023 * k * k, t = ( fe - vRepos.y ) / ( vRepos.y > fe ? 0.0082 : max( 0.0007, 0.0088 * pow( 1.0 - k * k, 0.42 ) ) ); vec2 h = vec2( vRepos.x / 0.0242, ( vRepos.y - fe ) / 0.0082 ); dl = vRepos.y > fe ? dot( h, h ) : max( t * t, pow( X / 0.0262, 6.0 ) );
    float basL = smoothstep( fe + 0.0004, fe - 0.0002, vRepos.y ) * smoothstep( 0.065, 0.078, vRepos.z ) * smoothstep( -0.002, 0.004, vRepos.y ); levre = mix( levre, smoothstep( 1.26, 0.74, dl ), basL ); }
  { float X = abs( vRepos.x ), arc = 0.0297 + 0.0017 * smoothstep( 0.0, 0.0075, X ) - 0.0072 * pow( min( X / 0.0275, 1.2 ), 2.2 ); levre = max( levre, smoothstep( arc + 0.0008, arc - 0.0008, vRepos.y ) * smoothstep( 0.0238, 0.0246, vRepos.y ) * smoothstep( 0.0285, 0.0265, X ) * smoothstep( 0.070, 0.080, vRepos.z ) ); } // (24/12) la lèvre du haut va jusqu'à son arête : elle se lisait comme un coussin de peau
#ifdef VISAGE_PHOTO
  // (23/12) son vrai visage, peint d'après la photo (visage-photo.js) ; sur les côtés et sous le menton il se fond dans la peau
  vec2 kv = vec2( vRepos.x, max( vRepos.y, - 0.0200 ) ); vec3 vrai = texture2D( uVisage, vec2( ( kv.x + 0.08 ) / 0.16, ( kv.y + 0.045 ) / 0.2 ) ).rgb / 0.36, doux = texture2D( uVisage, vec2( ( kv.x + 0.08 ) / 0.16, ( kv.y + 0.045 ) / 0.2 ), 2.0 ).rgb / 0.36;
  fv = ( 1.0 - smoothstep( 0.057, 0.071, abs( vRepos.x ) ) ) * ( 1.0 - smoothstep( 0.128, 0.146, vRepos.y ) ) * smoothstep( 0.008, 0.044, vRepos.z ) * mix( smoothstep( 0.044, 0.066, vRepos.z ), 1.0, smoothstep( - 0.030, - 0.004, vRepos.y ) );
  fv *= 1.0 - uAutreBarbe * ( 1.0 - smoothstep( 0.044, 0.054, vRepos.y ) );
  fv *= smoothstep( - 0.064, - 0.050, vRepos.y ); // (24/12) plus bas, c'est le cou : le bouc y laissait un trait
  // (23/12, passe 7) la barbe et les sourcils : un bord net, comme sculpté, à la place du flou de la photo
  { float X = abs( vRepos.x ), Y = vRepos.y, Lv = dot( mix( vrai, doux, 0.85 ), vec3( 0.30, 0.59, 0.11 ) ), g2 = grain( vRepos * vec3( 1100.0, 500.0, 1100.0 ) ); 
    float zs = smoothstep( 0.1035, 0.1070, Y ) * smoothstep( 0.0050, 0.0090, X ) * smoothstep( 0.1300, 0.1260, Y + 0.0080 * smoothstep( 0.042, 0.053, X ) ) * smoothstep( 0.0600, 0.0560, X ), zm = smoothstep( 0.0475, 0.0430, Y ) * smoothstep( 0.80, 1.15, dl ) * ( 1.0 - uAutreBarbe );
    float mach = dot( ( texture2D( uVisage, vec2( ( 0.0540 + 0.08 ) / 0.16, 0.345 ) ).rgb + texture2D( uVisage, vec2( ( - 0.0540 + 0.08 ) / 0.16, 0.345 ) ).rgb ) / 0.72, vec3( 0.30, 0.59, 0.11 ) ); // (les deux joues ensemble : une moitié de barbe, sinon)
    float dru = smoothstep( 0.80, 0.45, mach ), fournie = step( 0.6, uRase.z ) * step( uRase.w, 0.5 ) * max( smoothstep( 0.25, 0.60, dru ), 0.68 * step( 0.9, uRase.z ) ), sous = smoothstep( 0.040, 0.050, X ) * smoothstep( 0.004, -0.008, Y ); zm *= mix( 1.0, fournie, smoothstep( 0.0245, 0.0330, X ) ) * ( 0.62 + 0.38 * step( 0.6, uRase.z ) ) * ( 1.0 - sous ); // (peu de barbe : l'ombre de la mâchoire n'en est pas une)
    float ligneJ = mix( 1.0, smoothstep( 0.05, 0.65, zoneB( vRepos ) + 0.09 * ( g2 - 0.5 ) ), smoothstep( 0.026, 0.034, X ) ); zm *= ligneJ; // (la barbe de la photo s'arrête à la ligne de la joue, sans marche)
    { float sale = max( max( sous, fournie * ( 1.0 - ligneJ ) ), max( ( 1.0 - fournie ) * smoothstep( 0.0245, 0.0330, X ) * smoothstep( 0.060, 0.048, Y ), smoothstep( 0.028, 0.036, X ) * smoothstep( 0.040, 0.047, Y ) * smoothstep( 0.090, 0.082, Y ) ) ); vrai = mix( vrai, vec3( 1.0, 0.97, 0.95 ) * mix( 1.0, min( Lv, 1.0 ), 0.22 ), 0.9 * sale ); }
    float dens = smoothstep( 0.80, 0.34, Lv + 0.26 * ( g2 - 0.5 ) ), zp = zm; dens = max( dens, fournie * smoothstep( 0.10, 0.90, zoneB( vRepos ) + 0.14 * ( g2 - 0.5 ) ) * max( smoothstep( 0.030, 0.044, X ), max( 0.92 * smoothstep( 0.0160, 0.0060, Y ), smoothstep( 0.95, 1.30, dl ) * smoothstep( 0.0320, 0.0240, Y ) ) ) ); // (la joue : une barbe pleine, sans les trous de la photo)
    // (24/12, passe 12) moustache, mouche et bouc dessinés : une forme nette et la même des deux côtés ; la photo dit seulement s'ils sont fournis
    { float fM = smoothstep( 0.86, 0.56, ( LUMV( 0.0105, 0.0375 ) + LUMV( 0.0165, 0.0360 ) + LUMV( 0.0215, 0.0335 ) ) / 3.0 ), fS = smoothstep( 0.80, 0.52, LUMV( 0.0030, 0.0085 ) ), fC = smoothstep( 0.84, 0.54, ( LUMV( 0.0080, - 0.0120 ) + LUMV( 0.0140, - 0.0100 ) ) / 2.0 );
      float nM = fM > 0.0 ? smoothstep( 0.86, 0.30, ( LUMV( 0.0105, 0.0375 ) + LUMV( 0.0165, 0.0360 ) + LUMV( 0.0215, 0.0335 ) ) / 3.0 ) : 0.0, nC = smoothstep( 0.86, 0.30, ( LUMV( 0.0080, - 0.0120 ) + LUMV( 0.0140, - 0.0100 ) ) / 2.0 ); fM *= step( 0.22, fM ); { float duvet = step( 0.6, uRase.z ) * ( 1.0 - uAutreBarbe ); fM = max( fM, 0.95 * duvet ); nM = max( nM, 0.72 * duvet ); } /* (une barbe ne va jamais sans un duvet au-dessus de la lèvre) */ fS *= step( 0.30, fS ); fC = smoothstep( 0.45, 0.80, fC ); float leger = 1.0 - fournie, bruit = ( 0.0006 + 0.0008 * leger ) * ( g2 - 0.5 ), flou = mix( 0.0040, 0.0044, leger ), hautM = 0.0396 - 0.0024 * ( 1.0 - fM ) - fournie * 0.0014 * ( 1.0 - nM ) - ( 0.0012 + 0.0014 * leger ) * smoothstep( 0.006, 0.0, X ) - mix( 0.0092, 0.0120, leger ) * smoothstep( 0.013, 0.0345, X ); // (peu fournie : une barbe courte et douce, où la peau se voit, jamais une moustache au feutre)
      float mou = smoothstep( hautM + flou, hautM - flou, Y + 1.8 * bruit ) * smoothstep( 1.14, 1.66, dl + 90.0 * bruit ) * mix( 1.0, smoothstep( 0.0325, 0.0210, X + bruit ), leger ) * smoothstep( mix( 0.0100, 0.0225, leger ), mix( 0.0180, 0.0292, leger ), Y + bruit );
      float mouche = exp( - pow( X / 0.0062, 2.0 ) - pow( ( Y - 0.0078 ) / 0.0042, 2.0 ) ) * smoothstep( 1.00, 1.15, dl ), bouc = smoothstep( 0.0040, - 0.0060, Y + 0.0010 + 9.0 * X * X + 1.6 * bruit );
      float dessin = max( mou * mix( fM * mix( 0.70, 1.0, nM ), 0.92 * nM, leger ), leger * max( 0.36 * mouche * fS, 0.92 * bouc * nC * smoothstep( 0.22, 0.50, nC ) ) ), plein = fournie * smoothstep( 0.0320, 0.0240, Y ) * smoothstep( 0.95, 1.20, dl ), milieu = smoothstep( mix( 0.047, 0.040, fournie ), mix( 0.028, 0.033, fournie ), X );
      dens = mix( dens, max( dessin, plein * smoothstep( 0.10, 0.90, zoneB( vRepos ) + 0.5 ) ), milieu ); { float egal = smoothstep( 0.98, 0.80, fournie ) * step( 0.10, fournie ) * smoothstep( 0.0320, 0.0250, Y ) * smoothstep( 1.0, 1.3, dl ); dens = mix( dens, 0.78 * fournie * smoothstep( 0.05, 0.95, zoneB( vRepos ) + 0.5 * milieu + 0.08 * ( g2 - 0.5 ) ) * mix( 1.0, 0.82 + 0.26 * smoothstep( 0.25, 0.75, grain( vRepos * vec3( 2700.0, 1500.0, 2700.0 ) ) ), smoothstep( 0.0007, 0.0003, fwidth( vRepos.y ) ) ), egal ); } /* une barbe de quelques jours : la même partout, sans la marche de la photo */ zm = mix( zm, max( zm, smoothstep( 0.0, 0.45, dessin ) * ( 1.0 - uAutreBarbe ) ), milieu ); zp = zm;
      vrai = mix( vrai, vec3( 1.0, 0.97, 0.95 ), milieu * smoothstep( 0.050, 0.046, Y ) * smoothstep( 0.98, 1.15, dl ) * ( 1.0 - dens ) * ( 1.0 - uAutreBarbe ) ); }
    vrai = mix( vrai, vec3( 1.0, 0.985, 0.975 ), max( 0.88, smoothstep( 0.082, 0.094, Y ) ) ); // (passe 9, « encore caricatural ») la photo donne la forme et la barbe ; la peau est celle du peintre, les sourcils sont sculptés
     vrai = mix( mix( vrai, vec3( 1.0, 0.97, 0.95 ) * min( 1.0, Lv + 0.35 ), 0.75 * zp * dens ), vrai, 1.0 - zp );
    float hK = 0.0; vec3 kt = teint( vRepos, hK ); /* (26/12, le jury : « des traces sur les joues ») le maquillage ne creuse plus la peau : son relief y faisait un trait */ vec2 pf = vec2( X, Y ); // (passe 8) la photo garde ses couleurs, le peintre repasse les plans : creux des joues, orbites, paupière, dessous du nez et des lèvres
    float creuxP = 0.15 * tache( pf, vec2( 0.050, 0.0400 ), vec2( 0.013, 0.013 ) ) + 0.12 * tache( pf, vec2( 0.062, 0.112 ), vec2( 0.010, 0.020 ) ) + 0.13 * tache( pf, vec2( 0.0165, 0.1000 ), vec2( 0.0055, 0.0075 ) ) + 0.14 * trait2( pf, vec2( 0.0200, 0.1070 ), vec2( 0.0480, 0.1080 ), 0.0028 ) + 0.15 * trait2( pf, vec2( 0.0, 0.0425 ), vec2( 0.0130, 0.0440 ), 0.0034 ) + 0.24 * tache( pf, vec2( 0.0, 0.0100 ), vec2( 0.0170, 0.0036 ) ) + 0.09 * trait2( pf, vec2( 0.0130, 0.0900 ), vec2( 0.0165, 0.0620 ), 0.0042 ) + 0.17 * trait2( pf, vec2( 0.0050, 0.0374 ), vec2( 0.0230, 0.0338 ), 0.0030 ) + 0.06 * trait2( pf, vec2( 0.0205, 0.0520 ), vec2( 0.0310, 0.0350 ), 0.0030 );
    float clairP = 0.03 * tache( pf, vec2( 0.050, 0.0735 ), vec2( 0.014, 0.0070 ) ) + 0.07 * tache( pf, vec2( 0.0, 0.0820 ), vec2( 0.0050, 0.0200 ) ) + 0.08 * tache( pf, vec2( 0.0, 0.132 ), vec2( 0.030, 0.012 ) ) + 0.10 * tache( pf, vec2( 0.0, 0.0165 ), vec2( 0.0110, 0.0024 ) );
    { vec2 e = ( pf - vec2( 0.0338, 0.0985 ) ) / vec2( 0.0185, 0.0088 ); vrai = mix( vrai, vec3( 1.0, 0.94, 0.91 ), smoothstep( 1.35, 0.75, dot( e, e ) ) * ( 1.0 - zs ) ); vrai *= 1.0 - vec3( 0.18, 0.25, 0.27 ) * creux( length( e * vec2( 1.0, 0.92 ) ) - 0.90, 0.20 ) * smoothstep( 0.1000, 0.0955, Y ); } // (la photo a l'œil ouvert : la paupière, elle, est de la peau)
    vrai *= mix( vec3( 1.0 ), kt, 0.16 ) * ( 1.0 - 0.24 * creuxP * vec3( 0.86, 1.0, 1.02 ) ) * ( 1.0 + 0.5 * clairP ) * ( 1.0 - vec3( -0.02, 0.075, 0.065 ) * ( 0.15 * tache( pf, vec2( 0.046, 0.0600 ), vec2( 0.020, 0.018 ) ) + tache( pf, vec2( 0.0, 0.0600 ), vec2( 0.014, 0.010 ) ) ) ); // (le jury : du rouge aux joues et au nez)
    c = mix( c * mix( vec3( 1.0 ), kt, 0.22 ) /* (26/12, le jury : « des traces sur les joues ») le même maquillage léger des deux côtés de la limite */ * mix( vec3( 1.0 ), vec3( 0.86, 0.78, 0.80 ), levre ), mix( uPeau * vrai * mix( vec3( 1.0 ), mix( vec3( 0.93, 0.665, 0.665 ), vec3( 0.83, 0.585, 0.590 ), smoothstep( 0.0215, 0.0250, Y ) ) * ( 1.0 - 0.20 * smoothstep( 0.013, 0.025, X ) * step( Y, 0.0240 ) ), levre ), uPoil * ( 0.24 + 0.95 * brinB( vRepos ) ) * ( 0.85 + 0.30 * g2 ) + uPeau * 0.012 * brinB( vRepos ), 0.90 * zp * smoothstep( 0.0, 1.0, dens ) ), fv ); hR += 0.00008 * brinB( vRepos ) * fv * zp * dens;
    // la patte : de la tempe à la barbe, aussi fournie que la barbe de la photo l'est à la mâchoire
    pat = max( dru * max( fournie, 0.55 ), 0.62 * step( 0.9, uRase.z ) * step( uRase.w, 0.5 ) ); poilP = fv * zp * dens; zPhoto = 1.0 - fv * ( 1.0 - smoothstep( 0.0, mix( 0.026, 0.012, smoothstep( 0.70, 0.95, fournie ) ), X - mix( 0.026, 0.044, fournie ) ) * smoothstep( -0.030, -0.010, Y ) * smoothstep( 0.125, 0.105, Y ) ); }
#else
  float hK = 0.0; c *= teint( vRepos, hK ) * mix( vec3( 1.0 ), vec3( 0.86, 0.78, 0.80 ), levre );
#endif
  { vec2 q = vec2( abs( vRepos.x ), vRepos.y ); float dv = vRire * ( 1.0 - 0.75 * smoothstep( 2.2, 5.0, vViewPosition.z ) ) * smoothstep( 0.050, 0.066, vRepos.z ), pli = max( trait2( q, vec2( 0.0210, 0.0490 ), vec2( 0.0320, 0.0400 ), 0.0030 ), 0.85 * trait2( q, vec2( 0.0320, 0.0400 ), vec2( 0.0370, 0.0270 ), 0.0030 ) );
    c *= 1.0 - dv * 0.24 * pli * vec3( 0.80, 1.0, 1.02 ); c *= 1.0 + dv * 0.20 * tache( q, vec2( 0.0430, 0.0560 ), vec2( 0.0120, 0.0100 ) ); hR -= dv * 0.00010 * pli; } // (24/12) le sourire creuse son pli, de la narine au coin de la bouche, et la joue monte à côté
} float s = grain( vRepos * vec3( 1500.0, 700.0, 1500.0 ) ), rase = rasC( vRepos, uRase.y ) * uRase.x, zone = zoneB( vRepos ), zb; { // la patte touche l'oreille et rejoint les cheveux
  float Y = vRepos.y, zv = mix( 0.054, 0.0375, smoothstep( 0.010, 0.080, Y ) ) + 0.10 * ( 0.09 - Y ) * step( 0.09, Y ), zr = mix( 0.026, 0.0150, smoothstep( 0.010, 0.075, Y ) );
  float cote = smoothstep( zr - 0.003, zr + 0.004, vRepos.z ) * smoothstep( zv + 0.0050, zv - 0.0120, vRepos.z ) * smoothstep( 0.130, 0.120, Y ) * smoothstep( -0.016, -0.006, Y - 0.35 * max( 0.030 - vRepos.z, 0.0 ) ) * smoothstep( 0.040, 0.054, abs( vRepos.x ) ) * smoothstep( 0.0765, 0.0735, abs( vRepos.x ) );
  cote *= mix( smoothstep( 0.104, 0.060, Y ), 1.0, uRase.x ) * mix( 1.0, mix( 1.0, 0.30, exp( - pow( ( Y - 0.070 ) / 0.034, 2.0 ) ) ), max( 0.75, min( uRase.y, 1.0 ) ) ); // (crâne nu : la patte se fond)
  zone = max( zone * ( 1.0 - smoothstep( 0.052, 0.080, Y ) ), cote ); } zb = zone * ( uRase.w < 0.5 ? 1.0 : uRase.w < 1.5 ? smoothstep( 0.027, 0.018, abs( vRepos.x ) - 0.013 * smoothstep( -0.022, 0.022, vRepos.y ) ) : max( smoothstep( 0.024, 0.029, vRepos.y ) * smoothstep( 0.036, 0.026, abs( vRepos.x ) ), 0.62 * smoothstep( 0.013, 0.004, abs( vRepos.x ) - 0.25 * vRepos.y ) * smoothstep( 0.014, 0.009, vRepos.y ) ) ) * uRase.z * zPhoto * pat; rase *= zPhoto;
{ // l'oreille : l'ourlet, le pli dessous, le creux, le lobe plus chaud
  vec2 e = vec2( vRepos.z + 0.0150 - 0.16 * ( vRepos.y - 0.088 ), vRepos.y - 0.088 ); float re = length( e / vec2( 0.0165, 0.0345 ) ), ore = smoothstep( 0.0755, 0.0790, abs( vRepos.x ) ) * smoothstep( 1.25, 1.05, re ) * smoothstep( 0.0, 0.3, vNPose.x * sign( vRepos.x ) );
  float pliO = creux( re - 0.70, 0.085 ) * smoothstep( -0.017, -0.004, e.y ), cq = length( ( e - vec2( 0.0030, -0.0050 ) ) / vec2( 0.0072, 0.0125 ) ), conque = smoothstep( 1.15, 0.55, cq ), triangle = 0.6 * tache( e, vec2( 0.0015, 0.0160 ), vec2( 0.0042, 0.0050 ) );
  c *= 1.0 - ore * ( 0.40 * pliO + 0.50 * conque + 0.45 * triangle ) * vec3( 0.78, 1.0, 1.04 ); c = mix( c, c * vec3( 1.10, 0.90, 0.86 ), ore * 0.6 * smoothstep( 0.75, 1.0, re ) ); hR -= ore * smoothstep( 0.60, 0.92, abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ) ) * ( 0.0011 * pliO + 0.0014 * conque + 0.0008 * triangle ); /* (26/12) vu de biais, le relief faisait un escalier */ }
float jointure = 0.0, sansLisere = 0.0, levreH = 0.0; { // (passe 13) là où les lèvres se touchent : une ligne douce et sombre, mate, jamais un trait blanc
  float X = abs( vRepos.x ), k = min( 1.0, X / 0.0252 ), jl = vRepos.y - 0.0235 - 0.0023 * k * k; jointure = exp( - pow( jl / ( jl > 0.0 ? 0.0008 : mix( 0.0014, 0.0032, smoothstep( 0.011, 0.021, X ) ) ), 2.0 ) ) * smoothstep( 0.0285, 0.0235, X ) * smoothstep( 0.080, 0.088, vRepos.z ); c *= 1.0 - vec3( 0.46, 0.60, 0.60 ) * jointure;
  { float dessusL = smoothstep( 0.30, 0.65, vNPose.y ) * smoothstep( 0.040, 0.033, X ) * smoothstep( 0.012, 0.016, vRepos.y ) * smoothstep( 0.034, 0.030, vRepos.y ) * smoothstep( 0.055, 0.065, vRepos.z ); levreH = dessusL; sansLisere = max( sansLisere, dessusL ); } // (26/12, le jury : « des lèvres coupées au couteau ») le dessus de la lèvre du bas, tourné vers le ciel, tirait un trait blanc
 
  sansLisere = max( smoothstep( 0.0300, 0.0245, X ) * smoothstep( jl > 0.0 ? 0.0060 : 0.0130, jl > 0.0 ? 0.0040 : 0.0090, abs( jl ) ) * smoothstep( 0.066, 0.076, vRepos.z ), smoothstep( 0.012, -0.006, vRepos.y ) * smoothstep( 0.075, 0.050, X ) * smoothstep( 0.0, 0.03, vRepos.z ) ); } // (ni entre les lèvres, ni sous le menton : la lumière de contour y dessinait des traits blancs)
{ vec2 co = ( vec2( abs( vRepos.x ), vRepos.y ) - vec2( 0.0235, 0.0820 ) ) / vec2( 0.0150, 0.0190 ); sansLisere = max( sansLisere, smoothstep( 1.25, 0.70, length( co ) ) * smoothstep( 0.030, 0.050, vRepos.z ) ); } // (26/12) de profil, le liseré faisait une larme claire au coin de l'œil
{ // (26/12, jury 31) les plans du visage : le creux en biais sous la pommette et l'os au-dessus, là où tailler (personnage-bola.js) les sculpte
  float flanc = smoothstep( 0.034, 0.050, abs( vRepos.x ) ) * smoothstep( - 0.010, 0.012, vRepos.z ) * smoothstep( 0.072, 0.052, vRepos.z ), yc = vRepos.y - 0.0350 - 0.24 * ( 0.055 - vRepos.z ), yo = vRepos.y - 0.0720 - 0.10 * ( 0.045 - vRepos.z ), nu = 1.0 - clamp( poilP, 0.0, 1.0 );
  c *= 1.0 - nu * flanc * ( vec3( 0.04, 0.05, 0.055 ) * ( 1.0 - 0.6 * smoothstep( 1.4, 3.0, vViewPosition.z ) ) * exp( - yc * yc / 0.000340 ) - vec3( 0.015, 0.014, 0.012 ) * exp( - yo * yo / 0.000180 ) ); }
{ // (24/12, à côté de ses images) le trait des cils, d'un coin à l'autre et plus épais dehors ; le pli de la paupière ; le bord du bas sans liseré rose
  float X = abs( vRepos.x ), d = X - 0.0378, h = 0.1025 - ( d < 0.0 ? 0.0046 * pow( d / 0.0165, 2.0 ) : 0.0018 * pow( d / 0.009, 2.0 ) ), e = X - 0.0345, b = 0.0918 + 0.0028 * ( e < 0.0 ? pow( - e / 0.0115, 2.0 ) : pow( e / 0.0095, 2.4 ) ), dans = smoothstep( 0.0185, 0.0225, X ) * smoothstep( 0.0500, 0.0455, X ) * smoothstep( 0.055, 0.068, vRepos.z ), fi = fwidth( vRepos.y ) * 0.7 + 0.0002, ep = mix( 0.0018, 0.0027, smoothstep( 0.022, 0.044, X ) );
  float trait = smoothstep( ep + fi, ep - fi, vRepos.y - h ) * smoothstep( - 0.0045, - 0.0030, vRepos.y - h ) * step( 0.5 * ( h + b ), vRepos.y ) * dans, rebord = smoothstep( 0.0030, 0.0004, b - vRepos.y ) * step( vRepos.y, 0.5 * ( h + b ) ) * dans, yP = vRepos.y - h, pliP = exp( - pow( ( yP - 0.0049 ) / ( yP > 0.0049 ? 0.0019 : 0.0008 ), 2.0 ) ) * dans, plat = smoothstep( 0.0014, 0.0022, yP ) * smoothstep( 0.0046, 0.0034, yP ) * dans; // (26/12, jury 42 : « des paupières sans épaisseur ») un bourrelet clair, puis un vrai pli
  c = mix( c, vec3( 0.022, 0.012, 0.010 ), 0.94 * trait ); c *= 1.0 - vec3( 0.30, 0.35, 0.44 ) * rebord; /* (26/12) des ombres brunes : elles viraient au rouge violacé en match */ { /* (26/12, à côté de ses images) le coin dehors, dans l'ombre au lieu d'un triangle clair ; la paupière du bas : un trait doux, puis son arrondi */ float yb = 0.0918 + 0.0028 * min( ( e < 0.0 ? pow( - e / 0.0115, 2.0 ) : pow( e / 0.0095, 2.4 ) ), 3.0 ), dv = smoothstep( 0.055, 0.068, vRepos.z ), co = tache( vec2( X, vRepos.y ), vec2( 0.0472, 0.0952 ), vec2( 0.0075, 0.0062 ) ) * smoothstep( 0.045, 0.058, vRepos.z ), lb = exp( - pow( ( vRepos.y - yb + 0.0010 ) / 0.0013, 2.0 ) ) * dans, cr = exp( - pow( ( vRepos.y - yb + 0.0052 ) / 0.0014, 2.0 ) ) * smoothstep( 0.0185, 0.0260, X ) * smoothstep( 0.0500, 0.0420, X ) * dv; c *= 1.0 - ( vec3( 0.22, 0.27, 0.32 ) * co + vec3( 0.42, 0.47, 0.57 ) * lb + vec3( 0.16, 0.20, 0.24 ) * cr ) * ( 1.0 - vLid ); } c *= 1.0 + ( 0.14 * plat - vec3( 0.46, 0.56, 0.60 ) * pliP ) * ( 1.0 - vLid ); hR += 0.0003 * plat * ( 1.0 - vLid ); }
{ // (24/12, à côté de ses images) la narine : une petite ombre ronde et douce, sans rebord éclairé dedans
  vec2 n = vec2( abs( vRepos.x ), vRepos.y ); float na = tache( n, vec2( 0.0088, 0.0462 ), vec2( 0.0072, 0.0040 ) ) * smoothstep( 0.080, 0.090, vRepos.z ) * smoothstep( 0.25, -0.35, vNPose.y ); float des = smoothstep( 0.0165, 0.0135, n.x ) * smoothstep( 0.0560, 0.0510, n.y ) * smoothstep( 0.0400, 0.0425, n.y ) * smoothstep( 0.078, 0.086, vRepos.z ) * smoothstep( 0.05, -0.45, vNPose.y ); c = mix( c, uPeau * vec3( 1.52, 1.42, 1.40 ), 0.75 * des ); /* (26/12, le jury : « le dessous du nez coupé à plat ») la lumière du visage y rebondit */ c = mix( c, uPeau * vec3( 0.36, 0.215, 0.18 ), min( 1.0, 1.25 * na * na ) * mix( 1.0, 0.42, smoothstep( 1.4, 3.2, vViewPosition.z ) ) ); 
  // (le dedans : tout ce qui n'est pas tourné vers le bas sous le nez ; une ombre pleine, sans reflet)
  float sousN = smoothstep( -0.15, -0.65, vNPose.y ) * smoothstep( 0.0270, 0.0200, n.x ) * smoothstep( 0.0400, 0.0430, n.y ) * smoothstep( 0.0570, 0.0520, n.y ) * smoothstep( 0.066, 0.078, vRepos.z ); c *= 1.0 + vec3( 0.50, 0.50, 0.50 ) * sousN; // (26/12, le jury : « un dessous de nez très sombre ») la lumière du sol y remonte
  float dedans = smoothstep( 0.0512, 0.0496, n.y ) * smoothstep( 0.0425, 0.0450, n.y ) * smoothstep( 1.15, 0.70, length( ( n - vec2( 0.0098, 0.0472 ) ) / vec2( 0.0056, 0.0034 ) ) ) * smoothstep( - 0.60, - 0.10, vNPose.y ) * smoothstep( 0.066, 0.074, vRepos.z ); c = mix( c, uPeau * vec3( 0.40, 0.27, 0.24 ), 0.55 * dedans * mix( 1.0, 0.42, smoothstep( 1.4, 3.2, vViewPosition.z ) ) ); sansLisere = max( sansLisere, max( dedans, smoothstep( 0.0230, 0.0170, n.x ) * smoothstep( 0.0400, 0.0430, n.y ) * smoothstep( 0.0580, 0.0520, n.y ) * smoothstep( 0.066, 0.076, vRepos.z ) ) ); }
float ax = abs( vRepos.x ), devant = smoothstep( 0.015, 0.050, vRepos.z ), sang = 0.42 * smoothstep( 0.0660, 0.0740, ax ) * smoothstep( 0.040, 0.012, abs( vRepos.z + 0.004 ) ) * smoothstep( 0.030, 0.045, vRepos.y ) * smoothstep( 0.128, 0.112, vRepos.y ) + devant * ( 0.13 * tache( vec2( ax, vRepos.y ), vec2( 0.044, 0.062 ), vec2( 0.028, 0.026 ) ) + 0.20 * tache( vec2( ax, vRepos.y ), vec2( 0.0, 0.052 ), vec2( 0.016, 0.011 ) ) ), gras = devant * max( max( 0.25 * tache( vec2( ax, vRepos.y ), vec2( 0.0, 0.066 ), vec2( 0.008, 0.024 ) ), 0.8 * tache( vec2( ax, vRepos.y ), vec2( 0.0, 0.134 ), vec2( 0.034, 0.016 ) ) ), 0.7 * tache( vec2( ax, vRepos.y ), vec2( 0.050, 0.078 ), vec2( 0.012, 0.007 ) ) ), po = pores( vRepos ), vu = proche( length( fwidth( vRepos ) ) );
c *= 1.0 + vec3( 0.075, 0.090, 0.095 ) * devant * tache( vec2( ax, vRepos.y ), vec2( 0.0540, 0.0700 ), vec2( 0.0260, 0.0300 ) ) * ( 1.0 - poilP ); /* (25/12) sous l'œil et sur la pommette, la joue reste claire et unie, comme celle de Snow : plus de tache */ c *= 1.0 - vec3( 0.13, 0.20, 0.23 ) * smoothstep( 0.140, 0.185, vRepos.y ); c *= marbre( vRepos ) * mix( vec3( 1.0 ), vec3( 1.10, 0.86, 0.82 ), sang ) * ( 1.0 - 0.10 * vu * po ); hR -= 0.00004 * po * vu; c *= 0.97 + 0.06 * grain( vPose * 80.0 ); c *= vec3( pow( o, 0.24 ), pow( o, 0.32 ), pow( o, 0.34 ) ); /* (26/12, jury 53, les trois juges : « des ombres peintes ») le volume fait l'ombre, la peinture s'efface */ float poilu = max( rase, zb ); float bB = brinB( vRepos ) * zb; hR += 0.00006 * bB;
vec3 poilB = uPoil * ( 0.7 + 0.5 * s ) * mix( 1.0, 0.36 + 0.80 * brinB( vRepos ), zb ); c = mix( c, poilB + uPeau * 0.012 * bB, clamp( poilu * ( 0.86 + 0.28 * s ), 0.0, 1.0 ) * ( 1.0 - poilP ) );
{ // (25/12) au-dessus de la barbe, sur la joue, des poils plus courts et plus rares : le bord se fond dans la peau, plus de masque
  float X = abs( vRepos.x ), halo = zoneB( vRepos - vec3( 0.0, 0.0150, 0.0 ) ) * smoothstep( 0.030, 0.040, X ) * smoothstep( 0.075, 0.068, X ) * step( uRase.w, 0.5 ) * uRase.z * pat * ( 1.0 - max( poilu, poilP ) );
  c = mix( c, mix( uPeau, uPoil, 0.74 ), min( 1.0, 0.75 * halo + 0.75 * halo * halo ) * ( 0.50 + 0.18 * smoothstep( 0.35, 0.75, grain( vRepos * vec3( 2300.0, 1100.0, 2300.0 ) ) ) ) ); }
float plB = step( uRase.w, - 0.5 ), mB = max( plB, 0.62 * step( 0.9, uRase.z ) * step( uRase.w, 0.5 ) ) * // (barbe courte : les mêmes mèches, plus petites et plus légères)
  smoothstep( 0.40, 0.90, max( zb, poilP ) ) * smoothstep( 0.046, 0.030, vRepos.y ) * smoothstep( 0.0, 0.35, abs( vRepos.x ) / 0.030 + ( 0.024 - vRepos.y ) / 0.016 ) * ( 1.0 - smoothstep( 0.0018, 0.0042, fwidth( vRepos.y ) ) ); // (de loin, les mèches se fondent)
if ( mB > 0.0 ) { mateB = mB; float aB; vec3 q = mecheB( vRepos, mix( 0.55, 1.0, plB ), aB ); vec2 dA = vec2( dFdx( aB ), dFdy( aB ) ); float arete = q.x * q.x * smoothstep( 1.0, 0.70, q.z ), fil = 1.7 * ( grain( vec3( aB * 5200.0, vRepos.y * 150.0, 5.0 ) ) - 0.5 ) + 0.8 * ( grain( vec3( aB * 11000.0, vRepos.y * 260.0, 9.0 ) ) - 0.5 ); fil *= smoothstep( 0.0007, 0.0002, length( dA ) ); penteR = - 0.34 * mB * q.y * dA * smoothstep( 0.0016, 0.0006, length( dA ) );
  c = mix( c, uPoil * ( 0.46 + 0.46 * q.x ) * ( 1.0 + 0.55 * fil ) + ( uPoil * 1.1 + vec3( 0.022, 0.016, 0.012 ) ) * ( 0.35 + 0.65 * arete ) * 0.75 * max( 0.0, 1.0 + 1.1 * fil ) * ( 0.25 + 0.75 * smoothstep( - 0.5, 0.5, vNPose.y ) ) , mB ); }
{ // (24/12) la moustache en mèches : un éventail qui part du dessous du nez, presque droit au milieu, couché vers les coins
  float X = abs( vRepos.x ), mM = 0.72 * step( 0.9, uRase.z ) * smoothstep( 0.45, 1.00, max( zb, poilP ) ) * smoothstep( 0.0280, 0.0310, vRepos.y ) * smoothstep( 0.050, 0.044, vRepos.y ) * smoothstep( 0.040, 0.032, X ) * smoothstep( 0.055, 0.070, vRepos.z ) * ( 1.0 - smoothstep( 0.0012, 0.0030, fwidth( vRepos.y ) ) );
  if ( mM > 0.0 ) { vec2 v = vec2( vRepos.x, 0.0495 - vRepos.y ); float r = length( v ), aM = 0.017 * atan( v.x, v.y ) + 0.0007 * sin( r * 330.0 + 260.0 * X ) + 0.0022 * ( grain( vRepos * vec3( 210.0, 90.0, 90.0 ) ) - 0.5 ), n = floor( ( r + 0.0016 * sin( floor( aM / 0.0040 ) * 5.3 ) ) / 0.0085 ), k = 2.0 * fract( aM / 0.0040 + 0.5 * mod( n, 2.0 ) ) - 1.0, h = 1.0 - k * k, fil = 2.2 * ( grain( vec3( aM * 5600.0, r * 160.0, 5.0 ) ) - 0.5 ); vec2 dA = vec2( dFdx( aM ), dFdy( aM ) );
    penteR = mix( penteR, - 0.22 * k * dA * smoothstep( 0.0011, 0.0004, length( dA ) ), mM ); c = mix( c, uPoil * ( 0.56 + 0.38 * h ) * ( 1.0 + 0.50 * fil ) + ( uPoil * 1.1 + vec3( 0.018, 0.011, 0.007 ) ) * h * h * 0.40, mM * smoothstep( 0.45, 0.95, max( zb, poilP ) ) ); } }
#ifdef VISAGE_PHOTO
{ // (26/12, le jury : « la même barbe noire pleine ») une barbe rase laisse voir la peau, selon le volume lu sur la photo de chacun
  float bR = max( zb, poilP ) * smoothstep( 0.056, 0.044, vRepos.y ), gR = grain( vRepos * vec3( 2300.0, 1300.0, 2300.0 ) );
  c = mix( c, uPeau * vec3( 0.42, 0.44, 0.48 ), uRasB * bR * mix( 0.85, 0.55 + 0.60 * gR, smoothstep( 0.0009, 0.0003, fwidth( vRepos.y ) ) ) ); }
#endif
 c = max( c, uPeau * vec3( 0.46, 0.24, 0.21 ) * smoothstep( 0.0240, 0.0200, abs( vRepos.x ) ) * smoothstep( 0.0046, 0.0026, abs( vRepos.y - 0.0245 ) ) * smoothstep( 0.074, 0.086, vRepos.z ) ); /* entre les lèvres fermées : une chair sombre, pas du noir */ { float lid = smoothstep( 0.05, 0.75, vLid ) * smoothstep( 0.0935, 0.0985, vRepos.y ); c = mix( c, uPeau * vec3( 0.84, 0.74, 0.71 ) * ( 0.90 + 0.16 * smoothstep( 0.112, 0.101, vRepos.y ) ), 0.85 * lid ); hR *= 1.0 - lid; }
 { vec2 pj = vec2( abs( vRepos.x ), vRepos.y ); float nu = ( 1.0 - 0.65 * smoothstep( 2.2, 6.0, vViewPosition.z ) ) * ( 1.0 - max( poilu, poilP ) ) * smoothstep( -0.012, 0.014, vRepos.z ); // (25/12, le jury : « des joues sans charpente ») la joue creusée en biais, de l'oreille à la bouche, et la pommette éclairée au-dessus
   c *= 1.0 - vec3( 0.0 ) * nu * trait2( pj, vec2( 0.0470, 0.0330 ), vec2( 0.0720, 0.0560 ), 0.0085 ); c *= 1.0 + 0.04 * nu * trait2( pj, vec2( 0.0460, 0.0690 ), vec2( 0.0690, 0.0800 ), 0.0065 ); c *= 1.0 - vec3( 0.16, 0.21, 0.22 ) * nu * trait2( pj, vec2( 0.0660, 0.1180 ), vec2( 0.0690, 0.1340 ), 0.0070 );
   { float ligneM = -0.030 + 0.034 * smoothstep( 0.012, 0.066, pj.x ) + 0.026 * smoothstep( 0.036, 0.000, vRepos.z ), d = ligneM - pj.y; c *= 1.0 - vec3( 0.19, 0.22, 0.21 ) * ( 1.0 - 0.55 * smoothstep( 0.026, 0.052, pj.x ) ) * smoothstep( 0.0, mix( 0.028, 0.012, smoothstep( 0.010, 0.045, vRepos.z ) ), d ) * smoothstep( 0.060, 0.012, d ) * smoothstep( -0.030, 0.030, vRepos.z ) * ( 1.0 - max( poilu, poilP ) ); } }  // l'ombre nette sous la mâchoire
 { float xB = abs( vRepos.x ), pB = 0.1062 - 0.0098 * ( xB / 0.0252 ) * ( xB / 0.0252 ) - vRepos.z; c *= mix( vec3( 1.0 ), vec3( 0.16, 0.07, 0.06 ), smoothstep( 0.0060, 0.0105, pB ) * smoothstep( 0.0290, 0.0262, xB ) * smoothstep( 0.0150, 0.0110, abs( vRepos.y - 0.0245 ) ) * smoothstep( 0.040, 0.050, vRepos.z ) ); } // (26/12) le fond de la bouche ouverte est dans le noir
diffuseColor.rgb = c; brillant = 1.0 - 0.26 * gras + 0.10 * po * vu + 0.7 * max( poilu, poilP ) + 2.0 * ( 1.0 - smoothstep( 0.30, 0.55, part.g / max( part.r, 0.001 ) ) ) + 2.5 * max( jointure, sansLisere * step( 0.012, vRepos.y ) );`; // (le dedans de la bouche ne luit pas)
// (23/12, Bola : « juste la forme ») des masses unies : la lumière et les creux font le dessin, à peine un fil dans le sens de la mèche
const POIL_BASE = `${PART}
float fil = grain( vPose * vec3( 420.0, 110.0, 420.0 ) ), tr = vPart.b * 2.0 - 1.0, onde = 0.7 * grain( vPose * 130.0 ), net1 = smoothstep( 0.090, 0.025, fwidth( tr ) ); // les brins : des sillons qui suivent la mèche (vPart.b, coupes.py)
float sil = ( 0.5 * sin( tr * 31.0 + 2.0 * onde + 3.0 * fil ) + 0.5 * sin( tr * 57.0 + 5.0 * onde ) ) * net1 * smoothstep( 1.0, 0.80, abs( tr ) ), entre = smoothstep( 0.55, 1.0, abs( tr ) );
float crete = pow( 1.0 - smoothstep( 0.0, 0.80, abs( tr - 0.12 ) ), 1.6 ) * smoothstep( 0.45, 0.95, o ); // (passe 13, à côté de ses images) les creux presque noirs, la crête seule prend la lumière
vec3 c = uPoil * ( 0.16 + 0.88 * o * o ) * ( 0.94 + 0.12 * fil ) * ( 1.0 + 0.05 * sil ) * ( 1.0 - 0.55 * entre ); hR += 0.00005 * sil; brillant = mix( 1.60, 0.98, crete ) + 0.12 * fil - 0.10 * sil;
{ float dosM = 0.85 * crete, ciel = smoothstep( -0.10, 0.85, vNPose.y ); c += uPoil * vec3( 1.09, 1.0, 0.88 ) * dosM * ( 0.24 + 0.78 * ciel ) * ( 0.75 + 0.05 * sil + 0.08 * fil );
  vec3 d = normalize( vec3( vRepos.x, vRepos.y - 0.095, vRepos.z + 0.012 ) ); float anneau = exp( - pow( ( d.y - 0.80 + 0.10 * d.x ) / 0.17, 2.0 ) ) * smoothstep( -0.55, 0.30, d.z ); c += ( uPoil * 1.35 + vec3( 0.014, 0.012, 0.010 ) ) * anneau * dosM * ( 0.85 + 0.05 * sil ); } // (24/12) le reflet large et doux qui fait le tour du crâne, pris par le dos des mèches // (24/12, « plastique ») satinés : le dos de chaque mèche prend une lumière chaude, brin par brin, au lieu d'un reflet dur
{ // (24/12) les côtés courts, sans mèche : un duvet couché vers l'arrière, mat, au lieu d'une coque lisse
  vec2 q = vec2( vRepos.z + 0.35 * vRepos.y, vRepos.y ); float net3 = proche( fwidth( vRepos.y ) * 1.1 ), g3 = 0.6 * grain( vec3( q.x * 260.0, q.y * 1300.0, 5.0 ) ) + 0.4 * grain( vec3( q.x * 520.0, q.y * 2600.0, 2.0 ) ), nu = smoothstep( 0.90, 1.0, abs( tr ) ) * net3; c = mix( c, mix( uPoil * ( 0.42 + 1.05 * g3 ) * ( 0.5 + 0.5 * o ), uPeau * 0.30, 0.22 * smoothstep( 0.55, 0.25, g3 ) ), 0.80 * nu ); brillant = mix( brillant, 1.9, nu ); hR += 0.00018 * g3 * nu; }
c += uPoil * vec3( 0.42, 0.38, 0.33 ) * smoothstep( 0.115, 0.060, vRepos.y ) * ( 0.35 + 0.65 * crete ) * step( 0.5, vPart.g ); // (longs : la masse de la nuque n'est plus un aplat noir)
if ( vPart.g > 0.5 && vPart.g < 0.88 ) c *= mix( vec3( 0.66, 0.64, 0.64 ), vec3( 1.28, 1.24, 1.14 ), smoothstep( 0.105, 0.175, vRepos.y + 0.30 * vRepos.z ) ); // (26/12, à côté de son image) le dessus et la frange pris par la lumière, les côtés plus sombres
if ( vPart.g < 0.5 ) { float g1 = grain( vRepos * vec3( 1500.0, 500.0, 1500.0 ) ); if ( zoneB( vRepos ) + 0.40 * ( g1 - 0.5 ) < 0.24 + 1.20 * smoothstep( 0.42, 0.72, 1.0 - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ) ) * smoothstep( 0.000, 0.012, vRepos.y ) ) discard; float z = clamp( smoothstep( 0.12, 0.85, zoneB( vRepos ) ) * ( 0.92 + 0.20 * g1 ), 0.0, 1.0 ); c = mix( uPeau * 0.62, uPoil * ( 0.85 + 0.45 * g1 ), max( z, 0.78 ) ); brillant = 1.5; } // la barbe : elle naît de la peau
if ( vPart.g > 0.88 ) { // le sourcil (24/12) : des poils debout près du nez, couchés vers la tempe, plus rares au bord et à la tête
  float X = abs( vRepos.x ), t = smoothstep( 0.010, 0.030, X ), a = mix( 1.15, 0.22, t ) - 0.55 * smoothstep( 0.040, 0.058, X ); vec2 q = vec2( X * cos( a ) + vRepos.y * sin( a ), vRepos.y * cos( a ) - X * sin( a ) );
  float f = 0.65 * grain( vec3( q.x * 130.0, q.y * 1250.0, 3.0 ) ) + 0.35 * grain( vec3( q.x * 260.0, q.y * 2600.0, 9.0 ) ), v = abs( tr ), d = ( 1.0 - smoothstep( 0.45, 1.05, v ) ) * smoothstep( 0.0085, 0.0170, X ), net2 = proche( fwidth( vRepos.y ) * 1.6 );
  f = mix( 0.5, f, 0.45 * net2 ); c = mix( uPeau * 0.46, ( uPoil * ( 0.70 + 0.75 * f ) + uPeau * 0.055 * f ), smoothstep( 0.62, 0.20, f * ( 1.0 - 0.80 * d ) - 0.75 * d + 0.06 ) ) * ( 0.70 + 0.55 * smoothstep( -0.5, 0.8, vNPose.y ) ); c = mix( c, uPeau * 0.40, 0.16 + 0.16 * smoothstep( 1.4, 3.5, vViewPosition.z ) ); hR += 0.00022 * f * net2; brillant = 1.35; } // (26/12, le jury : « des sourcils noirs qui écrasent le regard ») la peau passe au travers
diffuseColor.rgb = c;`;
const MONTURE = `${PART}
diffuseColor.rgb = uTeinte * ( 0.4 + 0.6 * o );`;
const OEIL_BASE = `${PART}
float loinO = smoothstep( 1.3, 2.7, vViewPosition.z ), blanc = step( 0.5, vPart.b ) * step( 0.42, vPart.r ); diffuseColor.rgb = mix( mix( vec3( dot( uIris, vec3( 0.3, 0.6, 0.1 ) ) ), uIris, 0.88 ) * 0.95 * part.r, vec3( 0.80, 0.755, 0.72 ) * part.r, blanc ) * ( 0.25 + 0.75 * o );
if ( vOeil < 0.5 ) diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.13, 0.065, 0.055 ), loinO * ( 1.0 - vRire ) ); // (26/12, le jury : « des dents en pixels ») de loin, bouche à peine ouverte, les dents restent dans l'ombre des lèvres
if ( vOeil > 0.5 ) { vec2 nO = ( vNPose.xy - vec2( 0.135 * sign( vPose.x ), - 0.040 ) ) * 0.97; float ri = length( nO ), bi = fwidth( ri ) * 0.7 + 0.008; blanc = vNPose.z > 0.0 ? smoothstep( 0.482 - bi, 0.482 + bi, ri ) : 1.0; // (24/12) l'iris dessiné : plus large, un bord sombre, des fibres claires en bas, une pupille nette
  float an = atan( nO.y, nO.x ), fib = 0.5 + 0.25 * sin( an * 23.0 ) + 0.25 * sin( an * 41.0 + 1.7 ); vec3 iris = mix( vec3( dot( uIris, vec3( 0.42, 0.50, 0.08 ) ) ), uIris, 0.95 ) * mix( 2.15, 0.85, smoothstep( 0.03, 0.17, dot( uIris, vec3( 0.3, 0.6, 0.1 ) ) ) ) * ( 1.0 + 0.45 * fib * smoothstep( 0.24, 0.46, ri ) ) * ( 1.0 - 0.80 * smoothstep( 0.365, 0.478, ri ) ) * 1.05 * smoothstep( 0.258 - bi, 0.258 + bi, ri ) * vec3( 0.86, 0.80, 0.80 );
  iris *= mix( vec3( 1.0 ), mix( vec3( 1.22, 1.08, 1.00 ), vec3( 0.62, 0.52, 0.48 ), smoothstep( 3.0, 4.2, vViewPosition.z ) ), loinO ); diffuseColor.rgb = mix( iris + 0.006, vec3( 0.90, 0.835, 0.80 ), blanc ) * ( mix( 0.34, 0.50, blanc ) + mix( 0.66, 0.50, blanc ) * o ); vec2 q = nO - vec2( 0.150, 0.170 ); float dv = step( 0.0, vNPose.z ); diffuseColor.rgb *= ( 1.0 + 0.75 * ( 1.0 - blanc ) * smoothstep( 0.10, - 0.30, vNPose.y ) ) * ( 1.0 - mix( 0.80, 0.52, loinO ) * smoothstep( - 0.02, 0.34, vNPose.y ) ) * ( 1.0 - vec3( 0.20, 0.30, 0.32 ) * blanc * smoothstep( 0.45, 0.85, abs( vNPose.x ) ) ); // l'ombre de la paupière, les coins plus sombres : un regard posé
  diffuseColor.rgb += dv * ( 1.30 * smoothstep( 0.062 + 0.070 * loinO, 0.046 + 0.035 * loinO, length( q ) ) + 0.12 * smoothstep( 0.260, 0.060, length( q ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.035, 0.016, 0.012 ), smoothstep( 0.70, 0.95, vLid ) ); } // (l'œil fermé : au coin, plus un jour de blanc)
else { float langue = step( 0.05, part.r - part.g ); diffuseColor.rgb = mix( vec3( 0.93, 0.90, 0.85 ) * part.r, vec3( 0.52, 0.13, 0.12 ) * part.r, langue ) * o * mix( vec3( 1.0 ), vec3( 0.10, 0.035, 0.03 ), clamp( vLid, 0.0, 1.0 ) ); // (la bouche à peine ouverte : seule la rangée du haut se voit)
  brillant = mix( 3.6, 7.0, langue ); }`; // (hors de l'œil : les dents, la langue, visage-bola.js)

const LUMIERE = { peau: 'peau', crampons: 'crampons', cheveux: 'cheveux', yeux: 'oeil' }; // le reste : du tissu
/**
 * (24/12, Bola : « c pas encore ça ») une lumière de studio, posée en haut et un peu de côté, qui suit la caméra : les lampes des
 * stades sont si nombreuses qu'elles aplatissent bras, jambes et visage. L'ombre de la peau est chaude ; le tissu en prend moins.
 */
const modele = (genre, base) => {
  if (genre === 'yeux') return 'diffuseColor.rgb *= 1.0 + 0.60 * smoothstep( 0.9, 3.6, vViewPosition.z ) * smoothstep( 0.25, 0.60, diffuseColor.r );'; // (26/12, le jury : des regards éteints en match) de loin, le blanc et l'éclat de l'œil se lisent
  if (genre === 'cheveux') return 'diffuseColor.rgb *= 1.0 + 0.55 * smoothstep( 5.0, 13.0, vViewPosition.z );'; // (24/12, à la distance du match : des cheveux et des visages qu'on lit, pas des taches noires)
  if (genre !== 'peau' && genre !== 'maillot' && genre !== 'short') return '';
  const [ombre, jour] = genre === 'peau' ? [base ? '0.79, 0.715, 0.69' : '0.71, 0.635, 0.615', base ? '1.10, 1.02, 0.95' : '1.20, 1.13, 1.06'] : genre === 'short' ? ['0.88, 0.88, 0.90', '1.04, 1.04, 1.03'] : ['0.66, 0.67, 0.70', '1.06, 1.06, 1.05'];
  return `vec3 studio = normalize( hautV * 0.52 + ${base ? 'vec3( 0.58, 0.0, 0.74 )' : 'vec3( 0.80, 0.0, 0.50 )'} ); float cleS = dot( normal, studio ); diffuseColor.rgb *= mix( vec3( ${ombre} ), vec3( ${jour} ), smoothstep( ${genre === 'peau' ? '- 0.65, 0.90' : '- 0.40, 0.80'}, cleS ) );`
    + (genre === 'peau' ? `\n#ifndef TETE\n float loinP = smoothstep( 5.0, 13.0, vViewPosition.z ); diffuseColor.rgb *= mix( mix( vec3( ${base ? '0.83, 0.805, 0.80' : '0.735, 0.70, 0.695'} ), vec3( 1.02, 0.965, 0.945 ), loinP ), vec3( ${base ? '1.17, 1.135, 1.10' : '1.12, 1.055, 1.0'} ) * ( 1.0 + 0.32 * loinP ), smoothstep( - 0.12, 0.92, cleS + 0.10 * dot( normal, hautV ) ) );\n#endif\n { float tour = smoothstep( 0.34, 0.92, abs( normal.x ) ) * mix( 1.0, 0.25, smoothstep( - 0.2, 0.5, cleS ) ) * ( 1.0 - 0.7 * smoothstep( 6.0, 14.0, vViewPosition.z ) ), sousT = smoothstep( 0.05, 0.75, - normal.y ); diffuseColor.rgb *= 1.0 - vec3( 0.39, 0.42, 0.40 ) * ${base ? '0.75' : '1.0'} * tour - vec3( 0.16, 0.22, 0.22 ) * ${base ? '0.6' : '1.0'} * sousT * ( 1.0 - tour ); }\n diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.30, 0.59, 0.11 ) ) ), diffuseColor.rgb, ${base ? '0.92' : '0.88'} ); totalEmissiveRadiance += ( diffuseColor.rgb * 0.8 + 0.05 ) * vec3( 1.0, 0.95, 0.90 ) * ${base ? '0.27' : '0.17'} * pow( clamp( dot( normal, normalize( studio + normalize( vViewPosition ) ) ), 0.0, 1.0 ), 12.0 ); { float bord = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ); totalEmissiveRadiance += ( diffuseColor.rgb * 0.60 + 0.13 ) * vec3( 0.92, 0.98, 1.10 ) * ${base ? '2.4' : '1.3'} ${base ? '* ( 1.0 - sansLisere ) * ( 1.0 - 0.80 * clamp( rase, 0.0, 1.0 ) ) * ( 1.0 - smoothstep( 0.028, 0.034, abs( vRepos.x ) ) * smoothstep( 0.062, 0.052, abs( vRepos.x ) ) * smoothstep( - 0.014, - 0.004, vRepos.y ) * smoothstep( 0.046, 0.036, vRepos.y ) * smoothstep( 0.026, 0.040, vRepos.z ) ) ' : ''}* smoothstep( 0.50, 0.95, bord ) * ( 0.35 + 0.65 * smoothstep( - 0.35, 0.45, dot( normal, hautV ) ) ); }` : '')
    // (24/12) sous la joue et au bord de la mâchoire, le maillot et le sol renvoient de la lumière : plus de tache sale de trois quarts
    + (genre === 'peau' && base ? `\n{ float bj = smoothstep( 0.026, 0.048, abs( vRepos.x ) ) * ( 1.0 + 0.9 * smoothstep( 0.012, - 0.012, vRepos.y ) ) * smoothstep( - 0.062, - 0.034, vRepos.y ) * smoothstep( 0.070, 0.040, vRepos.y ) * ( 1.0 - 0.8 * smoothstep( 0.03, 0.01, diffuseColor.r ) ); totalEmissiveRadiance += diffuseColor.rgb * vec3( 0.40, 0.375, 0.36 ) * bj * smoothstep( 0.20, - 0.45, dot( normal, hautV ) ); { float lm = max( smoothstep( 2.5, 7.5, vViewPosition.z ), 0.80 * smoothstep( 0.5, 1.0, uStade ) ); diffuseColor.rgb *= 1.0 + 0.45 * lm; totalEmissiveRadiance += diffuseColor.rgb * vec3( 0.260, 0.232, 0.214 ) * lm * smoothstep( - 0.1, 0.6, dot( normal, normalize( vViewPosition ) ) ); } } // (le jury) en match, un appoint doux depuis la caméra : le visage et les orbites se lisent` : ''); // (25/12, le jury : en match, un visage qu'on lit)
};

/** En match, ce que chaque matière garde de sa couleur propre sous la lumière verte et bleue du stade. */
/** 1 dans le stade, dont l'image bleuit les noirs ; moins dans un studio (avatar-apercu.js) : là, un noir trop réchauffé tirerait vers le vert. */
/** Ce que la barbe laisse voir de la peau : 0, fournie ; 0,42, de quelques jours. */
const raser = (A) => (A.photo?.volume && !A.photo.longue && !A.photo.autreBarbe ? 0.42 * Math.max(0, Math.min(1, (0.98 - A.photo.volume) / 0.55)) : 0);
export const STADE = { value: 1 };
/** (26/12, le jury : « la main flotte ») L'ombre sous chaque main posée, dans les portraits : du doigt (xyz, monde) au bout, w : sa force. Remplie par pose-repos.js. */
export const CONTACT = [0, 1].map(() => ({ de: { value: new THREE.Vector4() }, a: { value: new THREE.Vector4() } }));
const TIENT = { maillot: '0.90', short: '0.95', bas: '0.90', cheveux: '0.60', peau: '0.45' };
function matiere(genre, code, U, { rugueux, tete = false, base = false, double = false, douceur = 0, jeu = false, visage = null }) {
  const m = new (jeu ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)({ color: 0xffffff, roughness: rugueux, metalness: 0, side: double ? THREE.DoubleSide : THREE.FrontSide });
  if (douceur && !jeu) { m.sheen = douceur; m.sheenRoughness = 0.45; m.sheenColor = new THREE.Color(genre === 'peau' ? 0xffb8a0 : 0xffffff); }
  if (tete) m.defines = { ...m.defines, TETE: '' };
  if (jeu) m.defines = { ...m.defines, JEU: '' };
  if (jeu) eclairer(m, LUMIERE[genre] ?? 'tissu', { zone: genre === 'peau' ? (base ? 'tete' : 'corps') : base && genre === 'cheveux' ? 'poils' : genre }); // la lumière des stades (rendu/lumiere.js), comme les crampons et les têtes
  const avant = m.onBeforeCompile, cle = jeu ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (s, r) => {
    if (jeu) avant.call(m, s, r);
    if (base) U.uJoue ??= { value: 0 };
    Object.assign(s.uniforms, U); s.uniforms.uStade = STADE; s.uniforms.uPixel ??= { value: 0 }; const types = Object.entries(U).map(([k, { value: v }]) => `uniform ${v?.isTexture || k === 'uNum' ? 'sampler2D' : v?.isColor || v?.isVector3 ? 'vec3' : v?.isVector4 ? 'vec4' : 'float'} ${k};`).join(' ');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOmbre; varying vec3 vPose, vNPose; varying float vOmbre, vCol;' + (base ? ' attribute vec4 aPart; attribute vec3 aRepos; varying vec4 vPart; varying vec3 vRepos; varying float vLid, vRire;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvPose = position; vNPose = normal; ' + (base ? 'vPart = aPart; vRepos = aRepos; vLid = 0.0; vRire = 0.0; vOmbre = aPart.a;' : 'vOmbre = aOmbre.x; vCol = aOmbre.y;') + (!visage ? '' : genre === 'yeux' ? SUITE_YEUX + ' vLid = aVis.w > 0.5 ? uVisB.z : aVis.x * ( 1.0 - smoothstep( 0.12, 0.28, uVisA.x ) ); vRire = smoothstep( 0.08, 0.20, uVisA.x );' : genre === 'peau' ? SUITE_PEAU + ' vLid = max( aVis.w, 0.0 ) * uVisB.z; { vec2 jr = ( vec2( abs( aRepos.x ), aRepos.y ) - vec2( 0.0450, 0.0560 ) ) / vec2( 0.0165, 0.0140 ); float jo = exp( - dot( jr, jr ) ) * smoothstep( 0.030, 0.060, aRepos.z ) * smoothstep( 0.35, 0.95, uVisA.y ); float ri = smoothstep( 0.35, 0.95, uVisA.y ), Xr = abs( aRepos.x ), le = exp( - pow( ( aRepos.y - 0.0310 ) / 0.0050, 2.0 ) - pow( Xr / 0.0200, 4.0 ) ) * smoothstep( 0.070, 0.085, aRepos.z ), fo = exp( - pow( ( Xr - 0.0345 ) / 0.0060, 2.0 ) - pow( ( aRepos.y - 0.0270 ) / 0.0100, 2.0 ) ) * smoothstep( 0.040, 0.060, aRepos.z ); transformed += jo * vec3( 0.0038 * sign( aRepos.x ), 0.0050, 0.0098 ) + ri * ( le * vec3( 0.0, 0.0016, 0.0030 ) - fo * vec3( 0.0010 * sign( aRepos.x ), 0.0, 0.0036 ) ); }' : ''));
    // (24/12) l'endroit du tissu se lit sur sa normale, pas sur le triangle : une facette écrasée par la pose se retournait et faisait un point clair
    if (genre === 'maillot' || genre === 'short') s.fragmentShader = s.fragmentShader.replace('#include <normal_pars_fragment>', '#include <normal_pars_fragment>\nbool endroit() { float d = dot( normalize( vNormal ), normalize( vViewPosition ) ); return d > 0.12 || ( d > - 0.45 && gl_FrontFacing ); }').replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing', 'endroit()'));
    if (U.uVisage) s.fragmentShader = '#define VISAGE_PHOTO\n' + s.fragmentShader;
    // la paupière fermée regarde devant elle : ses normales, prises œil ouvert dans le creux de l'orbite, la laissaient noire
    if (visage && genre === 'peau') s.vertexShader = s.vertexShader.replace('#include <morphnormal_vertex>', '{ float l = smoothstep( 0.05, 0.75, max( aVis.w, 0.0 ) * uVisB.z ); objectNormal = normalize( mix( objectNormal, vec3( sign( position.x ) * smoothstep( 0.010, 0.060, abs( position.x ) ) * 0.55, 0.12, 0.83 ), 0.85 * l ) ); }\n#include <morphnormal_vertex>');
    if (visage) brancherVisage(s, visage, genre === 'yeux'); // (23/12) la bouche, les yeux, les sourcils bougent : la tête seulement
    s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\nuniform float uStade; ${types}${base ? ' varying vec4 vPart; varying vec3 vRepos; varying float vLid, vRire;' : ''}${COMMUN}${LOGO}${base ? POILS + TEINT : ''}`).replace('#include <map_fragment>', code)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif ( hR != 0.0 || penteR != vec2( 0.0 ) ) normal = relief( normal, hR, faceDirection );').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float bordL = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ); vec3 hautV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ); // le liseré de lumière des studios : il détache le joueur du fond
  ${modele(genre, base)}
  totalEmissiveRadiance += ( 0.35 * diffuseColor.rgb + vec3( 0.040, 0.046, 0.058 ) ) * ${genre === 'yeux' ? '0.0' : genre === 'cheveux' ? '0.35' : '1.25'} * bordL * bordL * bordL * smoothstep( - 0.35, 0.55, dot( normal, hautV ) + 0.45 * abs( normal.x ) ) * faceDirection; ${genre === 'peau' && base ? 'totalEmissiveRadiance *= ( 1.0 - sansLisere ) * ( 1.0 - 0.85 * clamp( poilP, 0.0, 1.0 ) ) * ( 1.0 - 0.60 * clamp( rase, 0.0, 1.0 ) ); ' : ''}}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( roughness * brillant, 0.05, 1.0 );');
    // (24/12) la pelouse se reflétait dans l'œil : tous les yeux marron devenaient verts en match. L'œil garde la force de la lumière, pas sa couleur
    // (24/12) la pelouse et le ciel bleutaient le maillot blanc et le short noir, et verdissaient la barbe : la matière garde la force de la lumière, presque pas sa couleur (et l'image du stade bleuit les noirs : ils partent un peu plus chauds)
    if (jeu && TIENT[genre]) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 pl = vec3( 0.30, 0.59, 0.11 ); float lm = dot( outgoingLight, pl ), ld = max( dot( diffuseColor.rgb, pl ), 0.001 ); outgoingLight = mix( outgoingLight, diffuseColor.rgb * lm / ld, ${TIENT[genre]} )${genre === 'peau' || genre === 'cheveux' ? '' : ' * ( 1.0 + 0.16 * smoothstep( 0.25, 0.60, ld ) ) * mix( vec3( 1.0 ), vec3( 1.10, 1.0, 0.78 ), uStade * smoothstep( 0.25, 0.03, ld ) )'}; }\n#include <opaque_fragment>`);
    // (26/12, le jury : la lumière en match était plate) la lumière de studio des portraits suit le joueur : un côté clair, l'autre dans l'ombre, un liseré derrière ; et le blanc du maillot reste blanc
    if (jeu && genre !== 'yeux') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ float lc = dot( normal, vec3( -0.50, 0.55, 0.67 ) ), nv = saturate( dot( normal, normalize( vViewPosition ) ) ), lr = smoothstep( 0.15, 0.85, dot( normal, vec3( 0.80, 0.45, -0.38 ) ) ) * pow( 1.0 - nv, 1.6 ); outgoingLight *= mix( ${genre === 'peau' ? 'mix( vec3( 0.83, 0.77, 0.77 ), vec3( 1.10, 1.055, 1.05 ), 0.75 * smoothstep( 1.6, 4.0, vViewPosition.z ) )' : (genre === 'maillot' || genre === 'bas' ? 'vec3( 0.84, 0.825, 0.82 )' : 'vec3( 0.70, 0.67, 0.66 )')}, ${genre === 'peau' ? 'vec3( 1.34, 1.32, 1.30 )' : (genre === 'maillot' || genre === 'bas' ? 'vec3( 1.22, 1.20, 1.16 )' : 'vec3( 1.16, 1.13, 1.08 )')}, smoothstep( -0.35, 0.85, lc ) ); outgoingLight += ( diffuseColor.rgb * 0.8 + ${genre === 'peau' ? '0.12' : '0.05'} ) * lr * ${genre === 'peau' ? '2.5' : genre === 'cheveux' ? '1.8' : '1.2'}; { float bd = pow( 1.0 - nv, 3.0 ) * smoothstep( -0.30, 0.50, normal.y + 0.5 * abs( normal.x ) ) * smoothstep( 0.30, 0.05, dot( diffuseColor.rgb, vec3( 0.33 ) ) ); outgoingLight += ${genre === 'cheveux' ? 'vec3( 0.050, 0.040, 0.034 )' : 'vec3( 0.115, 0.130, 0.155 )'} * bd${genre === 'peau' && base ? ' * ( 1.0 - 0.8 * clamp( poilu, 0.0, 1.0 ) )' : ''}; ${genre === 'peau' && base ? 'outgoingLight *= mix( vec3( 1.0 ), vec3( 0.96, 0.88, 0.77 ), uStade * clamp( rase, 0.0, 1.0 ) );' : ''} } ${genre === 'peau' || genre === 'cheveux' ? '' : 'outgoingLight *= mix( vec3( 1.0 ), vec3( 1.09, 1.0, 0.86 ), smoothstep( 0.35, 0.75, diffuseColor.g ) );'}${genre === 'short' ? ' outgoingLight *= mix( vec3( 1.0 ), vec3( 0.60, 0.59, 0.57 ), uStade * smoothstep( 0.20, 0.06, diffuseColor.g ) );' : ''} }\n#include <opaque_fragment>`);
    if (genre === 'peau' && base) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix( outgoingLight, min( outgoingLight, diffuseColor.rgb * vec3( 0.50, 0.40, 0.40 ) ), levreH ); outgoingLight = mix( outgoingLight, min( outgoingLight, uPoil * 2.8 + 0.050 ), mateB ); outgoingLight = mix( outgoingLight, min( outgoingLight, diffuseColor.rgb * 1.35 + 0.012 ), 0.85 * max( clamp( rase, 0.0, 1.0 ), step( 0.5, uRase.x ) * smoothstep( 0.052, 0.060, abs( vRepos.x ) ) * smoothstep( 0.040, 0.022, length( vRepos.zy - vec2( 0.004, 0.098 ) ) ) ) ); // (jury 43 : la barbe scintillait en points blancs)\n\n#include <opaque_fragment>'); // (le velours de la peau s'y ajoutait : on borne la lumière finale)
    // (26/12, le jury : « la peau claire, crayeuse ») la lumière plafonne en douceur au-dessus de la couleur de la peau, et y garde sa teinte
    if (genre === 'peau') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{ vec3 pl = vec3( 0.30, 0.59, 0.11 ); float lp = max( dot( outgoingLight, pl ), 0.0001 ), dp = max( dot( diffuseColor.rgb, pl ), 0.001 ), clair = smoothstep( 0.10, 0.36, dp ), k = lp / dp, k0 = 0.82, kk = k > k0 ? k0 + ( k - k0 ) / ( 1.0 + ( k - k0 ) / 0.55 ) : k; vec3 tient = mix( outgoingLight * ( kk / k ), diffuseColor.rgb * kk * vec3( 1.02, 0.985, 0.95 ), 0.55 * smoothstep( 0.6, 1.3, k ) ); outgoingLight = mix( outgoingLight, tient, clair * ( 1.0 - 0.6 * smoothstep( 4.0, 12.0, vViewPosition.z ) ) ); }\n#include <opaque_fragment>');
    if (!base && genre !== 'yeux') { // l'ombre de contact des mains posées (en match, sa force reste à 0) : sur le bras ou le tissu, jamais sur la main elle-même
      CONTACT.forEach((C, i) => { s.uniforms[`uMain${i}a`] = C.de; s.uniforms[`uMain${i}b`] = C.a; });
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uMain0a, uMain0b, uMain1a, uMain1b; float sousMain( vec4 a, vec4 b ) { if ( a.w < 0.01 ) return 0.0; vec3 A = ( viewMatrix * vec4( a.xyz, 1.0 ) ).xyz, B = ( viewMatrix * vec4( b.xyz, 1.0 ) ).xyz - A, q = - vViewPosition - A; return a.w * smoothstep( 0.078, 0.018, length( q - B * clamp( dot( q, B ) / max( dot( B, B ), 1e-6 ), 0.0, 1.0 ) ) ); }')
        .replace('#include <opaque_fragment>', `{ float sm = max( sousMain( uMain0a, uMain0b ), sousMain( uMain1a, uMain1b ) )${genre === 'peau' ? ' * smoothstep( 0.735, 0.690, abs( vPose.x ) )' : ''}; outgoingLight *= 1.0 - sm * ${genre === 'peau' ? 'vec3( 0.48, 0.55, 0.55 )' : 'vec3( 0.50 )'}; }\n#include <opaque_fragment>`);
    }
    if (genre === 'yeux') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{ vec3 pl = vec3( 0.30, 0.59, 0.11 ); outgoingLight = mix( outgoingLight, diffuseColor.rgb * dot( outgoingLight, pl ) / max( dot( diffuseColor.rgb, pl ), 0.001 ), 0.85 ); float loin = smoothstep( 2.0, 5.0, vViewPosition.z ); outgoingLight = mix( outgoingLight, clamp( outgoingLight, diffuseColor.rgb * 0.85, diffuseColor.rgb * 1.25 ), 0.9 * loin ) * mix( vec3( 1.0 ), vec3( 0.60, 0.40, 0.25 ), loin * smoothstep( 0.40, 0.20, dot( diffuseColor.rgb, pl ) ) ); if ( vOeil < 0.5 ) outgoingLight = mix( outgoingLight, min( outgoingLight, diffuseColor.rgb * 1.2 ), smoothstep( 1.3, 2.7, vViewPosition.z ) ); } // (en match, les projecteurs délavaient l\'iris, et l\'image du stade le bleuissait)\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `bola-sculpte-v395:${genre}:${tete}:${base}:${visage ? 'v' : ''}${U.uVisage ? 'p' : ''}|${cle}`; return m;
}

/** La distance au bord de l'encolure (m), positive sous le tissu : la même que dans les nuanceurs (LOGO, encolure). */
function encolure(X, y, z) {
  const S = THREE.MathUtils.smoothstep, ax = Math.abs(X); if (y < 1.36) return 0.5;
  const r = (Math.hypot(ax / 0.076, (z + 0.013) / (z > -0.013 ? 0.073 : 0.063)) - 1) * 0.068, v = (1.4175 + Math.sqrt(ax * ax + 1e-5) + 0.026 * S(z, -0.013, 0.022) * Math.max(0, 1 - Math.hypot(ax, 0.003) / 0.0578) - y) / 1.414 + 0.12 * (1 - S(z, -0.040, 0.022));
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (v - r)) / 0.030)); return v + (r - v) * h - 0.0085 * h * (1 - h);
}
/**
 * (24/12) Le bas du cou tient au col : la tête tournée, il suivait le cou et perçait le maillot dans le dos. Près du col, un point de la
 * peau prend peu à peu les os du point de tissu le plus proche ; plus haut, le cou tourne comme avant.
 */
function tenirAuCol(tete, maillot) {
  const P = tete.attributes.position, I = tete.attributes.skinIndex, W = tete.attributes.skinWeight, Q = maillot.attributes.position, J = maillot.attributes.skinIndex, V = maillot.attributes.skinWeight, haut = [];
  for (let j = 0; j < Q.count; j++) if (Q.getY(j) > 1.36) haut.push(j);
  const lu = (A, i, c) => A.array[i * 4 + c], total = (A, i) => lu(A, i, 0) + lu(A, i, 1) + lu(A, i, 2) + lu(A, i, 3) || 1;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y > 1.56) continue;
    const k = THREE.MathUtils.smoothstep(encolure(x, y, z), -0.055, -0.004) * (1 - THREE.MathUtils.smoothstep(y, 1.462, 1.56)); if (k <= 0) continue;
    let pres = haut[0], d0 = 9; for (const j of haut) { const d = (Q.getX(j) - x) ** 2 + (Q.getY(j) - y) ** 2 + (Q.getZ(j) - z) ** 2; if (d < d0) { d0 = d; pres = j; } }
    const os = new Map(), a = total(W, i), b = total(V, pres), plus = (o, w) => w > 0 && os.set(o, (os.get(o) ?? 0) + w);
    for (let c = 0; c < 4; c++) { plus(lu(I, i, c), ((1 - k) * lu(W, i, c)) / a); plus(lu(J, pres, c), (k * lu(V, pres, c)) / b); }
    const L = [...os].sort((m, n) => n[1] - m[1]).slice(0, 4), somme = L.reduce((t, l) => t + l[1], 0); let reste = 255;
    for (let c = 3; c >= 0; c--) { const w = c && L[c] ? Math.round((255 * L[c][1]) / somme) : 0; I.array[i * 4 + c] = L[c]?.[0] ?? 0; W.array[i * 4 + c] = c ? w : reste; reste -= w; }
  }
}

/** La sculpture légère, chargée une fois ; à attendre avant de bâtir un joueur (elle échoue : le modèle d'avant). */
export const chargerSculpte = () => une(DOSSIER_JEU, () => Promise.all([lire(DOSSIER_JEU), lire(DOSSIER_JEU, TETE)]).then(([corps, base]) => { tenirAuCol(base.tete, corps.maillot); return Object.assign(corps, { base: animerTete(base) }); }).catch((e) => { caches.delete(DOSSIER_JEU); throw e; }));

/**
 * Les pièces du joueur, posées sur le squelette ; celles du modèle d'avant disparaissent. apparence : le personnage Bola du jeu, version
 * légère, éclairé par le stade ; sans elle, la sculpture fine d'un dossier (les essais de studio).
 */
export async function sculpterJoueur(corps, squelette, { dossier = DOSSIER_JEU, apparence = null, peau, poil = '#241812', iris = '#5a3216', kit, numero }) {
  const jeu = !!apparence, B = jeu ? reglages(apparence) : null; if (B) ({ peau, poil, iris } = B);
  const G = { ...(await (jeu ? chargerSculpte() : une(dossier, () => lire(dossier)))) }, base = G.base; delete G.base; const K = KITS[kit] ?? KITS.noirs, L = await chargerLogos(), b = L.bola[K.logo ?? kit] ?? L.bola.noirs, [uFace, uCote] = base ? [] : await Promise.all([image(`${dossier}/peau-face.png`), image(`${dossier}/peau-cote.png`)]);
  let modele = null; corps.traverse((o) => { if (o.isSkinnedMesh) { if (/body/i.test(o.name)) modele = o; o.visible = false; } });
  const u = (v) => ({ value: v }), uPeau = u(new THREE.Color(peau)), uSfl = u(logo('sfl', L.sfl)), uT = u(new THREE.Vector4(0.052, (0.052 * L.sfl.h) / L.sfl.l, 0.064, (0.064 * b.h) / b.l));
  const chair = { uPeau, uFace: u(uFace), uCote: u(uCote) }, matiereJ = (a, b, c, o) => matiere(a, b, c, { ...o, jeu });
  const T = {
    ...(!base && { tete: matiereJ('peau', PEAU, chair, { rugueux: 0.58, tete: true, douceur: 0.16 }) }), bras: matiereJ('peau', PEAU, { uPeau }, { rugueux: 0.61, douceur: 0.16 }),
    cheveux: matiereJ('cheveux', CHEVEUX, { uPoil: u(new THREE.Color(poil)) }, { rugueux: 0.62 }),
    maillot: matiereJ('maillot', MAILLOT, { cFond: u(lin(K.fond)), cRaie: u(lin(K.rayure)), cLis: u(lin(K.lisere)), cNum: u(new THREE.Color(K.num)), uSfl, uBola: u(logo('bola-' + (K.logo ?? kit), b)), uT, uNum: u(numero?.toile ?? null), uNumOn: u(numero?.toile ? 1 : 0), uNumY: u(numero?.place ?? new THREE.Vector3(1, 1, 1)) }, { rugueux: 0.80, double: true, douceur: 0.35 }),
    short: matiereJ('short', SHORT, { cFond: u(lin([38, 38, 42])), uSfl, uT }, { rugueux: 0.82, double: true, douceur: 0.35 }), bas: matiereJ('bas', BAS, { cFond: u(lin(K.fond)), cLis: u(lin(K.lisere)) }, { rugueux: 0.8, double: true }),
    crampons: matiereJ('crampons', CRAMPONS, { cFond: u(lin(K.semelle ?? [26, 26, 29])), cLis: u(lin(K.crampon ?? [232, 232, 229])), uBola: u(logo('bola-crampon-' + (K.crampon ? 'blancs' : 'noirs'), L.bola[K.crampon ? 'blancs' : 'noirs'])), uT }, { rugueux: 0.50 }),
    yeux: matiereJ('yeux', YEUX, { uIris: u(new THREE.Color(iris)) }, { rugueux: 0.12 }),
  };
  T.jambe = T.chair = T.bras;
  if (base) { // la tête de ce joueur, d'une pièce avec son cou ; bras et jambes d'un seul tenant : un appel de dessin de moins
    delete G.tete; delete G.cheveux; const H = teteBola(base, B.A), uP = u(new THREE.Color(poil)), uJoue = u(B.A.photo?.joueB ?? 0), poils = { uPoil: uP, uPeau, uJoue }, uRase = u(new THREE.Vector4(B.A.cheveux === 'chauve' ? 0 : 1, B.A.cheveux === 'degarni' ? 2 : B.A.cheveux === 'rase' ? 1 : 0, { aucune: 0, ombre: 0.42, courte: 1, pleine: 1, bouc: 1, moustache: 1 }[B.A.barbe], { pleine: -1, bouc: 1, moustache: 2 }[B.A.barbe] ?? 0)); // (w : -1 la barbe pleine, en mèches)
    for (const n of Object.keys(G)) G[n] = auGabarit(n, G[n], B.A.carrure);
    G.chair = une(`chair${Math.round(B.A.carrure * 4)}`, () => mergeGeometries([G.bras, G.jambe])); delete G.bras; delete G.jambe; Object.assign(G, H);
    const visage = corps.userData.visage = creerVisage(H.yeux.userData.oeil, H.tete); // (23/12) son visage à lui, que rendu/visage.js fait vivre
    visage.air = airDePres(apparence.photo?.forme ?? apparence); // (24/12) l'air qu'il a au calme, le même que dans « Ton joueur »
    const peint = B.A.photo ? await image(B.A.photo.image).catch(() => null) : null; // le visage peint d'après la photo
    T.tete = matiereJ('peau', PEAU_BASE, { uPeau, uPoil: uP, uRase, uJoue, ...(peint && { uVisage: u(peint), uAutreBarbe: u(B.A.photo.autreBarbe ? 1 : 0), uRasB: u(raser(B.A)) }) }, { rugueux: 0.60, base: true, douceur: 0.16, visage }); T.yeux = matiereJ('yeux', OEIL_BASE, { uIris: u(new THREE.Color(iris)) }, { rugueux: 0.10, base: true, visage });
    T.poils = matiereJ('cheveux', POIL_BASE, poils, { rugueux: 0.55, base: true, visage }); T.lunettes = matiereJ('lunettes', MONTURE, { uTeinte: u(new THREE.Color(B.A.lunettes === 'epaisses' ? 0x0c0c0e : 0x3a3631)) }, { rugueux: 0.28, base: true });
  } else G.yeux ??= une('yeux', () => globes(squelette));
  const pieces = {};
  for (const [nom, g] of Object.entries(G)) { const o = new THREE.SkinnedMesh(g, T[nom]); o.name = 'Bola_' + nom; o.castShadow = nom !== 'yeux'; o.receiveShadow = !jeu; o.frustumCulled = false; o.position.copy(modele.position); o.quaternion.copy(modele.quaternion); o.scale.copy(modele.scale); modele.parent.add(o); o.bind(squelette, modele.bindMatrix); pieces[nom] = o; }
  // sa carrure et sa tête, sur les os. (24/12) À appeler après makeRig, qui remet le squelette au repos : avant, ces réglages étaient perdus
  const bras = [], poserOs = () => squelette.bones.forEach((b) => {
    if (jeu && base && /(Left|Right)Hand$/i.test(b.name)) b.scale.setScalar(TAILLE_MAIN);
    if (jeu && base && /Head$/i.test(b.name)) { b.scale.setScalar(TAILLE_TETE); const c = new THREE.Vector4(0, -COU, 0, 0).applyMatrix4(modele.bindMatrix).applyMatrix4(squelette.boneInverses[squelette.bones.indexOf(b.parent)]); b.position.add(new THREE.Vector3(c.x, c.y, c.z)); }
    if (!jeu || !/(Left|Right)Arm$/i.test(b.name)) return;
    const bas = new THREE.Vector4(0, -EPAULE, 0, 0).applyMatrix4(modele.bindMatrix).applyMatrix4(squelette.boneInverses[squelette.bones.indexOf(b.parent)]); b.position.multiplyScalar(CARRURE * epaules(B.A.carrure)).add(new THREE.Vector3(bas.x, bas.y, bas.z));
    const main = b.children.find((o) => /ForeArm$/i.test(o.name)); if (!main) return;
    const axe = (x, y, z) => { const v = new THREE.Vector4(x, y, z, 0).applyMatrix4(modele.bindMatrix).applyMatrix4(squelette.boneInverses[squelette.bones.indexOf(b.parent)]); return new THREE.Vector3(v.x, v.y, v.z); };
    const haut = axe(0, 1, 0), avant = axe(0, 0, 1); bras.push({ b, repos: b.position.clone(), fil: main.position.clone().normalize(), haut, avant, hN: haut.clone().normalize(), aN: avant.clone().normalize() });
  });
  /** (24/12) L'omoplate : quand le bras se lève, l'épaule remonte et avance avec lui ; sans cela, le haut de la manche ressort en boule dans le dos. */
  const dir = new THREE.Vector3(), poserEpaules = () => { for (const { b, repos, fil, haut, avant, hN, aN } of bras) {
    dir.copy(fil).applyQuaternion(b.quaternion); const k = THREE.MathUtils.smoothstep(dir.dot(hN), -0.90, 0.10), a = Math.max(0, dir.dot(aN));
    b.position.copy(repos).addScaledVector(haut, 0.020 * k).addScaledVector(avant, 0.060 * a * k); } };
  Object.defineProperty(pieces, 'poserEpaules', { value: poserEpaules });
  Object.defineProperty(pieces, 'poserOs', { value: poserOs }); // hors de la liste des pièces
  return pieces;
}
function globes(sq) {
  const os = sq.bones.findIndex((b) => /Head$/i.test(b.name)), P = [], N = [], X = [];
  for (const c of [-1, 1]) { const s = new THREE.SphereGeometry(0.0145, 40, 28), a = P.length / 3, p = s.attributes.position, n = s.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + c * 0.0325, p.getY(i) + 1.6495, p.getZ(i) + 0.0925); N.push(n.getX(i), n.getY(i), n.getZ(i)); } for (const i of s.index.array) X.push(i + a); }
  const n = P.length / 3, g = new THREE.BufferGeometry(), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = os; sw[i * 4] = 1; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aOmbre', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(X); return g;
}
