// La pose de quelqu'un qui attend, posée par-dessus la boucle 'repos' (24/12/2026) : le poids sur une jambe, l'autre genou
// souple, les épaules relâchées, les coudes pliés, chaque bras à sa façon. La boucle garde sa respiration ; seule la raideur
// (jambes écartées, bras tendus et symétriques) s'en va. Sert à l'aperçu de « Ton joueur ».
import * as THREE from 'three';
import { creerGestuelle } from './rendu/gestuelle.js';
import { creerDoigts } from './rendu/doigts.js';
import { creerPose } from './rendu/pose.js';
import { CONTACT, BRAS_POSES } from './joueur-sculpte.js';

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
/** [os, axe du monde (le joueur regarde vers +z), degrés], dans l'ordre de la chaîne. */
const POSE_D = [
  ['hips', Z, -6.4], ['hips', Y, -6],
  ['spine', Z, 5.4], ['spine1', Z, 4.6], ['spine2', Z, 1.6], ['spine2', Y, 5], ['neck', Z, -4.4], ['head', Y, 4],
  // la jambe d'appui (droite) rentre sous le bassin, l'autre se relâche, genou plié ; (31/12, le jury : « le pied flotte ») les deux semelles à la même hauteur
  ['rightupleg', Y, 14], ['rightupleg', Z, 12.5], ['rightfoot', Z, -6.5], ['rightfoot', Y, 12],
  ['leftupleg', Y, 30], ['leftupleg', Z, 8], ['leftupleg', X, -10], ['leftleg', X, 13], ['leftfoot', X, -1], ['leftfoot', Z, -3],
  // les bras : l'un le long du corps, l'autre un peu en avant
  ['leftarm', Z, -6.5], ['leftarm', X, -5], ['leftforearm', X, -17], ['leftforearm', Y, 4], ['leftforearm', Z, -2],
  ['rightarm', Z, 4.5], ['rightarm', X, 5], ['rightforearm', X, -13], ['rightforearm', Y, -4], ['rightforearm', Z, 1],
];

/**
 * (30/12, jury 65, 2 sur 3) La main de celui qui attend, comme celle du joueur en noir de l'image de Bola : les doigts tombent, longs, à peine pliés et presque joints, le pouce le long de l'index.
 * Le corps a déjà les doigts courbes au repos : celle du match (CALME, rendu/doigts.js) s'y ajoutait, et debout sans bouger cela faisait « des mains en griffe ». En pleine course, c'est elle qui reste
 * la bonne : celle-ci y faisait « une palette ». Mêmes unités (degrés, rendu/doigts.js).
 */
const ATTEND = { index: [-2, 13, 8], middle: [4, 18, 9], ring: [9, 22, 10], pinky: [13, 23, 11], thumb: [10, 14, 15], serre: 1.4, pouce: 40 };

/** (26/12) Les bras de ces poses-là : les mêmes gestes qu'en match (rendu/gestuelle.js), tenus. */
const FICHES = {
  brasCroises: {
    tronc: [[0, 0.004, 0.01, -3, 3, -3, 1]], tete: [[0, -3, -1, 1, 0]], a: [[0, 27, 23, 97, 74, 0]], b: [[0, 26, 26, 95, 72, 0]],
    doigts: [[0, -0.42, -0.72, 0, 0]],
  },
  mainsHanches: {
    tronc: [[0, 0.004, 0, 1, 3, 0, 1]], tete: [[0, -3, 0, 1, 0]], a: [[0, 46, -16, 84, 20, 0]], b: [[0, 46, -16, 84, 20, 0]],
    mainA: { ou: 'hanche', k: [[0, 1]] }, mainB: { ou: 'hanche', k: [[0, 1]] }, doigts: [[0, -0.6, -0.6, 0, 0]],
  },
  uneMain: { // une main sur la hanche, l'autre bras le long du corps
    tronc: [[0, 0.004, 0, 1, 5, 0, 1]], tete: [[0, -2, 3, 2, 0]], a: [[0, 46, -16, 84, 20, 0]], b: [[0, 9, 4, 20, 6, 0]],
    mainA: { ou: 'hanche', k: [[0, 1]] }, doigts: [[0, -0.6, 0.1, 0, 0]],
  },
};

/**
 * Les bras croisés pour de bon : la main du dessus tient l'autre bras, celle du dessous disparaît sous le coude. Du milieu des épaules (m) :
 * poignet, doigts, paume, coude ; x : vers l'autre côté.
 */
const CROISES = [
  { M: [0.040, -0.158, 0.176], d: [0.94, 0.16, -0.30], N: [-0.30, 0.02, -0.95], coude: [-0.96, -0.24, 0.02] },
  { M: [0.108, -0.142, 0.216], d: [0.88, 0.22, -0.42], N: [-0.44, 0.02, -0.90], coude: [-0.96, -0.24, 0.06] },
];
/** (26/12, le jury : « la main sur la hanche flotte ») Elle tient la taille, au-dessus de l'ourlet, les doigts devant et le pouce derrière. Du bassin, x vers dehors. */
const TAILLE = { M: [0.192, 0.130, -0.030], d: [-0.10, -0.42, 0.90], N: [-0.93, -0.06, -0.36], coude: [0.90, 0.05, -0.50] };
function tenirTaille(T, cotes) {
  T.relire(); T.lieu('hips', O);
  for (const i of cotes) { const x = i ? -1 : 1, mis = (v, c) => v.set(x * c[0], c[1], c[2]); mis(M, TAILLE.M).add(O); T.mainVers(i, mis(d, TAILLE.d).normalize(), mis(N, TAILLE.N).normalize(), qM); T.main(i, M, mis(E, TAILLE.coude), qM, 1); }
}
const M = new THREE.Vector3(), O = new THREE.Vector3(), E = new THREE.Vector3(), d = new THREE.Vector3(), N = new THREE.Vector3(), qM = new THREE.Quaternion();
function croiser(T, miroir) {
  T.relire(); T.lieu('leftarm', O); O.add(T.lieu('rightarm', E)).multiplyScalar(0.5);
  const cotes = miroir ? [1, 0] : [0, 1], cou = O.clone();
  cotes.forEach((i, k) => { // (k 0 : dessus)
    const C = CROISES[k], x = i ? 1 : -1, mis = (v, c) => v.set(x * c[0], c[1], c[2]);
    mis(M, C.M).add(cou); T.mainVers(i, mis(d, C.d).normalize(), mis(N, C.N).normalize(), qM); T.main(i, M, mis(E, C.coude), qM, 1);
  });
}

/** { retirer() avant le mixer, poser() après } : ce qu'on ajoute est toujours ôté d'abord, donc rien ne s'accumule. */
export function creerPoseRepos(perso, miroir = false, attitude = null) {
  const POSE = miroir ? POSE_D.map(([n, axe, deg]) => [n.startsWith('left') ? n.replace('left', 'right') : n.replace('right', 'left'), axe, axe === X ? deg : -deg]) : POSE_D; // (25/12) deux joueurs sur trois ne s'appuient pas sur la même jambe
  const G = FICHES[attitude] ? creerGestuelle(perso, { fiches: FICHES }) : null, D = creerDoigts(perso, { calme: ATTEND }), croises = attitude === 'brasCroises', T = G ? creerPose(perso) : null;
  const noms = G ? Object.keys(perso.os).filter((n) => !/hand./.test(n)) : [...new Set(POSE.map((p) => p[0]))]; // (les doigts, eux, se reposent d'eux-mêmes)
  const os = noms.map((n) => perso.os[n]).filter(Boolean), avant = os.map((b) => b.quaternion.clone());
  const q = new THREE.Quaternion(), w = new THREE.Quaternion(), r = new THREE.Quaternion(), a = new THREE.Vector3();
  let posee = false;
  /** (26/12, le jury, trois fois : « le regard de côté ») Quoi que fasse le buste, le visage revient presque en face, et droit. */
  const redresser = () => {
    const b = perso.os.head; if (!b) return; perso.racine.updateMatrixWorld(true); b.getWorldQuaternion(w); q.copy(r).invert().multiply(w);
    const lacet = Math.atan2(a.set(0, 0, 1).applyQuaternion(q).x, a.z), penche = Math.atan2(a.set(0, 1, 0).applyQuaternion(q).x, a.y);
    for (const [v, deg] of [[Y, -lacet], [Z, penche]]) { b.parent.getWorldQuaternion(w).invert(); b.quaternion.premultiply(q.setFromAxisAngle(a.set(...v).applyQuaternion(r).applyQuaternion(w), deg)); }
  };
  const touche = (i) => !!FICHES[attitude]?.[(i === 1) !== miroir ? 'mainB' : 'mainA'];
  return {
    retirer() { if (posee) os.forEach((b, i) => b.quaternion.copy(avant[i])); posee = false; },
    poser() {
      if (posee) return;
      os.forEach((b, i) => avant[i].copy(b.quaternion)); posee = true;
      perso.racine.updateWorldMatrix(true, false); perso.racine.getWorldQuaternion(r);
      for (const [n, axe, deg] of POSE) {
        const b = perso.os[n]; if (!b) continue;
        b.parent.getWorldQuaternion(w).invert(); // met à jour les parents au passage
        q.setFromAxisAngle(a.set(...axe).applyQuaternion(r).applyQuaternion(w), THREE.MathUtils.degToRad(deg));
        b.quaternion.premultiply(q);
      }
      BRAS_POSES.forEach((C) => { C.de.value.w = 0; });
      if (!G) { CONTACT.forEach((C) => { C.de.value.w = 0; }); redresser(); return; }
      perso.racine.updateMatrixWorld(true);
      const S = G.maj({ humeur: { nom: attitude, age: 3, t0: 1, c: miroir ? -1 : 1, autre: null }, vx: 0, vz: 0, phase: 0, saut: false }, 1, { tete: { lacet: 0, tangage: 0 }, libre: 1, pieds: null });
      for (const [n, deg] of croises ? [['leftshoulder', -20], ['rightshoulder', 20]] : []) { // les épaules tombent : bras pliés, la manche montait en ballon
        const b = perso.os[n]; if (!b) continue; b.parent.getWorldQuaternion(w).invert(); b.quaternion.premultiply(q.setFromAxisAngle(a.set(0, 0, 1).applyQuaternion(r).applyQuaternion(w), THREE.MathUtils.degToRad(deg)));
      }
      if (T) { perso.racine.updateMatrixWorld(true); if (croises) croiser(T, miroir); else tenirTaille(T, [0, 1].filter(touche)); }
      if (S && D) for (const i of [0, 1]) D.vers(i, S.doigts[i], S.index[i], 0, croises ? 'bras' : touche(i) ? 'prise' : null, 1);
      perso.racine.updateMatrixWorld(true);
      [0, 1].forEach((i) => { // l'ombre sous la main posée
        const c = i ? 'right' : 'left', x = perso.os[`${c}handmiddle1`], y = perso.os[`${c}handmiddle3`], C = CONTACT[i]; if (!x || !y) return;
        const av = perso.os[`${c}forearm`], po = perso.os[`${c}hand`], B = BRAS_POSES[i]; // l'ombre de l'avant-bras croisé sur le ventre
        if (croises && av && po) { av.getWorldPosition(M); po.getWorldPosition(E); B.de.value.set(M.x, M.y, M.z, 1); B.a.value.set(E.x, E.y, E.z, 0); }
        x.getWorldPosition(M); y.getWorldPosition(E); C.de.value.set(M.x, M.y, M.z, croises || touche(i) ? 1 : 0); C.a.value.set(E.x, E.y, E.z, 0);
      });
      redresser();
    },
  };
}

const empreinte = (apparence) => { const t = JSON.stringify(apparence?.photo?.forme ?? apparence?.nom ?? ''); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; };
/** De quel côté ce joueur s'appuie : toujours le même pour un même visage. */
export const miroirDe = (apparence) => (empreinte(apparence) & 1) === 1;
/** Comment il se tient : les bras le long du corps, croisés, les mains sur les hanches ou une seule. Toujours pareil pour un même visage. */
export const attitudeDe = (apparence) => [null, 'brasCroises', 'mainsHanches', 'uneMain'][(empreinte(apparence) >>> 3) % 4];
