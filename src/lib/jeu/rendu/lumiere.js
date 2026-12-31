// La lumière des joueurs (22/12/2026, Bola : « un réalisme digne de Unreal Engine avec Fortnite […] il faut que tu rebosses
// les shaders »). Peau, tissu, cheveux, yeux, crampons et ballon sont éclairés ici, par un seul morceau de shader, à la place
// des lumières de three :
//   - quatre lampes au plus, calculées d'un coup (un canal de vecteur par lampe) : quatre projecteurs coûtent le prix d'un, et
//     plus aucune lecture de la salle floutée (PMREM), la partie la plus chère de l'ancien shader sur un téléphone ;
//   - la peau laisse passer la lumière : le rouge va plus loin que le vert, le vert plus loin que le bleu ; le passage à
//     l'ombre est chaud, jamais gris ;
//   - le tissu a un duvet, qui s'allume quand une lampe est derrière le joueur : la silhouette se détache du fond ;
//   - le sol renvoie sa couleur : le dessous des bras et les cuisses prennent le vert de la pelouse ;
//   - les creux sont sombres : sous le menton, sous l'ourlet du short, à l'aisselle. Une part ne bouge pas, mesurée une fois
//     pour toutes au repos (tools/bola27/occlusion.mjs, l'attribut aOcc) ; l'autre bouge, ce sont dix capsules posées sur les
//     os : un bras fait son ombre sur le torse, la tête sur les épaules (ecrireJoints).
//
// Chaque décor dit sa lumière : scene.userData.lumiere = { lampes, eclats, ciel, rebond } (les mêmes nombres que la pelouse,
// rendu/pelouse.js). Une scène qui ne dit rien (l'aperçu de l'avatar, le studio) est lue d'après ses lumières de three.
//
// Une copie de ces matières (la ville du mode histoire, aventure/lumiere.js) perd la marque LAMPES_JEU et retrouve les
// lumières de three ; elle garde la peau, le duvet et les creux.
import * as THREE from 'three';

const v4 = () => ({ value: new THREE.Vector4() }), v3 = () => ({ value: new THREE.Vector3() });
/** Les uniformes, partagés par toutes les matières éclairées ici. */
const U = {
  uLX: v4(), uLY: v4(), uLZ: v4(), uLW: v4(), // les lampes vues de la caméra : x, y, z ; w = 1, une lampe, 0, une direction
  uMX: v4(), uMY: v4(), uMZ: v4(), // les mêmes, dans le monde
  uER: v4(), uEG: v4(), uEB: v4(), // leur éclat (rouge, vert, bleu)
  uCiel: v3(), uRebond: v3(), uHaut: v4(), // la lumière d'en haut, celle du sol ; le haut vu de la caméra, et sa hauteur
  uPixel: { value: 0 }, // ce qu'un pixel de l'image couvre à un mètre de la caméra (m) : ce qui est plus fin que lui ne se calcule pas (joueur-sculpte.js)
  uCapsules: { value: 10 }, // les capsules lues par le corps (0 : la qualité la plus légère)
};

// ── ce que chaque matière a de propre ──
// W : de combien la lumière passe le terminateur ; F0 : le reflet de face ; DUVET : ce que le bord renvoie ; REFLET : l'arène
// dans le reflet ; SOL : ce qu'il garde de la couleur du sol (1 si rien n'est dit ; 22/12 : un maillot blanc prenait tout le
// vert de la pelouse et virait à la menthe ; il en reçoit la lumière, et moins de la moitié de la teinte)
const GENRES = {
  tissu: { W: 0.22, F0: 0.03, DUVET: 0.55, REFLET: 0.35, SOL: 0.4 },
  peau: { W: 0.2, F0: 0.028, DUVET: 0.3, REFLET: 0.6 },
  cheveux: { W: 0.3, F0: 0.035, DUVET: 0.5, REFLET: 0.3 },
  crampons: { W: 0.1, F0: 0.045, DUVET: 0.12, REFLET: 1 },
  oeil: { W: 0.25, F0: 0.045, DUVET: 0, REFLET: 1.6 },
  ballon: { W: 0.14, F0: 0.045, DUVET: 0.18, REFLET: 0.9, SOL: 0.6 },
};

/** Les articulations d'un corps, écrites à la fin de sa texture d'os : [os, rayon (m), prolongement depuis l'os d'avant]. */
export const JOINTS = [
  ['leftarm', 0.058], ['leftforearm', 0.046], ['lefthand', 0.04, 0.45],
  ['rightarm', 0.058], ['rightforearm', 0.046], ['righthand', 0.04, 0.45],
  ['leftupleg', 0.088], ['leftleg', 0.062], ['leftfoot', 0.044],
  ['rightupleg', 0.088], ['rightleg', 0.062], ['rightfoot', 0.044],
  ['hips', 0.125], ['spine2', 0.13], ['neck', 0.055], ['head', 0.108, 0.9],
];
/** Les dix capsules : deux bras, deux jambes, le tronc, le cou et la tête (des articulations de JOINTS). */
const PAIRES = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [14, 15]];
/**
 * (25/12, « les téléphones qui sont pas pro […] du lag ») À la distance du match, chaque pièce ne lit que les capsules qui lui font une ombre
 * qu'on voit ; de près, toutes les dix. [combien de loin, puis les dix, la plus utile d'abord] (des places dans PAIRES).
 */
const ZONES = {
  corps: [6, 8, 9, 0, 2, 4, 6, 1, 3, 5, 7],
  maillot: [5, 0, 1, 2, 3, 9, 8, 4, 6, 5, 7], short: [5, 8, 4, 6, 1, 3, 0, 2, 9, 5, 7],
  bas: [5, 8, 4, 5, 6, 7, 1, 3, 0, 2, 9], crampons: [3, 8, 5, 7, 4, 6, 0, 1, 2, 3, 9],
  tete: [4, 9, 8, 0, 2, 1, 3, 4, 5, 6, 7], poils: [0, 0, 1, 2, 3, 8, 9, 4, 5, 6, 7],
};
ZONES.lunettes = ZONES.yeux = ZONES.poils;

// Une capsule (A, B : les bouts, w leur rayon) devant le point p : ce qu'elle cache de chaque lampe et du ciel. Un point posé
// sur le membre de la capsule n'est pas dans son ombre : on ne compte que ce qui passe à quelque distance.
const OCCULTER = `
vec4 jX, jY, jZ;
void versLampes( vec3 p ) { jX = uMX - uLW * p.x; jY = uMY - uLW * p.y; jZ = uMZ - uLW * p.z; vec4 i = inversesqrt( jX * jX + jY * jY + jZ * jZ ); jX *= i; jY *= i; jZ *= i; }
void occulter( vec3 p, vec3 n, vec4 A, vec4 B ) {
  vec3 d = B.xyz - A.xyz, m = p - A.xyz; float a = dot( d, d ) + 1e-5, f = dot( d, m ), u = clamp( f / a, 0.0, 1.0 ), r0 = mix( A.w, B.w, u );
  vec3 v = d * u - m; float q = max( dot( v, v ), 1e-5 );
  vCiel *= 1.0 - 0.85 * clamp( dot( n, v ) * inversesqrt( q ) * 1.15 - 0.05, 0.0, 1.0 ) * min( 1.0, r0 * r0 / q );
  #ifdef LAMPES_JEU
  vec4 e = jX * d.x + jY * d.y + jZ * d.z, c = jX * m.x + jY * m.y + jZ * m.z, t = clamp( ( f - c * e ) / max( a - e * e, vec4( 1e-4 ) ), 0.0, 1.0 ), s = t * e - c;
  vec4 x = m.x + s * jX - t * d.x, y = m.y + s * jY - t * d.y, z = m.z + s * jZ - t * d.z, r = mix( vec4( A.w ), vec4( B.w ), t ), w = 0.014 + 0.2 * max( s, 0.0 );
  vLampes *= 1.0 - ( 1.0 - smoothstep( r - w, r + w, sqrt( x * x + y * y + z * z ) ) ) * smoothstep( 0.025, 0.11, s );
  #endif
}`;
const SOMMET = `
attribute float aOcc; varying float vCiel;
#ifdef LAMPES_JEU
uniform vec4 uMX, uMY, uMZ, uLW; varying vec4 vLampes;
#endif
uniform int uCapsules;
${OCCULTER.replace('vec4 jX, jY, jZ;\nvoid versLampes', '#ifdef LAMPES_JEU\nvec4 jX, jY, jZ;\nvoid versLampes').replace('jZ *= i; }\n', 'jZ *= i; }\n#endif\n')}`;
// (les seize articulations : les seize derniers texels de la texture d'os)
const CORPS_GLSL = (Z) => `
#ifdef USE_SKINNING
vec4 articulation( int i, int t ) { int k = t * t - ${JOINTS.length} + i; return texelFetch( boneTexture, ivec2( k % t, k / t ), 0 ); }
const ivec2 PAIRES[ ${PAIRES.length} ] = ivec2[ ${PAIRES.length} ]( ${Z.slice(1).map((k) => `ivec2( ${PAIRES[k].join(', ')} )`).join(', ')} );
#endif`;
// (25/12) les os d'un point : trois lit quatre matrices (seize lectures), puis en multiplie quatre entre elles pour tourner la normale. La plupart
// des points n'ont qu'un os ou deux, et la normale se tourne en trois produits d'un vecteur : le même résultat
const OS_LUS = `
#ifdef USE_SKINNING
  mat4 boneMatX = getBoneMatrix( skinIndex.x ), boneMatY = mat4( 0.0 ), boneMatZ = mat4( 0.0 ), boneMatW = mat4( 0.0 );
  if ( skinWeight.y > 0.0 ) boneMatY = getBoneMatrix( skinIndex.y );
  if ( skinWeight.z + skinWeight.w > 0.0 ) { boneMatZ = getBoneMatrix( skinIndex.z ); boneMatW = getBoneMatrix( skinIndex.w ); }
#endif`;
const NORMALE_OS = `
#ifdef USE_SKINNING
  { vec4 nO = bindMatrix * vec4( objectNormal, 0.0 ); nO.w = 0.0;
    objectNormal = ( bindMatrixInverse * ( boneMatX * nO * skinWeight.x + boneMatY * nO * skinWeight.y + boneMatZ * nO * skinWeight.z + boneMatW * nO * skinWeight.w ) ).xyz; }
#endif`;
const DEBUT = `
vCiel = 1.0 - aOcc;
#ifdef LAMPES_JEU
vLampes = vec4( 1.0 );
#endif`;
const APRES_OS = (Z) => `
#ifdef USE_SKINNING
int tOs = textureSize( boneTexture, 0 ).x, nbC = uCapsules > 9 ? ${PAIRES.length} : uCapsules > 0 ? ${Z[0]} : 0;
if ( nbC > 0 && articulation( 0, tOs ).w > 0.0 ) {
  vec3 nJ = normalize( mat3( modelMatrix ) * objectNormal );
  #ifdef LAMPES_JEU
  versLampes( skinned.xyz );
  #endif
  for ( int i = 0; i < nbC; i ++ ) occulter( skinned.xyz, nJ, articulation( PAIRES[ i ].x, tOs ), articulation( PAIRES[ i ].y, tOs ) );
}
#endif`;
// (la tête, un maillage simple : sa propre boule fait l'ombre du menton sur le cou ; les épaules cachent le ciel par en bas)
const APRES_TETE = `
{
  float eT = length( modelMatrix[ 0 ].xyz ); vec3 pT = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz, nT = normalize( mat3( modelMatrix ) * objectNormal );
  #ifdef LAMPES_JEU
  versLampes( pT );
  #endif
  occulter( pT, nT, vec4( ( modelMatrix * vec4( 0.0, 0.95, 0.12, 1.0 ) ).xyz, 0.62 * eT ), vec4( ( modelMatrix * vec4( 0.0, 1.25, -0.02, 1.0 ) ).xyz, 0.7 * eT ) );
  vCiel *= mix( 0.5, 1.0, smoothstep( -0.35, 0.55, position.y ) );
}`;

const FRAGMENT = `
varying float vCiel; float partPeau = 0.0;
#ifdef LAMPES_JEU
uniform vec4 uLX, uLY, uLZ, uLW, uER, uEG, uEB, uHaut; uniform vec3 uCiel, uRebond; varying vec4 vLampes;
vec3 parLampe( vec4 k ) { return vec3( dot( uER, k ), dot( uEG, k ), dot( uEB, k ) ); }
#endif`;
const nb = (x) => x.toFixed(4);
const ECLAIRER = (G, peau) => `
#ifdef LAMPES_JEU
{
  vec3 N = normal, V = normalize( vViewPosition ), P = - vViewPosition;
  vec4 lx = uLX - uLW * P.x, ly = uLY - uLW * P.y, lz = uLZ - uLW * P.z, ir = inversesqrt( lx * lx + ly * ly + lz * lz ); lx *= ir; ly *= ir; lz *= ir;
  vec4 nl = lx * N.x + ly * N.y + lz * N.z, force = mix( vec4( 1.0 ), ir * ir, uLW ) * vLampes;
  float nv = saturate( dot( N, V ) ), haut = dot( N, uHaut.xyz ), y = dot( P, uHaut.xyz ) + uHaut.w, rug = roughnessFactor;
  // la lumière des lampes, enveloppée ; sur la peau, chaque couleur passe l'ombre à sa façon
  ${peau === 'toute' ? '' : `vec3 direct = parLampe( force * saturate( ( nl + ${nb(G.W)} ) * ${nb(1 / (1 + G.W))} ) ), creux = vec3( vCiel );`}
  ${peau === 'partie' ? 'if ( partPeau > 0.01 ) {' : ''}
  ${peau ? `vec3 sang = vec3( dot( uER * force, saturate( ( nl + 0.24 ) * 0.806 ) ), dot( uEG * force, saturate( ( nl + 0.15 ) * 0.870 ) ), dot( uEB * force, saturate( ( nl + 0.11 ) * 0.901 ) ) );
  vec3 rose = vec3( sqrt( max( vCiel, 0.0 ) ), vCiel, vCiel * ( 0.4 + 0.6 * vCiel ) ); // (31/12 : au bord d'un triangle, la valeur lue passe un peu sous zéro ; sa racine n'existe pas : un point noir, à l'accueil)` : ''}
  ${peau === 'partie' ? 'direct = mix( direct, sang, partPeau ); creux = mix( creux, rose, partPeau ); rug = mix( rug, 0.52, partPeau ); }' : peau ? 'vec3 direct = sang, creux = rose;' : ''}
  // le ciel (le plafond de la salle), et le sol qui renvoie sa couleur
  vec3 sol = ${G.SOL == null ? 'uRebond' : `mix( vec3( dot( uRebond, vec3( 0.2126, 0.7152, 0.0722 ) ) ), uRebond, ${nb(G.SOL)} )`};
  vec3 ambiant = mix( uCiel, sol * smoothstep( -0.04, 0.4, y ), 0.5 - 0.5 * haut ) * creux;
  // les reflets : GGX, les quatre lampes d'un coup ; puis l'arène, claire en haut, sombre au ras du sol
  // (25/12 : la bissectrice h de la lampe et du regard ne se calcule plus : |l + v|² = 2 + 2 l·v, n·h = (n·l + n·v) / |l + v|, l·h = (1 + l·v) / |l + v|)
  vec4 lv = lx * V.x + ly * V.y + lz * V.z, ih = inversesqrt( max( 2.0 + 2.0 * lv, vec4( 1e-6 ) ) ), nh = saturate( ( nl + dot( N, V ) ) * ih ), lh = saturate( ( 1.0 + lv ) * ih );
  float a = rug * rug, a2 = a * a; vec4 q = nh * nh * ( a2 - 1.0 ) + 1.00001;
  vec3 eclat = ${nb(G.F0)} * parLampe( force * saturate( nl ) * a2 / ( q * q * max( vec4( 0.1 ), lh * lh ) * ( a * 4.0 + 2.0 ) ) );
  float bord = 1.0 - nv, b2 = bord * bord, fr = ${nb(G.F0)} + ${nb(1 - G.F0)} * b2 * b2 * bord * ( 1.0 - 0.8 * rug );
  eclat += mix( uRebond, uCiel * 1.7, smoothstep( -0.3, 0.45, dot( reflect( - V, N ), uHaut.xyz ) ) ) * fr * vCiel * ${nb(G.REFLET)};
  ${G.DUVET ? `// le duvet : la lumière d'une lampe derrière lui accroche le bord
  vec4 dos = saturate( - lv );
  eclat += parLampe( force * saturate( nl + 0.3 ) * ( 0.18 + dos ) ) * b2 * bord * ${nb(G.DUVET)} * mix( vec3( 0.42 ), diffuseColor.rgb, 0.5 );` : ''}
  reflectedLight.directDiffuse = diffuseColor.rgb * direct; reflectedLight.indirectDiffuse = diffuseColor.rgb * ambiant; reflectedLight.directSpecular = eclat;
}
#else`;

// ── les lumières de three (la ville, une scène inconnue du jeu) : la peau enveloppée, le duvet du tissu, les creux ──
const PHYS = THREE.ShaderChunk.lights_physical_pars_fragment;
const LIGNE_DIFFUS = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution );';
const PEAU_THREE = PHYS.includes(LIGNE_DIFFUS)
  ? PHYS.replace(LIGNE_DIFFUS, `{ float nlB = dot( geometryNormal, directLight.direction );
      vec3 enveloppe = saturate( ( vec3( nlB ) + vec3( 0.24, 0.15, 0.11 ) ) * vec3( 0.806, 0.870, 0.901 ) );
      reflectedLight.directDiffuse += directLight.color * BRDF_Lambert( material.diffuseContribution ) * enveloppe; }`)
  : null;
const APRES_THREE = (genre) => `
${genre === 'tissu' ? `#if defined( RE_IndirectDiffuse )
{ float frB = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.0 ); reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( mix( vec3( 0.32 ), diffuseColor.rgb, 0.35 ) ) * frB; }
#endif` : ''}
reflectedLight.indirectDiffuse *= vCiel; reflectedLight.indirectSpecular *= vCiel; reflectedLight.directDiffuse *= 0.35 + 0.65 * vCiel;`;
/** (le banc vérifie que three n'a pas changé ses morceaux de shader) */
export const MORCEAUX = () => ({
  peau: !!PEAU_THREE, os: THREE.ShaderChunk.skinning_vertex.includes('vec4 skinned = vec4( 0.0 );'), rugosite: THREE.ShaderChunk.roughnessmap_fragment.includes('float roughnessFactor'),
  boucle: ['#include <lights_fragment_begin>', '#include <lights_fragment_maps>', '#include <lights_fragment_end>', '#include <lights_physical_pars_fragment>'].every((m) => THREE.ShaderLib.physical.fragmentShader.includes(m))
    && ['#include <beginnormal_vertex>', '#include <skinning_vertex>', '#include <skinning_pars_vertex>', '#include <common>'].every((m) => THREE.ShaderLib.physical.vertexShader.includes(m)),
});

/**
 * Éclaire une matière (un MeshStandardMaterial) comme un `genre` (GENRES). tete : un morceau de la tête posée sur le corps
 * (le menton fait son ombre sur le cou) ; zone : la pièce du corps (ZONES). À appeler avant les autres onBeforeCompile : ils s'y ajoutent.
 */
export function eclairer(m, genre, { tete = false, zone = 'corps' } = {}) {
  const G = GENRES[genre], Z = ZONES[zone] ?? ZONES.corps; if (!G || !m.isMeshStandardMaterial) return m;
  const peau = genre === 'peau' ? 'toute' : genre === 'tissu' ? 'partie' : null;
  m.defines = { ...m.defines, LAMPES_JEU: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${SOMMET}`)
      .replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>${CORPS_GLSL(Z)}`)
      .replace('#include <skinbase_vertex>', OS_LUS).replace('#include <skinnormal_vertex>', NORMALE_OS)
      .replace('#include <beginnormal_vertex>', `${DEBUT}\n#include <beginnormal_vertex>`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>${tete ? APRES_TETE : APRES_OS(Z)}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${FRAGMENT}`)
      .replace('#include <lights_fragment_begin>', `${ECLAIRER(G, peau)}\n#include <lights_fragment_begin>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${APRES_THREE(genre)}\n#endif`);
    if (genre === 'peau' && PEAU_THREE) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', PEAU_THREE);
  };
  m.customProgramCacheKey = () => `bola-lumiere-v5:${genre}:${tete ? 't' : ''}:${Z.join('')}`;
  m.onBeforeRender = avantRendu;
  m.needsUpdate = true;
  return m;
}

// ── la lumière d'une scène ──
const NEUTRE = { lampes: [], eclats: [], ciel: [0.35, 0.36, 0.38], rebond: [0.1, 0.1, 0.1] };
const lues = new WeakMap(), c0 = new THREE.Color(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
/** Une scène qui n'a pas dit sa lumière : ses lumières de three, traduites (les quatre plus fortes, plus l'ambiance). */
export function lumiereDe(scene) {
  let L = lues.get(scene);
  if (!L) { L = { lumieres: [], lampes: [], eclats: [], ciel: [0, 0, 0], rebond: [0, 0, 0] }; scene.traverse((o) => { if (o.isLight) L.lumieres.push(o); }); L.lumieres.sort((a, b) => b.intensity - a.intensity); lues.set(scene, L); }
  L.lampes.length = L.eclats.length = 0; const e = (scene.environment ? (scene.environmentIntensity ?? 1) * 0.5 : 0) + 1e-3; L.ciel.fill(e); L.rebond.fill(e * 0.45);
  for (const l of L.lumieres) {
    if (!l.visible) continue; const k = l.intensity / Math.PI; c0.copy(l.color).multiplyScalar(k);
    if (l.isHemisphereLight) { L.ciel[0] += c0.r; L.ciel[1] += c0.g; L.ciel[2] += c0.b; c0.copy(l.groundColor).multiplyScalar(k); L.rebond[0] += c0.r; L.rebond[1] += c0.g; L.rebond[2] += c0.b; continue; }
    if (l.isAmbientLight) { for (const t of [L.ciel, L.rebond]) { t[0] += c0.r; t[1] += c0.g; t[2] += c0.b; } continue; }
    if (L.lampes.length >= 4) continue;
    p0.setFromMatrixPosition(l.matrixWorld); if (l.isDirectionalLight) p0.sub(p1.setFromMatrixPosition(l.target.matrixWorld));
    L.lampes.push([p0.x, p0.y, p0.z, l.isDirectionalLight ? 0 : 1]); L.eclats.push([c0.r, c0.g, c0.b]);
  }
  return L;
}
const vue = new THREE.Vector4();
let scenePosee = null, vuePosee = null, imagePosee = -1;
/** Pose la lumière de la scène, vue de la caméra (three l'appelle avant chaque dessin ; le compte n'est refait qu'à chaque rendu). */
function avantRendu(renderer, scene, camera) {
  const image = renderer.info.render.frame; if (scene === scenePosee && camera === vuePosee && image === imagePosee) return;
  scenePosee = scene; vuePosee = camera; imagePosee = image;
  const L = scene.userData.lumiere ?? (scene.isScene ? lumiereDe(scene) : NEUTRE), m = camera.matrixWorldInverse.elements, C = ['x', 'y', 'z', 'w'];
  for (let i = 0; i < 4; i++) {
    const [x, y, z, w] = L.lampes[i] ?? [0, 1, 0, 0], e = L.eclats[i] ?? [0, 0, 0], c = C[i];
    U.uMX.value[c] = x; U.uMY.value[c] = y; U.uMZ.value[c] = z; U.uLW.value[c] = w;
    U.uLX.value[c] = m[0] * x + m[4] * y + m[8] * z + m[12] * w; U.uLY.value[c] = m[1] * x + m[5] * y + m[9] * z + m[13] * w; U.uLZ.value[c] = m[2] * x + m[6] * y + m[10] * z + m[14] * w;
    U.uER.value[c] = e[0]; U.uEG.value[c] = e[1]; U.uEB.value[c] = e[2];
  }
  U.uPixel.value = 2 / Math.max(1, camera.projectionMatrix.elements[5] * renderer.getCurrentViewport(vue).w);
  U.uCiel.value.fromArray(L.ciel); U.uRebond.value.fromArray(L.rebond); U.uHaut.value.set(m[4], m[5], m[6], camera.matrixWorld.elements[13]);
}
/** Les capsules qu'un corps lit pour ses ombres propres : 10, toutes ; moins, celles de sa zone (ZONES) ; 0, aucune. La qualité. */
let capsules = 10;
export const reglerCapsules = (n) => { U.uCapsules.value = capsules = Math.max(0, Math.min(PAIRES.length, n | 0)); };
/** (rendu/loin.js) La pièce qui va se dessiner est petite à l'image : au plus n capsules ; sans rien, retour au réglage. */
export const capsulesAuPlus = (n = 10) => { U.uCapsules.value = Math.min(capsules, n); };

// ── les articulations, à la fin de la texture d'os ──
/** La texture d'os d'un squelette, avec la place des articulations au bout. */
export function preparerOs(sk) {
  const t = Math.ceil(Math.sqrt(sk.bones.length * 4 + JOINTS.length) / 4) * 4, M = new Float32Array(t * t * 4);
  M.set(sk.boneMatrices.subarray(0, sk.bones.length * 16)); sk.boneMatrices = M;
  sk.boneTexture = new THREE.DataTexture(M, t, t, THREE.RGBAFormat, THREE.FloatType); sk.boneTexture.needsUpdate = true;
  return sk;
}
/** Écrit où sont les articulations du joueur (dans le monde), une fois ses os posés. */
export function ecrireJoints(perso) {
  const sk = perso.squelette, os = perso.os; if (!sk?.boneTexture || !os) return;
  const M = sk.boneMatrices, d = M.length - JOINTS.length * 4;
  for (let i = 0; i < JOINTS.length; i++) {
    const [nom, r, plus] = JOINTS[i], b = os[nom]; if (!b) { M[d + i * 4 + 3] = 0; continue; }
    p0.setFromMatrixPosition(b.matrixWorld); if (plus) p0.addScaledVector(p1.set(M[d + i * 4 - 4], M[d + i * 4 - 3], M[d + i * 4 - 2]).sub(p0), -plus);
    M[d + i * 4] = p0.x; M[d + i * 4 + 1] = p0.y; M[d + i * 4 + 2] = p0.z; M[d + i * 4 + 3] = r;
  }
}
