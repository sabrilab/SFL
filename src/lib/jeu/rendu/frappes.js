// La jambe qui frappe et le corps qui la lance (22/12, Sabri : « une grosse compréhension du ballon, et de l'impact que chaque
// pied a sur le ballon », « atteindre un niveau FIFA »). La simulation a décidé le pied, l'instant et l'endroit (sim/frappes.js) ;
// ici, une passe ou une frappe est dessinée comme un fouet :
//
//   · la cuisse part derrière, le genou se plie ; la cuisse revient la première et tire le tibia, qui se détend le dernier et
//     passe la balle à pleine vitesse ; puis la jambe tendue monte, redescend, et la course la reprend en vol. Tout est écrit en
//     angles de hanche et de genou (pas en chemin de pied) : c'est ce qui donne le fouet. Chaque tronçon part avec la vitesse du
//     précédent ; celui qui mène au contact finit exactement là où la surface du pied touche la peau de la balle, le pied lancé
//     dans la direction où elle part ;
//   · le bassin recule du côté qui frappe pendant que les épaules tournent de l'autre, le bras d'en face s'ouvre ; au contact
//     tout se déroule, le buste se couche un peu sur la jambe d'appui, et les bras croisent quand la jambe monte.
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
 * arme : [cuisse, genou, écart] au plus loin derrière ; v : la vitesse de la cheville au contact (m/s) et celle du genou (°/s) ;
 * suite : [cuisse, genou, écart, instant] au plus haut après ; pose : [cuisse, genou] quand la course reprend ; pied : la pointe
 * tendue après le contact ; monte : la part de la vitesse qui part vers le haut.
 * buste (vu du pied qui frappe) : force (la torsion), penche [armé, contact, après], couche (vers l'appui), bras (l'ouverture de
 * celui d'en face), haut (la hauteur du bassin, m).
 */
const STYLES = {
  passe: { arme: [-14, 58, 5], v: [7, -620], suite: [41, 13, -4, 0.1], pose: [25, 26], pied: 8, monte: 0.06, force: 0.36, penche: [9, 9, 7], couche: 5, bras: 44, haut: -0.045 },
  uneDeux: { arme: [-12, 54, 4], v: [6.5, -560], suite: [35, 16, -1, 0.08], pose: [27, 30], pied: 6, monte: 0.03, force: 0.3, penche: [11, 11, 12], couche: 2, bras: 38, haut: -0.045 },
  passePuissante: { arme: [-22, 84, 9], v: [11, -1050], suite: [58, 9, -9, 0.12], pose: [27, 27], pied: 38, monte: 0.08, force: 0.72, penche: [10, 17, 14], couche: 9, bras: 62, haut: -0.055 },
  frappe: { arme: [-29, 104, 14], v: [14, -1420], suite: [80, 9, -14, 0.145], pose: [33, 30], pied: 46, monte: 0.12, force: 1, penche: [-3, 9, 19], couche: 14, bras: 80, haut: -0.055 },
  finesse: { arme: [-24, 88, 22], v: [11, -1000], suite: [64, 14, -30, 0.14], pose: [30, 30], pied: 14, monte: 0.14, force: 0.85, penche: [-2, 1, 6], couche: 19, bras: 84, haut: -0.05 },
  pique: { arme: [-12, 72, 4], v: [6, -760], suite: [27, 34, 0, 0.07], pose: [22, 34], pied: -12, monte: 0.34, force: 0.3, penche: [4, -7, -10], couche: 3, bras: 58, haut: -0.03 },
  ras: { arme: [-26, 98, 12], v: [13, -1250], suite: [37, 7, -11, 0.11], pose: [27, 24], pied: 52, monte: -0.02, force: 0.85, penche: [8, 23, 25], couche: 7, bras: 64, haut: -0.085 },
  exterieur: { arme: [-24, 92, 2], v: [11.5, -1150], suite: [50, 16, -24, 0.12], pose: [28, 28], pied: 40, monte: 0.08, force: 0.65, penche: [6, 9, 10], couche: -7, bras: 46, haut: -0.055 },
  centre: { arme: [-24, 94, 18], v: [11.5, -1100], suite: [72, 12, -31, 0.14], pose: [31, 30], pied: 24, monte: 0.26, force: 0.85, penche: [-4, -7, 2], couche: 16, bras: 82, haut: -0.045 },
  centreLobe: { arme: [-21, 88, 15], v: [10, -980], suite: [84, 14, -18, 0.16], pose: [33, 30], pied: 10, monte: 0.42, force: 0.75, penche: [-6, -14, -9], couche: 20, bras: 90, haut: -0.03 },
  centreTendu: { arme: [-24, 94, 14], v: [12.5, -1220], suite: [54, 9, -27, 0.12], pose: [28, 27], pied: 42, monte: 0.08, force: 0.8, penche: [2, 13, 16], couche: 11, bras: 68, haut: -0.06 },
  profondeur: { arme: [-18, 70, 6], v: [9, -780], suite: [55, 11, -8, 0.13], pose: [28, 26], pied: 8, monte: 0.08, force: 0.5, penche: [3, 4, 2], couche: 5, bras: 56, haut: -0.035, regard: 1 },
  profondeurLobee: { arme: [-15, 74, 5], v: [7.5, -780], suite: [46, 24, -3, 0.1], pose: [26, 32], pied: -6, monte: 0.36, force: 0.42, penche: [2, -8, -9], couche: 5, bras: 62, haut: -0.03, regard: 1 },
  profondeurTendue: { arme: [-17, 72, 7], v: [9.5, -900], suite: [30, 9, -4, 0.09], pose: [24, 26], pied: 6, monte: 0, force: 0.5, penche: [10, 17, 17], couche: 7, bras: 44, haut: -0.065, regard: 1 },
};
export const styleTir = (nom) => STYLES[nom] ?? STYLES.passe;

/** Ce qu'une hanche et un genou tournent en moyenne pour s'armer (rad/s) ; un élan court arme moins. */
const ARMER = { cuisse: 560 * DEG, genou: 980 * DEG, ecart: 420 * DEG };
const U = { cuisse: -0.105, genou: -0.072 }; // s : quand la cuisse, puis le genou, repartent vers l'avant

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
  const A0 = { cuisse: 0, genou: 0, ecart: 0, vrille: 0 };
  const neuf = () => ({ actif: false, t0: 0, x0: { ...A0 }, v0: { ...A0 }, arme: { ...A0 }, avecArme: false, avecGenou: false, xc: { ...A0 }, vc: { ...A0 }, qr: Q(), fige: false, c: V(), dx: 0, dz: 1, a: 0, r: 0, vr: 9, vp: null, vb: null, k: 1, pret: false, parti: false });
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
    o.poseContact(P, F.touches[0].surface, E.c, E.dx, E.dz, o.rayon, hT, but);
    const bas = o.bas(P, but.A, but.q) - o.y0; if (bas < 0.01) but.A.y += 0.01 - bas;
    // la hanche au contact : le trajet du corps d'ici là, et son cap qui tourne
    M.duCorps(T, 0, 0, HT); M.duCorps(t, 0, 0, a); b.copy(P.H).sub(a).setY(0); const dh = hT - ht, ch = Math.cos(dh), sh = Math.sin(dh);
    HT.x += b.x * ch + b.z * sh; HT.z += b.z * ch - b.x * sh; HT.y = P.H.y - o.bassin;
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
    E.pret = true;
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

  return {
    etats,
    commencer() { for (const E of etats) { E.actif = false; E.fige = false; E.pret = false; E.parti = false; } },
    /**
     * Le pied quitte l'herbe : l'élan part de la pose du moment, avec sa vitesse. L'armé recule la jambe dans le plan où la balle va
     * partir (une passe en travers : derrière et à l'extérieur), de ce qu'il a le temps d'atteindre ; une jambe qui passe déjà
     * devant et n'a pas ce temps-là frappe dans son élan, sans repartir en arrière.
     */
    partir(i, P, F, t, T, o) {
      const E = etats[i], St = styleTir(F.tir); E.actif = true; E.t0 = t; E.fige = false; E.pret = false;
      mesurer(P, M.capCorps(t), E.x0, E.v0); viser(E, i, P, F, St, t, T, o);
      const vers = (x0, x, vmax, h) => x0 + clamp(x - x0, -vmax * h, vmax * h);
      const kA = 0.7 + 0.3 * E.k, hc = T + U.cuisse - t, hg = T + U.genou - t, ca = Math.cos(E.r), sa = Math.sin(E.r), deja = Math.max(0, E.v0.cuisse) * 0.03;
      E.avecArme = hc > 0.04 + deja; E.avecGenou = hg > 0.035;
      E.arme.cuisse = vers(E.x0.cuisse, St.arme[0] * DEG * kA * Math.max(0.35, ca), ARMER.cuisse, hc);
      E.arme.ecart = vers(E.x0.ecart, clamp(0.6 * E.xc.ecart + (St.arme[2] * Math.max(0, ca) - 24 * sa) * DEG, -12 * DEG, 42 * DEG), ARMER.ecart, hc);
      E.arme.genou = Math.min(126 * DEG, vers(E.x0.genou, Math.max(St.arme[1] * DEG * kA, Math.min(E.x0.genou, 1.15 * St.arme[1] * DEG)), ARMER.genou, hg));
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
      const haut = St.suite[0] * (0.8 + 0.2 * elan) * clamp(0.6 + 0.4 * E.k, 0.7, 1.1) * DEG, sens = clamp(E.r, -84 * DEG, 40 * DEG), C = E.xc;
      let monte = Math.max(Math.atan(Math.tan(haut) * Math.cos(sens)), Math.min(C.cuisse, 22 * DEG)), tendu = (St.suite[1] + 18 * Math.sin(sens) ** 2) * DEG;
      let croise = clamp(Math.asin(Math.sin(haut) * Math.sin(sens)) + St.suite[2] * DEG * Math.cos(sens), -34 * DEG, 26 * DEG);
      // (une balle douce ne le distance pas : la jambe s'arrête plus tôt, elle ne la rattrape jamais)
      const va = allonge(P, sens, monte, croise, tendu) - allonge(P, sens, C.cuisse, C.ecart, C.genou), peut = 0.8 * E.vr * (ts - T);
      if (va > peut) { const l = Math.max(0.15, peut / va); monte = C.cuisse + (monte - C.cuisse) * l; croise = C.ecart + (croise - C.ecart) * l; tendu = C.genou + (tendu - C.genou) * l; }
      A.cuisse = piste(E, 'cuisse', t, T, tc, monte, ts, St.pose[0] * DEG, te);
      A.ecart = piste(E, 'ecart', t, T, tc, croise, ts, 2 * DEG, te);
      // (le genou finit de se tendre bien avant que la jambe soit en haut, puis se replie en redescendant)
      A.genou = clamp(piste(E, 'genou', t, T, tg, tendu, T + Math.min(0.055, 0.5 * St.suite[3]), St.pose[1] * DEG, te), 3 * DEG, 128 * DEG);
      const vA = lisse((t - E.t0) / Math.max(0.03, T - 0.012 - E.t0)), vB = 1 - lisse((uC - 0.05) / 0.16);
      A.vrille = uC < 0 ? E.x0.vrille + (E.xc.vrille - E.x0.vrille) * vA : E.xc.vrille * vB;
      // de la hanche à la cheville
      repere(M.capCorps(t), P.sg); os(A);
      P.out.copy(P.H).addScaledVector(u, P.lc).addScaledVector(s, P.lt); P.out.y -= o.bassin; // (le bassin descend d'autant ensuite)
      // le pied : dans l'axe du tibia ; il prend la surface de la balle juste avant, la garde un instant, puis se relâche
      const large = F.touches[0].surface === 'interieur' ? 1 : 0;
      const wB = uC < 0 ? lisse(1 + uC / Math.min(0.09, 0.85 * Math.max(0.03, T - E.t0))) : 1 - lisse((uC - 0.03 - 0.03 * large) / (0.12 + 0.05 * large));
      const tend = uC < 0 ? St.pied * 0.6 + (18 - St.pied * 0.6) * (1 - lisse(1 + uC / 0.1)) : St.pied * (0.6 + 0.4 * lisse(uC / 0.05)) * (1 - lisse((uC - 0.12) / 0.16)) + 6 * lisse((uC - 0.12) / 0.16);
      piedLibre(P, tend * DEG, qL); P.qOut.copy(qL).multiply(q.copy(qI).slerp(E.qr, wB));
      // la semelle ne passe pas sous l'herbe : la jambe se plie d'autant
      const h = o.bas(P, P.out, P.qOut) - o.y0, garde = uC < 0 ? 0.012 + 0.02 * lisse(-uC / 0.08) : 0.012 + 0.03 * lisse(uC / 0.08);
      if (h < garde) P.out.y += garde - h;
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
  let R = {};
  const K5 = [[-0.3, 0], [-0.09, 0], [0, 0], [0.1, 0], [0.27, 0]];
  /** Les cinq moments : au départ, armé, au contact, la jambe en haut, la course qui reprend. */
  const cinq = (x, a, b, c, d, e) => { K5[0][1] = a; K5[1][1] = b; K5[2][1] = c; K5[3][1] = d; K5[4][1] = e; return clefs(K5, x); };
  return {
    pose, P,
    commencer() { R = {}; },
    maj(fig, m, dt) {
      const { F, c } = fig.D, St = styleTir(F.tir), T = F.T, t = fig.t, x = t - T;
      // (une feinte : le buste se détord dès que la jambe se retient)
      const amp = clamp((T - 0.05) / 0.15, 0.5, 1) * St.force * (fig.D.feinte == null ? 1 : 1 - 0.8 * lisse((t - fig.D.feinte) / 0.16));
      K5[0][0] = -Math.max(T, 0.13); K5[1][0] = -Math.min(0.09, 0.55 * T); K5[3][0] = Math.min(0.1, St.suite[3]); K5[4][0] = Math.max(K5[3][0] + 0.08, F.duree - T);
      // la foulée d'avant et d'après : les bras à l'opposé des jambes, un peu
      const pas = clamp((m.pg.z - m.pd.z) / 0.55, -1, 1), course = clamp(F.vT / 4, 0, 1), libre = 1 - lisse(1 - Math.abs(x - 0.02) / 0.2);
      const w = 34, D = DEG;
      // (il s'assoit sur son appui, le genou plié, et se redresse quand la jambe monte)
      const h0 = -0.05 - 0.03 * course;
      P.h = suivre(R, 'h', cinq(x, h0, St.haut - 0.045, St.haut - 0.04, St.haut + 0.02 + 0.03 * amp, h0), dt, 30);
      P.x = suivre(R, 'x', cinq(x, 0, -0.02, -0.05, -0.05, 0) * c * amp, dt, 24); P.z = 0;
      const tr = St.couche * (0.6 + 0.4 * amp / Math.max(0.2, St.force));
      P.bl = suivre(R, 'bl', c * cinq(x, 0, 30 * amp, -4 * amp, -32 * amp, -4 * amp) * D - 7 * D * pas * libre, dt, w);
      P.bt = suivre(R, 'bt', (10 + 0.3 * cinq(x, 9, St.penche[0], St.penche[1], St.penche[2], 10) - 14 * amp * lisse(x / 0.1) * (1 - lisse((x - 0.12) / 0.14))) * D, dt, 28);
      P.br = suivre(R, 'br', -c * cinq(x, 0, 0.35 * tr, 0.55 * tr, 0.45 * tr, 0) * D, dt, 28);
      P.tl = suivre(R, 'tl', c * cinq(x, 0, -24 * amp, 2 * amp, 20 * amp, -2 * amp) * D + 8 * D * pas * libre, dt, w);
      P.tt = suivre(R, 'tt', cinq(x, 11, St.penche[0] + 3, St.penche[1] + 3, St.penche[2] + 3, 12) * D, dt, 28);
      P.tr = suivre(R, 'tr', -c * cinq(x, 0, 0.55 * tr, tr, 0.8 * tr, 0) * D, dt, 26);
      // la tête : sur la balle jusqu'au bout, puis là où elle part
      P.hl = P.tl + suivre(R, 'hl', clamp(m.tete.lacet - P.tl, -68 * D, 68 * D), dt, 13);
      P.ht = suivre(R, 'ht', clamp(m.tete.tangage, -10 * D, 44 * D), dt, 13); P.hr = 0.3 * P.tr;
      for (let i = 0; i < 2; i++) {
        const B = P.bras[i], deS = (i === 0) === (c > 0), sg = i ? -1 : 1;
        const contre = clamp((i ? 1 : -1) * (m.pg.z - m.pd.z) / 0.5, -1, 1) * 30 * libre * (0.4 + 0.6 * course);
        // le bras d'en face s'ouvre et recule pendant l'armé, puis croise ; celui du côté qui frappe fait l'inverse, plus près du corps
        const ouv = deS ? cinq(x, 28, 30 + 10 * amp, 32 + 12 * amp, 30 + 20 * amp, 27) : cinq(x, 30, St.bras * (0.55 + 0.45 * amp / St.force), St.bras * 0.86, 30 + 14 * amp, 28);
        const dev = deS ? cinq(x, -14, 4 + 16 * amp, -10 - 6 * amp, -18 - 32 * amp, -14) : cinq(x, -14, -16 - 26 * amp, -6, 10 + 44 * amp, -8);
        // (une passe garde les coudes pliés, une frappe les déplie)
        const cou = deS ? cinq(x, 82, 72 - 8 * amp, 70 - 28 * amp, 66 - 22 * amp, 78) : cinq(x, 82, 66 - 36 * amp, 62 - 28 * amp, 60 - 6 * amp, 80);
        // (il s'ouvre encore quand le buste se couche de l'autre côté)
        const eq = 10 * clamp((-sg * P.tr) / (20 * D), 0, 1);
        B.ouvert = suivre(R, `o${i}`, Math.min(96, ouv + eq) * D, dt, 24); B.devant = suivre(R, `d${i}`, (dev + contre) * D, dt, 24);
        B.coude = suivre(R, `c${i}`, (cou + 0.3 * contre) * D, dt, 24); B.dedans = 20 * D;
      }
      pose.poser(P);
      return 0;
    },
  };
}
