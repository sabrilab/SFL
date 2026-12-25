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
//   · (25/12, « les téléphones qui sont pas pro […] du lag ») Cinq corps légers au lieu d'un, de moins en moins précis (PALIERS) : à
//     mi-distance (l'accueil, la fête, le ralenti), le corps entier ne sert plus qu'à ceux qu'on voit de tout près, et au fond du terrain un
//     joueur tient en un millier de triangles. L'écart à l'écran, lui, ne bouge pas : toujours sous le pixel. Quand la machine
//     peine (rendu/frugal.js), on en accepte un peu plus. Chaque palier part du précédent : à eux tous, ils coûtent à peine plus qu'un.
//   · La réduction est celle qui vient avec three (meshoptimizer) : quelques millisecondes par pièce, au chargement, une fois par forme. Là où
//     elle ne peut pas tourner, le corps reste entier.
import * as THREE from 'three';
import { frugal } from './frugal.js';
import { capsulesAuPlus } from './lumiere.js';

/** m : ce dont une pièce s'écarte au plus de la vraie. Les lunettes sont fines : à 4 mm, elles disparaîtraient. */
const ECART = 0.004, FINES = { lunettes: 0.0012, poils: 0.003 };
/** m d'écart que valent : un poids d'os entier de travers, une normale, puis ce qui est peint aux points d'une pièce (aVis : de combien le visage bouge, visage-bola.js). */
const PLI = 0.1, FORME = 0.008, PEINT = { aOmbre: 0.03, aOcc: 0.03, aPart: 0.008, aTeinte: 0.008, aVis: 0.013 };
/** pixel : l'écart qu'on accepte à l'écran ; pour revenir au corps entier, un peu plus (rien ne bat d'une image à l'autre). */
const PERMIS = 0.55, BATTEMENT = 1.12, PEINE = [1, 1.4, 2];
/** Les corps légers, du plus fin au plus grossier : leur écart, en parts de celui de la pièce ; LEGER : celui d'avant, à l'écart même. */
const PALIERS = [0.4, 1, 1.8, 3, 5], LEGER = 1;
/** (un visage se regarde de plus près qu'un genou : au premier palier, la tête et les yeux restent entiers ; même à un demi-millimètre, les paupières se fermaient un peu) */
const PREMIER = { tete: 0, yeux: 0 };
/** Ce qui ne paie pas pour un téléphone faible (PEINE) : en gros plan, à la fête d'un but, les yeux disparaissaient et la coupe changeait. La tête et les yeux s'arrêtent au corps léger d'avant (450 triangles de plus par joueur) ; cheveux et lunettes gardent la précision d'un bon téléphone. */
const VISAGE = new Set(['tete', 'yeux', 'poils', 'lunettes']);
/** m : du bassin au bout des doigts, bras levés, ou au bout du pied. */
const PORTEE = 1.6;

let outil = null;
/** À attendre avant vuDeLoin : l'outil de réduction, chargé une fois. */
export const preparerLoin = () => (outil ??= import('three/examples/jsm/libs/meshopt_simplifier.module.js')
  .then(async ({ MeshoptSimplifier: S }) => { if (!S.supported) return null; await S.ready; return S; }).catch(() => null));

const faits = new WeakMap(), deja = new Map();
/** Ce qui dit que deux pièces relient leurs points de la même façon. */
const cleDe = (I, n, N, ecart) => { let h = 2166136261; for (let i = 0; i < n; i++) h = Math.imul(h ^ I[i], 16777619); return `${N}:${n}:${h >>> 0}:${ecart}`; };
/** Range les triangles légers d'une forme à la suite des siens ; [n, …] : [où, combien] pour le corps entier, puis pour chaque palier. */
function reduire(S, g, ecart, premier = PALIERS[0]) {
  if (faits.has(g)) return faits.get(g);
  const N = g.attributes.position.count, n = Math.min(g.index.count, g.drawRange.count), siens = g.index.array.slice(0, n), cle = cleDe(siens, n, N, ecart);
  let J = deja.get(cle); if (!J) deja.set(cle, J = moins(S, g, siens, ecart, premier));
  const L = [[0, n]]; let o = n; for (const j of J) { L.push(j ? [o, j.length] : L[0]); o += j?.length ?? 0; }
  const tous = new siens.constructor(o); tous.set(siens); J.forEach((j, i) => { if (j) tous.set(j, L[i + 1][0]); });
  g.setIndex(new THREE.BufferAttribute(tous, 1)); g.setDrawRange(0, n); faits.set(g, L); return L;
}
/** Les triangles légers d'une pièce, sur ses propres points : une liste par palier (null : la pièce entière). */
function moins(S, g, siens, ecart, premier) {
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
  // (un palier part du précédent : son écart à lui est ce qu'il reste, les carrés s'ajoutent. Un palier vide, une pièce trop petite, garde le précédent)
  const J = []; let I = new Uint32Array(siens), avant = 0;
  for (const k of [premier, ...PALIERS.slice(1)]) { if (!k) { J.push(null); continue; } const j = S.simplifyWithAttributes(I, P, 3, V, C, poids, null, 0, ecart * Math.sqrt(k * k - avant * avant), ['ErrorAbsolute', 'Prune'])[0]; if (j.length) I = j; avant = k; J.push(I); }
  return J;
}

const vue = new THREE.Vector4(), ici = new THREE.Vector3(), oeil = new THREE.Vector3();
/** Combien de pixels fait un mètre, à cette distance de la caméra qui dessine. */
const pixels = (renderer, camera, d) => (renderer.getCurrentViewport(vue).w * camera.projectionMatrix.elements[5]) / 2 / (camera.isPerspectiveCamera ? Math.max(0.05, d) : 1);

/** three écarte ce qui est hors de l'image d'après une boule attachée à la pièce ; celle d'un corps suit son bassin, où qu'un geste l'emmène. */
const boules = new WeakMap(), inverse = new THREE.Matrix4();
function suivreLeBassin(piece, bassin) {
  // (toutes les pièces d'un corps ont le même repère : la boule se place une fois par image, pour la première)
  if (!boules.has(bassin)) boules.set(bassin, { boule: new THREE.Sphere(new THREE.Vector3(), PORTEE), repere: new THREE.Matrix4().multiplyScalar(0), ou: new THREE.Vector3() });
  const B = boules.get(bassin);
  Object.defineProperty(piece, 'boundingSphere', { configurable: true, set() {}, get() {
    ici.setFromMatrixPosition(bassin.matrixWorld); B.boule.radius = loin.tout ? 1e6 : PORTEE;
    if (!B.ou.equals(ici) || !B.repere.equals(piece.matrixWorld)) { B.ou.copy(ici); B.repere.copy(piece.matrixWorld); B.boule.center.copy(ici).applyMatrix4(inverse.copy(piece.matrixWorld).invert()); }
    return B.boule;
  } });
  piece.frustumCulled = true;
}

/** Pour les essais : 'plein', 'leger' (l'écart d'avant) ou un palier (0 : entier, 1 à 5) partout (null : selon la distance) ; tout : dessiner aussi ce qui est hors de l'image ; frugal : son niveau. */
export const loin = { force: null, tout: false, frugal };

/**
 * Les pièces d'un corps (celles que `est` reconnaît) se dessinent en léger quand elles sont petites à l'écran.
 * ou(out) : où il est (m, repère du monde) ; sans elle, l'os du bassin.
 */
export async function vuDeLoin(racine, { est = /^Bola_/, ecart = ECART, ou = null } = {}) {
  const S = await preparerLoin(); if (!S) return;
  const etat = { palier: 0, visage: 0, image: -1, camera: null }, pieces = [];
  racine.traverse((o) => { if (o.isMesh && est.test(o.name) && o.geometry.index) pieces.push(o); });
  let depuis = performance.now();
  for (const o of pieces) {
    // (un remplaçant se fait pendant le match : l'image suivante passe entre deux pièces)
    if (performance.now() - depuis > 6) { await new Promise((suite) => setTimeout(suite)); depuis = performance.now(); }
    const nom = o.name.replace(est, ''), e = FINES[nom] ?? ecart, avant = o.onBeforeRender, os = o.skeleton?.bones[0];
    reduire(S, o.geometry, e, PREMIER[nom]); if (os) suivreLeBassin(o, os);
    o.onBeforeRender = function (renderer, scene, camera, geometry, ...suite) {
      avant.call(this, renderer, scene, camera, geometry, ...suite);
      if (etat.image !== renderer.info.render.frame || etat.camera !== camera) { // (une fois par image et par caméra, pas à chaque pièce)
        etat.image = renderer.info.render.frame; etat.camera = camera;
        if (ou) ou(ici, camera); else ici.setFromMatrixPosition((os ?? o).matrixWorld);
        const p = pixels(renderer, camera, ici.distanceTo(oeil.setFromMatrixPosition(camera.matrixWorld))) * ecart * this.matrixWorld.getMaxScaleOnAxis(); // (le stade posé sur la table est à l'échelle)
        const permis = PERMIS * PEINE[frugal.niveau]; let n = 0; while (n < PALIERS.length && p * PALIERS[n] < permis * (n < etat.palier ? BATTEMENT : 1)) n++;
        let v = 0; while (v < n && p * PALIERS[v] < PERMIS * (v < etat.visage ? BATTEMENT : 1)) v++;
        etat.visage = loin.force == null ? v : PALIERS.length;
        etat.palier = loin.force == null ? n : loin.force === 'plein' ? 0 : loin.force === 'leger' ? LEGER + 1 : loin.force;
      }
      if (etat.palier > LEGER) capsulesAuPlus(frugal.niveau > 1 && etat.palier > LEGER + 1 ? 0 : 5);
      const L = faits.get(geometry) ?? reduire(S, geometry, e, PREMIER[nom]); // (une forme changée en route : l'éditeur de tête)
      const [de, n] = L[!frugal.niveau || !VISAGE.has(nom) ? etat.palier : Math.min(etat.palier, nom in PREMIER ? LEGER + 1 : etat.visage)]; geometry.setDrawRange(de, n);
    };
    const apres = o.onAfterRender; o.onAfterRender = function (...a) { capsulesAuPlus(); apres.apply(this, a); };
  }
}
