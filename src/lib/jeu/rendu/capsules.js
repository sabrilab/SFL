// Les ombres douces des joueurs et du ballon (22/12/2026, Bola : « un réalisme digne de Unreal Engine avec Fortnite […] il
// faut que tu rebosses les shaders »). Chaque corps est treize capsules (tronc, épaules, tête, cuisses, tibias, pieds, bras,
// avant-bras) posées sur ses os ; pour chaque lampe, chaque capsule peint son ombre sur une carte du sol vue de dessus, et la
// pelouse lit cette carte (rendu/pelouse.js). C'est la méthode des « capsule shadows » d'Unreal :
//   - l'ombre est nette au pied, floue à la tête : le bord s'étale avec la hauteur (la lampe a une taille, `tan`) ;
//   - quatre projecteurs font quatre ombres, comme dans un vrai stade le soir, au prix d'un seul appel de dessin ;
//   - aucun corps n'est redessiné : avant, le city de l'hippodrome repassait les dix joueurs et tout le décor dans une carte
//     d'ombre à chaque image.
//
// La carte : 36 × 23 m, un canal par lampe (rouge, vert, bleu, alpha), blanc = la lampe passe, noir = elle est cachée. Les
// capsules d'une même lampe se mélangent au plus sombre (MIN) : une cuisse et un tronc qui se touchent ne font pas de tache.
//
// Le compte de la lumière cachée : vue du sol, la lampe est un disque de rayon R = tan × distance, et la capsule une bande de
// demi-largeur r qui passe à la distance d de son centre. La part cachée est S((d + r) / R) − S((d − r) / R), S étant la
// courbe en S de −1 à 1 : un tibia près du sol cache tout, un avant-bras à un mètre et demi n'en cache qu'une partie.
// ombreAu et cadreAu refont ce compte en JavaScript, pour le banc (tools/jeu-banc.ts).
import * as THREE from 'three';
import { ecrireJoints } from './lumiere.js';

/** Les capsules d'un corps : [os de départ, os d'arrivée, rayon au départ, rayon à l'arrivée, prolongement (part de l'os)]. */
export const CORPS = [
  ['hips', 'neck', 0.155, 0.12, 0],
  ['leftarm', 'rightarm', 0.075, 0.075, 0],
  ['neck', 'head', 0.06, 0.112, 0.9],
  ['leftupleg', 'leftleg', 0.1, 0.066, 0], ['rightupleg', 'rightleg', 0.1, 0.066, 0],
  ['leftleg', 'leftfoot', 0.06, 0.042, 0], ['rightleg', 'rightfoot', 0.06, 0.042, 0],
  ['leftfoot', 'lefttoebase', 0.045, 0.042, 0.5], ['rightfoot', 'righttoebase', 0.045, 0.042, 0.5],
  ['leftarm', 'leftforearm', 0.056, 0.044, 0], ['rightarm', 'rightforearm', 0.056, 0.044, 0],
  ['leftforearm', 'lefthand', 0.042, 0.036, 0.45], ['rightforearm', 'righthand', 0.042, 0.036, 0.45],
];
/** La carte : ce qu'elle couvre (m, repère du décor : x le long du terrain, z en travers). */
export const CARTE = { x: 36, z: 23 };

const S = (x) => { const t = Math.min(1, Math.max(0, x * 0.5 + 0.5)); return t * t * (3 - 2 * t); };
const versLampe = (P, L) => { const x = L[3] ? L[0] - P[0] : L[0], y = L[3] ? L[1] - P[1] : L[1], z = L[3] ? L[2] - P[2] : L[2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

/** La part de la lampe que la capsule AB cache au point (gx, sol, gz), de 0 à 1. A, B : [x, y, z, rayon] ; L : [x, y, z, 1] une lampe, [x, y, z, 0] une direction. */
export function ombreAu(gx, gz, A, B, L, tan, sol = 0.02) {
  const G = [gx, sol, gz], d = versLampe(G, L), ba = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], ga = [G[0] - A[0], G[1] - A[1], G[2] - A[2]];
  const p = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const k = p(d, ba), u = Math.min(1, Math.max(0, (p(ga, ba) - p(ga, d) * k) / Math.max(1e-4, p(ba, ba) - k * k)));
  const P = [ba[0] * u - ga[0], ba[1] * u - ga[1], ba[2] * u - ga[2]], t = p(P, d);
  if (t <= 0) return 0;
  const e = Math.hypot(P[0] - d[0] * t, P[1] - d[1] * t, P[2] - d[2] * t), r = A[3] + (B[3] - A[3]) * u, R = Math.max(0.004, tan * t);
  return S((e + r) / R) - S((e - r) / R);
}

/** Le rectangle du sol que l'ombre de la capsule peut toucher : quatre coins [x, z]. */
export function cadreAu(A, B, L, tan, sol = 0.02) {
  const la = versLampe(A, L), lb = versLampe(B, L), ta = Math.max(0, A[1] - sol) / la[1], tb = Math.max(0, B[1] - sol) / lb[1];
  const a = [A[0] - la[0] * ta, A[2] - la[2] * ta], b = [B[0] - lb[0] * tb, B[2] - lb[2] * tb], Ra = A[3] + tan * ta, Rb = B[3] + tan * tb;
  const l = Math.hypot(la[0] + lb[0], la[2] + lb[2]), h = l > 1e-4 ? [(la[0] + lb[0]) / l, (la[2] + lb[2]) / l] : [1, 0], n = [-h[1], h[0]];
  const ah = a[0] * h[0] + a[1] * h[1], bh = b[0] * h[0] + b[1] * h[1], an = a[0] * n[0] + a[1] * n[1], bn = b[0] * n[0] + b[1] * n[1];
  const x0 = Math.min(ah - Ra / la[1], bh - Rb / lb[1]), x1 = Math.max(ah + Ra / la[1], bh + Rb / lb[1]), y0 = Math.min(an - Ra, bn - Rb), y1 = Math.max(an + Ra, bn + Rb);
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [h[0] * x + n[0] * y, h[1] * x + n[1] * y]);
}

// (29/12) w = -1 : pas une lampe, un œil vu sous le sol (la caméra, y retourné). Ce que le corps lui cache, c'est ce que le vernis du parquet
// renvoie de lui : le reflet des joueurs, au prix d'une ombre (rendu/sols.js).
const VERT = `attribute vec4 aA; attribute vec4 aB; uniform vec4 uLampes[ 4 ]; uniform int uNb; uniform float uTan; uniform float uSol; uniform vec2 uDemi;
varying vec4 vA; varying vec4 vB; varying vec4 vLampe; varying vec4 vCanal; varying vec2 vP;
vec3 vers( vec3 p, vec4 l ) { return normalize( l.w > 0.5 ? l.xyz - p : l.w < -0.5 ? p - l.xyz : l.xyz ); }
void main() {
  int i = gl_InstanceID % uNb;
  vLampe = uLampes[ i ]; vCanal = vec4( i == 0 ? 1.0 : 0.0, i == 1 ? 1.0 : 0.0, i == 2 ? 1.0 : 0.0, i == 3 ? 1.0 : 0.0 ); vA = aA; vB = aB;
  vec3 la = vers( aA.xyz, vLampe ), lb = vers( aB.xyz, vLampe );
  float ta = max( 0.0, aA.y - uSol ) / la.y, tb = max( 0.0, aB.y - uSol ) / lb.y, Ra = aA.w + uTan * ta, Rb = aB.w + uTan * tb;
  vec2 a = aA.xz - la.xz * ta, b = aB.xz - lb.xz * tb, h = la.xz + lb.xz; float l = length( h );
  h = l > 1e-4 ? h / l : vec2( 1.0, 0.0 ); vec2 n = vec2( - h.y, h.x );
  float ah = dot( a, h ), bh = dot( b, h ), an = dot( a, n ), bn = dot( b, n );
  vec2 q = position.xy * 0.5 + 0.5;
  vP = h * mix( min( ah - Ra / la.y, bh - Rb / lb.y ), max( ah + Ra / la.y, bh + Rb / lb.y ), q.x ) + n * mix( min( an - Ra, bn - Rb ), max( an + Ra, bn + Rb ), q.y );
  gl_Position = vec4( vP / uDemi, 0.0, 1.0 );
}`;
const FRAG = `uniform float uTan; uniform float uSol; varying vec4 vA; varying vec4 vB; varying vec4 vLampe; varying vec4 vCanal; varying vec2 vP;
float courbe( float x ) { return smoothstep( -1.0, 1.0, x ); }
void main() {
  vec3 G = vec3( vP.x, uSol, vP.y ), d = normalize( vLampe.w > 0.5 ? vLampe.xyz - G : vLampe.w < -0.5 ? G - vLampe.xyz : vLampe.xyz ), ba = vB.xyz - vA.xyz, ga = G - vA.xyz;
  float k = dot( d, ba ), u = clamp( ( dot( ga, ba ) - dot( ga, d ) * k ) / max( 1e-4, dot( ba, ba ) - k * k ), 0.0, 1.0 );
  vec3 P = ba * u - ga; float t = dot( P, d );
  if ( t <= 0.0 ) discard;
  float e = length( P - d * t ), r = mix( vA.w, vB.w, u ), R = max( 0.004, ( vLampe.w < -0.5 ? 0.07 : uTan ) * t );
  gl_FragColor = vec4( 1.0 ) - vCanal * ( courbe( ( e + r ) / R ) - courbe( ( e - r ) / R ) );
}`;

/** Ce qu'une matière de sol ajoute pour lire la carte : ombresAu(point du sol, repère du décor) rend un canal par lampe. */
export const LIRE_OMBRES = `
uniform sampler2D tOmbres;
vec4 ombresAu( vec2 p ) { vec2 q = p / vec2( ${CARTE.x.toFixed(1)}, ${CARTE.z.toFixed(1)} ) + 0.5; return any( greaterThan( abs( q - 0.5 ), vec2( 0.499 ) ) ) ? vec4( 1.0 ) : texture2D( tOmbres, q ); }`;

/**
 * La carte des ombres. lampes : une à quatre, [x, y, z, 1] (une lampe) ou [x, y, z, 0] (une direction, le soleil) ; tan : la
 * taille de la lampe vue du sol ; px : la largeur de la carte ; n : les corps ; fixes : des capsules qui ne bougent pas
 * ([ax, ay, az, ra, bx, by, bz, rb], les poteaux). Rend { uniforme, texture, maj(vus, balle, rayon), dessiner(), poserLampes, liberer }.
 */
export function creerCapsules(renderer, { lampes, tan = 0.05, px = 1152, n = 10, sol = 0.02, fixes = [] }) {
  // (25/12 : une seule lampe, le soleil, tient dans le rouge : un octet par point au lieu de quatre, à effacer, peindre et relire à chaque image)
  const cible = new THREE.WebGLRenderTarget(px, Math.round((px * CARTE.z) / CARTE.x), { format: lampes.length === 1 ? THREE.RedFormat : THREE.RGBAFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false });
  cible.texture.name = 'ombres_capsules';
  const max = n * CORPS.length + 1 + fixes.length, A = new Float32Array(max * 4), B = new Float32Array(max * 4), nb = lampes.length;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  // (une capsule sert à toutes les lampes : son attribut n'avance qu'une instance sur nb)
  const aA = new THREE.InstancedBufferAttribute(A, 4, false, nb), aB = new THREE.InstancedBufferAttribute(B, 4, false, nb);
  aA.setUsage(THREE.DynamicDrawUsage); aB.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aA', aA); geo.setAttribute('aB', aB);
  const uLampes = Array.from({ length: 4 }, (_, i) => new THREE.Vector4(...(lampes[i] ?? [0, 1, 0, 0])));
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uLampes: { value: uLampes }, uNb: { value: nb }, uTan: { value: tan }, uSol: { value: sol }, uDemi: { value: new THREE.Vector2(CARTE.x / 2, CARTE.z / 2) } },
  });
  const o = new THREE.Mesh(geo, mat); o.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(o);
  const cam = new THREE.Camera(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), fond = new THREE.Color();
  fixes.forEach((f, i) => { A.set(f.slice(0, 4), i * 4); B.set(f.slice(4), i * 4); });
  let nombre = fixes.length, sale = true, actif = true;

  return {
    uniforme: { value: cible.texture }, texture: cible.texture, cible,
    /** vus : les joueurs (perso), après la pose des os de l'image (leurs matrices à jour) ; balle : son centre, repère du décor ; r : son rayon affiché. */
    maj(vus, balle = null, r = 0.11) {
      let i = fixes.length;
      for (const v of vus) {
        const P = v.perso ?? v, os = P.os;
        if (!P.racine.visible || !os?.hips) continue;
        ecrireJoints(P); // (les ombres du corps sur lui-même lisent les mêmes os)
        for (const [de, vers, ra, rb, plus] of CORPS) {
          if (!os[de] || !os[vers] || i >= max - 1) continue;
          a.setFromMatrixPosition(os[de].matrixWorld); b.setFromMatrixPosition(os[vers].matrixWorld);
          if (plus) b.addScaledVector(c.subVectors(b, a), plus);
          A[i * 4] = a.x; A[i * 4 + 1] = a.y; A[i * 4 + 2] = a.z; A[i * 4 + 3] = ra; B[i * 4] = b.x; B[i * 4 + 1] = b.y; B[i * 4 + 2] = b.z; B[i * 4 + 3] = rb; i++;
        }
      }
      if (balle) { A[i * 4] = B[i * 4] = balle.x; A[i * 4 + 1] = balle.y; B[i * 4 + 1] = balle.y + 1e-3; A[i * 4 + 2] = B[i * 4 + 2] = balle.z; A[i * 4 + 3] = B[i * 4 + 3] = r; i++; }
      nombre = i; aA.needsUpdate = aB.needsUpdate = true; sale = true;
    },
    /** Peint la carte (rien à faire si personne n'a bougé). */
    dessiner() {
      if (!sale) return;
      sale = false; geo.instanceCount = actif ? nombre * nb : 0;
      const avant = renderer.getRenderTarget(), auto = renderer.autoClear, xr = renderer.xr.enabled, alpha = renderer.getClearAlpha(); renderer.getClearColor(fond);
      renderer.xr.enabled = false; renderer.autoClear = false; renderer.setRenderTarget(cible); renderer.setClearColor(0xffffff, 1); renderer.clear(true, false, false);
      if (geo.instanceCount) renderer.render(scene, cam);
      renderer.setClearColor(fond, alpha); renderer.setRenderTarget(avant); renderer.autoClear = auto; renderer.xr.enabled = xr;
    },
    poserLampes(l) { l.forEach((q, i) => uLampes[i].set(...q)); sale = true; },
    set actif(v) { actif = v; sale = true; },
    liberer() { cible.dispose(); geo.dispose(); mat.dispose(); },
  };
}
