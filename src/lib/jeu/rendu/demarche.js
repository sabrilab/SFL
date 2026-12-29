// Chacun sa démarche (23/12/2026, Bola : « une grosse passe globale de naturalité, d'humain, de mocap humain »). Les dix joueurs
// couraient la même capture, au même degré près : dix copies. On reconnaît pourtant quelqu'un de loin à sa façon de courir. La capture
// reste la base, avec tout son naturel ; ce qui change, c'est ce qu'il en fait : l'ampleur de ses bras, ses coudes, ses épaules,
// son dos, son port de tête, ses genoux, ses pieds, ses mains.
//
//   · Une démarche (demarcheDe) mélange six façons de courir (FACONS), d'après ce qu'il est : sa carte (la vitesse fait un sprinteur, le
//     physique un costaud…), sa taille, et son nom pour le reste. Le même joueur court donc pareil à chaque match et sur chaque écran ;
//     un personnage sans fiche (la ville, la rue) tire la sienne d'un numéro.
//   · Rien n'est ajouté par-dessus le mouvement : on amplifie ou on retient ce que fait déjà la capture (le balancier d'un bras compté depuis
//     sa moyenne, MOYENNES ; la rotation des épaules ; le genou qui se plie), ou on décale une posture. Aucune horloge à lui, donc rien qui
//     se désaccorde des pas ; seule l'épaule qui se balance (balance) suit la phase de la foulée.
//   · La tête reste droite et calme quand les épaules tournent ou que le dos se penche : la nuque rend ce que le dos a pris.
//   · Elle s'efface dans un geste, en garde et hors de ses appuis. Balle au pied, ses jambes ne changent pas : le contact non plus.
//   · Le souffle court se voit : le dos se courbe, la tête descend, les bras tirent moins (las).
//
// Rendu seulement : la simulation n'en sait rien (la cadence, la vitesse et les appuis sont les siens).
import * as THREE from 'three';
import { crans } from '../sim/caractere.js';
import { creerFlux } from '../sim/hasard.js';

const DEG = Math.PI / 180, TAU = 2 * Math.PI;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
const lisse = (x) => { const u = borne(x, 0, 1); return u * u * (3 - 2 * u); };
/** x tel quel jusqu'à a, puis de plus en plus retenu : il n'atteint jamais b. */
const retenu = (x, a, b) => (x < a ? x : a + (b - a) * (1 - Math.exp(-(x - a) / (b - a))));

// Ce qui se règle (degrés, ou facteur quand on le dit) :
//   bras    facteur : l'ampleur du balancier          coude    + plus fermé, les mains hautes ; − les mains basses
//   ecart   les bras loin du corps                    rentre   les mains vers le milieu du corps
//   buste   + penché, − droit comme un i              lacet    facteur : les épaules qui tournent à chaque pas
//   balance les épaules qui se balancent, un pas à gauche, un pas à droite         hausse   les épaules hautes (+), tombantes (−)
//   tete    + le menton bas, − la tête haute          genou    facteur : le genou qui monte et le talon qui vient sous la fesse
//   pied    la pointe tournée vers l'extérieur        rebond   facteur : ce que le bassin monte et descend
//   main    1 : le poing ; 0 : détendue ; −1 : ouverte
const CLES = ['bras', 'coude', 'ecart', 'rentre', 'buste', 'lacet', 'balance', 'hausse', 'tete', 'genou', 'pied', 'rebond', 'main'];
const NEUTRE = { bras: 1, coude: 0, ecart: 0, rentre: 0, buste: 0, lacet: 1, balance: 0, hausse: 0, tete: 0, genou: 1, pied: 0, rebond: 1, main: 0 };
export const FACONS = {
  // il pompe des bras, genoux hauts, tout droit devant lui
  sprinteur: { bras: 1.36, coude: 6, ecart: -3, rentre: -8, buste: 5, lacet: 0.65, balance: 0, hausse: -4, tete: -1, genou: 1.22, pied: -2, rebond: 0.95, main: -0.6 },
  // les bras écartés, les épaules hautes qui roulent à chaque pas
  costaud: { bras: 0.78, coude: -8, ecart: 11, rentre: 23, buste: -2, lacet: 1.7, balance: 6.5, hausse: 9, tete: 3, genou: 0.88, pied: 8, rebond: 0.7, main: 0.65 },
  // relâché, les mains basses, la tête haute : il lit le jeu en courant
  technicien: { bras: 0.72, coude: -42, ecart: 4, rentre: 3, buste: -9, lacet: 1.05, balance: 1.5, hausse: -6, tete: -3, genou: 1, pied: 3, rebond: 1.15, main: 0.05 },
  // le coureur de fond : tout près du corps, rien de trop
  fond: { bras: 0.5, coude: 28, ecart: -5, rentre: 28, buste: 1, lacet: 0.55, balance: 0, hausse: 2, tete: 0, genou: 0.86, pied: 0, rebond: 0.6, main: 0.35 },
  // le grand : de longs bras qui se balancent, une foulée qui rebondit
  echassier: { bras: 1.18, coude: -24, ecart: 4, rentre: 10, buste: -5, lacet: 1.45, balance: 3, hausse: -2, tete: -1, genou: 1.12, pied: 5, rebond: 1.6, main: 0 },
  // ramassé, le front en avant, les coudes sortis
  teigneux: { bras: 1, coude: 18, ecart: 8, rentre: 17, buste: 12, lacet: 1.25, balance: 3, hausse: 7, tete: 5, genou: 1.02, pied: 4, rebond: 0.75, main: 0.85 },
};
const NOMS = Object.keys(FACONS);
/** Un nombre tiré d'un nom, toujours le même. */
export const graineDe = (nom) => { let h = 2166136261; for (const c of nom) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

/**
 * La démarche d'un joueur. nom : le sien, ou graine : un nombre ; stats : sa carte ({ VIT, TIR, PAS, DRI, DEF, PHY }), ou rien ;
 * taille : 1 pour 1,80 m. Pur : la même personne, la même démarche.
 */
export function demarcheDe({ nom = '', graine = graineDe(nom), stats = null, taille = 1 } = {}) {
  const f = creerFlux(graine, 'demarche'), [vit, , pas, dri, def, phy] = stats ? crans(stats) : [0, 0, 0, 0, 0, 0];
  const t = borne((taille - 1) / 0.05, -1.3, 1.3);
  const envie = { sprinteur: 0.95 * vit, costaud: 0.9 * phy + 0.3 * t, technicien: 0.55 * dri + 0.5 * pas, fond: 0.35 * def - 0.3 * phy - 0.2 * vit, echassier: 1.5 * t, teigneux: 0.7 * def - 0.8 * t };
  // (une façon l'emporte, une autre la nuance ; ce que sa carte ne dit pas, son nom le tire)
  let somme = 0; const part = NOMS.map((n) => { const p = Math.exp(2.6 * (envie[n] + 0.85 * f.normal())); somme += p; return p; });
  const D = { facon: NOMS[part.indexOf(Math.max(...part))] };
  for (const c of CLES) {
    let v = 0; NOMS.forEach((n, i) => { v += (part[i] / somme) * FACONS[n][c]; });
    D[c] = v + (v - NEUTRE[c]) * 0.3 * (2 * f.u() - 1); // (et chacun la sienne : un tiers de plus ou de moins)
  }
  // personne n'est symétrique : un bras tire un peu plus que l'autre, un coude est plus fermé, la tête penche d'un rien
  D.cote = 0.14 * (2 * f.u() - 1); D.coudeCote = 7 * (2 * f.u() - 1); D.nuque = 2.5 * (2 * f.u() - 1);
  D.lent = [TAU * f.u(), TAU * f.u()];
  return D;
}
/** Celle de la capture, telle quelle. */
export const demarcheNeutre = () => ({ facon: 'capture', ...NEUTRE, cote: 0, coudeCote: 0, nuque: 0, lent: [0, 0] });

// Où sont les bras en moyenne dans chaque allure (degrés, repère du corps : le bras gauche et le droit vers l'avant). Relevé sur les captures.
const MOYENNES = { pret: [0, 0], repos: [0, 0], marche: [1, -4], trot: [-12, -13], allure: [-16, -18], recule: [-3, -8], run: [-31, -39], sprint: [-31, -39], start: [-41, -37], drib: [-22, -24], back: [-10, -1], strafe_l: [-4, -12], strafe_r: [7, -24] };

// (24/12) Les bras d'un coureur lancé. La capture du départ, qui sert aussi au sprint, garde les coudes pliés à 105° du début à la fin : un poing
// devant la bouche, l'autre collé aux côtes, un boxeur ; les façons qui serrent les coudes allaient jusqu'à la butée (132°) la moitié du temps.
// Un vrai bras s'ouvre quand il redescend (l'avant-bras, lourd, traîne derrière le coude), se referme en remontant, et la main s'arrête au menton.
//   lacet : (29/12) les épaules et le bassin tournent l'un contre l'autre de 26 à 49° sur les captures, de 43 à 75° chez nous : ce qu'on en garde, et
//   ce que chacun y met du sien
//   ouvre (°) : ce que le coude s'ouvre au plus vite de la descente ; descente : à quelle part de la foulée elle commence, à gauche, à droite
//   plie, devant (°) : où le coude, puis le bras vers l'avant, commencent à être retenus, et ce qu'ils ne passent pas
//   dehors (°) : la main qui monte passe devant son épaule, pas devant la bouche
//   menton (m) : le bout de ses doigts s'arrête à cette distance sous l'os de la tête ; main (m) : du poignet au bout ; retenu : sur quelle part
//   de l'avant-bras il ralentit avant ; poignet (°) : ce qu'il plie avant d'être retenu, et au plus (poings)
const COUREUR = { lacet: [0.8, 0.55], ouvre: 30, descente: [0.22, 0.72], plie: [94, 114], devant: [8, 27], dehors: 17, menton: 0.06, main: 0.17, retenu: 0.3, poignet: [10, 30] };

// (26/12, à côté de FC Mobile) Le petit trot. Les captures du trot et de l'allure sont celles d'un homme qui court pour de bon : à 9 km/h, le
// talon lui remontait déjà sous la fesse (123° de genou, la cheville au-dessus de l'autre genou), comme à 16. Mesuré sur 28 coureurs (Fukuchi,
// Fukuchi et Duarte, PeerJ, 2017), le genou se plie au plus de 94° à 2,5 m/s, 109° à 3,5 et 119° à 4,5 ; la hanche, de 44, 53 et 60°. Un joueur
// qui se replace trottine donc les pieds bas, les bras calmes, et tout remonte avec la vitesse.
//   de, a (m/s) : où il commence, et où il a disparu ; genou, bras, lacet : ce qu'il retient de l'ampleur de la capture
const TROT = { de: [1.5, 2.3], a: [2.2, 5], genou: 0.42, bras: 0.28, lacet: 0.14 };
// (26/12) À reculons, la capture balance les bras un tiers de foulée après les jambes : la main gauche partait avec le pied gauche. On n'en
// garde qu'une part (garde), et chaque bras va avec la jambe d'en face (bras : °), à peine : il regarde le jeu.
const RECULE = { garde: 0.25, bras: 9 };
const auTrot = (v) => lisse((v - TROT.de[0]) / (TROT.de[1] - TROT.de[0])) * (1 - lisse((v - TROT.a[0]) / (TROT.a[1] - TROT.a[0])));

/**
 * Ce qui pose la démarche D sur un corps déjà posé par ses captures. maj(I) : I.k, la part de la course dans la pose (0 → 1) ; I.w, le
 * poids des allures ; I.s, la vitesse (m/s) ; I.pousse, la part du départ (0 → 1) ; I.phase, la foulée (0 : le pied gauche se pose) ; I.balle (0 → 1) ; I.las (0 → 1) ;
 * I.amp ; I.t (s) ; I.dt ; I.saut. Les matrices du monde doivent être à jour ; rend de combien le bassin monte (m).
 */
export function creerDemarche(perso, D) {
  const { os, corps } = perso;
  if (!os.spine || !os.neck || !os.leftarm || !os.leftforearm || !os.lefthand) return null;
  const V = () => new THREE.Vector3(), L = V(), H = V(), F = V(), a = V(), b = V(), c = V(), u = V(), v = V(), n = V(), d = V(), tete = V();
  const q = new THREE.Quaternion(), qr = new THREE.Quaternion(), qi = new THREE.Quaternion(), m = new THREE.Matrix4();
  const ici = (o, out) => out.setFromMatrixPosition(o.matrixWorld);
  const rot = (axe, angle) => { if (Math.abs(angle) > 1e-5) qr.premultiply(qi.setFromAxisAngle(axe, angle)); };
  /** Tourne un os de qr, écrit dans le repère du monde, d'après les matrices du début d'image : tous ses parents ont pu tourner depuis. */
  const tourner = (o) => { q.setFromRotationMatrix(m.extractRotation(o.matrixWorld)); o.quaternion.multiply(qi.copy(q).invert().multiply(qr).multiply(q)); };
  const membres = ['left', 'right'].map((x, i) => ({ i, sg: i ? -1 : 1, ep: os[`${x}shoulder`], ha: os[`${x}arm`], av: os[`${x}forearm`], ma: os[`${x}hand`], dg: perso.rig?.bones?.get(`${x}handmiddle1`)?.obj, cu: os[`${x}upleg`], ti: os[`${x}leg`], pi: os[`${x}foot`] }));
  let haut = null, kPoings = 0;

  function maj(I) {
    const k = I.k * I.amp;
    kPoings = 0;
    if (I.saut) haut = null;
    if (k < 0.004) return 0;
    corps.matrixWorld.extractBasis(L, H, F); L.normalize(); H.normalize(); F.normalize();
    // en marchant, tout y est en plus petit ; à l'arrêt, il ne reste que sa façon de se tenir
    const court = lisse((I.s - 1.2) / 1.9), va = lisse((I.s - 0.25) / 1.1), tenue = 0.4 + 0.6 * court, las = I.las ?? 0, trot = auTrot(I.s) * (1 - (I.pousse ?? 0));
    // (une foulée n'est jamais la copie de la précédente : l'ampleur respire, sur cinq et trois secondes)
    const vie = 1 + 0.05 * Math.sin((TAU * I.t) / 5.3 + D.lent[0]) + 0.035 * Math.sin((TAU * I.t) / 3.1 + D.lent[1]);
    let mg = 0, md = 0, p = 0; for (const x in I.w) { const M = MOYENNES[x], w = I.w[x]; if (M && w > 0) { mg += w * M[0]; md += w * M[1]; p += w; } }
    const recule = p > 0 ? ((I.w.recule ?? 0) / p) * lisse((I.s - 0.15) / 0.5) : 0; if (p > 0) { mg /= p; md /= p; }

    // ── les bras ──
    const lance = lisse((I.s - 4.4) / 2); kPoings = court * k;
    for (const A of membres) {
      ici(A.ha, a); ici(A.av, b); ici(A.ma, c); u.copy(b).sub(a).normalize(); v.copy(c).sub(b).normalize();
      const devant = Math.atan2(u.dot(F), -u.dot(H)), gain = (D.bras * (1 + A.sg * D.cote) * vie * (1 - 0.18 * las) * (1 - TROT.bras * trot) - 1) * va - (1 - RECULE.garde) * recule;
      const va0 = devant + borne(gain * (devant - (A.i ? md : mg) * DEG), -26 * DEG, 24 * DEG) + A.sg * RECULE.bras * recule * Math.cos(TAU * I.phase) * DEG, monte = D.hausse * tenue * k * DEG;
      const plus = va0 + (retenu(va0, COUREUR.devant[0] * DEG, COUREUR.devant[1] * DEG) - va0) * lance - devant;
      if (A.ep && D.hausse) { qr.identity(); rot(F, A.sg * monte); tourner(A.ep); }
      qr.identity();
      rot(u, A.sg * (D.rentre * (0.35 + 0.65 * court) - COUREUR.dehors * lance * lisse((devant + 20 * DEG) / (45 * DEG))) * k * DEG);
      rot(L, -plus * k);
      rot(F, A.sg * ((D.ecart * tenue + 2.5 * las) * k * DEG - 0.8 * monte));
      tourner(A.ha);
      // le coude, dans le plan du bras plié (tendu, il plie vers l'avant)
      n.crossVectors(u, v); const plie = Math.asin(borne(n.length(), 0, 1)), vrai = u.dot(v) < 0 ? Math.PI - plie : plie;
      n.addScaledVector(L, -0.12).normalize();
      const traine = COUREUR.ouvre * lance * Math.max(0, Math.sin(TAU * (I.phase - COUREUR.descente[A.i])));
      const veut = borne(vrai + ((D.coude + A.sg * D.coudeCote) * (0.22 + 0.78 * court) - traine) * DEG, 7 * DEG, 132 * DEG);
      const coude = veut + (retenu(veut, COUREUR.plie[0] * DEG, COUREUR.plie[1] * DEG) - veut) * va - vrai;
      qr.identity(); rot(n, coude * k); tourner(A.av);
    }

    // ── le dos et la tête ── (les épaules : la ligne d'un bras à l'autre)
    ici(membres[0].ha, a); ici(membres[1].ha, b); d.copy(a).sub(b);
    const tourne = ((1 + COUREUR.lacet[1] * (D.lacet - 1)) * COUREUR.lacet[0] * (1 - TROT.lacet * trot) - 1) * va * Math.atan2(-d.dot(F), d.dot(L)) * k;
    const roule = -D.balance * va * Math.cos(TAU * (I.phase - 0.12)) * k * DEG, penche = (D.buste * tenue + 5 * las) * k * DEG;
    qr.identity(); rot(H, 0.5 * tourne); rot(L, 0.5 * penche); rot(F, 0.5 * roule); tourner(os.spine); if (os.spine1) tourner(os.spine1); else tourner(os.spine);
    qr.identity(); rot(H, -0.5 * tourne); rot(L, 0.5 * ((D.tete * tenue + 3 * las) * k * DEG - 0.95 * penche)); rot(F, 0.5 * (D.nuque * k * DEG - 0.75 * roule));
    tourner(os.neck); if (os.head) tourner(os.head);

    // ── les jambes ── (balle au pied, celles de la capture : le contact est réglé dessus)
    const kj = k * va * (1 - I.balle), ouvre = D.pied * (0.4 + 0.6 * va) * k * (1 - I.balle) * DEG;
    if (kj > 0.004 || Math.abs(ouvre) > 1e-4) for (const J of membres) {
      if (!J.cu || !J.ti || !J.pi) continue;
      ici(J.cu, a); ici(J.ti, b); ici(J.pi, c); u.copy(b).sub(a).normalize(); v.copy(c).sub(b).normalize();
      n.crossVectors(u, v); const s = n.length(), plie = Math.atan2(s, u.dot(v)), leve = Math.atan2(u.dot(F), -u.dot(H)), g = (D.genou * (1 - TROT.genou * trot) - 1) * kj;
      // (la cuisse monte plus tant que la jambe est repliée dessous ; passé 50°, la capture monte déjà assez, et la jambe qui se
      // tend pour se poser garde sa foulée : sans ces deux bornes, un sprinteur courait en donnant des coups de pied)
      const libre = lisse((plie - 35 * DEG) / (45 * DEG)) * (g > 0 ? 1 - lisse((leve - 50 * DEG) / (32 * DEG)) : 1);
      qr.identity(); rot(L, -g * Math.max(0, leve - 12 * DEG) * libre); rot(H, J.sg * ouvre); tourner(J.cu);
      if (s > 0.2) { qr.identity(); rot(n.multiplyScalar(1 / s), Math.min(g * Math.max(0, plie - 45 * DEG), Math.max(0, 128 * DEG - plie))); tourner(J.ti); }
    }

    // ── le rebond ── (le bassin, compté depuis sa hauteur moyenne des dernières foulées)
    ici(os.hips, a); ici(corps, b); const h = d.copy(a).sub(b).dot(H);
    if (haut == null) haut = h; haut += (h - haut) * (1 - Math.exp(-I.dt / 0.5));
    return borne((D.rebond - 1) * (h - haut), -0.02, 0.02) * va * k;
  }
  /** Ce que font ses mains en courant (doigts.js). */
  const main = (s, k) => D.main * lisse((s - 1.6) / 3) * k;
  /**
   * (24/12) Le buste se redresse après ses bras (animateur.js) et les emmène : un poing sur deux montait devant sa bouche. À appeler quand le
   * dos et la tête ont fini, les matrices du monde à jour : trop haut, le coude s'ouvre d'autant. Et la main suit son avant-bras : la capture
   * lui cassait le poignet, à angle droit.
   */
  function poings() {
    if (kPoings < 0.01 || !os.head) return;
    ici(os.head, tete); const S = corps.scale.y;
    for (const A of membres) {
      ici(A.ha, a); ici(A.av, b); ici(A.ma, c); u.copy(b).sub(a).normalize(); v.copy(c).sub(b); const long = v.length() + COUREUR.main * S; v.normalize();
      const bout = (tete.y - COUREUR.menton * S - b.y) / long, y = retenu(v.y, bout - COUREUR.retenu, bout);
      n.crossVectors(u, v).addScaledVector(L, -0.12).normalize(); d.crossVectors(n, v); // (d : où va l'avant-bras quand le coude se ferme)
      const r = Math.hypot(v.y, d.y);
      if (y < v.y && r > 0.05) { qr.identity(); rot(n, (Math.atan2(d.y, v.y) - Math.acos(borne(y / r, -1, 1))) * kPoings); tourner(A.av); A.av.updateWorldMatrix(false, true); }
      if (!A.dg) continue;
      ici(A.av, b); ici(A.ma, c); v.copy(c).sub(b).normalize(); ici(A.dg, u).sub(c).normalize(); n.crossVectors(u, v); const s = n.length(), casse = Math.atan2(s, u.dot(v));
      if (s < 1e-3 || casse < COUREUR.poignet[0] * DEG) continue;
      qr.identity(); rot(n.multiplyScalar(1 / s), (casse - retenu(casse, COUREUR.poignet[0] * DEG, COUREUR.poignet[1] * DEG)) * kPoings); tourner(A.ma); A.ma.updateWorldMatrix(false, true);
    }
  }
  return { maj, poings, main, D };
}
