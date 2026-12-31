// Rien sous l'herbe, et personne en l'air : celui qui tombe, qui est couché, qui se relève (31/12/2026, demande de Bola : « beaucoup plus humaines. Beaucoup plus naturelles. »).
//
// Les captures de chute et de relevé ont été jouées sur un vrai sol, par un autre corps que les nôtres (bras, jambes, épaisseurs), et la
// simulation les fait glisser, les accélère, les enchaîne : la main sur laquelle il se relève entrait de 16 cm dans l'herbe, ses doigts de 24, son
// genou et son pied de 25 à 30 quand il ramène sa jambe sous lui. Ici, la pose finie, ce qui passe dessous est rendu au sol :
//   1. le buste d'abord (bassin, épaules, tête) : tout le corps monte de ce qui manque ;
//   2. chaque membre : le coude ou le genou se lève (le bras tourne à l'épaule, la cuisse à la hanche ; ce qui suit garde son orientation), puis le
//      bout, le poignet ou la semelle, par la cinématique inverse ;
//   3. la main qui approche de l'herbe s'ouvre, et ses doigts, qui y entreraient, se couchent dessus : du côté où ils vont déjà, sans casser le
//      poignet ni tourner plus vite qu'une vraie main.
// Tout part de zéro quand la pose touche l'herbe et y revient : pas de fondu, pas de saut. Et celui qui se relève ne la quitte pas (poser).
import * as THREE from 'three';
import { ik2 } from './animateur.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lisse = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
/** m : la hauteur la plus basse du centre de chaque articulation ; main : d'où à où la main se couche ; plie, rad : ce que le poignet plie au plus ; tourne, rad/s ; avant, s : ce que la main qui tombe voit venir ; vite, rad/s. */
export const AU_SOL = { bassin: 0.1, epaule: 0.06, tete: 0.08, genou: 0.055, coude: 0.045, main: 0.045, doigt: 0.012, monte: 0.2, couche: [0.21, 0.07], plie: 1.35, ouvre: 0.85, tourne: 9, avant: 0.1, vite: 16 };
const HAUT = new THREE.Vector3(0, 1, 0), DOIGTS = ['thumb', 'index', 'middle', 'ring', 'pinky'];

/** semelle(c) : la hauteur (m) du dessous du pied c, tel qu'affiché. */
export function creerAuSol(perso, semelle) {
  const os = perso.os, corps = perso.corps, B = perso.rig?.bones; if (!B) return null;
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const jambes = ['left', 'right'].map((n) => ({ a: os[`${n}upleg`], b: os[`${n}leg`], c: os[`${n}foot`], r: AU_SOL.genou }));
  const bras = ['left', 'right'].map((n) => {
    const m = B.get(`${n}hand`), d = B.get(`${n}handmiddle1`); if (!m || !d) return {};
    // (à la liaison, les bras en T, la paume est vers le sol : la direction des doigts, celle de la paume)
    const v = V().copy(d.wp).sub(m.wp).normalize(), N = V().set(0, -1, 0).addScaledVector(v, v.y).normalize();
    const phalanges = DOIGTS.flatMap((x) => [1, 2, 3].map((k) => { const o = B.get(`${n}hand${x}${k}`); return o && o.parent ? { o: o.obj, q: Q().copy(o.parent.wq).invert().multiply(o.wq) } : null; })).filter(Boolean);
    return { a: os[`${n}arm`], b: os[`${n}forearm`], c: os[`${n}hand`], r: AU_SOL.coude, v, N, inv: Q().copy(m.wq).invert(), phalanges, bouts: DOIGTS.map((x) => os[`${n}hand${x}4`] ?? os[`${n}hand${x}3`]).filter(Boolean), pose: false, h: V(), q: Q(), tient: false };
  });
  if ([...jambes, ...bras].some((m) => !m.a || !m.b || !m.c)) return null;
  const pa = V(), pb = V(), pc = V(), cible = V(), axe = V(), u = V(), v = V(), w = V(), d0 = V(), n0 = V(), f = V(), q = Q(), qp = Q(), qm = Q(), QT = Q(), QF = Q(), QH = Q();
  /** Tourne l'os o de a radians autour de l'axe n (unitaire, monde). */
  const tourner = (o, n, a) => { o.parent.getWorldQuaternion(qp); u.copy(n).applyQuaternion(qm.copy(qp).invert()); o.quaternion.premultiply(q.setFromAxisAngle(u.normalize(), a)); o.updateMatrixWorld(true); };
  /** L'orientation (monde) d'un os, gardée quand le reste du membre bouge. */
  const tenir = (o, W) => { o.quaternion.copy(o.parent.getWorldQuaternion(qp).invert().multiply(W)); o.updateMatrixWorld(true); };
  /** Le coude, le genou : pas plus bas que r ; ce qui suit monte d'autant, orienté pareil. */
  function lever(m) {
    m.b.getWorldPosition(pb); if (pb.y >= m.r) return;
    m.a.getWorldPosition(pa); v.copy(pb).sub(pa); const L = v.length(); axe.crossVectors(v, HAUT); if (axe.lengthSq() < 1e-8) return;
    const a = Math.asin(clamp((m.r - pa.y) / L, -1, 1)) - Math.asin(clamp(v.y / L, -1, 1)); if (a < 1e-4) return;
    m.b.getWorldQuaternion(QT); tourner(m.a, w.copy(axe).normalize(), a); tenir(m.b, QT);
  }
  /** Le bout du membre monte de dy, orienté pareil. */
  function monter(m, dy) {
    if (dy < 1e-4) return;
    m.c.getWorldQuaternion(QT); m.c.getWorldPosition(cible); cible.y += dy; ik2(m.a, m.b, m.c, cible); tenir(m.c, QT);
  }
  /**
   * La main qui approche de l'herbe s'ouvre ; ses doigts, qui y entreraient, se couchent dessus : du côté où ils vont déjà, ou, s'ils pointent
   * droit vers le sol, vers le dos de la main (la paume se pose). Sans jamais casser le poignet : ce qu'il ne peut pas plier, la main monte.
   */
  function coucher(m, dt) {
    m.c.getWorldPosition(pc);
    // (elle tombe : elle se prépare à la hauteur où elle sera dans un instant, au lieu de se retourner d'un coup sur l'herbe)
    if (m.y != null && dt > 0.0025) m.vy = (pc.y - m.y) / dt;
    m.y = pc.y; const tombe = Math.max(-0.4, Math.min(0, m.vy ?? 0) * AU_SOL.avant), y = pc.y + tombe;
    const k = lisse((AU_SOL.couche[0] - y) / (AU_SOL.couche[0] - AU_SOL.couche[1]));
    if (k <= 0) { m.pose = false; return; }
    for (const p of m.phalanges) p.o.quaternion.slerp(p.q, AU_SOL.ouvre * k);
    m.c.updateMatrixWorld(true);
    let long = 0, bas = 9; for (const b of m.bouts) { b.getWorldPosition(v).sub(pc); if (pc.y + v.y < bas) { bas = pc.y + v.y; long = v.length(); } }
    m.c.getWorldQuaternion(QH); QF.copy(QH).multiply(m.inv); d0.copy(m.v).applyQuaternion(QF); n0.copy(m.N).applyQuaternion(QF);
    const vers = 0.6 * Math.max(0, -d0.y); v.set(d0.x - vers * n0.x, 0, d0.z - vers * n0.z); const L = v.length();
    if (L > 1e-3) {
      v.divideScalar(L);
      if (!m.pose) { m.h.copy(v); m.pose = true; }
      else { const a = Math.atan2(m.h.z * v.x - m.h.x * v.z, m.h.x * v.x + m.h.z * v.z), b = clamp(a, -AU_SOL.tourne * dt, AU_SOL.tourne * dt), c = Math.cos(b), n = Math.sin(b); m.h.set(m.h.x * c + m.h.z * n, 0, m.h.z * c - m.h.x * n); }
    }
    const entre = AU_SOL.doigt - bas - tombe; if (entre <= 0 || !m.pose || long < 0.05) return;
    const e = Math.max(Math.asin(clamp(d0.y, -1, 1)), Math.asin(clamp((AU_SOL.doigt - Math.max(AU_SOL.main, y)) / long, -1, 1)));
    v.copy(m.h).multiplyScalar(Math.cos(e)); v.y = Math.sin(e);
    QF.setFromUnitVectors(d0, v).multiply(QH); QH.slerp(QF, lisse(entre / 0.09));
    m.b.getWorldPosition(pb); f.copy(pc).sub(pb).normalize(); d0.copy(m.v).applyQuaternion(QF.copy(QH).multiply(m.inv));
    const a = Math.acos(clamp(d0.dot(f), -1, 1)); if (a > AU_SOL.plie && w.crossVectors(d0, f).lengthSq() > 1e-6) QH.premultiply(q.setFromAxisAngle(w.normalize(), a - AU_SOL.plie));
    tenir(m.c, QH);
  }
  /** La hauteur (m) de ce qu'il a de plus bas : une semelle, un genou, une main, le bassin… */
  function plusBas() {
    let lo = Math.min(semelle(0), semelle(1)); const voir = (o, r) => { if (o) { o.getWorldPosition(pa); if (pa.y - r < lo) lo = pa.y - r; } };
    voir(os.hips, AU_SOL.bassin); voir(os.leftarm, AU_SOL.epaule); voir(os.rightarm, AU_SOL.epaule); voir(os.head, AU_SOL.tete);
    for (const m of jambes) voir(m.b, m.r); for (const m of bras) { voir(m.b, m.r); voir(m.c, AU_SOL.main); for (const o of m.bouts) voir(o, AU_SOL.doigt); }
    return lo;
  }
  let vu = -9, vuR = -9, pose = 0; // (pose : de combien celui qui se relève est redescendu, m)
  return {
    /**
     * Celui qui se relève ne quitte pas l'herbe. La capture du relevé sur le ventre finit 14 cm trop haut : il passait des mains aux pieds sans rien
     * toucher, puis se tenait debout dans le vide, et redescendait en marchant. Tout le corps descend de ce qui le sépare de l'herbe : les mains la
     * tiennent jusqu'à ce que les pieds y soient. debout : il vient de finir, sa pose se fond dans la suivante : ce qui reste s'en va avec elle.
     */
    poser(total, debout) {
      const neuf = !(total - vuR < 0.1); if (neuf) { if (debout) return false; pose = 0; }
      const lo = Math.max(0, plusBas()); pose = debout ? Math.min(pose, lo) : lo; if (debout && pose < 0.002) return false;
      vuR = total; if (pose > 1e-4) { corps.position.y -= pose; corps.updateMatrixWorld(true); }
      return true;
    },
    /** total : l'horloge du dessin (s) ; dt : le pas de cette image. */
    maj(total, dt) {
      let manque = 0; const sous = (o, r) => { if (o) { o.getWorldPosition(pa); manque = Math.max(manque, r - pa.y); } };
      sous(os.hips, AU_SOL.bassin); sous(os.leftarm, AU_SOL.epaule); sous(os.rightarm, AU_SOL.epaule); sous(os.head, AU_SOL.tete);
      if (manque > 1e-4) { corps.position.y += Math.min(manque, AU_SOL.monte); corps.updateMatrixWorld(true); }
      const neuf = !(total - vu < 0.1); if (neuf) for (const m of bras) { m.y = null; m.vy = 0; m.pose = m.tient = false; } vu = total;
      for (let c = 0; c < 2; c++) { const m = jambes[c]; lever(m); monter(m, -semelle(c)); lever(m); }
      for (const m of bras) {
        lever(m); m.c.getWorldPosition(pc); monter(m, AU_SOL.main - pc.y); coucher(m, dt);
        // (jamais plus vite qu'un vrai poignet : il finit de se coucher à l'image d'après)
        { const c = m.c.quaternion, lim = AU_SOL.vite * dt, d = Math.abs(m.q.dot(c)), an = 2 * Math.acos(Math.min(1, d)); if (m.tient && an > lim) { c.copy(m.q.slerp(c, lim / an)); m.c.updateMatrixWorld(true); } m.q.copy(c); m.tient = true; }
        let bas = AU_SOL.doigt; for (const b of m.bouts) { b.getWorldPosition(pc); bas = Math.min(bas, pc.y); }
        monter(m, AU_SOL.doigt - bas); lever(m);
      }
    },
  };
}
