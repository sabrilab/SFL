// La pelouse du match (22/12/2026, Bola : « un réalisme digne de Unreal Engine avec Fortnite […] il faut que tu rebosses les
// shaders »). Un seul plan et un seul shader pour le Stade BOLA et le city de l'hippodrome, qui fait tout ce qu'on voit au
// sol : l'herbe, les lignes, la lumière des projecteurs (ou du soleil) et les ombres des joueurs.
//
// Avant : une image de gazon de 2 048 ou 4 096 pixels (les lignes floues de près), plus trois à quatorze couches de brins par
// dessus, repeintes sur la moitié de l'écran à chaque image sans qu'on les voie depuis la caméra de la télé. Maintenant :
//   l'herbe    : une petite toile de brins couchés (peindreBrins, 512 px qui se répètent) lue à deux échelles : les brins de
//                près, les touffes de loin. Elle porte aussi le relief des brins : ils accrochent la lumière un par un ;
//                Aucune bande de tonte (Bola, 14/12 : « ça fait un truc rayé, enlève-le ») : seulement des touffes et de
//                grandes plaques, à des tailles qui ne retombent jamais ensemble, donc sans motif qui revient ;
//   les lignes : calculées (la distance au tracé), nettes à toutes les distances, la peinture un peu mangée par les brins ;
//   la lumière : chaque lampe à sa place (elle baisse vers les coins), son reflet rasant sur l'herbe, la lumière qui passe à
//                travers les brins à contre-jour ; les panneaux LED éclairent l'herbe à leur pied, blanche devant un panneau
//                blanc, et s'y reflètent un peu ;
//   les ombres : la carte des capsules (rendu/capsules.js), un canal par lampe ; à l'hippodrome, en plus, l'ombre du décor au
//                soleil, prise une fois pour toutes (ombreFixe).
// De près seulement (l'accueil, la célébration, le ralenti), des brins debout sortent du sol (couches) et cachent un peu les
// crampons.
//
// Repère du décor : x le long du terrain (± 16 m), z en travers (± 10 m), l'herbe à y = HERBE.
import * as THREE from 'three';
import { CARTE, LIRE_OMBRES } from './capsules.js';

/** La hauteur du plan d'herbe vu de loin (la pointe des brins) : la semelle s'y enfonce, comme dans une vraie pelouse. */
export const HERBE = 0.026;
/** Et vu de près, entre les brins debout : au ras de la semelle, les crampons dedans (23/12 : à 4 mm du sol, on voyait le jour dessous). */
export const PIED = 0.019, DEBOUT = 0.006;
const TL = 32, Tl = 20;

function alea(graine) { let s = graine >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** La toile des brins, qui se répète : rouge, la clarté (la racine sombre, la pointe claire) ; vert et bleu, le relief ; alpha, un bruit à plusieurs tailles. */
export function peindreBrins(n = 512, graine = 5) {
  const d = new Uint8Array(n * n * 4), r = alea(graine), m = n - 1; // (n : une puissance de deux)
  const bruit = new Float32Array(n * n);
  for (let o = 0; o < 5; o++) {
    const c = 4 << o, v = new Float32Array(c * c).map(() => r()), f = 0.62 ** o;
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * c, iy = fy | 0, w = fy - iy, sw = w * w * (3 - 2 * w), l0 = iy * c, l1 = ((iy + 1) % c) * c;
      for (let x = 0; x < n; x++) { const fx = (x / n) * c, ix = fx | 0, u = fx - ix, su = u * u * (3 - 2 * u), jx = (ix + 1) % c; bruit[y * n + x] += ((v[l0 + ix] * (1 - su) + v[l0 + jx] * su) * (1 - sw) + (v[l1 + ix] * (1 - su) + v[l1 + jx] * su) * sw) * f; }
    }
  }
  let bas = 9, haut = 0; for (const b of bruit) { if (b < bas) bas = b; if (b > haut) haut = b; }
  for (let i = 0; i < n * n; i++) { d[i * 4] = 34 + r() * 22; d[i * 4 + 1] = d[i * 4 + 2] = 128; d[i * 4 + 3] = ((bruit[i] - bas) / (haut - bas)) * 255; }
  for (let k = Math.round((n * n) / 20); k > 0; k--) {
    // un brin : une racine, un sens (surtout +y), une pointe plus claire
    let x = r() * n, y = r() * n, a = Math.PI / 2 + (r() + r() + r() - 1.5) * 1.15; const L = 9 + r() * 17, courbe = (r() - 0.5) * 0.09, pointe = 118 + r() * r() * 137, large = 0.9 + r() * 0.9, ny = (r() - 0.5) * 70;
    for (let t = 0; t < L; t++, a += courbe) {
      const u = t / L, c = Math.cos(a), s = Math.sin(a), l = large * (1 - u * 0.75), g = 48 + (pointe - 48) * Math.sqrt(u);
      for (let o = -1; o <= 1; o++) {
        if (Math.abs(o) > l + 0.35) continue;
        const i = ((((y + c * o) | 0) & m) * n + (((x - s * o) | 0) & m)) * 4;
        d[i] = g * (1 - 0.16 * Math.abs(o)); d[i + 1] = 128 + c * 58 * u - s * (o * 42 + ny); d[i + 2] = 128 + s * 58 * u + c * (o * 42 + ny);
      }
      x += c; y += s;
    }
  }
  let somme = 0; for (let i = 0; i < d.length; i += 4) somme += d[i];
  return { pixels: d, n, clarte: somme / (n * n) / 255 };
}

const VERT = `varying vec3 vPos;
#ifdef COUCHES
attribute float aCouche; varying float vCouche;
#endif
void main() {
  vec4 q = vec4( position, 1.0 );
#ifdef COUCHES
  q.y += aCouche * HAUT; vCouche = aCouche;
#endif
  q = modelMatrix * q; vPos = q.xyz; gl_Position = projectionMatrix * viewMatrix * q;
}`;

// l'ombre qui déborde du terrain, sur le sol d'à côté (autour) : du noir transparent, effacé au bord de la carte des capsules
const FRAG_AUTOUR = `varying vec3 vPos;
${LIRE_OMBRES}
void main() {
  vec2 a = abs( vPos.xz ), reste = vec2( ${(CARTE.x / 2).toFixed(1)}, ${(CARTE.z / 2).toFixed(1)} ) - a;
  float o = ( 1.0 - ombresAu( vPos.xz ).r ) * smoothstep( 0.0, 0.5, min( reste.x, reste.y ) ) * 0.62; if ( o < 0.01 ) discard;
  gl_FragColor = vec4( 0.0, 0.0, 0.0, o );
}`;

const FRAG = `varying vec3 vPos;
uniform vec4 uLampes[ NB ]; uniform vec3 uEclats[ NB ]; uniform vec3 uCiel; uniform vec3 uClair; uniform vec3 uSombre; uniform vec4 uBrume;
uniform sampler2D tBrins; uniform float uMoyen; uniform float uUsure; uniform vec3 uUse;
${LIRE_OMBRES}
#ifdef FIXE
uniform sampler2D tFixe;
#endif
#ifdef LOGO
uniform sampler2D tLogo; uniform vec2 uLogo;
#endif
#ifdef PANNEAUX
uniform sampler2D tPans[ 4 ]; uniform vec4 uPans[ 4 ];
// un panneau LED au pied du terrain : sa couleur moyenne en face de s (le long du bord), étalée sur e mètres
vec3 pan( int i, float s, float e ) {
  vec4 q = uPans[ i ]; float niveau = log2( max( 1.0, e * q.z ) ); vec2 uv = vec2( s * q.x + q.y, 0.5 );
  vec3 c = i == 0 ? textureLod( tPans[ 0 ], uv, niveau ).rgb : i == 1 ? textureLod( tPans[ 1 ], uv, niveau ).rgb : i == 2 ? textureLod( tPans[ 2 ], uv, niveau ).rgb : textureLod( tPans[ 3 ], uv, niveau ).rgb;
  return c * q.w;
}
#endif
#ifdef COUCHES
varying float vCouche;
float hasard( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
#endif
// la part d'un trait de demi-largeur l à la distance d de son axe, f : la taille du pixel au sol
float trait( float d, float l, float f ) { return smoothstep( - f, f, d + l ) - smoothstep( - f, f, d - l ); }
void main() {
  vec2 p = vPos.xz, a = abs( p );
  vec3 V = cameraPosition - vPos; float loin = length( V ); V /= loin;
  // l'herbe, de près et de loin
  vec2 q2 = mat2( 0.8, -0.6, 0.6, 0.8 ) * p * 0.151;
  vec4 brin = texture2D( tBrins, p * 1.12 ), touffe = texture2D( tBrins, q2 ), plaque = texture2D( tBrins, p.yx * 0.031 + 0.37 );
#ifdef COUCHES
  // les brins debout : une cellule de neuf millimètres par brin, plus fin en montant ; des rangs brouillés (jamais une trame),
  // et dès qu'un brin devient plus petit qu'un pixel, il se couche : il ne reste que la toile, qui ne fourmille pas
  { vec2 c = ( p + ( touffe.gb - 0.5 ) * 0.045 ) * 110.0, ic = floor( c ), fc = fract( c ) - 0.5; float fin = 1.0 - smoothstep( 0.45, 1.25, max( length( dFdx( p ) ), length( dFdy( p ) ) ) * 110.0 );
    float h = ( 0.45 + 0.55 * hasard( ic ) ) * fin; vec2 o = vec2( hasard( ic + 3.1 ), hasard( ic + 7.7 ) ) - 0.5;
    if ( vCouche > h || length( fc - o * ( 0.35 + 0.5 * vCouche ) ) > 0.42 * ( 1.0 - 0.8 * vCouche / h ) ) discard;
    brin.r = uMoyen + ( vCouche - 0.35 ) * ( 0.3 + 0.45 * fin ); brin.gb = o * 0.6 + 0.5; }
#endif
  float pres = 1.0 - smoothstep( 3.0, 15.0, loin ); // de loin, les brins se fondent : il reste les touffes et les plaques
  float clair = ( brin.r - uMoyen ) * ( 0.55 + 0.75 * pres ) + ( touffe.a - 0.5 ) * 0.42 + ( touffe.r - uMoyen ) * 0.3 + ( plaque.a - 0.5 ) * 0.34;
  vec3 N = normalize( vec3( ( brin.g - 0.502 ) * 1.5, 1.0, ( brin.b - 0.502 ) * 1.5 ) );
  vec3 herbe = mix( uSombre, uClair, clamp( 0.5 + clair, 0.0, 1.25 ) );
  herbe = mix( herbe, vec3( dot( herbe, vec3( 0.4 ) ) ) * uUse, uUsure * smoothstep( 0.35, 0.95, touffe.a * 0.6 + plaque.a * 0.5 + 0.5 * exp( - dot( p, p ) * 0.12 ) + 0.6 * exp( - dot( vec2( a.x - 13.6, p.y ), vec2( a.x - 13.6, p.y ) ) * 0.3 ) ) );
  // les lignes : le cadre, la médiane, le rond, les deux arcs, puis les points
  float r = length( p ), q = length( vec2( a.x - 15.0, p.y ) );
  float d = min( min( abs( max( a.x - 15.0, a.y - 9.0 ) ), max( a.x, a.y - 9.0 ) ), min( abs( r - 3.0 ), a.x < 15.0 ? abs( q - 6.0 ) : 9.0 ) );
  float f = fwidth( d ) * 0.75 + 0.004; f = min( f, 0.4 );
  float mange = ( brin.r - uMoyen ) * 0.024;
  float ligne = 0.0, rp = min( r - 0.14, length( vec2( a.x - 9.0, p.y ) ) - 0.12 ), frp = min( fwidth( rp ) * 0.75 + 0.004, 0.4 );
  if ( d < 0.07 + f || rp < 0.03 + frp ) { // (25/12 : la peinture ne se calcule que là où il y en a ; l'herbe seule, c'est presque tout l'écran)
    ligne = max( min( 1.0, trait( d + mange, 0.047, f ) * 1.1 ), 1.0 - smoothstep( - frp, frp, rp + mange ) );
    ligne *= 0.9 - 0.16 * uUsure - 0.22 * clamp( uMoyen - brin.r, 0.0, 0.4 ) * 2.5;
  }
#ifdef LOGO
  if ( r < 2.3 ) { vec2 l = p / uLogo; ligne = max( ligne, texture2D( tLogo, vec2( l.x, - l.y ) + 0.5 ).a * 0.3 * step( max( abs( l.x ), abs( l.y ) ), 0.5 ) ); }
#endif
  vec3 fond = mix( herbe, vec3( 0.6, 0.63, 0.59 ), ligne );
  // la lumière
  vec4 ombre = ombresAu( p );
#ifdef FIXE
  ombre.r = min( ombre.r, texture2D( tFixe, vec2( p.x, - p.y ) / vec2( ${CARTE.x.toFixed(1)}, ${CARTE.z.toFixed(1)} ) + 0.5 ).r ); // (vue de dessus, la carte a son haut du côté de z < 0)
#endif
  float bord = min( ${(TL / 2).toFixed(1)} - a.x, ${(Tl / 2).toFixed(1)} - a.y );
  vec3 lum = uCiel * mix( 0.62, 1.0, smoothstep( 0.0, 0.7, bord ) ), eclat = vec3( 0.0 ); float nv = dot( N, V );
  for ( int i = 0; i < NB; i ++ ) {
#ifdef SOLEIL
    vec3 L = uLampes[ i ].xyz, e = uEclats[ i ] * ( i == 0 ? ombre.r : i == 1 ? ombre.g : i == 2 ? ombre.b : ombre.a ); // (que des directions, déjà à un)
#else
    vec4 l = uLampes[ i ]; vec3 L = l.w > 0.5 ? l.xyz - vPos : l.xyz; float d2 = 1.0 / dot( L, L ); L *= sqrt( d2 );
    vec3 e = uEclats[ i ] * ( ( l.w > 0.5 ? d2 : 1.0 ) * ( i == 0 ? ombre.r : i == 1 ? ombre.g : i == 2 ? ombre.b : ombre.a ) );
#endif
    // (25/12 : la bissectrice h ne se calcule plus : |l + v|² = 2 + 2 l·v, n·h = (n·l + n·v) / |l + v|, v·h = (1 + l·v) / |l + v|)
    float nl = dot( N, L ), lv = dot( V, L ), vl = max( 0.0, - lv ), ih = inversesqrt( max( 1e-6, 2.0 + 2.0 * lv ) );
    lum += e * ( max( 0.0, nl + 0.18 ) * ${(1 / 1.18).toFixed(6)} + 0.4 * vl * vl * ( 1.0 - ligne ) );
    float hh = max( 0.0, ( nl + nv ) * ih ), vh = 1.0 - ( 1.0 + lv ) * ih, v2 = vh * vh; hh *= hh; hh *= hh; hh *= hh;
    eclat += e * hh * hh * ( 0.022 + 0.32 * v2 * v2 * vh );
  }
  vec3 c = fond * lum + eclat * ( 0.55 + 0.9 * brin.r ) * ( 1.0 - 0.5 * ligne );
#ifdef PANNEAUX
  { // la lueur des panneaux LED (la part d'un ruban de 95 cm vue par l'herbe à la distance u), et leur reflet rasant
    vec4 u = vec4( ${(Tl / 2).toFixed(1)} + p.y, ${(Tl / 2).toFixed(1)} - p.y, ${(TL / 2).toFixed(1)} + p.x, ${(TL / 2).toFixed(1)} - p.x );
    for ( int i = 0; i < 4; i ++ ) { float e = i == 0 ? u.x : i == 1 ? u.y : i == 2 ? u.z : u.w; if ( e < 4.5 ) c += fond * pan( i, i < 2 ? p.x : p.y, 0.7 + e * 1.5 ) * 0.5 * ( 1.0 - e * inversesqrt( e * e + 0.9 ) ); }
    vec3 R = vec3( - V.x + ( brin.g - 0.5 ) * 0.5, V.y, - V.z + ( brin.b - 0.5 ) * 0.5 ); float ty = R.z > 0.0 ? u.y / R.z : u.x / max( 1e-3, - R.z ), y = ty * R.y;
    if ( y < 1.3 ) c += pan( R.z > 0.0 ? 1 : 0, p.x + R.x * ty, 0.5 + ty * 0.35 ) * ( 1.0 - smoothstep( 0.45, 1.3, y ) ) * ( 0.012 + 0.22 * pow( 1.0 - V.y, 5.0 ) ) * ( 0.5 + brin.r );
  }
#endif
  // les brins vus à plat : on ne voit plus que leurs pointes, plus claires et plus pâles
  float plat = 1.0 - V.y; plat *= plat; plat *= plat; c = mix( c, vec3( dot( c, vec3( 0.3, 0.6, 0.1 ) ) ) * vec3( 1.02, 1.12, 0.92 ), 0.35 * plat * ( 1.0 - ligne ) );
  c = mix( c, uBrume.rgb, 1.0 - exp( - loin * uBrume.w ) );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Les poteaux et les barres des deux buts, pour leurs ombres (rendu/capsules.js, fixes) : 3 × 2 m, à x = ± 15. */
export const POTEAUX = [-15, 15].flatMap((x) => [[x, 0, -1.5, 0.05, x, 2, -1.5, 0.05], [x, 0, 1.5, 0.05, x, 2, 1.5, 0.05], [x, 2, -1.5, 0.05, x, 2, 1.5, 0.05]]);

/** Les teintes de l'herbe (linéaires), du creux à la pointe, et ce qu'elle devient où l'on joue le plus. */
export const HERBES = {
  synthetique: { sombre: [0.03, 0.105, 0.028], clair: [0.105, 0.27, 0.07], use: [0.98, 1.3, 0.78] }, // le city : un vert franc, un peu bleu ; usé, il pâlit
  stade: { sombre: [0.034, 0.112, 0.026], clair: [0.118, 0.285, 0.066], use: [1.3, 1.12, 0.62] }, // le Stade BOLA : plus vif, plus jaune ; usé, il jaunit
};

/**
 * Un sol plat en carreaux de deux mètres environ : X et Z, ses bords et ceux du trou (une liste croissante chacun) ; trou : ce qu'on n'y met pas.
 * (25/12 : le terrain tenait en deux grands triangles. Quand un de ses coins arrivait pile à la hauteur de la caméra, une image sortait avec
 * l'herbe étirée sur tout l'écran, devant les joueurs. Un petit carreau dans ce cas est sous le cadre : on ne le voit pas.)
 */
export function carreaux(X, Z, trou = null) {
  const pas = (L) => L.slice(1).flatMap((b, i) => { const a = L[i], n = Math.max(1, Math.round((b - a) / 2)); return Array.from({ length: n }, (_, k) => a + ((b - a) * (k + 1)) / n); });
  const x = [X[0], ...pas(X)], z = [Z[0], ...pas(Z)], pos = [], nor = [], uv = [], index = [], n = z.length;
  for (const a of x) for (const b of z) { pos.push(a, 0, b); nor.push(0, 1, 0); uv.push((a - X[0]) / (X.at(-1) - X[0]), 1 - (b - Z[0]) / (Z.at(-1) - Z[0])); }
  for (let i = 0; i + 1 < x.length; i++) for (let k = 0; k + 1 < n; k++) { const q = i * n + k; if (!trou?.((x[i] + x[i + 1]) / 2, (z[k] + z[k + 1]) / 2)) index.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
}

/** L'éclat à donner à des lampes posées en `places` pour que le centre du terrain reçoive `total` (une couleur linéaire). */
export function eclatsPour(places, total) {
  let s = 0; for (const [x, y, z] of places) { const d2 = x * x + y * y + z * z; s += y / (d2 * Math.sqrt(d2)); }
  return places.map(() => total.map((c) => c / s));
}

/**
 * La pelouse. lampes : comme rendu/capsules.js ; eclats : leur lumière (linéaire) ; ciel : la lumière d'en haut, sans ombre ;
 * ombres : l'uniforme de la carte des capsules ; fixe : l'ombre du décor (ombreFixe) ; panneaux : { textures: 4 uniformes,
 * reperes: 4 Vector4 (u = s × x + y, pixels par mètre, clarté) }, nord, sud, ouest, est ; logo : une toile (le rond central) ;
 * couches : les brins debout, de près ; autour : la hauteur du sol d'à côté, où les ombres débordent (null : une salle fermée
 * par ses panneaux). Rend { groupe, sol, brins, uniformes, regarder(camera), liberer }.
 */
export function creerPelouse({ lampes, eclats, ciel, ombres, fixe = null, panneaux = null, logo = null, teinte = 'stade', usure = 0, brume = [0, 0, 0, 0], couches = 5, autour = null, anisotropie = 8, brins = 512 }) {
  const B = peindreBrins(brins), tBrins = new THREE.DataTexture(B.pixels, B.n, B.n, THREE.RGBAFormat);
  Object.assign(tBrins, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: anisotropie, needsUpdate: true, name: 'pelouse_brins' });
  const T = HERBES[teinte] ?? HERBES.stade;
  const uniformes = {
    uLampes: { value: lampes.map((l) => new THREE.Vector4(...l)) }, uEclats: { value: eclats.map((e) => new THREE.Vector3(...e)) }, uCiel: { value: new THREE.Vector3(...ciel) },
    uClair: { value: new THREE.Vector3(...T.clair) }, uSombre: { value: new THREE.Vector3(...T.sombre) }, uBrume: { value: new THREE.Vector4(...brume) },
    tBrins: { value: tBrins }, uMoyen: { value: B.clarte }, uUsure: { value: usure }, uUse: { value: new THREE.Vector3(...T.use) }, tOmbres: ombres,
  };
  const defines = { NB: lampes.length };
  if (lampes.every((l) => !l[3])) { defines.SOLEIL = 1; for (const l of uniformes.uLampes.value) l.normalize(); } // (w vaut 0)
  if (fixe) { defines.FIXE = 1; uniformes.tFixe = fixe; }
  // le marquage du rond central (une toile ou une image, blanche sur transparent), 4,2 m de large
  uniformes.tLogo = { value: null }; uniformes.uLogo = { value: new THREE.Vector2(1, 1) };
  function poserLogo(src) {
    uniformes.tLogo.value?.dispose(); uniformes.tLogo.value = null;
    if (!src) { uniformes.uLogo.value.set(1e6, 1e6); return; }
    const t = new THREE.Texture(src); Object.assign(t, { colorSpace: THREE.NoColorSpace, anisotropy: anisotropie, needsUpdate: true });
    uniformes.tLogo.value = t; uniformes.uLogo.value.set(4.2, (4.2 * src.height) / src.width);
  }
  if (logo) { defines.LOGO = 1; poserLogo(logo); }
  if (panneaux) { defines.PANNEAUX = 1; uniformes.tPans = { value: panneaux.textures }; uniformes.uPans = { value: panneaux.reperes }; }
  const matiere = (plus = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uniformes, defines: { ...defines, ...plus }, fog: false });
  const groupe = new THREE.Group(); groupe.name = 'pelouse';
  const plan = carreaux([-TL / 2, TL / 2], [-Tl / 2, Tl / 2]);
  const sol = new THREE.Mesh(plan, matiere()); sol.name = 'plan_sol'; sol.position.y = HERBE; groupe.add(sol);
  let debout = null;
  if (couches > 0) {
    const g = new THREE.InstancedBufferGeometry(); g.index = plan.index; g.setAttribute('position', plan.attributes.position); g.instanceCount = couches;
    g.setAttribute('aCouche', new THREE.InstancedBufferAttribute(new Float32Array(couches).map((_, i) => (i + 1) / couches), 1));
    debout = new THREE.Mesh(g, matiere({ COUCHES: 1, HAUT: '0.036' })); debout.name = 'gazon_fibres'; debout.frustumCulled = false; debout.visible = false; debout.position.y = DEBOUT; groupe.add(debout);
  }
  let cadre = null;
  if (autour !== null) {
    const bords = (c, t) => [-c / 2, -t / 2, t / 2, c / 2];
    cadre = new THREE.Mesh(carreaux(bords(CARTE.x, TL), bords(CARTE.z, Tl), (x, z) => Math.abs(x) < TL / 2 && Math.abs(z) < Tl / 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_AUTOUR, uniforms: { tOmbres: ombres }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 }));
    cadre.position.y = autour; cadre.name = 'ombres_autour'; cadre.renderOrder = 1; groupe.add(cadre);
  }
  return {
    groupe, sol, brins: debout, uniformes, poserLogo,
    /** Les brins debout ne servent qu'à une caméra au ras du terrain ; le plan d'herbe descend alors à leur pied. */
    regarder(camera) {
      const y = camera.matrixWorld.elements[13], pres = !!debout && (debout.visible ? y < 2.7 : y < 2.4);
      if (debout) debout.visible = pres;
      sol.position.y = pres ? PIED : HERBE;
    },
    /** La hauteur du plan d'herbe à cette image : ce qui s'y couche (les ombres de contact) se pose juste dessus. */
    get hauteur() { return sol.position.y; },
    liberer() { plan.dispose(); debout?.geometry.dispose(); cadre?.geometry.dispose(); cadre?.material.dispose(); tBrins.dispose(); uniformes.tLogo.value?.dispose(); for (const m of [sol.material, debout?.material]) m?.dispose(); },
  };
}

/**
 * L'ombre du décor sur la pelouse (mâts, barrière, buts), prise une fois : la scène au soleil vue de dessus, sur un plan qui ne
 * garde que l'ombre. A appeler quand la carte d'ombre du soleil est prête (le décor seul, sans les joueurs). Rend une texture (blanc : le soleil passe).
 */
export function ombreFixe(renderer, scene, soleil, px = 1536) {
  // (25/12 : un octet par point, on n'en lit que le rouge : 3,5 Mo au lieu de 14)
  const cible = new THREE.WebGLRenderTarget(px, Math.round((px * CARTE.z) / CARTE.x), { format: THREE.RedFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  cible.texture.name = 'ombre_decor'; cible.texture.anisotropy = 4;
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(CARTE.x, CARTE.z).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false }));
  plan.position.y = HERBE; plan.receiveShadow = true;
  // (le plan en blanc sous le soleil seul : la clarté rendue est la part de soleil ; on la ramène à 1 en pleine lumière)
  const cam = new THREE.OrthographicCamera(-CARTE.x / 2, CARTE.x / 2, CARTE.z / 2, -CARTE.z / 2, 0.01, 4); cam.position.set(0, HERBE + 2, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.layers.set(5); plan.layers.set(5);
  const autres = [], fond = scene.background, env = scene.environment, brume = scene.fog, couleur = soleil.color.clone(), force = soleil.intensity, ton = renderer.toneMapping;
  scene.traverse((o) => { if (o.isLight && o !== soleil) { autres.push([o, o.intensity]); o.intensity = 0; } });
  const n = new THREE.Vector3().subVectors(soleil.position, soleil.target.position).normalize().y;
  soleil.color.set(0xffffff); soleil.intensity = Math.PI / Math.max(0.05, n); scene.background = null; scene.environment = null; scene.fog = null; renderer.toneMapping = THREE.NoToneMapping;
  scene.add(plan); soleil.layers.enable(5);
  const avant = renderer.getRenderTarget(); renderer.setRenderTarget(cible); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(avant);
  soleil.layers.disable(5); plan.removeFromParent(); plan.geometry.dispose(); plan.material.dispose();
  soleil.color.copy(couleur); soleil.intensity = force; for (const [o, i] of autres) o.intensity = i; scene.background = fond; scene.environment = env; scene.fog = brume; renderer.toneMapping = ton;
  return cible.texture;
}
