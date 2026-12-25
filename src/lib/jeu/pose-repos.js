// La pose de quelqu'un qui attend, posée par-dessus la boucle 'repos' (24/12/2026) : le poids sur une jambe, l'autre genou
// souple, les épaules relâchées, les coudes pliés, chaque bras à sa façon. La boucle garde sa respiration ; seule la raideur
// (jambes écartées, bras tendus et symétriques) s'en va. Sert à l'aperçu de « Ton joueur ».
import * as THREE from 'three';

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
/** [os, axe du monde (le joueur regarde vers +z), degrés], dans l'ordre de la chaîne. */
const POSE_D = [
  ['hips', Z, -4.4], ['hips', Y, -6],
  ['spine', Z, 4.6], ['spine1', Z, 3.4], ['spine2', Y, 4], ['neck', Z, -2.8], ['head', Y, 4],
  // la jambe d'appui (droite) rentre sous le bassin, l'autre se relâche, genou plié
  ['rightupleg', Z, 12.3], ['rightfoot', Z, -7.5],
  ['leftupleg', Z, -2.7], ['leftupleg', X, -11], ['leftleg', X, 17], ['leftfoot', X, -6], ['leftfoot', Z, 6],
  // les bras : l'un le long du corps, l'autre un peu en avant
  ['leftarm', Z, -6.5], ['leftarm', X, -5], ['leftforearm', X, -17], ['leftforearm', Y, 4], ['leftforearm', Z, -2],
  ['rightarm', Z, 4.5], ['rightarm', X, 5], ['rightforearm', X, -13], ['rightforearm', Y, -4], ['rightforearm', Z, 1],
];

/** { retirer() avant le mixer, poser() après } : ce qu'on ajoute est toujours ôté d'abord, donc rien ne s'accumule. */
export function creerPoseRepos(perso, miroir = false) {
  const POSE = miroir ? POSE_D.map(([n, axe, deg]) => [n.startsWith('left') ? n.replace('left', 'right') : n.replace('right', 'left'), axe, axe === X ? deg : -deg]) : POSE_D; // (25/12) deux joueurs sur trois ne s'appuient pas sur la même jambe
  const os = [...new Set(POSE.map((p) => p[0]))].map((n) => perso.os[n]).filter(Boolean), avant = os.map((b) => b.quaternion.clone());
  const q = new THREE.Quaternion(), w = new THREE.Quaternion(), r = new THREE.Quaternion(), a = new THREE.Vector3();
  let posee = false;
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
    },
  };
}

/** De quel côté ce joueur s'appuie : toujours le même pour un même visage. */
export const miroirDe = (apparence) => { const t = JSON.stringify(apparence?.photo?.forme ?? apparence?.nom ?? ''); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h & 1) === 1; };
