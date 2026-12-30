// Un corps posé par ses angles (22/12, Sabri : « l'idée, c'est d'avoir le meilleur rig possible », « que toi tu la fasses ») :
// aucun clip, le bassin, le dos, la nuque, les épaules et les bras sont écrits, en radians, dans le repère du corps (x : sa
// gauche, y : le haut, z : devant). Les dribbles dessinés (rendu/figures.js) et les tacles s'en servent ; les jambes, elles, sont
// posées ensuite par rendu/jambes.js, qui part de la jambe à demi pliée laissée ici. Couché ou assis (rendu/glissade.js), les
// jambes et les mains se posent ici : jambe() mène une cheville à un endroit, le genou du côté dit ; main() pose une main.
//
//   · Le dos se courbe : le bassin et le thorax ont chacun leur orientation, les vertèbres se partagent l'écart.
//   · Une épaule monte quand le bras se lève (la clavicle prend un quart de l'angle) et avance quand il avance.
//   · Un bras se donne par quatre angles : ouvert (du corps vers l'extérieur), devant (vers l'avant), coude (plié), dedans
//     (l'avant-bras vers le milieu du corps). Le plan du coude suit, la main reste dans l'axe, pouce vers le haut ; un cinquième,
//     tourne, la retourne (+ : la paume vers le ciel).
//   · Le haut du corps seul (23/12, rendu/gestuelle.js : il court, il marche ou il attend, et ses bras disent autre chose) : tel garde le
//     bassin et les jambes comme ils sont ; h, x, z, bl, bt et br s'y ajoutent. Un bassin qui se penche emporte les jambes avec lui :
//     retenirJambes avant, rendreJambes après, et les pieds restent là où ils étaient.
import * as THREE from 'three';

const DEG = Math.PI / 180, GENOU_SOL = 0.045; // m : le milieu du genou, posé sur l'herbe
const clamp = THREE.MathUtils.clamp;
/** (26/12) Un poignet posé quelque part : il plie comme on le lui demande jusqu'à libre, puis de moins en moins, de reste de plus au bout du compte (rad). */
const POIGNET = { libre: 50 * DEG, reste: 20 * DEG };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/**
 * Une pose neuve : tout droit, les bras le long du corps. h : le bassin, au-dessus (+) ou en dessous de sa hauteur debout (m) ;
 * hanches : à la place de h, x et z, l'endroit du milieu des deux hanches (m, l'herbe à 0) : couché, c'est lui qui compte ; qTete :
 * l'orientation de la tête, à la place de ses trois angles (elle suit la balle d'où que soit le corps).
 */
export const poseNeuve = () => ({
  h: 0, x: 0, z: 0, hanches: null, qTete: null, tel: false, bl: 0, bt: 0, br: 0, tl: 0, tt: 0, tr: 0, hl: 0, ht: 0, hr: 0, // bassin, thorax, tête : lacet, tangage (+ : devant), roulis (+ : vers sa gauche)
  bras: [{ ouvert: 0, devant: 0, coude: 0, dedans: 0, tourne: 0 }, { ouvert: 0, devant: 0, coude: 0, dedans: 0, tourne: 0 }],
  cuisse: 0.5, genou: 0.9, // les jambes d'où part la cinématique inverse
});

export function creerPose(perso) {
  const B = perso.rig?.bones, corps = perso.corps;
  if (!B) return null;
  const S = corps.scale.x, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  // les os posés, du parent à l'enfant : W, leur orientation dans le repère du corps
  const os = {};
  const prendre = (n) => { const b = B.get(n); if (!b) return null; return (os[n] = { o: b.obj, wq: b.wq, W: Q(), parent: null, fixe: null }); };
  for (const n of ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'leftupleg', 'leftleg', 'rightupleg', 'rightleg',
    'leftshoulder', 'leftarm', 'leftforearm', 'lefthand', 'rightshoulder', 'rightarm', 'rightforearm', 'righthand']) prendre(n);
  if (!os.hips || !os.spine2 || !os.leftarm || !os.leftforearm || !os.lefthand || !os.leftupleg || !os.leftleg || !os.neck || !os.head) return null;
  // le parent de chaque os : un os posé avant lui, ou, plus haut, un nœud qui ne bouge pas (son orientation, une fois pour toutes)
  const parObjet = new Map(Object.values(os).map((b) => [b.o, b]));
  perso.racine.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(corps.matrixWorld).invert(), m = new THREE.Matrix4(), p = V(), s = V();
  for (const b of Object.values(os)) {
    b.parent = parObjet.get(b.o.parent) ?? null;
    if (!b.parent) { b.fixe = Q(); m.multiplyMatrices(inv, b.o.parent.matrixWorld).decompose(p, b.fixe, s); }
  }
  const versHanches = new THREE.Matrix4().multiplyMatrices(inv, os.hips.o.parent.matrixWorld).invert(); // du corps au parent des hanches
  const depuisHanches = versHanches.clone().invert(), kOs = S * V().setFromMatrixScale(depuisHanches).x; // (mètres par unité d'os)
  const H0 = B.get('hips').wp, sol = perso.rig.ground ?? 0;
  const milieu = V().addVectors(B.get('leftupleg').wp, B.get('rightupleg').wp).multiplyScalar(0.5).sub(H0); // du bassin au milieu des hanches
  // les bras à la pose de liaison (en T) : la direction du bras, celle de l'avant-bras, et l'axe du coude
  const bras = ['left', 'right'].map((c, i) => {
    const a = B.get(`${c}arm`).wp, f = B.get(`${c}forearm`).wp, h = B.get(`${c}hand`).wp;
    const u = V().copy(f).sub(a).normalize(), v = V().copy(h).sub(f).normalize();
    const axe = (d) => V().crossVectors(d, Z).normalize();
    return { sg: i ? -1 : 1, ep: os[`${c}shoulder`], ha: os[`${c}arm`], av: os[`${c}forearm`], ma: os[`${c}hand`], u, v, nu: axe(u), nv: axe(v) };
  });

  const RB = Q(), RT = Q(), RC = Q(), RH = Q(), q0 = Q(), q1 = Q(), q2 = Q(), UN = Q();
  const u = V(), f = V(), n = V(), pole = V(), b1 = V(), b2 = V(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4();
  const orienter = (l, t, r, out) => out.setFromAxisAngle(Y, l).multiply(q0.setFromAxisAngle(Z, -r)).multiply(q0.setFromAxisAngle(X, t));
  /** Pose l'os b : son orientation dans le repère du corps est R × sa liaison. */
  const mettre = (b, R) => {
    if (!b) return;
    b.W.copy(R).multiply(b.wq);
    q0.copy(b.parent ? b.parent.W : b.fixe).invert(); b.o.quaternion.copy(q0.multiply(b.W));
  };
  /** La rotation qui mène (d, n) à (d2, n2), directions unitaires et perpendiculaires. */
  function mener(d, nd, d2, nd2, out) {
    b1.crossVectors(d, nd); mA.makeBasis(d, nd, b1).transpose();
    b2.crossVectors(d2, nd2); mB.makeBasis(d2, nd2, b2);
    return out.setFromRotationMatrix(mB.multiply(mA));
  }

  function poser(P) {
    // le bassin : sa place, son orientation
    if (P.tel) {
      RB.copy(os.hips.fixe).multiply(os.hips.o.quaternion).multiply(q0.copy(os.hips.wq).invert());
      if (P.bl || P.bt || P.br) RB.premultiply(orienter(P.bl, P.bt, P.br, q2));
      if (P.h || P.x || P.z) { p.copy(os.hips.o.position).applyMatrix4(depuisHanches); p.x += P.x / S; p.y += P.h / S; p.z += P.z / S; os.hips.o.position.copy(p.applyMatrix4(versHanches)); }
    } else {
      orienter(P.bl, P.bt, P.br, RB);
      if (P.hanches) p.copy(milieu).applyQuaternion(RB).negate().addScaledVector(P.hanches, 1 / S);
      else p.set(H0.x + P.x / S, H0.y - sol + P.h / S, H0.z + P.z / S);
      os.hips.o.position.copy(p.applyMatrix4(versHanches));
    }
    orienter(P.tl, P.tt, P.tr, RT); if (P.qTete) RH.copy(P.qTete); else orienter(P.hl, P.ht, P.hr, RH);
    mettre(os.hips, RB);
    // le dos : trois vertèbres se partagent l'écart, la dernière est le thorax
    if (os.spine) mettre(os.spine, q1.copy(RB).slerp(RT, 0.3));
    if (os.spine1) mettre(os.spine1, q1.copy(RB).slerp(RT, 0.68));
    mettre(os.spine2, RT);
    // la nuque et la tête
    mettre(os.neck, q1.copy(RT).slerp(RH, 0.42)); mettre(os.head, RH);
    // les jambes, à demi pliées, les genoux devant : la cinématique inverse part de là
    if (!P.tel) for (const c of ['left', 'right']) {
      mettre(os[`${c}upleg`], q1.copy(RB).multiply(q2.setFromAxisAngle(X, -P.cuisse)));
      mettre(os[`${c}leg`], q1.multiply(q2.setFromAxisAngle(X, P.genou)));
    }
    for (let i = 0; i < 2; i++) {
      const b = bras[i], a = P.bras[i], sg = b.sg;
      const ca = Math.cos(a.ouvert), sa = Math.sin(a.ouvert);
      // la clavicule
      const monte = clamp(0.25 * (a.ouvert - 30 * DEG), -4 * DEG, 24 * DEG), tourne = clamp(0.16 * a.devant, -8 * DEG, 12 * DEG);
      RC.copy(RT).multiply(q2.setFromAxisAngle(Z, sg * monte)).multiply(q2.setFromAxisAngle(Y, -sg * tourne));
      if (b.ep) mettre(b.ep, RC);
      // le bras, l'avant-bras plié vers l'avant et un peu vers le dedans, plus bas quand le bras est levé
      u.set(sg * sa, -ca * Math.cos(a.devant), ca * Math.sin(a.devant));
      pole.set(-sg * Math.sin(a.dedans), -0.45 * sa, Math.cos(a.dedans));
      pole.addScaledVector(u, -pole.dot(u)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1); pole.normalize();
      f.copy(u).multiplyScalar(Math.cos(a.coude)).addScaledVector(pole, Math.sin(a.coude));
      n.crossVectors(u, pole).normalize();
      u.applyQuaternion(RT); f.applyQuaternion(RT); n.applyQuaternion(RT);
      mettre(b.ha, mener(b.u, b.nu, u, n, q1));
      mener(b.v, b.nv, f, n, q1);
      // (l'avant-bras tourne un peu vers le dedans, la main prend le reste)
      const tr = a.tourne ?? 0;
      mettre(b.av, q2.setFromAxisAngle(f, sg * (9 * DEG - 0.5 * tr)).multiply(q1));
      q2.setFromAxisAngle(f, sg * (22 * DEG - tr)).multiply(q1); mettre(b.ma, q1.copy(q2));
    }
    return UN;
  }

  // ── les membres menés à un endroit (couché, assis, une main au sol) ──
  const PJ = ['left', 'right'].map((c, i) => {
    const h = B.get(`${c}upleg`).wp, k = B.get(`${c}leg`).wp, a = B.get(`${c}foot`), t = B.get(`${c}toebase`)?.wp;
    const u0 = V().copy(k).sub(h).normalize(), v0 = V().copy(a.wp).sub(k).normalize();
    const f0 = V().set(t ? t.x - a.wp.x : 0, 0, t ? t.z - a.wp.z : 1).normalize();
    return {
      sg: i ? -1 : 1, du: V().set(i ? -1 : 1, 0, 0), cu: os[`${c}upleg`], ge: os[`${c}leg`], pi: prendre(`${c}foot`), l1: h.distanceTo(k) * S, l2: k.distanceTo(a.wp) * S,
      u0, v0, nu: V().crossVectors(u0, Z).normalize(), nv: V().crossVectors(v0, Z).normalize(), eps: Math.atan2(f0.x, f0.z),
      // de la cheville à l'avant de la semelle et au talon (m, pied à plat) : ce sur quoi un pied posé roule
      avant: V().set(t ? t.x - a.wp.x : 0, 0, t ? t.z - a.wp.z : 0.12).multiplyScalar(S).setY((sol - a.wp.y) * S), talon: V().copy(f0).multiplyScalar(-0.045).setY((sol - a.wp.y) * S),
    };
  });
  for (const p of PJ) if (p.pi) p.pi.parent = p.ge;
  const PM = bras.map((b, i) => {
    const c = i ? 'right' : 'left', a = B.get(`${c}arm`).wp, f = B.get(`${c}forearm`).wp, h = B.get(`${c}hand`).wp;
    return { l1: a.distanceTo(f) * S, l2: f.distanceTo(h) * S };
  });
  const chemin = [], w1 = V(), w2 = V(), w3 = V(), w4 = V(), qP = Q(), qR = Q();
  /** Où est l'attache d'un os posé (m, repère du corps, l'herbe à 0) : la chaîne remontée jusqu'au bassin. */
  function lieu(nom, out) {
    chemin.length = 0; for (let b = os[nom]; b && b !== os.hips; b = b.parent) chemin.push(b);
    out.copy(os.hips.o.position).applyMatrix4(depuisHanches).multiplyScalar(S);
    for (let i = chemin.length - 1; i >= 0; i--) out.add(w4.copy(chemin[i].o.position).multiplyScalar(kOs).applyQuaternion(chemin[i].parent.W));
    return out;
  }
  /** Le coude ou le genou : l'articulation du milieu, à l1 de H et l2 de A, du côté de pole. Rend A (rapproché s'il est trop loin). */
  function plier(H, A, l1, l2, pole, u, v, n) {
    w1.copy(A).sub(H); let D = w1.length() || 1e-3; w1.multiplyScalar(1 / D);
    D = clamp(D, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998);
    w2.copy(pole).addScaledVector(w1, -w1.dot(pole)); if (w2.lengthSq() < 1e-6) w2.set(0, 1, 0).addScaledVector(w1, -w1.y); w2.normalize();
    const ca = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca);
    u.copy(w1).multiplyScalar(ca).addScaledVector(w2, sa); // du haut vers le milieu
    v.copy(w1).multiplyScalar(D).addScaledVector(u, -l1).normalize(); // du milieu vers le bout
    n.crossVectors(w1, w2).normalize();
    return D;
  }
  /** Le pied i, orienté : son lacet, son tangage (la pointe vers le bas : +) et son roulis (le dessus vers sa gauche : +), en radians. */
  const qPied = (i, lacet, tangage, roulis, out) => out.setFromAxisAngle(Y, lacet).multiply(qP.setFromAxisAngle(Z, -roulis)).multiply(qP.setFromAxisAngle(X, tangage))
    .multiply(qP.setFromAxisAngle(Y, -PJ[i].eps)); // (à la liaison, le pied s'ouvre déjà d'eps)
  /** De la cheville au point de la semelle sur lequel ce pied roule : l'avant, la pointe vers le bas ; le talon, sinon. */
  const pivot = (i, lacet, tangage, roulis, out) => out.copy(tangage > 0 ? PJ[i].avant : PJ[i].talon).applyQuaternion(qPied(i, lacet, tangage, roulis, qR));
  /**
   * Un genou qui passerait sous l'herbe pivote autour de l'axe hanche-cheville jusqu'à s'y poser (22/12 : en se relevant d'un
   * tacle, il descendait à 20 cm sous le terrain) : du côté que la fiche demande ; droit dessous, du côté où il était (p.du, sa
   * direction dans le repère du corps : gauche et droite de l'axe s'échangent quand la jambe passe de derrière à devant, et le
   * genou replié d'un tacle glissé se couchait du mauvais côté). Reprend u, f et n de plier ; H : la hanche.
   */
  const e1 = V(), e2 = V();
  function surLHerbe(p, H, D) {
    const h = Math.sqrt(Math.max(0, 1 - w1.y * w1.y)); if (h < 0.05) return;
    const ca = u.dot(w1), sa = Math.sqrt(Math.max(1e-9, 1 - ca * ca));
    e1.set(0, 1, 0).addScaledVector(w1, -w1.y).multiplyScalar(1 / h); e2.crossVectors(w1, e1);
    const c0 = w2.dot(e1), s0 = w2.dot(e2), bas = ((GENOU_SOL - H.y) / p.l1 - ca * w1.y) / (sa * h);
    if (c0 >= bas) { p.du.copy(w2); return; }
    const c1 = Math.min(1, bas), s1 = Math.sqrt(1 - c1 * c1) * ((Math.abs(s0) > 0.15 ? s0 : p.du.dot(e2)) < 0 ? -1 : 1);
    w2.copy(e1).multiplyScalar(c1).addScaledVector(e2, s1); p.du.copy(w2);
    u.copy(w1).multiplyScalar(ca).addScaledVector(w2, sa);
    f.copy(w1).multiplyScalar(D).addScaledVector(u, -p.l1).normalize();
    n.crossVectors(w1, w2).normalize();
  }
  /** Où est le genou i, la hanche en H, la cheville en A, du côté de pole (m). */
  function genou(i, H, A, pole, out) { plier(H, A, PJ[i].l1, PJ[i].l2, pole, u, f, n); return out.copy(H).addScaledVector(u, PJ[i].l1); }
  /** La jambe i : la cheville en A (m), le genou vers pole ; le pied orienté (qPied), ou par son quaternion (piedVers, à la place du lacet). */
  function jambe(i, A, pole, lacet, tangage, roulis) {
    const p = PJ[i]; if (!p.pi) return;
    const D = plier(lieu(i ? 'rightupleg' : 'leftupleg', w3), A, p.l1, p.l2, pole, u, f, n);
    surLHerbe(p, w3, D);
    mettre(p.cu, mener(p.u0, p.nu, u, n, q1)); mettre(p.ge, mener(p.v0, p.nv, f, n, q1));
    mettre(p.pi, lacet.isQuaternion ? lacet : qPied(i, lacet, tangage, roulis, qR));
  }
  /** Le pied i, la pointe vers a, le dessus vers d (unitaires, perpendiculaires, repère du corps) : son quaternion. */
  const piedVers = (i, a, d, out) => out.setFromRotationMatrix(mA.makeBasis(b1.crossVectors(d, a), d, a)).multiply(qP.setFromAxisAngle(Y, -PJ[i].eps));
  /** Du milieu des hanches à la hanche i, le bassin orienté R (m, repère du corps). */
  const versHanche = (i, R, out) => out.copy(B.get(i ? 'rightupleg' : 'leftupleg').wp).sub(H0).sub(milieu).multiplyScalar(S).applyQuaternion(R);
  const qA = Q(), qB = Q(), qC = Q();
  /** L'orientation d'un os posé, sans sa liaison (ce que mettre a reçu). */
  const sansLiaison = (b, out) => out.copy(b.W).multiply(qP.copy(b.wq).invert());
  /** La main i, les doigts vers d, la paume tournée vers N (unitaires, repère du corps ; N ramené d'équerre) : son orientation, pour main(). */
  function mainVers(i, d, N, out) {
    const b = bras[i]; w1.copy(N).addScaledVector(d, -N.dot(d)).normalize(); w2.set(0, -1, 0).addScaledVector(b.v, b.v.y).normalize();
    return mener(b.v, w2, d, w1, out);
  }
  const COTE = [['leftarm', 'leftforearm', 'lefthand'], ['rightarm', 'rightforearm', 'righthand']], w5 = V(), w6 = V(), w7 = V(), qS = Q();
  /**
   * La main i, jamais sous l'herbe (24/12) : son point le plus bas, le poignet ou le bout des doigts à long m de lui, remonte à marge m ;
   * le coude reste du même côté, la main tournée pareil.
   */
  function mainSurLHerbe(i, long, marge) {
    const b = bras[i], c = COTE[i]; sansLiaison(b.ma, qS);
    const bas = lieu(c[2], w5).y + Math.min(0, w6.copy(b.v).applyQuaternion(qS).y * long) - marge; if (bas >= 0) return;
    lieu(c[1], w7).sub(lieu(c[0], w6)); w5.y -= bas; main(i, w5, w7, qS, 1);
  }
  /**
   * (26/12) Un poignet plie de 70°, pas de 150° : quand l'endroit à toucher est mal placé pour le bras (la poitrine d'un copain qu'on serre de
   * près, l'herbe sous une chute), la main revient vers l'avant-bras (sa direction : f) au lieu de casser. Rend l'orientation, dans qT.
   */
  const qT = Q(), w8 = V(), w9 = V();
  /** De combien un poignet est plié (rad), l'avant-bras et la main ainsi orientés (sans leur liaison) ; w8, la direction de la main, w5, celle de l'avant-bras. */
  const plie = (b, av, ma) => Math.acos(clamp(w8.copy(b.v).applyQuaternion(ma).dot(w5.copy(b.v).applyQuaternion(av)), -1, 1));
  function sansCasser(b, tenue) {
    w8.copy(b.v).applyQuaternion(tenue); const a = Math.acos(clamp(w8.dot(f), -1, 1)); if (a <= POIGNET.libre) return tenue;
    w9.crossVectors(w8, f); if (w9.lengthSq() < 1e-6) return tenue; // (retournée tout droit : aucun côté ne vaut mieux)
    const permis = POIGNET.libre + POIGNET.reste * (1 - Math.exp((POIGNET.libre - a) / POIGNET.reste));
    return qT.setFromAxisAngle(w9.normalize(), a - permis).multiply(tenue);
  }
  /**
   * La main i en M (le poignet, m), le coude vers pole ; les doigts vers le lacet dit, la paume vers l'herbe (ou orientée : mainVers, à la
   * place du lacet) ; poids : de la pose des bras (0) à là (1).
   */
  function main(i, M, pole, lacet, poids) {
    if (poids <= 0.001) return;
    const b = bras[i], p = PM[i];
    plier(lieu(i ? 'rightarm' : 'leftarm', w3), M, p.l1, p.l2, pole, u, f, n);
    // (24/12 : pole dit où va le coude, et l'avant-bras revient de l'autre côté ; l'axe du pli est donc l'autre. Sans cela, les deux os
    // se posaient retournés d'un demi-tour sur eux-mêmes : la pointe du coude en dedans, la manche vrillée à l'épaule, et l'avant-bras
    // faisait un tour complet pour venir et pour repartir)
    n.negate();
    sansLiaison(b.ha, qA); sansLiaison(b.av, qB); sansLiaison(b.ma, qC);
    const plie0 = plie(b, qB, qC);
    mettre(b.ha, qA.slerp(mener(b.u, b.nu, u, n, q1), poids));
    // (à la liaison, les bras en T, la paume est déjà vers le sol : il ne reste qu'à tourner la main ; l'avant-bras prend la moitié de ce
    // qui reste à tourner au poignet, comme le radius autour du cubitus)
    const tenue = sansCasser(b, lacet.isQuaternion ? lacet : qR.setFromAxisAngle(Y, lacet - Math.atan2(b.v.x, b.v.z)));
    mener(b.v, b.nv, f, n, q1); q2.copy(q1).invert().multiply(tenue);
    let tord = 2 * Math.atan2(q2.x * b.v.x + q2.y * b.v.y + q2.z * b.v.z, q2.w); if (tord > Math.PI) tord -= 2 * Math.PI; else if (tord < -Math.PI) tord += 2 * Math.PI;
    const trop = clamp((Math.abs(tord) - 110 * DEG) / (70 * DEG), 0, 1);
    q1.multiply(q2.setFromAxisAngle(b.v, 0.5 * tord * (1 - trop * trop * (3 - 2 * trop))));
    // (30/12 : d'une pose à l'autre, l'avant-bras et la main ne tournent pas par le même chemin : à mi-course le poignet passait par 107°, plus
    // plié qu'au départ et qu'à l'arrivée. Il va maintenant droit d'un angle à l'autre)
    const permis = poids < 0.999 ? plie0 + (Math.acos(clamp(w8.copy(b.v).applyQuaternion(tenue).dot(f), -1, 1)) - plie0) * poids : 9;
    mettre(b.av, qB.slerp(q1, poids)); qC.slerp(tenue, poids);
    if (permis < 9) { const a = plie(b, qB, qC); if (a > permis && w9.crossVectors(w8, w5).lengthSq() > 1e-6) qC.premultiply(q2.setFromAxisAngle(w9.normalize(), a - permis)); }
    mettre(b.ma, qC);
  }

  /** Les deux jambes telles qu'elles sont affichées (matrices du monde à jour), dans G [{ A : la cheville, K : vers le genou, q : le pied }]. */
  function retenirJambes(G) {
    corps.getWorldQuaternion(qA).invert();
    for (let i = 0; i < 2; i++) {
      const j = PJ[i], g = G[i]; if (!j.pi) continue;
      duMonde(j.pi.o.getWorldPosition(g.A)); duMonde(j.ge.o.getWorldPosition(g.K)); duMonde(j.cu.o.getWorldPosition(w1));
      g.K.sub(w1.lerp(g.A, 0.5)).addScaledVector(Z, 0.012); // (presque tendue : le genou reste devant)
      j.pi.o.getWorldQuaternion(g.q).premultiply(qA).multiply(qP.copy(j.pi.wq).invert());
    }
  }
  /** Et les voilà rendues aux mêmes endroits, sous un bassin qui a bougé. */
  function rendreJambes(G) { for (let i = 0; i < 2; i++) if (PJ[i].pi) jambe(i, G[i].A, G[i].K, G[i].q); }

  /**
   * Les os tels qu'ils sont, posés par un autre (23/12 : le buteur retombe, sa fin de course dessinée par rendu/fetes.js, et prend ses
   * partenaires par le cou ; ses bras partaient d'épaules restées à la pose d'avant, la main arrivait à côté, dans le vide).
   */
  function relire() { for (const b of Object.values(os)) b.W.copy(b.parent ? b.parent.W : b.fixe).multiply(b.o.quaternion); }

  /** Un point du monde (three), vu de ce corps (m, l'herbe à 0). */
  const duMonde = (v) => v.applyMatrix4(m.copy(corps.matrixWorld).invert()).multiplyScalar(S);
  /** L'orientation du bassin, tel que la dernière pose l'a laissé. */
  const bassin = (out) => out.copy(RB);
  return { poser, relire, jambe, retenirJambes, rendreJambes, genou, main, mainVers, mainSurLHerbe, bassin, pivot, lieu, orienter, qPied, piedVers, versHanche, duMonde, hanches: (H0.y - sol) * S, jambes: PJ, bras: PM, tailleMain: os.lefthand.o.scale.x };
}
