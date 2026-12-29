// L'arbitre du city de Marcq (Sabri, 15/12 : « un arbitre, avec un maillot jaune, qui suit le jeu mais qui rentre pas dans le terrain, qui
// court le long »). Il était un corps de l'ancien modèle qui glissait d'un clip à l'autre et regardait passer le match. Depuis le 23/12 (« une
// grosse passe globale de naturalité, d'humain »), c'est le même personnage que les joueurs, tenu par le même animateur : ses pieds se posent,
// ses yeux suivent la balle, son visage vit. Et il arbitre :
//
//   · IL SE PLACE à la hauteur de la balle, derrière la barrière d'en face : des pas de côté, face au jeu, quand elle bouge peu ; il court le
//     long de sa ligne quand elle file, et se rouvre vers le terrain en freinant. Il ne tourne jamais le dos au jeu.
//   · IL SIFFLE : la main qui ne montre pas porte le sifflet aux lèvres, et le son part quand il y est (SIFFLE ; match.js retarde le coup d'autant).
//     À un coup franc, la télé le montre de près (rendu/camera.js, ARBITRE_TELE), le temps que la balle soit reposée.
//   · IL MONTRE, du bras du bon côté, et sa tête y va d'abord : la touche, vers le but qu'attaque l'équipe qui l'a ; le corner, le bras haut
//     vers son coin ; la sortie de but, vers la surface ; le coup franc, le bras à l'horizontale ; l'avantage, les deux bras qui poussent le
//     jeu devant lui ; un but, le rond central ; un beau tacle, les deux bras qui balaient le sol : il n'y a rien.
//   · À LA FIN, trois coups de sifflet, un bras au ciel, puis le rond central. Dans la dernière minute, un œil à sa montre.
//
// Rien ne revient au jeu : les fautes, les touches et le temps sont à la simulation (sim/), il ne fait que les annoncer. Son corps (sim/corps.js)
// et son monde sont à lui, il n'est pas dans M. Au ralenti du but, il suit la balle du ralenti (revoir). Repère du jeu : le terrain en x, z ;
// sa ligne est en x = LIGNE, sa gauche vers le but que les Noirs attaquent (z < 0) quand il est face au jeu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { creerPersonnage } from '../personnage.js';
import { ajouterKits } from '../maillot.js';
import { normaliserApparence } from '../tete-pate.js';
import { creerCorps, pasCorps } from '../sim/corps.js';
import { creerAnimateur } from './animateur.js';
import { vuDeLoin } from './loin.js';
import { etatAnim } from './etat.js';
import { creerCadence, demande, parMetre } from './cadence.js';
import { creerTaches, solDehors } from './figurants.js';
import { SIFFLET } from './gestuelle.js';
import { eclairer } from './lumiere.js';

const LIGNE = -10.65, BOUT = 14.2, PAS = 1 / 120;
/** Du coup de sifflet du jeu à celui qu'on entend (s) : le temps que la main arrive à la bouche. */
export const SIFFLE = 0.4;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

ajouterKits({ arbitre: { fond: [240, 204, 30], rayure: [232, 195, 22], lisere: [18, 18, 20], num: '#141416', bola: '#111113', logo: 'blancs', crampon: [24, 24, 27], semelle: [236, 236, 233] } });

// ── ses signes (les fiches de rendu/gestuelle.js) ──
const LONG = [16, 3, 20, 8, 0]; // un bras le long du corps
const cle = (t, a) => [t, ...a];
const BOUCHE = [40, 50, 122, 38, 0], LEVE = [cle(0, LONG), [0.07, 20, 26, 74, 48, 0], cle(0.15, BOUCHE)]; // la main monte devant la poitrine, jusqu'aux lèvres
/**
 * Siffler, puis montrer : a, le bras du côté qu'il montre ; b, la main d'en face, qui porte le sifflet aux lèvres. siffle : combien de temps elle
 * y reste (0 : pas de coup) ; tient : le bras tendu ; doigts : la main qui montre (-0.92 : ouverte ; 1 : l'index) ; tete : la part du regard qui
 * va avec le bras, au début ; penche : le poids du corps, d'un côté.
 */
function signe({ siffle = 0.48, tient = 1.15, doigts = -0.92, tete = 0.75, penche = 0 }) {
  const index = doigts > 0 ? 1 : 0, S = siffle > 0 ? 0.14 + siffle : 0, d = siffle ? 0.24 : 0.06, f = d + 0.24 + tient;
  return {
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.16, 0, 0, 0, 0, siffle ? -4 : 3, 0], [0.32, 0, 0, 0, 0, siffle ? 5 : 3, penche], [0.8, 0, 0, 0, 0, 3, penche], [1.6 + tient, 0, 0, 0, 0, 4, 0]],
    tete: [[0, 0, 0, 0, 1]], vers: [[0, 0, 0], [d, 0.02, 0.1], [d + 0.26, 0.16, tete], [d + 0.62, 0.16, tete], [d + 0.95, 0.12, 0.12], [f + 0.06, 0.1, 0], [f + 0.46, 0, 0]],
    foulee: siffle ? { a: 0, b: 0, dos: 0, saute: 0 } : { a: 0.15, b: 0.5, dos: 0.6, saute: 1 },
    a: [cle(0, LONG), [d, 40, 40, 60, 10, 0], [d + 0.24, 82, 40, 10, 0, 0], [f, 82, 40, 10, 0, 0], cle(f + 0.46, LONG)], mainA: { ou: 'pointe', k: [[d, 0], [d + 0.2, 1], [f, 1], [f + 0.2, 0]] },
    b: siffle ? [...LEVE, cle(S, BOUCHE), cle(S + 0.34, LONG)] : [cle(0, LONG)], mainB: siffle ? { ou: 'bouche', k: [[0, 0], [0.13, 1], [S, 1], [S + 0.16, 0]] } : null,
    doigts: siffle ? [[0, 0, 0.6, 0, 0], [0.06, 0, 0.6, 0, -1], [d, 0, 0.6, 0, -1], [d + 0.18, doigts, 0.6, index, -1], [S + 0.1, doigts, 0.6, index, -1], [S + 0.3, doigts, 0.6, index, 0], [f + 0.06, doigts, 0.6, index, 0], [f + 0.46, 0, 0.6, 0, 0]]
      : [[0, 0, 0.6, 0, 0], [d, 0, 0.6, 0, 0], [d + 0.18, doigts, 0.6, index, 0], [f + 0.06, doigts, 0.6, index, 0], [f + 0.46, 0, 0.6, 0, 0]],
  };
}
const FICHES = {}, SIGNES = {
  arbTouche: { tient: 1.05 }, arbFaute: { siffle: 0.68, tient: 1.5, penche: 1 }, arbCoin: { tient: 1.0, doigts: 1 }, arbSix: { tient: 0.9, doigts: 1 }, arbBut: { siffle: 0, tient: 1.3, tete: 0.4 },
};
for (const [nom, o] of Object.entries(SIGNES)) FICHES[nom] = signe(o);
Object.assign(FICHES, {
  // le coup d'envoi : le bras gauche en l'air, il siffle et le bras tombe devant lui
  arbEnvoi: {
    tronc: [[0, 0, 0, 0, 0, 3, 0], [0.18, 0, 0, 0, 0, -4, 0], [0.4, 0, 0, 0, 0, 6, 0], [1.3, 0, 0, 0, 0, 4, 0]], tete: [[0, 0, 0, 0, 1]], foulee: { a: 0, b: 0, dos: 0, saute: 0 },
    a: [[0, 30, 30, 50, 6, 0], [0.16, 120, 34, 30, 0, 0], [0.34, 148, 20, 10, 0, 0], [0.52, 60, 84, 14, 0, 0], [0.72, 30, 60, 16, 4, 0], cle(1.15, LONG)], b: [...LEVE, cle(0.62, BOUCHE), cle(0.97, LONG)],
    mainB: { ou: 'bouche', k: [[0, 0], [0.13, 1], [0.62, 1], [0.78, 0]] }, doigts: [[0, 0, 0.6, 0, 0], [0.06, 0, 0.6, 0, -1], [0.2, -0.7, 0.6, 0, -1], [0.7, -0.6, 0.6, 0, -1], [0.9, -0.4, 0.6, 0, 0], [1.2, 0, 0.6, 0, 0]],
  },
  // l'avantage : les deux bras balaient le jeu vers l'avant, les paumes ouvertes, deux fois
  arbAvantage: {
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.16, 0, 0.01, 0, 0, -2, 0], [0.42, 0.006, 0, 2, 0, 11, 0], [0.72, 0.003, 0, 1, 0, 5, 0], [0.98, 0.006, 0, 2, 0, 10, 0], [1.6, 0, 0, 0, 0, 4, 0]], tete: [[0, 0, 0, 0, 1]],
    a: [cle(0, LONG), [0.16, 24, -24, 34, 4, 0], [0.42, 24, 76, 12, -6, 34], [0.7, 26, 22, 26, 0, 20], [0.96, 26, 82, 9, -8, 38], [1.2, 27, 78, 12, -8, 38], cle(1.65, LONG)], b: [cle(0, LONG), [0.18, 24, -22, 34, 4, 0], [0.45, 25, 74, 13, -6, 34], [0.73, 26, 22, 26, 0, 20], [0.99, 27, 80, 10, -8, 38], [1.22, 28, 76, 13, -8, 38], cle(1.68, LONG)],
    doigts: [[0, 0, 0.3, 0, 0], [0.3, -0.7, -0.6, 0, 0], [1.25, -0.7, -0.6, 0, 0], [1.6, 0, 0.4, 0, 0]], foulee: { a: 0.12, b: 0.12, dos: 0.6, saute: 3 },
  },
  // rien, jouez : les mains se croisent devant lui et s'ouvrent au ras des hanches, la tête fait non
  arbRien: {
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.18, 0.012, 0, 3, 0, 11, 0], [0.46, 0.008, 0, 2, 0, 8, 0], [0.74, 0.012, 0, 3, 0, 11, 0], [1.5, 0, 0, 0, 0, 4, 0]], tete: [[0, 0, 0, 0, 1]],
    a: [cle(0, LONG), [0.18, 8, 36, 30, 46, 0], [0.44, 58, 26, 8, -6, -10], [0.72, 9, 38, 28, 44, 0], [1.0, 62, 24, 7, -8, -10], [1.16, 58, 22, 10, -6, -8], cle(1.55, LONG)], b: [cle(0, LONG), [0.2, 8, 40, 32, 44, 0], [0.47, 56, 28, 9, -6, -10], [0.74, 9, 42, 30, 42, 0], [1.02, 60, 26, 8, -8, -10], [1.18, 56, 24, 11, -6, -8], cle(1.6, LONG)],
    doigts: [[0, 0, 0.4, 0, 0], [0.2, -0.7, -0.4, 0, 0], [1.2, -0.7, -0.4, 0, 0], [1.5, 0, 0.5, 0, 0]], foulee: { a: 0.15, b: 0.15, dos: 0.6, saute: 1 },
    vie(X, t) { const w = borne((t - 0.12) / 0.15, 0, 1) * borne((1.2 - t) / 0.3, 0, 1); X.hl += 11 * w * Math.sin(2 * Math.PI * 1.7 * (t - 0.12)); },
  },
  // la mi-temps : deux coups, le bras gauche vers le rond central
  arbMiTemps: {
    tronc: [[0, 0, 0, 0, 0, 3, 0], [0.26, 0, 0.01, 0, 0, -5, 0], [0.48, 0, 0, 0, 0, 4, 0], [0.62, 0, 0.008, 0, 0, -3, 0], [1.0, 0, 0, 0, 0, 5, 0], [2.6, 0, 0, 0, 0, 4, 0]], tete: [[0, 0, 0, 0, 1]], foulee: { a: 0, b: 0, dos: 0, saute: 0 },
    a: [cle(0, LONG), [0.24, 118, 38, 34, 0, 0], [0.44, 154, 18, 9, 0, 0], [1.05, 152, 20, 10, 0, 0], [1.4, 60, 70, 12, 0, 0], [2.4, 60, 66, 12, 0, 0], cle(2.9, LONG)], b: [...LEVE, cle(1.4, BOUCHE), cle(1.78, LONG)],
    mainA: { ou: 'pointe', k: [[1.1, 0], [1.4, 1], [2.35, 1], [2.6, 0]] }, mainB: { ou: 'bouche', k: [[0, 0], [0.13, 1], [1.4, 1], [1.58, 0]] }, vers: [[0, 0, 0], [1.1, 0, 0], [1.4, 0.2, 0.4], [2.3, 0.15, 0.1], [2.7, 0, 0]],
    doigts: [[0, 0, 0.6, 0, 0], [0.06, 0, 0.6, 0, -1], [0.2, -0.7, 0.6, 0, -1], [1.5, -0.6, 0.6, 0, -1], [1.7, -0.6, 0.6, 0, 0], [2.4, -0.6, 0.6, 0, 0], [2.8, 0, 0.6, 0, 0]],
  },
  // la fin : trois coups, le bras gauche au ciel, qui tombe vers le rond central au dernier
  arbFin: {
    tronc: [[0, 0, 0, 0, 0, 3, 0], [0.26, 0, 0.01, 0, 0, -6, 0], [0.47, 0, 0, 0, 0, 3, 0], [0.61, 0, 0.01, 0, 0, -3, 0], [0.79, 0, 0, 0, 0, 3, 0], [0.93, 0, 0.01, 0, 0, -5, 0], [1.5, 0.004, 0, 1, 0, 8, 0], [2.0, 0, 0, 0, 0, 5, 0], [3.4, 0, 0, 0, 0, 3, 0]], tete: [[0, 0, 0, 0, 1]], foulee: { a: 0, b: 0, dos: 0, saute: 0 },
    a: [cle(0, LONG), [0.22, 118, 38, 34, 0, 0], [0.42, 158, 16, 8, 0, 0], [1.02, 157, 17, 9, 0, 0], [1.42, 62, 70, 10, 0, 0], [2.7, 62, 66, 10, 0, 0], cle(3.2, LONG)], b: [...LEVE, cle(1.72, BOUCHE), cle(2.1, LONG)],
    mainA: { ou: 'pointe', k: [[1.12, 0], [1.42, 1], [2.6, 1], [2.9, 0]] }, mainB: { ou: 'bouche', k: [[0, 0], [0.13, 1], [1.72, 1], [1.9, 0]] }, vers: [[0, 0, 0], [1.1, 0, 0], [1.42, 0.2, 0.45], [2.5, 0.15, 0.1], [3, 0, 0]],
    doigts: [[0, 0, 0.6, 0, 0], [0.06, 0, 0.6, 0, -1], [0.2, -0.75, 0.6, 0, -1], [1.82, -0.6, 0.6, 0, -1], [2.02, -0.6, 0.6, 0, 0], [2.7, -0.6, 0.6, 0, 0], [3.1, 0, 0.6, 0, 0]],
  },
  // un œil à sa montre, au poignet gauche
  arbMontre: {
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.4, 0, 0, 0, 4, 6, 0], [1.4, 0, 0, 0, 4, 6, 0], [1.9, 0, 0, 0, 0, 4, 0]], tete: [[0, 0, 0, 0, 1], [0.36, 9, 31, 4, 0], [1.25, 9, 31, 4, 0], [1.6, 0, 0, 0, 1]],
    a: [cle(0, LONG), [0.2, 26, 34, 74, 34, 0], [0.4, 30, 42, 104, 58, -24], [1.25, 30, 42, 104, 58, -24], [1.55, 24, 24, 60, 24, 0], cle(1.95, LONG)], b: [cle(0, LONG)],
    doigts: [[0, 0, 0.6, 0, 0], [0.35, 0.5, 0.6, 0, 0], [1.3, 0.5, 0.6, 0, 0], [1.8, 0, 0.6, 0, 0]], foulee: { a: 0.1, b: 0.8, dos: 0.6, saute: 0 },
  },
  // il attend que ça reprenne : le sifflet prêt, à hauteur de poitrine
  arbPret: {
    tronc: [[0, 0, 0, 0, 0, 4, 0], [0.7, 0.003, 0, 0, 0, 4, 1], [2.6, 0.003, 0, 0, 1, 5, -1], [5, 0.003, 0, 0, -1, 4, 1]], tete: [[0, 0, 0, 0, 1]],
    a: [cle(0, LONG)], b: [cle(0, LONG), [0.6, 24, 30, 104, 34, 0]], doigts: [[0, 0, 0.6, 0, 0], [0.4, 0, 0.6, 0, -1]], foulee: { a: 0.8, b: 0.12, dos: 0.6, saute: 0 },
  },
});
// de quand à quand ses lèvres sont sur le sifflet, et combien de temps dure le signe : lus sur les fiches
const LEVRES = {}, DUREE = {};
for (const [nom, F] of Object.entries(FICHES)) {
  const L = F.mainB?.ou === 'bouche' ? F.mainB : null; if (L) LEVRES[nom] = [L.k[0][0] + 0.2, L.k[2][0] + 0.05];
  DUREE[nom] = Math.max(F.a.at(-1)[0], (F.b ?? [[0]]).at(-1)[0]);
}
DUREE.arbPret = 1e9;

/**
 * Le sifflet : le bec, la chambre et l'anneau (m), le bec vers -z, au bout du pouce et de l'index qui pincent (SIFFLET : la même géométrie que
 * le geste). Un dans chaque main : il siffle de celle qui ne montre pas, et dans le poing il ne se voit pas.
 */
function poserSifflets(perso) {
  const B = SIFFLET, bones = perso.rig.bones, d = new THREE.Vector3(), N = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), base = (a, b) => new THREE.Matrix4().makeBasis(a, b, new THREE.Vector3().crossVectors(a, b));
  const g = mergeGeometries([
    new THREE.BoxGeometry(0.013, 0.006, 0.024).translate(0, 0.002, 0.005), new THREE.CylinderGeometry(0.0105, 0.0105, 0.017, 14).rotateZ(Math.PI / 2).translate(0, -0.003, 0.026), new THREE.TorusGeometry(0.0055, 0.0011, 5, 10).translate(0, -0.003, 0.041)]);
  const m = new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.35, metalness: 0.1 }); g.setAttribute('aOcc', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); eclairer(m, 'crampons');
  return ['left', 'right'].map((cote, i) => {
    const os = bones.get(`${cote}hand`), sg = i ? -1 : 1, o = new THREE.Mesh(g, m);
    // la main du geste, vue de la tête, puis ce sifflet vu de cette main
    d.set(-sg * B.doigts[0], B.doigts[1], B.doigts[2]).normalize(); N.set(-sg * B.paume[0], B.paume[1], B.paume[2]); N.addScaledVector(d, -N.dot(d)).normalize();
    v.copy(os.wp).sub(bones.get(`${cote}forearm`).wp).normalize(); w.set(0, -1, 0).addScaledVector(v, v.y).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(base(d, N).multiply(base(v, w).transpose())).multiply(os.wq.clone()).invert(); // (d'une direction vue de la tête à l'os de la main)
    o.position.crossVectors(d, N).multiplyScalar(-sg * B.pince[2]).addScaledVector(d, B.pince[0]).addScaledVector(N, B.pince[1]).multiplyScalar(os.obj.scale.x); o.position.z -= B.long;
    const k = 1 / os.obj.getWorldScale(new THREE.Vector3()).x; o.position.applyQuaternion(q).multiplyScalar(k); o.quaternion.copy(q); o.scale.setScalar(k); o.name = 'sifflet'; o.castShadow = o.visible = false;
    os.obj.add(o); return o;
  });
}

/**
 * scene : celle du plateau. Rend { groupe, evenement(e, M), maj(dt, M, b, camera), revoir(age, dt, premier, b, camera), vu, liberer } ; b : le
 * ballon affiché, dans le repère du jeu ; camera : null quand c'est lui qu'elle filme (il est posé, où qu'elle ait été) ; vu : là où il est, dans le
 * repère du jeu, et la hauteur de sa tête. M n'est jamais modifié.
 */
export async function creerArbitre({ scene, reduit = false, sol: solDuLieu = solDehors } = {}) {
  const versMonde3 = (v, out) => out.set(v.z, v.y, -v.x);
  const perso = await creerPersonnage({
    modele: 'footballeur', tenue: 'arbitre', nouveau: true, numero: null, nom: null, teteFine: false, packs: ['player', 'player2', 'player3', 'player4', 'player5'],
    apparence: normaliserApparence({ peau: 1, forme: 'carre', joues: 0.1, machoire: 0.45, menton: 0.2, nez: 0.25, sourcils: 0.35, yeux: 1, cheveux: 'court', teinteCheveux: 1, barbe: 'courte', taille: 0.35, carrure: 0.2 }),
  });
  perso.racine.traverse((o) => { o.castShadow = false; }); await vuDeLoin(perso.racine);
  // des chaussettes noires, à revers jaune (la tenue teinte le maillot et les chaussettes d'une même couleur)
  perso.corps.traverse((o) => {
    if (!o.isSkinnedMesh || o.name !== 'Bola_bas') return;
    const m = o.material, avant = m.onBeforeCompile, noir = new THREE.Color(0x17171a), jaune = new THREE.Color(0xe8c41e);
    m.onBeforeCompile = (s, r) => { avant.call(m, s, r); if (s.uniforms.cFond) { s.uniforms.cFond = { value: noir }; s.uniforms.cLis = { value: jaune }; } };
  });
  const groupe = new THREE.Group(); groupe.name = 'st_gradins_arbitre'; groupe.rotation.y = Math.PI / 2; groupe.add(perso.racine); scene.add(groupe); groupe.updateMatrixWorld(true);
  const taches = creerTaches(scene, 1, solDuLieu); scene.add(taches.im); taches.im.name = 'st_gradins_ombre_arbitre';
  const anim = creerAnimateur(perso, { reduit, versMonde3, fiches: FICHES }), sifflets = poserSifflets(perso);
  // (25/12) loin de la caméra et sans rien annoncer, une pose sur deux, comme les joueurs (cadence.js)
  const osA = []; perso.corps.traverse((o) => { if (o.isBone) osA.push(o); });
  const cadence = creerCadence(perso, osA, 10), vuDe = { v: 0, geste: false, ppm: 0, dehors: false };

  // son corps et son monde à lui
  const J = creerCorps(0, 0, 'A'), I = { x: LIGNE, z: 0, cap: Math.PI / 2 }, cache = { saut: true };
  J.int = { dx: 0, dz: 0, allure: 0, sprint: 0, v: 0, contenir: false, souple: true, doux: true, regard: { x: 0, z: 0 } };
  J.p.x = LIGNE; J.cap = Math.PI / 2;
  const W = { t: 0, joueurs: [J], phase: 'arbitre', balle: { p: { x: 0, y: 0.11, z: 0 }, v: { x: 0, y: 0, z: 0 }, possesseur: null, recepteur: null, garde: null, tir: null }, effectif: null, fete: null, final: null, hors: null, arret: null, coupe: null };
  // pas : 0 arrêté, 1 des pas de côté, 2 il court ; arret : il reste là jusqu'à cette heure ; centre : le jeu est fini ou va repartir du milieu
  const S = { pas: 0, arret: 0, fin: 0, force: 0, centre: false, tRien: -9, montre: false, envoi: false, revoit: false, signale: false, reste: 0 };
  const vu = { x: LIGNE, z: 0, cap: Math.PI / 2, tete: 1.5, vx: 0, vz: 0 }; // (pour la caméra qui le filme)
  const cadre = new THREE.Frustum(), mat = new THREE.Matrix4(), boule = new THREE.Sphere(new THREE.Vector3(), 1.35);

  // ── ce qu'il annonce ──
  const versPoint = (x, z, haut = null) => { const v = new THREE.Vector3(x - J.p.x, 0, z - J.p.z).normalize(); v.y = haut ?? -Math.tan(Math.atan2(1.45, Math.hypot(x - J.p.x, z - J.p.z))); return v.normalize(); };
  /** Vers le but qu'attaque l'équipe e, un peu devant lui. */
  const versBut = (e, haut) => new THREE.Vector3(0.16, haut, e === 0 ? -1 : 1).normalize();
  /** force : un signe ne cède qu'à un signe au moins aussi fort ; dans : le temps qu'il lui faut pour réagir (s). */
  function annoncer(nom, { vers = null, force = 1, dans = 0, arret = true } = {}) {
    if (W.t < S.fin && force < S.force) return;
    // (du bras du côté qu'il montre : le gauche vers z < 0, quand il est face au jeu)
    J.humeur = { nom, t0: W.t + dans, c: SIGNES[nom] && vers.z > 0 ? -1 : 1, vers }; S.force = force; S.fin = W.t + dans + DUREE[nom]; if (arret) S.arret = S.fin - 0.35;
  }
  /** Un événement de la simulation (match.js, evenements). */
  function evenement(e, M) {
    switch (e.type) {
      case 'hors':
        if (e.genre === 'touche') annoncer('arbTouche', { vers: versBut(e.e, 0.3), force: 3 });
        else if (e.genre === 'corner') annoncer('arbCoin', { vers: versPoint(Math.sign(e.x) * 9, Math.sign(e.z) * 15, 0.62), force: 3 });
        else annoncer('arbSix', { vers: versPoint(0, Math.sign(e.z) * 12.4), force: 3 });
        break;
      case 'faute': if (M.avantage) annoncer('arbAvantage', { force: 2, dans: 0.22, arret: false }); break;
      case 'coupFranc': annoncer('arbFaute', { vers: versBut(e.e, 0.12), force: 4 }); break;
      case 'tacleBalle': if (e.propre) rien(0.3); break;
      case 'epaule': rien(0.35); break;
      case 'but': S.centre = true; annoncer('arbBut', { vers: versPoint(0, 0), force: 5, dans: 0.45 }); break;
      case 'engagement': S.centre = false; S.envoi = true; annoncer('arbEnvoi', { force: 5 }); break;
      case 'mitemps': S.centre = true; annoncer('arbMiTemps', { vers: versPoint(0, 0), force: 6 }); break;
      case 'fin': S.centre = true; annoncer('arbFin', { vers: versPoint(0, 0), force: 6 }); break;
      default: break;
    }
  }
  /** Il n'y a rien : pas à chaque contact. */
  function rien(dans) { if (W.t - S.tRien < 7) return; S.tRien = W.t; annoncer('arbRien', { force: 1, dans, arret: false }); }

  // ── où il va ──
  function guider() {
    const it = J.int, b = W.balle.p, v = W.balle.v, z = J.p.z, r = it.regard;
    const but = S.centre ? 0 : borne(0.86 * (b.z + borne(0.35 * v.z, -2.5, 2.5)), -BOUT, BOUT), d = but - z, ad = Math.abs(d);
    if (W.t < S.arret) S.pas = 0;
    else if (S.pas === 0) { if (ad > 1.5) S.pas = ad > 4 ? 2 : 1; }
    else if (S.pas === 1) { if (ad < 0.3) S.pas = 0; else if (ad > 3.6) S.pas = 2; }
    else if (ad < 1.3) S.pas = 1;
    // il regarde le jeu, jamais derrière lui : de côté, il s'ouvre à la balle d'un demi-quart de tour au plus
    r.x = LIGNE + 6; r.z = z + borne(b.z - z, -6.5, 6.5);
    it.contenir = S.pas === 1; it.dx = 0; it.dz = 0; it.allure = 0; it.v = 0;
    if (S.pas === 0) return;
    it.dx = borne(0.9 * (LIGNE - J.p.x), -0.3, 0.3); it.dz = Math.sign(d); it.allure = 0.5;
    it.v = S.pas === 1 ? borne(1.1 + 0.6 * ad, 1.1, 2.6) : S.centre ? borne(1 + 0.5 * ad, 1.6, 3.2) : borne(1.2 + 0.95 * ad, 2.4, 6.9);
  }

  function dehors(camera) {
    if (!camera) return false;
    camera.updateMatrixWorld(); cadre.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    boule.center.set(J.p.z, 0.85, -J.p.x); return !cadre.intersectsSphere(boule);
  }

  /** Son corps avance, puis il est posé ; hors du cadre, il ne fait qu'avancer. */
  function avancer(dt, camera) {
    if (dt > 0) {
      const n = Math.max(1, Math.ceil(dt / PAS - 1e-6)), h = dt / n;
      for (let k = 0; k < n; k++) { W.t += h; guider(); pasCorps(J, h, false); }
      if (J.humeur && W.t > S.fin) { J.humeur = null; S.force = 0; }
    }
    J.p.x = borne(J.p.x, LIGNE - 0.35, LIGNE + 0.12); // (la barrière est devant lui)
    I.x = J.p.x; I.z = J.p.z; I.cap = J.cap;
    const R = perso.racine; if (dt <= 0 && R.visible && !cache.saut) return; // (en pause)
    R.visible = !dehors(camera); taches.poser(0, I.z, -I.x);
    if (!R.visible) { cache.saut = true; return; }
    vuDe.v = Math.hypot(J.v.x, J.v.z); if (camera) vuDe.ppm = parMetre(camera, camera.position.distanceTo(boule.center));
    const h = cadence.prevoir(dt, cache.saut || J.humeur || !camera ? 1 : demande(vuDe, dt), cache.saut), sol = solDuLieu(I.z, -I.x);
    if (h < 0) { cadence.montrer(dt, false); R.position.y = sol; return; }
    R.position.set(I.x, 0, I.z); R.rotation.y = I.cap;
    const e = etatAnim(W, J, I, null, W.balle.p, cache, 0.11, 0), L = LEVRES[e.humeur?.nom];
    e.garde = Math.min(e.garde, 0.3); // (il reste droit)
    e.mort = false; e.calme = S.centre ? 0.9 : 0.6; // (24/12 : il attend debout, attentif : ni sautillements, ni jambe qu'il secoue)
    e.siffle = L && e.humeur.age > L[0] && e.humeur.age < L[1] ? 1 : 0;
    anim.maj(e, h); cadence.montrer(dt, cache.saut); cache.saut = false;
    R.position.y = sol;
    vu.x = I.x; vu.z = I.z; vu.cap = I.cap; vu.tete = R.position.y + 1.55; vu.vx = J.v.x; vu.vz = J.v.z;
    const pres = !camera || camera.position.distanceToSquared(boule.center) < 400; for (let i = 0; i < 2; i++) sifflets[i].visible = pres && anim.doigts.etat[i].index < -0.35;
  }
  /** Tout de suite à sa place (une coupe de caméra : un ralenti commence, ou finit). */
  function placer() {
    J.p.x = LIGNE; J.p.z = S.centre ? 0 : borne(0.86 * W.balle.p.z, -BOUT, BOUT); J.v.x = J.v.z = 0; J.cap = Math.PI / 2; J.mode = 'loco'; J.g = null; J.humeur = null; J.volte = false;
    S.pas = 0; S.arret = S.fin = S.force = 0; cache.saut = true;
  }

  function maj(dt, M, b, camera) {
    const B = W.balle; if (S.revoit) { S.revoit = false; B.p.x = b.x; B.p.y = b.y; B.p.z = b.z; placer(); }
    B.p.x = b.x; B.p.y = b.y; B.p.z = b.z; B.v.x = M.balle.v.x; B.v.y = M.balle.v.y; B.v.z = M.balle.v.z;
    // le coup d'envoi d'après l'arrivée des équipes : le sifflet est à ses lèvres quand le jeu commence
    if (M.phase === 'intro' || M.phase === 'attente') S.centre = true;
    if (M.phase === 'intro' && M.phaseT < SIFFLE && !S.envoi) { S.envoi = true; annoncer('arbEnvoi', { force: 5 }); }
    if (M.phase === 'intro' && M.phaseT > 1) S.envoi = false;
    if (M.phase === 'jeu') {
      S.centre = false;
      const arrete = !!(M.hors || M.arret);
      if (arrete && W.t > S.fin && !J.humeur) annoncer('arbPret', { force: 0, arret: false });
      else if (!arrete && J.humeur?.nom === 'arbPret') { J.humeur = null; S.force = S.fin = 0; }
      if (M.reste < 40 && S.reste >= 40 && !J.humeur) { annoncer('arbMontre', { force: 0, arret: false }); S.reste = M.reste; } else if (M.reste >= 40) S.reste = M.reste;
    }
    // un but se fête : il les regarde
    const F = M.fete && M.phase === 'but' ? M.joueurs[M.fete.j]?.p : null; J.yeux = F ? Object.assign((cache.yeux ??= { x: 0, y: 1.4, z: 0 }), { x: F.x, z: F.z }) : null;
    avancer(dt, camera);
  }

  /** Une image du ralenti, à `age` secondes du but : il suit la balle du ralenti, puis montre le rond central. */
  function revoir(age, dt, premier, b, camera) {
    const B = W.balle; if (premier || !S.revoit) { S.revoit = true; S.centre = false; S.signale = false; J.yeux = null; B.v.x = B.v.y = B.v.z = 0; B.p.x = b.x; B.p.y = b.y; B.p.z = b.z; placer(); }
    if (dt > 0) { B.v.x = borne((b.x - B.p.x) / dt, -20, 20); B.v.z = borne((b.z - B.p.z) / dt, -20, 20); }
    B.p.x = b.x; B.p.y = b.y; B.p.z = b.z;
    if (age > 0.4 && age < 1 && !S.signale) { S.signale = true; annoncer('arbBut', { vers: versPoint(0, 0), force: 5 }); }
    avancer(dt, camera);
  }
  /** (23/12) Pendant l'écran « Dribbles », il n'est pas là. */
  function montrer(oui) { groupe.visible = oui; taches.im.visible = oui; }
  return { groupe, perso, evenement, maj, revoir, montrer, corps: J, vu, liberer() { groupe.removeFromParent(); taches.im.removeFromParent(); perso.liberer(); } };
}
