// La défense d'une balle arrêtée : le mur sur coup franc, et qui prend qui (24/12, Bola : « un jeu triple A », « une grosse passe globale de
// naturalité »). Avant, sur un coup franc comme sur une touche, les défenseurs reculaient à trois mètres et restaient plantés jusqu'à ce
// qu'on la joue ; à dix mètres du but, rien ne gênait la frappe.
//
//   · Le mur (ouvrirMur) : devant le but, deux joueurs vont se mettre côte à côte sur la ligne du premier poteau, l'épaule du premier un peu
//     dehors ; le gardien prend l'autre côté (placerGardienMur). Le jeu attend qu'ils y soient (murEnPlace). Celui que tient un humain n'y va
//     pas : il garde son joueur libre.
//   · Il saute (pasMur), une fois sur deux ou trois il reste au sol : quand le tireur arme une frappe, ils plient, et leurs pieds quittent l'herbe
//     au moment où la balle part. En l'air, ils en arrêtent de plus hautes, et une balle au ras du sol passe dessous (hauteurMur, contacts.js).
//   · La frappe (parLeMur, appelée par gestes.js) : si le mur est sur sa route, elle passe par-dessus, avec ce qu'il faut d'effet vers l'avant pour
//     retomber sous la barre ; au ras du sol, elle tente le dessous ; de l'autre côté du mur, elle va droit, et le gardien y est.
//   · Les autres (ouvrirMur, placerDefense) : chacun prend un partenaire du tireur, les plus près du but d'abord ; s'il en reste un, il se met entre
//     la balle et le but.
//   · Ceux du tireur, devant un mur (placerAttaque) : un au second poteau, pour ce que le gardien repousse, un à côté de la balle, un derrière.
//     Personne entre la balle et le but : ils s'y plantaient, devant leur propre tireur.
//   · (25/12, à côté de FC Mobile) Ils n'y vont plus à pied : la faute vue, l'image coupe, et tous y sont (placeCoupFranc ; monde.js, installer).
//   · La touche (25/12) : trois partenaires, trois choix, et aucun sur la route de l'autre (postesTouche) ; chacun son tour vient la chercher
//     (seMontrer), et son défenseur le suit avec un temps de retard (placerDefense). Celui des adversaires qui n'a personne à prendre couvre l'axe.
//
// m.mur : { hommes (leurs indices), places (celle de chacun, par indice : x, z, rang), x, z (la balle posée), cote (1 ou -1 : le côté x du premier poteau), D (de la balle au
// but, m), d (de la balle au mur), ux, uz (de la balle vers lui), vu (la frappe pour laquelle ils ont choisi de sauter ou non), frappe (l'heure
// où ils l'ont vue partir), t0 (le début de leur saut, ou null), fin (l'heure où il se défait, ou null), regle (vrai : le gardien est
// à son poteau, il les place ; faux : c'est fait) }. Le dessin : rendu/mur.js.
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { BUT_DL, BX, BZ, JEU, PAS, butDe } from './constantes.js';
import { clamp, enrouler } from './corps.js';
import { marquer } from './defense.js';
import { aller, eviter } from './ia.js';
import { acos, atan, atan2, cos, hypot, sin } from './maths.js';
import { av, cibleAttaque, zDe } from './tactique.js';

export const MUR = {
  loin: 13.5, ouvert: 0.17,            // un mur si la balle est à moins de tant du but (m) et le voit sous plus que cet angle (rad)
  distance: [0.42, 3.5, 4.4],          // du ballon au mur : cette part de sa distance au but, au moins et au plus tant (m)
  dehors: 0.14, epaule: 0.47,          // l'axe du premier, en dedans de la ligne du poteau ; d'un homme à l'autre (m)
  serre: 0.235,                        // leur rayon, l'un contre l'autre (contacts.js, demeler)
  va: 6.2, pas: 1.5, decaler: 4,       // ils y vont à tant (m/s) ; plus près que cela (m), à petits pas, face à la balle ; le premier fait de la place à l'autre s'il est à moins de tant
  ecart: 1.05,                         // deux qui courent plus près que cela (m) l'un de l'autre : l'un lève le pied
  saute: [0.6, 0.3],                   // ils sautent : tant de fois quand elle part par-dessus, moins souvent quand il la frappe au ras du sol (ils lisent son corps)
  saut: { avant: 0.26, plie: 0.26, vol: 0.52, h: 0.33, decale: 0.035 }, // la jambe du tireur part, tant de secondes avant la balle ; ils plient, ils volent (s), haut de tant (m) ; le second, un rien après
  tient: [0.4, 0.2],                   // la balle partie, ils restent là encore (s) ; s'ils ont sauté, jusqu'à tant après être retombés
  gardien: [0.4, 0.28, 0.75],          // le gardien : du côté ouvert, à tant de l'axe du but, de près et de loin ; devant sa ligne (m) (25/12 : 0,55 de près quand il y arrivait en marchant, souvent un peu court ; posé là, il prenait huit tirs sur dix)
  regle: [0.95, 0.5, 0.75, 1.7, 0.3],  // avant, il le règle de son poteau : à tant de l'axe, devant sa ligne (m), tant qu'un des deux est à plus de tant de sa place (m), tant de secondes au plus ; on l'attend à tant de la sienne (m)
  cache: [0.26, 0.12, 0.42, 0.2],      // la balle part derrière une épaule : il la lit jusqu'à tant plus tard (s), de près et de loin ; à moins de tant de sa ligne de vue (m), sur tant (m)
  recule: [8.5, 12],                   // « de près », « de loin » : la balle à ces distances du but (m)
  pres: 9.5,                           // de plus près (m), sans rien viser, l'autre côté du mur : par-dessus, elle doit monter si raide qu'il la cueille
  large: [0.9, 7, 6],                  // il marque de plus loin (m) quand le sien est à plus de tant de son but (m), peu à peu sur tant (m)
  devant: 0.55,                        // celui qui n'a personne à prendre : à tant de plus que la distance réglementaire, entre la balle et le but (m)
  rebond: [2.9, 4.2, 1.9, 2.2],         // au second poteau : à tant de l'axe et de la ligne (m), puis, quand le tireur s'élance, à tant
  appui: [3.5, -0.6], couvre: 7.6,     // à côté de la balle, un peu devant elle (son défenseur reste du bon côté) ; derrière elle (m), hors de la caméra
  soutien: 4,                          // sans mur : aucun partenaire à moins de tant de la balle (m)
  couloir: 1.3, detour: 4, avant: 4.5, // la route de la frappe, à tant de la ligne de la balle au premier poteau (m) ; la traverser coûte ce détour (m) ; on n'attend que celui qui y sera avant tant de mètres
  passe: 0.07, barre: 1.62,            // la frappe par-dessus : de l'air au-dessus des têtes ; la hauteur la plus haute où elle est mise (m)
  effet: [95, 36], portance: 0.58,     // son effet vers l'avant et de côté (rad/s), et ce qu'il porte au plus (ballon.js, b.cl)
  decale: 0.55, recul: 2.05,            // le tireur : de côté (rad), et d'où il prend son élan (m) ; il ne cache pas le but à la caméra, derrière la balle
  dessous: 0.3,                        // la jauge d'un humain sous ce cran : au ras du sol
  // la caméra, derrière le tireur (rendu/camera.js) : à tant de la balle, au moins pres si le terrain l'en empêche ; sa hauteur ; tournée autour d'elle d'au plus tant
  // (rad) pour rester sur le terrain, à moins de bords de l'axe et du milieu (m)
  vue: { d: 7.6, pres: 4.6, h: 2.45, tourne: 1.1, bords: [9.3, 14.6] },
  tir: { ose: [1.35, 0.06], dessus: [0.15, 0.72], autour: [0.6, 0.12], entre: [8, 10.5] }, // l'ordinateur : il tire plus souvent de près (a - b * distance) ; par-dessus, de l'autre côté (de près, de loin, entre ces distances), sinon dessous
};
/**
 * D'où on voit un coup franc devant un mur. (bx, bz) : la balle ; zb : la ligne de but ; cote (1 : le tireur est à droite de la balle, vu d'elle ; -1 : à gauche).
 * Remplit K : x, z (la place de la caméra), a (où elle regarde, à plat), demi (la moitié de l'angle qui tient la balle, les deux poteaux, et le tireur, son corps et son
 * élan). Ici, et non dans la vue : celui que le stick montre est celui qu'on voit de ce côté de l'image (vision.js, quiVise).
 */
export function vueTireur(bx, bz, zb, cote, K = {}) {
  const T = MUR.vue, a0 = atan2(bx, bz - zb);
  // autour de la balle, le plus près de l'axe du but sans sortir du terrain
  let mieux = Infinity;
  for (let i = -28; i <= 28; i++) {
    const e = (i * T.tourne) / 28, sx = sin(a0 + e), sz = cos(a0 + e);
    const lx = Math.abs(sx) < 1e-6 ? Infinity : (Math.sign(sx) * T.bords[0] - bx) / sx, lz = Math.abs(sz) < 1e-6 ? Infinity : (Math.sign(sz) * T.bords[1] - bz) / sz;
    const d = Math.min(T.d, lx, lz), c = Math.abs(e) + 0.35 * (T.d - d) + (d < T.pres ? 9 : 0);
    if (c < mieux - 1e-9) { mieux = c; K.x = bx + sx * d; K.z = bz + sz * d; }
  }
  // de gauche à droite : la balle, les deux poteaux, le tireur
  const cap = (x, z) => atan2(x - K.x, z - K.z), ab = cap(bx, bz), rel = (a) => enrouler(a - ab);
  const ug = atan2(-bx, zb - bz), r = MUR.recul * cos(MUR.decale), q = MUR.recul * sin(MUR.decale) * cote, tx = bx - sin(ug) * r - cos(ug) * q, tz = bz - cos(ug) * r + sin(ug) * q;
  const at = rel(cap(tx, tz)), lt = atan(0.42 / Math.max(1, hypot(tx - K.x, tz - K.z)));
  const g = [0, rel(cap(1.62, zb)), rel(cap(-1.62, zb)), at - lt, at + lt], mn = Math.min(...g), mx = Math.max(...g);
  K.a = ab + (mn + mx) / 2; K.demi = (mx - mn) / 2;
  return K;
}

/** Le haut d'un homme debout, pour la balle (contacts.js : le buste, 1,6 m, et son rayon). */
const TETE = 1.8, LARGE = 0.2, R = 0.11, TAU = 2 * Math.PI;

const debout = (j) => j.mode !== 'sol' && j.mode !== 'releve';
const P = { x: 0, z: 0 }, U = { x: 0, z: 0 };

/** À quelle distance de lui (m) son chemin vers (x, z) coupe la route de la frappe, de la balle à la ligne de but ; -1 : il ne la coupe pas. */
function coupe(W, j, x, z) {
  const jx = j.p.x - W.x, jz = j.p.z - W.z, qx = x - W.x, qz = z - W.z, a = jx * W.uz - jz * W.ux, b = qx * W.uz - qz * W.ux;
  if (a * b >= 0) return -1;
  const u = a / (a - b), l = (jx + (qx - jx) * u) * W.ux + (jz + (qz - jz) * u) * W.uz;
  return l > 0 && l < W.D ? u * hypot(qx - jx, qz - jz) : -1;
}

/** À partager au plus court : quel joueur (qui) va à quelle place (ou) ; rend, par joueur, l'indice de sa place ou -1. W, un mur : passer devant lui coûte. */
function partager(qui, ou, W = null) {
  const pris = ou.map(() => false), choix = [];
  let mieux = Infinity, garde = [];
  const essayer = (i, c, n) => {
    if (c >= mieux) return;
    if (i === qui.length) { if (n === Math.min(qui.length, ou.length)) { mieux = c; garde = choix.slice(); } return; }
    for (let k = 0; k < ou.length; k++) {
      if (pris[k]) continue;
      pris[k] = true; choix[i] = k;
      essayer(i + 1, c + hypot(qui[i].p.x - ou[k].x, qui[i].p.z - ou[k].z) + (W && coupe(W, qui[i], ou[k].x, ou[k].z) >= 0 ? MUR.detour : 0), n + 1);
      pris[k] = false;
    }
    choix[i] = -1; essayer(i + 1, c, n);
  };
  essayer(0, 0, 0);
  return garde;
}

/** La balle est posée (sim/arrets.js, ouvrirArret) : le mur s'il en faut un, et qui prend qui (A.prend, par joueur). Au corner, rien. */
export function ouvrirMur(m, A) {
  A.prend = null; A.postes = null; fermerMur(m);
  if (A.genre === 'corner') return;
  const zb = butDe(1 - A.e), autre = 1 - A.e, tenu = m.humains[autre] ? m.controle[autre] : null;
  const nous = m.joueurs.filter((j) => !j.absent && !j.gardien && j.e === autre), eux = m.joueurs.filter((j) => !j.absent && !j.gardien && j.e === A.e && j.i !== A.tireur);
  A.prend = {};
  let reste = nous;
  if (A.genre === 'coupFranc') {
    const D = hypot(A.x, zb - A.z), angle = Math.abs(enrouler(atan2(BUT_DL - A.x, zb - A.z) - atan2(-BUT_DL - A.x, zb - A.z)));
    let surs = nous.filter(debout);
    if (surs.length > 2) surs = surs.filter((j) => j.i !== tenu);
    if (D < MUR.loin && angle > MUR.ouvert && nous.length > 1 && surs.length) {
      // (le premier poteau ; dans l'axe, celui de gauche. Et le tireur la prend du pied qui l'enroule par-dessus eux, vers ce poteau-là : du droit
      // si le mur est à sa gauche, du gauche s'il est à sa droite)
      const gauche = -Math.sign(A.z - zb) || 1, cote = Math.abs(A.x) > 0.8 ? Math.sign(A.x) : gauche;
      A.c = cote === gauche ? 1 : -1;
      const px = cote * BUT_DL - A.x, pz = zb - A.z, L = hypot(px, pz), ux = px / L, uz = pz / L;
      let nx = uz, nz = -ux; if (nx * cote < 0) { nx = -nx; nz = -nz; }
      const d = clamp(MUR.distance[0] * D, MUR.distance[1], MUR.distance[2]), n = Math.min(2, surs.length, nous.length - 1);
      const ou = []; for (let k = 0; k < n; k++) { const r = MUR.dehors + k * MUR.epaule; ou.push({ x: A.x + ux * d - nx * r, z: A.z + uz * d - nz * r }); }
      const W = { hommes: [], places: {}, cote, D, d, x: A.x, z: A.z, ux, uz, vu: null, frappe: null, t0: null, fin: null, regle: null };
      partager(surs, ou).forEach((k, i) => { if (k >= 0) { W.hommes[k] = surs[i].i; W.places[surs[i].i] = { ...ou[k], rang: k }; } });
      m.mur = W; reste = nous.filter((j) => !W.places[j.i]);
      const s = Math.sign(zb), [rx, rz] = MUR.rebond, postes = [{ x: -cote * rx, z: zb - s * rz, rebond: true }, { x: clamp(A.x - cote * MUR.appui[0], 0.7 - BX, BX - 0.7), z: A.z - s * MUR.appui[1] }, { x: 0.3 * A.x, z: A.z - s * MUR.couvre }].slice(0, eux.length);
      A.postes = {}; partager(eux, postes, W).forEach((k, i) => { if (k >= 0) A.postes[eux[i].i] = postes[k]; });
    }
  }
  // les autres : les plus près du but d'abord ; celui de trop, entre la balle et le but
  if (A.genre === 'touche') { postesTouche(A, eux); A.premier = Math.floor(3 * m.rng.collectif.u()); }
  const la = (o) => A.postes?.[o.i] ?? o.p, danger = eux.map((o) => ({ o, d: hypot(0.7 * la(o).x, zb - la(o).z) })).sort((a, b) => a.d - b.d).slice(0, m.mur ? reste.length : Math.max(1, reste.length - 1));
  const ou = danger.map(({ o }) => ({ x: la(o).x, z: la(o).z, sur: o.i }));
  if (ou.length < reste.length) {
    const L = hypot(A.x, zb - A.z) || 1, r = JEU.coupFranc.distance + MUR.devant, S = { x: A.x - (A.x / L) * r, z: A.z + ((zb - A.z) / L) * r, sur: null };
    // (à la touche, loin de son but, il couvre l'axe : planté devant la balle, il coupait une passe sur deux le long de la ligne)
    if (A.genre === 'touche') { const k = 1 - zoneTouche(av(A.e, A.z)).haut; S.x += (A.x * TOUCHE.libre[0] - S.x) * k; S.z += (A.z + zDe(A.e, TOUCHE.libre[1]) - S.z) * k; }
    ou.push(S);
  }
  partager(reste, ou, m.mur).forEach((k, i) => { if (k >= 0) A.prend[reste[i].i] = ou[k]; });
  if (A.genre === 'touche') for (const j of reste) { const S = A.prend[j.i]; if (S) { S.retard = (RETARD[0] + (RETARD[1] - RETARD[0]) * m.rng.collectif.u()) * j.k.lecture; S.mx = null; } }
}
/** À la touche, il suit le sien avec tant de retard (s). */
const RETARD = [0.12, 0.34];

/**
 * (25/12) La touche : trois partenaires, trois choix, et aucun sur la route de l'autre. Un tout près, à l'intérieur ; un devant ; un en face. Avant, ils
 * allaient à leur poste d'attaque, et le plus proche était à neuf mètres. [x, du côté de la balle ; a, de combien devant elle ; et près du but d'en face :
 * en retrait, à l'entrée de la surface, au second poteau, a compté du milieu]
 */
const TOUCHE = {
  bas: [[4.9, 1], [7.2, 7.5], [0.5, 6]], milieu: [[5.2, -3.2], [7.4, 7], [1.2, 3.8]], haut: [[6.4, 4.6], [0.6, 6.6], [-2.8, 11.4]],
  libre: [0.38, 6.5], // celui des adversaires qui n'a personne à prendre : dans l'axe, à cette part du côté de la balle, et de tant devant elle ; près de son but, entre elle et lui
};
/** Où en est la touche, pour l'équipe qui la joue : bas, dans son tiers (1), haut, près du but d'en face (1). */
const zoneTouche = (a) => ({ bas: clamp((-5 - a) / 5, 0, 1), haut: clamp((a - 4) / 4, 0, 1) });
function postesTouche(A, eux) {
  const c = Math.sign(A.x) || 1, a = av(A.e, A.z), Z = zoneTouche(a);
  // (celui en retrait suit la balle vers le fond, et colle plus à la ligne : à deux mètres du corner, son défenseur coupait la passe à l'entrée de la surface)
  const fond = Math.max(0, a - 9);
  const ou = TOUCHE.milieu.slice(0, eux.length).map((M, n) => {
    const B = TOUCHE.bas[n], T = TOUCHE.haut[n], x = M[0] + (B[0] - M[0]) * Z.bas, d = M[1] + (B[1] - M[1]) * Z.bas;
    return { x: c * (x + (T[0] + (n ? 0 : 0.35 * fond) - x) * Z.haut), z: zDe(A.e, a + d + (T[1] + (n ? 0 : a - 9 - 0.2 * fond) - a - d) * Z.haut), n };
  });
  A.postes = {}; partager(eux, ou).forEach((i, q) => { if (i >= 0) A.postes[eux[q].i] = ou[i]; });
}
/**
 * (25/12) À la touche, il ne l'attend pas planté : un pas à l'opposé, il vient la chercher d'un coup, puis il y retourne en marchant ; chacun son tour. Son
 * défenseur le suit avec un temps de retard (placerDefense) : c'est là qu'il est libre. Le tireur s'élance pour lui : il vient à elle. tour, feinte, vient
 * (s) ; pas, de : de combien il s'écarte, puis vient, selon son poste (m) ; v : ses allures (m/s).
 */
const MONTRE = { tour: 2.6, feinte: 0.26, vient: 0.55, pas: 0.45, de: [1, 1.6, 1.8], v: [2.4, 5, 2.2] };
function seMontrer(m, A, j, Q) {
  const K = MONTRE, it = j.int, b = m.balle.p, dx = b.x - Q.x, dz = b.z - Q.z, l = hypot(dx, dz) || 1, T = m.joueurs[A.tireur], S = T.demande?.spec ?? T.g?.donnees?.spec;
  const u = A.pret == null ? K.tour : (m.t - A.pret + (A.premier + Q.n) * (K.tour / 3)) % K.tour, pourLui = A.part != null && S?.cible === j.i;
  const vient = pourLui || (u >= K.feinte && u < K.feinte + K.vient), r = vient ? K.de[Q.n] : u < K.feinte ? -K.pas : 0;
  j.appel = null; it.regard = b;
  aller(j, it, Q.x + (dx / l) * r, Q.z + (dz / l) * r, K.v[vient ? 1 : r ? 0 : 2]);
  it.contenir = !vient && hypot(j.v.x, j.v.z) < 2.5;
  eviter(m, j, it, it.contenir, true);
}

/** Hors du rond que la défense laisse à la balle (ou d'un rond de r m). */
function horsDuRond(A, Q, r = JEU.coupFranc.distance + 0.4) {
  const x = Q.x - A.x, z = Q.z - A.z, d = hypot(x, z);
  if (d < r && d > 1e-6) { Q.x = A.x + (x / d) * r; Q.z = A.z + (z / d) * r; }
}

/**
 * Pour aller en (x, z) sans entrer dans ce rond : par où il passe (P). Tout droit si le chemin est libre ; sinon il en fait le tour, du côté le
 * plus court qui reste sur le terrain. (Sans cela, il butait contre les trois mètres, la balle entre lui et sa place.)
 */
function parLeTour(A, j, x, z) {
  const r = JEU.coupFranc.distance + 0.55, jx = j.p.x - A.x, jz = j.p.z - A.z, tx = x - A.x, tz = z - A.z, ex = tx - jx, ez = tz - jz;
  const u = -(jx * ex + jz * ez) / (ex * ex + ez * ez || 1), d = hypot(jx, jz);
  P.x = x; P.z = z;
  if (u <= 0 || u >= 1 || hypot(jx + ex * u, jz + ez * u) > r - 0.12) return P;
  const a = atan2(jx, jz), da = enrouler(atan2(tx, tz) - a), pas = Math.max(0.35, d > r ? acos(r / d) : 0);
  const sort = (c, tour) => { for (let k = 1; k <= 4; k++) { const q = a + (c * tour * k) / 4; if (Math.abs(A.x + sin(q) * r) > BX - 0.45 || Math.abs(A.z + cos(q) * r) > BZ - 0.45) return true; } return false; };
  let c = da < 0 ? -1 : 1, tour = Math.abs(da);
  // (25/12) sa place est juste en face, de l'autre côté du rond : les deux chemins se valent, il garde celui qu'il a pris. Avant, il en changeait d'un pas à
  // l'autre, et entre les deux il entrait tout droit dans les trois mètres
  if (j._tourA === A && c !== j._tour && tour > 1.8) { c = -c; tour = TAU - tour; }
  if (sort(c, tour) && !sort(-c, TAU - tour)) { c = -c; tour = TAU - tour; }
  j._tourA = A; j._tour = c;
  const k = a + c * Math.min(tour, pas);
  P.x = clamp(A.x + sin(k) * r, -BX + 0.45, BX - 0.45); P.z = clamp(A.z + cos(k) * r, -BZ + 0.45, BZ - 0.45);
  return P;
}

/** Qui passe d'abord, quand chacun va à sa place : le tireur, le mur, ceux qui attaquent, ceux qui les prennent. */
const rangDe = (m, A, i) => (i === A.tireur ? 0 : m.mur?.places[i] ? 1 : A.postes?.[i] ? 2 : 3);
/** Deux qui courent épaule contre épaule vers deux places différentes : l'un lève le pied et laisse passer l'autre (à égalité, celui qui est derrière). */
function leverLePied(m, A, j) {
  const it = j.int, v = hypot(j.v.x, j.v.z), r = rangDe(m, A, j.i);
  if (v < 2.5 || !(it.dx || it.dz)) return;
  for (const o of m.joueurs) {
    if (o === j || o.absent || o.mode === 'sol') continue;
    const dx = o.p.x - j.p.x, dz = o.p.z - j.p.z, ro = rangDe(m, A, o.i);
    if (hypot(dx, dz) > MUR.ecart || hypot(o.v.x, o.v.z) < 2 || o.v.x * j.v.x + o.v.z * j.v.z <= 0 || (r === 1 && ro === 1)) continue;
    const devant = (dx * j.v.x + dz * j.v.z) / v;
    if (r > ro || (r === ro && (devant > 0.05 || (devant > -0.05 && j.i > o.i)))) { it.allure *= 0.7; it.sprint = 0; return; }
  }
}

/** Où se tient (out) celui qui prend S.sur ; sans personne à prendre, sa place. */
function prendre(m, A, j, S, out) {
  if (S.sur == null) { out.x = S.x; out.z = S.z; return; }
  // (loin de son but, il ne le colle pas : il lui laisse la passe, et vient quand elle part)
  const o = m.joueurs[S.sur], gx = -o.p.x, gz = butDe(j.e) - o.p.z, L = hypot(gx, gz) || 1, l = MUR.large[0] * clamp((L - MUR.large[1]) / MUR.large[2], 0, 1);
  marquer(j, o, A.x, A.z, out, 0.7, S.retard == null ? 0.28 : 0); out.x += (gx / L) * l; out.z += (gz / L) * l; horsDuRond(A, out);
}
/**
 * (25/12) La place de j au coup franc, à l'instant où l'image coupe (monde.js, installer) : au mur, ou à son poste ; sans mur, ses partenaires à celui du
 * dispositif (tactique.js) ; chaque défenseur contre le sien, déjà placé ; le gardien, du côté que le mur ne couvre pas. Faux : il reste où il est.
 */
export function placeCoupFranc(m, A, j, out) {
  const W = m.mur, Q = W?.places[j.i] ?? A.postes?.[j.i];
  if (Q) { out.x = Q.x; out.z = Q.z; return true; }
  if (j.gardien) { if (!W || j.e === A.e) return false; const zb = butDe(j.e); out.x = ouAttend(W); out.z = zb - Math.sign(zb) * MUR.gardien[2]; return true; }
  if (j.e === A.e) { cibleAttaque(m, j, m.joueurs[A.tireur], out); horsDuRond(A, out, MUR.soutien); return true; }
  const S = A.prend?.[j.i];
  if (S) prendre(m, A, j, S, out); else { out.x = j.p.x; out.z = j.p.z; horsDuRond(A, out); }
  return true;
}
/** Un défenseur (j) à la balle arrêtée : au mur, ou sur le sien. Faux s'il n'a rien à y faire (l'IA, ou ses trois mètres). */
export function placerDefense(m, A, j) {
  const it = j.int;
  if (m.mur?.places[j.i]) { seDecaler(m); rejoindreMur(m, A, j, m.mur.places[j.i]); return true; }
  const S = A.prend?.[j.i];
  if (!S) return false;
  prendre(m, A, j, S, P);
  if (S.ox != null) { P.x += S.ox; P.z += S.oz; } // (29/12 : l'écart que la coupe lui a donné, pour ne pas se tenir dans un autre ; monde.js, installer)
  if (S.retard != null && S.sur != null) { if (S.mx == null) { S.mx = P.x; S.mz = P.z; } const k = PAS / (PAS + S.retard); S.mx += (P.x - S.mx) * k; S.mz += (P.z - S.mz) * k; P.x = S.mx; P.z = S.mz; }
  it.regard = m.balle.p;
  const d = hypot(P.x - j.p.x, P.z - j.p.z);
  parLeTour(A, j, P.x, P.z);
  aller(j, it, P.x, P.z, S.sur == null ? 4.6 : 5.8, hypot(P.x - j.p.x, P.z - j.p.z) < d - 0.05 ? 40 : 5);
  it.contenir = d < 1.5 && hypot(j.v.x, j.v.z) < 3;
  if (d > 2) { eviter(m, j, it, it.contenir, true); leverLePied(m, A, j); }
  return true;
}
/** Un partenaire du tireur (j), un mur devant, ou à la touche : à son poste, face à la balle ; celui du second poteau y court quand le tireur s'élance. Faux sans poste. */
export function placerAttaque(m, A, j) {
  const Q = A.postes?.[j.i];
  if (!Q) return false;
  if (A.genre === 'touche') { seMontrer(m, A, j, Q); return true; }
  const it = j.int, va = Q.rebond && A.part != null, zb = butDe(1 - A.e);
  const x = va ? -m.mur.cote * MUR.rebond[2] : Q.x, z = va ? zb - Math.sign(zb) * MUR.rebond[3] : Q.z;
  j.appel = null; it.regard = m.balle.p;
  aller(j, it, x, z, va ? 5.5 : 5);
  it.contenir = !va && hypot(x - j.p.x, z - j.p.z) < 1 && hypot(j.v.x, j.v.z) < 2.5;
  eviter(m, j, it, it.contenir, true); leverLePied(m, A, j);
  return true;
}
/**
 * L'un est en place, l'autre arrive par son côté à lui : il devrait lui passer au travers. Celui qui y est se décale d'un pas et lui laisse la
 * sienne, une seule fois. (Sans cela, le second butait dans le premier et tournait autour de sa place, deux ou trois secondes.)
 */
function seDecaler(m) {
  const W = m.mur;
  if (W.change || W.hommes.length < 2) return;
  const [a, b] = W.hommes.map((i) => m.joueurs[i]), pa = W.places[a.i], pb = W.places[b.i], da = hypot(pa.x - a.p.x, pa.z - a.p.z), db = hypot(pb.x - b.p.x, pb.z - b.p.z);
  if (Math.min(da, db) > 1.2 || Math.max(da, db) < 0.6 || Math.max(da, db) > MUR.decaler) return;
  // (l'axe du mur, vers le dehors : le premier, rang 0, y est le plus loin)
  const nx = (pa.x - pb.x) / MUR.epaule, nz = (pa.z - pb.z) / MUR.epaule;
  if ((a.p.x - b.p.x) * nx + (a.p.z - b.p.z) * nz > -0.12) return;
  W.places[a.i] = pb; W.places[b.i] = pa; W.hommes = [b.i, a.i]; W.change = true;
}
/** Il va à sa place dans le mur : en courant, puis à petits pas, tourné vers la balle, contre l'épaule de l'autre. */
function rejoindreMur(m, A, j, Q) {
  const it = j.int, dx = Q.x - j.p.x, dz = Q.z - j.p.z, d = hypot(dx, dz), b = m.balle.p;
  it.regard = b; it.souple = true;
  if (d > MUR.pas) { j.serre = null; parLeTour(A, j, Q.x, Q.z); aller(j, it, P.x, P.z, MUR.va, P.x === Q.x && P.z === Q.z ? 5 : 40); it.contenir = false; eviter(m, j, it, false, true); leverLePied(m, A, j); return; } // (il ne freine pas pour tourner autour du rond)
  j.serre = MUR.serre;
  it.sprint = 0; it.contenir = d > 0.3 || hypot(j.v.x, j.v.z) > 0.8; // (au bout, il se redresse : il est debout, pas en garde)
  if (d > 0.035) { it.dx = dx / d; it.dz = dz / d; it.allure = clamp(0.62 * d, 0.02, 0.6); } else { it.dx = 0; it.dz = 0; it.allure = 0; }
  if (!it.contenir) it.tourne = atan2(b.x - j.p.x, b.z - j.p.z);
}
/** Ils y sont tous, tournés vers la balle ; et personne ne traverse en courant devant eux, vers celui qu'il prend. */
export function murEnPlace(m) {
  const W = m.mur, b = m.balle.p;
  if (!W) return true;
  for (const i of W.hommes) {
    const j = m.joueurs[i], Q = W.places[i];
    if (!debout(j)) continue;
    if (hypot(Q.x - j.p.x, Q.z - j.p.z) > 0.16 || Math.abs(enrouler(atan2(b.x - j.p.x, b.z - j.p.z) - j.cap)) > 0.35) return false;
  }
  const k = m.joueurs.find((j) => j.gardien && !j.absent && j.e === m.joueurs[W.hommes[0]]?.e);
  if (k && Math.abs(k.p.x - ouAttend(W)) > MUR.regle[4]) return false;
  for (const j of m.joueurs) {
    const S = m.arret?.prend?.[j.i];
    if (j.absent || !S || S.x == null || hypot(j.v.x, j.v.z) < 2.2) continue;
    const x = j.p.x - W.x, z = j.p.z - W.z, l = x * W.ux + z * W.uz, c = coupe(W, j, S.x, S.z);
    if ((l > 0 && l < W.D && Math.abs(x * W.uz - z * W.ux) < MUR.couloir) || (c >= 0 && c < MUR.avant)) return false;
  }
  return true;
}

/** L'un d'eux court encore vers sa place (il s'est relevé tard, il vient de loin) : on l'attend un peu plus. */
export const murEnRoute = (m) => !!m.mur && m.mur.hommes.some((i) => { const j = m.joueurs[i], Q = m.mur.places[i]; return debout(j) && hypot(Q.x - j.p.x, Q.z - j.p.z) > 0.8; });

/** 0 : la balle est près du but ; 1 : loin. De loin, elle a le temps de retomber vite sous la barre : le gardien se tient plus au milieu, et la voit plus tôt. */
const deLoin = (W) => clamp((W.D - MUR.recule[0]) / (MUR.recule[1] - MUR.recule[0]), 0, 1);
/** Où il attend la frappe, d'un poteau à l'autre (x) : du côté que le mur ne couvre pas. */
const ouAttend = (W) => -W.cote * (MUR.gardien[0] + (MUR.gardien[1] - MUR.gardien[0]) * deLoin(W));
/**
 * Le gardien, derrière un mur : du côté qu'il ne couvre pas, un pas devant sa ligne. (24/12) D'abord au poteau que le mur couvre, dans l'axe de la
 * balle, le temps de les placer (son bras, sa voix : rendu/gardien-humeurs.js) ; puis il recule de son côté, et on l'attend (murEnPlace).
 */
export function placerGardienMur(m, k) {
  const A = m.arret, R = MUR.regle, W = m.mur;
  if (W.regle !== false) W.regle = A.pret == null && A.age < R[3] && W.hommes.some((i) => { const j = m.joueurs[i], Q = W.places[i]; return debout(j) && hypot(Q.x - j.p.x, Q.z - j.p.z) > R[2]; });
  const it = k.int, zb = butDe(k.e), x = W.regle ? W.cote * R[0] : ouAttend(W), z = zb - Math.sign(zb) * (W.regle ? R[1] : MUR.gardien[2]), dx = x - k.p.x, dz = z - k.p.z, d = hypot(dx, dz);
  it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0;
  if (d > 0.14) { it.dx = dx / d; it.dz = dz / d; it.allure = clamp(d / 1.5, 0.2, 1); }
}

/**
 * Le mur lui cache le départ de la balle : ce que le gardien met de plus à la lire (s ; gardien.js). De son côté ouvert, il la voit tout juste,
 * par-dessus l'épaule du dernier ; derrière eux, il ne la voit pas partir.
 */
export function cacheMur(m, k) {
  const W = m.mur;
  if (!W) return 0;
  const dx = W.x - k.p.x, dz = W.z - k.p.z, L = hypot(dx, dz) || 1;
  let c = 0;
  for (const i of W.hommes) { const o = m.joueurs[i], l = Math.abs((o.p.x - k.p.x) * dz - (o.p.z - k.p.z) * dx) / L; c = Math.max(c, clamp((MUR.cache[2] - l) / MUR.cache[3], 0, 1)); }
  return (MUR.cache[0] + (MUR.cache[1] - MUR.cache[0]) * deLoin(W)) * c;
}

/** De combien les pieds d'un homme du mur sont au-dessus de l'herbe, maintenant (m). */
export function hauteurMur(m, j) {
  const W = m.mur, S = MUR.saut;
  if (!W || W.t0 == null || !W.places[j.i]) return 0;
  const v = (m.t - W.t0 - W.places[j.i].rang * S.decale - S.plie) / S.vol;
  return v > 0 && v < 1 ? 4 * S.h * v * (1 - v) : 0;
}

/** Du départ de la flexion à la fin du vol : il ne peut plus pivoter. */
const enLair = (W, t, rang) => W.t0 != null && t < W.t0 + rang * MUR.saut.decale + MUR.saut.plie + MUR.saut.vol;

/** À chaque pas, tant que le mur est là : il saute quand la frappe arrive (T : le tireur, tant que la balle est posée), et se défait après elle. */
export function pasMur(m, T) {
  const W = m.mur, g = T?.g;
  if (!W) return;
  if (T) {
    // (son coup de pied parti : une frappe, ils sautent ou non, une seule fois ; une passe, ils restent au sol)
    if (g?.type === 'frappe' && !g.fait && W.vu !== g) {
      const type = g.donnees?.spec?.type, tir = type === 'frappe' || type === 'finesse' || type === 'lobFrappe' || type === 'exterieur';
      if (!tir) W.vu = g;
      else if ((g.impact - g.t) / (g.taux || 1) <= MUR.saut.avant) { W.vu = g; W.frappe = m.t; if (m.rng.collectif.u() < MUR.saute[g.donnees.spec.ras ? 1 : 0]) { W.t0 = m.t; m.ev('mur', { j: W.hommes[0], o: W.hommes[1] ?? null }); } }
    }
    return;
  }
  // (la balle est partie, ou le jeu s'est arrêté)
  if (W.fin == null) W.fin = m.phase !== 'jeu' ? m.t : W.t0 == null ? m.t + MUR.tient[0] : W.t0 + MUR.saut.plie + MUR.saut.vol + MUR.saut.decale + MUR.tient[1];
  if (m.t >= W.fin) fermerMur(m);
}
export function fermerMur(m) {
  if (!m.mur) return;
  for (const i of m.mur.hommes) m.joueurs[i].serre = null;
  m.mur = null;
}

/** La balle partie, un homme du mur finit son saut et la suit des yeux avant de repartir (ia.js). Vrai tant qu'il y est. */
export function tenirMur(m, j) {
  const W = m.mur, it = j.int;
  if (!W || m.arret || !W.places[j.i]) return false;
  const b = m.balle;
  if (W.t0 == null && (b.recepteur != null || b.possesseur != null)) return false; // (elle a été passée : il y va)
  // (en l'air, on ne se retourne pas : son corps garde son cap, sa tête suit la balle par-dessus son épaule ; ses pieds sur l'herbe, il se tourne)
  it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0; it.regard = enLair(W, m.t, W.places[j.i].rang) ? null : b.p;
  return true;
}

/**
 * Ce que le mur cache à la balle : la ligne droite d'elle à (x, la ligne de but) passe-t-elle dans l'un d'eux (à leurs places), à 6 cm près ? D'une balle sur le
 * côté, il cache aussi un bout de l'autre côté du but.
 */
function cacheLeBut(m, x) {
  const W = m.mur, b = m.balle.p, dx = x - b.x, dz = butDe(1 - m.arret.e) - b.z, L = hypot(dx, dz);
  for (const i of W.hommes) { const P = W.places[i]; if (Math.abs((P.x - b.x) * dz - (P.z - b.z) * dx) < (LARGE + R + 0.06) * L) return true; }
  return false;
}
/**
 * Un humain arme son coup franc (gestes.js, chargerArret), un mur devant : où il a laissé sa visée (arrets.js), où son doigt la mène (doigt : elle y reste) ;
 * sans viser, la lucarne que le mur cache. Là où il la cache, elle part du plat du pied, par-dessus ; la jauge à peine remplie, au ras du sol,
 * pour le dessous. Ailleurs, la frappe qu'il a demandée. La vue s'en sert aussi, pour la montrer (rendu/visee.js).
 */
export function viserMur(m, spec, doigt = false) {
  if (doigt && spec.x != null) m.arret.visee = spec.x; else spec.x = m.arret.visee ?? m.mur.cote * (BUT_DL - 0.35);
  if (spec.r2 || !cacheLeBut(m, spec.x)) {
    // (la visée a quitté le mur pendant qu'il arme : elle redevient celle de sa touche)
    if (spec._mur) { spec.type = spec._mur.type; spec.ras = spec._mur.ras; spec.y = spec._mur.y; spec._mur = null; }
    // (visée au doigt, le jeu choisirait l'enroulée, gestes.js frappeAuto : de ce côté-là, le gardien la voit partir et l'attend. La frappe tendue)
    if (spec.auto && spec.type === 'finesse') { spec.type = 'frappe'; spec.commande = 'frappe'; }
    return;
  }
  spec._mur ??= { type: spec.type, ras: spec.ras, y: spec.y };
  const bas = !spec.bref && spec.pCharge != null && spec.pCharge < MUR.dessous;
  spec.type = bas ? 'frappe' : 'finesse'; spec.ras = bas; spec.y = bas ? 0.15 : undefined;
}
/** Où elle passe la ligne (m), selon la jauge p : à mi-hauteur du but, puis sous la barre. */
export const hauteurParDessus = (p) => clamp(0.95 + 0.9 * p, 0.9, MUR.barre);

/**
 * Le mur est-il sur la route de cette frappe ? q : la balle au plan du mur (sa position). Les bras le long du corps, à r près ; plus haut que
 * leurs têtes, ou sous leurs pieds s'ils sont en l'air, elle passe.
 */
function arretee(m, q, marge) {
  const W = m.mur;
  for (const i of W.hommes) {
    const o = m.joueurs[i], rx = q.x - o.p.x, rz = q.z - o.p.z, l = Math.abs(rx * W.uz - rz * W.ux);
    if (l < LARGE + R + marge && q.y < TETE + MUR.saut.h + R) return true;
  }
  return false;
}

/** Où elle passe la ligne de but (x, y), quand (t) et vers où (vx, vz) : prise 30 cm avant, pour qu'un poteau ou la barre n'arrête pas le calcul. */
const AVANT = 0.3, L1 = { x: 0, y: 0, t: 0, vx: 0, vz: 0 };
export function aLaLigne(q, cz, versBut, predire) {
  const f = predire(q, (x) => (x.p.z - cz) * versBut >= -AVANT, 3);
  if (!f || f.v.z * versBut < 0.5) return null;
  const t = AVANT / (f.v.z * versBut);
  L1.x = f.p.x + f.v.x * t; L1.y = f.p.y + f.v.y * t; L1.t = f.t + t; L1.vx = f.v.x; L1.vz = f.v.z;
  return L1;
}

/**
 * Une frappe de coup franc, un mur devant : si elle va dedans, celle qui passe. Vers le côté ouvert, la même, enroulée dans l'autre sens ou
 * toute droite ; sinon par-dessus, et elle retombe où il vise. b : la balle ; droite : la vitesse et l'effet de la frappe telle qu'il l'a faite
 * { x, y, z, w } ; cx, cz, y : où il vise, à la ligne ; essai, predire : la balle d'essai et son vol (gestes.js, ballon.js) ; sens : 1, l'effet
 * de côté du pied droit. Rend { h, vh, vy, w, cl }, ou null (la route est libre).
 */
export function parLeMur(m, b, droite, cx, cz, y, sensEffet, essai, predire) {
  const W = m.mur;
  if (!W) return null;
  // (au plan du mur : à W.d de la balle, dans le sens W.u)
  const auMur = (x) => (x.p.x - b.p.x) * W.ux + (x.p.z - b.p.z) * W.uz >= W.d;
  const libre = (vx, vy, vz, w) => { const r = predire(essai(b, vx, vy, vz, w, 0), auMur, 2); return !r || !arretee(m, r.p, 0.06); };
  if (libre(droite.x, droite.y, droite.z, droite.w)) return null;
  const dh = hypot(cx - b.p.x, cz - b.p.z), versBut = Math.sign(cz - b.p.z), y0 = b.p.y, h0 = atan2(cx - b.p.x, cz - b.p.z);
  // (de combien tourner pour que la balle passe la ligne dx plus loin : x = bx + tan h·(cz − bz))
  const devier = (h, dx) => enrouler(h - (dx * cos(h) * cos(h)) / (cz - b.p.z));
  if (cx * W.cote < 0.3) {
    const v0 = hypot(droite.x, droite.y, droite.z);
    for (const wy of [-droite.w.y, 0]) {
      let h = h0, vy = droite.y, vh = 0, w = null, ok = false;
      for (let k = 0; k < 4; k++) {
        vh = Math.sqrt(Math.max(1, v0 * v0 - vy * vy)); w = { x: -cos(h) * 8, y: wy, z: sin(h) * 8 };
        const f = aLaLigne(essai(b, sin(h) * vh, vy, cos(h) * vh, w, 0), cz, versBut, predire);
        ok = !!f; if (!f) break;
        if (k === 3) break;
        vy += (0.9 * (Math.min(y, 1.5) - f.y)) / Math.max(0.2, f.t); h = devier(h, f.x - cx);
      }
      if (ok && libre(sin(h) * vh, vy, cos(h) * vh, w)) return { h, vh, vy, w, cl: 0 };
    }
  }
  const hM = TETE + MUR.saut.h + R + MUR.passe;
  let h = h0, H = hM, Y = y, vh = 0, vy = 0, w = null;
  for (let k = 0; k < 7; k++) {
    // la parabole qui passe à H au-dessus du mur et arrive à Y, sous une pesanteur alourdie par l'effet ; puis ce que le vrai air en fait
    U.x = sin(h); U.z = cos(h);
    const dm = W.d / Math.max(0.5, U.x * W.ux + U.z * W.uz), a = Math.max(0.01, ((H - y0) / dm - (Y - y0) / dh) / (dh - dm)), pente = (H - y0) / dm + a * dm;
    vh = Math.sqrt(14 / (2 * a)); vy = pente * vh;
    w = { x: U.z * MUR.effet[0], y: sensEffet * MUR.effet[1], z: -U.x * MUR.effet[0] };
    const p = predire(essai(b, U.x * vh, vy, U.z * vh, w, MUR.portance), auMur, 2);
    if (p) H += hM - p.p.y;
    const f = aLaLigne(essai(b, U.x * vh, vy, U.z * vh, w, MUR.portance), cz, versBut, predire);
    if (!f) { Y += 0.4; continue; } // (tombée avant la ligne)
    if (k === 6) break;
    Y += y - f.y; h = devier(h, f.x - cx);
  }
  return { h, vh, vy, w, cl: MUR.portance };
}
