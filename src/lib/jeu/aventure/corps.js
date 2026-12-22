// Un corps de la ville prêté au moteur des matchs (22/12/2026). Dans la rue, un corps a ses propres actions (la chute du ciel,
// les gestes d'attente) ; dès qu'il joue, c'est l'animateur du match (rendu/animateur.js) qui tient ses os : la balade
// (balade-vue.js) et le un contre un (duel-vue.js) s'en servent. Chacun a son mélangeur et retrouve les os comme il les a
// laissés : celui de three ne réécrit un os que si sa valeur a changé.
import * as THREE from 'three';
import { creerAnimateur } from '../rendu/animateur.js';

const droit = (v, out) => out.set(v.x, v.y, v.z);
/**
 * p : le corps (personnage.js) ; versMonde3 : du repère du moteur à celui de la scène, une rotation pure. L'animateur s'en sert aussi pour
 * des places (la balle, les appuis) : si le moteur joue ailleurs que là où il se montre, on déplace le corps après maj (duel-vue.js).
 */
export function confier(p, { reduit = false, versMonde3 = droit } = {}) {
  const mixer = new THREE.AnimationMixer(p.corps), actions = {}, cache = { saut: true }; let os = null;
  for (const [n, a] of Object.entries(p.actions)) { const c = mixer.clipAction(a.getClip()); c.loop = a.loop; c.repetitions = a.repetitions; c.clampWhenFinished = a.clampWhenFinished; actions[n] = c; }
  const garder = () => { os = [...p.rig.bones.values()].map((b) => [b.obj, b.obj.quaternion.clone(), b.obj.position.clone()]); };
  p.poser({}, 1); const anim = creerAnimateur({ ...p, mixer, actions }, { reduit, versMonde3 }); garder();
  return {
    anim, cache,
    /** Rend le corps à ses propres actions, droit, à sa place. */
    rendre() { garder(); p.mixer.stopAllAction(); p.poser({}, 1); p.corps.position.set(0, 0, 0); p.corps.rotation.set(0, 0, 0); p.racine.rotation.set(0, p.racine.rotation.y, 0); p.boucle('idle', 0); p.update(0); },
    /** Le reprend, tel qu'il l'avait laissé (s'il l'avait rendu : sinon ses os sont déjà les siens). */
    reprendre() { for (const [o, q, v] of os ?? []) { o.quaternion.copy(q); o.position.copy(v); } os = null; p.corps.rotation.order = 'YXZ'; cache.saut = true; },
    /** Fini avec ce corps : ses liens sont défaits (avant rendre). */
    liberer() { mixer.stopAllAction(); mixer.uncacheRoot(p.corps); },
  };
}
