// La tête d'un joueur tournée vers un point du monde (22/12/2026) : ton joueur te regarde au salon, chacun regarde l'objectif
// pour le portrait de sa carte. Sans cela, la pose d'attente baisse la tête et le visage part dans l'ombre. La nuque prend
// une part du mouvement, comme un vrai cou ; l'animation d'avant reste dessous (part < 1), la tête ne se fige pas.
import * as THREE from 'three';
import { yeuxVers } from './visage.js';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const p = new THREE.Vector3(), d = new THREE.Vector3();
const qc = new THREE.Quaternion(), qr = new THREE.Quaternion(), qx = new THREE.Quaternion(), qw = new THREE.Quaternion(), qp = new THREE.Quaternion(), qv = new THREE.Quaternion();
const borne = THREE.MathUtils.clamp;

/** Après l'animateur. cible : un point du monde ; part : 0 à 1, ce que la tête prend du regard. Le corps ne tourne pas : au-delà de 70°, elle s'arrête. */
export function regarder(perso, cible, part = 1) {
  const os = perso.rig?.bones, T = os?.get('head'), N = os?.get('neck');
  if (!T) return;
  perso.corps.updateWorldMatrix(true, true);
  perso.corps.getWorldQuaternion(qc);
  d.subVectors(cible, T.obj.getWorldPosition(p)).normalize().applyQuaternion(qv.copy(qc).invert());
  const lacet = borne(Math.atan2(d.x, d.z), -1.2, 1.2), tangage = borne(-Math.asin(borne(d.y, -1, 1)), -0.6, 0.6);
  for (const [b, f, k] of [[N, 0.45, 0.6 * part], [T, 1, part]]) {
    if (!b) continue;
    // l'orientation voulue : celle de la pose de liaison, tournée dans le repère du corps (comme rendu/pose.js)
    qr.setFromAxisAngle(Y, lacet * f).multiply(qx.setFromAxisAngle(X, tangage * f));
    qw.copy(qc).multiply(qr).multiply(b.wq);
    b.obj.getWorldQuaternion(qv).slerp(qw, k);
    b.obj.quaternion.copy(b.obj.parent.getWorldQuaternion(qp).invert().multiply(qv));
    b.obj.updateWorldMatrix(false, true);
  }
  perso.majTete?.(); yeuxVers(perso, cible); // (23/12) les yeux font le reste du chemin
}
