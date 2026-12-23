// Un corps vu de loin (23/12/2026)
// Le joueur sculpté a 35 000 à 40 000 triangles : il les faut de près, dans une fête, un ralenti, sur sa fiche. De la caméra du match il
// fait 150 à 250 pixels de haut : le téléphone calculait plus d'un triangle par pixel, pour onze corps, à chaque image. Ici une pièce garde
// tous ses points et en relie moins.
//
//   · Les triangles légers se rangent à la suite des siens, dans le même index : on passe des uns aux autres en déplaçant la fenêtre
//     dessinée (drawRange), sans rien renvoyer à la carte graphique.
//   · Le choix se fait pour la caméra qui dessine : un portrait, un ralenti, le salon ont le vrai corps, le match qui court derrière l'autre.
//   · ECART, ce dont le corps léger s'écarte du vrai, reste sous le pixel (PERMIS). Il compte aussi ce que la pose de liaison ne montre pas :
//     une jambe tendue est un tube, que trois triangles suivraient ; pliée, il lui faut son genou (PLI, les poids des os), et les plis du
//     maillot tiennent à leurs normales (FORME), le visage à ses teintes, le creux de la hanche à son ombre (PEINT) : sans elle, le noir d'un
//     pli s'étalait sur la cuisse.
//   · Une pièce relie ses points de la même façon chez un grand et chez un petit : elle se réduit une fois, et la réduction sert à tous.
//   · Un corps hors de l'image ne se dessine pas : une boule autour de son bassin, où tout tient, bras levés compris (PORTEE).
//   · La réduction est celle qui vient avec three (meshoptimizer) : quelques millisecondes par pièce, au chargement, une fois par forme. Là où
//     elle ne peut pas tourner, le corps reste entier.
import * as THREE from 'three';

/** m : ce dont une pièce s'écarte au plus de la vraie. Les lunettes sont fines : à 4 mm, elles disparaîtraient. */
const ECART = 0.004, FINES = { lunettes: 0.0012, poils: 0.003 };
/** m d'écart que valent : un poids d'os entier de travers, une normale, puis ce qui est peint aux points d'une pièce. */
const PLI = 0.1, FORME = 0.008, PEINT = { aOmbre: 0.03, aOcc: 0.03, aPart: 0.008, aTeinte: 0.008 };
/** pixel : l'écart qu'on accepte à l'écran ; pour revenir au corps entier, un peu plus (rien ne bat d'une image à l'autre). */
const PERMIS = 0.55, BATTEMENT = 1.12;
/** m : du bassin au bout des doigts, bras levés, ou au bout du pied. */
const PORTEE = 1.6;

let outil = null;
/** À attendre avant vuDeLoin : l'outil de réduction, chargé une fois. */
export const preparerLoin = () => (outil ??= import('three/examples/jsm/libs/meshopt_simplifier.module.js')
  .then(async ({ MeshoptSimplifier: S }) => { if (!S.supported) return null; await S.ready; return S; }).catch(() => null));

const faits = new WeakMap(), deja = new Map();
/** Ce qui dit que deux pièces relient leurs points de la même façon. */
const cleDe = (I, n, N, ecart) => { let h = 2166136261; for (let i = 0; i < n; i++) h = Math.imul(h ^ I[i], 16777619); return `${N}:${n}:${h >>> 0}:${ecart}`; };
/** Range les triangles légers d'une forme à la suite des siens ; { n, m } : où ils commencent, combien. */
function reduire(S, g, ecart) {
  if (faits.has(g)) return faits.get(g);
  const N = g.attributes.position.count, n = Math.min(g.index.count, g.drawRange.count), siens = g.index.array.slice(0, n), cle = cleDe(siens, n, N, ecart);
  let J = deja.get(cle); if (!J) deja.set(cle, J = moins(S, g, siens, ecart));
  const tous = new siens.constructor(n + J.length); tous.set(siens); tous.set(J, n);
  g.setIndex(new THREE.BufferAttribute(tous, 1)); g.setDrawRange(0, n);
  const L = { n, m: J.length }; faits.set(g, L); return L;
}
/** Les triangles légers d'une pièce, sur ses propres points. */
function moins(S, g, siens, ecart) {
  const A = g.attributes, N = A.position.count, P = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = A.position.getComponent(i, k);
  const os = A.skinIndex ?? A.aOs, part = A.skinWeight ?? A.aPoids, taille = S.getScale(P, 3) || 1;
  const peint = Object.keys(PEINT).filter((a) => A[a]).flatMap((a) => Array.from({ length: A[a].itemSize }, (_, k) => ({ de: A[a], k, vaut: PEINT[a] }))), C = 6 + peint.length, V = new Float32Array(N * C);
  for (let i = 0; i < N; i++) {
    const o = i * C;
    // (chaque os a sa place dans un cube : deux points tenus par les mêmes os, au même poids, y sont au même endroit)
    if (os) for (let j = 0; j < 4; j++) { const w = part.getComponent(i, j), b = os.getComponent(i, j) + 1; if (w) { V[o] += w * ((b * 0.8191725) % 1); V[o + 1] += w * ((b * 0.6710436) % 1); V[o + 2] += w * ((b * 0.5497004) % 1); } }
    for (let k = 0; k < 3; k++) V[o + 3 + k] = A.normal.getComponent(i, k);
    for (let k = 6; k < C; k++) V[o + k] = peint[k - 6].de.getComponent(i, peint[k - 6].k);
  }
  const poids = [PLI, PLI, PLI, FORME, FORME, FORME, ...peint.map((t) => t.vaut)].map((p) => p / taille);
  return S.simplifyWithAttributes(new Uint32Array(siens), P, 3, V, C, poids, null, 0, ecart, ['ErrorAbsolute', 'Prune'])[0];
}

const vue = new THREE.Vector4(), ici = new THREE.Vector3(), oeil = new THREE.Vector3();
/** Combien de pixels fait un mètre, à cette distance de la caméra qui dessine. */
const pixels = (renderer, camera, d) => (renderer.getCurrentViewport(vue).w * camera.projectionMatrix.elements[5]) / 2 / (camera.isPerspectiveCamera ? Math.max(0.05, d) : 1);

/** three écarte ce qui est hors de l'image d'après une boule attachée à la pièce ; celle d'un corps suit son bassin, où qu'un geste l'emmène. */
function suivreLeBassin(piece, bassin) {
  const boule = new THREE.Sphere(new THREE.Vector3(), PORTEE), inverse = new THREE.Matrix4();
  Object.defineProperty(piece, 'boundingSphere', { configurable: true, set() {}, get() {
    boule.center.setFromMatrixPosition(bassin.matrixWorld).applyMatrix4(inverse.copy(piece.matrixWorld).invert()); boule.radius = loin.tout ? 1e6 : PORTEE; return boule;
  } });
  piece.frustumCulled = true;
}

/** Pour les essais : 'plein' ou 'leger' partout (null : selon la distance) ; tout : dessiner aussi ce qui est hors de l'image. */
export const loin = { force: null, tout: false };

/**
 * Les pièces d'un corps (celles que `est` reconnaît) se dessinent en léger quand elles sont petites à l'écran.
 * ou(out) : où il est (m, repère du monde) ; sans elle, l'os du bassin.
 */
export async function vuDeLoin(racine, { est = /^Bola_/, ecart = ECART, ou = null } = {}) {
  const S = await preparerLoin(); if (!S) return;
  const etat = { leger: false, image: -1, camera: null }, pieces = [];
  racine.traverse((o) => { if (o.isMesh && est.test(o.name) && o.geometry.index) pieces.push(o); });
  let depuis = performance.now();
  for (const o of pieces) {
    // (un remplaçant se fait pendant le match : l'image suivante passe entre deux pièces)
    if (performance.now() - depuis > 6) { await new Promise((suite) => setTimeout(suite)); depuis = performance.now(); }
    const e = FINES[o.name.replace(est, '')] ?? ecart, avant = o.onBeforeRender, os = o.skeleton?.bones[0];
    reduire(S, o.geometry, e); if (os) suivreLeBassin(o, os);
    o.onBeforeRender = function (renderer, scene, camera, geometry, ...suite) {
      avant.call(this, renderer, scene, camera, geometry, ...suite);
      if (etat.image !== renderer.info.render.frame || etat.camera !== camera) { // (une fois par image et par caméra, pas à chaque pièce)
        etat.image = renderer.info.render.frame; etat.camera = camera;
        if (ou) ou(ici, camera); else ici.setFromMatrixPosition((os ?? o).matrixWorld);
        const p = pixels(renderer, camera, ici.distanceTo(oeil.setFromMatrixPosition(camera.matrixWorld))) * ecart * this.matrixWorld.getMaxScaleOnAxis(); // (le stade posé sur la table est à l'échelle)
        etat.leger = loin.force ? loin.force === 'leger' : p < PERMIS * (etat.leger ? BATTEMENT : 1);
      }
      const L = faits.get(geometry) ?? reduire(S, geometry, e); // (une forme changée en route : l'éditeur de tête)
      if (etat.leger && L.m) geometry.setDrawRange(L.n, L.m); else geometry.setDrawRange(0, L.n);
    };
  }
}
