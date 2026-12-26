// L'amortisseur du corps : ce que le buste, la tête et les bras ne peuvent pas faire en une image, ils le font en un quart de seconde
// (26/12/2026, Bola : « regarde un peu tout ce qui est fait par naturel dans le jeu », « un jeu triple A. Avec des animations similaires. À FC
// Mobile et à FIFA 27 »)
//
// Mesuré en match, image par image : à chaque passage d'une façon de bouger à une autre (la poussée du départ qui s'arrête, un demi-tour,
// un arrêt qui repart, un défenseur qui se met en garde), la pose ne sautait pas, mais sa VITESSE, si : la tête changeait d'allure de 3 à
// 4 m/s en 1/60 s, trois à quatre fois ce que fait une vraie capture au plus fort d'un sprint. Pas un tremblement : une secousse
// sèche, une toutes les deux secondes quelque part sur le terrain, ce qui fait « jeu » plutôt que « corps ».
//
// Le principe est celui de l'« inertialisation » (D. Bollo, « Inertialization », GDC 2018 ; D. Holden, « Spring-It-On ») : on ne mélange pas deux
// poses, on garde l'élan de celle qu'on affichait et on rend l'écart en douceur. Ici, sans savoir qui l'a causé :
//   · chaque os a une accélération qu'il ne dépasse pas (LIMITES, un peu au-dessus de ce que font nos captures) ; en dessous, la pose
//     passe TELLE QUELLE, sans aucun retard : une course, une frappe, un virage tenu ne sont pas touchés ;
//   · au-delà, le surplus n'est pas montré : il devient un écart (place, vitesse) entre la pose voulue et celle qu'on voit ;
//   · cet écart se rend le long d'une cubique (place et vitesse nulles au bout de RENDU s) : ni à-coup, ni dépassement, ni oscillation.
// Un saut de place (la foulée qui change de pied, par exemple) est la somme de deux surplus contraires : il se rend de la même façon.
//
// Le bassin se suit dans le monde (où il est autour de la racine, comment il est tourné), le reste dans le repère de son parent. Les jambes
// n'y sont pas : elles se posent après (jambes.js), sur le bassin qu'on voit ; un pied au sol y reste, un pied sur la balle aussi. En l'air, elles
// ont le leur, qui tient la semelle au-dessus de l'herbe (jambes.js, amortirGenou et retenirCuisse).
import * as THREE from 'three';

export const AMORTI = {
  rendu: 0.25,             // s : le temps de rendre un surplus
  // rad/s² : au-delà, l'os n'accélère pas plus (99e centile de nos captures, chacune seule : bassin 203, dos 249 puis 107, nuque 59, tête 154,
  // bras 453 ; en course, le bassin et le dos se compensent, on peut donc serrer chacun)
  limites: { hips: 80, spine: 80, spine1: 40, spine2: 40, neck: 30, head: 60, leftshoulder: 160, rightshoulder: 160, leftarm: 350, rightarm: 350, leftforearm: 350, rightforearm: 350 },
  place: 20,               // m/s² : le bassin, autour de la racine
  geste: 2,                // une frappe, un contrôle, un dribble : tout y est deux fois plus vif
  trou: 0.12,              // s : au-delà, on ne sait plus d'où il vient (il n'était pas dessiné)
};
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QR = new THREE.Quaternion(), QI = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
let dx = 0, dy = 0, dz = 0; // (ce que la cible vient de faire, par seconde)

/** Ce qu'on suit d'un os (ou d'une place) : la cible d'avant (q ou p), sa vitesse w, l'écart affiché o, sa vitesse v, le temps qu'il lui reste r. */
const suivi = (lim) => ({ lim, vu: 0, q: new THREE.Quaternion(), px: 0, py: 0, pz: 0, wx: 0, wy: 0, wz: 0, ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, r: 0 });
const vider = (S) => { S.r = S.ox = S.oy = S.oz = S.vx = S.vy = S.vz = 0; };

/** La rotation qui mène de a à b, par seconde, dans dx, dy, dz. */
function tourne(a, b, dt) {
  Q2.copy(a).invert().premultiply(b);
  const s2 = Q2.x * Q2.x + Q2.y * Q2.y + Q2.z * Q2.z, s = Math.sqrt(s2), g = Q2.w < 0 ? -1 : 1;
  // (d'une image à l'autre, l'angle est petit : la série de l'arc sinus, sans fonction)
  const f = (g * (s < 0.3 ? 2 + s2 * (1 / 3 + 0.15 * s2) : (2 * Math.atan2(s, g * Q2.w)) / s)) / dt;
  dx = Q2.x * f; dy = Q2.y * f; dz = Q2.z * f;
}
/** L'écart o, en rotation. */
function enQuaternion(S) {
  const a = Math.hypot(S.ox, S.oy, S.oz); if (a < 1e-6) return Q2.identity();
  const f = Math.sin(a / 2) / a; return Q2.set(S.ox * f, S.oy * f, S.oz * f, Math.cos(a / 2));
}
/** La cible a bougé de (dx, dy, dz) par seconde : le surplus entre dans l'écart, qui se rend ; vrai s'il y a un écart à montrer. */
function amortir(S, dt, k) {
  if (S.vu > 1) {
    const ax = dx - S.wx, ay = dy - S.wy, az = dz - S.wz, a = Math.hypot(ax, ay, az), lim = S.lim * k * dt;
    if (a > lim) { const f = 1 - lim / a; S.vx -= ax * f; S.vy -= ay * f; S.vz -= az * f; S.r = AMORTI.rendu; }
  } else S.vu++;
  S.wx = dx; S.wy = dy; S.wz = dz;
  if (!(S.r > 0)) return false;
  if (dt >= S.r - 1e-6) { vider(S); return false; }
  // (la cubique qui part d'où il en est, à sa vitesse, et arrive à zéro sans vitesse dans r secondes ; la reprendre à chaque image ne la change pas)
  const r = S.r, u = dt / r, n = 1 - u, a = (1 + 2 * u) * n * n, b = u * n * n * r, c = (-6 * u * n) / r, d = n * (1 - 3 * u);
  const { ox, oy, oz, vx, vy, vz } = S;
  S.ox = a * ox + b * vx; S.oy = a * oy + b * vy; S.oz = a * oz + b * vz; S.vx = c * ox + d * vx; S.vy = c * oy + d * vy; S.vz = c * oz + d * vz; S.r = r - dt;
  return true;
}

/** L'amortisseur d'un corps : `os` par nom, `corps` sous `racine`. */
export function creerAmorti({ racine, corps, os }) {
  const hanches = os.hips, B = suivi(AMORTI.limites.hips), P = suivi(AMORTI.place), L = [];
  for (const n in AMORTI.limites) if (n !== 'hips' && os[n]) L.push({ o: os[n], S: suivi(AMORTI.limites[n]) });
  const tous = [B, P, ...L.map((x) => x.S)];
  /** Où est le bassin, dans le monde : sa rotation dans Q1, sa place autour de la racine dans V1. */
  function lireBassin() {
    QR.copy(racine.quaternion).multiply(corps.quaternion); QI.copy(QR).invert(); Q1.copy(QR).multiply(hanches.quaternion);
    V1.copy(hanches.position).multiplyScalar(corps.scale.x).applyQuaternion(QR).add(V2.copy(corps.position).applyQuaternion(racine.quaternion));
  }
  const cible = (S, q) => { S.q.copy(q); }, lieu = (S) => { S.px = V1.x; S.py = V1.y; S.pz = V1.z; };
  /** On repart de la pose qu'on voit : aucun écart, aucune vitesse connue. */
  function repartir() {
    lireBassin(); cible(B, Q1); lieu(P); for (const { o, S } of L) cible(S, o.quaternion);
    for (const S of tous) { vider(S); S.vu = 1; }
  }
  const diag = { place: 0, angle: 0 };
  return {
    diag,
    /**
     * Le haut du corps a sa pose, les jambes pas encore : ce qui dépasse est amorti. `k` : combien de fois plus vif il peut être (un geste) ; `montrer` à
     * faux, la pose reste telle quelle (une reprise en l'air, un tacle, une fête : tout le corps y est écrit, jambes comprises), on retient seulement son élan.
     */
    maj(dt, saut, k = 1, montrer = true) {
      if (saut || dt > AMORTI.trou) { repartir(); return; }
      const avance = dt > 0;
      lireBassin();
      if (avance) { tourne(B.q, Q1, dt); cible(B, Q1); amortir(B, dt, k); dx = (V1.x - P.px) / dt; dy = (V1.y - P.py) / dt; dz = (V1.z - P.pz) / dt; lieu(P); amortir(P, dt, k); }
      if (!montrer) { vider(B); vider(P); }
      if (B.r > 0) hanches.quaternion.copy(QI).multiply(enQuaternion(B).multiply(Q1));
      if (P.r > 0) hanches.position.add(V1.set(P.ox, P.oy, P.oz).applyQuaternion(QI).multiplyScalar(1 / corps.scale.x));
      for (let i = 0; i < L.length; i++) {
        const { o, S } = L[i];
        if (avance) { tourne(S.q, o.quaternion, dt); cible(S, o.quaternion); amortir(S, dt, k); }
        if (!montrer) vider(S); else if (S.r > 0) o.quaternion.premultiply(enQuaternion(S));
      }
      diag.place = Math.hypot(P.ox, P.oy, P.oz); diag.angle = Math.hypot(B.ox, B.oy, B.oz);
    },
    /** La pose affichée devient le point de départ d'une autre (retenirPose, animateur.js) : l'écart y est déjà, il ne reste que l'élan. */
    retenir() {
      for (const S of tous) {
        if (S.r > 0) { if (S === P) { S.px += S.ox; S.py += S.oy; S.pz += S.oz; } else S.q.premultiply(enQuaternion(S)); S.wx += S.vx; S.wy += S.vy; S.wz += S.vz; }
        vider(S);
      }
    },
  };
}
