// La jambe qui frappe et le corps qui la lance (22/12, Sabri : « une grosse compréhension du ballon, et de l'impact que chaque
// pied a sur le ballon », « atteindre un niveau FIFA »). La simulation a décidé le pied, l'instant et l'endroit (sim/frappes.js) ;
// ici, une passe ou une frappe est dessinée comme un fouet :
//
//   · la cuisse part derrière, le genou se plie ; la cuisse revient la première et tire le tibia, qui se détend le dernier et
//     passe la balle à pleine vitesse, encore plié d'une quarantaine de degrés (le bassin s'assoit de ce qu'il faut) ; il finit de se
//     tendre juste après, puis se replie pendant que la jambe s'enroule devant le corps ; elle redescend, et la course la reprend en
//     vol. Tout est écrit en angles de hanche et de genou (pas en chemin de pied) : c'est ce qui donne le fouet. Chaque tronçon part
//     avec la vitesse du précédent ; celui qui mène au contact finit exactement là où la surface du pied touche la peau de la balle,
//     le pied lancé dans la direction où elle part ;
//   · le bassin recule du côté qui frappe ; le bras d'en face s'ouvre et part derrière. Au contact tout se déroule : le bassin passe
//     devant et tourne avec la jambe, et les épaules font l'inverse. (31/12, lot 64) Elles suivaient le bassin, les bras à peine : sur
//     une vraie passe et une vraie frappe filmées, l'épaule du côté qui frappe reste derrière (45 à 70 degrés d'écart avec le bassin,
//     un dixième de seconde après), son bras file loin derrière, et le bras d'en face passe devant (STYLES.epaules, BRAS). C'est ce
//     contrepoids qui dit l'effort. Le buste se couche sur la jambe d'appui. Plus la balle part de côté ou se brosse, plus il
//     s'enroule (22/12, Bola : « que le corps s'enroule aussi […] que la jambe, elle soit pas toujours toute droite en tirant ») : là
//     seulement, les épaules finissent avec la jambe.
//
// Le corps d'un joueur n'a pas le temps de tout faire : un élan court arme moins (les angles sont bornés par ce qu'une hanche et
// un genou peuvent tourner). La commande ne change que des nombres (STYLES) : la passe accompagne bas, la frappe monte à la
// ceinture, l'enroulée et le centre croisent, le piqué s'arrête net, la frappe à ras reste au sol.
//
// Angles, en degrés dans les tables : cuisse 0 à la verticale, + vers l'avant ; écart + vers l'extérieur ; genou 0 tendu ; vrille
// + le genou tourné vers l'extérieur ; pied 0 à angle droit du tibia, + la pointe tendue. u : le temps depuis le contact (s).
import * as THREE from 'three';
import { creerPose, poseNeuve } from './pose.js';

const DEG = Math.PI / 180;
const clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * La jambe. arme : [cuisse, genou, écart] au plus loin derrière ; v : la vitesse de la cheville au contact (m/s) et celle du genou
 * (°/s) ; plie : le genou au contact ; detend : [genou, instant] au plus tendu, juste après ; suite : [cuisse, genou, écart, instant,
 * vrille] au bout de l'enroulé ; pose : [cuisse, genou] quand la course reprend ; pied : la pointe tendue après le contact ; monte :
 * la part de la vitesse qui part vers le haut.
 * Le corps, vu du pied qui frappe : bassin [armé, contact, après] et epaules [armé, contact, 0,09 s puis 0,18 s après] : leur lacet (+ : ce côté-là
 * recule, − : il passe devant) ;
 * penche [armé, contact, après] ; couche (vers l'appui) ; bras (l'ouverture de celui d'en face) ; haut (la hauteur du bassin, m).
 */
const STYLES = {
  passe: { arme: [-16, 64, 8], v: [7, -620], plie: 42, detend: [24, 0.045], suite: [47, 38, -14, 0.115, 36], pose: [34, 48], pied: 4, monte: 0.06, bassin: [22, 4, -28], epaules: [4, 10, 18, 24], penche: [9, 9, 6], couche: 8, bras: 50, haut: -0.045 },
  uneDeux: { arme: [-13, 58, 6], v: [6.5, -560], plie: 42, detend: [27, 0.04], suite: [40, 38, -9, 0.09, 32], pose: [34, 48], pied: 4, monte: 0.03, bassin: [17, 3, -20], epaules: [3, 7, 12, 15], penche: [11, 11, 11], couche: 5, bras: 42, haut: -0.045 },
  passePuissante: { arme: [-24, 88, 11], v: [11, -1050], plie: 37, detend: [12, 0.045], suite: [66, 34, -24, 0.135, 8], pose: [36, 50], pied: 38, monte: 0.08, bassin: [30, -2, -38], epaules: [6, 16, 28, 26], penche: [9, 15, 13], couche: 13, bras: 68, haut: -0.055 },
  frappe: { arme: [-30, 106, 16], v: [14, -1420], plie: 35, detend: [8, 0.045], suite: [86, 33, -28, 0.16, 6], pose: [38, 52], pied: 46, monte: 0.12, bassin: [35, -4, -45], epaules: [10, 22, 32, 24], penche: [-4, 10, 19], couche: 18, bras: 86, haut: -0.055 },
  finesse: { arme: [-24, 92, 27], v: [11, -1000], plie: 41, detend: [17, 0.045], suite: [71, 50, -50, 0.17, 30], pose: [38, 54], pied: 12, monte: 0.14, bassin: [38, 4, -52], epaules: [6, 14, 0, -14], penche: [-4, 0, 7], couche: 27, bras: 94, haut: -0.05 },
  pique: { arme: [-12, 76, 5], v: [6, -760], plie: 45, detend: [36, 0.03], suite: [36, 56, -3, 0.08, 8], pose: [30, 50], pied: -12, monte: 0.34, bassin: [13, 0, -13], epaules: [2, 5, 8, 6], penche: [4, -8, -12], couche: 5, bras: 64, haut: -0.03 },
  ras: { arme: [-28, 100, 13], v: [13, -1250], plie: 35, detend: [8, 0.04], suite: [46, 20, -24, 0.125, 4], pose: [34, 46], pied: 52, monte: -0.02, bassin: [30, -4, -38], epaules: [8, 18, 28, 20], penche: [8, 24, 26], couche: 10, bras: 68, haut: -0.085 },
  // (30/12, lot 52) le pointu : la cuisse à peine en arrière, le genou se plie et claque, le pied tendu devant lui s'arrête court ; le buste reste droit
  pointu: { arme: [-8, 72, 3], v: [11.5, -1050], plie: 34, detend: [13, 0.035], suite: [44, 26, -5, 0.095, 0], pose: [34, 48], pied: 6, monte: 0.03, bassin: [15, 0, -18], epaules: [3, 7, 14, 12], penche: [7, 8, 9], couche: 4, bras: 58, haut: -0.055 },
  exterieur: { arme: [-24, 95, 2], v: [11.5, -1150], plie: 38, detend: [16, 0.04], suite: [58, 38, -30, 0.135, -20], pose: [36, 50], pied: 40, monte: 0.08, bassin: [27, -6, -32], epaules: [6, 12, 22, 16], penche: [6, 9, 10], couche: -8, bras: 52, haut: -0.055 },
  centre: { arme: [-24, 96, 23], v: [11.5, -1100], plie: 39, detend: [12, 0.05], suite: [79, 42, -46, 0.17, 20], pose: [38, 52], pied: 24, monte: 0.26, bassin: [37, 2, -50], epaules: [6, 12, 0, -12], penche: [-5, -8, 3], couche: 23, bras: 92, haut: -0.045 },
  centreLobe: { arme: [-21, 90, 19], v: [10, -980], plie: 41, detend: [16, 0.05], suite: [85, 38, -32, 0.18, 14], pose: [38, 52], pied: 10, monte: 0.42, bassin: [33, 2, -40], epaules: [6, 12, 6, -4], penche: [-7, -15, -9], couche: 25, bras: 96, haut: -0.03 },
  centreTendu: { arme: [-25, 96, 18], v: [12.5, -1220], plie: 36, detend: [10, 0.045], suite: [63, 32, -40, 0.14, 12], pose: [36, 50], pied: 42, monte: 0.08, bassin: [34, -2, -46], epaules: [6, 14, 4, -6], penche: [2, 14, 16], couche: 16, bras: 74, haut: -0.06 },
  profondeur: { arme: [-19, 74, 9], v: [9, -780], plie: 41, detend: [20, 0.05], suite: [60, 36, -19, 0.14, 32], pose: [36, 50], pied: 6, monte: 0.08, bassin: [25, 3, -29], epaules: [4, 10, 20, 24], penche: [3, 4, 2], couche: 9, bras: 62, haut: -0.035, regard: 1 },
  profondeurLobee: { arme: [-16, 78, 8], v: [7.5, -780], plie: 44, detend: [30, 0.035], suite: [51, 48, -10, 0.11, 20], pose: [34, 50], pied: -6, monte: 0.36, bassin: [20, 2, -21], epaules: [3, 8, 12, 12], penche: [2, -9, -10], couche: 8, bras: 68, haut: -0.03, regard: 1 },
  profondeurTendue: { arme: [-18, 74, 9], v: [9.5, -900], plie: 38, detend: [16, 0.04], suite: [36, 30, -14, 0.1, 26], pose: [32, 46], pied: 4, monte: 0, bassin: [24, 2, -27], epaules: [4, 10, 18, 20], penche: [10, 17, 17], couche: 9, bras: 50, haut: -0.065, regard: 1 },
};
export const styleTir = (nom) => STYLES[nom] ?? STYLES.passe;
/** Ce que ce coup de pied fait tourner le corps (0,4 : une remise ; 1 : une frappe) : le talon de l'appui se lève d'autant. */
export const enroule = (nom) => { const St = styleTir(nom); return (St.bassin[0] - St.bassin[2]) / 80; };

/** Ce qu'une hanche et un genou tournent en moyenne pour s'armer (rad/s) ; un élan court arme moins. */
const ARMER = { cuisse: 560 * DEG, genou: 980 * DEG, ecart: 420 * DEG };
/** (26/12) Et ce qu'ils changent de vitesse, au plus (rad/s²) : dans un élan très court, la jambe claquait derrière et s'y arrêtait net. */
const LANCE = { cuisse: 450, genou: 900, ecart: 400 };
const U = { cuisse: -0.105, genou: -0.072 }; // s : quand la cuisse, puis le genou, repartent vers l'avant
const ASSISE = 0.075; // m : ce que le bassin descend au plus pour garder ce genou plié au contact
const TIENT = 0.6; // la part de son orientation que le pied garde pendant le contact
const COUCHE = { coudepied: 16, sous: 10 }; // degrés : le pied couché sur le côté au contact, en plus de la pente de la jambe

/**
 * (31/12, lot 64) Les bras d'un coup de pied, à pleine ampleur, en degrés dans le repère du thorax (rendu/pose.js) : [armé, au contact, puis SUITE[0] et
 * SUITE[1] s après]. j : le bras du côté qui frappe ; a : celui d'en face. Mesuré sur deux vraies captures (une passe, une frappe en courant) : nos bras
 * allaient moitié moins loin, et les épaules suivaient le bassin au lieu de rester derrière lui pendant qu'il tourne (40 à 65° entre les deux).
 */
const SUITE = [0.09, 0.18];
const BRAS = {
  passe: { j: { ouvert: [26, 30, 36, 28], devant: [32, 12, -40, -72], coude: [58, 56, 46, 34] }, a: { ouvert: [32, 34, 46, 46], devant: [-58, -52, -8, 34], coude: [26, 34, 66, 72] } },
  frappe: { j: { ouvert: [38, 30, 26, 30], devant: [16, -36, -66, -62], coude: [42, 28, 22, 26] }, a: { ouvert: [74, 66, 42, 34], devant: [-44, 8, 58, 72], coude: [28, 24, 28, 44] } },
};

/** Un tronçon cubique : de (x0, v0) à (x1, v1) en h s ; u : 0 → 1. */
function hermite(x0, v0, x1, v1, h, u) {
  const u2 = u * u, u3 = u2 * u;
  return x0 * (2 * u3 - 3 * u2 + 1) + h * v0 * (u3 - 2 * u2 + u) + x1 * (3 * u2 - 2 * u3) + h * v1 * (u3 - u2);
}
/** Une vitesse de bout que le tronçon peut rendre sans dépasser ses deux bouts de plus d'une douzaine de degrés. */
const retenue = (v, x0, x1, h) => { const lim = (2.6 * Math.abs(x1 - x0)) / Math.max(1e-3, h) + (80 * DEG) / Math.max(0.03, h); return clamp(v, -lim, lim); };
/** Un angle ramené entre −π et π. */
const tour = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

const Y = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();

/**
 * La jambe qui frappe. maj(i, P, S, dt) : l'écrit (P.out, P.qOut, P.pole, P.lv, P.tv, P.wC) ; M : les outils de rendu/figures.js
 * (corps, ballon, contact annoncé) ; o : ceux de rendu/jambes.js.
 */
export function creerJambeTir(M) {
  const f = V(), g = V(), a = V(), b = V(), n = V(), w = V(), u = V(), p = V(), s = V(), k = V(), d = V(), HT = V(), c0 = V(), c1 = V(), mA = new THREE.Matrix4();
  const q = Q(), qL = Q(), qI = Q(), but = { A: V(), q: Q(), lacet: 0, tangage: 0 }, L = { lacet: 0, tangage: 0 };
  const A0 = { cuisse: 0, genou: 0, ecart: 0, vrille: 0 }, VIRE = { cuisse: 9, genou: 18, ecart: 9, vrille: 18 };
  const neuf = () => ({ actif: false, t0: 0, x0: { ...A0 }, v0: { ...A0 }, arme: { ...A0 }, avecArme: false, avecGenou: false, xc: { ...A0 }, vc: { ...A0 }, qr: Q(), qc: Q(), fige: false, c: V(), dx: 0, dz: 1, a: 0, r: 0, vr: 9, vp: null, vb: null, k: 1, pret: false, parti: false, rt: 0, rn: 0, ra: { ...A0 }, ro: { ...A0 } });
  const etats = [neuf(), neuf()];

  /** Le repère du corps au cap h : f devant, g vers l'extérieur de la jambe P. */
  const repere = (h, sg) => { f.set(Math.sin(h), 0, Math.cos(h)); g.set(Math.cos(h) * sg, 0, -Math.sin(h) * sg); };
  /** Des angles aux os : u la cuisse, p l'avant du genou, s le tibia, k l'avant du tibia (monde ; repère posé avant). */
  function os(A) {
    const cf = Math.cos(A.cuisse), sf = Math.sin(A.cuisse), ce = Math.cos(A.ecart), se = Math.sin(A.ecart), cv = Math.cos(A.vrille), sv = Math.sin(A.vrille), cg = Math.cos(A.genou), sg = Math.sin(A.genou);
    a.copy(f).multiplyScalar(sf).addScaledVector(Y, -cf);          // la cuisse, dans le plan de la course
    u.copy(a).multiplyScalar(ce).addScaledVector(g, se);
    n.copy(f).multiplyScalar(cf).addScaledVector(Y, sf);           // devant elle
    b.copy(g).multiplyScalar(ce).addScaledVector(a, -se);          // à l'extérieur
    p.copy(n).multiplyScalar(cv).addScaledVector(b, sv);
    s.copy(u).multiplyScalar(cg).addScaledVector(p, -sg);
    k.copy(u).multiplyScalar(sg).addScaledVector(p, cg);
  }
  /** Des os (u la cuisse, p l'avant du genou) aux angles. */
  function angles(A) {
    A.cuisse = Math.atan2(u.dot(f), -u.y); A.ecart = Math.asin(clamp(u.dot(g), -1, 1));
    const cf = Math.cos(A.cuisse), sf = Math.sin(A.cuisse), ce = Math.cos(A.ecart), se = Math.sin(A.ecart);
    a.copy(f).multiplyScalar(sf).addScaledVector(Y, -cf); n.copy(f).multiplyScalar(cf).addScaledVector(Y, sf); b.copy(g).multiplyScalar(ce).addScaledVector(a, -se);
    A.vrille = Math.atan2(p.dot(b), p.dot(n));
    return A;
  }
  /** Le pied au bout du tibia, la pointe tendue de e (rad) : son orientation, sans tourner la cheville (os posés avant). */
  function piedLibre(P, e, out) {
    const ce = Math.cos(e), se = Math.sin(e);
    a.copy(k).multiplyScalar(ce).addScaledVector(s, se); n.copy(k).multiplyScalar(se).addScaledVector(s, -ce); // la pointe, le dessus
    b.crossVectors(a, n); mA.makeBasis(a, n, b); c0.crossVectors(P.f, Y);
    out.setFromRotationMatrix(mA); q.setFromRotationMatrix(mA.makeBasis(P.f, Y, c0));
    return out.multiply(q.invert());
  }
  /** Où la jambe en est à cette image : la pose affichée à la précédente, et sa vitesse (rendu/jambes.js, jambe). */
  function mesurer(P, h, A, W) {
    repere(h, P.sg);
    if (P.cuisseD) {
      u.copy(P.cuisseD); p.copy(P.dirG).addScaledVector(u, -P.dirG.dot(u)).normalize();
    } else { u.copy(P.K).sub(P.H).normalize(); p.copy(f).addScaledVector(u, -f.dot(u)).normalize(); }
    angles(A); A.genou = P.genou != null ? Math.PI - P.genou : 0.3;
    if (!W) return;
    // (la vitesse de la cuisse, lue sur la direction de l'os)
    const cf = A.cuisse, ec = A.ecart, W0 = P.cuisseV;
    W.genou = P.genouV ? clamp(-P.genouV, -14, 14) : 0; W.vrille = 0; W.cuisse = 0; W.ecart = 0;
    if (W0) {
      n.copy(f).multiplyScalar(Math.cos(cf)).addScaledVector(Y, Math.sin(cf)); W.cuisse = clamp(W0.dot(n) / Math.max(0.3, Math.cos(ec)), -9, 9);
      W.ecart = clamp(W0.dot(g) / Math.max(0.3, Math.cos(ec)), -5, 5);
    }
  }

  /** De la hanche à la cheville (m), le long du chemin r (rad) : cu la cuisse, ec l'écart, ge le genou. */
  const allonge = (P, r, cu, ec, ge) => {
    const ce = Math.cos(ec), av = Math.sin(cu);
    return (P.lc * ce * av + P.lt * (ce * av * Math.cos(ge) - Math.cos(cu) * Math.sin(ge))) * Math.cos(r) + Math.sin(ec) * (P.lc + P.lt * Math.cos(ge)) * Math.sin(r);
  };
  /**
   * La balle vue de lui, qui continue de courir : vers où elle s'en va (E.r : + du côté du pied qui frappe) et à quelle allure
   * (E.vr). La jambe accompagne ce chemin-là, moins vite qu'elle ; sinon le pied la retraverse. Repère du corps posé avant.
   */
  function chemin(E, T, vb) {
    M.vitesseCorps(T, c1);
    const x = E.dx * vb - c1.x, z = E.dz * vb - c1.z, l = x * g.x + z * g.z, d0 = Math.max(x * f.x + z * f.z, 0.12 * vb * Math.max(0, E.dx * f.x + E.dz * f.z));
    E.r = Math.atan2(l, d0); E.vr = Math.hypot(l, d0);
  }

  /** Le contact : où sera la hanche, où doit être la cheville, donc les angles de la jambe et leur vitesse. */
  function viser(E, i, P, F, St, t, T, o) {
    M.contactA(i, T, E); // (E.c : le centre de la balle, E.dx E.dz : où elle part)
    const hT = M.capCorps(T), ht = M.capCorps(t);
    E.a = P.sg * tour(Math.atan2(E.dx, E.dz) - hT); // (où elle part, vue du corps : + du côté du pied qui frappe)
    // la hanche au contact : le trajet du corps d'ici là, et son cap qui tourne
    M.duCorps(T, 0, 0, HT); M.duCorps(t, 0, 0, a); b.copy(P.H).sub(a).setY(0); const dh = hT - ht, ch = Math.cos(dh), sh = Math.sin(dh);
    HT.x += b.x * ch + b.z * sh; HT.z += b.z * ch - b.x * sh; HT.y = P.H.y - o.bassin;
    // (23/12) le pied tendu d'une frappe est couché, la pointe vers l'extérieur : sa pente à lui, plus celle de la jambe
    const pose = F.touches[0].surface, couche = COUCHE[pose] ?? 0, cote = P.sg * ((E.c.x - HT.x) * Math.cos(hT) - (E.c.z - HT.z) * Math.sin(hT));
    o.poseContact(P, pose, E.c, E.dx, E.dz, o.rayon, hT, but, null, null, couche && clamp(couche * DEG + Math.atan2(cote, HT.y - E.c.y), 0, 34 * DEG));
    const bas = o.bas(P, but.A, but.q) - o.y0; if (bas < 0.01) but.A.y += 0.01 - bas;
    // (22/12) la balle au bout d'une jambe tendue : il s'assoit davantage sur l'appui, de quoi frapper le genou encore plié. (La
    // hauteur qu'il aura au contact : celle de sa pose, qui descend encore ; la prévision s'efface en arrivant)
    if (t < T) {
      const dh = Math.hypot(but.A.x - HT.x, but.A.z - HT.z), Dp = Math.sqrt(P.lc * P.lc + P.lt * P.lt + 2 * P.lc * P.lt * Math.cos(St.plie * DEG)), h0 = M.descend();
      const y = Dp > dh ? but.A.y + Math.sqrt(Dp * Dp - dh * dh) : but.A.y, as = clamp(HT.y + h0 - y, -0.02, ASSISE * clamp((T - 0.06) / 0.1, 0.4, 1)); // (un élan trop court : moins)
      M.asseoir(as); HT.y += (h0 - as) * clamp((T - t) / 0.06, 0, 1);
    }
    d.copy(but.A).sub(HT); const lm = (P.lc + P.lt) * 0.992, D = clamp(d.length(), Math.abs(P.lc - P.lt) + 0.05, lm); d.normalize();
    // le genou : il s'ouvre de la moitié de ce que le pied s'ouvre, le tibia et la cheville font le reste
    const hv = hT + 0.5 * tour(but.lacet + P.eps - hT); w.set(Math.sin(hv), 0, Math.cos(hv)); w.addScaledVector(d, -w.dot(d)).normalize();
    const A = E.xc; A.genou = Math.acos(clamp((D * D - P.lc * P.lc - P.lt * P.lt) / (2 * P.lc * P.lt), -1, 1));
    const sy = clamp((P.lt * Math.sin(A.genou)) / D, 0, 1), cy = Math.sqrt(1 - sy * sy);
    u.copy(d).multiplyScalar(cy).addScaledVector(w, sy); p.copy(w).multiplyScalar(cy).addScaledVector(d, -sy);
    repere(hT, P.sg); angles(A);
    // la vitesse : le pied part où part la balle, à la vitesse qu'il lui faut (E.k : 1, celle de la fiche) ; le genou se détend de
    // son côté, la hanche fait le reste
    const vp = E.vp == null ? St.v[0] : clamp(E.vp, 0.6 * St.v[0], 1.35 * St.v[0]); E.k = vp / St.v[0];
    // (une passe en travers se pousse de côté, le genou à peine)
    chemin(E, T, Math.max(E.vb ?? 0, 1.25 * vp)); os(A);
    const droit = Math.max(0, Math.cos(E.r)), W = E.vc; W.vrille = 0; W.genou = St.v[1] * DEG * clamp(E.k, 0.6, 1.15) * (0.3 + 0.7 * droit);
    const m = Math.min(0.9, St.monte); a.set(E.dx * vp, vp * m, E.dz * vp).sub(c1); a.addScaledVector(k, P.lt * W.genou);
    b.copy(u).multiplyScalar(P.lc).addScaledVector(s, P.lt); // de la hanche à la cheville
    n.copy(f).multiplyScalar(-b.y).addScaledVector(Y, b.dot(f)); W.cuisse = clamp(a.dot(n) / Math.max(0.05, n.lengthSq()), (60 - 160 * (1 - droit)) * DEG, 640 * DEG);
    const lat = -b.y * Math.cos(A.cuisse) + b.dot(f) * Math.sin(A.cuisse); W.ecart = clamp(a.dot(g) / Math.max(0.3, lat), -420 * DEG, 300 * DEG);
    // l'orientation du pied au contact, vue du tibia : elle voyagera avec la jambe
    piedLibre(P, St.pied * DEG * 0.6, qL); E.qr.copy(qL).invert().multiply(but.q);
    if (E.qr.w < 0) E.qr.set(-E.qr.x, -E.qr.y, -E.qr.z, -E.qr.w);
    E.qc.copy(but.q); E.pret = true;
  }

  /** Un angle à l'instant t : départ → armé → contact → en haut → la course (les quatre tronçons d'un fouet). */
  function piste(E, cle, t, T, ta, xs, ts, xe, te) {
    const x0 = E.x0[cle], v0 = E.v0[cle], xc = E.xc[cle], vc = E.vc[cle];
    if (t < T) {
      const deb = ta != null ? ta : E.t0, xd = ta != null ? E.arme[cle] : x0;
      if (ta != null && t < ta) { const h = ta - E.t0; return hermite(x0, v0, xd, 0, h, clamp((t - E.t0) / h, 0, 1)); }
      const h = Math.max(0.01, T - deb);
      return hermite(xd, ta != null ? 0 : v0, xc, retenue(vc, xd, xc, h), h, clamp((t - deb) / h, 0, 1));
    }
    if (t < ts) { const h = ts - T; return hermite(xc, retenue(vc, xc, xs, h), xs, 0, h, (t - T) / h); }
    // (il redescend sans se presser ; la foulée, qui le reprend au bout de la fiche, finit le chemin)
    const h = Math.max(0.05, te - ts), m = 420 * DEG * 0.6 * h, xf = xs + clamp(xe - xs, -m, m);
    return hermite(xs, 0, xf, (1.1 * (xf - xs)) / h, h, clamp((t - ts) / h, 0, 1.2));
  }

  /**
   * (22/12) Le genou après le contact, u s plus tard : il finit de se tendre (xd, td s après), se replie pendant que la jambe s'enroule
   * (xh, en haut, us s après), et la course le reprend (xe, ue s après).
   */
  function genouApres(E, u, xd, td, xh, us, xe, ue) {
    const xc = E.xc.genou, x1 = Math.min(xd, xc);
    if (u < td) return hermite(xc, retenue(E.vc.genou, xc, x1, td), x1, 0, td, u / td);
    if (u < us) return hermite(x1, 0, xh, 0, us - td, (u - td) / (us - td));
    const h = Math.max(0.05, ue - us), m = 420 * DEG * 0.6 * h, xf = xh + clamp(xe - xh, -m, m);
    return hermite(xh, 0, xf, (1.1 * (xf - xh)) / h, h, clamp((u - us) / h, 0, 1.2));
  }

  /**
   * (31/12, lot 64) Une passe se vise encore quand la jambe descend : la balle à frapper, ou la direction où elle part, change d'une image à l'autre, et les
   * angles d'arrivée avec elle. La jambe sautait dessus, de 17 cm à un centième de seconde du contact. Ce que le nouveau geste aurait donné à l'image d'avant
   * (val) dit de combien il a sauté ; elle y va peu à peu, sans dépasser VIRE (rad/s) : la cheville, à 8 m/s au plus.
   */
  function raccorder(E, A, val, t, T) {
    const W = E.rt, dW = t - W, u = Math.min(1, dW / Math.max(T - W, 1e-3)), k = t < T ? (1 + 2 * u) * (1 - u) * (1 - u) : 0;
    if (!(dW > 0) || dW > 0.05) E.rn = 0;
    for (const c in VIRE) {
      let q = 0;
      if (E.rn > 0) { const o0 = val ? E.ra[c] - val(c, W) : E.ro[c], lim = VIRE[c] * dW; q = o0 + clamp(k * o0 - o0, -lim, lim); }
      E.ro[c] = q; A[c] += q;
    }
  }

  return {
    etats,
    commencer() { for (const E of etats) { E.rn = 0; E.actif = false; E.fige = false; E.pret = false; E.parti = false; } },
    /**
     * Le pied quitte l'herbe : l'élan part de la pose du moment, avec sa vitesse. L'armé recule la jambe dans le plan où la balle va
     * partir (une passe en travers : derrière et à l'extérieur), de ce qu'il a le temps d'atteindre ; une jambe qui passe déjà
     * devant et n'a pas ce temps-là frappe dans son élan, sans repartir en arrière.
     */
    partir(i, P, F, t, T, o) {
      const E = etats[i], St = styleTir(F.tir); E.actif = true; E.t0 = t; E.fige = false; E.pret = false; E.rn = 0;
      mesurer(P, M.capCorps(t), E.x0, E.v0); viser(E, i, P, F, St, t, T, o);
      const vers = (x0, x, cle, h) => { const m = Math.min(ARMER[cle] * h, (LANCE[cle] * h * h) / 6); return x0 + clamp(x - x0, -m, m); };
      const kA = 0.7 + 0.3 * E.k, hc = T + U.cuisse - t, hg = T + U.genou - t, ca = Math.cos(E.r), sa = Math.sin(E.r), deja = Math.max(0, E.v0.cuisse) * 0.03;
      E.avecArme = hc > 0.04 + deja; E.avecGenou = hg > 0.035;
      E.arme.cuisse = vers(E.x0.cuisse, St.arme[0] * DEG * kA * Math.max(0.35, ca), 'cuisse', hc);
      E.arme.ecart = vers(E.x0.ecart, clamp(0.6 * E.xc.ecart + (St.arme[2] * Math.max(0, ca) - 24 * sa) * DEG, -12 * DEG, 42 * DEG), 'ecart', hc);
      E.arme.genou = Math.min(126 * DEG, vers(E.x0.genou, Math.max(St.arme[1] * DEG * kA, Math.min(E.x0.genou, 1.15 * St.arme[1] * DEG)), 'genou', hg));
      E.arme.vrille = E.x0.vrille * 0.5;
    },
    maj(i, P, F, t, T, o) {
      const E = etats[i], St = styleTir(F.tir), uC = t - T;
      if (!E.fige) { viser(E, i, P, F, St, Math.min(t, T), T, o); if (uC >= -0.002) { E.fige = true; E.parti = false; } }
      else if (!E.parti && uC > 0.001) { E.parti = true; M.contactA(i, T, E); repere(M.capCorps(T), P.sg); if (E.vb > 0) chemin(E, T, E.vb); } // (elle est partie : son vrai chemin)
      // (arrêté, la jambe monte moins haut et s'y arrête moins : rien ne l'emmène)
      const elan = clamp(F.vT / 3.5, 0, 1), ts = T + St.suite[3] * (1.12 - 0.12 * elan), te = Math.max(ts + 0.08, F.duree), A = A0;
      const tc = E.avecArme ? T + U.cuisse : null, tg = E.avecGenou ? T + U.genou : null;
      // (la jambe accompagne vers là où part la balle : elle croise devant le corps pour une passe en travers)
      const haut = St.suite[0] * (0.82 + 0.18 * elan) * clamp(0.6 + 0.4 * E.k, 0.7, 1.1) * DEG, sens = clamp(E.r, -84 * DEG, 40 * DEG), C = E.xc;
      let monte = Math.max(Math.atan(Math.tan(Math.min(haut, 88 * DEG)) * Math.cos(0.8 * sens)), Math.min(C.cuisse, 22 * DEG)), plie = St.suite[1] * DEG;
      let croise = clamp(Math.asin(Math.sin(haut) * Math.sin(sens)) * 0.7 + St.suite[2] * DEG * (0.4 + 0.6 * Math.cos(sens)), -56 * DEG, 26 * DEG);
      // (une balle douce ne le distance pas : la jambe s'arrête plus tôt, elle ne la rattrape jamais)
      const va = allonge(P, sens, monte, croise, plie) - allonge(P, sens, C.cuisse, C.ecart, C.genou), peut = 0.8 * E.vr * (ts - T);
      if (va > peut) { const l = Math.max(0.15, peut / va); monte = C.cuisse + (monte - C.cuisse) * l; croise = C.ecart + (croise - C.ecart) * l; plie = C.genou + (plie - C.genou) * l; }
      A.cuisse = piste(E, 'cuisse', t, T, tc, monte, ts, (20 + (St.pose[0] - 20) * elan) * DEG, te);
      A.ecart = piste(E, 'ecart', t, T, tc, croise, ts, 2 * DEG, te);
      A.genou = clamp(uC < 0 ? piste(E, 'genou', t, T, tg, C.genou, ts, C.genou, te) : genouApres(E, uC, St.detend[0] * DEG, Math.min(St.detend[1], 0.5 * (ts - T)), plie, ts - T, (30 + (St.pose[1] - 30) * elan) * DEG, te - T), 3 * DEG, 128 * DEG);
      // (la cuisse garde sa vrille en s'enroulant : le pied passe devant le corps avant le genou ; elle la rend en redescendant)
      const vA = lisse((t - E.t0) / Math.max(0.03, T - 0.012 - E.t0)), vB = lisse(uC / Math.max(0.05, ts - T)), vC = 1 - lisse((t - ts) / Math.max(0.05, te - ts));
      A.vrille = uC < 0 ? E.x0.vrille + (E.xc.vrille - E.x0.vrille) * vA : (E.xc.vrille + (St.suite[4] * DEG - E.xc.vrille) * vB) * vC;
      raccorder(E, A, uC < 0 ? (c, w) => (c === 'vrille' ? E.x0.vrille + (E.xc.vrille - E.x0.vrille) * lisse((w - E.t0) / Math.max(0.03, T - 0.012 - E.t0)) : c === 'genou' ? clamp(piste(E, c, w, T, tg, C.genou, ts, C.genou, te), 3 * DEG, 128 * DEG) : piste(E, c, w, T, tc, 0, ts, 0, te)) : null, t, T);
      E.rt = t; E.rn++; for (const c in VIRE) E.ra[c] = A[c];
      // (22/12) et à chaque instant : la balle s'en va devant le pied, à sa vitesse ; il l'accompagne sans jamais rentrer dedans
      if (uC > 0) {
        const s1 = allonge(P, E.r, A.cuisse, A.ecart, A.genou) - allonge(P, E.r, C.cuisse, C.ecart, C.genou), s0 = 0.85 * E.vr * uC + 0.004;
        if (s1 > s0) { const l = s0 / s1; for (const k of ['cuisse', 'ecart', 'genou']) A[k] = C[k] + (A[k] - C[k]) * l; }
      }
      // de la hanche à la cheville
      repere(M.capCorps(t), P.sg); os(A);
      P.out.copy(P.H).addScaledVector(u, P.lc).addScaledVector(s, P.lt); P.out.y -= o.bassin; // (le bassin descend d'autant ensuite)
      // le pied : dans l'axe du tibia ; il prend la surface de la balle juste avant, la garde un instant, puis se relâche
      const large = F.touches[0].surface === 'interieur' ? 1 : 0;
      const wB = uC < 0 ? lisse(1 + uC / Math.min(0.09, 0.85 * Math.max(0.03, T - E.t0))) : 1 - lisse((uC - 0.03 - 0.03 * large) / (0.12 + 0.05 * large));
      const tend = uC < 0 ? St.pied * 0.6 + (18 - St.pied * 0.6) * (1 - lisse(1 + uC / 0.1)) : St.pied * (0.6 + 0.4 * lisse(uC / 0.05)) * (1 - lisse((uC - 0.12) / 0.16)) + 6 * lisse((uC - 0.12) / 0.16);
      piedLibre(P, tend * DEG, qL); P.qOut.copy(qL).multiply(q.copy(qI).slerp(E.qr, wB));
      // (23/12) tant que le ballon est dessus, il ne tourne presque pas : le tibia part devant, la cheville cède
      if (uC > 0 && uC < 0.06) { q.copy(E.qc); if (q.dot(P.qOut) < 0) q.set(-q.x, -q.y, -q.z, -q.w); P.qOut.slerp(q, TIENT * (1 - lisse((uC - 0.016) / 0.044))); }
      // la semelle ne passe pas sous l'herbe : la jambe se plie d'autant
      const h = o.bas(P, P.out, P.qOut) - o.y0, garde = uC < 0 ? 0.012 + 0.02 * lisse(-uC / 0.08) : 0.012 + 0.03 * lisse(uC / 0.08);
      if (h < garde) P.out.y += garde - h;
      // (contrée et revenue sur lui, elle n'est plus devant : rien à suivre)
      // (31/12, lot 64 : la balle affichée a jusqu'à un pas de retard sur elle-même ; le pied attendait une image derrière, puis sautait. On prend où elle est)
      const av = uC > 0 && uC < 0.14 ? (o.ballon.x - E.c.x) * E.dx + (o.ballon.z - E.c.z) * E.dz : -1;
      if (av > 0.5 * E.vb * Math.max(0, uC - 0.01) - 0.03) {
        const p1 = clamp(E.vb * uC - av, 0, E.vb / 110); c1.set(o.ballon.x + E.dx * p1, o.ballon.y, o.ballon.z + E.dz * p1);
        const l = o.recul(P, c1, o.rayon, E.dx, E.dz); if (l > 0) { P.out.x -= E.dx * l; P.out.z -= E.dz * l; }
      }
      o.lire(P, P.qOut, L); P.lv = L.lacet; P.tv = L.tangage; P.lc0 = L.lacet; P.tc0 = L.tangage;
      (P.pole ??= V()).copy(p); P.poleOk = true;
      P.wC = uC > -0.06 && uC < 0.03 ? lisse(1 - Math.abs(uC) / 0.06) : 0;
      return E;
    },
  };
}

// ─────────────────────────────────────────── le haut du corps ──────────────────────────────────────
/** Une suite de poses [u, valeur], reliées sans à-coup (plates aux bouts), à l'instant u. */
function clefs(K, x) {
  const m = K.length;
  if (x <= K[0][0]) return K[0][1]; if (x >= K[m - 1][0]) return K[m - 1][1];
  let i = 1; while (K[i][0] < x) i++;
  const A = K[i - 1], B = K[i], h = B[0] - A[0], e = (B[1] - A[1]) / h; let m0 = 0, m1 = 0;
  if (i > 1) { const p = K[i - 2], r = (A[1] - p[1]) / (A[0] - p[0]); if (r * e > 0) m0 = (2 * r * e) / (r + e); }
  if (i < m - 1) { const p = K[i + 1], r = (p[1] - B[1]) / (p[0] - B[0]); if (r * e > 0) m1 = (2 * r * e) / (r + e); }
  return hermite(A[1], m0, B[1], m1, h, (x - A[0]) / h);
}
/** Un ressort amorti critique, par sous-pas de 1/120 s. */
function suivre(R, cle, cible, dt, w) {
  let x = R[cle] ?? cible, y = R[cle + 'V'] ?? 0;
  const n = Math.min(30, Math.ceil(dt * 120)), h = n ? dt / n : 0;
  for (let i = 0; i < n; i++) { y += (w * w * (cible - x) - 2 * w * y) * h; x += y * h; }
  R[cle] = x; R[cle + 'V'] = y;
  return x;
}

/** La pose du haut du corps pendant un coup de pied : maj(fig, m, dt) comme creerCorpsFigure (rendu/figures.js). */
export function creerCorpsTir(perso) {
  const pose = creerPose(perso);
  if (!pose) return null;
  const P = poseNeuve();
  let R = {}, neuf = true;
  const K5 = [[-0.3, 0], [-0.09, 0], [0, 0], [0.1, 0], [0.27, 0]], K6 = [[-0.3, 0], [-0.09, 0], [0, 0], [SUITE[0], 0], [SUITE[1], 0], [0.34, 0]];
  /** Les cinq moments : au départ, armé, au contact, la jambe en haut, la course qui reprend. */
  const cinq = (x, a, b, c, d, e) => { K5[0][1] = a; K5[1][1] = b; K5[2][1] = c; K5[3][1] = d; K5[4][1] = e; return clefs(K5, x); };
  /** (31/12) Les épaules et les bras : au départ, armé, au contact, puis deux fois après (SUITE), et la course ; v : ces quatre-là, k : leur ampleur depuis r. */
  const six = (x, r, v, k, e = r) => { K6[0][1] = r; for (let i = 0; i < 4; i++) K6[i + 1][1] = r + k * (v[i] - r); K6[5][1] = e; return clefs(K6, x); };
  const mele = [0, 0, 0, 0], entre2 = (a, b, k) => { for (let i = 0; i < 4; i++) mele[i] = a[i] + (b[i] - a[i]) * k; return mele; };
  return {
    pose, P,
    commencer() { R = {}; neuf = true; },
    maj(fig, m, dt) {
      if (neuf) { neuf = false; fig.assise = 0; }
      const { F, c } = fig.D, St = styleTir(F.tir), T = F.T, t = fig.t, x = t - T;
      // (une feinte : le buste se détord dès que la jambe se retient ; un élan court n'arme pas autant qu'un long)
      const tenu = fig.D.feinte == null ? 1 : 1 - 0.8 * lisse((t - fig.D.feinte) / 0.16), amp = clamp((T - 0.05) / 0.15, 0.5, 1) * tenu, F1 = enroule(F.tir);
      K5[0][0] = -Math.max(T, 0.13); K5[1][0] = -Math.min(0.09, 0.55 * T); K5[3][0] = St.suite[3] * 0.85; K5[4][0] = Math.max(K5[3][0] + 0.09, F.duree - T + 0.04);
      K6[0][0] = K5[0][0]; K6[1][0] = K5[1][0]; K6[5][0] = Math.max(0.32, F.duree - T + 0.06);
      // la foulée d'avant et d'après : les bras à l'opposé des jambes, un peu
      const pas = clamp((m.pg.z - m.pd.z) / 0.55, -1, 1), course = clamp(F.vT / 4, 0, 1), libre = 1 - lisse(1 - Math.abs(x - 0.02) / 0.2);
      const w = 34, D = DEG, xB = x + 0.045, xE = x + 0.045, wb = 34; // (les ressorts arrivent un temps après leur cible : elle part d'autant plus tôt ; les épaules suivent le bassin)
      // (il s'assoit sur son appui, le genou plié, et se redresse quand la jambe monte)
      const h0 = -0.05 - 0.03 * course, as = fig.assise ?? 0; fig.hc = St.haut - 0.04;
      P.h = suivre(R, 'h', cinq(xB, h0, fig.hc - 0.005 - 0.8 * as, fig.hc - as, St.haut + 0.02 + 0.035 * F1 * amp, h0), dt, 32); fig.hn = P.h;
      P.x = suivre(R, 'x', cinq(xB, 0, -0.02, -0.05, -0.055, 0) * c * amp * F1, dt, 24); P.z = 0;
      const tr = St.couche * (0.6 + 0.4 * amp), S1 = St.bassin, S2 = St.epaules;
      P.bl = suivre(R, 'bl', c * cinq(xB, 0, S1[0] * amp, S1[1], S1[2] * (0.75 + 0.25 * amp) * tenu, -5) * D - 7 * D * pas * libre, dt, w);
      P.bt = suivre(R, 'bt', (10 + 0.3 * cinq(xB, 9, St.penche[0], St.penche[1], St.penche[2], 10) - 14 * F1 * amp * lisse(xB / 0.12) * (1 - lisse((xB - 0.16) / 0.14))) * D, dt, 28);
      P.br = suivre(R, 'br', -c * cinq(xB, 0, 0.35 * tr, 0.55 * tr, 0.4 * tr, 0) * D, dt, 28);
      P.tl = suivre(R, 'tl', c * six(xE, 0, S2, amp, -4) * D + 8 * D * pas * libre, dt, 30);
      P.tt = suivre(R, 'tt', cinq(xB, 11, St.penche[0] + 3, St.penche[1] + 3, St.penche[2] + 3, 12) * D, dt, 28);
      P.tr = suivre(R, 'tr', -c * cinq(xB, 0, 0.6 * tr, tr, 0.9 * tr, 0) * D, dt, 26);
      // la tête : sur la balle jusqu'au bout, puis là où elle part
      P.hl = P.tl + suivre(R, 'hl', clamp(m.tete.lacet - P.tl, -68 * D, 68 * D), dt, 13);
      P.ht = suivre(R, 'ht', clamp(m.tete.tangage, -10 * D, 44 * D), dt, 13); P.hr = 0.3 * P.tr;
      for (let i = 0; i < 2; i++) {
        const B = P.bras[i], deS = (i === 0) === (c > 0), sg = i ? -1 : 1;
        const contre = clamp((i ? 1 : -1) * (m.pg.z - m.pd.z) / 0.5, -1, 1) * 30 * libre * (0.4 + 0.6 * course);
        // (31/12, lot 64) le bras d'en face s'ouvre et part derrière pendant l'armé, puis passe devant ; celui du côté qui frappe fait l'inverse, et
        // finit loin derrière : BRAS, lu sur de vraies captures. Une passe en fait la moitié, une frappe tout.
        const Fa = clamp(0.35 + 0.65 * F1, 0, 1) * amp, G0 = deS ? BRAS.passe.j : BRAS.passe.a, G1 = deS ? BRAS.frappe.j : BRAS.frappe.a, g = clamp((St.bras - 50) / 36, 0, 1);
        const ouv = six(xE, 28, entre2(G0.ouvert, G1.ouvert, g), Fa), dev = six(xE, -14, entre2(G0.devant, G1.devant, g), Fa), cou = six(xE, 80, entre2(G0.coude, G1.coude, g), Fa);
        // (il s'ouvre encore quand le buste se couche de l'autre côté)
        const eq = 10 * clamp((-sg * P.tr) / (20 * D), 0, 1);
        B.ouvert = suivre(R, `o${i}`, Math.min(96, ouv + eq) * D, dt, wb); B.devant = suivre(R, `d${i}`, (dev + contre) * D, dt, wb);
        B.coude = suivre(R, `c${i}`, (cou + 0.3 * contre) * D, dt, wb); B.dedans = 20 * D;
      }
      pose.poser(P);
      return 0;
    },
  };
}
