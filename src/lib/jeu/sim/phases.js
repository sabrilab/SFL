// Les phases de jeu (15/12, vocal de Sabri : « des phases de jeu qui se répètent, pour que ça soit pas confus […] c'est
// pas tout le monde qui va […] une intelligence humaine derrière […] des phases de jeu qui reviennent à chaque fois,
// dans l'étude du football […] très naturel et pas, ça fonce, ça se fonce dedans »). Pur : ni three, ni DOM ; appelé
// par le monde (majPhases, une fois par pas), lu par l'IA (sim/ia.js : la course des joueurs, le choix du porteur).
//
// Deux choses, qui se complètent :
//
// 1. Les COMBINAISONS, des mouvements appris à l'entraînement, que l'équipe reconnaît et rejoue d'un match à l'autre.
//    Chacune a un déclencheur (une situation lisible), des rôles (le porteur, le joueur qui court, parfois un troisième)
//    et une fin (la passe est partie, la balle est perdue, ou le temps est passé). Une seule à la fois par équipe ; le
//    tirage (flux « phases ») ne décide que s'il la lance quand la situation se présente, jamais de ce qu'elle fait :
//      · le DÉDOUBLEMENT : l'ailier tient la balle le long de la ligne, le joueur derrière lui passe dans son dos, par
//        l'extérieur, au sprint ; le porteur rentre vers l'axe pour fixer son défenseur, puis la glisse dans la course ;
//      · le DÉCROCHAGE du pivot et l'appel croisé : le pivot marqué de près vient au-devant du porteur (il tire son
//        défenseur avec lui), l'ailier côté faible attaque l'espace qu'il a laissé, en diagonale, dans le dos ;
//      · le RENVERSEMENT : la balle coincée d'un côté (porteur pressé ou bouché), le fixo se montre derrière, axe, on la
//        lui donne, et il l'envoie tout de suite à l'ailier côté faible, resté large et haut ;
//      · la REMISE en triangle (troisième homme) : le pivot dos au but reçoit, et la remet en une touche au joueur qui
//        arrive lancé de derrière, face au jeu.
//    Le une-deux et l'appel en profondeur existaient déjà (sim/ia.js) ; ils restent.
//
// 2. L'ESPACEMENT de l'équipe : deux joueurs d'une même équipe ne visent jamais le même endroit. La place de chacun est
//    écartée des places (et des corps) de ses coéquipiers à ESPACE m au moins, de côté plutôt qu'en profondeur ; le
//    joueur qui joue la balle a la priorité, les autres s'écartent de lui. C'était la première cause du « ça se fonce
//    dedans » mesurée le 15/12 : le bloc défensif empilait le joueur du bas, la couverture et le côté faible au même point
//    devant le but (deux coéquipiers à moins de 1,5 m l'un de l'autre 18 % du temps, 17 chocs entre coéquipiers par match).
import { LB, sens, butDe } from './constantes.js';
import { av, zDe, phaseDe, styleDe } from './tactique.js';
import { hypot } from './maths.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
/** La largeur utile pour courir (les lignes de touche sont à ± 9 m). */
const XL = 7.6;
/** L'écart entre deux places d'une même équipe (m). */
export const ESPACE = 3.2;

/** Les combinaisons, leurs réglages : durée de vie (s), part de lancement quand le déclencheur est là (par seconde). */
export const COMBIS = {
  dedoublement: { nom: 'Dédoublement', duree: 2.6, envie: 0.9 },
  decrochage: { nom: 'Décrochage', duree: 2.8, envie: 0.8 },
  renversement: { nom: 'Renversement', duree: 3.4, envie: 0.9 },
  triangle: { nom: 'Remise en triangle', duree: 2.6, envie: 0.7 },
};

const joueursDe = (m, e) => m.joueurs.filter((o) => o.e === e && !o.gardien && !o.absent);
function adversaireLePlusPres(m, j) {
  let d = 99, o0 = null;
  for (const o of m.joueurs) if (!o.absent && o.e !== j.e && !o.gardien) { const dd = hypot(o.p.x - j.p.x, o.p.z - j.p.z); if (dd < d) { d = dd; o0 = o; } }
  return { o: o0, d };
}

/** Le porteur de balle (un joueur de champ qui l'a au pied), ou null. */
function porteurDe(m) {
  const b = m.balle;
  if (b.garde != null || b.possesseur == null) return null;
  const p = m.joueurs[b.possesseur];
  return p && !p.gardien ? p : null;
}

/**
 * Une fois par pas : les combinaisons de chaque équipe. Une combinaison en cours vit jusqu'à sa fin (la passe prévue est
 * partie et reçue, la balle est perdue, ou le temps est passé) ; sinon, quand l'équipe a la balle au pied et que la
 * situation d'une combinaison se présente, elle la lance (une décision toutes les 0,5 s, tirée dans le flux « phases »).
 */
export function majPhases(m) {
  const P = (m.phases ??= [{ c: null, t: -9, n: {} }, { c: null, t: -9, n: {} }]);
  const p = porteurDe(m), b = m.balle;
  for (const e of [0, 1]) {
    const S = P[e];
    const C = S.c;
    if (C) {
      const def = COMBIS[C.type];
      // (le renversement, le triangle et le décrochage ont deux temps : la balle arrive au relais, qui devient le
      // porteur, et a 1,8 s pour le second temps)
      if (C.relais != null && p && p.i === C.relais && C.etape === 0) { C.etape = 1; C.passeT = null; C.porteur = C.relais; C.t0 = m.t - def.duree + 1.8; }
      const nous = m.possession?.e === e;
      const enRoute = b.recepteur != null && m.joueurs[b.recepteur].e === e;
      let fini = !nous || m.t - C.t0 > def.duree;
      // (la passe prévue est arrivée : la combinaison est jouée ; elle laisse 0,6 s au receveur pour la suite)
      if (C.passeT != null && !enRoute && m.t - C.passeT > 0.6) fini = true;
      // (le porteur n'est plus celui de la combinaison, et la balle n'est pas en route vers un de ses rôles)
      if (p && p.e === e && p.i !== C.porteur && p.i !== C.coureur && p.i !== C.relais) fini = true;
      if (fini) { S.c = null; S.t = m.t + 1.2; continue; }
      // (la passe vers un rôle est partie)
      if (C.passeT == null && enRoute && (b.recepteur === C.coureur || b.recepteur === C.relais)) {
        C.passeT = m.t;
        // (la passe qui conclut la combinaison : au coureur ; le banc compte les combinaisons jouées jusqu'au bout)
        if (b.recepteur === C.coureur) { m.stats.phasesJouees ??= {}; m.stats.phasesJouees[C.type] = (m.stats.phasesJouees[C.type] ?? 0) + 1; m.ev('phaseJouee', { e, type: C.type, j: C.coureur }); }
      }
      continue;
    }
    if (!p || p.e !== e || m.t < S.t || m.hors || m.arret) continue;
    S.t = m.t + 0.5;
    const c = trouver(m, e, p);
    if (!c) continue;
    if (m.rng.phases.u() > COMBIS[c.type].envie * (m.humains[e] && m.controle[e] === p.i ? 0.8 : 1)) continue;
    c.t0 = m.t; c.etape = 0; c.passeT = null;
    S.c = c;
    S.n[c.type] = (S.n[c.type] ?? 0) + 1;
    m.stats.phases ??= {};
    m.stats.phases[c.type] = (m.stats.phases[c.type] ?? 0) + 1;
    m.ev('phase', { e, type: c.type, porteur: c.porteur, coureur: c.coureur, relais: c.relais ?? null });
  }
}

/** La combinaison que la situation propose à l'équipe e (porteur p), ou null. */
function trouver(m, e, p) {
  const aP = av(e, p.p.z), js = joueursDe(m, e).filter((o) => o !== p && o.mode !== 'sol');
  const { d: dp } = adversaireLePlusPres(m, p);
  const cote = Math.sign(p.p.x) || 1;
  const dure = m.possession?.e === e ? m.t - m.possession.t : 0;
  const candidats = [];
  // le dédoublement : le porteur sur un côté (au moins 3,5 m de l'axe), entre son camp et la surface d'en face, un
  // coéquipier derrière lui du même côté, à 3 à 10 m, qui a la place de passer
  if (Math.abs(p.p.x) > 3.5 && aP > -9 && aP < 9) {
    let best = null, bd = Infinity;
    for (const o of js) {
      const ao = av(e, o.p.z), d = hypot(o.p.x - p.p.x, o.p.z - p.p.z);
      // (derrière lui, de 1,5 à 6 m, du même côté du terrain : assez près pour arriver à sa hauteur en une seconde)
      if (ao > aP - 1 || ao < aP - 7 || d > 8 || o.p.x * cote < -1) continue;
      if (d < bd) { bd = d; best = o; }
    }
    if (best) candidats.push({ type: 'dedoublement', porteur: p.i, coureur: best.i, cote, poids: 1 + (dp < 3 ? 0.4 : 0) });
  }
  // le décrochage : le pivot (le plus avancé) marqué de près (à moins de 2,4 m), le porteur à 8 m de lui au moins, et un
  // coéquipier côté faible pour attaquer l'espace laissé
  {
    let piv = null;
    for (const o of js) if (!piv || av(e, o.p.z) > av(e, piv.p.z)) piv = o;
    if (piv && av(e, piv.p.z) > aP + 6 && adversaireLePlusPres(m, piv).d < 2.4 && aP < 6) {
      let ala = null, ba = -Infinity;
      for (const o of js) { if (o === piv) continue; const sc = -o.p.x * cote + av(e, o.p.z) * 0.3; if (o.p.x * cote < 1 && sc > ba) { ba = sc; ala = o; } }
      if (ala) candidats.push({ type: 'decrochage', porteur: p.i, coureur: ala.i, relais: piv.i, cote, poids: 1.1 });
    }
  }
  // le renversement : la balle sur un côté (à plus de 3 m de l'axe), le porteur pressé ou bouché, ou la possession qui
  // dure ; un relais derrière (le plus reculé), et un ailier de l'autre côté
  if (Math.abs(p.p.x) > 3 && (dp < 2.8 || dure > 2.5) && aP < 9) {
    let fixo = null, ala = null;
    for (const o of js) if (!fixo || av(e, o.p.z) < av(e, fixo.p.z)) fixo = o;
    for (const o of js) if (o !== fixo && o.p.x * cote < -2 && (!ala || o.p.x * cote < ala.p.x * cote)) ala = o;
    if (fixo && ala && av(e, fixo.p.z) < aP - 1.5) candidats.push({ type: 'renversement', porteur: p.i, coureur: ala.i, relais: fixo.i, cote, poids: dp < 2.8 ? 1.3 : 0.9 });
  }
  // la remise en triangle : un relais devant (le pivot, 5 à 11 m devant, plutôt dans l'axe) et un troisième homme
  // derrière ou à côté du porteur qui peut partir lancé
  if (aP > -10 && aP < 5) {
    let piv = null;
    for (const o of js) { const d = av(e, o.p.z) - aP; if (d > 5 && d < 11 && Math.abs(o.p.x) < 5 && (!piv || Math.abs(o.p.x) < Math.abs(piv.p.x))) piv = o; }
    if (piv) {
      let tr = null, bt = Infinity;
      for (const o of js) { if (o === piv) continue; const d = hypot(o.p.x - p.p.x, o.p.z - p.p.z); if (d > 3 && d < 9 && av(e, o.p.z) < aP + 2 && d < bt) { bt = d; tr = o; } }
      if (tr) candidats.push({ type: 'triangle', porteur: p.i, coureur: tr.i, relais: piv.i, cote, poids: 0.8 });
    }
  }
  if (!candidats.length) return null;
  // (l'équipe a ses habitudes : le style direct aime la profondeur, le jeu court la remise et le renversement)
  const st = styleDe(m, e).id;
  for (const c of candidats) {
    if (st === 'direct' && (c.type === 'dedoublement' || c.type === 'decrochage')) c.poids *= 1.3;
    if (st === 'court' && (c.type === 'renversement' || c.type === 'triangle')) c.poids *= 1.3;
    // (une combinaison déjà jouée revient : c'est la répétition qui la rend lisible)
    const n = m.phases[e].n[c.type] ?? 0;
    c.poids *= 1 + Math.min(n, 3) * 0.1;
  }
  let tot = 0;
  for (const c of candidats) tot += c.poids;
  let u = m.rng.phases.u() * tot;
  for (const c of candidats) { u -= c.poids; if (u <= 0) return c; }
  return candidats[candidats.length - 1];
}

/** La combinaison en cours de l'équipe e, ou null. */
export const combiDe = (m, e) => m.phases?.[e]?.c ?? null;

/**
 * La course d'un joueur pris dans une combinaison (le coureur, le relais) : { x, z, vmax, nom }, ou null s'il n'y a pas
 * de rôle. Le porteur, lui, est guidé par porteurCombi et passeCombi.
 */
export function courseCombi(m, j) {
  const C = combiDe(m, j.e);
  if (!C || m.balle.recepteur === j.i) return null;
  const e = j.e, P = m.joueurs[C.porteur], cote = C.cote;
  if (!P) return null;
  const aP = av(e, P.p.z);
  if (C.type === 'dedoublement' && j.i === C.coureur) {
    // il passe dans le dos du porteur, par l'extérieur : d'abord à sa hauteur, le long de la ligne, puis devant
    const aJ = av(e, j.p.z);
    const x = cote * XL;
    const a = aJ < aP - 0.5 ? Math.max(aP + 1, aJ + 4) : aP + 5.5;
    return { x, z: zDe(e, clamp(a, -12, 12)), vmax: 7.2, nom: 'dedoublement' };
  }
  if (C.type === 'decrochage') {
    if (j.i === C.relais && C.etape === 0) {
      // le pivot vient au-devant du porteur, en diagonale vers le côté de la balle, à 5,5 m de lui
      return { x: clamp(P.p.x * 0.6, -5, 5), z: zDe(e, clamp(aP + 5.5, -11, 11)), vmax: 6.6, nom: 'decroche' };
    }
    if (j.i === C.coureur) {
      // l'ailier côté faible attaque, en diagonale, l'espace laissé par le pivot (vers l'axe, dans le dos)
      const piv = m.joueurs[C.relais], aV = piv ? av(e, piv.p.z) : aP + 8;
      return { x: clamp(-cote * 2.2, -XL, XL), z: zDe(e, clamp(Math.max(aV + 3.5, aP + 8), -11, 12)), vmax: 7.2, nom: 'appelCroise' };
    }
  }
  if (C.type === 'renversement') {
    if (j.i === C.relais && C.etape === 0) {
      // le fixo se montre derrière le porteur, dans l'axe, à 6 m : la passe en retrait est toujours là
      return { x: clamp(P.p.x * 0.25, -3, 3), z: zDe(e, clamp(aP - 6, -12, 8)), vmax: 6.2, nom: 'appui' };
    }
    if (j.i === C.coureur) {
      // l'ailier côté faible reste large et monte : il attend le changement d'aile
      return { x: -cote * XL, z: zDe(e, clamp(aP + 3, -8, 10)), vmax: C.etape === 1 ? 6.8 : 5.6, nom: 'largeur' };
    }
  }
  if (C.type === 'triangle') {
    if (j.i === C.relais && C.etape === 0) {
      // le pivot fixe : il vient un peu au-devant, dos au but, dans l'axe du porteur
      return { x: clamp(P.p.x * 0.7, -4.5, 4.5), z: zDe(e, clamp(aP + 6.5, -9, 11)), vmax: 5.6, nom: 'appui' };
    }
    if (j.i === C.coureur) {
      // le troisième homme part lancé, devant le relais, du côté opposé à la balle : la remise doit le trouver en course
      const R = m.joueurs[C.relais], aR = R ? av(e, R.p.z) : aP + 6;
      const x = clamp((R ? R.p.x : 0) - (Math.sign(P.p.x - (R ? R.p.x : 0)) || 1) * 3, -XL, XL);
      return { x, z: zDe(e, clamp(C.etape === 0 ? aR - 1 : aR + 4, -10, 12)), vmax: C.etape === 0 ? 6.0 : 7.2, nom: 'troisieme' };
    }
  }
  return null;
}

/**
 * Le porteur pris dans une combinaison : la direction de sa conduite (le dédoublement : il rentre vers l'axe pour fixer
 * son défenseur et laisser le couloir au coureur) ; null s'il conduit comme d'habitude.
 */
export function porteurCombi(m, j) {
  const C = combiDe(m, j.e);
  if (!C || C.porteur !== j.i || C.passeT != null) return null;
  if (C.type === 'dedoublement') {
    const aJ = av(j.e, j.p.z);
    return { x: clamp(j.p.x - C.cote * 3, -4, 4), z: zDe(j.e, clamp(aJ + 3, -12, 12)), allure: 0.55 };
  }
  return null;
}

/**
 * Le bonus d'une passe de j vers o dans la combinaison en cours (ajouté à la note du choix du porteur, sim/ia.js
 * decider) : la passe prévue, au bon moment, passe devant les autres choix ; trop tôt, elle attend.
 */
export function passeCombi(m, j, o) {
  const C = combiDe(m, j.e);
  if (!C || C.porteur !== j.i) return 0;
  const e = j.e, aJ = av(e, j.p.z), ao = av(e, o.p.z);
  // (dans sa course : dès qu'il arrive à sa hauteur, lancé)
  if (C.type === 'dedoublement' && o.i === C.coureur) return ao > aJ - 0.8 && o.v.z * sens(e) > 2.5 ? 1.0 : -0.3;
  if (C.type === 'decrochage') {
    // (le pivot qui décroche, ou l'appel croisé dès qu'il a pris le dos)
    if (o.i === C.coureur) return C.etape === 1 ? (ao > aJ + 1 ? 1.0 : 0.2) : ao > aJ + 6 ? 0.8 : 0;
    if (o.i === C.relais && C.etape === 0) return 0.45;
  }
  if (C.type === 'renversement') {
    if (C.etape === 0 && o.i === C.relais) return 0.6;
    if (C.etape === 1 && o.i === C.coureur) return 1.0;
  }
  if (C.type === 'triangle') {
    if (C.etape === 0 && o.i === C.relais) return 0.55;
    if (C.etape === 1 && o.i === C.coureur) return ao > aJ - 1 ? 1.1 : 0.2;
  }
  // (pendant une combinaison, les autres passes perdent un peu de leur attrait : l'équipe joue son mouvement)
  return -0.08;
}

/** Le porteur d'une combinaison à deux temps joue-t-il en une touche (le relais du triangle et du renversement) ? */
export function uneTouche(m, j) {
  const C = combiDe(m, j.e);
  return !!C && C.etape === 1 && C.porteur === j.i && (C.type === 'triangle' || C.type === 'renversement');
}

/**
 * L'espacement : la place (cx, cz) visée par j, écartée des places et des corps de ses coéquipiers à ESPACE m au moins.
 * Les joueurs qui jouent la balle (prio) ne bougent pas pour les autres ; les autres s'écartent d'eux, et entre eux le
 * plus petit numéro garde sa place. L'écart se fait de côté (en largeur) d'abord : la profondeur du bloc est gardée.
 * Les places visées sont retenues d'un pas à l'autre (j._place).
 */
export function espacer(m, j, cx, cz, prio, out) {
  let x = clamp(cx, -XB, XB), z = clamp(cz, -LB + 0.6, LB - 0.6);
  if (!prio) {
    // les points à éviter : la place visée par chaque coéquipier qui passe avant lui, et son corps
    const pts = (m._espPts ??= []);
    pts.length = 0;
    for (const o of m.joueurs) {
      if (o === j || o.absent || o.e !== j.e || o.gardien || o.mode === 'sol') continue;
      // (le joueur tenu par un humain : là où il est, et c'est lui qui a la priorité)
      const humain = o.i === m.controle[j.e];
      const pl = humain ? null : o._place;
      const autrePrio = humain || !!pl?.prio;
      // (entre deux places sans priorité, le plus petit numéro garde la sienne : le rond de la balle et le repli
      // ramènent parfois deux places du bloc au même point, que l'espacement du bloc avait séparées)
      if (!autrePrio && o.i > j.i) continue;
      if (pl) pts.push(pl.x, pl.z, ESPACE);
      pts.push(o.p.x, o.p.z, ESPACE * 0.8);
    }
    const gene = (px, pz) => { let g = 0; for (let k = 0; k < pts.length; k += 3) { const d = hypot(px - pts[k], pz - pts[k + 1]); if (d < pts[k + 2]) g += pts[k + 2] - d; } return g; };
    if (gene(x, z) > 0) {
      // (des places candidates autour de la sienne : de côté d'abord, puis en diagonale, puis en profondeur ; la plus
      // proche de sa place qui ne gêne personne, sinon celle qui gêne le moins)
      // (25/12 : et il garde le côté qu'il a choisi ; avant, il passait de l'un à l'autre dix fois par seconde)
      let bx = x, bz = z, bs = Infinity; const V = (j._ecart ??= { x: 0, z: 0, t: -9 }), suite = m.t - V.t < 0.25;
      for (const [ux, uz] of DIRS) for (const r of [1.2, 2.2, 3.2, 4.4]) {
        const px = clamp(x + ux * r, -XB, XB), pz = clamp(z + uz * r, -LB + 0.6, LB - 0.6);
        const sc = gene(px, pz) * 6 + hypot(px - x, pz - z) * (Math.abs(uz) > 0.9 ? 1.4 : 1) + (suite ? Math.min(2.5, 0.6 * hypot(px - V.x, pz - V.z)) : 0);
        if (sc < bs) { bs = sc; bx = px; bz = pz; }
      }
      x = V.x = bx; z = V.z = bz; V.t = m.t;
    }
  }
  j._place = { x, z, prio: !!prio };
  out.x = x; out.z = z;
  return out;
}
const XB = 8.4;

/**
 * L'espacement des places d'un bloc (une liste de { nom, x, z }) : deux places à moins de ESPACE m s'écartent l'une de
 * l'autre, en largeur d'abord (la profondeur du bloc est gardée), chacune vers son côté (cote(nom) : −1, 0 ou 1, en x) ;
 * la place de côté 0 (le dernier, devant le but) bouge deux fois moins. Trois passes suffisent pour quatre places.
 */
export function espacerPlaces(places, cote) {
  for (let k = 0; k < 3; k++) {
    for (let a = 0; a < places.length; a++) for (let c = a + 1; c < places.length; c++) {
      const A = places[a], B = places[c];
      const dx = B.x - A.x, dz = B.z - A.z, d = hypot(dx, dz * 1.6);
      if (d >= ESPACE) continue;
      const sa = cote(A.nom), sb = cote(B.nom);
      let ux = sb - sa || Math.sign(dx) || 1;
      ux = Math.sign(ux);
      const manque = ESPACE - d, wa = sa === 0 ? 0.33 : 0.5, wb = sb === 0 ? 0.33 : 0.5, W = wa + wb;
      A.x = clamp(A.x - ux * manque * (wa / W), -XB, XB);
      B.x = clamp(B.x + ux * manque * (wb / W), -XB, XB);
    }
  }
}
const DIRS = [[1, 0], [-1, 0], [0.8, 0.6], [-0.8, 0.6], [0.8, -0.6], [-0.8, -0.6], [0, 1], [0, -1]];

/** Le but et l'équipe : la place de l'axe, utile aux bancs (la distance d'un point au but de e). */
export const auBut = (e, x, z) => hypot(x, z - butDe(e));
export { phaseDe };
