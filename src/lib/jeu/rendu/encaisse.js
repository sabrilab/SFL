// La balle qui tape un corps (31/12/2026, Bola : « Qu'ils agissent mieux avec le ballon », « pas d'angle mort où on a l'impression d'avoir
// un bug de physique bizarre »). Une frappe à vingt mètres par seconde dans la hanche, dans le dos, dans le ventre : le joueur continuait à
// courir comme si de rien n'était, ou bien il jouait une vieille capture d'amorti de la poitrine, la tête rejetée en arrière de soixante
// degrés, à regarder le plafond pendant que la balle était déjà partie. Ici, rien qu'une réaction, par-dessus sa course :
//
//   · dans le ventre, il se plie autour du choc, les coudes rentrent et les avant-bras viennent devant lui ; aux épaules, son buste part avec elle ;
//   · dans le bas du dos, il se cambre un instant ; plus haut, elle le pousse en avant ; les bras s'ouvrent ;
//   · sur le côté, le coude touché se serre contre les côtes, l'autre bras s'écarte ;
//   · dans une jambe, il fléchit, les bras s'écartent pour l'équilibre ; le pied, s'il est en l'air, part avec elle (rendu/jambes.js, cogner) ;
//   · sur la tête, la nuque accompagne le coup ; puis, dans tous les cas, ses yeux cherchent la balle (rendu/yeux.js).
//
// La simulation dit où, vers où et de quelle force (j.tape : sim/corps.js, taper) ; elle ne change en rien : ni la balle, ni sa course.
import * as THREE from 'three';
import { poseNeuve } from './pose.js';

const DEG = Math.PI / 180;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** Les réglages (secondes, degrés, mètres) : ce qu'il fait au plus, pour la balle la plus forte. */
export const ENCAISSE = {
  prend: 0.075, tient: 0.06, rend: 0.42,  // il se plie, il le garde un instant, il se redresse
  bras: [0.02, 0.1, 0.3, 0.34],           // ses bras : un peu après, en tant de temps ; ils y restent jusqu'à, et reviennent en
  faible: 0.25,                           // la part de tout ça pour la balle la plus molle
  devant: [30, -13], dos: [-20, 17], cote: [19, -12], // le buste, touché [au ventre, aux épaules] : il se plie autour du choc, ou il part avec (+ : plié en avant, vers elle)
  milieu: [1.1, 0.26], vrille: 17,        // du ventre aux épaules (m : d'où, sur combien) ; pris de côté, il tourne
  jambe: { buste: 13, cote: 10 },         // dans une jambe : le buste s'incline un peu, vers elle
  recule: [0.06, 0.05], garde: [0.1, 0.5], // son bassin part avec elle (m : dans le buste, dans une jambe), les pieds restent ; en tant de temps, il revient en
  tete: { suit: 28, dos: 12, buste: 9 },  // la nuque : sur la tête, elle accompagne, et le buste un peu ; dans le dos, elle part en arrière
  cou: [0.06, 0.26],                      // elle part en tant de temps et revient en tant : plus vite que le buste, il cherche la balle des yeux
  bas: [0.045, 0.06],                     // les genoux plient (m) : dans le buste, dans une jambe
  // les bras [ouvert, devant, coude, dedans] : rentrés devant lui, ouverts en arrière, serré contre les côtes, écarté pour l'équilibre
  rentre: [15, 26, 96, 32], ouvre: [46, -18, 48, 4], serre: [9, 8, 92, 16], ecarte: [48, 8, 52, 8],
};
const OS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'leftupleg', 'leftleg', 'rightupleg', 'rightleg'], BRAS = [['leftshoulder', 'leftarm', 'leftforearm', 'lefthand'], ['rightshoulder', 'rightarm', 'rightforearm', 'righthand']];

/** Son enveloppe : 0 → 1 en prend, tenue, puis il se redresse. */
export function envEncaisse(t) {
  const K = ENCAISSE; if (t < 0) return 0;
  return t < K.prend ? Math.sin((Math.PI / 2) * (t / K.prend)) : 1 - lisse((t - K.prend - K.tient) / K.rend);
}

/**
 * corps(e, capV, dt, part), avant la pose (part : ce que son geste du moment lui laisse, de 0 à 1) : ce que le reste du corps en fait (rendu/animateur.js) : dos (rad, + : plié en avant), flanc (vers sa
 * gauche), nuque et nuqueC (la tête : en avant, vers sa gauche), vrille (vers sa gauche), bas (m), px et pz (son bassin, vers sa gauche et devant, m). maj() ensuite,
 * la course posée : ses deux bras.
 */
export function creerEncaisse(perso, pose) {
  if (!pose) return null;
  // (les bras d'abord : ce sont les seuls qui gardent la pose écrite ; le reste est rendu à la course)
  const os = [...BRAS.flat(), ...OS].map((n) => perso.rig.bones.get(n)?.obj), nBras = 8; if (os.some((o) => !o)) return null;
  const q0 = os.map(() => new THREE.Quaternion()), hanches = os[nBras], p0 = new THREE.Vector3(), q1 = new THREE.Quaternion(), P = poseNeuve();
  const S = { dos: 0, flanc: 0, nuque: 0, nuqueC: 0, bas: 0, bras: 0, te: 0, px: 0, pz: 0, vrille: 0 };
  let t0 = null, libre = 0, l = 0, f = 0, bu = 0, ja = 0, hh = 0, vr = 0;
  function corps(e, capV, dt, part) {
    const T = e.tape, K = ENCAISSE;
    S.dos = S.flanc = S.nuque = S.nuqueC = S.bas = S.bras = S.px = S.pz = S.vrille = 0;
    if (!T) { t0 = null; return S; }
    // (vers où elle le pousse, dans son repère au moment du choc : il peut se tourner ensuite)
    if (t0 !== T.t0) {
      t0 = T.t0; libre = part; l = T.x * Math.cos(capV) - T.z * Math.sin(capV); f = T.x * Math.sin(capV) + T.z * Math.cos(capV);
      const te = lisse((T.y - 1.5) / 0.14); hh = lisse((T.y - K.milieu[0]) / K.milieu[1]); vr = Math.max(-1, Math.min(1, (T.vr ?? 0) / 0.18)); ja = 1 - lisse((T.y - 0.68) / 0.24); bu = Math.max(0, 1 - ja - te); S.te = te;
    }
    // (un geste commence pendant qu'il se redresse : la réaction s'efface en un dixième de seconde, pas d'un coup)
    libre += Math.max(-dt / 0.12, Math.min(dt / 0.12, part - libre)); if (!(libre > 0.001)) return S;
    const F = K.faible + (1 - K.faible) * T.f ** 0.7, env = envEncaisse(T.age) * F * libre, av = Math.max(0, -f), ar = Math.max(0, f);
    const deux = (A) => A[0] + (A[1] - A[0]) * hh;
    S.dos = (bu * (deux(K.devant) * av + deux(K.dos) * ar + 5 * Math.abs(l)) + ja * K.jambe.buste + S.te * K.tete.buste * f) * env * DEG;
    S.flanc = l * (S.te * K.tete.buste - bu * deux(K.cote) - ja * K.jambe.cote) * env * DEG; // (au ventre, il se plie vers celle qui le tape : poussé vers sa gauche, il penche à droite)
    S.vrille = vr * bu * K.vrille * (0.5 + 0.5 * hh) * env * DEG;
    const eC = (T.age < K.cou[0] ? Math.sin((Math.PI / 2) * (T.age / K.cou[0])) : 1 - lisse((T.age - K.cou[0]) / K.cou[1])) * F * libre;
    S.nuque = (S.te * K.tete.suit * f - bu * ar * K.tete.dos) * eC * DEG; S.nuqueC = S.te * K.tete.suit * l * eC * DEG;
    S.bas = (K.bas[0] * bu + K.bas[1] * ja + 0.02 * S.te) * env;
    const D = K.garde, r = (K.recule[0] * bu + K.recule[1] * ja) * lisse(T.age / D[0]) * (1 - lisse((T.age - D[0]) / D[1])) * F * libre; S.px = r * l; S.pz = r * f;
    const B = K.bras; S.bras = lisse((T.age - B[0]) / B[1]) * (1 - lisse((T.age - B[2]) / B[3])) * F * libre;
    return S;
  }
  function maj() {
    if (!(S.bras > 0.004)) return null;
    const K = ENCAISSE, av = Math.max(0, -f), ar = Math.max(0, f), te = S.te;
    P.h = P.x = P.z = 0;
    for (let i = 0; i < 2; i++) {
      // le côté qui la prend : poussé vers sa gauche (l > 0), c'est son côté droit
      const pris = i ? l : -l, wS = bu * Math.max(0, pris), wO = bu * Math.max(0, -pris), wR = bu * av * av, wA = bu * ar * ar, wE = ja + te, n = wS + wO + wR + wA + wE || 1, A = P.bras[i];
      const m = (k) => ((K.serre[k] * wS + K.ecarte[k] * (wO + wE) + K.rentre[k] * wR + K.ouvre[k] * wA) / n) * DEG;
      A.ouvert = m(0); A.devant = m(1); A.coude = m(2); A.dedans = m(3);
    }
    for (let i = 0; i < os.length; i++) q0[i].copy(os[i].quaternion);
    p0.copy(hanches.position);
    pose.poser(P);
    hanches.position.copy(p0);
    const w = Math.min(0.92, 1.15 * S.bras);
    for (let i = 0; i < os.length; i++) { q1.copy(os[i].quaternion); os[i].quaternion.copy(q0[i]); if (i < nBras) os[i].quaternion.slerp(q1, w); }
    return S;
  }
  return { corps, maj, etat: S };
}
