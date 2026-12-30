// Le parquet et le sable (29/12/2026, Bola : « une map en salle de futsal, une map de beach soccer »). Les deux sols des lieux nouveaux, faits
// comme la pelouse (rendu/pelouse.js) : un plan, un shader, les lignes calculées, l'ombre des joueurs lue dans la carte des capsules
// (rendu/capsules.js). Ils rendent la même chose qu'elle, le jeu ne sait pas sur quoi il joue.
//
//   le parquet : des lames vernies (une toile peinte ici, à la bonne échelle : 8 cm de large, 1,83 m de long), la surface de réparation et le rond
//                teintés plus foncé, le tour peint en noir ; et surtout le vernis : la salle s'y reflète (les rampes du plafond, les verrières, la
//                rambarde, les murs), calculée d'après ses vraies mesures, sans rien dessiner deux fois. Les joueurs aussi : leur reflet est une
//                ombre de plus sur la carte des capsules, celle que ferait la caméra vue sous le sol (capsules.js, w = -1) ;
//   le sable :   des creux et des bosses de pas (une toile de relief, lue à deux échelles qui ne retombent jamais ensemble), éclairés par un soleil
//                bas ; des lignes en ruban bleu, comme sur un vrai terrain de beach soccer, mangées par le sable ; mouillé et sombre au bord de l'eau.
//
// Repère du décor : x le long du terrain (lignes à ± 15 m), z en travers (± 9 m).
import * as THREE from 'three';
import { CARTE, LIRE_OMBRES } from './capsules.js';
import { carreaux } from './pelouse.js';
import { creerTracesSable } from './sable-traces.js';

/** La hauteur du parquet (la semelle à plat dessus), et celle du sable : le pied s'y enfonce de quatre centimètres et demi (29/12, « Réalisme, sable » : un centimètre, il courait dessus comme sur une moquette). */
export const PARQUET = 0.019, SABLE = 0.046;

function alea(graine) { let s = graine >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
/** Un bruit qui se répète, w × h cases étirées sur n × m points. */
function bruit(n, m, w, h, r, out, f) {
  const v = new Float32Array(w * h).map(() => r());
  for (let y = 0; y < m; y++) {
    const fy = (y / m) * h, iy = fy | 0, b = fy - iy, sb = b * b * (3 - 2 * b), l0 = iy * w, l1 = ((iy + 1) % h) * w;
    for (let x = 0; x < n; x++) { const fx = (x / n) * w, ix = fx | 0, u = fx - ix, su = u * u * (3 - 2 * u), jx = (ix + 1) % w; out[y * n + x] += ((v[l0 + ix] * (1 - su) + v[l0 + jx] * su) * (1 - sb) + (v[l1 + ix] * (1 - su) + v[l1 + jx] * su) * sb) * f; }
  }
}
const poser = (t, nom, aniso) => Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: aniso, needsUpdate: true, name: nom });

const VERT = `varying vec3 vPos;
void main() { vec4 q = modelMatrix * vec4( position, 1.0 ); vPos = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`;
const LIGNES = `
float trait( float d, float l, float f ) { return smoothstep( - f, f, d + l ) - smoothstep( - f, f, d - l ); }
// les lignes du terrain (celles de la pelouse) : le cadre, la médiane, le rond, les deux arcs, puis les points ; mange : ce que le sol en reprend
float lignes( vec2 p, vec2 a, float r, float mange, float l ) {
  float q = length( vec2( a.x - 15.0, p.y ) );
  float d = min( min( abs( max( a.x - 15.0, a.y - 9.0 ) ), max( a.x, a.y - 9.0 ) ), min( abs( r - 3.0 ), a.x < 15.0 ? abs( q - 6.0 ) : 9.0 ) );
  float f = min( fwidth( d ) * 0.75 + 0.003, 0.4 ), rp = min( r - 0.14, length( vec2( a.x - 9.0, p.y ) ) - 0.12 ), g = min( fwidth( rp ) * 0.75 + 0.003, 0.4 );
  return max( min( 1.0, trait( d + mange, l, f ) * 1.1 ), 1.0 - smoothstep( - g, g, rp + mange ) );
}`;
const FIN = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ──────────────────────────────────────────────── le parquet ────────────────────────────────────────────────

/** Les lames, vues de dessus : 40 rangs de 8,3 cm (z) sur 7,32 m (x), en quinconce. Rouge, la teinte ; vert, le joint ; bleu, la lame qui penche un peu ; alpha, le veinage. */
function peindreLames(n = 512, m = 1024, graine = 11) {
  const r = alea(graine), veine = new Float32Array(n * m), fil = new Float32Array(n * m), d = new Uint8Array(n * m * 4), RANGS = 40, LONG = 4;
  bruit(n, m, 6, 170, r, veine, 0.55); bruit(n, m, 14, 420, r, fil, 0.6); bruit(n, m, 40, 512, r, fil, 0.4); bruit(n, m, 9, 60, r, veine, 0.45);
  const lames = Array.from({ length: RANGS }, () => ({ d: r() * 4, L: Array.from({ length: LONG }, () => [r(), r(), r()]) }));
  for (let y = 0; y < m; y++) {
    const rang = Math.floor((y / m) * RANGS), dz = ((y / m) * RANGS) % 1, R = lames[rang];
    for (let x = 0; x < n; x++) {
      const u = (x / n) * LONG + R.d, k = Math.floor(u) % LONG, du = u % 1, [t, p, v] = R.L[k], i = y * n + x, e = i * 4;
      const jz = Math.min(dz, 1 - dz) * 0.083, jx = Math.min(du, 1 - du) * 1.83, joint = Math.max(0, 1 - Math.min(jz / 0.0032, jx / 0.008));
      const j = (y + Math.floor(v * m)) % m, g = veine[j * n + x], q = fil[j * n + x];
      d[e] = 255 * Math.min(1, Math.max(0, 0.18 + 0.46 * t + 0.34 * (g - 0.2))); d[e + 1] = 255 * joint; d[e + 2] = 255 * p; d[e + 3] = 255 * Math.min(1, Math.max(0, q * 0.65 + g * 0.35));
    }
  }
  return { d, n, m };
}

const FRAG_PARQUET = `varying vec3 vPos;
uniform vec4 uLampes[ NB ]; uniform vec3 uEclats[ NB ]; uniform vec3 uCiel; uniform sampler2D tLames; uniform vec4 uSalle; uniform float uPlafond; uniform float uVernis;
${LIRE_OMBRES}
uniform sampler2D tLogo; uniform vec2 uLogo;
${LIGNES}
float dans( float d, float l, float f ) { return smoothstep( l + f, l - f, d ); }
// la salle, telle que le vernis la renvoie : du point P, dans la direction R ; b : le flou par mètre
vec3 salle( vec3 P, vec3 R, float b ) {
  vec3 i = 1.0 / ( R + vec3( 1e-5 ) ), s = sign( R );
  float tx = ( ( s.x > 0.0 ? uSalle.y : uSalle.x ) - P.x ) * i.x, tz = ( ( s.z > 0.0 ? uSalle.w : uSalle.z ) - P.z ) * i.z, ty = uPlafond * i.y, t = min( min( tx, tz ), ty ), f = 0.05 + b * t;
  vec3 Q = P + R * t, c;
  if ( t == ty ) { // le plafond et ses rampes de lumière, tous les six mètres
    c = vec3( 0.2, 0.205, 0.215 ) + vec3( 1.0, 0.97, 0.92 ) * ( 7.0 * dans( abs( mod( Q.z, 6.0 ) - 3.0 ), 0.2, f ) * 0.2 / ( 0.2 + f ) * dans( abs( Q.x ), 20.0, f ) );
  } else if ( t == tz ) { // les grands côtés : la tribune, puis la verrière en face ; le mur derrière la caméra
    float v = dans( abs( Q.y - 8.55 ), 1.55, f ) * dans( abs( mod( Q.x + 2.0, 4.0 ) - 2.0 ), 1.72, f + 0.02 ) * dans( abs( Q.x ), 22.0, f );
    c = mix( vec3( 0.4, 0.395, 0.38 ), vec3( 1.55, 1.7, 1.9 ), s.z > 0.0 ? v : v * 0.8 );
    c = mix( c, s.z > 0.0 ? vec3( 0.05 ) : vec3( 0.16, 0.11, 0.07 ), dans( Q.y, s.z > 0.0 ? 5.4 : 3.0, f ) );
  } else { // les bouts : le bois en bas, le grand panneau noir, le mur clair
    c = mix( vec3( 0.38, 0.375, 0.36 ), vec3( 0.26, 0.17, 0.1 ), dans( Q.y, 3.2, f ) );
    c = mix( c, vec3( 0.07 ), dans( abs( Q.y - 6.5 ), 2.6, f ) * dans( abs( Q.z ), 6.5, f ) );
  }
  // (30/12) l'angle de deux murs se fond, plus sombre, comme un vrai coin : net, il traçait au sol une couture en dents de scie, une dent par lame
  if ( t != ty ) c = mix( vec3( 0.13, 0.125, 0.115 ), c, smoothstep( 0.0, 1.6 + 5.0 * f, t == tz ? abs( ( s.x > 0.0 ? uSalle.y : uSalle.x ) - Q.x ) : abs( ( s.z > 0.0 ? uSalle.w : uSalle.z ) - Q.z ) ) );
  // la rambarde, d'abord : noire, son arête blanche
  vec2 k = ( s.xz * vec2( 16.0, 10.0 ) - P.xz ) * i.xz; float tb = min( k.x, k.y );
  if ( tb > 0.0 && abs( P.x ) < 16.0 && abs( P.z ) < 10.0 ) { float y = tb * R.y, g = 0.015 + b * tb; c = mix( c, mix( vec3( 0.022 ), vec3( 0.62 ), smoothstep( 0.95 - g, 0.95 + g, y ) ), dans( y, 1.0, g ) ); }
  return c;
}
void main() {
  vec2 p = vPos.xz, a = abs( p ); float r = length( p );
  vec3 V = cameraPosition - vPos; float loin = length( V ); V /= loin;
  vec4 lame = texture2D( tLames, p / vec2( 7.32, 3.32 ) ), autre = texture2D( tLames, p.yx / vec2( 31.0, 47.0 ) + 0.31 );
  float ton = lame.r + ( autre.a - 0.5 ) * 0.22;
  // le bois : du miel au blond ; la surface de réparation et le rond, teintés noyer ; hors des lignes, peint en noir
  vec3 bois = mix( vec3( 0.3, 0.155, 0.062 ), vec3( 0.64, 0.4, 0.195 ), clamp( ton, 0.0, 1.0 ) ) * ( 0.82 + 0.3 * lame.a );
  float dehors = max( a.x - 15.0, a.y - 9.0 ), q = length( vec2( a.x - 15.0, p.y ) ), fz = fwidth( q ) + 0.004, fr = fwidth( r ) + 0.004, fd = fwidth( dehors ) + 0.004;
  float teint = max( dans( q, 6.0, fz ) * step( a.x, 15.0 ), dans( r, 3.0, fr ) );
  bois = mix( bois, bois * vec3( 0.4, 0.33, 0.29 ), teint );
  float peint = smoothstep( - fd, fd, dehors ) * ( 1.0 - smoothstep( - fd, fd, max( a.x - 19.5, a.y - 12.2 ) ) );
  bois = mix( bois, vec3( 0.03, 0.031, 0.034 ) * ( 0.8 + 0.4 * lame.r ), peint );
  bois *= 1.0 - lame.g * 0.55;
  float ligne = lignes( p, a, r, 0.0, 0.043 ), vernis = uVernis * ( 0.8 + 0.4 * lame.b ) * ( 1.0 - 0.35 * peint );
  if ( r < 2.3 ) { vec2 l = p / uLogo; ligne = max( ligne, texture2D( tLogo, vec2( l.x, - l.y ) + 0.5 ).a * 0.92 * step( max( abs( l.x ), abs( l.y ) ), 0.5 ) ); }
  vec3 fond = mix( bois, vec3( 0.74, 0.735, 0.71 ) * ( 0.9 + 0.1 * lame.a ), ligne );
  // la lumière : trois lampes larges et douces (la quatrième place de la carte est le reflet des joueurs)
  vec4 ombre = ombresAu( p ); float bord = max( a.x - 16.0, a.y - 10.0 ), pied = smoothstep( 0.0, 0.8, abs( bord ) );
  vec3 lum = uCiel * mix( 0.6, 1.0, pied ), eclat = vec3( 0.0 );
  for ( int i = 0; i < NB; i ++ ) {
    vec3 L = uLampes[ i ].xyz - vPos; float d2 = 1.0 / dot( L, L ); L *= sqrt( d2 );
    vec3 e = uEclats[ i ] * d2 * ( i == 0 ? ombre.r : i == 1 ? ombre.g : ombre.b ); lum += e * L.y;
  }
  lum *= mix( 1.0, 0.72, smoothstep( 14.0, 26.0, r ) );
  // le vernis : chaque lame penche d'un rien, le reflet se casse d'une lame à l'autre et se floute de loin
  float pres = 1.0 - smoothstep( 14.0, 34.0, loin ), nv = V.y, F = 0.055 + 0.8 * pow( 1.0 - nv, 4.0 );
  vec3 N = normalize( vec3( ( lame.a - 0.5 ) * 0.012, 1.0, ( ( lame.b - 0.5 ) * 0.03 + ( autre.r - 0.5 ) * 0.02 ) * ( 0.35 + 0.65 * pres ) ) ), R = reflect( - V, N ); R.y = max( R.y, 0.02 );
  vec3 miroir = salle( vPos, R, 0.035 ) * mix( 0.1, 1.0, ombre.a );
  vec3 c = fond * lum * ( 1.0 - F * vernis ) + miroir * F * vernis;
  gl_FragColor = vec4( c, 1.0 );
${FIN}`;

/**
 * Le parquet. lampes (trois, [x, y, z, 1]), eclats, ciel, ombres : comme creerPelouse ; salle : [x0, x1, z0, z1], les murs ; plafond : la hauteur des
 * rampes ; X, Z : ce qu'il couvre ; logo : le rond central ; capsules : la carte des ombres (sa quatrième lampe est le reflet, regarder la règle).
 */
export function creerParquet({ lampes, eclats, ciel, capsules, salle, plafond, X, Z, logo = null, vernis = 1, anisotropie = 8 }) {
  const B = peindreLames(), tLames = poser(new THREE.DataTexture(B.d, B.n, B.m, THREE.RGBAFormat), 'parquet_lames', anisotropie);
  const uniformes = {
    uLampes: { value: lampes.map((l) => new THREE.Vector4(...l)) }, uEclats: { value: eclats.map((e) => new THREE.Vector3(...e)) }, uCiel: { value: new THREE.Vector3(...ciel) }, uVernis: { value: vernis },
    tLames: { value: tLames }, tOmbres: capsules.uniforme, uSalle: { value: new THREE.Vector4(...salle) }, uPlafond: { value: plafond }, tLogo: { value: null }, uLogo: { value: new THREE.Vector2(1, 1) },
  };
  const s = solDe({ nom: 'plan_sol', X, Z, y: PARQUET, uniformes, fragment: FRAG_PARQUET, defines: { NB: lampes.length }, logo, anisotropie, textures: [tLames] });
  const reflet = [0, -10, 0, -1], places = [...lampes, reflet];
  return { ...s, leve: 0.021,
    /** Le reflet des joueurs : la caméra, vue sous le sol, est la quatrième lampe de la carte. */
    regarder(camera) { const e = camera.matrixWorld.elements; if (e[12] === reflet[0] && e[14] === reflet[2] && e[13] === -reflet[1]) return; reflet[0] = e[12]; reflet[1] = -Math.max(0.3, e[13]); reflet[2] = e[14]; capsules.poserLampes(places); },
    get hauteur() { return PARQUET; } };
}

/** Ce que les deux sols ont en commun : le plan, le logo du rond central, de quoi tout rendre. */
function solDe({ nom, X, Z, y, uniformes, fragment, defines, logo, anisotropie, textures, trou = null }) {
  function poserLogo(src) {
    uniformes.tLogo.value?.dispose(); uniformes.tLogo.value = null; if (!src) { uniformes.uLogo.value.set(1e6, 1e6); return; }
    const t = new THREE.Texture(src); Object.assign(t, { colorSpace: THREE.NoColorSpace, anisotropy: anisotropie, needsUpdate: true });
    uniformes.tLogo.value = t; uniformes.uLogo.value.set(4.2, (4.2 * src.height) / src.width);
  }
  poserLogo(logo);
  const plan = carreaux(X, Z, trou), groupe = new THREE.Group(); groupe.name = 'pelouse';
  const sol = new THREE.Mesh(plan, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: fragment, uniforms: uniformes, defines, fog: false })); sol.name = nom; sol.position.y = y; groupe.add(sol);
  return { groupe, sol, brins: null, uniformes, poserLogo, liberer() { plan.dispose(); sol.material.dispose(); uniformes.tLogo.value?.dispose(); for (const t of textures) t.dispose(); } };
}

// ──────────────────────────────────────────────── le sable ────────────────────────────────────────────────

/** Le relief du sable, qui se répète : des vaguelettes, des creux de pas et leurs bourrelets. Rouge et vert, la pente ; bleu, la hauteur ; alpha, le grain. */
function peindreSable(n = 512, graine = 23) {
  const r = alea(graine), h = new Float32Array(n * n), d = new Uint8Array(n * n * 4), m = n - 1;
  bruit(n, n, 5, 5, r, h, 0.5); bruit(n, n, 13, 13, r, h, 0.34); bruit(n, n, 34, 34, r, h, 0.2); bruit(n, n, 90, 90, r, h, 0.1);
  // les pas : un ovale enfoncé, son bourrelet autour ; dans tous les sens, les plus vieux à moitié effacés
  for (let k = 0; k < 150; k++) {
    const x = r() * n, y = r() * n, a = r() * 6.283, L = 17 + r() * 9, l = 8 + r() * 5, f = 0.16 + 0.42 * r() * r(), c = Math.cos(a), s = Math.sin(a), R = Math.ceil(L * 1.9);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const u = (i * c + j * s) / L, v = (j * c - i * s) / (l * (1 + 0.22 * u)), q = Math.hypot(u, v); if (q > 1.7) continue;
      const e = (((y + j) | 0) & m) * n + (((x + i) | 0) & m); h[e] += f * (q < 1 ? -(1 - q * q) : 0.42 * Math.sin((q - 1) * 4.48) * (1.7 - q));
    }
  }
  let bas = 9, haut = -9; for (const v of h) { if (v < bas) bas = v; if (v > haut) haut = v; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, e = i * 4, gx = h[y * n + ((x + 1) & m)] - h[y * n + ((x - 1) & m)], gy = h[((y + 1) & m) * n + x] - h[((y - 1) & m) * n + x], b = (v) => Math.max(0, Math.min(255, 128 + v * 620));
    d[e] = b(gx); d[e + 1] = b(gy); d[e + 2] = (255 * (h[i] - bas)) / (haut - bas); d[e + 3] = 128 + (r() + r() - 1) * 120;
  }
  return { d, n };
}

/** Le bord de l'eau (repère du décor) : ce qu'il y a de plage (négatif) ou de mer (positif), en mètres ; droit devant la tribune, puis la baie tourne derrière le but de gauche. */
export const RIVE = `
float rive( vec2 p ) { float x = max( 0.0, - p.x - 17.0 ), g = 0.044 * x; return ( p.y - 20.5 + 0.022 * x * x + 0.35 * sin( p.x * 0.21 ) + 0.18 * sin( p.x * 0.53 + 1.3 ) ) / sqrt( 1.0 + g * g ); }`;
export const riveDe = (x, z) => { const u = Math.max(0, -x - 17), g = 0.044 * u; return (z - 20.5 + 0.022 * u * u + 0.35 * Math.sin(x * 0.21) + 0.18 * Math.sin(x * 0.53 + 1.3)) / Math.sqrt(1 + g * g); };

/** Les ondulations du sable, sans un pas : de grandes bosses douces et des vaguelettes de vent. Rouge et vert, la pente ; bleu, la hauteur ; alpha, un second grain. */
function peindreOndes(n = 256, graine = 61) {
  const r = alea(graine), h = new Float32Array(n * n), d = new Uint8Array(n * n * 4), m = n - 1;
  bruit(n, n, 3, 3, r, h, 0.5); bruit(n, n, 7, 7, r, h, 0.3); bruit(n, n, 17, 17, r, h, 0.14); bruit(n, n, 41, 41, r, h, 0.06);
  let bas = 9, haut = -9; for (const v of h) { if (v < bas) bas = v; if (v > haut) haut = v; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, e = i * 4, gx = h[y * n + ((x + 1) & m)] - h[y * n + ((x - 1) & m)], gy = h[((y + 1) & m) * n + x] - h[((y - 1) & m) * n + x], b = (v) => Math.max(0, Math.min(255, 128 + v * 1500));
    d[e] = b(gx); d[e + 1] = b(gy); d[e + 2] = (255 * (h[i] - bas)) / (haut - bas); d[e + 3] = 128 + (r() + r() - 1) * 120;
  }
  // ses réductions, faites ici : la pente et la hauteur se moyennent, le grain non. Chaque taille a le sien, tout aussi contrasté (sauf les quatre
  // dernières, qui s'éteignent, et un dixième de moins à chaque taille) : vu de loin, le sable reste un sable, pas un aplat (John Edwards, « Sand Rendering in Journey », GDC 2013).
  const niveaux = [{ data: d, width: n, height: n }];
  for (let w = n >> 1, src = d, W = n; w >= 1; W = w, w >>= 1) {
    const q = new Uint8Array(w * w * 4), k = w > 8 ? 120 * 0.9 ** niveaux.length : w > 4 ? 60 : w > 2 ? 25 : 0; // (un dixième de moins à chaque réduction : au fond du terrain, un grain d'un pixel à plein contraste fourmillerait quand la caméra bouge)
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const e = (y * w + x) * 4, o = (2 * y * W + 2 * x) * 4, o2 = o + W * 4;
      for (let c = 0; c < 3; c++) q[e + c] = (src[o + c] + src[o + 4 + c] + src[o2 + c] + src[o2 + 4 + c] + 2) >> 2;
      q[e + 3] = 128 + (r() + r() - 1) * k;
    }
    niveaux.push({ data: q, width: w, height: w }); src = q;
  }
  return { d, n, niveaux };
}

// (29/12, la passe « Réalisme, sable ») Ce que ce shader fait d'un sable :
//   - le terrain est PIÉTINÉ partout, comme après l'échauffement : deux tailles de creux peints (des pas à leur taille, et les mêmes deux fois et
//     demie plus grands : les cuvettes), aux forces de l'ancien sable, par plaques plus ou moins usées, plus calmes le long de la palissade ;
//     par-dessus, ce que le match y fait : la toile des traces (sable-traces.js) donne la pente de chaque empreinte, son creux, et le sable
//     qu'elle a remué. (Trois jurys à l'aveugle, ancien sable contre chaque essai : un terrain ratissé, lisse entre les pas, se lisait de la
//     tribune comme une pâte semée de gélules, et de près ses sillons comme du velours côtelé ; un relief plus fin, comme une moquette ; plus
//     creusé, comme du papier froissé. Bola ne veut pas de rayures au sol.)
//   - sa teinte : dorée, plus claire sur les crêtes, plus soutenue dans les creux ; c'est la lumière qui fait le reste. Rugueux, il renvoie vers
//     le soleil (plus clair quand on l'a dans le dos) et ne tombe jamais au noir (le sable éclairé d'en face y renvoie son ocre) ; le soleil est
//     bas (26°) : la paroi d'une empreinte qui lui tourne le dos n'en reçoit rien, un croissant que le ciel et le sable d'en face éclairent ;
//     dans l'ombre d'un joueur, brune et non grise, ils laissent vivre le relief, et son bord ondule sur les bosses. De près, un creux se lit
//     par cette lumière, pas par une teinte plus foncée (« une peau de léopard ») ;
//   - son grain, à toute distance : un mouchetis dont les réductions gardent leur contraste (tOndes, alpha : le « sharp mips » de Journey). De
//     près, un second mouchetis, un petit relief, et des grains qui brillent selon d'où on les regarde (jamais selon l'heure : rien ne
//     scintille caméra posée) ;
//   - les lignes : des rubans bleus posés sur le sable, qui prennent la même lumière et les mêmes ombres que lui ; le tour du terrain fait
//     10 cm, les lignes du dedans 9 ; les pas les recouvrent, le sable aussi sur les bosses, jamais jusqu'à les effacer.
/** L'albédo du sable sec (du plus soutenu au plus pâle) et celui du sable mouillé, linéaires : la mer (plateau-plage.js) lit le second. */
export const TEINTE = ['0.42, 0.292, 0.172', '0.745, 0.585, 0.395'], MOUILLE = '0.21, 0.145, 0.088';
const FRAG_SABLE = `varying vec3 vPos;
uniform vec3 uSoleil; uniform vec3 uEclat; uniform vec3 uCiel; uniform vec4 uBrume; uniform sampler2D tSable; uniform sampler2D tOndes; uniform sampler2D tTraces; uniform vec2 uTraces; uniform float uTemps;
${LIRE_OMBRES}
uniform sampler2D tFixe; uniform sampler2D tLogo; uniform vec2 uLogo;
${LIGNES}
// le tour du terrain (x), et les lignes du dedans (y)
vec2 rubans( vec2 p, vec2 a, float r, float mange ) {
  float dc = abs( max( a.x - 15.0, a.y - 9.0 ) ), q = length( vec2( a.x - 15.0, p.y ) );
  float di = min( min( a.y < 9.0 ? a.x : 9.0, abs( r - 3.0 ) ), a.x < 15.0 ? abs( q - 6.0 ) : 9.0 );
  float fc = min( fwidth( dc ) * 0.75 + 0.003, 0.4 ), fi = min( fwidth( di ) * 0.75 + 0.003, 0.4 );
  return vec2( a.x > 14.7 && a.y < 1.56 ? 0.0 : min( 1.0, trait( dc + mange, max( 0.052, fc * 0.9 ), fc ) * 1.2 ), min( 1.0, trait( di + mange, max( 0.044, fi * 0.9 ), fi ) * 1.2 ) );
}
${RIVE}
void main() {
  vec2 p = vPos.xz, a = abs( p ), uvT = p / uTraces + 0.5; float r = length( p );
  vec3 V = cameraPosition - vPos; float loin = length( V ); V /= loin;
  mat2 m = mat2( 0.79, -0.61, 0.61, 0.79 ), mA = mat2( 0.951, -0.309, 0.309, 0.951 );
  // les creux de pas peints (A : à l'échelle d'un pied ; tournés de 18°, ils revenaient tous les 2,8 m dans l'axe des lignes), les cuvettes (A2 : la
  // même image deux fois et demie plus grande, tournée de 38°), les bosses (B), le grain (g0). A et A2 ont les tailles et les forces de l'ancien
  // sable : trois jurys à l'aveugle l'ont préféré, vu de la tribune, à tout ce que j'ai essayé d'autre (plus fin : « une moquette » ; plus creusé :
  // « du papier froissé, de la terre labourée »). Essayé puis retiré : A2 plus serré à moins de sept mètres (entre quatre et dix mètres le
  // sable devenait plat ; les taches brunes de près venaient de la lumière, pas de la taille des cuvettes).
  vec4 A = texture2D( tSable, mA * p * 0.36 + 0.17 ), A2 = texture2D( tSable, m * p * 0.137 + 0.23 ), B = texture2D( tOndes, m * p * 0.137 + 0.23 ), G = vec4( 0.502 );
  float g0 = ( texture2D( tOndes, m * p * 0.78 ).a - 0.5 ) * ( 1.0 - smoothstep( 35.0, 80.0, loin ) ), g2 = 0.0, pres = 1.0 - smoothstep( 2.0, 9.0, loin ), tv = smoothstep( 6.0, 18.0, loin );
  // (de près : un petit relief, et un mouchetis de 1,3 mm pour le pied filmé de tout près ; une seule lecture)
  if ( pres > 0.0 ) { G = texture2D( tOndes, p * 3.1 ); g2 = G.a - 0.5; }
  // ce qu'on y a fait (T). La toile des traces a des points de 2 cm : lue telle quelle, le bord d'une empreinte sortait en dents de peigne ; le
  // grain décale la lecture d'un demi-point, et le bord s'émiette comme du sable. (Ce décalage, moins d'un point de toile par pixel, ne fait
  // pas choisir une réduction plus floue ; textureGrad, essayé pour s'en assurer, coûtait un dixième de l'image en dessin logiciel.)
  vec4 T = texture2D( tTraces, uvT + vec2( g0, g2 * smoothstep( 0.0, 0.2, pres ) ) * 0.02 / uTraces );
  float large = 0.5 + 0.22 * sin( p.x * 0.13 + 1.7 ) * sin( p.y * 0.17 + 0.3 ) + 0.14 * sin( p.x * 0.31 - p.y * 0.23 ) + ( B.b - 0.5 ) * 0.3;
  // l'usure : par plaques, plus forte au milieu et devant les buts qu'au pied de la palissade ; dehors, la plage où tout le monde marche
  float dedans = min( 15.75 - a.x, 9.75 - a.y ), hors = smoothstep( 0.0, 1.1, - dedans );
  float usure = mix( ( 0.74 + 0.46 * smoothstep( 0.3, 0.7, B.b ) ) * ( 0.74 + 0.26 * smoothstep( 0.0, 3.0, dedans ) ), 0.85, hors );
  vec2 pente = ( ( A.rg - 0.502 ) * mA ) * ( 1.95 * usure ) + ( ( A2.rg - 0.502 ) * m ) * 1.25 + ( ( B.rg - 0.502 ) * m ) * 0.5 + ( T.rg - 0.502 ) * ( 6.5 + 2.5 * pres );
  float haut = A.b * 0.55 + A2.b * 0.45, grain = g0 * 0.4, brille = 0.0; vec2 fin = vec2( 0.0 );
  if ( pres > 0.0 ) {
    // (les petits creux de l'ancien sable, le relief peint relu huit fois plus serré : de près, le jury y lisait « de vrais creux de pas »)
    fin = ( ( G.rg - 0.502 ) * 0.9 + vec2( g0, g2 ) * 0.55 + ( texture2D( tSable, p * 2.9 ).rg - 0.502 ) * 0.5 ) * pres;
    grain += g2 * 1.1 * pres;
    // les grains qui accrochent le soleil : rares, et pas les mêmes selon d'où l'on regarde
    brille = smoothstep( 0.3, 0.47, g2 ) * smoothstep( 0.55, 1.0, fract( g0 * 9.0 + dot( V.xz, vec2( 5.3, 3.7 ) ) ) ) * pres;
  }
  float d = rive( p ), mouille = smoothstep( -5.2 + ( large - 0.5 ) * 2.4, -2.0, d );
  pente *= 1.0 - 0.8 * mouille; fin *= 1.0 - 0.8 * mouille;
  // les rubans, bleus : posés, pas peints. Ils ondulent de quelques centimètres ; les pas les enterrent, le sable les recouvre un peu sur les
  // bosses ; et une sangle est plate
  vec2 pr = p + ( B.rg - 0.502 ) * 0.07 + 0.02 * sin( p.yx * 0.9 + 1.3 );
  vec2 rb = max( a.x - 15.2, a.y - 9.2 ) < 0.0 ? rubans( pr, abs( pr ), length( pr ), g0 * 0.008 ) : vec2( 0.0 );
  // (le sable qui les recouvre sur les bosses : de la tribune, comme sur l'ancien sable, mais jamais jusqu'à les effacer)
  float enfoui = max( smoothstep( 0.2, 0.75, T.b + 0.35 * T.a + g0 * 0.5 ), mix( 0.3 * smoothstep( 0.55, 0.95, haut + g0 * 0.3 ), 0.35 * smoothstep( 0.66, 0.84, haut ), tv ) );
  float ligne = max( rb.x, rb.y * 0.92 ) * ( 1.0 - enfoui );
  pente *= 1.0 - 0.6 * ligne; fin *= 1.0 - 0.6 * ligne;
  // (deux pentes : celle des creux et des bosses, et le grain fin. Le soleil se lit surtout sur la première : avec tout le grain dans la même
  //  normale, la crête éclairée d'une bosse se défaisait en mouchetis et il ne restait du creux que sa teinte sombre, « une tache »)
  vec3 N = normalize( vec3( - pente.x - fin.x, 1.0, - pente.y - fin.y ) );
  // sa teinte : dorée ; plus pâle sur les crêtes, plus soutenue dans les creux et là où l'on vient de remuer le sable du dessous. Dehors, un rien plus terne
  // (de près, un creux plus foncé de teinte faisait une tache sale, « peau de léopard » : il se lit par sa lumière ; de la tribune, où les pentes se
  //  fondent, c'est la teinte qui porte le relief)
  float clair = clamp( mix( 0.5, haut, 0.6 + 0.4 * tv ) * 1.25 - 0.12 + ( large - 0.5 ) * 0.5 - 0.12 * T.b + grain * 0.5, 0.0, 1.0 );
  vec3 sable = mix( vec3( ${TEINTE[0]} ), vec3( ${TEINTE[1]} ), clair ) * ( 1.0 - 0.06 * T.a * ( 1.0 - hors ) + grain * 0.22 ) * mix( vec3( 1.0 ), vec3( 0.95, 0.93, 0.9 ), hors );
  sable = mix( sable, vec3( ${MOUILLE} ), mouille * 0.92 );
  vec3 fond = mix( sable, vec3( 0.016, 0.09, 0.43 ), ligne );
  // (le symbole du rond central : du sable mouillé au pochoir, que les vieux pas entament et que le jeu efface)
  if ( r < 2.3 ) { vec2 l = p / uLogo; fond = mix( fond, fond * vec3( 0.74, 0.72, 0.7 ), texture2D( tLogo, vec2( l.x, - l.y ) + 0.5 ).a * step( max( abs( l.x ), abs( l.y ) ), 0.5 ) * clamp( 0.1 + 1.3 * A.b + g0 * 0.6, 0.0, 1.0 ) * ( 1.0 - 0.85 * T.a ) ); }
  // la lumière : le soleil (l'ombre des joueurs, qui se casse dans les creux et ondule sur les bosses ; celle du décor), le ciel qui n'entre pas dans les creux, le sable d'en face
  float o = min( ombresAu( p + uSoleil.xz * ( 0.045 * T.b - 0.08 * ( haut - 0.5 ) ) ).r, texture2D( tFixe, vec2( p.x, - p.y ) / vec2( ${CARTE.x.toFixed(1)}, ${CARTE.z.toFixed(1)} ) + 0.5 ).r ); if ( a.x > ${(CARTE.x / 2 - 0.1).toFixed(1)} || a.y > ${(CARTE.z / 2 - 0.1).toFixed(1)} ) o = 1.0;
  float bord = abs( max( a.x - 16.0, a.y - 10.0 ) ), ns = mix( dot( normalize( vec3( - pente.x, 1.0, - pente.y ) ), uSoleil ), dot( N, uSoleil ), 0.4 ), nl = max( ns, 0.0 );
  // (rugueux, il renvoie vers le soleil : plus clair quand on l'a dans le dos, plus sombre à contre-jour ; pris sur le plan moyen, sans bruit)
  float sr = dot( uSoleil, V ) - uSoleil.y * V.y, retro = 0.84 + 0.2 * sr / ( sr > 0.0 ? max( uSoleil.y, V.y ) : 1.0 );
  float creux = clamp( 0.5 + 0.6 * haut - 0.4 * T.b, 0.0, 1.0 );
  // (le rebond du sable d'en face : sur ce qui tourne le dos au soleil et au fond des creux, jamais sur le plat ; dans une ombre portée il reste,
  //  et l'ombre en garde un peu partout, davantage sur ce qui regarde le soleil, avec un peu moins de ciel : une ombre brune plutôt que grise,
  //  où le relief se lit encore (l'ombre des banderoles faisait « une dalle de béton »). De la tribune, moitié moins : le versant
  //  à l'ombre de chaque cuvette doit rester sombre, c'est lui qui dessine le terrain)
  // (cinquième jury, version contre l'ancien sable, mêmes corps : l'ancien gagnait six vues sur sept, « de vrais creux, un bord éclairé et un fond
  //  à l'ombre » contre « des taches plates, sans direction de lumière ». Le relief était le même ; la lumière non : le sable rugueux baissait
  //  le soleil d'un tiers à contre-jour, le ciel et le rebond remplissaient le côté à l'ombre. Donc : la rugosité ne baisse que la moyenne, l'écart
  //  d'une pente à l'autre reste celui du soleil entier ; le ciel au fond des creux comme avant ; le rebond moitié moindre)
  float face = max( clamp( 1.0 - ns / uSoleil.y, 0.0, 1.0 ), 1.0 - creux );
  vec3 lum = uEclat * ( max( 0.0, uSoleil.y * retro + ns - uSoleil.y ) * o ) + uCiel * ( ( 0.68 + 0.45 * haut - 0.12 * T.b ) * mix( 0.72, 1.0, smoothstep( 0.0, 0.6, bord ) ) * ( 1.0 - 0.14 * ( 1.0 - o ) ) ) + uEclat * vec3( 0.25, 0.165, 0.075 ) * ( ( 0.55 + 0.45 * o ) * face * uSoleil.y * ( 0.4 - 0.2 * tv ) + ( 0.06 + 0.12 * clamp( ns / uSoleil.y, 0.0, 1.6 ) ) * ( 1.0 - o ) );
  vec3 c = fond * lum + uEclat * brille * nl * o * 0.4 + ligne * uCiel * ( 0.07 * ( 0.3 + 0.7 * o ) * pow( max( 1.0 - V.y, 0.0 ), 3.0 ) );
  // (face au soleil, caméra basse : le sable sec blanchit en nappe)
  vec3 Hs = normalize( uSoleil + V );
  c += uEclat * ( ( 0.04 + 0.96 * pow( 1.0 - clamp( dot( V, Hs ), 0.0, 1.0 ), 5.0 ) ) * pow( max( dot( N, Hs ), 0.0 ), 12.0 ) * 0.4 * o * ( 1.0 - mouille ) * ( 1.0 - ligne ) );
  // le sable mouillé : un miroir du ciel, et le soleil dedans
  if ( mouille > 0.01 ) { vec3 R = reflect( - V, N ); float F = 0.03 + 0.8 * pow( 1.0 - clamp( dot( N, V ), 0.0, 1.0 ), 5.0 ); c += mouille * F * mix( vec3( 1.0, 0.86, 0.7 ), vec3( 0.36, 0.55, 0.82 ), smoothstep( 0.0, 0.5, R.y ) ) + mouille * uEclat * 0.5 * pow( max( 0.0, dot( R, uSoleil ) ), 60.0 ); }
  c = mix( c, uBrume.rgb, 1.0 - exp( - loin * uBrume.w ) );
  gl_FragColor = vec4( c, 1.0 );
${FIN}`;

/**
 * Le sable. soleil : [x, y, z] ; eclat, ciel : sa lumière et celle du ciel ; fixe : l'ombre du décor (pelouse.js, ombreFixe) ; X, Z : ce qu'il couvre
 * (listes de bords) ; brume : [r, v, b, par mètre] ; traces : la largeur de la toile des traces, en points (sable-traces.js).
 * filtre : le filtrage en biais du relief peint et du grain, [relief, grain]. À 8 partout, les six lectures du sable coûtaient un quart d'image
 * de plus que l'ancien sable en dessin logiciel. Le grain n'en a pas besoin (ses réductions gardent leur contraste) ; le relief, si : au ras
 * du sol, sans lui, les creux de pas deviennent des taches molles. Sur téléphone [4, 1].
 * Il rend traces (ce que le match y tamponne) et leve : le ballon s'y enfonce d'un centimètre, les pieds de près de cinq.
 */
export function creerSable({ soleil, eclat, ciel, capsules, fixe, X, Z, trou = null, logo = null, brume, temps, anisotropie = 8, traces: px = 2048, filtre = [anisotropie, anisotropie] }) {
  const traces = creerTracesSable({ px });
  const B = peindreSable(), tSable = poser(new THREE.DataTexture(B.d, B.n, B.n, THREE.RGBAFormat), 'sable_relief', filtre[0]);
  const O = peindreOndes(), tOndes = poser(new THREE.DataTexture(O.d, O.n, O.n, THREE.RGBAFormat), 'sable_ondes', filtre[1]);
  tOndes.mipmaps = O.niveaux; tOndes.generateMipmaps = false; // (ses réductions sont faites à la main : le grain y garde son contraste)
  const uniformes = {
    uSoleil: { value: new THREE.Vector3(...soleil).normalize() }, uEclat: { value: new THREE.Vector3(...eclat) }, uCiel: { value: new THREE.Vector3(...ciel) }, uBrume: { value: new THREE.Vector4(...brume) },
    tSable: { value: tSable }, tOndes: { value: tOndes }, tTraces: traces.uniforme, uTraces: { value: traces.etendue }, uTemps: temps, tOmbres: capsules.uniforme, tFixe: fixe, tLogo: { value: null }, uLogo: { value: new THREE.Vector2(1, 1) },
  };
  const s = solDe({ nom: 'plan_sol', X, Z, y: SABLE, uniformes, fragment: FRAG_SABLE, defines: {}, logo, anisotropie, textures: [tSable, tOndes], trou });
  return { ...s, tSable, traces, leve: SABLE - 0.011, regarder() {}, get hauteur() { return SABLE; }, liberer() { s.liberer(); traces.liberer(); } };
}
