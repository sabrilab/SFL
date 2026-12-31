// L'image finale du match (22/12/2026, Sabri : « un réalisme digne de Unreal Engine avec Fortnite […] il faut que tu
// rebosses les shaders »). Un seul module pour tous les décors (plateau.js, plateau-hippodrome.js, plateau-code.js) : la
// scène dans une cible à grande dynamique, un halo, puis UN passage qui fait tout le reste.
//
// Avant, trois passages plein écran se suivaient (OutputPass, FXAAPass, un étalonnage), après un UnrealBloomPass de treize
// passages : sur un téléphone, chaque passage plein écran relit et réécrit toute l'image en mémoire. Ici :
//   halo     : la part brillante de la scène, moyennée tout de suite au quart (16 pixels par lecture, pondérés pour qu'un
//              point très fort ne scintille pas), puis descendue et remontée d'une taille à l'autre (le « dual filter » des
//              téléphones) : un halo large et doux pour moins d'un dixième du prix de l'ancien ;
//   final    : l'anticrénelage (FXAA, sur la clarté que l'œil verra), une pointe de netteté prise dans les mêmes lectures,
//              le halo, l'exposition, la courbe de ton, l'étalonnage, le vignettage et un tramage d'un demi-ton (plus de
//              bandes dans les dégradés sombres de la salle).
//
// Le flou d'arrière-plan (22/12, l'accueil, les célébrations et les ralentis ; jamais en jeu) : l'image nette garde ce qui est à
// portée, le reste passe par une copie réduite, où seuls les pixels lointains comptent (un joueur net ne bave pas sur le
// décor), brassée sur un disque comme dans une optique (les projecteurs deviennent des ronds). Deux passages réduits et deux
// lectures de plus au final ; rien du tout quand `flou.force` vaut 0.
// (23/12, Bola : « le flou d'optique, il est trop puissant, donc ça fait pas réaliste ») Le disque d'un point suit maintenant celui d'une
// vraie caméra de match : il grandit comme 1 − net / distance, jusqu'à `flou.rayon` (une part de la hauteur de l'image) à l'infini. Avant,
// 3,4 % de l'image dès quatre fois la distance de mise au point : une maquette vue de près ; maintenant, 1 % au plus, et le fond se lit.
// `force` ouvre l'optique peu à peu (le disque grandit), au lieu de fondre deux images. Un flou léger passe par une copie à la moitié ;
// au quart, elle serait déjà plus floue que lui.
//
// La courbe de ton (TON) : les couleurs restent franches et ne virent pas (la base est celle de Khronos PBR Neutral : on
// comprime le canal le plus fort et les deux autres suivent), avec un genou plus long, une courbe en S en clarté perçue, des
// ombres légèrement froides et des lumières légèrement chaudes. ACES, la courbe d'avant, écrasait les noirs de la salle et
// jaunissait les peaux. La même courbe sert à la réalité augmentée, dessinée sans ce passage (poserTon).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/** Dire à la carte de jeter la profondeur : pas dans le Safari d'un iPhone, où cet appel a donné des images noires (WebKit 280799, des Safari 18). */
const JETER = !/Apple/.test(globalThis.navigator?.vendor ?? '');

const V = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 1.0, 1.0 ); }';

/** La courbe de ton : de la lumière (linéaire, déjà multipliée par l'exposition) à l'écran (linéaire, 0 à 1). */
export const TON = `
vec3 tonBola( vec3 c ) {
  c = max( c, vec3( 0.0 ) );
  float pic = max( c.r, max( c.g, c.b ) );
  const float D = 0.5;
  if ( pic > D ) {
    float r = 1.0 - D, n = 1.0 - r * r / ( pic + r - D );
    c *= n / pic;
    c = mix( c, vec3( n ), 1.0 - 1.0 / ( 0.16 * ( pic - n ) + 1.0 ) );
  }
  return c;
}`;

// (les matières dessinées droit à l'écran, sans ce passage : la réalité augmentée) CustomToneMapping de three prend la même
// courbe ; three n'offre pas d'autre porte que son morceau de shader
const TROU = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
/** Règle un renderer : la courbe de ton du jeu, l'exposition, la sortie en sRGB. */
export function poserTon(renderer, exposition = 1) {
  const S = THREE.ShaderChunk;
  if (S.tonemapping_pars_fragment.includes(TROU)) S.tonemapping_pars_fragment = S.tonemapping_pars_fragment.replace(TROU, `${TON}\nvec3 CustomToneMapping( vec3 color ) { return tonBola( color * toneMappingExposure ); }`);
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = exposition;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}

/** Les réglages de l'étalonnage (valeurs de départ ; chaque décor pose les siens : image.regler). */
const REGLAGES = {
  halo: 0.5, seuil: 1.1, // le halo : sa force, et la clarté (après exposition) d'où il part
  contraste: 0.22, // la courbe en S, en clarté perçue (0 : aucune)
  couleur: 0.16, // l'éclat des teintes sourdes (les teintes déjà vives et les peaux bougent peu)
  froid: [0.965, 0.99, 1.05], chaud: [1.02, 1.0, 0.965], // les ombres et les lumières
  noir: [0, 0, 0], // le pied des noirs
  vignette: 0.16, nettete: 0.35,
};

// ce qu'un pixel a de flou (0 : net, 1 : à l'infini), d'après sa distance à la caméra ; uOptique : proche × loin, loin, loin − proche
const NETTETE = `
uniform sampler2D tProf; uniform vec3 uOptique; uniform float uNet;
float part( vec2 p ) { float z = uOptique.x / ( uOptique.y - texture2D( tProf, p ).r * uOptique.z ); return clamp( ( z - uNet ) / z, 0.0, 1.0 ); }`;
// la copie réduite : la moyenne de ce qui est flou seulement (la couleur multipliée par sa part, et la part). (30/12, le jury : « un liseré orangé
// autour des bras », à l'accueil) Chaque pixel du bloc est lu en son centre, sa couleur et sa distance ensemble : lue entre quatre pixels, la couleur
// prenait de la peau au bord d'un bras, la distance disait « fond », et le disque l'étalait en halo.
const F_LOIN = `uniform sampler2D tSource; uniform float uBloc; varying vec2 vUv;
${NETTETE}
void main() {
  vec2 n = vec2( textureSize( tSource, 0 ) ), b = floor( vUv * n - 0.5 * uBloc + 0.5 ) + 0.5; vec4 s = vec4( 0.0 ); int cote = int( uBloc );
  for ( int j = 0; j < 4; j ++ ) for ( int i = 0; i < 4; i ++ ) {
    if ( i >= cote || j >= cote ) continue;
    vec2 p = ( b + vec2( float( i ), float( j ) ) ) / n; float k = smoothstep( 0.015, 0.15, part( p ) );
    s += vec4( clamp( texture2D( tSource, p ).rgb, vec3( 0.0 ), vec3( 30.0 ) ) * k, k );
  }
  gl_FragColor = s / ( uBloc * uBloc );
}`;
// puis le disque : vingt lectures en spirale, d'autant plus large que le pixel est loin
const F_DISQUE = `uniform sampler2D tSource; uniform vec2 uRayon; varying vec2 vUv;
${NETTETE}
void main() {
  float r = max( part( vUv ), 0.35 ); vec4 s = texture2D( tSource, vUv );
  for ( int i = 0; i < 20; i ++ ) { float k = float( i ), a = k * 2.39996; s += texture2D( tSource, vUv + vec2( cos( a ), sin( a ) ) * sqrt( ( k + 0.6 ) / 20.0 ) * r * uRayon ); }
  gl_FragColor = vec4( s.rgb / max( s.a, 1e-3 ), 1.0 );
}`;
const F_CLAIR = `uniform sampler2D tSource; uniform vec2 uPas; uniform float uSeuil; uniform float uExpo; varying vec2 vUv;
vec4 clair( vec2 o ) {
  vec3 c = min( texture2D( tSource, vUv + o * uPas ).rgb * uExpo, vec3( 40.0 ) );
  float l = max( c.r, max( c.g, c.b ) ), g = 0.5 * uSeuil, k = clamp( l - uSeuil + g, 0.0, 2.0 * g );
  c *= max( l - uSeuil, k * k / ( 4.0 * g + 1e-4 ) ) / max( l, 1e-4 );
  return vec4( c, 1.0 ) / ( 1.0 + max( c.r, max( c.g, c.b ) ) );
}
void main() {
  vec4 s = clair( vec2( -1.0, -1.0 ) ) + clair( vec2( 1.0, -1.0 ) ) + clair( vec2( -1.0, 1.0 ) ) + clair( vec2( 1.0, 1.0 ) );
  gl_FragColor = vec4( s.rgb / s.a, 1.0 );
}`;
const F_BAS = `uniform sampler2D tSource; uniform vec2 uPas; varying vec2 vUv;
void main() {
  vec3 s = texture2D( tSource, vUv ).rgb * 4.0;
  s += texture2D( tSource, vUv - uPas ).rgb + texture2D( tSource, vUv + uPas ).rgb
    + texture2D( tSource, vUv + vec2( uPas.x, - uPas.y ) ).rgb + texture2D( tSource, vUv - vec2( uPas.x, - uPas.y ) ).rgb;
  gl_FragColor = vec4( s / 8.0, 1.0 );
}`;
const F_HAUT = `uniform sampler2D tSource; uniform vec2 uPas; uniform float uPoids; varying vec2 vUv;
void main() {
  vec2 h = uPas * 0.5;
  vec3 s = texture2D( tSource, vUv + vec2( -2.0 * h.x, 0.0 ) ).rgb + texture2D( tSource, vUv + vec2( 2.0 * h.x, 0.0 ) ).rgb
    + texture2D( tSource, vUv + vec2( 0.0, 2.0 * h.y ) ).rgb + texture2D( tSource, vUv + vec2( 0.0, -2.0 * h.y ) ).rgb
    + 2.0 * ( texture2D( tSource, vUv + vec2( -h.x, h.y ) ).rgb + texture2D( tSource, vUv + h ).rgb
    + texture2D( tSource, vUv + vec2( h.x, -h.y ) ).rgb + texture2D( tSource, vUv - h ).rgb );
  gl_FragColor = vec4( s / 12.0 * uPoids, 1.0 );
}`;
const F_FINAL = `uniform sampler2D tScene; uniform sampler2D tHalo; uniform vec2 uPas; uniform float uExpo; uniform float uHalo; uniform float uLissage; uniform float uFin;
uniform float uContraste; uniform float uCouleur; uniform float uVignette; uniform float uNettete; uniform float uTemps;
uniform vec3 uFroid; uniform vec3 uChaud; uniform vec3 uNoir; varying vec2 vUv;
#ifdef FLOU
uniform sampler2D tFlou; uniform float uDisque;
${NETTETE}
#endif
${TON}
const vec3 LUMA = vec3( 0.2126, 0.7152, 0.0722 );
// un pixel de l'image, le fond flou compris : (30/12, le jury : « des bords crénelés ») l'anticrénelage cherche les bords dans l'image que l'on verra.
// Avant, il lissait l'image nette, puis le fond flou, posé par-dessus au pixel près, recoupait le contour des joueurs en escalier.
vec3 brute( vec2 p ) {
  vec3 c = texture2D( tScene, p ).rgb;
  #ifdef FLOU
  float k = smoothstep( 0.1, 0.55, part( p ) * uDisque ); if ( k > 0.0 ) c = mix( c, texture2D( tFlou, p ).rgb, k );
  #endif
  return c;
}
// la clarté perçue d'un pixel (une courbe de ton approchée : elle ne sert qu'à trouver les bords)
float clarte( vec3 c ) { float l = max( dot( c, uExpo * vec3( 0.299, 0.587, 0.114 ) ), 0.0 ); return sqrt( 1.6 * l / ( l + 0.6 ) ); } // (c : tel qu'il est lu, avant l'exposition)
float cl( vec2 p ) { return clarte( brute( p ) ); }
vec3 versEcran( vec3 c ) { return mix( 1.055 * pow( max( c, vec3( 0.0 ) ), vec3( 0.41666 ) ) - 0.055, c * 12.92, step( c, vec3( 0.0031308 ) ) ); }
// un pixel de la scène, tel qu'il sera vu : ton, S, teintes (en clarté perçue)
vec3 developper( vec3 c, vec3 halo ) {
  c = versEcran( tonBola( c + halo ) );
  c = mix( c, c * c * ( 3.0 - 2.0 * c ), uContraste );
  float l = dot( c, LUMA ), s = max( c.r, max( c.g, c.b ) ) - min( c.r, min( c.g, c.b ) );
  float peau = smoothstep( 0.02, 0.2, c.r - c.g ) * smoothstep( 0.0, 0.12, c.g - c.b );
  c = mix( vec3( l ), c, 1.0 + uCouleur * ( 1.0 - s ) * ( 1.0 - 0.6 * peau ) );
  c *= mix( uFroid, uChaud, smoothstep( 0.08, 0.75, l ) );
  return c;
}
void main() {
  vec3 brut = brute( vUv ), centre = brut * uExpo, halo = texture2D( tHalo, vUv ).rgb * uHalo;
  vec3 c = developper( centre, halo );
  if ( uLissage + uNettete > 0.0 ) {
    float M = clarte( brut ), N = cl( vUv + vec2( 0.0, uPas.y ) ), S = cl( vUv - vec2( 0.0, uPas.y ) ), E = cl( vUv + vec2( uPas.x, 0.0 ) ), W = cl( vUv - vec2( uPas.x, 0.0 ) );
    float haut = max( M, max( max( N, S ), max( E, W ) ) ), bas = min( M, min( min( N, S ), min( E, W ) ) ), ecart = haut - bas;
    if ( uLissage > 0.0 && ecart > max( 0.04, haut * 0.1 ) ) {
      // un bord : FXAA. Le pixel voisin est lu à part et développé lui aussi : un bord entre un projecteur et le noir se
      // mélange tel qu'on le voit, pas en lumière (il resterait en escalier)
      float NE = cl( vUv + uPas ), NW = cl( vUv + vec2( -uPas.x, uPas.y ) ), SE = cl( vUv + vec2( uPas.x, -uPas.y ) ), SW = cl( vUv - uPas );
      float flou = smoothstep( 0.0, 1.0, clamp( abs( ( 2.0 * ( N + S + E + W ) + NE + NW + SE + SW ) / 12.0 - M ) / ecart, 0.0, 1.0 ) ); flou = flou * flou * 0.7;
      float h = abs( N + S - 2.0 * M ) * 2.0 + abs( NE + SE - 2.0 * E ) + abs( NW + SW - 2.0 * W ), v = abs( E + W - 2.0 * M ) * 2.0 + abs( NE + NW - 2.0 * N ) + abs( SE + SW - 2.0 * S );
      bool couche = h >= v;
      float un = couche ? N : E, deux = couche ? S : W, g1 = abs( un - M ), g2 = abs( deux - M ), sens = g1 >= g2 ? 1.0 : -1.0, autre = g1 >= g2 ? un : deux;
      vec2 trav = ( couche ? vec2( 0.0, uPas.y ) : vec2( uPas.x, 0.0 ) ) * sens, axe = couche ? vec2( uPas.x, 0.0 ) : vec2( 0.0, uPas.y );
      float mil = ( M + autre ) * 0.5, seuil = max( g1, g2 ) * 0.25;
      #ifdef FLOU
      #define ENTRE( q ) ( 0.5 * ( cl( q ) + cl( ( q ) + trav ) ) ) // (la distance ne se lit pas entre deux pixels)
      vec2 p = vUv; float dA = 1.0, dB = 1.0, eA = 0.0, eB = 0.0; bool fA = false, fB = false;
      #else
      #define ENTRE( q ) cl( q )
      vec2 p = vUv + trav * 0.5; float dA = 1.0, dB = 1.0, eA = 0.0, eB = 0.0; bool fA = false, fB = false;
      #endif
      for ( int i = 0; i < 6; i ++ ) {
        float saut = i < 2 ? 1.0 : i < 4 ? 2.0 : 4.0;
        if ( ! fA ) { eA = ENTRE( p + axe * dA ) - mil; fA = abs( eA ) >= seuil; if ( ! fA ) dA += saut; }
        if ( ! fB ) { eB = ENTRE( p - axe * dB ) - mil; fB = abs( eB ) >= seuil; if ( ! fB ) dB += saut; }
        if ( fA && fB ) break;
      }
      bool bon = ( ( dA < dB ? eA : eB ) >= 0.0 ) != ( M - mil >= 0.0 );
      float f = max( flou, bon ? 0.5 - min( dA, dB ) / ( dA + dB ) : 0.0 );
      #ifdef FLOU
      // (31/12, à côté de son image : « SFL » et « BOLA » baveux) à la page du début, quatre échantillons par pixel lissent déjà les bords : FXAA ne garde
      // toute sa force que là où le joueur se découpe sur le fond flou ; sur lui, il brouillait les lettres et les bandes
      if ( uFin > 0.0 ) { float ici = part( vUv ), la = max( max( abs( part( vUv + vec2( 0.0, uPas.y ) ) - ici ), abs( part( vUv - vec2( 0.0, uPas.y ) ) - ici ) ), max( abs( part( vUv + vec2( uPas.x, 0.0 ) ) - ici ), abs( part( vUv - vec2( uPas.x, 0.0 ) ) - ici ) ) ); f *= mix( 1.0, smoothstep( 0.02, 0.12, la * uDisque ), uFin ); }
      #endif
      c = mix( c, developper( brute( vUv + trav ) * uExpo, halo ), f );
    } else {
      // pas un bord : un peu de netteté (ce que le pixel a de plus que ses voisins), bornée
      c += clamp( ( M - ( N + S + E + W ) * 0.25 ) * uNettete, -0.05, 0.05 );
    }
  }
  vec2 d = vUv - 0.5;
  c *= 1.0 - uVignette * smoothstep( 0.12, 0.62, dot( d, d ) * 1.5 );
  c = c * ( 1.0 - uNoir ) + uNoir;
  // le tramage : un demi-ton de bruit, contre les bandes
  c += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy + fract( uTemps ) * 61.0, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;
  gl_FragColor = vec4( clamp( c, 0.0, 1.0 ), 1.0 );
}`;

const passage = (fragmentShader, uniforms, plus = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...plus });

/**
 * L'ordre du dessin (23/12). three range par matière, donc joueur par joueur : la peau, le maillot, le short, puis on recommence au suivant,
 * et la carte graphique change de programme à chaque pièce (plus de quatre-vingts fois par image). Le décor garde cet ordre ; les corps
 * passent après lui, toutes les peaux, puis tous les maillots… : huit programmes, une fois chacun.
 * (25/12) Les corps passent maintenant les premiers, puis la pelouse, puis le reste : ce qu'ils cachent (l'herbe des alentours sous le terrain, le
 * ciel) n'est plus calculé pour rien sur les téléphones qui ne trient pas les pixels eux-mêmes.
 */
const rangDe = (o) => (o.isSkinnedMesh ? 0 : o.name === 'plan_sol' ? 1 : 2);
const ordre = (renderer) => {
  const programme = (m) => renderer.properties.get(m).currentProgram?.id ?? 0;
  return (a, b) => {
    if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
    if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
    const rang = rangDe(a.object), autre = rangDe(b.object); if (rang !== autre) return rang - autre;
    if (!rang) { const d = programme(a.material) - programme(b.material); if (d) return d; }
    return a.material.id - b.material.id || a.z - b.z || a.id - b.id;
  };
};

/** L'image finale d'un décor. options : { largeur, hauteur, msaa (0 ou 4), lissage (FXAA), etages (tailles du halo) }.
 *  Rend { regler(reglages), reglages, halo: { enabled }, lissage: { enabled }, flou: { force, net, rayon, permis }, setSize, rendre(scene, camera, t), compacter(oui), chauffer, dispose }. */
export function creerImage(renderer, { largeur = 1, hauteur = 1, msaa = 0, lissage = true, etages = 5 } = {}) {
  const options = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  const scene = new THREE.WebGLRenderTarget(1, 1, { ...options, depthBuffer: true, samples: msaa });
  scene.texture.name = 'image_scene'; renderer.setOpaqueSort(ordre(renderer));
  // (25/12) quatre octets par pixel au lieu de huit (onze bits par couleur, sans transparence) : le halo, large et doux, n'a pas besoin de plus
  const serre = renderer.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : {};
  const tailles = Array.from({ length: etages }, (_, i) => { const r = new THREE.WebGLRenderTarget(1, 1, { ...options, ...serre }); r.texture.name = `image_halo_${i}`; return r; });
  const source = () => ({ value: null }), pas = () => ({ value: new THREE.Vector2() });
  const uExpo = { value: 1 }, gl = renderer.getContext();
  const mClair = passage(F_CLAIR, { tSource: source(), uPas: pas(), uSeuil: { value: 1 }, uExpo });
  const mBas = passage(F_BAS, { tSource: source(), uPas: pas() });
  const mHaut = passage(F_HAUT, { tSource: source(), uPas: pas(), uPoids: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const u = { tScene: { value: scene.texture }, tHalo: { value: tailles[0].texture }, uPas: pas(), uExpo, uHalo: { value: 0 }, uLissage: { value: 1 }, uFin: { value: 0 }, uTemps: { value: 0 },
    uContraste: { value: 0 }, uCouleur: { value: 0 }, uVignette: { value: 0 }, uNettete: { value: 0 }, uFroid: { value: new THREE.Vector3(1, 1, 1) }, uChaud: { value: new THREE.Vector3(1, 1, 1) }, uNoir: { value: new THREE.Vector3() } };
  const mFinal = passage(F_FINAL, u);
  // le flou d'arrière-plan : force (0 à 1), net (la distance où l'image cesse d'être nette, en m), rayon (celui d'un point à l'infini, en
  // part de la hauteur de l'image)
  const flou = { force: 0, net: 4, rayon: 0.0045, permis: true }, optique = { tProf: { value: null }, uOptique: { value: new THREE.Vector3(1, 1, 0) }, uNet: { value: 4 } };
  let loins = null, mLoin = null, mDisque = null, mFlou = null, reduit = 4;
  const taillerFlou = () => { for (const t of loins) t.setSize(Math.max(1, Math.round(scene.width / reduit)), Math.max(1, Math.round(scene.height / reduit))); };
  function preparerFlou() {
    const r = flou.rayon * scene.height < 8 ? 2 : 4;
    if (loins) { if (r !== reduit) { reduit = r; taillerFlou(); } return; }
    reduit = r;
    loins = [0, 1].map((i) => { const t = new THREE.WebGLRenderTarget(1, 1, options); t.texture.name = `image_flou_${i}`; return t; });
    taillerFlou();
    mLoin = passage(F_LOIN, { tSource: { value: scene.texture }, uBloc: { value: 4 }, ...optique });
    mDisque = passage(F_DISQUE, { tSource: { value: loins[0].texture }, uRayon: pas(), ...optique });
    mFlou = passage(F_FINAL, { ...u, ...optique, tFlou: { value: loins[1].texture }, uDisque: { value: 0 } }, { defines: { FLOU: 1 } });
  }
  /**
   * La profondeur de la scène en texture, pour le flou. (25/12) Posée une fois pour toutes : elle ne coûte pas plus qu'une profondeur que personne ne
   * lit, et l'enlever puis la remettre refaisait toute la cible (dix fois par match, à l'image même où commence une fête ou un ralenti). Avec du
   * multi-échantillonnage (l'ordinateur puissant), il faudrait la résoudre à chaque image : là, elle n'est posée que tant que le flou la lit.
   */
  function profondeur(oui) {
    oui ||= !msaa;
    if (!!scene.depthTexture === oui) return;
    const l = scene.width, h = scene.height; scene.dispose(); scene.depthTexture?.dispose();
    scene.depthTexture = oui ? new THREE.DepthTexture(l, h) : null; optique.tProf.value = scene.depthTexture;
  }
  function passerFlou(camera) {
    const n = camera.near, f = camera.far; optique.uOptique.value.set(n * f, f, f - n); optique.uNet.value = flou.net;
    mLoin.uniforms.uBloc.value = reduit; dessiner(mLoin, loins[0]);
    const r = flou.rayon * flou.force; mDisque.uniforms.uRayon.value.set((r * scene.height) / scene.width, r); dessiner(mDisque, loins[1]);
    mFlou.uniforms.uDisque.value = (r * scene.height) / reduit;
  }
  const plan = new FullScreenQuad(mFinal);
  const reglages = { ...REGLAGES };
  const halo = { enabled: true }, lisse = { enabled: lissage };
  const dessiner = (m, cible, vider = true) => { plan.material = m; renderer.autoClear = vider; renderer.setRenderTarget(cible); plan.render(renderer); };

  function regler(r = {}) {
    Object.assign(reglages, r);
    mClair.uniforms.uSeuil.value = reglages.seuil;
    u.uContraste.value = reglages.contraste; u.uCouleur.value = reglages.couleur; u.uVignette.value = reglages.vignette; u.uNettete.value = reglages.nettete;
    u.uFroid.value.fromArray(reglages.froid); u.uChaud.value.fromArray(reglages.chaud); u.uNoir.value.fromArray(reglages.noir);
  }
  function setSize(w, h) {
    scene.setSize(w, h); u.uPas.value.set(1 / w, 1 / h);
    // le premier étage du halo au quart, puis de moitié en moitié
    let a = Math.max(1, Math.round(w / 4)), b = Math.max(1, Math.round(h / 4));
    if (loins) taillerFlou();
    for (const t of tailles) { t.setSize(a, b); a = Math.max(1, Math.round(a / 2)); b = Math.max(1, Math.round(b / 2)); }
  }
  /**
   * (25/12) La scène en quatre octets par pixel au lieu de huit : la moitié de ce que la carte graphique écrit puis relit à chaque image. Pour
   * une machine lente : un ciel ou une salle sombre y ont moins de demi-tons (le tramage du passage final les fond).
   */
  function compacter(oui) {
    const f = oui && serre.type ? serre : { type: options.type, format: THREE.RGBAFormat }; if (scene.texture.type === f.type) return;
    scene.dispose(); Object.assign(scene.texture, f);
  }
  /** (31/12, tous les juges : « un contour à facettes ») À l'accueil, un joueur ou deux et rien qui court : quatre échantillons par pixel, les bords des bras, de la main et du short sont lisses. Le match garde les siens. */
  function affiner(oui) { const n = oui ? 4 : msaa; if (scene.samples === n) return; scene.dispose(); scene.samples = n; }
  /** Le halo de la cible de scène, dans tailles[0]. */
  function passerHalo() {
    mClair.uniforms.tSource.value = scene.texture; mClair.uniforms.uPas.value.set(1 / scene.width, 1 / scene.height);
    dessiner(mClair, tailles[0]);
    for (let i = 1; i < tailles.length; i++) { const s = tailles[i - 1]; mBas.uniforms.tSource.value = s.texture; mBas.uniforms.uPas.value.set(1 / s.width, 1 / s.height); dessiner(mBas, tailles[i]); }
    // la remontée : chaque étage s'ajoute au précédent (le plus large pèse autant que les autres : un voile, pas un anneau)
    for (let i = tailles.length - 1; i > 0; i--) { const s = tailles[i]; mHaut.uniforms.tSource.value = s.texture; mHaut.uniforms.uPas.value.set(1 / s.width, 1 / s.height); mHaut.uniforms.uPoids.value = 0.85; dessiner(mHaut, tailles[i - 1], false); }
  }
  function rendre(sc, camera, t = 0) {
    const auto = renderer.autoClear; renderer.autoClear = true;
    const floute = flou.permis && flou.force > 0.01 && !!camera?.isPerspectiveCamera; if (floute) preparerFlou(); profondeur(floute);
    // (sc : une scène, ou une fonction qui dessine elle-même dans la cible qu'on lui donne : la rue et l'intérieur d'une maison, aventure/maisons-vue.js)
    renderer.setRenderTarget(scene); if (typeof sc === 'function') sc(scene); else renderer.render(sc, camera);
    // (25/12) la profondeur ne sert plus après la scène (sauf au flou, qui la lit) : la carte d'un téléphone, qui dessine par tuiles, n'a pas à
    // l'écrire en mémoire (trois mégaoctets par image). Pas chez Apple (JETER)
    if (JETER && !floute && !scene.samples) { renderer.setRenderTarget(scene); gl.invalidateFramebuffer?.(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); }
    uExpo.value = renderer.toneMappingExposure; u.uTemps.value = t % 64;
    u.uLissage.value = lisse.enabled ? 1 : 0; u.uFin.value = scene.samples > msaa ? 0.65 : 0; u.uHalo.value = halo.enabled ? reglages.halo / tailles.length : 0;
    if (halo.enabled) passerHalo();
    if (floute) passerFlou(camera);
    dessiner(floute ? mFlou : mFinal, null);
    renderer.autoClear = auto;
  }
  regler(); setSize(largeur, hauteur);
  return {
    regler, reglages, halo, lissage: lisse, flou, setSize, rendre, compacter, affiner,
    /** La chauffe : les programmes des passages, liés hors du premier match ; (25/12) ceux du flou d'arrière-plan aussi. */
    chauffer() {
      const auto = renderer.autoClear, bout = tailles[tailles.length - 1]; preparerFlou(); profondeur(true);
      passerHalo(); dessiner(mFinal, bout); dessiner(mLoin, loins[0]); dessiner(mDisque, loins[1]); dessiner(mFlou, bout); renderer.setRenderTarget(null); renderer.autoClear = auto;
    },
    /**
     * (25/12) La chauffe d'une scène : ses programmes liés (sans bloquer, là où le navigateur sait), puis tout ce qui y est visible dessiné une fois, dans une
     * cible minuscule pareille à la vraie. Le programme d'une matière dépend de la cible (la courbe de ton et la sortie en sRGB n'y sont pas) : liés
     * sans elle, il y en avait un de trop par matière, et le bon attendait la première image. Les tampons et les textures partent avec le dessin.
     */
    async essayer(sc, camera) {
      const avant = renderer.getRenderTarget(), petite = new THREE.WebGLRenderTarget(8, 8, { type: scene.texture.type, format: scene.texture.format, samples: msaa }); // (au même format : la carte graphique d'un iPhone prépare aussi son dessin pour lui)
      try { renderer.setRenderTarget(petite); const lies = renderer.compileAsync(sc, camera); renderer.setRenderTarget(avant); await lies; } catch { /* le dessin qui suit liera */ }
      renderer.setRenderTarget(petite); renderer.render(sc, camera); renderer.setRenderTarget(avant); petite.dispose();
    },
    dispose() { scene.depthTexture?.dispose(); scene.dispose(); for (const t of [...tailles, ...(loins ?? [])]) t.dispose(); for (const m of [mClair, mBas, mHaut, mFinal, mLoin, mDisque, mFlou]) m?.dispose(); plan.dispose(); },
  };
}
