// La pose de l'accueil (30/12/2026) : celle du joueur en noir de l'image que Bola nous donne comme cible, « corps + visage ». Debout sur la jambe droite, le pied gauche posé sur
// le ballon, le poing gauche sur la cuisse levée, l'autre bras le long du corps. Relevée os par os sur le joueur témoin (tools/bola27/LISEZMOI.md, « Le joueur témoin »), elle remplace
// l'attente du match, faite pour repartir : les bras écartés, les genoux pliés, on y lisait un gardien de but. Par-dessus, il respire, son poids va d'un côté à l'autre et le pied fait
// à peine rouler le ballon. Seulement à l'accueil, seulement pour ton joueur ; rien ne touche la simulation.
import * as THREE from 'three';

/** Les os de la pose, dans leur parent (x, y, z, w). */
const POSE = {
  hips: [.0342, -.0856, -.0401, .9949], spine: [-.0616, -.125, .002, .9902], spine1: [.0091, .0043, .0285, .9995], spine2: [.0062, .0398, -.0006, .9992],
  neck: [-.0591, -.0097, -.0006, .9982], head: [.1324, .1807, -.0015, .9746], leftshoulder: [.654, .3486, -.552, .3821], leftarm: [-.3789, -.0435, -.166, -.9094],
  leftforearm: [.1413, .0715, .1483, .9762], lefthand: [.0481, -.4806, -.2509, -.8389], lefthandthumb1: [.1845, .0914, .008, .9785], lefthandthumb2: [.2214, .0317, -.3441, .9119],
  lefthandthumb3: [.0945, -.0501, -.4454, .8889], lefthandindex1: [.6073, -.0051, .0583, .7923], lefthandindex2: [.769, -.0037, .0733, .635], lefthandindex3: [.3675, .0007, .0329, .9294],
  lefthandmiddle1: [.6303, -.0188, .0498, .7745], lefthandmiddle2: [.774, -.0047, .0796, .6281], lefthandmiddle3: [.2474, .0009, .0286, .9685], lefthandring1: [.6953, -.0268, .0537, .7162],
  lefthandring2: [.7154, -.0001, .0811, .694], lefthandring3: [.1851, .0009, .0273, .9823], lefthandpinky1: [.6933, -.0304, .0537, .718], lefthandpinky2: [.761, -.0043, .0847, .6432],
  lefthandpinky3: [.316, .0006, .0366, .948], rightshoulder: [.6775, -.331, .5359, .3796], rightarm: [-.4691, .0177, -.0326, -.8824], rightforearm: [-.0244, .0443, -.3132, .9483],
  righthand: [.0804, -.2032, .1838, .9584], righthandthumb1: [.1729, .0271, .1451, .9738], righthandthumb2: [.117, -.006, .1129, .9867], righthandthumb3: [.036, .0051, .1219, .9919],
  righthandindex1: [.0055, -.0014, -.0016, 1], righthandindex2: [.1737, .0003, -.0098, .9848], righthandindex3: [.0559, -.0002, -.006, .9984],
  righthandmiddle1: [.0494, -.0001, -.0087, .9987], righthandmiddle2: [.2396, .0005, -.0142, .9708], righthandmiddle3: [-.0037, -.0004, -.007, 1],
  righthandring1: [.1453, .0054, -.0246, .9891], righthandring2: [.2223, .0003, -.0188, .9748], righthandring3: [.0366, -.0003, -.0084, .9993], righthandpinky1: [.1498, .0089, -.0289, .9883],
  righthandpinky2: [.2762, .0013, -.0201, .9609], righthandpinky3: [.1432, 0, -.0099, .9896], leftupleg: [.2355, .541, .7964, -.1329], leftleg: [-.2529, -.0638, .0101, .9653],
  leftfoot: [.2275, -.1422, .1543, .9509], lefttoebase: [.2826, -.0253, .0056, .9589], rightupleg: [.1076, -.0616, -.9909, .0528], rightleg: [-.1074, -.1418, -.0325, .9835],
  rightfoot: [.548, .0699, -.0266, .8331], righttoebase: [.2801, .0291, -.0083, .9595],
};
const HANCHES = [-.0016, .9164, .0262];
const NOMS = Object.keys(POSE), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), but = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), g = new THREE.Vector3();
const q = new THREE.Quaternion(), w = new THREE.Quaternion(), pied = new THREE.Quaternion(), qr = new THREE.Quaternion();
/** Le bout de l'os A vers un point : tourne A pour que son enfant B regarde `cible`. */
function viser(A, B, cible) {
  A.getWorldPosition(u); B.getWorldPosition(v).sub(u).normalize(); g.copy(cible).sub(u).normalize();
  q.setFromUnitVectors(v, g); A.parent.getWorldQuaternion(w); A.quaternion.premultiply(q.premultiply(w.clone().invert()).multiply(w)); A.updateWorldMatrix(false, true);
}

export function creerPoseAccueil() {
  const avant = NOMS.map(() => new THREE.Quaternion()), hanches = new THREE.Vector3();
  let qui = null, t = 0, roule = 0;
  /** Un os tourne, de peu, autour d'un axe du joueur. */
  const plier = (o, axe, angle) => { if (!o) return; o.parent.getWorldQuaternion(w).invert(); o.quaternion.premultiply(q.setFromAxisAngle(a.copy(axe).applyQuaternion(qr).applyQuaternion(w), angle)); o.updateWorldMatrix(false, true); };
  return {
    /** Avant l'animateur : il retrouve les os de ce joueur comme il les a laissés. */
    retirer(perso = qui) { if (!qui || perso !== qui) return; NOMS.forEach((n, i) => qui.os[n]?.quaternion.copy(avant[i])); qui.os.hips.position.copy(hanches); qui = null; },
    /** Après l'animateur, avant le tissu. rayon : celui du ballon affiché (m). */
    poser(perso, dt, rayon) {
      this.retirer(); qui = perso; t += Math.min(dt, 0.1); const O = perso.os;
      hanches.copy(O.hips.position); NOMS.forEach((n, i) => { const o = O[n]; if (!o) return; avant[i].copy(o.quaternion); o.quaternion.fromArray(POSE[n]).normalize(); });
      O.hips.position.fromArray(HANCHES);
      perso.racine.updateMatrixWorld(true); perso.racine.getWorldQuaternion(qr);
      const s = Math.sin((2 * Math.PI * t) / 4.3), l = Math.sin((2 * Math.PI * t) / 9.1), d = Math.sin((2 * Math.PI * t) / 6.7 + 1);
      // il respire : le buste s'ouvre, les épaules montent, la nuque compense ; le poids va et vient
      plier(O.spine, Z, 0.010 * l); plier(O.spine1, X, -0.014 * s); plier(O.spine2, X, -0.012 * s); plier(O.neck, X, 0.018 * s); plier(O.neck, Z, -0.008 * l);
      plier(O.leftshoulder, Z, 0.014 * s); plier(O.rightshoulder, Z, -0.014 * s); plier(O.rightarm, X, 0.022 * d); plier(O.rightforearm, X, -0.020 * d);
      // le pied sur le ballon : à la hauteur du ballon, quelle que soit la taille du joueur, et il le fait rouler de deux centimètres
      const A = O.leftupleg, B = O.leftleg, C = O.leftfoot, T = O.lefttoebase; if (!A || !B || !C || !T) return;
      roule = 0.011 * Math.sin((2 * Math.PI * t) / 5.3); C.getWorldQuaternion(pied); A.getWorldPosition(a); B.getWorldPosition(b); C.getWorldPosition(c); T.getWorldPosition(g);
      perso.racine.worldToLocal(but.copy(g)); const monte = 2 * rayon + 0.009 - but.y;
      but.set(0, monte, 2 * roule).applyQuaternion(qr).add(c);
      const L1 = a.distanceTo(b), L2 = b.distanceTo(c), dir = but.clone().sub(a), D = Math.min(dir.length(), L1 + L2 - 1e-4); dir.normalize();
      const x = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(L1 * L1 - x * x, 0)), p = b.clone().sub(a); p.addScaledVector(dir, -p.dot(dir)).normalize();
      const genou = a.clone().addScaledVector(dir, x).addScaledVector(p, h), fin = a.clone().addScaledVector(dir, D);
      viser(A, B, genou); viser(B, C, fin); C.quaternion.copy(B.getWorldQuaternion(w).invert().multiply(pied)); C.updateWorldMatrix(false, true);
    },
    /** La place du ballon sous le pied, dans le repère du joueur, et de combien il a roulé (rad). */
    balle(sortie, rayon) { if (!qui) return 0; qui.os.lefttoebase.getWorldPosition(sortie); qui.racine.worldToLocal(sortie); sortie.set(sortie.x - 0.035, rayon, sortie.z - 0.05 - roule); return roule / rayon; },
  };
}
