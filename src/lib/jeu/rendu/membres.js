// Les membres d'un corps dessiné par une fiche (23/12, sortis de rendu/reprises.js, où ils servaient à la volée et au ciseau : la
// fête du but les emploie aussi, rendu/fetes.js). Une jambe s'écrit en cinq angles, vus du bassin ; un pied posé, par l'endroit où
// son avant touche l'herbe.
//
//   [cuisse, écart, genou, vrille, pointe]   cuisse + : devant ; écart + : vers son extérieur ; genou 0 : tendu ; vrille + : le genou
//                                            vers l'extérieur ; pointe + : tendue (radians)
//
// Les vecteurs sont ceux du dernier appel (axes, puis os) ; qui s'en sert les lit aussitôt.
import * as THREE from 'three';

const DEG = Math.PI / 180;

/** pose : creerPose(perso). L : { i (0 gauche, 1 droite), sg (1, -1) }. */
export function creerMembres(pose) {
  const V = () => new THREE.Vector3(), J = pose.jambes;
  // le bassin (f : devant, y : son haut, g : l'extérieur de cette jambe) ; la cuisse u, l'avant du genou p ; le tibia s, son avant kt
  const f = V(), g = V(), y = V(), a = V(), b = V(), n = V(), u = V(), p = V(), s = V(), kt = V(), piv = V(), w = V();
  /** Les axes du bassin orienté R, vus de la jambe L. */
  function axes(L, R) { f.set(0, 0, 1).applyQuaternion(R); y.set(0, 1, 0).applyQuaternion(R); g.set(L.sg, 0, 0).applyQuaternion(R); }
  /** Des cinq angles aux directions de la cuisse et du tibia. */
  function os(A) {
    const cf = Math.cos(A[0]), sf = Math.sin(A[0]), ce = Math.cos(A[1]), se = Math.sin(A[1]), cg = Math.cos(A[2]), sg = Math.sin(A[2]), cv = Math.cos(A[3]), sv = Math.sin(A[3]);
    a.copy(f).multiplyScalar(sf).addScaledVector(y, -cf); n.copy(f).multiplyScalar(cf).addScaledVector(y, sf);
    u.copy(a).multiplyScalar(ce).addScaledVector(g, se); b.copy(g).multiplyScalar(ce).addScaledVector(a, -se);
    p.copy(n).multiplyScalar(cv).addScaledVector(b, sv);
    s.copy(u).multiplyScalar(cg).addScaledVector(p, -sg); kt.copy(u).multiplyScalar(sg).addScaledVector(p, cg);
  }
  /** Le pied au bout du tibia, la pointe tendue de e (os posés avant). */
  function piedLibre(L, e, out) {
    a.copy(kt).multiplyScalar(Math.cos(e)).addScaledVector(s, Math.sin(e)); n.copy(kt).multiplyScalar(Math.sin(e)).addScaledVector(s, -Math.cos(e));
    return pose.piedVers(L.i, a, n, out);
  }
  /**
   * Un pied posé, l'avant de sa semelle en (x, z), au lacet dit (repère du corps) : sa cheville (out) et son orientation (qOut), le talon
   * levé de talon, ou plus s'il le faut (jusqu'à plus) pour que la jambe, la hanche en H, y arrive. Rend l'angle du talon.
   */
  function planter(L, x, z, lac, talon, H, out, qOut, plus = 66 * DEG) {
    const j = J[L.i]; pose.pivot(L.i, lac, 1e-6, 0, piv); piv.x += x; piv.z += z; piv.y = 0; // (l'avant du pied, qui ne bouge pas)
    const poserA = (e) => out.copy(piv).sub(pose.pivot(L.i, lac, Math.max(1e-6, e), 0, w));
    // (un pied loin devant lui : lever le talon l'éloignerait encore ; à plat, la jambe tendue l'amène)
    let e = talon; const max = (j.l1 + j.l2) * 0.985, loin = poserA(plus).distanceTo(H), dist = poserA(e).distanceTo(H);
    if (dist > max && loin < dist) { let lo = e, hi = plus; for (let q = 0; q < 7; q++) { const m = (lo + hi) / 2; if (poserA(m).distanceTo(H) > max) lo = m; else hi = m; } e = hi; poserA(e); }
    pose.qPied(L.i, lac, e, 0, qOut);
    return e;
  }
  return { f, g, y, a, b, n, u, p, s, kt, axes, os, piedLibre, planter };
}
